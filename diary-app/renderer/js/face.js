// 비서 캐릭터 표정: 기본/말하기/웃음/윙크/진지/눈감음
// - 말하는 동안 '기본'과 '말하기'를 번갈아 보여 주고
// - 가만히 있을 때는 가끔 눈을 깜빡이고
// - Claude가 고른 표정(답변 앞의 [표정:…])을 보여 줌
(function () {
  const MOODS = [
    ['base', '기본'], ['talk', '말하기'], ['smile', '웃음'],
    ['wink', '윙크'], ['serious', '진지'], ['closed', '눈감음'],
  ];
  const KO = Object.fromEntries(MOODS.map(([k, ko]) => [ko, k]));

  let img = null;
  let mood = 'base';
  let talking = false;
  let talkTimer = null, blinkTimer = null, typeTimer = null;
  let lastTypedAt = null;

  const faces = () => {
    const a = D.state.theme.assistant;
    const f = { ...(a.faces || {}) };
    if (!f.base && a.image) f.base = a.image; // 예전 한 장짜리 그림
    return f;
  };
  // 모드: assistant.looks = { glasses|joker|hurt|plain|think: {url} }, assistant.look = 'auto'(기본) | 'off' | 모드 id
  // 자동: 생각하는 중 → 생각 중 / 진지 → 조커 / 눈감음(지침) → 다친 모습 / 웃음 → 안경 벗음 / 윙크 → 안경 반사 / 그 밖엔 원래 그림
  const lookFor = (key) => {
    const a = D.state.theme.assistant, L = a.looks || {};
    const sel = a.look || 'auto';
    if (sel === 'off') return null;
    if (sel !== 'auto') return L[sel] || null;
    const thinking = D.state.lastAssistant && D.state.lastAssistant.thinking;
    const id = thinking ? 'think' : key === 'serious' ? 'joker' : key === 'closed' ? 'hurt' : key === 'smile' ? 'plain' : key === 'wink' ? (L.glare ? 'glare' : 'plain') : null;
    return id ? L[id] || null : null;
  };
  const urlOf = (key) => { const l = lookFor(key); if (l && l.url) return l.url; const f = faces(); return (f[key] || f.base || null)?.url || null; };
  const hidden = () => !!D.state.settings.hideChar;

  // ---------- 그림 맞춰 놓기 ----------
  // 그림 파일마다 캔버스 크기와 여백이 달라서, 칸에 그냥 넣으면 캐릭터마다 자리와 크기가 조금씩 어긋난다.
  // 그래서 그림에서 실제로 보이는 부분(투명하지 않은 곳)을 재서, 그 부분이 늘 같은 틀(같은 키 · 같은 바닥 · 같은 가운데)에 오게 놓는다.
  const boxes = new Map(); // 그림 주소 → { w, h, x0, y0, x1, y1 } (그림 크기와 보이는 부분) | null(못 잼) | Promise(재는 중)
  const SCAN = 640, SOLID = 24; // 잴 때 줄여 그리는 한 변의 최대 길이 · 이 알파값보다 진해야 '보이는 곳'
  async function measure(url) {
    try {
      const bmp = await createImageBitmap(await (await fetch(url)).blob());
      const k = Math.min(1, SCAN / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, 0, 0, w, h);
      const box = solidBox(g.getImageData(0, 0, w, h).data, w, h, SOLID) || { x0: 0, y0: 0, x1: w, y1: h };
      return { w: bmp.width, h: bmp.height, x0: box.x0 / k, y0: box.y0 / k, x1: box.x1 / k, y1: box.y1 / k };
    } catch (e) { console.error('[face box]', e); return null; }
  }
  const boxOf = (url) => {
    if (!boxes.has(url)) boxes.set(url, measure(url).then((b) => { boxes.set(url, b); return b; }));
    return boxes.get(url);
  };
  // 알파 자료(RGBA)에서 보이는 부분의 테두리 (없으면 null)
  function solidBox(px, w, h, min) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) if (px[i] > min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
  }
  // u 그림을 틀에 맞춰 놓음. ref = 테두리를 빌려 올 그림: 표정 그림들은 '기본' 표정의 테두리를 같이 써서, 표정이 바뀔 때 1px 도 흔들리지 않게 함
  // (캔버스 크기가 기본과 다른 그림은 제 테두리를 씀)
  function place(u, ref) {
    const apply = (own, base) => {
      if (!img || img.getAttribute('src') !== u) return; // 그사이 다른 그림으로 바뀜
      const b = own && base && own.w === base.w && own.h === base.h ? base : own;
      img.style.visibility = '';
      img.classList.toggle('fit', !!b);
      if (b) [['--nw', b.w], ['--nh', b.h], ['--bw', b.x1 - b.x0], ['--bh', b.y1 - b.y0], ['--bcx', (b.x0 + b.x1) / 2], ['--bb', b.y1]].forEach(([k, v]) => img.style.setProperty(k, String(Math.round(v * 100) / 100)));
      img._box = b || null;
      if (D.fitBigCal) D.fitBigCal();
      if (D.bubble) D.bubble.update();
    };
    const own = boxOf(u), base = boxOf(ref);
    if (own instanceof Promise || base instanceof Promise) { // 아직 재는 중: 앞 그림의 틀로 잠깐 잘못 놓이지 않게 가려 둠
      if (img.classList.contains('fit')) img.style.visibility = 'hidden';
      Promise.all([own, base]).then(([a, b]) => apply(a, b));
    } else apply(own, base);
  }
  // 화면에서 캐릭터가 실제로 보이는 자리 (말풍선 꼬리 · 음표가 여기를 가리킴). 그림이 없으면 null
  function rect() {
    if (!img || !img.isConnected || document.getElementById('asst-figure').hidden) return null;
    const r = img.getBoundingClientRect(), b = img._box;
    if (!b || !r.width) return r.width ? r : null;
    const k = r.width / b.w, flip = !!D.state.theme.assistant.flip, x0 = flip ? b.w - b.x1 : b.x0;
    return new DOMRect(r.left + x0 * k, r.top + b.y0 * k, (b.x1 - b.x0) * k, (b.y1 - b.y0) * k);
  }

  function show(key) {
    if (!img) return;
    const u = urlOf(key);
    if (!u) return;
    if (img.getAttribute('src') !== u) img.setAttribute('src', u);
    const l = lookFor(key), f = faces();
    place(u, l && l.url ? u : (f.base && f.base.url) || u); // 모드 그림은 저마다 다른 그림이라 제 테두리로
  }

  function mount() {
    const fig = document.getElementById('asst-figure');
    const has = !!urlOf('base');
    fig.hidden = !has || hidden();
    if (!has) { fig.innerHTML = ''; img = null; return; }
    if (!img || !fig.contains(img)) {
      fig.innerHTML = '';
      img = document.createElement('img');
      img.alt = D.state.theme.assistant.name;
      img.draggable = false;
      fig.append(img);
      // 미리 불러 두기 (표정 바꿀 때 깜빡임 방지)
      Object.values(faces()).forEach((f) => { if (f && f.url) { const p = new Image(); p.src = f.url; } });
      [...Object.values(faces()), ...Object.values(D.state.theme.assistant.looks || {})].forEach((f) => { if (f && f.url) boxOf(f.url); }); // 테두리도 미리 재 둠
    }
    show(talking ? 'talk' : mood);
    scheduleBlink();
  }

  function scheduleBlink() {
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(() => {
      if (false && img && !talking && mood === 'base' && faces().closed) { // 깜빡임 끔
        show('closed');
        setTimeout(() => { if (!talking && mood === 'base') show('base'); }, 140);
      }
      scheduleBlink();
    }, 3000 + Math.random() * 3500);
  }

  function setMood(m) {
    mood = KO[m] || (MOODS.some(([k]) => k === m) ? m : 'base');
    if (!talking) show(mood);
  }

  // 글자를 한 자씩 찍으며 입을 움직임
  function speak(el, text, finalMood) {
    clearInterval(typeTimer); clearInterval(talkTimer);
    const chars = Array.from(text);
    let i = 0;
    talking = true;
    let open = false;
    talkTimer = setInterval(() => { open = !open; show(open ? 'talk' : 'base'); }, 130);
    el.textContent = '';
    typeTimer = setInterval(() => {
      i += 2;
      el.textContent = chars.slice(0, i).join('');
      el.scrollTop = el.scrollHeight;
      if (i >= chars.length) {
        clearInterval(typeTimer); clearInterval(talkTimer);
        talking = false;
        setMood(finalMood || 'base');
        // 몇 초 뒤엔 다시 기본 표정
        if (mood !== 'base') setTimeout(() => { if (!talking) setMood('base'); }, 6000);
      }
    }, 28);
  }

  // 새 메시지가 오면 한 번만 타자 효과
  function onMessage(msg, el) {
    if (!msg || msg.thinking) { setMood('closed'); return false; }
    if (msg.at && msg.at !== lastTypedAt && Date.now() - new Date(msg.at).getTime() < 15000) {
      lastTypedAt = msg.at;
      speak(el, msg.text, msg.mood);
      return true;
    }
    return false;
  }

  D.face = { MOODS, mount, setMood, onMessage, isTyping: () => talking, rect, solidBox };
})();

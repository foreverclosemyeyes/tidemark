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
    if ((D.state.theme.facesOff || {})[key]) return null; // 꺼 둔 표정의 차례에는 모드 그림으로도 바꾸지 않음
    const thinking = D.state.lastAssistant && D.state.lastAssistant.thinking;
    const id = thinking ? 'think' : key === 'serious' ? 'joker' : key === 'closed' ? 'hurt' : key === 'smile' ? 'plain' : key === 'wink' ? (L.glare ? 'glare' : 'plain') : null;
    return id ? L[id] || null : null;
  };
  // 꺼 둔 표정(설정의 '쓸 표정', 모든 캐릭터 공통)은 기본 표정으로 대신함
  const urlOf = (key) => { const l = lookFor(key); if (l && l.url) return l.url; const f = faces(), off = D.state.theme.facesOff || {}; return ((off[key] ? null : f[key]) || f.base || null)?.url || null; };
  const hidden = () => !!D.state.settings.hideChar;

  // ---------- 그림 맞춰 놓기 ----------
  // 그림 파일마다 캔버스 크기·여백·구도(얼굴만 / 어깨까지 / 세로로 긴 그림)가 달라서, 칸에 그냥 넣으면 캐릭터마다, 같은 캐릭터도 그림마다 머리 자리와 크기가 어긋난다.
  // 그래서 그림에서 머리를 찾아(실루엣이 머리 아래에서 처음 잘록해지는 곳 = 목), 모든 그림의 머리가 같은 자리·같은 크기로 오게 놓는다.
  // 몸은 그 아래로 이어지다가 칸 바닥에서 잘린다 (CSS 의 #asst-figure img.fit 참고).
  const HEAD_PART = 0.72;       // 목을 못 찾았을 때 머리로 보는 비율 (게임 초상화들을 재 보면 0.6~0.8)
  const boxes = new Map(); // 그림 주소 → 잰 값 | null(못 잼) | Promise(재는 중)
  const warmed = new Set(); // 미리 불러 둔 그림 주소
  const SCAN = 640, SEEN = 24; // 잴 때 줄여 그리는 한 변의 최대 길이 · 이 알파값보다 진해야 '보이는 곳'
  const wholeBox = (w, h) => ({ x0: 0, y0: 0, x1: w, y1: h, hy: h * HEAD_PART, hcx: w / 2, hw: w * 0.8 }); // 실루엣이 없는 그림: 그림 전체를 한 덩어리로
  // 알파 자료(RGBA, w×h)에서: 보이는 부분의 테두리 x0·y0·x1·y1, 머리 아래 끝 hy, 머리 가운데 hcx, 머리 폭 hw
  function measureMask(px, w, h) {
    const L = new Int32Array(h).fill(-1), R = new Int32Array(h).fill(-1);
    let x0 = w, y0 = h, x1 = -1, y1 = -1, solid = 0;
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) if (px[i] > SEEN) {
      solid++; if (L[y] < 0) L[y] = x; R[y] = x + 1;
      if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1;
    }
    if (x1 < 0) return null;
    const H = y1 - y0, out = { x0, y0, x1, y1, hy: y0 + H * HEAD_PART, hcx: (x0 + x1) / 2, hw: (x1 - x0) * 0.8 };
    if (solid > w * h * 0.97) return out; // 배경이 꽉 찬 그림(사진 등)은 실루엣이 없음
    // 줄마다의 폭(왼쪽 끝~오른쪽 끝)을 조금 고르게 한 뒤: 위쪽 55% 에서 가장 넓은 줄 = 머리, 거기서 내려가며 폭이 가장 좁아졌다가 다시 20% 넘게 넓어지는 곳 = 목
    const k = Math.max(1, Math.round(H * 0.02)), raw = (y) => (y >= y0 && y < y1 && L[y] >= 0 ? R[y] - L[y] : 0);
    const wide = (y) => { let sum = 0; for (let d = -k; d <= k; d++) sum += raw(y + d); return sum / (2 * k + 1); };
    // from 줄부터 아래로 내려가며 목을 찾음: [목 줄, 머리 폭, 머리에서 가장 넓은 줄, 목의 폭] (못 찾으면 목 줄이 -1)
    const neckFrom = (part) => {
      let yh = y0, wh = 0;
      for (let y = y0; y < y0 + H * part; y++) { const v = wide(y); if (v > wh) { wh = v; yh = y; } }
      let min = wh, ym = yh;
      for (let y = yh; y < y1 - k; y++) {
        const v = wide(y);
        if (v < min) { min = v; ym = y; } else if (min <= wh * 0.85 && v >= min * 1.2) return [ym, wh, yh, min];
      }
      return [min <= wh * 0.85 && ym > yh ? ym : -1, wh, yh, min]; // 목에서 그림이 끝남 (어깨가 없음)
    };
    // 머리는 보통 위쪽 55% 안에서 가장 넓은 줄. 거기서 목을 못 찾으면 그 줄이 머리가 아니라 어깨였을 수 있으니(머리가 작은 그림) 위쪽 30% 에서 한 번 더
    let [neck, wh, yh, min] = neckFrom(0.55);
    if (neck < 0) { const again = neckFrom(0.3); if (again[0] > 0) [neck, wh, yh, min] = again; }
    if (neck > 0) {
      // 잘록한 정도가 얕으면(가장 좁은 곳이 머리 폭의 0.55배보다 넓음) 진짜 목이 아니라 턱 언저리다: 옷깃이나 어깨가 턱 옆까지 올라온 그림.
      // 그때 찾은 곳은 실제 머리 키의 0.83배쯤이라(같은 캐릭터의 다른 그림과 견줘 봄), 얕을수록 최대 1.2배까지 늘려 잡음. 안 그러면 그 캐릭터만 머리가 크게 나옴
      const shallow = Math.min(1, Math.max(0, (min / wh - 0.55) / 0.17));
      const hh = Math.min(H * 0.9, Math.max((neck - y0) * (1 + 0.2 * shallow), H * 0.25)); // 잘못 재서 머리가 터무니없이 작게 잡히면 0.25 까지만 (그 아래는 그림이 너무 커짐)
      out.hy = y0 + hh; out.hcx = (L[yh] + R[yh]) / 2; out.hw = wh;
    }
    return out;
  }
  async function measure(url) {
    try {
      const bmp = await createImageBitmap(await (await fetch(url)).blob());
      const k = Math.min(1, SCAN / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, 0, 0, w, h);
      const m = measureMask(g.getImageData(0, 0, w, h).data, w, h) || wholeBox(w, h);
      const b = { w: bmp.width, h: bmp.height };
      for (const key of Object.keys(m)) b[key] = m[key] / k; // 줄여서 잰 값을 원래 그림 크기로
      return b;
    } catch (e) { console.error('[face box]', e); return null; }
  }
  const boxOf = (url) => {
    if (!boxes.has(url)) boxes.set(url, measure(url).then((b) => { boxes.set(url, b); return b; }));
    return boxes.get(url);
  };
  // u 그림을 틀에 맞춰 놓음. ref = 잰 값을 빌려 올 그림: 표정 그림들은 '기본' 표정의 값을 같이 써서, 표정이 바뀔 때 1px 도 흔들리지 않게 함
  // (캔버스 크기가 기본과 다른 그림은 제 값을 씀)
  function place(u, ref) {
    const apply = (own, base) => {
      if (!img || img.getAttribute('src') !== u) return; // 그사이 다른 그림으로 바뀜
      const b = own && base && own.w === base.w && own.h === base.h ? base : own;
      img.style.visibility = '';
      img.classList.toggle('fit', !!b);
      if (b) [['--nw', b.w], ['--nh', b.h], ['--by', b.y0], ['--bh', b.y1 - b.y0], ['--hh', b.hy - b.y0], ['--hcx', b.hcx]].forEach(([k, v]) => img.style.setProperty(k, String(Math.round(v * 100) / 100)));
      const moved = img._box !== (b || null);
      img._box = b || null;
      if (!moved) return; // 같은 틀(같은 캐릭터의 다른 표정): 달력·말풍선을 다시 맞출 것 없음
      if (D.fitBigCal) D.fitBigCal();
      if (D.bubble) D.bubble.update();
    };
    const own = boxOf(u), base = boxOf(ref);
    if (own instanceof Promise || base instanceof Promise) { // 아직 재는 중: 앞 그림의 틀로 잠깐 잘못 놓이지 않게 가려 둠
      if (img.classList.contains('fit')) img.style.visibility = 'hidden';
      Promise.all([own, base]).then(([a, b]) => apply(a, b));
    } else apply(own, base);
  }
  // 화면에서 캐릭터의 머리가 있는 자리 (말풍선 꼬리는 그 아래 끝 = 목을, 음표는 그 위쪽을 가리킴). 그림이 없으면 null
  function rect() {
    if (!img || !img.isConnected || document.getElementById('asst-figure').hidden) return null;
    const r = img.getBoundingClientRect(), b = img._box;
    if (!r.width) return null;
    if (!b) return new DOMRect(r.left, r.top, r.width, r.height * HEAD_PART);
    const k = r.width / b.w, cx = D.state.theme.assistant.flip ? b.w - b.hcx : b.hcx;
    return new DOMRect(r.left + (cx - b.hw / 2) * k, r.top + b.y0 * k, b.hw * k, (b.hy - b.y0) * k);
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
    }
    // 이 캐릭터의 그림들을 미리 불러 두고 미리 재 둠 (표정이 처음 나올 때 깜빡이지 않게). 캐릭터를 바꿀 때마다 새 그림에 대해 한 번씩
    for (const f of [...Object.values(faces()), ...Object.values(D.state.theme.assistant.looks || {})]) {
      if (!f || !f.url || warmed.has(f.url)) continue;
      warmed.add(f.url);
      const p = new Image(); p.src = f.url;
      boxOf(f.url);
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

  D.face = { MOODS, mount, setMood, onMessage, isTyping: () => talking, rect, measureMask };
})();

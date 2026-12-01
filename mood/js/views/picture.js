// 진료용 요약을 그림(PNG) 한 장으로 만든다. 사진에 저장하거나, 공유하거나, 사진 앱에서 인쇄할 수 있다.
// 아이폰 홈 화면 앱에서는 "PDF · 인쇄"(window.print)를 눌러도 인쇄 화면이 뜨지 않아서 만든 길이다 (사용자의 폰에서 계속 안 뜸, 2026-12-01).
// 내용은 종이용 요약과 같다(printout.js의 summaryParts). 남의 스크립트 없이 캔버스에 직접 그린다: 그림(sheet.js의 SVG)은 색을 종이 색으로 바꿔 그림으로 올리고, 글은 줄을 나눠 쓴다.
import { longDate, today } from '../dates.js';
import { sheet, showSheet } from '../dom.js';
import { T } from '../i18n.js';
import { footText, summaryParts } from './printout.js';

const W = 760, PAD = 44, INNER = W - PAD * 2, RATIO = 2;   // 그림 너비(점), 가장자리 여백, 안쪽 너비, 선명하게 그리려는 배수
// 종이 색. app.css의 인쇄 색(@media print)과 같은 값이다 (그림은 CSS 변수를 못 읽어서 여기 한 번 더 적는다. 바꿀 때는 둘 다 바꾼다).
const PAPER = { '--bg': '#fff', '--text': '#2a2a2a', '--ink': '#3a3a3a', '--muted': '#767676', '--faint': '#b5b5b5', '--line': '#e6e6e6', '--fill': '#f6f6f4', '--line1': '#4fa873' };
const FONT = "-apple-system, 'Apple SD Gothic Neo', 'Pretendard', 'Noto Sans KR', sans-serif";
const paint = (s) => s.replace(/var\((--[\w-]+)\)/g, (m, k) => PAPER[k] || PAPER['--text']);
// esc()로 바꿔 둔 글(&amp; 등)을 원래 글자로
const plain = (html) => { const t = document.createElement('textarea'); t.innerHTML = html; return t.value; };

// SVG 글을 그림으로 (색 변수를 종이 색으로 바꾸고, 글꼴을 정해 준다)
function svgImage(el) {
  const xml = paint(el.outerHTML).replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" font-family="${FONT}"`);
  return new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => fail(new Error('svg'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  });
}

// 요약을 그려서 돌려준다: { blob(PNG), keys(그림의 선·줄 딱지), choices(글 묶음들: [[열쇠, 제목, 켜져 있는지]]) }
export async function summaryPicture(days, since) {
  const p = summaryParts(days, since, INNER, 1);
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const font = (size, weight = 400) => { ctx.font = `${weight} ${size}px ${FONT}`; };
  // 너비에 맞게 줄을 나눈다 (한글은 어느 글자에서나 끊는다)
  const wrap = (text, width) => {
    const lines = [];
    String(text).split('\n').forEach((para) => {
      let line = '';
      [...para].forEach((ch) => { if (line && ctx.measureText(line + ch).width > width) { lines.push(line); line = ch.trimStart(); } else line += ch; });
      lines.push(line);
    });
    return lines;
  };
  // 그릴 것들을 먼저 차례로 모은다: (y) => 그리기. 높이를 다 알아야 캔버스 크기를 정할 수 있다.
  const ops = [];
  let y = PAD;
  const text = (str, x, size, color, o = {}) => {
    const at = y + size;
    ops.push(() => { font(size, o.weight); ctx.fillStyle = PAPER[color]; ctx.textAlign = o.align || 'left'; ctx.fillText(str, x, at); });
  };
  const rule = (color) => { const at = y; ops.push(() => { ctx.fillStyle = PAPER[color]; ctx.fillRect(PAD, at, INNER, 1); }); };

  // 머리말
  text(T('진료용 요약'), PAD, 20, '--text', { weight: 700 });
  text(`Tidemark · ${longDate(today())}`, W - PAD, 10.5, '--muted', { align: 'right' });
  y += 30;
  text(p.period, PAD, 11.5, '--muted');
  y += 24; rule('--faint'); y += 16;

  // 말하고 싶은 것: 옅은 바탕 상자
  if (p.talk.length) {
    font(12.5);
    const lines = p.talk.flatMap((x, i) => wrap(x, INNER - 52).map((l, j) => [j ? '' : `${i + 1}.`, l]));
    const top = y, h = 34 + lines.length * 19;
    ops.push(() => { ctx.fillStyle = PAPER['--fill']; ctx.beginPath(); ctx.roundRect(PAD, top, INNER, h, 8); ctx.fill(); });
    y += 10; text(T('진료 때 말하고 싶은 것'), PAD + 15, 10, '--muted', { weight: 700 }); y += 20;
    lines.forEach(([n, l]) => { if (n) text(n, PAD + 15, 12.5, '--text'); text(l, PAD + 34, 12.5, '--text'); y += 19; });
    y = top + h + 18;
  }

  // 그림: 딱지 대신 선 셋의 이름만 견본과 함께 적고, sheet.js가 준 조각들을 차례로 올린다
  const box = document.createElement('div');
  box.innerHTML = `<div>${p.figure.keys}</div><div>${p.figure.body}</div>`;
  const [keys, body] = box.children;
  let kx = PAD;
  [...keys.querySelectorAll('button[aria-pressed=true]')].filter((b) => ['mood', 'energy', 'conf'].includes(b.dataset.k)).forEach((b) => {
    const at = y, x0 = kx, k = b.dataset.k, name = b.textContent.trim();
    font(10.5);
    ops.push(() => {
      ctx.globalAlpha = k === 'mood' ? 1 : k === 'energy' ? 0.55 : 0.3;
      ctx.fillStyle = PAPER[k === 'mood' ? '--line1' : '--ink']; ctx.fillRect(x0, at + (k === 'mood' ? 4.5 : 5.5), 14, k === 'mood' ? 3 : 1.5);
      ctx.globalAlpha = 1;
    });
    text(name, x0 + 19, 10.5, '--muted');
    kx += 19 + ctx.measureText(name).width + 16;
  });
  if (kx > PAD) y += 20;
  const pics = [];
  for (const node of [...body.children].flatMap((n) => (n.tagName.toLowerCase() === 'svg' ? [n] : [...n.children]))) {
    if (node.tagName.toLowerCase() !== 'svg') { y += 8; text(node.textContent.trim(), PAD, 10, '--muted'); y += 15; continue; }
    const at = y, h = Number(node.getAttribute('height'));
    pics.push(svgImage(node).then((img) => () => ctx.drawImage(img, PAD, at, INNER, h)));
    y += h + 4;
  }
  // 글 묶음: 제목, 가는 줄, 줄들
  p.blocks.forEach(([, title, rows]) => {
    text(title, PAD, 10, '--muted', { weight: 700 }); y += 17; rule('--line'); y += 5;
    rows.forEach(([a, b, kind]) => {
      font(11.5);
      if (kind === 'note') {
        const lines = wrap(plain(b), INNER - 44);
        text(a, PAD, 10.5, '--muted');
        lines.forEach((l) => { text(l, PAD + 44, 11.5, '--text'); y += 17; });
      } else {
        const lines = wrap(plain(b), INNER * 0.56);
        text(plain(a), PAD, 11.5, '--text');
        lines.forEach((l) => { text(l, W - PAD, 11.5, '--muted', { align: 'right' }); y += 17; });
      }
      y += 2;
    });
    y += 12;
  });

  // 꼬리말
  rule('--line'); y += 8;
  font(9);
  wrap(footText(), INNER).forEach((l) => { text(l, PAD, 9, '--faint'); y += 13; });
  y += PAD - 10;

  const drawPics = await Promise.all(pics);
  canvas.width = W * RATIO; canvas.height = Math.ceil(y) * RATIO;
  ctx.scale(RATIO, RATIO);
  ctx.fillStyle = PAPER['--bg']; ctx.fillRect(0, 0, W, y);
  ctx.textBaseline = 'alphabetic';
  [...ops, ...drawPics].forEach((draw) => draw());
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
  return { blob, keys: p.figure.keys, choices: p.choices };
}

// 만든 그림을 보여 주는 화면. 그림을 길게 눌러도 저장·공유·인쇄가 된다 (아이폰이 그림에 주는 메뉴).
// 그림 위에서 넣을 것을 고른다: 딱지를 누르면 그 선·줄·묶음이 빠지거나 들어가고 그림이 다시 만들어진다 (인쇄할 내용을 직접 고르고 싶다고 함, 2026-12-01).
// 요약 화면과 같은 설정이다 (settings.flowOff, settings.sumOff).
export function openPicture(url, keys, choices) {
  sheet.innerHTML = `<div class="sheet-in">
    <div class="sheet-top">
      <button class="txt" data-act="close">${T('닫기')}</button>
      <div class="st"><b>${T('요약 그림')}</b></div>
      <span class="txt"></span>
    </div>
    <div class="sec">${T('넣을 것 (눌러서 빼거나 넣어요)')}</div>
    <div class="flowkeys pickkeys">${keys}${choices.map(([k, title, on]) => `<button type="button" data-act="sumToggle" data-k="${k}" aria-pressed="${on}">${title}</button>`).join('')}</div>
    <button class="btn" data-act="pictureShare" style="margin-bottom:10px">${T('저장 · 공유 · 인쇄')}</button>
    <p class="secnote">${T('누르면 뜨는 화면에서 “이미지 저장”이나 “프린트”를 고르세요. 아래 그림을 길게 눌러도 돼요.')}</p>
    <img class="sumimg" src="${url}" alt="${T('진료용 요약')}">
  </div>`;
  showSheet();
}

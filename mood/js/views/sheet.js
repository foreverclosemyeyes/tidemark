// 흐름 한 장: 기분·에너지 선, 잠, 증상 띠를 같은 가로축에 위아래로 쌓은 그림. 한 줄로 내려 읽으면 같은 날(같은 주)이다.
// 흐름 화면(주·월·3달·년)과 종이용 요약이 이 그림 하나를 같이 쓴다.
// 항목마다 그래프가 따로 있고 진료 탭에 또 다른 그림이 있던 것이 보기 불편하다고 해서 하나로 모았다 (사용자가 정함, 2026-11-25).
// 약은 그림에 그리지 않는다 (안 먹은 날은 요약의 글에 날짜로 나온다), 증상 띠는 그 기간에 있었던 것만 (스트레스·불안은 늘). 그려진 선과 띠는 하나씩 끌 수 있다.
import { MID, SYMPTOMS, customLevel, signed } from '../constants.js';
import { WD, addDays, parse } from '../dates.js';
import { esc } from '../dom.js';
import { T } from '../i18n.js';
import { sampleClinic } from '../sample.js';
import { ui } from '../state.js';
import { customDefs, db, itemOn } from '../store.js';
import { tone } from '../theme.js';

// 점들을 부드러운 곡선으로 잇는다
// 꼭대기·바닥·평평한 구간에서는 기울기를 0으로 두어서(단조 3차 곡선), 선이 값 밖으로 튀지 않고
// 바닥에 닿을 때도 뾰족하게 꺾이지 않고 둥글게 내려앉는다.
export function smoothPath(pts) {
  if (!pts.length) return '';
  const n = pts.length, slope = [], tan = [];
  for (let i = 0; i < n - 1; i++) slope.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) {
    const a = slope[i - 1], b = slope[i];
    if (a == null || b == null) tan.push(0);
    else if (a * b <= 0) tan.push(0);
    else {
      const h0 = pts[i][0] - pts[i - 1][0], h1 = pts[i + 1][0] - pts[i][0];
      tan.push(3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b));
    }
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p1 = pts[i], p2 = pts[i + 1], h = (p2[0] - p1[0]) / 3;
    d += `C${(p1[0] + h).toFixed(1)},${(p1[1] + tan[i] * h).toFixed(1)} ${(p2[0] - h).toFixed(1)},${(p2[1] - tan[i + 1] * h).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

// 기록이 아직 거의 없을 때(3일 미만)는 예시 기록으로 미리 볼 수 있다
const FEW = 3;
export const few = () => Object.keys(db.entries).length < FEW;

// 그림에 쓸 기록: 내 기록, 또는 예시를 보고 있으면 예시. { demo, entries, log }
export function flowSource() {
  const demo = ui.demo && few() ? sampleClinic() : null;
  return { demo: !!demo, entries: demo ? demo.entries : db.entries, log: demo ? demo.log : (db.clinic || {}).log || [] };
}
const avg = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

// 그림의 칸들: start부터 span일씩 count칸 (span 1이면 하루 한 칸, 7이면 한 주 한 칸).
// 칸마다: 점수와 잠은 평균, 스트레스·불안은 평균(반올림), 죽고 싶은 생각·공황·정신병적 증상은 그 칸에서 가장 높았던 값, 생리·내 항목은 하루라도 있으면.
export function columns(start, count, span, src) {
  const customs = customDefs();
  return Array.from({ length: count }, (_, c) => {
    const dates = Array.from({ length: span }, (_, i) => addDays(start, c * span + i)), list = dates.map((d) => src.entries[d]).filter(Boolean);
    const mean = (key) => avg(list.map((e) => e[key]).filter((x) => x != null)), level = (key) => { const m = mean(key); return m == null ? 0 : Math.round(m); };
    const top = (f) => list.reduce((m, e) => Math.max(m, f(e) || 0), 0);
    return {
      start: dates[0], end: dates[span - 1], n: list.length, mood: mean('mood'), energy: mean('energy'), conf: mean('conf'), sleep: mean('sleepMin'),
      stress: level('stress'), anx: level('anx'), si: top((e) => e.si), panic: Math.min(4, top((e) => e.panic)), psy: top((e) => e.psy), period: list.some((e) => e.period) ? 3 : 0,
      custom: Object.fromEntries(customs.map((d) => [d.id, top((e) => customLevel(d, (e.custom || {})[d.id]))])),
      impact: top((e) => e.impact),
      note: span === 1 && list[0] ? list[0].note || '' : '',   // 하루가 한 칸일 때만 그날 메모
      log: src.log.filter((x) => x.date >= dates[0] && x.date <= dates[span - 1]),
    };
  });
}

// cols: columns()가 준 칸들. width: 그림 전체 너비. labels: 아래에 적을 글 [[칸 번호, 글, 'mid'(칸 가운데) | 'left'(칸 왼쪽 끝)], …].
// guides: 세로 줄을 그을 칸 번호들 (주나 달이 바뀌는 자리). pick: 고른 칸 (없으면 null). scale: 글자 크기 배수.
// 돌려주는 것: { keys: 무엇이 그려져 있는지 알려 주는 딱지들 (누르면 그 선·띠가 꺼지고 켜진다. 꺼 둔 것은 settings.flowOff에 남는다), body: 그림 }
// 처음에는 전부 켜져 있고, 필요 없는 것을 사용자가 끈다 (사용자가 정함, 2026-11-25). 설정에서 꺼 둔 기록 항목은 딱지도 없다.
// colors: 요약용. 기분은 색이 있는 굵은 선, 에너지는 밝은 회색 가는 실선, 자신감은 더 옅은 회색 가는 실선으로 그린다. 점선은 쓰지 않는다
// (에너지를 흰색으로 했더니 기분보다 흰 선이 더 눈에 띈다고 해서 둘 다 회색으로 낮췄다, 2026-11-30)
// (의사가 읽을 때 점선이 헷갈린다고 해서 주황·파랑을 넣었다가, 색 대신 흰색·회색으로 나누자고 사용자가 정함, 2026-11-30).
// tall: 그림을 위아래로 키우고 가로 눈금을 촘촘히 긋는다 (종이용. 종이는 너비가 넓어서 화면과 같은 높이로 그리면 납작해 읽기 어렵다고 함, 2026-11-27).
// callouts: 기분이 갑자기 내려가거나 올라간 날에 메모가 있으면 그래프 아래에 띄운 자리에 그 메모를 짧게 적는다 (요약용. 사용자가 요청, 2026-11-27 · 올라간 날도 2026-12-01).
// sundays: 일요일인 칸 번호들. 그 칸 가운데에 옅은 세로 줄을 긋는다 (요약용).
export function sheetHtml({ cols, width, labels = [], guides = [], sundays = [], pick = null, scale = 1, colors = false, tall = false, callouts = false }) {
  const hidden = db.settings.flowOff || [], on = (k) => !hidden.includes(k);
  const n = cols.length, AX = Math.round(22 * scale), W = width - AX, col = W / n, cx = (i) => col * (i + 0.5);
  const fs = (10 * scale).toFixed(1), muted = 'style="fill:var(--muted)"', accent = colors ? 'var(--line1)' : tone('mood', 10) || 'var(--ink)';
  const svg = (h, inner, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} data-n="${n}" width="${width}" height="${h}" viewBox="0 0 ${width} ${h}">${inner}</svg>`;
  const vlines = (h) => sundays.map((i) => `<line x1="${cx(i).toFixed(1)}" x2="${cx(i).toFixed(1)}" y1="0" y2="${h}" style="stroke:var(--line)"/>`).join('') + guides.map((i) => `<line x1="${(col * i).toFixed(1)}" x2="${(col * i).toFixed(1)}" y1="0" y2="${h}" style="stroke:var(--line)" stroke-opacity=".6"/>`).join('')
    + (pick == null ? '' : `<line x1="${cx(pick).toFixed(1)}" x2="${cx(pick).toFixed(1)}" y1="0" y2="${h}" style="stroke:var(--muted)"/>`);
  const grid = (ticks, y) => ticks.map(([v, label]) => `<line x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" style="stroke:var(--line)"/>
    <text x="${W + 6}" y="${(y(v) + 3.5).toFixed(1)}" font-size="${fs}" ${muted}>${label}</text>`).join('');
  // 값이 있는 칸들을 잇는다. 하나뿐이면 점으로.
  const line = (key, y, width2, style) => {
    const pts = cols.map((c, i) => (c[key] == null ? null : [cx(i), y(c[key])])).filter(Boolean);
    return pts.length > 1 ? `<path d="${smoothPath(pts)}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${width2}" ${style}/>`
      : pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" ${style.replace('stroke', 'fill')}/>`).join('');
  };
  const xText = (y) => labels.map(([i, text, at]) => `<text x="${(at === 'mid' ? cx(i) : col * i).toFixed(1)}" y="${y}" font-size="${fs}"${at === 'mid' ? ' text-anchor="middle"' : ''} ${muted}>${text}</text>`).join('');

  // 1. 기분·에너지·자신감. 눈금은 −5~+5로 적고(저장 값 0~10의 가운데가 0), 0인 가로줄은 조금 진하게 그어 위아래가 바로 보이게 한다. 약을 바꾼 날과 진료일은 세로선.
  const H = tall ? 196 : 120, yS = (v) => 6 + (1 - v / 10) * (H - 12);
  const anyLog = cols.some((c) => c.log.length);
  // 색으로 그릴 때도 굵기는 다르게 둔다 (흑백으로 뽑아도 기분 선이 구분되게)
  const LINES = [colors ? ['conf', T('자신감'), 1.3, 'style="stroke:var(--ink)" stroke-opacity=".3"', '<i style="opacity:.3"></i>']
    : ['conf', T('자신감'), 1.4, 'style="stroke:var(--ink)" stroke-opacity=".55" stroke-dasharray="5 4"', '<i class="dash"></i>'],
  colors ? ['energy', T('에너지'), 1.3, 'style="stroke:var(--ink)" stroke-opacity=".55"', '<i style="opacity:.55"></i>']
    : ['energy', T('에너지'), 1.4, 'style="stroke:var(--ink)" stroke-opacity=".55"', '<i style="opacity:.55"></i>'],
    ['mood', T('기분'), colors ? 3.4 : 2.6, `style="stroke:${accent}"`, `<i style="background:${accent};height:3px"></i>`]].filter(([k]) => itemOn(k));
  const marks = !on('log') ? '' : cols.map((c, i) => c.log.map((x) => `<line x1="${cx(i).toFixed(1)}" x2="${cx(i).toFixed(1)}" y1="0" y2="${H}" style="stroke:var(--${x.kind === 'med' ? 'ink' : 'muted'})" stroke-opacity="${x.kind === 'med' ? 0.8 : 0.5}"${x.kind === 'med' ? '' : ' stroke-dasharray="3 3"'}/>`).join('')).join('');
  const shown = LINES.filter(([k]) => on(k));
  // 기분이 높은 날 가운데 "그 기분 때문에 생활이 달라졌다"고 적은 날: 기분 선의 그 점에 고리(조금) 또는 크게 채운 점(많이).
  // 그냥 신난 날과 구분해서 보이게 하려는 것이다 (constants.js의 IMPACT).
  const anyImpact = itemOn('mood') && cols.some((c) => c.impact && c.mood != null);
  const impacts = !anyImpact || !on('impact') || !shown.some(([k]) => k === 'mood') ? '' : cols.map((c, i) => (c.impact && c.mood != null
    ? `<circle class="flow-impact" cx="${cx(i).toFixed(1)}" cy="${yS(c.mood).toFixed(1)}" r="${c.impact > 1 ? 6.2 : 4.4}" stroke-width="2.2" style="stroke:${c.impact > 1 ? 'var(--bg)' : accent};fill:${c.impact > 1 ? accent : 'var(--bg)'}"/>` : '')).join('');
  // 기분이 갑자기 달라진 날의 메모. "갑자기"는 앞의 기록(사흘 안)보다 JUMP 이상 내려가거나 올라간 날로 본다 (근거 없이 내가 정한 기준).
  // 글은 그래프를 가리지 않게 그래프 밖의 빈 자리에 적고, 그 점에서 가는 점선으로 잇는다: 올라간 날은 그래프 위에, 내려간 날은 그래프 아래(잠 그래프와의 사이)에.
  // 위아래로 나누면 한 구간에 메모가 몰려도 덜 겹친다 (2026-12-02). 그래도 옆의 글과 겹치면 줄을 바꿔 쌓고, 제 쪽에 자리가 없으면 반대쪽에 둔다.
  // 글 앞에는 날짜와 요일을 붙인다 ("11/27(금) …"): 어느 날의 메모인지, 아래 메모 목록의 어느 줄과 같은 것인지 바로 맞춰 볼 수 있게.
  // 글은 자리가 좁아 잘리므로, 요약 화면에서는 글을 누르면 그날의 메모 전체가 뜬다 (main.js).
  // 거쳐 온 것: 그래프 안에 글을 적었더니 폰에서 그래프를 가렸고, 번호만 찍고 글을 따로 적었더니 번호를 찾아 읽어야 해서 읽기 어려웠다 (2026-12-01).
  const JUMP = 2, MAX_NOTES = 6, ROWS = W < 420 ? 3 : 2, fsn = 10 * scale, rowH = fsn + 6, NOTE_LEN = W < 420 ? 9 : 18;
  const brief = (note) => { const t = String(note).split(/[.\n!?,·]/)[0].trim(); return t.length > NOTE_LEN ? `${t.slice(0, NOTE_LEN - 1)}…` : t; };
  const dayOf = (date) => { const d = parse(date); return `${d.getMonth() + 1}/${d.getDate()}(${WD()[d.getDay()]})`; };
  const noteW = (t) => (t.length + 5.5) * fsn * 0.95 + 4;
  const jumps = !callouts || !shown.some(([k]) => k === 'mood') ? [] : cols.map((c, i) => {
    if (c.mood == null || !c.note) return null;
    const before = cols.slice(Math.max(0, i - 3), i).reverse().find((p) => p.mood != null);
    return before && Math.abs(c.mood - before.mood) >= JUMP ? { i, up: c.mood > before.mood, by: Math.abs(c.mood - before.mood), date: c.start, text: brief(c.note) } : null;
  }).filter((d) => d && d.text).sort((x, y) => y.by - x.by).slice(0, MAX_NOTES);
  // 크게 달라진 날부터 자리를 잡는다: 글의 가운데는 그 점의 바로 위나 아래(그림 밖으로 나가면 안쪽으로 당김), 줄은 그래프에 가까운 쪽부터 겹치지 않는 첫 줄.
  const placed = [];
  jumps.forEach((d) => {
    const w = noteW(d.text), tx = Math.max(w / 2, Math.min(W - w / 2, cx(d.i)));
    const free = (top) => Array.from({ length: ROWS }, (_, k) => k).find((k) => placed.every((o) => o.top !== top || o.row !== k || Math.abs(o.tx - tx) > (o.w + w) / 2 + 8));
    const spot = [d.up, !d.up].map((top) => [top, free(top)]).find(([, row]) => row != null);
    if (spot) placed.push({ ...d, w, tx, top: spot[0], row: spot[1] });
  });
  const rowsOf = (top) => Math.max(0, ...placed.filter((o) => o.top === top).map((o) => o.row + 1));
  const upper = rowsOf(true) ? rowsOf(true) * rowH + 6 : 0, band = rowsOf(false) ? rowsOf(false) * rowH + 10 : 0;
  // 글의 밑줄 자리 (그래프 좌표: 0이 그래프 맨 위, H가 맨 아래. 위쪽 글은 0보다 위에 있다)
  const baseY = (o) => (o.top ? -8 - o.row * rowH : H + 13 + o.row * rowH + fsn);
  // 줄을 먼저 긋고 글을 그 위에 올린다. 글 둘레는 바탕색으로 둘러서 다른 글로 가는 줄이 지나가도 읽힌다.
  const notes = placed.map((o) => {
    const x = cx(o.i), y = yS(cols[o.i].mood);
    return `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${(y + (o.top ? -5 : 5)).toFixed(1)}" y2="${(o.top ? baseY(o) + 3 : baseY(o) - fsn).toFixed(1)}" stroke-width="0.8" stroke-dasharray="2 2.5" style="stroke:var(--muted)"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" stroke-width="1.6" style="fill:${accent};stroke:var(--bg)"/>`;
  }).join('') + placed.map((o) => `<text class="flow-note" data-date="${o.date}" x="${o.tx.toFixed(1)}" y="${baseY(o).toFixed(1)}" font-size="${fsn.toFixed(1)}" text-anchor="middle" stroke-width="3.5" stroke-linejoin="round" style="fill:var(--text);stroke:var(--bg);paint-order:stroke"><tspan style="fill:var(--muted)">${dayOf(o.date)}</tspan> ${esc(o.text)}</text>`).join('');
  // 일요일 세로 줄의 날짜를 그래프 맨 위에도 적는다 ("11/29 (일)"): 맨 아래 날짜까지 눈을 내리지 않아도 그 줄이 무엇이고 며칠인지 보이게 (2026-12-02)
  const sunH = sundays.length ? fsn + 6 : 0, lift = sunH + upper;
  const sunText = sundays.map((i) => { const [, text] = labels.find(([j]) => j === i) || []; return text ? `<text x="${cx(i).toFixed(1)}" y="${(-upper - 5).toFixed(1)}" font-size="${fsn.toFixed(1)}" text-anchor="middle" ${muted}>${text}</text>` : ''; }).join('');
  const chart = !shown.length ? '' : svg(lift + H + 6 + band, `<g transform="translate(0 ${lift.toFixed(1)})">${vlines(H)}${grid((tall ? [1, 3, 5, 7, 9] : [0, 5, 10]).map((v) => [v, signed(v)]), yS)}<line class="flow-zero" x1="0" x2="${W}" y1="${yS(MID).toFixed(1)}" y2="${yS(MID).toFixed(1)}" style="stroke:var(--faint)"/>${marks}
    ${shown.map(([k, , w, style]) => line(k, yS, w, style)).join('')}${impacts}${notes}${sunText}</g>`, 'flow-chart');

  // 2. 잠. 눈금은 보통 0~12시간이고, 이 기간에 12시간 넘게 잔 칸이 있으면 16시간, 그것도 넘으면 20시간까지로 늘린다
  // (12시간에서 잘려 보였다. 주말에 15시간씩 자기도 한다고 해서 늘림, 2026-12-02. 20시간을 넘는 값은 맨 위에 붙는다).
  const longest = Math.max(0, ...cols.map((c) => c.sleep || 0)), topH = longest > 960 ? 20 : longest > 720 ? 16 : 12, top = topH * 60;
  const SH = tall ? 64 : 54, yZ = (m) => 4 + (1 - Math.min(m, top) / top) * (SH - 8);
  const sleep = itemOn('sleep') && on('sleep') ? `<div class="yrow"><span>${T('수면')}</span></div>${svg(SH, `${vlines(SH)}${grid((tall && scale < 1.2 ? [0, 1, 2, 3, 4] : [0, 2, 4]).map((k) => k * topH / 4).map((h) => [h * 60, String(h)]), yZ)}${line('sleep', yZ, 2, 'style="stroke:var(--ink)"')}`)}` : '';

  // 3. 증상 줄: 위의 선들과 같은 말투로, 단계(0~4)를 부드러운 선과 그 아래 옅은 면으로 그린다. 높이 솟은 곳이 심했던 때다.
  // 스트레스·불안은 늘 있고, 나머지는 이 기간에 한 번이라도 있었을 때만.
  // (칸마다 네모를 놓고 진하기나 높이로 구분해 봤는데 못생겼다고 함, 2026-11-27.)
  const SH2 = tall ? 30 : 24, yL = (v) => SH2 - 1.5 - (v / 4) * (SH2 - 4);
  const pickLine = pick == null ? '' : `<line x1="${cx(pick).toFixed(1)}" x2="${cx(pick).toFixed(1)}" y1="0" y2="${SH2}" style="stroke:var(--muted)"/>`;
  const strip = (name, levelOf) => {
    const d = smoothPath(cols.map((c, i) => [cx(i), yL(levelOf(c) || 0)]));
    return `<div class="yrow"><span>${name}</span>${svg(SH2, `<line x1="0" x2="${W}" y1="${SH2 - 0.5}" y2="${SH2 - 0.5}" style="stroke:var(--line)"/>
      <path d="${d}L${cx(n - 1).toFixed(1)} ${SH2}L${cx(0).toFixed(1)} ${SH2}Z" style="fill:var(--ink)" fill-opacity=".16"/>
      <path d="${d}" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--ink)" stroke-opacity=".8"/>${pickLine}`, 'flow-strip')}</div>`;
  };
  // 생리처럼 "있었다 · 없었다"만 있는 것은 이어진 날들을 가는 줄 하나로 잇는다
  const span = (name, has) => {
    const runs = [];
    cols.forEach((c, i) => { if (!has(c)) return; const last = runs[runs.length - 1]; if (last && last[1] === i - 1) last[1] = i; else runs.push([i, i]); });
    return `<div class="yrow"><span>${name}</span>${svg(8, `<line x1="0" x2="${W}" y1="4" y2="4" style="stroke:var(--line)"/>${runs.map(([a, b]) => `<line x1="${(col * a + 1.5).toFixed(1)}" x2="${Math.max(col * a + 1.6, col * (b + 1) - 1.5).toFixed(1)}" y1="4" y2="4" stroke-width="5" stroke-linecap="round" style="stroke:var(--ink)" stroke-opacity=".7"/>`).join('')}${pickLine}`, 'flow-span')}</div>`;
  };
  const seen = (f) => cols.some((c) => f(c));
  // [열쇠, 이름, 칸의 값, 그리는 법(없으면 막대)] 가운데 이 기간에 나올 것들
  const STRIPS = [
    ...SYMPTOMS.filter(([k]) => itemOn(k) && (k !== 'si' || seen((c) => c.si))).map(([k, name]) => [k, name, (c) => c[k]]),
    ...(itemOn('panic') && seen((c) => c.panic) ? [['panic', T('공황'), (c) => c.panic]] : []),
    ...(itemOn('psy') && seen((c) => c.psy) ? [['psy', T('정신병적 증상'), (c) => c.psy]] : []),
    ...(itemOn('period') && seen((c) => c.period) ? [['period', T('생리'), (c) => c.period, span]] : []),
    ...customDefs().filter((d) => seen((c) => c.custom[d.id])).map((d) => [`c:${d.id}`, esc(d.name), (c) => c.custom[d.id]]),
  ];
  const strips = STRIPS.filter(([k]) => on(k)).map(([, name, f, draw = strip]) => draw(name, f)).join('');

  // 딱지: 선은 견본과 함께, 나머지는 이름만. 꺼 둔 것은 흐리게.
  const chip = (k, name, mark = '') => `<button type="button" data-act="flowToggle" data-k="${esc(k)}" aria-pressed="${on(k)}">${mark}${name}</button>`;
  const keys = [
    ...LINES.slice().reverse().map(([k, name, , , mark]) => chip(k, name, mark)),
    itemOn('sleep') ? chip('sleep', T('수면')) : '',
    ...STRIPS.map(([k, name]) => chip(k, name)),
    anyImpact ? chip('impact', T('생활이 달라진 날'), `<i class="ring" style="border-color:${accent}"></i>`) : '',
    anyLog ? chip('log', T('약 변경 · 진료'), '<i class="bar"></i>') : '',
  ].join('');
  const body = `${chart}${sleep}${strips}`;
  return { keys, body: body ? `${body}${svg(Math.round(16 * scale), xText(Math.round(12 * scale)), 'flow-x')}` : '' };
}

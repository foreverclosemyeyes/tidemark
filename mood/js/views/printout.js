// 진료용 요약 한 장. 두 가지 모양으로 낸다: 폰에서 의사에게 바로 보여 주는 화면(openSummary)과, 종이·PDF용 한 장(printoutHtml).
// 읽는 사람은 의사다 (진료 몇 분 안에 훑어본다). 담는 것: 본인이 말하고 싶은 것, 그림, 약, 눈에 띄는 날, 메모.
// 평균 숫자 칸과 진료·약 변경 기록은 넣지 않는다 (숫자는 그림에서 보이고, 변경 기록은 의사가 이미 갖고 있다고 사용자가 뺌, 2026-11-27).
// 그림은 흐름 탭과 같은 한 장(sheet.js)이다. 앱이 풀이한 글(신호·읽기)은 넣지 않고 적은 것만 넣는다.
import { brief, summary } from '../analysis.js';
import { DISCLAIMER, LEVELS } from '../constants.js';
import { WD, longDate, md, parse, today } from '../dates.js';
import { esc, sheet, showSheet } from '../dom.js';
import { F, T } from '../i18n.js';
import { db, itemOn } from '../store.js';
import { fontScale } from '../theme.js';
import { clinicData, shortDate, summaryRows } from './clinic.js';
import { columns, flowSource, sheetHtml } from './sheet.js';

const PAGE = 600;   // 종이의 그림 너비 (가로 A4의 왼쪽 단 너비쯤). 그림은 단 너비에 맞춰 늘거나 준다.
const BIG = 1.3;     // 요약 화면의 그림 글씨를 키우는 배수 (근거 없이 눈으로 정함)
const DAILY = 10;   // 이 날 수까지는 날마다 날짜를 적고, 넘으면 일요일마다 적는다

// 화면 · 종이 · 그림(picture.js)이 같이 쓰는 내용. days: 오늘까지 며칠을 담을지. since: "지난 진료부터"로 뽑을 때 그 진료일 (아니면 ''). width·scale: 그림 너비와 글자 크기 배수.
// 돌려주는 것: { period(기간 글), figure(sheetHtml의 결과), talk(말하고 싶은 것들. 숨겼으면 빈 목록), blocks: [[열쇠, 제목, 줄들]] (줄은 [왼쪽, 오른쪽] 또는 [날짜, 글, 'note']),
//   hidden: [[열쇠, 제목]] (내용은 있는데 사용자가 숨긴 묶음), choices: [[열쇠, 제목, 켜져 있는지]] (내용이 있는 묶음 전부) }
// 묶음은 요약 화면에서 하나씩 숨길 수 있고(settings.sumOff), 숨긴 것은 종이에도 안 나온다 (요약에서도 끄고 싶은 것을 쉽게 끄게 해 달라고 함, 2026-11-30).
export function summaryParts(days, since, width, scale) {
  const s = summary(days), r = summaryRows(s);
  // 하루가 한 칸. 일요일마다 날짜를 "11/29 (일)"처럼 적고 세로 줄을 긋는다 (짧은 기간은 날마다 날짜). 요약에는 일요일이 표시돼 있으면 좋겠다고 사용자가 요청 (2026-12-01).
  const cols = columns(s.dates[0], s.dates.length, 1, flowSource());
  const daily = days <= DAILY, sundays = cols.map((_, i) => i).filter((i) => parse(cols[i].start).getDay() === 0);
  const day = (i) => (parse(cols[i].start).getDay() === 0 ? F('{0} (일)', shortDate(cols[i].start)) : shortDate(cols[i].start));
  const labels = (daily ? cols.map((_, i) => i) : sundays).map((i) => [i, day(i), 'mid']);
  const count = ([name, n]) => [esc(name), F('{0}일', n)];
  const first = md(parse(s.dates[0])), last = md(parse(s.dates[s.dates.length - 1]));
  const off = db.settings.sumOff || [], talk = clinicData().notes;
  const all = [
    ['brief', T('말로 전할 때 · 기록 요약'), brief(s).map(([k, v]) => [k, esc(v), 'note'])],
    ['meds', T('약 (먹은 날)'), itemOn('meds') ? r.meds.map(([name, v]) => [esc(name), v]) : []],
    ['fx', T('부작용'), itemOn('fx') ? s.fx.map(count) : []],
    ['flags', T('눈에 띄는 날'), r.flags],
    ['psy', T('정신병적 증상'), itemOn('psy') ? s.psych.map(count) : []],
    ['signs', T('기분이 높았던 날 체크한 항목'), s.signs.map(count)],
    ['notes', T('메모'), s.notes.map(([d, note]) => [`${shortDate(d)}(${WD()[parse(d).getDay()]})`, esc(note), 'note'])],
  ].filter(([, , rows]) => rows.length);
  return {
    period: `${since ? F('지난 진료 {0} → 오늘 {1}', first, last) : `${first} – ${last}`} · ${F('기록 {0}일 / {1}일', s.got.length, s.dates.length)}`,
    figure: sheetHtml({ cols, width, scale, labels, sundays, colors: true, tall: true, callouts: true }),
    talk: off.includes('talk') ? [] : talk,
    blocks: all.filter(([k]) => !off.includes(k)),
    hidden: [...(talk.length ? [['talk', T('진료 때 말하고 싶은 것')]] : []), ...all.map(([k, title]) => [k, title])].filter(([k]) => off.includes(k)),
    choices: [...(talk.length ? [['talk', T('진료 때 말하고 싶은 것')]] : []), ...all.map(([k, title]) => [k, title])].map(([k, title]) => [k, title, !off.includes(k)]),
  };
}
export const footText = () => `${T('본인이 휴대폰에 날마다 직접 적은 기록이에요 · 위아래로 같은 자리가 같은 날 · 증상은 높이 솟을수록 심했던 날')} · ${F('증상은 {0}~{1} 다섯 단계로 적은 것', LEVELS[0], LEVELS[4])}. ${DISCLAIMER}`;

// 종이·PDF용: 가로 A4에 왼쪽 그림, 오른쪽 글
export function printoutHtml(days, since) {
  const p = summaryParts(days, since, PAGE, 1);
  const block = ([, title, rows]) => `<section class="po-block"><h3>${title}</h3>${rows.map(([a, b, kind]) => (kind === 'note'
    ? `<div class="po-line"><small>${a}</small>${b}</div>` : `<div class="po-row"><span>${a}</span><span>${b}</span></div>`)).join('')}</section>`;
  return `
    <header class="po-head"><div><h1>${T('진료용 요약')}</h1><p>${p.period}</p></div>
      <div class="po-brand">Tidemark<small>${longDate(today())}</small></div></header>
    <div class="po-main">
      <div class="po-figs"><div class="flowkeys">${p.figure.keys}</div>${p.figure.body}</div>
      <div class="po-side">
        ${p.talk.length ? `<section class="po-talk"><h3>${T('진료 때 말하고 싶은 것')}</h3><ol>${p.talk.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>` : ''}
        ${p.blocks.map(block).join('')}
      </div>
    </div>
    <footer class="po-foot">${footText()}</footer>`;
}

// 폰에서 의사에게 바로 보여 주는 화면 (뽑기 번거로워서 폰으로 보여 드린다고 사용자가 요청, 2026-11-27). 종이와 같은 내용을 한 줄로 세운다.
// 보여 주기 전에 필요 없는 것을 여기서 바로 끈다: 그림 위의 딱지를 누르면 그 선·줄이 꺼지고(흐름 탭과 같은 설정), 묶음 제목 옆의 "숨기기"를 누르면 그 묶음이 빠진다.
// 숨긴 묶음은 맨 아래에 이름이 남아서 누르면 다시 나온다.
export function openSummary(days, since) {
  // 남이 내 폰을 들여다보는 화면이라 그림의 글씨(눈금·날짜·메모)를 다른 화면보다 크게 그린다 (작아서 보기 힘들겠다고 함, 2026-12-02)
  const scale = fontScale() * BIG, p = summaryParts(days, since, Math.max(200, Math.min(sheet.clientWidth || window.innerWidth, 480) - 32 - 32), scale);
  const hide = (k) => `<button type="button" class="hide" data-act="sumToggle" data-k="${k}">${T('숨기기')}</button>`;
  const block = ([k, title, rows]) => `<div class="sec">${title}${hide(k)}</div><section class="card list">${rows.map(([a, b, kind]) => (kind === 'note'
    ? `<div class="li say note"><small>${a}</small>${b}</div>` : `<div class="li"><span class="lk">${a}</span><span class="lv">${b}</span></div>`)).join('')}</section>`;
  sheet.innerHTML = `<div class="sheet-in show">
    <div class="sheet-top">
      <button class="txt" data-act="close">${T('닫기')}</button>
      <div class="st"><b>${T('진료용 요약')}</b></div>
      <button class="txt" data-act="pictureSummary">${T('그림')}</button>
    </div>
    <p class="secnote top-note">${p.period}<br>${T('두 손가락으로 벌리면 크게 볼 수 있어요.')}</p>
    ${p.talk.length ? `<div class="sec">${T('진료 때 말하고 싶은 것')}${hide('talk')}</div><section class="card list">${p.talk.map((x, i) => `<div class="li say"><b>${i + 1}.</b> ${esc(x)}</div>`).join('')}</section>` : ''}
    ${p.figure.body ? `<div class="flowkeys">${p.figure.keys}</div><section class="card flow">${p.figure.body}</section><section class="card list" id="note-full" hidden></section>` : ''}
    ${p.blocks.map(block).join('')}
    ${p.hidden.length ? `<div class="sec">${T('숨긴 것 (누르면 다시 보여요)')}</div><div class="flowkeys">${p.hidden.map(([k, title]) => `<button type="button" data-act="sumToggle" data-k="${k}" aria-pressed="false">${title}</button>`).join('')}</div>` : ''}
    <p class="foot">${footText()}</p>
  </div>`;
  showSheet();
}

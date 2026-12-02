// 시작점: 누르기·입력 처리와 앱 시작
import { aiSummary } from './analysis.js';
import { VERSION } from './config.js';
import { addDays, longDate, today } from './dates.js';
import { $, app, closeSheet, copyText, enterApp, esc, sheet, sheetOpen, toTop, toast } from './dom.js';
import { exportData, giveFile, hasAlarms, importData, makeIcs, remind, snoozeBackup } from './files.js';
import { F, T } from './i18n.js';
import { lockNow, removePin, setPin } from './lock.js';
import { addDose, medKey, medsFor, normDose, setMeds, sugHtml } from './meds.js';
import { askAi, setAiKey } from './ai.js';
import { countVisit } from './count.js';
import { render } from './render.js';
import { onSwipe, slide } from './swipe.js';
import { clinicView, standalone, trend, ui } from './state.js';
import { CARE_ITEMS, signed } from './constants.js';
import { careOn, careUnasked, db, save } from './store.js';
import { applyFont, applyTheme, themeQuery } from './theme.js';
import { aiHtml, clinicData, clinicDays, clinicSince, openAiKey, openLog, summaryText } from './views/clinic.js';
import { notesListHtml, openNotes } from './views/notes.js';
import { SLIDERS, cafHead, fxHtml, medsHtml, psychHtml, openRecord, saveEntry, sleepHtml, syncForm } from './views/record.js';
import { openPicture, summaryPicture } from './views/picture.js';
import { openSummary, printoutHtml } from './views/printout.js';
import { openWelcome } from './views/welcome.js';
import { openSettings } from './views/settings.js';
import { canShift, shiftTrend, trendRange } from './views/trend.js';

themeQuery.addEventListener('change', () => { applyTheme(); if (!sheetOpen()) render(); });

// 약 먹은 기록을 고칠 목록: 기록 화면이 열려 있으면 그 초안, 아니면 보고 있는 날짜의 저장된 목록
const doseList = () => (ui.draft ? ui.draft.meds : medsFor(ui.selected).map((m) => ({ ...m })));
function commitDoses(list) {
  if (ui.draft) { $('#meds').innerHTML = medsHtml(); return; }
  setMeds(ui.selected, list);
  render();
}

// 설정 화면을 스크롤 자리를 지킨 채 다시 그린다
// 보고 있는 날의 기록. 아직 없으면 빈 기록을 만든다 (그날 먹었다고 눌러 둔 약은 기록 안으로 옮긴다).
function dayEntry() {
  const d = ui.selected, e = db.entries[d] || (db.entries[d] = { date: d, meds: (db.taken[d] || []).slice(), signs: {}, note: '' });
  delete db.taken[d];
  return e;
}

let picture = null, pictureUrl = '';   // 방금 만든 요약 그림과 그 주소 (pictureSummary)
let aboutTaps = [];   // 버전 글자를 누른 시각들 (aboutTap)

// 인쇄할 한 장을 지금 기록으로 채운다 (단추를 누를 때와, 브라우저 메뉴로 인쇄할 때). 잠겨 있으면 비워 둔다.
function fillPrintout() {
  $('#printout').innerHTML = $('.lock') ? '' : printoutHtml(clinicDays(), clinicSince());
}

// 요약을 그림으로 만들어 그 화면을 띄운다. 이미 떠 있으면(넣을 것을 바꿨을 때) 보던 자리를 지킨다.
async function drawPicture() {
  const y = $('#sheet .sumimg') ? sheet.scrollTop : 0;
  try {
    const made = await summaryPicture(clinicDays(), clinicSince());
    picture = made.blob;
    if (pictureUrl) URL.revokeObjectURL(pictureUrl);
    pictureUrl = URL.createObjectURL(picture);
    openPicture(pictureUrl, made.keys, made.choices);
    sheet.scrollTop = y;
  } catch (e) { toast(`${T('요약을 만들지 못했어요')} (${VERSION}: ${e.message})`); }
}

// 진료용 요약 화면이 떠 있으면 보던 자리를 지킨 채 다시 그린다 (그 화면에서 선이나 묶음을 껐을 때). 요약 그림이 떠 있으면 그림을 다시 만든다.
function redrawSummary() {
  if ($('#sheet .sumimg')) { drawPicture(); return; }
  if (!$('#sheet .show')) return;
  const y = sheet.scrollTop;
  openSummary(clinicDays(), clinicSince());
  sheet.scrollTop = y;
}

function redrawSettings() {
  const y = sheet.scrollTop;
  openSettings();
  sheet.scrollTop = y;
}

// ---------- 이벤트 ----------
const actions = {
  tab: (el) => { if (ui.tab === el.dataset.tab) return; ui.tab = el.dataset.tab; toTop(); render(); enterApp(); },
  color: (el) => { db.settings.color = el.dataset.colorPick; save(); applyTheme(); render(); openSettings(); },
  theme: (el) => { db.settings.theme = el.dataset.themePick; save(); applyTheme(); render(); openSettings(); },
  doseAdd: (el) => { const list = doseList(); addDose(list, el.dataset.med); commitDoses(list); },
  doseDel: (el) => { const list = doseList(); list.splice(Number(el.dataset.i), 1); commitDoses(list); },
  ics: async () => {
    if (!hasAlarms()) { toast(T('알림 시간을 먼저 정해 주세요')); return; }
    await giveFile('tide-reminders.ics', makeIcs(), 'text/calendar');
  },
  // 기록 화면의 부작용 칸: 스위치로 펼치고 접기(접으면 고른 것도 비운다), 목록에 없는 것 직접 더하기
  fxToggle: () => {
    const d = ui.draft;
    d.fxOpen = !d.fxOpen;
    if (!d.fxOpen) d.fx = {};
    $('#fx').innerHTML = fxHtml();
  },
  fxAdd: () => {
    const name = $('#fx-new').value.trim();
    if (!name) return;
    const mine = db.settings.fxCustom || (db.settings.fxCustom = []);
    if (!mine.includes(name)) { mine.push(name); save(); }
    ui.draft.fx[`c:${name}`] = true;
    $('#fx').innerHTML = fxHtml();
  },
  // 내 항목: 0~10 값을 다시 비우기 (기록 화면), 새 항목 종류 고르기 · 더하기 · 지우기 (설정)
  customClear: (el) => {
    const k = el.dataset.k, input = sheet.querySelector(`input[type=range][data-custom="${k}"]`), out = $(`#cv-${k}`);
    ui.draft.custom[k] = null;
    input.classList.add('unset');
    out.textContent = T('기록 없음'); out.classList.add('unset');
  },
  customType: (el) => {
    document.querySelectorAll('[data-act=customType]').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    $('#cu-unit').hidden = el.dataset.t !== 'number';
  },
  customAdd: () => {
    const name = $('#cu-name').value.trim(), type = document.querySelector('[data-act=customType][aria-pressed=true]').dataset.t;
    if (!name) { toast(T('항목 이름을 적어 주세요')); return; }
    const list = db.settings.custom || (db.settings.custom = []);
    list.push({ id: `u${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, name, type, unit: type === 'number' ? $('#cu-unit').value.trim() : '' });
    save(); render(); redrawSettings();
  },
  customDel: (el) => {
    if (!confirm(T('이 항목을 목록에서 지울까요? 이미 적어 둔 값은 기록에 남아 있지만 화면에는 안 보여요.'))) return;
    db.settings.custom = (db.settings.custom || []).filter((c) => c.id !== el.dataset.id);
    save(); render(); redrawSettings();
  },
  psyAdd: () => {
    const name = $('#psy-new').value.trim();
    if (!name) return;
    const mine = db.settings.psyCustom || (db.settings.psyCustom = []);
    if (!mine.includes(name)) { mine.push(name); save(); }
    ui.draft.psych[`c:${name}`] = true;
    $('#psych').innerHTML = psychHtml();
  },
  // 오늘 화면의 "+ 공황": 기록 화면을 열지 않고 바로 한 번을 더한다 (그날 기록이 없으면 그 한 줄만 있는 기록을 만든다)
  panicAdd: () => {
    const e = dayEntry();
    e.panic = (e.panic || 0) + 1;
    e.updatedAt = new Date().toISOString();
    save(); render();
    toast(F('공황 {0}번째를 적었어요', e.panic));
  },
  // 오늘 화면의 생리 줄: 누르면 바로 켜지고 꺼진다. 껐을 때 그날에 다른 기록이 하나도 없으면 그날 기록을 지운다.
  periodToggle: () => {
    const e = dayEntry(), plain = ['date', 'meds', 'signs', 'note', 'updatedAt', 'period'];
    e.period = !e.period;
    e.updatedAt = new Date().toISOString();
    const empty = !e.period && !e.note && !e.meds.length && !Object.keys(e.signs || {}).length && !Object.keys(e).some((k) => !plain.includes(k) && e[k] != null && e[k] !== false);
    if (empty) delete db.entries[e.date];
    save(); render();
  },
  welcomeNext: () => slide(sheet, 1, () => openWelcome(1)),
  // 방문 수 세기에서 이 폰을 빼거나 다시 넣는다: 설정 맨 아래의 버전 글자를 3초 안에 다섯 번 누른다.
  // 스위치를 화면에 두면 쓰는 사람 모두에게 보여서, 앱 주인만 아는 방법으로 숨겨 두었다 (사용자가 정함, 2026-11-14).
  aboutTap: () => {
    const now = Date.now();
    aboutTaps = aboutTaps.filter((t) => now - t < 3000).concat(now);
    if (aboutTaps.length < 5) return;
    aboutTaps = [];
    db.settings.noCount = !db.settings.noCount;
    save();
    toast(db.settings.noCount ? T('이 폰은 방문 수에서 뺐어요') : T('이 폰을 방문 수에 다시 넣었어요'));
  },
  // 병원·상담용 기능 켜고 끄기 (처음 안내의 물음, 설정의 스위치). 딸린 기록 항목도 한꺼번에 켜고 끈다.
  care: (el) => {
    const on = el.dataset.v ? el.dataset.v === '1' : !careOn(), off = (db.settings.off || []).filter((k) => !CARE_ITEMS.includes(k));
    db.settings.care = on;
    db.settings.off = on ? off : [...off, ...CARE_ITEMS];
    if (!on) ui.tab = 'today';
    save(); render();
    if (el.dataset.v) closeSheet(); else redrawSettings();   // 처음 안내에서 골랐으면 안내를 닫는다
  },
  demo: () => { ui.demo = !ui.demo; render(); },
  // 흐름의 선·띠를 하나씩 끄고 켠다 (꺼 둔 것은 설정에 남아서 다음에 열어도 그대로이고, PDF에도 안 나온다)
  flowToggle: (el) => {
    const k = el.dataset.k, off = db.settings.flowOff || [];
    db.settings.flowOff = off.includes(k) ? off.filter((x) => x !== k) : [...off, k];
    save(); render();
    redrawSummary();
  },
  // 진료용 요약 화면에서 묶음(말하고 싶은 것, 약, 메모 등)을 숨기거나 다시 보인다
  sumToggle: (el) => {
    const k = el.dataset.k, off = db.settings.sumOff || [];
    db.settings.sumOff = off.includes(k) ? off.filter((x) => x !== k) : [...off, k];
    save(); redrawSummary();
  },
  // 처음 화면의 "예시 보기": 흐름 화면을 예시 기록으로 연다 (예시가 26주치라 6달 보기로)
  demoFlow: () => { ui.demo = true; ui.tab = 'trend'; trend.mode = 'half'; trend.anchor = today(); trend.pick = null; toTop(); render(); enterApp(); },
  // 설정: 기록 항목 켜고 끄기 (꺼진 항목의 열쇠를 settings.off에 모아 둔다)
  item: (el) => {
    const k = el.dataset.k, off = db.settings.off || [];
    db.settings.off = off.includes(k) ? off.filter((x) => x !== k) : [...off, k];
    save(); render(); redrawSettings();
  },
  // 설정: 약의 순서를 한 칸 위나 아래로 (오늘 화면과 진료 요약에 이 순서로 나온다)
  medMove: (el) => {
    const i = Number(el.dataset.i), j = i + Number(el.dataset.d);
    if (j < 0 || j >= db.meds.length) return;
    [db.meds[i], db.meds[j]] = [db.meds[j], db.meds[i]];
    save(); render(); redrawSettings();
  },
  // 설정: 약마다 알람 시각 더하기·지우기 (시각 고치기는 아래 input 처리에서)
  alarmAdd: (el) => { const m = db.meds[Number(el.dataset.m)]; m.alarms = (m.alarms || []).concat('09:00'); save(); redrawSettings(); },
  alarmDel: (el) => { db.meds[Number(el.dataset.m)].alarms.splice(Number(el.dataset.i), 1); save(); redrawSettings(); },
  copyAi: async () => { await copyText(aiSummary()); toast(T('복사했어요. AI 앱에 붙여 넣으세요')); },
  // 진료 탭
  clinicWeeks: (el) => { clinicView.weeks = el.dataset.w === 'since' ? 'since' : Number(el.dataset.w); render(); },
  // 진료 메모 · 약 바꾼 날: 적는 화면 열기, 저장(날짜순으로 끼워 넣음), 지우기
  // AI 분석: 키 넣기·지우기, 분석 받기 (받는 동안 단추를 잠그고, 끝나면 진료 화면을 다시 그린다)
  aiKeyOpen: openAiKey,
  aiKeySave: () => { setAiKey($('#ai-key').value.trim()); ui.aiError = ''; closeSheet(); render(); },
  aiKeyDel: () => { setAiKey(''); ui.aiError = ''; closeSheet(); render(); },
  // 큰 단추는 앱에 정리해 둔 근거 노트로 바로 쓰게 하고(글이 써지는 대로 보인다), 아래 작은 줄은 웹에서 새로 찾아보며 받는다(느리다)
  aiRun: async (el) => {
    if (ui.aiBusy) return;
    const search = el.dataset.search === '1';
    ui.aiBusy = search ? 'search' : 'notes'; ui.aiError = '';
    render();
    // 써지는 글을 그 자리에만 그린다 (화면 전체를 다시 그리면 읽던 자리가 흔들린다). 너무 자주 그리지 않게 묶는다.
    let live = '', timer = 0;
    const draw = () => { timer = 0; const box = $('#ai-live'); if (box) { box.hidden = false; box.innerHTML = aiHtml(live, true); } };
    const onText = (text) => { live = text; if (!timer) timer = setTimeout(draw, 250); };
    // 기다리는 몇 분 동안 화면이 저절로 꺼지면 요청이 끊기므로, 되는 기기에서는 화면을 켜 둔다
    let awake = null;
    try { awake = await navigator.wakeLock.request('screen'); } catch (e) { /* 못 쓰는 기기에서는 그냥 둔다 */ }
    const r = await askAi({ search, onText });
    clearTimeout(timer);
    if (awake) awake.release().catch(() => {});
    ui.aiBusy = '';
    ui.aiError = r.ok ? '' : r.error;
    if (ui.tab === 'clinic' && !sheetOpen()) render();
  },
  // 진료 화면: 접혀 있는 긴 글을 누르면 펼치고, 다시 누르면 접는다
  talkToggle: (el) => el.classList.toggle('clamp'),
  // AI가 짚어 준 줄을 "진료 때 말할 것"에 더한다
  aiTalkAdd: (el) => { clinicData().notes.push(el.dataset.t); save(); render(); toast(T('진료 때 말할 것에 더했어요')); },
  logAdd: (el) => openLog(el.dataset.kind),
  // 적어 둔 진료 메모 · 약 바꾼 날을 고친다
  logEdit: (el) => { const i = Number(el.dataset.i), x = clinicData().log[i]; if (x) openLog(x.kind, i); },
  // 진료 · 약 변경 기록을 가려 두거나 다시 보인다 (폰을 남에게 보여 줄 때. 고른 상태는 남는다)
  logHide: () => { db.settings.logHidden = !db.settings.logHidden; save(); render(); },
  logSave: (el) => {
    const date = $('#l-date').value, text = $('#l-text').value.trim(), kind = el.dataset.kind;
    if (!date) return;
    if (kind === 'med' && !text) { toast(T('무엇이 바뀌었는지 적어 주세요')); return; }
    const log = clinicData().log;
    if (el.dataset.i != null) log.splice(Number(el.dataset.i), 1);   // 고치는 중이면 예전 것을 빼고 새로 넣는다 (날짜가 바뀌면 자리도 바뀐다)
    log.push({ date, kind, text });
    log.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    save(); closeSheet(); render();
  },
  logDel: (el) => {
    clinicData().log.splice(Number(el.dataset.i), 1);
    if (clinicView.weeks === 'since') clinicView.weeks = 0;
    save(); render();
  },
  clinicNoteAdd: () => {
    const text = $('#c-note').value.trim();
    if (!text) return;
    clinicData().notes.push(text);
    save(); render();
    $('#c-note').focus();
  },
  clinicNoteDel: (el) => { clinicData().notes.splice(Number(el.dataset.i), 1); save(); render(); },
  // 진료용 요약을 폰 화면에 띄운다 (의사에게 폰으로 보여 줄 때)
  showSummary: () => openSummary(clinicDays(), clinicSince()),
  // 요약을 그림 한 장으로 만들어 보여 준다 (아이폰 홈 화면 앱에서는 인쇄 화면이 안 떠서, 그림으로 저장·공유·인쇄하게 한다)
  pictureSummary: () => drawPicture(),
  pictureShare: () => { if (picture) giveFile(`tidemark-${today()}.png`, picture, 'image/png'); },
  // 종이용 한 장을 채우고 인쇄 화면을 연다. 채우다가 문제가 생기면 아무 일도 안 일어난 것처럼 보이지 않게 무엇이 문제인지 알린다.
  printSummary: () => {
    try { fillPrintout(); } catch (e) { toast(`${T('요약을 만들지 못했어요')} (${VERSION}: ${e.message})`); return; }
    window.print();
  },
  copySummary: async () => { await copyText(summaryText(clinicDays())); toast(T('복사했어요')); },
  lang: (el) => { db.settings.lang = el.dataset.lang; if (save()) location.reload(); },
  size: (el) => { db.settings.size = el.dataset.size; save(); applyFont(); render(); openSettings(); },
  font: (el) => { db.settings.font = el.dataset.font; save(); applyFont(); openSettings(); },
  // 흐름의 보기 바꾸기 (주 / 월 / 3달 / 년). 보던 기간에 오늘이 들어 있었으면 새 보기에서도 오늘이 든 기간을 보여 준다
  // (월 보기의 기준 날짜는 그 달 1일이라, 그대로 주 보기로 바꾸면 1일이 든 주가 나와 이번 주가 안 보인다).
  mode: (el) => {
    const r = trendRange(trend.anchor), hadToday = r.start <= today() && addDays(r.start, r.n - 1) >= today();
    trend.mode = el.dataset.mode;
    trend.pick = null;
    if (hadToday || trend.anchor > today()) trend.anchor = today();
    render();
  },
  shift: (el) => { const step = Number(el.dataset.step); if (canShift(step)) { shiftTrend(step); render(); } },
  pickDay: (el) => { const i = Number(el.dataset.i); trend.pick = trend.pick === i ? null : i; render(); },
  openDay: (el) => { if (sheetOpen()) closeSheet(); ui.selected = el.dataset.date; ui.tab = 'today'; toTop(); render(); enterApp(); },
  notes: openNotes,
  pick: (el) => { ui.selected = el.dataset.date; render(); },
  week: (el) => {
    const next = addDays(ui.selected, 7 * Number(el.dataset.step));
    ui.selected = next > today() ? today() : next;
    render();
  },
  goToday: () => { ui.selected = today(); render(); },
  closeHint: () => { db.settings.hintClosed = true; save(); render(); },
  snoozeBackup: () => { snoozeBackup(); render(); },
  // 설정: 잠금. 비밀번호를 정하는 동안 설정 화면은 뒤에 그대로 있고, 끝나면 다시 그린다.
  pinSet: () => { closeSheet(); setPin(); },
  pinOff: () => { removePin(); redrawSettings(); toast(T('잠금을 껐어요')); },
  record: (el) => openRecord(ui.selected, el.dataset.focus),
  // 기록 화면: 수면 칸 펼치기·지우기, 슬라이더 값 다시 비우기
  sleepOn: () => { ui.draft.sleepSet = true; $('#sleep').innerHTML = sleepHtml(); syncForm(); },
  sleepOff: () => { ui.draft.sleepSet = false; ui.draft.tired = false; $('#sleep').innerHTML = sleepHtml(); },
  clearField: (el) => { ui.draft[el.dataset.k] = null; syncForm(); },
  settings: () => { ui.setTab = 'rec'; openSettings(); },
  setTab: (el) => { ui.setTab = el.dataset.g; openSettings(); },
  close: closeSheet,
  save: saveEntry,
  deleteEntry: () => {
    if (!confirm(T('이 날 기록을 삭제할까요?'))) return;
    delete db.entries[ui.draft.date];
    save(); closeSheet(); render(); toast(T('삭제했어요'));
  },
  addMed: () => {
    ui.addingMed = !ui.addingMed;
    ui.medGroup = '';
    if (ui.draft) $('#meds').innerHTML = medsHtml(); else redrawSettings();
    if (ui.addingMed) $('#med-name').focus();
  },
  medGroup: (el) => { ui.medGroup = el.dataset.g; $('#med-sug').innerHTML = sugHtml(''); },
  pickSug: (el) => { $('#med-name').value = el.dataset.name; $('#med-sug').innerHTML = ''; $('#med-dose').focus(); },
  medSetup: () => { ui.addingMed = true; ui.setTab = 'rec'; openSettings(); $('#sec-meds').scrollIntoView(); },
  saveMed: () => {
    const name = $('#med-name').value.trim(), dose = normDose($('#med-dose').value);
    if (!name) { toast(T('약 이름을 적어 주세요')); return; }
    const m = { name, dose };
    if (!db.meds.some((x) => medKey(x) === medKey(m))) { db.meds.push(m); save(); }
    ui.addingMed = false;
    if (ui.draft) $('#meds').innerHTML = medsHtml();
    else { render(); redrawSettings(); }
  },
  delMed: (el) => {
    db.meds = db.meds.filter((m) => medKey(m) !== el.dataset.med);
    save(); openSettings();
  },
  export: exportData,
  import: () => $('#importFile').click(),
};

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  if (t.dataset.act) { actions[t.dataset.act](t); return; }
  const d = ui.draft;
  if (!d) return;
  const segEl = t.closest('.seg');
  if (segEl) {                                   // 단계 버튼 (스트레스·불안 등). 고른 것을 다시 누르면 빈 값으로 돌아간다
    const f = segEl.dataset.field, v = Number(t.dataset.v);
    d[f] = d[f] === v ? null : v;
    segEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === d[f])));
  } else if (t.dataset.panic) {                 // 공황 횟수
    d.panic = Math.max(0, Math.min(30, (d.panic || 0) + Number(t.dataset.panic)));
    $('#c-panic').textContent = d.panic;
  } else if (t.dataset.drink) {                  // 카페인 음료 개수
    const k = t.dataset.drink, n = Math.max(0, Math.min(9, (d.drinks[k] || 0) + Number(t.dataset.d)));
    if (n) d.drinks[k] = n; else delete d.drinks[k];
    $(`#c-${k}`).textContent = n;
    $('#v-caf').textContent = cafHead(d.drinks);
  } else if (t.dataset.flag) {                   // 스위치 (생리 중, 일어났을 때 피곤함)
    d[t.dataset.flag] = !d[t.dataset.flag];
    t.setAttribute('aria-pressed', String(!!d[t.dataset.flag]));
  } else if (t.dataset.sign) {                   // 조건부 체크리스트
    d.signs[t.dataset.sign] = !d.signs[t.dataset.sign];
    t.setAttribute('aria-pressed', String(!!d.signs[t.dataset.sign]));
  } else if (t.dataset.custom) {                // 내 항목 가운데 스위치 (했음 · 안 했음)
    d.custom[t.dataset.custom] = !d.custom[t.dataset.custom];
    t.setAttribute('aria-pressed', String(!!d.custom[t.dataset.custom]));
  } else if (t.dataset.fx || t.dataset.psych) {    // 딱지 (부작용, 정신병적 증상)
    const bag = t.dataset.fx ? d.fx : d.psych, k = t.dataset.fx || t.dataset.psych;
    bag[k] = !bag[k];
    t.setAttribute('aria-pressed', String(!!bag[k]));
  }
});

// 빈 슬라이더는 손을 대는 순간 값이 생긴다 (지금 손잡이 자리 그대로 두고 싶을 때도 한 번 누르면 된다)
sheet.addEventListener('pointerdown', (ev) => {
  const d = ui.draft, el = ev.target, k = el.id ? el.id.slice(2) : '';
  if (!d || el.type !== 'range' || !SLIDERS.includes(k) || d[k] != null) return;
  d[k] = Number(el.value);
  syncForm();
});

sheet.addEventListener('input', (ev) => {
  const d = ui.draft, el = ev.target;
  if (d && el.dataset.custom) {                  // 내 항목 가운데 0~10 슬라이더와 숫자 칸
    const k = el.dataset.custom;
    d.custom[k] = el.value === '' ? null : Number(el.value);
    if (el.type === 'range') {
      el.classList.remove('unset'); el.style.setProperty('--v', d.custom[k] / 10);
      const out = $(`#cv-${k}`); out.textContent = d.custom[k]; out.classList.remove('unset');
    }
    return;
  }
  if (el.id === 'med-name') { $('#med-sug').innerHTML = sugHtml(el.value.trim()); return; }
  if (el.id === 'q-notes') { $('#notes-list').innerHTML = notesListHtml(el.value); return; }
  if (el.id.startsWith('r-')) { remind()[el.id.slice(2)] = el.value; save(); return; }
  if (el.classList.contains('alarm-at')) { db.meds[Number(el.dataset.m)].alarms[Number(el.dataset.i)] = el.value; save(); return; }
  if (!d) return;
  const k = el.id.slice(2);
  if (SLIDERS.includes(k)) d[k] = Number(el.value);
  else if (el.id === 'f-bed') d.bed = el.value;
  else if (el.id === 'f-wake') d.wake = el.value;
  else if (el.id === 'f-note') d.note = el.value;
  else return;
  syncForm();
});

// 진료 탭: 다음 진료일을 고르면 바로 저장, 말할 것은 엔터로도 추가
// 약 먹은 시각을 고른다 (오늘 화면과 기록 화면 둘 다). 시각을 지우면 "먹음"만 남는다.
document.addEventListener('change', (ev) => {
  const i = ev.target.dataset.dose;
  if (i == null) return;
  const list = doseList();
  if (!list[i]) return;
  list[i].at = ev.target.value;
  commitDoses(list);
});
app.addEventListener('change', (ev) => {
  if (ev.target.id !== 'c-next') return;
  clinicData().next = ev.target.value;
  save(); render();
});
app.addEventListener('keydown', (ev) => {
  if (ev.target.id === 'c-note' && ev.key === 'Enter' && !ev.isComposing) actions.clinicNoteAdd();
});

// 옆으로 밀면 날짜가 넘어간다: 오늘 탭은 하루씩, 흐름 탭은 한 주(한 달)씩. 미래로는 못 간다.
onSwipe(app, {
  can: (step) => (ui.tab === 'today' ? addDays(ui.selected, step) <= today()
    : ui.tab === 'trend' ? canShift(step) : false),
  go: (step) => {
    if (ui.tab === 'today') ui.selected = addDays(ui.selected, step); else shiftTrend(step);
    render();
  },
});
// 처음 안내도 옆으로 밀어 넘긴다 (다른 시트에서는 밀리지 않는다)
const WELCOME_LAST = 1;
onSwipe(sheet, {
  can: (step) => ui.welcome != null && ui.welcome + step >= 0 && ui.welcome + step <= WELCOME_LAST,
  go: (step) => openWelcome(ui.welcome + step),
});

// 흐름 그래프에서 날짜 칸을 누르면 그날 값을 보여 준다
// 요약 화면의 그래프 아래에 적힌 메모(잘려 있을 수 있다)를 누르면 그날의 메모 전체를 그림 바로 아래에 보여 준다. 같은 글을 다시 누르면 닫힌다.
sheet.addEventListener('click', (ev) => {
  const note = ev.target.closest('.flow-note'), box = $('#note-full');
  if (!note || !box) return;
  const date = note.dataset.date, e = db.entries[date];
  if (!e || (!box.hidden && box.dataset.date === date)) { box.hidden = true; return; }
  box.dataset.date = date;
  box.innerHTML = `<div class="li say note"><small>${longDate(date)}${e.mood == null ? '' : ` · ${T('기분')} ${signed(e.mood)}`}</small>${esc(e.note || '')}</div>`;
  box.hidden = false;
});
app.addEventListener('click', (ev) => {
  const plot = ev.target.closest('.plot');
  if (!plot) return;
  const box = plot.querySelector('svg').getBoundingClientRect(), n = Number(plot.dataset.n);
  const i = Math.floor((ev.clientX - box.left) / (Number(plot.dataset.w) / n));
  if (i < 0 || i >= n || addDays(trendRange(trend.anchor).start, i) > today()) return;
  trend.pick = trend.pick === i ? null : i;
  render();
});
window.addEventListener('beforeprint', fillPrintout);
window.addEventListener('afterprint', () => { $('#printout').innerHTML = ''; });
window.addEventListener('resize', () => { if (ui.tab === 'trend' && !sheetOpen()) render(); });

$('#importFile').addEventListener('change', (ev) => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (f) importData(f);
});

// 자정을 넘긴 뒤 앱으로 돌아오면 '오늘'을 새로 계산
let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) countVisit();
  if (document.hidden || today() === lastDay) return;
  if (ui.selected === lastDay) ui.selected = today();
  lastDay = today();
  if (!sheetOpen()) render();
});

// ---------- 시작 ----------
// 홈 화면 앱이면 기기 화면 높이를 CSS에 알려 준다 (페이지를 화면보다 길게 유지하는 데 쓴다. 이유는 app.css의 .standalone 설명)
if (standalone()) {
  document.documentElement.classList.add('standalone');
  document.documentElement.style.setProperty('--screen-h', `${Math.max(screen.height, screen.width)}px`);
}
applyTheme();
applyFont();
render();
if (careUnasked()) openWelcome();
countVisit();
// 잠금: 열 때 가리고, 다른 앱으로 나갈 때도 바로 가려서 앱 전환 화면에 기록이 비치지 않게 한다
lockNow();
document.addEventListener('visibilitychange', () => { if (document.hidden) lockNow(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// 새 버전 받기: 아이폰 홈 화면 앱은 껐다 켜도 예전 화면을 그대로 들고 있는 일이 많다.
// 앱으로 돌아올 때마다 새 버전이 있는지 확인하고, 새 버전이 자리 잡으면 화면을 한 번 다시 연다.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const sw = navigator.serviceWorker;
  let hadOld = !!sw.controller, reloaded = false;
  sw.addEventListener('controllerchange', () => {
    if (!hadOld) { hadOld = true; return; }   // 처음 설치는 다시 열 필요가 없다
    if (reloaded || sheetOpen()) return;      // 기록 화면을 쓰는 중이면 그대로 둔다 (다음에 열 때 반영)
    reloaded = true;
    location.reload();
  });
  sw.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}

// 부작용·정신병적 증상을 직접 적는 칸에서 엔터를 누르면 바로 더한다
sheet.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing) return;
  if (ev.target.id === 'fx-new') { ev.preventDefault(); actions.fxAdd(); }
  if (ev.target.id === 'psy-new') { ev.preventDefault(); actions.psyAdd(); }
});

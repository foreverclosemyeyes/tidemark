// 진료 화면: 진료에 들고 갈 것들만 둔다. 다음 진료일, 진료 때 말할 것, 진료·약 변경 기록, 약을 바꾼 앞뒤, 최근 7일 읽기, 요약 내보내기(PDF·글).
// 그래프는 여기에 두지 않는다: 흐름 탭의 한 장(sheet.js)과 겹쳐서, 화면에서는 흐름에서 보고 PDF에만 같은 그림이 들어간다 (사용자가 정함, 2026-11-25).
import { aiKey, aiResult } from '../ai.js';
import { medChanges, recentState, summary } from '../analysis.js';
import { DISCLAIMER, LEVELS, customText, signed } from '../constants.js';
import { durText, md, parse, today } from '../dates.js';
import { app, esc, sheet, showSheet } from '../dom.js';
import { F, T } from '../i18n.js';
import { IC } from '../icons.js';
import { REFS_SOURCES } from '../refs.js';
import { clinicView, standalone, ui } from '../state.js';
import { customDefs, db } from '../store.js';
import { settingsButton } from './settings.js';

// 다음 진료일, 말할 것 목록, 진료·약 변경 기록.
// { next: 'YYYY-MM-DD' 또는 '', notes: ['…', …], log: [{ date, kind: 'visit'(진료 메모) | 'med'(약 바꾼 날), text }, …] (날짜순) }
export function clinicData() {
  const c = db.clinic || (db.clinic = { next: '', notes: [] });
  if (!c.log) c.log = [];
  return c;
}
export const kindName = (kind) => (kind === 'med' ? T('약 변경') : T('진료'));
// 가장 최근에 다녀온 진료일 (없으면 '')
const lastVisit = () => { const v = clinicData().log.filter((x) => x.kind === 'visit' && x.date <= today()); return v.length ? v[v.length - 1].date : ''; };
// 요약에 고른 기간: 1 · 2 · 4(주) 또는 'since'(지난 진료부터). 따로 고르지 않았으면 지난 진료가 적혀 있을 때는 그때부터, 없으면 2주.
// (의사가 볼 것은 "지난 진료부터 이번 진료까지"라서 그것을 기본으로 한다. 사용자가 요청, 2026-11-27)
const SINCE_MAX = 84;   // "지난 진료부터"로 뽑는 가장 긴 기간 (하루가 한 칸인 그림이 한 장에 읽히는 만큼. 근거 없이 내가 정함)
export const clinicPick = () => clinicView.weeks || (lastVisit() ? 'since' : 2);
// 요약에 들어갈 날 수 (오늘까지)
export function clinicDays() {
  const pick = clinicPick();
  return pick === 'since' ? Math.max(2, Math.min(SINCE_MAX, 1 - daysUntil(lastVisit()))) : pick * 7;
}
// "지난 진료부터"로 뽑고 있으면 그 진료일 (아니면 '')
export const clinicSince = () => (clinicPick() === 'since' && 1 - daysUntil(lastVisit()) <= SINCE_MAX ? lastVisit() : '');

export const shortDate = (s) => { const d = parse(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
const dateList = (list) => list.map(shortDate).join(', ');
const daysUntil = (date) => Math.round((parse(date) - parse(today())) / 86400000);

function nextText() {
  const { next } = clinicData();
  if (!next) return '';
  const left = daysUntil(next);
  return left > 0 ? F('진료까지 {0}일', left) : left === 0 ? T('오늘 진료') : '';
}

// 요약에 들어갈 줄들: [이름, 내용]. 화면과 복사용 글이 같은 줄을 쓴다.
export function summaryRows(s) {
  const range = (st, fmt) => (st ? `${fmt(st.avg)} (${fmt(st.min)} ~ ${fmt(st.max)})` : T('기록 없음'));
  const dur = (m) => durText(Math.round(m));
  const flags = [
    [T('높은 기분으로 생활이 달라진 날'), s.impact],
    [T('스트레스 높음 이상'), s.high.stress], [T('불안 높음 이상'), s.high.anx],
    [T('정신병적 증상'), s.high.psy], [T('죽고 싶은 생각'), s.high.si], [T('5시간 미만 수면'), s.shortSleep], [T('생리'), s.period],
  ].filter(([, list]) => list.length).map(([name, list]) => [name, `${F('{0}일', list.length)} · ${dateList(list)}`]);
  if (s.panic.length) flags.splice(2, 0, [T('공황'), `${F('{0}번', s.panic.reduce((a, [, c]) => a + c, 0))} · ${s.panic.map(([d, c]) => `${shortDate(d)}${c > 1 ? `(${c})` : ''}`).join(', ')}`]);
  return {
    averages: [[T('기분'), range(s.mood, signed)], [T('에너지'), range(s.energy, signed)], [T('자신감'), range(s.conf, signed)], [T('수면'), range(s.sleep, dur)]],
    flags,
    signs: s.signs.map(([label, c]) => [label, F('{0}일', c)]),
    meds: s.meds.map(([m, c, missed]) => [`${m.name}${m.dose ? ` ${m.dose}` : ''}`, F('{0}일 중 {1}일', s.dates.length, c) + (missed.length ? ` · ${F('안 먹은 날 {0}', dateList(missed))}` : '')]),
  };
}

// 메신저나 메모 앱에 붙여 넣을 수 있는 글
export function summaryText(days) {
  const s = summary(days), r = summaryRows(s), talk = clinicData().notes;
  const part = (title, rows) => (rows.length ? [`\n[${title}]`, ...rows.map(([k, v]) => `${k}: ${v}`)] : []);
  return [
    `${T('진료용 요약')} · ${md(parse(s.dates[0]))} – ${md(parse(s.dates[s.dates.length - 1]))} · ${F('기록 {0}일 / {1}일', s.got.length, s.dates.length)}`,
    ...(talk.length ? [`\n[${T('진료 때 말할 것')}]`, ...talk.map((x) => `- ${x}`)] : []),
    ...part(T('평균 (가장 낮은 날–가장 높은 날)'), r.averages), ...part(T('눈에 띄는 날'), r.flags),
    ...(s.signals.length ? [`\n[${T('지금 떠 있는 신호')}]`, ...s.signals.map((x) => `- ${x}`)] : []),
    ...part(T('기분이 높았던 날 체크한 항목'), r.signs), ...part(T('정신병적 증상'), s.psych.map(([name, c]) => [name, F('{0}일', c)])), ...part(T('부작용'), s.fx.map(([name, c]) => [name, F('{0}일', c)])), ...part(T('약 먹은 날'), r.meds),
    ...part(T('내 항목'), customDefs().map((c) => [c.name, s.got.filter((e) => customText(c, (e.custom || {})[c.id])).map((e) => `${shortDate(e.date)} ${customText(c, e.custom[c.id])}`).join(', ')]).filter(([, v]) => v)),
    ...part(T('진료 · 약 변경 기록'), s.log.filter((x) => x.date >= s.dates[0]).map((x) => [`${shortDate(x.date)} ${kindName(x.kind)}`, x.text || '–'])),
    ...(s.notes.length ? [`\n[${T('메모')}]`, ...s.notes.map(([d, note]) => `${shortDate(d)} ${note}`)] : []),
    `\n${F('증상은 {0}~{1} 다섯 단계로 적은 것', LEVELS[0], LEVELS[4])}. ${DISCLAIMER}`,
  ].join('\n');
}

const TALK_MAX = 200;   // "말할 것" 한 줄의 가장 긴 길이 (입력 칸의 maxlength와 같다)
const bullets = (list) => (list.length ? `<ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');
// 표 한 줄: 첫 칸은 이름, 나머지는 값
const tr = (cells, head) => `<div class="tr${head ? ' th' : ''}">${cells.map((c) => `<span>${c}</span>`).join('')}</div>`;

// AI가 쓴 글을 화면에 옮긴다: "## " 로 시작하는 줄은 제목, "- " 로 시작하는 줄은 목록, 나머지는 문단. 글자는 전부 그대로 보여 준다 (HTML로 읽지 않는다).
// "진료 때 말하거나 물어볼 것" 아래의 줄에는 "말할 것"에 더하는 단추가 붙는다 (이미 더한 줄은 ✓).
// plain: 받는 중에 보여 줄 때는 단추를 붙이지 않는다
export function aiHtml(text, plain) {
  const mine = clinicData().notes;
  let html = '', list = false, talk = false;
  const close = () => { if (list) { html += '</ul>'; list = false; } };
  text.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
    if (l.startsWith('## ')) { close(); talk = l.includes('진료 때'); html += `<h3>${esc(l.slice(3))}</h3>`; return; }
    if (!l.startsWith('- ')) { close(); html += `<p>${esc(l)}</p>`; return; }
    if (!list) { html += `<ul${talk ? ' class="ai-talk"' : ''}>`; list = true; }
    const item = l.slice(2), short = item.slice(0, TALK_MAX);
    html += !talk || plain ? `<li>${esc(item)}</li>` : `<li><span>${esc(item)}</span>${mine.includes(short) ? '<i>✓</i>'
      : `<button type="button" class="mini" data-act="aiTalkAdd" data-t="${esc(short)}" aria-label="${T('진료 때 말할 것에 더하기')}">+</button>`}</li>`;
  });
  close();
  return html;
}

const srcLi = (x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a><small>${esc(x.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</small></li>`;

export function viewClinic() {
  const c = clinicData(), pick = clinicPick(), state = recentState(), changes = medChanges(), out = aiResult();
  // 말할 것과 진료 기록의 한 줄: 긴 글은 두 줄까지만 보이고, 누르면 다 펼쳐진다 (길게 적은 메모가 화면을 다 차지한다고 해서)
  const fold = (head, text) => `<button type="button" class="lk talk clamp" data-act="talkToggle">${head ? `<small>${head}</small>` : ''}<span class="tx">${text}</span></button>`;
  const del = (act, i) => `<button class="txt dim" data-act="${act}" data-i="${i}" aria-label="${T('삭제')}">✕</button>`;
  const range = (w, label) => `<button data-act="clinicWeeks" data-w="${w}" aria-pressed="${pick === w}">${label}</button>`;
  app.innerHTML = `
    <header class="top"><div><div class="over">${nextText() || T('진료에 들고 갈 것들')}</div><h1>${T('진료')}</h1></div>${settingsButton()}</header>

    <section class="card list">
      <label class="li"><span class="lk">${T('다음 진료일')}</span><input type="date" id="c-next" value="${esc(c.next || '')}"></label>
    </section>

    <div class="sec">${T('진료 때 말할 것')}</div>
    <section class="card list" id="talk">
      ${c.notes.map((x, i) => `<div class="li">${fold('', esc(x))}${del('clinicNoteDel', i)}</div>`).join('')}
      <div class="li"><input type="text" id="c-note" maxlength="${TALK_MAX}" placeholder="${T('생각날 때 한 줄씩 적어 두기')}" autocomplete="off">
        <button class="mini" data-act="clinicNoteAdd">${T('추가')}</button></div>
    </section>

    <div class="sec row">${T('진료 · 약 변경 기록')}${c.log.length ? `<button type="button" class="hide" data-act="logHide" aria-pressed="${!!db.settings.logHidden}">${db.settings.logHidden ? T('보이기') : T('숨기기')}</button>` : ''}</div>
    <section class="card list" id="log">
      ${db.settings.logHidden && c.log.length ? `<div class="li say mut">${F('기록 {0}개를 숨겨 두었어요.', c.log.length)}</div>`
    : c.log.map((x, i) => `<div class="li">${fold(`${shortDate(x.date)} · ${kindName(x.kind)}`, esc(x.text))}<button class="txt dim" data-act="logEdit" data-i="${i}">${T('수정')}</button>${del('logDel', i)}</div>`).reverse().join('')}
      <div class="li logadd"><button class="mini" data-act="logAdd" data-kind="visit">${T('+ 진료 메모')}</button>
        <button class="mini" data-act="logAdd" data-kind="med">${T('+ 약 바꾼 날')}</button></div>
    </section>

    <div class="sec">${T('요약 내보내기')}</div>
    <div class="seg exp">${lastVisit() ? range('since', T('지난 진료부터')) : ''}${range(1, T('1주'))}${range(2, T('2주'))}${range(4, T('4주'))}</div>
    <button class="btn" data-act="showSummary">${T('요약 보기 · 의사에게 보여 주기')}</button>
    <div class="pair" style="margin-top:10px">
      <button class="btn gray" data-act="pictureSummary">${T('그림으로 저장 · 인쇄')}</button>
      <button class="btn gray" data-act="copySummary">${T('글로 복사')}</button>
    </div>
    <p class="secnote" style="margin-top:10px">${T('“그림으로 저장 · 인쇄”는 요약을 그림 한 장으로 만들어요. 사진에 저장하거나, 보내거나, 프린트할 수 있어요.')}
      ${standalone() ? '' : `<button class="textbtn" data-act="printSummary" style="display:inline;margin:0;padding:0">${T('PDF · 인쇄')}</button>`}</p>

    ${changes.map((ch) => `<div class="sec">${F('약을 바꾼 뒤 · {0}', md(parse(ch.date)))}</div>
    <section class="card tbl">${ch.text ? `<div class="tbl-t">${esc(ch.text)}</div>` : ''}${tr(['', T('앞 2주'), F('뒤 {0}일', ch.after)], true)}${ch.rows.map((r) => tr(r)).join('')}</section>`).join('')}

    ${state ? `<div class="sec">${T('최근 7일')}</div>
    <section class="card state"><b>${state.title}</b>
      ${state.flow ? `<div class="flow">${state.flow}</div>` : ''}
      ${bullets(state.points)}
      ${state.lead ? `<div class="flow">${state.lead}</div>` : ''}
      ${state.notes.map((x) => `<div class="beyond">${x}</div>`).join('')}
      <p>${T('진단이 아니에요. 진료 때 보여 주며 이야기해 보세요.')}</p></section>` : ''}

    <div class="sec">${T('AI 분석')}</div>
    ${aiKey() ? `<button class="btn" data-act="aiRun"${ui.aiBusy ? ' disabled' : ''}>${ui.aiBusy === 'search' ? T('기록을 읽고 자료를 찾는 중이에요… 2~4분 걸려요') : ui.aiBusy ? T('기록을 읽고 있어요… 곧 글이 써지기 시작해요') : out ? T('AI 분석 다시 받기') : T('AI 분석 받기')}</button>
    ${ui.aiBusy ? `<p class="mut">${T('끝날 때까지 이 화면을 그대로 열어 두세요. 다른 앱으로 가거나 화면이 꺼지면 끊겨요.')}</p>` : ''}
    ${ui.aiBusy === 'notes' ? '<section class="card ai" id="ai-live" style="margin-top:12px" hidden></section>' : ''}
    ${ui.aiError ? `<section class="card hint" style="margin-top:12px"><div>${esc(ui.aiError)}</div></section>` : ''}
    ${out && !ui.aiBusy ? `<section class="card ai" style="margin-top:12px"><div class="ai-date">${F('{0}에 받은 분석', md(parse(out.date)))}</div>${aiHtml(out.text)}
      ${out.cut ? `<p class="mut">${T('글이 길어서 여기서 잘렸어요.')}</p>` : ''}
      ${out.broken ? `<p class="mut">${T('받는 중에 연결이 끊겨서 여기까지만 받았어요.')}</p>` : ''}
      ${out.refs ? `<p class="mut">${F('앱에 정리해 둔 진료 지침 · 문헌고찰 요약({0} 확인)을 바탕으로 썼어요. 그 뒤에 바뀐 내용은 들어 있지 않아요.', out.refs)}</p>
      <details class="ai-refs"><summary>${F('바탕이 된 자료 {0}개 보기', REFS_SOURCES.length)}</summary><ul class="ai-src">${REFS_SOURCES.map(srcLi).join('')}</ul></details>` :
      (out.sources || []).length ? `<h3>${T('AI가 근거로 단 자료')}</h3><ul class="ai-src">${out.sources.map(srcLi).join('')}</ul>`
      : `<p class="mut">${out.searched ? T('웹에서 자료를 찾아봤지만 글에 단 출처는 없어요.') : T('이번 분석은 최신 자료를 찾아보지 않고 AI가 아는 범위에서 쓴 거예요.')}</p>`}</section>` : ''}
    ${ui.aiBusy ? '' : `<button class="textbtn" data-act="aiRun" data-search="1">${T('웹에서 최신 자료를 새로 찾아보며 받기 (2~4분)')}</button>`}` : ''}
    <section class="card list" style="margin-top:12px">
      <button class="li add" data-act="aiKeyOpen">${IC.spark}&nbsp; ${aiKey() ? T('API 키 바꾸기 · 지우기') : T('AI 분석을 쓰려면 API 키 넣기')}</button>
      <button class="li add" data-act="copyAi">${IC.note}&nbsp; ${T('AI에게 물어볼 글 복사 (최근 8주)')}</button>
    </section>
    <p class="secnote">${T('“AI 분석 받기”를 누르면 최근 6달의 기록과 메모가 Anthropic(Claude)으로 전송되고, AI가 기록 전체를 읽고 쓴 풀이가 여기에 떠요. 누를 때만 전송돼요. 내 API 키로 부르는 것이라 한 번에 몇백 원쯤 들어요.')}
      ${T('최근 진료 지침과 문헌고찰을 미리 확인해 앱에 정리해 둔 요약을 AI가 같이 읽고 써요. 웹에서 새로 찾아보게 할 수도 있는데, 그러면 2~4분쯤 걸려요.')}
      ${T('AI는 의사가 아니에요. 정신과 진료 지식을 바탕으로 읽으라고 시켰을 뿐이라, 풀이는 진단이 아니고 틀릴 수 있어요. 진료 때 이야기할 거리로 써 주세요.')}</p>
    <p class="foot">${DISCLAIMER}</p>`;
}

// 진료 메모 / 약 바꾼 날을 적는 화면. i를 주면 적어 둔 그 기록을 고친다.
export function openLog(kind, i) {
  const old = i == null ? null : clinicData().log[i];
  sheet.innerHTML = `<div class="sheet-in">
    <div class="sheet-top">
      <button class="txt" data-act="close">${T('취소')}</button>
      <div class="st"><b>${kind === 'med' ? T('약 바꾼 날') : T('진료 메모')}</b></div>
      <button class="txt strong" data-act="logSave" data-kind="${kind}"${old ? ` data-i="${i}"` : ''}>${T('저장')}</button>
    </div>
    <section class="card list">
      <label class="li"><span class="lk">${T('날짜')}</span><input type="date" id="l-date" value="${old ? old.date : today()}" max="${today()}"></label>
      <div class="li"><textarea id="l-text" rows="4" maxlength="500" placeholder="${kind === 'med' ? T('예: 브린텔릭스 10mg → 15mg') : T('의사가 한 말, 바뀐 처방, 다음에 할 것')}">${old ? esc(old.text || '') : ''}</textarea></div>
    </section>
    <p class="secnote">${kind === 'med' ? T('흐름 그래프의 그날 자리에 세로선으로 표시돼요.') : T('적어 두면 요약을 “진료 후” 기간으로 뽑을 수 있어요.')}</p>
  </div>`;
  showSheet();
}

// API 키를 넣고 바꾸고 지우는 화면
export function openAiKey() {
  const has = !!aiKey();
  sheet.innerHTML = `<div class="sheet-in">
    <div class="sheet-top">
      <button class="txt" data-act="close">${T('취소')}</button>
      <div class="st"><b>${T('API 키')}</b></div>
      <button class="txt strong" data-act="aiKeySave">${T('저장')}</button>
    </div>
    <section class="card list">
      <div class="li"><input type="password" id="ai-key" placeholder="sk-ant-…" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(aiKey())}"></div>
      ${has ? `<button class="li add" data-act="aiKeyDel">${T('키와 받은 분석 지우기')}</button>` : ''}
    </section>
    <div class="sec">${T('키 만드는 법')}</div>
    <section class="card"><ol class="steps">
      <li>${T('아래 “콘솔 열기”를 눌러 Anthropic 콘솔에 가입해요. (Claude 앱 구독과는 다른, 개발자용 계정이에요.)')}</li>
      <li>${T('콘솔의 Billing(결제)에서 카드를 넣고 금액을 조금 충전해요. 쓴 만큼 여기서 빠져요.')}</li>
      <li>${T('API keys에서 Create key를 눌러요. 이름은 아무거나, 워크스페이스는 하나(Default)를 고르고 만들어요.')}</li>
      <li>${T('sk-ant- 로 시작하는 긴 글자가 나와요. 한 번만 보여 주니 바로 복사해요.')}</li>
      <li>${T('이 화면 위 칸에 붙여 넣고 “저장”을 눌러요. 그다음 진료 탭에서 “AI 분석 받기”를 누르면 돼요.')}</li>
    </ol></section>
    <section class="card list">
      <a class="li add" href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer">${T('콘솔 열기 (API keys)')}</a>
      <a class="li add" href="https://platform.claude.com/settings/billing" target="_blank" rel="noopener noreferrer">${T('콘솔 열기 (결제)')}</a>
    </section>
    <p class="secnote">${T('키는 비밀번호 같은 거예요. 남에게 보여 주거나 보내지 마세요. 새어 나갔다 싶으면 콘솔에서 그 키를 지우면 돼요.')}
      ${T('키는 이 폰에만 저장되고 백업 파일에는 들어가지 않아요. 쓴 만큼 내 계정에서 돈이 나가요.')}</p>
  </div>`;
  showSheet();
}

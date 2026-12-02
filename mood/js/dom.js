// 화면 요소 도우미와 시트 열고 닫기
import { ui } from './state.js';

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root) => (root || document).querySelector(sel);
export const app = $('#app'), sheet = $('#sheet');

let toastTimer;
export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

export const toTop = () => window.scrollTo(0, 0);

// 글을 클립보드에 복사한다 (권한이 없으면 예전 방식으로)
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return; } catch (e) { /* 아래 방식으로 다시 */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) { /* 복사 불가 */ }
  ta.remove();
}

// 클래스를 뗐다 붙여서 CSS 애니메이션을 처음부터 다시 돌린다
function replay(el, cls, ms) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}
// 탭을 바꿀 때 화면이 살짝 떠오르는 움직임 (옆으로 넘기는 움직임은 swipe.js가 맡는다)
export const enterApp = () => replay(app, 'enter', 320);

// ---------- 시트 열고 닫기 ----------
const SHEET_OUT = 240;   // app.css의 sheet-out 시간과 같아야 한다
let closing;
// 화면을 두 손가락으로 벌려 키울 수 있게 할지. 평소에는 막아 두고(앱처럼 보이게), 진료용 요약과 요약 그림이 떠 있을 때만 푼다:
// 폰으로 의사에게 보여 줄 때 키워서 읽고 옆으로 밀어 볼 수 있게 (사용자가 요청, 2026-12-02). 닫으면 원래 크기로 돌아간다.
const VIEWPORT = 'width=device-width, initial-scale=1, viewport-fit=cover';
function zoomable(on) {
  const meta = $('meta[name=viewport]');
  if (meta) meta.setAttribute('content', on ? `${VIEWPORT}, maximum-scale=5, user-scalable=yes` : `${VIEWPORT}, maximum-scale=1, user-scalable=no`);
}
// 닫혀 있다가 열릴 때만 아래에서 올라온다. 열린 채 다시 그릴 때는 그대로 둔다.
export function showSheet() {
  const wasClosed = sheet.hidden || sheet.classList.contains('leaving');
  clearTimeout(closing);
  sheet.classList.remove('leaving');
  sheet.hidden = false;
  sheet.scrollTop = 0;
  document.body.classList.add('locked');
  zoomable(!!sheet.querySelector('.show, .sumimg'));
  if (wasClosed) replay(sheet, 'entering', 360);
}
export function closeSheet() {
  ui.addingMed = false;
  ui.draft = null;
  ui.welcome = null;
  document.body.classList.remove('locked');
  zoomable(false);
  sheet.classList.add('leaving');
  clearTimeout(closing);
  closing = setTimeout(() => { sheet.hidden = true; sheet.innerHTML = ''; sheet.classList.remove('leaving'); }, SHEET_OUT);
}
// 시트가 떠 있는지 (닫히는 중은 닫힌 것으로 본다)
export const sheetOpen = () => !sheet.hidden && !sheet.classList.contains('leaving');

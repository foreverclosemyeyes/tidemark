// 캐릭터 말투: 말끝이 적혀 있는지, 예전 말투만 새것으로 바뀌는지, 비서 안내문에 들어가는지
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { systemPrompt, fallbackMessage } = require('../main/assistant');

const win = { console }; win.window = win;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../renderer/js/defaults.js'), 'utf8'), win);
const D = win.D;
const toneOf = (id) => D.CAST_PRESETS.find((c) => c[1] === id)[3];

// 모든 캐릭터: 말끝(~…)과 본보기 대사가 적혀 있음
for (const [, id, name, tone] of D.CAST_PRESETS) {
  assert.ok(/"~/.test(tone), `${name}: 말끝이 없음`);
  assert.ok(/예: "/.test(tone), `${name}: 본보기 대사가 없음`);
  assert.ok(tone.length < 400, `${name}: 말투가 너무 김 (${tone.length}자)`);
  assert.strictEqual(D.castFromLabel(id).tone, tone);
}
// 높임말을 쓰는 세 명만 '반말'이 아님 (AI 없이 고르는 문장이 이 낱말로 반말·존댓말을 가림)
const polite = ['justine', 'kasumi', 'lavenza'];
for (const [, id] of D.CAST_PRESETS) assert.strictEqual(/반말/.test(toneOf(id)), !polite.includes(id), id);
const ctx = { time: '11/13 14:00', done: ['보고서'], left: ['메일 답장'], urgent: [], quests: [] };
assert.ok(/하셨|입니다|됩니다/.test(fallbackMessage(ctx, { name: '쥐스틴', tone: toneOf('justine') }).text));
assert.ok(!/하셨|입니다|됩니다/.test(fallbackMessage(ctx, { name: '카와카미', tone: toneOf('kawakami') }).text));

// 예전 버전이 넣어 준 말투는 새것으로, 손으로 고친 말투는 그대로
const OLD_KAWAKAMI = '피곤에 찌든 선생님의 편한 반말. 대충대충인 척하지만 속으로는 아낀다. 현실적이다. "응원하면 이기는 거야? 그럼 얼마든지 응원하지 뭐!"';
const OLD_REN = '과묵하고 침착한 반말. 말수가 적어 한두 문장으로 끝낸다. 정의감이 강하고 결단이 빠른 리더. 입버릇은 "진정해.", "좋았어.", 일을 시작할 때 "쇼타임." 가끔 능청스러운 농담 한마디. 호들갑·칭찬 남발 없음.';
const theme = {
  castActive: 'kawakami',
  assistant: { name: '카와카미 사다요', tone: OLD_KAWAKAMI },
  cast: {
    ren: { name: '아마미야 렌', tone: OLD_REN },
    takemi: { name: '타케미 타에', tone: '내가 직접 쓴 말투' },
    lavenza: { name: '라벤자', tone: '내가 직접 쓴 말투' },
    mychar: { name: '내 캐릭터', tone: OLD_REN }, // 목록에 없는 캐릭터는 건드리지 않음
  },
};
assert.strictEqual(D.refreshTones(theme), true);
assert.strictEqual(theme.assistant.tone, toneOf('kawakami'));
assert.strictEqual(theme.cast.ren.tone, toneOf('ren'));
assert.strictEqual(theme.cast.takemi.tone, '내가 직접 쓴 말투');
assert.strictEqual(theme.cast.lavenza.tone, '내가 직접 쓴 말투');
assert.strictEqual(theme.cast.lavenza.name, '라벤차');
assert.strictEqual(theme.cast.mychar.tone, OLD_REN);
assert.strictEqual(D.refreshTones(theme), false); // 두 번째에는 바꿀 게 없음

// 비서 안내문: 말투가 그대로 들어가고, 글말로 끝내지 말라는 규칙이 붙음
const sys = systemPrompt({ name: '카와카미 사다요', tone: toneOf('kawakami') }, ctx);
assert.ok(sys.includes(`말투: ${toneOf('kawakami')}`));
assert.ok(sys.includes('[말투 지키기]') && sys.includes('글말로 문장을 끝내지 마'));
assert.ok(!sys.includes('감탄사, 이모지')); // 캐릭터의 한숨·웃음소리까지 막던 옛 문장은 없음

console.log('✓ 캐릭터 말투 테스트 통과');

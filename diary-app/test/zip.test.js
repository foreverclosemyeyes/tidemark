// 캐릭터 zip: 표정 고르기(말하기에 엉뚱한 표정을 넣지 않음) · 입 조각 찾기 · 조각 맞춰 붙이기
const assert = require('assert');
const { pickFaces, mouthFor } = require('../main/zip');
const { findPatch, pastePatch } = require('../main/patch');

// --- 표정 고르기 ---
const names = (list) => list.map((name) => ({ name }));
{
  const entries = names([
    'Tae Takemi/0 Normal/b108_000_00.png', 'Tae Takemi/0 Normal/b108_000_00_m1.png', 'Tae Takemi/0 Normal/b108_000_00_m2.png', 'Tae Takemi/0 Normal/b108_000_00_m3.png', 'Tae Takemi/0 Normal/b108_000_00_e1.png',
    'Tae Takemi/1 Smiling/b108_001_00.png', 'Tae Takemi/2 Annoyed/b108_002_00.png', 'Tae Takemi/3 Melanchonic/b108_003_00.png', 'Tae Takemi/4 Surprised/b108_004_00.png',
  ]);
  const f = pickFaces(entries);
  assert.strictEqual(f.base.name, 'Tae Takemi/0 Normal/b108_000_00.png');
  assert.strictEqual(f.smile.name, 'Tae Takemi/1 Smiling/b108_001_00.png');
  assert.strictEqual(f.talk, undefined, '놀란 얼굴을 말하기 칸에 넣지 않음 (말할 때 얼굴이 통째로 바뀌어 어색함)');
  const m = mouthFor(entries, f.base);
  assert.deepStrictEqual([m.closed.name, m.open.name], ['Tae Takemi/0 Normal/b108_000_00_m1.png', 'Tae Takemi/0 Normal/b108_000_00_m3.png']);
  assert.strictEqual(mouthFor(entries, f.smile), null, '입 조각이 없는 표정');
  assert.strictEqual(mouthFor(names(['a/x.png', 'a/x_m1.png', 'a/x_m2.png']), { name: 'a/x.png' }).open.name, 'a/x_m2.png', '벌린 입(m3)이 없으면 조금 벌린 입');
}
// 이름이 Talking 인 폴더가 있으면 그건 말하기로 씀
assert.strictEqual(pickFaces(names(['c/Normal/a.png', 'c/Talking/b.png'])).talk.name, 'c/Talking/b.png');

// --- 조각 맞추기 ---
// 무늬가 있는 40×30 그림. 한가운데쯤의 12×8 조각을 떼어 색을 조금 흐트린 것(압축 흔적)이 제자리를 찾는지
const BW = 40, BH = 30, PW = 12, PH = 8, AT = { x: 17, y: 11 };
const base = Buffer.alloc(BW * BH * 4);
for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = (y * BW + x) * 4; base[i] = (x * 37 + y * 11) % 256; base[i + 1] = (x * 5 + y * 53) % 256; base[i + 2] = (x * y * 7) % 256; base[i + 3] = 255; }
const cut = (noise) => { const p = Buffer.alloc(PW * PH * 4); for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const s = ((AT.y + y) * BW + AT.x + x) * 4, d = (y * PW + x) * 4; for (let c = 0; c < 3; c++) p[d + c] = Math.max(0, Math.min(255, base[s + c] + noise(x, y, c))); p[d + 3] = 255; } return p; };
assert.deepStrictEqual(findPatch(base, BW, BH, cut(() => 0), PW, PH), AT, '똑같은 조각');
assert.deepStrictEqual(findPatch(base, BW, BH, cut((x, y, c) => ((x + y + c) % 3) - 1), PW, PH), AT, '색이 조금 다른 조각');
{ // 모서리가 투명한 조각 (투명한 곳은 비교하지 않음)
  const p = cut(() => 0); for (const [x, y] of [[0, 0], [1, 0], [0, 1], [PW - 1, PH - 1]]) p.fill(0, (y * PW + x) * 4, (y * PW + x) * 4 + 4);
  assert.deepStrictEqual(findPatch(base, BW, BH, p, PW, PH), AT);
}
assert.strictEqual(findPatch(base, BW, BH, Buffer.alloc(PW * PH * 4, 200), PW, PH), null, '어디와도 안 닮은 조각');
assert.strictEqual(findPatch(base, BW, BH, Buffer.alloc(50 * 40 * 4, 255), 50, 40), null, '그림보다 큰 조각');
// 덧붙이기: 불투명한 곳은 조각 색으로, 투명한 곳은 원래 그대로, 반투명은 섞임. 그 밖의 자리는 손대지 않음
{
  const p = Buffer.alloc(PW * PH * 4);
  for (let k = 0; k < PW * PH; k++) { p[k * 4] = 10; p[k * 4 + 1] = 20; p[k * 4 + 2] = 30; p[k * 4 + 3] = 255; }
  p.fill(0, 0, 4);                                   // (0,0) 투명
  p[4] = 50; p[5] = 50; p[6] = 50; p[7] = 128;        // (1,0) 반투명 (색에 투명도가 미리 곱해진 값)
  const out = pastePatch(base, BW, p, PW, PH, AT.x, AT.y);
  const px = (buf, x, y) => [...buf.slice((y * BW + x) * 4, (y * BW + x) * 4 + 4)];
  assert.deepStrictEqual(px(out, AT.x + 5, AT.y + 3), [10, 20, 30, 255]);
  assert.deepStrictEqual(px(out, AT.x, AT.y), px(base, AT.x, AT.y));
  const b = px(base, AT.x + 1, AT.y), mix = px(out, AT.x + 1, AT.y);
  assert.ok(Math.abs(mix[0] - (50 + b[0] * (1 - 128 / 255))) <= 1 && mix[3] === 255, JSON.stringify(mix));
  assert.deepStrictEqual(px(out, AT.x - 1, AT.y), px(base, AT.x - 1, AT.y));
  assert.deepStrictEqual(px(base, AT.x + 5, AT.y + 3).slice(3), [255], '원래 자료는 바뀌지 않음');
}
console.log('✓ 캐릭터 zip (표정 고르기 · 입 조각 맞추기) 테스트 통과');

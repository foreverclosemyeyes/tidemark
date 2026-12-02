// 캐릭터 zip: 표정 고르기(말하기에 엉뚱한 표정을 넣지 않음) · 입 조각 찾기 · 조각 맞춰 붙이기
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pickFaces, mouthFor, folderUnits } = require('../main/zip');
const { findPatch, pastePatch, darkPoint, WASHED } = require('../main/patch');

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
// 로열판 동료 묶음: 폴더 없이 '캐릭터_표정_옷.png'. 옷이 여러 벌(01~)이면 가장 작은 번호의 옷으로, 100 번대(괴도 옷)는 쓰지 않음
{
  const list = [];
  for (const code of [0, 1, 2, 3, 4, 5, 9]) for (const o of [1, 2, 3]) list.push(`Yusuke/b005_00${code}_0${o}.png`, `Yusuke/b005_00${code}_0${o}_m1.png`, `Yusuke/b005_00${code}_0${o}_m3.png`);
  list.push('Yusuke/b005_100_00.png', 'Yusuke/b005_101_00.png');
  const f = pickFaces(names(list));
  assert.deepStrictEqual(Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.name.slice(7)])),
    { base: 'b005_000_01.png', smile: 'b005_001_01.png', serious: 'b005_002_01.png', closed: 'b005_003_01.png' }, '맞는 번호가 없는 윙크 칸은 비워 둠');
  assert.strictEqual(mouthFor(names(list), f.base).open.name, 'Yusuke/b005_000_01_m3.png');
  // 캐릭터 이름에 표정 낱말이 우연히 든 폴더 (Sadayo 의 sad, Shinya 의 shiny): 그림이 한 폴더에 있으면 낱말로 보지 않고 번호로 고름
  const kw = pickFaces(names(['Sadayo Kawakami/b109_000_00.png', 'Sadayo Kawakami/b109_001_00.png', 'Sadayo Kawakami/b109_002_00.png', 'Sadayo Kawakami/b109_003_00.png', 'Sadayo Kawakami/b109_006_00.png']));
  assert.deepStrictEqual(Object.fromEntries(Object.entries(kw).map(([k, e]) => [k, e.name.slice(-15)])),
    { base: 'b109_000_00.png', smile: 'b109_001_00.png', serious: 'b109_002_00.png', closed: 'b109_003_00.png', wink: 'b109_006_00.png' });
  // 기본이 _00 인 예전 묶음은 그대로, 맞는 번호가 없는 칸은 비워 둠 (남는 그림을 아무 칸에나 넣지 않음)
  const g = pickFaces(names(['M/b003_000_00.png', 'M/b003_001_00.png', 'M/b003_004_00.png', 'M/b003_000_01.png']));
  assert.deepStrictEqual(Object.keys(g).sort(), ['base', 'smile']);
  assert.strictEqual(g.base.name, 'M/b003_000_00.png');
}
// 이름이 Talking 인 폴더가 있으면 그건 말하기로 씀
assert.strictEqual(pickFaces(names(['c/Normal/a.png', 'c/Talking/b.png'])).talk.name, 'c/Talking/b.png');

// --- 풀어 둔 폴더에서 캐릭터 찾기 ---
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-'));
  const put = (...parts) => { const f = path.join(root, ...parts); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, parts[parts.length - 1]); };
  // 로열판 동료: 큰 폴더 > 묶음 폴더 > 캐릭터 폴더 > 그림
  for (const n of ['b004_000_01.png', 'b004_000_01_m1.png', 'b004_001_01.png', 'b004_000_02.png', 'b004_100_00.png']) put('P4 - Persona 5 Royal - Party - Ann Takamaki', 'Ann', n);
  // 한 폴더에 다른 번호의 그림이 몇 장 섞인 묶음 (가장 많은 번호만 그 캐릭터)
  for (const n of ['b009_000_01.png', 'b009_001_01.png', 'b009_002_01.png', 'b010_000_00.png']) put('P4 - Persona 5 Royal - Party - Goro Akechi', 'Akechi', n);
  // 예전 묶음: 표정마다 폴더
  put('PS3 - Persona 5 - Bust-Ups - Tae Takemi', 'Tae Takemi', '0 Normal', 'b108_000_00.png'); put('PS3 - Persona 5 - Bust-Ups - Tae Takemi', 'Tae Takemi', '1 Smiling', 'b108_001_00.png');
  // 초상화가 아닌 것들: 컷인 폴더 · 낱장 그림 · 숨김 파일
  put('P4 - Persona 5 Royal - Conversation Cut-Ins (Party) - Ren Amamiya', 'cutinmain_0_00_00.000-0.png'); put('Skill _ Item Icons.png'); put('.DS_Store');
  const units = folderUnits(root);
  assert.deepStrictEqual(units.map((u) => u.label).sort(), ['Ann Takamaki', 'Goro Akechi', 'Tae Takemi']);
  const by = Object.fromEntries(units.map((u) => [u.label, u]));
  assert.deepStrictEqual(by['Ann Takamaki'].entries.map((e) => e.name).sort(), ['Ann/b004_000_01.png', 'Ann/b004_000_01_m1.png', 'Ann/b004_000_02.png', 'Ann/b004_001_01.png', 'Ann/b004_100_00.png']);
  assert.strictEqual(by['Ann Takamaki'].read(by['Ann Takamaki'].entries.find((e) => e.name === 'Ann/b004_001_01.png')).toString(), 'b004_001_01.png', '그림을 실제 자리에서 읽음');
  assert.deepStrictEqual(by['Goro Akechi'].entries.map((e) => e.name).sort(), ['b009_000_01.png', 'b009_001_01.png', 'b009_002_01.png'], '다른 번호(b010)는 빠짐');
  const tk = pickFaces(by['Tae Takemi'].entries);
  assert.deepStrictEqual([tk.base.name, tk.smile.name], ['Tae Takemi/0 Normal/b108_000_00.png', 'Tae Takemi/1 Smiling/b108_001_00.png'], '표정 폴더 이름이 그대로 넘어감');
  // 캐릭터 폴더 하나만 골라도 됨 (이름은 고른 폴더에서)
  assert.deepStrictEqual(folderUnits(path.join(root, 'P4 - Persona 5 Royal - Party - Ann Takamaki')).map((u) => u.label), ['Ann Takamaki']);
  assert.strictEqual(folderUnits(path.join(root, 'P4 - Persona 5 Royal - Conversation Cut-Ins (Party) - Ren Amamiya')).length, 0);
  assert.strictEqual(folderUnits(path.join(root, '없는 폴더')).length, 0);
  // 표정 폴더로 나뉜 예전 묶음에 다른 번호의 그림이 섞여 있어도 표정 폴더가 캐릭터가 되지 않음
  put('PS3 - Persona 5 - Bust-Ups - Twins', 'Twins', '0 Normal', 'b102_000_00.png'); put('PS3 - Persona 5 - Bust-Ups - Twins', 'Twins', '1 Smiling', 'b102_001_00.png'); put('PS3 - Persona 5 - Bust-Ups - Twins', 'Twins', '1 Smiling', 'b103_001_00.png');
  const tw = folderUnits(path.join(root, 'PS3 - Persona 5 - Bust-Ups - Twins'));
  assert.deepStrictEqual([tw.length, tw[0].label, tw[0].entries.length], [1, 'Twins', 2]);
  // 캐릭터 폴더가 둘뿐이고 하나의 이름에 표정 낱말이 들어 있어도 따로따로
  const two = fs.mkdtempSync(path.join(os.tmpdir(), 'cast2-'));
  fs.mkdirSync(path.join(two, 'P - Sadayo Kawakami', 'Sadayo Kawakami'), { recursive: true }); fs.writeFileSync(path.join(two, 'P - Sadayo Kawakami', 'Sadayo Kawakami', 'b109_000_00.png'), '');
  fs.mkdirSync(path.join(two, 'P - Ann Takamaki', 'Ann'), { recursive: true }); fs.writeFileSync(path.join(two, 'P - Ann Takamaki', 'Ann', 'b004_000_01.png'), '');
  assert.deepStrictEqual(folderUnits(two).map((u) => u.label).sort(), ['Ann Takamaki', 'Sadayo Kawakami']);
  assert.ok(/Sadayo Kawakami/.test(folderUnits(two).find((u) => u.label === 'Sadayo Kawakami').source), '어느 묶음에서 왔는지');
  // 너무 큰 폴더는 끝까지 뒤지지 않고 그만둠
  assert.strictEqual(folderUnits(two, { maxDirs: 2 }).cut, true);
  assert.strictEqual(folderUnits(two).cut, false);
  fs.rmSync(two, { recursive: true, force: true });
  fs.rmSync(root, { recursive: true, force: true });
}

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
assert.strictEqual(findPatch(base, BW, BH, Buffer.alloc(PW * PH * 4, 255), PW, PH), null, '어디와도 안 닮은 조각 (불투명한 흰 조각)');
assert.strictEqual(findPatch(base, BW, BH, Buffer.alloc(PW * PH * 4, 200), PW, PH), null, '비교할 불투명한 점이 없는 조각');
{ // 밋밋한 바탕 위의 가는 선: 뽑은 점만으로는 옆 자리와 비기지만, 전부 견줘서 정확한 자리를 찾음
  const W = 200, H2 = 120, pw2 = 64, ph2 = 32, at = { x: 110, y: 60 };
  const flat = Buffer.alloc(W * H2 * 4); for (let k = 0; k < W * H2; k++) { flat[k * 4] = 240; flat[k * 4 + 1] = 220; flat[k * 4 + 2] = 200; flat[k * 4 + 3] = 255; }
  for (let x = at.x + 20; x < at.x + 44; x++) for (let y = at.y + 15; y < at.y + 17; y++) { const i = (y * W + x) * 4; flat[i] = 120; flat[i + 1] = 40; flat[i + 2] = 40; }
  const piece = Buffer.alloc(pw2 * ph2 * 4); for (let y = 0; y < ph2; y++) for (let x = 0; x < pw2; x++) flat.copy(piece, (y * pw2 + x) * 4, ((at.y + y) * W + at.x + x) * 4, ((at.y + y) * W + at.x + x) * 4 + 4);
  assert.deepStrictEqual(findPatch(flat, W, H2, piece, pw2, ph2), at);
}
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
// 뿌연 그림 가려내기: 검은 선이 있는 보통 그림은 값이 낮고, 검정이 회색으로 뜬 그림은 높음. 투명한 곳은 세지 않음
{
  const img = (dark) => { const p = Buffer.alloc(100 * 4); for (let k = 0; k < 100; k++) { const v = k < 5 ? dark : 220; p[k * 4] = p[k * 4 + 1] = p[k * 4 + 2] = v; p[k * 4 + 3] = 255; } return p; };
  assert.ok(darkPoint(img(8), 10, 10) <= WASHED && darkPoint(img(60), 10, 10) > WASHED);
  const t = img(60); for (let k = 50; k < 100; k++) t.fill(0, k * 4, k * 4 + 4); // 투명한 검정 절반
  assert.strictEqual(darkPoint(t, 10, 10), 60);
  assert.strictEqual(darkPoint(Buffer.alloc(16), 2, 2), 0, '불투명한 점이 없는 그림');
}
console.log('✓ 캐릭터 zip (표정 고르기 · 입 조각 맞추기) 테스트 통과');

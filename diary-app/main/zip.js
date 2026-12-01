// 아주 작은 zip 읽기 (외부 모듈 없이): 파일 목록과 내용만. 저장(0)·deflate(8) 방식 지원.
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip 파일이 아니에요.');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString(flags & 0x800 ? 'utf8' : 'latin1');
    entries.push({ name, method, csize, usize, local });
    p += 46 + nlen + elen + clen;
  }
  const read = (e) => {
    if (e.usize > 40 * 1024 * 1024) throw new Error('그림이 너무 커요.');
    const nlen = buf.readUInt16LE(e.local + 26), elen = buf.readUInt16LE(e.local + 28);
    const start = e.local + 30 + nlen + elen;
    const data = buf.slice(start, start + e.csize);
    if (e.method === 0) return data;
    if (e.method === 8) return zlib.inflateRawSync(data);
    throw new Error('지원하지 않는 압축 방식이에요.');
  };
  return { entries, read };
}

// 표정 6칸에 맞는 그림 고르기: 폴더 이름(Normal, Smiling, Annoyed …)의 낱말로 판단
const MOOD_WORDS = {
  base: [/normal|neutral|default/],
  smile: [/smil|happy|grin|laugh/],
  talk: [/talk|speak/], // '놀람' 그림을 여기 쓰지 않음: 말할 때 기본↔놀란 얼굴이 번갈아 나와 어색함. 말하기는 입 조각으로 따로 만듦 (mouthFor)
  wink: [/wink|blush|shiny|greedy|smug/],
  serious: [/annoy|angry|anger|serious|scowl|frown|determin/],
  closed: [/closed|melanch|sad|squint|tired|sigh/],
};
function pickFaces(entries) {
  const pngs = entries.filter((e) => /\.png$/i.test(e.name) && !/(^|\/)(__MACOSX|\._)/.test(e.name) && !/_[em]\d+\.png$/i.test(e.name));
  if (!pngs.length) return {};
  const items = pngs.map((e) => {
    const parts = e.name.split('/'); const folder = (parts.length > 1 ? parts[parts.length - 2] : parts[parts.length - 1]).toLowerCase();
    const num = parseInt(folder, 10);
    return { e, folder, variant: /\((?![^)]*(eye|mouth))/.test(folder), num: Number.isFinite(num) ? num : 999 };
  }).sort((a, b) => (a.variant - b.variant) || (a.num - b.num) || a.e.name.localeCompare(b.e.name));
  // 번호로 된 파일(b108_000_00.png = 캐릭터_표정_옷): 000 기본 / 001 웃음 / 002 짜증·진지 / 003 우울·눈감음 / 004 놀람 / 005 찡그림 / 006·008 홍조·반짝.
  // 표정 번호가 100 이상이면 다른 모습(괴도 옷 등). 옷 번호는 묶음에 있는 것 중 가장 작은 것을 기본 옷으로 봄
  // (예전 묶음은 기본이 _00, 로열판 동료 묶음은 _01 ~ _07 로 옷이 여러 벌)
  const CODE = { base: [0], smile: [1, 11], serious: [2, 3], closed: [3, 5], wink: [6, 8, 11, 5] };
  const flat = items.every((i) => !Object.values(MOOD_WORDS).some((res) => res.some((re) => re.test(i.folder))));
  for (const i of items) {
    const m = i.e.name.match(/_(\d{3})_(\d{2})\.png$/i);
    i.code = m ? parseInt(m[1], 10) : null; i.outfit = m ? parseInt(m[2], 10) : null;
  }
  const outfit = Math.min(...items.filter((i) => i.code !== null && i.code < 100).map((i) => i.outfit)); // 기본 옷 (해당 파일이 없으면 Infinity)
  for (const i of items) if (i.code !== null && (i.code >= 100 || i.outfit !== outfit)) i.variant = true;
  const out = {}, used = new Set();
  if (flat) for (const mood of Object.keys(CODE)) for (const c of CODE[mood]) {
    const hit = items.find((i) => !i.variant && i.code === c && !used.has(i.e));
    if (hit) { out[mood] = hit.e; used.add(hit.e); break; }
  }
  for (const mood of Object.keys(MOOD_WORDS)) {
    const hit = items.find((i) => !used.has(i.e) && !i.variant && MOOD_WORDS[mood].some((re) => re.test(i.folder)));
    if (hit) { out[mood] = hit.e; used.add(hit.e); }
  }
  if (!out.base) { out.base = items[0].e; used.add(items[0].e); }
  // 못 찾은 칸은 비워 둠 (그 표정 차례에는 기본 표정이 나옴). 남는 그림을 아무 칸에나 넣으면 웃을 차례에 놀란 얼굴이 나오는 식으로 어긋남
  return out;
}

// 'PlayStation 3 - Persona 5 - Bust-Ups - Tae Takemi.zip' → 'Tae Takemi'
function labelFromFile(file) {
  let s = file.replace(/\.zip$/i, '').replace(/_/g, ' ').replace(/^[0-9a-f]{8}-/i, '');
  const parts = s.split(/\s+-\s+/);
  return parts[parts.length - 1].replace(/\s*\(\d+\)\s*$/, '').trim() || s.trim();
}

// 기본 표정 그림에 딸린 입 조각: { closed: 다문 입(원래 그림과 같은 모양), open: 벌린 입 } (없으면 null).
// 이름은 '기본그림_m1.png'(다문 입) · '_m2'(조금 벌림) · '_m3'(벌림)
function mouthFor(entries, baseEntry) {
  const stem = baseEntry.name.replace(/\.png$/i, '');
  const part = (n) => entries.find((e) => e.name.toLowerCase() === `${stem}_m${n}.png`.toLowerCase());
  const closed = part(1), open = part(3) || part(2);
  return closed && open ? { closed, open } : null;
}

// ---------- zip 을 풀어 둔 폴더 ----------
// 고른 폴더 안에서 캐릭터 초상화 묶음을 찾아 [{ label, entries, read }] 로 돌려줌 (zip 하나와 같은 모양).
// 초상화 그림은 이름이 'b캐릭터번호_표정_옷.png'. 한 폴더 안의 그림이 모두 같은 캐릭터 번호면 그 폴더가 한 캐릭터이고,
// 여러 캐릭터가 섞여 있으면(여러 묶음을 모아 둔 큰 폴더) 하위 폴더별로 다시 나눔. 그런 이름의 그림이 없는 폴더(컷인 · 아이콘 등)는 건너뜀
const BUST = /(^|\/)b(\d{3})_\d{3}_\d{2}\.png$/i;
function folderUnits(root, { maxFiles = 20000, maxDepth = 6 } = {}) {
  const files = []; // 고른 폴더 기준의 경로 ('/' 로 이음)
  const walk = (dir, rel, depth) => {
    if (depth > maxDepth || files.length >= maxFiles) return;
    let list = [];
    try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const d of list.sort((a, b) => a.name.localeCompare(b.name))) {
      if (d.name.startsWith('.') || d.name === '__MACOSX') continue;
      const full = path.join(dir, d.name), r = rel ? `${rel}/${d.name}` : d.name;
      let isDir = d.isDirectory();
      if (d.isSymbolicLink()) { try { isDir = fs.statSync(full).isDirectory(); } catch { continue; } }
      if (isDir) walk(full, r, depth + 1);
      else if (/\.png$/i.test(d.name) && files.length < maxFiles) files.push(r);
    }
  };
  walk(root, '', 0);
  const unit = (prefix, list, name) => {
    const cut = prefix ? prefix.length + 1 : 0;
    return { label: labelFromFile(name), entries: list.map((f) => ({ name: f.slice(cut), full: f })), read: (e) => fs.readFileSync(path.join(root, ...e.full.split('/'))) };
  };
  const codesOf = (list) => { const n = new Map(); for (const f of list) { const m = f.match(BUST); if (m) n.set(m[2], (n.get(m[2]) || 0) + 1); } return n; };
  const split = (prefix, list, name) => {
    const codes = codesOf(list);
    if (!codes.size) return [];
    if (codes.size === 1) return [unit(prefix, list, name)];
    // 여러 캐릭터 번호가 섞임: 하위 폴더별로 다시 나누고, 이 폴더에 바로 놓인 그림들은 그중 가장 많은 번호의 것만 한 캐릭터로 봄
    // (한 캐릭터 폴더에 다른 모습이 다른 번호로 몇 장 같이 든 묶음이 있음)
    const groups = new Map(), direct = [];
    for (const f of list) {
      const rest = f.slice(prefix ? prefix.length + 1 : 0), cutAt = rest.indexOf('/');
      if (cutAt < 0) { direct.push(f); continue; }
      const sub = rest.slice(0, cutAt);
      if (!groups.has(sub)) groups.set(sub, []);
      groups.get(sub).push(f);
    }
    const only = groups.size === 1 && !direct.length; // 폴더 하나만 들어 있으면 이름은 바깥 폴더 것을 그대로 씀 (묶음 이름이 더 자세함)
    const out = [...groups].flatMap(([sub, fl]) => split(prefix ? `${prefix}/${sub}` : sub, fl, only ? name : sub));
    const mine = [...codesOf(direct)].sort((a, b) => b[1] - a[1])[0];
    if (mine) out.push(unit(prefix, direct.filter((f) => new RegExp(`(^|/)b${mine[0]}_`, 'i').test(f)), name));
    return out;
  };
  return split('', files, path.basename(root));
}

module.exports = { readZip, pickFaces, mouthFor, labelFromFile, folderUnits };

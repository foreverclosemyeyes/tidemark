// 그림 조각 맞추기: 작은 조각(입 모양 등)이 큰 그림의 어디에 해당하는지 찾고, 그 자리에 다른 조각을 덧붙인다.
// 게임 초상화 묶음에는 표정마다 '입 다문 것 · 조금 벌린 것 · 벌린 것' 조각이 따로 들어 있는데, 자리는 적혀 있지 않다.
// 다문 입 조각은 원래 그림의 그 부분과 똑같으므로, 똑같은 곳을 찾으면 그 자리가 입이다.
// 그림 자료는 4바이트씩(색 3 + 투명도 1)인 Buffer/Uint8Array. 색 순서는 큰 그림과 조각이 같기만 하면 됨.
'use strict';

const SOLID = 250; // 조각에서 이만큼 불투명한 점만 비교 (가장자리의 반투명한 점은 뺌)

// 조각이 큰 그림과 가장 비슷한 자리 { x, y } (비슷한 곳이 없으면 null).
// 꼭 같지는 않아도 됨: 게임 그림은 조각마다 따로 압축돼 있어서 같은 부분도 색이 조금씩 다르다. maxDiff = 점 하나의 색 차이(세 색의 합) 평균 허용값
function findPatch(base, bw, bh, patch, pw, ph, maxDiff = 12) {
  if (pw > bw || ph > bh) return null;
  const solid = [];
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) if (patch[(y * pw + x) * 4 + 3] >= SOLID) solid.push(y * pw + x);
  if (solid.length < 64) return null;
  // 자리마다 고르게 뽑은 점 몇십 개의 색 차이만 먼저 더해 보고(지금까지의 가장 좋은 값을 넘으면 바로 그만), 가장 좋은 자리 하나를 전부 비교해 확인
  // 뽑는 점: 고르게 16개 + 무늬가 있는 곳(옆 점과 색 차이가 큰 곳)에서 48개. 고르게만 뽑으면 밋밋한 살색만 걸려서 아무 데나 맞는다고 나옴
  const isSolid = new Uint8Array(pw * ph); for (const p of solid) isSolid[p] = 1;
  const edge = (p) => {
    const x = p % pw, y = Math.floor(p / pw); let g = 0;
    for (const q of [x + 1 < pw ? p + 1 : -1, y + 1 < ph ? p + pw : -1]) if (q >= 0 && isSolid[q]) for (let c = 0; c < 3; c++) g += Math.abs(patch[p * 4 + c] - patch[q * 4 + c]);
    return g;
  };
  const busy = solid.map((p) => [edge(p), p]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(48, Math.floor(solid.length / 8))).map((e) => e[1]);
  const spread = (list, n) => Array.from({ length: n }, (_, k) => list[Math.floor(((k + 0.5) * list.length) / n)]);
  const probes = [...spread(busy, 48), ...spread(solid, 16)];
  const off = probes.map((p) => (Math.floor(p / pw) * bw + (p % pw)) * 4), pat = probes.map((p) => p * 4);
  let best = Infinity, bx = -1, by = -1;
  for (let y = 0; y <= bh - ph; y++) for (let x = 0; x <= bw - pw; x++) {
    const o = (y * bw + x) * 4; let sum = 0;
    for (let k = 0; k < 64 && sum < best; k++) {
      const b = o + off[k], q = pat[k];
      sum += Math.abs(base[b] - patch[q]) + Math.abs(base[b + 1] - patch[q + 1]) + Math.abs(base[b + 2] - patch[q + 2]) + (base[b + 3] >= SOLID ? 0 : 255);
    }
    if (sum < best) { best = sum; bx = x; by = y; }
  }
  if (bx < 0) return null;
  // 뽑은 점만으로는 바로 옆 자리와 비길 수 있음(밋밋한 살색 위의 가는 입 선) → 그 둘레 ±8 을 조각의 모든 점으로 다시 견줘 가장 맞는 자리로
  const whole = (x, y, stop) => {
    let total = 0;
    for (const p of solid) {
      const b = ((y + Math.floor(p / pw)) * bw + x + (p % pw)) * 4, q = p * 4;
      total += Math.abs(base[b] - patch[q]) + Math.abs(base[b + 1] - patch[q + 1]) + Math.abs(base[b + 2] - patch[q + 2]) + (base[b + 3] >= SOLID ? 0 : 255);
      if (total >= stop) break;
    }
    return total;
  };
  let fine = Infinity, fx = bx, fy = by;
  for (let y = Math.max(0, by - 8); y <= Math.min(bh - ph, by + 8); y++) for (let x = Math.max(0, bx - 8); x <= Math.min(bw - pw, bx + 8); x++) {
    const t = whole(x, y, fine);
    if (t < fine) { fine = t; fx = x; fy = y; }
  }
  return fine / solid.length <= maxDiff ? { x: fx, y: fy } : null;
}

// 큰 그림의 (x, y) 자리에 조각을 덧붙인 새 자료. premultiplied = 색에 투명도가 미리 곱해진 자료인지 (Electron 의 bitmap 은 그렇다)
function pastePatch(base, bw, patch, pw, ph, x, y, premultiplied = true) {
  const out = Buffer.from(base);
  for (let py = 0; py < ph; py++) for (let px = 0; px < pw; px++) {
    const s = (py * pw + px) * 4, d = ((y + py) * bw + x + px) * 4, a = patch[s + 3] / 255;
    if (!a) continue;
    for (let c = 0; c < 3; c++) out[d + c] = Math.round((premultiplied ? patch[s + c] : patch[s + c] * a) + out[d + c] * (1 - a));
    out[d + 3] = Math.round(patch[s + 3] + out[d + 3] * (1 - a));
  }
  return out;
}

// 그림에서 가장 어두운 쪽 1% 의 밝기 (0~255, 불투명한 점만). 초상화에는 검은 선이 늘 있어서 보통은 0 에 가깝다.
// 이 값이 높으면(검은 선이 회색) 뿌옇게 저장된 그림이라 색을 맞춰 줘야 한다 (로열판의 일부 묶음이 그렇다. 묶음 이름만으로는 알 수 없음)
function darkPoint(px, w, h) {
  const hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < w * h * 4; i += 4) if (px[i + 3] >= SOLID) { hist[Math.round((px[i] + px[i + 1] + px[i + 2]) / 3)]++; n++; }
  if (!n) return 0;
  let seen = 0;
  for (let v = 0; v < 256; v++) { seen += hist[v]; if (seen >= n * 0.01) return v; }
  return 255;
}
const WASHED = 32; // darkPoint 가 이보다 높으면 뿌연 그림

module.exports = { findPatch, pastePatch, darkPoint, WASHED };

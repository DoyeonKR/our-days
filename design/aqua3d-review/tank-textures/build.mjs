// 수조 바닥 · 바위 무늬(2026-12-05) — 우리 수조 배경 그림(public/aqua/tank/tank_N.webp)의 모래 · 바위 자리를 떼어 이어 붙는 타일로 만든다.
//   node design/aqua3d-review/tank-textures/build.mjs   → public/aqua/tank/ground_sand.webp · ground_rock.webp (512 · 알파 = 높이)
// 방법: ① 큰 명암(빛 · 그늘)을 빼고 잔무늬 · 색만 남긴다 ② 네모 조각을 겹쳐 가며 이웃과 가장 잘 맞는 조각을 골라 가장 덜 다른 선을 따라 잇는다(image quilting).
//       가로세로 끝도 처음과 잇는다(이어 붙는 타일). 같은 씨앗 = 같은 그림.
import sharp from 'sharp';
const A = 'public/aqua/tank/';
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** 조각 원본 — 떼어 낸 자리를 scale 배로, 큰 명암은 blur 로 재서 나눈다 */
async function source(list, blur, gain, tone) {
  const out = [];
  for (const [f, l, t, w, h, k] of list) {
    const W = Math.round(w * k), H = Math.round(h * k);
    const base = sharp(A + f).extract({ left: l, top: t, width: w, height: h }).resize(W, H, { kernel: 'lanczos3' }).removeAlpha();
    const a = await base.clone().raw().toBuffer(), b = await base.clone().blur(blur * k).raw().toBuffer();
    const px = new Float32Array(W * H * 3); let m = [0, 0, 0];
    for (let i = 0; i < W * H; i++) {
      const lb = (b[i * 3] + b[i * 3 + 1] + b[i * 3 + 2]) / 3 + 6;
      for (let c = 0; c < 3; c++) { const v = a[i * 3 + c] / lb; px[i * 3 + c] = v; m[c] += v; }
    }
    m = m.map(v => v / (W * H)); const g = (m[0] + m[1] + m[2]) / 3;
    for (let i = 0; i < W * H; i++) {
      // 색은 반만 — 그림의 물빛 · 노을빛 얼룩은 빼고 낟알마다 다른 빛깔만 남긴다. 너무 튀는 점(조약돌 · 반짝임)은 눌러 둔다
      const d = [0, 1, 2].map(c => (px[i * 3 + c] - m[c]) / g), l = (d[0] + d[1] + d[2]) / 3, lim = Math.tanh(l * gain * 1.6) / 1.6;
      for (let c = 0; c < 3; c++) px[i * 3 + c] = tone[c] * (1 + lim + Math.max(-0.1, Math.min(0.1, (d[c] - l) * 0.45)));
    }
    out.push({ px, W, H });
  }
  return out;
}
/** 겹친 띠에서 가장 덜 다른 선(세로). cost[y][x] → 줄마다 x */
function cut(cost, n, ov) {
  const acc = cost.map(r => Float64Array.from(r)), path = new Int32Array(n);
  for (let y = 1; y < n; y++) for (let x = 0; x < ov; x++) acc[y][x] += Math.min(acc[y - 1][x], x ? acc[y - 1][x - 1] : 1e9, x < ov - 1 ? acc[y - 1][x + 1] : 1e9);
  let x = 0; for (let i = 1; i < ov; i++) if (acc[n - 1][i] < acc[n - 1][x]) x = i; path[n - 1] = x;
  for (let y = n - 2; y >= 0; y--) { let b = x; for (const d of [-1, 1]) if (x + d >= 0 && x + d < ov && acc[y][x + d] < acc[y][b]) b = x + d; x = b; path[y] = x; }
  return path;
}
function quilt(srcs, N, B, ov, tries0, calm = 0) {
  const step = B - ov, n = Math.round(N / step), S = n * step, out = new Float32Array(S * S * 3), filled = new Uint8Array(S * S);
  const at = (x, y) => (((y % S) + S) % S) * S + ((x % S) + S) % S;
  for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++) {
    const X = bx * step, Y = by * step; const cand = []; let tries = tries0;
    for (let t = 0; t < tries; t++) {
      const s = srcs[Math.floor(rnd() * srcs.length)], sx = Math.floor(rnd() * (s.W - B)), sy = Math.floor(rnd() * (s.H - B)); let e = 0, c = 0;
      // 조약돌 · 흰 반짝임이 큰 조각은 버린다(반복될 때 그 점이 줄지어 보인다)
      if (calm) { let bad = 0; for (let y = 0; y < B; y += 2) for (let x = 0; x < B; x += 2) { const k = ((sy + y) * s.W + sx + x) * 3; if (Math.abs(s.px[k + 1] / calm - 1) > 0.26) bad++; } if (bad > B * B / 4 * 0.012) { if (t < tries * 8 || !cand.length) tries++; continue; } }
      for (let y = 0; y < B; y += 2) for (let x = 0; x < B; x += 2) { const o = at(X + x, Y + y); if (!filled[o]) continue; const k = ((sy + y) * s.W + sx + x) * 3; for (let q = 0; q < 3; q++) e += (out[o * 3 + q] - s.px[k + q]) ** 2; c++; }
      cand.push({ s, sx, sy, e: e / Math.max(1, c) });
    }
    // 가장 잘 맞는 하나만 고르면 무늬 없는 같은 조각이 줄지어 박힌다 — 잘 맞는 열 안에서 아무거나
    cand.sort((p, q) => p.e - q.e); const { s, sx, sy } = cand[Math.floor(rnd() * Math.min(10, cand.length))], w = new Float32Array(B * B).fill(1), diff = (x, y) => { const o = at(X + x, Y + y); if (!filled[o]) return 0; const k = ((sy + y) * s.W + sx + x) * 3; let e = 0; for (let q = 0; q < 3; q++) e += (out[o * 3 + q] - s.px[k + q]) ** 2; return e; };
    const soft = d => Math.max(0, Math.min(1, d / 5 + 0.5));
    const side = (get, set) => { const cost = []; for (let i = 0; i < B; i++) { const r = new Float64Array(ov); for (let j = 0; j < ov; j++) r[j] = get(j, i); cost.push(r); } const p = cut(cost, B, ov); for (let i = 0; i < B; i++) for (let j = 0; j < ov; j++) set(j, i, soft(j - p[i])); };
    if (filled[at(X, Y + B / 2)]) side((j, i) => diff(j, i), (j, i, v) => { w[i * B + j] *= v; });
    if (filled[at(X + B / 2, Y)]) side((j, i) => diff(i, j), (j, i, v) => { w[j * B + i] *= v; });
    if (filled[at(X + B - 1, Y + B / 2)]) side((j, i) => diff(B - 1 - j, i), (j, i, v) => { w[i * B + B - 1 - j] *= v; });
    if (filled[at(X + B / 2, Y + B - 1)]) side((j, i) => diff(i, B - 1 - j), (j, i, v) => { w[(B - 1 - j) * B + i] *= v; });
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const o = at(X + x, Y + y), k = ((sy + y) * s.W + sx + x) * 3, v = filled[o] ? w[y * B + x] : 1; for (let q = 0; q < 3; q++) out[o * 3 + q] = out[o * 3 + q] * (1 - v) + s.px[k + q] * v; filled[o] = 1; }
  }
  return { px: out, S };
}
async function save(name, { px, S }, quality) {
  // 알파 = 높이(밝은 데가 솟은 것으로) — 셰이더가 잔 굴곡에 쓴다
  const raw = Buffer.alloc(S * S * 3); let lo = 9, hi = 0; for (const v of px) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < raw.length; i++) raw[i] = Math.max(0, Math.min(255, px[i] * 255));
  await sharp(raw, { raw: { width: S, height: S, channels: 3 } }).resize(512, 512).webp({ quality }).toFile(`public/aqua/tank/${name}.webp`);
  console.log(name, S, lo.toFixed(2), hi.toFixed(2), (await sharp(`public/aqua/tank/${name}.webp`).metadata()).size);
}
const sand = await source([['tank_3.webp', 60, 1150, 900, 130, 1.1], ['tank_1.webp', 300, 975, 420, 90, 1.5], ['tank_4.webp', 100, 1200, 800, 80, 1.0]], 4.5, 1.35, [0.80, 0.775, 0.725]);
await save('ground_sand', quilt(sand, 512, 68, 22, 160, 0.775), 82);
/* 바위 — 그림 속 바위는 조각이 백 픽셀 남짓이라 이어 붙이면 얼룩이 됐다. 생김새는 계산으로(접힌 능선 · 갈라진 금 · 팬 구멍), 빛깔만 우리 배경 그림의 바위에서 뽑는다 */
const R = 512, H01 = (i, j, s) => { const x = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
const vn = (u, v, c, s) => { const x = u * c, y = v * c, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * f * (f * (f * 6 - 15) + 10), b = g * g * g * (g * (g * 6 - 15) + 10), h = (p, q) => H01(((p % c) + c) % c, ((q % c) + c) % c, s); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
const fbm = (u, v, c, s, o) => { let a = 0.5, r = 0, n = 0; for (let k = 0; k < o; k++) { r += a * vn(u, v, c, s + k); n += a; a *= 0.5; c *= 2; } return r / n; };
const ridge = (u, v, c, s, o) => { let a = 0.5, r = 0, n = 0, p = 1; for (let k = 0; k < o; k++) { const w = 1 - Math.abs(vn(u, v, c, s + k) * 2 - 1); r += a * w * w * p; n += a; p = 0.4 + 0.6 * w; a *= 0.55; c *= 2; } return r / n; };
const worley = (u, v, c, s) => { const x = u * c, y = v * c, i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const a = ((i + p) % c + c) % c, b = ((j + q) % c + c) % c, d = Math.hypot(i + p + H01(a, b, s) - x, j + q + H01(a, b, s + 9) - y); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return [d1, d2]; };
const hgt = new Float32Array(R * R);
for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
  const u = x / R, v = y / R, wu = u + (fbm(u, v, 4, 1, 4) - 0.5) * 0.16, wv = v + (fbm(u, v, 4, 11, 4) - 0.5) * 0.16;
  const [a1, a2] = worley(wu, wv, 4, 21), [p1] = worley(wu, wv, 30, 41), layer = Math.abs((((v * 9 + (fbm(u, v, 3, 5, 4) - 0.5) * 5) % 1) + 1) % 1 - 0.5) * 2;
  // 금은 드문드문 — 모든 칸을 두르면 조약돌 담처럼 보였다
  const crackOn = Math.max(0, Math.min(1, (fbm(u, v, 3, 121, 3) - 0.5) * 7)), crack = 1 - (1 - Math.min(1, (a2 - a1) * 11)) * crackOn, pit = fbm(u, v, 6, 51, 3) > 0.55 ? Math.min(1, p1 * 2.4) : 1;
  hgt[y * R + x] = (ridge(wu, wv, 4, 61, 7) * 0.62 + ridge(wu + 0.37, wv * 1.0 + 0.11, 11, 141, 5) * 0.24 + fbm(u, v, 24, 71, 5) * 0.26 + layer * 0.07) * (0.6 + 0.4 * crack) * (0.82 + 0.18 * pit);
}
const blurH = (src, r) => { let a = src; for (let pass = 0; pass < 3; pass++) for (const dir of [1, R]) { const o = new Float32Array(R * R); for (let i = 0; i < R; i++) { let s = 0; const id = k => dir === 1 ? i * R + ((k % R) + R) % R : (((k % R) + R) % R) * R + i; for (let k = -r; k <= r; k++) s += a[id(k)]; for (let k = 0; k < R; k++) { o[id(k)] = s / (2 * r + 1); s += a[id(k + r + 1)] - a[id(k - r)]; } } a = o; } return a; };
const near = blurH(hgt, 3), wide = blurH(hgt, 14), px = new Float32Array(R * R * 3);
// 우리 배경 그림(tank_4 · tank_3)의 바위에서 잰 빛깔 — 짙은 회색 · 밝은 회갈색 · 황토
const DARK = [0.25, 0.25, 0.25], LIGHT = [0.66, 0.64, 0.59], OCHRE = [0.62, 0.50, 0.34];
for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
  const k = y * R + x, u = x / R, v = y / R, cav = hgt[k] - near[k], big = hgt[k] - wide[k];
  const t = Math.max(0, Math.min(1, 0.46 + big * 1.9 + cav * 5.5 + (fbm(u, v, 5, 81, 5) - 0.5) * 0.55 + (H01(x, y, 91) - 0.5) * 0.14)), oc = Math.max(0, Math.min(1, (fbm(u + (fbm(u, v, 3, 131, 4) - 0.5) * 0.5, v + (fbm(u, v, 3, 151, 4) - 0.5) * 0.5, 4, 101, 5) - 0.53) * 4)) * 0.45;
  for (let c = 0; c < 3; c++) px[k * 3 + c] = (DARK[c] + (LIGHT[c] - DARK[c]) * t) * (1 - oc) + OCHRE[c] * (0.45 + 0.75 * t) * oc;
}
await save('ground_rock', { px, S: R }, 84);

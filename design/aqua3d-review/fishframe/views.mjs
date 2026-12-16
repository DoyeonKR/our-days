// 기준 이미지 → 네 방향 그림(옆 · 위 · 아래 · 앞). 시트(네 칸 한 줄) 또는 옆모습 한 장(투명 배경 카드)을 받는다.
// 돌려주는 그림은 모두 머리가 오른쪽이고, 배경을 뺀 칸(mask)과 '가장 가까운 물고기 칸'(near — 가장자리에 배경색이 번지지 않게)을 함께 갖는다.
import sharp from 'sharp';
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), L3 = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** 배경을 완만한 색 면(2차식)으로 맞춘 뒤, 테두리에서 그 색과 가까운 칸을 따라가며 지운다 */
function cutBackground(d, w, h, tol) {
  const terms = (x, y) => { const a = x / w - .5, b = y / h - .5; return [1, a, b, a * a, a * b, b * b]; }, fit = (pts) => { const n = 6, A = Array.from({length: n}, () => new Float64Array(n + 3)); for (const [x, y] of pts) { const t = terms(x, y), i = (y * w + x) * 4; for (let r = 0; r < n; r++) { for (let c = 0; c < n; c++) A[r][c] += t[r] * t[c]; for (let k = 0; k < 3; k++) A[r][n + k] += t[r] * d[i + k]; } }
    for (let i = 0; i < n; i++) { let p = i; for (let r = i; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < n + 3; c++) A[r][c] -= f * A[i][c]; } } return [0, 1, 2].map((k) => A.map((r, i) => r[n + k] / r[i])); };
  let pts = []; for (let x = 2; x < w - 2; x += 6) for (let y = 2; y < h * .05; y += 5) pts.push([x, y], [x, h - 1 - y]); for (let y = 2; y < h - 2; y += 6) for (let x = 2; x < w * .012; x += 4) pts.push([x, y], [w - 1 - x, y]);
  let C = fit(pts); const dist = (x, y) => { const t = terms(x, y), i = (y * w + x) * 4; let s = 0; for (let k = 0; k < 3; k++) { let v = 0; for (let q = 0; q < 6; q++) v += C[k][q] * t[q]; s += (d[i + k] - v) ** 2; } return Math.sqrt(s); };
  for (let r = 0; r < 2; r++) { pts = []; for (let y = 3; y < h; y += 7) for (let x = 3; x < w; x += 7) if (dist(x, y) < 14) pts.push([x, y]); C = fit(pts); }
  const bg = new Uint8Array(w * h), q = []; const push = (x, y) => { const i = y * w + x; if (!bg[i] && dist(x, y) < tol) { bg[i] = 1; q.push(i); } }; for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); } while (q.length) { const i = q.pop(), x = i % w, y = (i - x) / w; if (x) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
  return bg.map((v) => 1 - v);
}
/** 덩어리로 나눈다 */
export function blobs(m, w, h) { const lab = new Int32Array(w * h), out = []; for (let k = 0; k < w * h; k++) { if (lab[k] || !m[k]) continue; const id = out.length + 1, st = [k], px = []; lab[k] = id; let x0 = w, x1 = 0, y0 = h, y1 = 0; while (st.length) { const i = st.pop(), x = i % w, y = (i - x) / w; px.push(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && m[j] && !lab[j]) { lab[j] = id; st.push(j); } } out.push({id, px, x0, x1, y0, y1}); } return {lab, list: out}; }

/** 그림 한 장 — 잘라 낸 칸. at(x, y) 는 매끈하게 읽은 색(물고기 밖은 가장 가까운 물고기 색) */
export function makeView(d, w, h, mask) {
  const edge = 2, inner = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let ok = mask[y * w + x]; for (let b = -edge; b <= edge && ok; b++) for (let a = -edge; a <= edge; a++) if (a * a + b * b <= edge * edge + 1 && (x + a < 0 || y + b < 0 || x + a >= w || y + b >= h || !mask[(y + b) * w + x + a])) { ok = 0; break; } inner[y * w + x] = ok; }
  const near = new Int32Array(w * h).fill(-1), q = []; for (let i = 0; i < w * h; i++) if (inner[i]) { near[i] = i; q.push(i); } for (let a = 0; a < q.length; a++) { const i = q[a], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && near[j] < 0) { near[j] = near[i]; q.push(j); } }
  const V = {w, h, mask, inner, near, rgb: new Float32Array(w * h * 3)}; for (let i = 0; i < w * h; i++) { const n = Math.max(0, near[i]) * 4; for (let k = 0; k < 3; k++) V.rgb[i * 3 + k] = d[n + k]; }
  let l = w, r = 0, t = h, b = 0; for (let i = 0; i < w * h; i++) if (mask[i]) { const x = i % w, y = (i - x) / w; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } Object.assign(V, {l, r, t, b, W: r - l + 1, H: b - t + 1}); V.at = sampler(V.rgb, w, h, 3); return V;
}
export const sampler = (A, w, h, ch) => (px, py) => { const x = clamp(px, 0, w - 1.001), y = clamp(py, 0, h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, o = new Array(ch); for (let c = 0; c < ch; c++) o[c] = (A[(j * w + i) * ch + c] * (1 - f) + A[(j * w + i + 1) * ch + c] * f) * (1 - g) + (A[((j + 1) * w + i) * ch + c] * (1 - f) + A[((j + 1) * w + i + 1) * ch + c] * f) * g; return o; };
/** 흐린 그림 — weight 가 0 인 칸은 빼고 섞는다. 네 번째 값은 믿을 만한 정도 */
export function blur(rgb, w, h, R, weight) { let A = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { const k = weight ? weight[i] : 1; for (let c = 0; c < 3; c++) A[i * 4 + c] = rgb[i * 3 + c] * k; A[i * 4 + 3] = k; } // 상자 흐림 세 번 = 가우스에 가깝다
  const n = 3, r = Math.max(1, Math.round((Math.sqrt(12 * R * R / n + 1) - 1) / 2)), pass = (nl, np, ix) => { const o = new Float32Array(A.length); for (let l = 0; l < nl; l++) { const s = [0, 0, 0, 0]; for (let p = -r; p < np; p++) { if (p + r < np) { const i = ix(l, p + r) * 4; for (let c = 0; c < 4; c++) s[c] += A[i + c]; } if (p - r - 1 >= 0) { const i = ix(l, p - r - 1) * 4; for (let c = 0; c < 4; c++) s[c] -= A[i + c]; } if (p >= 0) { const i = ix(l, p) * 4; for (let c = 0; c < 4; c++) o[i + c] = s[c] / (2 * r + 1); } } } A = o; }; for (let k = 0; k < n; k++) { pass(h, w, (l, p) => l * w + p); pass(w, h, (l, p) => p * w + l); }
  for (let i = 0; i < w * h; i++) { const k = A[i * 4 + 3]; if (k > 1e-4) for (let c = 0; c < 3; c++) A[i * 4 + c] /= k; } return A; }

const crop = (d, w, m, b, pad) => { const W = b.x1 - b.x0 + 1 + pad * 2, H = b.y1 - b.y0 + 1 + pad * 2, o = new Uint8ClampedArray(W * H * 4), k = new Uint8Array(W * H); for (const i of b.px) { const x = i % w - b.x0 + pad, y = Math.floor(i / w) - b.y0 + pad, n = y * W + x; k[n] = 1; for (let c = 0; c < 4; c++) o[n * 4 + c] = d[i * 4 + c]; } return {d: o, w: W, h: H, m: k}; };
const turn = ({d, w, h, m}) => { const o = new Uint8ClampedArray(d.length), k = new Uint8Array(m.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, n = x * h + (h - 1 - y); k[n] = m[i]; for (let c = 0; c < 4; c++) o[n * 4 + c] = d[i * 4 + c]; } return {d: o, w: h, h: w, m: k}; }; // 시계 방향 90° — 위를 보던 머리가 오른쪽으로
const mirror = ({d, w, h, m}) => { const o = new Uint8ClampedArray(d.length), k = new Uint8Array(m.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, n = y * w + w - 1 - x; k[n] = m[i]; for (let c = 0; c < 4; c++) o[n * 4 + c] = d[i * 4 + c]; } return {d: o, w, h, m: k}; };

/** opt: {tol 배경과 얼마나 달라야 물고기인가, flip 옆모습이 왼쪽을 보면 true} */
export async function loadViews(path, opt = {}) {
  const {data, info} = await sharp(path).ensureAlpha().raw().toBuffer({resolveWithObject: true}), w = info.width, h = info.height; let clear = 0; for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] < 40) clear++;
  const card = clear / w / h > .1, m = card ? Uint8Array.from({length: w * h}, (_, i) => data[i * 4 + 3] > 110 ? 1 : 0) : cutBackground(data, w, h, opt.tol ?? 13), fin = (c) => makeView(c.d, c.w, c.h, c.m);
  // 잡티를 버리고, 한 칸에서 떨어져 나온 지느러미 조각은 그 칸에 붙인다
  let B = blobs(m, w, h).list.filter((b) => b.px.length > w * h * .00004).map((b) => ({...b})); const big = Math.max(...B.map((b) => b.px.length)); let main = B.filter((b) => b.px.length > big * .12); const want = card || main.length < 3 && w / h < 1.3 ? 1 : 4;
  if (want === 1) { main = [main.sort((a, b) => b.px.length - a.px.length)[0]]; let c = crop(data, w, m, main[0], 10); if (opt.flip) c = mirror(c); return {side: fin(c), single: true}; }
  main.sort((a, b) => b.px.length - a.px.length); main = main.slice(0, 4).sort((a, b) => a.x0 - b.x0); if (main.length < 4) throw Error(`기준 시트에서 네 칸을 찾지 못했다(찾은 칸 ${main.length}) — 칸이 붙었거나 물고기 색이 배경과 비슷하다`);
  for (const b of B) if (!main.includes(b) && !main.some((q) => q.id === b.id)) { const g = main.map((q) => Math.max(0, q.x0 - b.x1, b.x0 - q.x1) + Math.max(0, q.y0 - b.y1, b.y0 - q.y1)), k = g.indexOf(Math.min(...g)); if (g[k] < w * .012) { const q = main[k]; q.px = q.px.concat(b.px); q.x0 = Math.min(q.x0, b.x0); q.x1 = Math.max(q.x1, b.x1); q.y0 = Math.min(q.y0, b.y0); q.y1 = Math.max(q.y1, b.y1); } }
  const [a, b, c, f] = main.map((q) => crop(data, w, m, q, 10)), up = (q) => q.h > q.w ? turn(q) : q; return {side: fin(opt.flip ? mirror(a) : a), top: fin(up(b)), bottom: fin(up(c)), front: fin(f)};
}

// 기준 그림을 코드로 직접 그리는 도구(2026-12-29) [사용자: "그림도 이제 니가 직접 그려야 한다고"]
// 카드는 512px 한 장뿐이라 늘리면 흐리다 — 카드에서는 윤곽과 색 자리만 재고(펴기), 무늬 · 결 · 빛은 큰 크기로 새로 그린다.
import sharp from 'sharp';
import {noise, fbm, clamp, smooth, mix3, L3, hash, cell} from '../galapagos/sculpt/deps.mjs';
export {sharp, noise, fbm, clamp, smooth, mix3, L3, hash, cell};
export const mul = (c, k) => c.map((v) => v * k), add = (c, d, k = 1) => c.map((v, i) => v + d[i] * k), lum = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2];
/** 카드 읽기 — 투명도를 곱해 둔 색(가장자리에 바탕이 안 섞인다). at(x, y) → [r, g, b, a(0~1)] */
export async function readCard(file, blur = 0) {
  let s = sharp(file).ensureAlpha(); const {data, info} = await s.raw().toBuffer({resolveWithObject: true}), {width: W, height: H} = info, F = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { const a = data[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) F[i * 4 + k] = data[i * 4 + k] * a; F[i * 4 + 3] = a; }
  const G = blur ? blurF(F, W, H, 4, blur) : F, px = (x, y, k) => G[(clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)) * 4 + k];
  const cu = (p, q, r, s, t) => q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
  return {W, H, at(x, y) { const x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, o = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) { const R = [-1, 0, 1, 2].map((j) => cu(px(x0 - 1, y0 + j, k), px(x0, y0 + j, k), px(x0 + 1, y0 + j, k), px(x0 + 2, y0 + j, k), a)); o[k] = cu(...R, b); } const w = Math.max(o[3], 1e-3); return [clamp(o[0] / w, 0, 255), clamp(o[1] / w, 0, 255), clamp(o[2] / w, 0, 255), clamp(o[3])]; }};
}
/** 흐리기(세 번 상자 = 가우시안에 가깝다) — n 칸 짜리 실수 그림 */
export function blurF(src, W, H, n, r) {
  let a = Float32Array.from(src), b = new Float32Array(a.length); const R = Math.max(1, Math.round(r));
  const pass = (s, d, len, cnt, st, ln) => { for (let c = 0; c < cnt; c++) for (let k = 0; k < n; k++) { let sum = 0; const o = c * ln + k, g = (i) => s[o + clamp(i, 0, len - 1) * st]; for (let i = -R; i <= R; i++) sum += g(i); for (let i = 0; i < len; i++) { d[o + i * st] = sum / (2 * R + 1); sum += g(i + R + 1) - g(i - R); } } };
  for (let t = 0; t < 3; t++) { pass(a, b, W, H, n, W * n); pass(b, a, H, W, W * n, n); } return a;
}
/** 얇은 판 휘기(TPS) — from 의 점들이 to 로 가는 매끄러운 자리 옮김 */
export function tps(from, to, lam = 0) {
  const n = from.length, U = (r2) => r2 < 1e-12 ? 0 : r2 * Math.log(r2), A = Array.from({length: n + 3}, () => new Float64Array(n + 5));
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = U((from[i][0] - from[j][0]) ** 2 + (from[i][1] - from[j][1]) ** 2) + (i === j ? lam : 0); A[i][n] = 1; A[i][n + 1] = from[i][0]; A[i][n + 2] = from[i][1]; A[n][i] = 1; A[n + 1][i] = from[i][0]; A[n + 2][i] = from[i][1]; A[i][n + 3] = to[i][0]; A[i][n + 4] = to[i][1]; }
  const N = n + 3; for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c]; if (Math.abs(d) < 1e-14) throw Error('겹친 점'); for (let k = c; k < N + 2; k++) A[c][k] /= d; for (let r = 0; r < N; r++) if (r !== c && A[r][c]) { const f = A[r][c]; for (let k = c; k < N + 2; k++) A[r][k] -= f * A[c][k]; } }
  return (x, y) => { const o = [0, 1].map((k) => A[n][N + k] + A[n + 1][N + k] * x + A[n + 2][N + k] * y); for (let i = 0; i < n; i++) { const u = U((x - from[i][0]) ** 2 + (y - from[i][1]) ** 2); o[0] += A[i][N] * u; o[1] += A[i][N + 1] * u; } return o; };
}
/** 실수 그림 → PNG */
export const toPng = (F, W, H) => { const o = Buffer.alloc(W * H * 3); for (let i = 0; i < o.length; i++) o[i] = clamp(Math.round(F[i]), 0, 255); return sharp(o, {raw: {width: W, height: H, channels: 3}}).png(); };
/** 부드러운 곡선(카디널) — 점들을 지나는 촘촘한 점 */
export const through = (P, step = 24) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < step; k++) { const t = k / step; o.push([0, 1].map((q) => b[q] + .5 * t * (c[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q]))))); } } o.push(P.at(-1)); return o; };

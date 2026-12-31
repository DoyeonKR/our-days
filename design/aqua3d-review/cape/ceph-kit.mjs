// 두족류 둘(조각보갑오징어 · 조개낙지)이 같이 쓰는 작은 도구 — 벌레 무늬(튜링) · 매끈한 뼈 섞기
import {hash, clamp, smooth} from '../galapagos/sculpt/deps.mjs';

/** 한 방향 가우스 흐림(가장자리: wrap 이면 이어 붙이고 아니면 끝값) */
function blur(src, W, H, s, dirY, wrap) {
  const r = Math.ceil(s * 2.6), k = []; let sum = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); sum += v; } const out = new Float32Array(src.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0; for (let i = -r; i <= r; i++) { let X = x, Y = y; if (dirY) { Y = y + i; Y = wrap ? (Y + H * 8) % H : Math.min(H - 1, Math.max(0, Y)); } else X = Math.min(W - 1, Math.max(0, x + i)); a += src[Y * W + X] * k[i + r]; } out[y * W + x] = a / sum; }
  return out;
}
/** 벌레가 기어간 듯한 무늬 — 가까이는 북돋고 멀리는 누르는 핵을 되풀이한다(튜링 무늬). s 줄 굵기(칸), along 세로로 길게 늘인 배수. 돌려주는 함수 (a, b) → 약 -1 ~ 1 */
export function turing(W, H, {s = 3, along = 1.8, seed = 1, wrapY = false, iters = 26, bias = -.06, soft = .8}) {
  let u = new Float32Array(W * H); for (let i = 0; i < u.length; i++) u[i] = hash(i % W + seed * 13, Math.floor(i / W), seed) - .5;
  const G = (q, m) => blur(blur(q, W, H, m, false, false), W, H, m * along, true, wrapY);
  for (let it = 0; it < iters; it++) { const a = G(u, s * .62), b = G(u, s * 1.15); for (let i = 0; i < u.length; i++) u[i] = Math.tanh(7 * (a[i] - b[i]) + .55 * a[i] + bias * .4); }
  u = blur(blur(u, W, H, soft, false, false), W, H, soft, true, wrapY); let m = 0; for (const v of u) m = Math.max(m, Math.abs(v)); for (let i = 0; i < u.length; i++) u[i] /= m || 1;
  return (a, b) => { const x = clamp(a) * (W - 1), y = clamp(b) * (H - 1), x0 = Math.min(W - 2, Math.floor(x)), y0 = Math.min(H - 2, Math.floor(y)), fx = x - x0, fy = y - y0; return (u[y0 * W + x0] * (1 - fx) + u[y0 * W + x0 + 1] * fx) * (1 - fy) + (u[(y0 + 1) * W + x0] * (1 - fx) + u[(y0 + 1) * W + x0 + 1] * fx) * fy; };
}
/** 줄지은 뼈 n 개의 고른 3차 B-스플라인 몫 — x 는 0 ~ n−1. 네 뼈를 섞어 물결의 꺾임이 없다 */
export function bspline(x, n) {
  const i = Math.floor(x), f = x - i, w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6], m = new Map(); w.forEach((v, k) => { const b = Math.min(n - 1, Math.max(0, i - 1 + k)); m.set(b, (m.get(b) ?? 0) + v); });
  return [...m].filter((q) => q[1] > .004);
}
/** 사슬 — 자리 t 가 마디 자리 js 를 지날 때마다 다음 뼈로 부드럽게 넘긴다. −1 은 사슬의 부모 */
export function chainWeights(t, js, soft) {
  const n = js.length, w = new Array(n + 1).fill(0); let rem = 1; for (let i = 0; i < n; i++) { const k = smooth(js[i] - soft, js[i] + soft, t); w[i] = rem * (1 - k); rem *= k; } w[n] = rem;
  return w.map((v, i) => [i - 1, v]).filter((q) => q[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

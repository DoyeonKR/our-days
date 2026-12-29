// 기준 시트의 한 칸을 '띠'로 편다(2026-12-29) — 등뼈(또는 지느러미 가운데) 선을 픽셀로 짚어 주면, 선을 따라 곧게 편 몸의 위 · 아래 끝(모양)과 그 자리의 색(결)을 함께 준다.
// 옆모습 칸의 목이 들려 있어도 곧은 몸에 그대로 입힐 수 있다. 쓰는 곳: sealion-build.mjs(바다사자 넷) · walrus-build.mjs · penguin-build.mjs. ray-sheet.mjs 는 위 · 아래 칸이 곧은 가오리 전용이다.
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), cache = new Map();
/** 그림 한 장 — px 색 · on 몸인가(배경과 다른가) · low 넓게 흐린 색(몸만 섞는다 — 결 = 색 ÷ low) */
export async function loadSheet(url, {thr = 30, blur = 13} = {}) {
  const f = url instanceof URL ? fileURLToPath(url) : url; if (cache.has(f)) return cache.get(f);
  const {data, info: {width: W, height: H}} = await sharp(f).removeAlpha().raw().toBuffer({resolveWithObject: true}), raw = {width: W, height: H, channels: 3}, at = (x, y) => (clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1)) * 3;
  const c4 = [[8, 8], [W - 9, 8], [8, H - 9], [W - 9, H - 9]].map(([x, y]) => [0, 1, 2].map((k) => data[at(x, y) + k])), bg = (x, y) => { const a = x / W, b = y / H; return [0, 1, 2].map((k) => (c4[0][k] * (1 - a) + c4[1][k] * a) * (1 - b) + (c4[2][k] * (1 - a) + c4[3][k] * a) * b); };
  const mask = Buffer.alloc(W * H), cut = Buffer.alloc(W * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, b = bg(x, y); if (Math.hypot(data[o * 3] - b[0], data[o * 3 + 1] - b[1], data[o * 3 + 2] - b[2]) > thr) { mask[o] = 255; for (let k = 0; k < 3; k++) cut[o * 3 + k] = data[o * 3 + k]; } }
  // 몸 안쪽 구멍 메우기 — 털색이 배경 회색과 비슷하면 이마 · 배 한가운데가 배경으로 읽혀 십자 무늬가 찍힌다. 그림 테두리에서 이어진 빈 곳만 배경이다(다리 사이처럼 갇힌 큰 빈 곳은 그대로)
  const seen = new Uint8Array(W * H), hole = Math.round(900 * (W / 2400) ** 2); for (let s0 = 0; s0 < W * H; s0++) { if (mask[s0] || seen[s0]) continue; const st = [s0], all = []; seen[s0] = 1; while (st.length) { const o = st.pop(); all.push(o); const x = o % W; for (const n of [x > 0 ? o - 1 : -1, x < W - 1 ? o + 1 : -1, o - W, o + W]) if (n >= 0 && n < W * H && !mask[n] && !seen[n]) { seen[n] = 1; st.push(n); } } if (all.length < hole) for (const o of all) { mask[o] = 255; for (let k = 0; k < 3; k++) cut[o * 3 + k] = data[o * 3 + k]; } }
  const soft = await sharp(cut, {raw}).blur(blur * W / 2400).raw().toBuffer(), sm = await sharp(mask, {raw: {width: W, height: H, channels: 1}}).blur(blur * W / 2400).toColourspace('b-w').raw().toBuffer();
  const bil = (buf) => (x, y) => { x -= .5; y -= .5; const a = x - Math.floor(x), b = y - Math.floor(y), p = at(x, y), q = at(x + 1, y), r = at(x, y + 1), s = at(x + 1, y + 1); return [0, 1, 2].map((k) => (buf[p + k] * (1 - a) + buf[q + k] * a) * (1 - b) + (buf[r + k] * (1 - a) + buf[s + k] * a) * b); };
  const px = bil(data), lowRaw = bil(soft), low = (x, y) => { const m = Math.max(.08, sm[at(x, y) / 3] / 255); return lowRaw(x, y).map((v) => Math.min(255, v / m)); };
  const rim = 4.5 * W / 2400, on = (x, y) => x > 0 && y > 0 && x < W && y < H && mask[(y | 0) * W + (x | 0)] > 0;
  const o = {W, H, px, low, on, /* 가장자리의 배경 섞인 테는 빼고 */ inner: (x, y) => on(x, y) && on(x - rim, y) && on(x + rim, y) && on(x, y - rim) && on(x, y + rim)}; cache.set(f, o); return o;
}
/** 띠 — pts [[x, y], …](코 → 꼬리, 뿌리 → 끝). up: 띠의 '위' 가 가는 방향의 어느 쪽인가(1 = 오른손 쪽, 화면에서 왼쪽으로 가는 선이면 위). skipUp · skipDn [[t0, t1], …] 팔다리가 가려 끝을 못 재는 곳(양 끝 값으로 잇는다)
 *  like: 폭을 빌릴 다른 띠(배경과 색이 비슷해 끝을 못 재는 칸 — 흰 배)
 *  → {len(px), at(t), ext(t) → [위 px, 아래 px], color(t, v), detail(t, v), find(x, y) → [t, 위로 몇 px]} — t 0 ~ 1, v −1(아래 끝) ~ 1(위 끝) */
export function strip(sheet, pts, {up = 1, skipUp = [], skipDn = [], max = 400, inset = .93, smooth = 5, like = null} = {}) {
  const N = 320, seg = pts.length - 1, P = []; const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i <= N * 4; i++) { const s = i / (N * 4) * seg, k = Math.min(seg - 1, Math.floor(s)), t = s - k, g = (j) => pts[clamp(j, 0, seg)]; P.push([0, 1].map((c) => cr(g(k - 1)[c], g(k)[c], g(k + 1)[c], g(k + 2)[c], t))); }
  const acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = acc[acc.length - 1];
  const Q = []; let j = 0; for (let i = 0; i <= N; i++) { const L = len * i / N; while (j < acc.length - 2 && acc[j + 1] < L) j++; const t = (L - acc[j]) / (acc[j + 1] - acc[j] || 1); Q.push([P[j][0] + (P[j + 1][0] - P[j][0]) * t, P[j][1] + (P[j + 1][1] - P[j][1]) * t]); }
  const T = Q.map((_, i) => { const a = Q[Math.max(0, i - 9)], b = Q[Math.min(N, i + 9)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), nrm = (i) => [-T[i][1] * up, T[i][0] * up];
  const march = (i, s) => { const n = nrm(i); let last = 0; for (let d = 0; d < max; d += .5) { if (sheet.on(Q[i][0] + n[0] * d * s, Q[i][1] + n[1] * d * s)) last = d; else if (d - last > 3) break; } return last; };
  const fix = (E, skip) => { for (const [a, b] of skip) { const i0 = clamp(Math.round(a * N), 0, N), i1 = clamp(Math.round(b * N), 0, N), v0 = i0 > 0 ? E[i0] : E[i1], v1 = i1 < N ? E[i1] : E[i0]; for (let i = i0; i <= i1; i++) E[i] = v0 + (v1 - v0) * (i - i0) / Math.max(1, i1 - i0); } return E.map((_, i) => { let s = 0, w = 0; for (let k = -smooth; k <= smooth; k++) { const o = i + k; if (o < 0 || o > N) continue; const q = smooth + 1 - Math.abs(k); s += E[o] * q; w += q; } return s / w; }); };
  const from = (k) => Q.map((_, i) => like.ext(i / N)[k] / like.len * len), U = like ? from(0) : fix(Q.map((_, i) => march(i, 1)), skipUp), D = like ? from(1) : fix(Q.map((_, i) => march(i, -1)), skipDn);
  const lerp = (A, t) => { const s = clamp(t) * N, i = Math.min(N - 1, Math.floor(s)), a = s - i; return Array.isArray(A[0]) ? A[0].map((_, k) => A[i][k] * (1 - a) + A[i + 1][k] * a) : A[i] * (1 - a) + A[i + 1] * a; };
  const NN = Q.map((_, i) => nrm(i)), where = (t, v) => { const c = lerp(Q, t), n = lerp(NN, t), d = v > 0 ? lerp(U, t) * Math.min(v, inset) : lerp(D, t) * Math.max(v, -inset); return [c[0] + n[0] * d, c[1] + n[1] * d]; };
  return {len, where, at: (t) => lerp(Q, t), ext: (t) => [lerp(U, t), lerp(D, t)], color: (t, v) => { const w = where(t, v); return sheet.inner(...w) ? sheet.px(...w) : sheet.low(...w); }, /* 몸 밖(배경)이면 흐린 몸 색 */ low: (t, v) => sheet.low(...where(t, v)), detail: (t, v) => { const w = where(t, v); if (!sheet.inner(...w)) return 1; const a = sheet.px(...w), b = sheet.low(...w); return (a[0] + a[1] + a[2] + 9) / (b[0] + b[1] + b[2] + 9); },
    find: (x, y) => { let b = 0, bd = 1e9; for (let i = 0; i <= N; i++) { const d = Math.hypot(Q[i][0] - x, Q[i][1] - y); if (d < bd) { bd = d; b = i; } } const n = nrm(b); return [b / N, (x - Q[b][0]) * n[0] + (y - Q[b][1]) * n[1]]; }};
}

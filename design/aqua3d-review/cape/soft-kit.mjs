// 케이프 두 종(아프리카펭귄 · 민발톱수달)이 같이 쓰는 작은 도구(2026-12-31) — polar/sculpt-kit.mjs · galapagos/sculpt/creature.mjs 위에 얹는다(그 둘은 안 건드린다).
import {MeshoptSimplifier} from 'meshoptimizer';
import {L3, len, sub, dot, nrm, grad, mix3, noise, fbm, clamp, smooth, hash} from '../galapagos/sculpt/deps.mjs';

/** 자리마다 다른 촘촘함으로 삼각형을 줄인다 — 얼굴 · 발을 부풀린 공간에서 오차를 재서 그쪽에 삼각형을 더 남긴다. warp(p) 는 거울 대칭인 1:1 변형 */
export async function simplifyWarp(raw, f, target, warp, eps = .02, ne = .005) {
  await MeshoptSimplifier.ready; const w = new Float32Array(raw.pos.length); for (let v = 0; v < w.length; v += 3) w.set(warp([raw.pos[v], raw.pos[v + 1], raw.pos[v + 2]]), v);
  const [sidx, err] = MeshoptSimplifier.simplify(raw.idx, w, 3, target * 3, eps, ['Prune']), map = new Int32Array(w.length / 3).fill(-1), pos = [], idx = new Uint32Array(sidx.length);
  sidx.forEach((v, i) => { if (map[v] < 0) { map[v] = pos.length / 3; pos.push(raw.pos[v * 3], raw.pos[v * 3 + 1], raw.pos[v * 3 + 2]); } idx[i] = map[v]; });
  let s = 0; for (let t = 0; t < idx.length; t += 3) { const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => pos[idx[t + k] * 3 + c])), u = sub(p[1], p[0]), v = sub(p[2], p[0]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; s += Math.sign(dot(n, grad(f, p[0]))); }
  if (s < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  const nor = []; for (let v = 0; v < pos.length; v += 3) nor.push(...grad(f, [pos[v], pos[v + 1], pos[v + 2]], ne)); return {pos, idx, nor, err};
}
/** 1차원 촘촘함 표 → 누적 자리. rows [자리, 배율] */
export function stretch(rows) { const N = 400, a = rows[0][0], b = rows[rows.length - 1][0], cum = new Float64Array(N + 1), at = (x) => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; return L3(rows[i][1], rows[i + 1][1], smooth(rows[i][0], rows[i + 1][0], x)); }; for (let i = 0; i < N; i++) cum[i + 1] = cum[i] + at(a + (i + .5) / N * (b - a)) * (b - a) / N; return {k: (x) => at(clamp(x, a, b)), s: (x) => { const t = (x - a) / (b - a) * N, i = clamp(Math.floor(t), 0, N - 1); return cum[i] + (cum[i + 1] - cum[i]) * (t - i); }}; }
/** 다각형까지의 거리(안이 −). pts [[x, y], …] */
export function polySd(pts) { const n = pts.length; return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = n - 1; i < n; j = i, i++) { const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, len(wx - ex * t, wy - ey * t)); const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * d; }; }
/** 꺾은선까지의 거리와 그 자리(0~1) */
export function pathSd(pts) { const n = pts.length - 1; return (x, y) => { let d = 1e9, u = 0; for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], ex = pts[i + 1][0] - ax, ey = pts[i + 1][1] - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), k = len(wx - ex * t, wy - ey * t); if (k < d) { d = k; u = (i + t) / n; } } return [d, u]; }; }
/** 둥근 모서리 곡선 — 다각형을 부드럽게(Chaikin) */
export const soften = (pts, it = 2) => { for (let k = 0; k < it; k++) { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; o.push([L3(a[0], b[0], .25), L3(a[1], b[1], .25)], [L3(a[0], b[0], .75), L3(a[1], b[1], .75)]); } pts = o; } return pts; };
/** 누운 깃 · 털 한 장씩 — u 는 결을 따라(꼬리 쪽 +), v 는 결을 가로질러. 돌려주는 값 [결 안 자리 0 뿌리 ~ 1 끝, 가운데줄에서 0 ~ 1, 장마다 다른 값] */
export function lay(u, v, L, W, seed = 0) {
  let best = -9, r = [0, 1, 0]; const iv = Math.floor(v / W);
  for (let j = -1; j <= 1; j++) { const row = iv + j, sh = hash(row, seed, 1), iu = Math.floor(u / L + sh); for (let i = -1; i <= 1; i++) { const a = iu + i, id = hash(a, row, seed + 2), cu = (a - sh + .5 + .55 * (hash(a, row, seed + 3) - .5)) * L, cv = (row + .5 + .6 * (hash(a, row, seed + 4) - .5)) * W, s = (u - cu) / (L * 1.35) + .5, t = Math.abs(v - cv) / (W * .82); if (s < 0 || s > 1) continue; const wd = Math.sqrt(Math.max(0, 1 - Math.max(0, (s - .45) / .55) ** 2)); if (t > wd) continue; const top = id + (1 - s) * .8; if (top > best) { best = top; r = [s, t / (wd || 1), id]; } } }
  return r;
}
/** 젖은 눈 — 검은 테 · 홍채(아래가 밝다) · 큰 눈동자 · 위쪽 하늘빛 · 또렷한 반짝임 둘. e 눈 가운데, r 반지름, o {iris:[어두운, 밝은], pupil, up 눈이 보는 틀(없으면 xy)} */
export function wetEye(c, dx, dy, r, o) {
  const q = len(dx, dy) / r; if (q > 1.12) return c; const an = Math.atan2(dy, dx), pu = o.pupil ?? .6;
  let k = mix3(o.iris[0], o.iris[1], clamp(.42 - dy / r * .75) * smooth(1, .7, q)); k = mix3(k, o.iris[0], .35 * noise(an * 9, q * 3, 2)); // 아래쪽 홍채가 빛을 머금는다
  k = mix3(k, [8, 7, 8], smooth(pu + .07, pu - .05, q)); k = mix3(k, [10, 8, 9], smooth(.8, .98, q)); // 눈동자 · 가장자리 어두운 테
  k = mix3(k, [96, 116, 140], (o.sky ?? .34) * smooth(.15, .8, dy / r) * smooth(1, .82, q)); // 위쪽에 비친 하늘
  k = mix3(k, [252, 253, 255], smooth(.27, .17, len(dx - r * .3, dy - r * .36) / r)); k = mix3(k, [206, 214, 226], .75 * smooth(.14, .07, len(dx + r * .34, dy + r * .4) / r)); // 반짝임
  return mix3(c, k, smooth(1.1, 1.0, q));
}
/** 텍스처 칸(polar/sculpt-kit.mjs 의 unwrap 과 같은 규칙 · 같은 결과 모양) — 다른 점은 제 위로 겹친 조각을 갈라내는 것 하나 */
export function unwrapClear(pos, nor, idx, SIZE, {HX, headK = 2.7, reserve = 0}) {
  const nt = idx.length / 3, dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], lab = new Int8Array(nt), cen = (t) => [0, 1, 2].map((c) => (pos[idx[t * 3] * 3 + c] + pos[idx[t * 3 + 1] * 3 + c] + pos[idx[t * 3 + 2] * 3 + c]) / 3);
  const tn = (t) => { const a = [0, 1, 2].map((k) => [0, 1, 2].map((c) => pos[idx[t * 3 + k] * 3 + c])), u = sub(a[1], a[0]), v = sub(a[2], a[0]); return nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); };
  const N = Array.from({length: nt}, (_, t) => tn(t)), zone = (t) => cen(t)[0] > HX ? 1 : 0;
  for (let t = 0; t < nt; t++) { let b = -1, bd = -9; dirs.forEach((d, i) => { const v = dot(N[t], d) * (i >= 4 ? 1.25 : i < 2 ? (zone(t) ? 1.05 : .85) : 1); if (v > bd) { bd = v; b = i; } }); lab[t] = b; }
  // 이웃 다수결로 자잘한 조각을 없앤다
  const em = new Map(), adj = Array.from({length: nt}, () => []); for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3], k = a < b ? a * 1e6 + b : b * 1e6 + a; if (em.has(k)) { const u = em.get(k); adj[t].push(u); adj[u].push(t); } else em.set(k, t); }
  for (let it = 0; it < 12; it++) for (let t = 0; t < nt; t++) { const c = new Map(); for (const u of adj[t]) c.set(lab[u], (c.get(lab[u]) ?? 0) + 1); for (const [l, k] of c) if (k >= 2 && l !== lab[t] && dot(N[t], dirs[l]) > .15) lab[t] = l; }
  const comp = new Int32Array(nt).fill(-1), comps = []; for (let t = 0; t < nt; t++) if (comp[t] < 0) { const q = [t], id = comps.length; comp[t] = id; for (let i = 0; i < q.length; i++) for (const u of adj[q[i]]) if (comp[u] < 0 && lab[u] === lab[t] && zone(u) === zone(t)) { comp[u] = id; q.push(u); } comps.push({l: lab[t], z: zone(t), tris: q}); }
  for (let pass = 0; pass < 6; pass++) for (const c of comps) if (c.tris.length && c.tris.length < 14) { // 작은 조각은 가장 많이 닿은 이웃 조각으로
    const cnt = new Map(); for (const t of c.tris) for (const u of adj[t]) if (comp[u] !== comp[t]) cnt.set(comp[u], (cnt.get(comp[u]) ?? 0) + 1); const best = [...cnt].filter(([id]) => c.tris.every((t) => dot(N[t], dirs[comps[id].l]) > .02)).sort((a, b) => b[1] - a[1])[0]; if (!best) continue; const to = comps[best[0]]; for (const t of c.tris) { comp[t] = best[0]; to.tris.push(t); } c.tris = [];
  }
  // 한 조각이 제 위로 접히면(휘어 들어간 손가락 · 날개 뿌리) 겹친 삼각형을 떼어 새 조각으로 — 안 그러면 뒤쪽 색이 앞에 칠해진다
  const RS = 1500, axis = (l) => l < 2 ? [2, 1] : l < 4 ? [0, 2] : [0, 1]; for (let ci = 0; ci < comps.length; ci++) { const c = comps[ci]; if (c.tris.length < 2) continue; const [p, q] = axis(c.l), own = new Map(), keep = [], out = [];
    for (const t of c.tris) { const [A, B, C] = [0, 1, 2].map((k) => { const i = idx[t * 3 + k] * 3; return [pos[i + p] * RS, pos[i + q] * RS]; }), ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), cells = []; let hit = 0;
      if (Math.abs(ar) > 1e-6) for (let y = Math.floor(Math.min(A[1], B[1], C[1])); y <= Math.max(A[1], B[1], C[1]); y++) for (let x = Math.floor(Math.min(A[0], B[0], C[0])); x <= Math.max(A[0], B[0], C[0]); x++) { const X = x + .5, Y = y + .5, w0 = ((B[0] - X) * (C[1] - Y) - (B[1] - Y) * (C[0] - X)) / ar, w1 = ((C[0] - X) * (A[1] - Y) - (C[1] - Y) * (A[0] - X)) / ar; if (Math.min(w0, w1, 1 - w0 - w1) < .02) continue; const o = x * 65536 + y; if (own.has(o)) hit++; cells.push(o); }
      if (hit) out.push(t); else { keep.push(t); for (const o of cells) own.set(o, t); } }
    if (!out.length || !keep.length) continue; c.tris = keep; const left = new Set(out); for (const s of out) { if (!left.has(s)) continue; left.delete(s); const g = [s], id = comps.length; for (let i = 0; i < g.length; i++) { comp[g[i]] = id; for (const u of adj[g[i]]) if (left.has(u)) { left.delete(u); g.push(u); } } comps.push({l: c.l, z: c.z, tris: g}); } }
  const live = comps.filter((c) => c.tris.length), ax = (l) => l < 2 ? [2, 1] : l < 4 ? [0, 2] : [0, 1];
  for (const c of live) { const [a, b] = ax(c.l); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const t of c.tris) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k] * 3; u0 = Math.min(u0, pos[i + a]); u1 = Math.max(u1, pos[i + a]); v0 = Math.min(v0, pos[i + b]); v1 = Math.max(v1, pos[i + b]); } Object.assign(c, {a, b, u0, u1, v0, v1, w: u1 - u0, h: v1 - v0, k: c.z ? headK : 1}); }
  // 칸 쌓기 — 배율을 낮춰 가며 다 들어갈 때까지
  const PAD = 3; let dens = 620, ok = false; while (!ok) { dens *= .985; const items = live.map((c) => ({c, w: Math.ceil(c.w * c.k * dens) + PAD * 2, h: Math.ceil(c.h * c.k * dens) + PAD * 2})); for (const i of items) { i.rot = i.h > i.w; if (i.rot) [i.w, i.h] = [i.h, i.w]; } items.sort((p, q) => q.h - p.h); const shelves = []; ok = true; let y = 0; for (const i of items) { if (i.w > SIZE) { ok = false; break; } let s = shelves.find((s2) => s2.x + i.w <= SIZE && i.h <= s2.h); if (!s) { if (y + i.h > SIZE - reserve) { ok = false; break; } s = {x: 0, y, h: i.h}; y += i.h; shelves.push(s); } i.c.px = s.x; i.c.py = s.y; i.c.rot = i.rot; s.x += i.w; } }
  // 조각마다 꼭짓점을 따로
  const P = [], Nn = [], UV = [], I = [], src = []; for (const c of live) { const map = new Map(); for (const t of c.tris) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k]; let v = map.get(i); if (v === undefined) { v = src.length; map.set(i, v); src.push(i); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); Nn.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); let u = (pos[i * 3 + c.a] - c.u0) * c.k * dens + PAD, w = (pos[i * 3 + c.b] - c.v0) * c.k * dens + PAD; if (c.rot) [u, w] = [w, u]; UV.push((c.px + u) / SIZE, (c.py + w) / SIZE); } I.push(v); } }
  return {P, N: Nn, UV, I, src, dens, charts: live.length};
}
export {hash, noise, fbm};

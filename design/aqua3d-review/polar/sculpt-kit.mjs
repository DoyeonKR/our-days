// 거리 함수로 몸 하나를 조각하는 공용 도구(2026-12-03) — 북극곰(polarbear/bear-build.mjs)과 바다이구아나(marineiguana/iguana-build.mjs)가 쓴다.
// 거리 함수 부품 → 마칭 큐브(surface) → 삼각형 줄이기(simplify) → 칸 나누기(unwrap) → 3D 자리 · 법선으로 칠하기(paintTexture) → 뼈 · 가중치를 붙여 GLB(writeModel).
import * as T from 'three';
import sharp from 'sharp';
import {writeFileSync, mkdirSync} from 'node:fs';
import {edgeTable, triTable} from 'three/addons/objects/MarchingCubes.js';
import {MeshoptSimplifier} from 'meshoptimizer';
import {compressGLB} from '../glb-compress.mjs';
import {packAsset} from '../shrimp-pack.mjs';
import {material} from '../relief-build.mjs';
import {clamp} from './kit.mjs';

export const L3 = (a, b, t) => a + (b - a) * t, len = Math.hypot;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = (v) => { const l = len(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** 부드러운 최소 — k 가 섞이는 폭 */
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
export const smax = (a, b, k) => -smin(-a, -b, k);

/** 관 윤곽 — x 에서 윗선 · 아랫선 · 반폭 · 초타원(단조 3차) */
export function profiler(P) {
  const n = P.length, X = P.map((r) => r[0]), slopes = [1, 2, 3, 4].map((c) => {
    const d = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][c] - P[i][c]) / (X[i + 1] - X[i]));
    const m = [d[0]]; for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]); return m;
  });
  return (x, out) => {
    const cx = clamp(x, X[0], X[n - 1]); let i = 0; while (i < n - 2 && cx > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (cx - X[i]) / h, t2 = t * t, t3 = t2 * t;
    for (let c = 0; c < 4; c++) { const a = P[i][c + 1], b = P[i + 1][c + 1], m0 = slopes[c][i] * h, m1 = slopes[c][i + 1] * h; out[c] = (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m1; }
    return out;
  };
}
export const roundCone = (p, a, b, r1, r2) => { // 굵기가 변하는 기둥(끝은 둥글다)
  const ba = sub(b, a), pa = sub(p, a), t = clamp(dot(pa, ba) / dot(ba, ba)), q = [pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t]; return len(...q) - L3(r1, r2, t);
};
export const ellipsoid = (p, c, r) => { const k0 = len((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]), k1 = len((p[0] - c[0]) / r[0] ** 2, (p[1] - c[1]) / r[1] ** 2, (p[2] - c[2]) / r[2] ** 2); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };

export const grad = (f, p, e = .004) => nrm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]);

/** 마칭 큐브 — 한쪽(z ≥ 0)만 재고 거울로(좌우가 똑같다). 꼭짓점은 면 위로 다시 당긴다 */
export function surface(f, h, lo, hi) {
  const N = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [nx, ny, nz] = N, V = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k); { const m = -2 * lo[2] / h, e = Math.abs(m - Math.round(m)); if (e > .3) throw Error(`거울 격자가 반 칸 어긋난다(그물이 자글자글해진다) — lo[2] 를 ${(-Math.ceil(-lo[2] / h) * h).toFixed(4)} 로`); } // 2026-12-05 해달에서 겪었다
  for (let k = 0; k < nz; k++) { const z = lo[2] + k * h, mk = Math.round((-z - lo[2]) / h); if (z < -1e-9 && mk < nz) continue; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f([lo[0] + i * h, lo[1] + j * h, z]); }
  for (let k = 0; k < nz; k++) { const z = lo[2] + k * h; if (z < -1e-9) { const mk = Math.round((-z - lo[2]) / h); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = mk < nz ? V[at(i, j, mk)] : 1; } }
  const pos = [], idx = [], edge = new Map(), C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], ED = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const bits = [1, 2, 4, 8, 16, 32, 64, 128];
  const vOf = (i, j, k, e) => {
    const [a, b] = ED[e], A = [i + C[a][0], j + C[a][1], k + C[a][2]], B = [i + C[b][0], j + C[b][1], k + C[b][2]], ia = at(...A), ib = at(...B), key = ia < ib ? ia * V.length + ib : ib * V.length + ia; // 429만 칸이 넘어도 겹치지 않게
    let v = edge.get(key); if (v !== undefined) return v;
    const va = V[ia], vb = V[ib], t = va / (va - vb); v = pos.length / 3; edge.set(key, v);
    for (let c = 0; c < 3; c++) pos.push(lo[c] + (A[c] + (B[c] - A[c]) * t) * h); return v;
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0; for (let m = 0; m < 8; m++) if (V[at(i + C[m][0], j + C[m][1], k + C[m][2])] < 0) c |= bits[m];
    if (!edgeTable[c]) continue;
    for (let t = c * 16; triTable[t] !== -1; t += 3) idx.push(...[0, 1, 2].map((m) => vOf(i, j, k, triTable[t + m])));
  }
  // 면 위로 당기기
  for (let it = 0; it < 2; it++) for (let v = 0; v < pos.length; v += 3) { const p = [pos[v], pos[v + 1], pos[v + 2]], d = f(p), n = grad(f, p); for (let c = 0; c < 3; c++) pos[v + c] -= n[c] * clamp(d, -h, h) * .8; }
  return dropIslands(pos, idx);
}
/** 몸 안에 갇힌 거품 · 떨어진 조각(가장 큰 덩어리의 3% 미만)을 버린다 — 입 고랑처럼 깊이 판 자리에서 거리 함수가 만든다 */
function dropIslands(pos, idx) {
  const n = pos.length / 3, par = new Int32Array(n).map((_, i) => i), f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }; for (let t = 0; t < idx.length; t += 3) for (const k of [1, 2]) { const a = f(idx[t]), b = f(idx[t + k]); if (a !== b) par[a] = b; }
  const c = new Map(); for (let t = 0; t < idx.length; t += 3) { const r = f(idx[t]); c.set(r, (c.get(r) ?? 0) + 1); } const big = Math.max(...c.values()); if (c.size < 2) return {pos: new Float32Array(pos), idx: new Uint32Array(idx)};
  const map = new Int32Array(n).fill(-1), P = [], I = []; for (let t = 0; t < idx.length; t += 3) { if (c.get(f(idx[t])) < big * .03) continue; for (let k = 0; k < 3; k++) { const v = idx[t + k]; if (map[v] < 0) { map[v] = P.length / 3; P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } I.push(map[v]); } }
  return {pos: new Float32Array(P), idx: new Uint32Array(I)};
}

/** 텍스처 칸 — 삼각형을 보는 방향(±x ±y ±z)으로 나눠 이어진 조각마다 네모 칸에 편다. 머리 · 발은 촘촘하게 */
export function unwrap(pos, nor, idx, SIZE, {HX, headK = 2.7, reserve = 0}) {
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
  const live = comps.filter((c) => c.tris.length), ax = (l) => l < 2 ? [2, 1] : l < 4 ? [0, 2] : [0, 1];
  for (const c of live) { const [a, b] = ax(c.l); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const t of c.tris) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k] * 3; u0 = Math.min(u0, pos[i + a]); u1 = Math.max(u1, pos[i + a]); v0 = Math.min(v0, pos[i + b]); v1 = Math.max(v1, pos[i + b]); } Object.assign(c, {a, b, u0, u1, v0, v1, w: u1 - u0, h: v1 - v0, k: c.z ? headK : 1}); }
  // 칸 쌓기 — 배율을 낮춰 가며 다 들어갈 때까지
  const PAD = 3; let dens = 620, ok = false; while (!ok) { dens *= .985; const items = live.map((c) => ({c, w: Math.ceil(c.w * c.k * dens) + PAD * 2, h: Math.ceil(c.h * c.k * dens) + PAD * 2})); for (const i of items) { i.rot = i.h > i.w; if (i.rot) [i.w, i.h] = [i.h, i.w]; } items.sort((p, q) => q.h - p.h); const shelves = []; ok = true; let y = 0; for (const i of items) { if (i.w > SIZE) { ok = false; break; } let s = shelves.find((s2) => s2.x + i.w <= SIZE && i.h <= s2.h); if (!s) { if (y + i.h > SIZE - reserve) { ok = false; break; } s = {x: 0, y, h: i.h}; y += i.h; shelves.push(s); } i.c.px = s.x; i.c.py = s.y; i.c.rot = i.rot; s.x += i.w; } }
  // 조각마다 꼭짓점을 따로
  const P = [], Nn = [], UV = [], I = [], src = []; for (const c of live) { const map = new Map(); for (const t of c.tris) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k]; let v = map.get(i); if (v === undefined) { v = src.length; map.set(i, v); src.push(i); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); Nn.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); let u = (pos[i * 3 + c.a] - c.u0) * c.k * dens + PAD, w = (pos[i * 3 + c.b] - c.v0) * c.k * dens + PAD; if (c.rot) [u, w] = [w, u]; UV.push((c.px + u) / SIZE, (c.py + w) / SIZE); } I.push(v); } }
  return {P, N: Nn, UV, I, src, dens, charts: live.length};
}
export async function paintTexture(mesh, paint, SIZE, overlay) {
  const img = new Float32Array(SIZE * SIZE * 3), has = new Uint8Array(SIZE * SIZE), {P, N, UV, I} = mesh;
  for (let t = 0; t < I.length; t += 3) {
    const q = [0, 1, 2].map((k) => [UV[I[t + k] * 2] * SIZE, UV[I[t + k] * 2 + 1] * SIZE]), minx = Math.max(0, Math.floor(Math.min(...q.map((p) => p[0])) - 1)), maxx = Math.min(SIZE - 1, Math.ceil(Math.max(...q.map((p) => p[0])) + 1)), miny = Math.max(0, Math.floor(Math.min(...q.map((p) => p[1])) - 1)), maxy = Math.min(SIZE - 1, Math.ceil(Math.max(...q.map((p) => p[1])) + 1));
    const den = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]); if (Math.abs(den) < 1e-9) continue;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + .5, py = y + .5; let w0 = ((q[1][1] - q[2][1]) * (px - q[2][0]) + (q[2][0] - q[1][0]) * (py - q[2][1])) / den, w1 = ((q[2][1] - q[0][1]) * (px - q[2][0]) + (q[0][0] - q[2][0]) * (py - q[2][1])) / den, w2 = 1 - w0 - w1; if (w0 < -.02 || w1 < -.02 || w2 < -.02) continue;
      const o = y * SIZE + x; if (has[o]) continue; w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2); const s = w0 + w1 + w2, mix3 = (A) => [0, 1, 2].map((c) => (A[I[t] * 3 + c] * w0 + A[I[t + 1] * 3 + c] * w1 + A[I[t + 2] * 3 + c] * w2) / s);
      const c = paint(mix3(P), nrm(mix3(N))); img[o * 3] = c[0]; img[o * 3 + 1] = c[1]; img[o * 3 + 2] = c[2]; has[o] = 1;
    }
  }
  const near = new Int32Array(SIZE * SIZE).fill(-1), qq = new Int32Array(SIZE * SIZE); let a = 0, b = 0; for (let i = 0; i < SIZE * SIZE; i++) if (has[i]) { near[i] = i; qq[b++] = i; }
  while (a < b) { const i = qq[a++], x = i % SIZE; for (const j of [i - SIZE, i + SIZE, x ? i - 1 : -1, x < SIZE - 1 ? i + 1 : -1]) if (j >= 0 && j < SIZE * SIZE && near[j] < 0) { near[j] = near[i]; qq[b++] = j; } }
  const out = Buffer.alloc(SIZE * SIZE * 3); for (let i = 0; i < SIZE * SIZE; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = clamp(Math.round(img[near[i] * 3 + c]), 0, 255); overlay?.(out); return sharp(out, {raw: {width: SIZE, height: SIZE, channels: 3}}).png().toBuffer();
}

/** 줄인 그물 — 쓰는 꼭짓점만 남기고, 겉이 바깥을 보게 감고, 법선은 거리 함수에서 */
export async function simplify(raw, f, target, eps = .02, ne = .007) {
  await MeshoptSimplifier.ready; const [sidx, err] = MeshoptSimplifier.simplify(raw.idx, raw.pos, 3, target * 3, eps, ['Prune']);
  const map = new Int32Array(raw.pos.length / 3).fill(-1), pos = [], idx = new Uint32Array(sidx.length); sidx.forEach((v, i) => { if (map[v] < 0) { map[v] = pos.length / 3; pos.push(raw.pos[v * 3], raw.pos[v * 3 + 1], raw.pos[v * 3 + 2]); } idx[i] = map[v]; });
  let s = 0; for (let t = 0; t < idx.length; t += 3) { const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => pos[idx[t + k] * 3 + c])), u = sub(p[1], p[0]), v = sub(p[2], p[0]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; s += Math.sign(dot(n, grad(f, p[0]))); } if (s < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  const nor = []; for (let v = 0; v < pos.length; v += 3) nor.push(...grad(f, [pos[v], pos[v + 1], pos[v + 2]], ne));
  return {pos, idx, nor, err};
}
/** 길이 2 · 가운데 0(세로는 맨 아래 ~ 맨 위의 가운데)으로 맞춰 뼈와 함께 GLB 로 */
export async function writeModel({key, mesh, wts, bones, png, OUT, extras, roughness = .82, webpQuality = 88, textureSize = 1024, span, tune}) {
  const bi = Object.fromEntries(bones.map((b, i) => [b.name, i])); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let v = 0; v < mesh.P.length; v += 3) { x0 = Math.min(x0, mesh.P[v]); x1 = Math.max(x1, mesh.P[v]); y0 = Math.min(y0, mesh.P[v + 1]); y1 = Math.max(y1, mesh.P[v + 1]); }
  const sc = 2 / (span ?? x1 - x0), C = [(x0 + x1) / 2, (y0 + y1) / 2, 0], G = (v) => v.map((c, i) => (c - C[i]) * sc), J = [], Wt = [], pp = []; for (let v = 0; v < mesh.P.length; v += 3) pp.push(...G([mesh.P[v], mesh.P[v + 1], mesh.P[v + 2]]));
  for (const w of wts) { const s = w.reduce((a, b) => a + b[1], 0) || 1; for (let i = 0; i < 4; i++) { J.push(w[i]?.[0] ?? 0); Wt.push((w[i]?.[1] ?? 0) / s); } }
  const B = bones.map((b) => { const o = new T.Bone(); o.name = b.name; return o; }); bones.forEach((b, i) => { const p = G(b.at); if (b.parent) { const q = G(bones[bi[b.parent]].at); B[bi[b.parent]].add(B[i]); B[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } else B[i].position.set(...p); }); B[0].updateMatrixWorld(true);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(mesh.N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(mesh.UV, 2)); geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(J, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(Wt, 4)); geo.setIndex(mesh.I);
  const glb = await compressGLB(material(packAsset(key, [{name: key, geometry: geo, extras}], png, B), (m) => { m.name = 'painted_PBR_atlas'; m.doubleSided = true; m.pbrMetallicRoughness.metallicFactor = 0; m.pbrMetallicRoughness.roughnessFactor = roughness; tune?.(m); }), {webpQuality, textureSize});
  mkdirSync(OUT, {recursive: true}); writeFileSync(`${OUT}/${key}.glb`, glb); if (process.env.TEX) await sharp(png).toFile(`${process.env.TEX}/${key}-atlas.png`);
  return {bytes: glb.length, sole: -(C[1] - y0) * sc, scale: sc};
}

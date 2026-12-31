/* 나무 — 잎 다발 그림(bake.leafTile)을 붙인 카드 수십 장이 어두운 속을 감싼다. 빛은 카드가 아니라 나무 덩어리의 둥근 면을 따라 받는다(카드의 법선 = 덩어리 가운데에서 바깥쪽). */
import * as T from "three";
import { prop } from "./props.ts";
import { noise2 } from "../voyage.ts";
import { Kit, type Tint } from "./kit.ts";

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), C = (h: number) => new T.Color(h);
export const TILE = { broad: [0, 0], pine: [0.5, 0], palm: [0, 0.5], blade: [0.5, 0.5] } as const;
type TileKey = keyof typeof TILE;
export const rngOf = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
export const lumpy = (r: number, seed: number, det = 2) => { const g = new T.IcosahedronGeometry(r, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + 0.42 * noise2(x / r * 1.7 + 5, y / r * 1.7 + z / r * 1.3 + 9, seed); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
/** 카드 묶음 — aM: 그림 자리(xy) · 밝기(z) · 잎(w) */
export class Cards {
  private P: number[] = []; private N: number[] = []; private M: number[] = [];
  /** 네 귀(왼아래 · 오른아래 · 오른위 · 왼위) */
  quad(q: readonly T.Vector3[], from: T.Vector3, tile: TileKey, light: number, lift = 0.35, uv: readonly [number, number, number, number] = [0.01, 0.01, 0.99, 0.99]) {
    const [ox, oy] = TILE[tile], U = [uv[0], uv[2], uv[2], uv[0]], W = [uv[1], uv[1], uv[3], uv[3]]; for (const i of [0, 1, 2, 0, 2, 3]) { const p = q[i], n = p.clone().sub(from).normalize(); n.y += lift; n.normalize(); this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.M.push(ox + U[i] * 0.5, oy + W[i] * 0.5, light, 6); } return this;
  }
  /** 가운데 c, 바깥쪽 out 을 보는 한 장 */
  face(c: T.Vector3, out: T.Vector3, size: number, roll: number, from: T.Vector3, tile: TileKey, light: number) {
    const o = out.clone().normalize(), a = new T.Vector3().crossVectors(Math.abs(o.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), o).normalize(), b = new T.Vector3().crossVectors(o, a), x = a.clone().multiplyScalar(Math.cos(roll)).addScaledVector(b, Math.sin(roll)).multiplyScalar(size / 2), y = b.clone().multiplyScalar(Math.cos(roll)).addScaledVector(a, -Math.sin(roll)).multiplyScalar(size / 2);
    return this.quad([c.clone().sub(x).sub(y), c.clone().add(x).sub(y), c.clone().add(x).add(y), c.clone().sub(x).add(y)], from, tile, light);
  }
  /** 덩어리 하나를 카드 n 장으로 감싼다 — 납작한 덩어리는 r 의 y 를 줄인다 */
  puff(c: T.Vector3, r: T.Vector3, n: number, size: number, tile: TileKey, rnd: () => number, from = c) { for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.75, a = i * 2.39996 + rnd() * 0.5, s = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * s, y, Math.sin(a) * s), k = 0.74 + rnd() * 0.3; this.face(c.clone().add(d.clone().multiply(r).multiplyScalar(k)), d.clone().add(V((rnd() - 0.5) * 1.1, (rnd() - 0.3) * 0.9, (rnd() - 0.5) * 1.1)), size * (0.85 + rnd() * 0.35), rnd() * 6.28, from, tile, 0.45 + 0.41 * (y * 0.5 + 0.5) + rnd() * 0.22); } return this; }
  build() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.N, 3)); g.setAttribute("aM", new T.Float32BufferAttribute(this.M, 4)); return g; }
}
/** 잎 색 — 위를 보는 쪽이 밝고 누렇다 */
export const leaf = (lo: number, hi: number): Tint => { const a = C(lo), b = C(hi), o = new T.Color(); return (p, n) => o.copy(a).lerp(b, Math.max(0, Math.min(1, n.y * 0.45 + 0.5 + (noise2(p.x * 1.6, p.z * 1.6 + p.y, 3) - 0.5) * 0.7))); };
/** 대나무 한 무리(2026-12-31) — 곧은 줄기가 아래쪽 절반은 맨몸으로 서고, 우듬지만 밖으로 휘며 가는 잎이 늘어진다(풀잎 그림을 거꾸로 건다). 예전엔 막대 끝에 활엽수 덩어리를 하나씩 꽂아 막대사탕으로 보였고, 잎을 밑동부터 달면 고사리 벽으로 보인다 */
export function bamboo(k: Kit, c: Cards, cx: number, cz: number, ground: (x: number, z: number) => number, n: number, rnd: () => number) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd(), r = 0.3 + 3.1 * Math.sqrt((i + rnd()) / n), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, H = 8.5 + rnd() * 4.5, y0 = ground(x, z) - 0.3, lean = H * (0.1 + rnd() * 0.16), S = 6, ca = Math.cos(a), sa = Math.sin(a);
    const at = (u: number) => V(x + ca * lean * u ** 4, y0 + H * (u - 0.07 * u ** 5), z + sa * lean * u ** 4), wide = (u: number) => 0.115 * (1 - 0.8 * u * u), pos: number[] = [], nor: number[] = [], tone = rnd();
    for (let j = 0; j < S; j++) for (let s = 0; s < 4; s++) { const p0 = at(j / S), p1 = at((j + 1) / S), r0 = wide(j / S), r1 = wide((j + 1) / S), q = [[p0, r0, s], [p1, r1, s], [p1, r1, s + 1], [p0, r0, s], [p1, r1, s + 1], [p0, r0, s + 1]] as const; for (const [p, w, e] of q) { const b = e * Math.PI / 2, nx = Math.cos(b), nz = Math.sin(b); pos.push(p.x + nx * w, p.y, p.z + nz * w); nor.push(nx, 0, nz); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); k.add(g, tone < 0.2 ? 0xb3ad5e : tone < 0.6 ? 0x8fae5c : 0x7a9c50);
    const m = 13, heart = at(0.7); for (let j = 0; j < m; j++) { const u = 0.55 + 0.45 * (j / (m - 1)) ** 0.9, o = at(u), b = j * 2.4 + a + rnd() * 0.8, w = (0.4 + rnd() * 0.2) * (1.3 - 0.5 * u), L = (0.95 + rnd() * 0.55) * (1.35 - 0.5 * u), d = V(Math.cos(b), 0, Math.sin(b)), s = V(-d.z, (rnd() - 0.5) * 0.7, d.x).normalize(), top = o.clone().addScaledVector(d, 0.1).add(V(0, 0.4 * L, 0)), end = o.clone().addScaledVector(d, 0.9 * w + 0.45).add(V(0, -0.6 * L, 0));
      c.quad([top.clone().addScaledVector(s, -w * 0.7), top.clone().addScaledVector(s, w * 0.7), end.clone().addScaledVector(s, w), end.clone().addScaledVector(s, -w)], heart, "blade", 0.12 + (u - 0.5) * 0.8 + rnd() * 0.15, 0.95); }
  }
}
const BARK = 0x5b4a3c, core = (hex: number): Tint => () => C(hex);
export type Plant = { wood: T.BufferGeometry; leaf: T.BufferGeometry | null };
const make = (w: (k: Kit) => void, l?: { tint: Tint; go: (c: Cards, rnd: () => number) => void }): Plant => { const k = new Kit(); w(k); let g: T.BufferGeometry | null = null; if (l) { const c = new Cards(); l.go(c, rngOf(77)); g = new Kit().add(c.build(), l.tint).build(); } return { wood: k.build(), leaf: g }; };
/** 넓은잎나무 한 그루를 이룬다 — 덩어리 목록만 다르게 해서 느티나무 · 덤불도 만든다 */
export function broad(k: Kit, c: Cards, puffs: readonly (readonly [number, number, number, number])[], size: number, n: number, rnd: () => number, dark = 0x3a5226) { const all = new T.Vector3(); for (const p of puffs) all.add(V(p[0], p[1], p[2])); all.divideScalar(puffs.length); for (const [i, [x, y, z, r]] of puffs.entries()) { k.as("leaf").add(lumpy(r * 0.56, i + 3, 1), core(dark), { p: [x, y, z], s: [1, 0.8, 1] }).as(null); c.puff(V(x, y, z), V(r, r * 0.82, r), n, size, "broad", rnd, V(x, y, z).lerp(all, 0.6)); } }
type P3 = [number, number, number];
const at = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** 넓은잎나무 — 줄기가 굽어 올라가 갈라지고, 가지 끝마다 잎 덩어리가 앉는다(막대 사탕처럼 둥근 머리 하나가 아니게). 씨앗마다 모양이 다르다 */
function broadTree(seed: number, o: { fork: number; reach: number; limbs: number; lean: number; up: number }): Plant {
  const rnd = rngOf(seed), k = new Kit(), cards = new Cards(), puffs: [number, number, number, number][] = [], la = rnd() * 6.28;
  const F: P3 = [Math.cos(la) * o.lean, o.fork, Math.sin(la) * o.lean], mid: P3 = [F[0] * 0.3 + (rnd() - 0.5) * 0.14, o.fork * 0.5, F[2] * 0.3 + (rnd() - 0.5) * 0.14];
  k.as("wood").rod([0, -0.35, 0], mid, 0.27, BARK, 0.19, 9).rod(mid, F, 0.19, BARK, 0.15, 8);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + rnd() * 0.7; k.rod([0, 0.5, 0], [Math.cos(a) * 0.46, -0.2, Math.sin(a) * 0.46], 0.11, BARK, 0.05, 5); } // 뿌리가 땅을 움켜쥔다
  const a0 = rnd() * 6.28;
  for (let i = 0; i < o.limbs; i++) {
    const a = a0 + i / o.limbs * 6.28 + (rnd() - 0.5) * 0.9, el = (0.5 + rnd() * 0.45) * o.up, L = o.reach * (0.72 + rnd() * 0.55);
    const E: P3 = [F[0] + Math.cos(a) * Math.cos(el) * L, F[1] + Math.sin(el) * L, F[2] + Math.sin(a) * Math.cos(el) * L];
    k.rod(F, E, 0.125, BARK, 0.07, 6); puffs.push([E[0], E[1] + 0.28, E[2], 0.72 + rnd() * 0.2]);
    for (let j = 0; j < 1; j++) {
      const b = a + (i % 2 ? 0.65 : -0.65) + (rnd() - 0.5) * 0.5, e2 = el * 0.7 + 0.2 + rnd() * 0.3, l2 = L * (0.45 + rnd() * 0.35);
      const Q: P3 = [E[0] + Math.cos(b) * Math.cos(e2) * l2, E[1] + Math.sin(e2) * l2, E[2] + Math.sin(b) * Math.cos(e2) * l2];
      k.rod(at(E, F, 0.15), Q, 0.07, BARK, 0.03, 5); puffs.push([Q[0], Q[1] + 0.18, Q[2], 0.6 + rnd() * 0.26]);
    }
  }
  puffs.push([F[0] * 1.2, F[1] + o.reach * 0.9 * o.up + 0.45, F[2] * 1.2, 0.8 + rnd() * 0.15]);
  broad(k, cards, puffs, 0.96, 9, rnd);
  return { wood: k.build(), leaf: new Kit().add(cards.build(), leaf(0x33461f, 0x6f8a3c)).build() };
}
/** 소나무(적송) — 한쪽으로 휘어 오른 줄기, 아래는 잿빛 위는 붉은 껍질, 납작한 솔잎 구름이 위쪽에 몰려 우산처럼 */
function pineTree(seed: number, o: { h: number; lean: number; pads: number }): Plant {
  const rnd = rngOf(seed), la = rnd() * 6.28, cx = Math.cos(la), cz = Math.sin(la), N = 6, pts: P3[] = [], pads: [number, number, number, number][] = [];
  for (let i = 0; i <= N; i++) { const t = i / N, bend = o.lean * (t ** 1.5) * o.h * 0.28 + Math.sin(t * 5 + seed) * 0.12 * t; pts.push([cx * bend - cz * Math.sin(t * 3.1 + seed) * 0.1, -0.25 + t * o.h, cz * bend + cx * Math.sin(t * 3.1 + seed) * 0.1]); }
  for (let i = 0; i < o.pads; i++) {
    const t = 0.5 + 0.5 * (o.pads === 1 ? 1 : i / (o.pads - 1)) ** 0.8, s = Math.min(N - 1, Math.floor(t * N)), B = at(pts[s], pts[s + 1], t * N - s), a = la + i * 2.4 + (rnd() - 0.5) * 0.8, out = (1 - t) * 2.2 + 0.25 + rnd() * 0.45;
    pads.push([B[0] + Math.cos(a) * out, B[1] + 0.2 + rnd() * 0.25, B[2] + Math.sin(a) * out, (0.62 + rnd() * 0.42) * (1.15 - t * 0.35)]);
  }
  const T0 = pts[N]; pads.push([T0[0], T0[1] + 0.1, T0[2], 0.85]);
  return make((k) => {
    k.as("wood"); for (let i = 1; i <= N; i++) { const t = i / N; k.rod(pts[i - 1], pts[i], 0.22 - (t - 1 / N) * 0.17, t > 0.45 ? 0x93543a : 0x5f4538, 0.22 - t * 0.17, 7); }
    for (const [x, y, z] of pads.slice(0, -1)) { const t = Math.max(0, Math.min(1, (y + 0.25) / o.h)), s = Math.min(N - 1, Math.floor(t * N)), B = at(pts[s], pts[s + 1], t * N - s); k.rod([B[0], B[1] - 0.35, B[2]], [x * 0.9 + B[0] * 0.1, y - 0.08, z * 0.9 + B[2] * 0.1], 0.06, 0x7a4a35, 0.025, 5); }
    k.as("leaf"); for (const [i, [x, y, z, r]] of pads.entries()) k.add(lumpy(r * 0.72, i + 6, 1), core(0x141f14), { p: [x, y - 0.04, z], s: [1, 0.24, 1] });
  }, { tint: leaf(0x22351f, 0x55703a), go: (c, rnd2) => { for (const [x, y, z, r] of pads) c.puff(V(x, y - 0.1, z), V(r * 1.05, r * 0.36, r * 1.05), 14, r * 1.05, "pine", rnd2); } });
}
const bushOf = (seed: number, puffs: readonly (readonly [number, number, number, number])[]): Plant => { const cards = new Cards(), k = new Kit(); broad(k, cards, puffs, 0.78, 9, rngOf(seed)); return { wood: k.build(), leaf: new Kit().add(cards.build(), leaf(0x35471f, 0x74863c)).build() }; };
/** 한 종류에 모양이 여럿이면 섬이 자리마다 고른다(같은 나무가 줄지어 서 있지 않게) */
export const PLANTS: Record<string, () => Plant | Plant[]> = {
  broad: () => [broadTree(5, { fork: 2, reach: 1.45, limbs: 4, lean: 0.18, up: 1 }), broadTree(11, { fork: 1.55, reach: 1.85, limbs: 3, lean: 0.4, up: 0.72 })],
  bush: () => [bushOf(8, [[0, 0.35, 0, 0.62], [0.5, 0.28, 0.25, 0.48], [-0.42, 0.26, -0.3, 0.5]]), bushOf(13, [[0, 0.3, 0, 0.5], [0.42, 0.42, -0.2, 0.55], [-0.2, 0.22, 0.45, 0.42], [0.62, 0.2, 0.35, 0.36]])],
  // 소나무 — 굽은 붉은 줄기에 납작한 솔가지 구름이 층층이
  pine: () => [pineTree(3, { h: 4.7, lean: 0.55, pads: 6 }), pineTree(9, { h: 5.3, lean: 1.05, pads: 7 })],
  // 전나무 — 처진 가지가 층마다 돌아가며 붙는다
  /* 전나무(2026-12-31) — 가지를 고리로 아홉 층 두르고 속을 검게 채웠더니 줄무늬 고깔을 쌓은 것처럼 보였다. 가지를 나선으로 어긋나게 달고 끝을 처지게, 속은 그늘진 초록으로 */
  fir: () => make((k) => { k.as("wood").cyl(0.16, 0.04, 5, 6, 0x4b3d33, { p: [0, 2.3, 0] }).as("leaf").cone(0.6, 3.5, 7, 0x2b4129, { p: [0, 2.5, 0] }); }, { tint: leaf(0x1a301d, 0x3f5d36), go: (c, rnd) => { const N = 66; for (let i = 0; i < N; i++) { const t = 1 - (1 - (i + 0.5) / N) ** 0.68, a = i * 2.39996 + rnd() * 0.6, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, (rnd() - 0.5) * 0.5, d.x).normalize(), y = 0.8 + t * 4 + (rnd() - 0.5) * 0.2, rr = (1.5 * (1 - t) ** 0.9 + 0.2) * (0.78 + rnd() * 0.4), w = rr * 0.4 + 0.2, a0 = d.clone().multiplyScalar(0.04).setY(y + rr * 0.34), a1 = d.clone().multiplyScalar(rr).setY(y - rr * (0.34 + rnd() * 0.22)); c.quad([a0.clone().addScaledVector(s, -w), a1.clone().addScaledVector(s, -w), a1.clone().addScaledVector(s, w), a0.clone().addScaledVector(s, w)], V(0, y - 0.9, 0), "pine", 0.42 + 0.34 * t + rnd() * 0.36, 0.3); } for (const q of [0, 1.57]) c.face(V(0, 4.95, 0), V(Math.cos(q), 0, Math.sin(q)), 0.62, 0, V(0, 4, 0), "pine", 1); } }),
  willow: () => { const k = new Kit(), c = new Cards(), rnd = rngOf(19); broad(k, c, [[0, 3.75, 0, 1.15], [0.85, 3.45, 0.4, 0.85], [-0.8, 3.5, -0.35, 0.9]], 1.15, 11, rnd, 0x26331a); k.as("wood").cyl(0.32, 0.17, 3, 8, 0x584a3a, { p: [0, 1.3, 0] }); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.75 + (i % 5) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r, top = 3.9 - r * 0.35, h = 1.7 + rnd() * 1.1, q = a + (rnd() - 0.5) * 1.6, sx = -Math.sin(q) * 0.5, sz = Math.cos(q) * 0.5, o = 1.1; c.quad([V(x * o + sx, top - h, z * o + sz), V(x * o - sx, top - h, z * o - sz), V(x - sx, top, z - sz), V(x + sx, top, z + sz)], V(0, 2.8, 0), "blade", 0.62 + rnd() * 0.4, 0.35, [0.02, 0.99, 0.98, 0.02]); } return { wood: k.build(), leaf: new Kit().add(c.build(), leaf(0x46592a, 0x8c9c4c)).build() }; },
  palm: () => make((k) => { k.as("wood"); for (let i = 0; i < 9; i++) { const t = i / 9; k.cyl(0.15 - t * 0.05, 0.13 - t * 0.05, 0.58, 8, i % 2 ? 0x7d6c5a : 0x8b7965, { p: [t * t * 0.95, 0.25 + i * 0.53, 0], r: [0, 0, -t * 0.34] }); } for (let i = 0; i < 4; i++) k.ball(0.11, 0x6b5a2c, { p: [1 + Math.cos(i * 1.6) * 0.15, 4.75, Math.sin(i * 1.6) * 0.15] }, 7); }, { tint: leaf(0x40541f, 0x7f9340), go: (c, rnd) => { const o = V(1.02, 4.95, 0); for (let i = 0; i < 17; i++) { const a = i * 2.4, up = 0.75 - i / 17 * 1.35, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), L = 2.35 + rnd() * 0.5, S = 5, w = 0.52, b = 0.62 + (1 - i / 17) * 0.3 + rnd() * 0.12, at = (u: number, e: number) => o.clone().addScaledVector(d, u * L * (0.97 - 0.1 * u)).addScaledVector(s, e * w).add(V(0, up * u * L * 0.55 - u * u * L * 0.5 - Math.abs(e) * 0.2, 0)); for (let j = 0; j < S; j++) { const u0 = j / S, u1 = (j + 1) / S; for (const e of [-1, 1]) c.quad(e < 0 ? [at(u0, -1), at(u1, -1), at(u1, 0), at(u0, 0)] : [at(u0, 0), at(u1, 0), at(u1, 1), at(u0, 1)], o.clone().add(V(0, -1.6, 0)), "palm", b, 0.4, e < 0 ? [u0, 0.01, u1, 0.5] : [u0, 0.5, u1, 0.99]); } } } }),
  reed: () => make((k) => { for (let i = 0; i < 5; i++) { const a = i * 2.4, r = 0.12 + i * 0.07, h = 1.35 + (i * 37 % 10) / 22; k.as("wood").rod([Math.cos(a) * r * 0.6, 0, Math.sin(a) * r * 0.6], [Math.cos(a) * r, h, Math.sin(a) * r], 0.011, 0x8a7d4a, 0.008, 4).capsule(0.032, 0.16, 0x5a3d24, { p: [Math.cos(a) * r, h + 0.06, Math.sin(a) * r] }, 6); } }, { tint: leaf(0x5d5f2c, 0xa39a58), go: (c, rnd) => { for (let i = 0; i < 4; i++) { const a = i * 0.8 + 0.2, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, h = 1.5 + rnd() * 0.35, ox = (rnd() - 0.5) * 0.3, oz = (rnd() - 0.5) * 0.3; c.quad([V(ox - x, -0.05, oz - z), V(ox + x, -0.05, oz + z), V(ox + x, h, oz + z), V(ox - x, h, oz - z)], V(0, -0.6, 0), "blade", 0.75 + rnd() * 0.3, 0.8); } } }),
  rock: () => make((k) => { k.as("rock").add(prop("boulder"), "own", { p: [0.1, -0.45, 0], s: [1.35, 1.25, 1.35] }); }),
  // 주상절리 — 육각 기둥 일곱이 다발로 붙어 서고 높이가 저마다 다르다. 윗면은 밝고 옆면은 어둡다(멀리서도 기둥 다발로 읽히게)
  column: () => make((k) => { k.as("rock"); const rnd = rngOf(41), R = 0.4, D = 0.685; // 기둥 열 개가 벌집처럼 맞붙고 가운데가 높다. 부러진 윗면은 저마다 기운다. 바닥 면은 땅속이라 없다(하나에 삼각형 16개 — 예전 24개 일곱 개보다 적다)
    for (let i = 0; i < 10; i++) {
      const far = i > 6, a = far ? (i - 7) * 2.094 + Math.PI / 6 : i * Math.PI / 3, d = i ? (far ? D * 1.732 : D) : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, h = (far ? 0.5 : i ? 0.8 : 1.36) + rnd() * (i ? 0.42 : 0.25), lx = (rnd() - 0.5) * 0.22, lz = (rnd() - 0.5) * 0.22, tone = 0.8 + rnd() * 0.34, r = R * (0.97 + rnd() * 0.05), at: number[] = [], ix: number[] = [];
      const p = (n: number, top: boolean) => { const w = (n + 0.5) * Math.PI / 3, px = Math.cos(w) * r, pz = Math.sin(w) * r; at.push(x + px, top ? h + px * lx + pz * lz : 0, z + pz); };
      for (let n = 0; n < 6; n++) { p(n, false); p(n + 1, false); p(n, true); p(n + 1, true); const o = n * 4; ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
      for (let n = 0; n < 6; n++) p(n, true); for (let n = 1; n < 5; n++) ix.push(24, 24 + n + 1, 24 + n);
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(at, 3)); g.setIndex(ix); g.computeVertexNormals();
      k.add(g, (q, n) => C(n.y > 0.7 ? 0xfff2d8 : 0xffffff).multiplyScalar(tone * (n.y > 0.7 ? 0.95 : (0.5 + 0.2 * Math.max(0, Math.cos(Math.atan2(n.z, n.x) - 0.6))) * (0.62 + 0.55 * Math.min(1, q.y))))); } }),
  floe: () => make((k) => { k.as("paint").cyl(1.1, 1, 0.5, 11, (p, n) => C(n.y > 0.6 ? 0xf2f7fa : 0x86bccd), { p: [0, 0.1, 0] }); }),
  berg: () => make((k) => { const ice: Tint = (p, n) => C(0x7fb4cc).lerp(C(0xf4f8fb), Math.max(0, Math.min(1, n.y * 0.7 + 0.45))); k.as("paint").add(lumpy(1, 33, 2), ice, { s: [1.2, 1, 0.9] }).add(lumpy(0.6, 35, 2), ice, { p: [0.7, 0.5, 0.2], s: [0.8, 1.5, 0.8] }); }),
  saguaro: () => make((k) => { k.as("leaf").capsule(0.2, 2.2, 0x47602f, { p: [0, 1.2, 0] }, 10).capsule(0.14, 0.8, 0x4f6a36, { p: [0.5, 1.7, 0] }, 9).capsule(0.14, 0.6, 0x4f6a36, { p: [-0.48, 1.4, 0] }, 9).rod([0, 1.2, 0], [0.5, 1.35, 0], 0.13, 0x47602f).rod([0, 1, 0], [-0.48, 1.1, 0], 0.13, 0x47602f); }),
};

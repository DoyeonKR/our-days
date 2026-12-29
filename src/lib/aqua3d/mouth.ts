import * as T from "three";
import { waterLit } from "./waterlight.ts";
import type { MouthLook, ToothRow } from "./mouths.ts";

// 벌린 입(2026-12-29) — 몸을 입술 선에서 실제로 가르고, 그 안에 잇몸 · 입천장 · 바닥 · 혀 · 이빨을 형상으로 넣는다.
// 예전엔 일자로 가른 틈에 톱니 무늬 하나를 칠해 어느 동물이나 같은 입으로 보였다[사용자: "이빨과 입을 같은컴포넌트를 돌려쓰는 느낌"].
// 종마다 다른 것(입 길이 · 자리 · 벌리는 각 · 이빨 모양과 줄 · 혀 · 살빛)은 mouths.ts 의 표에 있다. 여기는 그 값으로 짓기만 한다.
// 자리는 전부 모델 형상 좌표(앞 +X · 위 +Y) — 몸길이 L 의 몫으로 잰다. 뼈 무게는 둘레 살갗에서 베껴 머리와 같이 휜다.

export type Jaw = { set: (open: number) => void; restore: () => void; count: number };

/** 가른 몸 · 입속 · 입꼬리(x · y · 부드럽게 휘는 폭 · 입 길이) · 입 앞 */
export type Cut = { body: T.BufferGeometry; rig: T.BufferGeometry; hinge: T.Vector4; front: T.Vector2; tip: number; line: (x: number) => number };
const cuts = new WeakMap<T.BufferGeometry, Map<MouthLook, Cut | null>>();
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a || 1e-9)); return k * k * (3 - 2 * k); };

type Attr = T.BufferAttribute | T.InterleavedBufferAttribute;
/** 원래 숫자 그대로(정규화 정수도) 읽는 자리 */
const raw = (a: Attr) => { const i = a as T.InterleavedBufferAttribute; return i.isInterleavedBufferAttribute ? { v: i.data.array, step: i.data.stride, off: i.offset } : { v: (a as T.BufferAttribute).array, step: a.itemSize, off: 0 }; };

/** 옆모습 — 가운데 면(z = 0)을 지나는 그물의 위아래 끝. thick 보다 얇은 것(수염 · 부리)은 머리로 치지 않는다 */
function outline(pos: Attr, seam: readonly number[], x: number, thick: number): { lo: number; hi: number } | null {
  const ys: number[] = [];
  for (let i = 0; i < seam.length; i += 3) {
    const a = seam[i], b = seam[i + 1], c = seam[i + 2], xa = pos.getX(a), xb = pos.getX(b), xc = pos.getX(c);
    if ((xa < x && xb < x && xc < x) || (xa > x && xb > x && xc > x)) continue;
    const t = [[xa, pos.getY(a), pos.getZ(a)], [xb, pos.getY(b), pos.getZ(b)], [xc, pos.getY(c), pos.getZ(c)]], hit: number[][] = [];
    for (let e = 0; e < 3; e++) { const p = t[e], q = t[(e + 1) % 3]; if ((p[0] - x) * (q[0] - x) > 0 || p[0] === q[0]) continue; const k = (x - p[0]) / (q[0] - p[0]); hit.push([p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]); }
    if (hit.length < 2 || hit[0][1] * hit[1][1] > 0) continue;
    const d = hit[0][1] - hit[1][1]; ys.push(Math.abs(d) < 1e-9 ? (hit[0][0] + hit[1][0]) / 2 : hit[0][0] + (hit[1][0] - hit[0][0]) * (hit[0][1] / d));
  }
  ys.sort((a, b) => a - b); const y = ys.filter((v, i) => !i || v - ys[i - 1] > thick * 0.02);
  if (y.length < 2) return null;
  if (y.length % 2) return y[y.length - 1] - y[0] > thick ? { lo: y[0], hi: y[y.length - 1] } : null;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < y.length; i += 2) if (y[i + 1] - y[i] > thick) { lo = Math.min(lo, y[i]); hi = Math.max(hi, y[i + 1]); }
  return hi > lo ? { lo, hi } : null;
}

const cone = 6;
/** 이빨 하나 — 뿌리 자리 o, 자라는 쪽 up, 이빨 줄의 방향 along, 바깥쪽 out */
function tooth(put: (p: T.Vector3, c: T.Color, side: number) => number, tri: (a: number, b: number, c: number) => void, row: ToothRow, h: number, o: T.Vector3, up: T.Vector3, along: T.Vector3, out: T.Vector3, side: number, enamel: T.Color, root: T.Color): void {
  const back = new T.Vector3(-1, 0, 0), wide = h * row.w, shape = row.shape, col = new T.Color(), p = new T.Vector3();
  const spike = (at: T.Vector3, H: number, wa: number, wo: number, rings: number, hook: number, edge: number, blunt: number) => {
    const n = shape === "bristle" ? 3 : cone; let prev: number[] = [];
    for (let r = 0; r <= rings; r++) {
      const k = r / rings, slim = blunt ? Math.sqrt(Math.max(0, 1 - Math.pow(k, 2.4))) * 0.92 + 0.08 * (1 - k) : shape === "blade" ? 1 - k : Math.pow(1 - k, 0.82), saw = edge && r > 0 && r < rings ? 1 + (r % 2 ? edge : -edge) : 1, ids: number[] = [];
      col.copy(root).lerp(enamel, ease(0, 0.45, k));
      for (let j = 0; j < (r === rings && !blunt ? 1 : n); j++) {
        const a = j / n * Math.PI * 2;
        p.copy(at).addScaledVector(up, H * k).addScaledVector(back, hook * H * k * k);
        if (r < rings || blunt) p.addScaledVector(along, Math.cos(a) * wa * slim * saw).addScaledVector(out, Math.sin(a) * wo * slim);
        ids.push(put(p, col, side));
      }
      if (prev.length) for (let j = 0; j < n; j++) { const a = prev[j], b = prev[(j + 1) % n], c = ids[ids.length > 1 ? j : 0], d = ids[ids.length > 1 ? (j + 1) % n : 0]; tri(a, b, c); if (ids.length > 1) tri(b, d, c); }
      prev = ids;
    }
  };
  if (shape === "molar") { for (const [k, s] of [[-0.62, 0.66], [0, 1], [0.62, 0.7]]) spike(o.clone().addScaledVector(along, wide * k), h * s, wide * 0.42, wide * 0.4, 2, 0, 0, 0); return; }
  if (shape === "baleen") { // 수염판 — 얇고 긴 판이 빗살처럼 늘어선다
    const a = put(p.copy(o).addScaledVector(out, wide * 0.1), root, side), b = put(p.copy(o).addScaledVector(out, -wide * 1.6), root, side), c = put(p.copy(o).addScaledVector(up, h).addScaledVector(out, -wide * 0.2), enamel, side), d = put(p.copy(o).addScaledVector(up, h * 0.5).addScaledVector(out, -wide * 1.7), enamel, side);
    tri(a, b, c); tri(b, d, c); tri(a, c, b); tri(b, c, d); return; }
  if (shape === "blade") spike(o, h, wide * 0.5, wide * 0.16, 5, row.hook ?? 0, 0.1, 0);
  else if (shape === "peg") spike(o, h, wide * 0.5, wide * 0.46, 3, row.hook ?? 0, 0, 1);
  else if (shape === "bristle") spike(o, h, wide * 0.5, wide * 0.5, 1, row.hook ?? 0, 0, 0);
  else spike(o, h, wide * 0.5, wide * 0.46, 4, row.hook ?? 0.25, 0, 0);
}

/** 살갗을 입술 선에서 가르고 입속을 짓는다. 못 짓는 몸(형상이 없거나 입 자리가 비었다)이면 null */
/** 몸에 꽂아 붙인 가는 조각(수염 · 엄니 · 눈 · 지느러미) — 입술 선에서 반으로 가르지 않고, 뿌리가 붙은 턱을 통째로 따라간다. 가르면 토막이 나 떠다녔다.
 * 돌려주는 값은 점마다 0 몸 · 2 위턱 조각 · 3 아래턱 조각 · 4 다물려 구운 아귀의 아래턱 안벽(선에 닿아 있다 — 수염처럼 턱 밑으로 내리면 이빨 사이로 건너편이 비쳤다) · -1 입보다 뒤에 붙어 안 움직이는 조각 */
function strays(pos: Attr, count: number, at: (i: number) => number, d: Float32Array, hx: number, L: number, shut: boolean): Int8Array {
  const n = pos.count, tag = new Int8Array(n), up = new Int32Array(n).map((_, i) => i), find = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, home = new Map<string, number>(), q = 1 / (L * 1e-4);
  for (let i = 0; i < n; i++) { const k = `${Math.round(pos.getX(i) * q)},${Math.round(pos.getY(i) * q)},${Math.round(pos.getZ(i) * q)}`, was = home.get(k); if (was === undefined) home.set(k, i); else up[find(i)] = find(was); }
  for (let i = 0; i < count; i += 3) { up[find(at(i))] = find(at(i + 1)); up[find(at(i + 1))] = find(at(i + 2)); }
  const parts = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = find(i), l = parts.get(r); if (l) l.push(i); else parts.set(r, [i]); }
  let body: number[] = []; for (const l of parts.values()) if (l.length > body.length) body = l;
  const front = body.filter((i) => pos.getX(i) > hx - L * 0.12); if (!front.length) return tag;
  for (const l of parts.values()) {
    if (l === body || l.length > n * 0.12 || !l.some((i) => pos.getX(i) > hx)) continue;
    let near = Infinity, side = 0, x = 0; for (const i of l) for (const j of front) { const s = (pos.getX(i) - pos.getX(j)) ** 2 + (pos.getY(i) - pos.getY(j)) ** 2 + (pos.getZ(i) - pos.getZ(j)) ** 2; if (s < near) { near = s; side = d[j]; x = pos.getX(j); } }
    if (Math.abs(side) < L * 0.004) { side = 0; for (const i of l) side += d[i]; }
    const wall = shut && side < 0 && l.filter((i) => Math.abs(d[i]) < L * 0.006).length > l.length * 0.2, t = x <= hx ? -1 : wall ? 4 : side < 0 ? 3 : 2; for (const i of l) { tag[i] = t; d[i] = side < 0 ? Math.min(d[i], L * -0.01) : Math.max(d[i], L * 0.01); }
  }
  return tag;
}

export function cutMouth(src: T.BufferGeometry, look: MouthLook): Cut | null {
  const pos = src.getAttribute("position") as Attr | undefined; if (!pos) return null;
  if (!src.boundingBox) src.computeBoundingBox();
  const bb = src.boundingBox!, L = bb.max.x - bb.min.x, index = src.index, count = index ? index.count : pos.count, at = (i: number) => index ? index.getX(i) : i;
  if (!(L > 0)) return null;
  // 주둥이 끝 — 가운데 면에서 살이 있는 가장 앞자리(수염 · 부리는 건너뛴다)
  const seam: number[] = [], thick = L * (look.solid ?? 0.006); let far = -Infinity;
  for (let i = 0; i < count; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), za = pos.getZ(a), zb = pos.getZ(b), zc = pos.getZ(c); if (Math.min(za, zb, zc) > L * 1e-5 || Math.max(za, zb, zc) < -L * 1e-5) continue; const x = Math.max(pos.getX(a), pos.getX(b), pos.getX(c)); if (x < bb.max.x - L * 0.55) continue; seam.push(a, b, c); if (x > far) far = x; }
  let tipX = far - L * 0.001; while (tipX > far - L * 0.42 && !outline(pos, seam, tipX, thick)) tipX -= L * 0.002;
  // 입술 선 — 종마다 잰 선(seam: 몸 앞 끝에서 뒤로 · 높이, 몸길이의 몫)이 있으면 그대로, 없으면 표의 몫으로 짓는다
  const drawn = look.seam?.map(([u, v]) => [bb.max.x - u * L, v * L] as const), fx = drawn ? drawn[0][0] : tipX - L * look.back, hx = drawn ? drawn[drawn.length - 1][0] : fx - L * look.len, len = fx - hx;
  const nose = drawn ? { lo: drawn[0][1], hi: drawn[0][1] } : outline(pos, seam, fx - L * 0.004, thick) ?? outline(pos, seam, fx - L * 0.012, thick); if (!nose || !(len > 0)) return null;
  // 입 앞 — 주둥이 밑에 있는 입(상어 · 향유고래)은 배 쪽 살갗에서, 앞을 보는 입은 코끝에서 잰다
  const fy = drawn ? drawn[0][1] : (look.back > 0 ? nose.lo + L * 0.004 : (nose.lo + nose.hi) / 2) - L * look.drop, hy = drawn ? drawn[drawn.length - 1][1] : fy + len * look.rise;
  const line = (x: number) => {
    if (drawn) { if (x >= fx) return fy; if (x <= hx) return hy; for (let i = 1; i < drawn.length; i++) if (x >= drawn[i][0]) return mix(drawn[i][1], drawn[i - 1][1], (x - drawn[i][0]) / (drawn[i - 1][0] - drawn[i][0] || 1e-9)); return hy; }
    const t = clamp((fx - x) / len, 0, 1.4); return fy + (hy - fy) * t + look.bow * len * 4 * t * (1 - Math.min(1, t));
  };
  const gap = (x: number, y: number) => y - line(x) + (drawn && look.back < 0.02 ? 0 : Math.max(0, x - fx) * 3); // 앞을 보는 입의 잰 선은 앞으로 곧게(아래턱이 나온 물고기의 턱끝이 위턱에 매달렸다). 주둥이 밑의 입(상어)은 입 앞의 살이 전부 주둥이다

  // ① 입 둘레 — 입술 선 자리의 반폭. 수염처럼 한참 튀어나온 것은 빼고 바깥 살갗만
  const from = hx - len * 0.6, d = new Float32Array(pos.count), segs: number[][] = [], both: number[][][] = [[], []]; for (let i = 0; i < pos.count; i++) d[i] = gap(pos.getX(i), pos.getY(i));
  const stray = strays(pos, count, at, d, hx, L, !!look.shut);
  // 잰 선에 거의 붙은 점은 이웃 살이 어느 쪽인지로 정한다 — 맞붙은 두 입술이 서로 다른 턱을 따라가지 않게
  if (drawn) { const lean = new Float32Array(pos.count), edge = L * 0.006; for (let i = 0; i < count; i += 3) { const v = [at(i), at(i + 1), at(i + 2)], sum = d[v[0]] + d[v[1]] + d[v[2]]; for (const w of v) lean[w] += sum - d[w]; } for (let i = 0; i < pos.count; i++) if (!stray[i] && Math.abs(d[i]) < edge && lean[i] !== 0) d[i] = Math.sign(lean[i]) * Math.max(Math.abs(d[i]), L * 2e-5); }
  // lift — 이미 갈라져 맞붙어 있는 입(입을 다물려 구운 모델, shut-mouth.mjs)은 선을 지나는 세모가 없다. 바로 위 · 아래 입술에서 잰다
  for (const lift of drawn ? [0, L * 0.0025, L * -0.0025] : [0, L * 0.0025]) { if (!drawn && lift && segs.filter((q) => Math.max(q[0], q[2]) > hx + len * 0.1).length >= 6) break; if (!drawn && lift) segs.length = 0; for (let i = 0; i < count; i += 3) {
    const v = [at(i), at(i + 1), at(i + 2)], neg = v.filter((q) => d[q] < lift).length; if (neg === 0 || neg === 3) continue;
    const lone = v.findIndex((q) => (d[q] < lift) === (neg === 1)), a = v[lone], b = v[(lone + 1) % 3], c = v[(lone + 2) % 3], kb = (d[a] - lift) / (d[a] - d[b]), kc = (d[a] - lift) / (d[a] - d[c]);
    if (Math.max(pos.getX(a), pos.getX(b), pos.getX(c)) < from) continue;
    const seg = [mix(pos.getX(a), pos.getX(b), kb), Math.abs(mix(pos.getZ(a), pos.getZ(b), kb)), mix(pos.getX(a), pos.getX(c), kc), Math.abs(mix(pos.getZ(a), pos.getZ(c), kc))]; segs.push(seg); if (lift >= 0) both[0].push(seg); if (lift <= 0) both[1].push(seg);
  } }
  if (segs.length < 6) return null;
  // 다물려 구운 입은 위아래 입술의 앞 끝과 폭이 조금 다르다 — 따로 재야 잇몸이 입술 밖으로 안 나온다
  const reach = [fx, fx]; if (drawn) for (const s of [0, 1]) { let m = -Infinity; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); if (x > hx + len * 0.5 && x <= fx + len * 0.05 && Math.abs(d[i]) < L * 0.004 && (d[i] < 0) === (s === 1) && x > m) m = x; } if (m > hx + len * 0.7) reach[s] = Math.min(fx, m); }
  const half = (x: number, list: readonly number[][]): number => { const z: number[] = []; for (const [x0, z0, x1, z1] of list) if ((x0 - x) * (x1 - x) <= 0) z.push(x0 === x1 ? Math.max(z0, z1) : z0 + (z1 - z0) * (x - x0) / (x1 - x0)); if (!z.length) return -1; z.sort((p, q) => p - q); const mid = z[z.length >> 1]; let w = mid; for (const v of z) if (v <= Math.max(mid * 1.7, w * 1.25)) w = v; return look.shut && z[z.length - 1] > w * 1.8 ? z[z.length - 1] : w; }; // 다물려 구운 입엔 수염 · 지느러미가 안 걸린다 — 크게 다르면 안쪽에 접힌 살을 잰 것이라 바깥 입술로
  const COLS = 15, THROAT = 4, ACROSS = 18, xs: number[] = [], pair: number[][] = [[], []];
  for (let i = 0; i <= COLS; i++) { const x = fx - L * 0.0015 - (len - L * 0.0015) * Math.pow(i / COLS, 1.55); xs.push(x); for (const s of [0, 1]) pair[s].push(half(hx + (x - hx) * (reach[s] - hx) / len, drawn ? both[s] : segs)); }
  for (const ws of pair) {
  for (let i = 1; i <= COLS; i++) if (ws[i] < 0) ws[i] = ws[i - 1]; for (let i = COLS - 1; i >= 0; i--) if (ws[i] < 0) ws[i] = ws[i + 1] * 0.7;
  if (!(ws[COLS] > 0)) return null;
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i < COLS; i++) ws[i] = (ws[i - 1] + ws[i] * 2 + ws[i + 1]) / 4;
  }
  const ws = pair[0].map((w, i) => Math.max(w, pair[1][i])), atX = (x: number, side: number) => hx + (x - hx) * (reach[side] - hx) / len;
  const colAt = (x: number) => Math.pow(clamp((fx - x) / len), 1 / 1.55) * COLS, pick = (list: readonly number[], q: number) => { const i = Math.min(COLS - 1, Math.floor(q)); return mix(list[i], list[i + 1], q - i); };
  // 수염 — 입술보다 한참 바깥에 있는 점은 위턱에 붙인다(아래턱과 같이 벌어져 점선처럼 늘어났다)
  if (look.solid) for (let i = 0; i < pos.count; i++) if (d[i] < 0 && !stray[i]) { const x = pos.getX(i); if (x > hx && Math.abs(pos.getZ(i)) > pick(ws, colAt(x)) * 1.4 + L * 0.004) d[i] = L * 1e-4; }

  // ② 가르기 — 입술 선을 지나는 세모를 셋으로 쪼개고 선 위의 점을 위 · 아래 두 벌로 둔다
  const names = Object.keys(src.attributes), src0 = names.map((n) => ({ n, a: src.attributes[n] as Attr, ...raw(src.attributes[n] as Attr) }));
  const grown = src0.map(() => [] as number[]), sides: number[] = new Array(pos.count); let total = pos.count;
  for (let i = 0; i < pos.count; i++) sides[i] = d[i] < 0 ? 1 : 0;
  const made = new Map<string, number>(), out: number[] = [];
  const split = (a: number, b: number, side: number): number => {
    const lo = Math.min(a, b), hi = Math.max(a, b), key = `${lo},${hi},${side}`, was = made.get(key); if (was !== undefined) return was;
    const k = d[lo] / (d[lo] - d[hi]);
    src0.forEach((s, j) => {
      const size = s.a.itemSize, g = grown[j], A = s.off + lo * s.step, B = s.off + hi * s.step, whole = !s.a.normalized && !(s.v instanceof Float32Array);
      if (s.n === "skinIndex") { // 두 끝의 뼈가 다를 수 있다 — 가까운 쪽 것을 그대로 쓴다
        const F = k < 0.5 ? A : B; for (let c = 0; c < size; c++) g.push(s.v[F + c]); return; }
      if (s.n === "skinWeight") { const F = k < 0.5 ? A : B; for (let c = 0; c < size; c++) g.push(s.v[F + c]); return; }
      for (let c = 0; c < size; c++) { const v = s.v[A + c] + (s.v[B + c] - s.v[A + c]) * k; g.push(whole || !(s.v instanceof Float32Array) ? Math.round(v) : v); }
    });
    sides.push(side); made.set(key, total); return total++;
  };
  for (let i = 0; i < count; i += 3) {
    const v = [at(i), at(i + 1), at(i + 2)], neg = v.filter((q) => d[q] < 0).length;
    if (neg === 0 || neg === 3 || Math.max(pos.getX(v[0]), pos.getX(v[1]), pos.getX(v[2])) < from) { out.push(...v); continue; }
    // 혼자 다른 쪽에 있는 꼭짓점을 앞에 둔다
    const lone = v.findIndex((q) => (d[q] < 0) === (neg === 1)), a = v[lone], b = v[(lone + 1) % 3], c = v[(lone + 2) % 3], sa = d[a] < 0 ? 1 : 0;
    const ab = split(a, b, sa), ac = split(a, c, sa), ba = split(a, b, 1 - sa), ca = split(a, c, 1 - sa);
    out.push(a, ab, ac, ba, b, c, ba, c, ca);
  }
  // 겉과 속이 뒤집힌 세모를 법선에 맞춘다 — 벌린 동안은 안쪽 면을 목구멍 빛으로 칠해서, 뒤집힌 몸이 통째로 검게 나왔다
  const P0 = src0.findIndex((s) => s.n === "position"), N0 = src0.findIndex((s) => s.n === "normal"), xyz = (j: number, i: number, c: number) => i < pos.count ? Number(src0[j].v[src0[j].off + i * src0[j].step + c]) : grown[j][(i - pos.count) * 3 + c];
  // 앞뒤가 뒤섞인 몸(초롱아귀)이 있다 — 입 둘레 세모가 몸 가운데에서 바깥을 보는지 재서, 어긋난 것이 많으면 세모와 법선을 바깥으로 맞춘다
  if (N0 >= 0) {
    const mids = new Map<number, number>(), midAt = (x: number) => { const q = Math.round((x - hx) / len * 24); let m = mids.get(q); if (m === undefined) { const o = outline(pos, seam, hx + q * len / 24, thick); m = o ? (o.hi + o.lo) / 2 : line(x); mids.set(q, m); } return m; };
    const unit = Number(src0[P0].a.normalized) ? pos.getX(0) / (xyz(P0, 0, 0) || 1) : 1, turned: number[] = []; let good = 0, bad = 0;
    for (let i = 0; i < out.length; i += 3) {
      const q = [out[i], out[i + 1], out[i + 2]].map((v) => [xyz(P0, v, 0) * unit, xyz(P0, v, 1) * unit, xyz(P0, v, 2) * unit]), cx = (q[0][0] + q[1][0] + q[2][0]) / 3; if (cx < hx - len * 1.4 || cx > fx + L * 0.02) continue;
      const e = [0, 1, 2].map((k) => q[1][k] - q[0][k]), f = [0, 1, 2].map((k) => q[2][k] - q[0][k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], cy = (q[0][1] + q[1][1] + q[2][1]) / 3 - midAt(cx), cz = (q[0][2] + q[1][2] + q[2][2]) / 3;
      const size = Math.hypot(...n), flank = Math.abs(n[2]) > size * 0.45, dot = flank ? n[2] * cz : n[1] * cy + n[2] * cz; if (flank ? Math.abs(cz) < L * 2e-4 : Math.abs(dot) < size * Math.hypot(cy, cz) * 0.3) continue; if (dot > 0) good += size; else { bad += size; turned.push(i); }
    }
    if (bad > (good + bad) * 0.08) {
      for (const i of turned) { const t = out[i + 1]; out[i + 1] = out[i + 2]; out[i + 2] = t; }
      const lean = new Float64Array(total); for (let i = 0; i < out.length; i += 3) { const v = [out[i], out[i + 1], out[i + 2]], e = [0, 1, 2].map((k) => xyz(P0, v[1], k) - xyz(P0, v[0], k)), f = [0, 1, 2].map((k) => xyz(P0, v[2], k) - xyz(P0, v[0], k)), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const w of v) lean[w] += n[0] * xyz(N0, w, 0) + n[1] * xyz(N0, w, 1) + n[2] * xyz(N0, w, 2); }
      const g = src0[N0], flat = new (g.v.constructor as new (n: number) => T.TypedArray)(pos.count * 3); for (let i = 0; i < pos.count * 3; i++) { const w = Math.floor(i / 3); flat[i] = xyz(N0, w, i % 3) * (lean[w] < 0 ? -1 : 1); }
      for (let i = 0; i < grown[N0].length; i++) if (lean[pos.count + Math.floor(i / 3)] < 0) grown[N0][i] = -grown[N0][i];
      g.v = flat; g.step = 3; g.off = 0;
    } else for (let i = 0; i < out.length; i += 3) {
    const [a, b, c] = [out[i], out[i + 1], out[i + 2]], e = [0, 1, 2].map((k) => xyz(P0, b, k) - xyz(P0, a, k)), f = [0, 1, 2].map((k) => xyz(P0, c, k) - xyz(P0, a, k)), n = [0, 1, 2].map((k) => xyz(N0, a, k) + xyz(N0, b, k) + xyz(N0, c, k));
    if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] < 0) { out[i + 1] = c; out[i + 2] = b; }
  }
  }
  // 턱이 아닌 것 — 입 앞뒤 자리를 지나가지만 입술과 이어지지 않은 살(풍선장어의 꼬리 · 말린 몸)은 그대로 둔다
  { const pin = hx - len * 0.3, unit = Number(src0[P0].a.normalized) ? 1 : L * 1e-4, home = new Map<string, number>(), up = new Int32Array(total).map((_, i) => i), find = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, X = (i: number) => i < pos.count ? pos.getX(i) : Infinity;
    for (let i = 0; i < total; i++) { const k = [0, 1, 2].map((c) => Math.round(xyz(P0, i, c) / unit)).join(), was = home.get(k); if (was === undefined) home.set(k, i); else up[find(i)] = find(was); }
    for (let i = 0; i < out.length; i += 3) { if (Math.max(X(out[i]), X(out[i + 1]), X(out[i + 2])) < pin) continue; if (Math.min(X(out[i]), X(out[i + 1]), X(out[i + 2])) < pin) continue; up[find(out[i])] = find(out[i + 1]); up[find(out[i + 1])] = find(out[i + 2]); }
    const lips = new Set<number>(); for (let i = 0; i < total; i++) { if (i < pos.count && (pos.getX(i) < hx || Math.abs(d[i]) > L * 0.004)) continue; lips.add(find(i)); }
    for (let i = 0; i < total; i++) if (X(i) >= pin && !lips.has(find(i))) sides[i] = -1;
    for (let i = 0; i < pos.count; i++) if (stray[i]) sides[i] = Math.min(3, stray[i]); }
  const body = new T.BufferGeometry();
  src0.forEach((s, j) => {
    const size = s.a.itemSize, Kind = s.v.constructor as new (n: number) => T.TypedArray, arr = new Kind(total * size);
    for (let i = 0; i < pos.count; i++) for (let c = 0; c < size; c++) arr[i * size + c] = s.v[s.off + i * s.step + c];
    arr.set(grown[j], pos.count * size); body.setAttribute(s.n, new T.BufferAttribute(arr, size, s.a.normalized));
  });
  // 턱 밑 수염의 뿌리가 입 바닥을 뚫고 올라오지 않게 — 턱 살갗 밑으로 내린다
  if (stray.includes(3)) { const y = body.getAttribute("position"); for (let i = 0; i < pos.count; i++) if (stray[i] === 3) { const o = outline(pos, seam, pos.getX(i), thick); if (o && y.getY(i) > o.lo + L * 0.003) y.setY(i, o.lo + L * 0.003); } }
  body.setAttribute("mouthSide", new T.BufferAttribute(new Float32Array(sides), 1)); body.setIndex(out);
  body.boundingBox = bb.clone(); body.boundingSphere = src.boundingSphere?.clone() ?? null; body.userData = src.userData;

  const wide = Math.max(...ws), gum = Math.min(len * 0.13, wide * 0.3) * (look.gumWidth ?? 1), room = xs.map((x) => { const o = outline(pos, seam, x, thick); const y = line(x); return o ? { up: Math.max(0, o.hi - y), lo: Math.max(0, y - o.lo) } : { up: 0, lo: 0 }; });

  // ③ 입속 — 위(입천장)와 아래(바닥)를 따로 짠다. 가장자리는 입술, 그 안쪽 두둑이 잇몸, 가운데가 움푹하고 뒤로 갈수록 어두운 목구멍
  const P: number[] = [], C: number[] = [], M: number[] = [], I: number[] = [];
  const put = (p: T.Vector3, c: T.Color, side: number) => { P.push(p.x, p.y, p.z); C.push(c.r, c.g, c.b); M.push(side); return M.length - 1; };
  const tri = (a: number, b: number, c: number) => { I.push(a, b, c); };
  const color = (v: number) => new T.Color(v), lip = color(look.lip), gums = color(look.gum), roof = color(look.roof), floor = color(look.floor ?? look.roof), dark = color(look.throat), c = new T.Color(), p = new T.Vector3();
  const ridge = gum * 0.5, sagUp = (i: number) => Math.min(pair[0][i] * look.dome, room[i].up * 0.62), sagLo = (i: number) => Math.min(pair[1][i] * look.dome, room[i].lo * 0.62);
  const low = L * (look.sink ?? 0);
  const surface = (side: number) => {
    const first = M.length, sign = side ? -1 : 1;
    for (let i = 0; i <= COLS + THROAT; i++) {
      const k = Math.min(i, COLS), deep = Math.max(0, i - COLS) / THROAT, x0 = i <= COLS ? xs[i] : hx - len * 0.5 * deep, x = x0 > hx ? atX(x0, side) : x0, w = pair[side][k] * (i <= COLS ? 0.985 : mix(0.8, 0.3, deep)), y = line(x), t = (fx - x0) / len;
      for (let j = 0; j <= ACROSS; j++) {
        const u = j / ACROSS * 2 - 1, v = Math.sign(u) * Math.pow(Math.abs(u), 0.72), edge = Math.min((1 - Math.abs(v)) * w, i <= COLS ? (fx - x0) + (1 - Math.abs(v)) * w * 0.02 : 1e9) / Math.max(1e-9, gum);
        const bump = Math.exp(-(((edge - 0.95) / 0.5) ** 2)) * ridge * (1 - ease(0.8, 1.02, t)), sag = (side ? sagLo(k) : sagUp(k)) * ease(0.9, 3.2, edge) * mix(1, 0.75, deep);
        p.set(x, y + sign * (sag + Math.min(edge, 0.4) * gum * 0.25 - bump) - (side ? low * ease(1, 0.8, t) : 0), v * w);
        const inner = side ? floor : roof;
        c.copy(lip).lerp(gums, ease(0.12, 0.42, edge)).lerp(inner, ease(1.35, 2.3, edge));
        if (!side && edge > 1.6 && look.ribs) c.multiplyScalar(1 - 0.16 * Math.max(0, Math.sin(t * look.ribs * Math.PI * 2))); // 입천장 주름
        c.lerp(dark, ease(0.42, 1.12, t + Math.max(0, 1 - Math.abs(v)) * 0.12)); put(p, c, side);
      }
    }
    for (let i = 0; i < COLS + THROAT; i++) for (let j = 0; j < ACROSS; j++) { const a = first + i * (ACROSS + 1) + j, b = a + 1, e = a + ACROSS + 1, f = e + 1; if (side) { tri(a, b, e); tri(b, f, e); } else { tri(a, e, b); tri(b, e, f); } }
  };
  surface(0); surface(1);
  // 볼 — 입꼬리 쪽에서 위아래 입술을 잇는 살. 벌리면 팽팽해진다(옆에서 목구멍 너머가 뚫려 보였다)
  const cheekFrom = M.length, cheeks: number[] = [];
  for (const side of [1, -1]) {
    const first = M.length, N = 6, R = 6, reach = look.cheek ?? 0.34;
    for (let i = 0; i <= N; i++) for (let r = 0; r <= R; r++) {
      const k = r / R, x = hx - len * 0.02 + len * reach * (1 - i / N) * (1 - 0.62 * Math.sin(k * Math.PI)), w = mix(pick(pair[0], colAt(x)), pick(pair[1], colAt(x)), k);
      p.set(x, line(x), side * w * (0.985 - 0.05 * Math.sin(k * Math.PI))); c.copy(lip).lerp(gums, 0.25 + 0.5 * Math.sin(k * Math.PI)).lerp(dark, 0.45 * (i / N)); put(p, c, k); cheeks.push(side);
    }
    for (let i = 0; i < N; i++) for (let r = 0; r < R; r++) { const a = first + i * (R + 1) + r, b = a + 1, e = a + R + 1, f = e + 1; if (side > 0) { tri(a, b, e); tri(b, f, e); } else { tri(a, e, b); tri(b, e, f); } }
  }
  // ④ 혀 — 바닥에 붙은 두툼한 살. 끝은 떠 있고 뒤로 갈수록 목구멍 빛
  if (look.tongue) {
    const tg = look.tongue, first = M.length, N = 12, K = 10, tint = color(tg.color);
    for (let i = 0; i <= N; i++) {
      const s = i / N, x = fx - len * mix(1 - tg.len, 1.05, s), q = colAt(x), w = pick(pair[1], q) * tg.w * Math.sqrt(clamp(s / 0.22)) * 0.86, k = Math.min(COLS, Math.round(q)), base = line(x) - sagLo(k) * 0.72, thick = Math.max(gum * 0.5, sagLo(k) * tg.fat) * Math.sqrt(clamp(s / 0.16 + 0.05));
      for (let j = 0; j <= K; j++) {
        const v = j / K * 2 - 1, notch = tg.notch && s < 0.16 ? Math.max(0, 1 - Math.abs(v) * 3.2) * (0.16 - s) * len * tg.len * 1.5 : 0;
        p.set(x - notch, base + thick * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - 0.22 * Math.exp(-((v / 0.13) ** 2))) + (1 - s) * gum * 0.5, v * w);
        c.copy(tint).multiplyScalar(1 - 0.18 * Math.exp(-((v / 0.1) ** 2))).lerp(dark, ease(0.4, 1, s)); put(p, c, 1);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = first + i * (K + 1) + j, b = a + 1, e = a + K + 1, f = e + 1; tri(a, b, e); tri(b, f, e); }
  }
  // ⑤ 이빨 — 잇몸 두둑을 따라 앞(0)에서 입꼬리(1)까지. 위아래가 맞물리게 아랫니는 표에서 반 칸 밀어 둔다
  const arch = (inset: number, side: number): { x: number; z: number; s: number }[] => {
    const pts: { x: number; z: number; s: number }[] = [{ x: reach[side] - inset, z: 0, s: 0 }];
    for (let i = 0; i <= COLS; i++) { const z = pair[side][i] - inset, x = Math.min(atX(xs[i], side), reach[side] - inset); if (z > 0) pts.push({ x, z, s: 0 }); }
    for (let i = 1; i < pts.length; i++) pts[i].s = pts[i - 1].s + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const all = pts[pts.length - 1].s || 1; for (const q of pts) q.s /= all; return pts;
  };
  const up = new T.Vector3(), along = new T.Vector3(), outward = new T.Vector3(), o = new T.Vector3(), enamel = color(look.enamel ?? 0xf1ead6), root = color(look.root ?? 0xcdb98c);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const row of look.teeth) {
    const side = row.jaw === "lo" ? 1 : 0, path = arch(gum * (0.95 + (row.inset ?? 0)), side), sign = side ? 1 : -1; if (path.length < 2) continue; // 턱이 잇몸보다 얇으면 심을 자리가 없다
    for (let i = 0; i < row.n; i++) {
      const s = mix(row.from, row.to, row.n > 1 ? (i + (side && !row.pair ? 0.5 : 0)) / (row.n - (side && !row.pair ? 0.5 : 1)) : 0); if (s > 1) continue;
      let e = 1; while (e < path.length - 1 && path[e].s < s) e++; const A = path[e - 1], B = path[e], k = clamp((s - A.s) / Math.max(1e-9, B.s - A.s)), x = mix(A.x, B.x, k), z = mix(A.z, B.z, k), dx = B.x - A.x, dz = B.z - A.z, m = Math.hypot(dx, dz) || 1;
      const size = row.size ? (s < 0.5 ? mix(row.size[0], row.size[1], s * 2) : mix(row.size[1], row.size[2], s * 2 - 1)) : 1, h = len * row.h * size * (row.big?.[i] ?? 1) * (1 + (rnd() - 0.5) * (row.uneven ?? 0.12));
      for (const flip of z < len * 0.004 && i === 0 ? [1] : [1, -1]) {
        along.set(dx / m, 0, dz / m * flip); outward.set(dz / m, 0, -dx / m * flip); up.set(-(row.lean ?? 0.15), sign, 0).addScaledVector(outward, row.splay ?? 0.08).normalize();
        o.set(x, line(x) + sign * (ridge * 0.35), z * flip); tooth(put, tri, row, h, o, up, along, outward, side, enamel, root);
      }
    }
  }
  // ⑥ 뼈 무게 — 같은 앞뒤 자리의 살갗에서 베낀다(머리가 휠 때 같이 간다)
  const rig = new T.BufferGeometry(); rig.setAttribute("position", new T.Float32BufferAttribute(P, 3)); rig.setAttribute("color", new T.Float32BufferAttribute(C, 3)); rig.setAttribute("mouthSide", new T.Float32BufferAttribute(M, 1)); rig.setIndex(I); rig.computeVertexNormals();
  cheeks.forEach((side, i) => rig.attributes.normal.setXYZ(cheekFrom + i, 0, 0, side)); // 다문 볼은 넓이가 없어 법선이 안 나온다
  const si = src.getAttribute("skinIndex") as Attr | undefined, sw = src.getAttribute("skinWeight") as Attr | undefined;
  if (si && sw) {
    const BINS = 24, x0 = hx - len * 0.6, span = fx + L * 0.01 - x0, sums = Array.from({ length: BINS }, () => new Map<number, number>());
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); if (x < x0 || Math.abs(d[i]) > L * 0.05) continue; const m = sums[Math.min(BINS - 1, Math.max(0, Math.floor((x - x0) / span * BINS)))]; for (let q = 0; q < 4; q++) { const w = sw.getComponent(i, q); if (w > 0) m.set(si.getComponent(i, q), (m.get(si.getComponent(i, q)) ?? 0) + w); } }
    const best = sums.map((m) => { const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0); return t > 0 ? l.map(([b, w]) => [b, w / t]) : null; });
    for (let i = 1; i < BINS; i++) best[i] ??= best[i - 1]; for (let i = BINS - 2; i >= 0; i--) best[i] ??= best[i + 1]; if (!best[0]) return null;
    const bi = new Uint16Array(M.length * 4), bw = new Float32Array(M.length * 4);
    for (let i = 0; i < M.length; i++) best[Math.min(BINS - 1, Math.max(0, Math.floor((P[i * 3] - x0) / span * BINS)))]!.forEach(([b, w], q) => { bi[i * 4 + q] = b; bw[i * 4 + q] = w; });
    rig.setAttribute("skinIndex", new T.BufferAttribute(bi, 4)); rig.setAttribute("skinWeight", new T.BufferAttribute(bw, 4));
  }
  return { body, rig, hinge: new T.Vector4(hx, hy, len * 0.22, len), front: new T.Vector2(fx, fy), tip: tipX, line };
}

const TURN = `
uniform float jawOpen;uniform vec4 jawHinge;uniform vec4 jawGape;uniform float jawLip;attribute float mouthSide;
float jawFront(vec2 p){float g=jawHinge.z+max(0.,jawHinge.y-p.y)*.7;return smoothstep(jawHinge.x-g,jawHinge.x+g*1.5,p.x);}
float jawNape(float x){return smoothstep(jawHinge.x-jawHinge.w*.75,jawHinge.x+jawHinge.w*.35,x);}
vec2 jawTurn(vec2 p){if(mouthSide<-.5)return vec2(1.,0.);float a=mix(jawGape.y*jawNape(p.x),-jawGape.x*jawFront(p),mouthSide>1.5?mouthSide-2.:mouthSide)*jawOpen;return vec2(cos(a),sin(a));}
`;
/** 두 재질(살갗 · 입속)이 같은 식으로 벌어진다 — 다르면 입술과 잇몸이 떨어진다 */
function hang(m: T.MeshStandardMaterial, uniforms: Record<string, T.IUniform>, inside: boolean, throat: T.Color, oneSided = false): void {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, r) => {
    prev?.call(m, shader, r); Object.assign(shader.uniforms, uniforms, { jawThroat: { value: throat } });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${TURN}varying vec2 vMaw;`)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nif(jawOpen>.001){vec2 jn=jawTurn(position.xy);objectNormal.xy=vec2(objectNormal.x*jn.x-objectNormal.y*jn.y,objectNormal.x*jn.y+objectNormal.y*jn.x);}")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vMaw=vec2(mouthSide>1.5?0.:jawFront(position.xy),(position.y-mix(jawHinge.y,jawLip,clamp((position.x-jawHinge.x)/jawHinge.w,0.,1.)))/jawHinge.w);
if(jawOpen>.001){vec2 jt=jawTurn(position.xy),jp=transformed.xy-jawHinge.xy;transformed.xy=jawHinge.xy+vec2(jp.x*jt.x-jp.y*jt.y,jp.x*jt.y+jp.y*jt.x);
float jf=mouthSide<-.5?0.:smoothstep(jawHinge.x+jawHinge.w*.3,jawHinge.x+jawHinge.w,position.x)*jawOpen;transformed.x+=jawGape.z*jf;${inside ? "transformed.y-=jawGape.w*jf*(1.-mouthSide);" : ""}}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float jawOpen;uniform vec3 jawThroat;varying vec2 vMaw;");
    if (!inside) shader.fragmentShader = shader.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\nif(jawOpen>.001&&!gl_FrontFacing&&vMaw.x>.02){if(vMaw.y<.45)gl_FragColor.rgb=jawThroat*.5;" + (oneSided ? "else discard;" : "") + "}"); // 입에서 먼 안쪽 면(건너편 눈 · 등지느러미 틈)은 칠하지 않는다
  };
  m.customProgramCacheKey = () => key() + (inside ? "|maw2" : oneSided ? "|lips2f" : "|lips2");
}

/** 이 한 마리의 입을 벌릴 수 있게 한다 — 끝나면 restore 로 원래 형상 · 재질로 */
export function addJaw(root: T.Object3D, look: MouthLook): Jaw {
  // 아래턱 뼈가 있는 몸(리본장어 · 정원장어 · 나팔고기) — 살을 가르지 않고 그 뼈로 벌린다. 돌리는 것은 longmotion.ts(매 프레임 뼈를 새로 놓는다)
  { const jaw = root.getObjectByName("jaw") as T.Bone | undefined; if (jaw?.isBone) return { set: (v) => { jaw.userData.gape = clamp(v, 0, 1.2); }, restore: () => { jaw.userData.gape = 0; }, count: 1 }; }
  let main: T.Mesh | null = null, most = 0;
  root.traverse((o) => { const m = o as T.Mesh, n = m.isMesh ? m.geometry?.getAttribute("position")?.count ?? 0 : 0; if (n > most && !m.userData.mouth) { most = n; main = m; } });
  const none: Jaw = { set: () => {}, restore: () => {}, count: 0 }, mesh = main as T.Mesh | null;
  if (!mesh) return none;
  const orig = mesh.material, src = mesh.geometry; if (Array.isArray(orig) || !(orig instanceof T.MeshStandardMaterial) || Object.keys(src.morphAttributes).length) return none;
  let bag = cuts.get(src); if (!bag) cuts.set(src, bag = new Map()); let cut = bag.get(look); if (cut === undefined) bag.set(look, cut = cutMouth(src, look)); if (!cut) return none;
  const L = src.boundingBox!.max.x - src.boundingBox!.min.x, throat = new T.Color(look.throat);
  const open = { value: 0 }, uniforms = { jawOpen: open, jawHinge: { value: cut.hinge }, jawLip: { value: cut.front.y }, jawGape: { value: new T.Vector4(look.low * Math.PI / 180, look.up * Math.PI / 180, (look.push ?? 0) * L, (look.bare ?? 0) * L) } };
  const skin = orig.clone(); skin.onBeforeCompile = orig.onBeforeCompile; skin.customProgramCacheKey = orig.customProgramCacheKey; skin.side = T.DoubleSide; hang(skin, uniforms, false, throat, orig.side === T.FrontSide);
  const flesh = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0, side: T.DoubleSide }); waterLit(flesh, false); hang(flesh, uniforms, true, throat);
  const skinned = mesh as T.SkinnedMesh, maw = skinned.isSkinnedMesh ? new T.SkinnedMesh(cut.rig, flesh) : new T.Mesh(cut.rig, flesh);
  if (maw instanceof T.SkinnedMesh) { maw.bindMode = skinned.bindMode; maw.bind(skinned.skeleton, skinned.bindMatrix); }
  maw.position.copy(mesh.position); maw.quaternion.copy(mesh.quaternion); maw.scale.copy(mesh.scale); maw.name = "maw"; maw.userData.mouth = true; maw.userData.moving = true; maw.userData.glbShared = true; maw.raycast = () => {}; maw.frustumCulled = false; maw.visible = false; maw.receiveShadow = mesh.receiveShadow;
  mesh.parent?.add(maw); mesh.geometry = cut.body; mesh.material = skin;
  // 얼굴 조각(faces.ts)의 작은 이빨 · 입속은 벌린 동안 감춘다 — 입이 둘로 보인다
  const face = root.getObjectByName("anatomical-face-v2"); let done = false; const kept = cut;
  return {
    set: (v) => { if (done) return; open.value = clamp(v, 0, 1.2); const wide = v > 0.015; maw.visible = wide; if (face) face.visible = !wide; },
    restore: () => { if (done) return; done = true; open.value = 0; maw.removeFromParent(); if (mesh.geometry === kept.body) mesh.geometry = src; if (mesh.material === skin) mesh.material = orig; if (face) face.visible = true; skin.dispose(); flesh.dispose(); kept.body.dispose(); kept.rig.dispose(); },
    count: 2,
  };
}

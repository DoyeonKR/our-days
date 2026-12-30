/** 해변 암초(2026-12-05) [사용자: "해변쪽 훨씬 더 진짜처럼"] — 모래사장 둑은 바닥에서 수면까지 거의 서 있어서(폭은 사용자가 정한 만큼 좁다) 모래 벽으로 보였다.
 *  모래는 그렇게 설 수 없다 → 둑을 울퉁불퉁한 바위로 덮고 모래는 그 위에만 얹힌다.
 *
 *  둑을 따라 세운 그물 한 장을 바깥(물 쪽)으로 밀어 낸다: 큰 바윗덩이(둥글게 부푼 칸) + 작은 덩이 + 층마다 튀어나온 턱 + 잔 굴곡. 아래로 갈수록 두껍다(무너져 쌓인 발치).
 *  오목한 틈은 어둡게(정점 색 r), 바위 무늬는 셰이더가 세 방향에서 비춰 붙인다(늘어지지 않는다).
 *  ⚠ 물고기 길은 이 그물을 모른다 — 모래 높이(substrateHeight)로만 안다. 그래서 habitat.shoreX 가 reefReach 만큼 물가를 물린다(바위 속을 지나지 않게). 해변 위 높이는 그대로라 포유류가 걷는 길은 안 바뀐다.
 *  치수는 월드 칸(늘린 수조 기준)으로 정하고 root 좌표로 나눠 담는다 — 수조를 늘리면 같이 늘어난다. 같은 단계 = 같은 바위 */
import * as T from "three";
import { WORLD, clamp } from "./world.ts";

export type ReefSpec = {
  /** 둑이 시작하는 x(root 안) · 앞으로 올수록 물러나는 몫 · 둑 폭 · 모래 턱 높이 */ x0: number; shift: (z: number) => number; shiftZ: number; shiftK: number; bank: number; shelf: number;
  /** root 안 (x, z) 의 모래 높이 */ ground: (x: number, z: number) => number;
  /** 이 단계의 기본 늘림(가로 · 높이 · 앞뒤) */ scale: readonly [number, number, number];
  /** 물이 깎은 동굴(월드 칸) — z 발치의 앞뒤 자리 · y 바닥에서 높이 · 반폭 · 반높이. 안은 얕게 파여 어둡고 둘레는 바위 턱이 불거진다 */ cave?: { x: number; z: number; y: number; rw: number; rh: number };
};

/** 동굴 처마가 더 나온 몫(월드 칸, x) — 물고기 제한선을 이만큼 더 물린다. 처마가 옛 바위보다 두 칸쯤 더 나와 물고기가 바위를 뚫고 지나갔다. wy 는 바닥에서 높이, wz 는 앞뒤(둘 다 월드 칸) */
export function caveReach(cave: NonNullable<ReefSpec["cave"]>, wy: number, wz: number): number {
  const r = clamp((Math.hypot((wz - cave.z - 0.4) / (cave.rw * 1.15), (wy - cave.y) / (cave.rh * 1.2)) - 0.75) / 0.75, 0, 1);
  return 3.4 * (1 - r * r * (3 - 2 * r));
}
/** 앞을 보는 벽 면(둑이 오른쪽으로 물러나는 자리) — 너비 · 높이(월드 칸) · 바깥쪽 방향 · f(0~1) 자리의 발치(월드 칸) */
export function frontFace({ x0, shift, shiftZ, shiftK, shelf, scale: [sx, sy, sz] }: ReefSpec) {
  const zEnd = Math.min(2.975, shiftZ + (5.12 - x0) / shiftK), tx = shiftK * sx, l = Math.hypot(tx, sz);
  return { wide: (zEnd - shiftZ) * l, tall: (shelf - WORLD.floor) * sy, out: [-sz / l, tx / l] as const, at: (f: number) => { const z = shiftZ + (zEnd - shiftZ) * f; return { x: (x0 + shift(z)) * sx, z: z * sz }; } };
}
const h3 = (x: number, y: number, z: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return v - Math.floor(v); };
function vnoise(x: number, y: number, z: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), c = h * h * (3 - 2 * h), L = (p: number, q: number, t: number) => p + (q - p) * t;
  return L(L(L(h3(i, j, k, s), h3(i + 1, j, k, s), a), L(h3(i, j + 1, k, s), h3(i + 1, j + 1, k, s), a), b),
    L(L(h3(i, j, k + 1, s), h3(i + 1, j, k + 1, s), a), L(h3(i, j + 1, k + 1, s), h3(i + 1, j + 1, k + 1, s), a), b), c);
}
const fbm = (x: number, y: number, z: number, s: number, o: number) => { let r = 0, a = 0.5, n = 0; for (let k = 0; k < o; k++) { r += a * vnoise(x, y, z, s + k); n += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; } return r / n; };
/** 가장 가까운 씨앗까지(F1) · 다음 씨앗까지(F2) — 바윗덩이 하나하나와 그 사이 틈 */
function cells(x: number, y: number, z: number, s: number): [number, number] {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9;
  for (let r = -1; r <= 1; r++) for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    const X = i + p, Y = j + q, Z = k + r, dx = X + h3(X, Y, Z, s) - x, dy = Y + h3(X, Y, Z, s + 1) - y, dz = Z + h3(X, Y, Z, s + 2) - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return [a, b];
}

/** 바위 두께의 바탕(월드 칸) — t 0 = 바닥, 1 = 모래 턱 */
const baseOut = (t: number) => 0.3 + 1.35 * (1 - t) ** 1.5;
const ampOut = (t: number) => (0.95 + 0.6 * (1 - t)) * (1 - 0.55 * clamp((t - 0.86) / 0.14, 0, 1));
/** 바위가 물 쪽으로 나온 거리(root 안 x) — 물가를 이만큼 물린다. 높이 y 는 root 안. 턱 위는 0 */
export function reefReach(y: number, shelf: number, scaleX: number): number {
  const t = (y - WORLD.floor) / (shelf - WORLD.floor);
  if (t >= 1) return 0;
  return (baseOut(clamp(t, 0, 1)) + 0.45 * ampOut(clamp(t, 0, 1))) * Math.min(1, (1 - t) * 14) / scaleX;
}

const cache = new Map<string, { p: Float32Array; n: Float32Array; c: Float32Array; i: number[] }>();
export function reefGeometry(spec: ReefSpec): T.BufferGeometry {
  const key = [spec.x0, spec.shiftZ, spec.bank, ...spec.scale, ...(spec.cave ? Object.values(spec.cave) : [])].map((v) => v.toFixed(3)).join();
  let m = cache.get(key);
  if (!m) { m = bake(spec); cache.set(key, m); }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(m.p, 3)); g.setAttribute("normal", new T.BufferAttribute(m.n, 3)); g.setAttribute("color", new T.BufferAttribute(m.c, 3)); g.setIndex(m.i);
  return g;
}
function bake(spec: ReefSpec) {
  const { x0, shift, shiftZ, shiftK, bank, shelf, ground, cave } = spec, [sx, sy, sz] = spec.scale;
  // 둑 발치를 따라가는 선(root 안) — 뒤 유리 앞에서 곧게 오다가 앞으로 오며 오른쪽으로 물러나 옆 유리에 닿는다
  const zEnd = shiftZ + (5.12 - x0) / shiftK, line: [number, number][] = [];
  for (let k = 0; k <= 200; k++) { const z = -3.04 + (zEnd + 3.04) * (k / 200); line.push([x0 + shift(z), z]); }
  const len = [0]; for (let k = 1; k < line.length; k++) len.push(len[k - 1] + Math.hypot((line[k][0] - line[k - 1][0]) * sx, (line[k][1] - line[k - 1][1]) * sz));
  const total = len[len.length - 1], H = (shelf - WORLD.floor) * sy, nu = Math.round(total / 0.27), nv = Math.round(H / 0.3), cols = nu + 1, rows = nv + 5;
  const along = (d: number): [number, number] => { let k = 1; while (k < len.length - 1 && len[k] < d) k++; const f = (d - len[k - 1]) / Math.max(1e-6, len[k] - len[k - 1]); return [line[k - 1][0] + (line[k][0] - line[k - 1][0]) * f, line[k - 1][1] + (line[k][1] - line[k - 1][1]) * f]; };
  const P = new Float32Array(cols * rows * 3), D = new Float32Array(cols * rows), C = new Float32Array(cols * rows * 3), idx: number[] = [];
  for (let u = 0; u < cols; u++) {
    const d = total * u / nu, [bx, bz] = along(d), a = along(Math.max(0, d - 1.4)), b = along(Math.min(total, d + 1.4));
    // 바깥(물 쪽) — 모퉁이에서 앞뒤 1.4칸의 방향으로 둥글게 돈다
    let tx = (b[0] - a[0]) * sx, tz = (b[1] - a[1]) * sz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const ox = -tz, oz = tx, foot = Math.min(shelf - 1, ground(Math.min(4.95, bx - 0.02), clamp(bz, -3, 3)));
    for (let v = 0; v < rows; v++) {
      const k = v * cols + u, t = Math.min(1, v / nv), y = foot - 0.12 + (shelf - foot + 0.12) * t;
      // 둑의 S 자 곡선을 거꾸로 — 이 높이에서 모래가 있는 자리
      const s = clamp((y - foot) / (shelf - foot), 0, 1), e = 0.5 - Math.sin(Math.asin(1 - 2 * s) / 3);
      const wx = (bx + bank * e) * sx, wy = (y - WORLD.floor) * sy, wz = bz * sz;
      const q = fbm(wx * 0.21, wy * 0.21, wz * 0.21, 3, 3) - 0.5, jx = wx + q * 2.4, jy = wy + q * 1.6, jz = wz - q * 2.2;
      const [a1, a2] = cells(jx * 0.27, jy * 0.31, jz * 0.27, 11), [b1, b2] = cells(jx * 0.72, jy * 0.8, jz * 0.72, 31);
      const big = Math.max(0, 1 - a1 * a1 * 1.5), small = Math.max(0, 1 - b1 * b1 * 1.5), gap = clamp((a2 - a1) * 3.2, 0, 1), gap2 = clamp((b2 - b1) * 4, 0, 1);
      const layer = (wy * 0.24 + wx * 0.03 + q * 1.5) % 1, f = layer < 0 ? layer + 1 : layer, ledge = clamp(f / 0.14, 0, 1) * (1 - f);
      const rough = fbm(wx * 1.1, wy * 1.1, wz * 1.1, 51, 4) - 0.5;
      const n = big * 0.62 * (0.55 + 0.45 * gap) + small * 0.24 * (0.6 + 0.4 * gap2) + ledge * 0.34 + rough * 0.42 - 0.42;
      let out = Math.max(0.1, baseOut(t) + ampOut(t) * n * 1.25);
      // 턱 위 네 줄 — 모래 속으로 접어 넣어 윗면이 열려 보이지 않게. 가장자리는 모래보다 조금 솟아 물결이 부서진다
      let dim = 1; if (cave) {
        const side = (bx * sx - cave.x) * tx + (bz * sz - cave.z) * tz, up = (wy - cave.y) / cave.rh, e = Math.hypot(side / cave.rw, up * (up < 0 ? 1.25 : 1)) + q * 0.3 + (big - 0.5) * 0.1, S3 = (p: number, r: number) => { const w = clamp((e - p) / (r - p), 0, 1); return w * w * (3 - 2 * w); };
        const inside = 1 - S3(0.8, 1.02), lip = Math.exp(-(((e - 1.17) / 0.2) ** 2)) * (up > 0 ? 1.45 : 0.75); out = Math.max(0.1, (out + lip * 1.25) * (1 - inside) + 0.1 * inside); dim = 1 - 0.86 * (1 - S3(0.86, 1.14));
      }
      const over = Math.max(0, v - nv); let lift = 0, inn = 0;
      if (over) { out *= [1, 0.82, 0.45, 0.1, 0][over]; inn = [0, 0, 0.12, 0.5, 1.1][over]; lift = [0, 0.1, 0.12, -0.02, -0.3][over] * (0.6 + big); }
      // 유리 밖으로 나간 몫은 유리에 붙인다 — 바위를 유리가 자른 면이 된다
      P[k * 3] = Math.min(4.985, (wx + ox * (out - inn)) / sx); P[k * 3 + 1] = y + lift / sy; P[k * 3 + 2] = clamp((wz + oz * (out - inn)) / sz, -3.05, 2.975);
      D[k] = out; C[k * 3] = dim * (0.55 + 0.45 * Math.min(gap, 0.35 + 0.65 * gap2 + 0.2)); C[k * 3 + 1] = clamp(0.5 + q * 1.6, 0, 1); C[k * 3 + 2] = fbm(wx * 0.5 + 7, wy * 0.5, wz * 0.5, 71, 3);
      if (u < nu && v < rows - 1) idx.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols);
    }
  }
  // 둘레보다 들어간 자리는 빛이 덜 든다
  for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
    const k = v * cols + u; let s = 0, n = 0;
    for (let j = -4; j <= 4; j += 2) for (let i = -4; i <= 4; i += 2) { const a = u + i, b = v + j; if (a < 0 || b < 0 || a >= cols || b > nv) continue; s += D[b * cols + a]; n++; }
    const ao = clamp(0.86 + (D[k] - (n ? s / n : D[k])) * 0.95, 0.3, 1.18);
    C[k * 3] = clamp(C[k * 3] * ao, cave ? 0.05 : 0.16, 1.15);
  }
  const g = new T.BufferGeometry();
  // 법선은 늘린 크기에서 잰다 — 셰이더의 법선 행렬이 늘림의 역을 곱하므로 root 좌표의 법선으로 되돌려 담는다
  const W = P.slice(); for (let k = 0; k < W.length; k += 3) { W[k] *= sx; W[k + 1] *= sy; W[k + 2] *= sz; }
  g.setAttribute("position", new T.BufferAttribute(W, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = (g.attributes.normal.array as Float32Array).slice();
  for (let k = 0; k < N.length; k += 3) {
    const x = N[k] * sx, y = N[k + 1] * sy, z = N[k + 2] * sz, l = Math.hypot(x, y, z);
    if (l > 1e-6) { N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l; } else { N[k] = -1; N[k + 1] = 0; N[k + 2] = 0; }
  }
  g.dispose();
  return { p: P, n: N, c: C, i: idx };
}

/** 먼 바다의 바위(2026-12-30) — 해변 암초와 같은 돌결의 바윗덩이를 한 그물로 굽는다. x · y · z 는 밑동 가운데(root 안), w · h · d 는 월드 칸(폭 · 높이 · 앞뒤 반지름).
 *  덩이마다 자리에서 잰 잡음으로 깎아 같은 모양이 없다. 물고기 길 밖(뒤쪽 바다)에만 놓는다 — 부르는 쪽(habitat)이 자리를 정한다 */
export type RidgeRock = { x: number; y: number; z: number; w: number; h: number; d: number };
export function ridgeGeometry(rocks: readonly RidgeRock[], scale: readonly [number, number, number]): T.BufferGeometry {
  const key = "ridge:" + [...scale, ...rocks.flatMap((r) => [r.x, r.y, r.z, r.w, r.h, r.d])].map((v) => v.toFixed(2)).join();
  let m = cache.get(key);
  if (!m) {
    const [sx, sy, sz] = scale, W: number[] = [], C: number[] = [], idx: number[] = [], seams: [number, number][] = [], tall = Math.max(...rocks.map((r) => r.h));
    for (const r of rocks) {
      // 큰 바위만 촘촘하게 — 작은 것 · 먼 것은 물빛에 잠겨 윤곽만 보인다
      const big = r.h > tall * 0.5, NU = big ? 46 : 28, NV = big ? 20 : 10, base = W.length / 3, X = r.x * sx, Y = r.y * sy, Z = r.z * sz, f = 1.9 / Math.min(r.w, r.h);
      for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) {
        // 옆은 가파르고 위는 평평한 덩어리 — 반구로 두면 감자처럼 보인다. 꼭대기 높이는 자리마다 달라 봉우리가 갈라진다
        const t = v / NV, a = u === NU ? 0 : u / NU * Math.PI * 2, e = t * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), ring = Math.cos(e) ** 0.55 * (1 + 0.3 * (1 - t) ** 2), side = Math.cos(e);
        const lx = ca * ring * r.w, lz = sa * ring * r.d, peak = 0.62 + 0.76 * fbm((X + lx) * f * 0.55 + 9, 0, (Z + lz) * f * 0.55, 91, 2);
        const px = X + lx, py = Y + Math.sin(e) ** 0.8 * r.h * peak, pz = Z + lz;
        const q = fbm(px * f * 0.5, py * f * 0.5, pz * f * 0.5, 5, 2) - 0.5, [c1, c2] = cells(px * f * 0.9 + q * 1.4, py * f * 1.05, pz * f * 0.9 - q * 1.4, 23), rough = fbm(px * f * 2.6, py * f * 2.6, pz * f * 2.6, 57, 3) - 0.5;
        // 층마다 튀어나온 턱(해변 암초와 같은 식) + 갈라진 덩이 + 잔 굴곡
        const layer = py * f * 0.85 + px * f * 0.12 + q * 1.3, fl = layer - Math.floor(layer), ledge = clamp(fl / 0.16, 0, 1) * (1 - fl), gap = clamp((c2 - c1) * 3.4, 0, 1);
        const n = Math.max(0, 1 - c1 * c1 * 1.5) * (0.4 + 0.6 * gap) * 0.62 + ledge * 0.5 + rough * 0.6 + q * 0.5 - 0.5, k = n * 0.62 / f;
        W.push(px + ca * side * k, py + (1 - side) * k * 0.5, pz + sa * side * k); C.push(clamp(0.3 + 0.55 * gap + ledge * 0.35 + rough * 0.6, 0.18, 1.12), clamp(0.5 + q * 1.6, 0, 1), clamp(0.5 + q + rough * 0.6, 0, 1));
        if (v < NV && u < NU) { const i = base + v * (NU + 1) + u; idx.push(i, i + NU + 1, i + 1, i + 1, i + NU + 1, i + NU + 2); }
      }
      for (let v = 0; v <= NV; v++) seams.push([(base + v * (NU + 1)) * 3, (base + v * (NU + 1) + NU) * 3]);
    }
    const g = new T.BufferGeometry(), p = new Float32Array(W); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    const N = (g.attributes.normal.array as Float32Array).slice(); g.dispose();
    // 이음매(u = 0 · NU)의 법선을 맞춘다 — 안 맞추면 바위마다 세로 금이 선다
    for (const [a, b] of seams) for (let c = 0; c < 3; c++) N[a + c] = N[b + c] = (N[a + c] + N[b + c]) / 2;
    for (let k = 0; k < p.length; k += 3) { const x = N[k] * sx, y = N[k + 1] * sy, z = N[k + 2] * sz, l = Math.hypot(x, y, z) || 1; N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l; p[k] /= sx; p[k + 1] /= sy; p[k + 2] /= sz; }
    m = { p, n: N, c: new Float32Array(C), i: idx }; cache.set(key, m);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(m.p, 3)); g.setAttribute("normal", new T.BufferAttribute(m.n, 3)); g.setAttribute("color", new T.BufferAttribute(m.c, 3)); g.setIndex(m.i);
  return g;
}

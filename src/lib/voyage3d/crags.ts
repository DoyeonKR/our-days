/* 벼랑 — 낚시 자리에서 화면 절반을 채우는 바위벽(2026-12-30).
   땅(voyage.placeHeight)은 60도쯤 되는 매끈한 비탈이라 바위 사진을 붙여도 벽지로 보였다. 그 비탈 위에 층층이 턱이 지고 갈라진 벽을 한 겹 새겨 덮는다.
   땅 높이는 건드리지 않는다 — 배가 부딪히는 곳 · 물결 · 나무 자리가 예전 그대로이고, 두 폰이 같은 벽을 본다(자리로만 정한 결, 난수 없음).
   물가 가까이는 조금만 내민다: 배는 이 벽을 모른다. */
import * as T from "three";
import { noise2, placeHeight, type Biome, type Place } from "../voyage.ts";

type Rock = {
  /** 한 층의 두께(m) · 층이 기운 만큼 */ bed: number; dip: number;
  /** 턱의 몫 — 1 이면 층마다 곧게 서고 위가 평평하다 */ step: number;
  /** 세로로 불거진 바위 기둥 — 내민 폭 · 간격(m) */ rib: number; ribAt: number;
  /** 층마다 들고 나는 폭 */ out: number;
  /** 덩어리 — 폭(m) · 들고 나는 폭 */ block: number; chip: number;
  /** 세로로 갈라진 틈 — 간격(m) · 깊이 */ crack: number; deep: number;
  /** 주상절리 — 기둥 하나의 폭(m). 0 이면 없다 */ column: number;
  /** 가로로 이만큼마다 점을 찍는다(m) */ du: number;
  /** 섬 가운데로 얼마나 들어간 곳까지 벽인가(물가 0 → 가운데 1) */ into: number;
};
const ROCK: Partial<Record<Biome, Rock>> = {
  cliff: { bed: 5.2, dip: 3.4, step: 0.9, rib: 4.6, ribAt: 15, out: 2.2, block: 3.1, chip: 1.5, crack: 11, deep: 2.4, column: 0, du: 0.95, into: 0.24 },
  gorge: { bed: 3.6, dip: 2.2, step: 0.92, rib: 3.6, ribAt: 13, out: 2.4, block: 3.6, chip: 1.1, crack: 9, deep: 1.8, column: 0, du: 0.95, into: 0.24 },
  reef: { bed: 4.4, dip: 2.6, step: 0.9, rib: 3.8, ribAt: 12, out: 2, block: 2.7, chip: 1.4, crack: 8, deep: 2, column: 0, du: 0.85, into: 0.24 },
  basalt: { bed: 7.5, dip: 2.4, step: 0.96, rib: 3, ribAt: 19, out: 1.6, block: 0, chip: 2.6, crack: 0, deep: 1.1, column: 2.3, du: 0.52, into: 0.2 },
  ice: { bed: 9, dip: 5, step: 0.85, rib: 4.2, ribAt: 17, out: 2.2, block: 6.2, chip: 3, crack: 13, deep: 4.4, column: 0, du: 1.1, into: 0.085 },
  /* 용궁사(2026-12-31) — 절벽이 아니라 파도에 깎인 낮고 검은 갯바위가 층층이 올라간다. 이 섬만 빠져 있어 갈색 비탈에 사진을 붙인 판으로 보였다 */
  temple: { bed: 3.1, dip: 1.8, step: 0.88, rib: 4.2, ribAt: 12, out: 2.3, block: 4.2, chip: 1.6, crack: 9.5, deep: 2.2, column: 0, du: 1.05, into: 0.2 },
  abyss: { bed: 4.8, dip: 6, step: 0.8, rib: 4.4, ribAt: 9.5, out: 1.6, block: 2.4, chip: 1.7, crack: 7, deep: 2.4, column: 0, du: 0.8, into: 0.3 },
};
/** 곳마다 제 바위(2026-12-30) — 단양 · 화천 · 문섬 · 울릉도가 같은 회갈색 층으로 보였다. 문섬 = 주상절리, 단양 = 얇게 켜켜이 쌓인 석회암, 화천 = 큰 덩어리 화강암. 울릉도는 cliff 그대로 */
const OWN: Record<string, Rock> = {
  reef: { bed: 9, dip: 1.6, step: 0.96, rib: 2.6, ribAt: 17, out: 1.4, block: 0, chip: 2.4, crack: 0, deep: 1.1, column: 2.2, du: 0.52, into: 0.22 },
  sanriver: { bed: 2.1, dip: 1.2, step: 0.95, rib: 4.4, ribAt: 16, out: 1.7, block: 5.2, chip: 0.6, crack: 15, deep: 2.6, column: 0, du: 0.95, into: 0.24 },
  hwacheon: { bed: 7.4, dip: 4.2, step: 0.8, rib: 4.2, ribAt: 14, out: 2.6, block: 5.6, chip: 2, crack: 12, deep: 2.6, column: 0, du: 0.95, into: 0.24 },
};
export const hasCrag = (b: Biome) => !!ROCK[b];

/** 벽의 색 — 섬 땅 색(SKIN)을 그대로 받는다. moss 는 턱 위에 앉은 풀 · 이끼 · 눈 */
export type CragSkin = { rock: T.Color; dark: T.Color; moss: T.Color; deep: T.Color; top: T.Color; mossy: number };
/** 턱 위의 자리 — 덤불 · 수정을 세운다(섬 안 좌표). out = 벽 바깥쪽 각도, room = 턱의 깊이(m) */
export type Ledge = { x: number; y: number; z: number; out: number; room: number };

/** a → b 로 매끈하게(b < a 여도 된다) */
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 능선 모양 잡음 — 가운데가 뾰족하다 */
const ridged = (x: number, y: number, s: number) => 1 - Math.abs(noise2(x, y, s) * 2 - 1);
/** 벽이 서는 폭(낚시 쪽에서 좌우로, rad) · 끝에서 땅으로 스며드는 폭 */
const SPAN = 1.12, FADE = 0.26;
/** 한 층을 이루는 다섯 줄 — 밑동(패임) · 몸 · 몸 · 처마 밑 · 처마 */
const ROWS = [0, 0.14, 0.52, 0.88, 1] as const;

export function cragWall(p: Place, fine: boolean, skin: CragSkin): { geo: T.BufferGeometry; ledges: Ledge[]; sink: (a: number, r: number) => number } | null {
  const k = OWN[p.key] ?? ROCK[p.biome]; if (!k) return null;
  const H = (a: number, r: number) => placeHeight(p, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
  // 각도마다 비탈의 옆모습을 잰다 — 높이로 반지름을 되짚는다
  const LOW = -3.2, mid = p.r * 0.72, cols = Math.max(24, Math.round((SPAN * 2 * mid) / (k.du * (fine ? 1 : 1.7)))), foot = new Float32Array(cols + 1);
  const prof: { r: Float32Array; y: Float32Array; n: number; top: number }[] = [];
  for (let c = 0; c <= cols; c++) {
    const a = p.face - SPAN + (c / cols) * SPAN * 2; let r = p.r * 1.36; while (r > p.r * 0.2 && H(a, r) < LOW) r -= 0.5; let rim = r; while (rim > p.r * 0.2 && H(a, rim) < 0) rim -= 0.5; foot[c] = rim;
    const inner = rim * (1 - k.into), n = Math.ceil((r - inner) / 0.3) + 1, R = new Float32Array(n), Y = new Float32Array(n); let hi = -99;
    for (let i = 0; i < n; i++) { const d = r - ((r - inner) * i) / (n - 1); hi = Math.max(hi + 0.002, H(a, d)); R[i] = d; Y[i] = hi; }
    prof.push({ r: R, y: Y, n, top: hi });
  }
  const at = (c: number, y: number) => { const q = prof[c]; if (y <= q.y[0]) return q.r[0]; let lo = 0, hi = q.n - 1; if (y >= q.y[hi]) return q.r[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (q.y[m] <= y) lo = m; else hi = m; } return mix(q.r[lo], q.r[hi], (y - q.y[lo]) / (q.y[hi] - q.y[lo])); };
  let most = 0; for (const q of prof) most = Math.max(most, q.top);
  const beds = Math.ceil((most - LOW + k.dip) / k.bed) + 1, rows = beds * ROWS.length, W = cols + 1, S = p.seed;
  const pos = new Float32Array(W * rows * 3), rel = new Float32Array(W * rows), shut = new Float32Array(W * rows);
  /** 층 사이의 높이 — 층이 물결처럼 기울고 두께가 조금씩 다르다 */
  const seam = (i: number, u: number, slip: number, top: number) => LOW - 0.6 + i * k.bed + (noise2(i * 3.7, 2.5, S + 11) - 0.5) * k.bed * 0.5 + (noise2(u / 34, i * 0.13, S + 12) - 0.5) * k.dip * 2 + (noise2(u / 7, i * 1.9, S + 13) - 0.5) * k.bed * 0.22 + (noise2(slip * 1.9, i * 2.2, S + 14) - 0.5) * k.bed * 0.85 * (k.column ? 1 : sm(0, k.bed * 1.8, top - LOW - i * k.bed)); /* 꼭대기에서는 어긋나지 않는다 — 접힌 종이처럼 보였다 */
  const ledges: Ledge[] = [], topped = new Float32Array(W * rows), sv = new Float32Array(beds + 1);
  for (let c = 0; c <= cols; c++) {
    const a = p.face - SPAN + (c / cols) * SPAN * 2, u = (a + 7) * mid, q = prof[c], end = sm(0, FADE, SPAN - Math.abs(a - p.face)), ca = Math.cos(a), sa = Math.sin(a);
    const pillar = k.column ? Math.floor(u / k.column + noise2(u / 9, 3.3, S + 21) * 0.8) : 0, inP = k.column ? (u / k.column + noise2(u / 9, 3.3, S + 21) * 0.8) - pillar : 0;
    /* 층이 덩어리마다 어긋난다(단층) — 줄이 끝까지 이어지면 벽돌담으로 보인다. 주상절리는 기둥마다 키가 다르다 */
    for (let i = 0; i <= beds; i++) sv[i] = Math.max(i ? sv[i - 1] + k.bed * 0.3 : -99, seam(i, u, k.column ? pillar : Math.floor(u / (k.block * 2.7) + i * 0.43 + noise2(u / 13, i, S + 15) * 0.6), q.top));
    for (let i = 0; i < beds; i++) {
      const lo = sv[i], hi = sv[i + 1], bench0 = k.step * mix(k.column ? 0.8 : 0.3, 1, sm(0.3, 0.55, noise2(u / 15, i * 6.1, S + 16))), bi = Math.floor(k.block ? u / k.block + i * 0.37 + noise2(i * 2.3, 9.1, S + 31) : 0);
      const cell = k.column ? noise2(pillar * 1.31, i * 2.7, S + 41) : noise2(bi * 1.73, i * 4.1, S + 41);
      const face = (noise2(u / 10, i * 5.3, S + 51) - 0.35) * k.out + (cell - 0.35) * k.chip, slant = k.block ? ((u / k.block + i * 0.37) % 1 - 0.5) * (noise2(bi * 2.9, i, S + 61) - 0.5) * k.chip * 1.5 : 0;
      const cr = k.crack ? (() => { const w = u / k.crack + (noise2(lo / 9, 1.2, S + 71) - 0.5) * 0.5, n = Math.floor(w), off = 0.3 + 0.4 * noise2(n * 3.1, 7.7, S + 72); return Math.max(0, 1 - Math.abs(w - n - off) * k.crack / 0.95); })() : k.column ? Math.max(0, Math.abs(inP - 0.5) * 2 - 0.62) / 0.38 : 0;
      for (let s = 0; s < ROWS.length; s++) {
        const j = (i * ROWS.length + s) * W + c, f = ROWS[s]; let y = lo + (hi - lo) * f; const cut = sm(0, 3.2, q.top - y); y = Math.min(y, q.top);
        const slope = at(c, y), bench = at(c, Math.min(lo, q.top)), rib = ridged(u / k.ribAt, y / 60, S + 81) ** 2 * k.rib * (0.55 + 0.45 * noise2(u / 40, 4.4, S + 82));
        let d = mix(slope, bench, bench0) - slope + rib + face + slant + (s === 0 ? -0.55 : s === 3 ? 0.35 : s === 4 ? 0.15 : 0) - cr * k.deep;
        if (k.column) d += Math.cos((inP - 0.5) * Math.PI) * 0.5;
        d = Math.max(0.55, d + 0.9); d = Math.min(d, y < 1.8 ? 1.75 : mix(1.75, 8.5, sm(1.8, 9, y))); /* 물가는 조금만 — 배는 이 벽을 모른다 */
        const w = Math.min(end, cut); d = mix(-1.1, d, w);
        pos[j * 3] = ca * (slope + d); pos[j * 3 + 1] = y - (1 - w) * 0.5; pos[j * 3 + 2] = sa * (slope + d); rel[j] = d; shut[j] = cr * w; topped[j] = 1 - cut;
        if (s === 4 && w > 0.95 && y > 4.5 && y < q.top - 4 && c % 3 === 0) { const back = at(c, Math.min(hi, q.top)) + 0.9, room = slope + d - back; if (room > 1.3) ledges.push({ x: ca * (back + room * 0.45), y, z: sa * (back + room * 0.45), out: a, room }); }
      }
    }
  }
  // 색 — 틈과 패인 곳은 어둡고 불거진 모서리는 밝다. 이 명암이 해가 어디 있든 벽을 입체로 보이게 한다
  const col = new Float32Array(W * rows * 3), v = new T.Color(), g = new T.Color();
  for (let r = 0; r < rows; r++) for (let c = 0; c < W; c++) {
    const j = r * W + c, s = r % ROWS.length, y = pos[j * 3 + 1], u = (p.face - SPAN + (c / cols) * SPAN * 2 + 7) * mid; let sum = 0, n = 0;
    for (let e = -4; e <= 4; e += 2) { const t = c + e; if (t >= 0 && t < W) { sum += rel[r * W + t]; n++; } }
    const hollow = rel[j] - sum / n, i = (r - s) / ROWS.length, tone = noise2(u / 12, y / 7, S + 91) * 0.7 + noise2(i * 7.1, 1.1, S + 92) * 0.6 - 0.08;
    v.copy(skin.dark).lerp(skin.rock, Math.max(0, Math.min(1, tone + 0.18 * hollow))).lerp(skin.deep, Math.min(1, shut[j] * 0.85));
    if (s >= 3 && y > 2.2) { const m = sm(0.36, 0.66, noise2(u / 6.5, i * 3.3, S + 93)) * (s === 4 ? 1 : 0.35) * skin.mossy; v.lerp(g.copy(skin.moss), m); }
    const shade = (s === 0 ? 0.5 : s === 1 ? 0.78 : s === 3 ? 1.06 : s === 4 ? 1.16 : 1) * Math.max(0.5, Math.min(1.3, 1 + hollow * 0.17)); v.multiplyScalar(shade); if (y < 1.1) v.multiplyScalar(0.74);
    /* 꼭대기는 섬 풀밭 색으로 넘어간다 — 바위 색으로 남으면 구겨진 종이처럼 보였다 */ if (topped[j] > 0.02) v.lerp(g.copy(skin.top), Math.min(1, topped[j] * 1.4));
    v.toArray(col, j * 3);
  }
  const idx: number[] = []; for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) { const a = r * W + c, b = a + 1, d = a + W, e = d + 1; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[d * 3 + 1], pos[e * 3 + 1]) < -2.4) continue; /* 꼭대기에 눌려 납작해진 줄은 뺀다 */ if (Math.abs(pos[a * 3 + 1] - pos[d * 3 + 1]) + Math.abs(rel[a] - rel[d]) + Math.abs(pos[b * 3 + 1] - pos[e * 3 + 1]) + Math.abs(rel[b] - rel[e]) < 0.02) continue; if ((r + c) % 2) idx.push(a, d, b, b, d, e); else idx.push(a, e, b, a, d, e); }
  const soft = new T.BufferGeometry(); soft.setAttribute("position", new T.BufferAttribute(pos, 3)); soft.setAttribute("color", new T.BufferAttribute(col, 3)); soft.setIndex(idx); soft.computeVertexNormals();
  /** 벽 밑의 땅 그림을 얼마나 가라앉힐지(m) — 땅은 성긴 그물이라 그대로 두면 물가 · 턱 사이로 비집고 나온다. 그림만이고 땅 높이(placeHeight)는 그대로다 */
  const sink = (a: number, r: number) => { let da = a - p.face; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) >= SPAN) return 0; const c = Math.round(((da + SPAN) / (SPAN * 2)) * cols), rim = foot[c], q = prof[c]; return 2.6 * sm(0, FADE, SPAN - Math.abs(da)) * sm(rim + 5, rim + 1, r) * sm(q.r[q.n - 1] + 0.5, q.r[q.n - 1] + 5, r); };
  return { geo: soft, ledges, sink };
}

/** 수정 한 무더기 — 여섯 모 기둥에 뾰족한 끝, 밑동은 바위 속에 묻는다. 면마다 밝기가 달라 종이 고깔로 보이지 않는다.
 *  (x, y, z) = 밑동 자리, out = 기대는 쪽 각도, lay = 눕는 정도(0 곧게 ~ 1 벽에서 옆으로) */
export function crystal(size: number, count: number, out: number, lay: number, seed: number, hue: T.Color, tip: T.Color): T.BufferGeometry {
  const P: number[] = [], C: number[] = [], M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), dir = new T.Vector3(), a = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < count; i++) {
    const f = i ? 0.38 + 0.42 * noise2(i * 3.3, seed * 1.7, 5) : 1, h = size * f, r = size * (0.13 + 0.05 * noise2(i, seed, 6)) * (0.55 + 0.45 * f), turn = i ? (i / Math.max(1, count - 1)) * Math.PI * 2 + noise2(i, seed, 7) * 1.4 : 0, fan = i ? 0.42 + 0.35 * noise2(seed, i, 8) : 0.08;
    dir.set(Math.cos(out) * lay + Math.cos(turn) * fan, 1 - lay * 0.55, Math.sin(out) * lay + Math.sin(turn) * fan).normalize(); Q.setFromUnitVectors(UP, dir); M.makeRotationFromQuaternion(Q);
    const ring = (y: number, w: number, e: number) => a.set(Math.cos((e / 6) * Math.PI * 2 + i) * r * w, y, Math.sin((e / 6) * Math.PI * 2 + i) * r * w).add(DROP.set(Math.cos(turn) * (i ? size * 0.1 : 0), 0, Math.sin(turn) * (i ? size * 0.1 : 0))).applyMatrix4(M).toArray();
    const put = (q: number[], t: number, lit: number) => { P.push(...q); c.copy(hue).multiplyScalar(0.3).lerp(hue, Math.min(1, t * 1.7)).lerp(tip, Math.max(0, t - 0.55) * 1.5).multiplyScalar(lit); C.push(c.r, c.g, c.b); };
    const sink = -size * 0.34, neck = h * 0.72, end = a.set(Math.cos(i) * r * 0.18, h, Math.sin(i) * r * 0.18).add(DROP.set(Math.cos(turn) * (i ? size * 0.1 : 0), 0, Math.sin(turn) * (i ? size * 0.1 : 0))).applyMatrix4(M).toArray();
    for (let e = 0; e < 6; e++) { const lit = [1.18, 0.6, 0.92, 0.5, 1.02, 0.7][e], b0 = ring(sink, 0.86, e), b1 = ring(sink, 0.86, e + 1), t0 = ring(neck, 1, e), t1 = ring(neck, 1, e + 1);
      put(b0, 0, lit); put(t0, 0.62, lit); put(b1, 0, lit); put(b1, 0, lit); put(t0, 0.62, lit); put(t1, 0.62, lit); put(t0, 0.62, lit * 1.15); put(end, 1, lit * 1.25); put(t1, 0.62, lit * 1.15); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
const DROP = new T.Vector3();

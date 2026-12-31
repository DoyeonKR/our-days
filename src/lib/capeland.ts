/** 폴스만(남아프리카 케이프타운)의 땅 모양 [사용자: "지역도 실제 지역과 가장 유사하도록"] — import 없음(voyage 가 부른다, 순환 없이).
 *  실제 자리 순서를 지킨다: 폴스만에서 서쪽을 보면 오른쪽(북)이 테이블마운틴 · 뮤젠버그, 왼쪽(남)이 볼더스 · 케이프포인트다.
 *  u = 낚시 자리 쪽(+), v = 배에서 섬을 볼 때 오른쪽(+). 높이는 1085m → 65m, 꼭대기 가로는 3km → 150m — 낚시 자리에서 평평한 윗선이 한 화면에 들어오는 크기다. */
type Noise = { fbm: (x: number, y: number, seed: number, oct?: number) => number; noise2: (x: number, y: number, seed: number) => number };
/** 탁자산 · 데블스피크 · 라이언스헤드 · 물개섬 · 케이프포인트 등줄기 */
export const CAPE = {
  table: { u: -86, v: 4, hu: 25, hv: 74, round: 17, top: 65, foot: 27 },
  devil: { u: -70, v: 117, r: 44, top: 59, foot: 17 },
  lion: { u: -84, v: -108, r: 30, top: 41, foot: 15 },
  seal: { u: 158, v: 82, hu: 7, hv: 24, top: 3.6 },
  /** [u, v, 높이, 반폭] */
  head: [[14, -112, 13, 18], [40, -122, 19, 15], [62, -130, 27, 13], [77, -136, 19, 11], [90, -141, 22, 9.5], [103, -146, 9, 6]] as readonly (readonly [number, number, number, number])[],
} as const;
export const capeUV = (face: number, dx: number, dz: number): [number, number] => { const c = Math.cos(face), s = Math.sin(face); return [dx * c + dz * s, dx * s - dz * c]; };
export const capeXZ = (face: number, u: number, v: number): [number, number] => { const c = Math.cos(face), s = Math.sin(face); return [u * c + v * s, u * s - v * c]; };
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 탁자산 테두리까지의 거리(안쪽이 음수) */
export const tableDist = (u: number, v: number) => { const t = CAPE.table, a = Math.abs(u - t.u) - t.hu + t.round, b = Math.abs(v - t.v) - t.hv + t.round; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - t.round; };
/** 등줄기에서 가장 가까운 곳 — [거리, 높이, 반폭, 등줄기를 따라간 몫 0~1] */
export function headAt(u: number, v: number): [number, number, number, number] {
  let best = 1e9, top = 0, half = 1, at = 0; const L = CAPE.head;
  for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], du = b[0] - a[0], dv = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv))), d = Math.hypot(u - a[0] - du * t, v - a[1] - dv * t); if (d < best) { best = d; top = a[2] + (b[2] - a[2]) * t; half = a[3] + (b[3] - a[3]) * t; at = (i + t) / (L.length - 1); } }
  return [best, top, half, at];
}
/** 큰 땅의 물가(바깥이 1 넘음) — 앞은 완만한 모래 만, 뒤는 대서양 쪽 비탈 */
const coast = (u: number, v: number, N: Noise, seed: number) => {
  const a = Math.atan2(v / 160, u / 122), n = N.fbm(Math.cos(a) * 2.1 + 9, Math.sin(a) * 2.1 + 4, seed) - 0.5, cove = -0.075 * Math.exp(-(((v + 28) / 13) ** 2)) * (u > 0 ? 1 : 0) + 0.05 * Math.exp(-(((v + 8) / 8) ** 2)) * (u > 0 ? 1 : 0);
  return Math.hypot(u / 122, v / 160) / (1 + n * 0.17 + cove);
};
/** 땅 높이(물 = 0) — 벽(voyage3d/cape)이 덮는 자리는 그 안쪽에서만 솟아 밖으로 비집고 나오지 않는다 */
export function capeHeight(face: number, dx: number, dz: number, deep: number, N: Noise, seed: number): number {
  const [u, v] = capeUV(face, dx, dz), t = coast(u, v, N, seed), d = Math.hypot(u, v), inland = Math.max(0, d / Math.max(t, 0.01) - d);
  let h = t >= 1 ? -0.15 + (deep + 0.15) * sm(0, 0.46, t - 1) ** 1.3 : 0;
  if (t < 1) {
    h = 0.12 + Math.min(inland, 24) * 0.082 + sm(20, 50, inland) * (4.6 + 3.4 * (N.fbm(dx / 21, dz / 21, seed + 3) - 0.3));
    const sd = tableDist(u, v), gully = 0.74 + 0.52 * N.fbm(u / 24, v / 9, seed + 11), T = CAPE.table;
    // 너덜 비탈 — 벼랑 밑까지 치솟는 아래 몫. 골짜기와 등성이가 물가 쪽으로 뻗는다
    h += sm(96, -1, sd) ** 1.7 * (T.foot - 5) * gully;
    for (const k of [CAPE.devil, CAPE.lion]) { const q = Math.hypot(u - k.u, v - k.v) / k.r; if (q < 1.75) h = Math.max(h, h + (k.foot + 3 - h) * sm(1.75, 0.72, q) * (0.8 + 0.4 * N.fbm(dx / 13, dz / 13, seed + 21))); }
    if (sd < -6.5) h += (T.top + (N.fbm(dx / 17, dz / 17, seed + 31) - 0.5) * 2.2 - h) * sm(-6.5, -10.5, sd);
  }
  const [hd, top, half] = headAt(u, v);
  if (hd < half * 2.4) { const q = hd / half, k = q < 0.62 ? top * (1 - 0.1 * q) - 1.2 : q < 1 ? (top * 0.94 - 1.2) * (1 - sm(0.62, 1, q)) - 0.6 : -0.6 + (deep + 0.6) * sm(1, 2.4, q); h = Math.max(h, k); }
  const S = CAPE.seal, q = Math.hypot((u - S.u) / S.hu, (v - S.v) / S.hv);
  if (q < 2.6) h = Math.max(h, q < 1 ? (S.top - 0.4) * (1 - q * q) ** 0.6 - 0.2 : -0.2 + (deep + 0.2) * sm(1, 2.6, q));
  return h;
}

/** 수달의 나뭇가지 집(2026-12-28) [사용자: "수달같은 경우 나무 물고와서 집을 짓는다거나"] — 자리 · 오가는 길 · 쌓인 가지 수. 순수(three 없음).
 *  수달은 1분 반쯤에 한 번(누르면 바로) 길을 멈추고, 물에 떠내려온 가지까지 헤엄쳐 가서 물고, 집까지 물고 와 물 쪽에서 밀어 넣고, 제 길로 돌아온다.
 *  집의 크기는 수달이 자란 시간(totalH — 저장돼 있어 두 폰이 같다)으로만 정한다. 새 저장 칸이 없다. 오가는 길은 개체 번호 · 물고기 시계만의 함수다. */

export type LodgeSite = { /** 집 가운데(물에 닿는 높이) */ x: number; y: number; z: number; /** 드나드는 문이 난 쪽(수평 단위 벡터) */ dx: number; dz: number; /** 다 지은 집의 반지름 */ r: number; /** 모래톱 위(true) · 물에 뜬 뗏목 위(false) */ beach: boolean };
export type Tank = { wide: number; deep: number; surface: number; beach: boolean; ground: (x: number, z: number) => number; /** 이미 놓인 장식 · 바위 */ taken?: readonly { x: number; z: number; r: number }[] };

const S = (x: number) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
const Q = (x: number) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * t * (t * (t * 6 - 15) + 10); };
const rnd = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

/** 집 자리 — 모래사장이 있으면 뒤쪽 물가(모래가 수면과 만나는 곳), 없으면 뒤쪽 오른쪽 구석 수면. 장식이 있으면 앞뒤로 비켜 고른다 */
export function lodgeSite(t: Tank, r: number): LodgeSite {
  const mx = 5 * t.wide, n = Math.hypot(1, 0.62), dx = -1 / n, dz = 0.62 / n;
  const clear = (x: number, z: number) => Math.min(9, ...(t.taken ?? []).map((o) => Math.hypot(o.x - x, o.z - z) - o.r - r));
  let best: LodgeSite | null = null, score = -Infinity;
  for (const f of t.beach ? [0.62, 0.42, 0.78, 0.22] : [0.6, 0.35, 0.1]) {
    const z = -3 * t.deep * f; let x = mx - r * 1.25;
    if (t.beach) { x = -mx; while (x < mx * 1.7 && t.ground(x, z) < t.surface - r * 0.1) x += 0.05; }
    const c = Math.min(0.3, clear(x, z)), s = c * 10 - f * 0.01; if (s > score + 0.5) { score = s; best = { x, y: t.surface, z, dx, dz, r, beach: t.beach }; }
  }
  return best!;
}

/** 쌓인 가지 수 — 수달들이 자란 시간을 더해 네 시간에 하나씩. 처음부터 뼈대는 있다 */
export const LODGE_MIN = 12, LODGE_MAX = 40, LODGE_HOURS = 4;
export const lodgeSticks = (hours: number) => Math.min(LODGE_MAX, LODGE_MIN + Math.max(0, Math.floor((Number.isFinite(hours) ? hours : 0) / LODGE_HOURS)));
/** 가지 수만큼 집이 커진다(다 지으면 1) */
export const lodgeScale = (sticks: number) => 0.62 + 0.38 * Math.min(1, sticks / LODGE_MAX);
/** 갓 물어 온 가지는 이만큼까지 겉에 보이고, 더 오면 가장 오래된 것이 집 속에 묻힌다 */
export const FRESH = 4;

/** 한 번 다녀오는 때(초) — 가지로 · 물고 · 집으로 · 밀어 넣고 · 제 길로 */
export const TRIP = { go: 0.6, at: 6.4, grab: 7.1, leave: 8, home: 15.4, drop: 17.3, back: 18.3, end: 23.4, dur: 24 } as const;
export type TripPose = { x: number; y: number; z: number; dx: number; dy: number; dz: number; /** 가지가 떠 있는 자리 */ bx: number; by: number; bz: number; /** 떠오른 정도(0~1) */ rise: number; /** 입에 문 정도(0~1) */ held: number; /** 집에 얹힌 정도(0~1) */ laid: number };
export const newTripPose = (): TripPose => ({ x: 0, y: 0, z: 0, dx: 1, dy: 0, dz: 0, bx: 0, by: 0, bz: 0, rise: 0, held: 0, laid: 0 });

type P3 = [number, number, number];
const bez = (a: P3, b: P3, c: P3, u: number): P3 => { const v = 1 - u; return [0, 1, 2].map((i) => v * v * a[i] + 2 * v * u * b[i] + u * u * c[i]) as P3; };
const unit = (x: number, z: number): [number, number] => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
/** 머리 돌리기 — 두 방향을 그냥 섞으면 거의 반대일 때 한순간에 뒤집힌다. 각으로 돌린다 */
const turnTo = (x: number, z: number, x1: number, z1: number, k: number): [number, number] => {
  const a = Math.atan2(z, x); let d = Math.atan2(z1, x1) - a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
  return [Math.cos(a + d * k), Math.sin(a + d * k)];
};
/** 시작한 지 s 초의 자리 — from 은 멈춰 선 제 길 위의 자리, L 은 몸길이, seed 는 이번 걸음의 번호 */
export function tripPose(s: number, from: Readonly<{ x: number; y: number; z: number }>, site: LodgeSite, t: Pick<Tank, "wide" | "deep">, seed: number, L: number, o: TripPose): TripPose {
  const swim = site.y - L * 0.035, mx = 5 * t.wide - L * 0.6, mz = 3 * t.deep - L * 0.6, cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  // 문 앞 — 몸이 집에 닿지 않게 주둥이만큼 떨어진 물 위
  const out = site.r * 0.98 + L * 0.46, H: P3 = [site.x + site.dx * out, swim, site.z + site.dz * out];
  // 가지는 문에서 몇 걸음 떨어진 물 위, 앞쪽(보이는 쪽)으로 떠내려온다
  const far = Math.min(5 * t.wide * 1.25, 3.6 + 2.8 * rnd(seed, 1)), B: P3 = [cl(H[0] - far, mx), site.y - L * 0.02, cl(H[2] + (0.5 + 1.5 * rnd(seed, 2)) * t.deep, mz)];
  const [ax, az] = unit(B[0] - from.x, B[2] - from.z), A: P3 = [B[0] - ax * L * 0.5, swim, B[2] - az * L * 0.5], P: P3 = [from.x, from.y, from.z];
  const c1: P3 = [(P[0] + A[0]) / 2 - az * L * 0.9, Math.max(P[1], swim - L * 1.2), (P[2] + A[2]) / 2 + ax * L * 0.9], c2: P3 = [(A[0] + H[0]) / 2, swim, Math.min(mz, Math.max(A[2], H[2]) + 0.9)], c3: P3 = [(P[0] + H[0]) / 2, Math.min(swim - L * 0.9, (P[1] + swim) / 2), (P[2] + H[2]) / 2 + L * 0.5];
  const place = (q: number): P3 => q <= TRIP.leave ? bez(P, c1, A, Q((q - TRIP.go) / (TRIP.at - TRIP.go))) : q <= TRIP.back ? bez(A, c2, H, Q((q - TRIP.leave) / (TRIP.home - TRIP.leave))) : bez(H, c3, P, Q((q - TRIP.back) / (TRIP.end - TRIP.back)));
  const at = place(s), e = 0.04, p0 = place(s - e), p1 = place(s + e), vx = (p1[0] - p0[0]) / (2 * e), vy = (p1[1] - p0[1]) / (2 * e), vz = (p1[2] - p0[2]) / (2 * e);
  // 머리 — 가는 쪽, 멈춘 동안은 다음에 볼 쪽(가지 → 집 → 제 길)으로 천천히 돌린다
  const [hx, hz] = unit(c2[0] - A[0], c2[2] - A[2]), [px, pz] = unit(c3[0] - H[0], c3[2] - H[2]), [fx, fz] = unit(c1[0] - P[0], c1[2] - P[2]);
  const k1 = S((s - TRIP.at - 0.6) / 1.6), k2 = S((s - TRIP.back + 0.7) / 1.5), start = S((s - 0.2) / 1.4);
  let [lx, lz] = turnTo(fx, fz, ax, az, start);
  if (s > TRIP.at) [lx, lz] = turnTo(ax, az, hx, hz, k1);
  if (s > TRIP.home - 1.6) [lx, lz] = turnTo(lx, lz, -site.dx, -site.dz, S((s - TRIP.home + 1.6) / 1.6));
  if (s > TRIP.back - 0.7) [lx, lz] = turnTo(-site.dx, -site.dz, px, pz, k2);
  const w = 0.35 * L; o.dx = vx + lx * w; o.dy = vy; o.dz = vz + lz * w; const l = Math.hypot(o.dx, o.dy, o.dz) || 1; o.dx /= l; o.dy /= l; o.dz /= l;
  // 집에 닿으면 두 번 힘껏 민다
  const shove = s > TRIP.home && s < TRIP.back ? L * 0.1 * (Math.sin(Math.PI * S((s - TRIP.home) / 0.95)) + Math.sin(Math.PI * S((s - TRIP.home - 1.1) / 0.95))) : 0;
  o.x = at[0] - site.dx * shove; o.y = at[1] + L * 0.012 * Math.sin(s * 2.4) * S(s - TRIP.at) * S(TRIP.end - 2 - s); o.z = at[2] - site.dz * shove;
  o.bx = B[0] + ax * L * 0.06; o.by = B[1]; o.bz = B[2] + az * L * 0.06; o.rise = S(s / 1.8); o.held = S((s - TRIP.grab) / 0.45); o.laid = S((s - TRIP.drop) / 1.3);
  return o;
}

/** 가지 하나가 놓이는 자리(집 기준, 반지름 1) — a 방위 · e 오르는 각 · tilt 기운 정도 */
export type Slot = { x: number; y: number; z: number; /** 가지가 뻗는 방향(단위) */ ux: number; uy: number; uz: number; len: number };
export function slotOf(i: number, n: number): Slot {
  // 황금각으로 둘레를 돌며 아래에서 위로 — 가지가 비스듬히 기대 쌓인 돔
  const u = (i + 0.5) / n, a = i * 2.39996 + rnd(i, 1) * 0.5, el = Math.asin(Math.min(0.97, 0.06 + u * 0.92)), c = Math.cos(el), y = Math.sin(el);
  const tw = (rnd(i, 2) - 0.5) * 2.3, tx = -Math.sin(a), tz = Math.cos(a), sx = -y * Math.cos(a), sz = -y * Math.sin(a), sy = c, ct = Math.cos(tw), st = Math.sin(tw);
  // 위로 기댄 방향(s)과 둘레 방향(t)을 섞는다
  return { x: c * Math.cos(a), y: y * 0.82, z: c * Math.sin(a), ux: sx * ct + tx * st, uy: sy * ct * 0.82, uz: sz * ct + tz * st, len: 0.95 + 0.6 * rnd(i, 3) };
}
/** 갓 물어 온 가지의 자리 — 문 가까운 앞쪽 지붕에 얹힌다 */
export function freshSlot(seed: number, site: Pick<LodgeSite, "dx" | "dz">): Slot {
  const a = Math.atan2(site.dz, site.dx) + (rnd(seed, 5) - 0.35) * 2.1, el = 0.55 + 0.6 * rnd(seed, 6), c = Math.cos(el), y = Math.sin(el), tw = 0.5 + 1.1 * rnd(seed, 7), ct = Math.cos(tw), st = Math.sin(tw);
  return { x: c * Math.cos(a) * 1.06, y: y * 0.82 + 0.07, z: c * Math.sin(a) * 1.06, ux: -y * Math.cos(a) * ct - Math.sin(a) * st, uy: c * ct * 0.82, uz: -y * Math.sin(a) * ct + Math.cos(a) * st, len: 1.25 };
}

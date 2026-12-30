/** 홈 화면 수조의 눈길(2026-12-30) — 가만히 둔 홈 수조에서 볼만한 몸이 안 보일 때만, 물속 동물 쪽으로 천천히 다가간다.
 *  물고기가 적거나 작은 수조는 넓게 보면 몸이 화면 폭의 5% 라 빈 바다로 보였다. 이미 볼만한 몸이 보이는 수조는 카메라를 건드리지 않는다.
 *  판단은 넓게 볼 때(다가가기 전) 기준이라 다가간 것 때문에 스스로 켜졌다 꺼졌다 하지 않는다. 할당 · 무작위 없음(장면이 매 프레임 부른다) */

/** 볼만한 몸 — 화면 폭에 견준 몸길이. 이보다 큰 몸이 가운데 쪽에 하나라도 있으면 비어 보이지 않는다 */
export const HERO_BIG = 0.12;
/** 다가갔을 때 몸이 차지하는 폭 · 가장 가까이 다가가는 거리(넓게 볼 때의 배) — 전체가 보이는 느낌을 지킨다 */
export const HERO_WANT = 0.2, HERO_NEAR = 0.42;
/** 비어 있어야 하는 시간 · 한 무리를 보는 시간 · 놓쳤다고 치는 시간 · 판단 간격(초) */
export const HERO_WAIT_S = 3, HERO_HOLD_S = 18, HERO_LOST_S = 3, HERO_ASK_S = 0.25;
/** 물러난 뒤 쉬는 시간(초) — 물속에 두셋뿐인 수조에서 다가갔다 물러났다를 되풀이하지 않게 */
export const HERO_REST_S = 15;
/** 옆으로 가는 가장 빠른 빠르기 — 1초에 보이는 화면 반폭의 몇 배 */
export const HERO_SPEED = 0.35;
/** 다가가고 물러나는 가장 빠른 빠르기(1초에 전체의 몇 배) — 0.3 이면 4초에 두 배로 물러나 급하게 보였다 */
export const HERO_IN = 0.16;
/** 몸이 가는 쪽을 이만큼(초) 앞서 본다 — 부드럽게 따라가면 늘 뒤처져, 작은 물고기는 화면 밖으로 나갔다 */
export const HERO_LEAD_S = 1.5;

/** vx · vy 는 고른 빠르기(칸/초) — heroPut 이 잰다 */
export type HeroBody = { id: number; x: number; y: number; z: number; len: number; vx: number; vy: number };
/** x 지금 보는 가로 자리 · y 넓게 볼 때 보는 높이 · camD 넓게 볼 때 거리(사용자가 당긴 배율은 뺀 값) · half 세로 반각의 tan · reach 바다 반폭 · right 물가 앞 끝 · floor · top 볼 수 있는 높이 */
export type HeroView = { x: number; y: number; camD: number; half: number; aspect: number; reach: number; right: number; floor: number; top: number };
/** r = 거리 배율(1 = 넓게) · k = 다가간 정도(0 ~ 1). g 로 시작하는 값은 갈 곳, v 는 빠르기 */
export type HeroLook = { on: boolean; used: boolean; id: number; last: number; poor: number; held: number; lost: number; ask: number;
  k: number; x: number; y: number; z: number; r: number; gx: number; gy: number; gz: number; gr: number; vk: number; vx: number; vy: number; vz: number; vr: number };

export const newHeroLook = (): HeroLook => ({ on: false, used: false, id: -1, last: -1, poor: HERO_WAIT_S, held: 0, lost: 0, ask: 0, k: 0, x: 0, y: 0, z: 0, r: 1, gx: 0, gy: 0, gz: 0, gr: 1, vk: 0, vx: 0, vy: 0, vz: 0, vr: 0 });

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** 몸 하나를 n 번째 칸에 적는다 — 칸은 다시 쓴다. 같은 몸이면 지난번 자리와 견줘 빠르기를 잰다(약 1초로 고르게) */
export function heroPut(bodies: HeroBody[], n: number, id: number, x: number, y: number, z: number, len: number, dt: number): void {
  const b = bodies[n] ?? (bodies[n] = { id: -1, x, y, z, len, vx: 0, vy: 0 });
  if (b.id === id && dt > 0) { const k = Math.min(1, dt); b.vx += ((x - b.x) / dt - b.vx) * k; b.vy += ((y - b.y) / dt - b.vy) * k; } else b.vx = b.vy = 0;
  b.id = id; b.x = x; b.y = y; b.z = z; b.len = len;
}
/** 보는 자리(x, y, z)에서 거리 d 만큼 떨어져 볼 때 몸이 차지하는 화면 폭. 화면의 가운데 edge 안에 없으면 0 */
export function heroWidth(b: HeroBody, x: number, y: number, z: number, d: number, v: HeroView, edge = 0.8): number {
  const away = d + z - b.z; if (away < 1) return 0;
  const hh = away * v.half, hw = hh * v.aspect;
  // 몸은 늘 옆모습이 아니다 — 평균으로 8할만 친다
  return Math.abs(b.x - x) < hw * edge && Math.abs(b.y - y) < hh * edge ? (b.len * 0.8) / (2 * hw) : 0;
}
/** 넓게 볼 때 비어 보이나 */
export function heroPoor(bodies: readonly HeroBody[], n: number, v: HeroView): boolean {
  for (let i = 0; i < n; i++) if (heroWidth(bodies[i], v.x, v.y, 0, v.camD, v) >= HERO_BIG) return false;
  return true;
}
/** 이 몸을 HERO_WANT 폭으로 보는 거리 배율 */
export const heroRatio = (len: number, v: HeroView) => clamp((len * 0.8) / (2 * HERO_WANT * v.half * v.aspect) / v.camD, HERO_NEAR, 1);

/** 거리 배율 r 로 볼 때 가로로 볼 수 있는 끝 — 바다 끝이 화면에 들어오지 않게, 물가로는 떠오르지 않게 */
function limitX(x: number, r: number, v: HeroView): number {
  const side = Math.max(0, v.reach - v.camD * r * v.half * v.aspect);
  return clamp(x, -side, Math.max(-side, Math.min(side, v.right)));
}
/** 볼 몸 고르기 — 다가갔을 때 크게 보이고 곁에 다른 몸이 많고 지금 자리에서 가까운 것. 바로 전에 본 것은 뒤로 미룬다 */
export function heroPick(bodies: readonly HeroBody[], n: number, last: number, v: HeroView): number {
  let best = -1, bs = -Infinity;
  for (let i = 0; i < n; i++) {
    const b = bodies[i], r = heroRatio(b.len, v), d = v.camD * r, hw = d * v.half * v.aspect, x = limitX(b.x, r, v);
    if (Math.abs(b.x - x) > hw * 0.6 || b.y > v.top) continue;
    let s = Math.min(0.25, (b.len * 0.8) / (2 * hw)) - 0.04 * Math.abs(x - v.x) / hw - 0.12 * Math.abs(b.vx) / hw - (b.id === last ? 0.2 : 0);
    for (let j = 0; j < n; j++) if (j !== i) s += 0.35 * Math.min(0.2, heroWidth(bodies[j], x, b.y, b.z, d, v));
    if (s > bs + 1e-9) { bs = s; best = i; }
  }
  return best;
}
/** 갈 곳 — 고른 몸과 곁의 몸들의 가운데(고른 몸이 가장 무겁다) */
function aim(s: HeroLook, bodies: readonly HeroBody[], n: number, at: number, v: HeroView): void {
  const b = bodies[at], r = heroRatio(b.len, v), d = v.camD * r, hh = d * v.half, hw = hh * v.aspect;
  let w = 1, x = b.x, y = b.y;
  for (let j = 0; j < n; j++) { const o = bodies[j]; if (j === at) continue;
    // 가장자리로 갈수록 가볍게 — 드나드는 몸 하나에 갈 곳이 튀지 않는다
    const e = Math.max(Math.abs(o.x - b.x) / hw, Math.abs(o.y - b.y) / hh, Math.abs(o.z - b.z) / d), q = 0.3 * clamp(1.4 - 1.4 * e, 0, 1); x += o.x * q; y += o.y * q; w += q; }
  s.gr = r; s.gx = limitX(x / w + clamp(b.vx * HERO_LEAD_S, -hw * 0.6, hw * 0.6), r, v); s.gz = b.z;
  // 바닥 밖 · 수면 위가 화면을 채우지 않게
  const lo = v.floor + hh * 0.55, hi = v.top + 0.6 - hh * 0.35; s.gy = lo < hi ? clamp(y / w + clamp(b.vy * HERO_LEAD_S, -hh * 0.4, hh * 0.4), lo, hi) : v.y;
}
const find = (bodies: readonly HeroBody[], n: number, id: number) => { for (let i = 0; i < n; i++) if (bodies[i].id === id) return i; return -1; };

/** 판단 — 장면이 HERO_ASK_S 마다 부른다(dt = 지난 판단 뒤 초). x 는 지금 카메라의 가로 자리로 맞춰 둔다 */
export function heroThink(s: HeroLook, bodies: readonly HeroBody[], n: number, v: HeroView, dt: number): void {
  const poor = heroPoor(bodies, n, v);
  if (!s.on) {
    s.poor = poor ? s.poor + dt : Math.min(0, s.poor + dt);
    if (s.poor < HERO_WAIT_S) return;
    const at = heroPick(bodies, n, s.last, v); if (at < 0) return;
    s.on = s.used = true; s.id = bodies[at].id; s.held = s.lost = 0; aim(s, bodies, n, at, v);
    if (s.k < 0.02) { s.y = s.gy; s.z = s.gz; s.r = s.gr; s.vy = s.vz = s.vr = 0; }
    return;
  }
  s.held += dt;
  let at = find(bodies, n, s.id);
  const seen = at >= 0 && bodies[at].y <= v.top && heroWidth(bodies[at], v.x, s.y, s.z, v.camD * s.r, v, 0.95) > 0;
  s.lost = seen ? 0 : s.lost + dt;
  if (s.held >= HERO_HOLD_S || s.lost >= HERO_LOST_S) {
    s.last = s.id; at = -1;
    if (poor) at = heroPick(bodies, n, s.last, v);
    if (at < 0) { s.on = false; s.poor = -HERO_REST_S; return; }
    s.id = bodies[at].id; s.held = s.lost = 0;
  }
  if (at >= 0) aim(s, bodies, n, at, v);
}
/** 물러난다 — 못 쓰는 상황(가까이 보기 · 해변 · 꾸미기 …)이면 놓는다 */
export function heroDrop(s: HeroLook): void { s.on = false; s.poor = 0; }

/** 부드럽게 따라가기(임계 감쇠) — 값과 빠르기를 다음 프레임으로. out 은 [값, 빠르기] */
const step: [number, number] = [0, 0];
function ease(at: number, vel: number, to: number, time: number, max: number, dt: number): void {
  const w = 2 / time, e = Math.exp(-w * dt), far = max * time, gap = clamp(at - to, -far, far), t = (vel + w * gap) * dt;
  step[0] = at - gap + (gap + t) * e; step[1] = (vel - w * t) * e;
}
/** 한 프레임 움직이기 */
export function heroMove(s: HeroLook, v: HeroView, dt: number): void {
  const hw = v.camD * s.r * v.half * v.aspect, max = hw * HERO_SPEED;
  ease(s.k, s.vk, s.on ? 1 : 0, 4, HERO_IN, dt); s.k = clamp(step[0], 0, 1); s.vk = step[1];
  if (!s.on) { s.vx = 0; if (s.k < 1e-3) s.k = s.vk = 0; return; }
  ease(s.x, s.vx, s.gx, 2, max, dt); s.x = step[0]; s.vx = step[1];
  ease(s.y, s.vy, s.gy, 2.4, max * 0.6, dt); s.y = step[0]; s.vy = step[1];
  ease(s.z, s.vz, s.gz, 2.8, max * 0.6, dt); s.z = step[0]; s.vz = step[1];
  ease(s.r, s.vr, s.gr, 3, 0.12, dt); s.r = step[0]; s.vr = step[1];
}

/** 수조 화면의 눈길(2026-12-30) — 손을 대지 않으면 넓은 바다를 옆으로 흘러가는데, 예전엔 시계만 보고 왕복해 물고기가 없는 빈 바다 앞에도 오래 있었다(여섯 마리 수조는 시간의 36%).
 *  이제 알아볼 만한 몸이 많이 보이는 자리로 천천히 가서 GAZE_HOLD_S 동안 머물고 다음 자리로 옮긴다. 거리 · 높이는 안 바꾼다(전체가 보이는 넓은 화면 그대로) */
export const GAZE_HOLD_S = 20, GAZE_ASK_S = 0.5, GAZE_SPEED = 0.09;
/** x · vx 지금 보는 자리와 빠르기, to 갈 자리, was 바로 전에 본 자리, held 머문 시간 · bare 비어 있던 시간 */
export type Gaze = { x: number; vx: number; to: number; was: number; held: number; bare: number; ask: number; on: boolean };
export const newGaze = (): Gaze => ({ x: 0, vx: 0, to: 0, was: Infinity, held: 0, bare: 0, ask: GAZE_ASK_S, on: false });
/** 이 자리에 섰을 때 보이는 볼거리 — 화면 폭의 3.5% 부터 세고 한 마리는 11% 까지만(고래 한 마리보다 작은 물고기 여럿이 낫다) */
export function gazeScore(bodies: readonly HeroBody[], n: number, x: number, v: HeroView): number {
  let s = 0;
  for (let i = 0; i < n; i++) { const w = heroWidth(bodies[i], x, v.y, 0, v.camD, v, 0.85); if (w > 0.035) s += Math.min(0.11, w); }
  return s;
}
/** 갈 자리 고르기 — 몸이 있는 자리들만 견준다. 먼 자리는 가는 동안 빈 바다라 덜, 방금 본 자리는 한 번 거른다. 볼 것이 없으면 지금 자리 */
export function gazePick(bodies: readonly HeroBody[], n: number, g: Gaze, v: HeroView, left: number, right: number): number {
  const hw = v.camD * v.half * v.aspect; let best = g.x, bs = -Infinity;
  for (let i = 0; i < n; i++) {
    if (bodies[i].y > v.top) continue;
    const x = clamp(bodies[i].x, left, right), s = gazeScore(bodies, n, x, v) - 0.035 * Math.abs(x - g.x) / hw - (Math.abs(x - g.was) < hw * 0.6 ? 0.12 : 0);
    if (s > bs + 1e-9) { bs = s; best = x; }
  }
  return best;
}
/** 판단(GAZE_ASK_S 마다) — 머무는 동안엔 보던 몸들을 따라 조금씩만 옮긴다 */
export function gazeThink(g: Gaze, bodies: readonly HeroBody[], n: number, v: HeroView, left: number, right: number, dt: number): void {
  const hw = v.camD * v.half * v.aspect;
  g.held += dt; g.bare = gazeScore(bodies, n, g.x, v) < 0.05 ? g.bare + dt : 0;
  if (!g.on || g.held >= GAZE_HOLD_S || (g.bare >= 2 && Math.abs(g.to - g.x) < hw * 0.3)) { g.was = g.on ? g.to : Infinity; g.on = true; g.to = gazePick(bodies, n, g, v, left, right); g.held = g.bare = 0; return; }
  let w = 0, x = 0;
  for (let i = 0; i < n; i++) { const q = Math.min(0.11, heroWidth(bodies[i], g.to, v.y, 0, v.camD, v, 1)); if (q > 0.035) { w += q; x += q * (bodies[i].x + bodies[i].vx * HERO_LEAD_S); } }
  if (w > 0) g.to = clamp(g.to + clamp(x / w - g.to, -hw * 0.25, hw * 0.25), left, right);
}
/** 한 프레임 — 아주 천천히(1초에 화면 반폭의 GAZE_SPEED 배) */
export function gazeMove(g: Gaze, v: HeroView, dt: number): void {
  ease(g.x, g.vx, g.to, 5, v.camD * v.half * v.aspect * GAZE_SPEED, dt); g.x = step[0]; g.vx = step[1];
}

/* 바다에서 사람 따라가기 · 먼 사람 표시(2026-12-22)
   [사용자: "그냥 바다에 있으면 보이고 그 사람을 따라가기 할 수 있는 버튼도 만들어"]
   바다 전체가 한 방이 된 뒤에도 배는 800m 안에서만 그려서, 멀리 있는 사람은 목록에서만 보였다.
   - 먼 사람: 그 사람 쪽 수평선 위에 '이름 · 거리' 이름표를 세운다(배는 그 거리에서 점보다 작다).
   - 따라가기: 고른 사람의 배를 향해 섬을 돌아 자동으로 간다. 상대가 움직이면 길을 다시 짜고,
     배 앞 FOLLOW_GAP 에서 멈춰 기다린다(위에 올라타지 않게). 상대가 다시 떠나면 다시 따라간다.
   여기에는 규칙만 둔다 — 배를 모는 일은 voyage3d/scene.ts, 그리는 일은 voyage3d/others.ts. */

type XZ = { x: number; z: number };
type Ground = (x: number, z: number) => number;

/** 상대 배 앞에서 멈추는 거리(m) */
export const FOLLOW_GAP = 26;
/** 이 안이면 다 온 것 — 멈춰서 기다린다 */
export const FOLLOW_NEAR = FOLLOW_GAP + 4;
/** 큰 배로 따라가면 더 앞에서 선다 — 배가 부딪히게 된 뒤(seabump)로, 다 온 배의 뱃머리가 상대 배에 닿아 밀어내지 않게. len 내 배 길이(m), 21 = 가장 긴 배의 절반 17 + 틈 4 */
export const followGap = (len: number): number => Math.max(FOLLOW_GAP, len / 2 + 21);
/** 길을 다시 짜는 가장 짧은 간격(초) — 상대가 계속 움직여도 매 프레임 짜지 않는다 */
export const FOLLOW_REPLAN_S = 3;
/** 막힘을 보는 간격(초) · 그동안 이만큼(m)도 못 움직였으면 막힌 것 */
export const FOLLOW_STUCK_S = 10, FOLLOW_STUCK_M = 8;
/** 길의 점을 지난 것으로 치는 거리(m) */
export const FOLLOW_REACH = 24;
/** 먼 사람 이름표를 세우는 거리(m) — 이보다 먼 사람은 그 방향 이 거리에 세운다 */
export const FAR_TAG_AT = 520;

/** 갈 곳 — 상대 자리에서 내 쪽으로 gap 만큼 물러난 점. 이미 그 안이면 내 자리(더 가지 않는다) */
export function followPoint(me: XZ, peer: XZ, gap = FOLLOW_GAP): XZ {
  const dx = peer.x - me.x, dz = peer.z - me.z, d = Math.hypot(dx, dz);
  if (d <= gap) return { x: me.x, z: me.z };
  const k = (d - gap) / d; return { x: me.x + dx * k, z: me.z + dz * k };
}
/** 길을 다시 짤 때인가 — 상대가 길을 짤 때의 자리에서 멀어졌다(남은 거리의 1/5, 적어도 30m). 가까울수록 자주, 멀수록 드물게 */
export function followStale(planned: XZ, peer: XZ, left: number, since: number): boolean {
  return since >= FOLLOW_REPLAN_S && Math.hypot(peer.x - planned.x, peer.z - planned.z) > Math.max(30, left * 0.2);
}
/** 다음에 향할 점의 번호 — reach 안에 들어온 점은 지난 것으로 친다. 길을 다 지났으면 way.length */
export function followNext(way: readonly XZ[], i: number, me: XZ, reach = FOLLOW_REACH): number {
  let n = Math.max(0, i); while (n < way.length && Math.hypot(way[n].x - me.x, way[n].z - me.z) < reach) n++; return n;
}
/** 막혔나 — 아직 멀었는데(다 온 게 아닌데) 그동안 거의 못 움직였다. 큰 파도를 마주 보는 동안은 막힌 게 아니다 */
export function followStuck(left: number, moved: number, facing: boolean): boolean {
  return !facing && left > FOLLOW_NEAR + 26 && moved < FOLLOW_STUCK_M;
}
/** 배가 물가에 닿지 않게 사방 room 만큼 더 얕게 본 바닥 */
export function roomy(ground: Ground, room: number): Ground {
  return room < 1 ? ground : (x, z) => Math.max(ground(x, z), ground(x + room, z), ground(x - room, z), ground(x, z + room), ground(x, z - room));
}
/** 거리 글 — 사람 목록(10m 단위) */
export const distText = (d: number): string => d > 950 ? `${(d / 1000).toFixed(1)}km` : `${Math.round(d / 10) * 10}m`;
/** 먼 사람 이름표의 글 — 자주 다시 그리지 않게 1km 안은 50m 단위 */
export const farText = (name: string, d: number): string => `${name} · ${d > 950 ? `${(d / 1000).toFixed(1)}km` : `${Math.round(d / 50) * 50}m`}`;
/** 먼 사람 이름표의 자리 — 가까우면 그 사람 자리, 멀면 그 방향 FAR_TAG_AT */
export function farSpot(me: XZ, peer: XZ, at = FAR_TAG_AT): XZ & { d: number } {
  const dx = peer.x - me.x, dz = peer.z - me.z, d = Math.hypot(dx, dz);
  if (d <= at) return { x: peer.x, z: peer.z, d };
  return { x: me.x + dx / d * at, z: me.z + dz / d * at, d: at };
}

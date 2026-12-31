// 해변의 물가 선 한 벌 — 모래 그물 · 바위벽(habitat · reef)과 동물이 걷는 자리(habits)가 같은 선을 쓴다. three 를 부르지 않는다.
/** 뒤쪽은 곧고(z ≤ Z0), 앞유리 쪽으로 올수록 ZK 만큼 오른쪽으로 물러난다 */
export const BEACH_Z0 = 0.45, BEACH_ZK = 1.25;
/** 꺾이는 자리를 앞뒤로 이만큼 둥글게 잇는다(2026-12-31) — 곧은 선 둘을 그대로 이어 모래사장 모서리가 상자처럼 각져 보였다. 그 바깥은 예전 선과 똑같다 */
export const BEACH_ROUND = 0.7;
export const beachShift = (z: number): number => { const d = z - BEACH_Z0; return d <= -BEACH_ROUND ? 0 : d >= BEACH_ROUND ? d * BEACH_ZK : (d + BEACH_ROUND) ** 2 * BEACH_ZK / (4 * BEACH_ROUND); };
/** beachShift 의 거꾸로 — 물러난 폭이 room 을 넘지 않는 가장 앞쪽 z */
export const beachReach = (room: number): number => { const r = Math.max(0, room); return r >= BEACH_ROUND * BEACH_ZK ? BEACH_Z0 + r / BEACH_ZK : BEACH_Z0 - BEACH_ROUND + Math.sqrt(r * 4 * BEACH_ROUND / BEACH_ZK); };

/** 해변 보기의 안내 — 지금 화면 밖 어느 쪽에 누가 올라와 있는지(2026-12-31). 폰은 세로로 길어 해변의 4분의 1쯤만 담긴다. 절반은 물에서 지내는 동물이라(HAUL_REST) 보고 있던 자리가
 *  아무 말 없이 비어 보였다. 화면이 스스로 옮겨 가지는 않는다 — 어느 쪽인지 알려 주고, 누르면 그리로 간다. 세는 일은 장면이 0.4초마다 하고(scene.ts), 여기는 규칙만 둔다 */
export type ShoreSide = { /** 마릿수 */ n: number; /** 그중 화면에 가장 가까운 한 마리 */ id: number; /** 여러 종이 섞였나 */ mix: boolean };
export type ShoreNews = { /** 뭍에 오르는 동물이 이 수조에 몇 마리인가 */ can: number; /** 지금 화면 안 */ here: number; left: ShoreSide; right: ShoreSide };
/** 화면 가운데에서 이 몫(0 ~ 1) 안이면 보이는 것으로 친다 — 몸이 반쯤 걸친 것도 보이는 쪽 */
export const SHORE_SEEN = 0.9;
/** 다시 세는 간격(초) */
export const SHORE_EVERY = 0.4;
export const emptyNews = (): ShoreNews => ({ can: 0, here: 0, left: { n: 0, id: 0, mix: false }, right: { n: 0, id: 0, mix: false } });
const sameSide = (a: ShoreSide, b: ShoreSide) => a.n === b.n && a.mix === b.mix && (a.n === 0 || a.id === b.id);
export const sameNews = (a: ShoreNews, b: ShoreNews): boolean => a.can === b.can && (a.here > 0) === (b.here > 0) && sameSide(a.left, b.left) && sameSide(a.right, b.right);
/** 자리 (x, z) 의 몸이 화면 가운데 오려면 어디를 봐야 하나 — 카메라가 yaw 만큼 비스듬해서, 보는 깊이(fz)보다 앞에 선 몸은 그만큼 더 옆으로 가야 한다 */
export const shoreMid = (x: number, z: number, fz: number, yaw: number): number => x + (z - fz) * Math.tan(yaw);
/** 갈 자리 — 그쪽에서 가장 가까운 동물과, 거기서 reach 안에 함께 있는 동물들의 가운데. xs 는 그쪽 동물의 자리들 */
export function shoreStop(xs: readonly number[], side: -1 | 1, reach: number): number | null {
  if (!xs.length) return null;
  const near = side > 0 ? Math.min(...xs) : Math.max(...xs), far = side > 0 ? Math.max(...xs.filter((x) => x - near <= reach)) : Math.min(...xs.filter((x) => near - x <= reach));
  return (near + far) / 2;
}
/** 아래 안내 줄 — 모두 물에 있을 때만 예전 줄 대신 이 말을 한다 */
export const shoreGuide = (n: ShoreNews): string | null => (n.can > 0 && n.here + n.left.n + n.right.n === 0 ? "지금은 모두 바다에서 헤엄쳐요 · 조금 뒤 다시 올라와요" : null);
export const sideLabel = (s: ShoreSide, name: string | undefined): string => `${s.mix || !name ? "동물" : name} ${s.n}`;

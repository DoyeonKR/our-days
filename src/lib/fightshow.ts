/* 싸우는 물고기가 보인다(2026-12-30, README 10.131) — 줄다리기 내내 물 위에 납작한 그림자뿐이라 무엇과 싸우는지 안 보였다.
   멀리 있을 땐 깊은 곳에서 물살만 가르고, 끌려올수록 수면으로 떠올라 옆구리를 보이며 몸부림친다. 달아나면(잠수) 다시 가라앉는다.
   그림만이다: 판의 규칙(voyageround · fishingmodes)은 이 값을 모르고, 여기서도 규칙을 바꾸지 않는다. */

/** 이 거리(0 = 다 감음, 1 = 처음)부터 떠오르기 시작해서 SHOWN 에서 다 떠오른다 */
export const RISE_FROM = 0.86, SHOWN = 0.5;
/** 화면에서 이만큼은 보이게(카메라가 SEEN_NEAR 를 넘는 거리 1m 마다 몸길이 몇 m) · 그렇다고 이 길이를 넘기지는 않는다.
 *  2026-12-30 두 번째: 0.12 · 2m 로는 물보라보다 작았다. 멀리선 더 크게, 배 곁(SEEN_NEAR)에 오면 제 크기로 — 건져 올릴 때 갑자기 줄지 않는다 */
export const SEEN = 0.22, SEEN_NEAR = 3.5, SEEN_MAX = 2.6;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 얼마나 떠올랐나(0 물속 ~ 1 수면) — 달아나는 동안은 가라앉는다 */
export const riseOf = (dist: number, surging: boolean) => { const u = clamp01((RISE_FROM - dist) / (RISE_FROM - SHOWN)); return surging ? u * 0.15 : u * u * (3 - 2 * u); };

/** 그리는 크기 — 멀리서 작은 물고기는 키운다. 이미 큰 물고기는 그대로 */
export const surfaceScale = (camDist: number, len: number) => Math.max(1, Math.min(SEEN * (camDist - SEEN_NEAR), SEEN_MAX) / Math.max(0.1, len));

export type FightPose = { /** 몸 가운데의 물 위 높이(몸길이 배) */ y: number; /** 머리 쪽(라디안 · 던진 쪽 기준) — 줄이 입을 당기니 머리는 배 쪽, 몸은 바깥으로 끌린다(바깥을 보게 두면 몸이 낚시꾼 뒤에 숨었다) */ yaw: number; pitch: number; roll: number; /** 물을 치는 세기 0 ~ 1 */ beat: number };
export const fightPose = (): FightPose => ({ y: 0, yaw: 0, pitch: 0, roll: 0, beat: 0 });

/** 몸부림 — 한 번씩 크게 뒤채고(약 1.7초마다) 그 사이엔 버틴다. 같은 시각이면 늘 같은 자세 */
export function readFight(out: FightPose, t: number, rise: number, side: number, tension: number): FightPose {
  const c = t / 1.7, u = c - Math.floor(c), turn = Math.floor(c) % 2 ? 1 : -1, hit = u < 0.42 ? Math.sin((u / 0.42) * Math.PI) : 0, pull = 0.4 + 0.6 * clamp01(tension);
  out.beat = hit * rise * pull;
  out.y = -0.42 + 0.48 * rise + 0.11 * out.beat + 0.015 * Math.sin(t * 5.3) * rise;
  out.yaw = -side * 1.95 + 0.28 * Math.sin(t * 1.9) + 0.55 * turn * out.beat;
  out.pitch = 0.1 * Math.sin(t * 3.1) + 0.42 * out.beat;
  out.roll = rise * (0.22 * Math.sin(t * 2.3) + 0.75 * turn * out.beat);
  return out;
}

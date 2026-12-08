// 이무기의 못 손맛(README §10.44) — 물결 맞추기 · 안개 줄다리기 판정. 화면(ImugiPond)이 JS 시계로 부른다.
import { rng } from "./fishing.ts";

/** 물결 — 바깥 물결이 줄어들다 부적 테(AIM_TARGET)와 겹칠 때 누른다. 한 바퀴 AIM_LOOP 초, 세 바퀴 안에 못 누르면 솜씨 0 */
export const AIM_LOOP = 1.5;
export const AIM_TARGET = 0.62;
const AIM_TOL = 0.32;
/** 줄다리기 — TUG_DUR 초 동안 안개(숨음)와 비늘빛(드러남)이 번갈아. 빛날 때 당기면 한 번, 숨었을 때 당기면 헛당김 */
export const TUG_DUR = 7;

/** 물결 크기(1.7 → 0.15) — 시각 t 초 */
export const aimScale = (t: number) => 1.7 - ((t % AIM_LOOP) / AIM_LOOP) * 1.55;
/** 누른 순간의 솜씨 0~1 — 부적 테에 꼭 맞으면 1 */
export const aimQuality = (scale: number) => Math.max(0, Math.min(1, 1 - Math.abs(scale - AIM_TARGET) / AIM_TOL));

/** 줄다리기 판(씨앗으로 정해진다) — [시작, 끝] 초의 빛나는 구간들 */
export function tugWindows(seed: number): [number, number][] {
  const r = rng(seed ^ 0x5bd1e995);
  const out: [number, number][] = [];
  let t = 0.6 + r() * 0.5;
  while (t < TUG_DUR - 0.4) {
    const len = 0.42 + r() * 0.28;
    out.push([t, Math.min(TUG_DUR, t + len)]);
    t += len + 0.7 + r() * 0.8;
  }
  return out;
}
/** 당김 솜씨 0~1 — 빛나는 구간마다 한 번이라도 당겼으면 1칸, 헛당김은 반 칸씩 깎는다 */
export const pullQuality = (hit: number, total: number, miss: number) => (total <= 0 ? 0 : Math.max(0, Math.min(1, (hit - miss * 0.5) / total)));


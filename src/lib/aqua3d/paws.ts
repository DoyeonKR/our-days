/** 앞발(2026-12-29) — 북극곰 · 수달 · 해달은 사냥할 때 손을 쓴다. 여기는 '언제 무엇을 하나'만 정한다(시각만의 함수라 두 폰이 같고 node 에서 시험한다).
 *  몸은 bearmotion · ottermotion 이 이 값을 읽어 움직이고, 물건(조개 · 돌)은 scene 이 앞발 자리에 놓는다. */
import type { HuntStyle } from "./hunt.ts";

export type Paws = {
  /** 두 앞발로 입가의 것을 움켜쥔 정도 0~1 */ hold: number;
  /** 왼 · 오른 앞발을 한 번 휘두르는 진행 — 0 쉼 → 1 끝(strikeAt) */ l: number; r: number;
  /** 해달이 누워 조개를 다루는 정도 0~1 · 든 조개의 높이(0 배 위의 돌 → 1 치켜듦) · 껍데기를 벌린 정도 · 입으로 가져간 정도 */ clam: number; lift: number; pry: number; eat: number;
};
export const newPaws = (): Paws => ({ hold: 0, l: 0, r: 0, clam: 0, lift: 0, pry: 0, eat: 0 });
export const clearPaws = (p: Paws): Paws => { p.hold = p.l = p.r = p.clam = p.lift = p.pry = p.eat = 0; return p; };

const S = (x: number) => { const v = x < 0 ? 0 : x > 1 ? 1 : x; return v * v * (3 - 2 * v); };
const B = (t: number, a: number, b: number, i: number, o: number) => S((t - a) / i) * S((b - t) / o);

/** 휘두르기 한 번 — [진행, 몫, 앞, 위, 손목 각]. 앞 · 위는 어깨에서 잰 팔 길이 배. 치켜들었다가 내리찍고 제 쪽으로 긁는다 */
const STRIKE: readonly (readonly [number, number, number, number, number])[] = [[0, 0, 0.5, -0.4, -0.7], [0.3, 1, 0.6, 0.6, -0.95], [0.42, 1, 0.84, 0.46, -0.6], [0.56, 1, 0.95, -0.2, 0.35], [0.74, 1, 0.55, -0.74, 0.3], [1, 0, 0.25, -0.85, 0]];
/** 내리찍는 순간의 진행 */
export const STRIKE_HIT = 0.56;
/** 휘두르기 한 번에 걸리는 초 */
export const STRIKE_S = 0.95;
export type Strike = { w: number; x: number; y: number; a: number };
export function strikeAt(u: number, o: Strike): Strike {
  if (!(u > 0) || u >= 1) { o.w = o.x = o.y = o.a = 0; return o; }
  let i = 1; while (STRIKE[i][0] < u) i++;
  const a = STRIKE[i - 1], b = STRIKE[i], k = S((u - a[0]) / (b[0] - a[0]));
  o.w = a[1] + (b[1] - a[1]) * k; o.x = a[2] + (b[2] - a[2]) * k; o.y = a[3] + (b[3] - a[3]) * k; o.a = a[4] + (b[4] - a[4]) * k; return o;
}
/** 시각 t 에 찍히는(hits) 휘두르기의 진행 — 겹치면 나중 것 */
export function strikes(t: number, hits: readonly number[]): number {
  for (let i = hits.length - 1; i >= 0; i--) { const u = (t - hits[i]) / STRIKE_S + STRIKE_HIT; if (u > 0) return u < 1 ? u : 0; }
  return 0;
}

/** 물속에서 노려볼 때 — 으르렁댈 때마다 물을 후려친다 */
export const MENACE_HITS = { r: [2, 4.55], l: [2.6, 3.95] } as const;
/** 뭍에서 눌렀을 때 — 뒷발로 일어서서 번갈아 휘두르고, 두 앞발로 땅을 찍으며 내려온다 */
export const STAND_HITS = { r: [2.45, 3.75, 5.05], l: [3.1, 5.05] } as const;
/** 일어서서 휘두르는 데 걸리는 초 · 땅을 찍는 때 */
export const STAND_S = 6.2, STAND_SLAM = 5.05;
export const standUp = (t: number) => S((t - 0.9) / 1.1) * S((5.15 - t) / 0.85);
/** 뭍에서 저절로 — 모래를 판다(0~1) */
export const digAt = (t: number) => B(t, 0.3, 6.5, 0.8, 0.8);

/** 사냥 — t: 문 순간부터 잰 초(앞은 음수) · maul: 물고 있는 초 · bites: 뜯는 때. 덮치며 한쪽 앞발로 찍고, 두 앞발로 붙잡은 채 뜯을 때마다 번갈아 내리친다 */
export function huntPaws(t: number, maul: number, bites: readonly number[], style: HuntStyle, o: Paws): Paws {
  clearPaws(o);
  // 숨었다 튕기는 쪽(수달)은 두 앞발을 한꺼번에 내뻗어 잡는다
  const lunge = style === "strike" || style === "ambush";
  o.hold = S((t + (lunge ? 0.3 : 0.02)) / 0.32) * S((maul + 0.5 - t) / 0.6);
  if (!lunge) { o.r = strikes(t, [0.02, ...bites.filter((_, i) => i % 2 === 0 && i > 0)]); o.l = strikes(t, bites.filter((_, i) => i % 2 === 1)); }
  return o;
}

/** 해달의 조개 — 물에 누워 겨드랑이에서 돌 · 조개를 꺼내고, 배 위의 돌에 내리쳐 금을 낸 뒤 벌려서 속을 먹고 껍데기를 버린다 */
export const CLAM = { dur: 14.6, lie: 1.9, take: 2, hit: 3.05, every: 0.58, hits: 6, pry: 6.5, eat: 7.7, done: 11.3, roll: 12.5 } as const;
export const clamHits = (n = CLAM.hits): number[] => Array.from({ length: n }, (_, i) => CLAM.hit + i * CLAM.every);
/** 배를 위로 돌린 정도 */
export const clamBelly = (t: number) => S((t - 0.7) / 1.2) * S((CLAM.dur - 0.7 - t) / 1.3);
export type ClamProps = { /** 돌 · 조개의 크기 0~1 */ stone: number; shell: number; /** 껍데기를 벌린 정도 0~1 */ open: number; /** 남은 속살 0~1 */ meat: number; /** 버린 껍데기가 가라앉는 진행 0~1 */ fall: number; /** 친 횟수(금이 간 정도) */ knocks: number };
export function clamProps(t: number, o: ClamProps): ClamProps {
  o.stone = S((t - CLAM.take) / 0.5) * S((CLAM.roll + 0.1 - t) / 0.5); o.fall = S((t - CLAM.done) / 1.5); o.shell = S((t - CLAM.take - 0.1) / 0.5) * S((1 - o.fall) / 0.25);
  o.open = S((t - CLAM.pry - 0.25) / 0.9); o.meat = 1 - S((t - CLAM.eat - 0.6) / (CLAM.done - CLAM.eat - 0.9)); o.knocks = Math.max(0, Math.min(CLAM.hits, Math.floor((t - CLAM.hit) / CLAM.every) + 1)); return o;
}
export function clamPaws(t: number, o: Paws): Paws {
  clearPaws(o); o.clam = B(t, CLAM.lie - 0.4, CLAM.roll + 0.5, 0.6, 0.7);
  // 치켜들기는 느리게 · 내려치기는 빠르게. 마지막으로 친 뒤엔 가슴 앞에 든다
  const q = (t - CLAM.hit) / CLAM.every, f = q - Math.floor(q);
  if (q >= -1 && q < CLAM.hits - 1) o.lift = f < 0.62 ? S(f / 0.62) : 1 - Math.pow((f - 0.62) / 0.38, 2);
  o.pry = B(t, CLAM.pry - 0.4, CLAM.done, 0.8, 0.5); o.eat = B(t, CLAM.eat - 0.3, CLAM.done - 0.1, 0.8, 0.6);
  return o;
}

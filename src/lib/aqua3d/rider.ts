/** 큰 물고기에 붙어 다니는 물고기(2026-12-28) [사용자: "빨판상어처럼 독특한 친구들은 특성을 타야해 특정 큰 개체 옆에 붙어다닌다거나"]
 *  빨판상어는 등지느러미가 변한 머리 위 빨판으로 상어 · 가오리 · 거북 · 고래의 배와 옆구리에 붙어 다닌다. 수조에서도 그렇게 한다:
 *   1) 누구에게 — 저보다 훨씬 큰 몸 가운데 실제로 잘 붙는 순서(상어 · 고래상어 · 만타 → 고래 · 거북 · 듀공 · 개복치 · 새치 → 그 밖의 큰 물고기)
 *   2) 어디에 — 배 한가운데 · 배 옆 두 곳. 바닥에 배를 대고 사는 몸이면 등에 거꾸로
 *   3) 언제 — 한 바퀴 약 50초 가운데 대부분 붙어 있다가, 잠깐 떨어져 나란히 헤엄친 뒤 다른 자리에 다시 붙는다
 *  붙일 몸이 없으면 혼자 헤엄친다. 여기는 규칙만(순수 · three 없음 · 난수 없음) — 길은 fishstep.ts 의 rideAlong, 살갗에 붙이는 것은 scene.ts 의 stickRiders 가 한다. */
import { SPOT_RIDERS } from "../spotfamilies.ts";
import { habitKey, habitOf } from "./habits.ts";

export const RIDERS: ReadonlySet<string> = SPOT_RIDERS;
export const isRider = (family: string) => RIDERS.has(family);
/** 숙주는 붙는 물고기보다 이 배수 이상 길어야 한다(그려지는 몸길이로) */
export const HOST_RATIO = 1.5;
/** 한 숙주에 붙는 가장 많은 수(자리 수와 같다) */
export const RIDERS_PER_HOST = 3;

/** 잘 붙는 순서 — 클수록 먼저, 0 이면 안 붙는다. 뭍에 오르는 몸 · 두족류 · 해파리 · 갑각류 · 굴/자리에 사는 몸 · 사람 몸에는 붙지 않는다 */
const RANK = new Map<string, number>();
export function hostRank(family: string, key = family): number {
  const ck = family + "|" + key, hit = RANK.get(ck);
  if (hit !== undefined) return hit;
  const h = habitOf(habitKey(family, key));
  let r: number;
  if (isRider(family) || h.haul || h.quad || h.den || h.seat || h.ceph || h.jet || h.walk || h.stand
    || /yujin|kappa|otter|penguin|seal|sea_lion|walrus|bear|iguana|jelly|salp|clione|clam|nautilus|crab|lobster|shrimp|prawn|starfish|urchin|isopod|sea_pig|octopus|squid|kraken|eel|seahorse|sea_?dragon|loach|puffer|boxfish|porcupinefish/.test(family)) r = 0;
  else if (/shark|great_white|megamouth|hammerhead|(^|_)manta|mobula/.test(family)) r = 3;
  else if (/whale|orca|dolphin|beluga|manatee|dugong|turtle|sunfish|marlin|sailfish|swordfish|(^|_)ray($|_)/.test(family)) r = 2;
  else r = 1;
  RANK.set(ck, r);
  return r;
}
/** 배를 바닥에 대고 사는 몸 — 배 밑엔 자리가 없어 등에 붙는다 */
export const hostLow = (family: string, key = family) => { const h = habitOf(habitKey(family, key)); return h.hug !== undefined && h.hug < 0.35; };

/** 이 숙주가 얼마나 좋은가 — 클수록 좋다. 순서가 배열 순서에 기대지 않게 크기까지 넣고, 같으면 부르는 쪽이 id 작은 쪽을 고른다 */
export function hostScore(family: string, key: string, hostL: number, riderL: number): number {
  const r = hostRank(family, key);
  if (!r || !(hostL >= riderL * HOST_RATIO)) return 0;
  return r * 100 + Math.min(99, hostL);
}

/** 붙는 자리 — x = 숙주 몸 가운데에서 앞(+)으로 몸길이 배, a = 배 한가운데(0)에서 옆(±)으로 돌아간 각(rad, π = 등).
 *  한 마리가 제 몫의 두 자리(앞 · 뒤)를 번갈아 쓴다 — 셋이 붙어도 자리가 겹치지 않는다 */
export type RideSlot = { x: number; a: number };
export const BELLY_SLOTS: readonly RideSlot[] = [{ x: 0.12, a: 0 }, { x: -0.08, a: 0 }, { x: 0.02, a: 0.85 }, { x: -0.14, a: 0.7 }, { x: 0.02, a: -0.85 }, { x: -0.14, a: -0.7 }];
export const BACK_SLOTS: readonly RideSlot[] = [{ x: 0.14, a: Math.PI }, { x: -0.12, a: Math.PI }, { x: 0.02, a: Math.PI - 0.6 }, { x: -0.14, a: Math.PI - 0.5 }, { x: 0.02, a: Math.PI + 0.6 }, { x: -0.14, a: Math.PI + 0.5 }];

const mix = (a: number, b: number) => {
  let h = Math.imul((a | 0) ^ Math.imul((b | 0) + 0x632be5ab, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** 한 바퀴(초) 가운데 떨어져 있는 시간 */
export const RIDE_CYCLE = 50, RIDE_OFF = 7;
export type RidePhase = { /** 붙어 있으려 하나 */ on: boolean; /** 자리 번호 */ slot: number; /** 떨어져 있는 동안의 진행(0 ~ 1, 붙어 있으면 0) */ off: number };
/** 지금 붙어 있을 때인가 · 몇 번 자리인가. nth = 같은 숙주에 붙은 순서(0 ~ 2). (id, nth, 시각)만의 함수 */
export function ridePhase(id: number, nth: number, t: number, out: RidePhase = { on: true, slot: 0, off: 0 }): RidePhase {
  const P = RIDE_CYCLE, x = Math.max(0, t) / P + mix(id, 11) * 0.8, n = Math.floor(x), f = (x - n) * P;
  out.on = f < P - RIDE_OFF; out.off = out.on ? 0 : (f - (P - RIDE_OFF)) / RIDE_OFF;
  // 떨어져 있는 동안의 가운데에서 다음 자리로 바뀐다 — 다시 붙을 곳 옆으로 헤엄쳐 간다
  out.slot = (nth % RIDERS_PER_HOST) * 2 + ((n + (out.off > 0.5 ? 1 : 0)) & 1);
  return out;
}

/** 숙주 몸통의 어림 반지름(몸길이 배) — 살갗을 재기 전 · 모델이 아직 안 왔을 때 쓴다 */
export const HOST_GIRTH = 0.13;
/** 숙주 가운데에서 붙는 자리까지(숙주 몸 기준 좌표: 앞 x · 위 y · 옆 z, 월드 길이). 떨어져 있는 동안은 붙는 물고기 몸길이만큼 더 벌어진다 */
export function slotOffset(slot: RideSlot, hostL: number, riderL: number, off: number, out: { x: number; y: number; z: number }) {
  const away = off > 0 ? Math.sin(Math.PI * Math.min(1, off)) * riderL * 1.1 : 0, r = hostL * HOST_GIRTH + riderL * 0.12 + away;
  out.x = slot.x * hostL - riderL * 0.36 + (off > 0 ? Math.sin(Math.PI * 2 * off) * riderL * 0.7 : 0);
  out.y = -Math.cos(slot.a) * r; out.z = Math.sin(slot.a) * r;
  return out;
}

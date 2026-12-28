/** 사냥시키기(2026-12-28) [사용자: "범고래나 북극곰은 공격성이 높으니까 누를떄마다 제일 약한놈 1마리씩 잡아먹는다거라 하는 기믹"
 *  → 고른 값: 물고기 카드의 '사냥시키기' 버튼 · 사냥꾼 한 마리당 하루 3번]
 *  · 저절로 일어나는 사냥(predation.ts 의 PREDATORS — 배고플 때 하루 다섯 기회)과 다른 표다. 거기에 넣으면 모든 수조에서 범고래가 저절로 물고기를 없애기 시작하고,
 *    표를 모르는 옛 앱과 정산 결과가 갈린다. 여기는 사람이 누를 때만 일어난다.
 *  · 제일 약한 놈 = 등급이 낮은 것 → 몸이 작은 것 → 먼저 들어온 것(id). 난수가 없어 카드가 보여 준 먹이가 그대로 먹힌다.
 *  · 안 먹히는 것: 저보다 큰 것(몸길이 절반 초과) · 같은 종 · 왕관(주인) · 이무기의 못 개체 · 붙어 사는 종(빨판상어) · 이벤트 개체(갓파 · 유진)
 *  · 센 수는 섬 맨 위 칸 s.aquaHunt = { day, n: { 물고기 id: 번 } } — 옛 앱이 s.aquarium · s.aquaPlus 를 다시 지어도 남는다. 날은 앞으로만 간다(폰 날짜를 되돌려도 다시 안 열린다).
 *  순수 — three · 화면 없음. 저장 동작은 aquarium.ts 의 huntNow */
import { isEventFamily } from "./eventfish.ts";
import { isImugiFamily } from "./imugifamilies.ts";
import { PREY_RATIO, type MealFish } from "./predation.ts";
import { SPOT_RIDERS } from "./spotfamilies.ts";
import type { IslandState } from "./island.ts";

/** 시키면 사냥하는 종 — 먹이사슬 맨 위의 둘 */
export const HUNT_CALLERS: ReadonlySet<string> = new Set(["orca", "polar_bear"]);
export const HUNT_CALLS_PER_DAY = 3;
export const isHuntCaller = (family: string | undefined): boolean => !!family && HUNT_CALLERS.has(family);

/** grade — 등급 차례(0 = 흔함) */
export type HuntPrey = MealFish & { grade: number };

export function canHuntDown(pred: MealFish, prey: MealFish): boolean {
  if (pred.id === prey.id || !isHuntCaller(pred.family) || pred.stage === 0) return false;
  if (prey.crown || prey.family === pred.family || isImugiFamily(prey.family) || SPOT_RIDERS.has(prey.family) || isEventFamily(prey.family)) return false;
  return prey.cm > 0 && pred.cm > 0 && prey.cm <= pred.cm * PREY_RATIO;
}
/** 이 사냥꾼이 다음에 잡아먹을 한 마리 — 없으면 null */
export function weakestPrey<P extends HuntPrey>(pred: MealFish, fish: readonly P[]): P | null {
  let best: P | null = null;
  for (const q of fish) {
    if (!canHuntDown(pred, q)) continue;
    if (!best || q.grade < best.grade || (q.grade === best.grade && (q.cm < best.cm || (q.cm === best.cm && q.id < best.id)))) best = q;
  }
  return best;
}

type HuntLog = { day: string; n: Record<string, number> };
export function huntLogOf(st: Pick<IslandState, "aquaHunt">): HuntLog {
  const raw = st.aquaHunt as { day?: unknown; n?: unknown } | undefined;
  const n: Record<string, number> = {};
  if (raw && typeof raw === "object" && raw.n && typeof raw.n === "object" && !Array.isArray(raw.n))
    for (const [k, v] of Object.entries(raw.n as Record<string, unknown>)) if (/^\d+$/.test(k) && typeof v === "number" && v > 0) n[k] = Math.min(HUNT_CALLS_PER_DAY, Math.floor(v));
  return { day: raw && typeof raw.day === "string" && /^\d{4}-\d\d-\d\d$/.test(raw.day) ? raw.day : "", n };
}
/** 오늘 남은 횟수 — 저장된 날이 오늘보다 뒤면(시계를 되돌렸다) 그 날의 수를 그대로 쓴다 */
export function huntCallsLeft(st: Pick<IslandState, "aquaHunt">, id: number, today: string): number {
  const log = huntLogOf(st);
  return log.day >= today ? Math.max(0, HUNT_CALLS_PER_DAY - (log.n[String(id)] ?? 0)) : HUNT_CALLS_PER_DAY;
}
/** 한 번 썼다고 적은 칸 */
export function noteHuntCall(st: Pick<IslandState, "aquaHunt">, id: number, today: string): HuntLog {
  const log = huntLogOf(st), keep = log.day >= today;
  return { day: keep ? log.day : today, n: { ...(keep ? log.n : {}), [String(id)]: (keep ? log.n[String(id)] ?? 0 : 0) + 1 } };
}

/** 사냥시키기(2026-12-28) [사용자: "범고래나 북극곰은 공격성이 높으니까 누를떄마다 제일 약한놈 1마리씩 잡아먹는다거라 하는 기믹"
 *  → 고른 값: 물고기 카드의 '사냥시키기' 버튼 · 사냥꾼 한 마리당 하루 3번]
 *  · 저절로 일어나는 사냥(predation.ts 의 PREDATORS — 배고플 때 하루 다섯 기회)과 다른 표다. 거기에 넣으면 모든 수조에서 범고래가 저절로 물고기를 없애기 시작하고,
 *    표를 모르는 옛 앱과 정산 결과가 갈린다. 여기는 사람이 누를 때만 일어난다.
 *  · 2026-12-29 [사용자: "사냥할 수 있는 개체는 고를 수 있었으면 좋겠어" → "크기 상관없이 전부"] 먹이는 사람이 고른다(aquarium.ts huntChoices).
 *    작은 놈은 바로 먹히고, 비슷하거나 큰 놈이면 싸움이 되어 지면 사냥꾼이 먹힌다(lib/brawl.ts). 그 전엔 '제일 약한 한 마리'만 먹었다.
 *  · 센 수(싸움 붙이기도 같은 칸에 센다)는 섬 맨 위 칸 s.aquaHunt = { day, n: { 물고기 id: 번 } } — 옛 앱이 s.aquarium · s.aquaPlus 를 다시 지어도 남는다. 날은 앞으로만 간다(폰 날짜를 되돌려도 다시 안 열린다).
 *  순수 — three · 화면 없음. 저장 동작은 aquarium.ts 의 huntNow */
import type { IslandState } from "./island.ts";

/** 시키면 사냥하는 종 — 먹이사슬 맨 위의 둘 */
export const HUNT_CALLERS: ReadonlySet<string> = new Set(["orca", "polar_bear"]);
export const HUNT_CALLS_PER_DAY = 3;
export const isHuntCaller = (family: string | undefined): boolean => !!family && HUNT_CALLERS.has(family);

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

// 잡은 것을 정한 뒤 알려 줄 소식 — 하트가 늘었는데 말하지 않으면 왜 늘었는지 모른다. 순수.
import { POINTS_PER_LEVEL, SPOTS, type FishResult } from "./fishing.ts";
import { EXPED_NAME } from "./fishingworld.ts";
import { BOATS } from "./voyage.ts";

const between = (n: number, level: number, up: number) => n > level - up && n <= level;
/** 이번에 레벨이 올라 새로 열린 낚시터(level 은 오른 뒤의 레벨) */
export const openedSpots = (level: number, up: number) => (up > 0 ? SPOTS.filter((s) => between(s.minLevel, level, up)) : []);
export const openedBoats = (level: number, up: number) => (up > 0 ? BOATS.filter((b) => between(b.level, level, up)) : []);

export function catchNews(r: FishResult | null, level: number): string[] {
  if (!r?.ok) return []; const out: string[] = [], won = (n: number | undefined) => (n ?? 0).toLocaleString();
  if (r.levelUp > 0) out.push(`낚시 레벨 ${level}! 가게에서 능력치 ${r.levelUp * POINTS_PER_LEVEL}점을 올려요`);
  for (const s of openedSpots(level, r.levelUp)) out.push(`새 낚시터 ${s.name} 열림`);
  for (const b of openedBoats(level, r.levelUp)) out.push(`새 배 ${b.name} 살 수 있어요`);
  if (r.sizeNote) out.push(`${r.sizeNote === "top" ? "상대 기록을 넘었어요" : "내 최고 크기"}${r.sizeCoins ? ` · 하트 +${won(r.sizeCoins)}` : ""}`);
  if (r.exped?.length) out.push(`이번 주 원정 ${r.exped.map((k) => EXPED_NAME[k]).join(" · ")} 달성 · 하트 +${won(r.expedCoins)}`);
  if (r.request) out.push(`오늘의 의뢰 · 하트 +${won(r.request.coins)}`);
  return out;
}

/* 바다 여행에서 만나는 것(2026-12-17) — 낚시터의 주인 · 떠다니는 유리병 · 이무기의 못으로 가는 길. 순수 규칙만(화면은 VoyageGame, 3D 는 voyage3d/bossfish · flotsam).
 * 겨루고 담고 여는 규칙은 전부 기존 함수다 — 여기는 '어디서 · 언제 만나나'만 정한다. */
import type { IslandState } from "./island.ts";
import { bossWhy, fishingOf, type FishResult } from "./fishing.ts";
import { bottlesOf, catchable, type Bottle } from "./fishbottle.ts";
import { awakeBossAt, bossRecOf } from "./fishmastery.ts";
import { bossAt, bossHp, type BossRecord, type FishBoss } from "./fishingworld.ts";
import { landSpecial, specialCatch, type SpecialCtx } from "./fishplus.ts";
import { DEEP, PLACES, groundAt, placeAt } from "./voyage.ts";

/* ── 낚시터의 주인 ── */

/** why 지금 도전할 수 없는 까닭(없으면 null) · here 앞바다에 나와 있나(레벨이 모자라거나 쉬는 동안은 안 보인다) */
export type MetBoss = { boss: FishBoss; rec: BossRecord | undefined; hp: number; why: string | null; here: boolean };
const meet = (st: IslandState, boss: FishBoss, who: string, today: string): MetBoss => {
  const rec = bossRecOf(st, boss.key), why = bossWhy(st, boss, who, today);
  return { boss, rec, hp: bossHp(rec, today), why, here: fishingOf(st).level >= boss.level && !(rec?.until && rec.until > today) };
};
/** 이 낚시터의 주인 — 쉬는 동안엔 각성한 주인(숙련도 ★5)이 나와 있으면 그쪽 */
export function metBoss(st: IslandState, place: string | null, who: string, today: string): MetBoss | null {
  const base = place ? bossAt(place) : undefined; if (!base) return null;
  const a = meet(st, base, who, today); if (a.here) return a;
  const up = awakeBossAt(st, base.spot), b = up ? meet(st, up, who, today) : null;
  return b?.here ? b : a;
}
/** 주인이 나와 있는 낚시터 전부 — 지도의 왕관 · 앞바다의 주인 */
export const bossesOut = (st: IslandState, who: string, today: string): { place: string; met: MetBoss }[] =>
  PLACES.flatMap((p) => { const met = metBoss(st, p.key, who, today); return met?.here ? [{ place: p.key, met }] : []; });
/** 바다에 보이는 몸길이(m) — 실제 크기로는 청계천 주인(19.5cm)이 안 보인다. 크기 차례는 지킨다 */
export const bossLength = (cm: number) => Math.round(Math.max(3.6, Math.min(9, 2.9 + Math.sqrt(Math.max(1, cm) / 100) * 1.75)) * 10) / 10;

/* ── 떠다니는 유리병 ── */

/** 상대가 띄운 지 이만큼 지난 병은 바다에도 떠 있다 — 던져서 건지는 길(나이만큼 확률이 오른다)도 그대로다 */
export const BOTTLE_FLOAT_MS = 3_600_000;
export function floatingBottle(st: IslandState, who: string, couple: boolean, now: number): Bottle | null {
  return bottlesOf(st).filter((b) => catchable(b, { who, couple }) && now - b.at >= BOTTLE_FLOAT_MS).sort((a, b) => a.at - b.at)[0] ?? null;
}
const hash = (s: string, k: number) => { let h = 2166136261 ^ Math.imul(k, 374761393); for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** 병이 떠 있는 자리 — 지금 배에서 60 ~ 170m, 깊은 물 · 낚시 자리 밖. 같은 병 · 같은 출발 자리면 늘 같은 곳 */
export function bottleSpot(id: string, from: { x: number; z: number }): { x: number; z: number } | null {
  for (let k = 0; k < 60; k++) {
    const a = hash(id, k * 2 + 1) * Math.PI * 2, r = 60 + 110 * hash(id, k * 2 + 2), x = from.x + Math.cos(a) * r, z = from.z + Math.sin(a) * r;
    if (groundAt(x, z) < Math.max(-9, DEEP) && !placeAt(x, z)) return { x, z };
  }
  return null;
}
/** 배로 다가가 건졌다 — 낚아서 연 것과 같은 길이라 같은 병은 한 번만 열린다 */
export const openFloating = (st: IslandState, id: string, ctx: SpecialCtx): FishResult => landSpecial(st, specialCatch("bottle", id, "유리병"), ctx);

/* ── 이무기의 못 ── */

/** 못으로 들어가는 낚시터 — 제주 용연은 제주 문섬 앞에 닻을 내리면 갈 수 있다(새 섬을 만들면 물살 · 길 · 지도가 모두 바뀐다) */
export const IMUGI_GATE = "reef";

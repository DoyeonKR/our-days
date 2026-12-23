/* 바다 대포 종류 — 표 · 사기 · 고르기(2026-12-23 "대포 종류 를 많이 추가해줘 마지막에 레이저까지").
 *  · 얻는 법: 배처럼 낚시 레벨이 되면 우리 항구에서 하트로 산다(사용자 결정). 한 번 사면 계속 가진다.
 *  · 성능: 뒤로 갈수록 강하다(사용자 결정) — 사거리 · 장전 · 명중 · 한 방 피해 · 날아가는 시간이 다르고, 레이저는 쏘는 순간 닿는다.
 *  · 가진 대포는 커플이 같이(하트가 같이라서 — 배와 같다), 단 대포는 사람마다 따로 고른다.
 *  · 저장은 fishPlus.guns — 항해 칸(voyage) 안에 두면 옛 앱이 아는 칸으로 다시 지으며 지운다(옷장과 같은 까닭).
 *  · 체력(3) · 침몰 · 하트 없음은 그대로다(seacannon.ts). 한 방에 가라앉히는 대포는 없다(피해는 1 아니면 2).
 *
 *  ⚠ 옛 화면(2026-12-23 첫 대포판)과 섞여도 깨지지 않게 지키는 테두리 — 옛 화면은 대포 종류를 모른다:
 *    같은 사람의 포탄을 1.9초 안에 다시 받으면 버리고(OLD_HEAR_MS), 두 배 사이가 264m 를 넘으면 버린다(OLD_FAIR_M).
 *    그래서 장전은 2.2초 아래로, 사거리는 230m 위로 만들지 않는다(seaguns.test 가 잠근다).
 *    옛 화면은 어떤 대포에 맞아도 피해 1 · 포탄 1.2초로 그린다 — 새 화면끼리만 종류대로 보인다. */
import type { IslandState } from "./island.ts";
import { fishingOf, type GearResult } from "./fishing.ts";
import { fishPlusOf, withFishPlus } from "./fishplus.ts";

/** 쏘는 모양 — 포탄 하나 · 둘 · 큰 포탄(높이 뜬다) · 로켓 · 전자탄(곧게 빠르다) · 빛줄기(바로 닿는다) */
export type GunShot = "ball" | "twin" | "shell" | "rocket" | "bolt" | "beam";
/** range 사거리(m) · reload 장전(초) · aim 명중 덤(확률에 더한다) · dmg 한 방 피해 · fly 닿기까지(초, 모든 화면이 같다) */
export type GunKind = { key: string; name: string; /** 버튼에 쓰는 짧은 이름 */ tag: string; /** 맞은 사람에게 보이는 말("…님의 ○○에 맞았어요") */ ammo: string; level: number; price: number; range: number; reload: number; aim: number; dmg: 1 | 2; fly: number; shot: GunShot; note: string };

export const GUNS: readonly GunKind[] = [
  { key: "wood", name: "나무 대포", tag: "대포", ammo: "포탄", level: 1, price: 0, range: 140, reload: 2.6, aim: 0, dmg: 1, fly: 1.2, shot: "ball", note: "처음부터 달려 있는 대포" },
  { key: "iron", name: "무쇠 대포", tag: "무쇠", ammo: "포탄", level: 5, price: 1500, range: 155, reload: 2.5, aim: 0.03, dmg: 1, fly: 1.2, shot: "ball", note: "조금 더 멀리, 조금 더 빨리" },
  { key: "brass", name: "황동 대포", tag: "황동", ammo: "포탄", level: 9, price: 4500, range: 170, reload: 2.4, aim: 0.06, dmg: 1, fly: 1.15, shot: "ball", note: "잘 닦은 포신이라 더 잘 맞아요" },
  { key: "twin", name: "쌍열포", tag: "쌍열", ammo: "포탄", level: 13, price: 10000, range: 170, reload: 2.2, aim: 0.06, dmg: 1, fly: 1.15, shot: "twin", note: "포신이 둘이라 가장 빨리 다시 쏴요" },
  { key: "long", name: "장거리포", tag: "장거리", ammo: "포탄", level: 18, price: 20000, range: 215, reload: 2.6, aim: 0.12, dmg: 1, fly: 1.1, shot: "ball", note: "긴 포신으로 먼 배를 노려요" },
  { key: "rocket", name: "로켓포", tag: "로켓", ammo: "로켓", level: 23, price: 34000, range: 200, reload: 2.3, aim: 0.14, dmg: 1, fly: 0.8, shot: "rocket", note: "빠르게 날아가 피하기 어려워요" },
  { key: "mortar", name: "박격포", tag: "박격", ammo: "포탄", level: 29, price: 55000, range: 190, reload: 3.3, aim: 0.08, dmg: 2, fly: 1.6, shot: "shell", note: "느리지만 한 방에 체력 2칸" },
  { key: "rail", name: "전자포", tag: "전자", ammo: "전자탄", level: 36, price: 90000, range: 225, reload: 3, aim: 0.16, dmg: 2, fly: 0.35, shot: "bolt", note: "눈 깜짝할 새 닿는 체력 2칸짜리" },
  { key: "laser", name: "레이저포", tag: "레이저", ammo: "레이저", level: 44, price: 160000, range: 230, reload: 2.6, aim: 0.22, dmg: 2, fly: 0, shot: "beam", note: "쏘는 순간 닿아요 · 가장 멀리, 가장 정확하게" },
];
export const BASE_GUN = "wood";
const BY = new Map(GUNS.map((g) => [g.key, g]));
/** 모르는 이름 · 빈 값은 처음 대포다(옛 화면 · 틀린 소식) */
export const gunKey = (k: unknown): string => (typeof k === "string" && BY.has(k) ? k : BASE_GUN);
export const gunOf = (k: unknown): GunKind => BY.get(gunKey(k))!;
/** 옛 화면이 받아 주는 테두리(2026-12-23 첫 대포판의 FIRE_HEAR_MS · fireFair) — 표가 이 안에 있어야 섞여도 포탄이 버려지지 않는다 */
export const OLD_HEAR_MS = 1900, OLD_FAIR_M = 264;
/** 다 사는 값 */
export const GUNS_TOTAL = GUNS.reduce((a, g) => a + g.price, 0);

/** 고르는 화면의 막대 넷 — 0~1 */
export const gunBars = (g: GunKind): [string, number][] => [["사거리", g.range / 230], ["장전", 1 - (g.reload - 2) / 1.6], ["명중", 0.45 + g.aim * 2.5], ["피해", g.dmg / 2]];

/** own 가진 대포(커플이 같이) · use 사람마다 단 대포 */
export type GunRack = { own: string[]; use: Record<string, string> };
/** 읽기 — 모양이 틀린 칸은 버린다. 처음 대포는 늘 있다 */
export function gunRackOf(st: Pick<IslandState, "fishPlus">): GunRack {
  const v = (fishPlusOf(st).guns ?? {}) as { own?: unknown; use?: unknown };
  const own = [...new Set([BASE_GUN, ...(Array.isArray(v.own) ? v.own.filter((k): k is string => typeof k === "string" && BY.has(k)) : [])])];
  const use: GunRack["use"] = {};
  if (v.use && typeof v.use === "object" && !Array.isArray(v.use)) for (const [k, g] of Object.entries(v.use as Record<string, unknown>).slice(-4)) if (typeof g === "string" && own.includes(g)) use[k] = g;
  return { own, use };
}
/** 이 사람이 단 대포 */
export const gunFor = (st: Pick<IslandState, "fishPlus">, me: string): string => gunRackOf(st).use[me] ?? BASE_GUN;
const put = (st: IslandState, r: GunRack): IslandState => withFishPlus(st, { guns: r });
/** 고른 사람을 맨 뒤로(읽을 때 뒤의 넷만 남긴다) */
const wear = (r: GunRack, me: string | undefined, key: string): GunRack["use"] => { if (!me) return r.use; const rest = { ...r.use }; delete rest[me]; return { ...rest, [me]: key }; };
/** 대포를 못 사는 까닭 · 살 수 있으면 null */
export function gunBlock(st: IslandState, key: string): string | null {
  const g = BY.get(key); if (!g) return "없는 대포예요";
  if (gunRackOf(st).own.includes(key)) return "이미 가진 대포예요";
  if (fishingOf(st).level < g.level) return `낚시 Lv.${g.level}부터 달 수 있어요`;
  if (st.coins < g.price) return `하트가 ${(g.price - st.coins).toLocaleString()} 모자라요`;
  return null;
}
/** 사면 바로 단다 */
export function buyGun(st: IslandState, key: string, me?: string): GearResult {
  const why = gunBlock(st, key); if (why) return { ok: false, reason: why };
  const r = gunRackOf(st); return { ok: true, state: put({ ...st, coins: st.coins - gunOf(key).price }, { own: [...r.own, key], use: wear(r, me, key) }) };
}
export function pickGun(st: IslandState, key: string, me?: string): GearResult {
  const r = gunRackOf(st); if (!r.own.includes(key)) return { ok: false, reason: "아직 없는 대포예요" };
  return { ok: true, state: put(st, { own: r.own, use: wear(r, me, key) }) };
}

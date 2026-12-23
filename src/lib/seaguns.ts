/* 바다 대포 종류 — 표 · 사기 · 고르기(2026-12-23 "대포 종류 를 많이 추가해줘 마지막에 레이저까지").
 *  · 얻는 법: 배처럼 낚시 레벨이 되면 하트로 산다(사용자 결정). 한 번 사면 계속 가진다.
 *  · 성능: 비쌀수록 강하다(사용자 결정 "비싼 무기일수록 더 강하게") — 한 방 피해 · 초당 피해 · 명중 · 사거리가 표 순서대로 오른다(시험이 잠근다).
 *    장전 · 닿는 시간은 대포의 성격이다(박격포는 느리게 떨어지고, 레이저는 쏘는 순간 닿는다).
 *  · 산 대포 · 단 대포는 사람마다(사용자 결정 "커플이더라도 독립적으로") — fishPlus.dock(seadock.ts).
 *    그 전에 산 것(fishPlus.guns.own)은 누가 샀는지 몰라 둘 다 가진 것으로 친다. 새로 산 것은 거기에 더 쓰지 않는다.
 *  · 체력은 배마다 다르다(seacannon.ts 의 BOAT_HP — 뗏목 100 ~ 크루즈 300). 어떤 대포도 가득 찬 배를 한 방에 못 가라앉힌다
 *    (사용자 결정 "아무리 세도 두 방" — 가장 센 피해 82 < 가장 작은 체력 100).
 *
 *  ⚠ 옛 화면(2026-12-23 첫 대포판 · 아홉 대포 첫 판)과 섞여도 깨지지 않게 지키는 테두리 — 옛 화면은 대포 종류를 모른다:
 *    같은 사람의 포탄을 1.9초 안에 다시 받으면 버리고(OLD_HEAR_MS), 두 배 사이가 264m 를 넘으면 버린다(OLD_FAIR_M).
 *    그래서 장전은 2.2초 아래로, 사거리는 230m 위로 만들지 않는다(seaguns.test 가 잠근다).
 *    옛 화면은 체력 3칸에 피해 1(아홉 대포 첫 판은 1 또는 2)로 센다 — 새 화면끼리만 이 표대로 깎인다. */
import type { IslandState } from "./island.ts";
import { fishingOf, type GearResult } from "./fishing.ts";
import { fishPlusOf, withFishPlus } from "./fishplus.ts";
import { dockOf, withDock } from "./seadock.ts";

/** 쏘는 모양 — 포탄 하나 · 둘 · 큰 포탄(높이 뜬다) · 로켓 · 전자탄(곧게 빠르다) · 빛줄기(바로 닿는다) */
export type GunShot = "ball" | "twin" | "shell" | "rocket" | "bolt" | "beam";
/** range 사거리(m) · reload 장전(초) · aim 명중 덤(확률에 더한다) · dmg 한 방 피해(체력 점수 — 뗏목이 100) · fly 닿기까지(초, 모든 화면이 같다) */
export type GunKind = { key: string; name: string; /** 버튼에 쓰는 짧은 이름 */ tag: string; /** 맞은 사람에게 보이는 말("…님의 ○○에 맞았어요") */ ammo: string; level: number; price: number; range: number; reload: number; aim: number; dmg: number; fly: number; shot: GunShot; note: string };

export const GUNS: readonly GunKind[] = [
  { key: "wood", name: "나무 대포", tag: "대포", ammo: "포탄", level: 1, price: 0, range: 140, reload: 2.6, aim: 0, dmg: 34, fly: 1.2, shot: "ball", note: "처음부터 달려 있는 대포" },
  { key: "iron", name: "무쇠 대포", tag: "무쇠", ammo: "포탄", level: 5, price: 1500, range: 155, reload: 2.5, aim: 0.03, dmg: 38, fly: 1.2, shot: "ball", note: "조금 더 멀리, 조금 더 빨리" },
  { key: "brass", name: "황동 대포", tag: "황동", ammo: "포탄", level: 9, price: 4500, range: 170, reload: 2.4, aim: 0.06, dmg: 40, fly: 1.15, shot: "ball", note: "잘 닦은 포신이라 더 잘 맞아요" },
  { key: "twin", name: "쌍열포", tag: "쌍열", ammo: "포탄", level: 13, price: 10000, range: 175, reload: 2.2, aim: 0.08, dmg: 43, fly: 1.15, shot: "twin", note: "포신이 둘이라 가장 빨리 다시 쏴요" },
  { key: "long", name: "장거리포", tag: "장거리", ammo: "포탄", level: 18, price: 20000, range: 215, reload: 2.5, aim: 0.12, dmg: 50, fly: 1.1, shot: "ball", note: "긴 포신으로 먼 배를 노려요" },
  { key: "rocket", name: "로켓포", tag: "로켓", ammo: "로켓", level: 23, price: 34000, range: 218, reload: 2.3, aim: 0.16, dmg: 54, fly: 0.8, shot: "rocket", note: "빠르게 날아가 피하기 어려워요" },
  { key: "mortar", name: "박격포", tag: "박격", ammo: "포탄", level: 29, price: 55000, range: 221, reload: 2.9, aim: 0.17, dmg: 70, fly: 1.6, shot: "shell", note: "높이 떠서 무겁게 떨어져요" },
  { key: "rail", name: "전자포", tag: "전자", ammo: "전자탄", level: 36, price: 90000, range: 225, reload: 2.8, aim: 0.19, dmg: 76, fly: 0.35, shot: "bolt", note: "눈 깜짝할 새 닿아 크게 깎아요" },
  { key: "laser", name: "레이저포", tag: "레이저", ammo: "레이저", level: 44, price: 160000, range: 230, reload: 2.6, aim: 0.25, dmg: 82, fly: 0, shot: "beam", note: "쏘는 순간 닿아요 · 가장 세고, 가장 정확하게" },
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
/** 가장 센 한 방 */
export const GUN_DMG_MAX = Math.max(...GUNS.map((g) => g.dmg));

/** 고르는 화면의 막대 넷 — 0~1 */
export const gunBars = (g: GunKind): [string, number][] => [["사거리", g.range / 230], ["장전", 1 - (g.reload - 2) / 1.6], ["명중", 0.4 + g.aim * 2.4], ["피해", g.dmg / GUN_DMG_MAX]];

/** own 이 사람이 가진 대포(예전에 같이 산 것 + 제가 산 것) · use 예전 방식으로 적힌 사람마다 단 대포(옛 앱이 읽는다) */
export type GunRack = { own: string[]; use: Record<string, string> };
/** 예전에 같이 산 대포 · 옛 방식의 단 대포 — 모양이 틀린 칸은 버린다 */
function sharedRack(st: Pick<IslandState, "fishPlus">): GunRack {
  const v = (fishPlusOf(st).guns ?? {}) as { own?: unknown; use?: unknown };
  const own = [...new Set([BASE_GUN, ...(Array.isArray(v.own) ? v.own.filter((k): k is string => typeof k === "string" && BY.has(k)) : [])])];
  const use: GunRack["use"] = {};
  if (v.use && typeof v.use === "object" && !Array.isArray(v.use)) for (const [k, g] of Object.entries(v.use as Record<string, unknown>).slice(-4)) if (typeof g === "string" && own.includes(g)) use[k] = g;
  return { own, use };
}
/** 읽기 — me 를 주면 그 사람이 가진 대포(같이 산 것 + 제가 산 것). 처음 대포는 늘 있다 */
export function gunRackOf(st: Pick<IslandState, "fishPlus">, me?: string): GunRack {
  const r = sharedRack(st); return { own: [...new Set([...r.own, ...dockOf(st, me).guns.filter((k) => BY.has(k))])], use: r.use };
}
/** 이 사람이 단 대포 — 제 칸(dock)이 기준이고, 없으면 예전 방식의 칸 */
export const gunFor = (st: Pick<IslandState, "fishPlus">, me: string): string => { const r = gunRackOf(st, me), g = dockOf(st, me).gun; return g && r.own.includes(g) ? g : r.use[me] ?? BASE_GUN; };
/** 고른 사람을 맨 뒤로(읽을 때 뒤의 넷만 남긴다) */
const wear = (r: GunRack, me: string | undefined, key: string): GunRack["use"] => { if (!me) return r.use; const rest = { ...r.use }; delete rest[me]; return { ...rest, [me]: key }; };
/** 대포를 못 사는 까닭 · 살 수 있으면 null */
export function gunBlock(st: IslandState, key: string, me?: string): string | null {
  const g = BY.get(key); if (!g) return "없는 대포예요";
  if (gunRackOf(st, me).own.includes(key)) return "이미 가진 대포예요";
  if (fishingOf(st).level < g.level) return `낚시 Lv.${g.level}부터 달 수 있어요`;
  if (st.coins < g.price) return `하트가 ${(g.price - st.coins).toLocaleString()} 모자라요`;
  return null;
}
/** 사면 바로 단다. 산 사람만 갖는다(me 가 없으면 예전처럼 같이 — 시험 · 옛 길) */
export function buyGun(st: IslandState, key: string, me?: string): GearResult {
  const why = gunBlock(st, key, me); if (why) return { ok: false, reason: why };
  const paid = { ...st, coins: st.coins - gunOf(key).price };
  if (me) return { ok: true, state: withDock(paid, me, { guns: [...dockOf(st, me).guns, key], gun: key }) };
  const r = sharedRack(st); return { ok: true, state: withFishPlus(paid, { guns: { own: [...r.own, key], use: r.use } }) };
}
/** 가진 대포로 바꿔 단다. 예전에 같이 산 대포면 옛 칸에도 적는다(옛 앱도 같은 대포를 본다) */
export function pickGun(st: IslandState, key: string, me?: string): GearResult {
  if (!gunRackOf(st, me).own.includes(key)) return { ok: false, reason: "아직 없는 대포예요" };
  const r = sharedRack(st), next = r.own.includes(key) ? withFishPlus(st, { guns: { own: r.own, use: wear(r, me, key) } }) : st;
  return { ok: true, state: me ? withDock(next, me, { gun: key }) : next };
}

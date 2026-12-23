/* 바다 대포 — 순수 규칙(2026-12-23 "대포 달아서 상대방 배 공격하기 · 침몰되면 리스폰 포인트에서 다시 살아나는거야").
 *  · 명중은 쏜 사람이 쏘는 순간 한 번 정해 소식에 싣는다. 배 자리는 3~4초에 한 번만 와서 화면마다 몇 m 씩 다르다 —
 *    좌표를 보내 각자 판정하면 두 화면이 갈린다. 포탄은 화면마다 '그 배가 보이는 자리'로 날아가 같은 순간에 닿는다.
 *  · 체력 · 침몰은 맞은 사람만 안다. 가라앉으면 예전 가라앉기 소식(k)에 쏜 사람(b)만 얹는다 — 대포를 모르는 옛 화면은 그냥 안 맞는 배다.
 *  · 누구나 맞는다(항해 중 · 낚시 중 — 사용자 결정). 안 맞는 때: 대결 중 · 옷 갈아입는 중 · 가라앉는 중 · 되살아난 직후 · 우리 항구 앞바다.
 *  · 하트 · 경험치 · 확률은 모른다(연출뿐 — 사용자 결정). 낚시 판(voyageround · fishingmodes)도 모른다.
 */
import { HOME_KEY, startPose } from "./voyage.ts";
import { isTag } from "./searoom.ts";

/** 체력(맞을 수 있는 횟수) · 사거리(m) · 장전(초) · 포탄이 나는 시간(초 — 모든 화면이 같다) */
export const GUN_HP = 3, GUN_RANGE = 140, GUN_RELOAD_S = 2.6, GUN_FLY_S = 1.2;
/** 되살아난 뒤 안 맞는 시간 · 안 맞고 버티면 한 칸 고쳐지는 시간 · 우리 항구 앞바다(안전한 곳) 반지름 · 겨눌 배가 없을 때 포탄이 나가는 거리 */
export const GUN_SHIELD_S = 10, GUN_MEND_S = 25, HARBOR_R = 160, GUN_FREE_M = 90;
/** 같은 사람의 포탄을 다시 받아 주는 간격(장전보다 조금 짧게 — 늦게 온 소식을 버리지 않게) */
export const FIRE_HEAR_MS = GUN_RELOAD_S * 1000 - 700;

/** 맞을 확률 — 가까울수록 · 상대가 느릴수록 잘 맞는다(질주하면 피하기 쉽다). dist m · speed m/s */
export const hitOdds = (dist: number, speed: number) => Math.max(0.2, Math.min(0.95, 1.05 - 0.55 * (Math.max(0, dist) / GUN_RANGE) - 0.012 * Math.max(0, speed)));

const HOME = startPose(HOME_KEY);
/** 우리 항구 앞바다 — 여기서는 쏘지도 맞지도 않는다(되살아나자마자 다시 맞지 않게) */
export const inHarbor = (x: number, z: number) => Math.hypot(x - HOME.x, z - HOME.z) < HARBOR_R;

export type GunTarget = { t: string; x: number; z: number; v: number; /** 가라앉는 중 · 사라진 배 */ down?: boolean };
/** 겨눌 배 — 사거리 안에서 가장 가까운 배. 가라앉는 배 · 항구 앞바다의 배는 겨누지 않는다 */
export function pickTarget(me: { x: number; z: number }, list: readonly GunTarget[]): { t: string; dist: number; v: number } | null {
  let best: { t: string; dist: number; v: number } | null = null;
  for (const o of list) { if (o.down || inHarbor(o.x, o.z)) continue; const d = Math.hypot(o.x - me.x, o.z - me.z); if (d <= GUN_RANGE && (!best || d < best.dist)) best = { t: o.t, dist: d, v: o.v }; }
  return best;
}

/** 내 배의 몸 — hp 는 남은 체력, at 은 마지막으로 맞거나 고친 때(초), shield 는 이때까지 안 맞는다 */
export type Hull = { hp: number; at: number; shield: number };
export const newHull = (now: number, shield = false): Hull => ({ hp: GUN_HP, at: now, shield: shield ? now + GUN_SHIELD_S : 0 });
export const hullSafe = (h: Hull, now: number) => now < h.shield;
export const hullHit = (h: Hull, now: number): Hull => ({ ...h, hp: Math.max(0, h.hp - 1), at: now });
/** 안 맞고 GUN_MEND_S 를 버티면 한 칸 고쳐진다 */
export const hullMend = (h: Hull, now: number): Hull => (h.hp >= GUN_HP || h.hp <= 0 || now - h.at < GUN_MEND_S ? h : { ...h, hp: h.hp + 1, at: now });
/** 내가 쏘면 보호는 끝난다(보호받으며 쏘지 못하게) */
export const hullFired = (h: Hull): Hull => (h.shield ? { ...h, shield: 0 } : h);

/** 쏜 소식 — v 는 겨눈 사람 이름표(없으면 허공에 쏜 것), h 는 맞았나 */
export const packFire = (to: string | null, hit: boolean) => (to ? { k: "f" as const, v: to, h: hit ? 1 : 0 } : { k: "f" as const });
export function readFire(o: Record<string, unknown>): { to: string | null; hit: boolean } | null {
  if (o.v === undefined) return { to: null, hit: false };
  if (!isTag(o.v) || (o.h !== 0 && o.h !== 1)) return null;
  return { to: o.v, hit: o.h === 1 };
}
/** 받은 포탄이 말이 되는 거리인가 — 내 화면의 두 배 사이가 사거리보다 한참 멀면 버린다(자리가 몇 초 늦는 만큼은 봐준다) */
export const fireFair = (dist: number) => dist <= GUN_RANGE * 1.6 + 40;

export type GunNo = "reload" | "harbor" | "busy";
export const GUN_NO: Record<GunNo, string> = { reload: "장전 중이에요", harbor: "우리 항구 앞바다에서는 대포를 쏠 수 없어요", busy: "지금은 쏠 수 없어요" };
export const gunHitLine = (n: string, hp: number) => `${n}님의 포탄에 맞았어요 · 남은 체력 ${hp}`;
export const gunSunkLine = (n: string) => `${n}님의 포탄에 배가 가라앉았어요`;
/** a 가 null 이면 내가 가라앉힌 것 */
export const gunKillLine = (a: string | null, b: string) => (a === null ? `${b}님의 배를 가라앉혔어요!` : `${a}님이 ${b}님의 배를 가라앉혔어요`);
export const GUN_BACK_LINE = `우리 항구에서 다시 출발해요 · ${GUN_SHIELD_S}초 동안은 맞지 않아요`;

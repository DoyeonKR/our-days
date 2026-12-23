/* 바다 대포 — 순수 규칙(2026-12-23 "대포 달아서 상대방 배 공격하기 · 침몰되면 리스폰 포인트에서 다시 살아나는거야").
 *  · 명중은 쏜 사람이 쏘는 순간 한 번 정해 소식에 싣는다. 배 자리는 3~4초에 한 번만 와서 화면마다 몇 m 씩 다르다 —
 *    좌표를 보내 각자 판정하면 두 화면이 갈린다. 포탄은 화면마다 '그 배가 보이는 자리'로 날아가 같은 순간에 닿는다.
 *  · 체력 · 침몰은 맞은 사람이 정한다(배마다 체력이 다르다 — BOAT_HP). 남은 체력은 백분율로 위치 소식(q)에 얹어 알린다 — 겨눈 배의 막대. 가라앉으면 예전 가라앉기 소식(k)에 쏜 사람(b)만 얹는다 — 대포를 모르는 옛 화면은 그냥 안 맞는 배다.
 *  · 누구나 맞는다(항해 중 · 낚시 중 — 사용자 결정). 안 맞는 때: 대결 중 · 옷 갈아입는 중 · 가라앉는 중 · 되살아난 직후 · 우리 항구 앞바다.
 *  · 하트 · 경험치 · 확률은 모른다(연출뿐 — 사용자 결정). 낚시 판(voyageround · fishingmodes)도 모른다.
 *  · 대포 종류(seaguns.ts — 2026-12-23)마다 사거리 · 장전 · 명중 · 피해 · 닿는 시간이 다르다. 아래 GUN_* 는 처음 대포의 값이고,
 *    종류를 안 넘기면 처음 대포로 센다. 쏜 소식(f)의 g 가 그 포탄의 규칙이다 — 모르는 값 · 빈 값은 처음 대포(옛 화면).
 */
import { BOATS, HOME_KEY, boatOf, startPose } from "./voyage.ts";
import { isTag } from "./searoom.ts";
import { BASE_GUN, gunKey, gunOf, type GunKind } from "./seaguns.ts";

/** 처음 배(뗏목)의 체력 · 사거리(m) · 장전(초) · 포탄이 나는 시간(초 — 모든 화면이 같다) */
export const GUN_HP = BOATS[0].hp, GUN_RANGE = 140, GUN_RELOAD_S = 2.6, GUN_FLY_S = 1.2;
/** 배마다의 체력(2026-12-23 "비싼 배일수록 체력도 더 많아지는 구조") — 배 표(voyage.ts BOATS 의 hp)가 정본이다. 모르는 배는 뗏목 */
export const BOAT_HP: Readonly<Record<string, number>> = Object.fromEntries(BOATS.map((b) => [b.key, b.hp]));
export const boatHp = (key: string | null | undefined): number => boatOf(key).hp;
/** 되살아난 뒤 안 맞는 시간 · 안 맞고 버티면 체력의 3분의 1이 고쳐지는 시간 · 우리 항구 앞바다(안전한 곳) 반지름 · 겨눌 배가 없을 때 포탄이 나가는 거리 */
export const GUN_SHIELD_S = 10, GUN_MEND_S = 25, HARBOR_R = 160, GUN_FREE_M = 90;
/** 같은 사람의 포탄을 다시 받아 주는 간격(장전보다 조금 짧게 — 늦게 온 소식을 버리지 않게) */
export const FIRE_HEAR_MS = GUN_RELOAD_S * 1000 - 700;
/** 대포마다의 그 간격 · 보내는 쪽이 지키는 간격(화면의 장전보다 조금 짧게) */
export const fireHearMs = (g: Pick<GunKind, "reload">) => g.reload * 1000 - 700, fireSendMs = (g: Pick<GunKind, "reload">) => g.reload * 1000 - 300;

/** 맞을 확률 — 가까울수록 · 상대가 느릴수록 잘 맞는다(질주하면 피하기 쉽다). dist m · speed m/s */
export const hitOdds = (dist: number, speed: number, g: Pick<GunKind, "range" | "aim"> = BASE) => Math.max(0.2, Math.min(0.95, 1.05 + g.aim - 0.55 * (Math.max(0, dist) / g.range) - 0.012 * Math.max(0, speed)));

const BASE = gunOf(BASE_GUN);
const HOME = startPose(HOME_KEY);
/** 우리 항구 앞바다 — 여기서는 쏘지도 맞지도 않는다(되살아나자마자 다시 맞지 않게) */
export const inHarbor = (x: number, z: number) => Math.hypot(x - HOME.x, z - HOME.z) < HARBOR_R;

export type GunTarget = { t: string; x: number; z: number; v: number; /** 가라앉는 중 · 사라진 배 */ down?: boolean };
/** 겨눌 배 — 사거리 안에서 가장 가까운 배. 가라앉는 배 · 항구 앞바다의 배는 겨누지 않는다 */
export function pickTarget(me: { x: number; z: number }, list: readonly GunTarget[], range = GUN_RANGE): { t: string; dist: number; v: number } | null {
  let best: { t: string; dist: number; v: number } | null = null;
  for (const o of list) { if (o.down || inHarbor(o.x, o.z)) continue; const d = Math.hypot(o.x - me.x, o.z - me.z); if (d <= range && (!best || d < best.dist)) best = { t: o.t, dist: d, v: o.v }; }
  return best;
}

/** 내 배의 몸 — hp 는 남은 체력, max 는 그 배의 가득 찬 체력, at 은 마지막으로 맞거나 고친 때(초), shield 는 이때까지 안 맞는다 */
export type Hull = { hp: number; max: number; at: number; shield: number };
export const newHull = (now: number, shield = false, max = GUN_HP): Hull => ({ hp: max, max, at: now, shield: shield ? now + GUN_SHIELD_S : 0 });
export const hullSafe = (h: Hull, now: number) => now < h.shield;
/** dmg — 그 대포의 한 방 피해(seaguns 의 dmg). 한 방은 그 배의 가득 찬 체력보다 늘 작다 — 가득 찬 몸이 한 방에 가라앉는 일은 없다 */
export const hullHit = (h: Hull, now: number, dmg = 34): Hull => ({ ...h, hp: Math.max(0, h.hp - Math.max(1, Math.min(h.max - 1, Math.round(dmg)))), at: now });
/** 안 맞고 GUN_MEND_S 를 버티면 가득 찬 체력의 3분의 1이 고쳐진다(큰 배도 다 고치는 데 걸리는 시간은 같다) */
export const hullMend = (h: Hull, now: number): Hull => (h.hp >= h.max || h.hp <= 0 || now - h.at < GUN_MEND_S ? h : { ...h, hp: Math.min(h.max, h.hp + Math.ceil(h.max / 3)), at: now });
/** 배를 갈아탔다 — 남은 비율을 그대로 옮긴다(체력이 낮을 때 큰 배로 갈아타 고치지 못하게) */
export const hullSwap = (h: Hull, max: number): Hull => (h.max === max ? h : { ...h, max, hp: h.hp <= 0 ? 0 : Math.max(1, Math.round((h.hp / h.max) * max)) });
/** 남은 체력을 백분율로(1 ~ 100, 가라앉았으면 0) — 위치 소식의 q 칸에 싣는다. 다른 사람은 이 값으로 겨눈 배의 체력 막대를 그린다 */
export const hpPct = (hp: number, max: number): number => (hp <= 0 || !(max > 0) ? 0 : Math.max(1, Math.min(100, Math.round((hp / max) * 100))));
export const hullPct = (h: Hull): number => hpPct(h.hp, h.max);
/** 받은 q — 0 ~ 100 의 정수가 아니면 모르는 것으로(옛 화면은 이 칸을 안 보낸다 — 막대를 그리지 않는다) */
export const readPct = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100 ? v : null);
/** 내가 쏘면 보호는 끝난다(보호받으며 쏘지 못하게) */
export const hullFired = (h: Hull): Hull => (h.shield ? { ...h, shield: 0 } : h);

/** 쏜 소식 — v 는 겨눈 사람 이름표(없으면 허공에 쏜 것), h 는 맞았나, g 는 대포 종류(처음 대포면 싣지 않는다 — 옛 소식과 같은 모양) */
export const packFire = (to: string | null, hit: boolean, gun?: string) => ({ k: "f" as const, ...(to ? { v: to, h: hit ? 1 : 0 } : {}), ...(gun && gunKey(gun) !== BASE_GUN ? { g: gunKey(gun) } : {}) });
export function readFire(o: Record<string, unknown>): { to: string | null; hit: boolean; gun: string } | null {
  const gun = gunKey(o.g);
  if (o.v === undefined) return { to: null, hit: false, gun };
  if (!isTag(o.v) || (o.h !== 0 && o.h !== 1)) return null;
  return { to: o.v, hit: o.h === 1, gun };
}
/** 받은 포탄이 말이 되는 거리인가 — 내 화면의 두 배 사이가 사거리보다 한참 멀면 버린다(자리가 몇 초 늦는 만큼은 봐준다) */
export const fireFair = (dist: number, range = GUN_RANGE) => dist <= range * 1.6 + 40;

export type GunNo = "reload" | "harbor" | "busy";
export const GUN_NO: Record<GunNo, string> = { reload: "장전 중이에요", harbor: "우리 항구 앞바다에서는 대포를 쏠 수 없어요", busy: "지금은 쏠 수 없어요" };
/** ammo — 그 대포가 쏘는 것의 이름(포탄 · 로켓 · 전자탄 · 레이저) */
export const gunHitLine = (n: string, hp: number, ammo = "포탄", max = GUN_HP) => `${n}님의 ${ammo}에 맞았어요 · 남은 체력 ${hp}/${max}`;
export const gunSunkLine = (n: string, ammo = "포탄") => `${n}님의 ${ammo}에 배가 가라앉았어요`;
/** a 가 null 이면 내가 가라앉힌 것 */
export const gunKillLine = (a: string | null, b: string) => (a === null ? `${b}님의 배를 가라앉혔어요!` : `${a}님이 ${b}님의 배를 가라앉혔어요`);
export const GUN_BACK_LINE = `우리 항구에서 다시 출발해요 · ${GUN_SHIELD_S}초 동안은 맞지 않아요`;

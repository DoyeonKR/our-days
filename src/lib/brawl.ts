/** 수조 싸움(2026-12-29) [사용자: "범고래나 북극곰이 사냥할 수 있는 개체는 고를 수 있었으면 … 개체들끼리 싸우는 모션도 … 싸움에서 지면 잡아먹히는거야 … 정말 야생처럼"
 *  → 고른 값: "저절로 싸우다 죽기도"(하루 한두 번 · 안 보는 사이에도) · "크기 상관없이 전부"(작은 놈은 바로 사냥, 비슷하거나 큰 놈은 목숨을 건 싸움)]
 *  · 진 쪽은 정말로 수조에서 사라진다. 이빨 · 집게가 있는 이긴 쪽은 먹고, 없는 이긴 쪽(대왕고래 꼬리 · 고래상어 몸통)은 쳐서 쓰러뜨리기만 한다.
 *  · 순한 종(매너티 · 개복치)은 몸이 커도 이기지 못한다 — 매너티가 범고래를 죽이는 일은 없다.
 *  · 결과는 난수가 아니라 (때 · 두 마리 id · 몇 번째)로 정한다 — 두 폰 · 쪼개 정산이 같고, 확인창을 닫았다 다시 눌러 유리한 결과를 고를 수 없다.
 *  · 저절로 싸우는 것은 둘 다 무기가 있고 몸길이가 두 배 안쪽이며 다른 종일 때만. 절반보다 작은 쪽은 이미 predation.ts(배고플 때 사냥)의 몫이다.
 *  · 안 싸우는 것: 왕관(주인) · 이무기의 못 개체 · 붙어 사는 종(빨판상어) · 이벤트 개체(갓파 · 유진) — 거는 쪽으로도 맞는 쪽으로도. 치어는 싸움에 못 나선다(사냥감은 된다).
 *  순수 — three · 화면 없음. 저장 동작은 aquarium.ts 의 huntNow · fightNow · settleSpan */
import { isEventFamily } from "./eventfish.ts";
import { isImugiFamily } from "./imugifamilies.ts";
import { DAY_MS, PREDATORS, PREY_RATIO, mealHash, type MealFish } from "./predation.ts";
import { SPOT_RIDERS } from "./spotfamilies.ts";

const set = (s: string): ReadonlySet<string> => new Set(s.split(" "));
/** 사냥꾼 표(PREDATORS)엔 없지만 무기가 있는 종 — 저절로 작은 물고기를 먹지는 않아도 싸우면 이빨 · 집게 · 부리로 죽인다 */
const ALSO_ARMED = set("orca polar_bear tiger_shark silky_shark galapagos_shark whitetip_reef_shark blacktip_reef_shark scalloped_hammerhead goliath_grouper wahoo sailfish blue_marlin " +
  "galapagos_sea_lion galapagos_fur_seal blue_ringed_octopus walrus pilot_whale sperm_whale bottlenose_dolphin spotted_dolphin beluga giant_trevally yellowfin_tuna amberjack toothfish sea_otter king_crab snow_crab ribbon_eel common_dolphin pyjama_shark patchwork_cuttlefish");
/** 이 종이 이기면 먹는다 */
export const isArmed = (family: string): boolean => PREDATORS.has(family) || ALSO_ARMED.has(family);

/** 무기의 세기 — 표에 없으면 무기 있는 종 1 · 순한 종 0.15 */
const APEX = set("orca polar_bear great_white tiger_shark kraken");
const STRONG = set("hammerhead scalloped_hammerhead blue_shark silky_shark galapagos_shark walrus steller_sea_lion japanese_sea_lion sperm_whale giant_squid alligator_gar goliath_grouper electric_eel elephant_seal thresher_shark sevengill_shark");
/** 이빨은 없어도 꼬리 한 번이 무서운 큰 고래 */
const TAILS = set("blue_whale humpback_whale brydes_whale gray_whale minke_whale southern_right_whale");
/** 가시 · 등딱지 · 큰 몸 — 쉽게 안 죽는다 */
const TOUGH = set("whale_shark megamouth manta porcupinefish leatherback_turtle loggerhead_turtle sea_turtle hawksbill_turtle sturgeon sansin_sturgeon marine_iguana napoleon_wrasse bumphead_parrotfish emperor_penguin cape_rock_lobster");
/** 길기만 하고 가는 몸 · 다리 길이까지 잰 몸 — 몸길이만큼 세지 않다 */
const SLENDER = set("oarfish hairtail cutlassfish_pollock frilled_shark eel moray ribbon_eel gulper_eel electric_eel giant_squid kraken spotted_trumpetfish");
export function armsOf(family: string): number {
  return APEX.has(family) ? 1.6 : STRONG.has(family) ? 1.3 : isArmed(family) ? 1 : TAILS.has(family) ? 0.7 : TOUGH.has(family) ? 0.4 : 0.15;
}

/** grade — 등급 차례(0 = 흔함) */
export type Fighter = MealFish & { grade: number };
/** 나이 — 새끼는 이빨도 힘도 덜 여물었다 */
const AGE = [0.35, 0.8, 1] as const;
/** 맞서 싸울 줄 모르는 종 */
export const isGentle = (family: string): boolean => armsOf(family) < 0.3;
/** 싸울 힘 — 몸길이가 가장 크고, 무기 · 나이 · 등급이 조금씩 보탠다 */
export function powerOf(f: Fighter): number {
  return Math.max(0.1, f.cm) ** 1.6 * armsOf(f.family) * (SLENDER.has(f.family) ? 0.45 : 1) * AGE[f.stage] * (1 + 0.04 * Math.max(0, f.grade));
}
/** a 가 이길 확률(0.03 ~ 0.97) — 어떤 싸움도 결과를 미리 알 수는 없다. 한쪽만 순한 종이면 1 · 0 */
export function winOdds(a: Fighter, b: Fighter): number {
  if (isGentle(a.family) !== isGentle(b.family)) return isGentle(b.family) ? 1 : 0;
  const p = powerOf(a) ** 1.5, q = powerOf(b) ** 1.5;
  return Math.min(0.97, Math.max(0.03, p / (p + q)));
}
/** 승산을 사람 말로 */
export const oddsWord = (p: number) => (p >= 1 ? "틀림없이 이겨요" : p >= 0.85 ? "압도적" : p >= 0.6 ? "유리" : p >= 0.4 ? "팽팽" : p >= 0.15 ? "불리" : "목숨을 건 도전");

/** 싸움 · 사냥에서 빠지는 개체 */
export const isShielded = (f: MealFish): boolean => !!f.crown || isImugiFamily(f.family) || SPOT_RIDERS.has(f.family) || isEventFamily(f.family);
/** 작은 놈이라 싸움이 안 된다 — 그대로 사냥(저보다 작은 치어도) */
export const isEasyPrey = (pred: MealFish, prey: MealFish): boolean => prey.cm <= pred.cm * (prey.stage === 0 ? 1 : PREY_RATIO);

/** 사람이 붙일 수 있는 맞수인가 — 거는 쪽은 무기가 있어야 하고, 몸길이가 서로 이 배수 안쪽 */
export const RIVAL_SPAN = 2.5;
export function canRival(a: MealFish, b: MealFish): boolean {
  if (a.id === b.id || a.stage === 0 || b.stage === 0 || isShielded(a) || isShielded(b) || !isArmed(a.family)) return false;
  return a.cm > 0 && b.cm > 0 && a.cm <= b.cm * RIVAL_SPAN && b.cm <= a.cm * RIVAL_SPAN;
}

/** 싸움 한 번의 결과 — seed 는 장면의 순서(누가 먼저 물고 몇 번 부딪치나)를 고르는 정수. 둘의 차례를 바꿔 넣어도 같은 쪽이 이긴다 */
export function settleFight(a: Fighter, b: Fighter, d: number, nth = 0): { winner: Fighter; loser: Fighter; odds: number; seed: number } {
  const [lo, hi] = a.id < b.id ? [a, b] : [b, a], salt = Math.imul(lo.id | 0, 7919) ^ Math.imul(hi.id | 0, 104729) ^ Math.imul(nth + 1, 1299709);
  const p = winOdds(lo, hi), lead = mealHash(d, salt) < p, seed = Math.floor(mealHash(d, salt ^ 0x5bd1e995) * 0x7fffffff);
  return lead ? { winner: lo, loser: hi, odds: p, seed } : { winner: hi, loser: lo, odds: 1 - p, seed };
}

/* ── 저절로 일어나는 싸움 ── 하루를 둘로 나눠 앞 칸은 늘, 뒤 칸은 절반 — 하루 한 번이나 두 번 */
/** 끄기 스위치 — false 면 저절로는 안 싸운다(고른 사냥 · 싸움 붙이기는 그대로) */
export const FIGHT_AUTO = true;
/** 이 날부터(KST 2026-12-31 0시 — 배포하고 하루 넘게 뒤) — 배포 전에 비워 둔 시간까지 거슬러 싸우지 않게 */
export const FIGHT_SINCE = Date.UTC(2026, 11, 30, 15);
export const FIGHT_SLOTS = 2;
export const FIGHT_SECOND = 0.5;
/** 이 수 이하로 남으면 저절로는 안 싸운다 — 오래 비운 수조가 텅 비지 않게 */
export const FIGHT_KEEP = 5;
/** 저절로 붙는 둘의 몸길이 차이 상한 */
export const FIGHT_SPAN = 2;
const SLOT_MS = DAY_MS / FIGHT_SLOTS;
/** 칸 d 의 싸움 시각(절대 ms) */
export const fightTime = (d: number) => d * SLOT_MS + Math.floor(mealHash(d, 101) * SLOT_MS);
/** from 뒤(초과) · to 까지(이하) 처음 오는 싸움 시각 */
export function nextFightTime(from: number, to: number): { t: number; d: number } | null {
  const start = Math.max(from, FIGHT_SINCE);
  if (!FIGHT_AUTO || !(to > start)) return null;
  for (let d = Math.floor(start / SLOT_MS); d * SLOT_MS <= to; d++) {
    const t = fightTime(d);
    if (t > start && t <= to && (d % FIGHT_SLOTS === 0 || mealHash(d, 103) < FIGHT_SECOND)) return { t, d };
  }
  return null;
}
/** 저절로 붙을 수 있는 짝 — id 순(두 기기가 같은 순서) */
export function fightPairs<F extends Fighter>(fish: readonly F[]): [F, F][] {
  if (fish.length <= FIGHT_KEEP) return [];
  const sorted = fish.filter((f) => f.stage !== 0 && isArmed(f.family) && !isShielded(f) && f.cm > 0).sort((a, b) => a.id - b.id), out: [F, F][] = [];
  for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) {
    const a = sorted[i], b = sorted[j];
    if (a.family !== b.family && a.cm <= b.cm * FIGHT_SPAN && b.cm <= a.cm * FIGHT_SPAN) out.push([a, b]);
  }
  return out;
}
/** 칸 d 에 붙는 둘 — 없으면 null */
export function pickFight<F extends Fighter>(fish: readonly F[], d: number): [F, F] | null {
  const pairs = fightPairs(fish);
  return pairs.length ? pairs[Math.floor(mealHash(d, 107) * pairs.length) % pairs.length] : null;
}

/** 소식에 남는 싸움 — by 건 쪽 id · p 이긴 쪽의 승산(%) · s 장면 씨앗 · auto 저절로 붙은 싸움. 옛 앱은 이 칸을 모르고 보통 사냥 장면으로 보여 준다 */
export type FightNote = { by: number; p: number; s: number; auto?: true };
/** 소식의 싸움 칸을 읽는다 — 모양이 이상하면 없는 것으로(보통 사냥 장면) */
export function fightNoteOf(x: { fight?: unknown } | null | undefined): FightNote | null {
  const v = x?.fight as Partial<FightNote> | undefined;
  return v && typeof v === "object" && Number.isFinite(v.by) && Number.isFinite(v.p) && Number.isFinite(v.s) ? { by: v.by!, p: Math.min(100, Math.max(3, v.p!)), s: Math.abs(Math.floor(v.s!)), ...(v.auto === true ? { auto: true as const } : {}) } : null;
}

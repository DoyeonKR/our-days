/** 이무기의 못 규칙(2026-12-08) [사용자: "낚시 방식도 달라야하고 낚시방식은 하나 … 하루에 낚시 횟수제한 … 특별한 물고기들이 잡히게 하지만 수조에 등록될 확률은 매우낮게"
 *  → "사람마다 하루 3번 · 2% + 실패 누적 보장 · 주인 17종 모두 토벌 후"]
 *  · 다른 낚시터와 따로 논다 — SPOTS 에 없다(미끼 · 쓰레기 · 때 손님 · 미끼 1% 규칙 · 원정 목표 · 주인이 안 닿는다). 방식은 부적 낚시 하나(화면 components/ImugiPond).
 *  · 한 번 던지면 반드시 한 마리 — 부적 솜씨(aim)가 귀한 쪽으로, 줄다리기 솜씨(pull)가 길이로 기운다. 실패가 없어서 하루 3번 = 하루 세 마리.
 *  · 던지는 순간 횟수를 쓰고 개체를 '정하지 않은 개체'(pend)로 저장한다 — 앱이 꺼져도 그 개체가 남고, 다시 뽑기(앱을 끄고 다시 던지기)는 안 된다.
 *  · 담기는 2% 고정(능력치 · 미끼 · 피버 무관 — fishing.FIXED_CAPTURE). 빠져나가면 그 개체의 인연이 1 쌓이고, 인연이 IMUGI_BOND 면 다음 담기는 반드시 들어간다.
 *    팔기 · 수조가 차서 못 담은 것은 인연을 쓰지도 쌓지도 않는다. 인연은 섬(커플) 하나에 개체마다.
 *  · 저장은 섬 맨 위 칸 `imugi`(옛 앱이 s.fishing 을 다시 지어도 남는다). 날짜는 앞으로만(laterDay — 폰 날짜를 되돌려 다시 열 수 없다). 순수. */
import type { IslandState } from "./island.ts";
import { GRADES, familyOf, type Grade } from "./aquarium.ts";
import { BOSSES, laterDay } from "./fishingworld.ts";
import { IMUGI_CAPTURE, fixedCatch, rng, sellCatch, tryStore, type CatchWho, type FishCatch, type FishResult } from "./fishing.ts";
import { IMUGI_FAMILIES, IMUGI_ON, isImugiFamily, type ImugiFamily } from "./imugifamilies.ts";

export const IMUGI_SPOT_KEY = "yongyeon";
export const IMUGI_SPOT_NAME = "이무기의 못";
export const IMUGI_PLACE = "제주 용연";
/** 사람마다 하루 던질 수 있는 수 */
export const IMUGI_DAILY = 3;
/** 이만큼 놓치면 다음 담기는 반드시 들어간다 */
export const IMUGI_BOND = 30;
/** 부적 솜씨가 귀한 쪽으로 기우는 세기 — 솜씨 1 이면 태초가 1 + 3 × 이 값 배 */
export const IMUGI_TILT = 1.2;
/** 모습 — 치어 · 어린 · 다 큰 */
export const IMUGI_STAGE_MIX: readonly [number, number, number] = [0.3, 0.3, 0.4];
const SEED_SALT = 0x1a6b3c5d;

export type ImugiPending = FishCatch & { id: number };
export type ImugiState = { day: string; n: Record<string, number>; bond: Record<string, number>; pend: Record<string, ImugiPending> };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const intIn = (v: unknown, lo: number, hi: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(Number(v)))) : lo);

function pendingOf(v: unknown): ImugiPending | null {
  if (!isObj(v) || typeof v.family !== "string" || !isImugiFamily(v.family)) return null;
  if (v.stage !== 0 && v.stage !== 1 && v.stage !== 2) return null;
  if (typeof v.grade !== "string" || !(GRADES as readonly string[]).includes(v.grade) || !Number.isFinite(v.difficulty) || !Number.isFinite(v.id)) return null;
  // 다 큰 모습의 종은 계열에서 다시 정한다(못의 개체는 계열마다 한 종 — 저장값을 믿지 않는다)
  const species = v.stage === 2 ? familyOf(v.family)?.finals[0]?.key : undefined;
  return { family: v.family, stage: v.stage, grade: v.grade as Grade, difficulty: Number(v.difficulty), id: Math.floor(Number(v.id)), at: IMUGI_SPOT_KEY,
    ...(species ? { species } : {}), ...(Number.isFinite(v.cm) && Number(v.cm) > 0 ? { cm: Number(v.cm) } : {}) };
}

/** 저장값 읽기 — 모양을 검사하고 상한을 다시 건다 */
export function imugiOf(st: Pick<IslandState, "imugi">): ImugiState {
  const raw = st.imugi;
  const out: ImugiState = { day: "", n: {}, bond: {}, pend: {} };
  if (!isObj(raw)) return out;
  if (typeof raw.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.day)) {
    out.day = raw.day;
    if (isObj(raw.n)) for (const [k, v] of Object.entries(raw.n)) out.n[k] = intIn(v, 0, IMUGI_DAILY);
  }
  if (isObj(raw.bond)) for (const [k, v] of Object.entries(raw.bond)) if (isImugiFamily(k)) out.bond[k] = intIn(v, 0, IMUGI_BOND);
  if (isObj(raw.pend)) for (const [k, v] of Object.entries(raw.pend)) { const p = pendingOf(v); if (p) out.pend[k] = p; }
  return out;
}
const withImugi = (st: IslandState, m: ImugiState): IslandState => ({ ...st, imugi: m });

/** 토벌한 주인 수 — 못은 모든 주인을 한 번씩 잡아야 열린다(각성한 주인은 따로 세지 않는다) */
/** 못이 열린 뒤에 더한 주인(폴스만, 2026-12-31)은 조건에 넣지 않는다 — 넣으면 이미 들어가던 사람에게 못이 다시 닫힌다 */
export const IMUGI_BOSSES = BOSSES.filter((b) => b.key !== "pokpung");
export const imugiBossesCaught = (st: Pick<IslandState, "fishing">): number => IMUGI_BOSSES.filter((b) => (st.fishing?.bosses?.[b.key]?.caught ?? 0) >= 1).length;
export const imugiUnlocked = (st: Pick<IslandState, "fishing">): boolean => imugiBossesCaught(st) >= IMUGI_BOSSES.length;
/** 화면에 못 입구를 보일까 — 스위치가 켜졌을 때만(그림 · 모델이 들어온 뒤) */
export const imugiVisible = (): boolean => IMUGI_ON;

/** 오늘 남은 수 — 저장된 날보다 오늘이 뒤일 때만 새 하루 */
export function imugiLeft(st: Pick<IslandState, "imugi">, who: string, today: string): number {
  const m = imugiOf(st);
  if (!m.day || today > m.day) return IMUGI_DAILY;
  return Math.max(0, IMUGI_DAILY - (m.n[who] ?? 0));
}
export const imugiPending = (st: Pick<IslandState, "imugi">, who: string): ImugiPending | null => imugiOf(st).pend[who] ?? null;
export const imugiBond = (st: Pick<IslandState, "imugi">, family: string): number => imugiOf(st).bond[family] ?? 0;
/** 이번 담기 확률 — 인연이 다 찼으면 1 */
export const imugiChance = (st: Pick<IslandState, "imugi">, family: string): number => (imugiBond(st, family) >= IMUGI_BOND ? 1 : IMUGI_CAPTURE);

const gradeRank = (g: ImugiFamily["grade"]) => GRADES.indexOf(g) - GRADES.indexOf("영웅");
/** 부적 솜씨(0 ~ 1)에 따른 무게 — 귀한 등급일수록 더 커진다 */
export function imugiWeights(aim: number, list: readonly ImugiFamily[] = IMUGI_FAMILIES): [string, number][] {
  const q = Math.max(0, Math.min(1, aim));
  return list.map((f) => [f.key, f.weight * (1 + q * IMUGI_TILT * gradeRank(f.grade))]);
}
/** 어떤 개체가 무나 — 계열과 모습만(길이 · 등급은 fixedCatch 가 다른 낚시와 같은 식으로) */
export function rollImugiPick(seed: number, aim: number, list: readonly ImugiFamily[] = IMUGI_FAMILIES): { family: string; stage: 0 | 1 | 2 } {
  const r = rng((seed ^ SEED_SALT) >>> 0);
  const w = imugiWeights(aim, list), total = w.reduce((n, [, x]) => n + x, 0);
  let x = r() * total, family = w[w.length - 1][0];
  for (const [k, v] of w) { if (x < v) { family = k; break; } x -= v; }
  const s = r(), [a, b] = IMUGI_STAGE_MIX;
  return { family, stage: s < a ? 0 : s < a + b ? 1 : 2 };
}
/** 한 마리 — 줄다리기 솜씨(0 ~ 1)는 길이 뽑기의 캐스팅 몫으로. 계열 표에 없으면(스위치 꺼짐) null */
export function rollImugi(seed: number, aim: number, pull: number, luck: number): FishCatch | null {
  const p = rollImugiPick(seed, aim);
  return fixedCatch(p.family, p.stage, IMUGI_SPOT_KEY, luck, Math.max(0, Math.min(1, pull)), seed);
}

export type ImugiResult = { ok: true; state: IslandState } | { ok: false; reason: string };
/** 던지기 — 횟수를 쓰고 걸린 개체를 정하지 않은 개체로 남긴다. id 는 그 판의 번호(같은 판을 두 번 저장해도 한 번만) */
export function imugiCast(st: IslandState, who: string, today: string, c: FishCatch, id: number): ImugiResult {
  if (!imugiUnlocked(st)) return { ok: false, reason: `주인 ${IMUGI_BOSSES.length}종을 모두 토벌하면 열려요` };
  if (!isImugiFamily(c.family) || c.junk || c.boss) return { ok: false, reason: "이 못의 개체가 아니에요" };
  const m = imugiOf(st);
  const had = m.pend[who];
  if (had) return had.id === id ? { ok: true, state: st } : { ok: false, reason: "먼저 걸린 개체를 정해 주세요" };
  if (imugiLeft(st, who, today) <= 0) return { ok: false, reason: `오늘은 다 던졌어요 · 하루 ${IMUGI_DAILY}번` };
  const fresh = !m.day || today > m.day;
  const n = fresh ? {} : { ...m.n };
  n[who] = (n[who] ?? 0) + 1;
  const pend: ImugiPending = { family: c.family, stage: c.stage, grade: c.grade, difficulty: c.difficulty, id, at: IMUGI_SPOT_KEY, ...(c.cm ? { cm: c.cm } : {}) };
  return { ok: true, state: withImugi(st, { ...m, day: laterDay(m.day || undefined, today), n, pend: { ...m.pend, [who]: pend } }) };
}

/** 인연 — 담기면 비우고, 빠져나가면 하나 쌓는다(상한 IMUGI_BOND). 팔기 · 그 밖은 그대로 */
export function settleBond(bond: Readonly<Record<string, number>>, family: string, outcome: string): Record<string, number> {
  const out = { ...bond };
  if (outcome === "stored") delete out[family];
  else if (outcome === "slipped") out[family] = Math.min(IMUGI_BOND, (out[family] ?? 0) + 1);
  return out;
}

/** 정하기 — 담아 보기(2% · 인연이 차면 반드시) 또는 팔기. 수조가 차서 못 담으면 개체는 그대로 남는다(인연도 그대로) */
export function imugiDecide(st: IslandState, who: string, choice: "store" | "sell", roll: number, now: number, today: string, by: CatchWho): FishResult {
  const m = imugiOf(st);
  const p = m.pend[who];
  if (!p) return { ok: false, reason: "정할 개체가 없어요" };
  const { id: _id, ...c } = p;
  void _id;
  const r = choice === "sell" ? sellCatch(st, c, today, by) : tryStore(st, c, imugiChance(st, p.family), roll, now, today, by);
  if (!r.ok) return r;
  const pend = { ...m.pend };
  delete pend[who];
  const bond = settleBond(m.bond, p.family, r.outcome);
  // 못의 개체는 주간 원정에 세지 않는다(못은 원정과 섞이지 않는다 — 큰 몸무게 하나로 원정 무게를 채우는 길을 막는다):
  // 원정 칸을 정하기 전으로 되돌리고 원정 하트를 뺀다. 크기 기록 · 경험치 · 판매 하트는 그대로
  const ec = r.expedCoins ?? 0;
  const before = st.fishing?.exped;
  const fishing = { ...r.state.fishing! };
  if (before === undefined) delete (fishing as { exped?: unknown }).exped; else fishing.exped = before;
  const state = { ...r.state, coins: r.state.coins - ec, fishing };
  // r.state 는 st 를 펼친 것 — 다른 칸(수조 · 낚시 · 하트)은 그대로 두고 imugi 만 바꾼다
  return { ...r, exped: [], expedCoins: 0, state: withImugi(state, { ...imugiOf(state), pend, bond }) };
}

/* 바다에서 할 거리(2026-12-27) [사용자: "뭔가 바다에서 할만한 컨텐츠가 더 없을까 ?" → "모두 진행하고"]
 * 순수 규칙 — 항해 일지(훈장) · 난파선 인양 · 바다 깜짝 이벤트 · 등대 켜기 · 기록 코스 · 배 꾸미기 · 나란히 달리기.
 * 화면은 components/voyage/SeaLog · VoyageGame, 3D 는 lib/voyage3d/seaplay.
 * · 저장은 섬 맨 위 칸 s.seaLog 하나 — fishPlus.voyage 안에 두면 옛 앱이 아는 칸만 다시 지어 지운다(voyage.ts 머리말 · 옷장과 같은 이유).
 *   쓰기는 저장된 그대로의 값에서 바꿀 칸만 고친다(다음 버전이 더한 칸을 이 번들이 지우지 않게).
 * · 자리 · 시각 · 코스는 날짜 · 서버 시각으로만 정한다(Math.random 없음) — 같은 바다의 모든 폰이 같은 난파선 · 같은 유령선을 본다.
 * · 하트: 날마다 받는 것은 전부 상한이 있다(SEA_DAILY_MAX — econbalance.test 가 §10.25 예산의 5% 안인지 본다). 훈장 · 등대는 한 번뿐.
 *   꾸미기는 쓰는 곳이다(되팔기 없음 · 능력치 없음).
 * · 날짜는 앞으로만(laterDay) — 폰 날짜를 되돌려 하루 상한을 다시 열 수 없다(§10.25). */
import type { IslandState } from "./island.ts";
import { HOME_KEY, PLACES, WORLD_R, groundAt, noteTrip, placeOf, voyageOf, type Place, type Trip } from "./voyage.ts";
import { gameHourOf, laterDay } from "./fishingworld.ts";
import { seasonAdd } from "./season.ts";

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const strs = (v: unknown, ok: (k: string) => boolean, max = 64): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && ok(x)))].slice(0, max) : []);
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const seedOf = (key: string) => [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** 낚시터 섬에서 이만큼은 떨어진 깊은 물인가 */
const openSea = (x: number, z: number, deep: number, clear: number) => groundAt(x, z) < deep && PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + clear);

/* ── 저장 ─────────────────────────────────────────── */

export type Deco = { own: string[]; flag?: string; wake?: string };
export type SeaLog = {
  /** 오늘(KST) — 아래 넷은 이 날의 것 */
  day: string; wrecks: number[]; evPaid: boolean; sidePaid: boolean; trialPaid: boolean;
  /** 지금까지 — 건진 난파선 · 지난 물길 고리 · 모은 유물 · 본 이벤트 종류 · 도장 받은 이벤트(최근) · 켠 등대 · 받은 훈장 · 코스별 최고 기록(ms) */
  salv: number; rings: number; relics: string[]; stamps: string[]; seen: string[]; lit: string[]; badges: string[]; best: Record<string, number>;
  /** 사람마다 — 산 꾸미기 · 단 것 */
  deco: Record<string, Deco>;
};
const rawOf = (st: Pick<IslandState, "seaLog">): Raw => (isObj(st.seaLog) ? st.seaLog : {});
export function seaLogOf(st: Pick<IslandState, "seaLog">): SeaLog {
  const r = rawOf(st), day = typeof r.day === "string" && DAY_RE.test(r.day) ? r.day : "";
  const best: Record<string, number> = {}; if (isObj(r.best)) for (const [k, v] of Object.entries(r.best)) if (/^c[0-6]$/.test(k) && num(v) >= TRIAL_MIN_MS) best[k] = Math.round(num(v));
  const deco: Record<string, Deco> = {}; if (isObj(r.deco)) for (const [who, v] of Object.entries(r.deco).slice(-4)) if (isObj(v)) { const own = strs(v.own, (k) => DECO_IDS.has(k)), on = (slot: DecoSlot) => (typeof v[slot] === "string" && own.includes(v[slot] as string) && decoOf(v[slot] as string)?.slot === slot ? { [slot]: v[slot] as string } : {}); deco[who] = { own, ...on("flag"), ...on("wake") }; }
  return {
    day, wrecks: Array.isArray(r.wrecks) ? [...new Set(r.wrecks.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < WRECK_N))] : [], evPaid: r.evPaid === true, sidePaid: r.sidePaid === true, trialPaid: r.trialPaid === true,
    salv: Math.floor(num(r.salv)), rings: Math.floor(num(r.rings)), relics: strs(r.relics, (k) => RELIC_IDS.has(k)), stamps: strs(r.stamps, (k) => EVENT_KINDS.includes(k as EventKind)), seen: strs(r.seen, (k) => /^\d{4}-\d{2}-\d{2}#\d$/.test(k), SEEN_KEEP),
    lit: strs(r.lit, (k) => !!placeOf(k)), badges: strs(r.badges, (k) => BADGE_IDS.has(k)), best, deco,
  };
}
const put = <S extends IslandState>(st: S, patch: Partial<SeaLog>): S => ({ ...st, seaLog: { ...rawOf(st), ...patch } });
/** 오늘 칸으로 넘긴다 — 날짜는 앞으로만. 날이 바뀌면 하루치만 비운다 */
function onDay(st: IslandState, today: string): { log: SeaLog; day: string; live: boolean } {
  const log = seaLogOf(st), day = laterDay(log.day || undefined, today);
  return day === log.day ? { log, day, live: day === today } : { log: { ...log, day, wrecks: [], evPaid: false, sidePaid: false, trialPaid: false }, day, live: day === today };
}
const daily = (l: SeaLog) => ({ day: l.day, wrecks: l.wrecks, evPaid: l.evPaid, sidePaid: l.sidePaid, trialPaid: l.trialPaid });
type Paid = { ok: true; state: IslandState; coins: number } | { ok: false; reason: string };

/* ── 난파선 인양 ──────────────────────────────────── */

export const WRECK_N = 6, WRECKS_A_DAY = 4;
/** 이 안에 서서(느리게) 줄을 내린다 */
export const WRECK_R = 18, WRECK_SLOW = 4;
/** 솜씨(0 아쉬움 · 1 좋음 · 2 완벽)마다 하트 */
export const WRECK_COINS: readonly number[] = [30, 45, 60];
export type Wreck = { id: number; x: number; z: number; /** 가라앉은 깊이(m) */ depth: number; /** 0 흔한 · 1 귀한 · 2 아주 귀한 */ tier: number };
/** 오늘의 난파선 — 날마다 자리가 바뀐다. 깊은 물 · 섬에서 떨어진 곳 · 서로 300m 넘게 */
export function wrecksOf(day: string): Wreck[] {
  const s = seedOf(`wreck:${day}`), out: Wreck[] = [];
  for (let k = 0; out.length < WRECK_N && k < 900; k++) {
    const r = 330 + (WORLD_R - 500) * hash(k, 1, s), a = hash(k, 2, s) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!openSea(x, z, -13, 70) || out.some((w) => Math.hypot(w.x - x, w.z - z) < 300)) continue;
    const t = hash(k, 3, s); out.push({ id: out.length, x, z, depth: Math.round(-groundAt(x, z)), tier: t < 0.6 ? 0 : t < 0.9 ? 1 : 2 });
  }
  return out;
}
export const wrecksTaken = (l: SeaLog, today: string) => (l.day === today ? l.wrecks : []);

export type Relic = { key: string; name: string; tier: number };
export const RELICS: readonly Relic[] = [
  { key: "anchor", name: "녹슨 닻", tier: 0 }, { key: "jar", name: "금 간 항아리", tier: 0 }, { key: "compass", name: "따개비 붙은 나침반", tier: 0 }, { key: "bell", name: "놋쇠 종", tier: 0 }, { key: "float", name: "유리 부표", tier: 0 }, { key: "spyglass", name: "낡은 망원경", tier: 0 },
  { key: "celadon", name: "청자 접시", tier: 1 }, { key: "coins", name: "은화 꾸러미", tier: 1 }, { key: "figure", name: "뱃머리 조각상", tier: 1 }, { key: "logbook", name: "선장의 일지", tier: 1 },
  { key: "sextant", name: "황금 육분의", tier: 2 }, { key: "sword", name: "용 무늬 보검", tier: 2 },
];
const RELIC_IDS = new Set(RELICS.map((r) => r.key));
export const relicOf = (key: string) => RELICS.find((r) => r.key === key);
/** 이 난파선에서 나올 유물 — 그 등급에서 아직 없는 것부터(다 모았으면 날짜 · 번호로 하나) */
export function relicFor(day: string, w: Wreck, owned: readonly string[]): Relic {
  const pool = RELICS.filter((r) => r.tier === w.tier), fresh = pool.filter((r) => !owned.includes(r.key)), from = fresh.length ? fresh : pool;
  return from[Math.floor(hash(w.id, 7, seedOf(`relic:${day}`)) * from.length) % from.length];
}
/** 건져 올렸다 — 하루 WRECKS_A_DAY 척 · 같은 난파선은 한 번. at 은 그때의 시각(시즌 미션이 센다) */
export function salvage(st: IslandState, id: number, grade: number, today: string, at: number | string = today): (Paid & { ok: true; relic: Relic; fresh: boolean }) | { ok: false; reason: string } {
  const { log, live } = onDay(st, today), w = wrecksOf(today).find((x) => x.id === id);
  if (!live || !w) return { ok: false, reason: "오늘의 난파선이 아니에요" };
  if (log.wrecks.includes(id)) return { ok: false, reason: "이미 건진 난파선이에요" };
  if (log.wrecks.length >= WRECKS_A_DAY) return { ok: false, reason: `오늘은 ${WRECKS_A_DAY}척을 다 건졌어요` };
  const g = Math.max(0, Math.min(2, Math.floor(grade) || 0)), coins = WRECK_COINS[g], relic = relicFor(today, w, log.relics), fresh = !log.relics.includes(relic.key);
  const next = put({ ...st, coins: st.coins + coins }, { ...daily(log), wrecks: [...log.wrecks, id], salv: log.salv + 1, relics: fresh ? [...log.relics, relic.key] : log.relics });
  return { ok: true, coins, relic, fresh, state: seasonAdd(next, at, { salvage: 1 }) };
}

/* 줄 감기 — 누르고 있으면 상자가 올라오고 줄이 팽팽해진다. 너울이 밀려올 때 계속 당기면 줄이 미끄러진다(상자가 조금 도로 내려간다).
 * 너울은 시각의 함수라 화면이 미리 보여 줄 수 있다. 판정은 JS 시계(화면이 숨으면 멈춘다 — dt 를 0.1 로 자른다). */
export type Winch = { t: number; depth: number; tension: number; slips: number; done: boolean; lost: boolean };
export const WINCH_LIMIT_S = 45;
export const startWinch = (): Winch => ({ t: 0, depth: 1, tension: 0, slips: 0, done: false, lost: false });
/** 너울 0 ~ 1 — 3.4초마다 한 번 밀려온다. seed 는 난파선마다(박자의 시작이 다르다) */
export const swellAt = (seed: number, t: number) => { const s = Math.sin(Math.PI * (t / 3.4 + hash(seed, 11, 5))); return s * s * s * s; };
export function stepWinch(w: Winch, pull: boolean, dt: number, seed: number): Winch {
  if (w.done || w.lost) return w;
  const d = Math.max(0, Math.min(0.1, dt)), sw = swellAt(seed, w.t); let { depth, tension, slips } = w;
  if (pull) { depth -= 0.1 * d; tension += (0.22 + 1.5 * sw) * d; } else { depth = Math.min(1, depth + 0.012 * d); tension = Math.max(0, tension - 0.9 * d); }
  if (tension >= 1) { slips++; tension = 0.3; depth = Math.min(1, depth + 0.07); }
  const t = w.t + d; return { t, depth: Math.max(0, depth), tension, slips, done: depth <= 0, lost: depth > 0 && t >= WINCH_LIMIT_S };
}
/** 솜씨 — 안 미끄러지고 20초 안이면 완벽, 두 번까지 미끄러지고 30초 안이면 좋음. 누르고만 있어도 건지기는 한다(오래 걸리고 아쉬움) */
export const winchGrade = (w: Winch): number => (w.slips === 0 && w.t <= 20 ? 2 : w.slips <= 2 && w.t <= 30 ? 1 : 0);
export const GRADE_NAME: readonly string[] = ["건졌어요", "잘 건졌어요", "완벽하게 건졌어요"];

/* ── 바다 깜짝 이벤트 ─────────────────────────────── */

export type EventKind = "ghost" | "whales" | "stars";
export const EVENT_KINDS: readonly EventKind[] = ["ghost", "whales", "stars"];
export const EVENT_NAME: Readonly<Record<EventKind, string>> = { ghost: "유령선", whales: "고래 떼", stars: "별똥별" };
/** 하루 여섯 번(KST 시:분) · 한 번에 20분. 바다의 하루는 2시간이라 9:45 · 15:45 · 21:45 는 20분 내내 밤이다(별똥별이 올 수 있는 때) */
export const EVENT_SLOTS: readonly (readonly [number, number])[] = [[9, 45], [12, 30], [15, 45], [18, 30], [20, 30], [21, 45]];
export const EVENT_MS = 20 * 60_000, EVENT_COINS = 80;
/** 이 안에 들어가면 도장(별똥별은 바다 어디서나) */
export const EVENT_NEAR = 130;
const SEEN_KEEP = 12;
export type SeaEvent = { id: string; kind: EventKind; start: number; end: number; x: number; z: number };
const dayStart = (day: string) => Date.parse(`${day}T00:00:00+09:00`);
const kst = (now: number) => new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
/** 그 날(KST)의 이벤트 여섯 — 종류 · 자리는 날짜와 번호로 정해진다. 별똥별은 그때 바다가 밤일 때만 */
export function eventsOf(day: string): SeaEvent[] {
  const s = seedOf(`event:${day}`), t0 = dayStart(day);
  return EVENT_SLOTS.map(([h, m], i) => {
    const start = t0 + (h * 60 + m) * 60_000, night = [start, start + EVENT_MS].every((t) => { const gh = gameHourOf(t); return gh >= 20 || gh < 5; }), r = hash(i, 1, s);
    const kind: EventKind = night && r < 0.5 ? "stars" : r * 2 % 1 < 0.5 ? "ghost" : "whales";
    let x = 0, z = -600; for (let k = 0; k < 400; k++) { const rr = 420 + 1050 * hash(i * 400 + k, 2, s), a = hash(i * 400 + k, 3, s) * Math.PI * 2, px = Math.cos(a) * rr, pz = Math.sin(a) * rr; if (openSea(px, pz, -12, 190)) { x = px; z = pz; break; } }
    return { id: `${day}#${i}`, kind, start, end: start + EVENT_MS, x, z };
  });
}
/** 지금 열린 이벤트 */
export const seaEventAt = (now: number): SeaEvent | null => eventsOf(kst(now)).find((e) => now >= e.start && now < e.end) ?? null;
/** 다음 이벤트(지금 열린 것은 빼고) — 오늘 것이 다 지났으면 내일 첫 번째 */
export const nextSeaEvent = (now: number): SeaEvent => eventsOf(kst(now)).find((e) => e.start > now) ?? eventsOf(kst(now + 86_400_000))[0];
/** 유령선 · 고래 떼의 지금 자리 — 가운데를 천천히 돈다(시각의 함수) */
export function eventPos(e: SeaEvent, now: number): { x: number; z: number; heading: number } {
  const R = e.kind === "ghost" ? 150 : 95, w = (e.kind === "ghost" ? 5.5 : 3.2) / R, a = hash(Math.floor(e.start / 60_000), 4, 9) * Math.PI * 2 + (now - e.start) / 1000 * w;
  return { x: e.x + Math.cos(a) * R, z: e.z + Math.sin(a) * R, heading: a + Math.PI / 2 };
}
/** 별똥별이 주로 쏟아지는 쪽(라디안, 바다 좌표) — 이벤트마다 정해져 있어 칩의 화살표와 하늘이 같은 곳을 가리킨다 */
export const starsAzimuth = (e: SeaEvent): number => hash(Math.floor(e.start / 60_000), 6, 9) * Math.PI * 2;
/** 내가 이 이벤트를 보고 있나 — 별똥별은 바다에 있기만 하면, 나머지는 EVENT_NEAR 안 */
export const eventSeen = (e: SeaEvent, now: number, me: { x: number; z: number }): boolean => { if (now < e.start || now >= e.end) return false; if (e.kind === "stars") return true; const p = eventPos(e, now); return Math.hypot(p.x - me.x, p.z - me.z) < EVENT_NEAR; };
/** 도장 — 이벤트 하나에 한 번. 하트는 하루 한 번(EVENT_COINS) */
export function stampEvent(st: IslandState, e: SeaEvent, today: string): (Paid & { ok: true; first: boolean }) | { ok: false; reason: string } {
  const { log, live } = onDay(st, today);
  if (log.seen.includes(e.id)) return { ok: false, reason: "이미 본 이벤트예요" };
  const coins = live && !log.evPaid && e.id.startsWith(today) ? EVENT_COINS : 0, first = !log.stamps.includes(e.kind);
  return { ok: true, coins, first, state: put({ ...st, coins: st.coins + coins }, { ...daily(log), evPaid: log.evPaid || coins > 0, seen: [...log.seen, e.id].slice(-SEEN_KEEP), stamps: first ? [...log.stamps, e.kind] : log.stamps }) };
}

/* ── 등대 ─────────────────────────────────────────── */

export const LIGHT_COINS = 100;
/** 등대가 서는 자리 — 닻 내리는 쪽의 반대편 기슭에서 물 밖으로 처음 올라온 땅. 땅을 못 찾으면 섬 가운데 */
export function lightSpot(p: Place): { x: number; z: number; y: number } {
  for (const turn of [2.3, -2.3, Math.PI, 1.4, -1.4]) { const a = p.face + turn; for (let r = p.r * 1.15; r > 4; r -= 2) { const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = groundAt(x, z); if (y > 1.4) { const x2 = p.x + Math.cos(a) * (r - 3), z2 = p.z + Math.sin(a) * (r - 3); return { x: x2, z: z2, y: Math.max(y, groundAt(x2, z2)) }; } } }
  return { x: p.x, z: p.z, y: Math.max(0.5, groundAt(p.x, p.z)) };
}
/** 등대를 켠다 — 찾은 곳(출발 항구 포함)에 닿았을 때 한 번 */
export function lightUp(st: IslandState, key: string): Paid {
  const log = seaLogOf(st); if (!placeOf(key)) return { ok: false, reason: "모르는 곳이에요" };
  if (key !== HOME_KEY && !voyageOf(st).found.includes(key)) return { ok: false, reason: "아직 찾지 못한 곳이에요" };
  if (log.lit.includes(key)) return { ok: false, reason: "이미 켠 등대예요" };
  return { ok: true, coins: LIGHT_COINS, state: put({ ...st, coins: st.coins + LIGHT_COINS }, { lit: [...log.lit, key] }) };
}

/* ── 기록 코스 ────────────────────────────────────── */

export const TRIAL_COURSES = 7, TRIAL_GATES = 10, TRIAL_COINS = 50;
/** 문을 지난 것으로 치는 거리 · 이보다 빠른 기록은 없다(저장값 걸러 내기) */
export const TRIAL_GATE_R = 16, TRIAL_MIN_MS = 15_000;
/** 오늘의 코스 — 요일마다 하나(같은 요일엔 같은 코스라 기록을 견줄 수 있다) */
export const trialCourseOf = (day: string) => ((Math.floor(dayStart(day) / 86_400_000) % TRIAL_COURSES) + TRIAL_COURSES) % TRIAL_COURSES;
export type Gate = { x: number; z: number; a: number };
/** 코스의 문 열 개 — 깊은 물에 놓인 고리. 첫 문이 출발선, 마지막 문이 결승선 */
export function trialGates(course: number): Gate[] {
  const c = ((course % TRIAL_COURSES) + TRIAL_COURSES) % TRIAL_COURSES, s = seedOf(`trial:${c}`), ca = c / TRIAL_COURSES * Math.PI * 2 + 0.4, cr = 560 + 160 * hash(c, 1, s), cx = Math.cos(ca) * cr, cz = Math.sin(ca) * cr, R = 230 + 60 * hash(c, 2, s), dir = hash(c, 3, s) < 0.5 ? 1 : -1, a0 = hash(c, 4, s) * Math.PI * 2;
  const pts = Array.from({ length: TRIAL_GATES }, (_, i) => {
    const a = a0 + dir * i / TRIAL_GATES * Math.PI * 1.85, rr = R * (0.8 + 0.4 * hash(i, 5, s)); let x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    for (let k = 0; k < 60 && !openSea(x, z, -7, 45); k++) { const out = Math.hypot(x, z) || 1; x += x / out * 14; z += z / out * 14; }
    return { x, z };
  });
  return pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], b = pts[Math.max(0, i - 1)]; return { x: p.x, z: p.z, a: Math.atan2(q.z - b.z, q.x - b.x) }; });
}
export const trialKey = (course: number) => `c${course}`;
/** 완주 — 최고 기록을 고치고, 그날 첫 완주면 하트 */
export function finishTrial(st: IslandState, course: number, ms: number, today: string): (Paid & { ok: true; best: boolean; was: number }) | { ok: false; reason: string } {
  const { log, live } = onDay(st, today), k = trialKey(course), t = Math.round(ms);
  if (!(t >= TRIAL_MIN_MS) || !Number.isInteger(course) || course < 0 || course >= TRIAL_COURSES) return { ok: false, reason: "기록을 잴 수 없었어요" };
  const was = log.best[k] ?? 0, best = !was || t < was, coins = live && !log.trialPaid && course === trialCourseOf(today) ? TRIAL_COINS : 0;
  return { ok: true, coins, best, was, state: put({ ...st, coins: st.coins + coins }, { ...daily(log), trialPaid: log.trialPaid || coins > 0, best: best ? { ...log.best, [k]: t } : log.best }) };
}
export const fmtMs = (ms: number) => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`; };

/* ── 나란히 달리기(커플) ──────────────────────────── */

export const SIDE_COINS = 40, SIDE_R = 45, SIDE_S = 60;
/** 둘이 SIDE_R 안에서 SIDE_S 초를 같이 달렸다 — 하루 한 번 */
export function sideBonus(st: IslandState, today: string): Paid {
  const { log, live } = onDay(st, today); if (!live || log.sidePaid) return { ok: false, reason: "오늘은 이미 받았어요" };
  return { ok: true, coins: SIDE_COINS, state: put({ ...st, coins: st.coins + SIDE_COINS }, { ...daily(log), sidePaid: true }) };
}

/** 날마다 받을 수 있는 하트의 끝(상자 빼고) — 난파선 넷을 완벽하게 + 이벤트 + 기록 코스 + 나란히 */
export const SEA_DAILY_MAX = WRECKS_A_DAY * WRECK_COINS[2] + EVENT_COINS + TRIAL_COINS + SIDE_COINS;

/* ── 배 꾸미기 ────────────────────────────────────── */

export type DecoSlot = "flag" | "wake";
export type DecoItem = { id: string; slot: DecoSlot; name: string; price: number; /** 깃발 바탕 · 무늬 색 / 물보라 색 */ tint: number; tint2?: number; mark?: "plain" | "stripe" | "heart" | "star" | "skull" | "sun" };
export const DECOS: readonly DecoItem[] = [
  { id: "flag_white", slot: "flag", name: "하얀 깃발", price: 2_000, tint: 0xf4f1e8, mark: "plain" },
  { id: "flag_stripe", slot: "flag", name: "줄무늬 깃발", price: 5_000, tint: 0xf4f1e8, tint2: 0x2f6fb5, mark: "stripe" },
  { id: "flag_heart", slot: "flag", name: "하트 깃발", price: 12_000, tint: 0xffe3ea, tint2: 0xe8456b, mark: "heart" },
  { id: "flag_star", slot: "flag", name: "별 깃발", price: 25_000, tint: 0x20315c, tint2: 0xffd65c, mark: "star" },
  { id: "flag_sun", slot: "flag", name: "해돋이 깃발", price: 45_000, tint: 0xff8a3d, tint2: 0xfff1b8, mark: "sun" },
  { id: "flag_skull", slot: "flag", name: "해적 깃발", price: 80_000, tint: 0x17181c, tint2: 0xf2f2ee, mark: "skull" },
  { id: "wake_mint", slot: "wake", name: "민트 물보라", price: 15_000, tint: 0x8ff0d0 },
  { id: "wake_pink", slot: "wake", name: "분홍 물보라", price: 30_000, tint: 0xffa9c8 },
  { id: "wake_gold", slot: "wake", name: "금빛 물보라", price: 60_000, tint: 0xffd97a },
  { id: "wake_violet", slot: "wake", name: "보랏빛 물보라", price: 100_000, tint: 0xc0a2ff },
  { id: "wake_aurora", slot: "wake", name: "오로라 물보라", price: 160_000, tint: 0x7df3ff, tint2: 0xb58cff },
];
const DECO_IDS = new Set(DECOS.map((d) => d.id));
export const decoOf = (id: string | null | undefined) => DECOS.find((d) => d.id === id);
export const DECO_TOTAL = DECOS.reduce((n, d) => n + d.price, 0);
export const decoFor = (st: Pick<IslandState, "seaLog">, who: string | undefined): Deco => (who ? seaLogOf(st).deco[who] : undefined) ?? { own: [] };
/** 한 사람의 칸만 고친다 — 고친 사람을 맨 뒤로, 뒤의 넷만 남긴다(seadock 과 같은 규칙) */
const withDeco = (st: IslandState, who: string, d: Deco): IslandState => { const { [who]: _had, ...rest } = seaLogOf(st).deco; void _had; return put(st, { deco: Object.fromEntries([...Object.entries(rest), [who, d]].slice(-4)) }); };
/** 산다 — 하트는 섬의 것, 꾸미기는 산 사람의 것. 사면 바로 단다. 다시 불러도 두 번 사지 않는다 */
export function buyDeco(st: IslandState, who: string, id: string): Paid {
  const item = decoOf(id), d = decoFor(st, who); if (!item || !who) return { ok: false, reason: "없는 꾸미기예요" };
  if (d.own.includes(id)) return { ok: true, coins: 0, state: withDeco(st, who, { ...d, [item.slot]: id }) };
  if (st.coins < item.price) return { ok: false, reason: "하트가 모자라요" };
  return { ok: true, coins: -item.price, state: withDeco({ ...st, coins: st.coins - item.price }, who, { ...d, own: [...d.own, id], [item.slot]: id }) };
}
/** 단다 · 뗀다(id 가 null) */
export function wearDeco(st: IslandState, who: string, slot: DecoSlot, id: string | null): Paid {
  const d = decoFor(st, who); if (id && (!d.own.includes(id) || decoOf(id)?.slot !== slot)) return { ok: false, reason: "아직 없는 꾸미기예요" };
  const { [slot]: _off, ...rest } = d; void _off; return { ok: true, coins: 0, state: withDeco(st, who, id ? { ...rest, [slot]: id } : rest) };
}
/** 같은 바다 사람에게 알리는 한 줄("깃발,물보라") — 모르는 값은 버린다 */
export const decoTag = (d: Deco) => `${d.flag ?? ""},${d.wake ?? ""}`;
export const decoFromTag = (tag: unknown): { flag?: string; wake?: string } => { if (typeof tag !== "string" || tag.length > 40) return {}; const [f, w] = tag.split(","), a = decoOf(f), b = decoOf(w); return { ...(a?.slot === "flag" ? { flag: a.id } : {}), ...(b?.slot === "wake" ? { wake: b.id } : {}) }; };

/* ── 항해 일지 · 훈장 ─────────────────────────────── */

export type JournalStat = "km" | "found" | "combo" | "rings" | "salv" | "relics" | "lit" | "stamps" | "trials";
export type Journal = Record<JournalStat, number>;
export const journalOf = (st: IslandState): Journal => { const v = voyageOf(st), l = seaLogOf(st); return { km: Math.floor(v.dist / 100) / 10, found: v.found.filter((k) => k !== HOME_KEY && !!placeOf(k)).length, combo: v.combo, rings: l.rings, salv: l.salv, relics: l.relics.length, lit: l.lit.length, stamps: l.stamps.length, trials: Object.keys(l.best).length }; };
export type Badge = { id: string; stat: JournalStat; goal: number; coins: number; label: string };
const SPOT_N = PLACES.length - 1;
export const BADGES: readonly Badge[] = [
  { id: "km_10", stat: "km", goal: 10, coins: 100, label: "10km 항해" }, { id: "km_50", stat: "km", goal: 50, coins: 200, label: "50km 항해" }, { id: "km_200", stat: "km", goal: 200, coins: 400, label: "200km 항해" }, { id: "km_500", stat: "km", goal: 500, coins: 800, label: "500km 항해" },
  { id: "found_6", stat: "found", goal: 6, coins: 150, label: "낚시터 6곳 찾기" }, { id: "found_12", stat: "found", goal: 12, coins: 300, label: "낚시터 12곳 찾기" }, { id: "found_all", stat: "found", goal: SPOT_N, coins: 600, label: "낚시터를 모두 찾기" },
  { id: "combo_8", stat: "combo", goal: 8, coins: 150, label: "물길 8번 잇기" }, { id: "combo_12", stat: "combo", goal: 12, coins: 300, label: "물길 12번 잇기" },
  { id: "rings_100", stat: "rings", goal: 100, coins: 150, label: "물길 고리 100개 지나기" }, { id: "rings_500", stat: "rings", goal: 500, coins: 400, label: "물길 고리 500개 지나기" },
  { id: "salv_5", stat: "salv", goal: 5, coins: 150, label: "난파선 5척 건지기" }, { id: "salv_30", stat: "salv", goal: 30, coins: 300, label: "난파선 30척 건지기" }, { id: "salv_100", stat: "salv", goal: 100, coins: 600, label: "난파선 100척 건지기" },
  { id: "relics_6", stat: "relics", goal: 6, coins: 300, label: "유물 6가지 모으기" }, { id: "relics_all", stat: "relics", goal: RELICS.length, coins: 1000, label: "유물을 모두 모으기" },
  { id: "lit_6", stat: "lit", goal: 6, coins: 300, label: "등대 6곳 켜기" }, { id: "lit_all", stat: "lit", goal: PLACES.length, coins: 1000, label: "등대를 모두 켜기" },
  { id: "stamps_all", stat: "stamps", goal: EVENT_KINDS.length, coins: 500, label: "깜짝 이벤트 세 가지 모두 보기" },
  { id: "trials_1", stat: "trials", goal: 1, coins: 100, label: "기록 코스 완주하기" }, { id: "trials_all", stat: "trials", goal: TRIAL_COURSES, coins: 700, label: "일곱 코스 모두 완주하기" },
];
const BADGE_IDS = new Set(BADGES.map((b) => b.id));
/** 한 번만 받는 하트의 합(훈장 + 등대) */
export const SEA_ONCE_TOTAL = BADGES.reduce((n, b) => n + b.coins, 0) + PLACES.length * LIGHT_COINS;
export type BadgeRow = { badge: Badge; value: number; done: boolean; got: boolean };
export const badgeRows = (st: IslandState): BadgeRow[] => { const j = journalOf(st), got = seaLogOf(st).badges; return BADGES.map((badge) => ({ badge, value: Math.min(badge.goal, j[badge.stat]), done: j[badge.stat] >= badge.goal, got: got.includes(badge.id) })); };
/** 받을 수 있는 훈장 수 — 지도 버튼의 점 */
export const badgesReady = (st: IslandState) => badgeRows(st).filter((r) => r.done && !r.got).length;
export function claimBadge(st: IslandState, id: string): Paid {
  const row = badgeRows(st).find((r) => r.badge.id === id); if (!row) return { ok: false, reason: "없는 훈장이에요" };
  if (row.got) return { ok: false, reason: "이미 받은 훈장이에요" }; if (!row.done) return { ok: false, reason: "아직 채우지 못했어요" };
  return { ok: true, coins: row.badge.coins, state: put({ ...st, coins: st.coins + row.badge.coins }, { badges: [...seaLogOf(st).badges, id] }) };
}

/* ── 항해 적기 ────────────────────────────────────── */

/** 항해를 적는다(noteTrip) + 일지 · 시즌 미션에 더한다 — 지난 고리 수, 새로 넘긴 km. at 은 그때의 시각 */
export function noteSeaTrip(st: IslandState, trip: Trip & { rings?: number }, today: string, who: string | undefined, at: number | string = today): { ok: true; state: IslandState; coins: number } {
  const before = voyageOf(st).dist, r = noteTrip(st, trip, today, who), km = Math.floor(voyageOf(r.state).dist / 1000) - Math.floor(before / 1000), rings = Math.max(0, Math.min(400, Math.floor(trip.rings ?? 0)));
  let next = r.state; if (rings > 0) next = put(next, { rings: seaLogOf(next).rings + rings });
  if (km > 0 || rings > 0) next = seasonAdd(next, at, { ...(km > 0 ? { sail: km } : {}), ...(rings > 0 ? { rings } : {}) });
  return { ok: true, coins: r.coins, state: next };
}

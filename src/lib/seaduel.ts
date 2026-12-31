/* 바다 낚시 대결(2026-12-18) — 같은 낚시터에서 가까이 있는 두 사람이 90초 동안 낚은 물고기 크기 합을 겨룬다.
 * 이 파일은 규칙과 주고받는 말(순수)만 — 소켓은 lib/useSeaDuel, 화면은 VoyageGame · voyage3d/scene(좌우 나누기).
 *  · 신청 · 답은 같은 바다 칸 채널(useSea 의 방송)에, 겨루는 동안의 말은 두 사람만의 채널 `duel:<id>` 에 싣는다(칸 사람 모두에게 퍼지지 않게).
 *  · 공개 채널이라 남이 흉내 낼 수 있다 — 글은 싣지 않고 번호 · 계열 key · 숫자만, 이름은 받는 쪽이 presence 에서 찾는다.
 *    하트 · 점수 보상이 없고(재미로만), 승패는 이 기기에만 남긴다.
 *  · 상대가 끊기거나(숨김 · 칸 이동 · 연결) 그만두면 무효 — 진 것으로 세지 않는다.
 *  · 시간은 각자 'go' 를 받은 때부터 센다(기기 시계를 맞추지 않는다). 넘기는 now 는 뒤로 가지 않는 시계(searoom.seaNow)로 — 폰 시계가 뒤로 가면
 *    기다림 · 셈이 멈췄다(2026-12-21 리뷰). 상대 몸짓의 시작 때(theirMotionAt)만 화면 시계(wall)로 적는다(화면이 Date.now 와 견준다).
 *  · 두 사람 채널의 말엔 보낸 이름표 t 를 싣는다(2026-12-21 리뷰 — 아래 Duel.duel 의 '서명'). 옛 앱은 안 싣는다 — 받되 승패 기록에 세지 않는다.
 *  · 릴 말고 할 일 둘(뛰는 물고기 뜰채 · 문어 던지기, 2026-12-29)의 규칙은 lib/duelplay — 여기는 켜고(agree) 말을 나르기만 한다. */
import type { Dir, Swat } from "./duelguard.ts";
import { AGREE_BY_S, Play, readPlay, type Leaper, type PlayMsg } from "./duelplay.ts";

/** 같은 낚시터 안에서 이만큼(m) 가까우면 신청할 수 있다 */
export const DUEL_RANGE = 80;

/** 화면에 띄울 대결 상대 — DUEL_RANGE 안의 가장 가까운 사람. 둘 다 낚시터 안이면 why "ok"(신청 단추 — 항해 중이어도 된다, 누르면 닻을 내린다),
 *  아니면 "spot"(낚시터 밖 — 안내 한 줄). 둘 다 낚시터 안인 사람이 먼저(2026-12-18 사용자: "서로 어느정도 대결 할 수 있는 사정거리에 닿으면 위에 대결 버튼이 뜨게").
 *  예전엔 둘 다 닻을 내려야만 단추였고, 항해 중엔 '닻 내리면 대결' 안내뿐이었다 */
export type DuelSpot = { t: string; n: string; x: number; z: number; spot: boolean };
export type DuelNearby = { t: string; n: string; why: "ok" | "spot" };
export function duelNearby(me: { x: number; z: number; spot: boolean }, peers: Iterable<DuelSpot>, range = DUEL_RANGE): DuelNearby | null {
  let best: { p: DuelSpot; d: number; ok: boolean } | null = null;
  for (const p of peers) {
    const d = Math.hypot(p.x - me.x, p.z - me.z); if (!(d <= range)) continue;
    const ok = me.spot && p.spot;
    if (!best || (ok && !best.ok) || (ok === best.ok && d < best.d)) best = { p, d, ok };
  }
  if (!best) return null;
  const { p } = best;
  return { t: p.t, n: p.n, why: best.ok ? "ok" : "spot" };
}
/** 겨루는 시간 · 시작 전 셈(초) */
export const DUEL_S = 90, COUNT_S = 3;
/** 답을 기다리는 시간 · 같은 사람에게 다시 신청하기까지 · 상대 신호가 끊겨도 기다리는 시간 · 끝난 뒤 상대 점수를 기다리는 시간(ms) */
export const ASK_MS = 15000, ASK_GAP_MS = 20000, DROP_MS = 8000, END_WAIT_MS = 5000, LINK_MS = 12000;
/** 싸우는 동안 몸짓을 보내는 간격(ms) — 450 이면(200ms 시계라 실제로는 0.6초마다) 상대 화면의 장력 · 던지는 힘이 툭툭 끊겨 움직였다(2026-12-21 싱크).
 *  몸짓은 200ms 시계에서 부르므로 200 이면 시계마다 한 번이다 */
export const MOTION_MS = 200, MOTION_KEEP_MS = 2000;
/* 두 폰의 대결 시계 맞추기(2026-12-21 싱크) — 예전엔 받은 쪽이 시작 신호('g')를 '받은 때'부터 셌다. 그래서 받은 쪽 대결이
   전송 지연(0.05 ~ 0.3초)만큼 늘 늦게 시작 · 끝났고, 첫 시작 신호가 버려지면 1초씩 더 늦었다. 또 셈 → 겨루기를 200ms 시계가
   알아챈 때로 잡아 두 폰이 각자 0 ~ 0.2초 더 어긋났다.
   이제 시작 신호를 내는 쪽(host)의 셈 시작이 기준이다. 시작 신호와 핑 답에 '셈 시작부터 흐른 ms(e)'를 싣고, 받은 쪽은
   핑을 보내 왕복 시간(rtt)을 재서 '기준 시각 = 받은 때 - e - rtt/2' 를 구한다. 왕복이 가장 짧았던 측정을 믿는다(NTP 와 같은 생각).
   두 폰 시계가 몇 초씩 달라도 상관없다(같은 폰 시계로 뺀 값만 쓴다). 겨루기 시작 · 끝은 기준 + 3초 · + 93초로 정확히. */
/** 핑 간격(ms) — 셈 동안과 겨루기 첫 몇 초는 자주(빨리 맞추려고), 그 뒤엔 드물게 */
export const PING_FAST_MS = 700, PING_SLOW_MS = 5000, PING_FAST_FOR_MS = (COUNT_S + 4) * 1000;
/** 이보다 긴 왕복은 믿지 않는다(ms) */
const RTT_MAX_MS = 3000;
/** 왕복을 아직 못 쟀을 때 한쪽 지연으로 치는 값(ms) */
const ONE_WAY_GUESS_MS = 60;
/** 받은 쪽이 '좋아요'를 다시 보내는 간격(ms) · 신청한 쪽이 답이 없을 때 신청을 다시 보내는 간격(같은 id) */
const YES_AGAIN_MS = 2000, ASK_AGAIN_MS = 2000;
/** 낚시 판의 단계 — 번호로 싣는다(voyageround 의 RoundPhase 와 같은 이름) */
export const PHASES = ["idle", "power", "fly", "wait", "bite", "fight", "landed", "lost"] as const;
export type DuelPhase = (typeof PHASES)[number];

/** t — 그 단계에 들어선 뒤 흐른 초(보내는 쪽 판). 실으면 받는 쪽이 지연만큼 앞당겨 그린다 */
export type Motion = { phase: DuelPhase; power: number; tension: number; hold: boolean; lean: number; t?: number };
export type Catch = { i: number; family: string; species?: string; cm: number; /** 뜰채로 건진 뛰는 물고기면 그 번호(duelplay) */ j?: number };
export type Tally = { sum: number; n: number; best: Catch | null };
export type DuelWhy = "time" | "left" | "quit" | "link";
export type DuelState =
  | { k: "idle" }
  | { k: "asking"; id: string; peer: string; at: number }
  | { k: "asked"; id: string; peer: string; at: number }
  | { k: "linking"; id: string; peer: string; host: boolean; at: number }
  | { k: "count"; id: string; peer: string; host: boolean; from: number }
  | { k: "play"; id: string; peer: string; host: boolean; from: number }
  | { k: "end"; id: string; peer: string; at: number }
  /** trust false — 이름표 없는 말(옛 앱 · 흉내)을 받았거나 두 사람 채널에 다른 사람이 끼었다. 결과는 보이되 승패 기록엔 안 센다(2026-12-21 리뷰) */
  | { k: "done"; id: string; peer: string; result: "win" | "lose" | "draw" | "void"; why: DuelWhy; mine: Tally; theirs: Tally; trust?: false };

/** 밖으로 보낼 것 — room: 같은 칸 채널, duel: 두 사람 채널, open/close: 두 사람 채널 열기 · 닫기 */
export type DuelOut = { to: "room"; msg: RoomMsg } | { to: "duel"; msg: DuelMsg & { t?: string } } | { open: string } | { close: true };
export type RoomMsg = { k: "d"; a: "ask" | "yes" | "no"; t: string; to: string; id: string };
export type DuelMsg =
  /** e — 시작 신호를 내는 쪽의 셈이 시작된 뒤 흐른 ms(옛 앱은 안 싣는다).
   *  v(g · p · q) — '대결 놀이(duelplay)를 알고 켜 두었다' + 내 낚시터 key. 둘 다 실어 보내야 켜진다 — 옛 앱은 안 싣고, 받아도 모른다 */
  | { k: "g"; e?: number; v?: string; /** a: 1 — 던지는 것 넷(duelplay 의 KINDS)을 안다. 둘 다 실어 보내야 넷을 쓰고, 아니면 문어만(2026-12-29) */ a?: 1; /** f: 2 — 튕겨 쳐내기(duelguard)를 안다. 둘 다 실어 보내야 그렇게 막고, 아니면 때맞춰 누르기. 1 은 2026-12-31 에 조금 쉽게 하기 전의 표라 모르는 것으로 친다 */ f?: 2 }
  /** 핑(q = 보낸 쪽 시계 ms) · 핑 답(q 를 그대로 · e = 답하는 쪽의 셈 시작부터 흐른 ms, 아직 셈 전이면 -1) */
  | { k: "p"; q: number; v?: string; a?: 1; f?: 2 }
  | { k: "q"; q: number; e: number; v?: string; a?: 1; f?: 2 }
  /** e — 이 단계에 들어선 뒤 흐른 ms(옛 앱은 안 싣는다) */
  | { k: "m"; p: number; w: number; n: number; h: 0 | 1; l: number; e?: number }
  /** j — 뜰채로 건진 뛰는 물고기의 번호(duelplay). 점수는 똑같이 더하고, 손에 들지는 않는다 */
  | { k: "c"; i: number; f: string; s?: string; cm: number; j?: number }
  /** a: 1 — 네 끝 점수를 받았다(받았다는 답이 올 때까지 다시 보낸다 · 옛 앱은 안 보내서 기다림 시간으로 끝난다) */
  | { k: "e"; sum: number; n: number; a?: 1 }
  /** f: 1 — 90초를 다 채운 뒤(끝 점수를 기다리다) 나갔다. 없으면 겨루다 그만둔 것(무효) */
  | { k: "x"; f?: 1 }
  | PlayMsg;

const ID = /^[a-z0-9]{10}$/, TAG = /^[a-z0-9]{8}$/, KEY = /^[a-z0-9_]{1,40}$/;
export const isDuelId = (v: unknown): v is string => typeof v === "string" && ID.test(v);
export const newDuelId = (rnd: () => number = Math.random) => Array.from({ length: 10 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(rnd() * 36)]).join("");
export const duelTopic = (id: string) => `duel:${id}`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const num = (v: unknown, a: number, b: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= a && v <= b ? v : null);

/** 같은 칸 채널의 신청 · 답 — 모양이 맞고 나에게 온 것만 */
export function readRoom(m: unknown, me: string): RoomMsg | null {
  if (!m || typeof m !== "object") return null; const o = m as Record<string, unknown>;
  if (o.k !== "d" || (o.a !== "ask" && o.a !== "yes" && o.a !== "no") || o.to !== me || typeof o.t !== "string" || !TAG.test(o.t) || o.t === me || !isDuelId(o.id)) return null;
  return { k: "d", a: o.a, t: o.t, to: me, id: o.id };
}
/** 두 사람 채널의 말 — 모양이 맞는 것만. 계열 · 종은 known 이 아는 key 만 */
export function readDuel(m: unknown, known: (family: string, species?: string) => boolean): DuelMsg | null {
  if (!m || typeof m !== "object") return null; const o = m as Record<string, unknown>;
  if (o.k === "x") return o.f === 1 ? { k: "x", f: 1 } : { k: "x" };
  const v = typeof o.v === "string" && KEY.test(o.v) ? { v: o.v, ...(o.a === 1 ? { a: 1 as const } : {}), ...(o.f === 2 ? { f: 2 as const } : {}) } : {};
  if (o.k === "g") { const e = num(o.e, 0, 600000); return e === null ? { k: "g", ...v } : { k: "g", e, ...v }; }
  if (o.k === "p") { const q = num(o.q, 0, 1e15); return q === null ? null : { k: "p", q, ...v }; }
  if (o.k === "q") { const q = num(o.q, 0, 1e15), e = num(o.e, -1, 600000); return q === null || e === null ? null : { k: "q", q, e, ...v }; }
  if (o.k === "i" || o.k === "b") return readPlay(o);
  if (o.k === "m") {
    const p = num(o.p, 0, PHASES.length - 1), w = num(o.w, 0, 100), n = num(o.n, 0, 100), l = num(o.l, -100, 100), e = num(o.e, 0, 600000);
    if (p === null || w === null || n === null || l === null || !Number.isInteger(p)) return null;
    const m: Extract<DuelMsg, { k: "m" }> = { k: "m", p, w, n, h: o.h === 1 ? 1 : 0, l }; if (e !== null) m.e = e; return m;
  }
  if (o.k === "c") {
    const i = num(o.i, 0, 999), cm = num(o.cm, 0.1, 3000); if (i === null || !Number.isInteger(i) || cm === null || typeof o.f !== "string" || !KEY.test(o.f)) return null;
    const s = typeof o.s === "string" && KEY.test(o.s) ? o.s : undefined; if (!known(o.f, s)) return null;
    const c: Extract<DuelMsg, { k: "c" }> = s ? { k: "c", i, f: o.f, s, cm } : { k: "c", i, f: o.f, cm }, j = num(o.j, 0, 99); if (j !== null && Number.isInteger(j)) c.j = j; return c;
  }
  if (o.k === "e") { const sum = num(o.sum, 0, 999999), n = num(o.n, 0, 999); if (sum === null || n === null) return null; return o.a === 1 ? { k: "e", sum, n, a: 1 } : { k: "e", sum, n }; }
  return null;
}
export const toMotion = (m: Extract<DuelMsg, { k: "m" }>): Motion => ({ phase: PHASES[m.p], power: m.w / 100, tension: m.n / 100, hold: m.h === 1, lean: m.l / 100 });

export function tally(list: Iterable<Catch>): Tally {
  let sum = 0, n = 0, best: Catch | null = null;
  for (const c of list) { sum += c.cm; n++; if (!best || c.cm > best.cm) best = c; }
  return { sum: Math.round(sum * 10) / 10, n, best };
}
/* 대결 연출 둘(2026-12-27) — 점수 · 판정은 건드리지 않는다(그리기만). 옛 앱과 붙어도 판정이 같다.
 *  ① 역전: 앞서던 쪽이 바뀌는 순간. 각 폰이 자기 점수판(같은 잡은 소식으로 쌓인다)에서 스스로 안다 — 새 소식 종류가 없다.
 *  ② 막판 스퍼트: 남은 FINAL_S 초부터, 마지막 FINAL_COUNT_S 초는 큰 숫자. 두 폰이 같은 대결 시계(left)로 켠다 — 소식이 닿는 때와 무관하다 */
export type Lead = 1 | 0 | -1;
/** 누가 앞서나 — 1 나 · -1 상대 · 0 동점. 문턱은 판정(verdict)과 같다 */
export function leadOf(mine: number, theirs: number): Lead { const d = mine - theirs; return Math.abs(d) < 0.05 ? 0 : d > 0 ? 1 : -1; }
/** 역전인가 — held 는 마지막으로 앞섰던 쪽(동점은 넘긴다: 동점을 거쳐 뒤집혀도 역전이다). 첫 리드(held 0)는 역전이 아니다 */
export function leadTurn(held: Lead, now: Lead): { turn: "up" | "down" | null; held: Lead } {
  if (now === 0) return { turn: null, held };
  return { turn: held !== 0 && held !== now ? (now > 0 ? "up" : "down") : null, held: now };
}
export const FINAL_S = 15, FINAL_COUNT_S = 5;
/** 막판 — 남은 초(left)로만 정한다. on: 막판인가 · fresh: 막 들어섰나(알림 띠, 첫 1.8초) · count: 마지막 큰 숫자(5 ~ 1, 아니면 0) */
export function finalOf(left: number | null): { on: boolean; fresh: boolean; count: number } {
  if (left === null || left <= 0 || left > FINAL_S) return { on: false, fresh: false, count: 0 };
  return { on: true, fresh: left > FINAL_S - 1.8, count: left <= FINAL_COUNT_S ? Math.ceil(left) : 0 };
}
export function verdict(mine: Tally, theirs: Tally): "win" | "lose" | "draw" {
  if (Math.abs(mine.sum - theirs.sum) < 0.05) return "draw";
  return mine.sum > theirs.sum ? "win" : "lose";
}

/** 한 기기의 대결 — 받은 말 · 내 몸짓 · 시계를 넣으면 상태가 바뀌고, 보낼 것은 out 에 쌓인다(부르는 쪽이 비운다) */
export class Duel {
  state: DuelState = { k: "idle" };
  out: DuelOut[] = [];
  /** 상대의 지금 몸짓(그리기용) · 그 몸짓이 시작된 때 */
  theirMotion: Motion = { phase: "idle", power: 0, tension: 0, hold: false, lean: 0 }; theirMotionAt = 0;
  /** 상대가 이번에 던져 낚은 물고기(그리기용, theirFish) · 그것을 든 몸짓(landed)까지 봤나 */
  private held: Catch | null = null; private heldUp = false;
  private mine: Catch[] = []; private theirs = new Map<number, Catch>(); private theirEnd: { sum: number; n: number } | null = null;
  private seen = 0; private peerOn = false; private lastAsk = new Map<string, number>(); private heardAsk = new Map<string, number>();
  private relinked = false;
  private sentMotion: Motion | null = null; private sentAt = 0; private yesAt = 0; private goAt = 0; private endSent = 0; private acked = false;
  /** 상대가 두 사람 채널에서 마지막으로 빠진 때(없으면 null) — 끝나기 전에 나갔는지 가른다 */
  private lostAt: number | null = null;
  /* 서명(2026-12-21 리뷰) — 두 사람 채널은 공개라 id 만 알면 누구나 끝 점수(e) · 물고기(c)를 흉내 내 승패를 바꿀 수 있었다.
     signed: 상대가 이름표를 실어 보냈다(새 앱) — 그 뒤로 이름표 없는 말은 버린다. tainted: 이름표 없는 말을 받았거나 채널에 남이 끼었다 */
  private signed = false; private tainted = false;
  /* 시계 맞추기 — base: 셈이 시작된 때(이 폰 시계). host 는 제 시계 그대로, 받은 쪽은 핑으로 고친다. rtt: 가장 짧았던 왕복(ms) */
  private base = 0; private rtt = Infinity; private baseBy: "none" | "go" | "ping" = "none"; private pingAt = -Infinity;
  /** 상대 몸짓의 시작 때를 '받은 때'로만 적었나(e 가 없는 옛 앱) */
  private motionGuess = true;
  /** 시간이 다 돼 거둔 신청 — 늦게 온 '좋아요'에 '그만'을 다시 알린다 */
  private gaveUp: { id: string; peer: string } | null = null;
  /** 다시 보낸 신청 · 마지막으로 거절한 신청 — 같은 칸 채널의 말은 버려질 수 있다(2026-12-21 싱크: 신청 하나가 버려지면 15초를 기다리다 그냥 거둬졌다 — 버림 20% 모의에서 5판 중 1판) */
  private askAt = -Infinity; private saidNo: { id: string; peer: string } | null = null;
  /** 대결 놀이(뜰채 · 문어) — 켜 두었으면 지금 내 낚시터 key(stand 로 채운다), 껐으면 null. 대결이 이어질 때 한 번 읽어 그 판 내내 그대로다 */
  spot: string | null = null; private plus: string | null = null;
  /** 던지는 것 넷을 켜 두었나(sea.json 의 duelkinds) */
  private kinds = false; private more = false; /** 튕겨 쳐내기를 켜 두었나(sea.json 의 duelguard) */ private flicks = false; private swat = false;
  readonly play = new Play((m) => this.say(m));
  readonly me: string; private rnd: () => number; private wall: (() => number) | null;
  constructor(me: string, rnd: () => number = Math.random, wall?: () => number) { this.me = me; this.rnd = rnd; this.wall = wall ?? null; }

  /** 지금 이 사람에게 신청할 수 있나 — 쉬는 중이고, 방금 신청했던 사람이 아니면 */
  canAsk(peer: string, now: number) { return this.state.k === "idle" && peer !== this.me && now - (this.lastAsk.get(peer) ?? -Infinity) >= ASK_GAP_MS; }
  /** 같은 사람에게 다시 신청하기까지 남은 초(0 이면 바로 가능) */
  canAskLeft(peer: string, now: number) { return Math.max(0, Math.ceil((ASK_GAP_MS - (now - (this.lastAsk.get(peer) ?? -Infinity))) / 1000)); }
  ask(peer: string, now: number): boolean {
    if (!TAG.test(peer) || !this.canAsk(peer, now)) return false;
    const id = newDuelId(this.rnd); this.lastAsk.set(peer, now); this.state = { k: "asking", id, peer, at: now }; this.askAt = now;
    this.out.push({ to: "room", msg: { k: "d", a: "ask", t: this.me, to: peer, id } }); return true;
  }
  /** 받은 신청에 답하기 */
  answer(yes: boolean, now: number) {
    const s = this.state; if (s.k !== "asked") return;
    this.out.push({ to: "room", msg: { k: "d", a: yes ? "yes" : "no", t: this.me, to: s.peer, id: s.id } });
    if (!yes) { this.saidNo = { id: s.id, peer: s.peer }; this.state = { k: "idle" }; return; }
    this.link(s.id, s.peer, false, now); this.yesAt = now;
  }
  /** 신청을 거두거나 겨루다 그만두기 — 무효 */
  quit(now: number) {
    const s = this.state;
    if (s.k === "asking") { this.giveUp(s); return; } // 거둔 것을 상대에게도(예전엔 상대 화면에 신청이 15초 남았다)
    if (s.k === "asked") { this.answer(false, now); return; }
    // 연결 중이면 같은 칸에도 '그만' — 두 사람 채널이 아직 안 붙어 x 가 닿지 않는다(2026-12-21 리뷰: 상대는 12초 연결을 기다렸다)
    if (s.k === "linking") this.out.push({ to: "room", msg: { k: "d", a: "no", t: this.me, to: s.peer, id: s.id } });
    // 90초를 다 채우고 상대 점수를 기다리던 중이면 무효가 아니다 — 끝 점수를 한 번 더 보내고 지금 아는 것으로 닫는다(2026-12-21 싱크:
    // 이때 화면을 내리거나 닻을 올리면 끝난 판이 '그만뒀어요'로 지워졌다)
    if (s.k === "end") { this.sendEnd(now); this.say({ k: "x", f: 1 }); this.close(); return; }
    if (s.k === "linking" || s.k === "count" || s.k === "play") { this.say({ k: "x" }); this.finish("void", "quit"); }
  }
  /** 결과를 본 뒤 닫기 */
  reset() { if (this.state.k === "done") this.state = { k: "idle" }; }

  /** 같은 칸 채널에서 받은 것 — accept: 신청을 받나('신청 받지 않기'면 false) · near: 그 사람이 대결할 수 있는 자리인가 */
  room(raw: unknown, now: number, accept: boolean, near: (tag: string) => boolean) {
    const m = readRoom(raw, this.me); if (!m) return; const s = this.state;
    if (m.a === "ask") {
      // 다시 온 같은 신청 — 이미 받았으면 그대로, 이미 거절했으면 거절을 다시(먼젓번 거절이 버려졌을 수 있다)
      if (s.k === "asked" && s.id === m.id && s.peer === m.t) return;
      if (this.saidNo && this.saidNo.id === m.id && this.saidNo.peer === m.t) { this.out.push({ to: "room", msg: { k: "d", a: "no", t: this.me, to: m.t, id: m.id } }); return; }
      if (now - (this.heardAsk.get(m.t) ?? -Infinity) < ASK_GAP_MS / 2) return; this.heardAsk.set(m.t, now);
      // 서로 동시에 신청했으면 둘 다 받아들인 것으로 — 이름표가 작은 쪽이 시작 신호를 낸다(id 도 그쪽 것)
      // 상대 쪽엔 내 신청이 안 닿았을 수 있다 — 고른 id 로 바로 '좋아요'를 보낸다(상대가 아직 '신청 중'이면 이걸로 들어온다)
      if (s.k === "asking" && s.peer === m.t) { const host = this.me < m.t, id = host ? s.id : m.id; this.link(id, m.t, host, now); this.out.push({ to: "room", msg: { k: "d", a: "yes", t: this.me, to: m.t, id } }); return; }
      // 이미 그 사람과 잇는 중 · 겨루는 중이면 늦게 온 신청은 그냥 둔다 — 동시 신청에서 '좋아요'가 신청보다 먼저 닿으면 같은 id 로 '그만'을 보내
      // 상대(시작 신호를 내는 쪽)를 닫았다(2026-12-21 리뷰 — 연결 중 '그만'을 양쪽이 듣게 된 뒤로 생길 수 있는 길)
      if ((s.k === "linking" || s.k === "count" || s.k === "play" || s.k === "end") && s.peer === m.t) return;
      if (s.k !== "idle" || !accept || !near(m.t)) { this.saidNo = { id: m.id, peer: m.t }; this.out.push({ to: "room", msg: { k: "d", a: "no", t: this.me, to: m.t, id: m.id } }); return; }
      this.state = { k: "asked", id: m.id, peer: m.t, at: now }; return;
    }
    if (m.a === "no") {
      // 신청한 사람이 거뒀다 — 받은 신청 · 막 받아들여 연결하던 것을 닫는다
      if (s.k === "asked" && s.peer === m.t && s.id === m.id) { this.state = { k: "idle" }; return; }
      // 상대가 거뒀다 — 내가 그만둔 것이 아니다. 시작 신호를 내는 쪽도(2026-12-21 리뷰: 받은 쪽이 연결 중에 그만두면 12초를 기다렸다) — id 가 같을 때만
      if (s.k === "linking" && s.peer === m.t && s.id === m.id) { this.finish("void", "left"); return; }
      if (s.k === "asking" && s.peer === m.t && s.id === m.id) { this.state = { k: "idle" }; this.declined = true; this.declineWhy = "no"; }
      return;
    }
    // 이미 거둔 신청에 늦게 온 '좋아요' — 상대는 연결을 기다리고 있다. '그만'을 다시 알린다(먼젓번 '그만'이 버려졌을 수 있다)
    if (s.k !== "asking" && this.gaveUp && this.gaveUp.id === m.id && this.gaveUp.peer === m.t) { this.out.push({ to: "room", msg: { k: "d", a: "no", t: this.me, to: m.t, id: m.id } }); return; }
    if (s.k !== "asking" || s.peer !== m.t) return;
    if (s.id === m.id) { this.link(s.id, s.peer, true, now); return; }
    // 동시에 신청했는데 내 신청만 상대에게 안 닿았다 — 이름표가 작은 쪽(시작 신호를 내는 쪽)의 id 로 온 '좋아요'면 받아들인다
    if (m.t < this.me) this.link(m.id, m.t, false, now);
  }
  /** 거절당했나(한 번 읽으면 지운다) · 사유(거절 vs 시간 초과) */
  declined = false;
  declineWhy: "no" | "timeout" | null = null;

  /** 두 사람 채널에 상대가 있나(presence) */
  presence(here: boolean, now: number) { if (this.peerOn && !here) this.lostAt = now; this.peerOn = here; if (here) { this.seen = now; this.lostAt = null; } }
  /** 두 사람 채널에 상대 말고 다른 사람(또는 같은 이름표 둘)이 있다 — 이 판은 승패 기록에 세지 않는다 */
  crowd() { const k = this.state.k; if (k === "linking" || k === "count" || k === "play" || k === "end") this.tainted = true; }
  /** 두 사람 채널에서 받은 것 */
  duel(raw: unknown, now: number, known: (family: string, species?: string) => boolean) {
    const m = readDuel(raw, known), s = this.state; if (!m) return;
    if (s.k !== "linking" && s.k !== "count" && s.k !== "play" && s.k !== "end") return;
    // 서명 — 이름표가 있으면 상대 것이어야 한다. 상대가 한 번 실었으면 그 뒤 이름표 없는 말은 흉내로 보고 버린다.
    // 이름표 없는 말만 오면 옛 앱이다 — 받되(옛 앱과도 겨룬다) 이 판은 승패 기록에 세지 않는다. ⚠ 이름표는 같은 칸 presence 에 보이는 값이라
    // 마음먹고 흉내 내면 막지 못한다 — 막는 건 이름표 없는 끼어들기 · 다른 이름표뿐이다(완전히 막으려면 비공개 채널 · 키가 필요하다)
    const t = (raw as { t?: unknown }).t;
    if (t !== undefined) { if (t !== s.peer) return; this.signed = true; } else if (this.signed) return; else this.tainted = true;
    this.seen = now;
    if ((m.k === "g" || m.k === "p" || m.k === "q") && m.v !== undefined) this.agree(m.v, now, m.a === 1, m.f === 2);
    if (m.k === "i" || m.k === "b") { if (s.k === "play") this.play.hear(m, this.clock(now)); return; }
    if (m.k === "g") {
      if (s.k === "linking" && !s.host) { this.state = { k: "count", id: s.id, peer: s.peer, host: false, from: now }; this.base = now; this.baseBy = "none"; }
      // 시작 신호에 실린 흐른 시간으로 기준을 앞당긴다 — 핑으로 맞추기 전까지(늦게 온 신호일수록 기준이 늦어지므로 가장 이른 값)
      const n = this.state; if ((n.k === "count" || n.k === "play") && !n.host && m.e !== undefined && this.baseBy !== "ping") {
        const b = now - m.e - (Number.isFinite(this.rtt) ? this.rtt / 2 : ONE_WAY_GUESS_MS); if (this.baseBy === "none" || b < this.base) this.setBase(b, "go");
      }
      return;
    }
    if (m.k === "p") { this.say({ k: "q", q: m.q, e: s.k === "count" || s.k === "play" ? Math.max(0, Math.round(now - this.base)) : -1, ...this.know() }); return; }
    if (m.k === "q") {
      const r = now - m.q; if (!(r >= 0 && r <= RTT_MAX_MS)) return;
      const better = r <= this.rtt; if (better) this.rtt = r;
      // 시작 신호가 모두 버려져 아직 '연결 중'인데 상대는 이미 셈 · 겨루기다 — 핑 답의 흐른 시간으로 들어간다(2026-12-22 — 예전엔 시작 신호를 1초마다 3번 다 잃으면 12초 뒤 '연결 실패')
      if (m.e >= 0 && s.k === "linking" && !s.host) { this.state = { k: "count", id: s.id, peer: s.peer, host: false, from: now }; this.base = now; this.baseBy = "none"; this.setBase(now - m.e - r / 2, "ping"); return; }
      // 받은 쪽만 기준을 고친다 — 왕복이 가장 짧았던 답을 믿는다(지연이 한쪽으로 쏠렸을 때의 오차가 가장 작다)
      if (better && m.e >= 0 && "host" in s && !s.host && (s.k === "count" || s.k === "play")) this.setBase(now - m.e - r / 2, "ping");
      return;
    }
    if (m.k === "x") {
      // 상대가 90초를 다 채우고 나갔다(f: 1 — 끝 점수를 먼저 실어 보낸다) — 내 판도 끝으로 닫는다. 시계가 아주 조금 어긋나 내가 아직 겨루는 중이어도 1.5초 안이면 같다.
      // f 가 없으면 상대는 겨루다 그만뒀다 — 내가 이미 끝이어도 무효(상대 쪽도 무효라 두 화면이 같다)
      if (m.f === 1 && (s.k === "end" || (s.k === "play" && now - s.from >= DUEL_S * 1000 - 1500))) { if (s.k === "play") { this.sendEnd(now); this.state = { k: "end", id: s.id, peer: s.peer, at: now }; } this.close(); return; }
      this.finish("void", "left"); return; // 상대가 그만뒀다 — 화면엔 '상대가 나갔어요'(내가 그만둔 것과 가른다)
    }
    if (m.k === "m") {
      const mo = toMotion(m), wall = this.wall ? this.wall() : now;
      // 그 단계가 시작된 때 — 상대가 실어 보낸 흐른 시간 + 한쪽 지연만큼 앞당긴다. 같은 단계면 더 이른 값만(지연이 큰 말이 그림을 뒤로 돌리지 않게)
      if (m.e !== undefined) {
        const at = wall - m.e - (Number.isFinite(this.rtt) ? this.rtt / 2 : ONE_WAY_GUESS_MS);
        if (mo.phase !== this.theirMotion.phase || this.motionGuess || at > this.theirMotionAt + 400) this.theirMotionAt = at; else this.theirMotionAt = Math.min(this.theirMotionAt, at);
        this.motionGuess = false;
      } else if (mo.phase !== this.theirMotion.phase) { this.theirMotionAt = wall; this.motionGuess = true; }
      /* 다시 던지면 손을 비운다 — 쓰레기 · 유리병 · 세지 않는 물고기를 건지면 '낚았다'(c)가 안 오므로, 비우지 않으면 지난 물고기를 또 든다 */
      if (mo.phase === "landed") this.heldUp = !!this.held; else if (mo.phase !== "fight" || this.heldUp) this.held = null;
      this.theirMotion = mo; return;
    }
    if (m.k === "c") { if (!this.theirs.has(m.i) && this.theirs.size < 200) { const one: Catch = { i: m.i, family: m.f, species: m.s, cm: m.cm }; this.theirs.set(m.i, one); /* 뜰채로 건진 것은 손에 들지 않는다 */ if (m.j !== undefined) { one.j = m.j; if (!this.play.theirs.has(m.j)) this.play.theirs.set(m.j, this.clock(now)); return; } /* 다시 던진 뒤에 늦게 온 소식은 점수만 — 손에 남기면 다음에 건진 쓰레기를 이 물고기로 그린다 */ const ph = this.theirMotion.phase; this.held = ph === "fight" || ph === "landed" ? one : null; this.heldUp = ph === "landed"; } return; }
    if (m.k === "e") {
      // 끝 점수 주고받기 — 받았으면 '받았다'를 실어 답하고, 상대도 내 것을 받았다고 하면(또는 떠나면 · 기다림이 끝나면) 닫는다.
      // 한 번 보내고 바로 닫으면 말 둘이 버려질 때 둘 다 '이겼어요'가 될 수 있었다(2026-12-18 리뷰)
      const fresh = !this.theirEnd; this.theirEnd = { sum: m.sum, n: m.n }; if (m.a === 1) this.acked = true;
      if (s.k === "end") { if (fresh || m.a !== 1) this.sendEnd(now); if (this.acked) this.close(); }
    }
  }

  /** 내 몸짓 — 단계가 바뀌면 바로, 싸우는 동안은 MOTION_MS 마다 */
  motion(mo: Motion, now: number) {
    const s = this.state; if (s.k !== "count" && s.k !== "play" && s.k !== "end") return;
    const was = this.sentMotion, changed = !was || was.phase !== mo.phase;
    // 기다리는 동안에도 MOTION_KEEP_MS 마다 한 번 — 두 사람 채널의 presence 가 잠깐 빠져도 이 소식이 '아직 있다'를 알린다(2026-12-19 끊김)
    if (!changed && !(mo.phase === "fight" || mo.phase === "power") && now - this.sentAt < MOTION_KEEP_MS) return;
    if (!changed && now - this.sentAt < MOTION_MS) return;
    this.sentMotion = mo; this.sentAt = now;
    const m: Extract<DuelMsg, { k: "m" }> = { k: "m", p: PHASES.indexOf(mo.phase), w: Math.round(clamp(mo.power, 0, 1) * 100), n: Math.round(clamp(mo.tension, 0, 1) * 100), h: mo.hold ? 1 : 0, l: Math.round(clamp(mo.lean, -1, 1) * 100) };
    if (typeof mo.t === "number" && Number.isFinite(mo.t)) m.e = Math.round(clamp(mo.t * 1000, 0, 600000));
    this.say(m);
  }
  /** 내가 끌어올렸다 — 겨루는 시간 안에 끌어올린 것만 센다. 세었으면 true.
   *  hookedAt(같은 시계) — 바늘에 건 때. 겨루기 시작 전에 건 물고기는 세지 않는다(2026-12-22 — 대결을 받을 때 이미 힘겨루기 중이던 물고기가 들어갔다) */
  caught(c: { family: string; species?: string; cm: number }, now: number, hookedAt?: number): boolean {
    const s = this.state; if (s.k !== "play" || now - s.from > DUEL_S * 1000 || !(c.cm > 0)) return false;
    if (typeof hookedAt === "number" && hookedAt < s.from) return false;
    const one: Catch = { i: this.mine.length, family: c.family, species: c.species, cm: Math.round(c.cm * 10) / 10 }; this.mine.push(one);
    this.say(one.species ? { k: "c", i: one.i, f: one.family, s: one.species, cm: one.cm } : { k: "c", i: one.i, f: one.family, cm: one.cm });
    if (this.play.on) this.play.gain(); // 한 마리 낚으면 던질 문어 하나
    return true;
  }
  /** 뛰는 물고기 j 를 뜰채로 건졌다 — 낚은 것과 같은 소식(c)으로 보내 점수가 한 갈래로 쌓인다. 건졌으면 그 물고기 */
  net(j: number, now: number): Leaper | null {
    const s = this.state; if (s.k !== "play" || now - s.from > DUEL_S * 1000) return null; const l = this.play.net(j, this.clock(now)); if (!l) return null;
    const one: Catch = { i: this.mine.length, family: l.family, species: l.species, cm: l.cm, j }; this.mine.push(one);
    this.say(l.species ? { k: "c", i: one.i, f: l.family, s: l.species, cm: l.cm, j } : { k: "c", i: one.i, f: l.family, cm: l.cm, j }); return l;
  }
  /** 문어 던지기 · 막기 · 먹물 다 닦음 */
  toss(now: number): boolean { return this.state.k === "play" && this.play.toss(this.clock(now)); }
  block(now: number): "ok" | "miss" | "wait" { return this.state.k === "play" ? this.play.block(this.clock(now)) : "wait"; }
  /** 튕겨 쳐내기 */
  flick(dir: Dir, now: number): Swat { return this.state.k === "play" ? this.play.flick(dir, this.clock(now)) : "wait"; }
  wiped(now: number): boolean { return this.state.k === "play" && this.play.wiped(this.clock(now)); }
  /** 대결 시계 T — 겨루기가 시작된 뒤 흐른 초(두 폰이 같다). 겨루는 중이 아니면 -1 */
  clock(now: number): number { const s = this.state; return s.k === "play" ? (now - s.from) / 1000 : -1; }
  /** 지금 내 낚시터(놀이를 꺼 두었으면 null) — 부르는 쪽이 시계마다 알려 준다 */
  stand(spot: string | null, kinds = false, flicks = false) { this.spot = spot; this.kinds = kinds; this.flicks = flicks; }
  private know(): { v?: string; a?: 1; f?: 2 } { return this.plus === null ? {} : { v: this.plus, ...(this.more ? { a: 1 as const } : {}), ...(this.swat ? { f: 2 as const } : {}) }; }
  /** 상대도 놀이를 안다 — 둘 다 켜 두었으면 켠다. 물고기는 시작 신호를 내는 쪽의 낚시터 것(두 사람이 낚시터 경계에 나뉘어 있어도 같게) */
  private agree(theirs: string, now: number, kinds: boolean, flicks: boolean) {
    const s = this.state; if (this.plus === null || this.play.on || (s.k !== "linking" && s.k !== "count" && s.k !== "play")) return;
    if (s.k === "play" && this.clock(now) > AGREE_BY_S) return; this.play.start(s.id, s.host ? this.plus : theirs, s.host ? 0 : 1, this.more && kinds, this.swat && flicks);
  }

  /** 시계 — 기다림 · 셈 · 끝 · 끊김을 본다 */
  tick(now: number) {
    const s = this.state;
    // 답이 없어 거둘 때도 상대에게 '그만'(2026-12-21 리뷰) — 15초 끝에 상대가 '좋아요'를 누르면 상대는 12초 연결을 기다리다 '연결 실패'였다
    if (s.k === "asking" && now - s.at > ASK_MS) { this.giveUp(s); this.declined = true; this.declineWhy = "timeout"; return; }
    if (s.k === "asking" && now - this.askAt >= ASK_AGAIN_MS) { this.askAt = now; this.out.push({ to: "room", msg: { k: "d", a: "ask", t: this.me, to: s.peer, id: s.id } }); }
    if (s.k === "asked" && now - s.at > ASK_MS) { this.answer(false, now); return; }
    if (s.k === "linking") {
      if (s.host && this.peerOn) { this.base = now; this.baseBy = "ping"; this.say({ k: "g", e: 0, ...this.know() }); this.goAt = now; this.state = { k: "count", id: s.id, peer: s.peer, host: true, from: now }; return; }
      // 받은 쪽은 상대가 두 사람 채널에 올 때까지 '좋아요'를 다시 보낸다(같은 칸 채널의 말은 버려질 수 있다)
      // 시작 신호를 내는 쪽도 — 동시에 신청해 내 신청만 버려졌으면 상대는 아직 '신청 중'이라 이 '좋아요'로 들어온다
      if (!this.peerOn && now - this.yesAt >= YES_AGAIN_MS) { this.yesAt = now; this.out.push({ to: "room", msg: { k: "d", a: "yes", t: this.me, to: s.peer, id: s.id } }); }
      // 받은 쪽은 상대가 채널에 있으면 핑도 — 답에 셈이 시작된 지 얼마인지가 실려 온다(시작 신호를 다 잃어도 들어간다)
      if (!s.host && this.peerOn && now - this.pingAt >= PING_FAST_MS) { this.pingAt = now; this.say({ k: "p", q: Math.round(now), ...this.know() }); }
      // 12초 안에 못 붙으면 두 사람 채널을 한 번 새로 열고 12초 더 기다린다(2026-12-22 — 채널 가입이 한 번 실패하면 그대로 '연결 실패'였다)
      if (now - s.at > LINK_MS) { if (this.relinked) { this.finish("void", "link"); return; } this.relinked = true; this.state = { ...s, at: now }; this.out.push({ open: s.id }); }
      return;
    }
    if ((s.k === "count" || s.k === "play") && !this.peerOn && now - this.seen > DROP_MS) { this.finish("void", "left"); return; }
    // 시작 신호가 버려졌을 수 있다 — 셈 동안 1초마다 다시(받은 쪽은 이미 셈이면 무시한다)
    if (s.k === "count" && s.host && now - this.goAt >= 1000) { this.goAt = now; this.say({ k: "g", e: Math.round(now - this.base), ...this.know() }); }
    // 핑 — 둘 다 보낸다(왕복은 상대 몸짓 그리기에도 쓴다). 받은 쪽은 답으로 시계를 맞춘다
    if ((s.k === "count" || s.k === "play") && now - this.pingAt >= (now - this.base < PING_FAST_FOR_MS ? PING_FAST_MS : PING_SLOW_MS)) { this.pingAt = now; this.say({ k: "p", q: Math.round(now), ...this.know() }); }
    if (s.k === "play") this.play.tick(this.clock(now));
    // 겨루기 시작은 기준 + 3초 정확히(예전엔 200ms 시계가 알아챈 때라 두 폰이 각자 0 ~ 0.2초 늦었다)
    if (s.k === "count" && now - s.from >= COUNT_S * 1000) { this.state = { k: "play", id: s.id, peer: s.peer, host: s.host, from: s.from + COUNT_S * 1000 }; return; }
    if (s.k === "play" && now - s.from >= DUEL_S * 1000) {
      this.sendEnd(now);
      this.state = { k: "end", id: s.id, peer: s.peer, at: now }; return;
    }
    // 끝 점수는 한 번만 보내면 버려질 수 있다 — '받았다'가 올 때까지 1초마다 다시
    if (s.k === "end" && now - this.endSent >= 1000) this.sendEnd(now);
    // 상대 점수가 있고 상대가 떠났으면(받고 닫았다) 더 기다리지 않는다
    if (s.k === "end" && ((this.theirEnd && !this.peerOn && now - this.seen > 1500) || now - s.at > END_WAIT_MS)) this.close();
  }

  /** 거절당했다는 표시를 한 번 꺼낸다 */
  takeDeclined() { const v = this.declined; this.declined = false; this.declineWhy = null; return v; }
  /** 거절 · 시간 초과 사유를 한 번 꺼낸다 */
  takeDeclineWhy(): "no" | "timeout" | null { const v = this.declineWhy ?? (this.declined ? "no" : null); this.declined = false; this.declineWhy = null; return v; }
  /** 신청 · 받은 신청의 남은 시간(초) */
  askLeft(now: number): number | null { const s = this.state; return s.k === "asking" || s.k === "asked" ? Math.max(0, (ASK_MS - (now - s.at)) / 1000) : null; }
  /** 시작 직후 '시작!' 표시 구간(0.9초) */
  goFlash(now: number): boolean { const s = this.state; return s.k === "play" && now - s.from < 900; }
  /** 마지막으로 잡은 것(상대가 낚으면 한 줄 알린다) */
  latest() { let t: Catch | null = null; for (const c of this.theirs.values()) if (!t || c.i > t.i) t = c; return { mine: this.mine.at(-1) ?? null, theirs: t }; }
  /** 상대가 이번에 던져 낚은 물고기 — 같은 물고기면 늘 같은 객체다(장면이 모델을 다시 받지 않게). '낚았다'(c)는 몸짓(landed)보다 먼저 오기도 늦게 오기도 해서,
   *  손에 든 때인지는 부르는 쪽이 theirMotion 으로 본다. 모르는 것(쓰레기 · 세지 않는 물고기 · 놓친 말)은 null */
  theirFish(): Catch | null { return this.held; }
  /** 지금 점수(겨루는 동안 화면 위) */
  score() { return { mine: tally(this.mine), theirs: tally(this.theirs.values()) }; }
  /** 남은 시간(초) — 셈이면 음수(-3 ~ 0) */
  left(now: number): number | null { const s = this.state; if (s.k === "count") return -Math.max(0, COUNT_S - (now - s.from) / 1000); if (s.k === "play") return Math.max(0, DUEL_S - (now - s.from) / 1000); return null; }
  /** 두 사람 채널 이름 — 열려 있어야 할 때만 */
  topic(): string | null { const s = this.state; return s.k === "linking" || s.k === "count" || s.k === "play" || s.k === "end" ? duelTopic(s.id) : null; }

  /** 기준 시각을 바꾼다 — 셈 · 겨루기의 from 도 같이 옮긴다 */
  private setBase(b: number, by: "go" | "ping") {
    this.base = b; this.baseBy = by; const s = this.state;
    if (s.k === "count") this.state = { ...s, from: b }; else if (s.k === "play") this.state = { ...s, from: b + COUNT_S * 1000 };
  }
  /** 화면 숫자(셈 · 남은 초)가 다음에 바뀌기까지(ms) — 부르는 쪽이 그때 맞춰 다시 그린다. 셈 · 겨루기가 아니면 null */
  edgeIn(now: number): number | null {
    const s = this.state; if (s.k !== "count" && s.k !== "play") return null;
    const frac = (((now - s.from) % 1000) + 1000) % 1000; return 1000 - frac; // 셈은 3 → 2 → 1, 겨루기는 남은 초 — 둘 다 from 에서 1초마다 바뀐다
  }
  /** 지금 잰 왕복(ms, 못 쟀으면 null) — 확인용 */
  rttMs(): number | null { return Number.isFinite(this.rtt) ? this.rtt : null; }
  private sendEnd(now: number) { const t = tally(this.mine); this.endSent = now; this.say(this.theirEnd ? { k: "e", sum: t.sum, n: t.n, a: 1 } : { k: "e", sum: t.sum, n: t.n }); }
  /** 두 사람 채널로 — 내 이름표를 싣는다(옛 앱은 모르는 칸이라 읽지 않는다) */
  private say(msg: DuelMsg) { this.out.push({ to: "duel", msg: { ...msg, t: this.me } }); }
  private giveUp(s: Extract<DuelState, { k: "asking" }>) {
    this.out.push({ to: "room", msg: { k: "d", a: "no", t: this.me, to: s.peer, id: s.id } }); this.gaveUp = { id: s.id, peer: s.peer }; this.state = { k: "idle" };
  }
  private link(id: string, peer: string, host: boolean, now: number) {
    this.mine = []; this.theirs.clear(); this.held = null; this.heldUp = false; this.theirEnd = null; this.acked = false; this.peerOn = false; this.relinked = false; this.lostAt = null; this.seen = now; this.sentMotion = null; this.yesAt = now;
    this.signed = false; this.tainted = false; this.base = now; this.rtt = Infinity; this.baseBy = "none"; this.pingAt = -Infinity; this.motionGuess = true; this.play.reset(); this.plus = this.spot; this.more = this.kinds; this.swat = this.flicks;
    this.theirMotion = { phase: "idle", power: 0, tension: 0, hold: false, lean: 0 }; this.theirMotionAt = this.wall ? this.wall() : now;
    this.state = { k: "linking", id, peer, host, at: now }; this.out.push({ open: id });
  }
  /** 끝 — 상대가 보낸 끝 점수보다 받은 물고기가 적으면(놓친 말) 끝 점수를 믿는다 */
  private close() {
    const s = this.state, got = tally(this.theirs.values()), end = this.theirEnd;
    // 상대 끝 점수가 끝내 안 왔고, 내 시간이 끝나기 전에 상대가 나갔다 — 겨루기를 마치지 못한 판이다(이긴 것으로 세지 않는다)
    if (!end && s.k === "end" && !this.peerOn && this.lostAt !== null && this.lostAt <= s.at) { this.finish("void", "left"); return; }
    const theirs: Tally = end && end.sum > got.sum ? { sum: end.sum, n: Math.max(end.n, got.n), best: got.best } : got;
    const mine = tally(this.mine); this.done(verdict(mine, theirs), "time", mine, theirs);
  }
  private finish(result: "void", why: DuelWhy) { this.done(result, why, tally(this.mine), tally(this.theirs.values())); }
  private done(result: "win" | "lose" | "draw" | "void", why: DuelWhy, mine: Tally, theirs: Tally) {
    const s = this.state; if (s.k === "idle" || s.k === "done") return;
    this.state = this.tainted ? { k: "done", id: s.id, peer: s.peer, result, why, mine, theirs, trust: false } : { k: "done", id: s.id, peer: s.peer, result, why, mine, theirs }; this.out.push({ close: true });
  }
}

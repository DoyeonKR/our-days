/* 같이 타기(2026-12-31) — 바다에서 만난 두 사람이 배 하나에 탄다. [사용자: "친구끼리 만나면 배를 같이타는 기능도 만들고"]
 * 이 파일은 규칙과 주고받는 말(순수)만 — 소켓은 lib/useSea 의 방송(같은 방), 장면은 voyage3d/scene 의 ride, 단추는 components/voyage/SeaCrew.
 *  · 신청한 사람이 상대 배에 옮겨 탄다. 배 주인(owner)은 바뀌지 않고, 키를 잡은 사람(driver)만 바뀐다.
 *  · 배는 키를 잡은 화면 하나가 움직인다. 탄 사람 화면은 그 배의 자리를 그대로 따라 그린다 — 둘이 따로 계산하면 화면이 갈라진다.
 *  · 키를 넘길 때마다 번호(n)를 올린다. 늦게 온 옛 소식(작은 번호)은 버린다. 같은 번호가 부딪히면 배 주인 쪽을 따른다.
 *  · 둘 다 3초마다 'on' 을 보낸다 — 다른 사람 화면도 이것으로 누가 누구 배에 탔는지 안다(명단 값은 3초보다 자주 못 바꾼다).
 *  · 12초 동안 소식이 없으면 끝낸다(앱을 내렸거나 연결이 끊겼다). 저마다 자기 배로 돌아온다.
 *  · 공개 채널이라 남이 흉내 낼 수 있다 — 글은 싣지 않고, 이름표 · 번호만 본다. 하트 · 기록이 걸리지 않는다. */

/** 이만큼(m) 가까우면 신청할 수 있다 */
export const CREW_RANGE = 60;
/** 신청이 살아 있는 동안 · 같은 사람에게 다시 신청하기까지 · 소식을 보내는 간격 · 끊긴 것으로 보는 시간 */
export const ASK_MS = 15_000, ASK_GAP_MS = 8000, BEAT_MS = 3000, DROP_MS = 12_000;

export type CrewMsg = { k: "r"; a: "ask" | "yes" | "no" | "on" | "off" | "fish"; t: string; to: string; id: string; /** 지금 키를 잡은 사람(on) */ d?: string; /** 키가 넘어간 횟수(on) */ n?: number; /** 둘이 탄 배(on — 배 주인만 싣는다) */ b?: string; /** 닻을 내렸다(on — 키를 잡은 사람만 싣는다) */ f?: 1; /** 거절한 까닭 — 다른 일을 하는 중 */ w?: 1 };
export type CrewState =
  | { k: "idle" }
  | { k: "asking"; to: string; id: string; at: number }
  | { k: "asked"; from: string; id: string; at: number }
  | { k: "crew"; id: string; mate: string; /** 내 배인가 */ owner: boolean; driver: string; n: number; at: number; heard: number; /** 주인이 알려 준 배(내가 주인이면 null) · 키를 잡은 사람이 닻을 내렸나 */ boat: string | null; moored: boolean };
/** 장면(voyage3d/scene)에 건네는 것 — own 내 배인가 · drive 내가 키를 잡았나 · anchored 키를 잡은 화면이 닻을 내렸나 */
export type Ride = { t: string; boat: string; own: boolean; drive: boolean; anchored: boolean };
/** 화면이 한 줄로 알릴 일 */
export type CrewNote = { k: "no" | "busy" | "late" | "off" | "lost" | "helm" | "rider" | "aboard" | "guest" | "wish"; who: string };

const TAG = /^[a-z0-9]{8}$/, ID = /^[a-z0-9]{10}$/, BOAT = /^[a-z]{2,16}$/;
const tag = (v: unknown): v is string => typeof v === "string" && TAG.test(v);
export const newCrewId = (rnd: () => number = Math.random) => Array.from({ length: 10 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(rnd() * 36)]).join("");
/** 받은 말 — 모양이 틀리면 null */
export function readCrew(m: unknown): CrewMsg | null {
  if (!m || typeof m !== "object") return null; const o = m as Record<string, unknown>;
  if (o.k !== "r" || !tag(o.t) || !tag(o.to) || o.t === o.to || typeof o.id !== "string" || !ID.test(o.id)) return null;
  const base = { k: "r" as const, t: o.t, to: o.to, id: o.id };
  if (o.a === "ask" || o.a === "yes" || o.a === "off" || o.a === "fish") return { ...base, a: o.a };
  if (o.a === "no") return { ...base, a: "no", ...(o.w === 1 ? { w: 1 as const } : {}) };
  if (o.a === "on" && (o.d === o.t || o.d === o.to) && typeof o.n === "number" && Number.isInteger(o.n) && o.n >= 0 && o.n < 100_000) return { ...base, a: "on", d: o.d as string, n: o.n, ...(typeof o.b === "string" && BOAT.test(o.b) ? { b: o.b } : {}), ...(o.f === 1 ? { f: 1 as const } : {}) };
  return null;
}

/** 가까이 있는 사람 중 배에 탈 수 있는 가장 가까운 사람 — 남의 배에 탄 사람 · 이미 둘이 탄 배는 뺀다 */
export type CrewSpot = { t: string; n: string; x: number; z: number; /** 이미 둘이 탄 배거나, 남의 배에 탄 사람 */ full: boolean; down: boolean };
export function crewNearby(me: { x: number; z: number }, peers: Iterable<CrewSpot>, range = CREW_RANGE): { t: string; n: string } | null {
  let best: CrewSpot | null = null, bd = range;
  for (const p of peers) { if (p.full || p.down) continue; const d = Math.hypot(p.x - me.x, p.z - me.z); if (d <= bd) { bd = d; best = p; } }
  return best ? { t: best.t, n: best.n } : null;
}

export type CrewCtx = { /** 신청을 받는다('신청 받기') */ accept: boolean; /** 대결 · 주인 싸움 · 가라앉는 중 */ busy: boolean; near: (t: string) => boolean };
export class SeaCrew {
  readonly me: string;
  state: CrewState = { k: "idle" };
  /** 보낼 말 — 화면이 꺼내 보낸다 */
  out: CrewMsg[] = [];
  notes: CrewNote[] = [];
  /** 내 화면의 배 · 닻 — 주인이면 배를, 키를 잡았으면 닻을 상대에게 알린다. 바뀌면 바로 보낸다 */
  private boat = ""; private moored = false; private wishAt = -1e9;
  private beatAt = -1e9; private asked = new Map<string, number>(); private rnd: () => number;
  constructor(me: string, rnd: () => number = Math.random) { this.me = me; this.rnd = rnd; }
  get drive() { return this.state.k !== "crew" || this.state.driver === this.me; }
  canAsk(t: string, now: number) { return this.state.k === "idle" && tag(t) && t !== this.me && now - (this.asked.get(t) ?? -1e9) >= ASK_GAP_MS; }
  /** 그 사람 배에 태워 달라고 한다 */
  ask(t: string, now: number): boolean {
    if (!this.canAsk(t, now)) return false; const id = newCrewId(this.rnd); this.asked.set(t, now); this.state = { k: "asking", to: t, id, at: now }; this.say("ask", t, id); return true;
  }
  /** 받은 신청에 답한다 — 좋다고 하면 그 자리에서 둘이 한 배다 */
  answer(yes: boolean, now: number) {
    const s = this.state; if (s.k !== "asked") return;
    if (!yes) { this.say("no", s.from, s.id); this.state = { k: "idle" }; return; }
    this.say("yes", s.from, s.id); this.start(s.id, s.from, true, now);
  }
  /** 신청을 거둔다 · 내린다 */
  leave(now: number) {
    const s = this.state; if (s.k === "idle") return;
    if (s.k === "asked") { this.answer(false, now); return; }
    this.say("off", s.k === "asking" ? s.to : s.mate, s.id); this.state = { k: "idle" };
  }
  /** 키를 넘긴다(잡은 사람) · 돌려받는다(배 주인은 언제든) */
  helm(now: number): boolean {
    const s = this.state; if (s.k !== "crew") return false; const mine = s.driver === this.me; if (!mine && !s.owner) return false;
    this.state = { ...s, driver: mine ? s.mate : this.me, n: s.n + 1, ...(mine ? { moored: this.moored } : {}) }; this.beat(now); return true;
  }
  /** 지금 내 배 · 닻(화면이 자주 부른다) */
  mine(boat: string, moored: boolean, now: number) {
    const s = this.state, news = s.k === "crew" && ((s.owner && boat !== this.boat) || (s.driver === this.me && moored !== this.moored)); this.boat = boat; this.moored = moored; if (news) this.beat(now);
  }
  /** 탄 사람이 "여기서 낚시하자" — 닻은 키를 잡은 사람이 내린다. 3초에 한 번 */
  wish(now: number): boolean { const s = this.state; if (s.k !== "crew" || this.drive || now - this.wishAt < 3000) return false; this.wishAt = now; this.say("fish", s.mate, s.id); return true; }
  room(raw: unknown, now: number, ctx: CrewCtx) {
    const m = readCrew(raw); if (!m || m.to !== this.me || m.t === this.me) return; const s = this.state;
    if (m.a === "ask") {
      if (s.k === "asked" && s.from === m.t) { this.state = { k: "asked", from: m.t, id: m.id, at: now }; return; }
      // 서로 동시에 신청했다 — 이름표가 앞선 사람의 배에 탄다(두 화면이 같은 답을 낸다)
      if (s.k === "asking" && s.to === m.t) { if (this.me < m.t) { this.say("yes", m.t, m.id); this.start(m.id, m.t, true, now); } return; }
      if (s.k !== "idle" || ctx.busy || !ctx.accept || !ctx.near(m.t)) { this.say("no", m.t, m.id, true); return; }
      this.state = { k: "asked", from: m.t, id: m.id, at: now }; return;
    }
    if (m.a === "yes") { if (s.k === "asking" && s.to === m.t && s.id === m.id) this.start(m.id, m.t, false, now); else if (s.k !== "crew" || s.id !== m.id) this.say("off", m.t, m.id); return; }
    if (m.a === "no") { if (s.k === "asking" && s.to === m.t && s.id === m.id) { this.state = { k: "idle" }; this.note(m.w ? "busy" : "no", m.t); } return; }
    if (m.a === "off") {
      if (s.k === "asked" && s.from === m.t && s.id === m.id) this.state = { k: "idle" };
      else if (s.k === "crew" && s.mate === m.t && s.id === m.id) { this.state = { k: "idle" }; this.note("off", m.t); }
      return;
    }
    if (m.a === "fish") { if (s.k === "crew" && s.mate === m.t && s.id === m.id && this.drive) this.note("wish", m.t); return; }
    // on — 키를 누가 잡았나
    if (s.k !== "crew" || s.mate !== m.t || s.id !== m.id) { if (s.k !== "crew" || s.mate !== m.t) this.say("off", m.t, m.id); return; }
    const n = m.n ?? 0, take = n > s.n || (n === s.n && !s.owner && m.d !== s.driver), was = s.driver;
    this.state = { ...s, heard: now, ...(take ? { driver: m.d!, n } : {}) };
    if (!s.owner && m.b) this.state.boat = m.b; if (this.state.driver === m.t) this.state.moored = m.f === 1;
    if (take && m.d !== was) { this.note(m.d === this.me ? "helm" : "rider", m.t); if (m.d === this.me) this.beat(now); /* 키를 받았다 — 닻이 내려져 있으면 그것도 바로 알린다 */ }
  }
  tick(now: number) {
    const s = this.state;
    if (s.k === "asking" && now - s.at > ASK_MS) { this.say("off", s.to, s.id); this.state = { k: "idle" }; this.note("late", s.to); }
    else if (s.k === "asked" && now - s.at > ASK_MS + 2000) this.state = { k: "idle" };
    else if (s.k === "crew") {
      if (now - s.heard > DROP_MS) { this.say("off", s.mate, s.id); this.state = { k: "idle" }; this.note("lost", s.mate); }
      else if (now - this.beatAt >= BEAT_MS) this.beat(now);
    }
  }
  private start(id: string, mate: string, owner: boolean, now: number) { this.state = { k: "crew", id, mate, owner, driver: owner ? this.me : mate, n: 0, at: now, heard: now, boat: null, moored: false }; this.note(owner ? "guest" : "aboard", mate); this.beat(now); }
  private beat(now: number) { const s = this.state; if (s.k !== "crew") return; this.beatAt = now; this.out.push({ k: "r", a: "on", t: this.me, to: s.mate, id: s.id, d: s.driver, n: s.n, ...(s.owner && this.boat ? { b: this.boat } : {}), ...(s.driver === this.me && this.moored ? { f: 1 as const } : {}) }); }
  private say(a: "ask" | "yes" | "no" | "off" | "fish", to: string, id: string, busy = false) { this.out.push({ k: "r", a, t: this.me, to, id, ...(busy ? { w: 1 as const } : {}) }); }
  private note(k: CrewNote["k"], who: string) { this.notes.push({ k, who }); }
}

/** 다른 사람 화면이 보는 '누가 누구 배에 탔나' — on 소식을 모은다. 소식이 끊기면 풀린다 */
export class Riders {
  private on = new Map<string, { driver: string; id: string; n: number; at: number }>();
  hear(raw: unknown, now: number) {
    const m = readCrew(raw); if (!m) return;
    if (m.a === "on") { for (const t of [m.t, m.to]) { const was = this.on.get(t); if (was && was.id === m.id && was.n > (m.n ?? 0)) return; } const e = { driver: m.d!, id: m.id, n: m.n ?? 0, at: now }; this.on.set(m.t, e); this.on.set(m.to, e); }
    else if (m.a === "off") for (const t of [m.t, m.to]) if (this.on.get(t)?.id === m.id) this.on.delete(t);
  }
  /** t 가 남의 배에 타고 있으면 그 배를 모는 사람 — 제 배를 몰면 null */
  driverOf(t: string, now: number): string | null { const e = this.on.get(t); if (!e) return null; if (now - e.at > DROP_MS + BEAT_MS) { this.on.delete(t); return null; } return e.driver === t ? null : e.driver; }
  /** 둘이 탄 배에 있나(모는 쪽이든 탄 쪽이든) */
  full(t: string, now: number) { return !!this.on.get(t) && (this.driverOf(t, now) !== null || this.on.has(t)); }
}

/** 닻을 내린 배에서 어느 뱃전으로 낚나 — scene.anchor 와 같은 식. 도는 동안에도 답이 안 바뀌어 두 화면이 같다 */
export function sideOf(place: { x: number; z: number }, b: { x: number; z: number; h: number }): 1 | -1 {
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), want = Math.atan2(place.z - b.z, place.x - b.x);
  return Math.abs(wrap(want - Math.PI / 2 - b.h)) < Math.abs(wrap(want + Math.PI / 2 - b.h)) ? 1 : -1;
}
/** 내릴 때 내 배가 떠오를 자리 — 두 배가 겹치지 않는 옆, 양쪽 다 뭍이면 뒤 · 앞. astern — 낚시 중이면 뒤부터(옆은 줄을 드리운 쪽이다) */
export function besideOf(b: { x: number; z: number; h: number }, gap: number, ok: (x: number, z: number) => boolean, astern = false): { x: number; z: number } {
  for (const k of [1, 1.6, 2.4]) for (const a of astern ? [Math.PI, 0, Math.PI / 2, -Math.PI / 2] : [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) { const x = b.x + Math.cos(b.h + a) * gap * k, z = b.z + Math.sin(b.h + a) * gap * k; if (ok(x, z)) return { x, z }; }
  return { x: b.x, z: b.z };
}

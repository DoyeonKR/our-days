/* 끌려가는 대물(2026-12-31) — 둘이 한 배에서 낚다가 큰 물고기가 걸리면 배가 통째로 끌려간다. 키를 잡은 사람은 바위를 피하고, 낚는 사람은 릴을 감는다.
 * 규칙과 소식만 있다(화면 · 소켓을 모른다). 배가 가는 길 = 시작 소식(Haul) + 서버 시각의 순수 함수라 두 화면이 같은 자리 · 같은 바위를 본다.
 *  옆으로 비킨 거리(u)와 바위에 부딪힌 것은 키를 잡은 화면이, 줄과 물고기는 낚는 화면이 정한다. 낚시 판 규칙(voyageround)은 그대로다. */
import { cmRange } from "./fishingworld.ts";
import type { FishCatch } from "./fishing.ts";
import type { Round } from "./voyageround.ts";

/** 하루에 몇 번 · 큰 물고기 가운데 몇이 끌고 가나 */
export const TOW_DAILY = 3, TOW_ODDS = 0.6;
/** 청하고 기다리는 동안 · 시작 전 셈 · 가장 길게 · 소식이 없으면 */
export const TOW_WAIT_MS = 1500, TOW_LEAD_MS = 900, TOW_MAX_MS = 80_000, TOW_QUIET_MS = 4000;
/** 끄는 빠르기(m/s) · 바위 사이(m) · 첫 바위까지(m) */
export const TOW_V = 8, ROCK_GAP = 27, ROCK_FIRST = 34;
const RAMP = 1.6;

/** 끌고 가는 길 — 낚시터 안을 크게 도는 동그라미. s 씨앗 · w 시작(서버 시각 ms) · c 가운데 · r 반지름 · o 시작 각 · d 도는 쪽 · l 길 폭의 절반(배 가운데가 갈 수 있는) · b 배 폭의 절반 */
export type Haul = { s: number; w: number; cx: number; cz: number; r: number; o: number; d: 1 | -1; l: number; b: number };
export type TowMsg = { k: "r"; a: "giant" | "haul" | "bump" | "slip" | "free"; t: string; to: string; id: string; h?: Haul; i?: number };

const frac = (x: number) => x - Math.floor(x), noise = (s: number, i: number, k: number) => frac(Math.sin(s * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453);

/** 배를 끌 만큼 큰가 — 1m 넘거나, 그 물고기치고 큰 편(위에서 셋에 하나쯤) */
export function giant(c: FishCatch | null): boolean {
  if (!c || c.junk || c.special || c.boss || typeof c.cm !== "number") return false;
  const [lo, hi] = cmRange(c.family, c.stage); return c.cm >= 100 || (c.cm >= 35 && (c.cm - lo) / Math.max(1, hi - lo) >= 0.65);
}

/** 낚시터 안에서 안전하게 돌 길을 찾는다 — 물이 얕거나 낚시터를 벗어나면 더 작게, 그래도 안 되면 null */
export function planHaul(at: { x: number; z: number; h: number }, zone: { x: number; z: number; r: number }, boat: { len: number; wide: number }, deep: (x: number, z: number) => boolean, seed: number, now: number): Haul | null {
  if (boat.len > 26) return null; // 너무 큰 배는 물고기가 못 끈다
  const gap = Math.hypot(zone.x - at.x, zone.z - at.z), to = gap > 1 ? Math.atan2(zone.z - at.z, zone.x - at.x) : at.h + Math.PI / 2, b = boat.wide / 2, lane = 5.5 + b * 0.5;
  for (const big of [28, 24, 20, 17]) {
    const r = Math.min(big, (zone.r - 4 - lane + gap) / 2); if (r < 14) continue;
    for (const turn of [0, 0.5, -0.5, 1, -1]) {
      const a = to + turn, cx = at.x + Math.cos(a) * r, cz = at.z + Math.sin(a) * r; if (Math.hypot(cx - zone.x, cz - zone.z) + r + lane > zone.r - 0.5) continue;
      let ok = true; for (let i = 0; i < 32 && ok; i++) for (const u of [-lane - b, 0, lane + b]) { const q = (i / 32) * Math.PI * 2; if (!deep(cx + Math.cos(q) * (r + u), cz + Math.sin(q) * (r + u))) { ok = false; break; } }
      if (!ok) continue;
      const o = Math.atan2(at.z - cz, at.x - cx), ahead = Math.cos(o + Math.PI / 2 - at.h); // 뱃머리에서 덜 꺾이는 쪽으로 돈다
      return { s: Math.floor(seed) % 100_000, w: Math.round(now + TOW_LEAD_MS), cx, cz, r, o, d: ahead >= 0 ? 1 : -1, l: lane, b };
    }
  }
  return null;
}

/** 시작한 뒤 지나온 길이(m) — 처음 1.6초에 걸쳐 빨라진다 */
export const towArc = (h: Haul, now: number) => { const t = Math.max(0, (now - h.w) / 1000); return t < RAMP ? (TOW_V * t * t) / (2 * RAMP) : TOW_V * (t - RAMP / 2); };
/** 길 위의 자리 — u 는 바깥쪽이 + */
export function towAt(h: Haul, arc: number, u: number, out: { x: number; z: number; h: number }) { const a = h.o + (h.d * arc) / h.r; out.x = h.cx + Math.cos(a) * (h.r + u); out.z = h.cz + Math.sin(a) * (h.r + u); out.h = a + (h.d * Math.PI) / 2; return out; }
/** 물고기가 옆으로 채는 빠르기(m/s) — 가만히 있으면 밀려난다 */
export const towPull = (h: Haul, arc: number) => (Math.sin(arc * 0.09 + h.s) * 1.5 + Math.sin(arc * 0.053 + h.s * 1.7) * 1.1);

/** i 번째 바위(1부터) — 길의 어디에 · 얼마나 비켜 · 얼마나 큰가. 늘 지나갈 자리가 남는다 */
export function towRock(h: Haul, i: number): { arc: number; u: number; r: number } {
  const r = 1.3 + noise(h.s, i, 2) * 0.7, side = noise(h.s, i, 0) < 0.5 ? -1 : 1, mid = noise(h.s, i, 3) < 0.3;
  return { arc: ROCK_FIRST + (i - 1) * ROCK_GAP + (noise(h.s, i, 1) - 0.5) * 8, u: mid ? side * h.l * 0.12 : side * h.l * (0.35 + noise(h.s, i, 4) * 0.5), r };
}
/** 앞뒤로 보여 줄 바위의 첫 번호 */
export const rockFrom = (arc: number) => Math.max(1, Math.floor((arc - ROCK_FIRST - 6) / ROCK_GAP) + 1);

/** 키를 잡은 화면의 한 칸 — steer -1..1(오른쪽이 +). hit · passed 는 이번 칸에 지난 바위 번호 */
export type Lane = { u: number; v: number; i: number };
export const newLane = (): Lane => ({ u: 0, v: 0, i: 1 });
export function laneStep(h: Haul, L: Lane, arc: number, steer: number, dt: number): { lane: Lane; hit: number; passed: number } {
  /* 오른쪽으로 틀면 도는 쪽에 따라 안쪽이거나 바깥쪽이다 — 화면의 오른쪽 = 진행 방향의 오른쪽 */
  const push = -h.d * Math.max(-1, Math.min(1, steer)) * 7.5, pull = arc > 6 ? towPull(h, arc) : 0, v = L.v + (push + pull - L.v) * Math.min(1, dt * 3.2);
  let u = L.u + v * dt, vv = v; if (u > h.l) { u = h.l; vv = Math.min(0, v); } else if (u < -h.l) { u = -h.l; vv = Math.max(0, v); }
  let i = L.i, hit = 0, passed = 0; const k = towRock(h, i);
  if (arc >= k.arc) { passed = i; if (Math.abs(u - k.u) < k.r + h.b * 0.85) { hit = i; vv = (Math.sign(u - k.u) || 1) * 5; } i++; }
  return { lane: { u, v: vv, i }, hit, passed };
}

/** 바위에 부딪혀 줄이 튕겼다 — 물고기가 달아나고 장력이 오른다(끊어지기 직전까지만). 버틴 시간은 다시 센다 */
export function towBump(r: Round): Round { if (r.phase !== "fight" || !r.deep || !r.fight) return r; const depth = Math.min(1, r.deep.depth + 0.1), tension = Math.max(r.deep.tension, Math.min(0.86, r.deep.tension + 0.16)), deep = { ...r.deep, depth, tension }; return { ...r, deep, fight: { ...r.fight, dist: depth, tension }, best: depth, stall: 0 }; }
/** 바위를 잘 피했다 — 물고기가 지친다 */
export function towSlip(r: Round): Round { if (r.phase !== "fight" || !r.deep || !r.fight) return r; const depth = Math.max(0.03, r.deep.depth - 0.035), deep = { ...r.deep, depth }; return { ...r, deep, fight: { ...r.fight, dist: depth } }; }

const num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
export function readTow(raw: unknown): TowMsg | null {
  if (!raw || typeof raw !== "object") return null; const o = raw as Record<string, unknown>, tag = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{8}$/.test(v);
  if (o.k !== "r" || !tag(o.t) || !tag(o.to) || typeof o.id !== "string" || o.id.length > 16) return null; const base = { k: "r" as const, t: o.t, to: o.to, id: o.id };
  if (o.a === "giant" || o.a === "free") return { ...base, a: o.a };
  if (o.a === "bump" || o.a === "slip") return num(o.i, 1, 999) ? { ...base, a: o.a, i: Math.floor(o.i as number) } : null;
  if (o.a !== "haul" || !o.h || typeof o.h !== "object") return null;
  const h = o.h as Record<string, unknown>; if (!num(h.s, 0, 1e5) || !num(h.w, 0, 1e14) || !num(h.cx, -1e5, 1e5) || !num(h.cz, -1e5, 1e5) || !num(h.r, 10, 40) || !num(h.o, -10, 10) || (h.d !== 1 && h.d !== -1) || !num(h.l, 2, 12) || !num(h.b, 0.3, 8)) return null;
  return { ...base, a: "haul", h: { s: h.s as number, w: h.w as number, cx: h.cx as number, cz: h.cz as number, r: h.r as number, o: h.o as number, d: h.d, l: h.l as number, b: h.b as number } };
}

export type TowState = { k: "idle" } | { k: "calling"; at: number } | { k: "on"; role: "steer" | "reel"; h: Haul; heard: number; hits: number; slips: number };
export type TowNote = "start" | "bump" | "slip" | "end";
/** 두 화면의 약속 — 낚는 화면이 giant 를 보내면 키를 잡은 화면이 길을 정해 haul 로 답한다. 낚는 화면이 판이 끝나면 free */
export class Tow {
  state: TowState = { k: "idle" }; out: TowMsg[] = []; notes: { k: TowNote; i: number }[] = [];
  private me: string; private sentAt = -1e9; private crew: { id: string; mate: string; drive: boolean } | null = null; private seen = 0;
  constructor(me: string) { this.me = me; }
  private say(a: TowMsg["a"], extra: { h?: Haul; i?: number } = {}) { if (this.crew) this.out.push({ k: "r", a, t: this.me, to: this.crew.mate, id: this.crew.id, ...extra }); }
  /** 같이 타는 상태가 바뀔 때마다 — 짝이나 키가 바뀌면 끝난다 */
  aboard(c: { id: string; mate: string; drive: boolean } | null) { const was = this.crew; if (was && c && was.id === c.id && was.drive === c.drive) return; this.crew = c; if (this.state.k !== "idle") this.end(); }
  private end() { const on = this.state.k === "on"; this.state = { k: "idle" }; if (on) this.notes.push({ k: "end", i: 0 }); }
  /** 낚는 화면 — 큰 물고기가 걸렸다 */
  hook(now: number): boolean { if (!this.crew || this.crew.drive || this.state.k !== "idle") return false; this.state = { k: "calling", at: now }; this.say("giant"); return true; }
  /** 낚는 화면 — 판이 끝났다(건졌든 놓쳤든) */
  done() { if (this.state.k === "idle" || !this.crew || this.crew.drive) return; this.say("free"); this.end(); }
  /** 키를 잡은 화면 — 바위를 지났다 */
  rock(i: number, hit: boolean) { const s = this.state; if (s.k !== "on" || s.role !== "steer") return; this.state = { ...s, hits: s.hits + (hit ? 1 : 0), slips: s.slips + (hit ? 0 : 1) }; this.notes.push({ k: hit ? "bump" : "slip", i }); this.say(hit ? "bump" : "slip", { i }); }
  /** plan — 키를 잡은 화면이 지금 끌려갈 수 있으면 길을, 아니면 null */
  room(raw: unknown, now: number, plan: () => Haul | null) {
    const m = readTow(raw), c = this.crew, s = this.state; if (!m || !c || m.to !== this.me || m.t !== c.mate || m.id !== c.id) return;
    if (m.a === "giant") { if (!c.drive || s.k !== "idle") return; const h = plan(); if (!h) return; this.state = { k: "on", role: "steer", h, heard: now, hits: 0, slips: 0 }; this.sentAt = now; this.say("haul", { h }); this.notes.push({ k: "start", i: 0 }); return; }
    if (m.a === "haul" && m.h && !c.drive) { if (s.k === "calling") { this.seen = 0; this.state = { k: "on", role: "reel", h: m.h, heard: now, hits: 0, slips: 0 }; this.notes.push({ k: "start", i: 0 }); } else if (s.k === "on") this.state = { ...s, heard: now }; else this.say("free"); /* 내 판은 이미 끝났다 */ return; }
    if (m.a === "free") { if (s.k === "on" && s.role === "steer") this.end(); return; }
    if ((m.a === "bump" || m.a === "slip") && s.k === "on" && s.role === "reel" && m.i! > this.seen) { this.seen = m.i!; this.state = { ...s, heard: now, hits: s.hits + (m.a === "bump" ? 1 : 0), slips: s.slips + (m.a === "slip" ? 1 : 0) }; this.notes.push({ k: m.a, i: m.i! }); }
  }
  /** fighting — 키를 잡은 화면이 보는 짝의 판(힘겨루기 중인가). 소식을 놓쳐도 이걸로 끝난다 */
  tick(now: number, fighting: boolean) {
    const s = this.state; if (s.k === "calling" && now - s.at > TOW_WAIT_MS) { this.state = { k: "idle" }; return; } if (s.k !== "on") return;
    if (s.role === "steer") { if (fighting) this.state = { ...s, heard: now }; else if (now - s.heard > TOW_QUIET_MS) { this.end(); return; } if (now - this.sentAt > 1200) { this.sentAt = now; this.say("haul", { h: s.h }); } if (now - s.h.w > TOW_MAX_MS) this.end(); }
    else if (now - s.heard > TOW_QUIET_MS) this.end();
  }
}

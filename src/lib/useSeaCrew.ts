/* 같이 타기의 소식 다루기(2026-12-31) — 규칙은 lib/seacrew, 보내고 받는 길은 lib/useSea 의 바다 방, 그림은 voyage3d/scene 의 ride. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SeaCrew, type CrewNote, type Ride } from "./seacrew.ts";
import { seaRiders } from "./useSea";
import { boatOf } from "./voyage";
import { seaNow } from "./searoom.ts";

const TICK_MS = 200, ACCEPT_KEY = "ourdays:sea:crew";
/** 신청 받기(기본 켬) — 이 기기에만 */
const accepting = () => { try { return localStorage.getItem(ACCEPT_KEY) !== "0"; } catch { return true; } };
export type SeaCrewOpts = {
  on: boolean; tag: string;
  /** 바다 방으로 보내기(useSea api.crew) */
  send: (m: object) => boolean;
  near: (t: string) => boolean;
  /** 신청을 못 받는 중(대결 · 주인 · 가라앉는 중) */
  busy: () => boolean;
  /** 지금 내 배 · 닻을 내렸나 */
  mine: () => { boat: string; moored: boolean };
  /** 한 줄로 알릴 일 */
  note: (n: CrewNote) => void;
};
export function useSeaCrew({ on, tag, send, near, busy, mine, note }: SeaCrewOpts) {
  const [accept, setYes] = useState(accepting);
  const setAccept = (v: boolean) => { setYes(v); try { localStorage.setItem(ACCEPT_KEY, v ? "1" : "0"); } catch { /* 저장 못 해도 이번엔 따른다 */ } };
  const [crew] = useState(() => new SeaCrew(tag)), [rev, setRev] = useState(0), sig = useRef("");
  const opts = useRef({ send, accept, near, busy, mine, note }); useEffect(() => { opts.current = { send, accept, near, busy, mine, note }; });
  /** 개발 손잡이 — 같은 기기 안의 가짜 짝 */
  const fake = useRef<{ c: SeaCrew; boat: string; moored: boolean } | null>(null);
  const flush = useCallback(() => {
    const now = seaNow();
    for (let i = 0; i < 6; i++) {
      const out = crew.out.splice(0), back = fake.current?.c.out.splice(0) ?? []; if (!out.length && !back.length) break;
      for (const m of out) { seaRiders.hear(m, now); if (fake.current) fake.current.c.room(m, now, { accept: true, busy: false, near: () => true }); else opts.current.send(m); }
      for (const m of back) { seaRiders.hear(m, now); crew.room(m, now, { accept: opts.current.accept, busy: opts.current.busy(), near: opts.current.near }); }
    }
    for (const n of crew.notes.splice(0)) opts.current.note(n);
    const s = crew.state, next = s.k === "crew" ? `crew|${s.id}|${s.driver}|${s.boat}|${s.moored}` : s.k === "idle" ? "idle" : `${s.k}|${s.id}`;
    if (next !== sig.current) { sig.current = next; setRev((v) => v + 1); }
  }, [crew]);
  useEffect(() => {
    if (!on) { crew.leave(seaNow()); flush(); return; }
    const id = window.setInterval(() => {
      const now = seaNow(), m = opts.current.mine(); crew.mine(m.boat, m.moored, now); if (crew.state.k === "asking" && opts.current.busy()) crew.leave(now); crew.tick(now);
      const f = fake.current; if (f) { f.c.mine(f.boat, f.moored, now); f.c.tick(now); }
      flush();
    }, TICK_MS);
    return () => { window.clearInterval(id); crew.leave(seaNow()); flush(); };
  }, [on, crew, flush]);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || typeof window === "undefined") return;
    const w = window as unknown as { __crewFake?: (t: string, how: "host" | "guest", boat?: string) => void; __crewHelm?: () => void; __crewMoor?: (v: boolean) => void; __crewLook?: () => object; __crewPair?: (driver: string, rider: string) => void };
    // host — 가짜 사람의 배에 내가 탄다 · guest — 가짜 사람이 내 배에 태워 달라고 한다(카드에서 받는다)
    w.__crewFake = (t, how, boat = "yacht") => { const c = new SeaCrew(t), now = seaNow(); fake.current = { c, boat, moored: false }; c.mine(boat, false, now); if (how === "host") { crew.ask(t, now); flush(); c.answer(true, now); } else c.ask(tag, now); flush(); };
    w.__crewHelm = () => { fake.current?.c.helm(seaNow()); flush(); }; w.__crewMoor = (v) => { if (fake.current) fake.current.moored = v; }; w.__crewLook = () => ({ state: crew.state, drive: crew.drive });
    // 남 둘이 한 배에 탄 모습 — 12초 동안
    w.__crewPair = (d, t) => { for (const x of [d, t]) seaRiders.hear({ k: "r", a: "on", t: x, to: x === d ? t : d, id: "pairpairpa", d, n: 0 }, seaNow()); };
    return () => { delete w.__crewPair; delete w.__crewFake; delete w.__crewHelm; delete w.__crewMoor; delete w.__crewLook; fake.current = null; };
  }, [crew, flush, tag]);
  const onRoom = useCallback((m: unknown) => { crew.room(m, seaNow(), { accept: opts.current.accept, busy: opts.current.busy(), near: opts.current.near }); flush(); }, [crew, flush]);
  const state = crew.state;
  /** 장면에 건넬 것 — 둘이 타고 있지 않으면 null. mateBoat 은 짝의 명단에 적힌 배(주인의 첫 소식이 오기 전) */
  const ride = useCallback((mateBoat: string): Ride | null => { const s = crew.state; if (s.k !== "crew") return null; const b = s.owner ? opts.current.mine().boat : s.boat ?? mateBoat; return { t: s.mate, boat: boatOf(b).key, own: s.owner, drive: s.driver === tag, anchored: s.moored }; }, [crew, tag]);
  const act = useMemo(() => ({
    ask: (t: string) => { const ok = crew.ask(t, seaNow()); flush(); return ok; },
    answer: (yes: boolean) => { crew.answer(yes, seaNow()); flush(); },
    leave: () => { crew.leave(seaNow()); flush(); },
    helm: () => { const m = opts.current.mine(); crew.mine(m.boat, m.moored, seaNow()); const ok = crew.helm(seaNow()); flush(); return ok; },
    wish: () => { const ok = crew.wish(seaNow()); flush(); return ok; },
  }), [crew, flush]);
  return { state, rev, onRoom, ride, accept, setAccept, ...act };
}

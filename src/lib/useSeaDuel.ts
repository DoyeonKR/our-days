"use client";

/* 바다 낚시 대결의 소켓(2026-12-18) — 규칙은 lib/seaduel(순수), 신청 · 답은 useSea 의 같은 칸 채널, 겨루는 동안은 두 사람만의 채널.
 *  · 두 사람 채널의 presence 값은 이름표 하나({ t }) — 사용자 id 는 싣지 않는다.
 *  · 화면이 숨으면 그만둔 것으로 본다(무효 — 상대 화면엔 '상대가 나갔어요').
 *  · 승패는 이 기기에만 남긴다(`ourdays:sea:duel` — 이긴 · 진 · 비긴 수). 하트 · 점수 보상은 없다. */
import { useCallback, useEffect, useRef, useState } from "react";
import { openBroadcast, type BroadcastLink } from "./couplebroadcast";
import { Duel, type DuelPhase, type DuelState, type Motion } from "./seaduel";
import { duelFishKnown } from "./seaphrases";

const RECORD_KEY = "ourdays:sea:duel", ACCEPT_KEY = "ourdays:sea:duel-off", TICK_MS = 200;
export type DuelRecord = { w: number; l: number; d: number };
export function duelRecord(): DuelRecord {
  try { const v = JSON.parse(localStorage.getItem(RECORD_KEY) ?? "null") as Partial<DuelRecord> | null; const n = (x: unknown) => (typeof x === "number" && x >= 0 && x < 1e6 ? Math.floor(x) : 0); return { w: n(v?.w), l: n(v?.l), d: n(v?.d) }; } catch { return { w: 0, l: 0, d: 0 }; }
}
/** '대결 신청 받기'(기본 켬) — 이 기기에만 */
export function duelAccepting(): boolean { try { return localStorage.getItem(ACCEPT_KEY) !== "1"; } catch { return true; } }
export function setDuelAccepting(v: boolean) { try { localStorage.setItem(ACCEPT_KEY, v ? "0" : "1"); } catch { /* 이번엔 따른다 */ } }

// 가짜 상대 — 정해진 순서로 던지고 · 기다리고 · 싸우고 · 끌어올린다
function fakeStep(duel: Duel, fk: { d: Duel; t0: number; n: number }, now: number) {
  const f = fk.d; f.tick(now); if (f.state.k === "asked") f.answer(true, now);
  const CYCLE: [DuelPhase, number][] = [["power", 1], ["fly", 0.9], ["wait", 3], ["bite", 0.7], ["fight", 4], ["landed", 1.6], ["idle", 0.8]];
  const total = CYCLE.reduce((a, [, d]) => a + d, 0); let u = ((now - fk.t0) / 1000) % total, ph: DuelPhase = "idle";
  for (const [p, d] of CYCLE) { if (u < d) { ph = p; break; } u -= d; }
  const k = Math.floor((now - fk.t0) / 1000 / total); if (ph === "landed" && k >= fk.n) { fk.n = k + 1; f.caught({ family: ["crucian", "pale_chub", "guppy"][k % 3], cm: 8 + Math.round(Math.random() * 300) / 10 }, now); }
  f.motion({ phase: ph, power: ph === "power" ? Math.min(1, u) : 0.7, tension: ph === "fight" ? 0.4 + 0.4 * Math.sin(now / 300) : 0, hold: ph === "fight", lean: Math.sin(now / 700) * 0.5 }, now);
  for (const o of f.out.splice(0)) if ("to" in o) { if (o.to === "room") duel.room(o.msg, now, true, () => true); else duel.duel(o.msg, now, duelFishKnown); }
  if (f.state.k === "done") { f.reset(); }
}
export type SeaDuelOpts = {
  on: boolean; tag: string;
  /** 같은 칸 채널로 보내기(useSea api.duel) */
  send: (m: object) => boolean;
  /** 그 사람과 지금 대결할 수 있나(같은 낚시터 · 둘 다 낚는 중 · 가까움) */
  near: (t: string) => boolean;
  /** 지금 내 낚시 몸짓 — 겨루는 동안 상대 화면에 보낸다 */
  motion: () => Motion | null;
};

export function useSeaDuel({ on, tag, send, near, motion }: SeaDuelOpts) {
  const [duel] = useState(() => new Duel(tag));
  const [rev, setRev] = useState(0), [at, setAt] = useState(0), [accept, setAccept] = useState(duelAccepting);
  const opts = useRef({ send, near, motion, accept }); useEffect(() => { opts.current = { send, near, motion, accept }; });
  const link = useRef<BroadcastLink<unknown> | null>(null), sig = useRef(""), counted = useRef("");
  /** 개발 손잡이 — 가짜 상대(같은 기기 안에서 말을 주고받는다) */
  const fake = useRef<{ d: Duel; t0: number; n: number } | null>(null);

  const flush = useCallback(() => {
    for (const o of duel.out.splice(0)) {
      if (fake.current) { const f = fake.current.d, now = Date.now(); if ("open" in o) { f.presence(true, now); duel.presence(true, now); } else if ("to" in o) { if (o.to === "room") f.room(o.msg, now, true, () => true); else f.duel(o.msg, now, duelFishKnown); } continue; }
      if ("open" in o) {
        link.current?.close();
        const l = openBroadcast<unknown>(`duel:${o.open}`, tag, {
          message: (m) => duel.duel(m, Date.now(), duelFishKnown),
          presence: (peers) => { const s = duel.state, peer = "peer" in s ? s.peer : ""; duel.presence(peers.some((p) => !!p && typeof p === "object" && (p as { t?: unknown }).t === peer), Date.now()); },
        });
        l.track({ t: tag }); link.current = l; continue;
      }
      if ("close" in o) { link.current?.close(); link.current = null; continue; }
      if (o.to === "room") opts.current.send(o.msg); else link.current?.send(o.msg);
    }
    // 끝난 대결은 한 번만 센다
    const s = duel.state;
    if (s.k === "done" && s.result !== "void" && counted.current !== s.id) {
      counted.current = s.id; const r = duelRecord(); r[s.result === "win" ? "w" : s.result === "lose" ? "l" : "d"]++;
      try { localStorage.setItem(RECORD_KEY, JSON.stringify(r)); } catch { /* 못 남겨도 결과 화면은 그대로 */ }
    }
    const sc = duel.score(), left = duel.left(Date.now()), next = `${s.k}|${"id" in s ? s.id : ""}|${sc.mine.sum}|${sc.theirs.sum}|${left === null ? "" : Math.ceil(left)}|${duel.declined}`;
    if (next !== sig.current) { sig.current = next; setRev((v) => v + 1); setAt(Date.now()); }
  }, [duel, tag]);

  useEffect(() => {
    if (!on) { duel.quit(Date.now()); duel.reset(); flush(); return; }
    const timer = window.setInterval(() => {
      const now = Date.now(); duel.tick(now); const m = opts.current.motion(); if (m) duel.motion(m, now);
      const fk = fake.current; if (fk) fakeStep(duel, fk, now);
      flush();
    }, TICK_MS);
    const onVis = () => { if (document.hidden) { duel.quit(Date.now()); flush(); } };
    document.addEventListener("visibilitychange", onVis);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVis); duel.quit(Date.now()); flush(); link.current?.close(); link.current = null; };
  }, [on, duel, flush]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || typeof window === "undefined") return;
    const w = window as unknown as { __duelFake?: (tag: string) => void; __duelFakeAsk?: (tag: string) => void };
    w.__duelFake = (t: string) => { fake.current = { d: new Duel(t), t0: Date.now(), n: 0 }; duel.ask(t, Date.now()); flush(); };
    // 가짜 상대가 나에게 신청한다(받은 신청 카드 보기)
    w.__duelFakeAsk = (t: string) => { const d = new Duel(t); fake.current = { d, t0: Date.now(), n: 0 }; d.ask(tag, Date.now()); for (const o of d.out.splice(0)) if ("to" in o && o.to === "room") duel.room(o.msg, Date.now(), true, () => true); flush(); };
    return () => { delete w.__duelFake; delete w.__duelFakeAsk; fake.current = null; };
  }, [duel, flush, tag]);

  /** useSea 가 넘겨 준 같은 칸의 신청 · 답 */
  const onRoom = useCallback((m: unknown) => { duel.room(m, Date.now(), opts.current.accept, opts.current.near); flush(); }, [duel, flush]);
  const now = () => Date.now();
  return {
    /** 화면이 그리는 시각(바뀔 때마다 같이 온다 — 그리는 동안 시계를 읽지 않게) */
    duel, rev, at, onRoom, accept,
    setAccept: (v: boolean) => { setDuelAccepting(v); setAccept(v); },
    ask: (t: string) => { const ok = duel.canAsk(t, now()); if (ok) duel.ask(t, now()); flush(); return ok; },
    answer: (yes: boolean) => { duel.answer(yes, now()); flush(); },
    quit: () => { duel.quit(now()); flush(); },
    reset: () => { duel.reset(); flush(); },
    /** 끌어올렸다 — 겨루는 중이면 세고 true */
    caught: (c: { family: string; species?: string; cm?: number }) => { const ok = typeof c.cm === "number" && duel.caught({ family: c.family, species: c.species, cm: c.cm }, now()); if (ok) flush(); return ok; },
    takeDeclined: () => duel.takeDeclined(),
  };
}
export type SeaDuelApi = ReturnType<typeof useSeaDuel>;
export type { DuelState };

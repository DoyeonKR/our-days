"use client";

/* 바다 낚시 대결의 소켓(2026-12-18) — 규칙은 lib/seaduel(순수), 신청 · 답은 useSea 의 같은 칸 채널, 겨루는 동안은 두 사람만의 채널.
 *  · 두 사람 채널의 presence 값은 이름표 하나({ t }) — 사용자 id 는 싣지 않는다.
 *  · 화면이 숨으면 그만둔 것으로 본다(무효 — 상대 화면엔 '상대가 나갔어요').
 *  · 승패는 이 기기에만 남긴다(`ourdays:sea:duel` — 이긴 · 진 · 비긴 수). 하트 · 점수 보상은 없다.
 *    이름표 없는 말(옛 앱 · 흉내)을 받았거나 두 사람 채널에 남이 끼은 판(trust false)은 세지 않는다(2026-12-21 리뷰).
 *  · 대결 시계는 seaNow(뒤로 가지 않는 시계) — 폰 시계가 뒤로 가면 기다림 · 셈이 멈췄다(2026-12-21 리뷰). */
import { useCallback, useEffect, useRef, useState } from "react";
import { openBroadcast, type BroadcastLink } from "./couplebroadcast";
import { Duel, type DuelPhase, type DuelState, type Motion } from "./seaduel";
import type { Dir } from "./duelguard";
import { seaNow } from "./searoom";
import { duelFishKnown } from "./seaphrases";

const RECORD_KEY = "ourdays:sea:duel", ACCEPT_KEY = "ourdays:sea:duel-off", TICK_MS = 200;
export type DuelRecord = { w: number; l: number; d: number };
export function duelRecord(): DuelRecord {
  try { const v = JSON.parse(localStorage.getItem(RECORD_KEY) ?? "null") as Partial<DuelRecord> | null; const n = (x: unknown) => (typeof x === "number" && x >= 0 && x < 1e6 ? Math.floor(x) : 0); return { w: n(v?.w), l: n(v?.l), d: n(v?.d) }; } catch { return { w: 0, l: 0, d: 0 }; }
}
/** '대결 신청 받기'(기본 켬) — 이 기기에만 */
export function duelAccepting(): boolean { try { return localStorage.getItem(ACCEPT_KEY) !== "1"; } catch { return true; } }
export function setDuelAccepting(v: boolean) { try { localStorage.setItem(ACCEPT_KEY, v ? "0" : "1"); } catch { /* 이번엔 따른다 */ } }

// 가짜 상대 — 정해진 순서로 던지고 · 기다리고 · 싸우고 · 끌어올린다. 넷째 판은 쓰레기를 건진 것처럼 '낚았다' 없이 몸짓만 보낸다(상대가 빈손인 때도 보려고)
const FAKE_CATCH: ({ family: string; species?: string; cm: number } | null)[] = [{ family: "crucian", species: "crucian", cm: 24 }, { family: "yellowfin_tuna", species: "yellowfin_tuna", cm: 150 }, { family: "pale_chub", cm: 9 }, null];
function fakeStep(duel: Duel, fk: { d: Duel; t0: number; n: number }, now: number) {
  const f = fk.d; f.tick(now); if (f.state.k === "asked") f.answer(true, now);
  const CYCLE: [DuelPhase, number][] = [["power", 1], ["fly", 0.9], ["wait", 3], ["bite", 0.7], ["fight", 4], ["landed", 2.6], ["idle", 0.8]];
  const total = CYCLE.reduce((a, [, d]) => a + d, 0); let u = ((now - fk.t0) / 1000) % total, ph: DuelPhase = "idle";
  for (const [p, d] of CYCLE) { if (u < d) { ph = p; break; } u -= d; }
  const k = Math.floor((now - fk.t0) / 1000 / total); if (ph === "landed" && k >= fk.n) { fk.n = k + 1; const c = FAKE_CATCH[k % FAKE_CATCH.length]; if (c) f.caught(c, now); }
  // 놀이도 시늉한다 — 뛰는 물고기는 셋에 둘을 건지고, 문어가 있으면 던지고, 오는 문어는 번갈아 막는다
  f.stand(duel.spot, true, true); const T = f.clock(now), p = f.play;
  if (p.on && T > 0) { for (const l of p.list) if (l.j % 3 !== 1 && T > l.at + 0.9 && !p.mine.has(l.j)) f.net(l.j, now); if (T > 9 && Math.floor(T) % 8 === 1) f.toss(now); if (p.inn && p.inn.n % 2 === 0 && p.threat(T) === "now") { const g = p.inn.guard; if (!g) f.block(now); else if (T > p.inn.at + (p.inn.n % 4 ? 1.1 : g.best[0] + 0.03) && p.stepOf(p.inn) < g.way.length) f.flick(g.way[p.stepOf(p.inn)], now); } if (p.inn && T > p.inn.at + 1.7 + (p.inn.kind === "puff" ? (p.inn.n % 3 ? 2.6 : 9) : 3)) f.wiped(now); }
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
  /** 대결 놀이(뜰채 · 문어, lib/duelplay)를 켰으면 지금 내 낚시터 key, 껐으면 null — 상대도 켠 앱일 때만 그 판에 켜진다 */
  spot: () => string | null;
  /** 던지는 것 넷(sea.json 의 duelkinds) — 끄면 문어만 */
  kinds: () => boolean;
  /** 튕겨 쳐내기(sea.json 의 duelguard) — 끄면 때맞춰 누르기 */
  flicks: () => boolean;
};

export function useSeaDuel({ on, tag, send, near, motion, spot, kinds, flicks }: SeaDuelOpts) {
  const [duel] = useState(() => new Duel(tag, Math.random, () => Date.now()));
  const [rev, setRev] = useState(0), [at, setAt] = useState(0), [accept, setAccept] = useState(duelAccepting);
  const opts = useRef({ send, near, motion, accept, spot, kinds, flicks }); useEffect(() => { opts.current = { send, near, motion, accept, spot, kinds, flicks }; });
  const link = useRef<BroadcastLink<unknown> | null>(null), sig = useRef(""), counted = useRef("");
  /** 받은 말에 바로 답하려고(핑 답 · 끝 점수 '받았다') — 예전엔 다음 200ms 시계까지 기다려 그만큼 왕복이 길게 재졌다(2026-12-21 싱크) */
  const flushRef = useRef<() => void>(() => {});
  /** 개발 손잡이 — 가짜 상대(같은 기기 안에서 말을 주고받는다) */
  const fake = useRef<{ d: Duel; t0: number; n: number } | null>(null);

  const flush = useCallback(() => {
    for (const o of duel.out.splice(0)) {
      if (fake.current) { const f = fake.current.d, now = seaNow(); if ("open" in o) { f.presence(true, now); duel.presence(true, now); } else if ("to" in o) { if (o.to === "room") f.room(o.msg, now, true, () => true); else f.duel(o.msg, now, duelFishKnown); } continue; }
      if ("open" in o) {
        link.current?.close();
        const l = openBroadcast<unknown>(`duel:${o.open}`, tag, {
          message: (m) => { duel.duel(m, seaNow(), duelFishKnown); flushRef.current(); },
          presence: (peers) => {
            const s = duel.state, peer = "peer" in s ? s.peer : ""; let theirs = 0, other = false;
            for (const p of peers) { const t = p && typeof p === "object" ? (p as { t?: unknown }).t : undefined; if (t === peer) theirs++; else if (t !== tag) other = true; }
            // 두 사람 채널에 남(다른 이름표)이 끼었다 — 겨루기는 이어 가되 승패 기록엔 세지 않는다(2026-12-21 리뷰).
            // 같은 이름표가 둘인 건 세지 않는다 — 재연결 동안 옛 presence 가 잠깐 겹친다
            if (other) duel.crowd();
            duel.presence(theirs > 0, seaNow());
          },
        });
        l.track({ t: tag }); link.current = l; continue;
      }
      if ("close" in o) { link.current?.close(); link.current = null; continue; }
      if (o.to === "room") opts.current.send(o.msg); else link.current?.send(o.msg);
    }
    // 끝난 대결은 한 번만 센다
    const s = duel.state;
    if (s.k === "done" && s.result !== "void" && s.trust !== false && counted.current !== s.id) {
      counted.current = s.id; const r = duelRecord(); r[s.result === "win" ? "w" : s.result === "lose" ? "l" : "d"]++;
      try { localStorage.setItem(RECORD_KEY, JSON.stringify(r)); } catch { /* 못 남겨도 결과 화면은 그대로 */ }
    }
    const sc = duel.score(), now = seaNow(), left = duel.left(now), al = duel.askLeft(now), tm = duel.theirMotion;
    const tickS = left === null ? "" : left < 0 ? -Math.ceil(-left) : Math.ceil(left);
    const next = `${s.k}|${"id" in s ? s.id : ""}|${sc.mine.sum}|${sc.mine.n}|${sc.theirs.sum}|${sc.theirs.n}|${tickS}|${al === null ? "" : Math.ceil(al)}|${duel.goFlash(now) ? 1 : 0}|${tm.phase}|${tm.tension > 0.7 ? 1 : 0}|${duel.declined}|${duel.declineWhy ?? ""}|${duel.play.on ? 1 : 0}|${duel.play.octo}`;
    if (next !== sig.current) { sig.current = next; setRev((v) => v + 1); setAt(now); }
  }, [duel, tag]);

  useEffect(() => { flushRef.current = flush; }, [flush]);
  useEffect(() => {
    if (!on) { duel.quit(seaNow()); duel.reset(); flush(); return; }
    // 시계는 200ms 마다지만, 셈 · 남은 초가 바뀌는 순간에 한 번 더 맞춰 돈다(2026-12-21 싱크 — 예전엔 두 폰이 각자 0 ~ 0.2초 늦게 숫자를 바꿨다)
    let timer = 0, live = true;
    const run = () => {
      if (!live) return;
      const now = seaNow(); duel.stand(opts.current.spot(), opts.current.kinds(), opts.current.flicks()); duel.tick(now); const m = opts.current.motion(); if (m) duel.motion(m, now);
      const fk = fake.current; if (fk) fakeStep(duel, fk, now);
      flush();
      const edge = duel.edgeIn(seaNow()); timer = window.setTimeout(run, edge === null ? TICK_MS : Math.max(8, Math.min(TICK_MS, edge + 2)));
    };
    timer = window.setTimeout(run, TICK_MS);
    const onVis = () => { if (document.hidden) { duel.quit(seaNow()); flush(); } };
    document.addEventListener("visibilitychange", onVis);
    return () => { live = false; window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVis); duel.quit(seaNow()); flush(); link.current?.close(); link.current = null; };
  }, [on, duel, flush]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || typeof window === "undefined") return;
    const w = window as unknown as { __duelFake?: (tag: string) => void; __duelFakeAsk?: (tag: string) => void; __duelLook?: () => object };
    w.__duelFake = (t: string) => { const d = new Duel(t); d.stand(opts.current.spot(), opts.current.kinds(), opts.current.flicks()); duel.stand(opts.current.spot(), opts.current.kinds(), opts.current.flicks()); fake.current = { d, t0: seaNow(), n: 0 }; duel.ask(t, seaNow()); flush(); };
    // 가짜 상대가 나에게 신청한다(받은 신청 카드 보기)
    w.__duelFakeAsk = (t: string) => { const d = new Duel(t); d.stand(opts.current.spot(), opts.current.kinds(), opts.current.flicks()); duel.stand(opts.current.spot(), opts.current.kinds(), opts.current.flicks()); fake.current = { d, t0: seaNow(), n: 0 }; d.ask(tag, seaNow()); for (const o of d.out.splice(0)) if ("to" in o && o.to === "room") duel.room(o.msg, seaNow(), true, () => true); flush(); };
    // 대결 시계와 놀이의 지금 — 자동으로 찍고 눌러 볼 때 때를 맞춘다
    w.__duelLook = () => { const p = duel.play; return { play: p, T: duel.clock(seaNow()), on: p.on, list: p.list, octo: p.octo, inn: p.inn, out: p.out, mine: [...p.mine.keys()], sum: duel.score() }; };
    return () => { delete w.__duelLook; delete w.__duelFake; delete w.__duelFakeAsk; fake.current = null; };
  }, [duel, flush, tag]);

  /** useSea 가 넘겨 준 같은 칸의 신청 · 답 */
  const onRoom = useCallback((m: unknown) => { duel.stand(opts.current.spot(), opts.current.kinds(), opts.current.flicks()); duel.room(m, seaNow(), opts.current.accept, opts.current.near); flush(); }, [duel, flush]);
  const now = () => seaNow();
  return {
    /** 화면이 그리는 시각(바뀔 때마다 같이 온다 — 그리는 동안 시계를 읽지 않게) */
    duel, rev, at, onRoom, accept,
    setAccept: (v: boolean) => { setDuelAccepting(v); setAccept(v); },
    ask: (t: string) => { const ok = duel.canAsk(t, now()); if (ok) duel.ask(t, now()); flush(); return ok; },
    answer: (yes: boolean) => { duel.answer(yes, now()); flush(); },
    quit: () => { duel.quit(now()); flush(); },
    reset: () => { duel.reset(); flush(); },
    /** 끌어올렸다 — 겨루는 중이면 세고 true */
    caught: (c: { family: string; species?: string; cm?: number }, hookedAt?: number) => { const ok = typeof c.cm === "number" && duel.caught({ family: c.family, species: c.species, cm: c.cm }, now(), hookedAt); if (ok) flush(); return ok; },
    /** 대결 놀이 — 뛰는 물고기 건지기(건졌으면 그 물고기) · 문어 던지기 · 막기 · 먹물 다 닦음 */
    net: (j: number) => { const l = duel.net(j, now()); if (l) flush(); return l; },
    toss: () => { const ok = duel.toss(now()); if (ok) flush(); return ok; },
    block: () => { const v = duel.block(now()); if (v === "ok") flush(); return v; },
    flick: (dir: Dir) => { const v = duel.flick(dir, now()); if (v !== "wait" && v !== "next") flush(); return v; },
    wiped: () => { const ok = duel.wiped(now()); flush(); return ok; },
    /** 릴 손가락이 도는 쪽(1 시계 방향 · -1 반대 · 0 손을 뗐다) — 장어가 본다 */
    feel: (sense: -1 | 0 | 1) => { duel.play.feel(sense); },
    takeDeclined: () => duel.takeDeclined(),
    takeDeclineWhy: () => duel.takeDeclineWhy(),
    canAskLeft: (t: string) => duel.canAskLeft(t, now()),
  };
}
export type SeaDuelApi = ReturnType<typeof useSeaDuel>;
export type { DuelState };

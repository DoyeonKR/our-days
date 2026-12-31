/* 끌려가는 대물의 소식 다루기(2026-12-31) — 규칙은 lib/seatow, 보내고 받는 길은 같이 타기와 같은 바다 방(k "r"), 그림은 voyage3d/scene 의 tow. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { laneStep, newLane, Tow, TOW_DAILY, TOW_ODDS, TOW_V, towArc, towAt, type Haul, type TowNote } from "./seatow.ts";
import { seaNow } from "./searoom.ts";
import { gameNow } from "./islandsync";
import { kstDate } from "./kst";

const TICK_MS = 200, DAY_KEY = "ourdays:sea:tow";
/** 오늘 끌려간 횟수 — 이 기기에만(하트가 걸린 값이 아니다) */
const used = () => { try { const [d, n] = (localStorage.getItem(DAY_KEY) ?? "").split("|"); return d === kstDate(gameNow()) ? Number(n) || 0 : 0; } catch { return 0; } };
const spend = () => { try { localStorage.setItem(DAY_KEY, `${kstDate(gameNow())}|${used() + 1}`); } catch { /* 저장 못 해도 이번 판은 한다 */ } };

export type SeaTowOpts = {
  on: boolean; tag: string;
  /** 지금 같이 탄 사이 — 없으면 null */
  crew: { id: string; mate: string; drive: boolean } | null;
  send: (m: object) => boolean;
  /** 키를 잡은 화면 — 지금 끌려갈 길 */
  plan: (dev?: boolean) => Haul | null;
  /** 짝이 줄을 드리우고 있나 */
  fighting: () => boolean;
  /** 장면에 알리기 — 시작(길) · 바위 · 끝(null) */
  scene: (k: TowNote, h: Haul | null, steer: boolean) => void;
};
export type TowView = { role: "steer" | "reel"; hits: number; slips: number } | null;
export function useSeaTow({ on, tag, crew, send, plan, fighting, scene }: SeaTowOpts) {
  const [tow] = useState(() => new Tow(tag)), [view, setView] = useState<TowView>(null), sig = useRef("");
  const opts = useRef({ send, plan, fighting, scene }); useEffect(() => { opts.current = { send, plan, fighting, scene }; });
  const fake = useRef<Tow | null>(null);
  const flush = useCallback(() => {
    const now = seaNow();
    for (let i = 0; i < 6; i++) {
      const out = tow.out.splice(0), back = fake.current?.out.splice(0) ?? []; if (!out.length && !back.length) break;
      for (const m of out) { if (fake.current) fake.current.room(m, now, () => opts.current.plan(true)); else opts.current.send(m); }
      for (const m of back) tow.room(m, now, () => opts.current.plan());
    }
    const s = tow.state; for (const n of tow.notes.splice(0)) { if (n.k === "start" && s.k === "on" && s.role === "reel") spend(); opts.current.scene(n.k, s.k === "on" ? s.h : null, s.k === "on" && s.role === "steer"); }
    const next = s.k === "on" ? `${s.role}|${s.hits}|${s.slips}` : ""; if (next !== sig.current) { sig.current = next; setView(s.k === "on" ? { role: s.role, hits: s.hits, slips: s.slips } : null); }
  }, [tow]);
  const id = crew?.id ?? "", mate = crew?.mate ?? "", drive = !!crew?.drive;
  useEffect(() => {
    tow.aboard(on && id ? { id, mate, drive } : null); fake.current?.aboard(on && id ? { id, mate: tag, drive: !drive } : null); flush(); if (!on || !id) return;
    const at = window.setInterval(() => { const now = seaNow(); tow.tick(now, !!fake.current || opts.current.fighting()); fake.current?.tick(now, true); if (tow.state.k !== "idle" || fake.current) flush(); }, TICK_MS); return () => window.clearInterval(at);
  }, [on, id, mate, drive, tow, tag, flush]);
  /* 장면을 떠나면 짝도 놓아 준다 */
  useEffect(() => () => { tow.done(); tow.aboard(null); flush(); }, [tow, flush]);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || typeof window === "undefined") return; const w = window as unknown as { __towFake?: (how: "steer" | "reel") => void; __towRock?: (hit: boolean) => void; __towEnd?: () => void };
    // 같은 배의 가짜 짝 — steer 면 짝이 물고기를 걸어 내가 몰고, reel 이면 내가 걸고 짝이 몬다(짝의 길은 내 장면이 정한다)
    w.__towFake = (how) => { const f = new Tow(mate); f.aboard({ id, mate: tag, drive: how === "reel" }); fake.current = f; if (how === "steer") f.hook(seaNow()); else tow.hook(seaNow()); flush();
      // 짝이 모는 배 — 진짜 조타와 같은 식으로 길을 따라간다(손은 놓고 있다)
      if (how === "reel" && f.state.k === "on") { const h = f.state.h; let L = newLane(), last = seaNow(); const p = { x: 0, z: 0, h: 0 }, put = (window as unknown as { __seaPut?: (t: string, q: object) => void }).__seaPut; const id2 = window.setInterval(() => { const now = seaNow(), r = laneStep(h, L, towArc(h, now), 0, (now - last) / 1000); last = now; L = r.lane; if (fake.current !== f || f.state.k !== "on") { window.clearInterval(id2); return; } if (r.passed) { f.rock(r.passed, !!r.hit); flush(); } towAt(h, towArc(h, now), L.u, p); put?.(mate, { ...p, v: TOW_V }); }, 100); } };
    w.__towRock = (hit) => { const f = fake.current; if (f?.state.k === "on") f.rock(f.state.hits + f.state.slips + 1, hit); flush(); }; w.__towEnd = () => { fake.current?.done(); tow.done(); flush(); fake.current = null; };
    return () => { delete w.__towFake; delete w.__towRock; delete w.__towEnd; };
  }, [tow, tag, id, mate, flush]);
  const act = useMemo(() => ({
    onRoom: (m: unknown) => { tow.room(m, seaNow(), () => opts.current.plan()); flush(); },
    /** 낚는 화면 — 큰 물고기가 걸렸다. 하루 세 번 · 셋에 둘쯤 */
    hook: () => { if (used() >= TOW_DAILY || Math.random() > TOW_ODDS) return; tow.hook(seaNow()); flush(); },
    done: () => { tow.done(); flush(); },
    rock: (i: number, hit: boolean) => { tow.rock(i, hit); flush(); },
  }), [tow, flush]);
  return { view, ...act };
}

"use client";

/* 바다에서 할 거리의 조작(2026-12-27) — 난파선 인양(줄 감기) · 깜짝 이벤트 칩과 도장 · 등대 켜기 · 기록 코스 · 나란히 달리기.
 * 규칙은 lib/sealog, 그리기는 lib/voyage3d/seaplay. 여기는 가까이 갔는지 보고 단추를 띄우고 저장만 부른다.
 * 움직이는 글자(거리 · 시간)는 DOM 에 바로 쓴다 — VoyageGame 의 onHud 와 같은 규칙(프레임마다 다시 그리지 않는다). */
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { haptic } from "@/lib/haptic";
import { josa } from "@/lib/josa";
import { gameNow } from "@/lib/islandsync";
import type { IslandState } from "@/lib/island";
import { kstDate } from "@/lib/kst";
import { placeOf } from "@/lib/voyage";
import type { Hud, VoyageHandle } from "@/lib/voyage3d/scene";
import type { useIslandAct } from "@/components/voyage/useIslandAct";
import { EVENT_COINS, EVENT_NAME, GRADE_NAME, LIGHT_COINS, SIDE_R, SIDE_S, TRIAL_GATE_R, WINCH_LIMIT_S, WRECKS_A_DAY, WRECK_R, WRECK_SLOW, decoFor, decoTag, eventPos, eventSeen, finishTrial, fmtMs, lightUp, nextSeaEvent, salvage, seaEventAt, seaLogOf, sideBonus, stampEvent, starsAzimuth, startWinch, stepWinch, swellAt, trialGates, winchGrade, wrecksOf, wrecksTaken, type EventKind, type Gate, type Wreck } from "@/lib/sealog";

type Act = ReturnType<typeof useIslandAct>["act"];
type Ghost = { b: string; ms: number; s: number[] };
export const GHOST_KEY = (course: number) => `ourdays:voy-ghost:v1:${course}`;
const readGhost = (c: number): Ghost | null => { try { const j = JSON.parse(localStorage.getItem(GHOST_KEY(c)) ?? "null") as Ghost | null; return j && typeof j.b === "string" && Array.isArray(j.s) && j.s.length >= 8 && j.s.length % 4 === 0 && j.s.every((n) => typeof n === "number" && Number.isFinite(n)) ? j : null; } catch { return null; } };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** 바다 놀거리를 처음 만난 기기에 한 번만 알린다 */
export const PLAY_HINT_KEY = "ourdays:voy-play-hint:v1";
const HULLS = ["고깃배", "상선", "보물선"];
type Result = { ms: number; best: boolean; was: number; coins: number };
const meters = (d: number) => (d > 950 ? `${(d / 1000).toFixed(1)}km` : `${Math.round(d / 5) * 5}m`);
const left = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const put = (n: HTMLElement | null | undefined, text: string) => { if (n && n.textContent !== text) n.textContent = text; };
const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden><path d="M12 3 19 20 12 16 5 20z" /></svg>;

/** 줄 감기 — 누르고 있으면 감기고 장력이 오른다. 큰 물결이 올 땐 손을 뗀다. 시계는 JS(화면이 숨으면 멈춘다).
 *  장면은 바닷속 단면이다: 위에 내 배, 줄 끝에 상자, 바닥에 가라앉은 배(난파선마다 모양 · 귀함이 다르다). 줄 · 상자 · 배의 흔들림은 규칙의 값(깊이 · 장력 · 물결)을 그대로 그린다 */
function WinchPlay({ wreck, seed, onEnd }: { wreck: Wreck; seed: number; onEnd: (grade: number | null, quit?: boolean) => void }) {
  const pull = useRef(false), root = useRef<HTMLDivElement>(null), end = useRef(onEnd); useEffect(() => { end.current = onEnd; });
  useEffect(() => {
    let w = startWinch(), raf = 0, last = performance.now(), over = false, done = 0, slipT = 0;
    const e: Record<string, HTMLElement | undefined> = {}; root.current?.querySelectorAll<HTMLElement>("[data-k]").forEach((n) => { e[n.dataset.k ?? ""] = n; });
    const scene = e.scene;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(0.1, (t - last) / 1000); last = t; if (over) return;
      const slips = w.slips; w = stepWinch(w, pull.current, dt, seed); if (w.slips > slips) { haptic([60, 30, 60]); if (scene) { scene.dataset.slip = "1"; window.clearTimeout(slipT); slipT = window.setTimeout(() => { scene.dataset.slip = "0"; }, 420); } }
      const sw = swellAt(seed, w.t + 0.45), swNow = swellAt(seed, w.t), hot = w.tension > 0.78 ? "1" : w.tension > 0.55 ? "2" : "0";
      if (e.chest) e.chest.style.transform = `translateY(calc(var(--winch-run) * ${w.depth.toFixed(4)}))`;
      if (e.rope) e.rope.style.transform = `scaleY(${Math.max(0.02, w.depth).toFixed(4)})`;
      if (e.boat) e.boat.style.transform = `translate(-50%, ${(swNow * -5).toFixed(1)}px) rotate(${(Math.sin(w.t * 2.1) * (1.5 + swNow * 6)).toFixed(2)}deg)`;
      if (e.surf) e.surf.style.transform = `scaleY(${(1 + swNow * 1.8).toFixed(3)})`;
      if (scene) { scene.dataset.hot = hot; scene.dataset.pull = pull.current ? "1" : "0"; scene.dataset.swell = sw > 0.4 ? "1" : "0"; }
      if (e.tension) { e.tension.style.transform = `scaleX(${Math.min(1, w.tension).toFixed(3)})`; e.tension.dataset.hot = hot; }
      if (e.swell) { e.swell.style.transform = `scaleX(${sw.toFixed(3)})`; } if (e.warn) e.warn.dataset.on = sw > 0.4 ? "1" : "0";
      put(e.depth, `${Math.max(0, Math.round(w.depth * wreck.depth))}m`); put(e.time, `${Math.max(0, Math.ceil(WINCH_LIMIT_S - w.t))}초`); put(e.slips, w.slips ? `미끄러짐 ${w.slips}` : "");
      if (w.done || w.lost) { over = true; haptic(w.done ? [30, 40, 30, 40, 120] : [80, 40, 80]); if (scene) scene.dataset.end = w.done ? "win" : "lost"; const g = w.done ? winchGrade(w) : null; done = window.setTimeout(() => end.current(g), w.done ? 760 : 420); }
    };
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); window.clearTimeout(done); window.clearTimeout(slipT); };
  }, [seed, wreck.depth]);
  const hold = (on: boolean, btn: HTMLElement) => { pull.current = on; btn.classList.toggle("is-on", on); };
  return (
    <div className="voy-winch" ref={root} role="dialog" aria-modal aria-label="난파선 인양">
      <div className="voy-winch-card">
        <div className="voy-winch-head"><strong>난파선 인양<small>가라앉은 {HULLS[wreck.tier] ?? HULLS[0]} · {wreck.depth}m</small></strong><span><b data-k="depth" aria-label="남은 깊이" /><i data-k="time" aria-label="남은 시간" /></span><button type="button" onClick={() => onEnd(null, true)}>그만하기</button></div>
        <div className={`voy-winch-scene is-t${wreck.tier} is-bed${wreck.id % 3}`} data-k="scene" aria-hidden>
          <i className="voy-winch-rays" />
          <svg className="voy-winch-surf" data-k="surf" viewBox="0 0 120 10" preserveAspectRatio="none"><path d="M0 6Q7.5 1 15 6T30 6T45 6T60 6T75 6T90 6T105 6T120 6V10H0z" /></svg>
          <span className="voy-winch-boat" data-k="boat"><svg viewBox="0 0 64 30"><path d="M4 15h56l-8 12H13z" /><path d="M31 15V2l15 10H31" /></svg></span>
          <i className="voy-winch-rope" data-k="rope" />
          <span className="voy-winch-chest" data-k="chest"><svg viewBox="0 0 34 26"><path className="is-box" d="M3 11h28v13H3z" /><path className="is-lid" d="M3 11c0-5 3-9 7-9h14c4 0 7 4 7 9z" /><path className="is-band" d="M3 11h28M10 2v22M24 2v22" /><rect className="is-lock" x="14.5" y="9" width="5" height="6" rx="1" /></svg></span>
          <svg className="voy-winch-hull" viewBox="0 0 150 62" aria-hidden>
            <g className="is-hull0"><path className="is-body" d="M14 58l12-24h74l26 24z" /><path className="is-hole" d="M62 44h16l-3 10H60z" /><path className="is-rib" d="M34 40v16M48 36v20M90 36v20M104 40v16" /><path className="is-mast" d="M70 34V6M70 8l-22 18M70 14l16 8" /><path className="is-weed" d="M112 58q-4-8 0-14M120 58q4-6 1-12" /></g>
            <g className="is-hull1"><path className="is-body" d="M6 58q10-30 96-28l40 28z" /><path className="is-hole" d="M52 42h20l-4 12H50z" /><path className="is-rib" d="M22 44v12M36 38v18M84 32v24M98 32v24M112 36v20M126 46v10" /><path className="is-mast" d="M44 34L30 6M92 30l14-26M92 12l-18 10" /><path className="is-weed" d="M12 58q-4-8 0-14M134 58q4-6 1-12" /></g>
            <g className="is-hull2"><path className="is-body" d="M4 58q4-34 38-34h70q22 12 34 34z" /><path className="is-body" d="M100 24l8-12h22l6 12z" /><path className="is-hole" d="M56 40h22l-4 14H54z" /><path className="is-rib" d="M20 44h112M14 52h126M40 24v34M96 24v34M118 28v30" /><path className="is-mast" d="M60 24V2M60 4l-20 14M88 24l16-22" /><path className="is-weed" d="M8 58q-4-8 0-14M144 58q4-6 1-12" /></g>
          </svg>
          <svg className="voy-winch-bed" viewBox="0 0 240 40" preserveAspectRatio="none"><path className="is-sand2" d="M0 20Q40 8 80 16T160 14T240 10V40H0z" /><path className="is-sand" d="M0 28Q30 20 60 26T120 24T180 28T240 22V40H0z" /></svg>
          <i className="voy-winch-fish" /><i className="voy-winch-bub" /><i className="voy-winch-bub is-b1" /><i className="voy-winch-bub is-b2" /><i className="voy-winch-bub is-b3" /><i className="voy-winch-bub is-b4" />
          <ol className="voy-winch-marks"><li>0m</li><li>{Math.round(wreck.depth / 2)}m</li><li>{wreck.depth}m</li></ol>
          <p data-k="warn" className="voy-winch-warn">큰 물결 — 손을 떼요</p>
        </div>
        <div className="voy-winch-meters">
          <p>줄 장력 <em data-k="slips" /></p>
          <div className="voy-winch-bar"><b data-k="tension" /></div>
          <p>다가오는 물결</p>
          <div className="voy-winch-bar is-swell"><b data-k="swell" /></div>
          <p className="voy-note">누르고 있으면 감겨요. 장력이 끝까지 차면 줄이 미끄러져요. 물결 막대가 차오르면 잠깐 손을 떼요</p>
        </div>
        <button type="button" className="voy-winch-btn" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(true, e.currentTarget); }} onPointerUp={(e) => hold(false, e.currentTarget)} onPointerCancel={(e) => hold(false, e.currentTarget)} onLostPointerCapture={(e) => hold(false, e.currentTarget)} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); hold(true, e.currentTarget); } }} onKeyUp={(e) => hold(false, e.currentTarget)} onContextMenu={(e) => e.preventDefault()}>누르고 있으면 감아요</button>
      </div>
    </div>
  );
}

export default function SeaPlayHud({ game, hud, st, who, act, say, flush, show, boat, trial, onTrialEnd, sideOn, peers }: {
  game: MutableRefObject<VoyageHandle | null>; hud: MutableRefObject<Hud | null>; st: IslandState; who: string; act: Act; say: (text: string, big?: boolean) => void;
  /** 모아 둔 항해(찾은 곳)를 먼저 적는다 — 방금 찾은 곳의 등대를 바로 켤 수 있게 */ flush: () => Promise<unknown>;
  /** 항해 중이고 덮는 창이 없다 — 단추 · 칩을 그린다(장면에 그리는 것은 늘 맞춘다) */ show: boolean; boat: string;
  /** 도전 중인 기록 코스(null = 없음) */ trial: number | null; /** 완주한 뒤 "끝내기" — 코스를 내려놓는다 */ onTrialEnd: () => void; /** 나란히 달리기 스위치(public/sea.json) */ sideOn: boolean; peers: () => { x: number; z: number; sail: boolean }[];
}) {
  const log = useMemo(() => seaLogOf(st), [st]);
  const L = useRef({ st, log, who, act, say, flush, boat, trial, sideOn, peers, show }); useEffect(() => { L.current = { st, log, who, act, say, flush, boat, trial, sideOn, peers, show }; });
  const [wreck, setWreck] = useState<{ w: Wreck; slow: boolean } | null>(null), [winch, setWinch] = useState<Wreck | null>(null);
  const [evChip, setEvChip] = useState<{ kind: EventKind; live: boolean } | null>(null), [lightAt, setLightAt] = useState<string | null>(null), [run, setRun] = useState<{ next: number; n: number } | null>(null), [result, setResult] = useState<Result | null>(null), [wrChip, setWrChip] = useState(false);
  const again = useRef<() => void>(() => {});
  const root = useRef<HTMLDivElement>(null);
  const winchRef = useRef(false); useEffect(() => { winchRef.current = !!winch; }, [winch]);

  useEffect(() => {
    let raf = 0; const busy = { stamp: "", side: false }, q = (k: string) => root.current?.querySelector<HTMLElement>(`[data-k="${k}"]`);
    const c = { g: null as VoyageHandle | null, lit: "", wr: "", deco: "", ev: "", tr: "", n: 0, wrecks: [] as Wreck[], wk: "", wrOn: false, done: false, hintAt: -1, hinted: false, light: null as string | null, gates: null as Gate[] | null, course: -1, next: 0, t0: -1, samp: [] as number[], sampAt: 0, sideT: 0, sideAt: -1 };
    const finish = (g: VoyageHandle, h: Hud) => {
      const P = L.current, ms = Math.round((g.clock() - c.t0) * 1000), course = c.course, samp = [...c.samp, +(ms / 1000).toFixed(2), +h.x.toFixed(1), +h.z.toFixed(1), +h.heading.toFixed(3)], boatKey = P.boat;
      /* 완주하면 문을 거두고 결과를 보여 준다 — 예전엔 한 줄 알림 뒤 곧바로 "출발 문까지"로 돌아가 코스가 계속 걸려 있었다 */
      g.ghostRun(false); c.next = 0; c.t0 = -1; c.done = true; g.play().setTrial(null, 0); setRun(null); haptic([30, 40, 30, 40, 120]);
      void P.act((x) => finishTrial(x, course, ms, kstDate(gameNow()))).then((r) => {
        if (c.course !== course || !c.done) return; if (!r) { again.current(); return; } if (!r.ok) { L.current.say(r.reason); again.current(); return; }
        if (r.best) { try { localStorage.setItem(GHOST_KEY(course), JSON.stringify({ b: boatKey, ms, s: samp } satisfies Ghost)); } catch { /* 저장 공간이 없으면 유령 배만 없다 */ } if (c.course === course) game.current?.play().setGhost(boatKey, samp); }
        setResult({ ms, best: r.best, was: r.was, coins: r.coins });
      });
    };
    again.current = () => { const g = game.current; c.done = false; c.next = 0; c.t0 = -1; setResult(null); if (!g || !c.gates) return; g.ghostRun(false); g.play().setTrial(c.gates, 0); setRun({ next: 0, n: c.gates.length }); };
    const slow = (g: VoyageHandle, h: Hud, now: number) => {
      const P = L.current, lg = P.log, today = kstDate(now), play = g.play(), sailing = h.mode === "sail";
      const lit = lg.lit.join(); if (lit !== c.lit) { c.lit = lit; play.setLit(lg.lit); }
      const taken = wrecksTaken(lg, today), wr = `${today}|${taken.join()}`; if (wr !== c.wr) { c.wr = wr; c.wrecks = taken.length >= WRECKS_A_DAY ? [] : wrecksOf(today).filter((w) => !taken.includes(w.id)); play.setWrecks(c.wrecks, []); }
      const d = decoFor(P.st, P.who), tag = decoTag(d); if (tag !== c.deco) { c.deco = tag; g.setDeco(d.flag ?? null, d.wake ?? null); }
      /* 기록 코스 */
      const tr = String(P.trial); if (tr !== c.tr) {
        c.tr = tr; c.next = 0; c.t0 = -1; c.done = false; setResult(null); g.ghostRun(false);
        if (P.trial === null) { c.gates = null; c.course = -1; play.setTrial(null, 0); play.setGhost(null, null); setRun(null); }
        else { c.course = P.trial; c.gates = trialGates(P.trial); play.setTrial(c.gates, 0); const gh = readGhost(P.trial); play.setGhost(gh?.b ?? null, gh?.s ?? null); setRun({ next: 0, n: c.gates.length }); }
      }
      /* 깜짝 이벤트 — 지금 것, 없으면 10분 안에 올 것 */
      const e = seaEventAt(now), nx = e ? null : nextSeaEvent(now), soon = nx && nx.start - now < 600_000 ? nx : null, shown = e ?? soon, evk = shown ? `${shown.id}|${e ? 1 : 0}` : "";
      if (evk !== c.ev) { c.ev = evk; play.setEvent(e); setEvChip(shown ? { kind: shown.kind, live: !!e } : null); if (e && sailing) L.current.say(e.kind === "stars" ? "별똥별이 쏟아져요 · 화살표 쪽 낮은 하늘을 봐요" : `${josa(EVENT_NAME[e.kind], "이/가")} 나타났어요 · 빛기둥을 따라가요`, true); }
      if (e) { if (e.kind === "stars") { put(q("evText"), `별똥별 · ${left(e.end - now)} 남음`); const a = q("evArrow"); if (a) a.style.transform = `rotate(${wrap(starsAzimuth(e) - h.heading)}rad)`; } else { const p = eventPos(e, now); put(q("evText"), `${EVENT_NAME[e.kind]} ${meters(Math.hypot(p.x - h.x, p.z - h.z))} · ${left(e.end - now)}`); const a = q("evArrow"); if (a) a.style.transform = `rotate(${wrap(Math.atan2(p.z - h.z, p.x - h.x) - h.heading)}rad)`; } }
      else if (soon) put(q("evText"), `${EVENT_NAME[soon.kind]} ${left(soon.start - now)} 뒤`);
      if (e && sailing && busy.stamp !== e.id && !lg.seen.includes(e.id) && eventSeen(e, now, h)) {
        busy.stamp = e.id; const kind = e.kind;
        void P.act((x) => stampEvent(x, e, today)).then((r) => { if (!r?.ok) { if (!r) busy.stamp = ""; return; } haptic([30, 40, 30, 40, 120]); L.current.say(`${EVENT_NAME[kind]} 도장${r.first ? "을 처음 찍었어요" : " 하나 더"}${r.coins ? ` · 하트 ${r.coins}` : ""}`, true); });
      }
      /* 처음 온 기기엔 한 번 — 바다에 놀거리가 있고 일지에 모여 있다는 것 */
      if (!c.hinted && sailing && P.show) { const tt = g.clock(); if (c.hintAt < 0) c.hintAt = tt; else if (tt - c.hintAt > 9) { c.hinted = true; try { if (!localStorage.getItem(PLAY_HINT_KEY)) { localStorage.setItem(PLAY_HINT_KEY, "1"); P.say("'일지'에 바다 놀거리가 모였어요"); /* 한 줄 — 두 줄이면 작은 화면에서 조이스틱 · 미니맵에 닿았다 */ } } catch { /* 저장 공간이 없으면 알림만 건너뛴다 */ } } }
      /* 등대 — 닿은 곳의 등대가 꺼져 있으면 단추 */
      const at = sailing && h.speed < 3.2 && h.place && placeOf(h.place) && !lg.lit.includes(h.place) ? h.place : null; if (at !== c.light) { c.light = at; setLightAt(at); }
      /* 나란히 달리기 — 다른 배와 가까이 붙어 달린 시간을 모은다(떨어지면 두 배로 준다) */
      if (P.sideOn && sailing && !busy.side && !(lg.day === today && lg.sidePaid)) {
        const t = g.clock(), step = c.sideAt < 0 ? 0 : Math.min(1, Math.max(0, t - c.sideAt)); c.sideAt = t;
        const near = h.speed > 3 && P.peers().some((p) => p.sail && Math.hypot(p.x - h.x, p.z - h.z) < SIDE_R); c.sideT = near ? c.sideT + step : Math.max(0, c.sideT - step * 2);
        if (c.sideT >= SIDE_S) { busy.side = true; c.sideT = 0; void P.act((x) => sideBonus(x, today)).then((r) => { busy.side = false; if (r?.ok && r.coins) { haptic([20, 30, 60]); L.current.say(`다른 배와 나란히 달렸어요 · 하트 ${r.coins}`, true); } }); }
      }
    };
    const loop = () => {
      raf = requestAnimationFrame(loop); const g = game.current, h = hud.current; if (!g || !h) return;
      if (c.g !== g) { c.g = g; c.lit = c.wr = c.deco = c.ev = c.tr = "\0"; c.n = 0; }
      if (c.n++ % 20 === 0) slow(g, h, gameNow());
      const sailing = h.mode === "sail";
      let near: Wreck | null = null; if (sailing && !winchRef.current) for (const w of c.wrecks) if (Math.hypot(w.x - h.x, w.z - h.z) < WRECK_R) { near = w; break; }
      const isSlow = h.speed < WRECK_SLOW, wk = near ? `${near.id}|${isSlow ? 1 : 0}` : ""; if (wk !== c.wk) { c.wk = wk; setWreck(near ? { w: near, slow: isSlow } : null); }
      /* 난파선 찾기 — 남은 것 중 가장 가까운 쪽으로 화살표 · 거리(코스를 달릴 땐 숨긴다) */
      let far: Wreck | null = null, farD = Infinity; if (sailing && !near && !c.gates) for (const w of c.wrecks) { const d = Math.hypot(w.x - h.x, w.z - h.z); if (d < farD) { farD = d; far = w; } }
      if (!!far !== c.wrOn) { c.wrOn = !!far; setWrChip(c.wrOn); }
      if (far) { const a = q("wrArrow"); if (a) a.style.transform = `rotate(${wrap(Math.atan2(far.z - h.z, far.x - h.x) - h.heading)}rad)`; put(q("wrText"), `난파선 ${meters(farD)}`); }
      if (c.gates && sailing && !c.done) {
        const gt = c.gates[c.next], d = Math.hypot(gt.x - h.x, gt.z - h.z), a = q("trArrow"); if (a) a.style.transform = `rotate(${wrap(Math.atan2(gt.z - h.z, gt.x - h.x) - h.heading)}rad)`;
        if (c.t0 >= 0) { const sec = g.clock() - c.t0; put(q("trText"), `${c.next}/${c.gates.length} · ${fmtMs(sec * 1000)}`); if (sec - c.sampAt >= 0.5 && c.samp.length < 4800) { c.sampAt = sec; c.samp.push(+sec.toFixed(2), +h.x.toFixed(1), +h.z.toFixed(1), +h.heading.toFixed(3)); } }
        else put(q("trText"), `출발 문까지 ${meters(d)}`);
        if (d < TRIAL_GATE_R) {
          if (c.next === 0) { c.t0 = g.clock(); c.samp = [0, +h.x.toFixed(1), +h.z.toFixed(1), +h.heading.toFixed(3)]; c.sampAt = 0; g.ghostRun(true); haptic([20, 30, 40]); L.current.say("출발!", true); } else haptic(16);
          c.next++; if (c.next >= c.gates.length) finish(g, h); else { g.play().setTrial(c.gates, c.next); setRun({ next: c.next, n: c.gates.length }); }
        }
      }
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [game, hud]);

  const startWinchFor = (w: Wreck) => { const g = game.current; if (!g) return; g.helm({ steer: 0, gas: 0, boost: false }); g.play().bubble(w.id); haptic(16); setWinch(w); };
  const endWinch = (grade: number | null, quit?: boolean) => {
    const w = winch, g = game.current; setWinch(null); g?.play().bubble(null); if (!w) return;
    if (grade === null) { if (!quit) say("줄이 풀렸어요 · 다시 감아 볼 수 있어요", true); return; }
    const now = gameNow(), today = kstDate(now);
    void act((x) => salvage(x, w.id, grade, today, now)).then((r) => {
      if (!r) return; if (!r.ok) { say(r.reason); return; }
      game.current?.play().raise(w.x, w.z, game.current.clock()); say(`${GRADE_NAME[grade]} · 하트 ${r.coins} · ${r.fresh ? "새 유물 " : ""}${r.relic.name}`, true);
    });
  };
  const light = (key: string) => {
    const name = placeOf(key)?.name ?? "이곳"; setLightAt(null); haptic(16);
    void flush().then(() => act((x) => lightUp(x, key))).then((r) => { if (!r) return; if (!r.ok) { say(r.reason); return; } game.current?.play().flare(key); haptic([30, 40, 30, 40, 120]); say(`${name} 등대에 불을 켰어요 · 하트 ${r.coins}`, true); });
  };
  const endTrial = () => { setResult(null); onTrialEnd(); };
  /* 결과를 두고 가 버리면 30초 뒤 코스를 내려놓는다 */
  useEffect(() => { if (!result) return; const id = window.setTimeout(() => { setResult(null); onTrialEnd(); }, 30_000); return () => window.clearTimeout(id); }, [result, onTrialEnd]);
  const day = kstDate(gameNow()), winchSeed = winch ? winch.id * 131 + Number(day.replaceAll("-", "")) : 0;

  return (<>
    {show && !winch && <div className="voy-play" ref={root} aria-live="polite">
      {evChip && <div className={`voy-play-chip is-event is-${evChip.kind}${evChip.live ? " is-live" : ""}`}>{evChip.live && <i data-k="evArrow" aria-hidden><Arrow /></i>}<span data-k="evText">{EVENT_NAME[evChip.kind]}</span>{evChip.live && !log.seen.includes(seaEventAt(gameNow())?.id ?? "") && <small>{evChip.kind === "stars" ? "화살표 쪽 낮은 하늘을 봐요" : "가까이 가면 도장"}{log.day === day && log.evPaid ? "" : ` · 하트 ${EVENT_COINS}`}</small>}</div>}
      {result && <div className="voy-play-chip is-result" role="status"><span>완주 {fmtMs(result.ms)}{result.best ? " · 내 최고 기록!" : result.was ? ` · 최고 ${fmtMs(result.was)}` : ""}</span><small>{result.best ? (result.was ? `${((result.was - result.ms) / 1000).toFixed(1)}초 줄였어요` : "첫 기록이에요") : `${((result.ms - result.was) / 1000).toFixed(1)}초 느렸어요`}{result.coins ? ` · 하트 ${result.coins}` : ""}</small><div><button type="button" onClick={() => { haptic(16); again.current(); }}>다시 달리기</button><button type="button" onClick={endTrial}>끝내기</button></div></div>}
      {wrChip && !run && !result && <div className="voy-play-chip is-wreck"><i data-k="wrArrow" aria-hidden><Arrow /></i><span data-k="wrText">난파선</span><small>오늘 {wrecksTaken(log, day).length}/{WRECKS_A_DAY}척<u> · 청록 빛기둥 아래</u></small></div>}
      {run && !result && <div className="voy-play-chip is-trial"><i data-k="trArrow" aria-hidden><Arrow /></i><span data-k="trText">기록 코스</span><small>{run.next === 0 ? "노란 빛기둥 문을 지나면 시작해요" : `다음 문 ${run.next + 1}/${run.n}`}</small></div>}
      {lightAt && <button type="button" className="voy-play-chip is-light" onClick={() => light(lightAt)}><svg viewBox="0 0 24 24" aria-hidden><path d="M9 21h6l-1-11h-4zM8 10h8l-1-4H9zM12 2v2M4 7l2 1M20 7l-2 1" /></svg><span>등대 켜기</span><small>하트 {LIGHT_COINS}</small></button>}
    </div>}
    {show && !winch && wreck && (wreck.slow ? <button type="button" className="voy-anchor is-wreck" onClick={() => startWinchFor(wreck.w)}><svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="5" r="2.5" /><path d="M12 7.5V21M5 13c0 4.5 3 8 7 8s7-3.5 7-8M8 11h8" /></svg>난파선 인양{wreck.w.tier > 0 && <em>{wreck.w.tier > 1 ? "아주 귀한 배" : "귀한 배"}</em>}</button> : <p className="voy-slow">속도를 줄이면 난파선을 건질 수 있어요</p>)}
    {winch && <WinchPlay key={winch.id} wreck={winch} seed={winchSeed} onEnd={endWinch} />}
  </>);
}

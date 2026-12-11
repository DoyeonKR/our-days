"use client";

/* 이무기의 못(README §10.44) — 규칙은 lib/imugi. 낚시 방식은 하나: 부적 던지기(물결 맞추기) → 안개 줄다리기.
 * 레이드와 같은 틀(body 에 화면 전체 · --game-safe-top/bottom · 뒤로 가기). 판정은 JS 시계(rAF + performance.now)이고
 * 화면이 숨으면 시계를 멈춘다. 걸린 개체는 던지는 순간 저장(imugiCast — 하루 횟수를 쓰고 '정하지 않은 개체'로 남는다)해서
 * 앱을 닫았다 열어도 다시 뽑히지 않는다. 담기(2% · 인연 30 이면 반드시) · 팔기도 저장(act)으로만. 방식은 prefs.method 에 쓰지 않는다. */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptic } from "@/lib/haptic";
import { useBackClose } from "@/lib/useBackClose";
import { CloseButton } from "@/components/AppButtons";
import { FishArt } from "@/components/AquaArt";
import { asset } from "@/lib/base";
import { catchArt, catchName, type FishCatch, type FishResult, type GearResult } from "@/lib/fishing";
import type { IslandState } from "@/lib/island";
import { BOSSES } from "@/lib/fishingworld";
import { AIM_LOOP, AIM_TARGET, TUG_DUR, aimQuality, aimScale, pullQuality, tugWindows } from "@/lib/imugiplay";
import { IMUGI_BOND, IMUGI_DAILY, IMUGI_PLACE, IMUGI_SPOT_NAME, imugiBond, imugiBossesCaught, imugiCast, imugiChance, imugiDecide, imugiLeft, imugiPending, imugiUnlocked, rollImugi, type ImugiResult } from "@/lib/imugi";

type Act = <R extends FishResult | GearResult | ImugiResult>(make: (s: IslandState) => R, queued?: boolean) => Promise<R | null>;

type Phase = "start" | "aim" | "tug" | "saving" | "decide" | "done";

export default function ImugiPond({ st, who, couple, today, now, luck, busy, act, onClose }: { st: IslandState; who: string; couple: boolean; today: string; now: () => number; luck: number; busy: boolean; act: Act; onClose: () => void }) {
  const unlocked = imugiUnlocked(st);
  const pend = imugiPending(st, who);
  const left = imugiLeft(st, who, today);
  const [phase, setPhase] = useState<Phase>(pend ? "decide" : "start");
  const [note, setNote] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ kind: string; coins: number; name: string; bond: number } | null>(null);
  /** 그릴 값 — 시계(ref)를 그리기 중에 읽지 않게 틱마다 옮겨 둔다 */
  const [view, setView] = useState({ t: 0, glow: false });
  const [reduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const clockT = useRef(0);
  const seed = useRef(0);
  const aim = useRef(0);
  const tug = useRef({ windows: [] as [number, number][], hit: new Set<number>(), miss: 0 });
  const phaseRef = useRef(phase);
  useEffect(() => { phaseRef.current = phase; }, [phase]);

  // 다른 기기에서 정한 개체가 생기면(같은 사람의 두 폰) 결과 화면으로
  useEffect(() => { if (pend && (phaseRef.current === "start")) setPhase("decide"); }, [pend]);

  const finishTug = useCallback(() => {
    if (phaseRef.current !== "tug") return;
    const t = tug.current;
    const pull = pullQuality(t.hit.size, t.windows.length, t.miss);
    const c = rollImugi(seed.current, aim.current, pull, luck);
    if (!c) { setNote("아직 못에 개체가 오지 않았어요"); setPhase("start"); return; }
    setPhase("saving");
    const id = seed.current;
    void act((s) => imugiCast(s, who, today, c, id), true).then((r) => {
      if (r && r.ok) { haptic([30, 40, 60]); setPhase("decide"); }
      else { setNote(r ? r.reason : "저장하지 못했어요 — 걸린 개체는 다시 던지면 그대로예요"); setPhase(imugiPending(st, who) ? "decide" : "start"); }
    });
  }, [act, luck, st, today, who]);

  // 던지는 도중에 닫으면(닫기 · 뒤로 가기) 그 자리에서 판을 끝내 횟수를 쓴다 — 물결을 놓쳤다고 닫고 다시 던지는 길을 막는다
  const close = useCallback(() => {
    if (phaseRef.current === "aim") { aim.current = 0; phaseRef.current = "tug"; }
    if (phaseRef.current === "tug") finishTug();
    onClose();
  }, [finishTug, onClose]);
  useBackClose(close);

  // 시계 — 물결 · 줄다리기 동안만. 숨으면 멈추고(dt 0), 한 틱 최대 0.25초
  useEffect(() => {
    if (phase !== "aim" && phase !== "tug") return;
    let raf = 0;
    let last = performance.now();
    const tick = (ms: number) => {
      const dt = document.hidden ? 0 : Math.min(0.25, (ms - last) / 1000);
      last = ms;
      clockT.current += dt;
      if (phaseRef.current === "aim" && clockT.current >= AIM_LOOP * 3) { aim.current = 0; clockT.current = 0; setPhase("tug"); }
      else if (phaseRef.current === "tug" && clockT.current >= TUG_DUR) { finishTug(); return; }
      const ct = clockT.current;
      setView({ t: ct, glow: phaseRef.current === "tug" && tug.current.windows.some(([a, b]) => ct >= a && ct <= b) });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const vis = () => { last = performance.now(); };
    document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", vis); };
  }, [phase, finishTug]);

  const begin = () => {
    if (busy || left <= 0 || pend) return;
    setNote(null);
    setOutcome(null);
    seed.current = Math.floor(Math.random() * 2 ** 31);
    tug.current = { windows: tugWindows(seed.current), hit: new Set(), miss: 0 };
    clockT.current = 0;
    setView({ t: 0, glow: false });
    setPhase("aim");
  };

  const press = () => {
    const t = clockT.current;
    if (phase === "aim") {
      aim.current = aimQuality(aimScale(t));
      haptic(aim.current > 0.8 ? [20, 30, 20] : 15);
      clockT.current = 0;
      setPhase("tug");
    } else if (phase === "tug") {
      const k = tug.current.windows.findIndex(([a, b]) => t >= a && t <= b);
      if (k >= 0) { tug.current.hit.add(k); haptic(25); } else { tug.current.miss += 1; haptic(8); }
    }
  };

  const decide = (choice: "store" | "sell") => {
    const p = imugiPending(st, who);
    if (!p || busy) return;
    const name = catchName(p);
    void act((s) => imugiDecide(s, who, choice, Math.random(), now(), today, { who, couple }), true).then((r) => {
      if (!r) return;
      if (!r.ok) { setNote(r.reason); return; }
      haptic(r.outcome === "stored" ? [40, 60, 40, 60, 90] : 20);
      setOutcome({ kind: r.outcome, coins: r.coins, name, bond: imugiBond(r.state, p.family) });
      setPhase("done");
    });
  };

  const t = view.t;
  const glowing = phase === "tug" && view.glow;
  const shown = pend;

  return createPortal(
    <div className="imugi-pond" role="dialog" aria-modal="true" aria-label={IMUGI_SPOT_NAME}
      style={{ backgroundImage: `linear-gradient(180deg, rgba(6, 20, 22, .68) 0%, rgba(10, 32, 32, .36) 44%, rgba(5, 16, 18, .78) 100%), url(${asset("/fishing/spot_yongyeon.webp")})` }}>
      <header className="imugi-head">
        <div><strong>{IMUGI_SPOT_NAME}</strong><small>{IMUGI_PLACE} · 오늘 {left}/{IMUGI_DAILY}번</small></div>
        <CloseButton onClose={close} />
      </header>

      {!unlocked ? (
        <div className="imugi-card">
          <b>잠긴 못</b>
          <p>낚시터의 주인을 모두 토벌하면 안개가 걷혀요</p>
          <p className="imugi-count">토벌한 주인 {imugiBossesCaught(st)}/{BOSSES.length}</p>
        </div>
      ) : phase === "start" ? (
        <div className="imugi-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="imugi-charm" src={asset("/fishing/charm_imugi.webp")} alt="" width={84} height={84} draggable={false} decoding="async" />
          <b>안개 낀 못</b>
          <p>부적을 던져 물결을 맞추고, 안개 속 비늘이 빛날 때 당겨요</p>
          <small>하루 {IMUGI_DAILY}번 · 수조에 담기는 건 아주 드물어요 — 놓칠 때마다 인연이 쌓여 {IMUGI_BOND}번이면 반드시 담겨요</small>
          {note && <p className="imugi-note" role="alert">{note}</p>}
          <button type="button" className="tap imugi-btn" disabled={busy || left <= 0} onClick={begin}>{left > 0 ? "부적 던지기" : "오늘은 다 던졌어요"}</button>
        </div>
      ) : phase === "aim" || phase === "tug" ? (
        <div className={`imugi-stage is-${phase} ${glowing ? "is-glow" : ""}`} onPointerDown={(e) => { e.preventDefault(); press(); }}
          role="button" tabIndex={0} aria-label={phase === "aim" ? "물결이 부적 테와 겹칠 때 누르기" : "비늘이 빛날 때 당기기"}
          onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); press(); } }}>
          <i className="imugi-fog" aria-hidden />
          {phase === "aim" ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="imugi-charm is-aim" src={asset("/fishing/charm_imugi.webp")} alt="" width={72} height={72} draggable={false} aria-hidden />
              <i className="imugi-target" style={{ scale: String(AIM_TARGET) }} aria-hidden />
              <i className="imugi-ripple" style={{ scale: String(reduced ? Math.round(aimScale(t) * 10) / 10 : aimScale(t)) }} aria-hidden />
              <p className="imugi-hint">물결이 부적 테와 겹칠 때 누르세요</p>
            </>
          ) : (
            <>
              <i className="imugi-scale" aria-hidden />
              <i className="imugi-timer" aria-hidden><b style={{ width: `${Math.max(0, 1 - t / TUG_DUR) * 100}%` }} /></i>
              <p className="imugi-hint" aria-live="polite">{glowing ? "지금 당겨요!" : "안개 속에 숨었어요 — 기다려요"}</p>
            </>
          )}
        </div>
      ) : phase === "saving" ? (
        <div className="imugi-card"><b>끌어올리는 중…</b></div>
      ) : phase === "decide" && shown ? (
        <Decide c={shown} st={st} busy={busy} note={note} onStore={() => decide("store")} onSell={() => decide("sell")} />
      ) : phase === "done" && outcome ? (
        <div className="imugi-card">
          <b>{outcome.kind === "stored" ? `${outcome.name}이(가) 수조에 담겼어요!` : outcome.kind === "slipped" ? "안개 속으로 빠져나갔어요" : `${outcome.name}을(를) 보내 줬어요`}</b>
          {outcome.kind === "slipped" && <p>인연 {outcome.bond}/{IMUGI_BOND}{outcome.bond >= IMUGI_BOND ? " — 다음엔 반드시 담겨요" : ""}</p>}
          {outcome.kind === "sold" && <p>+{outcome.coins.toLocaleString()} 하트</p>}
          <button type="button" className="tap imugi-btn" onClick={() => { setPhase("start"); setOutcome(null); }}>{imugiLeft(st, who, today) > 0 ? "다시 던지기" : "확인"}</button>
        </div>
      ) : (
        <div className="imugi-card"><button type="button" className="tap imugi-btn" onClick={() => setPhase("start")}>돌아가기</button></div>
      )}
    </div>,
    document.body,
  );
}

function Decide({ c, st, busy, note, onStore, onSell }: { c: FishCatch; st: IslandState; busy: boolean; note: string | null; onStore: () => void; onSell: () => void }) {
  const chance = imugiChance(st, c.family);
  const bond = imugiBond(st, c.family);
  return (
    <div className="imugi-card imugi-catch">
      <span className="imugi-art"><FishArt artKey={catchArt(c)} sync /></span>
      <b>{catchName(c)}</b>
      <p>{c.grade}{c.cm ? ` · ${c.cm.toLocaleString()}cm` : ""}</p>
      <small>인연 {bond}/{IMUGI_BOND} · 담길 확률 {chance >= 1 ? "100%" : `${Math.round(chance * 100)}%`}</small>
      {note && <p className="imugi-note" role="alert">{note}</p>}
      <div className="imugi-row">
        <button type="button" className="tap imugi-btn" disabled={busy} onClick={onStore}>수조에 담아 보기</button>
        <button type="button" className="tap imugi-btn is-soft" disabled={busy} onClick={onSell}>보내 주기(하트)</button>
      </div>
    </div>
  );
}

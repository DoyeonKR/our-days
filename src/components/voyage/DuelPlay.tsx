"use client";

/* 대결 놀이 화면(2026-12-29) — 뛰는 물고기를 눌러 건지기 · 문어 던지고 막기 · 먹물 문질러 닦기. 때와 규칙은 lib/duelplay, 그림은 voyage3d/duelstage.
 * 릴을 감던 손을 빼앗지 않는다 — 단추 하나는 오른쪽 아래(다른 손 엄지 자리)에 두고, 먹물 판은 누르기를 안 막으며(다이얼을 돌려도 같이 닦인다),
 * 물고기 · 문어를 눌러 잡는 자리에서도 물 화면(.voy-stage)을 누른 손가락만 본다. 단추 · 릴 위의 손가락은 그대로 그것들에게 간다. */
import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/base";
import { BLOCK_FROM_S, BLOCK_TO_S, inkLeft, leapAt, nearLeap, shoalAt, TOSS_S } from "@/lib/duelplay";
import { paintInk } from "@/lib/inkblot";
import { fmtCm } from "@/lib/fishingworld";
import { haptic } from "@/lib/haptic";
import { seaNow } from "@/lib/searoom";
import type { SeaDuelApi } from "@/lib/useSeaDuel";

type View = { shoal: "" | "soon" | "on"; last: boolean; threat: "none" | "early" | "now" | "late"; can: boolean; octo: number; ink: boolean; /** 릴을 돌리는 중(다이얼이 떠 있다) */ reel: boolean };
const REST: View = { shoal: "", last: false, threat: "none", can: false, octo: 0, ink: false, reel: false };
/** 문지르는 손가락 굵기(반지름 px) · 이만큼 닦으면 다 닦은 것 */
const WIPE_R = 46, WIPED = 0.5, COLS = 10, ROWS = 16;

export default function DuelPlay({ api, counting }: { api: SeaDuelApi; /** 시작을 세는 중 — 무엇을 하는지 한 줄씩 */ counting: boolean }) {
  const { duel } = api, on = duel.play.on;
  const [v, setV] = useState<View>(REST), [note, setNote] = useState<{ k: number; text: string; tone: "" | "good" | "bad" | "gold" } | null>(null);
  const root = useRef<HTMLDivElement | null>(null), ink = useRef<HTMLCanvasElement | null>(null), ring = useRef<HTMLElement | null>(null), dial = useRef<HTMLElement | null>(null), live = useRef(api), noteK = useRef(0);
  useEffect(() => { live.current = api; });
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote((n) => (n?.k === note.k ? null : n)), 1250); return () => window.clearTimeout(t); }, [note]);

  useEffect(() => {
    if (!on) return;
    const tell = (text: string, tone: "" | "good" | "bad" | "gold" = "") => setNote({ k: ++noteK.current, text, tone });
    const cells = new Uint8Array(COLS * ROWS); let raf = 0, sig = "", drawn = 0, hitSaid = 0, warned = 0, nowSaid = 0, soonSaid = -1, foeHit = 0, blocked = 0, reelId = -1; const spot = { x: 0, y: 0, r: 1 };
    /* 먹물은 릴 위에 떨어진다 — 사람을 덮던 1차판은 릴과 장력 막대가 다 보여 방해가 안 됐다. 다이얼 자리(voy-duel-dial)를 재서, 세로면 아래 막대까지 · 가로면 왼쪽 막대까지 걸치게 치우친다 */
    const aim = (h: DOMRect) => { const d = dial.current?.getBoundingClientRect(); if (!d || d.width < 40) return; const wide = h.width > h.height * 0.75; spot.x = d.left - h.left + d.width * (wide ? 0.2 : 0.5); spot.y = d.top - h.top + d.height * (wide ? 0.45 : 0.72); spot.r = d.width * 0.85; };
    const half = () => root.current?.getBoundingClientRect() ?? null;
    const step = () => {
      raf = requestAnimationFrame(step); const p = duel.play, T = duel.clock(seaNow()), h = half(); if (T < 0 || !h || h.width < 40) return;
      const sh = shoalAt(p.list, T), th = p.threat(T), mineInk = inkLeft(p.inn, T), foeInk = inkLeft(p.out, T);
      const next: View = { shoal: sh?.k ?? "", last: !!sh?.last, threat: th, can: p.canToss(T), octo: p.octo, ink: mineInk > 0, reel: mineInk > 0 && !!root.current?.closest(".voy-shell")?.querySelector(".voy-reel") };
      const s = JSON.stringify(next); if (s !== sig) { sig = s; setV(next); }
      if (sh?.k === "soon" && soonSaid !== sh.shoal) { soonSaid = sh.shoal; haptic([16, 60, 16]); }
      const inn = p.inn, out = p.out;
      if (inn && th !== "none") { if (warned !== inn.n) { warned = inn.n; haptic([30, 40, 30]); } if (th === "now" && nowSaid !== inn.n) { nowSaid = inn.n; haptic(45); }
        if (ring.current) { const age = T - inn.at; ring.current.style.setProperty("--k", Math.max(0, Math.min(1, age / BLOCK_FROM_S)).toFixed(3)); ring.current.style.opacity = age > BLOCK_TO_S ? "0" : "1"; } }
      if (ink.current) { if (mineInk > 0 && inn && drawn !== inn.n) { drawn = inn.n; cells.fill(0); aim(h); paintInk(ink.current, inn.n * 7 + 3, h, spot); } ink.current.style.opacity = String(Math.min(1, mineInk * 1.8)); }
      if (mineInk > 0 && inn && hitSaid !== inn.n) { hitSaid = inn.n; haptic([90, 40, 60]); }
      if (foeInk > 0 && out && T > out.at + TOSS_S + 0.35 && foeHit !== out.n) { /* 막았다는 말이 늦게 올 수 있어 잠깐 기다렸다 말한다 — '명중' 뒤에 '막았어요'로 뒤집혔다 */ foeHit = out.n; haptic([20, 30, 60]); tell("명중! 상대 화면에 먹물이 묻었어요", "good"); }
      if (out && out.block !== null && blocked !== out.n) { blocked = out.n; tell(out.dud ? "문어가 빗나갔어요" : "상대가 문어를 막았어요", "bad"); }
    };
    raf = requestAnimationFrame(step);

    /* 눌러서 건지기 · 막기 — 장면보다 먼저 듣는다. 뛰는 동안 물 위를 누른 손가락은 낚싯대로 보내지 않는다(기다리던 찌를 너무 일찍 챘다). 입질 중엔 둘 다 — 챔질을 빼앗지 않는다 */
    const down = (e: PointerEvent) => {
      if (reelId < 0 && (e.target as Element | null)?.closest?.(".voy-reel")) reelId = e.pointerId; // 릴을 잡은 첫 손가락(ReelDial 과 같은 규칙)
      const t = e.target as Element | null, h = half(); if (!h || !t || !t.closest(".voy-stage")) return; // 물 화면을 누른 손가락만 — 릴 · 단추 · 카드는 그 밖에 있다(뺄 것을 적어 두던 1차판은 릴을 빠뜨려, 물고기가 뛰는 동안 릴을 다시 잡으면 안 잡혔다)
      const x = e.clientX - h.left, y = e.clientY - h.top; if (x < 0 || x > h.width || y < 0 || y > h.height) return;
      const p = duel.play, T = duel.clock(seaNow()); if (T < 0) return; const bite = !!t.closest(".voy-shell")?.querySelector(".voy-hint.is-bite");
      const th = p.threat(T), l = nearLeap(p.list, p.mine, T, x, y, h.width, h.height);
      if (l) { const got = live.current.net(l.j); if (got) { haptic(got.gold ? [30, 30, 90] : [18, 24, 34]); tell(`${got.gold ? "금빛 " : ""}건졌어요 +${fmtCm(got.cm)}`, got.gold ? "gold" : "good"); } if (!bite) e.stopPropagation(); return; }
      if (th === "now") guard(); // 너무 이른 헛손질은 막기 단추로만 — 물고기를 누르다 빗나간 손가락을 벌하지 않는다
      if (th === "now" || th === "early") { if (!bite) e.stopPropagation(); return; }
      if (!bite && p.list.some((q) => leapAt(q, T))) e.stopPropagation();
    };
    const guard = () => { const r = live.current.block(); if (r === "ok") { haptic([20, 20, 60]); tell("막았어요! 문어는 내 거예요", "good"); } else if (r === "miss") haptic(14); };
    /* 문지르기 — 손가락이 지나간 자리가 닦인다. 릴을 감는 손가락으로는 안 닦인다(한 바퀴면 다 닦여 먹물이 있으나 마나였다) — 다른 손가락으로 닦거나 5초를 버틴다. 릴은 그대로 돌아간다 */
    const last = new Map<number, [number, number]>();
    const wipe = (e: PointerEvent) => {
      const c = ink.current, h = half(), p = duel.play, T = duel.clock(seaNow()); if (!c || !h || T < 0 || inkLeft(p.inn, T) <= 0 || e.pointerId === reelId || (e.pointerType === "mouse" && e.buttons === 0)) { last.delete(e.pointerId); return; }
      const g = c.getContext("2d"); if (!g) return; const x = e.clientX - h.left, y = e.clientY - h.top, was = last.get(e.pointerId) ?? [x, y]; last.set(e.pointerId, [x, y]);
      g.globalCompositeOperation = "destination-out"; g.lineCap = "round"; g.lineWidth = WIPE_R * 2; g.strokeStyle = "#000"; g.beginPath(); g.moveTo(was[0], was[1]); g.lineTo(x + 0.01, y); g.stroke();
      // 얼룩이 있는 가운데 칸만 센다
      const d = Math.hypot(x - was[0], y - was[1]), n = Math.max(1, Math.ceil(d / 14)); let done = 0, all = 0;
      for (let k = 0; k <= n; k++) { const px = was[0] + ((x - was[0]) * k) / n, py = was[1] + ((y - was[1]) * k) / n; for (let i = 0; i < cells.length; i++) { const cx = ((i % COLS) + 0.5) / COLS * h.width, cy = (Math.floor(i / COLS) + 0.5) / ROWS * h.height; if (Math.hypot(cx - px, cy - py) < WIPE_R) cells[i] = 1; } }
      for (let i = 0; i < cells.length; i++) { const cx = ((i % COLS) + 0.5) / COLS * h.width, cy = (Math.floor(i / COLS) + 0.5) / ROWS * h.height; if (Math.hypot(cx - spot.x, cy - spot.y) > spot.r) continue; all++; done += cells[i]; }
      if (all > 0 && done / all >= WIPED) { live.current.wiped(); haptic(22); tell("먹물을 닦았어요", "good"); }
    };
    const up = (e: PointerEvent) => { last.delete(e.pointerId); if (e.pointerId === reelId) reelId = -1; };
    window.addEventListener("pointerdown", down, true); window.addEventListener("pointermove", wipe, { capture: true, passive: true }); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointermove", wipe, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true); };
  }, [on, duel]);

  if (!on) return null;
  if (counting) return <div className="voy-duel-how" role="note"><span><b>물고기가 뛰면</b> 눌러서 건져요</span><span><b>문어</b>는 던지고, 날아오면 막아요</span></div>;
  const threat = v.threat === "early" || v.threat === "now";
  const press = () => {
    if (threat) { const r = api.block(); if (r === "ok") { haptic([20, 20, 60]); setNote({ k: ++noteK.current, text: "막았어요! 문어는 내 거예요", tone: "good" }); } else if (r === "miss") haptic(14); return; }
    if (api.toss()) haptic([20, 30, 40]); else haptic(8);
  };
  const line = v.threat === "now" ? "지금! 눌러서 막아요" : v.threat === "early" ? "문어가 날아와요 — 아직" : v.ink ? (v.reel ? "릴에 먹물이! 다른 손가락으로 문질러요" : "먹물이다! 문질러 닦아요") : note ? note.text : v.shoal === "on" ? "뛴다! 눌러서 건져요" : v.shoal === "soon" ? (v.last ? "마지막 떼가 와요 — 금빛을 노려요" : "곧 물고기 떼가 뛰어요") : "";
  const tone = threat ? "is-bad" : v.ink ? "is-ink" : note ? `is-${note.tone || "soon"}` : v.shoal === "on" ? "is-gold" : "is-soon";
  return <>
    <div ref={root} className="voy-duel-inkbox" aria-hidden><i ref={dial} className="voy-duel-dial" /><canvas ref={ink} className={v.ink ? "is-hit" : ""} hidden={!v.ink} /></div>
    {line && <p className={`voy-duel-line ${tone}`} key={line} role="status">{line}</p>}
    <button type="button" className={`voy-duel-act ${threat ? "is-block" : ""} ${v.threat === "now" ? "is-now" : ""} ${!threat && !v.can ? "is-off" : ""}`} onPointerDown={(e) => { e.stopPropagation(); press(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); } }} aria-label={threat ? "날아오는 문어 막기" : `문어 던지기, ${v.octo}마리`}>
      {threat ? <><i ref={ring} className="voy-duel-ring" aria-hidden /><strong>막기</strong></> : <>
        {/* eslint-disable-next-line @next/next/no-img-element -- 정적 배포(이미지 최적화 없음)의 작은 카드 그림 */}
        <img src={asset("/aqua/fish/sm/octopus.webp")} alt="" width={52} height={52} draggable={false} /><b>{v.octo}</b><small>{v.octo > 0 ? "문어 던지기" : "낚으면 +1"}</small></>}
    </button>
  </>;
}

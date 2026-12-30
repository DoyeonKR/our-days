"use client";

/* 대결 놀이 화면(2026-12-29) — 뛰는 물고기를 눌러 건지기 · 던지고 막기 · 먹물 닦기 · 릴에 붙은 것 떼기(2026-12-29 게 · 장어 · 가시복 — lib/duelcritter). 때와 규칙은 lib/duelplay, 그림은 voyage3d/duelstage.
 * 막기는 튕겨 쳐내기다(lib/duelguard) — 날아오다 휘는 쪽으로 단추를 튕긴다. 기회는 한 번, 단추에서 시작한 손가락만 본다(먹물을 닦거나 물고기를 누르던 손가락이 기회를 쓰지 않게). 옛 앱과 붙으면 전처럼 누른다.
 * 릴을 감던 손을 빼앗지 않는다 — 단추 하나는 오른쪽 아래(다른 손 엄지 자리)에 두고, 먹물 판은 누르기를 안 막으며(다이얼을 돌려도 같이 닦인다),
 * 물고기 · 문어를 눌러 잡는 자리에서도 물 화면(.voy-stage)을 누른 손가락만 본다. 단추 · 릴 위의 손가락은 그대로 그것들에게 간다. */
import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/base";
import { Flicks, type Dir, type Swat } from "@/lib/duelguard";
import { ReelCritter, Sense, type Sheets } from "@/lib/duelcritter";
import { BLOCK_FROM_S, BLOCK_TO_S, clingAt, inkLeft, leapAt, nearLeap, PUFF_POKES, shoalAt, TOSS_S, type Kind } from "@/lib/duelplay";
import { paintInk } from "@/lib/inkblot";
import { fmtCm } from "@/lib/fishingworld";
import { haptic } from "@/lib/haptic";
import { seaNow } from "@/lib/searoom";
import type { SeaDuelApi } from "@/lib/useSeaDuel";

type View = { shoal: "" | "soon" | "on"; last: boolean; threat: "none" | "early" | "now" | "late"; can: boolean; octo: number; /** 다음에 던질 것 · 날아오는 것 · 지금 내 릴에 붙은 것 */ next: Kind; inn: Kind; on: Kind | ""; /** 가시복을 더 눌러야 하는 횟수 */ left: number; /** 릴을 돌리는 중(다이얼이 떠 있다) */ reel: boolean; /** 상대가 지금 릴을 감는다 — 던지기 좋은 때 */ ripe: boolean; /** 튕기는 판 — 단추에 뜨는 화살표 · 게의 몇 번째 · 금빛 때 · 이미 헛쳤다 */ arrows: readonly Dir[]; step: number; best: boolean; missed: boolean };
const REST: View = { shoal: "", last: false, threat: "none", can: false, octo: 0, next: "ink", inn: "ink", on: "", left: PUFF_POKES, reel: false, ripe: false, arrows: [], step: 0, best: false, missed: false };
/** 던지는 것마다 — 부르는 이름 · 조사 붙인 이름 · 맞혔을 때 · 내 릴에 붙었을 때(릴을 돌리는 중) · 떼었을 때 */
const TOSSED: Readonly<Record<Kind, { name: string; hit: string; how: string; off: string }>> = {
  ink: { name: "문어", hit: "명중! 상대 화면에 먹물이 묻었어요", how: "릴에 먹물이! 다른 손가락으로 문질러요", off: "먹물을 닦았어요" },
  crab: { name: "게", hit: "명중! 게가 상대 릴을 물었어요", how: "게가 릴을 물었어요! 잡아서 끌어내요", off: "게를 떼어 냈어요" },
  eel: { name: "장어", hit: "명중! 장어가 상대 릴을 감았어요", how: "장어가 감겼어요! 거꾸로 돌려야 감겨요", off: "장어를 풀었어요" },
  puff: { name: "복어", hit: "명중! 상대 릴에서 복어가 부풀어요", how: "복어가 부풀어요! 터지기 전에 콕콕 눌러요", off: "복어가 바람이 빠져 날아가요" },
};
/** 받침에 맞는 조사 — 문어는 · 복어는 / 게는 */
const withTopic = (k: Kind) => `${TOSSED[k].name}는`;
/** 쳐내기 — 화살표가 뜬 뒤의 한 줄(이름 · 조사 없이) */
const WAY: Readonly<Record<Dir, string>> = { left: "왼쪽", up: "위", right: "오른쪽", down: "아래" };
/** 조사까지 — 왼쪽으로 · 위로 */
const toWay = (d: Dir) => `${WAY[d]}${d === "left" || d === "right" ? "으로" : "로"}`;
const guardLine = (k: Kind, arrows: readonly Dir[], step: number, best: boolean) => k === "eel" ? "화살표 반대로 튕겨요!" : k === "crab" ? (step === 0 ? `${WAY[arrows[0]]} → ${WAY[arrows[1]]}! 이어서 튕겨요` : `한 번 더! ${toWay(arrows[1])}`) : k === "puff" ? (best ? `지금! ${toWay(arrows[0])}` : `금빛 칸에서 ${toWay(arrows[0])}!`) : `${toWay(arrows[0])} 튕겨요!`;
const FAIL: Readonly<Partial<Record<Swat, string>>> = { early: "너무 일렀어요!", wrong: "그쪽이 아니에요!", late: "늦었어요!" };
/** 화살표 — 위를 보는 그림 하나를 돌려 쓴다 */
const TURN: Readonly<Record<Dir, number>> = { up: 0, right: 90, down: 180, left: 270 };
/** 막은 직후 · 헛친 직후의 다급한 손가락이 던지기가 되지 않게 단추를 쉬게 하는 시간(ms) */
const CALM_MS = 450, HIT_CALM_MS = 800;
/** 문지르는 손가락 굵기(반지름 px) · 이만큼 닦으면 다 닦은 것 */
const WIPE_R = 46, WIPED = 0.5, COLS = 10, ROWS = 16;

export default function DuelPlay({ api, counting }: { api: SeaDuelApi; /** 시작을 세는 중 — 무엇을 하는지 한 줄씩 */ counting: boolean }) {
  const { duel } = api, on = duel.play.on;
  const [v, setV] = useState<View>(REST), [note, setNote] = useState<{ k: number; text: string; tone: "" | "good" | "bad" | "gold" | "soon" } | null>(null);
  const root = useRef<HTMLDivElement | null>(null), ink = useRef<HTMLCanvasElement | null>(null), pen = useRef<HTMLCanvasElement | null>(null), ring = useRef<HTMLElement | null>(null), flicks = useRef(new Flicks()), calm = useRef(0), dial = useRef<HTMLElement | null>(null), live = useRef(api), noteK = useRef(0);
  useEffect(() => { live.current = api; });
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote((n) => (n?.k === note.k ? null : n)), 1250); return () => window.clearTimeout(t); }, [note]);

  useEffect(() => {
    if (!on) return;
    const tell = (text: string, tone: "" | "good" | "bad" | "gold" | "soon" = "") => setNote({ k: ++noteK.current, text, tone });
    const cells = new Uint8Array(COLS * ROWS); let raf = 0, sig = "", drawn = 0, hitSaid = 0, warned = 0, nowSaid = 0, landed = 0, soonSaid = -1, foeHit = 0, blocked = 0, burst = 0, foeBurst = 0, reelId = -1, reelEl: Element | null = null, before = 0, wet = false; const spot = { x: 0, y: 0, r: 1 };
    const crit = new ReelCritter(window.matchMedia("(prefers-reduced-motion: reduce)").matches), sense = new Sense(), sheets: Sheets = {};
    /** 릴에 붙는 것들의 그림 — 둘 다 넷을 안다고 약속된 뒤에 받는다. 약속은 판이 열리고 나서 닿을 수 있어 매 프레임 본다(처음 한 번만 보면 늦게 약속된 판에서 그림이 끝내 안 왔다) */
    let asked = false; const fetchSheets = () => { if (asked || !duel.play.kinds) return; asked = true; for (const k of ["crab", "eel", "puff"] as const) { const im = new Image(); im.onload = () => { sheets[k] = im; }; im.src = asset(`/aqua/duel/${k}.webp`); } };
    /** 릴에 붙은 것을 그린다 — 붙어 있을 때만. 자리는 다이얼(voy-duel-dial) 한가운데 */
    const paint = (T: number, h: DOMRect, now: number) => {
      const o = duel.play.onMe(T), c = clingAt(o, T), show = !!c && c.kind !== "ink", dt = Math.min(0.05, Math.max(0, (now - before) / 1000)); before = now; const cv = pen.current; if (!cv) return;
      if (!show) { crit.step(null, 0, null, 0, dt); if (wet) { wet = false; cv.width = cv.height = 0; } return; }
      const dr = dial.current?.getBoundingClientRect(); if (dr && dr.width > 40) crit.place(dr.left - h.left + dr.width / 2, dr.top - h.top + dr.height / 2, dr.width);
      crit.step(c, o?.n ?? 0, duel.play.eelNow(T), sense.now, dt); const k = Math.min(2, window.devicePixelRatio || 1), w = Math.round(h.width * k), hh = Math.round(h.height * k); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } const g = cv.getContext("2d"); if (!g) return; wet = true; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh); g.setTransform(k, 0, 0, k, 0, 0); crit.draw(g, sheets);
    };
    const off = () => { const k = duel.play.onMe(duel.clock(seaNow()))?.kind ?? "ink"; if (live.current.wiped()) { haptic([18, 24, 40]); tell(TOSSED[k].off, "good"); } };
    /* 먹물은 릴 위에 떨어진다 — 사람을 덮던 1차판은 릴과 장력 막대가 다 보여 방해가 안 됐다. 다이얼 자리(voy-duel-dial)를 재서, 세로면 아래 막대까지 · 가로면 왼쪽 막대까지 걸치게 치우친다 */
    const aim = (h: DOMRect) => { const d = dial.current?.getBoundingClientRect(); if (!d || d.width < 40) return; const wide = h.width > h.height * 0.75; spot.x = d.left - h.left + d.width * (wide ? 0.2 : 0.5); spot.y = d.top - h.top + d.height * (wide ? 0.45 : 0.72); spot.r = d.width * 0.85; };
    const half = () => root.current?.getBoundingClientRect() ?? null;
    const step = (ms = 0) => {
      raf = requestAnimationFrame(step); fetchSheets(); const p = duel.play, T = duel.clock(seaNow()), h = half(); if (T < 0 || !h || h.width < 40) return;
      const sh = shoalAt(p.list, T), th = p.threat(T), me = p.onMe(T), foe = p.onThem(T), mineInk = inkLeft(me, T), on = clingAt(me, T), them = clingAt(foe, T), at: Kind | "" = mineInk > 0 ? "ink" : on && on.off === null && on.kind !== "ink" ? on.kind : ""; paint(T, h, ms);
      const next: View = { shoal: sh?.k ?? "", last: !!sh?.last, threat: th, can: p.canToss(T), octo: p.octo, next: p.bag[0] ?? "ink", inn: p.inn?.kind ?? "ink", on: at, left: PUFF_POKES - crit.pokes, ripe: p.octo > 0 && duel.theirMotion.phase === "fight" && !them, reel: at !== "" && !!root.current?.closest(".voy-shell")?.querySelector(".voy-reel"), ...(p.inn?.guard && th !== "none" ? { arrows: th === "early" ? [] : p.inn.guard.arrows, step: p.stepOf(p.inn), best: th === "now" && T - p.inn.at >= p.inn.guard.best[0] && T - p.inn.at <= p.inn.guard.best[1], missed: !!p.inn.miss } : { arrows: [], step: 0, best: false, missed: false }) };
      const s = JSON.stringify(next); if (s !== sig) { sig = s; setV(next); }
      if (sh?.k === "soon" && soonSaid !== sh.shoal) { soonSaid = sh.shoal; haptic([16, 60, 16]); }
      const inn = p.inn, out = p.out;
      if (inn?.guard && inn.block === null && !inn.dud && T - inn.at >= TOSS_S && T - inn.at < TOSS_S + 0.5 && landed !== inn.n) { landed = inn.n; calm.current = performance.now() + HIT_CALM_MS; } /* 못 막고 맞았다 — 막으려고 계속 누르던 손가락이 내 것을 던져 버리지 않게 */
      if (inn && th !== "none") { if (warned !== inn.n) { warned = inn.n; haptic([30, 40, 30]); } if (th === "now" && !inn.guard && nowSaid !== inn.n) { nowSaid = inn.n; haptic(45); } /* 튕기는 판에서는 떨림으로 때를 알려 주지 않는다 — 안 보고 막혔다 */
        if (ring.current) { const age = T - inn.at, g = inn.guard; ring.current.style.setProperty("--k", Math.max(0, Math.min(1, age / (g ? TOSS_S : BLOCK_FROM_S))).toFixed(3)); if (g) { ring.current.style.setProperty("--a", (g.best[0] / TOSS_S).toFixed(3)); ring.current.style.setProperty("--b", (g.best[1] / TOSS_S).toFixed(3)); } ring.current.style.opacity = age > (g ? g.to : BLOCK_TO_S) ? "0" : "1"; } }
      if (ink.current) { if (mineInk > 0 && me && drawn !== me.n) { drawn = me.n; cells.fill(0); aim(h); paintInk(ink.current, me.n * 7 + 3, h, spot); } ink.current.style.opacity = String(Math.min(1, mineInk * 1.8)); }
      if (at !== "" && me && hitSaid !== me.n) { hitSaid = me.n; haptic([90, 40, 60]); }
      if (on?.kind === "puff" && on.off !== null && !on.wiped && me && burst !== me.n) { burst = me.n; haptic([120, 30, 90]); tell("푸확! 줄이 풀려 나가요", "bad"); }
      if (them?.kind === "puff" && them.off !== null && them.off > 0.35 && !them.wiped && foe && foeBurst !== foe.n) { foeBurst = foe.n; haptic([20, 30, 60]); tell("복어가 터졌어요! 상대 줄이 풀려요", "good"); }
      if (them && them.off === null && foe && T > foe.at + TOSS_S + 0.35 && foeHit !== foe.n) { /* 막았다는 말이 늦게 올 수 있어 잠깐 기다렸다 말한다 — '명중' 뒤에 '막았어요'로 뒤집혔다 */ foeHit = foe.n; haptic([20, 30, 60]); tell(TOSSED[them.kind].hit, "good"); }
      if (out && out.block !== null && blocked !== out.n) { blocked = out.n; const w = TOSSED[out.kind ?? "ink"].name; tell(out.dud ? `${w}가 빗나갔어요` : out.away ? `상대가 ${w}를 쳐냈어요` : `상대가 ${w}를 ${out.guard ? "받아 냈어요" : "막았어요"}`, "bad"); }
    };
    raf = requestAnimationFrame(step);

    /* 눌러서 건지기 · 막기 — 장면보다 먼저 듣는다. 뛰는 동안 물 위를 누른 손가락은 낚싯대로 보내지 않는다(기다리던 찌를 너무 일찍 챘다). 입질 중엔 둘 다 — 챔질을 빼앗지 않는다 */
    const down = (e: PointerEvent) => {
      if (reelId < 0 && (e.target as Element | null)?.closest?.(".voy-reel")) { reelId = e.pointerId; reelEl = (e.target as Element).closest(".voy-reel"); sense.reset(); } // 릴을 잡은 첫 손가락(ReelDial 과 같은 규칙)
      if (touch(e)) return;
      const t = e.target as Element | null, h = half(); if (!h || !t || !t.closest(".voy-stage")) return; // 물 화면을 누른 손가락만 — 릴 · 단추 · 카드는 그 밖에 있다(뺄 것을 적어 두던 1차판은 릴을 빠뜨려, 물고기가 뛰는 동안 릴을 다시 잡으면 안 잡혔다)
      const x = e.clientX - h.left, y = e.clientY - h.top; if (x < 0 || x > h.width || y < 0 || y > h.height) return;
      const p = duel.play, T = duel.clock(seaNow()); if (T < 0) return; const bite = !!t.closest(".voy-shell")?.querySelector(".voy-hint.is-bite");
      const th = p.threat(T), l = nearLeap(p.list, p.mine, T, x, y, h.width, h.height);
      if (l) { const got = live.current.net(l.j); if (got) { haptic(got.gold ? [30, 30, 90] : [18, 24, 34]); tell(`${got.gold ? "금빛 " : ""}건졌어요 +${fmtCm(got.cm)}`, got.gold ? "gold" : "good"); } if (!bite) e.stopPropagation(); return; }
      if (th === "now" && !p.inn?.guard) guard(); // 너무 이른 헛손질은 막기 단추로만 — 물고기를 누르다 빗나간 손가락을 벌하지 않는다
      if (th === "now" || th === "early") { if (!bite) e.stopPropagation(); return; }
      if (!bite && p.list.some((q) => leapAt(q, T))) e.stopPropagation();
    };
    /** 릴에 붙은 게 · 가시복을 눌렀나 — 릴 위를 누른 손가락은 릴에도 그대로 간다(감기가 안 끊긴다) */
    const touch = (e: PointerEvent) => {
      const h = half(), t = e.target as Element | null; if (!h || !t || t.closest("button")) return false; const r = crit.press(e.pointerId, e.clientX - h.left, e.clientY - h.top); if (r === "none") return false;
      if (r === "clear") off(); else haptic(r === "poke" ? 26 : 14); if (t.closest(".voy-stage") && !t.closest(".voy-shell")?.querySelector(".voy-hint.is-bite")) e.stopPropagation(); return true;
    };
    const drag = (e: PointerEvent) => {
      const h = half(); if (h && crit.move(e.pointerId, e.clientX - h.left, e.clientY - h.top)) off();
      if (e.pointerId !== reelId || !reelEl) return; const b = reelEl.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; if (Math.hypot(x, y) > b.width * 0.08) live.current.feel(sense.feel(Math.atan2(y, x)));
    };
    const guard = () => { const k = duel.play.inn?.kind ?? "ink", r = live.current.block(); if (r === "ok") { haptic([20, 20, 60]); tell(`막았어요! ${withTopic(k)} 내 거예요`, "good"); } else if (r === "miss") haptic(14); };
    /* 튕겨 쳐내기 — 단추를 누른 손가락이 어디로 가는지 창에서 본다(단추 밖으로 나가도 이어진다) */
    const swat = (dir: Dir) => {
      const k = duel.play.inn?.kind ?? "ink", r = live.current.flick(dir); if (r === "wait") return; if (r === "next") { haptic(22); return; } calm.current = performance.now() + CALM_MS;
      if (r === "caught") { haptic([24, 20, 24, 20, 90]); tell(`받아 냈어요! ${withTopic(k)} 내 거예요`, "gold"); } else if (r === "away") { haptic([20, 20, 50]); tell(`${TOSSED[k].name}를 쳐냈어요!`, "good"); } else { haptic(12); tell(FAIL[r] ?? "", "bad"); }
    };
    const slide = (e: PointerEvent) => { const f = flicks.current; if (!f.has(e.pointerId)) return; for (const q of e.getCoalescedEvents?.() ?? [e]) { const dir = f.move(e.pointerId, q.clientX, q.clientY, q.timeStamp); if (dir) swat(dir); } };
    const KEYS: Readonly<Record<string, Dir>> = { ArrowLeft: "left", ArrowUp: "up", ArrowRight: "right", ArrowDown: "down" };
    const key = (e: KeyboardEvent) => { const dir = KEYS[e.key]; if (!dir || !duel.play.inn?.guard || duel.play.threat(duel.clock(seaNow())) === "none") return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) swat(dir); };
    /* 문지르기 — 손가락이 지나간 자리가 닦인다. 릴을 감는 손가락으로는 안 닦인다(한 바퀴면 다 닦여 먹물이 있으나 마나였다) — 다른 손가락으로 닦거나 5초를 버틴다. 릴은 그대로 돌아간다 */
    const last = new Map<number, [number, number]>();
    const wipe = (e: PointerEvent) => {
      const c = ink.current, h = half(), p = duel.play, T = duel.clock(seaNow()); if (!c || !h || T < 0 || inkLeft(p.onMe(T), T) <= 0 || e.pointerId === reelId || (e.pointerType === "mouse" && e.buttons === 0)) { last.delete(e.pointerId); return; }
      const g = c.getContext("2d"); if (!g) return; const x = e.clientX - h.left, y = e.clientY - h.top, was = last.get(e.pointerId) ?? [x, y]; last.set(e.pointerId, [x, y]);
      g.globalCompositeOperation = "destination-out"; g.lineCap = "round"; g.lineWidth = WIPE_R * 2; g.strokeStyle = "#000"; g.beginPath(); g.moveTo(was[0], was[1]); g.lineTo(x + 0.01, y); g.stroke();
      // 얼룩이 있는 가운데 칸만 센다
      const d = Math.hypot(x - was[0], y - was[1]), n = Math.max(1, Math.ceil(d / 14)); let done = 0, all = 0;
      for (let k = 0; k <= n; k++) { const px = was[0] + ((x - was[0]) * k) / n, py = was[1] + ((y - was[1]) * k) / n; for (let i = 0; i < cells.length; i++) { const cx = ((i % COLS) + 0.5) / COLS * h.width, cy = (Math.floor(i / COLS) + 0.5) / ROWS * h.height; if (Math.hypot(cx - px, cy - py) < WIPE_R) cells[i] = 1; } }
      for (let i = 0; i < cells.length; i++) { const cx = ((i % COLS) + 0.5) / COLS * h.width, cy = (Math.floor(i / COLS) + 0.5) / ROWS * h.height; if (Math.hypot(cx - spot.x, cy - spot.y) > spot.r) continue; all++; done += cells[i]; }
      if (all > 0 && done / all >= WIPED) off();
    };
    const up = (e: PointerEvent) => { if (flicks.current.has(e.pointerId)) { const g = duel.play.inn; flicks.current.up(e.pointerId); /* 예전처럼 누르기만 했다 — 기회는 쓰지 않고 말로 알려 준다 */ if (g?.guard && !g.miss && g.block === null && duel.play.stepOf(g) === 0 && duel.play.threat(duel.clock(seaNow())) === "now") tell("누른 채 밀어서 튕겨요!", "soon"); } last.delete(e.pointerId); crit.lift(e.pointerId); if (e.pointerId === reelId) { reelId = -1; reelEl = null; sense.reset(); live.current.feel(0); } };
    window.addEventListener("pointerdown", down, true); window.addEventListener("pointermove", wipe, { capture: true, passive: true }); window.addEventListener("pointermove", slide, { capture: true, passive: true }); window.addEventListener("keydown", key, true); window.addEventListener("pointermove", drag, { capture: true, passive: true }); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointermove", wipe, true); window.removeEventListener("pointermove", slide, true); window.removeEventListener("keydown", key, true); window.removeEventListener("pointermove", drag, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true); };
  }, [on, duel]);

  if (!on) return null;
  if (counting) return <div className="voy-duel-how" role="note"><span><b>물고기가 뛰면</b> 눌러서 건져요</span><span>{duel.play.kinds ? <><b>문어 · 게 · 장어 · 복어</b>를 던지고, 날아오면 {duel.play.flicks ? "쳐내요" : "막아요"}</> : <><b>문어</b>는 던지고, 날아오면 {duel.play.flicks ? "쳐내요" : "막아요"}</>}</span>{duel.play.flicks && <span><b>화살표 쪽으로</b> 단추를 튕겨요 — 기회는 한 번{duel.play.kinds && <>, <b>장어는 거꾸로</b></>}</span>}</div>;
  const flicking = duel.play.flicks && v.threat !== "none", threat = v.threat === "early" || v.threat === "now" || flicking;
  const press = () => {
    if (flicking || performance.now() < calm.current) return; // 튕기는 판에서 누르기만 하는 것은 아무 일도 아니다
    if (threat) { const k = v.inn, r = api.block(); if (r === "ok") { haptic([20, 20, 60]); setNote({ k: ++noteK.current, text: `막았어요! ${withTopic(k)} 내 거예요`, tone: "good" }); } else if (r === "miss") haptic(14); return; }
    if (api.toss()) haptic([20, 30, 40]); else haptic(8);
  };
  const line = flicking && !v.missed && v.threat !== "late" ? (note?.tone === "soon" ? note.text : v.arrows.length ? guardLine(v.inn, v.arrows, v.step, v.best) : `${TOSSED[v.inn].name}가 와요! 어디로 휠까?`) : flicking ? (note?.text ?? "") : v.threat === "now" ? "지금! 눌러서 막아요" : v.threat === "early" ? `${TOSSED[v.inn].name}가 날아와요 — 아직` : v.on === "ink" && !v.reel ? "먹물이다! 문질러 닦아요" : v.on === "puff" && v.left < PUFF_POKES ? `콕콕! ${v.left}번 더 눌러요` : v.on === "eel" && !v.reel ? "장어가 릴을 휘감았어요" : v.on ? TOSSED[v.on].how : note ? note.text : v.shoal === "on" ? "뛴다! 눌러서 건져요" : v.shoal === "soon" ? (v.last ? "마지막 떼가 와요 — 금빛을 노려요" : "곧 물고기 떼가 뛰어요") : "";
  const tone = flicking && v.best ? "is-gold" : threat ? "is-bad" : v.on === "ink" ? "is-ink" : v.on ? "is-stuck" : note ? `is-${note.tone || "soon"}` : v.shoal === "on" ? "is-gold" : "is-soon";
  return <>
    <div ref={root} className="voy-duel-inkbox" aria-hidden><i ref={dial} className="voy-duel-dial" /><canvas ref={ink} className={v.on === "ink" ? "is-hit" : ""} hidden={v.on !== "ink"} /><canvas ref={pen} /></div>
    {line && <p className={`voy-duel-line ${tone}`} key={line} role="status">{line}</p>}
    <button type="button" className={`voy-duel-act ${threat ? "is-block" : ""} ${flicking ? `is-flick ${v.missed || v.threat === "late" ? "is-spent" : v.best ? "is-best" : v.arrows.length ? "is-live" : ""}` : v.threat === "now" ? "is-now" : ""} ${!threat && !v.can ? "is-off" : ""} ${!threat && v.can && v.ripe ? "is-ripe" : ""}`} onPointerDown={(e) => { e.stopPropagation(); flicks.current.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); press(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); } }} aria-label={flicking ? `날아오는 ${TOSSED[v.inn].name} 쳐내기${v.arrows.length ? ` — ${v.inn === "eel" ? `${WAY[v.arrows[0]]} 화살표의 반대로` : v.arrows.map((d) => WAY[d]).join(", ")}` : ""}` : threat ? `날아오는 ${TOSSED[v.inn].name} 막기` : `${TOSSED[v.next].name} 던지기, ${v.octo}마리`}>
      {threat ? <><i key="ring" ref={ring} className="voy-duel-ring" aria-hidden />{flicking ? <span className={`voy-duel-way ${v.inn === "eel" ? "is-back" : ""}`} aria-hidden>{v.missed || v.threat === "late" ? <b>{v.missed ? "헛쳤어요" : ""}</b> : v.arrows.length ? v.arrows.map((d, i) => <svg key={i} viewBox="0 0 24 24" className={i < v.step ? "is-done" : i > v.step ? "is-next" : ""} style={{ rotate: `${TURN[d]}deg` }}><path d="M12 3 21 13H15.6V21H8.4V13H3Z" /></svg>) : <b>준비</b>}{v.inn === "eel" && v.arrows.length > 0 && !v.missed && v.threat !== "late" && <small>거꾸로</small>}</span> : <strong>막기</strong>}</> : <>
        {/* ⚠ key — 고리(ring)와 그림(pic)은 같은 자리의 같은 <i> 라 key 가 없으면 조각을 돌려 쓴다. 고리가 끝나며 남긴 opacity 0 을 물려받아 첫 공격 뒤로 그림이 안 보였다(2026-12-30) */}
        {/* 문어는 카드 그림, 나머지는 릴에 붙을 때 쓰는 정사각 그림(이미 받아 둔 것) — 카드 그림은 가로로 길어 단추에서 가늘게 보였다 */}
        {v.next === "ink"
          // eslint-disable-next-line @next/next/no-img-element -- 정적 배포(이미지 최적화 없음)의 작은 카드 그림
          ? <img src={asset("/aqua/fish/sm/octopus.webp")} alt="" width={52} height={52} draggable={false} />
          : <i key="pic" className={`voy-duel-pic${v.next === "crab" ? "" : " is-full"}`} style={{ backgroundImage: `url(${asset(`/aqua/duel/${v.next}.webp`)})`, backgroundPosition: v.next === "puff" ? "100% 0" : "0 0" }} aria-hidden />}<b>{v.octo}</b><small>{v.octo === 0 ? "낚으면 +1" : v.ripe && v.can ? "지금 던져요" : `${TOSSED[v.next].name} 던지기`}</small></>}
    </button>
  </>;
}

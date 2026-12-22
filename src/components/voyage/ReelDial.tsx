"use client";

/* 배 위 릴 다이얼(2026-12-19 [사용자: "낚시는 우리 심해낚시랑 비슷하게 릴 돌리는 방식으로 변경해둬"]) — 심해 낚시의 DeepDial 을 그대로 쓴다.
 *  · 다이얼 둘레를 손가락으로 돌리면 감긴다. 처음 한 바퀴를 돈 쪽이 감는 쪽이고, 그 반대로 돌리면 줄을 푼다(드랙) — 심해 화면과 같은 규칙.
 *  · 도는 각도는 장면(game.reel)에 바로 넣고, 규칙은 lib/voyageround 의 stepRound(stepDeep)가 판다.
 *  · 손가락이 움직일 때마다 바다 화면 전체를 다시 그리지 않는다 — 다이얼 각도는 DeepDial.turn 이 SVG 속성으로, 빠르기 · 초록 칸은 이 칸이 1초에 15번만 다시 그린다.
 *  · 키보드(스페이스를 누르고 있기)는 초록 칸 안쪽 빠르기(1.35바퀴)로 감는다. */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import DeepDial, { type DeepDialHandle } from "@/components/DeepDial";
import { reelBand, tense, type Round } from "@/lib/voyageround";
import { haptic } from "@/lib/haptic";

export type ReelGame = { round: () => Round; reel: (spin: number, back: number) => void; hold: (h: boolean) => void; /** 주인공을 세울 칸(아래 · 위, 창 기준 px)을 장면에 알린다 */ keep?: (floor: number, ceil: number, x0?: number, x1?: number) => void };
/** 키보드로 감을 때의 빠르기(초당 바퀴) — 심해 화면과 같은 값 */
export const KEY_RPS = 1.35;
const TWO_PI = Math.PI * 2;

export default function ReelDial({ game, paused = false, line, keyReel, tip = "" }: { /** 다이얼 꼬리표에 띄울 처음 안내(경고가 없을 때만) */ tip?: string; game: () => ReelGame | null; /** 덮는 창이 떠 장면이 멈췄나 */ paused?: boolean; line: string; /** 스페이스를 누르고 있나 */ keyReel: { current: boolean } }) {
  const dial = useRef<DeepDialHandle>(null), box = useRef<HTMLDivElement>(null);
  /* 장면이 멈춘 동안(가게 · 함께 끌어올리기 창 등) 돌린 양을 넣지 않는다(2026-12-21) — 장면은 멈춰도 받은 양을 쌓아 두었다가 풀리는 첫 틱에 한꺼번에 감아,
   *  몇 초 돌리면 장력이 단번에 넘쳐 줄이 끊겼다. 멈춘 동안의 손 · 키는 버리고 손가락 자리만 따라간다 */
  const still = useRef(paused); useEffect(() => { still.current = paused; }, [paused]);
  const st = useRef({ id: -1, last: null as number | null, ang: 0, dir: 0, acc: 0, turned: 0, wasDive: false, wasWarn: false, hot: false });
  const [v, setV] = useState({ spin: 0, lo: 1, hi: 2, warn: false, dive: false, rel: false, dir: 0, guide: true, hot: false });

  useEffect(() => {
    let raf = 0, shown = 0, prev = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const g = game(), r = g?.round(); if (!g || !r || r.phase !== "fight") { prev = t; return; }
      const dt = prev ? Math.min(0.1, (t - prev) / 1000) : 0; prev = t;
      if (keyReel.current && dt > 0 && !still.current) { const d = KEY_RPS * TWO_PI * dt; g.reel(d, 0); const s = st.current; s.ang += d * (s.dir || 1); dial.current?.turn(s.ang, s.dir || 1); s.turned += d; }
      if (t - shown < 66) return; shown = t;
      const b = reelBand(r), de = r.deep, s = st.current, dive = (de?.diveLeft ?? 0) > 0, warn = !dive && (de?.warnLeft ?? 0) > 0;
      if (dive && !s.wasDive) haptic([35, 30, 35]); else if (warn && !s.wasWarn) haptic(15); s.wasDive = dive; s.wasWarn = warn; s.hot = tense(s.hot, de?.tension ?? 0);
      const n = { spin: r.reel.spin < 0.03 ? 0 : Math.round(r.reel.spin * 20) / 20, lo: Math.round(b.lo * 20) / 20, hi: Math.round(b.hi * 20) / 20, warn, dive, rel: r.reel.back > 0.18, dir: s.dir, guide: s.turned < TWO_PI, hot: s.hot };
      setV((o) => (o.spin === n.spin && o.lo === n.lo && o.hi === n.hi && o.warn === n.warn && o.dive === n.dive && o.rel === n.rel && o.dir === n.dir && o.guide === n.guide && o.hot === n.hot ? o : n));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [game, keyReel]);

  /* 다이얼 꼬리표 윗선과 낚시터 이름 칸 아랫선을 장면에 알린다(2026-12-22 4차) — 장면이 주인공 발을 꼬리표 위에 세운다. 꼬리표는 다이얼 높이의 14% 위에 뜬다(games.css 의 .fish-dial-tag).
   *  폰마다 아래 안전 영역 · 다이얼 크기가 달라 고정 값으로는 못 맞춘다. 다이얼이 사라지면 0 으로 되돌린다 */
  useEffect(() => {
    const el = box.current; if (!el) return;
    const tell = () => { const b = el.getBoundingClientRect(), shell = el.closest(".voy-shell"), duel = !!shell?.classList.contains("is-duel"), bare = !duel && window.matchMedia("(orientation: portrait)").matches /* voyage.css 가 이 조건에서 이름 칸을 숨긴다 — 위 한계는 그 위 칩 줄 */, top = (shell?.querySelector(".voy-boss") /* 주인과 겨루는 판 — 위에 체력 줄이 있다 */ ?? shell?.querySelector(duel ? ".voy-duel-board" : bare ? ".voy-chips" : ".voy-dest.is-here"))?.getBoundingClientRect(); game()?.keep?.(b.top - b.height * 0.14 - 4, top ? top.bottom : 0, duel ? b.left : 0, duel ? b.right : 0); }; /* 대결은 점수판 아랫선이 위 한계 — 화면 폭을 다 덮어 찌가 옆으로 비킬 데가 없다 */
    tell(); const ro = new ResizeObserver(tell); ro.observe(el); window.addEventListener("resize", tell); const again = window.setInterval(tell, 700); /* 이름 칸은 글이 바뀌면 높이가 달라진다 — 가끔 다시 잰다 */
    return () => { ro.disconnect(); window.removeEventListener("resize", tell); window.clearInterval(again); game()?.keep?.(0, 0); };
  }, [game]);

  // 누른 채 사라지면(판이 끝남) 손을 뗀 것으로 — 안 그러면 장면이 '아직 잡고 있다'로 남는다
  useEffect(() => () => { if (st.current.id !== -1) { st.current.id = -1; game()?.hold(false); } }, [game]);

  const at = (e: RPointerEvent<HTMLDivElement>) => { const b = box.current?.getBoundingClientRect(); if (!b) return null; const dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2); return Math.hypot(dx, dy) < b.width * 0.08 ? null : Math.atan2(dy, dx); };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.stopPropagation(); if (st.current.id !== -1) return; e.currentTarget.setPointerCapture(e.pointerId);
    st.current.id = e.pointerId; st.current.last = null; game()?.hold(true);
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const s = st.current; if (e.pointerId !== s.id) return; const ang = at(e); if (ang === null) return; const g = game();
    if (still.current) { if (s.last !== null) s.last = ang; return; } // 멈춘 동안 — 각도만 따라가 풀린 뒤 그 사이 돈 양이 한 번에 들어가지 않게
    if (s.last === null) { s.ang = ang + Math.PI / 2; dial.current?.turn(s.ang, 1); s.last = ang; return; } // 누른 뒤 첫 움직임 — 손잡이가 손가락 밑으로(돌린 양으로는 안 센다)
    let d = ang - s.last; if (d > Math.PI) d -= TWO_PI; if (d < -Math.PI) d += TWO_PI; s.last = ang;
    // 처음 한 바퀴를 돈 쪽이 감는 쪽 — 그 반대로 돌리면 줄을 푼다
    if (s.dir === 0) { s.acc += d; if (Math.abs(s.acc) >= TWO_PI) s.dir = s.acc > 0 ? 1 : -1; }
    if (s.dir !== 0 && Math.sign(d) === -s.dir) g?.reel(0, Math.abs(d)); else g?.reel(Math.abs(d), 0);
    s.ang += d; s.turned += Math.abs(d); dial.current?.turn(s.ang, d < 0 ? -1 : 1);
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => { if (e.pointerId !== st.current.id) return; st.current.id = -1; st.current.last = null; game()?.hold(false); };

  return (
    <div ref={box} className="voy-reel" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} role="slider" aria-label="릴 — 둘레를 돌려 감아요" aria-valuenow={v.spin} aria-valuemin={0} aria-valuemax={4} aria-valuetext={`${v.spin === 0 ? "멈춤" : v.spin < v.lo ? "느려요" : v.spin > v.hi ? "빨라요" : "초록 빠르기"}${v.hot ? " · 장력 높아요" : ""}`}>
      <DeepDial handle={dial} spin={v.spin} lo={v.lo} hi={v.hi} warn={v.warn} dive={v.dive} guide={v.guide} line={line} reelDir={v.dir} release={v.rel} hot={v.hot} tip={tip} />
    </div>
  );
}

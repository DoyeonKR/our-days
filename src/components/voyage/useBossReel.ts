"use client";

/* 주인과의 릴 겨루기 — 화면 쪽(2026-12-22). 규칙은 lib/bossreel, 도전 · 저장 · 정산은 useRaid 그대로다.
 *  예전엔 주인만 옛 낚시 화면의 판(BossRaidGame)을 3D 바다 위에 덮어 띄웠다. 이제 도전을 열면(useRaid.open) 그 자리에서 주인이 줄에 걸리고,
 *  물고기와 같은 릴 다이얼 · 장력 막대 · 3D 장면으로 겨룬다(장면은 이것이 주인인지 모른다 — 걸린 물고기와 릴 조율만 받는다).
 *   · 시작 — 던지기 · 입질 없이 바로 걸린다(주인이 미끼를 문다). 판은 lib/voyageround 의 strike 로 열고 릴 조율만 주인 것으로 바꾼다
 *   · 끝 — 다 끌어왔다 · 시간(BOSS_REEL_S) · 줄이 끊겼다. 끝나는 순간 저장하고(useRaid.end) 결과 창 없이 바로 닫는다(useRaid.close — 저장을 기다린다)
 *   · 토벌이면 저장을 기다리는 동안 바다를 멈춰 두고(landing) 저장된 뒤에 왕관 물고기를 끌어올린다(useRaid 의 onCaught — 저장 전에 건네면 같은 주인을 또 받는다).
 *     아니면 놓친 카드에 깎은 체력을 알린다
 *   · 앱이 숨으면 그 자리에서 끝낸다(away) — 시작 직후면 보상 단계의 평균에 넣지 않는다(예전 판과 같은 약속) */
import { useEffect, useRef, useState, type RefObject } from "react";
import type { OpenRaid } from "@/components/voyage/useRaid";
import type { Raid } from "@/lib/bossraid";
import { BOSS_REEL_S, bossReelAt, bossReelBest, bossReelEnd, bossReelHp, bossReelRaid, bossReelTune, type BossReelEnd } from "@/lib/bossreel";
import { bossCatch, bossPhase, type FishCatch, type FishStat } from "@/lib/fishing";
import { startDeep } from "@/lib/fishingmodes";
import { BOSS_MIN_HP, bossOf } from "@/lib/fishingworld";
import { josa } from "@/lib/josa";
import { idleRound, strike, type Round } from "@/lib/voyageround";

type Game = { round: () => Round; setRound: (r: Round) => void };
export type BossGear = { eff: Record<FishStat, number>; reel: number };
/** 겨루는 동안 위에 보이는 것 — 체력(끌어온 만큼 깎여 보인다) · 이번 판에 다 끌어오면 남는 체력(floor) · 남은 초 */
export type BossHud = { name: string; hp: number; floor: number; left: number };
/** 토벌하지 못한 판의 끝을 알리는 한 줄 */
export const bossOverLine = (name: string, end: BossReelEnd, from: number, to: number) => { const cut = Math.round(from * 100) - Math.round(to * 100); return `${end === "down" ? `${name}에게 줄을 내줬어요` : `${josa(name, "이/가")} 버텨 냈어요`}${cut > 0 ? ` · 체력을 ${cut}% 깎았어요` : " · 체력을 깎지 못했어요"}`; };
/** 줄이 나가 있는 거리(m) — 던지지 않고 걸리므로 장면에 줄 길이만 알려 준다 */
export const BOSS_LINE_M = 16;
const TICK_MS = 80;

export function useBossReel({ game, raid, gear, onEnd, onClose, begin, leave }: {
  game: RefObject<Game | null>; raid: OpenRaid | null; gear: RefObject<BossGear | null>;
  /** 판이 끝났다 — useRaid.end 에 건넨다(바로 저장) */ onEnd: (r: Pick<Raid, "dealt" | "tune" | "t" | "end"> & { away?: boolean }) => void;
  /** 결과를 닫는다 — useRaid.close(저장을 기다린 뒤 토벌이면 왕관 물고기를 건넨다) */ onClose: () => void;
  /** 주인이 걸렸다 — 화면이 이 물고기를 줄 끝에 단다 */ begin: (c: FishCatch, line: number) => void;
  /** 판이 끝났다 — 줄 끝을 비운다. why 가 있으면 토벌하지 못한 판이다(놓친 카드에 적는다). keep 이면 판이 이미 다른 길로 넘어갔으니 줄 끝은 그대로 둔다 */ leave: (why: string | null, keep?: boolean) => void;
}) {
  const run = useRef<{ id: string; done: boolean; best: number; t: number } | null>(null), [hud, setHud] = useState<BossHud | null>(null), [landing, setLanding] = useState(false);
  const cb = useRef({ onEnd, onClose, begin, leave }); useEffect(() => { cb.current = { onEnd, onClose, begin, leave }; });

  useEffect(() => {
    const g = game.current, e = gear.current; if (!raid) { setHud(null); setLanding(false); return; } if (!g || !e) return;
    const id = `${raid.key}:${raid.seed}`, b = bossOf(raid.key); if (!b) return;
    if (run.current?.id !== id) {
      const c = bossCatch(b), tune = bossReelTune(b.difficulty, bossPhase(raid.hp), e.eff, e.reel, raid.tune.power), deep = startDeep(raid.seed, tune);
      if (raid.wound > 0) deep.nextDive += Math.min(6, raid.wound * 2); // 상대가 오늘 남긴 상처 — 첫 파고들기가 늦다(예전 판의 '비틀거리며 시작')
      run.current = { id, done: false, best: 0, t: 0 }; setLanding(false); cb.current.begin(c, e.eff.line);
      const hooked = strike({ ...idleRound(), phase: "bite", t: 0, biteMs: 9999, seed: raid.seed, meters: BOSS_LINE_M, score: 0.6 }, c, e.eff, e.reel);
      g.setRound({ ...hooked, tune, deep, perfect: false });
      setHud({ name: raid.name, hp: raid.hp, floor: Math.max(0, raid.hp - raid.chunk), left: BOSS_REEL_S });
    }
    const finish = (end: BossReelEnd, away = false, keep = false) => {
      const cur = run.current, h = game.current; if (!cur || cur.done || cur.id !== id || !h) return; cur.done = true;
      const now = (keep ? null : h.round().deep) ?? { depth: 1, t: cur.t }, d = bossReelAt(bossReelBest(cur.best, now), now.t); // 가장 가까이 끌어온 거리로 정산한다
      cb.current.onEnd(bossReelRaid(d, raid.tune, raid.seed, end, away));
      setHud(null);
      if (keep) { cb.current.leave(null, true); cb.current.onClose(); return; }
      if (end === "kill") { cb.current.leave(null); h.setRound(idleRound()); setLanding(true); } // 릴을 내려놓고 저장을 기다린다 — 저장되면 왕관 물고기가 올라온다
      else { h.setRound({ ...idleRound(), phase: "lost" }); cb.current.leave(bossOverLine(raid.name, end, raid.hp, Math.max(Math.min(raid.hp, BOSS_MIN_HP) /* 토벌이 아닌 판은 이 밑으로 못 깎는다(bossHurt) — 카드의 숫자가 저장과 어긋나지 않게 */, bossReelHp(d, raid.hp, raid.chunk)))); }
      cb.current.onClose();
    };
    let shown = "";
    const tick = () => {
      const cur = run.current, h = game.current; if (!cur || cur.done || cur.id !== id || !h) return;
      const r = h.round(), d = r.deep;
      /* 판이 다른 길로 끝났다(놓친 직후 '다시 던지기'를 눌렀다 · 장면을 새로 지었는데 판이 안 넘어왔다) — 예전엔 여기서 영영 기다렸다(도전은 쓰고 저장은 안 됐다).
       *  지금까지 끌어온 만큼 저장하고 닫는다. 판은 건드리지 않는다 */
      if (!d || (r.phase !== "fight" && r.phase !== "landed" && r.phase !== "lost")) { finish("time", false, true); return; }
      cur.best = bossReelBest(cur.best, d); cur.t = d.t;
      if (r.phase === "lost") { finish("down"); return; } // 줄 끊김 · 바늘 빠짐 · 더는 못 끌어옴
      if (r.phase !== "fight" && r.phase !== "landed") return;
      const end = bossReelEnd(d, raid.hp, raid.chunk); if (end) { finish(end); return; }
      const hp = bossReelHp(bossReelAt(cur.best, d.t), raid.hp, raid.chunk), left = Math.max(0, BOSS_REEL_S - d.t), key = `${Math.round(hp * 200)}:${Math.ceil(left)}`;
      if (key !== shown) { shown = key; setHud({ name: raid.name, hp, floor: Math.max(0, raid.hp - raid.chunk), left }); } // 눈금이 바뀔 때만 다시 그린다(1초에 한두 번)
    };
    const timer = window.setInterval(tick, TICK_MS), away = () => finish("time", true), vis = () => { if (document.visibilityState === "hidden") away(); };
    document.addEventListener("visibilitychange", vis); window.addEventListener("pagehide", away);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", vis); window.removeEventListener("pagehide", away); };
  }, [game, gear, raid]);

  /** 겨루는 중인가(저장을 기다리는 동안은 아니다) */
  const fighting = !!raid && !!hud;
  /** 화면을 닫으려 한다 — 겨루는 중이면 지금까지 끌어온 만큼으로 끝낸다(그만하기로 끝낸 판은 진짜 점수다) */
  const stop = () => {
    const cur = run.current, h = game.current; if (!raid || !cur || cur.done || !h) return false;
    cur.done = true; const now = h.round().deep ?? { depth: 1, t: cur.t }, d = bossReelAt(bossReelBest(cur.best, now), now.t);
    cb.current.onEnd(bossReelRaid(d, raid.tune, raid.seed, "time")); setHud(null); h.setRound({ ...idleRound(), phase: "lost" }); cb.current.leave(bossOverLine(raid.name, "time", raid.hp, Math.max(Math.min(raid.hp, BOSS_MIN_HP) /* 토벌이 아닌 판은 이 밑으로 못 깎는다(bossHurt) — 카드의 숫자가 저장과 어긋나지 않게 */, bossReelHp(d, raid.hp, raid.chunk)))); cb.current.onClose();
    return true;
  };
  return { hud, fighting, landing, stop };
}

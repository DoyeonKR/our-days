/* 배 위 낚시 한 판(2026-12-16) — 던지기 → 기다림 → 입질 → 챔질 → 힘겨루기 → 건지기의 순서만 안다.
 * 무엇이 무나 · 얼마나 버티나 · 언제 끊기나는 전부 lib/fishing 의 함수다. 화면 · 3D 는 phase 와 값을 읽어 그린다. 순수(시각 · 주사위는 밖에서). */
import { PERFECT_HOOK, castMeters, castRange, fightLevel, fightQuality, fightTune, hookWindowMs, startFight, stepFight, waitPlan, type Fight, type FightTune, type FishCatch } from "./fishing.ts";

export type RoundPhase = "idle" | "power" | "fly" | "wait" | "bite" | "fight" | "landed" | "lost";
export type LostWhy = "early" | "late" | "snapped" | "slack" | "escaped";
export const LOST_LINE: Readonly<Record<LostWhy, string>> = { early: "앗, 너무 일렀어요. 찌가 쑥 잠길 때 채요", late: "늦었어요. 미끼만 먹고 갔어요", snapped: "줄이 끊어졌어요. 빨간 칸에 닿기 전에 놓아요", slack: "줄이 느슨해서 바늘이 빠졌어요", escaped: "멀리 달아나 버렸어요" };
/** aim — 던진 방향(몸 앞 기준 라디안) · side — 물고기가 달아나는 쪽(-1 ~ 1, 낚싯대를 반대로 눕히면 줄이 편하다) */
export type Round = { phase: RoundPhase; t: number; power: number; score: number; meters: number; aim: number; wait: number; nibbles: number[]; dip: number; biteMs: number; perfect: boolean; fight: Fight | null; tune: FightTune | null; side: number; lean: number; quality: number; why: LostWhy | null; seed: number; hits: number; /** 바나나킥 — 힘 꼭대기에서 놓았다(휘어 날아가고 더 멀리) */ kick: boolean };
export const idleRound = (): Round => ({ phase: "idle", t: 0, power: 0, score: 0, meters: 0, aim: 0, wait: 0, nibbles: [], dip: 0, biteMs: 0, perfect: false, fight: null, tune: null, side: 0, lean: 0, quality: 0, why: null, seed: 0, hits: 0, kick: false });
/** 힘 모으기 — 0 → 1 → 0 을 오간다(1.5초에 한 번 꼭대기). 꼭대기에서 놓을수록 멀리 */
export const powerAt = (t: number) => 0.5 - 0.5 * Math.cos(Math.min(t, 60) * Math.PI / 1.1);
/** 놓은 힘 → 던지기 점수(기존 castScore 와 같은 0 ~ 1 눈금, 바닥 0.4) */
export const powerScore = (p: number) => 0.4 + 0.6 * Math.max(0, Math.min(1, p)) ** 1.4;
/** 바나나킥(2026-12-17) — 바다 여행엔 돌려 던지기가 없어 시즌 미션의 '바나나킥'을 채울 길이 없었다. 힘이 꼭대기인 0.26초 안에 놓으면 바나나킥이다. 거리 기록만 옛 바나나킥처럼 25% 늘고, 뽑기에 쓰는 점수는 그대로다 */
export const KICK_AT = 0.965, KICK_BOOST = 1.25;
export const isKick = (power: number) => power >= KICK_AT;
export const FLY_S = 1.15;
export const charge = (r: Round): Round => (r.phase === "idle" ? { ...idleRound(), phase: "power" } : r);
/** 놓았다 — 이때 물고기를 뽑는다(부르는 쪽이 score 로 rollCatch) */
export function release(r: Round, o: { rod: number; power: number; aim: number; seed: number; waitScale: number }): Round {
  if (r.phase !== "power") return r;
  const score = powerScore(r.power), kick = isKick(r.power), plan = waitPlan(o.seed, o.waitScale);
  return { ...r, phase: "fly", t: 0, score, kick, meters: castMeters(score, castRange(o.rod, o.power), kick ? KICK_BOOST : 1), aim: o.aim, wait: plan.waitMs / 1000, nibbles: plan.nibbles.map((n) => n / 1000), seed: o.seed };
}
const lose = (r: Round, why: LostWhy): Round => ({ ...r, phase: "lost", t: 0, why });
/** 눌렀다 — 기다리는 중이면 일렀고, 입질이면 걸린다 */
export function strike(r: Round, c: FishCatch, eff: { power: number; line: number }): Round {
  if (r.phase === "wait") return lose(r, "early");
  if (r.phase !== "bite") return r;
  const tune = fightTune(fightLevel(c), eff, c.family);
  return { ...r, phase: "fight", t: 0, perfect: r.t * 1000 <= r.biteMs * PERFECT_HOOK, tune, fight: startFight(r.seed, tune), side: 0 };
}
/** 낚싯대를 물고기 반대쪽으로 눕히면 줄이 덜 팽팽하고, 같은 쪽이면 더 팽팽하다 — 가만히 두면 기존 규칙 그대로(손해 없음) */
export const leanEase = (lean: number, side: number) => { const k = Math.max(-1, Math.min(1, -lean * side)); return k > 0 ? 1 - 0.22 * k : 1 - 0.1 * k; };
/** 감는 빠르기 — 배 위에서는 조금 빨리 감고, 물고기 반대로 눕힌 만큼 더 빨리 감긴다(가만히 있어도 손해는 없다) */
export const REEL_BASE = 1.3, REEL_LEAN = 0.7;
export const leanReel = (lean: number, side: number) => REEL_BASE + REEL_LEAN * Math.max(0, Math.min(1, -lean * side * 1.6));
export function stepRound(r: Round, dt: number, o: { hold: boolean; lean: number; catch: FishCatch | null; line: number }): Round {
  const t = r.t + dt;
  switch (r.phase) {
    case "power": return { ...r, t, power: powerAt(t) };
    case "fly": return t >= FLY_S ? { ...r, phase: "wait", t: 0 } : { ...r, t };
    case "wait": {
      if (t >= r.wait && o.catch) return { ...r, phase: "bite", t: 0, dip: 1, biteMs: hookWindowMs(fightLevel(o.catch), o.line) };
      const near = r.nibbles.some((n) => t >= n && t < n + 0.22); return { ...r, t, dip: near ? 0.35 : Math.max(0, r.dip - dt * 3), hits: near && r.dip < 0.2 ? r.hits + 1 : r.hits };
    }
    case "bite": return t * 1000 > r.biteMs ? lose(r, "late") : { ...r, t };
    case "fight": {
      if (!r.fight || !r.tune) return r;
      // 달아나는 쪽 — 천천히 좌우로. 차고 나갈 때 더 세게 쏠린다
      const surge = r.fight.surgeLeft > 0 && r.fight.event === "surge", want = Math.sin(t * 0.9 + (r.seed % 628) / 100) * 0.7 + Math.sin(t * 0.37 + (r.seed % 97)) * 0.5, side = r.side + (Math.max(-1, Math.min(1, want * (surge ? 1.6 : 1))) - r.side) * Math.min(1, dt * 2.5), ease = leanEase(o.lean, side);
      const tune = { ...r.tune, reel: r.tune.reel * leanReel(o.lean, side), tensionUp: r.tune.tensionUp * ease, surgePull: r.tune.surgePull * ease }, fight = stepFight(r.fight, dt, o.hold, tune);
      if (fight.status === "on") return { ...r, t, fight, side, lean: o.lean };
      if (fight.status === "landed") return { ...r, phase: "landed", t: 0, fight, side, quality: fightQuality(fight) };
      return lose({ ...r, fight, side }, fight.status);
    }
    case "landed": case "lost": return { ...r, t };
    default: return r;
  }
}

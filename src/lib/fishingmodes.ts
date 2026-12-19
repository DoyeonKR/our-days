/* 낚시 방식 셋 — 루어 · 뜰채 · 심해 (2026-11-02) [사용자: "낚시 게임 방식도 더 여러방면으로 추가해줘"]
 * 찌낚시(fishing.ts 의 stepFight)와 손이 하는 일이 달라야 방식이 다른 것이다. 숫자만 바꾼 힘겨루기는 방식이 아니다.
 *  · 루어 — 박자에 맞춰 톡톡 쳐서 물고기를 꾀고(tapLure), 물면 좌우로 끌며 물고기 반대쪽에 낚싯대를 둔다(stepSway).
 *  · 뜰채 — 그물을 끌고 다니며 달아나는 물고기를 물가 · 구석으로 몰아 붙잡는다(stepHerd, 2026-11-14 — 타이밍이 아니라 길).
 *  · 심해 — 손가락으로 릴을 돌린다(stepDeep). 초록 속도를 지키고, 물고기가 파고들면 멈춘다.
 * 전부 순수 함수다 — 입력(탭 시각 · 끌기 위치 · 회전 속도)만 받는다. fishingmodes.test 의 자동 플레이가 난이도를 잠근다. */
import { REELS, rng, rollCatch, softStat, type FishCatch, type FishSpot, type FishStat } from "./fishing.ts";
import type { FishMoment } from "./fishingworld.ts";

type Eff = Pick<Record<FishStat, number>, "power" | "line">;
/** 장비 · 능력치는 갈수록 덜 붙는다 — 찌낚시와 같은 곡선(fishing.ts softStat, 2026-11-10) */
const soft = (e: Eff): Eff => ({ power: softStat(e.power), line: softStat(e.line) });
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/* ── 루어 1막: 유인 ──────────────────────────────────── */

export type LureTune = { beat: number; window: number; great: number; gain: number; miss: number; skip: number; retrieve: number };
export type LureStatus = "on" | "strike" | "empty";
export type Lure = { t: number; nextBeat: number; interest: number; line: number; combo: number; hits: number; beats: number; rngState: number; status: LureStatus };

export function lureTune(d: number, eff: Eff): LureTune {
  eff = soft(eff);
  return {
    beat: Math.max(0.56, 1 - d * 0.055),
    window: Math.max(0.075, 0.158 - d * 0.012 + eff.line * 0.0012),
    great: Math.max(0.04, 0.06 - d * 0.004),
    gain: Math.max(0.12, 0.255 - d * 0.018),
    miss: 0.21,
    skip: 0.1,
    retrieve: 0.075 / (1 + eff.power * 0.012),
  };
}
/** landS — 루어가 물에 닿기까지(초, fx.cast 가 돌려준 나는 시간 + 멈칫). 시계를 −landS 에서 시작해 첫 박자는 내려앉은 뒤 beat × 1.4 에 온다.
 *  2026-11-13 — 예전엔 던진 순간부터 세서, 퍼펙트로 오래 나는(약 1.44초 + 멈칫) 루어가 공중에 있는 동안 첫 박자(난이도 3 이면 약 1.31초)가 지나가 보지도 못하고 놓친 것으로 쳤다 */
export const startLure = (seed: number, tune: LureTune, landS = 0): Lure => ({ t: -Math.max(0, landS), nextBeat: tune.beat * 1.4, interest: 0, line: 1, combo: 0, hits: 0, beats: 0, rngState: seed >>> 0, status: "on" });
/** 루어가 물에 닿았나 — 닿기 전 탭은 치지 않는다(빗나감으로 쳐서 줄 · 관심을 깎지 않게) */
export const lureLanded = (l: Pick<Lure, "t">) => l.t >= 0;
/** 다음 박자까지 남은 비율(1 → 0). 화면이 조여드는 고리를 그린다. 0 근처가 칠 때다. */
export const lureRing = (l: Lure, tune: LureTune) => clamp((l.nextBeat - l.t) / tune.beat, 0, 1);

function nextBeatAfter(l: Lure, tune: LureTune, d: number): Pick<Lure, "nextBeat" | "rngState"> {
  const r = rng(l.rngState);
  // 귀한 놈일수록 박자가 흔들린다 — 외워서 칠 수 없게
  const swing = 1 + (r() - 0.5) * Math.min(0.5, d * 0.07);
  return { nextBeat: l.nextBeat + tune.beat * swing, rngState: (l.rngState * 31 + 17) >>> 0 };
}

export function stepLure(l: Lure, dt: number, tune: LureTune, d: number): Lure {
  if (l.status !== "on") return l;
  const n = { ...l, t: l.t + dt };
  if (n.t > n.nextBeat + tune.window) {
    // 박자를 그냥 흘렸다 — 관심이 식고 루어는 그만큼 들어온다
    Object.assign(n, nextBeatAfter(n, tune, d));
    n.interest = Math.max(0, n.interest - tune.skip);
    n.combo = 0;
    n.beats += 1;
    n.line -= tune.retrieve;
    if (n.line <= 0) n.status = "empty";
  }
  return n;
}

export type TapGrade = "great" | "good" | "miss";
/** 탭 — 박자 안이면 관심이 오른다. 연달아 맞히면 더 오른다. 박자 밖이면 놀라서 식는다. */
export function tapLure(l: Lure, tune: LureTune, d: number): { lure: Lure; grade: TapGrade } {
  if (l.status !== "on") return { lure: l, grade: "miss" };
  const off = Math.abs(l.t - l.nextBeat);
  const n = { ...l, ...(off <= tune.window ? nextBeatAfter(l, tune, d) : {}) };
  n.line -= tune.retrieve;
  let grade: TapGrade = "miss";
  if (off <= tune.window) {
    grade = off <= tune.great ? "great" : "good";
    n.combo += 1;
    n.hits += 1;
    n.beats += 1;
    n.interest += tune.gain * (grade === "great" ? 1.35 : 1) * (1 + Math.min(3, n.combo - 1) * 0.1);
  } else {
    n.combo = 0;
    n.interest = Math.max(0, n.interest - tune.miss);
  }
  if (n.interest >= 1) n.status = "strike";
  else if (n.line <= 0) n.status = "empty";
  return { lure: n, grade };
}
export const lureQuality = (l: Pick<Lure, "hits" | "beats">) => (l.beats <= 0 ? 0 : Math.min(1, l.hits / l.beats));

/* ── 루어 2막: 좌우로 끌기 ─────────────────────────────── */

/** 물린 직후 — 손가락을 올릴 시간을 준다. 이 동안은 줄이 안 팽팽해진다. */
export const SWAY_GRACE_S = 1.3;
export type SwayTune = { reel: number; strain: number; ease: number; run: number; moveEvery: number; speed: number; warn: number };
export type SwayStatus = "on" | "landed" | "snapped" | "escaped";
/** fishX · rod 는 -1(왼쪽) ~ 1(오른쪽). 물고기 반대쪽으로 끌어야 들어온다. */
export type Sway = { dist: number; tension: number; fishX: number; toX: number; nextSide: number; warnLeft: number; moveIn: number; t: number; good: number; rngState: number; status: SwayStatus };

export function swayTune(d: number, eff: Eff): SwayTune {
  eff = soft(eff);
  return {
    reel: (0.15 * (1 + eff.power * 0.035)) / (1 + d * 0.17),
    strain: (1.25 * (1 + d * 0.1)) / (1 + eff.line * 0.03),
    ease: 0.55,
    run: 0.12 * (1 + d * 0.08),
    moveEvery: Math.max(1, 2.1 - d * 0.16),
    speed: 2.4 + d * 0.3,
    warn: Math.max(0.22, 0.42 - d * 0.03),
  };
}
export function startSway(seed: number, tune: SwayTune): Sway {
  const r = rng(seed);
  const side = r() < 0.5 ? -1 : 1;
  return { dist: 1, tension: 0.2, fishX: 0, toX: side, nextSide: side, warnLeft: 0, moveIn: tune.moveEvery, t: 0, good: 0, rngState: (seed * 37 + 5) >>> 0, status: "on" };
}
export function stepSway(s: Sway, dt: number, rod: number, tune: SwayTune): Sway {
  if (s.status !== "on") return s;
  const n = { ...s, t: s.t + dt };
  if (n.warnLeft > 0) {
    n.warnLeft -= dt;
    if (n.warnLeft <= 0) {
      n.toX = n.nextSide;
      n.moveIn = tune.moveEvery;
    }
  } else {
    n.moveIn -= dt;
    if (n.moveIn <= 0) {
      const r = rng(n.rngState);
      n.rngState = (n.rngState * 31 + 19) >>> 0;
      // 대개 반대쪽으로 튀지만 가끔 같은 쪽으로 더 파고든다(속임수)
      n.nextSide = (r() < 0.8 ? -Math.sign(n.toX || 1) : Math.sign(n.toX || 1)) * (0.7 + r() * 0.3);
      n.warnLeft = tune.warn;
    }
  }
  const dx = n.toX - n.fishX;
  n.fishX += clamp(dx, -tune.speed * dt, tune.speed * dt);
  const opp = -clamp(rod, -1, 1) * n.fishX; // 1 = 정반대, -1 = 같은 쪽
  if (opp > 0.1) {
    n.dist -= tune.reel * Math.min(1, opp * 1.6) * dt;
    n.tension -= tune.ease * dt;
    n.good += dt;
  } else if (n.t > SWAY_GRACE_S) {
    n.tension += tune.strain * (0.35 + Math.max(0, -opp) * 0.9) * dt;
    n.dist += tune.run * Math.max(0, -opp) * dt;
  }
  n.tension = clamp(n.tension, 0, 1.2);
  if (n.tension >= 1) n.status = "snapped";
  else if (n.dist <= 0) n.status = "landed";
  else if (n.dist >= 1.3) n.status = "escaped";
  return n;
}
export const swayQuality = (s: Pick<Sway, "good" | "t">) => (s.t <= 0 ? 0 : Math.min(1, s.good / s.t));

/* ── 뜰채 그물 ──────────────────────────────────────── */

/** 그물 반지름(화면 너비 비율) — 좋은 뜰채일수록 넓다. 몰아서 건지기(herdTune)와 함께 끌어올리기 화면이 쓴다 */
export const netRadius = (netTier: number) => 0.078 + netTier * 0.009;

/* ── 뜰채 2막: 들어올리기 ────────────────────────────────── */

/** 건진 물고기가 그물 안에서 몸부림친다 — 누르고 있으면 올라오고, 손가락을 기울어진 반대쪽으로 끌어 그물을 수평으로 버틴다.
 *  기울기가 끝(±1)에 닿으면 그물에서 튀어 나간다. 몸부림 전에 어느 쪽으로 칠지 잠깐 예고한다(warnLeft · side). */
export type LiftTune = { rise: number; sink: number; drag: number; kick: number; kickEvery: number; kickLen: number; warn: number; grip: number; spring: number; damp: number; wobble: number };
export type LiftStatus = "on" | "landed" | "dropped";
/** h 0(물속) → 1(물 밖) · tilt -1(왼쪽 끝) ~ 1(오른쪽 끝) · slip 끝 가까이(LIFT_EDGE 밖)에 머문 시간 — LIFT_SLIP_S 가 차면 튀어 나간다 */
export type Lift = { h: number; tilt: number; vel: number; t: number; good: number; slip: number; kickLeft: number; warnLeft: number; nextKick: number; side: number; rngState: number; status: LiftStatus };
export const LIFT_SAFE = 0.35;
export const LIFT_EDGE = 0.8;
/** 끝에 닿는 순간 바로 놓치면 반응이 늦은 사람에게 절벽이 된다(시뮬레이션: 한 단계 차이로 95% → 12%) — 잠깐은 버틸 틈을 준다 */
export const LIFT_SLIP_S = 0.7;
export function liftTune(d: number, eff: Eff): LiftTune {
  eff = soft(eff);
  return {
    rise: (0.24 * (1 + eff.power * 0.02)) / (1 + d * 0.12),
    sink: 0.1,
    // 끌어내림(2026-11-12 [사용자: "줄어드는 로직도 뜰채 낚시도 변경해"]) — 몸부림을 못 막아 그물이 기운 동안엔 물고기가 그물을 물속으로 도로 끌어내린다. 누르고만 있어선 안 올라온다
    drag: 0.3,
    // 몸부림 세기는 등급에 완만하게만 — 0.14 로 키우면 고급부터 절벽처럼 0% 가 됐다(시뮬레이션). 줄 다루기가 덜어 준다
    kick: (4.4 * (1 + d * 0.05)) / (1 + eff.line * 0.03),
    kickEvery: Math.max(0.85, 1.9 - d * 0.12),
    kickLen: 0.45 + d * 0.05,
    warn: Math.max(0.25, 0.45 - d * 0.025),
    grip: 2.8,
    spring: 0.75,
    damp: 1.5,
    wobble: 0.22 + d * 0.04,
  };
}
export function startLift(seed: number, tune: LiftTune): Lift {
  const r = rng(seed);
  return { h: 0, tilt: 0, vel: 0, t: 0, good: 0, slip: 0, kickLeft: 0, warnLeft: 0, nextKick: tune.kickEvery * (0.5 + r() * 0.5), side: r() < 0.5 ? -1 : 1, rngState: (seed * 43 + 9) >>> 0, status: "on" };
}
/** 한 칸 — hold 면 들어 올린다. counter(-1~1)는 손가락이 가운데에서 벗어난 정도: 왼쪽으로 끌면 그물이 왼쪽으로 기운다. 순수. */
export function stepLift(l: Lift, dt: number, hold: boolean, counter: number, tune: LiftTune): Lift {
  if (l.status !== "on") return l;
  const n = { ...l, t: l.t + dt };
  if (n.kickLeft > 0) n.kickLeft = Math.max(0, n.kickLeft - dt);
  else if (n.warnLeft > 0) {
    n.warnLeft = Math.max(0, n.warnLeft - dt);
    if (n.warnLeft <= 0) {
      const r = rng(n.rngState);
      n.rngState = (n.rngState * 31 + 29) >>> 0;
      n.kickLeft = tune.kickLen * (0.8 + r() * 0.4);
      n.nextKick = tune.kickEvery * (0.7 + r() * 0.6);
    }
  } else {
    n.nextKick -= dt;
    if (n.nextKick <= 0) {
      const r = rng(n.rngState);
      n.rngState = (n.rngState * 31 + 31) >>> 0;
      // 대개 반대쪽으로 친다 — 한쪽만 버티면 되는 놀이가 되지 않게. 가끔 같은 쪽으로 연달아
      n.side = r() < 0.75 ? -n.side : n.side;
      n.warnLeft = tune.warn;
    }
  }
  const fish = (n.kickLeft > 0 ? n.side * tune.kick : 0) + Math.sin(n.t * 2.3 + (l.rngState % 97)) * tune.wobble;
  const c = clamp(counter, -1, 1);
  n.vel += (fish + c * tune.grip - n.tilt * tune.spring - n.vel * tune.damp) * dt;
  n.tilt += n.vel * dt;
  if (Math.abs(n.tilt) > 1.1) {
    n.tilt = Math.sign(n.tilt) * 1.1; // 그물이 뒤집히지는 않는다 — 끝에 걸린 채 버티는 동안 slip 이 찬다
    n.vel = 0;
  }
  // 기울수록 잘 안 올라간다 — 수평을 지키는 게 곧 빨리 건지는 길이다
  const lean = Math.max(0, Math.abs(n.tilt) - LIFT_SAFE) / (1 - LIFT_SAFE); // 수평(LIFT_SAFE 안)이면 0
  n.h = clamp(n.h + ((hold ? tune.rise * (1 - 0.7 * Math.min(1, Math.abs(n.tilt))) : -tune.sink) - (n.kickLeft > 0 ? (tune.drag ?? 0) * Math.min(1, lean) : 0)) * dt, 0, 1);
  if (Math.abs(n.tilt) < LIFT_SAFE) n.good += dt;
  n.slip = Math.abs(n.tilt) > LIFT_EDGE ? n.slip + dt : Math.max(0, n.slip - dt * 0.5);
  if (n.slip >= LIFT_SLIP_S) n.status = "dropped";
  else if (n.h >= 1) n.status = "landed";
  else if (n.t >= 30) n.status = "dropped";
  return n;
}
export const liftQuality = (l: Pick<Lift, "good" | "t">) => (l.t <= 0 ? 0 : Math.min(1, l.good / l.t));

/* ── 심해: 릴 돌리기 ──────────────────────────────────── */
/* 2026-11-14 심해 개편 [사용자: "심해 낚시 관련해서 개선할거 … 너가 제안한 작업들 모두 진행"]
 *  · 수심 연동 — 미끼를 멈춘 깊이(m)에서 힘겨루기를 시작한다. 깊을수록 오래 감아야 한다(deepLen) · 수심계도 그 m 로(예전엔 늘 120m)
 *  · 드랙 — 릴을 반대로 돌리면 줄을 풀어 장력을 빨리 내린다(대신 깊이를 내준다). 파고들 때 '멈추기' 말고 '풀기'도 고를 수 있다
 *  · 심해 릴(장비) — 감는 빠르기 · 초록 칸 폭(reel 단계)
 *  · 대왕오징어 습격 — 500m 넘게 깊은 판에서 드물게(grab) 절반쯤 끌어올렸을 때 긴 예고 뒤 크게 파고든다. 버텨 내면 대물(화면이 cm 를 키운다) */
export type DeepTune = { lo: number; hi: number; reel: number; sink: number; strain: number; ease: number; diveEvery: number; diveLen: number; dive: number; warn: number; wander: number; grab?: boolean; /** 초록 빠르기로 감는 동안에도 오르는 장력(배 위 낚시 — 물고기 힘 대 줄. 없으면 0 = 심해 낚시 그대로) */ band?: number };
export type DeepStatus = "on" | "landed" | "snapped" | "slack" | "escaped";
/** grab — 0 습격 없음 · 1 기다림 · 2 예고 중 · 3 파고드는 중 · 4 버텨 냈다 */
export type Deep = { depth: number; tension: number; t: number; idle: number; diveLeft: number; warnLeft: number; nextDive: number; good: number; rngState: number; status: DeepStatus; grab?: number };
/** 예전 고정 수심계 — 수심을 모를 때(옛 판) */
export const DEEP_METERS = 120;
/** 깊이(m)에 따른 감는 길이 배수 — 예전 기준 120m 가 1배, 10m 0.75배 ~ 1500m 1.44배(대수로 늘어 깊은 판도 견딜 만하다) */
export const deepLen = (meters: number) => clamp(1 + 0.4 * Math.log10(Math.max(1, meters) / DEEP_METERS), 0.75, 1.5);
/** 습격이 일어날 수 있는 깊이 · 확률 */
export const GRAB_METERS = 500, GRAB_CHANCE = 0.12;
/** 천천히(초록 칸에서) 끌어올리면 — 솜씨가 이만큼 넘으면 담기 확률 덤 */
export const DEEP_GENTLE = 0.75, DEEP_GENTLE_BONUS = 0.06;

export function deepTune(d: number, eff: Eff, reel = 0, meters = DEEP_METERS, grab = false): DeepTune {
  eff = soft(eff);
  const rl = clamp(Math.floor(reel), 0, REELS.length - 1), len = deepLen(meters);
  const width = Math.max(0.45, 0.85 - d * 0.04 + eff.line * 0.004) + rl * 0.04;
  const lo = 0.85 + d * 0.035;
  return {
    lo,
    hi: lo + width,
    reel: ((0.12 * (1 + eff.power * 0.035)) / (1 + d * 0.1)) * (1 + rl * 0.12) / len,
    sink: 0.05 * (1 + d * 0.04) / len,
    strain: (0.95 * (1 + d * 0.09)) / (1 + eff.line * 0.03),
    ease: 0.5,
    diveEvery: Math.max(3.6, 6.5 - d * 0.2),
    diveLen: 0.8 + d * 0.05,
    dive: (0.05 * (1 + d * 0.08)) / len,
    warn: Math.max(0.35, 0.65 - d * 0.03),
    wander: Math.min(0.28, 0.1 + d * 0.05),
    ...(grab ? { grab: true } : {}),
  };
}
export function startDeep(seed: number, tune: DeepTune): Deep {
  const r = rng(seed);
  return { depth: 1, tension: 0.25, t: 0, idle: 0, diveLeft: 0, warnLeft: 0, nextDive: tune.diveEvery * (0.7 + r() * 0.5), good: 0, rngState: (seed * 41 + 3) >>> 0, status: "on", grab: tune.grab ? 1 : 0 };
}
/** 지금 초록 속도(초당 바퀴) — 천천히 오르내려서 손을 계속 맞춰야 한다 */
export function deepBand(de: Pick<Deep, "t">, tune: DeepTune) {
  const m = Math.sin(de.t * 0.55) * tune.wander;
  return { lo: Math.max(0.55, tune.lo + m), hi: Math.max(0.55, tune.lo + m) + (tune.hi - tune.lo) };
}
/** 습격 중인가(예고 · 파고들기) */
export const deepGrabbing = (de: Pick<Deep, "grab">) => de.grab === 2 || de.grab === 3;
/** rps = 감는 쪽 초당 바퀴, back = 반대로 돌리는(줄 푸는) 초당 바퀴 */
export function stepDeep(de: Deep, dt: number, rps: number, tune: DeepTune, back = 0): Deep {
  if (de.status !== "on") return de;
  const n = { ...de, t: de.t + dt };
  const band = deepBand(n, tune);
  const spinning = rps > 0.18;
  const releasing = back > 0.18;
  // 대왕오징어 습격 — 절반쯤 끌어올렸을 때(다른 파고들기 · 예고가 없을 때) 긴 예고 뒤 크게 파고든다
  if (n.grab === 1 && n.depth < 0.55 && n.diveLeft <= 0 && n.warnLeft <= 0) { n.grab = 2; n.warnLeft = tune.warn * 1.8; }
  const big = n.grab === 3;
  if (n.diveLeft > 0) {
    // 파고드는 중 — 돌리면 줄이 끊어진다. 멈추고 버티거나, 반대로 돌려 줄을 풀어 장력을 내린다(깊이를 더 내준다)
    n.diveLeft = Math.max(0, n.diveLeft - dt);
    n.depth += tune.dive * (big ? 1.6 : 1) * dt * (releasing ? 1.4 : 1);
    n.tension += spinning ? tune.strain * (big ? 1.5 : 1) * (1.5 + rps * 0.5) * dt : -(releasing ? tune.ease * (2.2 + back) : tune.ease * (big ? 0.6 : 1)) * dt;
    n.idle = 0;
    if (n.diveLeft <= 0 && n.grab === 3) n.grab = 4;
  } else if (n.warnLeft > 0) {
    n.warnLeft = Math.max(0, n.warnLeft - dt);
    if (n.warnLeft <= 0) {
      const r = rng(n.rngState);
      n.rngState = (n.rngState * 31 + 23) >>> 0;
      const grabNow = n.grab === 2;
      n.diveLeft = tune.diveLen * (0.8 + r() * 0.4) * (grabNow ? 2.6 : 1);
      n.nextDive = tune.diveEvery * (0.75 + r() * 0.5);
      if (grabNow) n.grab = 3;
    }
  } else {
    n.nextDive -= dt;
    if (n.nextDive <= 0) n.warnLeft = tune.warn;
  }
  if (n.diveLeft <= 0) {
    if (releasing) {
      // 줄을 푼다 — 장력이 빨리 내려가고 물고기는 조금 내려간다
      n.tension -= tune.ease * (1.6 + back * 0.6) * dt;
      n.depth += tune.sink * (1 + back) * dt;
      n.idle = 0;
    } else if (rps > band.hi) {
      n.tension += tune.strain * (0.28 + (rps - band.hi) * 0.6) * dt;
      n.depth -= tune.reel * 1.15 * dt;
    } else if (rps >= band.lo) {
      n.tension += ((tune.band ?? 0) - tune.ease * 0.4) * dt;
      n.depth -= tune.reel * dt;
      n.good += dt;
    } else {
      n.tension -= tune.ease * dt;
      n.depth += tune.sink * (1 - rps / band.lo) * dt;
    }
    if (!releasing) n.idle = spinning ? 0 : n.idle + dt;
  }
  n.tension = clamp(n.tension, 0, 1.2);
  if (n.tension >= 1) n.status = "snapped";
  else if (n.depth <= 0) n.status = "landed";
  else if (n.idle >= 3.2) n.status = "slack";
  else if (n.depth >= 1.25 || n.t >= 120) n.status = "escaped";
  return n;
}
export const deepQuality = (de: Pick<Deep, "good" | "t">) => (de.t <= 0 ? 0 : Math.min(1, de.good / de.t));
/** 습격을 버텨 낸 판 — 대물(cm 1.25배) */
export const deepSurvivedGrab = (de: Pick<Deep, "grab" | "status">) => de.status === "landed" && de.grab === 4;

/* ── 뜰채 v2: 몰아서 건지기 + 여울 포켓 · 물살 · 휘두르기 대시 · 황금 거품 (2026-11-27) ──
 * 기존 몰아서 건지기(길 · 구석 몰이)의 철학은 유지하면서 공간 전략과 손맛을 강화한 v2:
 *  · 여울 포켓(pockets): 수면의 얕은 여울 구역 2곳 — 몰아넣으면 물고기가 느려지고 1.45배 빠르게 붙잡힌다.
 *  · 물살(flow): 판마다 흐르는 은은한 물살 — 순방향으로 몰면 그물이 더 민첩하다.
 *  · 휘두르기 대시(triggerHerdDash): 2.6초 쿨타임으로 짧은 돌진 + 물결 충격(0.65초 기절 · 스태미나 감소).
 *  · 황금 거품(bubble): 수면에 떠오르는 거품을 스치면 주변 물고기를 잠시 유인 + 남은 시간 +2초 · 솜씨 보너스. */
export const HERD_TIME_S = 25;
export const HERD_DASH_CD = 2.6;
export const HERD_VORTEX_CD = 3.6;
export const HERD_DASH_LEN = 0.26;
export const HERD_DASH_MULT = 2.85;
/** 물고기가 헤엄치는 수면 칸(화면 비율) — 예전 뜰채와 같은 칸. 세로 거리는 1.25 를 곱해 잰다(4:5) */
export const HERD_AREA = { x: [0.12, 0.88], y: [0.46, 0.86] } as const;
const HERD_STEP = 1 / 60;
const HY = 1.25;
export type HerdTune = { netSpeed: number; netR: number };
export type HerdPocket = { x: number; y: number; r: number };
export type HerdBubble = { x: number; y: number; r: number; life: number; maxLife: number };
export type HerdFish = { id: number; haul: FishCatch; x: number; y: number; vx: number; vy: number; stam: number; dwell: number; need: number; flee: number; fleeR: number; tire: number; wx: number; wy: number; ph: number; side: number; stun?: number };
export type HerdStatus = "on" | "caught" | "out";
export type HerdShock = { x: number; y: number; left: number; max: number; hits: number };
export type HerdVortex = { x: number; y: number; r: number; left: number; max: number; caught: number };
export type Herd = {
  t: number; left: number; nx: number; ny: number; fish: HerdFish[]; status: HerdStatus; caught: number; quality: number; acc: number;
  pockets?: HerdPocket[];
  flow?: { x: number; y: number };
  dashCd?: number; dashLeft?: number; dashDx?: number; dashDy?: number;
  shock?: HerdShock | null; dashHits?: number; lastHitCount?: number;
  vortex?: HerdVortex | null; vortexCd?: number; combo?: number; vortexCount?: number;
  bubble?: HerdBubble | null; nextBubble?: number;
  lureAt?: { x: number; y: number; left: number } | null;
  bonuses?: number; rngState?: number;
};

export function herdTune(netTier: number, eff: Eff): HerdTune {
  eff = soft(eff);
  return { netSpeed: 0.3 * (1 + eff.power * 0.012), netR: netRadius(netTier) * 1.05 + eff.line * 0.0006 };
}
/** 판을 연다 — 물고기 4~5마리, 그물은 아래 가운데 물가, 여울 포켓 2곳 · 물살 생성 */
export function startHerd(spot: FishSpot, luck: number, bait: number, seed: number, when?: FishMoment, eventDone?: readonly string[]): Herd {
  const r = rng(seed);
  const n = 4 + (luck >= 20 ? 1 : 0);
  const fish = Array.from({ length: n }, (_, id): HerdFish => {
    const haul = rollCatch(spot, luck, 0.5, (seed + (id + 1) * 7919) >>> 0, { bait, method: "scoop", junk: true, when, eventDone });
    const d = haul.difficulty;
    const junk = !!haul.junk;
    return {
      id, haul,
      x: 0.25 + r() * 0.5, y: 0.5 + r() * 0.2, vx: 0, vy: 0, stam: 1, dwell: 0,
      need: junk ? 0.45 : 0.75 + d * 0.07,
      // 흔한 물고기(d 1~1.5)는 그물과 비슷한 빠르기 — 쫓아도 잡힌다. 귀할수록 빠르고 일찍 눈치챈다
      flee: junk ? 0.08 : 0.34 + d * 0.03,
      fleeR: junk ? 0.1 : 0.2 + d * 0.012,
      // 귀할수록 덜 지친다 — 쫓기만 해서는(지쳐서 붙잡히기) 시간 안에 못 건진다. 물가 · 여울로 몰아야 한다
      tire: junk ? 0.2 : 0.075 / (1 + d * 0.14),
      wx: 0.4 + r() * 0.5, wy: 0.5 + r() * 0.6, ph: r() * 6.28, side: r() < 0.5 ? -1 : 1, stun: 0,
    };
  });
  // 여울 포켓 2곳 — 중앙(0.5, 0.66)과 대기 자리(0.5, 0.8)를 피해 좌우 가장자리 쪽에 배치
  const flip = r() < 0.5 ? 1 : -1;
  const pockets: HerdPocket[] = [
    { x: flip > 0 ? 0.22 + r() * 0.06 : 0.72 + r() * 0.06, y: 0.53 + r() * 0.05, r: 0.075 },
    { x: flip > 0 ? 0.72 + r() * 0.06 : 0.22 + r() * 0.06, y: 0.74 + r() * 0.05, r: 0.075 },
  ];
  const fang = r() * Math.PI * 2;
  const flow = { x: Math.cos(fang) * 0.035, y: Math.sin(fang) * 0.022 };
  return {
    t: 0, left: HERD_TIME_S, nx: 0.5, ny: 0.8, fish, status: "on", caught: -1, quality: 0, acc: 0,
    pockets, flow, dashCd: 0, dashLeft: 0, dashDx: 0, dashDy: 0, shock: null, dashHits: 0, lastHitCount: 0,
    vortex: null, vortexCd: 0, combo: 0, vortexCount: 0,
    bubble: null, nextBubble: 4.5, lureAt: null, bonuses: 0, rngState: (seed * 53 + 17) >>> 0,
  };
}
/** 구석 — 두 벽까지 이만큼 안(거리 단위) */
export const HERD_PIN = 0.07;
/** 이만큼 지치면 트인 물에서도 붙잡힌다 */
export const HERD_TIRED = 0.2;
/** 구석에 몰렸나 — 가로 벽과 세로 벽 둘 다에 붙었다(벽 하나면 벽을 따라 미끄러져 빠져나간다) */
export const herdPinned = (f: Pick<HerdFish, "x" | "y">) =>
  Math.min(f.x - HERD_AREA.x[0], HERD_AREA.x[1] - f.x) <= HERD_PIN && Math.min((f.y - HERD_AREA.y[0]) * HY, (HERD_AREA.y[1] - f.y) * HY) <= HERD_PIN;
/** 여울 포켓 안에 들어왔나 */
export const herdInPocket = (f: Pick<HerdFish, "x" | "y">, pockets?: readonly HerdPocket[]) =>
  !!pockets?.some((p) => Math.hypot(f.x - p.x, (f.y - p.y) * HY) <= p.r);
/** 그물 중심과의 거리(세로 1.25 배) */
export const herdDist = (f: Pick<HerdFish, "x" | "y">, x: number, y: number) => Math.hypot(f.x - x, (f.y - y) * HY);

/** 뜰채 v3: 올가미 회오리 발동(순수) — 3.6초 쿨타임. 살아 있는 물고기만 중앙으로 55% 강력 흡입 + 1.45초 대량 기절 + 포획 찬스 점프(쓰레기는 바깥으로 밀어냄) */
export function triggerHerdVortex(s: Herd, cx: number, cy: number, r: number): Herd {
  if (s.status !== "on" || (s.vortexCd ?? 0) > 0) return s;
  const [x0, x1] = HERD_AREA.x, [y0, y1] = HERD_AREA.y;
  const vx = clamp(cx, x0, x1), vy = clamp(cy, y0, y1);
  const vr = clamp(r, 0.16, 0.27);
  let caught = 0;
  const fish = s.fish.map((f) => {
    const nf = { ...f };
    if (herdDist(f, vx, vy) <= vr) {
      if (f.haul.junk) {
        // 쓰레기는 회오리 바깥으로 살짝 밀어내 억울한 쓰레기 포획을 줄인다
        const jdx = nf.x - vx, jdy = (nf.y - vy) * HY;
        const jd = Math.hypot(jdx, jdy) || 1;
        nf.x = clamp(nf.x + (jdx / jd) * 0.06, x0, x1);
        nf.y = clamp(nf.y + ((jdy / jd) * 0.06) / HY, y0, y1);
      } else {
        nf.stun = Math.max(nf.stun ?? 0, 1.45);
        nf.stam = Math.max(0, nf.stam - 0.45);
        // 소용돌이 중앙으로 55% 강력 흡입 + 포획 찬스(최대 85%까지 점프 → 덮치기/슬램으로 마무리!)
        nf.x = clamp(nf.x + (vx - nf.x) * 0.55, x0, x1);
        nf.y = clamp(nf.y + (vy - nf.y) * 0.55, y0, y1);
        nf.dwell = Math.min(nf.need * 0.85, nf.dwell + nf.need * 0.42);
        caught++;
      }
    }
    return nf;
  });
  return {
    ...s,
    fish,
    vortex: { x: vx, y: vy, r: vr, left: 1.25, max: 1.25, caught },
    vortexCd: HERD_VORTEX_CD,
    combo: (s.combo ?? 0) + (caught > 0 ? 1 : 0),
    vortexCount: (s.vortexCount ?? 0) + (caught > 0 ? 1 : 0),
    dashCd: caught > 0 ? Math.min(s.dashCd ?? 0, 0.25) : s.dashCd,
  };
}

/** 뜰채 v3: 휘두르기 슬램 대시 발동(순수) — 쿨타임이 0이면 돌진 + 와류 흡입 + 기절/몰린 물고기 즉시 포획 점프 */
export function triggerHerdDash(s: Herd, tx: number, ty: number, tune: HerdTune): Herd {
  if (s.status !== "on" || (s.dashCd ?? 0) > 0) return s;
  const gx = clamp(tx, HERD_AREA.x[0], HERD_AREA.x[1]), gy = clamp(ty, HERD_AREA.y[0], HERD_AREA.y[1]);
  let dx = gx - s.nx, dy = (gy - s.ny) * HY, dl = Math.hypot(dx, dy);
  if (dl < 0.025) {
    // 손가락이 그물 바로 위일 때(버튼 탭 · 제자리 더블탭)는 가장 가까운 물고기 쪽으로 돌진
    const real = s.fish.filter((f) => !f.haul.junk);
    const pool = real.length ? real : s.fish;
    let best: HerdFish | null = null, bestD = Infinity;
    for (const f of pool) {
      const fd = herdDist(f, s.nx, s.ny);
      if (fd < bestD) { bestD = fd; best = f; }
    }
    if (best && bestD > 1e-4) {
      dx = best.x - s.nx; dy = (best.y - s.ny) * HY; dl = Math.hypot(dx, dy);
    } else {
      dx = 0; dy = -1; dl = 1;
    }
  }
  dx /= dl; dy /= dl;
  const hitR = tune.netR * 1.75;
  const [x0, x1] = HERD_AREA.x, [y0, y1] = HERD_AREA.y;
  let hits = 0;
  const fish = s.fish.map((f) => {
    const nf = { ...f };
    if (herdDist(f, s.nx, s.ny) <= hitR) {
      const wasVulnerable = (f.stun ?? 0) > 0 || herdPinned(f) || herdInPocket(f, s.pockets) || f.stam < HERD_TIRED;
      nf.stun = Math.max(nf.stun ?? 0, 0.85);
      nf.stam = Math.max(0, nf.stam - 0.3);
      // 와류 흡입: 물결 충격에 걸린 물고기가 그물 쪽으로 끌려온다
      nf.x = clamp(nf.x + (s.nx - nf.x) * 0.28, x0, x1);
      nf.y = clamp(nf.y + (s.ny - nf.y) * 0.28, y0, y1);
      if (!f.haul.junk) {
        hits++;
        // 이미 기절 · 몰림 · 지침 상태면 슬램 한 방에 포획 게이지 65% 점프!
        if (wasVulnerable) nf.dwell += nf.need * 0.65;
      }
    }
    return nf;
  });
  return {
    ...s,
    fish,
    dashCd: HERD_DASH_CD,
    dashLeft: HERD_DASH_LEN,
    dashDx: dx,
    dashDy: dy,
    shock: { x: s.nx, y: s.ny, left: 0.44, max: 0.44, hits },
    dashHits: (s.dashHits ?? 0) + hits,
    lastHitCount: hits,
    combo: hits > 0 ? (s.combo ?? 0) + 1 : 0,
  };
}

function herdTick(h: Herd, tx: number, ty: number, tune: HerdTune) {
  const dt = HERD_STEP;
  h.t += dt;
  h.left -= dt;
  if ((h.dashCd ?? 0) > 0) h.dashCd = Math.max(0, (h.dashCd ?? 0) - dt);
  if ((h.vortexCd ?? 0) > 0) h.vortexCd = Math.max(0, (h.vortexCd ?? 0) - dt);
  if (h.shock) {
    h.shock = h.shock.left - dt > 0 ? { ...h.shock, left: h.shock.left - dt } : null;
  }
  if (h.vortex) {
    h.vortex = h.vortex.left - dt > 0 ? { ...h.vortex, left: h.vortex.left - dt } : null;
  }
  if (h.lureAt) {
    h.lureAt = h.lureAt.left - dt > 0 ? { ...h.lureAt, left: h.lureAt.left - dt } : null;
  }
  // 황금 거품 주기 생성 & 수명 처리
  if (h.bubble) {
    const life = h.bubble.life - dt;
    if (life <= 0) { h.bubble = null; h.nextBubble = 5.5; }
    else h.bubble = { ...h.bubble, life };
  } else if (h.nextBubble !== undefined) {
    h.nextBubble -= dt;
    if (h.nextBubble <= 0) {
      const r = rng(h.rngState ?? 13);
      h.rngState = ((h.rngState ?? 13) * 31 + 23) >>> 0;
      h.bubble = { x: 0.24 + r() * 0.52, y: 0.50 + r() * 0.20, r: 0.055, life: 5.5, maxLife: 5.5 };
    }
  }
  // 그물 — 대시 중이면 빠른 돌진, 평소엔 손가락 쪽으로(물살 순방향 보너스)
  const gx = clamp(tx, HERD_AREA.x[0], HERD_AREA.x[1]), gy = clamp(ty, HERD_AREA.y[0], HERD_AREA.y[1]);
  const [x0, x1] = HERD_AREA.x, [y0, y1] = HERD_AREA.y;
  const flow = h.flow ?? { x: 0, y: 0 };
  if ((h.dashLeft ?? 0) > 0) {
    h.dashLeft = Math.max(0, (h.dashLeft ?? 0) - dt);
    const sp = tune.netSpeed * HERD_DASH_MULT * dt;
    h.nx = clamp(h.nx + (h.dashDx ?? 0) * sp, x0, x1);
    h.ny = clamp(h.ny + ((h.dashDy ?? 0) * sp) / HY, y0, y1);
    // 대시 도중 정통으로 스치면 즉시 기절 + 포획 점프 + 쿨타임 대폭 단축(-1.1초)
    const hitR = tune.netR * 1.42;
    let midHits = 0;
    for (const f of h.fish) {
      if ((f.stun ?? 0) <= 0 && herdDist(f, h.nx, h.ny) <= hitR) {
        const wasVuln = herdPinned(f) || herdInPocket(f, h.pockets) || f.stam < HERD_TIRED;
        f.stun = 0.72;
        f.stam = Math.max(0, f.stam - 0.25);
        if (!f.haul.junk) {
          midHits++;
          if (wasVuln) f.dwell += f.need * 0.55;
        }
      }
    }
    if (midHits > 0) {
      h.dashHits = (h.dashHits ?? 0) + midHits;
      h.lastHitCount = midHits;
      h.combo = (h.combo ?? 0) + 1;
      h.dashCd = Math.max(0.35, (h.dashCd ?? 0) - 1.1);
      h.shock = { x: h.nx, y: h.ny, left: 0.42, max: 0.42, hits: midHits };
    }
  } else {
    const ex = gx - h.nx, ey = (gy - h.ny) * HY, ed = Math.hypot(ex, ey);
    const align = ed > 1e-6 ? ((ex / ed) * flow.x + (ey / ed) * flow.y * HY) : 0;
    const spMul = 1 + clamp(align * 3.2, -0.05, 0.14);
    const step = Math.min(ed, tune.netSpeed * spMul * dt);
    if (ed > 1e-6) { h.nx += (ex / ed) * step; h.ny += (ey / ed) * step / HY; }
  }
  // 그물이 황금 거품에 닿으면 톡 터짐 → 주변 물고기 유인 + 시간 +2초 보너스!
  if (h.bubble && Math.hypot(h.nx - h.bubble.x, (h.ny - h.bubble.y) * HY) <= tune.netR + h.bubble.r * 0.7) {
    h.lureAt = { x: h.bubble.x, y: h.bubble.y, left: 1.2 };
    h.left = Math.min(HERD_TIME_S, h.left + 2.0);
    h.bonuses = (h.bonuses ?? 0) + 1;
    h.bubble = null;
    h.nextBubble = 6.0;
  }
  const effNetR = tune.netR * ((h.combo ?? 0) >= 2 ? 1.12 : 1);
  for (const f of h.fish) {
    if ((f.stun ?? 0) > 0) f.stun = Math.max(0, (f.stun ?? 0) - dt);
    const inPkt = herdInPocket(f, h.pockets);
    const stunned = (f.stun ?? 0) > 0;
    const dx = f.x - h.nx, dy = (f.y - h.ny) * HY, d = Math.hypot(dx, dy) || 1e-6;
    let wx: number, wy: number, sp: number;
    const scared = d < f.fleeR;
    if (h.vortex && !f.haul.junk && herdDist(f, h.vortex.x, h.vortex.y) <= h.vortex.r * 1.15) {
      // 올가미 회오리 활성 중 — 살아 있는 물고기만 소용돌이 중심으로 나선형 흡입
      const vdx = h.vortex.x - f.x, vdy = (h.vortex.y - f.y) * HY;
      const vd = Math.hypot(vdx, vdy) || 1e-6;
      wx = (vdx / vd) * 0.72 + (-vdy / vd) * 0.69;
      wy = (vdy / vd) * 0.72 + (vdx / vd) * 0.69;
      sp = 0.22;
    } else if (stunned) {
      // 대시 물결 충격 — 잠시 제자리에서 허둥댐
      wx = Math.cos(h.t * 18 + f.ph); wy = Math.sin(h.t * 18 + f.ph);
      sp = 0.04;
    } else if (scared) {
      // 달아난다 — 그물 반대쪽 + 물고기마다 정해진 쪽으로 조금 비껴서(늘 똑같이 곧게 달아나지 않게)
      wx = dx / d + (-dy / d) * 0.35 * f.side;
      wy = dy / d + (dx / d) * 0.35 * f.side;
      const m = 0.14, aw = 1.4 * Math.min(1, d / f.fleeR) ** 2;
      if (f.x - x0 < m) wx += (1 - (f.x - x0) / m) * aw;
      if (x1 - f.x < m) wx -= (1 - (x1 - f.x) / m) * aw;
      if ((f.y - y0) * HY < m) wy += (1 - ((f.y - y0) * HY) / m) * aw;
      if ((y1 - f.y) * HY < m) wy -= (1 - ((y1 - f.y) * HY) / m) * aw;
      sp = f.flee * (0.45 + 0.55 * f.stam) * (0.55 + 0.45 * (1 - d / f.fleeR)) * (inPkt ? 0.65 : 1);
      f.stam = Math.max(0, f.stam - dt * f.tire * (inPkt ? 1.35 : 1));
    } else if (h.lureAt && !f.haul.junk) {
      // 황금 거품 터짐 — 호기심에 거품 자리로 모여듦
      wx = h.lureAt.x - f.x; wy = (h.lureAt.y - f.y) * HY;
      sp = 0.14;
      f.stam = Math.min(1, f.stam + dt * 0.03);
    } else {
      // 느긋하게 떠돈다 + 은은한 물살
      wx = Math.sin(h.t * f.wx + f.ph) + flow.x * 6; wy = Math.cos(h.t * f.wy + f.ph * 1.7) * 0.6 + flow.y * 6;
      sp = 0.06;
      f.stam = Math.min(1, f.stam + dt * 0.05);
    }
    const wl = Math.hypot(wx, wy) || 1;
    const vx = (wx / wl) * sp, vy = (wy / wl) * sp;
    const k = Math.min(1, dt * (scared ? 9 : 3));
    f.vx += (vx - f.vx) * k;
    f.vy += (vy - f.vy) * k;
    // 벽 — 막힌 쪽 빠르기는 버리고 벽을 따라 미끄러진다(구석이면 갇힌다)
    let x = f.x + f.vx * dt, y = f.y + (f.vy * dt) / HY;
    if (x < x0) { x = x0; if (f.vx < 0) f.vx = 0; } else if (x > x1) { x = x1; if (f.vx > 0) f.vx = 0; }
    if (y < y0) { y = y0; if (f.vy < 0) f.vy = 0; } else if (y > y1) { y = y1; if (f.vy > 0) f.vy = 0; }
    f.x = x; f.y = y;
    // 트인 물에선 그물 밑으로 빠져나간다 — 구석 · 여울 포켓 · 기절 · 지쳤을 때 붙잡힌다
    const trapped = herdPinned(f) || inPkt || stunned || f.stam < HERD_TIRED;
    const inside = herdDist(f, h.nx, h.ny) <= effNetR && trapped;
    const gain = stunned ? 2.1 : inPkt ? 1.45 : 1;
    f.dwell = inside ? f.dwell + dt * gain : Math.max(0, f.dwell - dt * 1.5);
  }
}
/** dt 만큼 — 손가락이 가리키는 곳(tx, ty, 화면 비율)으로 그물을 끈다. 고정 걸음(1/60초)이라 화면 틱 · 테스트가 같은 결과. 순수 */
export function stepHerd(s: Herd, dt: number, tx: number, ty: number, tune: HerdTune): Herd {
  if (s.status !== "on") return s;
  const h: Herd = { ...s, fish: s.fish.map((f) => ({ ...f })) };
  h.acc += Math.min(0.25, Math.max(0, dt));
  while (h.acc >= HERD_STEP && h.status === "on") {
    h.acc -= HERD_STEP;
    herdTick(h, tx, ty, tune);
    const got = h.fish.findIndex((f) => f.dwell >= f.need);
    if (got >= 0) {
      h.status = "caught";
      h.caught = got;
      // 솜씨 — 빨리 건질수록 + 황금 거품 · 올가미 회오리 · 콤보 보너스
      h.quality = clamp(1.15 - h.t / (HERD_TIME_S * 0.8) + (h.bonuses ?? 0) * 0.08 + (h.vortexCount ?? 0) * 0.12 + Math.min(3, h.combo ?? 0) * 0.04, 0, 1);
    } else if (h.left <= 0) h.status = "out";
  }
  return h;
}
/** 지금 가장 오래 붙잡아 둔 물고기와 그 진행(0~1) */
export function herdBest(h: Herd): { i: number; p: number } {
  let i = -1, p = 0;
  h.fish.forEach((f, k) => { const v = f.dwell / f.need; if (v > p) { p = v; i = k; } });
  return { i, p: Math.min(1, p) };
}

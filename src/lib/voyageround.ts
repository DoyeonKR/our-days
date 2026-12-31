/* 배 위 낚시 한 판(2026-12-16) — 던지기 → 기다림 → 입질 → 챔질 → 힘겨루기 → 건지기의 순서만 안다.
 * 무엇이 무나 · 얼마나 버티나 · 언제 끊기나는 전부 lib/fishing 의 함수다. 화면 · 3D 는 phase 와 값을 읽어 그린다. 순수(시각 · 주사위는 밖에서). */
import { PERFECT_HOOK, castBoost, castCurve, castMeters, castRange, castRating, castScore, fightLevel, fightTune, hookWindowMs, waitPlan, type CastSpin, type Fight, type FishCatch } from "./fishing.ts";
import { deepBand, deepQuality, deepTune, startDeep, stepDeep, type Deep, type DeepTune } from "./fishingmodes.ts";

export type RoundPhase = "idle" | "power" | "fly" | "wait" | "bite" | "fight" | "landed" | "lost";
export type LostWhy = "early" | "late" | "snapped" | "slack" | "escaped" | "ran" | "beyond";
export const LOST_LINE: Readonly<Record<LostWhy, string>> = { early: "앗, 너무 일렀어요. 찌가 쑥 잠길 때 채요", late: "늦었어요. 미끼만 먹고 갔어요", snapped: "줄이 끊어졌어요. 장력 막대가 노랗거나 빨개지면 천천히 돌리거나 잠깐 쉬어요", slack: "릴을 3초 넘게 안 돌려서 바늘이 빠졌어요", escaped: "너무 오래 버텨 놓쳤어요(2분이 넘었어요)", ran: "물고기가 줄을 다 끌고 달아났어요. 멀어질 때는 초록 빠르기로 계속 감아요", beyond: "아직 힘에 부치는 물고기예요. 능력치와 낚싯대를 올리면 끌어올릴 수 있어요" };
/** aim — 던진 방향(몸 앞 기준 라디안) · side — 물고기가 달아나는 쪽(-1 ~ 1, 낚싯대를 반대로 눕히면 줄이 편하다) */
export type Round = { phase: RoundPhase; t: number; power: number; score: number; meters: number; aim: number; wait: number; nibbles: number[]; dip: number; biteMs: number; perfect: boolean; fight: Fight | null; tune: DeepTune | null; /** 릴 돌리기 힘겨루기(2026-12-19) — 심해 낚시의 stepDeep. fight 는 이걸 옮겨 적은 그림용 값 */ deep: Deep | null; /** 고른 초당 바퀴(감기 · 풀기) */ reel: { spin: number; back: number }; /** 휘는 힘(-1~1 · 돌린 방향) — 바나나킥 그림 */ curve: number; side: number; lean: number; quality: number; why: LostWhy | null; seed: number; hits: number; /** 바나나킥 — 힘 꼭대기에서 놓았다(휘어 날아가고 더 멀리) */ kick: boolean; /** 힘겨루기에서 가장 가까이 끌어온 거리 · 그 뒤로 못 줄인 시간(가망 없는 싸움을 일찍 끝낸다) */ best?: number; stall?: number };
export const idleRound = (): Round => ({ phase: "idle", t: 0, power: 0, score: 0, meters: 0, aim: 0, wait: 0, nibbles: [], dip: 0, biteMs: 0, perfect: false, fight: null, tune: null, side: 0, lean: 0, quality: 0, why: null, seed: 0, hits: 0, kick: false, deep: null, reel: { spin: 0, back: 0 }, curve: 0 });
/* 던지기(2026-12-19 [사용자: "던지기도 하면 동글동글 스와이프해서 던졌던 방식으로"]) — 예전 낚시 화면의 돌려 던지기 그대로(lib/fishing 의 stepSpin · castScore · castBoost).
 *  누른 채 손가락을 빙글빙글 돌리면 힘(energy)이 차고, 가득 찬 순간 위로 휙 튕기며 놓으면 멀리 · 바나나킥. 그냥 눌렀다 떼면 바닥(0.4)만큼 던진다.
 *  돌리기 상태는 화면이 손가락에서 잰다(traceMove · traceTick · traceRelease) — 여기는 그 값을 받는다. power 는 힘 막대 · 상대 화면의 몸짓용(= energy) */
export const FLY_S = 1.15;
export const charge = (r: Round): Round => (r.phase === "idle" ? { ...idleRound(), phase: "power" } : r);
/** 바나나킥 — 예전 낚시의 한마디와 같은 기준(castRating). 시즌 미션 '바나나킥'이 이걸로 찬다 */
export const isKick = (score: number, turns: number, boost: number) => castRating(score, turns, boost).includes("바나나킥");
/** 퍼펙트 바나나킥 — 같은 바다 사람에게 자랑하는 던지기(seaphrases.KICK_BRAG) */
export const isPerfectKick = (score: number, turns: number, boost: number) => isKick(score, turns, boost) && castRating(score, turns, boost).startsWith("퍼펙트");
/** 놓았다 — 이때 물고기를 뽑는다(부르는 쪽이 score 로 rollCatch). spin = 튕김 앞의 돌리기 상태 · flick = 튕긴 빠르기(px/ms) */
export function release(r: Round, o: { rod: number; power: number; aim: number; seed: number; waitScale: number; spin: CastSpin; flick: number }): Round {
  if (r.phase !== "power") return r;
  const score = castScore(o.spin, o.flick), boost = castBoost(o.spin, o.flick), kick = isKick(score, o.spin.turns, boost), plan = waitPlan(o.seed, o.waitScale);
  return { ...r, phase: "fly", t: 0, score, kick, curve: castCurve(o.spin), meters: castMeters(score, castRange(o.rod, o.power), boost), aim: o.aim, wait: plan.waitMs / 1000, nibbles: plan.nibbles.map((n) => n / 1000), seed: o.seed };
}
const lose = (r: Round, why: LostWhy): Round => ({ ...r, phase: "lost", t: 0, why });
/** 눌렀다 — 기다리는 중이면 일렀고, 입질이면 걸린다. reel = 산 심해 릴 단계(감는 빠르기 · 초록 칸 폭) */
export function strike(r: Round, c: FishCatch, eff: { power: number; line: number }, reel = 0): Round {
  if (r.phase === "wait") return lose(r, "early");
  if (r.phase !== "bite") return r;
  const tune = boatTune(fightLevel(c), eff, reel), deep = startDeep(r.seed, tune);
  return { ...r, phase: "fight", t: 0, perfect: r.t * 1000 <= Math.max(r.biteMs * PERFECT_HOOK, PERFECT_MIN_MS), tune, deep, fight: asFight(deep), reel: { spin: 0, back: 0 }, side: 0 };
}
/** 배 위 릴 — 심해 다이얼(빠르기 칸 · 파고들기 · 줄 풀기)에 예전 배 위 힘겨루기의 '물고기 힘 대 장비'를 얹는다.
 *  심해 수치만 쓰면 장비가 아무 소용 없었다(사람 흉내로 울릉도 맨손도 100%). 감는 빠르기 · 달아나기는 fightTune 의 reel · run(힘 · 물고기),
 *  초록 칸으로 감아도 오르는 장력(band)은 tensionUp(줄 · 물고기) — 약한 장비면 쉬어 가며 감아야 해서 큰 물고기는 달아난다.
 *  BOAT_BAND 1.15 — 사람 흉내(0.3초 늦게 · 빠르기 ±30%)로 울릉도 맨손 약 1할 · Lv.18 장비 거의 다(예전 누르기 방식의 맨손 3 ~ 9%)
 *  BOAT_TIGHT 2 · BOAT_CALM 0.92(2026-12-21 [사용자: "밸런스까지 전부"]) — 초록 빠르기로만 감으면(화면 안내 그대로) 첫 물고기부터 줄이 끊겼다(모의 실행 0%).
 *   초록 칸 장력 = (tensionUp × 1.15) × 2 − 0.92 — 물고기 힘에 견줘 줄(line)이 넉넉하면 초록으로만 감아도 장력이 거의 안 오르고(첫 낚시터 · 레벨에 맞게 능력치를 찍은 사람),
 *   모자랄수록 두 배로 빨리 올라 쉬어 가며 감아야 한다. 능력치를 안 찍으면 울릉도부터는 서두르는 손으로 거의 못 낚는다(사람 흉내 모의 실행) */
export const BOAT_BAND = 1.15, BOAT_REEL = 1.3, BOAT_TIGHT = 2, BOAT_CALM = 0.92;
/** 가망 없는 싸움 — 이 초 동안 가장 가까이 끌어온 거리를 0.03 넘게 못 줄이면 놓아 준다(예전엔 2분 시간 끝까지 끌려다녔다) */
export const STALL_S = 15;
/** 장력이 높다는 안내(2026-12-21) — 0.68 을 넘으면 켜고 0.5 아래로 내려와야 끈다(경계에서 안내가 깜박이지 않게). 화면 아래 글 · 릴 다이얼 꼬리표가 같이 본다 */
/** 바다를 만져서 챔질하기(2026-12-21) — 입질(bite) 때는 누르는 순간 챈다. 기다리는 동안(wait)은 화면을 끌어 둘러보다 일찍 채는 일이 잦아,
 *  움직이지 않은 짧은 톡(10px · 0.35초 안)만 챔질로 친다 — 끌기는 둘러보기다 */
export const TAP_PX = 10, TAP_MS = 350;
export const sceneTapStrikes = (phase: RoundPhase, movedPx: number, ms: number) => (phase === "wait" || phase === "bite") && movedPx < TAP_PX && ms < TAP_MS;
/** '다시 던지기'를 누른 뒤 이만큼은 던지기 단추를 안 받는다 — 두 번 누르면 바로 다음 던지기가 시작됐다(2026-12-21) */
export const AGAIN_GUARD_MS = 400;
/** 완벽한 챔질의 바닥(2026-12-21) — 입질 창의 45% 라 뒤 낚시터(창 600 ~ 700ms)에선 270 ~ 320ms 안에 눌러야 해, 폰 터치 지연 · 사람 반응(약 250ms)으로 거의 못 했다.
 *  바다 여행에선 380ms 보다 짧아지지 않는다(첫 낚시터는 원래 450ms 남짓이라 그대로). */
export const PERFECT_MIN_MS = 380;
/** 바다 여행 입질 창의 바닥(2026-12-21) — 3D 화면 · 폰 터치 지연에서 380 ~ 490ms(희귀어 · 심해 · 갈라파고스)는 보고 눌러도 이미 '늦었어요'였다.
 *  완벽한 챔질 바닥(380ms) 뒤에도 챔질할 여유가 남도록 최소 700ms 를 준다(초반 낚시터 800 ~ 1000ms 는 그대로) */
export const BITE_MIN_MS = 700;
/** 스페이스로 던질 때의 튕김(2026-12-21) — 키를 누르고 있으면 저절로 고르게 돌고 놓을 때 튕김 만점(KEY_FLICK)이라, 키보드로는 늘 가장 멀리 · '퍼펙트'였다.
 *  바다 여행에선 만점의 70% — 튕김 덤(castBoost 는 70% 넘는 몫부터)이 없고 점수도 손가락 만점보다 낮다. 옛 낚시 화면은 그대로 */
export const VOY_KEY_FLICK = 1.6 * 0.7;
/** 바다 여행 낚시터의 깊이(m) — 찌낚시라 깊이를 따로 안 고른다. 심해 탐사선 부품(minDepth 1000)이 바다 여행에서 아예 안 걸렸다(2026-12-21) */
export const seaDepthM = (spot: string) => (spot === "abyss" ? 2000 : 0);
export const tense = (was: boolean, tension: number) => (was ? tension > 0.5 : tension > 0.68);
/** 옛 심해 낚시에서 산 릴 — 단계마다 감기 +12%(최대 4단계 +48%). 바다 여행 가게는 릴을 팔지 않지만 산 릴은 그대로 든다 · 장비 탭이 이 값을 보여 준다(2026-12-21 [사용자 선택: "그대로 두고 보이게"]) */
export const reelBoost = (reel: number) => Math.max(0, Math.min(4, Math.floor(reel))) * 0.12;
export function boatTune(d: number, eff: { power: number; line: number }, reel = 0): DeepTune {
  const b = deepTune(d, eff, reel), f = fightTune(d, eff);
  return { ...b, reel: f.reel * BOAT_REEL * (1 + reelBoost(reel)), band: Math.max(0, f.tensionUp * BOAT_BAND * BOAT_TIGHT - BOAT_CALM), ease: 0.55, sink: f.run * 0.3, dive: f.run, strain: Math.max(b.strain, f.tensionUp) };
}
/* 힘겨루기 = 릴 돌리기(2026-12-19 [사용자: "낚시는 우리 심해낚시랑 비슷하게 릴 돌리는 방식으로 변경해둬"]) — 심해 낚시의 stepDeep 그대로.
 *  초록 빠르기로 돌리면 감기고, 너무 빠르면 장력이 오르고, 물고기가 파고들 땐 멈추거나 반대로 돌려 줄을 풀고, 3초 넘게 안 돌리면 바늘이 빠진다.
 *  fight(그림 · HUD · 상대 화면이 읽는 값)는 Deep 을 옮겨 적는다 — 남은 거리 = depth, 파고들기 = 차고 나가기(surge) */
const asFight = (d: Deep): Fight => ({ dist: d.depth, tension: d.tension, t: d.t, slack: d.idle, warnLeft: d.warnLeft, event: "surge", surgeLeft: d.diveLeft, nextSurge: d.nextDive, good: d.good, rngState: d.rngState, status: d.status });
/** 손가락이 이번 칸에 돈 각도(라디안) → 고른 초당 바퀴. 손을 멈추면 빨리 멈춘 것으로(심해 화면과 같은 고르기) */
export function stepReel(prev: { spin: number; back: number }, spinAng: number, backAng: number, dt: number) {
  const d = Math.max(0.001, dt), raw = spinAng / (Math.PI * 2) / d, rb = backAng / (Math.PI * 2) / d;
  return { spin: prev.spin + (raw - prev.spin) * Math.min(1, dt * (raw < prev.spin ? 18 : 7)), back: prev.back + (rb - prev.back) * Math.min(1, dt * (rb < prev.back ? 18 : 7)) };
}
/** 지금 초록 빠르기 칸(다이얼이 그린다) */
export const reelBand = (r: Round) => (r.deep && r.tune ? deepBand(r.deep, r.tune) : { lo: 1, hi: 2 });
export function stepRound(r: Round, dt: number, o: { hold: boolean; lean: number; catch: FishCatch | null; line: number; /** 이번 칸에 감는 쪽 · 푸는 쪽으로 돈 각도(라디안) */ spin?: number; back?: number }): Round {
  const t = r.t + dt;
  switch (r.phase) {
    case "power": return { ...r, t };
    case "fly": return t >= FLY_S ? { ...r, phase: "wait", t: 0 } : { ...r, t };
    case "wait": {
      if (t >= r.wait && o.catch) return { ...r, phase: "bite", t: 0, dip: 1, biteMs: Math.max(BITE_MIN_MS, hookWindowMs(fightLevel(o.catch), o.line)) };
      const near = r.nibbles.some((n) => t >= n && t < n + 0.22); return { ...r, t, dip: near ? 0.35 : Math.max(0, r.dip - dt * 3), hits: near && r.dip < 0.2 ? r.hits + 1 : r.hits };
    }
    case "bite": return t * 1000 > r.biteMs ? lose(r, "late") : { ...r, t };
    case "fight": {
      if (!r.deep || !r.tune) return r;
      const reel = stepReel(r.reel, o.spin ?? 0, o.back ?? 0, dt), rps = reel.spin < 0.03 ? 0 : reel.spin, back = reel.back < 0.03 ? 0 : reel.back;
      // 달아나는 쪽 — 천천히 좌우로(그림 · 찌 자리). 파고들 때 더 세게 쏠린다
      const diving = r.deep.diveLeft > 0, want = Math.sin(t * 0.9 + (r.seed % 628) / 100) * 0.7 + Math.sin(t * 0.37 + (r.seed % 97)) * 0.5, side = r.side + (Math.max(-1, Math.min(1, want * (diving ? 1.6 : 1))) - r.side) * Math.min(1, dt * 2.5);
      const deep = stepDeep(r.deep, dt, rps, r.tune, back), fight = asFight(deep);
      const near = deep.depth < (r.best ?? deep.depth + 1) - 0.03, best = near ? deep.depth : (r.best ?? deep.depth), stall = near ? 0 : (r.stall ?? 0) + dt;
      if (deep.status === "on" && stall >= STALL_S) return lose({ ...r, deep, fight, reel, side, best, stall }, "beyond");
      if (deep.status === "on") return { ...r, t, deep, fight, reel, side, lean: 0, best, stall };
      if (deep.status === "landed") return { ...r, phase: "landed", t: 0, deep, fight, reel, side, quality: deepQuality(deep) };
      /* escaped 는 두 까닭이다 — 2분이 넘었거나 줄 끝까지 끌고 갔거나. 예전엔 몇 초 만에 달아나도 "2분이 넘었어요"라고 했다(2026-12-31) */ return lose({ ...r, deep, fight, reel, side }, deep.status === "escaped" && deep.depth >= 1.25 ? "ran" : deep.status);
    }
    case "landed": case "lost": return { ...r, t };
    default: return r;
  }
}

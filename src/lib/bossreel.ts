/* 주인과의 릴 겨루기(2026-12-22 [사용자: "보스전은 예전 낚시의 유산인 것 같은데 신버전 맞춤으로 변경해야해"]).
 *  예전엔 바다 여행에서도 주인만은 옛 낚시 화면의 판(BossRaidGame — 화살표 막기 · 연타)을 3D 바다 위에 덮어 띄웠다. 던지지도 걸지도 않고 그림 한 장과 겨뤘다.
 *  이제 주인도 물고기처럼 릴로 겨룬다 — 같은 다이얼 · 같은 장력 · 같은 파고들기(lib/fishingmodes 의 stepDeep, 배 위 조율 boatTune).
 *
 *  바뀌지 않는 것(정산 · 저장은 lib/bossraid · lib/fishing 그대로):
 *   · 한 판에 깎는 양 = chunk × 점수(0~1) · 남은 체력을 다 깎는 순간 토벌 · 하루 도전 횟수 · 쉬는 날 · 둘이 함께 1.5배 · 보상 단계(점수 평균)
 *   · 그래서 결과는 예전 판과 같은 모양(Raid 의 dealt · t · end · away)으로 건넨다 — bossReelRaid
 *  바뀌는 것: 점수를 버는 방법. 한 판(BOSS_REEL_S 초) 동안 가장 가까이 끌어온 거리(1 − depth 의 최고)가 점수다 — 주인이 파고들어 다시 멀어져도 깎은 체력은 돌아오지 않는다(예전 판도 깎은 양은 줄지 않았다).
 *  줄이 끊기거나 바늘이 빠지면 거기까지가 점수다(예전의 '줄이 다 끊긴 판').
 *  순수(시각 · 주사위는 밖에서) */
import type { Raid, RaidTune } from "./bossraid.ts";
import type { Deep, DeepTune } from "./fishingmodes.ts";
import { boatTune } from "./voyageround.ts";

/** 한 판 길이(초) — 예전 판(30초)보다 조금 길다. 릴은 감았다 쉬었다 하는 박자라 30초로는 한 판 몫을 다 못 끌어온다 */
export const BOSS_REEL_S = 40;
/** 초록 빠르기로 한 판의 이만큼을 감으면 한 판 몫(거리 1)을 다 끌어온다 — 나머지는 파고들 때 쉬는 시간 · 장력을 식히는 시간 */
export const BOSS_PACE = 0.66;
/** 화난 주인(기세 1 · 2)은 물고기 난이도로 이만큼씩 더 세다 */
export const BOSS_RAGE = 0.5;
/** 장비가 가르는 몫 — 물고기 릴의 절반. 예전 판은 장비가 조금만 거들었다(막는 틈 · 비틀거림 · 세기 30% 안쪽). 물고기 릴 그대로면 능력치를 안 찍은 사람은 뒤쪽 주인에게 줄만 끊겼다(사람 흉내 0.1 안쪽) */
export const BOSS_GEAR = 0.5;
/** 뒤쪽 주인의 난이도를 눌러 싣는다 — 예전 판은 어느 주인이든 같은 손이면 점수가 비슷했다(주인의 세기는 체력 · 한 판 몫이 가른다).
 *  난이도를 그대로 실으면 뒤쪽 주인은 잘하는 손도 0.86 까지 내려갔다(예전 0.93 ~ 1) — 보상 단계(lib/bossmark)가 한 칸씩 내려간다. 첫 주인(BOSS_BASE)을 넘는 몫의 이만큼만 */
export const BOSS_SLOPE = 0.6, BOSS_BASE = 1.2;
/** 주인은 물고기보다 자주 파고든다(파고드는 사이를 이만큼으로) */
export const BOSS_DIVE_EVERY = 0.9;

/** 주인 릴 조율 — 초록 칸 폭 · 장력 · 파고들기는 물고기와 같은 식(주인의 난이도 · 내 힘 · 줄 · 릴), 끌려오는 빠르기만 한 판 길이에 맞춘다.
 *  power = 예전 판의 '세기'(raidTune.power, 힘 능력치가 높을수록 1 보다 크다) — 힘이 좋으면 같은 시간에 더 끌어온다 */
export function bossReelTune(difficulty: number, phase: 0 | 1 | 2, eff: { power: number; line: number }, reel = 0, power = 1): DeepTune {
  const d = Math.max(0, difficulty), b = boatTune((d > BOSS_BASE ? BOSS_BASE + (d - BOSS_BASE) * BOSS_SLOPE : d) + phase * BOSS_RAGE, eff, reel), pull = power / (BOSS_REEL_S * BOSS_PACE);
  return { ...b, reel: pull, dive: pull, sink: pull * 0.3, diveEvery: b.diveEvery * BOSS_DIVE_EVERY, band: (b.band ?? 0) * BOSS_GEAR, strain: b.strain * (BOSS_GEAR + (1 - BOSS_GEAR) * 0.5) };
}

export type BossReelEnd = "time" | "down" | "kill";
/** 이 판에서 끌어와야 하는 거리 — 남은 체력이 한 판 몫보다 적으면 그만큼만 끌어오면 토벌이다 */
export const bossReelGoal = (hp: number, chunk: number) => (chunk > 0 ? Math.min(1, Math.max(0, hp) / chunk) : 1);
/** 다 끌어온 것으로 치는 여유 — 물고기 릴은 거리 0 에서 스스로 '건졌다'로 넘어간다. 주인은 그 전에 여기서 판을 끝낸다(화면이 0.08초마다 본다) */
export const BOSS_REACH = 0.012;
/** 지금까지 끌어온 거리(0~1) */
export const bossReelPull = (d: Pick<Deep, "depth">) => { const p = Math.min(1, Math.max(0, 1 - d.depth)); return p >= 1 - BOSS_REACH ? 1 : p; };
/** 판이 끝났나 — 다 끌어왔다(토벌이거나 한 판 몫을 다 깎았다) · 시간이 다 됐다 · 줄이 끊기거나 바늘이 빠졌다. 아직이면 null */
export function bossReelEnd(d: Pick<Deep, "depth" | "status" | "t">, hp: number, chunk: number): BossReelEnd | null {
  const goal = bossReelGoal(hp, chunk);
  if (bossReelPull(d) >= goal - BOSS_REACH || d.status === "landed") return hp <= chunk + 1e-9 ? "kill" : "time";
  if (d.status !== "on") return "down";
  return d.t >= BOSS_REEL_S ? "time" : null;
}
/** 가장 가까이 끌어온 거리를 잇는다 — 판을 도는 쪽(화면 · 시험)이 매 걸음 부른다 */
export const bossReelBest = (best: number, d: Pick<Deep, "depth">) => Math.max(best, bossReelPull(d));
/** 가장 가까이 끌어온 거리로 본 판(정산 · 체력 표시에 건넨다) */
export const bossReelAt = (best: number, t: number): Pick<Deep, "depth" | "t"> => ({ depth: 1 - Math.min(1, Math.max(0, best)), t });
/** 화면에 보여 줄 지금 체력 — 끌어온 만큼 깎인다 */
export const bossReelHp = (d: Pick<Deep, "depth">, hp: number, chunk: number) => Math.max(0, hp - chunk * bossReelPull(d));
/** 정산에 건넬 예전 판 모양의 결과 — dealt ÷ need 가 점수(raidScore), 토벌 판은 빠르기(raidKillPace)를 한 판 길이로 잰다. away = 앱이 숨어 끝난 판 */
export function bossReelRaid(d: Pick<Deep, "depth" | "t">, tune: RaidTune, seed: number, end: BossReelEnd, away = false): Pick<Raid, "dealt" | "tune" | "t" | "end" | "seed"> & { away?: boolean } {
  return { dealt: bossReelPull(d) * tune.need, tune: { ...tune, dur: BOSS_REEL_S }, t: d.t, end, seed, ...(away ? { away: true } : {}) };
}

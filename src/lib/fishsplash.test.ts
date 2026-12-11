/* 뜰채 v4 — 공중 점프 채가기(후르츠닌자식) 단위 · 봇 시뮬레이션 · 화면 연결 테스트 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GRADES } from "./aquarium.ts";
import { SPOTS } from "./fishing.ts";
import {
  SPLASH_GOAL,
  SPLASH_STUN_S,
  SPLASH_TIME_S,
  slashSplash,
  splashBestCatch,
  splashTune,
  startSplash,
  stepSplash,
  type SplashState,
} from "./fishsplash.ts";

const code = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

function runBot(spotKey: string, net: number, power: number, line: number, seed: number, mode: "apex" | "any" | "idle"): SplashState {
  const spot = SPOTS.find((s) => s.key === spotKey) ?? SPOTS[0];
  const tune = splashTune(net, { power, line });
  let s = startSplash(spot, 5, 1, seed);
  const dt = 1 / 30;
  for (let i = 0; i < (SPLASH_TIME_S + 2) * 30 && s.status === "on"; i++) {
    if (mode !== "idle" && s.stunLeft <= 0) {
      const targets = s.fish.filter((f) => f.phase === "air" && !f.haul.junk && (mode === "any" || f.apex));
      if (targets.length > 0) {
        const t = targets[0];
        s = slashSplash(s, Math.max(0.02, t.x - 0.12), Math.min(0.95, t.y + 0.08), Math.min(0.98, t.x + 0.12), Math.max(0.05, t.y - 0.08), tune);
      }
    }
    s = stepSplash(s, dt, tune);
  }
  return s;
}

test("뜰채 v4 — 초기화 · 성체 없음 · 예고에서 공중 포물선 점프 및 정점(apex) 도달", () => {
  const spot = SPOTS.find((s) => s.key === "harbor")!;
  const tune = splashTune(1, { power: 5, line: 5 });
  let s = startSplash(spot, 5, 2, 101);
  assert.equal(s.status, "on");
  assert.ok(s.fish.length >= 1, "시작과 함께 첫 웨이브 예고 출현");
  assert.ok(s.pool.every((c) => c.junk || c.stage !== 2), "뜰채 풀에는 성체가 나오지 않는다");

  let sawAir = false;
  let sawApex = false;
  for (let i = 0; i < 120; i++) {
    s = stepSplash(s, 1 / 30, tune);
    if (s.fish.some((f) => f.phase === "air")) sawAir = true;
    if (s.fish.some((f) => f.phase === "air" && f.apex)) sawApex = true;
  }
  assert.equal(sawAir, true, "예고 후 물고기가 공중으로 뛰어오른다");
  assert.equal(sawApex, true, "포물선 정점(PERFECT 창)에 도달한다");
});

test("뜰채 v4 — 정점 PERFECT · 한 획 멀티 채가기 · 콤보 피버 웨이브 · 쓰레기 튕김 패널티", () => {
  const spot = SPOTS.find((s) => s.key === "brook")!;
  const tune = splashTune(2, { power: 8, line: 8 });
  const base = startSplash(spot, 5, 1, 202);
  const sampleFish = base.pool.find((c) => !c.junk)!;
  const sampleJunk = { ...sampleFish, junk: "junk_boot" };

  // 1) 한 획으로 정점 물고기 2마리 동시 채기 → 멀티 + 퍼펙트 + 콤보
  const multiState: SplashState = {
    ...base,
    fish: [
      { id: 1, haul: sampleFish, phase: "air", warnLeft: 0, warnMax: 0.6, launchX: 0.35, launchY: 0.77, x: 0.35, y: 0.38, vx: 0.05, vy: 0.02, g: 1.2, r: 0.06, apex: true, fadeLeft: 0, gradeIdx: GRADES.indexOf(sampleFish.grade) },
      { id: 2, haul: sampleFish, phase: "air", warnLeft: 0, warnMax: 0.6, launchX: 0.62, launchY: 0.77, x: 0.62, y: 0.38, vx: -0.05, vy: -0.02, g: 1.2, r: 0.06, apex: true, fadeLeft: 0, gradeIdx: GRADES.indexOf(sampleFish.grade) },
    ],
  };
  const afterMulti = slashSplash(multiState, 0.2, 0.38, 0.78, 0.38, tune);
  assert.equal(afterMulti.bag.length, 2, "한 획에 2마리 동시 포획");
  assert.equal(afterMulti.multis, 1, "멀티 채가기 카운트 증가");
  assert.equal(afterMulti.perfects, 2, "정점 2마리 모두 PERFECT 기록");
  assert.ok(afterMulti.combo >= 2, "2연타 이상 콤보 상승");
  assert.equal(afterMulti.event?.kind, "multi", "멀티 이벤트 발행");

  // 2) 쓰레기 오베기 → 0.55초 튕김(stunLeft) + 콤보 초기화 + 튕김 중 슬래시 무시
  const junkState: SplashState = {
    ...afterMulti,
    fish: [
      { id: 3, haul: sampleJunk, phase: "air", warnLeft: 0, warnMax: 0.6, launchX: 0.5, launchY: 0.77, x: 0.5, y: 0.42, vx: 0, vy: 0, g: 1.2, r: 0.055, apex: true, fadeLeft: 0, gradeIdx: 0 },
      { id: 4, haul: sampleFish, phase: "air", warnLeft: 0, warnMax: 0.6, launchX: 0.8, launchY: 0.77, x: 0.8, y: 0.42, vx: 0, vy: 0, g: 1.2, r: 0.06, apex: true, fadeLeft: 0, gradeIdx: 0 },
    ],
  };
  const afterJunk = slashSplash(junkState, 0.4, 0.42, 0.6, 0.42, tune);
  assert.equal(afterJunk.combo, 0, "쓰레기를 베면 콤보 초기화");
  assert.equal(afterJunk.stunLeft, SPLASH_STUN_S, "쓰레기 튕김 시간 진입");
  assert.equal(afterJunk.junkHits, 1);
  assert.equal(afterJunk.event?.kind, "junk");
  const blocked = slashSplash(afterJunk, 0.7, 0.42, 0.9, 0.42, tune);
  assert.equal(blocked.bag.length, afterJunk.bag.length, "튕김 상태에서는 슬래시가 들어가지 않는다");
});

test("뜰채 v4 — 봇 시뮬레이션: 정점 채가기 > 일반 채가기, 가만히 있으면 실패, 가장 귀한 1마리 수확", () => {
  const apexRuns = Array.from({ length: 12 }, (_, i) => runBot("harbor", 2, 10, 10, 300 + i, "apex"));
  const anyRuns = Array.from({ length: 12 }, (_, i) => runBot("harbor", 2, 10, 10, 300 + i, "any"));
  const idleRun = runBot("harbor", 2, 10, 10, 300, "idle");

  const apexRate = apexRuns.filter((r) => r.status === "caught").length / apexRuns.length;
  const anyRate = anyRuns.filter((r) => r.status === "caught").length / anyRuns.length;
  const apexAvgQ = apexRuns.reduce((s, r) => s + r.quality, 0) / apexRuns.length;
  const anyAvgQ = anyRuns.reduce((s, r) => s + r.quality, 0) / anyRuns.length;

  assert.ok(apexRate >= 0.85, `정점 봇 성공률 >= 85% (실제 ${(apexRate * 100).toFixed(0)}%)`);
  assert.ok(anyRate >= 0.85, `일반 봇 성공률 >= 85% (실제 ${(anyRate * 100).toFixed(0)}%)`);
  assert.ok(apexAvgQ >= anyAvgQ, `정점 채가기 평균 솜씨(${apexAvgQ.toFixed(3)}) >= 일반(${anyAvgQ.toFixed(3)})`);
  assert.equal(idleRun.status, "out", "아무 조작도 안 하면 시간 초과 실패");

  // 가장 귀한 1마리 선택 확인
  const won = apexRuns.find((r) => r.status === "caught" && r.bag.length >= SPLASH_GOAL)!;
  const best = splashBestCatch(won)!;
  assert.ok(best && !best.junk, "수확된 최고 개체는 쓰레기가 아니다");
  const bestIdx = GRADES.indexOf(best.grade);
  for (const c of won.bag) {
    assert.ok(GRADES.indexOf(c.grade) <= bestIdx, "최고 등급 물고기가 선택된다");
  }
});

test("뜰채 v4 — 장비 체감 및 결정성 · 화면 연결", () => {
  const low = splashTune(0, { power: 1, line: 1 });
  const high = splashTune(5, { power: 30, line: 30 });
  assert.ok(high.slashR > low.slashR, "좋은 뜰채일수록 슬래시 반경이 넓다");
  assert.ok(high.apexVel > low.apexVel, "높은 줄 다루기일수록 정점 PERFECT 창이 넓다");
  assert.ok(high.gravScale < low.gravScale, "높은 힘일수록 체공 시간이 길다");

  // 결정성: 같은 시드 · 같은 입력이면 완전히 같은 결과
  const a = runBot("brook", 1, 5, 5, 777, "apex");
  const b = runBot("brook", 1, 5, 5, 777, "apex");
  assert.equal(a.status, b.status);
  assert.equal(a.quality, b.quality);
  assert.equal(a.bag.length, b.bag.length);

  // 화면 연결
  const game = code("src/components/FishingGame.tsx");
  const tick = code("src/components/fishing/roundTick.ts");
  const fx = code("src/lib/fishingfx.ts");
  assert.match(game, /startSplash\(/);
  assert.match(game, /fish_scoop_v4/);
  assert.match(tick, /export function tickSplash\(/);
  assert.match(tick, /slashSplash\(/);
  assert.match(tick, /stepSplash\(/);
  assert.match(fx, /drawSplash\(/);
  assert.match(fx, /splashBurst\(/);
});

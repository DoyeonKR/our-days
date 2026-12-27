// 포유류 가족 · 무리 움직임(2026-12-10 [사용자: "포유류들은 같은개체단위 가족단위로 묶여서 같이 움직였으면 좋겠는데 움직임 관련해서 너가 디테일 손봐줄 수 있어 ?"])
// 1. 22종 진짜 포유류 전부 pod: true (어미 = 가장 큰 어른이 id 순서와 무관하게 대장)
// 2. 고래 · 돌고래(범고래 · 큰돌고래 · 벨루가 · 흰수염고래): 새끼는 어미 옆구리(echelon)에 바짝 붙어 숨 쉬러도 함께 오르고, 어른은 겹치지 않는 V자 대형
// 3. 기각류 · 수달(갈라파고스 바다사자 · 점박이물범 · 바다코끼리 · 수달): 어미를 따라 1.35~4.2초 뒤 같은 해변 구역 · 같은 바위에 모여 쉬고 함께 입수
// 4. 해달: 가족이 같은 시각에 수면에서 나란히 떠서 쉰다(rafting)
// 5. 북극곰: 어미 + 새끼가 수면 헤엄 · 잠수 · 해변 걷기 · 멈춤을 호길이 간격으로 겹치지 않고 함께 다닌다
import { test } from "node:test";
import assert from "node:assert/strict";
import { FLOAT_Y, habitOf, haulAssign, type Course } from "./habits.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, fishLength, schoolsOf, tallY, tankTall, wideScale } from "./world.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { BEAR_SOLE, type Gait } from "./bearcourse.ts";
import { FISH_BASE_CM } from "../aquarium.ts";

const ALL_MAMMALS = [
  "orca", "sperm_whale", "minke_whale", "gray_whale", "humpback_whale", "blue_whale",
  "beluga", "bottlenose_dolphin", "spotted_dolphin", "pilot_whale", "brydes_whale",
  "spotted_seal", "fur_seal", "steller_sea_lion", "japanese_sea_lion",
  "galapagos_fur_seal", "galapagos_sea_lion", "walrus",
  "sea_otter", "otter", "manatee", "dugong", "polar_bear",
] as const;

const NON_MAMMALS = [
  "guppy", "betta", "great_white", "sea_turtle", "marine_iguana",
  "emperor_penguin", "gentoo_penguin", "yujin", "kappa",
] as const;

function makeWorld(tier: number) {
  const ax = tankAxes(tier, tankTall(tier), tankDeep(tier));
  const wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall;
  const shore = beach ? (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide : undefined;
  const obstacles = rockObstacles(tier, wide, deep);
  const beachObs = beach ? { x: 4.65 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const } : undefined;
  return { wide, tall, deep, beach, heightAt, shore, obstacles, beachObs, water: tallY(FLOAT_Y, tall) };
}

function makeBuffers(n: number, shore?: (y: number, z?: number) => number, beach?: { x: number; z: number; r: number; h: number; kind: "beach" }) {
  return {
    positions: new Float32Array(n * 3),
    heading: new Float32Array(n * 3),
    lengths: new Float32Array(n),
    pinned: new Float32Array(n),
    offsets: new Float32Array(n * 3),
    rolls: new Float32Array(n),
    courses: [] as Course[],
    count: 0,
    shore,
    beach,
  };
}

test("22종 포유류는 모두 pod: true 이고, 비포유류는 pod 가 꺼져 있다", () => {
  for (const key of ALL_MAMMALS) {
    const h = habitOf(key);
    assert.ok(h.pod, `${key} pod`);
    if (!h.quad) assert.ok(h.school, `${key} school`);
  }
  for (const key of NON_MAMMALS) {
    assert.ok(!habitOf(key).pod, `${key} 는 포유류 pod 가 아니다`);
  }
});

test("포유류 가족 대장은 id 순서가 아니라 가장 큰 어른(어미)이 맡는다", () => {
  // 새끼(id 1)가 먼저 잡혔어도 어른(id 99)이 대장(slot 0), 어린 것(id 50)이 slot 1, 새끼(id 1)가 slot 2
  const family = [
    { id: 1, family: "orca", length: 1.6 },
    { id: 50, family: "orca", length: 2.8 },
    { id: 99, family: "orca", length: 4.2 },
  ];
  const sc = schoolsOf(family);
  assert.deepEqual(sc.get(99), { leader: 99, slot: 0 });
  assert.deepEqual(sc.get(50), { leader: 99, slot: 1 });
  assert.deepEqual(sc.get(1), { leader: 99, slot: 2 });

  // cm 로 넘겨도 똑같이 어른이 대장
  const byCm = [
    { id: 3, family: "galapagos_sea_lion", cm: 70 },
    { id: 12, family: "galapagos_sea_lion", cm: 200 },
  ];
  assert.deepEqual(schoolsOf(byCm).get(12), { leader: 12, slot: 0 });
  assert.deepEqual(schoolsOf(byCm).get(3), { leader: 12, slot: 1 });

  // 일반 물고기(guppy)는 기존처럼 id 오름차순 유지
  const guppies = [
    { id: 1, family: "guppy", length: 0.5 },
    { id: 2, family: "guppy", length: 0.9 },
  ];
  assert.deepEqual(schoolsOf(guppies).get(1), { leader: 1, slot: 0 });
  assert.deepEqual(schoolsOf(guppies).get(2), { leader: 1, slot: 1 });
});

test("고래 · 돌고래 가족 — 새끼가 어미 옆구리에 바짝 붙어 헤엄치고 숨 쉬러도 함께 떠오른다", () => {
  const w = makeWorld(9);
  for (const species of ["orca", "bottlenose_dolphin", "beluga"] as const) {
    const adultL = fishLength(FISH_BASE_CM[species], species);
    const calfL = adultL * 0.52;
    const fish = [
      { id: 5, family: species, length: calfL },
      { id: 20, family: species, length: adultL },
      { id: 35, family: species, length: adultL * 0.92 },
    ];
    const schools = schoolsOf(fish);
    const byId = new Map(fish.map((f) => [f.id, f.length]));
    const bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
    const b = makeBuffers(fish.length, w.shore, w.beachObs);
    const calfDists: number[] = [];
    const breathGaps: number[] = [];

    for (let k = 0; k < 15 * 180; k++) {
      const t = k / 15;
      stepFish(bodies, schools, (id) => byId.get(id), t, k ? 1 / 15 : 0, { wide: w.wide, tall: w.tall, deep: w.deep, heightAt: w.heightAt, obstacles: w.obstacles, feed: null, hall: null }, b);
      if (k < 45) continue;
      // index 0 = calf, index 1 = mother, index 2 = adult companion
      const cx = b.positions[0], cy = b.positions[1], cz = b.positions[2];
      const mx = b.positions[3], my = b.positions[4], mz = b.positions[5];
      const d = Math.hypot(cx - mx, cy - my, cz - mz);
      calfDists.push(d / adultL);
      // 어미가 수면 가까이 숨 쉬러 올랐을 때 새끼도 같이 오른다
      if (my > w.water - adultL * 0.65) breathGaps.push(Math.abs(cy - my) / adultL);
      for (let i = 0; i < fish.length; i++) {
        assert.ok(Number.isFinite(b.positions[i * 3]) && Number.isFinite(b.positions[i * 3 + 1]), `${species} finite`);
        assert.ok(Math.abs(b.positions[i * 3]) <= 5 * w.wide + 0.1, `${species} x in tank`);
      }
    }
    calfDists.sort((a, c) => a - c);
    const med = calfDists[Math.floor(calfDists.length * 0.5)];
    assert.ok(med < 1.35, `${species} 새끼-어미 거리 중앙값 ${med.toFixed(2)}L (< 1.35L)`);
    assert.ok(breathGaps.length > 10, `${species} 어미 호흡 프레임 ${breathGaps.length}`);
    const avgBreathGap = breathGaps.reduce((s, v) => s + v, 0) / breathGaps.length;
    assert.ok(avgBreathGap < 0.45, `${species} 호흡 시 새끼-어미 높이 차 ${avgBreathGap.toFixed(2)}L (< 0.45L)`);
  }
});

test("기각류 · 수달 가족 — 어미를 따라 해변에 함께 오르고 이웃 자리에 모여 쉰다 · 바위 수조는 같은 바위", () => {
  // 1) 바위 수조(6단계) — 같은 가족은 같은 바위를 배정받는다
  const w6 = makeWorld(6);
  const sealL = fishLength(FISH_BASE_CM.spotted_seal, "spotted_seal");
  const rockPlan = haulAssign(
    [
      { id: 10, length: sealL * 0.55, leader: 20 },
      { id: 20, length: sealL, leader: 20 },
      { id: 30, length: sealL * 0.85, leader: 20 },
    ],
    w6.obstacles,
    w6.wide,
  );
  assert.equal(rockPlan.get(10)?.rock, rockPlan.get(20)?.rock, "새끼가 어미와 같은 바위");
  assert.equal(rockPlan.get(30)?.rock, rockPlan.get(20)?.rock, "동반자가 어미와 같은 바위");

  // 2) 해변 수조(9단계) — 바다사자 가족(어미+새끼)이 같은 시각에 해변에 올라와 가까이 쉰다
  const w9 = makeWorld(9);
  const slL = fishLength(FISH_BASE_CM.galapagos_sea_lion, "galapagos_sea_lion");
  const fish = [
    { id: 7, family: "galapagos_sea_lion", length: slL * 0.55 },
    { id: 21, family: "galapagos_sea_lion", length: slL },
  ];
  const schools = schoolsOf(fish);
  const byId = new Map(fish.map((f) => [f.id, f.length]));
  const bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
  const b = makeBuffers(fish.length, w9.shore, w9.beachObs);
  let bothRest = 0, eitherRest = 0;
  const restDists: number[] = [];

  for (let k = 0; k < 10 * 300; k++) {
    const t = k / 10;
    stepFish(bodies, schools, (id) => byId.get(id), t, k ? 0.1 : 0, { wide: w9.wide, tall: w9.tall, deep: w9.deep, heightAt: w9.heightAt, obstacles: w9.obstacles, feed: null, hall: null }, b);
    if (k < 50) continue;
    const rPup = bodies[0][1].swim!.rest, rMom = bodies[1][1].swim!.rest;
    if (rPup > 0.8 || rMom > 0.8) eitherRest++;
    if (rPup > 0.8 && rMom > 0.8) {
      bothRest++;
      const d = Math.hypot(b.positions[0] - b.positions[3], b.positions[2] - b.positions[5]);
      restDists.push(d / slL);
    }
  }
  assert.ok(eitherRest > 200, `해변 쉬기 프레임 ${eitherRest}`);
  assert.ok(bothRest / eitherRest > 0.88, `가족 동시 쉬기 비율 ${(bothRest / eitherRest).toFixed(2)} (> 0.88)`);
  restDists.sort((a, c) => a - c);
  const medRest = restDists[Math.floor(restDists.length * 0.5)];
  assert.ok(medRest < 1.35, `해변 가족 거리 중앙값 ${medRest.toFixed(2)}L (< 1.35L)`);
});

test("해달 가족 — 같은 시각에 수면에서 나란히 떠서 쉰다(rafting)", () => {
  const w = makeWorld(9);
  const L = fishLength(FISH_BASE_CM.sea_otter, "sea_otter");
  const fish = [
    { id: 4, family: "sea_otter", length: L * 0.58 },
    { id: 18, family: "sea_otter", length: L },
  ];
  const schools = schoolsOf(fish);
  const byId = new Map(fish.map((f) => [f.id, f.length]));
  const bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
  const b = makeBuffers(fish.length, w.shore, w.beachObs);
  let bothFloat = 0, eitherFloat = 0;
  const floatDists: number[] = [];

  for (let k = 0; k < 10 * 300; k++) {
    const t = k / 10;
    stepFish(bodies, schools, (id) => byId.get(id), t, k ? 0.1 : 0, { wide: w.wide, tall: w.tall, deep: w.deep, heightAt: w.heightAt, obstacles: w.obstacles, feed: null, hall: null }, b);
    if (k < 50) continue;
    const rPup = bodies[0][1].swim!.rest, rMom = bodies[1][1].swim!.rest;
    if (rPup > 0.85 || rMom > 0.85) eitherFloat++;
    if (rPup > 0.85 && rMom > 0.85) {
      bothFloat++;
      floatDists.push(Math.hypot(b.positions[0] - b.positions[3], b.positions[2] - b.positions[5]) / L);
    }
  }
  assert.ok(eitherFloat > 200, `해달 수면 쉬기 프레임 ${eitherFloat}`);
  assert.ok(bothFloat / eitherFloat > 0.88, `해달 가족 동시 수면 쉬기 ${(bothFloat / eitherFloat).toFixed(2)}`);
  floatDists.sort((a, c) => a - c);
  assert.ok(floatDists[Math.floor(floatDists.length * 0.5)] < 1.25, `해달 가족 수면 거리 중앙값 ${floatDists[Math.floor(floatDists.length * 0.5)].toFixed(2)}L`);
});

test("북극곰 가족 — 어미와 새끼가 겹치지 않고 호길이 간격으로 함께 헤엄치고 해변을 걷는다", () => {
  const w = makeWorld(9);
  const momL = 6.27, cubL = 3.6;
  const fish = [
    { id: 3, family: "polar_bear", length: cubL },
    { id: 19, family: "polar_bear", length: momL },
  ];
  const schools = schoolsOf(fish);
  const byId = new Map(fish.map((f) => [f.id, f.length]));
  const bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
  const b = makeBuffers(fish.length, w.shore, w.beachObs);
  const dists: number[] = [];
  let minD = Infinity, landFrames = 0, bothLand = 0, maxSoleErr = 0;

  for (let k = 0; k < 10 * 240; k++) {
    const t = k / 10;
    stepFish(bodies, schools, (id) => byId.get(id), t, k ? 0.1 : 0, { wide: w.wide, tall: w.tall, deep: w.deep, heightAt: w.heightAt, obstacles: w.obstacles, feed: null, hall: null }, b);
    if (k < 20) continue;
    const cx = b.positions[0], cy = b.positions[1], cz = b.positions[2];
    const mx = b.positions[3], mz = b.positions[5];
    const d = Math.hypot(cx - mx, cz - mz);
    dists.push(d);
    minD = Math.min(minD, d);
    const cGait = (bodies[0][1].course as Course & { gait?: Gait }).gait;
    const mGait = (bodies[1][1].course as Course & { gait?: Gait }).gait;
    if (mGait && Math.min(mGait.f, mGait.h) > 0.9) {
      landFrames++;
      if (cGait && Math.min(cGait.f, cGait.h) > 0.7) bothLand++;
    }
    if (cGait && Math.min(cGait.f, cGait.h) > 0.95) {
      const err = Math.abs((cy - w.heightAt(cx, cz)) / cubL - BEAR_SOLE);
      maxSoleErr = Math.max(maxSoleErr, err);
    }
  }
  dists.sort((a, c) => a - c);
  const med = dists[Math.floor(dists.length * 0.5)];
  assert.ok(med < momL * 1.15, `북극곰 가족 거리 중앙값 ${med.toFixed(2)} (< ${(momL * 1.15).toFixed(2)})`);
  assert.ok(minD > (momL + cubL) * 0.42, `북극곰 어미-새끼 최소 거리 ${minD.toFixed(2)} (> ${((momL + cubL) * 0.42).toFixed(2)}, 겹침 없음)`);
  assert.ok(landFrames > 50 && bothLand / landFrames > 0.5, `어미 뭍 프레임 ${landFrames} 중 새끼 네발 뭍 동행 ${(bothLand / Math.max(1, landFrames)).toFixed(2)}`);
  assert.ok(maxSoleErr < 0.08, `새끼 발바닥-모래 높이 오차 ${maxSoleErr.toFixed(3)}L (< 0.08L)`);
});

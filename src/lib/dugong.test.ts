// 듀공(2026-12-28 [사용자: "듀공도 만들어서 배포해"]) — 서귀포 문섬 낮의 때 손님(곁 칸). README §10.109
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { FAMILIES, FISH_BASE_CM, GRADES, familyOf, likedFood } from "./aquarium.ts";
import { BAITS, SPOTS, FRESH_FAMILIES, ORNAMENTAL_FAMILIES, catchTable, rollCatch } from "./fishing.ts";
import { TIMED_ONLY, TIMED_SIDE_CHANCE, timedAt, type FishMoment } from "./fishingworld.ts";
import { isPredator } from "./predation.ts";
import { FISH_HABITS } from "./aqua3d/habits.ts";
import { CETACEAN, MAMMAL } from "./aqua3d/anatomy.ts";
import { FISH_GLB } from "./aqua3d/glb.ts";

const reef = SPOTS.find((s) => s.key === "reef")!;
const DAY: FishMoment = { time: "day", wx: null };
const share = (when: FishMoment, bait: number, method: "float" | "scoop" = "float") => {
  const n = 20000, stages = [0, 0, 0]; let hit = 0;
  for (let i = 0; i < n; i++) { const c = rollCatch(reef, 5, 0.4, i * 41 + 7, { bait, when, method }); if (c.family === "dugong") { hit++; stages[c.stage]++; } }
  return { p: hit / n, stages };
};

test("듀공 — 문섬의 낮에 실제로 낚인다 · 곁 칸 5% 를 낮 손님 셋이 똑같이 나눈다 · 밤엔 안 온다", () => {
  assert.deepEqual(timedAt("reef", DAY).filter((t) => t.side && !t.always).map((t) => t.species).sort(), ["blue_tang", "bottlenose_dolphin", "dugong"]);
  const top = BAITS.length - 1, day = share(DAY, top);
  assert.ok(Math.abs(day.p - TIMED_SIDE_CHANCE / 3) < 0.005, `낮 ${(day.p * 100).toFixed(2)}%`);
  assert.ok(day.stages.every((x) => x > 0) && day.stages[2] < day.stages[0], `새끼 · 어린 · 다 큰 모습이 다 오고 대개 어리다 ${day.stages}`);
  assert.equal(share({ time: "night", wx: null }, top).p, 0);
  assert.equal(share({ time: "dusk", wx: "clear" }, top).p, 0);
});

test("듀공 — 전설을 부르는 미끼부터 문다(미끼 상한 그대로) · pool 밖이라 미끼 표를 안 바꾼다", () => {
  const legend = GRADES.indexOf("전설"), first = BAITS.findIndex((b) => b.maxGrade >= legend);
  assert.ok(first > 0);
  assert.ok(share(DAY, first).p > 0.01);
  assert.equal(share(DAY, first - 1).p, 0);
  assert.ok(TIMED_ONLY.has("dugong") && SPOTS.every((s) => !s.pool.some(([k]) => k === "dugong")));
  assert.ok(!catchTable(reef, 5, BAITS.length - 1, "float", undefined, 3000).some((x) => x.family === "dugong"));
});

test("듀공 — 바다에 살고 사냥하지 않으며 풀을 뜯는다 · 값과 시간은 매너티와 고래상어 사이", () => {
  const f = familyOf("dugong")!, i = FAMILIES.indexOf(f);
  assert.equal(f.finals[0].grade, "전설");
  assert.equal(FAMILIES[i - 1].key, "manatee"); assert.equal(FAMILIES[i + 1].key, "whale_shark");
  assert.ok(FAMILIES[i - 1].price < f.price && f.price < FAMILIES[i + 1].price && FAMILIES[i - 1].hours < f.hours && f.hours < FAMILIES[i + 1].hours);
  assert.ok(!FRESH_FAMILIES.has("dugong") && !ORNAMENTAL_FAMILIES.has("dugong") && !isPredator("dugong"));
  assert.ok(FISH_BASE_CM.dugong < FISH_BASE_CM.manatee);
  assert.equal(likedFood("dugong"), "kelp", "바다풀을 뜯는다 — 새우가 아니다");
  const h = FISH_HABITS.dugong, m = FISH_HABITS.manatee;
  assert.ok(h.forage && h.breathOnly && h.speed > m.speed);
});

test("듀공 — 세 나이의 모델 · 카드가 있고 고래 묶음으로 움직인다", () => {
  assert.ok(CETACEAN.test("dugong") && MAMMAL.test("dugong"));
  for (const k of ["dugong", "juv_dugong", "fry_dugong"]) {
    assert.ok(FISH_GLB.has(k), k);
    for (const p of [`public/aqua/models/fish/${k}.glb`, `public/aqua/fish/${k}.webp`, `public/aqua/fish/sm/${k}.webp`, `public/aqua/skin/${k}.webp`]) assert.ok(existsSync(p), p);
  }
});

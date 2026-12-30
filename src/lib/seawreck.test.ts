import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BREAK_MIN, FIX_STEP_S, WOUND_MAX, addWound, crashLoss, hullBump, hullFix, hullFrom, hurtOf, listOf, mendWounds, packWreck, ramLoss, readWounds, readWreck, sagOf, sectorOf, woundAngle, woundSize, wreckLine } from "./seawreck.ts";
import { hullPct, newHull } from "./seacannon.ts";
import { RAM_FULL, ramShare } from "./seabump.ts";
import { BOATS } from "./voyage.ts";

test("상처는 맞은 자리에 남고 다섯을 넘지 않는다", () => {
  let w = addWound("", Math.PI / 2); assert.equal(w, "g"); assert.ok(Math.abs(woundAngle(w, 0) - Math.PI / 2) < 1e-9); assert.equal(sectorOf(-Math.PI / 2), 18); assert.equal(sectorOf(Math.PI * 2), 0);
  assert.equal(addWound(w, Math.PI / 2 + 0.2), w, "바로 옆은 같은 구멍"); assert.equal(addWound("a", -0.2), "a", "뱃머리 양옆도 이웃이다");
  assert.equal(addWound("", 0, 0.2).length, 1); assert.equal(addWound("", 0, 0.35).length, 2); assert.equal(addWound("", 0, 0.6).length, 3);
  for (let i = 0; i < 40; i++) w = addWound(w, i * 1.7, 0.6); assert.equal(w.length, WOUND_MAX); assert.equal(new Set(w).size, w.length); assert.equal(readWounds(w), w);
  for (const bad of [null, 3, "y", "abcdef", "A", {}]) assert.equal(readWounds(bad), null); assert.equal(readWounds(""), "");
});

test("체력이 낮을수록 구멍이 벌어지고 더 기울고 더 내려앉는다", () => {
  assert.equal(woundSize("g", 0, 100), 0); assert.equal(listOf("g", 100), 0); assert.equal(listOf("", undefined), 0); assert.equal(sagOf(100, 10), 0); assert.equal(hurtOf(undefined), 0);
  for (let p = 90; p >= 10; p -= 10) { assert.ok(woundSize("g", 0, p) > woundSize("g", 0, p + 9)); assert.ok(sagOf(p, 10) >= sagOf(p + 10, 10)); assert.ok(listOf("g", p) >= listOf("g", p + 10)); }
  assert.ok(listOf("g", 5) > 0.15 && listOf("g", 5) < 0.2, "부서진 쪽(+z)이 내려간다"); assert.ok(listOf("s", 5) < -0.15, "반대쪽"); for (const b of BOATS) assert.ok(sagOf(1, b.len) < 0.55, b.key);
});

test("부딪힘은 체력을 깎지만 가라앉히지는 않는다", () => {
  assert.equal(ramLoss(100, BREAK_MIN, 1), 0, "살짝 닿은 것은 그대로"); assert.ok(ramLoss(100, BOATS[0].speed, 0.5) >= 4, "가장 느린 배도 제 속도로 받으면 부서진다"); assert.equal(ramLoss(200, RAM_FULL, 0.5), 30, "같은 크기끼리 전속력 15%"); assert.ok(ramLoss(100, RAM_FULL, ramShare(4.6 * 2.6, 34 * 8)) >= 25, "뗏목이 크루즈에 받히면 크게"); assert.ok(ramLoss(300, RAM_FULL, ramShare(34 * 8, 4.6 * 2.6)) <= 6, "크루즈는 거의 그대로");
  assert.equal(crashLoss(100, 3, 0.1), 0); for (const b of BOATS) { const n = crashLoss(b.hp, b.speed, b.hull) / b.hp; assert.ok(n > 0.04 && n < 0.25, `${b.key} ${n}`); }
  let h = newHull(0, false, 120); for (let i = 1; i < 60; i++) h = hullBump(h, i, 25); assert.equal(h.hp, 6, "5%는 남는다"); assert.equal(hullBump({ ...h, hp: 2 }, 99, 25).hp, 2, "이미 그 아래면 그대로 — 부딪혔다고 늘지도 않는다"); assert.equal(hullBump({ ...h, hp: 0 }, 99, 5).hp, 0);
});

test("체력은 가게에서만, 세 번에 나눠 찬다", () => {
  for (const b of BOATS) { let h = { ...newHull(0, false, b.hp), hp: 1 }, n = 0; while (h.hp < h.max && n < 9) { h = hullFix(h, n); n++; } assert.equal(n, 3, b.key); assert.equal(h.hp, b.hp); assert.equal(hullFix(h, 9), h, "가득 차면 그대로"); } assert.ok(FIX_STEP_S * 3 < 3);
  assert.equal(hullFix({ ...newHull(0), hp: 0 }, 1).hp, 0, "가라앉은 배는 항구에서 새로 나온다"); assert.equal(mendWounds("agm", 66), "m"); assert.equal(mendWounds("a", 40), ""); assert.equal(mendWounds("agm", 100), "");
  const scene = readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8"), rules = readFileSync(new URL("./seacannon.ts", import.meta.url), "utf8");
  assert.ok(!/hullMend|GUN_MEND/.test(scene + rules), "시간이 지나 저절로 차는 길이 없다"); assert.equal(scene.split("hullFix(").length - 1, 1); assert.match(scene, /place\?\.key === HOME_KEY[^\n]{0,160}hullFix\(/, "우리 항구에 배를 댔을 때만");
});

test("껐다 켜도 부서진 채로 — 이 기기에 남긴다", () => {
  assert.deepEqual(readWreck(packWreck(45, "ag")), { pct: 45, w: "ag" }); for (const bad of [null, "", "100:", "0:a", "45", "45:z", "999:a", "45:abcdef", "-3:a"]) assert.equal(readWreck(bad), null, String(bad));
  const h = hullFrom(newHull(0, false, 190), 45); assert.equal(hullPct(h), 45); assert.equal(hullFrom(newHull(0), 0.2).hp, 1);
  assert.equal(wreckLine(null, 80, 100), "쿵! 배가 부서졌어요 · 체력 80/100"); assert.match(wreckLine("가", 40, 100), /^쿵! 가님의 배가 들이받았어요 · 체력 40\/100 · 우리 항구 가게에서 고쳐요$/);
});

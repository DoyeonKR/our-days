import assert from "node:assert/strict";
import { test } from "node:test";
import { GREEN_HIGH, SPOTS, rollCatch, type FishCatch } from "./fishing.ts";
import { FLY_S, charge, idleRound, leanEase, leanReel, powerScore, release, stepRound, strike, type Round } from "./voyageround.ts";

const eff = { power: 4, line: 4 }, fish = (seed: number): FishCatch => rollCatch(SPOTS[0], 5, 0.7, seed, { bait: 0 });
const cast = (seed: number) => { let r = charge(idleRound()); for (let i = 0; i < 30; i++) r = stepRound(r, 1 / 30, { hold: true, lean: 0, catch: null, line: 4 }); return release(r, { rod: 0, power: 4, aim: 0, seed, waitScale: 1 }); };
const play = (seed: number, lean: (r: Round) => number, pull = GREEN_HIGH - 0.08) => {
  const c = fish(seed); let r = cast(seed), g = 0;
  while (r.phase !== "bite" && g++ < 900) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: c, line: 4 });
  assert.equal(r.phase, "bite"); r = strike(stepRound(r, 0.1, { hold: false, lean: 0, catch: c, line: 4 }), c, eff); assert.equal(r.phase, "fight"); g = 0;
  while (r.phase === "fight" && g++ < 3000) { const f = r.fight!; r = stepRound(r, 1 / 30, { hold: f.tension < pull && !(f.surgeLeft > 0 && f.event === "surge"), lean: lean(r), catch: c, line: 4 }); }
  return { r, g };
};
test("한 판 — 던지고 기다리고 챔질하고 감아 올린다", () => { let won = 0; for (let s = 1; s <= 60; s++) won += play(s * 7919, () => 0).r.phase === "landed" ? 1 : 0; assert.ok(won >= 56, `${won}/60`); });
test("입질 전에 누르면 달아나고, 늦어도 놓친다", () => {
  let r = cast(5); for (let t = 0; t <= FLY_S; t += 1 / 30) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: fish(5), line: 4 }); assert.equal(r.phase, "wait"); assert.equal(strike(r, fish(5), eff).why, "early");
  for (let i = 0; i < 900 && r.phase !== "lost"; i++) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: fish(5), line: 4 }); assert.equal(r.why, "late");
});
test("낚싯대를 반대로 눕히면 줄이 편하고, 안 눕혀도 손해는 없다", () => {
  assert.equal(leanEase(0, 1), 1); assert.ok(leanEase(-1, 1) < 0.8); assert.ok(leanEase(1, 1) > 1);
  let a = 0, b = 0; for (let s = 1; s <= 40; s++) { a += play(s * 101, () => 0).g; b += play(s * 101, (r) => -Math.sign(r.side)).g; } assert.ok(b < a, `${b} < ${a}`);
});
test("계속 누르고만 있으면 끊어진다", () => { let snapped = 0; for (let s = 1; s <= 20; s++) snapped += play(s * 31, () => 0, 9).r.why === "snapped" ? 1 : 0; assert.ok(snapped >= 8, `${snapped}`); });
test("던지기 점수는 기존 눈금(바닥 0.4 ~ 1)", () => { assert.equal(powerScore(0), 0.4); assert.equal(powerScore(1), 1); });
test("반대로 눕히면 눈에 띄게 빨리 끌어올린다 — 가만히 있으면 그대로", () => {
  assert.equal(leanReel(0, 1), leanReel(1, 1)); assert.ok(leanReel(-1, 1) > leanReel(0, 1) * 1.4);
  let idle = 0, good = 0; for (let s = 1; s <= 40; s++) { const a = play(s * 7919, () => 0), b = play(s * 7919, (r) => -Math.sign(r.side)); idle += a.g; good += b.g; } assert.ok(good < idle * 0.85, `${good} / ${idle}`);
});

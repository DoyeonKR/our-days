import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SPOTS, rollCatch, startSpin, stepSpin, type CastSpin, type FishCatch } from "./fishing.ts";
import { BITE_MIN_MS, FLY_S, LOST_LINE, charge, idleRound, isKick, release, reelBand, stepReel, stepRound, strike, type Round } from "./voyageround.ts";

/* 2026-12-19 [사용자: "낚시는 우리 심해낚시랑 비슷하게 릴 돌리는 방식으로 변경 … 던지기도 동글동글 스와이프해서 던졌던 방식으로"] —
 * 예전 시험(누르고 떼기 · 낚싯대 눕히기 · 힘 꼭대기에서 놓기)은 그 조작이 없어져 릴 돌리기 · 돌려 던지기 시험으로 바꿨다 */
const eff = { power: 4, line: 4 }, fish = (seed: number): FishCatch => rollCatch(SPOTS[0], 5, 0.7, seed, { bait: 0 });
/** 돌리기 — 초당 rps 바퀴로 sec 초 */
const spun = (rps: number, sec: number): CastSpin => { let s = startSpin(); for (let t = 0; t < sec; t += 1 / 60) s = stepSpin(s, (rps * Math.PI * 2) / 60, 1 / 60); return s; };
const cast = (seed: number, spin: CastSpin = startSpin(), flick = 0) => release(charge(idleRound()), { rod: 0, power: 4, aim: 0, seed, waitScale: 1, spin, flick });
/** 릴 돌리는 사람 — 초록 칸 가운데로 돌리고, 파고들면 멈춘다(back: 반대로 풀기). wrong — 늘 이 빠르기로 */
const reel = (r: Round, c: FishCatch, how: { back?: boolean; wrong?: number } = {}) => {
  let g = 0;
  while (r.phase === "fight" && g++ < 6000) {
    const de = r.deep!, b = reelBand(r), dive = de.diveLeft > 0, rps = how.wrong ?? (dive || de.tension > 0.85 ? 0 : (b.lo + b.hi) / 2), back = !how.wrong && how.back && (dive || de.tension > 0.85) ? 1.2 : 0;
    r = stepRound(r, 1 / 30, { hold: true, lean: 0, catch: c, line: 4, spin: (rps * Math.PI * 2) / 30, back: (back * Math.PI * 2) / 30 });
  }
  return { r, g };
};
const play = (seed: number, how: { back?: boolean; wrong?: number } = {}) => {
  const c = fish(seed); let r = cast(seed), g = 0;
  while (r.phase !== "bite" && g++ < 900) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: c, line: 4 });
  assert.equal(r.phase, "bite"); r = strike(stepRound(r, 0.1, { hold: false, lean: 0, catch: c, line: 4 }), c, eff); assert.equal(r.phase, "fight"); assert.ok(r.deep && r.fight);
  return reel(r, c, how);
};
test("한 판 — 던지고 기다리고 챔질하고 릴을 돌려 감아 올린다", () => { let won = 0; for (let s = 1; s <= 60; s++) won += play(s * 7919).r.phase === "landed" ? 1 : 0; assert.ok(won >= 56, `${won}/60`); });
test("입질 전에 누르면 달아나고, 늦어도 놓친다", () => {
  let r = cast(5); for (let t = 0; t <= FLY_S; t += 1 / 30) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: fish(5), line: 4 }); assert.equal(r.phase, "wait"); assert.equal(strike(r, fish(5), eff).why, "early");
  for (let i = 0; i < 900 && r.phase !== "lost"; i++) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: fish(5), line: 4 }); assert.equal(r.why, "late");
});
test("너무 빨리 돌리기만 하면 줄이 끊어지고, 안 돌리면 바늘이 빠진다", () => {
  let snapped = 0, slack = 0; for (let s = 1; s <= 20; s++) { snapped += play(s * 31, { wrong: 3.2 }).r.why === "snapped" ? 1 : 0; slack += play(s * 31, { wrong: 0.001 }).r.why === "slack" ? 1 : 0; }
  assert.ok(snapped >= 16, `끊김 ${snapped}/20`); assert.ok(slack >= 16, `빠짐 ${slack}/20`);
});
test("파고들 때 반대로 돌려 줄을 풀면 장력이 빨리 내려간다", () => {
  const c = fish(77); let r = cast(77), g = 0; while (r.phase !== "bite" && g++ < 900) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: c, line: 4 });
  r = strike(r, c, eff); r = { ...r, deep: { ...r.deep!, tension: 0.7, diveLeft: 1, nextDive: 9 } };
  const step = (back: number) => stepRound(r, 0.5, { hold: true, lean: 0, catch: c, line: 4, spin: 0, back: back * Math.PI });
  assert.ok(step(1.2).deep!.tension < step(0).deep!.tension, "풀면 장력이 더 내려간다");
});
test("손을 멈추면 빠르기가 곧바로 멈춘 것으로", () => { let s = { spin: 0, back: 0 }; for (let i = 0; i < 30; i++) s = stepReel(s, (1.5 * Math.PI * 2) / 30, 0, 1 / 30); assert.ok(s.spin > 1.3); for (let i = 0; i < 6; i++) s = stepReel(s, 0, 0, 1 / 30); assert.ok(s.spin < 0.2, `${s.spin}`); });
test("돌려 던지기 — 그냥 누르면 바닥(0.4), 고르게 돌리다 휙 튕기면 멀리 · 바나나킥", () => {
  const plain = cast(3), good = cast(3, spun(2.6, 1.6), 1.6);
  assert.equal(plain.score, 0.4); assert.ok(!plain.kick); assert.ok(good.score > 0.85 && good.meters > plain.meters * 1.6, `${good.meters} > ${plain.meters}`);
  assert.ok(isKick(1, 3, 1.25) && !isKick(1, 1, 1.25) && !isKick(0.5, 3, 1));
  assert.notEqual(good.curve, 0, "돌린 쪽으로 휜다");
});
test("지금 눌러요! 입질 챔질 보장(2026-12-21) — 최소 700ms 입질 창 · 단계 전환 즉시 HUD 반영 · 포인터 풀림 복구 · 배너 직접 탭", () => {
  const deepFish = rollCatch(SPOTS.find((s) => s.key === "galapagos")!, 1, 0.8, 19, { bait: 4 });
  let r = cast(19);
  for (let i = 0; i < 900 && r.phase !== "bite"; i++) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: deepFish, line: 0 });
  assert.equal(r.phase, "bite");
  assert.ok(r.biteMs >= BITE_MIN_MS && BITE_MIN_MS >= 700, `입질 창 ${r.biteMs}ms`);
  // 500ms 뒤에 눌러도(이전 420ms 창에선 놓쳤음) 확실히 걸린다
  const hooked = strike(stepRound(r, 0.5, { hold: false, lean: 0, catch: deepFish, line: 0 }), deepFish, eff);
  assert.equal(hooked.phase, "fight");
  const sceneSrc = readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8");
  const gameSrc = readFileSync(new URL("../components/VoyageGame.tsx", import.meta.url), "utf8");
  const cssSrc = readFileSync(new URL("../styles/voyage.css", import.meta.url), "utf8");
  assert.match(sceneSrc, /on\.phase\(round, was\);\s*(?:\/\/[^\n]*\n\s*)?hudAt = last; on\.hud\(hud\(\)\);/, "입질 · 챔질 · 놓침 즉시 HUD 반영");
  assert.match(gameSrc, /onLostPointerCapture: \(\) => \{ drag\.current = null; \}/, "포인터 캡처 풀림 시 drag 정리");
  assert.match(gameSrc, /onPointerDown=\{phase === "bite" \? \(e\) => \{ e\.stopPropagation\(\); press\(\); \}/, "'지금 눌러요!' 배너 직접 탭");
  assert.match(cssSrc, /\.voy-hint\.is-bite \{[^}]*pointer-events: auto;/, "'지금 눌러요!' 클릭/터치 허용");
});
test("놓친 까닭을 맞게 말한다 — 줄을 다 끌고 간 것과 2분이 넘은 것은 다르다(2026-12-31)", () => {
  const c = fish(31); let r = cast(31), g = 0; while (r.phase !== "bite" && g++ < 900) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: c, line: 4 });
  r = strike(stepRound(r, 0.1, { hold: false, lean: 0, catch: c, line: 4 }), c, eff); assert.equal(r.phase, "fight");
  const step = (q: Round) => stepRound(q, 1 / 30, { hold: true, lean: 0, catch: c, line: 4, spin: 0.01, back: 0 });
  let far: Round = { ...r, deep: { ...r.deep!, depth: 1.249, diveLeft: 1 } }; for (let i = 0; i < 40 && far.phase === "fight"; i++) far = step(far);
  assert.equal(far.why, "ran"); assert.ok(far.deep!.t < 10); assert.doesNotMatch(LOST_LINE.ran, /2분/);
  const old = step({ ...r, deep: { ...r.deep!, depth: 0.6, t: 119.99 } }); assert.equal(old.why, "escaped"); assert.match(LOST_LINE.escaped, /2분/);
});

// 앞발로 하는 사냥 · 해달의 조개 · 사냥꾼이 오가는 길(2026-12-29 [사용자: "수달이고 해달이고 북극곰이고 손을 적극적으로 써줘 사냥할때 해달은 기믹이 조개 겁찔까는거여야해"])
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CHASE_MAX, HOME_MAX, chaseSeconds, cruise, homeSeconds, legAt, legLength } from "./hunt.ts";
import { CLAM, MENACE_HITS, STAND_HITS, STAND_S, STRIKE_HIT, STRIKE_S, clamBelly, clamHits, clamPaws, clamProps, huntPaws, newPaws, standUp, strikes, type ClamProps } from "./paws.ts";

const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8");
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;

test("북극곰 · 범고래처럼 쫓는 사냥 — 두 앞발로 붙잡은 채 왼발 오른발을 번갈아 내리친다", () => {
  const p = newPaws(), bites = [0.4, 1.1, 1.8, 2.5], maul = 3.2, r: number[] = [], l: number[] = [];
  let pr = 0, pl = 0, held = 0;
  for (let t = -1.5; t < 6; t += 1 / 120) {
    huntPaws(t, maul, bites, "chase" as never, p);
    for (const k of Object.keys(p) as (keyof typeof p)[]) assert.ok(p[k] >= 0 && p[k] <= 1, `${k} ${p[k]}`);
    if (p.r >= STRIKE_HIT && pr < STRIKE_HIT) r.push(t); if (p.l >= STRIKE_HIT && pl < STRIKE_HIT) l.push(t);
    if (p.hold > 0.95) held += 1 / 120; pr = p.r; pl = p.l;
  }
  assert.ok(held > maul - 0.6, `붙잡고 있는 시간 ${held.toFixed(1)}`);
  assert.ok(r.length >= 2 && l.length >= 2, `오른발 ${r.length} · 왼발 ${l.length}`);
  for (const t of l) assert.ok(r.every((q) => Math.abs(q - t) > 0.2), "두 발이 한꺼번에 떨어지지 않는다");
  huntPaws(-1.2, maul, bites, "chase" as never, p); assert.ok(p.hold < 1e-6 && p.r < 1e-6 && p.l < 1e-6, "다가가는 동안엔 그냥 헤엄친다");
  huntPaws(maul + 1.5, maul, bites, "chase" as never, p); assert.ok(p.hold < 1e-6 && p.r < 1e-6 && p.l < 1e-6, "다 먹으면 놓는다");
});

test("숨었다 튕기는 사냥(수달) — 두 앞발을 한꺼번에 내뻗어 잡는다", () => {
  const p = newPaws();
  huntPaws(-0.05, 2, [0.5, 1.2], "strike" as never, p); assert.ok(p.hold > 0.6, `물기 전에 이미 뻗었다 ${p.hold}`);
  for (let t = -1; t < 4; t += 0.05) { huntPaws(t, 2, [0.5, 1.2], "strike" as never, p); assert.equal(p.l + p.r, 0); }
});

test("노려보기 · 일어서서 휘두르기 — 번갈아 치고, 뭍에서는 두 앞발로 땅을 찍으며 끝난다", () => {
  for (const r of MENACE_HITS.r) for (const l of MENACE_HITS.l) assert.ok(Math.abs(r - l) > 0.4);
  assert.equal(STAND_HITS.r.at(-1), STAND_HITS.l.at(-1), "마지막은 두 발이 함께");
  assert.ok(standUp(0) < 1e-6 && standUp(3) > 0.99 && standUp(STAND_S) < 1e-6);
  for (const t of STAND_HITS.r) { assert.ok(near(strikes(t, STAND_HITS.r), STRIKE_HIT, 1e-6), `찍는 때 ${t}`); assert.equal(strikes(t + STRIKE_S, [t]), 0); }
});

test("해달의 조개 — 누워서 · 여섯 번 내리치고 · 벌려서 · 먹고 · 껍데기를 버린다", () => {
  const p = newPaws(), o: ClamProps = { stone: 0, shell: 0, open: 0, meat: 0, fall: 0, knocks: 0 };
  const hits = clamHits(); assert.equal(hits.length, 6); assert.ok(hits.at(-1)! < CLAM.pry && CLAM.pry < CLAM.eat && CLAM.eat < CLAM.done && CLAM.done < CLAM.dur);
  // 칠 때는 앞발이 내려와 있고(돌에 닿는다), 그 사이엔 높이 든다. 칠 때마다 한 번씩 센다
  hits.forEach((t, i) => {
    clamPaws(t + 1e-3, p); assert.ok(p.lift < 0.05, `${i + 1}번째 ${p.lift}`); assert.ok(clamBelly(t) > 0.99, "배를 위로 하고");
    assert.equal(clamProps(t + 1e-3, o).knocks, i + 1); assert.ok(o.open < 1e-6, "치는 동안엔 닫혀 있다"); assert.ok(o.shell > 0.99 && o.stone > 0.99);
    if (i) { clamPaws(t - CLAM.every * 0.4, p); assert.ok(p.lift > 0.95, "높이 들었다 내리친다"); }
  });
  clamPaws(CLAM.pry + 0.6, p); assert.ok(p.pry > 0.9 && p.lift === 0); clamProps(CLAM.eat, o); assert.ok(o.open > 0.95 && o.meat > 0.95, "벌리면 속살이 보인다");
  clamPaws(CLAM.eat + 1, p); assert.ok(p.eat > 0.9); clamProps(CLAM.done, o); assert.ok(o.meat < 0.05, "다 먹었다");
  // 시작과 끝엔 손에 아무것도 없고 앞발도 제자리다. 한 프레임에 튀지 않는다
  for (const t of [0, CLAM.dur]) { clamProps(t, o); clamPaws(t, p); assert.ok(o.stone < 0.01 && o.shell < 0.01 && clamBelly(t) < 0.01, `${t}초`); assert.ok(p.clam + p.lift + p.pry + p.eat < 0.02, `${t}초`); }
  const q = newPaws(); clamPaws(0, q);
  for (let t = 1 / 60; t < CLAM.dur; t += 1 / 60) { clamPaws(t, p); for (const k of ["clam", "pry", "eat"] as const) assert.ok(Math.abs(p[k] - q[k]) < 0.08, `${k} ${t.toFixed(2)}`); Object.assign(q, p); }
});

test("사냥꾼이 오가는 길 — 순간이동하지 않는다", () => {
  // 고른 빠르기: 가장 빠를 때도 평균의 1.3배 아래, 처음과 끝은 0 과 1
  let top = 0; assert.ok(near(cruise(0), 0) && near(cruise(1), 1)); for (let u = 0; u < 1; u += 0.001) { const v = (cruise(u + 0.001) - cruise(u)) / 0.001; assert.ok(v > -1e-9); top = Math.max(top, v); }
  assert.ok(top < 1.3, `${top.toFixed(2)}`);
  // 멀수록 오래 걸리고, 끝없이 기다리게 하지는 않는다
  assert.ok(chaseSeconds(30, 3) > chaseSeconds(8, 3)); assert.ok(chaseSeconds(999, 3) <= CHASE_MAX && homeSeconds(999, 3) <= HOME_MAX);
  // 길은 두 끝과 물가(via)를 정확히 지나고 고르게 나아간다
  const a = [0, 0, 0] as const, b = [10, -2, 3] as const, via = [6, 1, 0] as const, d0 = [1, 0, 0] as const, d1 = [0, 0, 1] as const, o: [number, number, number] = [0, 0, 0], was: [number, number, number] = [0, 0, 0];
  for (const v of [null, via]) {
    legAt(0, a, d0, b, d1, v, 3, o); assert.ok(Math.hypot(o[0], o[1], o[2]) < 1e-6); legAt(1, a, d0, b, d1, v, 3, o); assert.ok(Math.hypot(o[0] - b[0], o[1] - b[1], o[2] - b[2]) < 1e-6);
    const len = legLength(a, d0, b, d1, v, 3); let close = 9, step = 0; legAt(0, a, d0, b, d1, v, 3, was);
    for (let e = 0.005; e <= 1.0001; e += 0.005) { legAt(e, a, d0, b, d1, v, 3, o); step = Math.max(step, Math.hypot(o[0] - was[0], o[1] - was[1], o[2] - was[2]) / (len * 0.005)); close = Math.min(close, Math.hypot(o[0] - via[0], o[1] - via[1], o[2] - via[2])); was[0] = o[0]; was[1] = o[1]; was[2] = o[2]; }
    assert.ok(step < 1.25, `고르게 ${step.toFixed(2)}`); if (v) assert.ok(close < 0.15, `물가를 지난다 ${close.toFixed(2)}`);
  }
});

test("장면 — 해변의 사냥꾼은 물가를 거쳐 가고, 턱은 한 번에 하나만 붙는다", () => {
  assert.match(scene, /meal\.via=shoreVia\(pred,/); assert.match(scene, /const V=shoreVia\(pred,/);
  // 한 몸에 턱이 둘 붙으면 셰이더가 깨져 몸이 통째로 안 보인다(그림자만 남았다) — 사냥을 시작하면 노려보던 턱부터 뗀다
  assert.match(scene, /for\(const s of pair\)\{dropFeedJaw\(s\);/, "사냥 · 싸움의 두 마리 모두"); assert.ok((scene.match(/!inMeal\(/g) ?? []).length >= 2);
  assert.match(scene, /\|\|inMeal\(id\)\)continue;if\(!m\.feedJaw\)/);
});

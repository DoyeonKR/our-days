import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { BOATS, SURGE, boatOf, groundAt, startPose, surgeSafeAngle, surgeVerdict, surgeWait } from "./voyage.ts";

test("큰 파도 · 뱃머리로 받으면 타 넘고 옆구리로 받으면 작은 배는 가라앉는다", () => {
  const raft = boatOf("raft");
  assert.equal(surgeVerdict(raft, 0, 0), "ride");
  assert.equal(surgeVerdict(raft, 0.3, 0), "ride");
  assert.equal(surgeVerdict(raft, Math.PI / 2, 0), "sink");
  assert.equal(surgeVerdict(raft, Math.PI, 0), "sink");
  // 각을 한 바퀴 돌려도 같다
  assert.equal(surgeVerdict(raft, 0.2 + Math.PI * 4, 0), "ride");
  assert.equal(surgeVerdict(raft, -0.2, Math.PI * 2), "ride");
});

test("큰 파도 · 튼튼한 배일수록 비스듬히 받아도 버티고, 탐사선 · 크루즈는 끄떡없다", () => {
  const order = ["raft", "rowboat", "tongtong", "fisher"].map((k) => surgeSafeAngle(boatOf(k)));
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1]);
  assert.ok(order[0] > 0.6 && order[0] < 0.9, "뗏목은 약 44°");
  for (const k of ["explorer", "cruise"]) for (const a of [0, 1, 2, 3]) assert.equal(surgeVerdict(boatOf(k), a, 0), "shrug");
  // 그 밖의 배는 옆구리(90°)로 받으면 모두 가라앉는다 — 배를 바꾸는 까닭
  for (const b of BOATS) if (b.hull < 0.9) assert.equal(surgeVerdict(b, Math.PI / 2, 0), "sink", b.key);
});

test("큰 파도 · 가끔 온다(처음 50~85초, 그다음 75~140초)", () => {
  assert.equal(surgeWait(true, 0), SURGE.first[0]);
  assert.equal(surgeWait(true, 1), SURGE.first[1]);
  assert.equal(surgeWait(false, 0), SURGE.gap[0]);
  assert.equal(surgeWait(false, 1), SURGE.gap[1]);
  assert.ok(SURGE.first[0] >= 30 && SURGE.gap[0] >= 60, "너무 잦지 않게");
});

test("큰 파도 · 출발점 앞바다는 파도가 오지 않는 얕은 물이 아니어도 다시 나오는 자리다", () => {
  const h = startPose("home");
  assert.ok(Number.isFinite(h.x) && Number.isFinite(h.z));
  assert.ok(groundAt(h.x, h.z) < 0, "물 위에서 다시 나온다");
});

test("큰 파도 · 장면은 깊은 물 · 항해 중에만 부르고, 가라앉으면 출발점으로 돌아간다", () => {
  const src = readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8");
  assert.match(src, /groundAt\(s\.x, s\.z\) > SURGE\.deep/);
  assert.match(src, /if \(dressing \|\| showing\) return;/);
  assert.match(src, /startSail\(startPose\(HOME_KEY\), boat\)/);
  assert.match(src, /on\.surge\(\{ kind: "back" \}\)/);
  // 낚시 중에는 파도가 잦아든다
  assert.match(src, /surge\.fade\(\);\n    \}\n    const hit = surge\.step/);
  const fx = readFileSync(new URL("./voyage3d/surge.ts", import.meta.url), "utf8");
  // 배나 사진기에 닿으면 부서진다 — 물 벽이 화면을 통째로 덮지 않게
  assert.match(fx, /after < 1 \|\| camIn/);
  // 처음 솟는 순간 셰이더를 짜느라 멈추지 않게 미리 짠다 · 셰이더 글은 ASCII 만
  assert.match(src, /life\.warm\(surge\.root\)/);
  const glsl = fx.match(/`[^`]*`/g) ?? [];
  for (const g of glsl) assert.ok(/^[\x00-\x7f]*$/.test(g), "셰이더에 ASCII 밖 글자");
});

test("큰 파도 앞의 골 · 배가 물에 닿는 띠 — 바다 · 배 · 셰이더가 같은 식을 쓴다", async () => {
  const { troughShape, TROUGH } = await import("./voyage3d/surge.ts");
  // 얼굴 바로 앞은 아직 안 꺼지고, 몇 m 앞에서 가장 깊고, 멀리 가면 잦아든다 · 옆 끝도 잦아든다
  assert.equal(troughShape(0, 0), 0);
  assert.ok(troughShape(TROUGH.deep + 0.5, 0) > 0.95);
  assert.equal(troughShape(TROUGH.to + 1, 0), 0);
  assert.equal(troughShape(TROUGH.deep + 0.5, SURGE.width * 0.5 + 1), 0);
  assert.equal(troughShape(-10, 0), 0, "파도 뒤는 꺼지지 않는다");
  const src = readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8");
  // 배 · 사진기 높이(yAt)와 배 놓기가 골을 따라 내려앉는다 — 바다만 꺼지면 배가 허공에 뜬다
  assert.match(src, /yAt = \(x: number, z: number\) => waveAt\(x, z, seaT, ampAt\(x, z\)\)\.y \+ surge\.troughAt\(x, z\)/);
  assert.match(src, /const y = s\.y \+ \(s\.air > 0 \? 0 : surge\.troughAt\(s\.x, s\.z\)\)/);
  assert.match(src, /uSurgeA\.value = surge\.troughTo\(ocean\.uniforms\.uSurge\.value\)/);
  // 물에 닿는 띠는 가라앉은 뒤 · 뜬 동안 · 배 고르기 창에선 끈다
  assert.match(src, /const gone = sinkT > 2\.4 \|\| s\.air > 0\.25 \|\| showing; ocean\.uniforms\.uHull\.value\.set/);
  const oc = readFileSync(new URL("./voyage3d/ocean.ts", import.meta.url), "utf8");
  assert.match(oc, /smoothstep\(\$\{f\(TROUGH\.from\)\},\$\{f\(TROUGH\.deep\)\},u\)\*\(1\.-smoothstep\(\$\{f\(TROUGH\.deep \+ 1\.5\)\},\$\{f\(TROUGH\.to\)\},u\)\)/);
  for (const g of oc.match(/`[^`]*`/g) ?? []) assert.ok(/^[\x00-\x7f]*$/.test(g.replace(/\$\{[^}]*\}/g, "")), "바다 셰이더에 ASCII 밖 글자");
});

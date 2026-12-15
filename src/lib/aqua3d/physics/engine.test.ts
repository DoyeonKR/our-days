import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createAquaPhysics, createTsAquaPhysics, type AquaPhysicsWorld } from "./engine.ts";

const wasmBytes = readFileSync(path.join(process.cwd(), "public/aqua/physics/aqua_physics.wasm"));

function dist3(arr: Float32Array, a: number, b: number): number {
  const dx = arr[a * 3] - arr[b * 3];
  const dy = arr[a * 3 + 1] - arr[b * 3 + 1];
  const dz = arr[a * 3 + 2] - arr[b * 3 + 2];
  return Math.hypot(dx, dy, dz);
}

function runSuite(label: string, w: AquaPhysicsWorld) {
  w.reset();
  // 1. Buoyancy vs sinking
  const floater = w.addBody(-1, 0, 0, 0.1, 1, 1.45, 0.5, 1.5);
  const sinker = w.addBody(1, 0, 0, 0.1, 1, 0.4, 0.5, 1.5);
  for (let i = 0; i < 120; i++) w.step(1 / 60, 4);
  const pos = w.bodyPositions();
  assert.ok(pos[floater * 3 + 1] > 1.2, `${label}: floater y=${pos[floater * 3 + 1]}`);
  assert.ok(pos[sinker * 3 + 1] < -1.1, `${label}: sinker y=${pos[sinker * 3 + 1]}`);

  // 2. Spatial-hash rigid collision
  w.reset();
  w.setCurrent(0, 0, 0, 0);
  const b0 = w.addBody(-0.4, 0, 0, 0.18, 1, 1.0, 0.85, 0.1);
  const b1 = w.addBody(0.4, 0, 0, 0.18, 1, 1.0, 0.85, 0.1);
  w.setBodyVel(b0, 2.2, 0, 0);
  w.setBodyVel(b1, -2.2, 0, 0);
  for (let i = 0; i < 40; i++) w.step(1 / 60, 4);
  const vel = w.bodyVelocities();
  assert.ok(vel[b0 * 3] < -0.4 && vel[b1 * 3] > 0.4, `${label}: bounce v0=${vel[b0 * 3]}, v1=${vel[b1 * 3]}`);
  assert.ok(dist3(w.bodyPositions(), b0, b1) >= 0.35, `${label}: no overlap`);

  // 3. XPBD kelp/tentacle chain under current + vortex
  w.reset();
  w.addVortex(0, 0, 0, 2.8, 2.0);
  const root = w.addChain(0, -1.5, 0, 10, 0.15, 1.35, 0.0, 0.035, 1);
  for (let i = 0; i < 90; i++) w.step(1 / 60, 6);
  const np = w.nodePositions();
  for (let i = 0; i < 10; i++) {
    const err = Math.abs(dist3(np, root + i, root + i + 1) - 0.15);
    assert.ok(err < 0.02, `${label}: XPBD segment ${i} err=${err}`);
  }

  // 4. Analytic 2-bone foot IK + sand floor clamping
  w.reset();
  const ik = w.solveFootIK(0, 0, 0, 0.2, -3.0, 0, 0.9, 0.9, 1, 0, 0);
  const l1 = Math.hypot(ik[0], ik[1], ik[2]);
  const l2 = Math.hypot(ik[3] - ik[0], ik[4] - ik[1], ik[5] - ik[2]);
  const fy = w.floorAt(0.2, 0);
  assert.ok(ik[4] >= fy - 1e-3, `${label}: footY ${ik[4]} >= floorY ${fy}`);
  assert.ok(Math.abs(l1 - 0.9) < 0.01 && Math.abs(l2 - 0.9) < 0.01, `${label}: IK L1=${l1}, L2=${l2}`);
}

test("AquaPhysics C++20 WASM 백엔드 — 부력 · 공간해시 충돌 · XPBD 촉수 · 2-Bone IK", async () => {
  const w = await createAquaPhysics(wasmBytes);
  assert.equal(w.backend, "wasm");
  runSuite("wasm", w);
});

test("AquaPhysics TypeScript 폴백 백엔드 — WASM 코어와 동일한 물리 결과", async () => {
  const ts = createTsAquaPhysics();
  assert.equal(ts.backend, "ts");
  runSuite("ts", ts);

  // Direct numeric parity check between WASM and TS
  const wasm = await createAquaPhysics(wasmBytes);
  for (const w of [wasm, ts]) {
    w.reset();
    w.addBody(0.2, 0.4, -0.1, 0.12, 1.0, 0.7, 0.5, 1.4);
    w.addChain(-0.5, -1.5, 0.2, 8, 0.15, 1.3, 0.0005, 0.03, 1);
    w.addVortex(0.1, 0.0, 0.1, 2.2, 1.8);
    for (let i = 0; i < 60; i++) w.step(1 / 60, 4);
  }
  const wp = wasm.bodyPositions(), tp = ts.bodyPositions();
  assert.ok(Math.hypot(wp[0] - tp[0], wp[1] - tp[1], wp[2] - tp[2]) < 0.02, "WASM vs TS body parity");
  const wn = wasm.nodePositions(), tn = ts.nodePositions();
  assert.ok(Math.hypot(wn[8 * 3] - tn[8 * 3], wn[8 * 3 + 1] - tn[8 * 3 + 1], wn[8 * 3 + 2] - tn[8 * 3 + 2]) < 0.03, "WASM vs TS XPBD tip parity");
});

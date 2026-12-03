// 바다이구아나(2026-12-03) [사용자: "다른데서 모델링 하고 있는데 아직 고쳐야할게 많은 것 같아 풀당겨서 확인해봐"] — 실제 GLB · 실제 fishMotion · 실제 한 프레임(stepFish)으로 잰다.
// 예전 판: 모래사장에서 펭귄처럼 꼬리 끝으로 서서 걸었고(PENGUIN_WALKERS · habit walk), 다리는 몸 옆에 파묻힌 덩어리 · 세 나이가 같은 파일이었다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { PENGUIN_WALKERS } from "./anatomy.ts";
import { IGUANA_HEIGHT, isIguanaRig } from "./iguanamotion.ts";
import type { Course } from "./habits.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, fishLength, schoolsOf, tankTall, wideScale } from "./world.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { FISH_BASE_CM } from "../aquarium.ts";

await MeshoptDecoder.ready;
const KEYS = ["marine_iguana", "juv_marine_iguana", "fry_marine_iguana"], webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) };
async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); let mesh!: T.SkinnedMesh; g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; }); return { holder, scene: g.scene, mesh };
}
const FEET = ["paw_L", "paw_R", "ankle_L", "ankle_R"];

test("세 나이가 다른 모델이고 벌린 네 다리 · 꼬리 마디를 갖췄다 — 두 발로 서는 몸이 아니다", async () => {
  assert.equal(new Set(KEYS.map((k) => readFileSync(`public/aqua/models/fish/${k}.glb`).toString("base64"))).size, 3);
  assert.ok(!PENGUIN_WALKERS.test("marine_iguana"));
  for (const key of KEYS) {
    const { scene } = await load(key); assert.ok(isIguanaRig(scene), key); scene.updateMatrixWorld(true); const at = (n: string) => scene.getObjectByName(n)!.getWorldPosition(new T.Vector3());
    // 벌린 다리 — 팔꿈치 · 무릎이 어깨 · 골반보다 옆으로 나와 있다
    for (const [a, b] of [["fin_L", "fin_L_tip"], ["leg_L", "knee_L"]]) assert.ok(at(b).z - at(a).z > 0.1, `${key} ${b}`);
  }
});

test("걷기 — 몸은 눕힌 채(머리가 꼬리보다 조금만 높다) 네 발이 번갈아 들리고, 딛은 발은 안 미끄러지고, 바닥에 붙어 있다", async () => {
  for (const key of KEYS) {
    const { holder, scene, mesh } = await load(key), anim = fishMotion(scene, "marine_iguana", key), feet = FEET.map((n) => scene.getObjectByName(n)!), dt = 1 / 60, V = 0.2, v = new T.Vector3();
    const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, pts = feet.map(() => -1), jy = feet.map(() => 1e9); scene.updateMatrixWorld(true);
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { if (sw.getComponent(i, k) < 0.8) continue; const f = feet.indexOf(mesh.skeleton.bones[si.getComponent(i, k)] as never); if (f < 0) continue; const y = mesh.getVertexPosition(i, v).y; if (y < jy[f]) { jy[f] = y; pts[f] = i; } }
    const track = feet.map(() => [] as T.Vector3[]), low: number[] = []; let yaw = 0;
    for (let k = 0; k < 700; k++) {
      holder.position.x += V * 2 * dt; anim(k * dt, 1, { dt, effort: 1, speed: V, land: 1, upright: 1 } as never); holder.updateMatrixWorld(true); if (k < 200) continue;
      feet.forEach((_, f) => track[f].push(mesh.localToWorld(mesh.getVertexPosition(pts[f], new T.Vector3())))); const hip = scene.getObjectByName("spine_4")!, ch = scene.getObjectByName("spine_2")!; yaw = Math.max(yaw, Math.abs(new T.Vector3(1, 0, 0).transformDirection(hip.matrixWorld).z - new T.Vector3(1, 0, 0).transformDirection(ch.matrixWorld).z));
      if (k % 25 === 0) { let y = 1e9; for (let i = 0; i < si.count; i += 2) y = Math.min(y, mesh.localToWorld(mesh.getVertexPosition(i, v)).y); low.push(y / 2); }
      const h = scene.getObjectByName("spine_0")!.getWorldPosition(new T.Vector3()), t = scene.getObjectByName("tail_2")!.getWorldPosition(new T.Vector3()); assert.ok(h.x - t.x > 1 && h.y - t.y < 0.45, `${key} 몸이 섰다 ${(h.y - t.y).toFixed(2)}`);
    }
    for (const y of low) assert.ok(Math.abs(y + IGUANA_HEIGHT) < 0.02, `${key} 발바닥 ${y.toFixed(3)} ≠ ${-IGUANA_HEIGHT}`);
    const slip: number[] = []; track.forEach((t, f) => { const lo = Math.min(...t.map((p) => p.y)), hi = Math.max(...t.map((p) => p.y)); assert.ok(hi - lo > 0.05, `${key} ${FEET[f]} 들림 ${(hi - lo).toFixed(3)}`); for (let i = 1; i < t.length; i++) if (t[i].y - lo < 0.01 && t[i - 1].y - lo < 0.01) slip.push(Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt / (V * 2)); });
    slip.sort((a, b) => a - b); assert.ok(slip.length > 600 && slip[Math.floor(slip.length * 0.8)] < 0.2, `${key} 미끄러짐 ${slip[Math.floor(slip.length * 0.8)].toFixed(2)}배`);
    assert.ok(yaw > 0.3, `${key} 걸을 때 몸통이 좌우로 휜다 ${yaw.toFixed(2)}`);
  }
});

test("헤엄 — 다리는 몸 옆 뒤로 붙이고 꼬리가 좌우로 크게 물결친다(끝으로 갈수록 크게, 위아래로는 안 흔들린다)", async () => {
  for (const key of KEYS) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, "marine_iguana", key), at = (n: string) => scene.getObjectByName(n)!.getWorldPosition(new T.Vector3()), sp = (a: number[]) => Math.max(...a) - Math.min(...a), head: number[] = [], mid: number[] = [], tip: number[] = [], tipY: number[] = [];
    for (let k = 0; k < 420; k++) {
      anim(k / 60, 1, { dt: 1 / 60, effort: 1, speed: 0.5, land: 0 } as never); holder.updateMatrixWorld(true); if (k < 120) continue;
      head.push(at("spine_0").z); mid.push(at("spine_5").z); tip.push(at("tail_4").z); tipY.push(at("tail_4").y);
      // 어깨 · 골반 마디에서 본 자리로(몸통은 좌우로 물결친다)
      for (const [g, a, b] of [["spine_2", "fin_L", "paw_L"], ["spine_2", "fin_R", "paw_R"], ["spine_4", "leg_L", "ankle_L"], ["spine_4", "leg_R", "ankle_R"]]) { const G = scene.getObjectByName(g)!, A = G.worldToLocal(at(a)), B = G.worldToLocal(at(b)); assert.ok(A.x - B.x > 0.16 && Math.abs(B.z) - Math.abs(A.z) < 0.14, `${key} ${b} 가 몸 옆 뒤로 안 붙었다`); }
    }
    assert.ok(sp(tip) > 0.35 && sp(tip) > 2.2 * sp(mid) && sp(tip) > 3 * sp(head), `${key} 머리 ${sp(head).toFixed(2)} · 꼬리 뿌리 ${sp(mid).toFixed(2)} · 끝 ${sp(tip).toFixed(2)}`); assert.ok(sp(tipY) < 0.12 * sp(tip) + 0.03, `${key} 위아래 ${sp(tipY).toFixed(3)}`);
  }
});

test("길 — 모래사장에서 서지 않고(upright 0) 네 발로(fours) 걷다 멈춘다 · 뜨거나 묻히지 않는다", () => {
  const tier = 9, ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier), L = fishLength(FISH_BASE_CM.marine_iguana, "adult" as never);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, 6, beach) - WORLD.floor) * tall, shore = (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide;
  const fish = [{ id: 11, family: "marine_iguana", length: L }], bodies = [[11, { family: "marine_iguana", key: "marine_iguana", length: L, phase: 0, course: {} as Course }]] as [number, StepFish][];
  const b = { positions: new Float32Array(3), heading: new Float32Array(3), lengths: new Float32Array(1), pinned: new Float32Array(1), offsets: new Float32Array(3), rolls: new Float32Array(1), courses: [] as Course[], count: 0, shore, beach: { x: 4.65 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" } } as never as Parameters<typeof stepFish>[6];
  let n = 0, walk = 0, p = [0, 0, 0];
  for (let k = 0; k < 15 * 500; k++) {
    stepFish(bodies, schoolsOf(fish), () => L, k / 15, k ? 1 / 15 : 0, { wide, tall, deep, heightAt, obstacles: rockObstacles(tier, wide, deep), feed: null, hall: null }, b); const c = bodies[0][1].course, P = (b as never as { positions: Float32Array }).positions, v = Math.hypot(P[0] - p[0], P[1] - p[1], P[2] - p[2]) * 15 / L; p = [P[0], P[1], P[2]];
    assert.ok(!(c.upright ?? 0), "섰다"); if (k > 60 && (c.fours ?? 0) > 0.98 && (c.land ?? 0) > 0.98) { n++; if (v > 0.03) walk++; const h = (P[1] - heightAt(P[0], P[2])) / L; assert.ok(h > 0.09 && h < 0.17, `높이 ${h.toFixed(2)}`); }
  }
  assert.ok(n > 1500 && walk / n > 0.2 && walk / n < 0.75, `뭍 ${n} · 걷는 몫 ${(walk / n).toFixed(2)}`);
});

// 바다코끼리(2026-12-03) — 실제 GLB · 실제 walrusMotion · 실제 한 프레임(stepFish)으로 잠근다.
// 예전 판: 뼈 10개(뒷지느러미 관절 없음)라 해변에서 전혀 걷지 못하고 납작하게 굳어 있었고, 물속에서도 뒷지느러미 추진이 거의 없었다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { WALRUS_HEIGHT, isWalrusRig } from "./walrusmotion.ts";
import type { Course } from "./habits.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, fishLength, schoolsOf, tankTall, wideScale } from "./world.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { FISH_BASE_CM } from "../aquarium.ts";

await MeshoptDecoder.ready;
const KEYS = ["walrus", "juv_walrus", "fry_walrus"];
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) };

async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`);
  const g = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => webp as never)
    .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group();
  holder.add(g.scene);
  let mesh!: T.SkinnedMesh;
  g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; });
  return { holder, scene: g.scene, mesh };
}

const FEET = ["paw_L", "paw_R", "ankle_L", "ankle_R"];

test("바다코끼리 세 나이는 서로 다른 22관절 모델이다(앞·뒷지느러미 + 목 관절 완비)", async () => {
  assert.equal(new Set(KEYS.map((k) => readFileSync(`public/aqua/models/fish/${k}.glb`).toString("base64"))).size, 3);
  for (const key of KEYS) {
    const { scene, mesh } = await load(key);
    assert.ok(isWalrusRig(scene), `${key} walrus rig`);
    assert.equal(mesh.skeleton.bones.length, 22, `${key} 22관절`);
  }
});

test("바다코끼리 육지 보행 — 앞지느러미로 상체를 세우고 네 발이 들렸다 놓이며, 딛은 발 미끄러짐이 몸 빠르기의 0.1배 아래다", async () => {
  for (const key of KEYS) {
    const { holder, scene, mesh } = await load(key);
    const anim = fishMotion(scene, "walrus", key);
    const feet = FEET.map((n) => scene.getObjectByName(n)!);
    const dt = 1 / 60, V = 0.2, v = new T.Vector3();
    const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
    const pts = feet.map(() => -1), jy = feet.map(() => 1e9);
    scene.updateMatrixWorld(true);
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) {
      if (sw.getComponent(i, k) < 0.8) continue;
      const f = feet.indexOf(mesh.skeleton.bones[si.getComponent(i, k)] as never);
      if (f < 0) continue;
      const y = mesh.getVertexPosition(i, v).y;
      if (y < jy[f]) { jy[f] = y; pts[f] = i; }
    }
    const track = feet.map(() => [] as T.Vector3[]), low: number[] = [];
    for (let k = 0; k < 700; k++) {
      holder.position.x += V * 2 * dt;
      anim(k * dt, 1, { dt, effort: 1, speed: V, land: 1, fours: 1 } as never);
      holder.updateMatrixWorld(true);
      if (k < 200) continue;
      feet.forEach((_, f) => track[f].push(mesh.localToWorld(mesh.getVertexPosition(pts[f], new T.Vector3()))));
      if (k % 25 === 0) {
        let y = 1e9;
        for (let i = 0; i < si.count; i += 2) y = Math.min(y, mesh.localToWorld(mesh.getVertexPosition(i, v)).y);
        low.push(y / 2);
      }
      const head = scene.getObjectByName("spine_0")!.getWorldPosition(new T.Vector3());
      const hip = scene.getObjectByName("spine_5")!.getWorldPosition(new T.Vector3());
      assert.ok(head.y - hip.y > 0.14, `${key} 육지 보행 시 상체가 들려야 한다(${(head.y - hip.y).toFixed(2)})`);
    }
    for (const y of low) assert.ok(Math.abs(y + WALRUS_HEIGHT) < 0.025, `${key} 바닥 높이 ${y.toFixed(3)} ≠ ${-WALRUS_HEIGHT}`);
    const slip: number[] = [];
    track.forEach((t, f) => {
      const lo = Math.min(...t.map((p) => p.y)), hi = Math.max(...t.map((p) => p.y));
      assert.ok((hi - lo) / 2 > 0.006, `${key} ${FEET[f]} 들림 ${((hi - lo) / 2).toFixed(3)}`);
      for (let i = 1; i < t.length; i++) {
        if (t[i].y - lo < 0.012 && t[i - 1].y - lo < 0.012) {
          slip.push(Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt / (V * 2));
        }
      }
    });
    slip.sort((a, b) => a - b);
    const med = slip[Math.floor(slip.length * 0.5)]!;
    assert.ok(slip.length > 400 && med < 0.1, `${key} 딛은 발 미끄러짐 가운데 ${med.toFixed(2)}배`);
  }
});

test("바다코끼리 수중 유영 — 뒷지느러미를 좌우로 크게 저어 추진하고 앞지느러미는 조향 자세를 유지한다", async () => {
  for (const key of KEYS) {
    const { holder, scene } = await load(key);
    const anim = fishMotion(scene, "walrus", key);
    const at = (n: string) => scene.getObjectByName(n)!.getWorldPosition(new T.Vector3());
    const span = (a: number[]) => Math.max(...a) - Math.min(...a);
    const toeZ: number[] = [], foreY: number[] = [];
    for (let k = 0; k < 360; k++) {
      anim(k / 60, 1, { dt: 1 / 60, effort: 1, speed: 0.35, land: 0 } as never);
      holder.updateMatrixWorld(true);
      if (k < 100) continue;
      toeZ.push(at("toe_L").z);
      foreY.push(at("blade_L").y);
    }
    assert.ok(span(toeZ) > 0.25, `${key} 뒷지느러미 좌우 추진 폭 ${span(toeZ).toFixed(2)}`);
    assert.ok(span(foreY) < 0.18, `${key} 앞지느러미 안정 조향 ${span(foreY).toFixed(2)}`);
  }
});

test("바다코끼리 느린 헤엄(2026-12-25) — 앞지느러미를 번갈아 저어 나아가고 고개를 든다(예전엔 느려도 빠를 때와 같은 자세로 굳어 있었다)", async () => {
  for (const key of KEYS) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, "walrus", key);
    const at = (n: string) => scene.getObjectByName(n)!.getWorldPosition(new T.Vector3()), span = (a: number[]) => Math.max(...a) - Math.min(...a);
    const fore: number[] = [], gap: number[] = [], head: number[] = [];
    for (let k = 0; k < 900; k++) {
      anim(k / 60, 1, { dt: 1 / 60, effort: 1, speed: 0.06, land: 0 } as never); holder.updateMatrixWorld(true); if (k < 240) continue;
      const l = at("blade_L").sub(at("fin_L")), r = at("blade_R").sub(at("fin_R")); fore.push(l.x); gap.push(l.x - r.x); head.push(at("spine_0").y - at("spine_4").y);
    }
    assert.ok(span(fore) > 0.15, `${key} 앞지느러미 젓는 폭 ${span(fore).toFixed(2)}`); assert.ok(span(gap) > 0.3, `${key} 좌우가 번갈지 않는다 ${span(gap).toFixed(2)}`);
    assert.ok(Math.min(...head) > 0.08, `${key} 고개를 안 든다 ${Math.min(...head).toFixed(2)}`);
  }
});

test("바다코끼리 길 — 모래사장에서 서지 않고(upright 0) 네 지느러미로 걷다 멈춘다", () => {
  const tier = 9, ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier), L = fishLength(FISH_BASE_CM.walrus, "adult" as never);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, 6, beach) - WORLD.floor) * tall;
  const shore = (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide;
  const fish = [{ id: 11, family: "walrus", length: L }];
  const bodies = [[11, { family: "walrus", key: "walrus", length: L, phase: 0, course: {} as Course }]] as [number, StepFish][];
  const b = { positions: new Float32Array(3), heading: new Float32Array(3), lengths: new Float32Array(1), pinned: new Float32Array(1), offsets: new Float32Array(3), rolls: new Float32Array(1), courses: [] as Course[], count: 0, shore, beach: { x: 4.65 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" } } as never as Parameters<typeof stepFish>[6];
  let n = 0, walk = 0, p = [0, 0, 0];
  for (let k = 0; k < 15 * 500; k++) {
    stepFish(bodies, schoolsOf(fish), () => L, k / 15, k ? 1 / 15 : 0, { wide, tall, deep, heightAt, obstacles: rockObstacles(tier, wide, deep), feed: null, hall: null }, b);
    const c = bodies[0][1].course, P = (b as never as { positions: Float32Array }).positions;
    const v = Math.hypot(P[0] - p[0], P[1] - p[1], P[2] - p[2]) * 15 / L;
    p = [P[0], P[1], P[2]];
    assert.ok(!(c.upright ?? 0), "바다코끼리가 꼿꼿이 섰다");
    if (k > 60 && (c.fours ?? 0) > 0.98 && (c.land ?? 0) > 0.98) {
      n++;
      if (v > 0.03) walk++;
      const h = (P[1] - heightAt(P[0], P[2])) / L;
      assert.ok(h > 0.09 && h < 0.17, `바다코끼리 뭍 높이 ${h.toFixed(2)}`);
    }
  }
  assert.ok(n > 1000 && walk / n > 0.12 && walk / n < 0.75, `뭍 ${n} · 걷는 몫 ${(walk / n).toFixed(2)}`);
});

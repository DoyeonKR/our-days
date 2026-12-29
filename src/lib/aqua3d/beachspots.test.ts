// 해변 자리 나누기(2026-12-29) — 뭍에 오른 동물이 서로 포개지지 않는다.
// 고치기 전 → 뒤(50마리 수조 · 북극곰 2 · 초당 60장 · 500초): 뭍에 있는 동물 중 겹친 몫 67.5% → 9.3%(표본 1) · 54.9% → 12.1%(표본 3).
import "./pinrandom.ts"; // 맨 먼저 — habits 의 세션 값이 실행마다 달라지지 않게
import { test } from "node:test";
import assert from "node:assert/strict";
import { layoutSpots, strayCost, type SpotFish } from "./beachspots.ts";
import { buildStroll, type StrollSpec } from "./landstroll.ts";
import { FISH_BASE_CM } from "../aquarium.ts";
import { makeHabitat, BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { BEACH_RIGHT_X } from "./habits.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { fishLength, schoolsOf, tankTall, wideScale, WORLD } from "./world.ts";
import type { Course } from "./habits.ts";

const area = () => ({ xMin: (z: number) => 18 + Math.max(0, z) * 0.5, xMax: 40, zMin: -6.5, zMax: 4 });
const home = (share: number): [number, number] => [20 + ((share * 7.3) % 18), -6 + ((share * 3.7) % 9.5)];
const herd: SpotFish[] = [];
[[10, 5.2, 6], [40, 3.4, 5], [70, 3.6, 3], [90, 3.1, 2], [120, 2.2, 1], [130, 4.4, 1]].forEach(([id0, L, n]) => { for (let i = 0; i < n; i++) herd.push({ id: id0 + i, L: L * (i ? 0.7 : 1), half: L * (i ? 0.7 : 1) * 0.42, leader: id0, slot: i }); });

test("자리 나누기 — 몸 크기만큼 떨어지고, 마른 모래 안이고, 같은 구성이면 같은 자리고, 새 동물이 와도 있던 자리는 그대로다", () => {
  const a = layoutSpots(herd, area, home), b = layoutSpots([...herd].reverse(), area, home), more = layoutSpots([...herd, { id: 500, L: 3, half: 1.26, leader: 500, slot: 0 }], area, home), q = [...a.values()], ar = area();
  assert.equal(a.size, herd.length);
  for (let i = 0; i < q.length; i++) {
    assert.ok(q[i].z >= ar.zMin - 1e-6 && q[i].z <= ar.zMax + 1e-6 && q[i].x >= ar.xMin(q[i].z) - 1e-5 && q[i].x <= ar.xMax + 1e-5, `${q[i].id} 모래 밖`);
    for (let j = i + 1; j < q.length; j++) { const d = Math.hypot(q[i].x - q[j].x, q[i].z - q[j].z); assert.ok(d >= q[i].half + q[j].half, `${q[i].id} · ${q[j].id} 가 겹친다(${d.toFixed(2)})`); }
  }
  for (const s of q) { const o = b.get(s.id)!, m = more.get(s.id)!; assert.deepEqual([o.x, o.z], [s.x, s.z]); assert.deepEqual([m.x, m.z], [s.x, s.z]); }
  // 가족은 흩어지지 않는다 — 대장 곁
  for (const s of q) { const h = a.get(s.leader)!; assert.ok(Math.hypot(s.x - h.x, s.z - h.z) < h.L * 2.6, `${s.id} 가 대장과 떨어졌다`); }
});

test("걷는 길 — 남이 누운 자리에서 멈추지 않는다 · 안 주면 예전 길 그대로다", () => {
  const list = [{ x: 9.5, z: 0.4, stop: 1.6, pass: 1 }, { x: 11, z: -1.5, stop: 1.6, pass: 1 }];
  let hit = 0, stops = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const o: StrollSpec = { seed: seed * 7919, dur: 90, L: 1.6, v: 0.3, area: { xMin: () => 6, xMax: 16, zMin: -5, zMax: 5 }, entry: () => 6, x: 9 + (seed % 5), z: -3 + (seed % 7), range: 2.2, stand: 0.4 };
    assert.deepEqual([...buildStroll({ ...o, avoid: [] }).x], [...buildStroll(o).x]);
    const free = list.every((q) => Math.hypot(q.x - o.x, q.z - o.z) > q.stop); if (!free) continue;
    const p = buildStroll({ ...o, avoid: list }); let was = true;
    for (let i = 20; i < p.n - 20; i++) { const still = p.v[i] === 0; if (still && !was) { stops++; if (list.some((q) => Math.hypot(q.x - p.x[i], q.z - p.z[i]) < q.stop * 0.8)) hit++; } was = still; }
  }
  assert.ok(stops > 60, `멈춤 ${stops}`); assert.ok(hit / stops < 0.06, `남의 자리에서 멈춘 몫 ${(hit / stops).toFixed(3)}`);
  assert.equal(strayCost(list, 0, 8, 1, 8), 0); assert.ok(strayCost(list, 8, 0.4, 9.5, 0.4) > 1);
});

test("붐비는 해변 — 북극곰 둘과 물범 · 바다사자 가족이 함께 있어도 뭍의 동물이 포개져 눕지 않는다(초당 60장)", () => {
  const tier = 9, ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier);
  const h = makeHabitat(tier); const right = h.beachRest?.right ?? BEACH_RIGHT_X; h.dispose();
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall;
  const shore = (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide;
  const roster: [string, number][] = [["polar_bear", 2], ["steller_sea_lion", 6], ["spotted_seal", 5], ["japanese_sea_lion", 3], ["fur_seal", 2], ["walrus", 1], ["chinstrap_penguin", 1]];
  let id = 3; const fish = roster.flatMap(([family, n]) => Array.from({ length: n }, (_, i) => ({ id: (id += 7), family, length: fishLength(FISH_BASE_CM[family] ?? 200, family) * (i > 1 ? 0.75 : 1) })));
  const n = fish.length, schools = schoolsOf(fish), byId = new Map(fish.map((f) => [f.id, f.length]));
  const bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
  const b = { positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0, shore, beach: { x: (4.65 + (right - 4.65) * 0.3) * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const, maxX: right * wide } };
  const obstacles = rockObstacles(tier, wide, deep); let ashore = 0, over = 0, deepPairs = 0, frames = 0; const HZ = 60;
  for (let k = 0; k < 240 * HZ; k++) {
    stepFish(bodies, schools, (i) => byId.get(i), k / HZ, k ? 1 / HZ : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b);
    if (k < 10 * HZ || k % (HZ / 2)) continue; frames++;
    const on: number[] = []; for (let i = 0; i < n; i++) if ((b.courses[i].land ?? 0) > 0.95) on.push(i); const bad = new Set<number>();
    for (let u = 0; u < on.length; u++) for (let v = u + 1; v < on.length; v++) { const i = on[u], j = on[v], need = (b.lengths[i] + b.lengths[j]) * 0.21, d = Math.hypot(b.positions[i * 3] - b.positions[j * 3], b.positions[i * 3 + 2] - b.positions[j * 3 + 2]); if (d < need * 0.7) { bad.add(i); bad.add(j); } if (d < need * 0.35) deepPairs++; }
    ashore += on.length; over += bad.size;
  }
  assert.ok(ashore / frames > 3, `뭍 ${(ashore / frames).toFixed(2)}`); assert.ok(over / ashore < 0.12, `포개진 몫 ${(over / ashore).toFixed(3)}`); assert.ok(deepPairs / frames < 0.06, `완전히 포개진 쌍 ${(deepPairs / frames).toFixed(3)}`);
});

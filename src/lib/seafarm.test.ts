import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FARM, FARM_BUOYS, FARM_R, FARMS, farmBuoy, farmFlag, farmPush } from "./seafarm.ts";
import { quayGround, quayInside, quayLine } from "./quay.ts";
import { BOATS, PLACES, WORLD_R, groundAt, startPose, startSail, stepSail, zoneOf } from "./voyage.ts";
import { FARM_HULL, SeaFarms } from "./voyage3d/farms.ts";
import { rideShape } from "./voyage3d/surge.ts";

const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

test("부표 밭: 섬 사이 깊은 물에만 뜨고 낚시 자리 · 출발점을 막지 않는다", () => {
  assert.ok(FARMS.length >= 9, `밭 ${FARMS.length}`);
  for (const f of FARMS) {
    assert.ok(Math.hypot(f.x, f.z) + FARM_R < WORLD_R);
    for (let i = 0; i < FARM_BUOYS; i++) {
      const b = farmBuoy(f, i); assert.ok(groundAt(b.x, b.z) < -5, `얕은 부표 ${f.seed}:${i}`); assert.ok(Math.hypot(b.x - f.x, b.z - f.z) <= FARM_R + 3);
      for (const p of PLACES) { const z = zoneOf(p); assert.ok(Math.hypot(z.x - b.x, z.z - b.z) > z.r, `${p.key} 낚시 자리에 부표`); }
    }
    const h = startPose(); assert.ok(Math.hypot(h.x - f.x, h.z - f.z) > FARM_R);
  }
  for (let i = 0; i < FARMS.length; i++) for (let j = i + 1; j < FARMS.length; j++) assert.ok(Math.hypot(FARMS[i].x - FARMS[j].x, FARMS[i].z - FARMS[j].z) > FARM_R * 1.6, `밭끼리 겹침 ${i}-${j}`);
});

test("부표 밭: 같은 자리표에서만 정해져 모든 폰이 같은 부표를 본다", () => {
  const f = FARMS[0]; assert.deepEqual(farmBuoy(f, 20), farmBuoy({ ...f }, 20)); assert.equal(farmBuoy(f, FARM.cols).row, 1);
  assert.equal(new Set([0, 1, 2, 3].map((i) => { const c = farmFlag(f, i); return `${c.x.toFixed(1)},${c.z.toFixed(1)}`; })).size, 4);
  for (const name of ["./seafarm.ts", "./voyage3d/farms.ts"]) assert.ok(!/Math\.random|Date\.now|performance\.now/.test(src(name)), name);
});

test("부표 밭: 배가 지나가면 옆으로 밀려 잠기고, 지나간 뒤엔 제자리로 돌아온다", () => {
  const o = new Float32Array(3), at = (u: number, v: number) => { o.fill(0); farmPush(u, v, 0, 0, 1, 0, 8, 2, o); return [...o]; };
  for (const v of [-1, -0.2, 0.2, 1]) { const [x, z, dip] = at(0, v); assert.equal(Math.abs(x), 0); assert.ok(Math.abs(v + z) >= 2, `배 안에 남은 부표 ${v}`); assert.ok(Math.sign(z) === Math.sign(v)); assert.ok(dip > 0.3 && dip <= 0.75); }
  assert.deepEqual(at(10, 0.5), [0, 0, 0]); assert.deepEqual(at(-60, 0.5), [0, 0, 0]); assert.deepEqual(at(0, 6), [0, 0, 0]);
  let last = at(9.1, 0.5)[1]; for (let u = 9; u > -40; u -= 0.1) { const z = at(u, 0.5)[1]; assert.ok(Math.abs(z - last) < 0.75, `튐 ${u.toFixed(1)} ${(z - last).toFixed(2)}`); last = z; }
  const still = new Float32Array(3); farmPush(0, 0, 0, 0, 1, 0, 0, 2, still); assert.deepEqual([...still], [0, 0, 0]);
});

test("부표 밭: 가까울 때만 묶음 셋으로 그리고, 물보라는 부표 하나에 한 번만 튄다", () => {
  let splashes = 0; const s = new SeaFarms(() => splashes++), hull = new Float32Array(FARM_HULL * 4), f = FARMS[0], b = farmBuoy(f, 40), run = (night = 0, still = false) => s.step(f.x, f.z, 10, () => 0.5, hull, () => 0, 9, night, still);
  s.step(f.x + 3000, f.z, 10, () => 0.5, hull, () => 0, 9, 0, false); assert.ok(s.root.children.every((o) => !o.visible));
  run(); assert.equal(splashes, 0); assert.equal(s.root.children.filter((o) => o.visible).length, 2); run(1); assert.equal(s.root.children.filter((o) => o.visible).length, 3);
  hull.set([b.x, b.z, 1, 0, 0.5, 1]); run(); const n = splashes; assert.ok(n >= 1); run(); assert.equal(splashes, n); hull.fill(0); run(); hull.set([b.x, b.z, 1, 0, 0.5, 1]); run(0, true); assert.equal(splashes, n);
  let tri = 0; for (const o of s.root.children) { const m = o as unknown as { count: number; geometry: { index: { count: number } | null; attributes: { position: { count: number } } } }; tri += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * m.count; }
  assert.ok(tri < 50_000, `삼각형 ${tri}`); s.dispose();
});

test("부표 밭: 큰 파도가 오면 타고 올랐다가 등으로 내려온다 · 셰이더는 미리 짠다", () => {
  assert.ok(rideShape(1) > 0.95); assert.equal(rideShape(8), 0); assert.ok(rideShape(-30) < 0.05); let up = 0; for (let u = 6; u > 1; u -= 0.5) { assert.ok(rideShape(u) >= up - 1e-9); up = rideShape(u); }
  const s = new SeaFarms(() => {}), hull = new Float32Array(FARM_HULL * 4), f = FARMS[0], y = (lift: number) => { s.step(f.x, f.z, 10, () => 0.5, hull, () => lift, 0, 0, false); return (s.root.children[0] as unknown as { instanceMatrix: { array: Float32Array } }).instanceMatrix.array[13]; };
  assert.ok(Math.abs(y(3) - y(0) - 3) < 1e-4); let baked = 0; const seen = s.root.children.map((o) => o.visible); s.warm((o) => { assert.ok(o.visible); baked++; }); assert.equal(baked, 3); assert.deepEqual(s.root.children.map((o) => o.visible), seen); s.dispose();
  assert.match(src("./voyage3d/scene.ts"), /farms\.warm\(life\.warm\)/);
});

test("항구 돌 부두: 세 항구에만 두르고, 눈이 그칠 때 송이가 빗줄기로 바뀌지 않는다", () => {
  const isle = src("./voyage3d/islands.ts"), scene = src("./voyage3d/scene.ts");
  assert.equal(PLACES.filter((p) => quayLine(p.key)).length, 3); assert.equal(isle.match(/ quay\(k, line\)/g)?.length, 1);
  assert.match(scene, /if \(wet\) rain\.uniforms\.uSnow\.value = wx === "snow" \? 1 : 0;/); assert.match(scene, /farms\.dispose\(\)/);
});

test("항구 돌 부두: 어느 배로 들이받아도 뱃머리가 벽을 뚫지 않고, 빠져나올 수 있다", () => {
  for (const key of ["home", "harbor", "starsea"]) {
    const q = quayLine(key)!, bare = { ...q, fleet: [] }; assert.ok(q.edge.every((r, i) => !i || Math.abs(r - q.edge[i - 1]) < 9), `${key} 벽이 꺾임`);
    for (const b of BOATS.filter((_, i) => i % 3 === 0 || i === BOATS.length - 1)) for (const t of [0.06, 0.3, 0.5, 0.72, 0.94]) {
      const a = q.a0 + (q.a1 - q.a0) * t; let s = startSail({ x: q.x + Math.cos(a) * 140, z: q.z + Math.sin(a) * 140, heading: a + Math.PI }, b), into = -99;
      const run = (gas: number, sec: number, steer = 0) => { for (let i = 0; i < sec * 60; i++) { const h = s.heading; s = stepSail(s, { steer, gas, boost: false }, b, { t: 0, amp: 0, wind: { angle: 0, power: 0 }, ground: (x, z) => Math.max(groundAt(x, z), quayGround(x, z, Math.cos(h), Math.sin(h), b.len, b.len * 0.32)) }, 1 / 60); into = Math.max(into, quayInside(bare, s.x + Math.cos(s.heading) * b.len / 2, s.z + Math.sin(s.heading) * b.len / 2) - 0.4); } };
      run(1, 12); assert.ok(into < 0.3, `${key} ${b.key} ${t} 벽 속 ${into.toFixed(1)}m`); const stop = { ...s }; let out = 0; for (const [gas, steer] of [[-1, 0], [1, 1]]) { s = { ...stop }; run(gas, 8, steer); out = Math.max(out, Math.hypot(s.x - stop.x, s.z - stop.z)); } assert.ok(out > 8, `${key} ${b.key} ${t} 갇힘 ${out.toFixed(1)}m`);
    }
  }
  assert.equal(quayLine("jungle"), null); assert.equal(quayGround(0, 0, 1, 0, 5, 2), -Infinity);
  for (const p of PLACES) { const z = zoneOf(p); assert.equal(quayGround(z.x, z.z, 1, 0, 34, 10), -Infinity, `${p.key} 낚시 자리가 벽`); }
  assert.match(src("./voyage3d/scene.ts"), /wind, ground: hullGround, flow:/); assert.match(src("./voyage3d/islands.ts"), /const line = quayLine\(p\.key\)/);
});

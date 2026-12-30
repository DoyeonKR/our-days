// 해변 걸음(2026-12-28) [사용자: "해변에서 이동이 가능한 모든 개체들은 지금 해변에서 걸음이 너무 어색해 실제로 땅에 닿지 않는듯한 움직임이야 모두 개선해봐"]
// 재는 도구(design/aqua3d-review/tools/landwalk.mjs)를 그대로 부른다 — 게임의 길 · 몸 세우기 · 움직임 · 진짜 메시 꼭짓점과 그 자리 모래 높이.
// --max 2500: 2.5 m 넘는 물고기가 있어 다른 몸이 작게 그려지는 수조. 예전엔 여기서 모두가 몸길이의 0.17 ~ 0.58 배 떠서 걸었다.
// 고치기 전 → 뒤(몸길이): 수달 틈 0.351 → 0.000 · 황제펭귄 0.345 → −0.009 · 갓파 0.575 → −0.004 · 유진 0.389 → −0.002. 가는 쪽과 어긋남 90% 는 15 ~ 48° 넘게 → 1° 안.
import "./pinrandom.ts"; // 맨 먼저 — habits 의 세션 값이 실행마다 달라지지 않게
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { buildStroll, readStroll, type StrollSpec } from "./landstroll.ts";
import { FISH_BASE_CM } from "../aquarium.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { BEACH_RIGHT_X } from "./habits.ts";
import { reefReach } from "./reef.ts";
import { fishLength, floorShade, landShade, realLength, schoolsOf, setSizeUnit, sizeUnitFor, tankTall, wideScale, WORLD } from "./world.ts";
import { BEACH_SHELF, BEACH_TOP, makeHabitat, rockObstacles, shoreLocal, tankBed } from "./habitat.ts";
import { SEA, seaAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";

type Row = { fam: string; walk: number; speed: number; gap: number[]; slip: Record<string, number>; none: number; off: number };
const run = async (fam: string, max: number): Promise<Row> => JSON.parse((await promisify(execFile)(process.execPath, ["--import", "./src/lib/aqua3d/pinrandom.ts", "design/aqua3d-review/tools/landwalk.mjs", fam, "--max", String(max), "--sec", "110", "--json"], { maxBuffer: 1 << 24 })).stdout.trim().split("\n").at(-1)!)[0];
/** 디딘 발이 미끄러지는 빠르기의 상한(몸 빠르기의 배). 물범은 앞발로 몸을 끌고 뒷발은 끌려온다(실제 물범도 그렇다) — 뒷발은 재지 않는다 */
const SLIP: Record<string, number> = { otter: 0.12, fur_seal: 0.16, spotted_seal: 0.42, walrus: 0.34, emperor_penguin: 0.16, marine_iguana: 0.2, polar_bear: 0.24, kappa: 0.2, yujin: 0.2 };

test("뭍에서 걷는 몸은 작게 그려져도 모래에 닿아 있고, 디딘 발은 제자리에 있고, 보는 쪽으로 간다", async () => {
  const fams = Object.keys(SLIP); for (let i = 0; i < fams.length; i += 3) await Promise.all(fams.slice(i, i + 3).map(async (fam) => {
    const r = await run(fam, 2500), at = `${fam} ${JSON.stringify({ gap: r.gap.map((g) => +g.toFixed(3)), none: +r.none.toFixed(2), off: +r.off.toFixed(1) })}`;
    assert.ok(r.walk > 120, `${at} 걷지 않는다`); assert.ok(r.gap[1] > -0.03 && r.gap[1] < 0.02, `${at} 떠 있거나 묻혔다`); assert.ok(r.gap[2] < 0.03, `${at} 가끔 뜬다`);
    assert.ok(r.none < 0.12, `${at} 디딘 발이 없다`); assert.ok(r.off < 5, `${at} 옆걸음`); assert.ok(r.speed > 0.08 && r.speed < 0.9, `${at} 빠르기 ${r.speed}`);
    for (const [foot, v] of Object.entries(r.slip)) if (!(fam === "spotted_seal" && foot[0] === "H")) assert.ok(v < SLIP[fam], `${at} ${foot} 미끄럼 ${v.toFixed(2)}`);
  }));
});

test("걷는 길 — 늘 보는 쪽으로만 나아가고, 마른 모래를 안 벗어나고, 같은 값이면 같은 길이다", () => {
  for (let seed = 1; seed <= 24; seed++) {
    const o: StrollSpec = { seed: seed * 7919, dur: 60 + seed * 5, L: 0.4 + seed * 0.08, v: 0.16 + (seed % 5) * 0.1, area: { xMin: (z) => 6 + z * 0.1, xMax: 14, zMin: -4, zMax: 4 }, entry: (z) => 6 + z * 0.1, x: 9 + (seed % 4), z: -3 + (seed % 7), range: 2.2, stand: 0.2 + (seed % 4) * 0.15 };
    const p = buildStroll(o), q = buildStroll(o); assert.deepEqual([...p.x], [...q.x]); assert.deepEqual([...p.a], [...q.a]);
    const a = { x: 0, z: 0, a: 0, v: 0, k: 0 }, b = { ...a }; let moved = 0;
    for (let t = 0; t < o.dur - 0.1; t += 0.1) {
      readStroll(p, t, a); readStroll(p, t + 0.1, b); const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); moved += d;
      assert.ok(a.x > 6 + a.z * 0.1 - 0.35 * o.L - 0.05 && a.x < 14.05 && Math.abs(a.z) < 4.05, `${seed}@${t.toFixed(1)} 모래 밖 ${a.x.toFixed(2)},${a.z.toFixed(2)}`);
      assert.ok(d <= o.v * o.L * 0.1 * 1.15 + 1e-4, `${seed}@${t.toFixed(1)} 너무 빠르다 ${(d / 0.1 / o.L).toFixed(2)}`); if (d < 0.004 * o.L) continue;
      const mid = (a.a + b.a) / 2, off = Math.abs(Math.atan2(dz * Math.cos(mid) - dx * Math.sin(mid), dx * Math.cos(mid) + dz * Math.sin(mid))); assert.ok(off < 0.12, `${seed}@${t.toFixed(1)} 옆으로 ${((off * 180) / Math.PI).toFixed(0)}°`);
    }
    assert.ok(moved > o.L * 2, `${seed} 안 걷는다`);
  }
});

test("발밑 그림자는 비탈에 맞춰 눕는다 — 네 귀가 모래에 붙고, 서서 걷는 몸은 발 둘레만 한 둥근 그림자다", () => {
  const e = new Float32Array(16), at = (x: number, z: number) => 20 + 0.14 * x - 0.05 * z, corner = (a: number, b: number) => [0, 1, 2].map((k) => e[12 + k] + e[k] * a + e[8 + k] * b);
  for (let k = 0; k < 12; k++) {
    const t = (k * Math.PI) / 6; floorShade(at, 3, -2, Math.cos(t), Math.sin(t), 6, 0, e);
    for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) { const [x, y, z] = corner(a, b), gap = y - at(x, z); assert.ok(gap > 0.005 && gap < 0.06, `${k} 귀 ${a},${b} 가 ${gap.toFixed(3)}`); }
    assert.ok(Math.abs(Math.hypot(e[0], e[1], e[2]) - 6) < 1e-3 && Math.abs(Math.hypot(e[8], e[9], e[10]) - 3) < 1e-3 && e[5] > 0.98);
  }
  floorShade(at, 3, -2, 1, 0, 6, 1, e); const long = Math.hypot(e[0], e[1], e[2]), wide = Math.hypot(e[8], e[9], e[10]); assert.ok(long < 3.2 && wide / long > 0.7, `${long} ${wide}`);
  floorShade(at, 3, -2, 0, 0, 0, 0, e); assert.ok([...e].every(Number.isFinite), "크기 0 이어도 NaN 이 아니다");
  assert.equal(landShade(1, 0.3, 4), 1); assert.equal(landShade(0, 0.3, 4), 0); assert.equal(landShade(1, 5, 4), 0, "물 위에 누운 몸의 바닥 그림자는 예전 그대로"); assert.ok(Number.isFinite(landShade(1, 0, 0)));
});

test("그리는 모래와 걷는 모래가 같은 높이다 — 유리 밖 해변에서 발 · 그림자가 묻히지 않는다", () => {
  for (const tier of [8, 9, 10, 11]) {
    const ax = seaAxes(tier, tankTall(tier), tankDeep(tier)), h = makeHabitat(tier), p = h.floor.geometry.attributes.position; h.root.scale.set(ax.x, ax.tall, ax.deep); let far = 0, dry = 0;
    for (let i = 0; i < p.count; i++) { const y = WORLD.floor + (p.getY(i) - WORLD.floor) * ax.tall, x = p.getX(i) * ax.x; if (x > 5.05 * ax.x) dry++; far = Math.max(far, Math.abs(y - h.heightAt(x, p.getZ(i) * ax.deep))); }
    assert.ok(dry > 2000 && far < 1e-3, `${tier}단계 ${dry}점 · 차이 ${far.toFixed(3)}`); h.dispose?.();
  }
});

test("바다에서 해변으로 오르내릴 때 모래 속을 지나지 않는다 — 몸이 바다 위면 밑바닥에 붙지 않고, 둑은 넘어서 오른다", () => {
  const tier = 9, ax = seaAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, { tall, deep } = ax, bed = tankBed(6, true), heightAt = (x: number, z: number) => WORLD.floor + (bed.sample(x / wide, z / deep) - WORLD.floor) * tall, obstacles = rockObstacles(tier, wide, deep);
  const shore = (y: number, z = 0) => { const ly = WORLD.floor + (y - WORLD.floor) / tall; return (shoreLocal(ly, z / deep, true) - reefReach(ly, BEACH_SHELF, ax.x)) * wide; };
  setSizeUnit(sizeUnitFor(2500, (WORLD.width * wide) / SEA.x));
  try {
    for (const fam of ["spotted_seal", "walrus", "marine_iguana", "otter"]) for (const id of [11, 29]) {
      const cm = FISH_BASE_CM[fam], shown = realLength(cm), L = Math.max(fishLength(cm, fam), shown), m = { family: fam, key: fam, length: L, shown, phase: 0, course: {} } as unknown as StepFish, schools = schoolsOf([{ id, family: fam, length: L }]);
      const b: Parameters<typeof stepFish>[6] = { positions: new Float32Array(3), heading: new Float32Array(3), lengths: new Float32Array(1), pinned: new Float32Array(1), offsets: new Float32Array(3), rolls: new Float32Array(1), courses: [], count: 0, shore, beach: { x: 5.8 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach", maxX: BEACH_RIGHT_X * wide } };
      let climbs = 0, was = false, rising = false, deepest = 0, when = "", drop = 0;
      for (let k = 0, high = -99; k < 520 * 20; k++) {
        stepFish([[id, m]], schools, () => L, k / 20, k ? 1 / 20 : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b);
        const [x, y, z] = b.positions, land = (m.course!.land ?? 0) > 0.65, under = (heightAt(x, z) - y) / shown; if (land && !was) { climbs++; high = y; rising = true; } was = land; if (!land || (heightAt(x, z) > WORLD.floor + (5 - WORLD.floor) * tall && under > -0.6)) rising = false; // 모래를 디디면 오르기 끝
        if (rising) { high = Math.max(high, y); drop = Math.max(drop, (high - y) / shown); } if (under > deepest) { deepest = under; when = `${(k / 20).toFixed(1)}초 x ${(x / wide).toFixed(2)}`; }
      }
      assert.ok(climbs >= 2, `${fam} ${id} 뭍에 ${climbs}번`); assert.ok(deepest < 0.08, `${fam} ${id} 모래 속 ${deepest.toFixed(2)} 몸길이 · ${when}`); assert.ok(drop < 0.6, `${fam} ${id} 오르다 도로 가라앉았다 ${drop.toFixed(2)} 몸길이`);
    }
  } finally { setSizeUnit(1); }
});

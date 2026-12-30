// 해변 ↔ 물(2026-12-30) [사용자: "수조는 해변과 물 사이 왔다갔따 하는게 너무 어색해"]
// 예전 길은 헤엄치던 자리와 모래 위 자리를 시간으로 섞은 곡선이라, 물가를 몸길이의 7 ~ 12배/초로 튀어 오르고(평소 헤엄의 4 ~ 6배) 옆으로 미끄러지거나 곧게 솟았다.
// 지금은 수면을 타고 다가와 → 배가 모래에 닿는 자리에서 걷는 빠르기로 늦추고 → 걸어 올라간다. 나갈 때는 같은 줄을 거꾸로 간다.
import "./pinrandom.ts"; // 맨 먼저 — habits 의 세션 값이 실행마다 달라지지 않게
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FISH_BASE_CM } from "../aquarium.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { BEACH_RIGHT_X } from "./habits.ts";
import { reefReach } from "./reef.ts";
import { fishLength, realLength, schoolsOf, setSizeUnit, sizeUnitFor, tankTall, wideScale, WORLD } from "./world.ts";
import { BEACH_SHELF, BEACH_TOP, rockObstacles, shoreLocal, tankBed } from "./habitat.ts";
import { SEA, seaAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";

type Row = { R: number; sp: number; v: number; vy: number; gap: number; pitch: number; path: number; land: number };
const HZ = 20;

function film(fam: string, id: number, sec: number): { rows: Row[]; mids: number[] } {
  const tier = 9, ax = seaAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, bed = tankBed(6, true);
  const heightAt = (x: number, z: number) => WORLD.floor + (bed.sample(x / wide, z / deep) - WORLD.floor) * tall;
  const shore = (y: number, z = 0) => { const ly = WORLD.floor + (y - WORLD.floor) / tall; return (shoreLocal(ly, z / deep, true) - reefReach(ly, BEACH_SHELF, ax.x)) * wide; };
  const cm = (FISH_BASE_CM as Record<string, number>)[fam] ?? 50; setSizeUnit(sizeUnitFor(Math.max(1200, cm), (WORLD.width * wide) / SEA.x));
  const shown = realLength(cm), L = Math.max(fishLength(cm, fam as Parameters<typeof fishLength>[1]), shown);
  const bodies = [[id, { family: fam, key: fam, length: L, shown, phase: 0, course: {} }]] as unknown as [number, StepFish][];
  const b = { positions: new Float32Array(3), heading: new Float32Array(3), lengths: new Float32Array(1), pinned: new Float32Array(1), offsets: new Float32Array(3), rolls: new Float32Array(1), courses: [], count: 0, shore,
    beach: { x: 5.8 * wide, z: 3 * deep * -0.5, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach", maxX: BEACH_RIGHT_X * wide } } as unknown as Parameters<typeof stepFish>[6];
  const schools = schoolsOf([{ id, family: fam, length: L }] as unknown as Parameters<typeof schoolsOf>[0]), obstacles = rockObstacles(tier, wide, deep), rows: Row[] = [], mids: number[] = []; let px = 0, py = 0, pz = 0;
  for (let k = 0; k < sec * HZ; k++) {
    stepFish(bodies, schools, () => L, k / HZ, k ? 1 / HZ : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null } as unknown as Parameters<typeof stepFish>[5], b);
    const [x, y, z] = b.positions, m = bodies[0][1], R = m.swim?.rest ?? 0, v = k ? (Math.hypot(x - px, z - pz) * HZ) / shown : 0, vy = k ? ((y - py) * HZ) / shown : 0, [hx, hy, hz] = b.heading;
    rows.push({ R, v, vy, sp: Math.hypot(v, vy), gap: (y - heightAt(x, z)) / shown, pitch: Math.asin(hy / (Math.hypot(hx, hy, hz) || 1)) * 57.3, path: Math.atan2(vy, Math.max(1e-6, v)) * 57.3, land: m.course.land ?? 0 });
    if (k && (rows[k - 1].R - 0.5) * (R - 0.5) <= 0 && rows[k - 1].R !== R) mids.push(k);
    px = x; py = y; pz = z;
  }
  return { rows, mids };
}

// 최고 빠르기(몸길이/초)의 상한 — 고치기 전 같은 재기: 물범 5.3 · 바다사자 3.9 · 바다코끼리 3.8 · 황제펭귄 8.0 · 갓파 9.6 · 바다이구아나 7.2 · 유진 5.4
//   수달은 2026-12-30 에 넣었다(고치기 전 7.0 · 급가속 7.8)
const TOP: Record<string, number> = { spotted_seal: 3.6, steller_sea_lion: 2.8, walrus: 2.3, emperor_penguin: 5.4, kappa: 6, marine_iguana: 4.4, yujin: 4.2, otter: 5.2 };

for (const [fam, top] of Object.entries(TOP)) test(`${fam} — 물가를 튀지 않고 건너고, 솟거나 묻히지 않는다`, () => {
  const W = 14 * HZ; let n = 0;
  for (const id of [11, 29, 53]) { const { rows, mids } = film(fam, id, 260); for (const m of mids) {
    if (m < W || m + W > rows.length) continue; n++;
    const w = rows.slice(m - W, m + W), at = `${fam} ${id}번 ${(m / HZ).toFixed(0)}초`;
    const fast = Math.max(...w.map((r) => r.sp)); assert.ok(fast < top, `${at} 최고 ${fast.toFixed(2)}`);
    assert.ok(w.every((r) => r.gap > 0), `${at} 모래에 묻혔다`);
    assert.ok(w.filter((r) => r.land > 0.9).every((r) => r.gap < 0.75), `${at} 뭍에서 떠 있다`);
    /* 앞뒤 9초 — 그 밖은 깊은 물에서 평소처럼 오르내리는 때다 */ const lift = rows.slice(m - 9 * HZ, m + 9 * HZ).filter((r) => Math.abs(r.vy) > r.v && Math.abs(r.vy) > 0.25).length / HZ; assert.ok(lift < 2, `${at} 승강기처럼 ${lift.toFixed(1)}초`);
    let jerk = 0; for (let i = HZ / 2; i < w.length; i++) jerk = Math.max(jerk, Math.abs(w[i].sp - w[i - HZ / 2].sp) * 2); assert.ok(jerk < 7, `${at} 급가속 ${jerk.toFixed(1)}`);
  } }
  assert.ok(n >= 3, `${fam} 건너는 모습을 못 봤다`);
});

test("물에 들어가기 전에 물가에서 굳은 채 오래 서 있지 않는다", () => {
  // 2026-12-30 — 돌아갈 여유가 그대로 남아 수달 4 ~ 8초 · 황제펭귄 7 ~ 12초를 물 앞에 서 있었다. 무거운 바다코끼리만 4초 남짓
  for (const [fam, most] of [["otter", 2.6], ["emperor_penguin", 2.6], ["spotted_seal", 2.6], ["marine_iguana", 2.6], ["walrus", 5]] as const) for (const id of [11, 29]) {
    const { rows } = film(fam, id, 260); let n = 0;
    for (let i = 5 * HZ; i < rows.length; i++) if (rows[i - 1].R >= 0.999 && rows[i].R < 0.999) { let j = i - 1; while (j > 0 && rows[j].sp < 0.05) j--; n++; assert.ok((i - 1 - j) / HZ <= most, `${fam} ${id}번 ${(i / HZ).toFixed(0)}초 — ${((i - 1 - j) / HZ).toFixed(1)}초 서 있었다`); }
    assert.ok(n > 0, `${fam} ${id}번이 물에 들어가는 때를 못 봤다`);
  }
});

test("해달 — 누워 쉬던 자리를 떠날 때 옆으로 튀지 않는다", () => {
  // 2026-12-30 — 쉼이 끝나는 순간 다음 쉼 자리로 바뀌어 몸길이 6배/초로 미끄러졌다(급가속 11)
  for (const id of [11, 29, 53]) { const { rows, mids } = film("sea_otter", id, 300); assert.ok(mids.length > 1); for (const m of mids) {
    const w = rows.slice(Math.max(HZ, m - 12 * HZ), m + 12 * HZ), fast = Math.max(...w.map((r) => r.sp)); assert.ok(fast < 3.4, `${id}번 ${(m / HZ).toFixed(0)}초 최고 ${fast.toFixed(2)}`);
  } }
});

test("물가 거품은 모래 위에만 — 모래 재질이 알파 .5 로 표시하고 마지막 그리기가 그것만 본다", () => {
  const hab = readFileSync("src/lib/aqua3d/habitat.ts", "utf8"), post = readFileSync("src/lib/aqua3d/post.ts", "utf8"), scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8");
  assert.match(hab, /dithering_fragment>\\n\s+gl_FragColor\.a=\.5;/); assert.match(post, /onSand=1\.-smoothstep\(\.6,\.9,texture2D\(tColor,uv\)\.a\)/);
  assert.match(scene, /swim\?\.haul&&!\(m as unknown as StepFish\)\.swim\?\.float\)shoreWater\(id,m\)/);
});

test("해변 가까이 보기 — 물 쪽에 비스듬히 서서 물가를 담고, 끌면 해변을 따라 걷고, 나가면 보던 바다로 돌아간다", () => {
  const scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8");
  const elev = Number(/BEACH_VIEW_ELEV = ([\d.]+)/.exec(scene)?.[1]), yaw = Number(/BEACH_VIEW_YAW = ([\d.]+)/.exec(scene)?.[1]);
  assert.ok(elev < 0.35 && yaw > 0.4, "예전(0.46 · 0.28)은 마른 모래만 화면에 가득했다");
  assert.match(scene, /if\(beachOn\)\{focusGoal\.set\(pan,/); assert.match(scene, /if\(beachPan===null\)\{beachPan=pan;pan=home;\}/); assert.match(scene, /else if\(beachPan!==null\)\{pan=beachPan;beachPan=null;\}/);
  assert.match(scene, /!sel&&!beachNow&&!reduced\.matches/, "해변 보기에선 저절로 흘러가지 않는다");
  assert.match(scene, /if\(beachPan===null\|\|state\.\w+!=null\|\|state\.freeCam\)angle=/, "끌기가 바다 창의 각도를 몰래 돌려놓지 않는다");
});

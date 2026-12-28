// 빨판상어는 큰 물고기 몸에 붙어 다닌다(2026-12-28) [사용자: "빨판상어처럼 독특한 친구들은 특성을 타야해 특정 큰 개체 옆에 붙어다닌다거나"]
// 화면과 같은 한 프레임(stepFish)을 돌려 숙주 고르기 · 곁에 머무는 정도 · 숙주를 밀지 않는 것을 보고, 살갗의 점(skinstick)은 뼈 없는 통 모양으로 잰다.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { FAMILIES, FISH_BASE_CM } from "../aquarium.ts";
import { canEat } from "../predation.ts";
import type { Course } from "./habits.ts";
import { WORLD, fishLength, schoolsOf, tankTall, wideScale } from "./world.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { rockObstacles, substrateHeight } from "./habitat.ts";
import { tankDeep } from "./tunnel.ts";
import { BACK_SLOTS, BELLY_SLOTS, HOST_RATIO, RIDERS, RIDERS_PER_HOST, RIDE_CYCLE, RIDE_OFF, hostLow, hostRank, hostScore, ridePhase } from "./rider.ts";
import { findSkin, skinAt, skinLocal } from "./skinstick.ts";

const REMORA = "live_sharksucker", adult = (f: string) => fishLength(FISH_BASE_CM[f] ?? 20, f);
function tank(fish: { id: number; family: string }[], seconds: number, visit: (t: number, bodies: Map<number, StepFish>, pos: (id: number) => number[]) => void, tier = 7) {
  const wide = wideScale(0), tall = tankTall(tier), deep = tankDeep(tier), sub = Math.min(tier, 6), hz = 15, n = fish.length;
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, sub) - WORLD.floor) * tall, obstacles = rockObstacles(tier, wide, deep);
  const list = fish.map((f) => ({ ...f, length: adult(f.family) })), schools = schoolsOf(list), byId = new Map(list.map((f) => [f.id, f]));
  const bodies = new Map(list.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course } as StepFish]));
  const b = { positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0 };
  const order = [...bodies.keys()];
  for (let k = 0; k < seconds * hz; k++) {
    stepFish(bodies, schools, (id) => byId.get(id)?.length, k / hz, k ? 1 / hz : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b);
    visit(k / hz, bodies, (id) => { const i = order.indexOf(id) * 3; return [b.positions[i], b.positions[i + 1], b.positions[i + 2]]; });
  }
}
const far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("숙주 고르기 — 상어 · 고래상어가 먼저, 고래 · 거북이 다음. 저와 비슷한 몸 · 뭍에 오르는 몸 · 사람 몸에는 안 붙는다", () => {
  assert.ok(RIDERS.has(REMORA) && FAMILIES.some((f) => f.key === REMORA));
  for (const f of ["whale_shark", "great_white", "tiger_shark", "megamouth", "hammerhead", "manta"]) assert.equal(hostRank(f), 3, f);
  for (const f of ["blue_whale", "leatherback_turtle", "manatee", "dugong", "sunfish", "marlin"]) assert.equal(hostRank(f), 2, f);
  for (const f of ["yujin", "kappa", "polar_bear", "spotted_seal", "octopus", "jellyfish", "giant_clam", "moray", "garden_eel", "lobster", REMORA]) assert.equal(hostRank(f), 0, f);
  assert.equal(hostScore("great_white", "great_white", 1, 1 / HOST_RATIO + 0.05), 0, "덩치가 모자라면 안 붙는다");
  assert.ok(hostScore("great_white", "great_white", 2, 0.5) > hostScore("sunfish", "sunfish", 4, 0.5));
  assert.ok(hostLow("ray") && !hostLow("great_white"), "바닥에 배를 댄 몸이면 등에 붙는다");
});

test("붙는 때 — 대부분 붙어 있고 잠깐 떨어진다. 한 숙주의 셋은 늘 다른 자리다", () => {
  assert.equal(BELLY_SLOTS.length, RIDERS_PER_HOST * 2); assert.equal(BACK_SLOTS.length, RIDERS_PER_HOST * 2);
  let on = 0; const n = 4000, seen = new Set<number>();
  for (let i = 0; i < n; i++) {
    const t = i * 0.1, slots = [ridePhase(7, 0, t).slot, ridePhase(19, 1, t).slot, ridePhase(31, 2, t).slot];
    assert.equal(new Set(slots).size, 3, `t=${t} ${slots}`); seen.add(slots[0]);
    const p = ridePhase(7, 0, t); if (p.on) on++; assert.ok(p.off >= 0 && p.off <= 1);
    assert.deepEqual({ ...ridePhase(7, 0, t) }, { ...p }, "같은 번호 · 같은 시각 = 같은 값");
  }
  assert.ok(Math.abs(on / n - (RIDE_CYCLE - RIDE_OFF) / RIDE_CYCLE) < 0.05); assert.ok(seen.size >= 2, "떨어졌다가 다른 자리로");
});

test("수조에서 — 상어 곁을 떠나지 않고, 상어의 길은 빨판상어가 없을 때와 같다", () => {
  const alone: number[][] = []; tank([{ id: 5, family: "great_white" }, { id: 9, family: "sea_bream" }], 60, (_t, _b, pos) => alone.push([...pos(5), ...pos(9)]));
  let k = 0, near = 0, all = 0, worst = 0, last: number[] | null = null;
  tank([{ id: 5, family: "great_white" }, { id: 9, family: "sea_bream" }, { id: 40, family: REMORA }], 60, (t, bodies, pos) => {
    const p = pos(40), h = pos(5), st = bodies.get(40)!.swim!;
    assert.ok(Math.abs(h[0] - alone[k][0]) + Math.abs(h[1] - alone[k][1]) + Math.abs(h[2] - alone[k][2]) < 1e-4, `t=${t} 숙주가 밀렸다`); k++;
    assert.equal(st.host, bodies.get(5), "참돔이 아니라 백상아리");
    if (last && t > 1) worst = Math.max(worst, far(p, last) * 15); last = p;
    if (t > 8) { all++; if (far(p, h) < adult("great_white") * 0.55 + adult(REMORA)) near++; }
  });
  assert.ok(near / all > 0.97, `곁에 있던 몫 ${(near / all).toFixed(3)}`);
  assert.ok(worst < 9, `한 번에 튀지 않는다 — 가장 빠를 때 초당 ${worst.toFixed(1)}`);
});

test("여러 마리면 셋까지 한 몸에, 넷째는 다음으로 큰 몸에. 붙일 몸이 없으면 혼자 헤엄친다", () => {
  const riders = [41, 42, 43, 44].map((id) => ({ id, family: REMORA }));
  tank([...riders, { id: 5, family: "great_white" }, { id: 6, family: "sunfish" }], 4, (t, bodies) => {
    if (t < 1) return;
    const by = (id: number) => riders.filter((r) => bodies.get(r.id)!.swim!.host === bodies.get(id)).length;
    assert.equal(by(5), 3); assert.equal(by(6), 1);
  });
  let moved = 0, last: number[] | null = null;
  tank([{ id: 41, family: REMORA }, { id: 7, family: "guppy" }], 12, (_t, bodies, pos) => { assert.equal(bodies.get(41)!.swim!.host, null); const p = pos(41); if (last) moved += far(p, last); last = p; });
  assert.ok(moved > 1, "제 길로 헤엄친다");
});

test("숙주는 빨판상어를 잡아먹지 않는다", () => {
  const shark = { id: 1, family: "great_white", stage: 2 as const, cm: 400 };
  assert.ok(!canEat(shark, { id: 2, family: REMORA, stage: 2, cm: 60 })); assert.ok(canEat(shark, { id: 3, family: "sea_bream", stage: 2, cm: 60 }));
});

test("살갗의 점 — 통 모양 몸에서 배 · 옆 · 등을 찾고, 몸을 돌려도 같은 점을 따라간다", () => {
  const root = new T.Group(), mesh = new T.Mesh(new T.CapsuleGeometry(0.2, 0.8, 8, 40, 24)); mesh.rotation.z = Math.PI / 2; root.add(mesh); root.scale.setScalar(2);
  const L = 1.2 * 2, v = new T.Vector3();
  for (const a of [0, 0.85, -0.85, Math.PI]) {
    const g = findSkin(root, 0.1, a, L); assert.ok(g, `a=${a}`); skinLocal(g, root, L, v);
    assert.ok(Math.abs(v.x - 0.1) < 0.09 && Math.abs(Math.hypot(v.y, v.z) - 0.2 / 1.2) < 0.02, `a=${a} ${v.toArray().map((q) => q.toFixed(3))}`);
    const d = Math.atan2(v.z, -v.y) - a; assert.ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.35, `a=${a}`);
  }
  const g = findSkin(root, 0.1, 0, L)!, was = skinLocal(g, root, L, new T.Vector3());
  root.position.set(3, 1, -2); root.rotation.set(0.4, 1.1, 0.7); root.updateWorldMatrix(true, true);
  assert.ok(skinAt(g, v).distanceTo(root.position) < 1); assert.ok(skinLocal(g, root, L, new T.Vector3()).distanceTo(was) < 1e-5);
});

test("붙는 자리는 몸통이다 — 헤엄칠 때 아래로 처진 가슴지느러미가 '옆구리' 방향에 들어와도 고르지 않는다", () => {
  const body = new T.CapsuleGeometry(0.2, 0.8, 8, 40, 24).rotateZ(Math.PI / 2), nb = body.attributes.position.count, nf = nb * 2;
  const pos = [...body.attributes.position.array], nor = [...body.attributes.normal.array], si: number[] = [], sw: number[] = [];
  // 지느러미 — 몸통보다 점이 많고, 옆구리(a = 0.85) 쪽으로 몸통 반지름의 두세 배까지 뻗는다
  for (let i = 0; i < nf; i++) { const r = 0.3 + 0.3 * ((i * 7) % nf) / nf; pos.push(0.1 + 0.05 * Math.sin(i), -Math.cos(0.85) * r, Math.sin(0.85) * r); nor.push(0, -Math.cos(0.85), Math.sin(0.85)); }
  for (let i = 0; i < nb + nf; i++) { si.push(i < nb ? 0 : 1, 0, 0, 0); sw.push(1, 0, 0, 0); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
  const root = new T.Group(), mesh = new T.SkinnedMesh(g), spine = new T.Bone(), fin = new T.Bone(); spine.name = "spine_0"; fin.name = "fin_L"; mesh.add(spine); spine.add(fin); root.add(mesh); root.updateWorldMatrix(true, true); mesh.bind(new T.Skeleton([spine, fin]));
  const grip = findSkin(root, 0.1, 0.85, 1.2); assert.ok(grip); const v = skinLocal(grip, root, 1.2, new T.Vector3());
  assert.ok(Math.abs(Math.hypot(v.y, v.z) - 0.2 / 1.2) < 0.02, `몸통에서 벗어났다: ${v.toArray().map((q) => q.toFixed(3))}`);
});

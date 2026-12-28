// 수달의 나뭇가지 집(2026-12-28) [사용자: "수달같은 경우 나무 물고와서 집을 짓는다거나"] — 집 자리 · 오가는 길 · 쌓이는 가지 · 물에 있을 때만
import "./pinrandom.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as T from "three";
import { gimmickAt, gimmickDur, lastGimmicks, pathLag } from "./gimmicks.ts";
import { haulPlanOf, haulRest } from "./habits.ts";
import { haulTempo, newTempo } from "./haultraits.ts";
import { FRESH, LODGE_HOURS, LODGE_MAX, LODGE_MIN, TRIP, freshSlot, lodgeScale, lodgeSite, lodgeSticks, newTripPose, slotOf, tripPose, type Tank } from "./lodge.ts";
import { makeProps, makeRings, stickGeometry } from "./props.ts";
import { findTip, skinAt } from "./skinstick.ts";

const pool: Tank = { wide: 1.6, deep: 1.3, surface: 4, beach: false, ground: () => -5 };
const shore: Tank = { wide: 2.6, deep: 1.8, surface: 4, beach: true, ground: (x) => -5 + Math.max(0, x - 6) * 2 };

test("집 자리 — 모래사장이 있으면 물가, 없으면 물에 뜬 뗏목. 물 쪽으로 문이 나고, 장식이 있으면 비킨다", () => {
  const a = lodgeSite(pool, 0.8), b = lodgeSite(shore, 0.8);
  assert.ok(!a.beach && Math.abs(a.x) < 5 * pool.wide && Math.abs(a.z) < 3 * pool.deep && a.y === pool.surface);
  assert.ok(b.beach && Math.abs(shore.ground(b.x, b.z) - shore.surface) < 0.3, "모래가 수면과 만나는 곳");
  for (const s of [a, b]) { assert.ok(s.dx < 0, "문은 물 쪽"); assert.ok(Math.abs(Math.hypot(s.dx, s.dz) - 1) < 1e-9); }
  const c = lodgeSite({ ...shore, taken: [{ x: b.x, z: b.z, r: 0.6 }] }, 0.8); assert.ok(Math.hypot(c.x - b.x, c.z - b.z) > 1, "장식을 비킨다");
  assert.deepEqual(lodgeSite(shore, 0.8), b, "두 폰이 같은 자리");
});

test("집은 수달이 자란 시간만큼 커진다 — 네 시간에 가지 하나, 줄지 않는다", () => {
  assert.equal(lodgeSticks(0), LODGE_MIN); assert.equal(lodgeSticks(LODGE_HOURS), LODGE_MIN + 1); assert.equal(lodgeSticks(1e6), LODGE_MAX);
  for (const bad of [NaN, -5, Infinity]) assert.ok(lodgeSticks(bad) >= LODGE_MIN && lodgeSticks(bad) <= LODGE_MAX);
  for (let h = 0; h < 200; h++) assert.ok(lodgeSticks(h + 1) >= lodgeSticks(h) && lodgeScale(lodgeSticks(h + 1)) >= lodgeScale(lodgeSticks(h)));
  assert.equal(lodgeScale(LODGE_MAX), 1); assert.ok(FRESH >= 2);
  for (let i = 0; i < LODGE_MAX; i++) { const s = slotOf(i, LODGE_MAX); assert.ok(Math.hypot(s.x, s.y / 0.82, s.z) < 1.02 && s.y >= 0, `가지 ${i} 가 돔을 벗어난다`); assert.deepEqual(slotOf(i, LODGE_MAX), s); }
  const f = freshSlot(3, { dx: -1, dz: 0 }); assert.ok(f.x < 0.4 && f.y > 0.3, "갓 문 가지는 문 쪽 지붕");
});

test("오가는 길 — 제 길에서 떠나 가지 · 집을 거쳐 제자리로. 튀지 않고 수조 안에 있고, 물고 → 얹는다", () => {
  assert.equal(gimmickDur("lodge"), TRIP.dur);
  for (const tank of [pool, shore]) for (const seed of [1, 7, 42]) {
    const site = lodgeSite(tank, 0.8), from = { x: -3, y: 0.5, z: 1 }, L = 1.4, p = newTripPose(), q = newTripPose(), dt = 1 / 60;
    tripPose(0, from, site, tank, seed, L, p); assert.ok(Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z) < 0.02);
    tripPose(TRIP.dur, from, site, tank, seed, L, p); assert.ok(Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z) < 0.02, "제자리로 돌아온다");
    let held = 0, laid = 0;
    for (let s = 0; s < TRIP.dur; s += dt) {
      tripPose(s, from, site, tank, seed, L, p); tripPose(s + dt, from, site, tank, seed, L, q);
      assert.ok(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.12 * L, `${seed} @${s.toFixed(2)} 가 튄다`);
      assert.ok(Math.abs(Math.hypot(p.dx, p.dy, p.dz) - 1) < 1e-6); assert.ok(p.dx * q.dx + p.dy * q.dy + p.dz * q.dz > 0.9954, `${seed} @${s.toFixed(2)} 머리가 홱 돈다`);
      assert.ok(Math.abs(p.x) < 5 * tank.wide * 1.7 && Math.abs(p.z) < 3 * tank.deep && p.y <= tank.surface + 0.05, "수조 안");
      assert.ok(q.held >= p.held - 1e-9 && q.laid >= p.laid - 1e-9); held = p.held; laid = p.laid; if (p.laid > 0) assert.equal(p.held, 1, "물고 온 뒤에 얹는다");
    }
    assert.ok(held === 1 && laid === 1);
    // 집을 뚫지 않는다 — 코끝이 집 가운데를 넘지 않는다
    tripPose((TRIP.home + TRIP.drop) / 2, from, site, tank, seed, L, p); assert.ok((p.x - site.x) * site.dx + (p.z - site.z) * site.dz > site.r * 0.9);
    assert.deepEqual(tripPose(9, from, site, tank, seed, L, newTripPose()), tripPose(9, from, site, tank, seed, L, newTripPose()));
  }
});

test("저절로도 짓는다 — 2 ~ 4분에 한 번, 뭍에 있을 때는 시작하지 않고, 길 시간이 튀지 않는다", () => {
  for (const id of [1, 4, 9]) {
    const tp = haulTempo("otter", "otter", id, id, 0, true, newTempo()), plan = haulPlanOf(tp, id); let last = -1, n = 0, prev = pathLag(id, "otter", 0, undefined, plan);
    for (let t = 0; t < 7200; t += 0.25) {
      const g = gimmickAt(id, "otter", t, undefined, undefined, plan), lag = pathLag(id, "otter", t, undefined, plan);
      if (g) { if (g.t0 !== last) { last = g.t0; n++; } assert.equal(haulRest(tp.id, t - tp.lag, tp.per, tp.rest), 0, `${id} @${t} 뭍에서 짓는다`); }
      assert.ok(Math.abs(lag - prev) < 0.3 && lag > -0.1, `${id} @${t} 길이 튄다`); prev = lag;
    }
    assert.ok(n >= 30 && n <= 64, `${id} 두 시간에 ${n}번`);
    const five = lastGimmicks(id, "otter", 5000, 5, undefined, plan); assert.equal(five.length, 5); assert.ok(five.every((x, i) => x <= 5000 && (i === 0 || x < five[i - 1])), "쉬는 칸은 건너뛴다");
  }
});

test("입에 무는 것 — 종류마다 모양이 있고 물고기 고르기를 막지 않는다", () => {
  const props = makeProps(), box = new T.Box3(), v = new T.Vector3();
  for (const k of ["sponge", "kelp", "star", "pebble", "cucumber"] as const) { const o = props.mesh(k); box.setFromObject(o).getSize(v); assert.ok(v.length() > 0.03 && v.length() < 0.9, `${k} ${v.length()}`); assert.equal(o.name, `prop-${k}`); }
  props.dispose(); const g = stickGeometry(3, 0.04, 4); g.computeBoundingBox(); assert.ok(Number.isFinite(g.boundingBox!.max.x) && g.attributes.color); g.dispose();
  const rings = makeRings(); for (let i = 0; i < 9; i++) rings.puff(0, 0, 0, 1, 0, 0, 1.5, i * 0.1); assert.ok(rings.root.children.length <= 6); rings.step(100, 4); assert.equal(rings.root.children.length, 0, "흩어지면 치운다"); rings.dispose();
});

test("주둥이 끝 — 고개를 든 자세에서도 부리 끝을 따라간다(조약돌이 몸 앞에 떠 있었다)", () => {
  const geo = new T.ConeGeometry(0.1, 1, 12, 12); geo.rotateZ(-Math.PI / 2); // 끝이 +x
  const n = geo.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = geo.attributes.position.getX(i) > 0.2 ? 1 : 0; sw[i * 4] = 1; }
  geo.setAttribute("skinIndex", new T.BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new T.BufferAttribute(sw, 4));
  const spine = new T.Bone(), head = new T.Bone(); spine.name = "spine_1"; head.name = "head"; head.position.x = 0.2; spine.add(head);
  const mesh = new T.SkinnedMesh(geo, new T.MeshBasicMaterial()); mesh.add(spine); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton([spine, head]));
  const root = new T.Group(); root.add(mesh); root.updateMatrixWorld(true);
  const g = findTip(root)!; assert.ok(g); const v = new T.Vector3(); skinAt(g, v); assert.ok(v.distanceTo(new T.Vector3(0.5, 0, 0)) < 0.02, `곧은 자세 ${v.toArray()}`);
  // 고개를 90도 들고 몸을 옮긴다. updateMatrixWorld 가 아니라 화면과 같은 updateWorldMatrix 뒤에 잰다
  head.rotation.z = Math.PI / 2; root.position.set(3, 1, -2); root.updateWorldMatrix(true, true); skinAt(g, v);
  assert.ok(v.distanceTo(new T.Vector3(3.2, 1.3, -2)) < 0.02, `고개를 들면 ${v.toArray()}`);
  assert.equal(findTip(new T.Group()), null);
});

test("장면 — 사용자 장식 · 저장을 건드리지 않고, 누르면 바로 떠난다", () => {
  const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8");
  assert.ok(scene.includes('if(gimmickOf(m.family)?.kind==="lodge")tripWant.set(id,elapsed);'), "뭍에 있을 때 누른 것은 물에 들어가면 한다");
  assert.ok(scene.includes("g=findTip(m.root)??findSkin(m.root,.47,0,L)"));
  assert.ok(!/localStorage|supabase/.test(readFileSync(new URL("./lodge.ts", import.meta.url), "utf8") + readFileSync(new URL("./lodge3d.ts", import.meta.url), "utf8")));
});

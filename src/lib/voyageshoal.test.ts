/* 배 앞 물속의 물고기 떼(README 10.129) — 그림만이다: 규칙을 모르고, 튀지 않고, 찌에 온 녀석에게 자리를 비켜 준다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { Shoal, fishShape, type ShoalView } from "./voyage3d/shoal.ts";

const flat = () => 0, view = (over: Partial<ShoalView> = {}): ShoalView => ({ on: true, x: 0, z: 0, yaw: 0, crowd: true, alarm: null, day: 1, ...over });
const at = (s: Shoal) => { const m = new T.Matrix4(), p = new T.Vector3(); return Array.from({ length: s.mesh.count }, (_, i) => { s.mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); return { x: p.x, z: p.z }; }); };
const run = (s: Shoal, v: ShoalView, sec: number, ring: (x: number, z: number, k: number) => void = () => {}) => { for (let i = 0; i < sec * 60; i++) s.step(1 / 60, v, flat, ring); };

test("닻을 올리면 사라지고, 내리면 던지는 쪽 앞에 있다", () => {
  const s = new Shoal(false, false); run(s, view({ on: false }), 0.5); assert.equal(s.mesh.visible, false);
  run(s, view(), 3); assert.equal(s.mesh.visible, true);
  for (const p of at(s)) { assert.ok(p.x > 2.5 && p.x < 34, `앞에 있어야 한다: ${p.x}`); assert.ok(Math.abs(p.z) < 12, `옆으로 너무 멀다: ${p.z}`); }
  run(s, view({ on: false }), 3); assert.equal(s.mesh.visible, false); s.dispose();
});

test("한 프레임에 튀지 않고, 같은 떼도 똑같이 움직이지 않는다", () => {
  const s = new Shoal(false, false), v = view(); run(s, v, 2); let was = at(s), top = 0; const go = new Map<number, number>();
  for (let f = 0; f < 600; f++) { if (f === 200) { v.alarm = { x: 9, z: 0 }; } if (f === 400) { v.alarm = null; v.yaw = 1.2; } s.step(1 / 60, v, flat, () => {}); const now = at(s); now.forEach((p, i) => { const d = Math.hypot(p.x - was[i].x, p.z - was[i].z); top = Math.max(top, d); go.set(i, (go.get(i) ?? 0) + d); }); was = now; }
  assert.ok(top < 0.35, `한 프레임에 ${top.toFixed(2)}m 움직였다`);
  assert.equal(new Set([...go.values()].map((d) => d.toFixed(3))).size, s.mesh.count, "움직인 거리가 똑같은 두 마리가 있다"); s.dispose();
});

test("찌에 진짜 녀석이 오면 그 둘레를 비운다 — 무엇이 걸렸는지 헷갈리지 않게", () => {
  const s = new Shoal(false, false), bob = { x: 9.5, z: -1.7 }, near = () => at(s).filter((p) => Math.hypot(p.x - bob.x, p.z - bob.z) < 1.8).length;
  run(s, view(), 3); assert.ok(near() > 0); run(s, view({ alarm: bob }), 3); assert.equal(near(), 0); s.dispose();
});

test("멀리 옮기면 헤엄쳐 오지 않고 그 자리에 있다 · 움직임 줄이기면 물결 고리를 만들지 않는다", () => {
  const s = new Shoal(false, false); run(s, view(), 2); run(s, view({ x: 900, z: -400 }), 0.1); for (const p of at(s)) assert.ok(Math.hypot(p.x - 900, p.z + 400) < 40); s.dispose();
  let rings = 0; const calm = new Shoal(false, true); run(calm, view(), 20, () => { rings++; }); assert.equal(rings, 0); calm.dispose();
  const live = new Shoal(false, false); run(live, view(), 20, () => { rings++; }); assert.ok(rings >= 4 && rings < 30, `고리 ${rings}개`); live.dispose();
});

test("모래밭 · 얕은 물에는 나오지 않는다", () => {
  const s = new Shoal(false, false), m = new T.Matrix4(); const shore = (x: number) => (x > 12 ? 0.6 : -6);
  for (let i = 0; i < 300; i++) s.step(1 / 60, view(), flat, () => {}, shore); let land = 0, sea = 0; const e = new T.Vector3();
  for (let i = 0; i < s.mesh.count; i++) { s.mesh.getMatrixAt(i, m); const x = m.elements[12], long = e.setFromMatrixColumn(m, 0).length(); if (x > 13) { land++; assert.ok(long < 0.05, `모래 위 ${x.toFixed(1)}m 에 ${long.toFixed(2)}`); } else if (x < 11 && long > 0.2) sea++; }
  assert.ok(land > 5 && sea > 8, `땅 ${land} · 물 ${sea}`); s.dispose();
});

test("그림만이다 — 낚시 규칙은 떼를 모르고, 떼도 무작위 · 규칙을 쓰지 않는다. 성능 낮음에선 적게", () => {
  const src = readFileSync(new URL("./voyage3d/shoal.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, ""); assert.doesNotMatch(src, /Math\.random|voyageround|fishingmodes/);
  for (const f of ["./voyageround.ts", "./fishingmodes.ts"]) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /shoal/i);
  const hi = new Shoal(false, false), low = new Shoal(true, false), tris = (s: Shoal) => (s.mesh.geometry.index!.count / 3) * s.mesh.count; assert.ok(low.mesh.count < hi.mesh.count); assert.ok(tris(hi) < 3000, `${tris(hi)} 삼각형`);
  const g = fishShape().getAttribute("position"); for (let i = 0; i < g.count; i++) assert.ok(Math.abs(g.getX(i)) <= 1 && Math.abs(g.getZ(i)) <= 1); hi.dispose(); low.dispose();
});

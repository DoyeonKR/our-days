import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { lite, liteGrid, Swap, triCount } from "./voyage3d/lite.ts";
import { DEEP, groundAt, PLACES, placeHeight } from "./voyage.ts";

// 가벼운 모습(2026-12-30) — 먼 섬 · 물에 비친 그림만 삼각형을 줄인다. 정점은 나눠 쓰고 그리는 순서표(index)만 새로 만든다
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const inRange = (g: T.BufferGeometry) => { const n = g.attributes.position.count, ix = g.index!; for (let i = 0; i < ix.count; i++) assert.ok(ix.getX(i) < n); assert.equal(ix.count % 3, 0); };

test("lite — 정점을 나눠 쓰고 삼각형만 준다", () => {
  const g = new T.SphereGeometry(1, 64, 48), l = lite(g, 0.12);
  assert.equal(l.attributes.position, g.attributes.position); assert.equal(l.attributes.normal, g.attributes.normal);
  assert.ok(triCount(l) < triCount(g) * 0.6 && triCount(l) > 100, `${triCount(g)} → ${triCount(l)}`); inRange(l);
  assert.equal(lite(g, 0.12), l); // 같은 모양은 한 번만 만든다
  l.computeBoundingBox(); assert.ok(l.boundingBox!.getSize(new T.Vector3()).x > 1.8); // 겉모습의 크기는 그대로
});
test("Swap — 비친 그림을 그린 뒤 반드시 제 모습으로 돌아온다", () => {
  const big = new T.SphereGeometry(1, 64, 48), small = new T.BoxGeometry(1, 1, 1), root = new T.Group(), a = new T.Mesh(big), b = new T.Mesh(small); root.add(a, b);
  const s = new Swap(); s.take([root]); assert.notEqual(a.geometry, big); assert.equal(b.geometry, small); s.back(); assert.equal(a.geometry, big);
  // 처음 보는 큰 모양 둘 — 한 프레임에 하나씩만 만든다
  const c = new T.Mesh(new T.TorusGeometry(2, 0.5, 40, 60)), d = new T.Mesh(new T.TorusGeometry(3, 0.5, 40, 60)), r2 = new T.Group(), gc = c.geometry, gd = d.geometry; r2.add(c, d);
  s.take([r2]); assert.equal(Number(c.geometry !== gc) + Number(d.geometry !== gd), 1); s.back();
  s.take([r2]); assert.equal(Number(c.geometry !== gc) + Number(d.geometry !== gd), 2); s.back(); assert.equal(c.geometry, gc); assert.equal(d.geometry, gd);
});
test("groundAt — 가까운 섬만 봐도 모든 섬을 본 것과 같다(뭍 · 바닷속 비탈 · 먼바다)", () => {
  const all = (x: number, z: number) => { let h = DEEP; for (const p of PLACES) h = Math.max(h, placeHeight(p, x, z)); return h; };
  let land = 0, slope = 0, deep = 0;
  const look = (x: number, z: number, at: string) => { const g = groundAt(x, z), h = all(x, z); assert.equal(g, h, `${at} ${x.toFixed(1)},${z.toFixed(1)}`); if (h > 0) land++; else if (h > DEEP) slope++; else deep++; assert.equal(groundAt(x, z), g); };
  for (const p of PLACES) {
    const edge = p.r * 2.1 + 30; // 섬이 땅에 영향을 주는 끝(placeHeight) — 추리는 경계가 바로 이 둘레라 안팎을 촘촘히 본다
    for (let i = 0; i < 260; i++) { const a = i * 2.399, r = edge * Math.sqrt((i + 0.5) / 260); look(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, p.key); }
    for (let i = 0; i < 160; i++) { const a = i * 2.399, r = edge - 12 + (i % 40) * 4.2; look(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, `${p.key} 둘레`); }
  }
  for (let i = 0; i < 400; i++) look(Math.sin(i * 12.9898) * 1800, Math.sin(i * 78.233) * 1800, "먼바다");
  assert.ok(land > 200 && slope > 500 && deep > 500, `${land} ${slope} ${deep}`);
});
test("장면 — 빛은 모든 겹에 걸고, 비친 그림은 실패해도 되돌린다", () => {
  const s = read("./voyage3d/scene.ts");
  assert.match(s, /for \(const l of \[sun, hemi, lamp\]\) l\.layers\.enable\(OVERLAY\)/); // 빠지면 겹마다 빛 수가 달라져 재질이 매 프레임 셰이더를 다시 고른다
  assert.match(s, /finally\s*\{/); assert.ok(!s.includes("__scn"));
  assert.ok(typeof liteGrid === "function");
});

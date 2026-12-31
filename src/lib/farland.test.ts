import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAR_LANDS, FAR_RANGES, FAR_SECTORS, farCrest, farLandAt, farSector, makeFarLand } from "./voyage3d/farland.ts";
import { WORLD_R } from "./voyage.ts";

const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const TAU = Math.PI * 2;

test("먼 땅: 동쪽은 열린 바다, 나머지 네 방위에 저마다 제 높이의 산이 선다", () => {
  for (const az of [0, 0.15, -0.15]) { assert.equal(farLandAt(az), null, `동쪽 ${az}`); for (let r = 0; r < FAR_RANGES.length; r++) assert.equal(farCrest(az, r), 0); }
  for (const l of FAR_LANDS) {
    let top = 0; for (let i = -40; i <= 40; i++) top = Math.max(top, farCrest(l.c + (i / 40) * l.w, FAR_RANGES.length - 1));
    assert.ok(top > l.top * 0.35 && top < l.top * 1.3, `${l.key} 가장 뒤 능선 ${top.toFixed(0)}`);
  }
});

test("먼 땅: 같은 방위면 누구에게나 같은 산 — 한 바퀴 돌아도 이어진다", () => {
  for (const az of [-3, -1.75, 0.78, 1.73, 2.95]) for (let r = 0; r < FAR_RANGES.length; r++) {
    assert.equal(farCrest(az, r), farCrest(az, r));
    assert.ok(Math.abs(farCrest(az, r) - farCrest(az + TAU, r)) < 1e-6, `한 바퀴 ${az}`);
  }
});

test("먼 땅: 갈 수 있는 바다보다 늘 멀고, 뒤 줄일수록 높고 뿌옇다", () => {
  assert.ok(FAR_RANGES[0].r > WORLD_R * 1.4);
  for (let i = 1; i < FAR_RANGES.length; i++) for (const k of ["r", "h", "air"] as const) assert.ok(FAR_RANGES[i][k] > FAR_RANGES[i - 1][k], `${i} ${k}`);
});

test("먼 땅: 조각의 수가 다 멀쩡하고 삼각형은 5만 4천을 넘지 않는다", () => {
  for (const [around, cap] of [[640, 36_000], [960, 54_000]] as const) {
    let tri = 0, n = 0;
    for (let r = 0; r < FAR_RANGES.length; r++) for (let i = 0; i < FAR_SECTORS; i++) {
      const s = farSector(r, i, around); if (!s) continue;
      n++; tri += s.idx.length / 3;
      const verts = s.pos.length / 3;
      for (const a of [s.pos, s.nor, s.col, s.aux]) { assert.equal(a.length, verts * 3); assert.ok(a.every(Number.isFinite), `${r}/${i} 숫자가 깨졌다`); }
      assert.ok(s.idx.every((k) => k >= 0 && k < verts));
    }
    assert.ok(n > 8 && tri > 10_000 && tri < cap, `${around}: ${n}조각 ${tri}삼각형`);
  }
});

test("먼 땅: 뒤 줄을 모든 방위에서 먼저 그린다(조각마다 몰아 그리면 옆 조각의 뒷산이 앞산을 덮었다)", () => {
  const far = makeFarLand({}, true), rows = far.root.children.map((m) => m.renderOrder);
  assert.deepEqual(rows, [...rows].sort((a, b) => a - b));
  assert.equal(new Set(rows).size, FAR_RANGES.length);
  assert.ok(rows[0] > 7, "하늘(7) 뒤에");
  far.step(1000, -1000); assert.ok(Math.abs(far.root.position.x) < 1000, "배를 다 따라오지 않아 조금씩 옆으로 흐른다");
  far.dispose();
});

test("먼 땅: 셰이더는 ASCII 만 · 장면이 걸고 옮기고 치운다", () => {
  const f = src("./voyage3d/farland.ts"), scene = src("./voyage3d/scene.ts");
  for (const m of f.matchAll(/(?:vertexShader|fragmentShader):\s*`([^`]*)`/g)) assert.match(m[1], /^[\x00-\x7F]*$/);
  for (const s of ["makeFarLand(sky.uniforms, low)", "far.step(s.x, s.z)", "far.dispose()"]) assert.ok(scene.includes(s), s);
});

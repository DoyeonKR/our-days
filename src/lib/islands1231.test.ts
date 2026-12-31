/* 섬 다듬기(2026-12-31, README §10.141) — 용궁사 갯바위 · 물 밑 땅 빼기 · 대숲 */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { PLACES, WAVES, placeHeight, shoreCalm, swellAt } from "./voyage.ts";
import { cragWall, hasCrag } from "./voyage3d/crags.ts";
import { Cards, bamboo, rngOf } from "./voyage3d/foliage.ts";
import { makeIslands, cottage, seatY } from "./voyage3d/islands.ts";
import { Kit } from "./voyage3d/kit.ts";

const c = (h: number) => new T.Color(h), SKIN = { rock: c(0x9c9080), dark: c(0x5d544a), moss: c(0x356b3b), deep: c(0x1c4a3a), top: c(0x62964a), mossy: 0.4 };
const palace = PLACES.find((p) => p.key === "palace")!;

test("용궁사에도 새긴 바위벽이 있다 — 땅에서 너무 내밀지 않는다(배는 이 벽을 모른다)", () => {
  assert.ok(hasCrag(palace.biome));
  const wall = cragWall(palace, true, SKIN); assert.ok(wall);
  const at = wall.geo.attributes.position as T.BufferAttribute; assert.ok(at.count > 1000);
  /* 물가 높이의 벽 점에서 안쪽으로 6m 들어가면 땅속이어야 한다 */
  let far = 0; for (let i = 0; i < at.count; i += 7) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i); if (y < 0.5 || y > 3) continue; const r = Math.hypot(x, z), k = (r - 9) / r; if (placeHeight(palace, palace.x + x * k, palace.z + z * k) < y - 1) far++; }
  assert.equal(far, 0);
});

test("그물에서 뺀 물 밑 땅은 가장 큰 파도 골에서도 드러나지 않는다", () => {
  const amp = WAVES.reduce((s, w) => s + w[3], 0); let deep = 0, all = 0;
  for (const isle of makeIslands(true).root.children) isle.traverse((o) => { const m = o as T.InstancedMesh, g = m.geometry; if (!m.isMesh || m.isInstancedMesh || o.name === "crag") return;
    const at = g.attributes.position as T.BufferAttribute, ix = g.index, n = (ix ?? at).count; for (let i = 0; i < n; i += 3) { all++; const y = (q: number) => at.getY(ix ? ix.getX(i + q) : i + q); if (Math.max(y(0), y(1), y(2)) < -4.5) deep++; } });
  assert.ok(all > 200_000); assert.ok(deep / all < 0.02, `안 보이는 땅 ${deep} / ${all}`);
  for (const p of PLACES) for (let k = 0; k < 48; k++) for (let r = p.r * 0.7; r < p.r * 1.6; r += 3) {
    const x = p.x + Math.cos(k / 48 * 6.283) * r, z = p.z + Math.sin(k / 48 * 6.283) * r, h = placeHeight(p, x, z); if (h > -4.5) continue;
    const trough = -amp * swellAt(x, z, "rain") * shoreCalm(h); assert.ok(trough > -4, `${p.key} ${trough}`);
  }
});

test("대숲은 줄기 아래쪽이 맨몸으로 서고, 잎은 우듬지에서 아래로 늘어진다", () => {
  const k = new Kit(), leaves = new Cards(); bamboo(k, leaves, 0, 0, () => 0, 9, rngOf(41));
  const g = leaves.build(), w = k.build(), at = g.attributes.position as T.BufferAttribute; g.computeBoundingBox(); w.computeBoundingBox();
  assert.ok(w.boundingBox!.max.y > 8 && w.boundingBox!.max.y < 14); assert.ok(g.boundingBox!.min.y > 3, "잎이 밑동까지 내려오면 고사리 벽으로 보인다");
  let down = 0, n = 0; for (let i = 0; i < at.count; i += 6) { n++; if (at.getY(i + 2) < at.getY(i)) down++; }
  assert.equal(down, n); assert.equal(n, 9 * 13);
});

test("물가 시골집은 지붕이 벽 밖으로 넉넉히 나오고, 창호문에 밤 불빛이 있고, 가볍다", () => {
  for (let i = 0; i < 4; i++) {
    const k = { solid: new Kit(), glow: new Kit(), leaf: new Kit() } as unknown as Parameters<typeof cottage>[0]; cottage(k, i);
    const s = k.solid.build(), g = k.glow.build(); s.computeBoundingBox(); g.computeBoundingBox(); const tri = s.attributes.position.count / 3;
    assert.ok(tri < 3500, String(tri)); assert.ok(s.boundingBox!.max.y > 3.8 && s.boundingBox!.max.y < 5.6, String(s.boundingBox!.max.y));
    assert.ok(g.attributes.position.count / 3 >= 4 * 12); assert.ok(g.boundingBox!.min.z > 1.7, "불빛은 앞쪽 창호문에만");
  }
});

test("비탈의 집터는 앞으로 내려앉되, 뒤 언덕이 집을 삼키거나 마당을 덮지 않는다", () => {
  for (const slope of [0, 0.15, 0.4, 0.8]) for (const tilt of [-0.3, 0, 0.3]) {
    const g = (u: number, v: number) => 4 - slope * v + slope * tilt * u, y = seatY(g(0, 0), g(0, 4.6), g);
    for (const u of [-3.4, 0, 3.4]) assert.ok(g(u, -2) - y <= 1.5 + 1e-9, `뒤 ${slope} ${tilt}`); for (const u of [-5, 5]) for (const v of [2.1, 4.4]) assert.ok(g(u, v) - y <= 0.16 + 1e-9, `마당 ${slope} ${tilt}`);
    if (slope === 0.15 && !tilt) assert.ok(y < g(0, 0) - 0.15, "완만한 비탈에선 내려앉는다");
  }
});

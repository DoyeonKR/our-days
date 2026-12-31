/* 벼랑 벽(crags)과 자리마다 다른 물빛(waters) — 2026-12-30.
   벽은 그림이고 배는 땅 높이(placeHeight)만 안다 — 물가에서 벽이 많이 나오면 배가 바위 속에 박혀 보인다. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { PLACES, placeHeight } from "./voyage.ts";
import { cragWall, crystal, hasCrag } from "./voyage3d/crags.ts";
import { WATERS, waterAt } from "./voyage3d/waters.ts";

const C = (h: number) => new T.Color(h), SKIN = { rock: C(0x887766), dark: C(0x443322), moss: C(0x557733), deep: C(0x221100), top: C(0x668844), mossy: 0.8 };
const walls = PLACES.filter((p) => hasCrag(p.biome)).map((p) => ({ p, w: cragWall(p, true, SKIN)! }));

test("벼랑이 있는 자리는 모두 벽을 두르고, 삼각형 수에 상한이 있다", () => {
  assert.deepEqual(walls.map((x) => x.p.key).sort(), ["abyss", "galapagos", "hwacheon", "ocean", "palace", "reef", "sanriver", "sejong"]);
  for (const { p, w } of walls) { const g = w.geo, tri = (g.index ?? g.attributes.position).count / 3; assert.ok(tri > 1500 && tri < 24_000, `${p.key} ${tri}`); for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v), `${p.key} 에 깨진 점`); }
});

test("물가에서는 벽이 땅보다 2.2m 넘게 나오지 않는다(배는 이 벽을 모른다)", () => {
  for (const { p, w } of walls) {
    const q = w.geo.attributes.position; let out = 0;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i); if (y < 0 || y > 1) continue; const a = Math.atan2(z, x), r = Math.hypot(x, z);
      let shore = p.r * 1.4; while (shore > 0 && placeHeight(p, p.x + Math.cos(a) * shore, p.z + Math.sin(a) * shore) < y) shore -= 0.1; out = Math.max(out, r - shore);
    }
    assert.ok(out < 2.2, `${p.key}: 물가에서 ${out.toFixed(2)}m 나왔다`);
  }
});

test("같은 자리는 언제 지어도 같은 벽이다(두 폰이 같은 바위를 본다)", () => {
  const p = walls[0].p, a = cragWall(p, true, SKIN)!.geo.attributes.position.array, b = walls[0].w.geo.attributes.position.array; assert.deepEqual(a, b);
});

test("수정은 여섯 모 기둥이고 밑동이 땅속으로 들어간다", () => {
  const g = crystal(4, 5, 0, 0.3, 2, C(0x3fdcf5), C(0xffffff)); g.computeBoundingBox();
  assert.equal(g.attributes.position.count / 3, 5 * 6 * 3); assert.ok(g.boundingBox!.min.y < -0.8, "밑동이 떠 있다"); assert.ok(g.boundingBox!.max.y > 3, "키가 없다");
});

const at = (x: number, z: number, night = 0) => { const o = { v: [0, 0, 0], set(r: number, g: number, b: number) { this.v = [r, g, b]; } }; waterAt(x, z, night, o); return o.v; };
test("낚시터마다 물감이 있고, 낚시 자리에서 다 든다", () => {
  for (const p of PLACES) { if (p.key === "home") continue; const t = WATERS[p.key]; assert.ok(t, `${p.key} 의 물빛이 없다`); const v = at(p.x + Math.cos(p.face) * (p.r + 40), p.z + Math.sin(p.face) * (p.r + 40)); t.forEach((c, i) => assert.ok(Math.abs(v[i] - c) < 0.02 + Math.abs(c - 1) * 0.12, `${p.key} ${v}`)); }
});
test("배가 다니는 동안 물빛이 튀지 않는다 — 2m 갈 때 바뀌는 몫이 작다", () => {
  let worst = 0; for (const p of PLACES) for (const q of PLACES) { if (p === q) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 720) continue; let was = at(p.x, p.z); for (let s = 2; s < d; s += 2) { const v = at(p.x + ((q.x - p.x) * s) / d, p.z + ((q.z - p.z) * s) / d); worst = Math.max(worst, ...v.map((c, i) => Math.abs(c - was[i]))); was = v; } }
  assert.ok(worst < 0.3, `한 번에 ${worst.toFixed(2)}`); assert.deepEqual(at(1e5, 1e5), [1, 1, 1]);
});

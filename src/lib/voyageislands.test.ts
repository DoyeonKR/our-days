/* 바다 여행 섬 — 바위 · 나무 · 집을 다시 지을 때(2026-12-17) 무게가 슬그머니 불어나지 않게 상한을 건다.
   섬 열여덟 개를 앱을 열 때 한 번에 짓고, 나무는 가까운 섬만 그린다. 그때 잰 값: 섬 몸(땅 · 집 · 바위) 합 약 43만, 나무 합 약 169만 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as T from "three";
import { ISLE_FAR, horizonDip, makeIslands } from "./voyage3d/islands.ts";

const w = makeIslands(true);
const tri = (o: T.Object3D) => { const m = o as T.InstancedMesh, g = m.geometry; if (!g) return 0; const n = (g.index ?? g.attributes.position).count / 3; return m.isInstancedMesh ? n * m.count : n; };

test("섬 하나 · 섬 전체의 삼각형 수에 상한이 있다", () => {
  let solid = 0, trees = 0, crag = 0; // 벼랑 벽(crags, 2026-12-30)은 물가 620m 안에서만 그려 따로 센다
  for (const isle of w.root.children) {
    let s = 0, t = 0; isle.traverse((o) => { if ((o as T.InstancedMesh).isInstancedMesh) t += tri(o); else if (o.name === "crag") crag += tri(o); else s += tri(o); });
    assert.ok(s <= 70_000, `${isle.name}: 섬 몸 ${s}`); assert.ok(t <= 240_000, `${isle.name}: 나무 ${t}`);
    solid += s; trees += t;
  }
  assert.ok(crag > 20_000 && crag <= 70_000, `벼랑 벽 합 ${crag}`);
  assert.ok(solid <= 460_000, `섬 몸 합 ${solid}`); assert.ok(trees <= 1_800_000, `나무 합 ${trees}`);
});

test("나무 모양이 여럿이어도 이름은 종류 그대로다(그늘 표 · 그리는 거리가 이름으로 고른다)", () => {
  const names = new Set<string>(); w.root.traverse((o) => { if ((o as T.InstancedMesh).isInstancedMesh) names.add(o.name); });
  for (const n of names) assert.match(n, /^[a-z]+$/, `이상한 나무 이름 ${n}`);
  for (const k of ["broad", "pine", "bush", "fir"]) assert.ok(names.has(k), `${k} 가 없다`);
  let broad = 0; w.root.children[0].traverse((o) => { if (o.name === "broad" && (o as T.InstancedMesh).isInstancedMesh) broad++; });
  assert.ok(broad >= 2, "넓은잎나무가 한 가지 모양뿐이다");
});

test("먼 섬은 갑자기 생기지 않는다 — 수평선 아래에서 솟고, 가장 높은 섬도 사라지기 전에 다 잠긴다(2026-12-31)", () => {
  assert.equal(horizonDip(0), 0); assert.equal(horizonDip(1400), 0, "가까운 섬은 그대로");
  let was = 0; for (let d = 1400; d <= ISLE_FAR + 50; d += 10) { const v = horizonDip(d); assert.ok(v >= was); assert.ok(v - was < 7, "한 번에 푹 꺼지지 않는다"); was = v; }
  let top = 0; w.root.updateMatrixWorld(true); // 나무 · 집(InstancedMesh)까지 잰다. 등대 빛줄기 같은 것은 뺀다(200 m 위)
  w.root.traverse((o) => { if (!(o instanceof T.Mesh)) return; let b: T.Box3 | null; if (o instanceof T.InstancedMesh) { o.computeBoundingBox(); b = o.boundingBox; } else { o.geometry.computeBoundingBox(); b = o.geometry.boundingBox; } if (!b || b.isEmpty()) return; const y = b.clone().applyMatrix4(o.matrixWorld).max.y; if (y < 200) top = Math.max(top, y); });
  assert.ok(top > 30, `섬이 있긴 한가 ${top.toFixed(0)}`); assert.ok(horizonDip(ISLE_FAR) > top + 5, `가장 높은 곳 ${top.toFixed(0)} m`);
  assert.ok(readFileSync("src/lib/voyage3d/scene.ts", "utf8").includes("isles.horizon(camPos.x, camPos.z);"));
});

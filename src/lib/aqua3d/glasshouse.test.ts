/* 밖에서 본 해저 돔 · 터널(README 10.136) — 철사 공 · 용수철이 아니라 유리 건물로 보이고, 안에 들어가면 겉이 사라져 물고기를 가리지 않는다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { DOME_H, DOME_R, makeDome } from "./dome.ts";
import { TUNNEL_H, TUNNEL_R, makeTunnel } from "./tunnel.ts";
import { WORLD } from "./world.ts";

const dome = () => makeDome({ front: 7, wide: 1, top: 9, water: 0x1a4a6a, high: 0x9fe3ef });
const shell = (root: T.Object3D) => { const o = root.getObjectByName("glasshouse"); assert.ok(o, "겉이 있다"); return o; };
const tris = (o: T.Object3D) => { let n = 0; o.traverse((m) => { const g = (m as T.Mesh).geometry; if (g) n += (g.index?.count ?? g.getAttribute("position").count) / 3; }); return n; };

test("밖에서는 유리 겉이 보이고, 안에 들어가면 사라진다 — 터널의 어두운 갈비뼈는 그 반대", () => {
  for (const [name, d] of [["돔", dome()], ["터널", makeTunnel(2.4)]] as const) {
    assert.equal(shell(d.root).visible, true, `${name} 처음엔 밖이다`);
    d.setInside(true); assert.equal(shell(d.root).visible, false, `${name} 안에서는 겉을 숨긴다`);
    d.setInside(false); assert.equal(shell(d.root).visible, true, `${name} 다시 밖`);
    d.dispose();
  }
  const t = makeTunnel(2.4), ribs = t.root.children.find((o) => o.type === "Group" && o.name !== "glasshouse")!;
  assert.ok(ribs.children.length > 3); t.setInside(true); assert.equal(ribs.visible, true); t.setInside(false); assert.equal(ribs.visible, false); t.dispose();
});

test("겉은 건물 크기를 벗어나지 않고 가볍다 — 물고기가 비켜 가는 자리(장애물)는 그대로다", () => {
  for (const [name, d, r, h] of [["돔", dome(), DOME_R, DOME_H], ["터널", makeTunnel(2.4), TUNNEL_R, TUNNEL_H]] as const) {
    d.root.updateMatrixWorld(true); const box = new T.Box3().setFromObject(shell(d.root));
    assert.ok(box.max.x <= r + .5 && box.min.x >= -r - .5, `${name} 폭 ${box.min.x} ~ ${box.max.x}`);
    assert.ok(box.max.y - WORLD.floor <= h + .4 && box.min.y >= WORLD.floor - .3, `${name} 높이 ${box.min.y} ~ ${box.max.y}`);
    assert.ok(tris(shell(d.root)) < 9000, `${name} ${tris(shell(d.root))} 삼각형`);
    let meshes = 0; shell(d.root).traverse((o) => { if ((o as T.Mesh).isMesh) { meshes++; const hit: T.Intersection[] = []; (o as T.Mesh).raycast(new T.Raycaster(), hit); assert.equal(hit.length, 0); } });
    assert.equal(meshes, 4, "유리 · 뼈대 · 등불 · 바닥 불빛 네 덩어리"); d.dispose();
  }
});

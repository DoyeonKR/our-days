/* 밖에서 본 해저 돔 · 터널(README 10.136) — 철사 공 · 용수철이 아니라 유리 건물로 보이고, 안에 들어가면 겉이 사라져 물고기를 가리지 않는다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { DOME_H, DOME_R, makeDome } from "./dome.ts";
import { makeHabitat } from "./habitat.ts";
import { TUNNEL_H, TUNNEL_R, TUNNEL_SKIN, makeTunnel, tunnelSpan } from "./tunnel.ts";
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
  const doors = t.root.children.filter((o) => o.name === "tunnel-door"); assert.equal(doors.length, 2); assert.ok(doors.every((o) => !o.visible), "끝 문은 처음(밖)엔 안 보인다 — 유리 너머로 흰 딱지처럼 비쳤다");
  assert.ok(ribs.children.length > 3); t.setInside(true); assert.equal(ribs.visible, true); assert.ok(doors.every((o) => o.visible)); t.setInside(false); assert.equal(ribs.visible, false); assert.ok(doors.every((o) => !o.visible)); t.dispose();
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

/* 2026-12-31(README 10.140) — 터널 겉은 매끈한 관 하나, 뒤 끝은 불 켜진 문이 있는 벽, 속에는 모래가 없다 */
test("터널 — 매끈한 관 · 끝 벽 · 유리에 기댄 흙벽은 건물 밖으로 나오지 않는다", () => {
  const ground = (_x: number, z: number) => WORLD.floor + (z < -3 ? 1.1 : 0.05), t = makeTunnel(2.4, ground), bare = makeTunnel(2.4);
  t.root.updateMatrixWorld(true);
  const soil = t.root.getObjectByName("tunnel-soil") as T.Mesh; assert.ok(soil, "모래 높이를 주면 흙벽이 선다"); assert.equal(bare.root.getObjectByName("tunnel-soil"), undefined);
  const box = new T.Box3().setFromObject(soil); assert.ok(box.max.x <= TUNNEL_R + TUNNEL_SKIN + 1e-6); assert.ok(Math.abs(box.max.y - (WORLD.floor + 1.1)) < 0.08, `흙벽 꼭대기 ${box.max.y - WORLD.floor}`);
  const tube = (shell(t.root).children[0] as T.Mesh).geometry.getAttribute("normal"), seen = new Set<string>(); for (let i = 0; i < tube.count; i++) seen.add(tube.getX(i).toFixed(2)); assert.ok(seen.size > 30, "여섯 폭으로 각지지 않았다");
  const { back } = tunnelSpan(2.4), hit = new T.Raycaster(new T.Vector3(0, WORLD.floor + 2.4, 4), new T.Vector3(0, 0, -1)); let wall = false;
  t.root.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || !(m.geometry instanceof T.CircleGeometry) || (m.material as T.Material).transparent) return; const got: T.Intersection[] = []; T.Mesh.prototype.raycast.call(m, hit, got); if (got.length && Math.abs(got[0].point.z - back) < 0.2) wall = true; });
  assert.ok(wall, "뒤 끝이 막혀 있다"); t.dispose(); bare.dispose();
});

test("터널 단계의 모래만 터널 자리를 비우고, 셰이더 글자가 -- 로 이어지지 않는다", () => {
  for (const [tier, cut] of [[9, false], [10, true], [11, false]] as const) {
    const h = makeHabitat(tier), sand = h.floor.material as T.MeshStandardMaterial, shader = { uniforms: {} as Record<string, T.IUniform>, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader };
    sand.onBeforeCompile(shader as unknown as T.WebGLProgramParametersWithUniforms, null as unknown as T.WebGLRenderer);
    assert.equal(/aquaTunnel/.test(shader.fragmentShader), cut, `${tier}단계`); assert.doesNotMatch(shader.fragmentShader, /\w--\d/);
    if (cut) { const at = shader.uniforms.aquaTunnel.value as T.Vector2; h.cutTunnel(-4.6); assert.deepEqual([at.x, at.y], [TUNNEL_R + TUNNEL_SKIN, -4.6]); h.cutTunnel(null); assert.equal(at.x, 0); }
    h.dispose();
  }
  assert.notEqual((makeHabitat(9).floor.material as T.Material).customProgramCacheKey(), (makeHabitat(10).floor.material as T.Material).customProgramCacheKey());
});

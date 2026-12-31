import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { makeHabitat, substrateHeight, leafGeometry, HABITAT_THEMES, BUILTIN_PROPS, BUILTIN_PROP_NAMES } from "./habitat.ts";
import { decorToWorld, worldToDecor, WORLD } from "./world.ts";
import { SEA_EXT } from "./tiers.ts";

test("six aquascapes have real substrate, glass, lighting, hardscape, foliage, equipment and different compositions", () => {
  const signatures = new Set<string>();
  assert.equal(HABITAT_THEMES.length, 11, "10 터널 · 11 돔까지 물빛이 있다");
  assert.ok(makeHabitat(9).floor.geometry.attributes.position.count > 3000, "상위 어항은 6단계 지형 + 다른 색");
  for (let tier = 1; tier <= 6; tier++) {
    const h = makeHabitat(tier); h.animate(0);
    for (const name of ["contoured-substrate", "substrate-strata", "open-seabed", "deep-water-backdrop", "sculpted-side-scenery", "rippling-water-surface", "weathered-hardscape", "ribbon-planting", "broadleaf-planting", "foreground-grass-tufts", "filter-glass-pipe", "diffuser-bubbles", "suspended-water-particles"].filter(n => BUILTIN_PROPS || !BUILTIN_PROP_NAMES.includes(n))) assert.ok(h.root.getObjectByName(name), `${tier}: ${name}`);
    assert.ok(h.floor.geometry.attributes.position.count > 3000);
    let triangles = 0;
    const names: string[] = [];
    h.root.traverse(o => {
      names.push(o.name);
      if (o instanceof T.Mesh || o instanceof T.Points) {
        const p = o.geometry.attributes.position;
        for (const n of p.array) assert.ok(Number.isFinite(n));
        if (o instanceof T.Mesh) triangles += (o.geometry.index?.count ?? p.count) / 3 * (o instanceof T.InstancedMesh ? o.count : 1);
      }
    });
    // 2026-11-12 GPU 점검 — 화면에서 작은 자갈 · 잔디 · 빛 안 받는 배경 벽의 격자를 줄여 82k → 33k(1단계). 예전 예산(15만)으로 되돌아가지 않게 잠근다
    assert.ok(triangles < 60000, `environment triangle budget: ${tier} = ${triangles}`);
    const plants = h.root.getObjectByName("ribbon-planting") as T.InstancedMesh | undefined;
    signatures.add(`${plants?.count ?? 0}:${names.filter(n => n === "gnarled-driftwood").length}:${names.filter(n => n === "aged-palace-column").length}:${HABITAT_THEMES[tier - 1].rock}`);
    // 2026-11-05 — 거품은 공 메시 인스턴스(CPU 가 매 프레임 행렬을 올렸다)에서 점 입자 한 묶음으로 바뀌었다. 위치는 셰이더가 시간으로 계산한다
    const bubble = h.root.getObjectByName("diffuser-bubbles") as T.Points<T.BufferGeometry, T.ShaderMaterial>;
    if (BUILTIN_PROPS) {
    assert.ok(bubble instanceof T.Points);
    assert.ok(bubble.geometry.attributes.position.count >= 100 && bubble.geometry.attributes.position.count <= 200);
    const before = bubble.material.uniforms.uTime.value; h.animate(.7);
    assert.notEqual(bubble.material.uniforms.uTime.value, before);
    }
    const background = h.root.getObjectByName("deep-water-backdrop") as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
    const depth = background.geometry.attributes.position;
    // 수조 v2(2026-12-24) — 뒤 막은 굽은 벽(깊이 차 .8 넘게)이 아니라 먼 바다 끝(헤엄치는 물 뒤 SEA_EXT.z)에 선 평평한 막이다. 굽으면 먼 바닥 끝과 틈이 생긴다
    const zs = Array.from(depth.array).filter((_, i) => i % 3 === 2);
    assert.ok(Math.max(...zs) - Math.min(...zs) < .01, "뒤 막은 평평하다");
    assert.ok(Math.abs(background.position.z - (-3.005 - SEA_EXT.z)) < 1e-6, "뒤 막은 먼 바다 끝에");
    // 먼 바닥은 헤엄치는 물(±5 · ±3) 바깥만 덮고 앞(z > 3)으로는 안 나간다
    const far = h.root.getObjectByName("open-seabed") as T.Mesh, fp = far.geometry.attributes.position;
    let minX = 9, maxX = -9, minZ = 9, maxZ = -9;
    for (let i = 0; i < fp.count; i++) { minX = Math.min(minX, fp.getX(i)); maxX = Math.max(maxX, fp.getX(i)); minZ = Math.min(minZ, fp.getZ(i)); maxZ = Math.max(maxZ, fp.getZ(i)); }
    assert.ok(minX <= -5 - SEA_EXT.x + 1e-6 && maxX >= 5 + SEA_EXT.x - 1e-6 && minZ <= -3 - SEA_EXT.z + 1e-6 && maxZ <= 3, "먼 바닥의 넓이");
    // 옆벽 둘은 한 형상(그리기 하나, 2026-11-12) — 양쪽 벽이 다 있는지는 형상이 수조 양옆(x = ±5.06)에 걸치는지로 본다
    const walls = h.root.children.filter(o => o.name === "sculpted-side-scenery") as T.Mesh[];
    assert.equal(walls.length, 1);
    walls[0].geometry.computeBoundingBox();
    assert.ok(walls[0].geometry.boundingBox!.min.x < -5 && walls[0].geometry.boundingBox!.max.x > 5, "양쪽 옆벽");
    assert.ok(readFileSync(`public/aqua/tank/tank_${tier}.webp`).length > 10000);
    h.setWater(100); const clean = background.material.uniforms.high.value.getHex(); h.setWater(0);
    assert.notEqual(background.material.uniforms.high.value.getHex(), clean);
    h.dispose();
  }
  assert.equal(signatures.size, 6);
});

test("contoured floor ray picking matches placement height without changing saved x/y coordinates", () => {
  for (let tier = 1; tier <= 6; tier++) {
    const h = makeHabitat(tier); h.root.updateMatrixWorld(true);
    for (const x of [6, 30, 50, 70, 94]) for (const y of [14, 54, 94]) {
      const world = decorToWorld(x, y), height = h.heightAt(world.x, world.z);
      assert.ok(height > WORLD.floor - .02 && height < WORLD.floor + 1);
      const ray = new T.Raycaster(new T.Vector3(world.x, 2, world.z), new T.Vector3(0, -1, 0));
      const hit = ray.intersectObject(h.floor)[0]; assert.ok(hit);
      assert.ok(Math.abs(hit.point.y - height) < .006);
      const saved = worldToDecor(hit.point.x, hit.point.z); assert.equal(saved.x, x); assert.equal(saved.y, y);
    }
    assert.ok(substrateHeight(4.7, -2.8, tier) > substrateHeight(0, 0, tier) + .3);
    h.dispose();
  }
});

test("leaves are curved midrib meshes and scene cleanup includes particles and instanced environments", () => {
  for (const broad of [false, true]) {
    const leaf = leafGeometry(broad), bounds = new T.Box3().setFromBufferAttribute(leaf.attributes.position as T.BufferAttribute);
    assert.ok(bounds.max.z - bounds.min.z > .1); assert.equal(leaf.attributes.uv.count, leaf.attributes.position.count);
  }
  const scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8");
  assert.match(scene, /ray.intersectObject\(habitat.floor\)/);
  assert.match(scene, /habitat\?\.heightAt\(pos.x,pos.z\)/);
  assert.match(scene, /o instanceof T.Points/);
  assert.match(scene, /o instanceof T.InstancedMesh\)o.dispose\(\)/);
  assert.doesNotMatch(scene, /backdrop=makeDecor/);
});

test("물 밑 모래에는 이랑이 있고, 마른 모래 · 둑에는 없고, 한 화소보다 가늘면 사라진다", () => {
  const src = readFileSync(new URL("./habitat.ts", import.meta.url), "utf8"), line = src.split("\n").find(l => l.includes("float rk="))!;
  assert.match(line, /1\.-smoothstep\(\.7,2\.1,fwidth\(rq\)\)/); assert.match(line, /\(1\.-steep\)/); assert.match(line, /smoothstep\(\.10,-\.30,hw\)/);
});

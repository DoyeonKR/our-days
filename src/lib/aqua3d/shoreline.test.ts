// 해변 · 바다 단면 다듬기 lock (2026-12-22) — 해변 위 작은 것들은 한 형상 · 마른 자리에만, 바다 단면은 모래 높이를 싣고, 명절 장식 빛은 가장자리에서 0 으로 스민다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { SHORE_PARTS, SHORE_TIDE, shoreLitter } from "./shoreline.ts";
import { CUT_FRAG, CUT_VERT, makeSeaside } from "./seaside.ts";
import { GLOW_FRAG } from "./seasonfx.ts";

const random = (n: number) => { const x = Math.sin(n * 127.13 + 31.7) * 43758.5453; return x - Math.floor(x); };
const TOP = 5.56, SCALE = [3.5, 2.625, 2.5] as const;
/** 가운데가 솟은 모래섬 — 가장자리는 물에 잠긴다 */
const dune = (x: number, z: number) => TOP + 0.3 - Math.max(0, Math.abs(x - 6) - 2.4) * 0.6 - Math.max(0, Math.abs(z) - 2) * 0.9;

test("해변 위 작은 것들 — 한 형상으로 합치고, 물 위 평평한 자리에만 놓는다 · 볼 때마다 같은 자리", () => {
  const o = { x0: 2.5, x1: 9, z0: -2.7, z1: 2.3, top: TOP, height: dune, scale: SCALE, random };
  const g = shoreLitter(o);
  assert.ok(g, "조각이 있다");
  const p = g.attributes.position, total = Object.values(SHORE_PARTS).reduce((a, b) => a + b, 0);
  assert.ok(p.count > 500 && p.count < 30000, `꼭짓점 ${p.count}`);
  assert.ok(total <= 80, `조각 상한 ${total}`);
  assert.ok(g.attributes.color && g.attributes.normal && !g.attributes.uv, "색 · 법선만 싣는다");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    assert.ok(x > o.x0 - 0.6 && x < o.x1 + 0.6 && z > o.z0 - 0.6 && z < o.z1 + 0.6, `네모 밖 ${x},${z}`);
    assert.ok((y - TOP) * SCALE[1] > SHORE_TIDE[0] - 0.15, `물에 잠긴 조각 ${y}`);
  }
  const again = shoreLitter(o);
  assert.ok(again); assert.deepEqual(Array.from(again.attributes.position.array.slice(0, 60)), Array.from(p.array.slice(0, 60)));
  g.dispose(); again.dispose();
  assert.equal(shoreLitter({ ...o, height: () => TOP - 1 }), null, "다 잠긴 해변엔 아무것도 없다");
});

test("바다 단면 — 잘린 자리의 모래 높이를 기둥마다 싣고(그리기 1번), 그 아래는 모래층으로 그린다 · 셰이더는 ASCII", () => {
  for (const [name, src] of Object.entries({ CUT_VERT, CUT_FRAG, GLOW_FRAG })) assert.ok(/^[\x00-\x7f]*$/.test(src), `${name} 에 ASCII 밖 글자`);
  assert.match(CUT_FRAG, /float ground=smoothstep\(/); assert.match(CUT_FRAG, /c=mix\(c,soil,ground\)/);
  const sea = makeSeaside({ bed: dune, top: TOP, sand: new T.MeshStandardMaterial({ color: 0xd8c49a }), time: { value: 0 }, scale: SCALE, beachRight: 9.2 });
  const cut = sea.group.children.filter(c => c.name === "sea-section");
  assert.equal(cut.length, 1, "단면은 한 덩어리");
  const g = (cut[0] as T.Mesh).geometry, bed = g.attributes.aBed, pos = g.attributes.position;
  assert.ok(bed && bed.count === pos.count && pos.count > 40);
  for (let i = 0; i < pos.count; i++) { assert.ok(bed.getX(i) <= TOP + 1e-6, "모래 높이는 수면을 넘지 않는다"); assert.ok(Math.abs(pos.getX(i)) >= 5.02 - 1e-6, "수조 유리 구간은 비운다"); }
  // 해변 끝 쪽 기둥은 모래가 수면 가까이, 왼쪽(깊은 물)은 낮다
  let hi = -Infinity, lo = Infinity; for (let i = 0; i < pos.count; i++) { if (pos.getX(i) > 6) hi = Math.max(hi, bed.getX(i)); if (pos.getX(i) < 0) lo = Math.min(lo, bed.getX(i)); }
  assert.ok(hi > lo, `오른쪽 ${hi} · 왼쪽 ${lo}`);
});

test("명절 장식 빛 — 점 가장자리에서 0 으로 스며 원반이 보이지 않는다 · 해변 위(물 밖) 장식은 더 작게", () => {
  assert.match(GLOW_FRAG, /\*\(1\.-smoothstep\(\.5,1\.,r\)\)/);
  assert.doesNotMatch(GLOW_FRAG, /exp\(-r\*r\*2\.4\)\*\.9/, "넓은 빛(.9)이 가장자리까지 남던 식");
  const scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8");
  assert.match(scene, /dry=d\.root\.position\.y>WATER_LIGHT\.aquaTop\.value-\.05\?\.55:1/);
  assert.match(scene, /waterTopC\.lerp\(ICE,\.30\);waterTheme\.lerp\(ICE,\.05\)/, "겨울 얼음빛은 수면 쪽에만");
});

// 2차 다듬기(2026-12-22) — 암초 윗면 무늬 · 용암석 · 따라가기 배경
import { LAVA_COLOR, LAVA_NOISE, LAVA_NORMAL, ROUGH_ROCK, lavaSurface, weatherRock } from "./glb.ts";

test("암초 잔무늬 — 옆 · 위 · 앞 세 방향을 모두 섞는다(위를 빼면 평평한 윗면에서 한쪽으로 늘어졌다)", () => {
  const habitat = readFileSync("src/lib/aqua3d/habitat.ts", "utf8");
  assert.match(habitat, /vec3 b=texture2D\(rockTex,q\.zy\*3\.7\+\.2\)\.rgb\*bw\.x\+texture2D\(rockTex,q\.xz\*3\.7\+\.2\)\.rgb\*bw\.y\+texture2D\(rockTex,q\.xy\*3\.7\+\.2\)\.rgb\*bw\.z;/);
  assert.doesNotMatch(habitat, /bw\.x>bw\.z\?q\.zy:q\.xy/, "두 방향 중 하나만 고르던 식은 없다");
});

/** 평면 스무 개로 깎인 공 — 정이십면체(면마다 제 꼭짓점 · 평평한 법선). 받은 용암석과 같은 꼴이다 */
const facetedBall = () => { const g = new T.IcosahedronGeometry(4000, 2); g.translate(0, 4000, 0); return new T.Mesh(g, new T.MeshStandardMaterial()); };

test("용암석 다듬기 — 꼭짓점 수 · 바닥 높이는 그대로, 값은 멀쩡하고, 같은 자리의 꼭짓점은 함께 움직인다", () => {
  assert.ok(ROUGH_ROCK.has("lava_rock"));
  const mesh = facetedBall(), g = mesh.geometry, before = g.attributes.position.clone(), n0 = g.attributes.normal.clone();
  const key = (a: T.BufferAttribute | T.InterleavedBufferAttribute, i: number) => `${a.getX(i).toFixed(1)},${a.getY(i).toFixed(1)},${a.getZ(i).toFixed(1)}`;
  const groups = new Map<string, number[]>(); for (let i = 0; i < before.count; i++) { const k = key(before, i); groups.set(k, [...(groups.get(k) ?? []), i]); }
  assert.ok([...groups.values()].some((v) => v.length > 1), "면마다 꼭짓점이 따로다(시험 전제)");
  weatherRock(mesh);
  const p = g.attributes.position, nr = g.attributes.normal;
  assert.equal(p.count, before.count, "꼭짓점 수 그대로");
  let minY = Infinity, moved = 0, flat = 0;
  for (let i = 0; i < p.count; i++) { for (const v of [p.getX(i), p.getY(i), p.getZ(i), nr.getX(i), nr.getY(i), nr.getZ(i)]) assert.ok(Number.isFinite(v), "값이 멀쩡하다"); minY = Math.min(minY, p.getY(i)); if (key(p, i) !== key(before, i)) moved++; assert.ok(Math.abs(Math.hypot(nr.getX(i), nr.getY(i), nr.getZ(i)) - 1) < 1e-3, "법선 길이 1"); }
  assert.ok(minY >= -1e-6, `바닥 아래로 내려가지 않는다 ${minY}`); assert.ok(minY < 400, "바닥에 닿아 있다(뜨지 않는다)");
  assert.ok(moved > p.count * 0.8, "모양이 바뀌었다");
  for (const ids of groups.values()) { const k = key(p, ids[0]); for (const i of ids) { assert.equal(key(p, i), k, "이음매가 벌어지지 않는다"); if (Math.abs(nr.getX(i) - nr.getX(ids[0])) + Math.abs(nr.getY(i) - nr.getY(ids[0])) + Math.abs(nr.getZ(i) - nr.getZ(ids[0])) > 1e-4) flat++; } }
  assert.equal(flat, 0, "같은 자리는 같은 법선(면이 각지지 않는다)"); assert.notEqual(key(nr, 0), key(n0, 0));
  const size = g.boundingBox!.getSize(new T.Vector3()); assert.ok(size.x > 6000 && size.x < 10000 && size.y > 6000 && size.y < 10000, `크기는 비슷하다 ${size.x} ${size.y}`);
  // 두 번 받아도 같은 모양(자리로만 정한다)
  const again = facetedBall(); weatherRock(again); assert.equal(key(again.geometry.attributes.position, 7), key(p, 7));
});

test("용암석 표면 — 재질에 한 번만 얹고, 뒤에 덧씌우는 셰이더가 쓰는 자리를 남긴다 · ASCII", () => {
  const mesh = facetedBall(); weatherRock(mesh);
  const m = mesh.material as T.MeshStandardMaterial; assert.equal(m.userData.aquaLava, true); assert.ok(m.roughness > 0.9); assert.match(m.customProgramCacheKey(), /lava-rock-v1$/);
  const once = m.onBeforeCompile; lavaSurface(m, 1); assert.equal(m.onBeforeCompile, once, "두 번 얹지 않는다");
  const shader = { uniforms: {}, vertexShader: "void main(){\n#include <begin_vertex>\n}", fragmentShader: "void main(){\n#include <color_fragment>\n#include <normal_fragment_maps>\n}" };
  m.onBeforeCompile(shader as never, null as never);
  assert.match(shader.vertexShader, /vLavaP=position\*\d\.\d+e-\d+;/); assert.match(shader.fragmentShader, /#include <color_fragment>\n  \{ vec3 q=vLavaP;/); assert.match(shader.fragmentShader, /#include <normal_fragment_maps>\n  \{ vec3 px=dFdx/);
  assert.match(LAVA_COLOR, /diffuseColor\.rgb=base\*\(\.72\+\.5\*grit\)\*\(1\.-\.62\*pit\)\*1\.6;/, "그림 대신 계산한 색(그림은 한 가지 어두운 색이었다)");
  for (const s of [LAVA_NOISE, LAVA_COLOR, LAVA_NORMAL]) assert.ok(/^[\x00-\x7f]*$/.test(s), "셰이더 글은 ASCII");
});

test("따라가기 배경 — 가까이 볼 때만 굵은 빛줄기를 켠다(전체 보기는 그대로) · 장면이 따라가는 정도를 건넨다", () => {
  const habitat = readFileSync("src/lib/aqua3d/habitat.ts", "utf8"), scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8");
  assert.match(habitat, /near:\{value:0\},shaft:\{value:new T\.Vector4\(Math\.max\(18,11\.4\*axes\.x\),7,Math\.max\(27,17\.1\*axes\.x\),10\)\}/);
  assert.match(habitat, /if\(near>\.001\)\{float nk=near\*\(1\.-murk\*\.7\);/, "0 이면 한 줄도 더하지 않는다");
  assert.match(habitat, /setNear\(k\) \{ backdrop\.uniforms\.near\.value = k; \}/);
  assert.match(scene, /focusK=dt>0\?focusK\+\(goal-focusK\)\*Math\.min\(1,dt\*2\.2\):goal;habitat\?\.setNear\(focusK\);/);
});

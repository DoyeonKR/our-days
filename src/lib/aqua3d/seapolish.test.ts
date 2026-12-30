// 수조 v2 다듬기(2026-12-24, README §10.98) — 넓어진 바다에서 드러난 것들을 잠근다
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { seatDecor } from "./decor-layout.ts";

const read = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

const box = (x: number, z: number) => {
  const root = new T.Group();
  root.add(new T.Mesh(new T.BoxGeometry(1, 1, 1)));
  root.position.set(x, 0, z);
  return root;
};

test("장식은 앞뒤로도 수조 깊이만큼 놓인다 — 깊은 바다에서 가운데 띠로 끌려오지 않는다", () => {
  const flat = () => -5.3;
  // 예전 기본값(앞뒤 2.9)은 그대로 — 작은 수조의 벽 안쪽으로 당긴다
  const near = box(0, -20); seatDecor(near, flat);
  assert.ok(Math.abs(near.position.z - (-2.9 + .5)) < 1e-6, `기본 앞뒤 한계: ${near.position.z}`);
  // 깊은 바다(앞뒤 28)에서는 놓은 자리에 그대로
  const deep = box(0, -20); seatDecor(deep, flat, 40, 28);
  assert.ok(Math.abs(deep.position.z - (-20)) < 1e-6, `깊은 바다에서 그대로: ${deep.position.z}`);
  // 그래도 바다 밖으로는 못 나간다 · 바닥에 앉는다
  const out = box(0, -40); seatDecor(out, flat, 40, 28);
  assert.ok(Math.abs(out.position.z - (-28 + .5)) < 1e-6, `바다 끝에서 멈춘다: ${out.position.z}`);
  assert.ok(Math.abs(out.position.y - (-5.3 + .5)) < 1e-6, `바닥에 앉는다: ${out.position.y}`);
});

test("장식을 앉히는 두 곳 모두 가로 · 앞뒤 한계를 수조 크기로 넘긴다", () => {
  const scene = code(read("./scene.ts"));
  const calls = scene.match(/seatDecor\([^;]*;/g) ?? [];
  assert.equal(calls.length, 2, "seatDecor 호출은 두 곳(받았을 때 · 옮길 때)");
  for (const c of calls) {
    assert.match(c, /4\.9\*/, `가로 한계: ${c}`);
    assert.match(c, /2\.9\*deep\)/, `앞뒤 한계: ${c}`);
  }
});

test("먼 바닥의 바위는 헤엄치는 물 밖에만 놓인다 — 물고기 길과 겹치지 않는다", () => {
  const habitat = code(read("./habitat.ts"));
  assert.match(habitat, /far\.name = "far-seabed-rocks"/);
  // 뒤 띠는 z < -3.5, 옆 띠는 |x| > 5.5 에서 시작한다(헤엄 상자는 x ±5 · z ±3)
  assert.match(habitat, /\(right \? 1 : -1\) \* \(5\.5 \+ random\(/);
  assert.match(habitat, /gz = back \? -3\.5 - random\(/);
  // 누를 수 없고(장식 고르기를 가로채지 않는다) 그리기 한 번
  assert.match(habitat, /far\.raycast = \(\) => \{\}/);
  assert.match(habitat, /new T\.InstancedMesh\(farGeometry, farMat, FAR_GROUPS \* FAR_EACH\)/);
});

test("몸짓이 머리를 꺾는 정도에 한도가 있다 — 느린 몸의 큰 갈지자가 60도 넘게 꺾이지 않는다", () => {
  const scene = code(read("./scene.ts"));
  assert.match(scene, /const vS=Math\.tanh\(p\.vSide\*po\/\(v\*\.7\)\)\*v\*\.7,vL=Math\.tanh\(p\.vLift\*po\/\(v\*\.6\)\)\*v\*\.6;/);
  assert.match(scene, /const nx=fx\*v\+sx\*vS,nz=fz\*v\+sz\*vS,ny=hy\*v\+vL\+p\.pitch\*kf\*v/);
  // 한도의 뜻: 옆으로는 atan(.7) = 35도, 위로는 atan(.6) = 31도
  assert.ok(Math.atan(.7) * 180 / Math.PI < 36 && Math.atan(.6) * 180 / Math.PI < 32);
});

test("먼 바다 끝은 물속에서만 물빛으로 사라진다 — 물 위 전체 보기는 그대로", () => {
  const post = read("./post.ts");
  assert.match(post, /if\(camPos\.y<seaBox\.z\)\{seaEdge=min\(/);
  // 모래사장이 없는 단계는 오른쪽 끝도 바다다
  assert.match(post, /if\(seaShore<\.5\)seaEdge=min\(seaEdge,\(seaBox\.x\+seaExt\.y-hp\.x\)\/max\(seaExt\.y,\.001\)\);/);
  assert.match(post, /hk=max\(hk,1\.-smoothstep\(0\.,\.45,seaEdge\)\);/);
});

test("해변 보기에서만 얕은 물이 청록으로 비친다 — 다른 보기의 물빛은 그대로 (README 10.135)", () => {
  const post = readFileSync(new URL("./post.ts", import.meta.url), "utf8"), scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8");
  assert.match(post, /min\(seaPath\+seaLook\*seaDep\*3\.2,40\.\)/, "seaLook 0 이면 예전 식 그대로"); assert.match(post, /else if\(seaLook>\.001&&camPos\.y>seaBox\.z/); assert.match(post, /seaLook\.value = mat\.uniforms\.seaShore\.value \* k/, "모래사장이 없는 수조엔 안 든다");
  assert.match(scene, /postNow\.setBeachLook\(beachK\)/);
});

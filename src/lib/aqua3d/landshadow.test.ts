import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { LAND_SHADE_GLSL, landShadeUniforms, makeLandShadow, SHADE_LAYER, SHADE_SUN } from "./landshadow.ts";

const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8"), sand = readFileSync(new URL("./habitat.ts", import.meta.url), "utf8");

/* 해변(2026-12-31) — 동물 그림자는 제 윤곽으로 눕고, 길쭉한 화면에선 모래가 넓게 보인다 */
test("뭍의 그림자 — 그린 뒤 장면 상태를 되돌리고, 발밑 자리가 그림 가운데로 간다", () => {
  const calls: string[] = [], clear = new T.Color(0x123456); let target: unknown = null, alpha = 0.5, layers = 0;
  const renderer = {
    getClearAlpha: () => alpha, getClearColor: (c: T.Color) => c.copy(clear), setClearColor: (c: T.Color, a: number) => { clear.copy(c); alpha = a; },
    getRenderTarget: () => target, setRenderTarget: (t: unknown) => { target = t; }, clear: () => { calls.push("clear"); },
    render: (_s: T.Scene, c: T.Camera) => { calls.push("render"); layers = c.layers.mask; },
  } as unknown as T.WebGLRenderer;
  const s = new T.Scene(), bg = new T.Color(0xff0000), u = landShadeUniforms(), sh = makeLandShadow(renderer), at = new T.Vector3(27, 23.4, -3.3); s.background = bg;
  sh.draw(s, at, 12, u, 1);
  assert.deepEqual(calls, ["clear", "render"]); assert.equal(layers, 1 << SHADE_LAYER, "동물만 그린다");
  assert.equal(s.background, bg); assert.equal(s.overrideMaterial, null); assert.equal(target, null); assert.equal(alpha, 0.5); assert.equal(clear.getHex(), 0x123456);
  const p = at.clone().applyMatrix4(u.mat.value); assert.ok(Math.abs(p.x - 0.5) < 1e-6 && Math.abs(p.y - 0.5) < 1e-6); assert.equal(u.on.value, 1); assert.ok(u.map.value);
  // 해가 닿는 선 위의 두 점은 같은 자리를 본다(몸 위의 점 → 모래에 눕는 그림자)
  const q = at.clone().addScaledVector(SHADE_SUN, 3).applyMatrix4(u.mat.value); assert.ok(Math.abs(q.x - 0.5) < 1e-6 && Math.abs(q.y - 0.5) < 1e-6);
  sh.dispose();
});

test("뭍의 그림자 — 셰이더 ASCII · 뭍에 누가 있을 때만 · 물속 모래는 그대로 · 치울 때 같이 치운다", () => {
  assert.ok(/^[\x00-\x7f]*$/.test(LAND_SHADE_GLSL)); assert.ok(SHADE_SUN.y > 0.5);
  assert.match(sand, /if\(aquaShadeOn>\.01\)diffuseColor\.rgb\*=/); assert.match(sand, /aquaShadeOn\*smoothstep\(-\.15,\.05,hw\)/);
  assert.match(scene, /if\(ashore\)\{landShadow\?\?=makeLandShadow\(renderer\)/); assert.match(scene, /else habitat\.landShade\.on\.value=0;/); assert.match(scene, /landShadow\?\.dispose\(\)/);
});

test("길쭉한 화면의 해변 — 넓은 화면(0.8 이상)은 예전 그대로, 폰 세로(0.63 이하)에서만 다 옮긴다", async () => {
  const m = scene.match(/export const beachTall = \(aspect: number\): number => ([^;]+);/); assert.ok(m);
  const f = new Function("aspect", `return ${m[1]}`) as (a: number) => number;
  assert.equal(f(1.6), 0); assert.equal(f(0.8), 0); assert.equal(f(0.63), 1); assert.equal(f(0.46), 1); assert.ok(f(0.7) > 0 && f(0.7) < 1);
  // 들어설 때 한 번만 동물 쪽에 선다 — 그 뒤 자리는 사용자가 끄는 대로
  assert.equal(scene.split("beachMeet(").length - 1, 1); assert.match(scene, /if\(enter\)\{beachMeet\(home\);pan=clamp\(pan,-panReach,panRight\);\}/);
});

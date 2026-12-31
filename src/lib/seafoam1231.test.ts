// 물거품 · 빛 그물 · 빠른 물길(2026-12-31, README 10.140) — 바다의 거품이 모두 한 장의 무늬에서 나온다. 늘 켜져 있으니 읽는 횟수와 2시간 이음매를 잠근다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const bake = src("./voyage3d/bake.ts"), ocean = src("./voyage3d/ocean.ts"), fx = src("./voyage3d/fx.ts"), life = src("./voyage3d/life.ts"), scene = src("./voyage3d/scene.ts");

test("거품 무늬 한 장을 바다 · 배 물길 · 빠른 물길이 나눠 쓴다 — 새 그림을 더 받지 않는다", () => {
  assert.match(bake, /export function lightNetTile\(/);
  assert.equal(scene.match(/lightNetTile\(baker/g)?.length, 1, "한 번만 굽는다");
  assert.match(scene, /new Wake\(foam\.texture, lightNet\.texture\)/); assert.match(scene, /new SeaLife\(spray, lightNet\.texture, low,/); assert.match(scene, /lightNet\.dispose\(\)/);
});

test("빛 그물은 무늬를 두 번만 읽고, 흐르는 빠르기는 모두 이음매를 지킨다", () => {
  const net = ocean.slice(ocean.indexOf("float lightNet("), ocean.indexOf(")).g)); }", ocean.indexOf("float lightNet(")));
  assert.equal(net.match(/texture2D\(/g)?.length, 2); assert.doesNotMatch(net, /uTime\*\.\d|uTime\*\d/);
  const lane = life.slice(life.indexOf("uniform sampler2D uNet"), life.indexOf("gl_FragColor", life.indexOf("uniform sampler2D uNet")));
  assert.equal(lane.match(/glslRate\(/g)?.length, 3, "결 둘 · 가장자리 하나"); assert.equal(lane.match(/texture2D\(/g)?.length, 2);
  const at = fx.indexOf("uniform sampler2D uRipple,uNet"), wake = fx.slice(at, fx.indexOf("gl_FragColor", at)); assert.ok(at > 0); assert.equal(wake.match(/texture2D\(/g)?.length, 3, "예전과 같은 세 번");
});

test("빠른 물길은 흐르는 쪽이 읽힌다 — 화살 모양으로 짙어지는 거품이 앞으로 간다", () => {
  assert.match(life, /fract\(\(vA\.y\+x\*13\.\)\/26\.-uT\*\.62\)/);
});

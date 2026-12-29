import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { BOSSES } from "../fishingworld.ts";
import { BOSS_LOOK_KEYS, bossLookOf } from "./bosslook.ts";
import { CROWN_MAX, CROWN_MIN, CROWN_RANGE, crownSeatOf, surfacePoints } from "./crownseat.ts";
import { prepareFishSource } from "./glb.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) };
const open = (name: string) => {
  const b = readFileSync(`public/aqua/models/boss/${name}.glb`);
  return new Promise<T.Group>((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "", (g) => res(g.scene), rej));
};

// 왕관이 몸보다 넓고(지름 = 몸길이의 40%) 등 한가운데 지느러미 끝에 떠 있었다 → 머리 뒤 겉면에 그 폭만큼
test("주인 모델마다 왕관이 몸보다 좁고 머리 쪽 겉면에 앉는다", async () => {
  for (const k of BOSS_LOOK_KEYS) {
    const boss = BOSSES.find((b) => b.key === k)!, model = bossLookOf(boss.name, boss.species)!.model!;
    const scene = await open(model); prepareFishSource(scene, "");
    const p = surfacePoints(scene), box = new T.Box3().setFromArray(p), size = box.getSize(new T.Vector3());
    const seat = crownSeatOf(p, ...(CROWN_RANGE[boss.family] ?? []));
    assert.ok(seat, model);
    assert.ok(seat.r >= CROWN_MIN * size.x - 1e-6 && seat.r <= CROWN_MAX * size.x + 1e-6, `${model} 반지름 ${seat.r}`);
    assert.ok(seat.r * 2 < size.z, `${model} 왕관 지름 ${(seat.r * 2).toFixed(2)} < 몸 폭 ${size.z.toFixed(2)}`);
    // 놓인 자리 둘레에 실제 겉면이 있다(허공에 뜨지 않는다)
    let near = Infinity;
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - seat.x) < size.x * .04) near = Math.min(near, Math.hypot(p[i + 1] - seat.y, Math.max(0, Math.abs(p[i + 2] - seat.z) - seat.r)));
    assert.ok(near < size.x * .02, `${model} 겉면까지 ${near.toFixed(3)}`);
    const at = (seat.x - box.min.x) / size.x;
    if (!CROWN_RANGE[boss.family]) assert.ok(at > .7, `${model} 머리 쪽 ${at.toFixed(2)}`);
    assert.ok(Math.abs(seat.tilt) <= .45);
  }
});

test("점이 모자라면 자리를 지어내지 않는다", () => {
  assert.equal(crownSeatOf([]), null);
  assert.equal(crownSeatOf([0, 0, 0, 1, 0, 0]), null);
});

// 산호 여왕 — 앞쪽 산호가 목 위까지 뻗어, 범위가 목부터면 왕관이 산호 끝에 걸려 떴다(2026-12-29)
test("거북 왕관은 목 위로 뻗은 등 산호가 아니라 머리에 앉는다", () => {
  const p: number[] = [], ring = (x: number, r: number, y = 0) => { for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; p.push(x, y + Math.sin(a) * r, Math.cos(a) * r); } };
  for (let i = 0; i <= 100; i++) { const t = i / 100; ring(t, t < .78 ? .25 * Math.sin(Math.PI * Math.min(1, t / .8)) + .02 : .06, t < .78 ? 0 : -.05); if (t > .7 && t < .825) ring(t, .1, .2); }
  const seat = crownSeatOf(p, ...CROWN_RANGE.sea_turtle)!;
  assert.ok(seat && seat.x > .86, `머리 쪽 ${seat?.x}`);
  assert.ok(seat.y < .05, `머리 겉면 높이 ${seat?.y}`);
});

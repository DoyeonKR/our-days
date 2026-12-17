/* 바다 여행의 표면 사진과 소품 모델 — 굽는 스크립트가 만든 파일끼리 짝이 맞는지 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { LAYERS, PHOTO } from "./voyage3d/photolayers.ts";
import { PROPS } from "./voyage3d/propdata.ts";
import { prop } from "./voyage3d/props.ts";

/** webp 머리에서 크기 읽기 — 그림 도구(sharp)는 package.json 에 없어 시험이 기대지 않는다 */
function size(f: string) { const b = readFileSync(f), k = b.toString("latin1", 12, 16); if (k === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; if (k === "VP8L") { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1]; } return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; }
const FILES = ["surface-color", "surface-relief"].map((f) => `public/assets/voyage/${f}.webp`);

test("표면 사진 두 장이 칸 표와 같은 크기이고 합쳐서 1.2MB 를 넘지 않는다", () => {
  let sum = 0;
  for (const f of FILES) { assert.ok(existsSync(f), f); sum += statSync(f).size; assert.deepEqual(size(f), [PHOTO.cols * PHOTO.size, PHOTO.rows * PHOTO.size]); }
  assert.ok(sum < 1.2e6, `${sum} 바이트`); assert.ok(LAYERS.length <= PHOTO.cols * PHOTO.rows);
  for (const l of LAYERS) for (const v of l.mean) assert.ok(v > 0.005 && v <= 1, `${l.key} 평균색 ${v} — 나누는 값이라 0 이면 하얗게 터진다`);
});

test("사진을 못 받아도 그린 결로 돌아간다 — 받기는 실패를 던지지 않고 주소는 asset() 을 거친다", () => {
  const s = readFileSync("src/lib/voyage3d/photo.ts", "utf8");
  assert.match(s, /Promise\.allSettled/); assert.match(s, /asset\(`\/assets\/voyage\//);
  for (const m of s.matchAll(/glsl \*\/`([\s\S]*?)`;/g)) assert.ok(!/[^\x00-\x7f]/.test(m[1]), "셰이더 글은 ASCII 만");
});

test("소품 모델 — 면이 없는 점을 가리키지 않고 법선 · 색이 점마다 있다, 바위는 섬이 빛깔을 정하게 무채색", () => {
  for (const key of Object.keys(PROPS) as (keyof typeof PROPS)[]) {
    const g = prop(key), n = g.attributes.position.count, i = g.index!; let top = 0; for (let k = 0; k < i.count; k++) top = Math.max(top, i.getX(k));
    assert.ok(top < n, key); assert.equal(g.attributes.normal.count, n); assert.equal(g.attributes.color.count, n); assert.ok(i.count / 3 <= 1000, `${key} ${i.count / 3}면 — 폰에는 많다`);
  }
  const c = prop("boulder").attributes.color; for (let k = 0; k < c.count; k++) assert.ok(c.getX(k) === c.getY(k) && c.getY(k) === c.getZ(k));
});

test("받아 온 재료의 출처가 적혀 있다", () => {
  const s = readFileSync("public/licenses/polyhaven.txt", "utf8"), from = readFileSync("scripts/voyage-photos.mjs", "utf8") + readFileSync("scripts/voyage-props.mjs", "utf8");
  const ids = [...s.matchAll(/polyhaven\.com\/a\/(\w+)/g)].map((m) => m[1]); assert.equal(ids.length, 13); assert.match(s, /CC0/); for (const id of ids) assert.ok(from.includes(id), id);
});

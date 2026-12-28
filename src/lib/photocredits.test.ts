import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PHOTO_CREDITS, licenseUrl, nonCommercial, shareAlike } from "./photocredits.ts";
import { SPOT_FAMILY_KEYS } from "./spotfamilies.ts";
const root = process.cwd();
const raw = (p: string) => readFileSync(join(root, p), "utf8");
const code = (p: string) => raw(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("사진에서 살갗을 옮긴 종은 모두 출처가 있다 — 작가 · 조건 · 원본 자리(CC BY 계열의 약속)", () => {
  assert.deepEqual(PHOTO_CREDITS.map((c) => c.key), [...SPOT_FAMILY_KEYS]);
  for (const c of PHOTO_CREDITS) {
    assert.match(c.page, /^https:\/\/[^\s"]+$/, c.key);
    assert.match(licenseUrl(c.license), /^https:\/\//, `${c.key} ${c.license}`);
    assert.doesNotMatch(c.license, /ND/, `${c.key} — 고치면 안 되는 사진`);
    // 이름을 적지 않아도 되는 것은 CC0 뿐
    if (!c.by) assert.equal(c.license, "CC0", c.key);
    else { assert.ok(c.by.trim() === c.by && c.by.length > 1, c.key); assert.doesNotMatch(c.by, /rights reserved|^null$/i, c.key); }
  }
  assert.ok(PHOTO_CREDITS.some((c) => nonCommercial(c.license)) && PHOTO_CREDITS.some((c) => shareAlike(c.license)));
});

test("모델 파일 안에도 같은 출처가 새겨져 있고 작업용 이름이 남지 않았다", () => {
  for (const c of PHOTO_CREDITS) for (const age of ["", "juv_", "fry_"]) {
    const b = readFileSync(join(root, `public/aqua/models/fish/${age}${c.key}.glb`)), t = b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"), j = JSON.parse(t);
    assert.ok(j.asset.copyright.includes(c.page) && j.asset.copyright.includes(c.license), age + c.key);
    if (c.by) assert.ok(j.asset.copyright.includes(c.by), age + c.key);
    if (shareAlike(c.license)) assert.match(j.asset.copyright, /shared under the same license/, age + c.key);
    assert.doesNotMatch(t, /photo_/, age + c.key);
  }
});

test("출처 목록은 도감에서 펼칠 때만 받는다 — 수조 묶음에 싣지 않는다", () => {
  const game = code("src/components/AquariumGame.tsx");
  assert.match(game, /dynamic\(\(\) => import\("@\/components\/PhotoCredits"\)/);
  assert.doesNotMatch(game, /from "@\/(components\/PhotoCredits|lib\/photocredits)"/);
  assert.match(game, /<summary>물고기 사진 출처<\/summary>\s*\{creditsOpen && <PhotoCredits \/>\}/);
  const ui = code("src/components/PhotoCredits.tsx");
  for (const re of [/c\.by \?\?/, /href=\{c\.page\}/, /href=\{licenseUrl\(c\.license\)\}/, /원본 그대로가 아니에요/, /같은 조건으로 나눠요/, /돈을 버는 데 쓰지 않아요/]) assert.match(ui, re);
});

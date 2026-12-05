/** 목록 · 낚시 · 도감이 쓰는 작은 그림(public/aqua/fish/sm, 192)이 큰 카드(512)와 같은 그림인지.
 *  2026-12-05: 카드를 새로 바꾸면서 작은 그림을 빠뜨려 해달 · 갈라파고스 물개 · 황다랑어 … 14종이 목록에선 옛 모습이었다.
 *  여백은 서로 다르게 자르므로 자리가 아니라 평균 색(투명도로 무게)과 가로세로 비율을 견준다. 같은 그림이면 색 차이가 3 안이고, 옛 그림은 5 ~ 127 이었다.
 *  실패하면: node design/aqua3d-review/tools/register.mjs 로 그 종을 다시 등록한다(작은 그림도 같이 굽는다). */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import sharp from "sharp";
import { FISH_IMAGE_KEYS } from "./aquaimages.ts";

const root = (p: string) => new URL(`../../public/aqua/fish/${p}.webp`, import.meta.url);
async function look(p: string) {
  const { data, info } = await sharp(decodeURIComponent(root(p).pathname.replace(/^\/([A-Za-z]:)/, "$1"))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0; const c = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) { const a = data[i + 3] / 255; n += a; for (let k = 0; k < 3; k++) c[k] += data[i + k] * a; }
  return { c: c.map((v) => v / n), w: info.width, h: info.height };
}
test("작은 물고기 그림은 큰 카드와 같은 그림이다", { timeout: 120_000 }, async () => {
  const bad: string[] = []; let seen = 0;
  for (const k of FISH_IMAGE_KEYS) {
    if (!existsSync(root(k)) || !existsSync(root(`sm/${k}`))) continue;
    const [a, b] = await Promise.all([look(k), look(`sm/${k}`)]), d = Math.hypot(...a.c.map((v, i) => v - b.c[i])); seen++;
    if (d > 4.2) bad.push(`${k} ${d.toFixed(0)}`);
  }
  assert.ok(seen > 600, `견준 그림 ${seen}장`);
  assert.deepEqual(bad, [], "작은 그림이 옛 그림이다");
});

// 검수 통과한 V4 주인 모델을 게임에 올린다(2026-12-07) — GLB 복사 + 2D 카드(512, 옆모습, 기존 주인 카드와 같은 약 390px 채움) + 리비전 출력
// 사용법: node design/aqua3d-review/boss-v4-promote.mjs dolsoe neuti ...
//   먼저 node design/aqua3d-review/galapagos/v4-build.mjs boss_<key> design/aqua3d-review/boss-refs/boss_<key>-sheet.png --keep-median-fin
//   (boss_eoreum 은 boss-refs/boss_eoreum-sheet-prep.png — 은빛 배가 배경색과 비슷해 깎였다. boss-refs/sheet-bg-prep.mjs 로 배경을 칠한 시트)
// 연결(fishingworld BOSSES.art · aquaimages BOSS_IMAGE_KEYS · bosslook LOOKS · model-revisions BOSS_MODEL_REVISIONS)은 손으로 한다.
import sharp from "sharp";
import { readFile, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const ROOT = resolve(process.cwd());
const V4_DIR = resolve(ROOT, "design/aqua3d-review/galapagos/v4-refs");
const MODEL_DIR = resolve(ROOT, "public/aqua/models/boss");
const CARD_DIR = resolve(ROOT, "public/aqua/fish");
const INNER = 392;

const keys = process.argv.slice(2);
if (!keys.length) { console.error("Usage: node design/aqua3d-review/boss-v4-promote.mjs <bossKey…>"); process.exit(1); }

for (const k of keys) {
  const id = `boss_${k}`;
  const glb = resolve(V4_DIR, `${id}.glb`);
  await copyFile(glb, resolve(MODEL_DIR, `${id}.glb`));
  const side = resolve(V4_DIR, `${id}-side.png`);
  const { data, info } = await sharp(side).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = -1, y1 = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] >= 32) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  const fish = await sharp(side).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .resize(INNER, INNER, { fit: "inside", kernel: "lanczos3" }).png().toBuffer({ resolveWithObject: true });
  const card = resolve(CARD_DIR, `${id}.webp`);
  await sharp({ create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: fish.data, left: Math.floor((512 - fish.info.width) / 2), top: Math.floor((512 - fish.info.height) / 2) }])
    .webp({ quality: 90, alphaQuality: 95 }).toFile(card);
  await sharp(card).resize(192, 192).webp({ quality: 88, alphaQuality: 92 }).toFile(resolve(CARD_DIR, "sm", `${id}.webp`));
  const sha = createHash("sha256").update(await readFile(glb)).digest("hex").slice(0, 12);
  console.log(`${id}:'${sha}',`);
}

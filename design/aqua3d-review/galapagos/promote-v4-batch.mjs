// 검수 통과한 V4 갈라파고스 모델을 성체/치어/어린 것 GLB + 2D 카드 WebP + 메타데이터에 일괄 반영
// 사용법: node design/aqua3d-review/galapagos/promote-v4-batch.mjs <key1> <key2> ...
import sharp from "sharp";
import { readFile, writeFile, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { GALAPAGOS_ART } from "./galapagos-prompts.mjs";

const ROOT = resolve(process.cwd());
const V4_DIR = resolve(ROOT, "design/aqua3d-review/galapagos/v4-refs");
const MODEL_DIR = resolve(ROOT, "public/aqua/models/fish");
const CARD_DIR = resolve(ROOT, "public/aqua/fish");

const keys = process.argv.slice(2).filter((k) => !k.startsWith("--"));
if (!keys.length) {
  console.error("Usage: node design/aqua3d-review/galapagos/promote-v4-batch.mjs <key1> <key2> ...");
  process.exit(1);
}

// 북극곰 · 바다이구아나 GLB 는 polarbear/bear-build.mjs · marineiguana/iguana-build.mjs 가 짓는다(2026-12-03) - 여기로 올리면 네 발로 서는 몸이 덮인다
if (keys.some((k) => /(polar_bear|marine_iguana)$/.test(k))) throw new Error("네 발로 서는 동물은 전용 빌더 + tools/register.mjs 로 올린다(design/ANIMAL-3D-GUIDE.md)");

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

let validator = null;
try {
  const req = createRequire("/tmp/our-days-glb-validator/package.json");
  validator = req("gltf-validator");
} catch {
  // Optional Khronos validator
}

async function makeCardWebp(srcPngPath, outWebpPath, stage) {
  const raw = await sharp(srcPngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = raw.info;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (raw.data[(y * w + x) * 4 + 3] >= 32) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const maxInner = stage === "fry" ? 390 : stage === "juv" ? 430 : 464;
  let pipe = sharp(srcPngPath)
    .extract({ left: x0, top: y0, width: cw, height: ch })
    .resize(maxInner, maxInner, { fit: "inside", kernel: "lanczos3" });
  if (stage === "fry") {
    pipe = pipe.modulate({ brightness: 1.07, saturation: 0.88 });
  } else if (stage === "juv") {
    pipe = pipe.modulate({ brightness: 1.03, saturation: 0.95 });
  }
  const resized = await pipe.png().toBuffer({ resolveWithObject: true });
  const padL = Math.floor((512 - resized.info.width) / 2);
  const padT = Math.floor((512 - resized.info.height) / 2);
  await sharp({
    create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: resized.data, left: padL, top: padT }])
    .webp({ quality: 90, alphaQuality: 95 })
    .toFile(outWebpPath);
}

const modelsPath = resolve(ROOT, "design/aqua3d-review/models.json");
const modelsJson = JSON.parse(await readFile(modelsPath, "utf8"));
const approvalsPath = resolve(ROOT, "src/lib/aqua3d/style-approvals.json");
const approvalsJson = JSON.parse(await readFile(approvalsPath, "utf8"));
const facesPath = resolve(ROOT, "src/lib/aqua3d/face-profiles.json");
const facesJson = JSON.parse(await readFile(facesPath, "utf8"));
const revPath = resolve(ROOT, "src/lib/aqua3d/model-revisions.ts");
let revSrc = await readFile(revPath, "utf8");

for (const baseKey of keys) {
  const srcGlb = resolve(V4_DIR, `${baseKey}.glb`);
  const viewMode = GALAPAGOS_ART[baseKey]?.[3];
  const srcCardPng = resolve(V4_DIR, `${baseKey}-${viewMode === "dorsal" || viewMode === "top" ? "top" : "side"}.png`);
  const glbBuf = await readFile(srcGlb);
  const glbSha = sha256(glbBuf);
  const glbSha12 = glbSha.slice(0, 12);

  let valReport = { errors: 0, warnings: 0, infos: 0 };
  let triangles = null;
  if (validator) {
    const rep = await validator.validateBytes(new Uint8Array(glbBuf));
    valReport = {
      errors: rep.issues.numErrors,
      warnings: rep.issues.numWarnings,
      infos: rep.issues.numInfos,
    };
    triangles = rep.info?.totalTriangleCount ?? null;
    if (valReport.errors > 0) {
      throw new Error(`${baseKey}.glb failed Khronos validation: ${JSON.stringify(rep.issues.messages)}`);
    }
  }

  for (const stage of ["adult", "juv", "fry"]) {
    const key = stage === "adult" ? baseKey : `${stage}_${baseKey}`;
    const dstGlb = resolve(MODEL_DIR, `${key}.glb`);
    const dstCard = resolve(CARD_DIR, `${key}.webp`);
    const dstSm = resolve(CARD_DIR, "sm", `${key}.webp`);
    await copyFile(srcGlb, dstGlb);
    await makeCardWebp(srcCardPng, dstCard, stage);
    await sharp(dstCard).resize(192, 192).webp({ quality: 88, alphaQuality: 92 }).toFile(dstSm);
    const cardSha = sha256(await readFile(dstCard));

    // 1. models.json
    const entry = modelsJson.models?.[key] ?? modelsJson[key];
    if (entry) {
      entry.bytes = glbBuf.length;
      entry.sha256 = glbSha;
      entry.sourceSHA256 = cardSha;
      if (triangles != null) entry.triangles = triangles;
      entry.validation = valReport;
    }

    // 2. model-revisions.ts
    const re = new RegExp(`((?<![A-Za-z0-9_])["']?${key}["']?\\s*:\\s*["'])[0-9a-f]{12}(["'])`);
    if (re.test(revSrc)) {
      revSrc = revSrc.replace(re, `$1${glbSha12}$2`);
    } else {
      console.warn(`[warn] ${key} not found in model-revisions.ts`);
    }

    // 3. style-approvals.json
    if (approvalsJson.forms?.[key]) {
      approvalsJson.forms[key].sourceHash = cardSha;
      approvalsJson.forms[key].sheet = `design/aqua3d-review/galapagos/v4-refs/${baseKey}-inspect.webp`;
    } else if (approvalsJson.entries?.[key]) {
      approvalsJson.entries[key].sourceHash = cardSha;
    } else if (approvalsJson[key] && typeof approvalsJson[key] === "object") {
      approvalsJson[key].sourceHash = cardSha;
    }

    // 4. face-profiles.json
    if (facesJson.profiles?.[key]) {
      facesJson.profiles[key].sourceHash = cardSha;
    } else if (facesJson[key] && typeof facesJson[key] === "object") {
      facesJson[key].sourceHash = cardSha;
    }
  }
  console.log(`[promoted] ${baseKey} (+juv, +fry): ${triangles ?? "?"} tris, ${glbBuf.length}B, sha=${glbSha12}`);
}

await writeFile(modelsPath, JSON.stringify(modelsJson, null, 2) + "\n");
await writeFile(approvalsPath, JSON.stringify(approvalsJson, null, 2) + "\n");
await writeFile(facesPath, JSON.stringify(facesJson) + "\n");
await writeFile(revPath, revSrc);
console.log(`\nDone promoting ${keys.length} species (${keys.length * 3} forms).`);

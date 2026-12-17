/* 바다 여행의 소품 모델 — Poly Haven(CC0) 원본을 폰용으로 깎아 글자로 굽는다(따로 받는 파일 없음, 게임 조각 안에 실린다).
   쓰기: node scripts/voyage-props.mjs <원본 폴더>
   나오는 것: src/lib/voyage3d/propdata.ts — 점(Int16 × 3) · 법선(Int8 × 3) · 색(Uint8 × 3) · 면(Uint16). 그림은 안 싣는다 — 색은 꼭짓점에, 결은 photo.ts 의 표면 사진이 입힌다. */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { MeshoptSimplifier as S } from "three/examples/jsm/libs/meshopt_simplifier.module.js";

const SRC = process.argv[2]; if (!SRC) { console.error("원본 폴더를 적어 주세요"); process.exit(1); }
const LIST = [["boulder", "boulder_01", 420, "boulder_01_diff_1k"], ["drum", "Barrel_01", 560, "Barrel_01_explosive_diff_1k"], ["jacket", "life_jacket", 900, "life_jacket_diff_1k"]];
await S.ready; const out = [];
for (const [key, id, tris, tex] of LIST) {
  const dir = path.join(SRC, id), g = JSON.parse(fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith(".gltf"))), "utf8")), bin = fs.readFileSync(path.join(dir, g.buffers[0].uri)), pr = g.meshes[0].primitives[0];
  const read = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Float64Array(a.count * n), w = { 5126: 4, 5125: 4, 5123: 2 }[a.componentType], st = v.byteStride ?? w * n; for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const at = o + k * st + c * w; out[k * n + c] = a.componentType === 5126 ? bin.readFloatLE(at) : a.componentType === 5125 ? bin.readUInt32LE(at) : bin.readUInt16LE(at); } return out; };
  const pos = read(pr.attributes.POSITION), nor = read(pr.attributes.NORMAL), uv = read(pr.attributes.TEXCOORD_0), idx = read(pr.indices);
  const T = 128, px = await sharp(path.join(dir, "textures", `${tex}.jpg`)).resize(T, T, { kernel: "lanczos3" }).removeAlpha().raw().toBuffer();
  const map = new Map(), P = [], A = []; const ni = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) { const v = idx[i], k = [0, 1, 2].map((c) => Math.round(pos[v * 3 + c] * 2e4)).join() + "|" + [0, 1, 2].map((c) => Math.round(nor[v * 3 + c] * 6)).join(); let j = map.get(k); if (j === undefined) { map.set(k, j = P.length / 3); P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); const x = Math.min(T - 1, Math.floor((uv[v * 2] % 1 + 1) % 1 * T)), y = Math.min(T - 1, Math.floor((uv[v * 2 + 1] % 1 + 1) % 1 * T)), o = (y * T + x) * 3; A.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2], px[o] / 255, px[o + 1] / 255, px[o + 2] / 255); } ni[i] = j; }
  const fp = new Float32Array(P), fa = new Float32Array(A), [ri, err] = S.simplifyWithAttributes(ni, fp, 3, fa, 6, key === "boulder" ? [.15, .15, .15, 0, 0, 0] : [.3, .3, .3, .6, .6, .6], null, tris * 3, 1, []);
  const used = new Map(), order = []; const fi = Array.from(ri, (v) => { let j = used.get(v); if (j === undefined) { used.set(v, j = order.length); order.push(v); } return j; });
  let big = 0; for (const v of P) big = Math.max(big, Math.abs(v)); const b = (a) => Buffer.from(a.buffer).toString("base64");
  const p16 = Int16Array.from(order.flatMap((v) => [0, 1, 2].map((c) => Math.round(P[v * 3 + c] / big * 32767)))), n8 = Int8Array.from(order.flatMap((v) => { const n = [0, 1, 2].map((c) => A[v * 6 + c]), l = Math.hypot(...n); return n.map((x) => Math.round(x / l * 127)); })), c8 = Uint8Array.from(order.flatMap((v) => [3, 4, 5].map((c) => Math.round(A[v * 6 + c] * 255)))), i16 = Uint16Array.from(fi);
  out.push(`  ${key}: { big: ${big.toFixed(5)}, p: "${b(p16)}", n: "${b(n8)}", c: "${b(c8)}", i: "${b(i16)}" },`); console.log(key, idx.length / 3, "->", fi.length / 3, "면", order.length, "점, 어긋남", err.toFixed(4), (out.at(-1).length / 1024).toFixed(1), "KB");
}
fs.writeFileSync("src/lib/voyage3d/propdata.ts", `/* scripts/voyage-props.mjs 가 굽는다 — 손으로 고치지 않는다. Poly Haven(CC0)의 boulder_01 · Barrel_01 · life_jacket */\nexport const PROPS = {\n${out.join("\n")}\n} as const;\n`);

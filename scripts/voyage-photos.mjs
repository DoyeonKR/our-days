/* 바다 여행의 표면 사진 — Poly Haven(CC0) 원본 10장을 폰용 두 장으로 굽는다.
   쓰기: node scripts/voyage-photos.mjs <원본 폴더>   (원본은 레포에 넣지 않는다 — public/licenses/polyhaven.txt 의 이름으로 다시 받는다)
   나오는 것: public/assets/voyage/surface-color.webp(색 × 틈새 그늘) · surface-relief.webp(R · G 기울기, B 거칠기) · src/lib/voyage3d/photolayers.ts(칸마다 평균색)
   4 × 3 칸, 한 칸 512. 순서는 LAYERS 그대로다. */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SRC = process.argv[2], N = 512, COLS = 4, ROWS = 3;
if (!SRC) { console.error("원본 폴더를 적어 주세요"); process.exit(1); }
const LAYERS = [["cliff", "cliff_side"], ["moss", "coast_sand_rocks_02"], ["sand", "coast_sand_01"], ["grass", "aerial_grass_rock"], ["wood", "brown_planks_03"], ["tile", "clay_roof_tiles"], ["plaster", "blue_plaster_weathered"], ["shingle", "grey_roof_01"], ["paint", "green_metal_rust"], ["denim", "denim_fabric"]];
const raw = async (id, map, size) => { const i = sharp(path.join(SRC, id, `${map}.jpg`)).removeAlpha().toColourspace("srgb"); if (size) i.resize(size, size, { kernel: "lanczos3" }); const { data, info } = await i.raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height, c: info.channels }; };
const at = (m, x, y, k) => m.d[(((y % m.h) + m.h) % m.h * m.w + ((x % m.w) + m.w) % m.w) * m.c + Math.min(k, m.c - 1)];
/** 세로 널 여러 장에서 틈을 뺀 속살만 이어 붙인다 — 조각마다 널 하나라, 틈이 있으면 통나무에 줄이 간다. 결은 가로(x)로 눕힌다 */
async function wood(id) {
  const c = await raw(id, "Diffuse"), lum = new Float64Array(c.w); for (let x = 0; x < c.w; x++) { let s = 0; for (let y = 0; y < c.h; y++) s += at(c, x, y, 0) + at(c, x, y, 1) + at(c, x, y, 2); lum[x] = s / c.h / 3; }
  const mean = lum.reduce((a, b) => a + b) / c.w, gap = []; for (let x = 0; x < c.w; x++) if (lum[x] < mean * 0.72 && (!gap.length || x - gap.at(-1) > 24)) gap.push(x);
  const runs = gap.slice(0, -1).map((g, i) => [g + 9, gap[i + 1] - 9]).filter(([a, b]) => b - a > 60), B = 18, cols = []; console.log("wood 널", runs.length, runs.map(([a, b]) => b - a).join(" "));
  for (const [a, b] of runs) for (let x = a; x < b; x++) { const prev = cols.length, into = x - a; if (into < B && prev >= B && a !== runs[0][0]) { cols[prev - B + into].push([x, (into + 0.5) / B]); } else cols.push([[x, 1]]); }
  const W = cols.length - B, px = new Uint8Array(W * c.h * 3), sum = runs.map(([a, b]) => { let s = 0; for (let x = a; x < b; x++) s += lum[x]; return s / (b - a); }), lv = (x) => mean / sum[runs.findIndex(([a, b]) => x >= a && x < b)] * 0.75 + 0.25;
  const val = (col, y, k) => { let v = at(c, col[0][0], y, k) * lv(col[0][0]); for (const [x, t] of col.slice(1)) v = v * (1 - t) + at(c, x, y, k) * lv(x) * t; return v; };
  for (let i = 0; i < W; i++) for (let y = 0; y < c.h; y++) for (let k = 0; k < 3; k++) { let v = val(cols[i], y, k); if (i < B) { const t = (i + 0.5) / B; v = val(cols[W + i], y, k) * (1 - t) + v * t; } px[(y * W + i) * 3 + k] = Math.max(0, Math.min(255, v)); }
  const { data } = await sharp(px, { raw: { width: W, height: c.h, channels: 3 } }).rotate(90).resize(N, N, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true }); return { d: data, w: N, h: N, c: 3 };
}
/** 박음선이 없는 자리만 떼어 가장자리를 겹쳐 잇는다 */
function patch(m, x0, y0, size, band) { const out = new Uint8Array(size * size * 3), px = (x, y, k) => at(m, x0 + x, y0 + y, k), mixX = (x, y, k) => (x < band ? px(x + size, y, k) * (1 - x / band) + px(x, y, k) * (x / band) : px(x, y, k)); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let k = 0; k < 3; k++) out[(y * size + x) * 3 + k] = y < band ? mixX(x, y + size, k) * (1 - y / band) + mixX(x, y, k) * (y / band) : mixX(x, y, k); return { d: out, w: size, h: size, c: 3 }; }
const fit = async (m) => { const { data } = await sharp(m.d, { raw: { width: m.w, height: m.h, channels: 3 } }).resize(N, N, { kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true }); return { d: data, w: N, h: N, c: 3 }; };
/** 큰 얼룩 걷기 — 사진에 든 넓은 명암은 이어 붙이면 바둑판으로 보인다. 둘레 평균(sigma 픽셀)으로 나눈다. amount 1 이면 전부 */
const FLAT = { cliff: [70, 0.65], sand: [80, 0.6], moss: [90, 0.35], grass: [110, 0.45], wood: [90, 0.5], plaster: [70, 0.6], shingle: [60, 0.85], tile: [60, 0.5], denim: [14, 0.97] };
async function flatten(m, [sigma, amount]) {
  const big = await sharp(m.d, { raw: { width: N, height: N, channels: 3 } }).extend({ top: N, bottom: N, left: N, right: N, extendWith: "repeat" }).raw().toBuffer(), blur = await sharp(big, { raw: { width: N * 3, height: N * 3, channels: 3 } }).blur(sigma).raw().toBuffer(), mean = [0, 0, 0], out = new Uint8Array(N * N * 3);
  for (let i = 0; i < N * N * 3; i++) mean[i % 3] += m.d[i] / N / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 3; k++) { const i = (y * N + x) * 3 + k, b = blur[((y + N) * N * 3 + x + N) * 3 + k]; out[i] = Math.max(0, Math.min(255, Math.round(m.d[i] * (mean[k] / Math.max(6, b)) ** amount))); }
  return { d: out, w: N, h: N, c: 3 };
}
const color = Buffer.alloc(N * COLS * N * ROWS * 3, 128), relief = Buffer.alloc(N * COLS * N * ROWS * 3, 128), means = {};
for (const [i, [key, id]] of LAYERS.entries()) {
  let c, n, a;
  if (key === "wood") c = await wood(id);
  else if (key === "denim") { const cut = (m) => fit(patch(m, 470, 60, 410, 60)); c = await cut(await raw(id, "Diffuse")); n = await cut(await raw(id, "nor_gl")); a = await cut(await raw(id, "arm")); }
  else [c, n, a] = await Promise.all([raw(id, "Diffuse", N), raw(id, "nor_gl", N), raw(id, "arm", N)]);
  if (FLAT[key]) c = await flatten(c, FLAT[key]);
  const s = [0, 0, 0], ox = (i % COLS) * N, oy = Math.floor(i / COLS) * N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = ((oy + y) * N * COLS + ox + x) * 3, ao = a ? 0.35 + 0.65 * at(a, x, y, 0) / 255 : 1;
    for (let k = 0; k < 3; k++) { const v = Math.round(at(c, x, y, k) * Math.sqrt(ao)); color[o + k] = v; s[k] += (v / 255) ** 2; }
    if (n) { relief[o] = at(n, x, y, 0); relief[o + 1] = at(n, x, y, 1); } else { const L = (q, r) => at(c, q, r, 1) / 255; relief[o] = Math.max(0, Math.min(255, 128 - (L(x + 1, y) - L(x - 1, y)) * 150)); relief[o + 1] = Math.max(0, Math.min(255, 128 + (L(x, y + 1) - L(x, y - 1)) * 150)); }
    relief[o + 2] = a ? at(a, x, y, 1) : 205; }
  means[key] = s.map((v) => +(v / N / N).toFixed(4));
}
const OUT = "public/assets/voyage"; fs.mkdirSync(OUT, { recursive: true }); const img = { raw: { width: N * COLS, height: N * ROWS, channels: 3 } };
await sharp(color, img).webp({ quality: 80, smartSubsample: true }).toFile(`${OUT}/surface-color.webp`); await sharp(relief, img).webp({ quality: 84, smartSubsample: true }).toFile(`${OUT}/surface-relief.webp`);
fs.writeFileSync("src/lib/voyage3d/photolayers.ts", `/* scripts/voyage-photos.mjs 가 굽는다 — 손으로 고치지 않는다. mean 은 칸의 평균색(제곱 근사 선형) */\nexport const PHOTO = { cols: ${COLS}, rows: ${ROWS}, size: ${N} } as const;\nexport const LAYERS = [\n${LAYERS.map(([k]) => `  { key: "${k}", mean: [${means[k].join(", ")}] },`).join("\n")}\n] as const;\n`);
for (const f of ["surface-color", "surface-relief"]) console.log(f, (fs.statSync(`${OUT}/${f}.webp`).size / 1024).toFixed(0), "KB");

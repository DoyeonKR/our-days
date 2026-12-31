import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { expandGLB, parseGLB } from "../../../design/aqua3d-review/glb-compress.mjs";
import { isArmed } from "../brawl.ts";
import { createFishFace } from "./faces.ts";
import { prepareFishSource } from "./glb.ts";
import { HUNT } from "./hunt.ts";
import { addJaw, cutMouth } from "./mouth.ts";
import { MOUTHS, mouthOf } from "./mouths.ts";

// 입(2026-12-29) [사용자: "이빨과 입을 같은컴포넌트를 돌려쓰는 느낌이야" · "기본 형상이 입을 벌리고 있는 형상으로 모델링이 되어있는거야 … 그 기본 상태에서 또 벌리는 형태야"]
const LINES = JSON.parse(readFileSync("src/lib/aqua3d/mouth-lines.json", "utf8")) as Record<"shut" | "drawn", Record<string, [number, number][]>>;
const SHUT = Object.keys(LINES.shut), file = (key: string) => `public/aqua/models/${key.startsWith("boss_") ? "boss" : "fish"}/${key}.glb`; /* 주인 모델은 boss 폴더(2026-12-31) */
// 턱으로 물지 않는 사냥꾼 — 두족류는 팔로 감싸고, 게는 집게로, 황아귀는 원래 이빨이 드러난 채 산다
const NO_JAW = /octopus|squid|kraken|crab|lobster|goosefish/;

test("무는 사냥꾼 · 싸움꾼마다 자기 입이 있다", () => {
  const none = Object.keys(HUNT).filter((k) => HUNT[k].style !== "wrap" && !NO_JAW.test(k) && !(k in MOUTHS));
  assert.deepEqual(none, []);
});

test("입은 돌려쓰지 않는다 — 같은 모양 · 같은 이빨 · 같은 빛을 쓰는 종이 없고, 무리마다 이빨의 생김새가 다르다", () => {
  const seen = new Map<string, string>(), twins: string[] = [];
  for (const [k, look] of Object.entries(MOUTHS)) { const s = JSON.stringify(look), had = seen.get(s); if (had) twins.push(`${had} = ${k}`); else seen.set(s, k); }
  assert.ok(twins.length <= Object.keys(MOUTHS).length * 0.1, `그대로 같은 입이 너무 많다: ${twins.join(", ")}`);
  const shapes = (k: string) => new Set(mouthOf(k).teeth.map((r) => r.shape));
  assert.ok(shapes("great_white").has("blade") && !shapes("great_white").has("cone"), "상어는 칼날");
  assert.ok(shapes("orca").has("cone") && !shapes("orca").has("blade"), "범고래는 원뿔");
  assert.ok(shapes("polar_bear").has("molar"), "북극곰은 어금니까지");
  assert.ok(shapes("blue_whale").has("baleen") && !shapes("blue_whale").has("cone"), "수염고래는 수염판");
  assert.equal(mouthOf("whale_shark").teeth.filter((r) => r.shape === "blade" || r.shape === "cone").length, 0, "고래상어는 무는 이가 없다");
});

const load = async (key: string) => {
  const b = readFileSync(file(key)), texture = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) };
  await MeshoptDecoder.ready;
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => texture as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "")).scene;
};
const biggest = (root: T.Object3D) => { let body: T.Mesh | null = null, most = 0; root.traverse((o) => { const m = o as T.Mesh, n = m.isMesh ? m.geometry.attributes.position.count : 0; if (n > most) { most = n; body = m; } }); return body! as T.Mesh; };
const triangles = (root: T.Object3D) => { let n = 0; root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); return n; };

// 게임이 하는 순서 그대로 — 불러온 뒤 손질하고 얼굴을 입힌 몸에서 가른다(2026-12-29 어린 실러캔스가 얼굴을 입힌 뒤에만 멈췄다)
test("실제 모델 전부 — 세 나이 모두 입이 갈라지고, 닫으면 원래 형상 · 재질로 돌아온다", async () => {
  const keys = [...Object.keys(MOUTHS), "icefish"].flatMap((f) => [f, `juv_${f}`, `fry_${f}`]).filter((k) => existsSync(file(k))), bad: string[] = [];
  assert.ok(keys.length > 280, `모델 ${keys.length}`);
  for (const key of keys) {
    const family = key.replace(/^(juv|fry)_/, ""), root = await load(key);
    prepareFishSource(root, key); const body = biggest(root); createFishFace(root, family, key);
    if (biggest(root) !== body) bad.push(`${key}: 몸을 잘못 짚는다`);
    const geometry = body.geometry, material = body.material, children = body.parent!.children.length + body.children.length, before = triangles(root);
    try {
      const jaw = addJaw(root, mouthOf(family, false, key));
      if (!jaw.count) bad.push(`${key}: 못 벌린다`);
      jaw.set(1); if (triangles(root) - before > 14_000) bad.push(`${key}: 입이 너무 무겁다 ${triangles(root) - before}`);
      jaw.restore();
      if (body.geometry !== geometry || body.material !== material || body.parent!.children.length + body.children.length !== children) bad.push(`${key}: 원래대로 안 돌아온다`);
    } catch (e) { bad.push(`${key}: ${(e as Error).message}`); }
  }
  assert.deepEqual(bad, []);
});

// 이빨이 성긴 입 — 이빨 사이를 막은 안벽을 턱 밑 수염으로 잘못 알고 내려, 턱을 붙인 순간 건너편이 비쳤다(2026-12-29)
test("아귀 — 턱을 갈라도 안벽이 제자리에 있다", async () => {
  for (const key of ["anglerfish", "juv_anglerfish", "fry_anglerfish"]) {
    const root = await load(key); prepareFishSource(root, key); const src = biggest(root).geometry, cut = cutMouth(src, mouthOf("anglerfish", false, key))!, a = src.attributes.position, b = cut.body.attributes.position; src.computeBoundingBox();
    const L = src.boundingBox!.max.x - src.boundingBox!.min.x; let moved = 0; for (let i = 0; i < a.count; i++) moved = Math.max(moved, Math.abs(a.getY(i) - b.getY(i)) / L);
    assert.ok(moved < 0.004, `${key} 살이 ${(moved * 100).toFixed(1)}% 내려갔다`);
  }
});

type Raw = { json: { images: unknown[]; skins: { joints: number[] }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { count: number }[] }; read: (i: number, n: number) => ArrayLike<number> };
const raw = async (key: string): Promise<Raw> => {
  const { json, bin } = parseGLB(await expandGLB(readFileSync(file(key)))) as { json: never; bin: Buffer }, j = json as { accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[]; bufferViews: { byteOffset?: number; byteLength: number }[] };
  return { json, read: (i, n) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], C = ({ 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array } as const)[a.componentType as 5126]!, o = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new C(bin.buffer.slice(o, o + a.count * n * C.BYTES_PER_ELEMENT) as ArrayBuffer); } };
};

// 이 PC 에 glTF-Validator 가 없어 다시 구운 모습은 models.json 에 '안 돌림'이다 — 게임이 기대는 것만이라도 직접 본다
test("입을 다물려 다시 구운 모습 — 버퍼가 성하고, 다문 선을 따라 건너편이 비치지 않는다", async () => {
  assert.ok(SHUT.length >= 49); const holes: string[] = [];
  for (const key of SHUT) {
    const { json, read } = await raw(key), p = json.meshes[0].primitives[0], n = json.accessors[p.attributes.POSITION].count, P = read(p.attributes.POSITION, 3), N = read(p.attributes.NORMAL, 3), U = read(p.attributes.TEXCOORD_0, 2), J = read(p.attributes.JOINTS_0, 4), W = read(p.attributes.WEIGHTS_0, 4), I = read(p.indices, 1), bones = json.skins[0].joints.length;
    assert.ok(json.images.length >= 1, `${key} 그림`);
    for (const a of Object.values(p.attributes)) assert.equal(json.accessors[a].count, n, `${key} 칸 수`);
    assert.equal(I.length % 3, 0); for (let i = 0; i < I.length; i++) assert.ok(I[i] < n, `${key} 색인`);
    for (const a of [P, N, U]) for (let i = 0; i < a.length; i++) assert.ok(Number.isFinite(a[i]), `${key} 숫자`);
    const full = W instanceof Uint8Array ? 255 : W instanceof Uint16Array ? 65535 : 1;
    for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < 4; c++) { s += W[i * 4 + c] / full; assert.ok(W[i * 4 + c] === 0 || J[i * 4 + c] < bones, `${key} 뼈`); } assert.ok(Math.abs(s - 1) < 0.02, `${key} 무게 ${s}`); }
    let x0 = Infinity, x1 = -Infinity; for (let i = 0; i < n; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); }
    const L = x1 - x0, line = LINES.shut[key], hinge = line[line.length - 1][0], tip = line[0][0], at = (u: number) => { for (let i = 1; i < line.length; i++) if (u <= line[i][0]) { const [a, b] = [line[i - 1], line[i]]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0] || 1); } return line[line.length - 1][1]; };
    const near: number[] = []; for (let t = 0; t < I.length; t += 3) if (Math.max(P[I[t] * 3], P[I[t + 1] * 3], P[I[t + 2] * 3]) > x1 - hinge * L) near.push(t);
    const covered = (x: number, y: number) => near.some((t) => { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], d = (P[b + 1] - P[c + 1]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 1] - P[c + 1]); if (Math.abs(d) < 1e-14) return false; const u = ((P[b + 1] - P[c + 1]) * (x - P[c]) + (P[c] - P[b]) * (y - P[c + 1])) / d, v = ((P[c + 1] - P[a + 1]) * (x - P[c]) + (P[a] - P[c]) * (y - P[c + 1])) / d; return u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6; });
    let hole = 0; for (let i = 0; i <= 24; i++) { const u = tip + (hinge - tip) * (0.2 + 0.7 * i / 24); let run = 0, below = false; for (let k = -16; k <= 16; k++) { if (covered(x1 - u * L, (at(u) + k * 0.0016) * L)) { if (below) hole = Math.max(hole, run); below = true; run = 0; } else run++; } } // 위아래가 다 살로 막힌 틈만 — 윗입술보다 앞으로 나온 아래턱 위는 그냥 바깥이다
    if (hole > 3) holes.push(`${key} ${hole}`);
  }
  assert.deepEqual(holes, []);
});

test("벌린 채 지은 원본은 git 의 그 커밋에서 다시 꺼낼 수 있고, 다문 모습에만 얼굴 프로필을 고쳐 쓴다", () => {
  const tool = readFileSync("design/aqua3d-review/mouths/shut-mouth.mjs", "utf8"), faces = readFileSync("src/lib/aqua3d/faces.ts", "utf8"), spec = JSON.parse(readFileSync("design/aqua3d-review/mouths/shut.json", "utf8"));
  assert.match(tool, /const OPEN = '34241e8a';/); assert.match(tool, /\$\{OPEN\}:public\/aqua\/models\/fish/);
  assert.match(tool, /compressGLB\([^;]*\{keepImages: true\}\)/, "살갗 그림은 바이트 그대로");
  for (const k of Object.keys(spec)) assert.ok(k in LINES.shut, k);
  for (const k of SHUT.filter((x) => !(x in spec))) assert.match(k, /^(juv|fry)_(megamouth|coelacanth)$/, "나머지는 다문 어른에서 만든 어린 것");
  assert.match(faces, /p:FaceProfile=seam\?\{\.\.\.wild,referenceGap:0,restOpen:\.02,teeth:'none'\}:wild;/);
});

test("셰이더 글은 ASCII 만 · 한 마리에 턱은 하나", () => {
  const src = readFileSync("src/lib/aqua3d/mouth.ts", "utf8"), scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8");
  const shader = [...src.matchAll(/`([^`]*(?:gl_FragColor|jawTurn|transformed)[^`]*)`/g)].map((m) => m[1]);
  assert.ok(shader.length >= 2); for (const s of shader) assert.ok(/^[\x00-\x7f]*$/.test(s), s.slice(0, 80));
  assert.match(scene, /for\(const s of pair\)\{dropFeedJaw\(s\);bt\.jaws\.push/);
  assert.equal([...scene.matchAll(/addJaw\(/g)].length, 1, "턱은 jawFor 한 곳에서만 붙인다");
  assert.ok(isArmed("great_white"));
});

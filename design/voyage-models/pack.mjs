/** 사람 GLB 마무리 — Blender 가 내보낸 raw GLB 의 재질을 게임용으로 고치고, 수조와 같은 압축기(design/aqua3d-review/glb-compress.mjs:
 *  meshopt · 양자화 · WebP)로 줄인 뒤, three 의 GLTFLoader 로 다시 열어 본다(node).
 *
 *  쓰기: node design/voyage-models/pack.mjs <out_dir> [name]
 *  읽는 것: <out_dir>/<name>.raw.glb     만드는 것: <name>.glb(배포용) · <name>.expanded.glb(검수 렌더용, 압축만 푼 것) · <name>.pack.json
 *
 *  알파: 머리카락은 MASK(양면) — 겹친 머리카락 판을 순서 없이 그릴 수 있다. 눈썹 · 속눈썹은 BLEND(얇아서 MASK 면 끊긴다).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {compressGLB, expandGLB, parseGLB} from '../aqua3d-review/glb-compress.mjs';

const [dir, name = 'voyager_f'] = process.argv.slice(2);
if (!dir) throw new Error('out_dir 가 필요하다');
const P = (ext) => path.join(dir, `${name}.${ext}`);
const TEXTURE = 1024;
const LOOK = {
  body: {doubleSided: false}, eyes: {doubleSided: false}, top: {doubleSided: true}, bottom: {doubleSided: true},
  hair: {alphaMode: 'MASK', alphaCutoff: 0.33, doubleSided: true}, eyebrows: {alphaMode: 'BLEND', doubleSided: false}, eyelashes: {alphaMode: 'BLEND', doubleSided: true},
};

function writeGLB(json, bin) {
  const j0 = Buffer.from(JSON.stringify(json)), jp = Buffer.concat([j0, Buffer.alloc((4 - j0.length % 4) % 4, 32)]);
  const bp = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]), out = Buffer.alloc(28 + jp.length + bp.length);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(jp.length, 12); out.writeUInt32LE(0x4e4f534a, 16); jp.copy(out, 20);
  out.writeUInt32LE(bp.length, 20 + jp.length); out.writeUInt32LE(0x004e4942, 24 + jp.length); bp.copy(out, 28 + jp.length);
  return out;
}

// 1) 재질 손질
const raw = await fs.readFile(P('raw.glb')), {json, bin} = parseGLB(raw);
for (const m of json.materials) {
  const kind = m.name.split('.').pop(), look = LOOK[kind];
  if (!look) throw new Error(`모르는 재질 ${m.name}`);
  if (!m.pbrMetallicRoughness?.baseColorTexture) throw new Error(`${m.name}: 바탕색 그림이 없다`);
  delete m.alphaMode; delete m.alphaCutoff; Object.assign(m, look);
}
const patched = writeGLB(json, Buffer.from(bin));

// 2) 압축(수조 GLB 와 같은 형식 — glb.ts 의 GLTFLoader + MeshoptDecoder 가 그대로 연다)
const packed = await compressGLB(patched, {textureSize: TEXTURE});
await fs.writeFile(P('glb'), packed);
await fs.writeFile(P('expanded.glb'), await expandGLB(packed));

// 3) 다시 열어 보기 — three GLTFLoader(node). 그림은 브라우저가 풀지만 여기선 sharp 로 풀어 크기만 넘긴다
globalThis.self ??= globalThis;
const decoded = [];
globalThis.createImageBitmap = async (blob) => { const b = Buffer.from(await blob.arrayBuffer()), m = await sharp(b).metadata(); decoded.push({format: m.format, width: m.width, height: m.height, alpha: !!m.hasAlpha, bytes: b.length}); return {width: m.width, height: m.height, close() {}}; };
const T = await import('three');
const {GLTFLoader} = await import('three/examples/jsm/loaders/GLTFLoader.js');
const {MeshoptDecoder} = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
const ab = packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength);
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(ab, '');
gltf.scene.updateMatrixWorld(true);
const meshes = []; gltf.scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
if (!meshes.length) throw new Error('SkinnedMesh 가 없다');
const skeleton = meshes[0].skeleton, bones = skeleton.bones.map((b) => b.name);
let triangles = 0, vertices = 0; const box = new T.Box3(), v = new T.Vector3();
for (const m of meshes) {
  triangles += m.geometry.index.count / 3; vertices += m.geometry.attributes.position.count;
  for (let i = 0; i < m.geometry.attributes.position.count; i++) box.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld));
}
// 뼈를 실제로 돌려 살갗이 따라오는지 — 오른팔을 내리면 오른손 끝 정점이 내려가야 한다
const hand = skeleton.getBoneByName('hand_r'), arm = skeleton.getBoneByName('upperarm_r');
const handAt = () => { gltf.scene.updateMatrixWorld(true); return hand.getWorldPosition(new T.Vector3()); };
const nearHand = (() => { const h = handAt(); let best = null; for (const m of meshes) for (let i = 0; i < m.geometry.attributes.position.count; i++) { const d = m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).distanceTo(h); if (!best || d < best.d) best = {m, i, d}; } return best; })();
const before = nearHand.m.getVertexPosition(nearHand.i, new T.Vector3()).applyMatrix4(nearHand.m.matrixWorld);
arm.rotateX(0.6); gltf.scene.updateMatrixWorld(true); skeleton.update();
const after = nearHand.m.getVertexPosition(nearHand.i, new T.Vector3()).applyMatrix4(nearHand.m.matrixWorld);
arm.rotateX(-0.6); gltf.scene.updateMatrixWorld(true); skeleton.update();

const out = parseGLB(packed).json;
const report = {
  name, rawBytes: raw.length, bytes: packed.length, triangles, vertices, primitives: meshes.length, bones: bones.length, boneNames: bones,
  bounds: {min: box.min.toArray().map((x) => +x.toFixed(4)), max: box.max.toArray().map((x) => +x.toFixed(4))},
  extensions: out.extensionsRequired, textures: decoded,
  materials: meshes.map((m) => ({name: m.material.name, type: m.material.type, map: !!m.material.map, transparent: m.material.transparent, alphaTest: m.material.alphaTest, side: m.material.side === T.DoubleSide ? 'double' : 'front', triangles: m.geometry.index.count / 3})),
  skinningCheck: {vertexNearRightHandMovedBy: +before.distanceTo(after).toFixed(4), handBoneDistance: +nearHand.d.toFixed(4)},
};
if (report.skinningCheck.vertexNearRightHandMovedBy < 0.05) throw new Error('뼈를 돌려도 살갗이 안 따라온다');
if (decoded.some((t) => Math.max(t.width, t.height) > TEXTURE)) throw new Error('1024px 를 넘는 그림이 있다');
await fs.writeFile(P('pack.json'), JSON.stringify(report, null, 1));
const {boneNames, ...short} = report; console.log(JSON.stringify(short, null, 1));

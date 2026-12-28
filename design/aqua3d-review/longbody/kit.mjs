// 긴 몸 다시 엮기 공용(2026-12-28) — 옛 GLB 를 풀어 읽고(정점 · 법선 · UV · 가중치 · 그림), 몸을 따라 고르게 심은 마디에 나눠 묶는다.
//   원본은 늘 BASE 커밋의 파일이다 — 두 번 돌려도 이미 고친 모델을 또 고치지 않는다.
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import sharp from 'sharp';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export const BASE = '5e531e58', N_BODY = 14;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, hyp = Math.hypot;
await MeshoptDecoder.ready;
/** 마디 이름 — 머리는 spine_0(입 · 아가미를 얹는 faces.ts 가 이 이름을 찾는다), 그 뒤로 body_1 ~ body_13 */
export const boneName = (k) => (k ? 'body_' + k : 'spine_0');
export async function open(key) {
  const b = execFileSync('git', ['show', `${BASE}:public/aqua/models/fish/${key}.glb`], {maxBuffer: 1 << 26}), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), bv = j.bufferViews[j.images[0].bufferView], png = await sharp(bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength)).removeAlpha().png().toBuffer({resolveWithObject: true});
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => ({name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())})).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); let m; g.scene.traverse((o) => { if (o.isSkinnedMesh) m = o; }); g.scene.updateMatrixWorld(true); m.skeleton.update();
  const A = m.geometry.attributes, P = [], N = [], UV = [], W = [], v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < A.position.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); P.push([v.x, v.y, v.z]); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); N.push([v.x, v.y, v.z]); UV.push(A.uv.getX(i), A.uv.getY(i)); const w = {}; for (let k = 0; k < 4; k++) { const q = A.skinWeight.getComponent(i, k); if (q > .002) { const nme = m.skeleton.bones[A.skinIndex.getComponent(i, k)].name; w[nme] = (w[nme] ?? 0) + q; } } W.push(w); }
  const at = {}; for (const q of m.skeleton.bones) at[q.name] = q.getWorldPosition(new T.Vector3()).toArray(); const pbr = j.materials[0].pbrMetallicRoughness;
  return {P, N, UV, W, at, I: [...m.geometry.index.array], png: png.data, size: png.info.width, rough: pbr.roughnessFactor ?? .78, metal: pbr.metallicFactor ?? 0, doubleSided: !!j.materials[0].doubleSided, asset: j.asset, extras: Object.assign({}, ...[...j.nodes, ...j.meshes].map((x) => x.extras ?? {}))};
}
/** 몸을 따라 잰 자리 u(마디 단위, 0 = 목) → 이웃 세 마디에 매끄럽게(2차 B-스플라인) */
export function byBody(u) { if (u <= 0) return [[0, 1]]; const c = clamp(Math.round(u), 0, N_BODY - 1), t = u - c, m = {}; for (const [b, q] of [[c - 1, .5 * (.5 - t) ** 2], [c, .75 - t * t], [c + 1, .5 * (.5 + t) ** 2]]) { const k = clamp(b, 0, N_BODY - 1); m[k] = (m[k] ?? 0) + Math.max(0, q); } return Object.entries(m).map(([b, q]) => [+b, q]); }
/** 원본 파일의 표기(만든 이 · 사진 출처 · 조각 표시)를 새 파일에 그대로 옮긴다 — 사진 살갗의 출처(asset.copyright)가 빠지면 라이선스를 어긴다(photocredits.test) */
export function carry(file, M, by) {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), rest = b.subarray(20 + n), node = j.nodes.find((x) => 'mesh' in x); j.asset = {...M.asset, generator: `${M.asset.generator} + ${by} (14 spine joints)`}; node.extras = {...node.extras, ...M.extras, joints: `longbody ${N_BODY}`};
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]); const h = Buffer.from(b.subarray(0, 20)); h.writeUInt32LE(20 + t.length + rest.length, 8); h.writeUInt32LE(t.length, 12); const o = Buffer.concat([h, t, rest]); writeFileSync(file, o); return o.length;
}

// 사진풍 어른 모델(V4)에서 어린 것 · 새끼를 만든다(2026-12-04) — 세 나이가 같은 파일이던 종. 그물 · 그림은 어른 것을 쓰고, 몸은 나이에 맞게(머리 크게 · 혹 없이 · 둥글게) 휘고, 그림은 눈을 키우고 실제 어린 무늬로 고친다.
// node design/aqua3d-review/galapagos/sculpt/photo-age.mjs map <어른 키> <out.png>      옆모습 지도(눈 자리를 재는 용) — 가로 x −1 ~ 1, 세로 y .75 ~ −.75
// node design/aqua3d-review/galapagos/sculpt/photo-age.mjs [어른 키…] [--out 폴더]       juv_ · fry_ 를 쓴다(어른은 안 건드린다)
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {noise, fbm, clamp, smooth, mix3, L3, len, hash, cell, writeModel} from './deps.mjs';
import {ageMap} from './fishkit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish', mul = (c, k) => c.map((v) => v * k), sat = (c, k) => { const l = (c[0] + c[1] + c[2]) / 3; return c.map((v) => l + (v - l) * k); };
await MeshoptDecoder.ready;

async function open(key) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), bv = j.bufferViews[j.images[0].bufferView], img = await sharp(bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength)).removeAlpha().raw().toBuffer({resolveWithObject: true});
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => ({name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())})).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); let m; g.scene.traverse((o) => { if (o.isSkinnedMesh) m = o; }); g.scene.updateMatrixWorld(true); m.skeleton.update();
  const A = m.geometry.attributes, N = A.position.count, P = [], Nn = [], UV = [], W = [], v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < N; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); P.push([v.x, v.y, v.z]); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); Nn.push([v.x, v.y, v.z]); UV.push(A.uv.getX(i), A.uv.getY(i)); W.push([0, 1, 2, 3].map((k) => [A.skinIndex.getComponent(i, k), A.skinWeight.getComponent(i, k)]).filter((x) => x[1] > .002)); }
  const bones = m.skeleton.bones.map((q) => ({name: q.name, parent: m.skeleton.bones.includes(q.parent) ? q.parent.name : null, at: q.getWorldPosition(new T.Vector3()).toArray()}));
  return {P, N: Nn, UV, I: [...m.geometry.index.array], W, bones, img: img.data, iw: img.info.width, ih: img.info.height, rough: j.materials[0].pbrMetallicRoughness.roughnessFactor ?? .86, extras: Object.assign({}, ...j.nodes.map((x) => x.extras ?? {}), ...j.meshes.map((x) => x.extras ?? {}))};
}
const tex = (M, u, v) => { const x = clamp(u * M.iw - .5, 0, M.iw - 1.001), y = clamp(v * M.ih - .5, 0, M.ih - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, at = (p, q) => (q * M.iw + p) * 3, o = [0, 0, 0]; for (let c = 0; c < 3; c++) o[c] = L3(L3(M.img[at(i, j) + c], M.img[at(i + 1, j) + c], a), L3(M.img[at(i, j + 1) + c], M.img[at(i + 1, j + 1) + c], a), b); return o; };
const tri2 = (A, B, C, w, h, fn, pad = 0) => { const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]) - pad)), x1 = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0], C[0]) + pad)), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]) - pad)), y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1], C[1]) + pad)), d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(d) < 1e-9) return; const e = pad ? -pad * 1.2 / Math.sqrt(Math.abs(d)) : -1e-6; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const b = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / d, c = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / d, a = 1 - b - c; if (a >= e && b >= e && c >= e) fn(x, y, a, b, c); } };
/** 옆모습 지도 — 좌우 따로, 가장 바깥 면의 그림 자리 */
const SW = 1200, SH = 900; function sideMap(M) { const out = [1, -1].map((sg) => { const z = new Float32Array(SW * SH).fill(-9), uv = new Float32Array(SW * SH * 2).fill(-1), px = (p) => [(p[0] + 1) / 2 * SW, (.75 - p[1]) / 1.5 * SH]; for (let t = 0; t < M.I.length; t += 3) { const k = [M.I[t], M.I[t + 1], M.I[t + 2]], p = k.map((i) => M.P[i]); if (p.reduce((s, q) => s + q[2], 0) * sg < 0) continue; tri2(...p.map(px), SW, SH, (x, y, a, b, c) => { const d = (p[0][2] * a + p[1][2] * b + p[2][2] * c) * sg, o = y * SW + x; if (d > z[o]) { z[o] = d; uv[o * 2] = M.UV[k[0] * 2] * a + M.UV[k[1] * 2] * b + M.UV[k[2] * 2] * c; uv[o * 2 + 1] = M.UV[k[0] * 2 + 1] * a + M.UV[k[1] * 2 + 1] * b + M.UV[k[2] * 2 + 1] * c; } }); } return uv; }); return (x, y, sg) => { const i = Math.round((x + 1) / 2 * SW), j = Math.round((.75 - y) / 1.5 * SH), uv = out[sg > 0 ? 0 : 1], o = (j * SW + i) * 2; if (i < 0 || j < 0 || i >= SW || j >= SH || uv[o] < 0) return null; return tex(M, uv[o], uv[o + 1]); }; }

if (args[0] === 'map') { const M = await open(args[1]), S = sideMap(M), o = Buffer.alloc(SW * SH * 3, 120); for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) { const c = S(i / SW * 2 - 1, .75 - j / SH * 1.5, 1); if (c) for (let k = 0; k < 3; k++) o[(j * SW + i) * 3 + k] = c[k]; } await sharp(o, {raw: {width: SW, height: SH, channels: 3}}).png().toFile(args[2]); console.log(args[1], M.P.length, 'verts', M.I.length / 3, 'tris', M.iw + 'x' + M.ih, JSON.stringify(M.extras)); process.exit(); }

/* ── 종마다: eye [x, y, r], mag 눈 키우기(새끼), age(ageMap), hump(x) 이마 혹을 깎는 배율(새끼), color(c, q, g) 어린 무늬 ── */
const blueSpots = (q, s, thr = .5) => { const a = cell(q[0] / s, q[1] / s, q[2] / s * .4 + 2, .85); return smooth(.24, .1, a[2]) * (a[1] > thr ? 1 : 0); };
export const SPEC = {};
await import('./photo-age-spec.mjs').then((m) => m.default(SPEC, {noise, fbm, clamp, smooth, mix3, L3, len, hash, cell, mul, sat, blueSpots}));
for (const fam of args.length ? args : Object.keys(SPEC)) {
  const S = SPEC[fam], M = await open(fam), side = sideMap(M);
  for (const [pre, g] of [['juv_', .5], ['fry_', 1]]) {
    const A = ageMap({g, age: {head: .1, deep: .06, tail: -.06, fin: 0, eye: 0, xo: .4, ...S.age}}), warp = (p) => { let y = p[1]; if (S.hump && y > 0) y *= L3(1, S.hump(p[0], y), g); if (S.chin && y < 0) y *= L3(1, S.chin(p[0], y), g); const h = A.H(p[0]); return [A.X(p[0]), y * h, p[2] * h * (1 + g * (S.fat ?? .06))]; };
    const J = (p, n) => { const e = 1e-3, o = warp(p), cx = [0, 1, 2].map((k) => { const q = [...p]; q[k] += e; return warp(q).map((v, i) => (v - o[i]) / e); }), m = new T.Matrix3().set(cx[0][0], cx[1][0], cx[2][0], cx[0][1], cx[1][1], cx[2][1], cx[0][2], cx[1][2], cx[2][2]).invert().transpose(); return new T.Vector3(...n).applyMatrix3(m).normalize().toArray(); };
    const P = [], N = []; M.P.forEach((p, i) => { P.push(...warp(p)); N.push(...J(p, M.N[i])); });
    const out = Buffer.from(M.img), seen = new Uint8Array(M.iw * M.ih), [ex, ey, er] = S.eye, mag = 1 + (S.mag ?? .5) * g, ageEye = ((A.X(ex + .05) - A.X(ex - .05)) / .1 + A.H(ex)) / 2, k = mag / ageEye; // 몸이 휘며 이미 커진 몫은 뺀다
    for (let t = 0; t < M.I.length; t += 3) { const id = [M.I[t], M.I[t + 1], M.I[t + 2]]; tri2(...id.map((i) => [M.UV[i * 2] * M.iw - .5, M.UV[i * 2 + 1] * M.ih - .5]), M.iw, M.ih, (x, y, a, b, c) => { const o = y * M.iw + x, inside = a >= 0 && b >= 0 && c >= 0; if (seen[o] === 2 || (seen[o] === 1 && !inside)) return; seen[o] = inside ? 2 : 1; const q = [0, 1, 2].map((d) => M.P[id[0]][d] * a + M.P[id[1]][d] * b + M.P[id[2]][d] * c), r = len(q[0] - ex, q[1] - ey), R = er * k; let col = [M.img[o * 3], M.img[o * 3 + 1], M.img[o * 3 + 2]], eyeK = 0; if (r < R * 1.75 && Math.abs(q[2]) > .012) { const f = r < R * 1.1 ? 1 / k : L3(1 / k, 1, smooth(R * 1.1, R * 1.75, r)), s = side(ex + (q[0] - ex) * f, ey + (q[1] - ey) * f, q[2]); if (s) col = s; eyeK = smooth(R * 1.3, R * 1.05, r); } const n2 = S.color ? S.color(col, q, g) : col; col = mix3(n2, col, eyeK); for (let d = 0; d < 3; d++) out[o * 3 + d] = clamp(Math.round(col[d]), 0, 255); }, 2); }
    const png = await sharp(out, {raw: {width: M.iw, height: M.ih, channels: 3}}).png().toBuffer(), bones = M.bones.map((b) => ({...b, at: warp(b.at)}));
    const r = await writeModel({key: pre + fam, mesh: {P, N, UV: M.UV, I: M.I}, wts: M.W, bones, png, OUT, roughness: M.rough, textureSize: M.iw, extras: {...M.extras, source: 'adult V4 model warped to age (photo-age.mjs)'}}); console.log(pre + fam, M.I.length / 3, 'tris', M.iw, 'bytes', r.bytes);
  }
}

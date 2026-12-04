// 꼬리지느러미 관절 더하기(2026-12-04) — 배포된 고래류 GLB 의 정점 · UV · 그림은 그대로 두고 뼈만 바꾼다: 꼬리자루 쪽 마디를 새로 나누고(spine_4 · spine_5) 꼬리지느러미에 tail_1 을 더한다.
// 왜: 관절이 열이라 꼬리지느러미가 꼬리자루와 한 판으로 까딱였다. 관절이 있으면 src/lib/aqua3d/cetaceanmotion.ts 가 늘 물을 뒤로 밀게 젖힌다.
// 새로 짓지 않은 까닭 — 큰돌고래는 사용자가 만든 모델, 벨루가는 사용자와 여러 번 다듬은 얼굴이다.
// node design/aqua3d-review/whales/fluke-joint.mjs [종…]   (이미 있으면 건너뛴다)
import * as T from 'three';
import sharp from 'sharp';
import {readFileSync, writeFileSync} from 'node:fs';
import {parseGLB, expandGLB, compressGLB} from '../glb-compress.mjs';
import {packAsset} from '../shrimp-pack.mjs';
sharp.cache(false);
/** 꼬리지느러미 뿌리 자리 — 위에서 본 그림에서 잰 값(길이 2, 머리 +1) */
const JOINT = {bottlenose_dolphin: -.8, beluga: -.84};
const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
for (const fam of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JOINT)) for (const key of [fam, 'juv_' + fam, 'fry_' + fam]) {
  const file = `public/aqua/models/fish/${key}.glb`, {json, bin} = parseGLB(await expandGLB(readFileSync(file))), names = json.skins[0].joints.map((i) => json.nodes[i].name); if (names.includes('tail_1')) { console.log(key, '이미 있다'); continue; }
  const bytes = (i) => { const v = json.bufferViews[i]; return bin.buffer.slice(bin.byteOffset + (v.byteOffset ?? 0), bin.byteOffset + (v.byteOffset ?? 0) + v.byteLength); }, arr = (i, C) => new C(bytes(json.accessors[i].bufferView)), pr = json.meshes[0].primitives[0], at = pr.attributes;
  const P = arr(at.POSITION, Float32Array), N = arr(at.NORMAL, Float32Array), UV = arr(at.TEXCOORD_0, Float32Array), J = arr(at.JOINTS_0, Uint16Array), W = arr(at.WEIGHTS_0, Float32Array), I = arr(pr.indices, Uint16Array);
  const par = new Map(); json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => par.set(c, i))); const world = json.skins[0].joints.map((i) => { const o = new T.Vector3(); for (let k = i; k !== undefined; k = par.get(k)) o.add(new T.Vector3(...(json.nodes[k].translation ?? [0, 0, 0]))); return o; });
  // 새 뼈 자리 — 앞 네 마디 · 가슴지느러미는 그대로, 뒤를 셋으로 나눈다. 높이는 그 자리 몸통의 가운데
  const jx = JOINT[fam], X = [world[0].x, world[1].x, world[2].x, world[3].x, (world[3].x * .56 + jx * .44), (world[3].x * .2 + jx * .8), jx], midY = (x) => { let a = 9, b = -9; for (let i = 0; i < P.length / 3; i++) if (Math.abs(P[i * 3] - x) < .03 && Math.abs(P[i * 3 + 2]) < .06) { a = Math.min(a, P[i * 3 + 1]); b = Math.max(b, P[i * 3 + 1]); } return a > b ? 0 : (a + b) / 2; };
  const order = ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'tail_1'], pos = {}; world.forEach((w, i) => { pos[names[i]] = w.clone(); }); for (const [n, k] of [['spine_4', 4], ['spine_5', 5], ['tail_1', 6]]) pos[n] = new T.Vector3(X[k], midY(X[k]), 0);
  const up = {spine_1: 'spine_0', spine_2: 'spine_1', spine_3: 'spine_2', spine_4: 'spine_3', spine_5: 'spine_4', tail_1: 'spine_5', fin_L: 'spine_1', fin_L_tip: 'fin_L', fin_R: 'spine_1', fin_R_tip: 'fin_R'}, bones = order.map((n) => { const b = new T.Bone(); b.name = n; return b; }), by = Object.fromEntries(bones.map((b) => [b.name, b])); for (const n of order) { const p = up[n]; by[n].position.copy(pos[n]); if (p) { by[n].position.sub(pos[p]); by[p].add(by[n]); } } bones[0].updateMatrixWorld(true);
  // 가중치 — 허리(spine_3)보다 뒤만 새 사슬로
  const chain = [3, 4, 5, 10], cx = [X[3], X[4], X[5], X[6]], J2 = new Uint16Array(J.length), W2 = new Float32Array(W.length); let moved = 0;
  for (let i = 0; i < P.length / 3; i++) { const x = P[i * 3]; let finW = 0; for (let k = 0; k < 4; k++) if (J[i * 4 + k] >= 6) finW += W[i * 4 + k]; if (x >= cx[0] || finW > .01) { for (let k = 0; k < 4; k++) { J2[i * 4 + k] = J[i * 4 + k]; W2[i * 4 + k] = W[i * 4 + k]; } continue; }
    moved++; if (x <= cx[3] - .04) { J2[i * 4] = 10; W2[i * 4] = 1; continue; } if (x <= cx[3] + .05) { const k = smooth(cx[3] + .05, cx[3] - .04, x); J2[i * 4] = 5; W2[i * 4] = 1 - k; J2[i * 4 + 1] = 10; W2[i * 4 + 1] = k; continue; } let a = 0; while (a < 1 && x < cx[a + 1]) a++; const f = a === 1 && x < cx[2] ? 1 : smooth(cx[a], cx[a + 1], x); J2[i * 4] = chain[a]; W2[i * 4] = 1 - f; J2[i * 4 + 1] = chain[a + 1]; W2[i * 4 + 1] = f; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setAttribute('skinIndex', new T.BufferAttribute(J2, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W2, 4)); g.setIndex(new T.BufferAttribute(I, 1));
  const png = await sharp(Buffer.from(bytes(json.images[0].bufferView))).png().toBuffer(), raw = packAsset(key, [{name: key, geometry: g}], png, bones), {json: j2, bin: b2} = parseGLB(raw); j2.materials = structuredClone(json.materials); j2.meshes[0].extras = json.meshes[0].extras; j2.nodes[0].extras = json.nodes.find((n) => n.mesh !== undefined)?.extras; j2.skins[0].name = 'aquarium_cetacean_11';
  const s = Buffer.from(JSON.stringify(j2)), jp = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]), head = Buffer.alloc(20), bh = Buffer.alloc(8); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + jp.length + b2.length, 8); head.writeUInt32LE(jp.length, 12); head.writeUInt32LE(0x4e4f534a, 16); bh.writeUInt32LE(b2.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  const out = await compressGLB(Buffer.concat([head, jp, bh, b2])); writeFileSync(file, out); console.log(key, I.length / 3, 'tris', out.length, 'bytes · 새 사슬 정점', moved, '· 관절', X.slice(4).map((v) => v.toFixed(2)).join(' '));
}

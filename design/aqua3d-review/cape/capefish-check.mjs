// 희망봉 물고기 검사 — 합격 기준의 숫자를 한 번에 잰다.   node design/aqua3d-review/cape/capefish-check.mjs [종…]
//   삼각형(성체 · 어린 것 8,000 · 치어 3,000 이하) · 용량 300KB · x 폭 2 · 머리 +X · 텍스처 512 · 떠 있는 조각 0 · 뼈 이름 10개 · 위에서 본 두께
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import * as T from 'three';
import {loadMesh, analyze} from '../floating-parts-node.mjs';
import {parseGLB, readDecoded} from '../glb-compress.mjs';
/** 뼈를 단 메시는 좌표가 정수로 눌려 있다 — 첫 뼈의 (월드 × 역바인드) 로 푼다 */
async function unpack(buf, pos) { const {json, bin} = parseGLB(buf), sk = json.skins?.[0]; if (!sk) return pos; const W = new Map(), loc = (n) => { const m = new T.Matrix4(); if (n.matrix) return m.fromArray(n.matrix); return m.compose(new T.Vector3(...(n.translation ?? [0, 0, 0])), new T.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new T.Vector3(...(n.scale ?? [1, 1, 1]))); }, go = (i, p) => { const w = p.clone().multiply(loc(json.nodes[i])); W.set(i, w); for (const c of json.nodes[i].children ?? []) go(c, w); }; for (const r of json.scenes[json.scene ?? 0].nodes) go(r, new T.Matrix4()); const ib = await readDecoded(json, bin, sk.inverseBindMatrices), M = W.get(sk.joints[0]).clone().multiply(new T.Matrix4().fromArray([...ib].slice(0, 16))), v = new T.Vector3(), out = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) { v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(M); out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; } return out; }
const ALL = ['puffadder_shyshark', 'pyjama_shark', 'sevengill_shark', 'thresher_shark', 'red_roman', 'boss_pokpung'], keys = process.argv.slice(2).length ? process.argv.slice(2) : ALL, BONES = ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip'];
let bad = 0;
for (const fam of keys) { const seen = new Set(); for (const pre of fam.startsWith('boss_') ? [''] : ['', 'juv_', 'fry_']) {
  const file = `design/aqua3d-review/out/${fam}/${pre}${fam}.glb`, buf = await readFile(file), {pos: raw, tris, json} = await loadMesh(file), pos = await unpack(buf, raw), mn = [9, 9, 9], mx = [-9, -9, -9]; for (let i = 0; i < pos.length; i++) { mn[i % 3] = Math.min(mn[i % 3], pos[i]); mx[i % 3] = Math.max(mx[i % 3], pos[i]); }
  // 몸 가운데 토막(가슴지느러미 뺀 곳은 알 수 없어 등 쪽 절반의 폭으로 본다)
  const mid = []; for (let i = 0; i < pos.length; i += 3) if (pos[i] > .3 && pos[i] < .5) mid.push(pos[i + 1]); mid.sort((a, b) => a - b); const my = mid[Math.floor(mid.length * .5)]; let w = 0, head = 0, tail = 0; for (let i = 0; i < pos.length; i += 3) { if (pos[i + 1] > my && Math.abs(pos[i] - .4) < .2) w = Math.max(w, Math.abs(pos[i + 2])); if (pos[i] > .8) head = Math.max(head, Math.abs(pos[i + 2])); if (pos[i] < -.8) tail = Math.max(tail, Math.abs(pos[i + 2])); }
  const n = json.nodes.map((o) => o.name), joints = json.skins?.[0]?.joints?.map((j) => json.nodes[j].name) ?? [], jsonLen = buf.readUInt32LE(12), bin = buf.subarray(20 + jsonLen + 8), im = []; for (const m of json.images ?? []) { const v = json.bufferViews[m.bufferView], md = await sharp(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)).metadata(); im.push(`${md.width}×${md.height}`); }
  const fl = analyze(pos, tris).floating, T = tris.length / 3, kb = buf.length / 1024, h = createHash('sha256').update(buf).digest('hex').slice(0, 8), lim = pre === 'fry_' ? 3000 : 8000;
  const err = [T > lim && '삼각형', kb > 300 && '용량', Math.abs(mx[0] - mn[0] - 2) > .01 && '길이', head <= tail && '머리 방향', fl.length && `떠 있음 ${fl.length}(${fl.map((f) => f.gap.toFixed(3) + '@' + f.from.map((v) => v.toFixed(2)))})`, BONES.some((b) => !joints.includes(b)) && '뼈', joints.length !== 10 && `뼈 수 ${joints.length}`, im.some((s) => +s.split('×')[0] > 512) && '텍스처', seen.has(h) && '같은 파일', w < .06 && '얇다'].filter(Boolean); seen.add(h); if (err.length) bad++;
  console.log((pre + fam).padEnd(24), String(T).padStart(5), 'tris', kb.toFixed(0).padStart(4), 'KB  x', (mx[0] - mn[0]).toFixed(3), ' 폭', (w * 2).toFixed(3), ' 텍스처', im.join(','), h, err.length ? '✗ ' + err.join(' · ') : '✓', n.length ? '' : '');
} }
process.exit(bad ? 1 : 0);

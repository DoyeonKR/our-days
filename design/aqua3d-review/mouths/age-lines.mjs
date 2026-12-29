// 다문 어른에서 휘어 만든 어린 모습(galapagos/sculpt/photo-age.mjs)의 입술 선 — 어른 선을 UV 가 같은 점끼리 견줘 옮긴다(2026-12-29)
//   node design/aqua3d-review/mouths/age-lines.mjs <어른 키> [어린 키…]      src/lib/aqua3d/mouth-lines.json 의 shut 에 적는다
import {readFileSync, writeFileSync} from 'node:fs';
import {parseGLB, expandGLB} from '../glb-compress.mjs';

const LINES = 'src/lib/aqua3d/mouth-lines.json', [adult, ...young] = process.argv.slice(2);
/** 오른쪽 반의 점 — [앞에서 뒤로 · 높이(몸길이의 몫) · UV] */
const load = async (key) => {
  const {json: j, bin} = parseGLB(await expandGLB(readFileSync(`public/aqua/models/fish/${key}.glb`))), at = j.meshes[0].primitives[0].attributes;
  const read = (a, n) => { const A = j.accessors[a], o = bin.byteOffset + j.bufferViews[A.bufferView].byteOffset; return new Float32Array(bin.buffer.slice(o, o + A.count * n * 4)); };
  const P = read(at.POSITION, 3), U = read(at.TEXCOORD_0, 2), out = []; let a = 1e9, b = -1e9;
  for (let i = 0; i < P.length; i += 3) { a = Math.min(a, P[i]); b = Math.max(b, P[i]); }
  for (let i = 0; i < P.length / 3; i++) if (P[i * 3 + 2] >= 0) out.push([(b - P[i * 3]) / (b - a), P[i * 3 + 1] / (b - a), U[i * 2], U[i * 2 + 1]]);
  return out;
};
const lines = JSON.parse(readFileSync(LINES, 'utf8')), from = await load(adult);
for (const key of young.length ? young : ['juv_' + adult, 'fry_' + adult]) {
  const to = await load(key), pairs = [];
  for (const q of from) { if (q[0] > 0.4) continue; let best = null, near = 1e-5; for (const r of to) { const d = (q[2] - r[2]) ** 2 + (q[3] - r[3]) ** 2; if (d < near) { near = d; best = r; } } if (best) pairs.push([q, best]); }
  if (pairs.length < 60) throw Error(`${key}: 같은 UV 의 점이 ${pairs.length}개뿐이다`);
  /** 가까운 짝일수록 무겁게 — 옮김과 늘임을 축마다 */
  const move = (p) => [0, 1].map((c) => { const w = pairs.map(([q]) => 1 / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + 2e-4) ** 2), W = w.reduce((s, v) => s + v, 0), m = pairs.reduce((s, [q], i) => s + w[i] * q[c], 0) / W, n = pairs.reduce((s, [, r], i) => s + w[i] * r[c], 0) / W; let a = 0, b = 0; pairs.forEach(([q, r], i) => { a += w[i] * (q[c] - m) ** 2; b += w[i] * (q[c] - m) * (r[c] - n); }); return +(n + (p[c] - m) * b / a).toFixed(4); });
  lines.shut[key] = lines.shut[adult].map(move); console.log(key, '짝', pairs.length, JSON.stringify(lines.shut[key]).slice(0, 120));
}
const put = (t) => Object.keys(t).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(t[k])}`).join(',\n');
writeFileSync(LINES, `{\n "shut": {\n${put(lines.shut)}\n },\n "drawn": {\n${put(lines.drawn)}\n }\n}\n`);

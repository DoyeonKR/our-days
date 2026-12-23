// 검수용 GLB(지도 1024, 450~600KB)를 게임용으로 줄인다(2026-12-16) — 모양 · 뼈는 그대로 두고 그림 세 장만 다시 굽는다.
//   node design/aqua3d-review/fishframe/slim.mjs <나갈 폴더> [--color 512] [--normal 512] [--nq 90] [--rough 256] [--from 지은 폴더] key…
// 왜: 바이트의 4분의 3이 거의 무손실로 담은 굴곡 그림이다. 손실 WebP 로 바꾸면 각도가 평균 2~3° 어긋나는 대신 10분의 1이 된다.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import sharp from 'sharp';
import {parseGLB} from '../glb-compress.mjs';
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf('--' + n); return i >= 0 ? +a.splice(i, 2)[1] : d; };
const fi = a.indexOf('--from'), from = fi >= 0 ? a.splice(fi, 2)[1] : 'design/aqua3d-review/out/fishframe'; // 카드 물고기는 card-spec.mjs 가 지은 폴더를 준다
const cs = opt('color', 512), ns = opt('normal', 512), nq = opt('nq', 90), rs = opt('rough', 256), [out, ...keys] = a;
if (!out || !keys.length) throw Error('나갈 폴더와 key 를 준다');
mkdirSync(out, {recursive: true});
for (const k of keys) {
  const src = readFileSync(`${from}/${k}.glb`), {json: j, bin} = parseGLB(src), m = j.materials[0];
  const img = (t) => j.textures[t.index].extensions.EXT_texture_webp.source, role = new Map([[img(m.pbrMetallicRoughness.baseColorTexture), 'c'], [img(m.normalTexture), 'n'], [img(m.pbrMetallicRoughness.metallicRoughnessTexture), 'r']]);
  const view = (v) => bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), parts = []; let at = 0;
  const put = (b) => { const pad = (4 - at % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; } const o = at; parts.push(b); at += b.length; return o; };
  const imgOf = new Map(j.images.map((im, i) => [im.bufferView, role.get(i)]));
  for (const [i, v] of j.bufferViews.entries()) {
    const r = imgOf.get(i), x = v.extensions?.EXT_meshopt_compression;
    if (r) { const s = r === 'c' ? cs : r === 'n' ? ns : rs, b = await sharp(view(v)).resize(s, s, {kernel: 'lanczos3'}).webp({quality: r === 'c' ? 84 : r === 'n' ? nq : 80, effort: 6, smartSubsample: true}).toBuffer(); v.byteOffset = put(b); v.byteLength = b.length; }
    else if (x) x.byteOffset = put(Buffer.from(view(x))); else if (v.buffer === 0) v.byteOffset = put(Buffer.from(view(v)));
  }
  // 게임(glb.ts prepareFishSource)은 'part-built' 로 시작하는 표식만 다시 지은 몸으로 본다 — 없으면 옛 납작한 판용 보정을 덧입힌다
  for (const o of [...j.nodes, ...j.meshes]) if (o.extras?.aquaGeometry) o.extras.aquaGeometry = 'part-built card volume: ' + o.extras.aquaGeometry.replace(/^part-built card volume: /, '');
  j.buffers[0].byteLength = at; const s = Buffer.from(JSON.stringify(j)), jp = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]), b0 = Buffer.concat(parts), bp = Buffer.concat([b0, Buffer.alloc((4 - b0.length % 4) % 4)]), o = Buffer.alloc(28 + jp.length + bp.length);
  o.writeUInt32LE(0x46546c67, 0); o.writeUInt32LE(2, 4); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(jp.length, 12); o.writeUInt32LE(0x4e4f534a, 16); jp.copy(o, 20); o.writeUInt32LE(bp.length, 20 + jp.length); o.writeUInt32LE(0x004e4942, 24 + jp.length); bp.copy(o, 28 + jp.length);
  writeFileSync(`${out}/${k}.glb`, o); console.log(k, Math.round(src.length / 1024) + 'KB →', Math.round(o.length / 1024) + 'KB');
}

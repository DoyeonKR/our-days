// 새로 지은 GLB 를 게임에 등록(2026-12-03) — 파일을 바꾼 뒤 이것 하나만 돌린다.
//   node design/aqua3d-review/tools/register.mjs --sheet design/aqua3d-review/marineiguana/review-1203.webp --by "design/aqua3d-review/marineiguana/iguana-build.mjs" marine_iguana juv_marine_iguana fry_marine_iguana
// 하는 일: ① models.json 의 삼각형 · 크기 · 뼈 · 텍스처 · 해시를 실제 파일에서 다시 적는다 ② model-revisions.ts(휴대폰이 옛 모델을 쥐고 있지 않게 — 빼먹으면 고쳐도 안 바뀐다)
//   ③ style-approvals.json 의 검수 시트 · 그림 지문 ④ approved-fish.json. 이미 있는 종만(새 종 추가는 게임 규칙이 더 필요하다).
// Khronos glTF-Validator 는 이 PC 에 없다 — GLTF_VALIDATOR=gltf-validator 폴더를 주면 돌리고, 없으면 '안 돌림'으로 적는다(통과했다고 적지 않는다).
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : null; }, sheet = opt('sheet'), by = opt('by'), keys = args;
if (!sheet || !existsSync(sheet) || !by || !keys.length) throw Error('--sheet <있는 그림> --by <빌더 경로> key… 를 준다');
const sha = (b) => createHash('sha256').update(b).digest('hex'), f = 'design/aqua3d-review/models.json', j = JSON.parse(readFileSync(f, 'utf8')), M = j.models ?? j;
const validator = process.env.GLTF_VALIDATOR ? (await import(pathToFileURL(process.env.GLTF_VALIDATOR + '/index.js').href)).default : null;
for (const k of keys) {
  const e = M[k], b = readFileSync(`public/aqua/models/fish/${k}.glb`), jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl); if (!e) throw Error(k + ' 가 models.json 에 없다');
  const iv = g.bufferViews[g.images[0].bufferView], m = await sharp(bin.subarray(iv.byteOffset ?? 0, (iv.byteOffset ?? 0) + iv.byteLength)).metadata();
  Object.assign(e, {triangles: g.accessors[g.meshes[0].primitives[0].indices].count / 3, bytes: b.length, bones: g.skins[0].joints.map((i) => g.nodes[i].name), textureSize: [m.width, m.height], sha256: sha(b), sourceSHA256: sha(readFileSync(`public/aqua/fish/${k}.webp`)), geometryAuthoring: by});
  if (e.limits && e.triangles > e.limits.triangles && e.triangles <= 8000) e.limits.triangles = 8000; // 옛 판 몸의 상한(3,000)이 남아 있던 종 — 새로 짓는 물고기의 상한은 8,000 하나다
  if (e.compression?.settings) e.compression.settings.textureSize = m.width; for (const old of ['weightedBones', 'deformationValidation', 'authoringProfile']) delete e[old];
  if (validator) { const r = await validator.validateBytes(new Uint8Array(b)); e.validation = {errors: r.issues.numErrors, warnings: r.issues.numWarnings, infos: r.issues.numInfos}; } else e.validation = {errors: null, note: '안 돌림 — glTF-Validator 없음(2026-12-03 이후 register.mjs)'};
  console.log(k, e.triangles + ' 삼각형', Math.round(b.length / 1024) + 'KB', e.bones.length + ' 관절', `텍스처 ${m.width}`, '검증 오류', e.validation.errors ?? '안 돌림');
}
writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
// 목록 · 낚시 · 도감은 작은 그림(sm/, 192)을 쓴다 — 큰 카드만 바꾸고 이걸 빠뜨려 해달 · 물개 · 황다랑어 …가 옛 그림으로 남았다(2026-12-05). 카드에서 여백을 잘라 다시 굽는다(aquasm.test 가 견준다)
for (const k of keys) { const t = await sharp(await sharp(`public/aqua/fish/${k}.webp`).ensureAlpha().trim({background: {r: 0, g: 0, b: 0, alpha: 0}, threshold: 1}).png().toBuffer()).resize(192, 192, {fit: 'contain', background: {r: 0, g: 0, b: 0, alpha: 0}}).webp({quality: 90, alphaQuality: 100}).toBuffer(); writeFileSync(`public/aqua/fish/sm/${k}.webp`, t); }
// 카드 그림(public/aqua/fish)을 바꿨으면 profiles.json 의 원본 지문도 다시 굽는다 — 안 그러면 승인 목록에서 빠져 수조에 아예 안 그려진다(2026-12-04 펭귄 12모습이 그랬다)
const prof = JSON.parse(readFileSync('src/lib/aqua3d/profiles.json', 'utf8'));
if (keys.some((k) => prof[k]?.sourceHash !== sha(readFileSync(`public/aqua/fish/${k}.webp`)))) execFileSync(process.execPath, ['scripts/aqua-model-profiles.mjs'], {stdio: 'ignore'});
execFileSync(process.execPath, ['design/aqua3d-review/polar/sync-hashes.mjs', sheet, ...keys], {stdio: 'inherit'});
const ok = new Set(JSON.parse(readFileSync('src/lib/aqua3d/approved-fish.json', 'utf8')).forms), miss = keys.filter((k) => !ok.has(k));
if (miss.length) throw Error('승인 목록에 없다 — 수조에 안 그려진다: ' + miss.join(' '));

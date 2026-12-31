// 폴스만의 새 종을 게임에 넣는다(2026-12-31) — 검수를 통과한 모델만.
//   CHROME=… node design/aqua3d-review/cape/land.mjs [cam=x,y,z] <계열 key>…
// 하는 일: ① out/<key>/ 의 세 모습 GLB 를 public/aqua/models/fish 로 ② tools/card.mjs 로 카드(모델을 찍은 그림) ③ 그림 · 모델 목록과 models.json ④ design/AQUARIUM-ART.md 의 줄
//   ⑤ tools/register.mjs(해시 · 승인 · 작은 그림 · 윤곽). 다시 돌려도 같은 결과다. 이미 게임에 있던 종에는 쓰지 않는다(폴스만 표의 key 만 받는다).
import {readFileSync, writeFileSync, copyFileSync, existsSync} from 'node:fs'; import {createHash} from 'node:crypto'; import {execFileSync} from 'node:child_process'; import sharp from 'sharp';
import {CAPE_FAMILIES, CAPE_KEYS} from '../../../src/lib/capefamilies.ts';
const args = process.argv.slice(2), cam = args.find((a) => a.startsWith('cam=')), fams = args.filter((a) => a !== cam), HERE = 'design/aqua3d-review/cape', sha = (b) => createHash('sha256').update(b).digest('hex');
if (!fams.length || fams.some((k) => !CAPE_KEYS.includes(k))) throw Error('폴스만 계열 key 를 준다: ' + CAPE_KEYS.join(' '));
const LOOK = {
  red_roman: 'Real adult red roman (Chrysoblephus laticeps), a deep-bodied South African sea bream about 38 cm: bright orange-red, one broad white saddle bar behind the head running from the back to the belly, a white gill edge, a thin bright blue line between the eyes, long spiny dorsal fin, forked tail',
  puffadder_shyshark: 'Real adult puffadder shyshark (Haploblepharus edwardsii), a slender 58 cm catshark: sandy-pale body with 7 to 10 orange-brown saddles outlined in near black and dense white spots, broad flat head, large cat eyes, two small dorsal fins set far back, white belly',
  pyjama_shark: 'Real adult pyjama shark (Poroderma africanum), a stout 1 m catshark: pale grey with 5 to 7 bold dark parallel stripes running lengthwise from head to tail, short barbels at the snout, two dorsal fins set far back, pale belly',
  cape_rock_lobster: 'Real adult West Coast rock lobster (Jasus lalandii): spiny orange-red to brownish carapace, two forward horns above the stalked eyes, thick long antennae, five pairs of walking legs with no large claws, banded abdomen with grooves across each segment, orange tail fan',
  patchwork_cuttlefish: 'Real adult patchwork cuttlefish (Sepia vermiculata): broad oval mantle with a fringe fin all round, brown and cream vermiculated maze pattern, W-shaped pupils, eight arms held together with two hidden feeding tentacles',
  basket_star: 'Real adult Cape basket star (Astrocladus euryale): small five-sided knobbly central disc in cream and black, five arms that fork again and again into a wide net of curling tendrils, pale with dark blotches',
  african_penguin: 'Real adult African penguin (Spheniscus demersus) 65 cm: black back, white front with one black horseshoe band, scattered black breast spots, black face with a white C-shaped stripe, bare pink skin above the eye, black bill with a grey bar, black feet with pink mottling',
  sevengill_shark: 'Real adult broadnose sevengill shark (Notorynchus cepedianus) 2.3 m: seven gill slits, broad blunt rounded head with small eyes, a single small dorsal fin set far back, silvery grey-brown with many small black and white specks, long tail with a low upper lobe',
  clawless_otter: 'Real adult Cape clawless otter (Aonyx capensis) 1.3 m: sleek dark chocolate-brown fur, bright white cheeks, throat and chest, thick stiff whiskers, clawless finger-like hands, webbed hind feet, thick tapering tail',
  common_dolphin: 'Real adult common dolphin (Delphinus delphis) 2.3 m: dark back, crisscross hourglass flank with a tan-yellow front patch and pale grey rear patch, white belly, dark line from lower jaw to flipper, dark eye ring, long narrow beak, tall curved dorsal fin',
  thresher_shark: 'Real adult common thresher shark (Alopias vulpinus) 4.8 m: upper tail lobe as long as the whole body, curved like a scythe, short conical snout, large eyes, long narrow pectoral fins, metallic blue-grey back with coppery sides and a white belly reaching above the pectorals',
  elephant_seal: 'Real adult male southern elephant seal (Mirounga leonina) 5 m: massive heavy body, large drooping inflatable nose, thick scarred neck, short front flippers with nails, small dark eyes, brown to silver-grey coat, fan-like hind flippers',
  argonaut: 'Real adult female greater argonaut (Argonauta argo): an octopus riding a paper-thin white ribbed spiral shell with brown keel knobs, silver-pink iridescent skin, very large eye, two broad web arms spread over the shell, six slender arms',
  southern_right_whale: 'Real adult southern right whale (Eubalaena australis) 15 m: very broad black body with no dorsal fin, strongly arched jaw line with long dark baleen, pale rough callosities on the head, chin and above the eyes, broad square flippers, white belly patch, smooth deeply notched flukes',
};
const forms = fams.flatMap((k) => [k, `juv_${k}`, `fry_${k}`]), meta = Object.fromEntries(fams.map((k) => [k, JSON.parse(readFileSync(`${HERE}/${k}.json`, 'utf8'))]));
for (const k of fams) { if (!existsSync(`${HERE}/review-${k}.jpg`)) throw Error(k + ' 검수 그림이 없다'); for (const f of [k, `juv_${k}`, `fry_${k}`]) copyFileSync(`design/aqua3d-review/out/${k}/${f}.glb`, `public/aqua/models/fish/${f}.glb`); }
execFileSync(process.execPath, ['design/aqua3d-review/tools/card.mjs', ...(cam ? [cam] : []), ...forms], {stdio: 'inherit'});
// 목록 — 있던 차례를 그대로 두고 새 key 만 가나다 자리에 끼운다
const put = (f, re, line) => { let s = readFileSync(f, 'utf8'); const m = re.exec(s); if (!m) throw Error(f + ' 목록을 못 찾았다'); const out = [...m[2].matchAll(/"([a-z0-9_]+)"/g)].map((x) => x[1]); for (const k of forms.slice().sort()) { if (out.includes(k)) continue; let i = out.findIndex((o) => o > k); if (i < 0) i = out.length; out.splice(i, 0, k); } s = s.slice(0, m.index) + m[1] + line(out) + m[3] + s.slice(m.index + m[0].length); writeFileSync(f, s); };
put('src/lib/aquaimages.ts', /(export const FISH_IMAGE_KEYS: ReadonlySet<string> = new Set<string>\(\[\n)([\s\S]*?)(\]\);)/, (a) => a.map((k) => `  "${k}",\n`).join(''));
put('src/lib/aqua3d/glb.ts', /(export const FISH_GLB: ReadonlySet<string> = new Set\(\[)([^\]]*)(\]\);)/, (a) => a.map((k) => `"${k}"`).join(', '));
const F = 'design/aqua3d-review/models.json', j = JSON.parse(readFileSync(F, 'utf8'));
for (const k of forms) {
  const family = k.replace(/^(fry|juv)_/, ''), b = readFileSync(`public/aqua/models/fish/${k}.glb`), jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl), iv = g.bufferViews[g.images[0].bufferView], m = await sharp(bin.subarray(iv.byteOffset ?? 0, (iv.byteOffset ?? 0) + iv.byteLength)).metadata();
  j.models[k] = {kind: 'fish', family, form: k.startsWith('fry_') ? 'fry' : k.startsWith('juv_') ? 'juvenile' : 'adult', file: `public/aqua/models/fish/${k}.glb`, triangles: g.accessors[g.meshes[0].primitives[0].indices].count / 3, bytes: b.length, bones: g.skins[0].joints.map((i) => g.nodes[i].name), anatomyKind: 'galapagos', textureSize: [m.width, m.height], materials: g.materials.length, skinMeshes: 1, animations: (g.animations ?? []).length,
    sourceSHA256: sha(readFileSync(`public/aqua/fish/${k}.webp`)), sha256: sha(b), geometryAuthoring: meta[family].builder, coordinateSystem: {up: '+Y', front: '+X', origin: 'body center'}, visualApproval: 'user_requested_2026-12-31', approval: 'user_requested_2026-12-31', limits: {triangles: 8000, bytes: 300000},
    compression: {format: 'EXT_meshopt_compression + KHR_mesh_quantization + EXT_texture_webp', tool: 'design/aqua3d-review/glb-compress.mjs', settings: {textureSize: m.width, webpQuality: 90, positionBits: 14, normalBits: 8, uvBits: 12}}, validation: {errors: null, note: '안 돌림 — glTF-Validator 없음(2026-12-03 이후 register.mjs)'}, renderMethod: 'Actual GLTFLoader / WebGL PBR, hash verified', added: '2026-12-31 케이프타운 폴스만 14종(design/aqua3d-review/cape)'};
}
writeFileSync(F, JSON.stringify(j, null, 2) + '\n');
// 관절 수 · 그림 크기 표(assets-compress.test 가 읽는다) — 물고기 틀(뼈 10 · 512px)과 다른 조각 모델
{ const R = `${HERE}/rigs.json`, r = existsSync(R) ? JSON.parse(readFileSync(R, 'utf8')) : {}; for (const k of forms) { const b = readFileSync(`public/aqua/models/fish/${k}.glb`), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); r[k] = {bones: g.skins[0].joints.length, texture: j.models[k].compression.settings.textureSize}; } writeFileSync(R, JSON.stringify(Object.fromEntries(Object.keys(r).sort().map((k) => [k, r[k]])), null, 1) + '\n'); }
{ const D = 'design/AQUARIUM-ART.md'; let s = readFileSync(D, 'utf8'); const L = s.split('\n'), after = (key, row) => { const i = L.findIndex((l) => l.startsWith(`| \`${key}\` |`)); L.splice(i + 1, 0, row); };
  for (const k of fams) { const f = CAPE_FAMILIES.find((x) => x.key === k), has = (x) => L.some((l) => l.startsWith(`| \`${x}\` |`));
    if (!has(`fry_${k}`)) after('juv_hieroglyphic_hawkfish', `| \`fry_${k}\` | ${f.name} 새끼 | Newborn of ${LOOK[k]} — shorter rounder body, bigger head and eyes for its size, softer markings. |`);
    if (!has(`juv_${k}`)) after(`fry_${k}`, `| \`juv_${k}\` | ${f.name} 어린 것 | Half-grown juvenile of ${LOOK[k]} — slimmer, markings not fully set. |`);
    if (!has(k)) after('hieroglyphic_hawkfish', `| \`${k}\` | ${f.name} | ${f.grade} | ${LOOK[k]}. Side view, head RIGHT. |`); }
  writeFileSync(D, L.join('\n')); }
for (const k of fams) execFileSync(process.execPath, ['design/aqua3d-review/tools/register.mjs', '--sheet', `${HERE}/review-${k}.jpg`, '--by', meta[k].builder, k, `juv_${k}`, `fry_${k}`], {stdio: 'inherit'});

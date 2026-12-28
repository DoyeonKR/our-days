// 사진 출처 — photopick.json(종마다 살갗으로 쓴 사진 한 장)에서 앱의 출처 목록(src/lib/photocredits.ts)을 굽고, 모델 안에도 이름 · 조건을 새긴다(2026-12-28)
// node design/aqua3d-review/spots170/credits.mjs          목록만
// node design/aqua3d-review/spots170/credits.mjs --stamp  목록 + public/aqua/models/fish 의 GLB 이름표 · asset.copyright (모델을 다시 구웠으면 이것부터, 그 뒤 해시 맞추기)
import {readFileSync, writeFileSync} from 'node:fs'; import {pathToFileURL} from 'node:url';
const pick = JSON.parse(readFileSync('design/aqua3d-review/spots170/photopick.json', 'utf8'));
const {SPOT_FAMILY_KEYS} = await import(pathToFileURL(process.cwd() + '/src/lib/spotfamilies.ts').href);
/** 작가 이름만 — "(c) 이름, some rights reserved (CC BY-NC)" 꼴을 벗긴다(적는 법을 정해 준 작가 둘은 그대로). 이름을 안 남긴 CC0 는 null */
const who = (s) => { const t = s.replace(/^\(c\)\s*/i, '').replace(/,\s*some rights reserved.*$/i, '').replace(/^User:/, '').replace(/\s*さん\s+/, ' ').trim(); return /^no rights reserved$/i.test(t) ? null : t; };
/** 다른 종 · 표본 사진이면 한 줄 */
const NOTE = {yellowtail_amberjack: '가까운 종(Seriola dorsalis)의 사진', korean_oily_shiner: '일본에 사는 아종의 사진', tripod_fish: '표본 사진', longsnout_prickleback: '표본 사진', common_fangtooth: '표본 사진', spiny_red_gurnard: '박물관 전시물 사진'};
const rows = SPOT_FAMILY_KEYS.map((key) => {
  const p = pick[key]; if (!p?.license || !p.page || !p.by) throw Error(`${key}: 출처가 비었다`);
  if (/ND/.test(p.license)) throw Error(`${key}: 고치면 안 되는 사진(ND)`);
  return {key, by: who(p.by), license: p.license, page: p.page, ...(NOTE[key] ? {note: NOTE[key]} : {})};
});
writeFileSync('src/lib/photocredits.ts', `/** 사진 출처(2026-12-28) — 낚시터에 더한 ${rows.length}종은 실제 사진에서 살갗을 옮겨 지었다. 종마다 사진 한 장의 작가 · 조건 · 자리.
 *  design/aqua3d-review/spots170/credits.mjs 가 photopick.json 에서 굽는다 — 손으로 고치지 않는다.
 *  도감 맨 아래 '사진 출처'(components/PhotoCredits)가 열 때만 받는다 — 첫 화면 · 수조 묶음에 싣지 않는다(photocredits.test) */
export type PhotoCredit = { key: string; by: string | null; license: string; page: string; note?: string };
export const PHOTO_CREDITS: readonly PhotoCredit[] = [
${rows.map((r) => '  ' + JSON.stringify(r).replace(/"(key|by|license|page|note)":/g, ' $1: ').replace(/^\{ /, '{ ').replace(/\}$/, ' },')).join('\n')}
];
/** 조건 이름 → 조건 글이 있는 주소. iNaturalist 는 판 번호를 안 적지만 4.0 을 가리킨다 */
const LICENSE_URL: Readonly<Record<string, string>> = {
  "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "Public domain": "https://creativecommons.org/publicdomain/mark/1.0/",
  "KOGL Type 1": "https://www.kogl.or.kr/info/licenseType1.do",
};
export function licenseUrl(license: string): string {
  const fixed = LICENSE_URL[license]; if (fixed) return fixed;
  const m = /^CC (BY(?:-NC)?(?:-SA)?)(?: (\\d\\.\\d))?$/.exec(license);
  return m ? \`https://creativecommons.org/licenses/\${m[1].toLowerCase()}/\${m[2] ?? "4.0"}/\` : "";
}
/** 화면에 적는 이름 — 우리말이 있는 것만 */
export const licenseName = (license: string) => license === "Public domain" ? "저작권 없음(퍼블릭 도메인)" : license === "KOGL Type 1" ? "공공누리 1유형" : license;
/** 같은 조건으로 나눠야 하는 사진(SA)인가 */
export const shareAlike = (license: string) => /-SA/.test(license);
/** 돈 버는 데 쓰면 안 되는 사진(NC)인가 */
export const nonCommercial = (license: string) => /-NC/.test(license);
`);
console.log('출처', rows.length, 'NC', rows.filter((r) => /NC/.test(r.license)).length, 'SA', rows.filter((r) => /SA/.test(r.license)).length);
if (process.argv.includes('--stamp')) for (const r of rows) for (const a of ['', 'juv_', 'fry_']) {
  const f = `public/aqua/models/fish/${a}${r.key}.glb`, b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  j.asset.copyright = `Skin made from a photo by ${r.by ?? 'an unnamed author'} (${r.license}), cut out, recolored and partly redrawn - ${r.page}${/-SA/.test(r.license) ? ' - this model is shared under the same license' : ''}`;
  j.asset.generator = 'Our Days photo-skin fish (design/aqua3d-review/spots170/build170.mjs) + aqua glb-compress (meshopt/quantize/webp512)';
  for (const x of [...j.nodes, ...j.meshes]) { if (/photo_/.test(x.name ?? '')) x.name = a + r.key; if (x.extras?.aquaGeometry) { x.extras.aquaGeometry = 'part-built photo skin (design/aqua3d-review/spots170/build170.mjs)'; x.extras.source = r.page; } }
  for (const x of j.images ?? []) x.name = `${a}${r.key}_basecolor`;
  let t = Buffer.from(JSON.stringify(j), 'utf8'); if (t.length % 4) t = Buffer.concat([t, Buffer.alloc(4 - t.length % 4, 0x20)]);
  const bin = b.subarray(20 + n), out = Buffer.concat([b.subarray(0, 12), Buffer.alloc(8), t, bin]);
  out.writeUInt32LE(out.length, 8); out.writeUInt32LE(t.length, 12); out.writeUInt32LE(0x4e4f534a, 16); writeFileSync(f, out);
}

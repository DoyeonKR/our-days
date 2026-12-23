// 옛 카드 물고기(옆그림 한 장)를 이 틀로 옮길 때 쓰는 spec 만들기 — 옛 빌더(cardfish)에 손으로 적어 둔 윤곽 · 폭 · 가슴지느러미 값을 이 틀의 칸으로 바꾼다.
//   node design/aqua3d-review/fishframe/card-spec.mjs [--out 폴더] [--jsonl 결과 파일] <key…>     짓고 검사한다(하나라도 실패하면 종료 코드 1)
// 여기서 나온 값은 출발점이다. 옆그림용 specs/<key>.json 이 있으면 그것이 이긴다. 게임 폴더에는 쓰지 않는다.
import {readFileSync, appendFileSync, existsSync} from 'node:fs'; import {createHash} from 'node:crypto'; import {loadCard, bodyOutline} from '../cardfish/outline.mjs'; import {clamp, L3} from './views.mjs';
const D = 'design/aqua3d-review', J = (p) => JSON.parse(readFileSync(p, 'utf8')); let T = null;
/** 옛 빌더의 표들 — 폭 곡선(WC)은 그 파일 안에만 있어 글에서 읽는다 */
function tables() { if (T) return T; const S = {}; for (const x of J(`${D}/expansion4-prompts.json`).species) S[x.key] = x; Object.assign(S, J(`${D}/legacy-volume.json`).species, {leopard_shark: {body: 'shark', widthRatio: .105}, blue_shark: {body: 'shark', widthRatio: .1}, nurse_shark: {body: 'shark', widthRatio: .125}, great_white: {body: 'shark', widthRatio: .16}, kissing_gourami: {body: 'compressed', widthRatio: .14}});
  const M = J(`${D}/models.json`), wc = readFileSync(`${D}/cardfish/build.mjs`, 'utf8').match(/const WC = (\{.*?\]\]\});/); if (!wc) throw Error('cardfish/build.mjs 에서 폭 곡선(WC)을 찾지 못했다'); return T = {S, HINT: J(`${D}/cardfish/hints.json`), WC: Function(`return ${wc[1]}`)(), L: M.models ?? M}; }
const curve = (K, s) => { let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; return L3(K[i][1], K[i + 1][1], clamp((s - K[i][0]) / (K[i + 1][0] - K[i][0]))); };
/** 눈 자리표(eyes.json) — 사람이 그림에 겹쳐 보고 맞다고 한 자리만. src 는 그 그림 파일의 지문이라 다른 그림에는 적용되지 않는다. by: auto = 자동으로 찾은 자리를 눈으로 확인, hand = 손으로 잰 자리 */
let E = null; const eyes = () => E ??= J(`${D}/fishframe/eyes.json`); export const srcId = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 12);
/** 가슴지느러미를 몸에서 눕히는 각도(라디안). 0 이면 세로로 선 판이라 위에서 보면 선으로 보인다 */
export const PEC_TILT = .9;
export async function cardSpec(key) {
  const own = `${D}/fishframe/specs/${key}.json`; if (existsSync(own)) { const f = J(own); if (f.pecSide) return f; } // pecSide 가 없는 specs 는 네 칸 시트용이라 카드 좌표와 안 맞는다
  const {S, HINT, WC, L} = tables(), family = L[key]?.family; if (!family) throw Error(`models.json 에 없는 key: ${key}`);
  const H = {...HINT[family], ...HINT[key]}, s = {body: 'fish', widthRatio: .16, ...S[family], ...H}, o = bodyOutline(await loadCard(key), H), uS = o.uS, u0 = o.ped - (H.back ?? .045), kind = ['disc', 'compressed', 'box', 'blob'].includes(s.body) ? 'fish' : s.body, K = s.wc ?? WC[kind] ?? WC.fish, young = key.startsWith('fry_') ? s.fat?.[1] ?? 1.04 : key.startsWith('juv_') ? s.fat?.[0] ?? 1.02 : 1, wide = ['flat', 'box', 'blob'].includes(s.body) || s.wide, at = (u) => o.at(clamp(u, o.ped, uS));
  const width = [[0, .002]]; for (let i = 0; i <= 16; i++) { const u = L3(o.ped, uS, i / 16), [a, b] = at(u), z = s.widthRatio * young * curve(K, clamp((u - u0) / (uS - u0))) * (s.wk ?? 1); width.push([u, Math.max(.0035, wide ? z : Math.min(z, (b - a) * (s.round ?? 1.02) + .004)) / 2]); } if (uS < 1) width.push([1, .004]);
  const spec = {outline: H, width, pecTilt: PEC_TILT};
  const e = eyes()[key]; if (e && e.src === srcId(`public/aqua/fish/${key}.webp`)) spec.eye = e.eye; // 그림이 바뀌면 눈 자리도 다시 봐야 하므로 쓰지 않는다
  if (H.pecShape) spec.pecSide = [...H.pecShape.top, ...[...H.pecShape.bot].reverse()].map(([u, v]) => [u, v * o.R]);
  else { const pc = H.pec === 0 ? null : H.pec ?? (s.body === 'shark' ? null : [.7, .62, .15, .28, .34]); if (pc) { const [pu, pv, len, ang, wd = .34] = pc, [a, b] = at(pu), ry = L3(a, b, pv), tip = []; for (let i = 0; i < 9; i++) { const q = i / 8 * 2 - 1, an = ang + q * wd, r = len * (1 - .3 * Math.abs(q) ** 2.2 * (q < 0 ? 1.25 : .9)); tip.push([pu - Math.cos(an) * r, ry + q * len * .1 + Math.sin(an) * r]); } spec.pecSide = [[pu + .003, ry - len * .13], ...tip, [pu + .003, ry + len * .13]]; } }
  return spec;
}
if (process.argv[1]?.endsWith('fishframe/card-spec.mjs')) { const {check} = await import('./check.mjs'), a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]; }, OUT = opt('--out', `${D}/out/fishframe-card`), log = opt('--jsonl', null); if (!a.length) { console.log('쓰는 법: node design/aqua3d-review/fishframe/card-spec.mjs [--out 폴더] <key…>'); process.exit(1); } let bad = 0; for (const key of a) { let r; try { r = await check(key, `public/aqua/fish/${key}.webp`, {spec: await cardSpec(key), OUT}); } catch (e) { r = {key, ok: false, no: ['오류: ' + e.message.slice(0, 120)]}; } if (!r.ok) bad++; if (log) appendFileSync(log, JSON.stringify(r) + '\n'); console.log(r.ok ? '통과' : '실패', key, r.no.join(' · ')); } process.exit(bad ? 1 : 0); }

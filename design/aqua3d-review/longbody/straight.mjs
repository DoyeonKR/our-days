// 곧은 긴 물고기(뱀장어 · 곰치 · 갈치 · 산갈치 · 미꾸라지 …)를 마디 14개로 다시 엮는다(2026-12-28) [사용자: "이런것좀 유연하게 해야해"]
//   node design/aqua3d-review/longbody/straight.mjs [--out 폴더] [key…]   → 그다음 tools/register.mjs 로 등록
// 왜: 옛 뼈대는 몸 전체가 6마디라 S 자를 그릴 수 없다 — 온몸이 C 자 막대로 좌우로만 돌았다. 모양 · 무늬는 그대로 두고 뼈와 가중치만 바꾼다.
import {writeModel} from '../galapagos/sculpt/deps.mjs';
import {N_BODY, boneName, byBody, carry, clamp, open} from './kit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish';
/** 머리가 끝나는 자리(코끝에서 몸길이의 몇 배) */
export const NECK = {eel: .15, moray: .16, electric_eel: .14, hairtail: .15, oarfish: .1, gulper_eel: .36, frilled_shark: .18, longsnout_prickleback: .16, water_imugi: .18, loach: .18, eightbarbel_loach: .18, fourline_spined_loach: .18, hankuk_spined_loach: .18, korean_spined_loach: .18, lutheri_spined_loach: .18, naktong_nose_loach: .18, siberian_stone_loach: .2, white_nose_loach: .18};
for (const key of args.length ? args : Object.keys(NECK).flatMap((k) => [k, 'juv_' + k, 'fry_' + k]).filter((k) => k !== 'juv_eel')) { // juv_eel 은 drawn/eel.mjs 가 짓는다(2026-12-29) — 여기서 돌리면 옛 몸이 덮는다
  const M = await open(key), neck = NECK[key.replace(/^(juv|fry)_/, '')], x1 = Math.max(...M.P.map((p) => p[0])), x0 = Math.min(...M.P.map((p) => p[0])), len = x1 - x0, xn = x1 - len * neck, u = (x) => (xn - x) / (xn - x0) * (N_BODY - .4);
  // 몸통 한가운데 높이 — 자리마다 몸통 정점(지느러미 뼈가 아닌 것)의 옆으로 가장 두꺼운 곳. 등 · 배 지느러미까지 넣어 재면 가운데가 한쪽으로 쏠린다
  const fin = M.W.map((w) => ['fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip'].reduce((a, n) => a + (w[n] ?? 0), 0)), mid = (x) => { let s = 0, k = 0; M.P.forEach((p, i) => { const d = Math.abs(p[0] - x) / (len * .05); if (d < 1 && fin[i] < .3) { const q = (1 - d) * (Math.abs(p[2]) + 1e-4) ** 2; s += p[1] * q; k += q; } }); return k ? s / k : 0; };
  const bones = Array.from({length: N_BODY}, (_, k) => { const x = xn - (xn - x0) * k / (N_BODY - .4); return {name: boneName(k), parent: k ? boneName(k - 1) : null, at: [x, mid(x), 0]}; });
  const names = {}; for (const s of ['L', 'R']) for (const t of ['', '_tip']) { const n = `fin_${s}${t}`; if (!M.at[n]) continue; names[n] = bones.length; bones.push({name: n, parent: t ? `fin_${s}` : boneName(clamp(Math.round(u(M.at[n][0])), 0, N_BODY - 1)), at: M.at[n]}); }
  const wts = M.P.map((p, i) => { const m = {}; for (const [n, q] of Object.entries(M.W[i])) if (n in names) m[names[n]] = q; const f = Object.values(m).reduce((a, b) => a + b, 0); for (const [b, q] of byBody(u(p[0]))) m[b] = (m[b] ?? 0) + q * (1 - f); return Object.entries(m).map(([b, q]) => [+b, q]).sort((a, b) => b[1] - a[1]).slice(0, 4); });
  await writeModel({key, mesh: {P: M.P.flat(), N: M.N.flat(), UV: M.UV, I: M.I}, wts, bones, png: M.png, OUT, roughness: M.rough, textureSize: M.size, webpQuality: 94, tune: (m) => { m.pbrMetallicRoughness.metallicFactor = M.metal; m.doubleSided = M.doubleSided; }});
  console.log(key, M.P.length + ' 정점', bones.length + ' 관절', Math.round(carry(`${OUT}/${key}.glb`, M, 'longbody/straight.mjs') / 1024) + 'KB');
}

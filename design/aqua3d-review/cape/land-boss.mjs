// 폴스만의 주인 '폭풍을 부르는 꼬리'를 게임에 넣는다(2026-12-31) — CHROME=… node design/aqua3d-review/cape/land-boss.mjs
// 카드(모델을 찍은 그림) → public/aqua/models/boss → 그림 목록 · 수조 왕관 모습 · 리비전. 다시 돌려도 같은 결과다.
import {readFileSync, writeFileSync, copyFileSync, renameSync} from 'node:fs'; import {createHash} from 'node:crypto'; import {execFileSync} from 'node:child_process';
const K = 'boss_pokpung', tmp = `public/aqua/models/fish/${K}.glb`, out = `public/aqua/models/boss/${K}.glb`;
copyFileSync(`design/aqua3d-review/out/${K}/${K}.glb`, tmp); // 카드 도구는 models/fish 만 읽는다 — 찍고 바로 제자리로 옮긴다
try { execFileSync(process.execPath, ['design/aqua3d-review/tools/card.mjs', K], {stdio: 'inherit'}); } finally { renameSync(tmp, out); }
const edit = (f, has, fn) => { const s = readFileSync(f, 'utf8'), n = fn(s); if (!has.test(n)) throw Error(f + ' 를 못 고쳤다'); if (n !== s) writeFileSync(f, n); };
edit('src/lib/aquaimages.ts', /BOSS_IMAGE_KEYS[^\n]*"boss_pokpung"/, (s) => s.includes(`"${K}"`) ? s : s.replace(/(BOSS_IMAGE_KEYS: ReadonlySet<string> = new Set<string>\(\[[^\]]*)\]/, `$1, "${K}"]`));
edit('src/lib/aqua3d/bosslook.ts', /pokpung: \{/, (s) => /pokpung: \{/.test(s) ? s : s.replace(/(  bingbyeok: \{[^\n]*\n)/, `$1  pokpung: { art: "${K}", model: "${K}" },\n`));
const h = createHash('sha256').update(readFileSync(out)).digest('hex').slice(0, 12);
edit('src/lib/aqua3d/model-revisions.ts', new RegExp(`${K}:'${h}'`), (s) => new RegExp(`${K}:'`).test(s) ? s.replace(new RegExp(`${K}:'[0-9a-f]{12}'`), `${K}:'${h}'`) : s.replace(/( boss_baetmeori:[^\n]*)\n/, `$1${K}:'${h}',\n`));
console.log(K, h);

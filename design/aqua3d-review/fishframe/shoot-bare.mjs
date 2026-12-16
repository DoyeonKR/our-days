// 게임이 모델 위에 덧그리는 얼굴(face-profiles.json)을 끈 채 찍는다 — 입을 판 종의 검수용. src/ 의 파일은 건드리지 않고, 촬영 서버가 나눠 줄 때만 mode 를 none 으로 바꾼다.
//   node design/aqua3d-review/fishframe/shoot-bare.mjs motion key=… (인자는 tools/shoot.mjs 와 같다)
import {readFileSync, writeFileSync, mkdtempSync} from 'node:fs'; import {createRequire} from 'node:module'; import {tmpdir} from 'node:os'; import path from 'node:path'; import {pathToFileURL} from 'node:url';
const src = readFileSync('design/aqua3d-review/tools/shoot.mjs', 'utf8'), sharp = pathToFileURL(createRequire(import.meta.url).resolve('sharp')).href, at = 'let body = await readFile(file);';
if (!src.includes(at)) throw Error('tools/shoot.mjs 가 바뀌었다 — 파일을 나눠 주는 줄을 다시 찾는다');
const out = path.join(mkdtempSync(path.join(tmpdir(), 'bare-')), 'shoot.mjs');
writeFileSync(out, src.replace("from 'sharp'", `from '${sharp}'`).replace(at, at + " if (p.endsWith('/face-profiles.json')) { const all = JSON.parse(body); for (const k of (q.key ?? q.keys ?? '').split(',')) if (all[k]) all[k].mode = 'none'; body = Buffer.from(JSON.stringify(all)); }"));
await import(pathToFileURL(out).href);

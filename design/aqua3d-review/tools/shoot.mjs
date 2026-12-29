// 검수 그림 한 장을 명령 한 줄로(2026-12-03) — 브라우저 창 없이, 실제 게임 코드(glb.ts 의 fishMotion)로 자세를 잡아 찍는다.
//   node design/aqua3d-review/tools/shoot.mjs motion key=marine_iguana pose=rest            쉬는 자세 일곱 방향(옆 · 3/4 · 앞 · 뒤 3/4 · 위 · 아래 · 뒤)
//   node design/aqua3d-review/tools/shoot.mjs motion key=marine_iguana pose=head hh=.3 hy=.1  머리 확대(hh 넓이 · hy 높이 · hx 앞뒤 자리 — 팔이 앞인 두족류는 눈이 가운데쯤이다)
//   node design/aqua3d-review/tools/shoot.mjs motion key=marine_iguana pose=walk speed=.3 per=1 n=8   걷기 한 바퀴(per 초)를 n 칸
//   node design/aqua3d-review/tools/shoot.mjs motion key=marine_iguana pose=swim speed=.45 n=8
//     set=jet:1,ground:1 길이 넘기는 값을 직접 · view='옆|위|앞|3/4|뒤 3/4|아래 3/4' 보는 방향 · warm=20 그 초만큼 먼저 돌린다 · fam=giant_squid 움직임 계열을 직접(key 가 계열 이름이 아닌 주인 모델)
//   node design/aqua3d-review/tools/shoot.mjs survey keys=otter,sea_otter,walrus [land=1] [top=1]     여러 종을 한 줄씩
//   node design/aqua3d-review/tools/shoot.mjs jaw keys=orca,great_white [cols=2] [hw=1]     입을 벌린 모습(다문 · 반쯤 · 활짝 · 활짝 앞 3/4)
//   node design/aqua3d-review/tools/shoot.mjs duelart what=crab|eel|puff alpha=1 out=duel-crab     대결에서 릴에 붙는 것의 투명 그림(alpha=1 이면 바탕을 깔지 않고 .webp 로)
// 그 밖에: dir=/design/…/폴더(아직 게임에 안 넣은 GLB) · cell=칸 크기 · cols=줄마다 칸 · half=보이는 반폭 · out=파일 이름
// 결과는 design/aqua3d-review/out/<이름>.jpg(깃에 안 올라간다). 크롬이나 엣지가 있어야 한다(CHROME 환경 변수로 경로를 줄 수 있다).
import http from 'node:http';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {existsSync, mkdtempSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {stripTypeScriptTypes} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd(), OUT = path.join(root, 'design/aqua3d-review/out'), [page, ...rest] = process.argv.slice(2);
if (!['motion', 'survey', 'jaw', 'duelart'].includes(page)) throw Error('첫 인자는 motion · survey · jaw · duelart');
const q = Object.fromEntries(rest.map((a) => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; }));
const name = q.out ?? `${(q.key ?? q.keys ?? 'x').split(',')[0]}-${page === 'jaw' ? 'jaw' : page === 'survey' ? 'survey' + (q.land ? '-land' : '') : q.pose ?? 'all'}`; delete q.out;
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm'};
let done; const saved = new Promise((r) => { done = r; });
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname);
  try {
    if (p === '/save/shot.webp') { const ch = []; for await (const c of req) ch.push(c); res.end('ok'); done(Buffer.concat(ch)); return; }
    if (p === '/note') { const ch = []; for await (const c of req) ch.push(c); res.end('ok'); console.log(Buffer.concat(ch).toString()); return; } // 그림 말고 숫자도 돌려준다(jaw 의 눈금 자리)
    if (p === '/fail') { const ch = []; for await (const c of req) ch.push(c); res.end('ok'); done(Error(Buffer.concat(ch).toString())); return; }
    const file = path.join(root, p); if (!file.startsWith(root)) throw Error('path'); let body = await readFile(file); const ext = path.extname(file);
    if (ext === '.ts') body = Buffer.from(stripTypeScriptTypes(body.toString('utf8'))); res.writeHead(200, {'content-type': types[ext] ?? 'application/octet-stream', 'cache-control': 'no-store'}); res.end(body);
  } catch (e) { res.writeHead(404); res.end(String(e)); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((f) => f && existsSync(f));
if (!exe) throw Error('크롬 · 엣지를 못 찾았다 — CHROME=경로 로 알려 준다');
const link = `http://127.0.0.1:${server.address().port}/design/aqua3d-review/tools/${page}.html?${new URLSearchParams({...q, save: 'shot.webp'})}`;
const ch = spawn(exe, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'shoot-'))}`, link], {stdio: 'ignore'});
const t = setTimeout(() => done(Error('120초 안에 그림이 안 왔다 — 모델 경로 · 뼈 이름을 본다')), 120000), r = await saved; clearTimeout(t); ch.kill(); server.close(); server.closeAllConnections?.();
if (r instanceof Error) { console.error(r.message); process.exit(1); }
await mkdir(OUT, {recursive: true}); const im = sharp(r), m = await im.metadata(); if (q.alpha) { await writeFile(path.join(OUT, `${name}.webp`), r); console.log(`design/aqua3d-review/out/${name}.webp  ${m.width}×${m.height}`); process.exit(0); } const file = path.join(OUT, `${name}.jpg`); await writeFile(file, await im.flatten({background: '#8fa9b4'}).jpeg({quality: 90}).toBuffer());
console.log(`design/aqua3d-review/out/${name}.jpg  ${m.width}×${m.height}`); process.exit(0);

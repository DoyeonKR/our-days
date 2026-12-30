// 건진 유물 그림 굽기(2026-12-30, README 10.132) — relic-models.mjs 의 3D 모형을 창 없는 크롬으로 찍어 public/voyage/relics/<key>.webp(224px · 투명)로 적는다.
//   node design/voyage-models/relic-photos.mjs            열두 가지 모두
//   node design/voyage-models/relic-photos.mjs bell sword  고른 것만
// 크롬이나 엣지가 있어야 한다(CHROME 환경 변수로 경로를 줄 수 있다).
import http from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {existsSync, mkdtempSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd(), out = path.join(root, 'public/voyage/relics'), want = process.argv.slice(2);
await mkdir(out, {recursive: true});
const page = `<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script>const bad=(m)=>fetch('/fail',{method:'PUT',body:String(m)});addEventListener('unhandledrejection',(e)=>bad(e.reason?.stack??e.reason));addEventListener('error',(e)=>bad(e.message));</script>
<script type="module">import {RELICS,shoot} from '/design/voyage-models/relic-models.mjs';const want=${JSON.stringify(want)};
for(const k of Object.keys(RELICS))if(!want.length||want.includes(k))await fetch('/save/'+k,{method:'PUT',body:await shoot(k,672)});await fetch('/done');</script>`;
let done; const over = new Promise((r) => { done = r; }), jobs = [], read = async (q) => { const ch = []; for await (const c of q) ch.push(c); return Buffer.concat(ch); };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    if (p === '/') { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end(page); return; }
    if (p === '/done') { res.end('ok'); done(); return; }
    if (p === '/fail') { const m = String(await read(req)); res.end('ok'); done(Error(m)); return; }
    if (p.startsWith('/save/')) { const k = path.basename(p), b = await read(req); jobs.push(sharp(b).resize(224, 224, {kernel: 'lanczos3'}).webp({quality: 84, alphaQuality: 90}).toFile(path.join(out, `${k}.webp`)).then((i) => console.log(k, i.size))); res.end('ok'); return; }
    const file = path.join(root, p); if (!file.startsWith(root)) throw Error('path'); const body = await readFile(file); res.writeHead(200, {'content-type': 'text/javascript'}); res.end(body);
  } catch (e) { res.writeHead(404); res.end(String(e)); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const exe = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((x) => x && existsSync(x));
if (!exe) throw Error('크롬 · 엣지를 못 찾았다 — CHROME=경로 로 알려 준다');
const ch = spawn(exe, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'relic-'))}`, `http://127.0.0.1:${server.address().port}/`], {stdio: 'ignore'});
const t = setTimeout(() => done(Error('90초 안에 그림이 다 오지 않았다')), 90000), err = await over; clearTimeout(t); ch.kill(); await Promise.all(jobs); server.close(); server.closeAllConnections?.();
if (err) { console.error(err.message); process.exit(1); } process.exit(0);

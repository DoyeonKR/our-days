// 카드 그림을 모델에서 찍기(2026-12-04) — 브라우저 창 없이 한 줄로. 수조의 3D 와 2D 카드가 같은 그림이 된다.
//   node design/aqua3d-review/tools/card.mjs emperor_penguin juv_emperor_penguin fry_emperor_penguin
// 보는 쪽을 바꾸려면 cam=x,y,z(기본 .22,.2,1 — 조금 위 · 앞). 납작하거나 위에서 봐야 알아보는 몸은 위로 더 든다(톱상어 cam=.3,.85,1)
// public/aqua/models/fish/<key>.glb 를 찍어 polar/cards/card-<key>.png 에 남기고 public/aqua/fish/<key>.webp(512) · sm/<key>.webp(192)를 쓴다.
// 그다음 register.mjs(해시 · profiles · 승인 목록)를 돌린다 — 그림을 바꾸고 안 돌리면 그 모습이 수조에서 빠진다. 크롬이나 엣지가 있어야 한다(CHROME 환경 변수로 경로를 줄 수 있다).
import {spawn, spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
const cam = process.argv.slice(2).find((a) => a.startsWith('cam=')), keys = process.argv.slice(2).filter((a) => a !== cam); if (!keys.length) throw Error('key… 를 준다');
const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p)); if (!exe) throw Error('크롬 · 엣지를 못 찾았다 — CHROME=경로');
const shot = (k) => `design/aqua3d-review/ceph-v3/card-${k}.png`; for (const k of keys) rmSync(shot(k), {force: true});
const port = 3300 + (process.pid % 500), srv = spawn(process.execPath, ['design/aqua3d-review/ceph-v3/serve.mjs', String(port)], {stdio: ['ignore', 'pipe', 'inherit']}); await new Promise((r) => srv.stdout.once('data', r));
const ch = spawn(exe, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'card-'))}`, `http://localhost:${port}/design/aqua3d-review/ceph-v3/review.html?card=${keys.join(',')}${cam ? '&' + cam : ''}`], {stdio: 'ignore'});
const t0 = Date.now(); while (!keys.every((k) => existsSync(shot(k)))) { if (Date.now() - t0 > 180000) { ch.kill(); srv.kill(); throw Error('180초 안에 안 왔다: ' + keys.filter((k) => !existsSync(shot(k)))); } await new Promise((r) => setTimeout(r, 300)); }
await new Promise((r) => setTimeout(r, 500)); ch.kill(); srv.kill();
process.exit(spawnSync(process.execPath, ['design/aqua3d-review/polar/cards-to-art.mjs', ...keys], {stdio: 'inherit'}).status ?? 1);

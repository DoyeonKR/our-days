// Aqua 3D 스튜디오 전용 로컬 서버 (2026-12-15)
//   npm run studio   또는   node design/aqua3d-review/tools/studio-serve.mjs [포트]
//   브라우저에서 http://localhost:4610 으로 열면 실제 게임 엔진(src/lib/aqua3d/)으로 모든 GLB 모델과 기준 시트를 실시간 검수 · 튜닝할 수 있다.
import http from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';

const root = process.cwd();
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 4610);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.ts': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
};

const SHEET_DIRS = [
  { group: 'galapagos', dir: 'design/aqua3d-review/galapagos/sheets' },
  { group: 'polar', dir: 'design/aqua3d-review/polar/sheets' },
  { group: 'mammals', dir: 'design/aqua3d-review/mammals/sheets' },
  { group: 'whales', dir: 'design/aqua3d-review/whales/sheets' },
  { group: 'classic', dir: 'design/aqua3d-review/classic/sheets' },
  { group: 'imugi', dir: 'design/aqua3d-review/imugi/sheets' },
  { group: 'boss', dir: 'design/aqua3d-review/boss-refs' },
];

async function buildCatalog() {
  const sheetMap = new Map();
  for (const { group, dir } of SHEET_DIRS) {
    const abs = path.join(root, dir);
    if (!existsSync(abs)) continue;
    for (const f of await readdir(abs)) {
      if (!f.endsWith('-sheet.png')) continue;
      const key = f.replace(/-sheet\.png$/, '');
      if (!sheetMap.has(key)) sheetMap.set(key, { url: `/${dir}/${f}`, group });
    }
  }

  const fishDir = path.join(root, 'public/aqua/models/fish');
  const files = (await readdir(fishDir)).filter((f) => f.endsWith('.glb')).sort();
  const families = new Map();

  for (const f of files) {
    const key = f.replace(/\.glb$/, '');
    const stage = key.startsWith('fry_') ? 'fry' : key.startsWith('juv_') ? 'juv' : 'adult';
    const family = key.replace(/^(fry|juv)_/, '');
    const st = await stat(path.join(fishDir, f));
    if (!families.has(family)) {
      const sh = sheetMap.get(family) ?? null;
      families.set(family, {
        family,
        group: sh?.group ?? (family.startsWith('boss_') ? 'boss' : 'other'),
        sheet: sh?.url ?? null,
        stages: {},
      });
    }
    families.get(family).stages[stage] = {
      key,
      url: `/public/aqua/models/fish/${f}`,
      sizeKB: Math.round((st.size / 1024) * 10) / 10,
    };
  }

  const items = [...families.values()].sort((a, b) => a.family.localeCompare(b.family));
  return { totalFamilies: items.length, totalModels: files.length, items };
}

// 이 컴퓨터에서만 연다(127.0.0.1) · 스튜디오가 쓰는 폴더만 내준다 (2026-12-16)
//   예전엔 0.0.0.0 으로 레포 전체를 내줘서, 켜 둔 동안 같은 네트워크에서 android/keystore.properties(앱 서명 키 암호) · .env.local 까지 받을 수 있었다.
const SERVE = ['src/lib/', 'public/', 'design/aqua3d-review/', 'node_modules/three/'];
const PRIVATE = ['design/aqua3d-review/yujin/source/', 'design/aqua3d-review/yujin/ref/'];
function allowed(urlPath) {
  const rel = path.relative(root, path.resolve(root, '.' + urlPath)).split(path.sep).join('/');
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.split('/').some((s) => /^\.|[. ]$|[:~]/.test(s))) return null;
  const low = rel.toLowerCase();
  return SERVE.some((d) => low.startsWith(d)) && !PRIVATE.some((d) => low.startsWith(d)) ? path.join(root, rel) : null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const p = decodeURIComponent(url.pathname);
  try {
    if (p === '/' || p === '/studio') {
      const html = await readFile(path.join(root, 'design/aqua3d-review/tools/studio.html'));
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(html);
      return;
    }
    if (p === '/api/catalog') {
      const data = await buildCatalog();
      res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
      res.end(JSON.stringify(data));
      return;
    }

    const file = allowed(p);
    if (!file) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    let body = await readFile(file);
    const ext = path.extname(file);
    if (ext === '.ts') {
      body = Buffer.from(stripTypeScriptTypes(body.toString('utf8')));
    }
    res.writeHead(200, {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch (e) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(`Not found: ${p} (${e instanceof Error ? e.message : String(e)})`);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Aqua 3D Studio running at http://localhost:${PORT}`);
});

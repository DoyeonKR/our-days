// 두족류 v3 검수 시트 — 옛 모델(ceph-v3/old)과 새 모델을 같은 배율 · 같은 빛으로 다섯 방향에서. motion 은 실제 게임 코드(glb.ts fishMotion + 팔 셰이더)로 자세를 잡고 그린다.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const qs = new URLSearchParams(location.search), status = document.querySelector('#status'), out = document.querySelector('#out');
const newDir = qs.get('dir') ?? '/public/aqua/models/fish', oldDir = qs.get('old') ?? '/design/aqua3d-review/ceph-v3/old';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), CELL = +(qs.get('cell') ?? 220);
const VIEWS = {side: [0, 0, 1], top: [0, 1, .001], front: [1, 0, 0], oblique: [1, .6, 1.3], tank: [.35, .42, 1]};
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setSize(CELL, CELL); renderer.toneMapping = T.NeutralToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
const errors = []; const origErr = console.error; console.error = (...a) => { errors.push(a.join(' ').slice(0, 300)); origErr(...a); };
function scene() { const s = new T.Scene(); s.background = new T.Color(0x8fa9b4); s.add(new T.HemisphereLight(0xe8f3ff, 0x666953, 1.6)); const d = new T.DirectionalLight(0xfff0dc, 2); d.position.set(2, 5, 4); s.add(d); const f = new T.DirectionalLight(0xa2d8e2, .7); f.position.set(-3, 2, -5); s.add(f); return s; }
// 게임과 같은 텍스처 비등방 필터(scene.ts applyTweak → color-quality modelTextureQuality, 최대 8) — 빼면 길쭉한 팔 띠 uv 가 밉맵에서 뭉개져 실제보다 밋밋하게 보였다(2026-11-18 2차)
const ANISO = Math.max(1, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
async function load(url) { const bytes = await (await fetch(url, {cache: 'no-store'})).arrayBuffer(), sc = (await loader.parseAsync(bytes, '/')).scene; sc.traverse((o) => { if (o.material?.map) { o.material.map.anisotropy = ANISO; o.material.map.needsUpdate = true; } }); return sc; }
function shot(sc, center, dir, half = 1.2) {
  const cam = new T.OrthographicCamera(-half, half, half, -half, .01, 100); if (dir[1] > .9) cam.up.set(0, 0, -1);
  cam.position.copy(center).add(new T.Vector3(...dir).normalize().multiplyScalar(10)); cam.lookAt(center); renderer.render(sc, cam); return renderer.domElement;
}
function skinnedBox(root) { root.updateMatrixWorld(true); const b = new T.Box3(), v = new T.Vector3(); root.traverse((o) => { if (o.isSkinnedMesh) for (let i = 0; i < o.geometry.attributes.position.count; i++) b.expandByPoint(o.getVertexPosition(i, v)); }); return b; }
// Image.decode() 는 숨은 탭에서 멈출 때가 있어 비트맵으로 바로 푼다
async function img(src) { return createImageBitmap(await (await fetch(src, {cache: 'no-store'})).blob()); }
function label(ctx, x, y, t) { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x, y, ctx.measureText(t).width + 10, 20); ctx.fillStyle = '#fff'; ctx.fillText(t, x + 5, y + 15); }
async function save(canvas, name) { const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', .9)); await fetch('/save/' + name, {method: 'PUT', body: blob}); }

async function sheet(keys, name) {
  const cols = 1 + Object.keys(VIEWS).length, cv = document.createElement('canvas'); cv.width = cols * CELL; cv.height = keys.length * 2 * CELL; const ctx = cv.getContext('2d'); ctx.font = '13px system-ui';
  let r = 0;
  for (const key of keys) {
    const ref = await img(`/public/aqua/fish/${key}.webp`);
    for (const [tag, dir] of [['옛', oldDir], ['새', newDir]]) {
      ctx.fillStyle = '#8fa9b4'; ctx.fillRect(0, r * CELL, CELL, CELL); ctx.drawImage(ref, 0, r * CELL, CELL, CELL);
      const m = await load(`${dir}/${key}.glb`), sc = scene(); sc.add(m); const box = skinnedBox(m), c = box.getCenter(new T.Vector3());
      Object.entries(VIEWS).forEach(([v, d], i) => { ctx.drawImage(shot(sc, c, d), (i + 1) * CELL, r * CELL); if (r === 0 || r === 1) label(ctx, (i + 1) * CELL + 4, r * CELL + 4, v); });
      label(ctx, 4, r * CELL + 4, `${key} · ${tag}`); r++;
    }
  }
  out.append(cv); if (qs.get('save')) await save(cv, name + '.webp');
}

// 머리 확대(2026-11-24 바다코끼리 · 황제펭귄) — 앞 · 비스듬한 앞 · 옆 · 위, 머리 쪽(+X 끝)을 가운데로
async function closeup(keys, name) {
  const views = [["front", [1, .08, 0]], ["3/4", [1, .35, .9]], ["side", [0, .05, 1]], ["top", [.3, 1, .001]]];
  const cv = document.createElement("canvas"); cv.width = views.length * CELL; cv.height = keys.length * CELL; const ctx = cv.getContext("2d"); ctx.font = "13px system-ui";
  let r = 0;
  for (const key of keys) {
    const m = await load(`${newDir}/${key}.glb`), sc = scene(); sc.add(m); const box = skinnedBox(m), c = new T.Vector3(box.max.x - .36, (box.min.y + box.max.y) / 2 - .05, 0);
    views.forEach(([v, d], i) => { ctx.drawImage(shot(sc, c, d, .5), i * CELL, r * CELL); label(ctx, i * CELL + 4, r * CELL + 4, key + " · " + v); });
    r++;
  }
  out.append(cv); if (qs.get("save")) await save(cv, name + ".webp");
}

// 카드 그림(2026-11-24) — 모델을 조금 위 · 앞에서 비스듬히 본 옆모습으로, 투명 바탕 1024 PNG(card-<key>.png). 2D 카드 그림이 3D 모델과 같게
async function card(keys) {
  const r2 = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}); r2.setSize(1024, 1024); r2.toneMapping = T.NeutralToneMapping; r2.outputColorSpace = T.SRGBColorSpace; r2.setClearColor(0x000000, 0);
  for (const key of keys) {
    const m = await load(`${newDir}/${key}.glb`), sc = scene(); sc.background = null; sc.add(m); const box = skinnedBox(m), c = box.getCenter(new T.Vector3()), half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * .56;
    const cam = new T.OrthographicCamera(-half, half, half, -half, .01, 100); cam.position.copy(c).add(new T.Vector3(...(new URLSearchParams(location.search).get('cam') ?? '.22,.2,1').split(',').map(Number)).normalize().multiplyScalar(10)); cam.lookAt(c); r2.render(sc, cam);
    const blob = await new Promise((r) => r2.domElement.toBlob(r, "image/png")); await fetch("/save/card-" + key + ".png", {method: "PUT", body: blob});
  }
}

// 기준 그림 없이 다섯 방향(2026-11-25 남극 10종 — 카드 그림을 찍기 전 모델만 본다)
async function views(keys, name) {
  const cv = document.createElement('canvas'), V = Object.entries(VIEWS); cv.width = V.length * CELL; cv.height = keys.length * CELL; const ctx = cv.getContext('2d'); ctx.font = '13px system-ui';
  let r = 0;
  for (const key of keys) {
    const m = await load(`${newDir}/${key}.glb`), sc = scene(); sc.add(m); const c = skinnedBox(m).getCenter(new T.Vector3());
    V.forEach(([v, d], i) => { ctx.drawImage(shot(sc, c, d), i * CELL, r * CELL); label(ctx, i * CELL + 4, r * CELL + 4, key + ' · ' + v); }); r++;
  }
  out.append(cv); if (qs.get('save')) await save(cv, name + '.webp');
}

async function motion(keys, name) {
  const {fishMotion} = await import('/src/lib/aqua3d/glb.ts');
  const {WATER_LIGHT} = await import('/src/lib/aqua3d/waterlight.ts');
  // ?paddle=1 — 헤엄(북극곰 개헤엄 등) 한 바퀴를 고르게 나눈 칸(2026-11-25)
  // ?land=1 — 펭귄이 땅 위에 서서(upright) 걷는 칸(2026-11-26)
  const poses = qs.get('land') ? [['서 있기', 4, {upright: 1, speed: 0, amp: .12, effort: .12, hover: 1, ground: 1}], ...[0, .12, .24, .36, .48].map((t) => [`걷기 t=${t}`, 6 + t, {upright: 1, speed: .3, amp: .12, effort: .12, hover: 1, ground: 1}])] : qs.get('paddle') ? [0, .15, .3, .45, .6, .75].map((t) => [`헤엄 t=${t}`, 4 + t, {amp: 1, speed: .4, effort: 1}]) : [['쉼 t=0', 0, {}], ['기어감 t=1.7', 1.7, {amp: 1}], ['기어감 t=3.1', 3.1, {amp: 1}], ['물 뿜기', 5.2, {rev: 1, jet: 1, amp: 1}], ['미끄러진 끝(펴기)', 6.4, {rev: 1, jet: 0, amp: .3}]];
  const views = qs.get('land') ? [['옆', [0, .05, 1]], ['앞', [1, .1, .001]], ['비스듬히', [1, .3, 1.3]]] : qs.get('paddle') ? [['옆', [0, .05, 1]], ['비스듬히', [1, .3, 1.3]], ['아래', [.2, -1, .4]]] : [['비스듬히', [1, .6, 1.3]], ['위', [0, 1, .001]], ['수조', [.35, .42, 1]]];
  const cv = document.createElement('canvas'); cv.width = poses.length * CELL; cv.height = keys.length * views.length * CELL; const ctx = cv.getContext('2d'); ctx.font = '13px system-ui';
  let row = 0;
  for (const key of keys) {
    const family = key.replace(/^(fry|juv)_/, ''), m = await load(`${newDir}/${key}.glb`), sc = scene(); sc.add(m);
    const anim = fishMotion(m, family, key), c0 = skinnedBox(m).getCenter(new T.Vector3());
    for (const [vn, vd] of views) {
      poses.forEach(([pn, t, pose], i) => {
        // 박자는 물속 시계(aquaTime)로 — 프레임 사이 dt 를 위해 앞에서 몇 번 돌린다
        for (let k = qs.get('land') ? 90 : 8; k >= 0; k--) { WATER_LIGHT.aquaTime.value = t - k / 30; anim(t - k / 30, 1, {...pose, dt: 1 / 30}); }
        m.updateMatrixWorld(true); ctx.drawImage(shot(sc, qs.get('land') ? skinnedBox(m).getCenter(new T.Vector3()) : c0, vd, 1.25), i * CELL, row * CELL);
        label(ctx, i * CELL + 4, row * CELL + 4, `${key} · ${vn} · ${pn}`);
      });
      row++;
    }
  }
  out.append(cv); if (qs.get('save')) await save(cv, name + '.webp');
}

try {
  if (qs.get('sheet')) await sheet(qs.get('sheet').split(','), qs.get('name') ?? 'review');
  if (qs.get('close')) await closeup(qs.get('close').split(','), qs.get('name') ?? 'review-close');
  if (qs.get('views')) await views(qs.get('views').split(','), qs.get('name') ?? 'review-views');
  if (qs.get('card')) await card(qs.get('card').split(','));
  if (qs.get('motion')) await motion(qs.get('motion').split(','), qs.get('name') ?? 'review-motion');
  status.textContent = 'done' + (errors.length ? '\nERRORS:\n' + errors.join('\n') : '');
} catch (e) { status.textContent = 'FAIL ' + (e.stack ?? e) + '\n' + errors.join('\n'); }

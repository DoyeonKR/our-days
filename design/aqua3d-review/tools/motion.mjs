// 한 종을 자세히(2026-12-03) — 쉬는 자세 일곱 방향 · 머리 확대 · 걷기 · 헤엄 칸칸이를 실제 게임 코드(glb.ts fishMotion)로. tools/shoot.mjs 가 연다
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const qs = new URLSearchParams(location.search), status = document.querySelector('#status'), out = document.querySelector('#out');
const key = qs.get('key') ?? 'polar_bear', dir = qs.get('dir') ?? '/public/aqua/models/fish', CELL = +(qs.get('cell') ?? 300), pose = qs.get('pose') ?? 'all';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), family = qs.get('fam') ?? key.replace(/^(fry|juv)_/, '');
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setSize(CELL, CELL); renderer.toneMapping = T.NeutralToneMapping;
const sc = new T.Scene(); sc.background = new T.Color(qs.get('bg') ? '#' + qs.get('bg') : 0x8fa9b4);
{ const h = new T.HemisphereLight(0xe8f3ff, 0x666953, 1.6), d = new T.DirectionalLight(0xfff0dc, 2), f = new T.DirectionalLight(0xa2d8e2, .7); d.position.set(2, 5, 4); f.position.set(-3, 2, -5); sc.add(h, d, f); }
const V = {'옆': [0, .03, 1], '3/4': [1, .35, 1.1], '앞': [1, .12, .001], '뒤 3/4': [-1, .4, .9], '위': [0, 1, .001], '아래': [.1, -1, .25], '뒤': [-1, .15, .001]};
function shot(c, d, half) { const cam = new T.OrthographicCamera(-half, half, half, -half, .01, 100); if (Math.abs(d[1]) > .9) cam.up.set(0, 0, -1); cam.position.copy(c).add(new T.Vector3(...d).normalize().multiplyScalar(10)); cam.lookAt(c); renderer.render(sc, cam); return renderer.domElement; }
const v3 = new T.Vector3();
function box(root) { root.updateMatrixWorld(true); const b = new T.Box3(); root.traverse((o) => { if (o.isSkinnedMesh) for (let i = 0; i < o.geometry.attributes.position.count; i++) b.expandByPoint(o.getVertexPosition(i, v3)); }); return b; }
const res = await fetch(`${dir}/${key}.glb`, {cache: 'no-store'}); if (!res.ok) throw Error(`${dir}/${key}.glb 가 없다`);
const bytes = await res.arrayBuffer(), m = (await loader.parseAsync(bytes, '/')).scene; sc.add(m);
m.traverse((o) => { if (o.material?.map) { o.material.map.anisotropy = 8; } if (qs.get('wire') && o.material) o.material.wireframe = true; if (qs.get('clay') && o.material) { o.material.map = null; o.material.color.set(0xcfc8bb); } });
// stand=1 — 게임처럼 세운다(해파리 · 해마) · 투명 재질의 깊이도 게임처럼. jet=초 — 해파리 갓 박자(habits.jetAt). drift=몸길이/초 — 옆으로 흘려보낸다
if (qs.get('stand')) { const {glbUpright} = await import('/src/lib/aqua3d/anatomy.ts'), {prepareFishSource} = await import('/src/lib/aqua3d/glb.ts'), {fishShading} = await import('/src/lib/aqua3d/post.ts'); m.rotation.z = glbUpright(family, key); prepareFishSource(m, key); fishShading(m); m.updateMatrixWorld(true); }
if (qs.get('flip')) { m.rotation.x = Math.PI; m.updateMatrixWorld(true); } // flip=1 — 해달처럼 엔진이 뒤집은 몸(course.belly)
if (qs.get('water')) { const w = new T.Mesh(new T.BoxGeometry(6, 3, 6), new T.MeshBasicMaterial({color: 0x2f7f98, transparent: true, opacity: .34, depthWrite: false})); w.position.y = +qs.get('water') - 1.5; w.renderOrder = 9; sc.add(w); } // water=높이 — 수면(이 아래는 물빛). 누운 해달의 발이 물 위로 나오는지
const JET = +(qs.get('jet') ?? 0), DRIFT = +(qs.get('drift') ?? 0);
const cells = []; const add = (img, t) => { const c = document.createElement('canvas'); c.width = c.height = CELL; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.font = '13px system-ui'; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(4, 4, x.measureText(t).width + 10, 20); x.fillStyle = '#fff'; x.fillText(t, 9, 19); cells.push(c); };
const COLS = +(qs.get('cols') ?? 4), HALF = +(qs.get('half') ?? 1.15);
const c0 = box(m).getCenter(new T.Vector3());
try {
  if (pose === 'rest' || pose === 'all') for (const [n, d] of Object.entries(V)) add(shot(c0, d, HALF), `쉬는 자세 · ${n}`);
  if (pose === 'head') { const b = box(m), c = new T.Vector3(qs.get('hx') ? +qs.get('hx') : b.max.x - .26, (qs.get('hy') ? +qs.get('hy') : c0.y + .25), 0); for (const [n, d] of Object.entries({'앞': [1, .05, 0], '3/4': [1, .25, .9], '옆': [0, .03, 1], '위': [.15, 1, .001], '뒤 3/4': [-1, .4, 1], '아래 3/4': [1, -.5, .6]})) add(shot(c, d, +(qs.get('hh') ?? .42)), `머리 · ${n}`); }
  if (['walk', 'swim', 'all', 'land'].includes(pose)) {
    const {fishMotion} = await import('/src/lib/aqua3d/glb.ts'), {WATER_LIGHT} = await import('/src/lib/aqua3d/waterlight.ts');
    const anim = fishMotion(m, family, key); let t = 2;
    const run = (sec, p) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { t += 1 / 60; WATER_LIGHT.aquaTime.value = t; if (JET) { const th = t / JET % 1, g = th < .3 ? th / .3 * .5 : .5 + (th - .3) / .7 * .5; p = {...p, pulse: Math.cos(g * Math.PI * 2)}; } if (DRIFT) m.position.x += DRIFT * 2 / 60; anim(t, 1, {dt: 1 / 60, effort: 1, ...p}); } };
    // 뭍에서 하는 짓(?pose=land) — 서 있기 · 냄새 맡기 · 일어서기(오르는 중 · 다 선 때) · 고개 돌리기 · 몸 털기
    if (pose === 'land') { const G = (o) => ({land: 1, amp: .4, speed: 0, gait: {f: 1, h: 1, dive: 0, look: 0, sniff: 0, rear: 0, shake: 0, gf: 0, gh: 0, ...o}}); run(2, G({})); for (const [n, o] of [['서 있기', {}], ['냄새', {sniff: 1}], ['일어서기 반', {rear: .5}], ['일어서기', {rear: 1}], ['고개 왼쪽', {look: 1.6}], ['고개 오른쪽', {look: -1.6}], ['털기 1', {shake: .4}], ['털기 2', {shake: .44}]]) { run(1, G(o)); m.updateMatrixWorld(true); const b = box(m); for (const [vn, vd] of [['옆', V['옆']], ['3/4', V['3/4']]]) add(shot(new T.Vector3(c0.x, b.min.y + HALF * .8, 0), vd, HALF), `${n} · ${vn}`); } }
    const kinds = pose === 'land' ? [] : pose === 'all' ? ['walk', 'swim'] : [pose];
    for (const k of kinds) {
      const p = k === 'walk' ? {land: 1, upright: 1, amp: .4, speed: +(qs.get('speed') ?? .35), hover: 0} : {land: 0, amp: 1, speed: +(qs.get('speed') ?? .45), hover: 0};
      for (const kv of (qs.get('set') ?? '').split(',').filter(Boolean)) { const [a, b] = kv.split(':'); p[a] = +b; } // set=jet:1,ground:1 — 길이 넘기는 값을 직접 준다
      const W = {옆: V['옆'], 앞: V['앞'], 위: V['위'], '3/4': V['3/4'], '뒤 3/4': V['뒤 3/4'], '아래 3/4': [.8, -.7, 1]}, want = (qs.get('view') ?? '').split('|').filter((x) => W[x]);
      run(+(qs.get('warm') ?? 3), p); const N = +(qs.get('n') ?? 8), per = +(qs.get('per') ?? (k === 'walk' ? 1.8 : 1.4));
      for (const [vn, vd] of want.length ? want.map((x) => [x, W[x]]) : k === 'walk' ? [['옆', V['옆']], ['뒤 3/4', V['뒤 3/4']]] : [['옆', V['옆']], ['아래 3/4', [.8, -.7, 1]]]) for (let i = 0; i < N; i++) { run(per / N, p); m.updateMatrixWorld(true); const b = box(m); add(shot(qs.get('stand') ? new T.Vector3(c0.x + m.position.x, c0.y, 0) : new T.Vector3(c0.x, b.min.y + HALF * .62, 0), vd, HALF), `${k === 'walk' ? '걷기' : '헤엄'} ${vn} ${i + 1}/${N}`); }
    }
  }
  const cv = document.createElement('canvas'); cv.width = COLS * CELL; cv.height = Math.ceil(cells.length / COLS) * CELL; const x = cv.getContext('2d'); cells.forEach((c, i) => x.drawImage(c, (i % COLS) * CELL, Math.floor(i / COLS) * CELL)); out.append(cv);
  if (qs.get('save')) { const blob = await new Promise((r) => cv.toBlob(r, 'image/webp', .9)); await fetch('/save/' + qs.get('save'), {method: 'PUT', body: blob}); }
  status.textContent = 'done';
} catch (e) { status.textContent = 'FAIL ' + (e.stack ?? e); if (qs.get('save')) fetch('/fail', {method: 'PUT', body: status.textContent}); }

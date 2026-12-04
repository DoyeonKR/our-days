// 여러 종을 한 장에(2026-12-03) — 줄마다 한 종: 쉬는 자세 옆 · 위 · 앞 · 3/4, 그다음 실제 게임 코드로 헤엄 여섯 칸(옆 셋 · 위 셋). ?keys=a,b,c[&land=1][&save=이름]
// 많은 종을 훑을 땐 contact=줄마다 마리 수(쉬는 자세만 · 움직임 없음) views=옆,위,3/4,앞 — 예: survey contact=6 views=옆,3/4 cell=170 keys=…
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const qs = new URLSearchParams(location.search), status = document.querySelector('#status'), out = document.querySelector('#out'), CELL = +(qs.get('cell') ?? 240), dir = qs.get('dir') ?? '/public/aqua/models/fish';
const {fishMotion, prepareFishSource} = await import('/src/lib/aqua3d/glb.ts'), {WATER_LIGHT} = await import('/src/lib/aqua3d/waterlight.ts');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), v3 = new T.Vector3();
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setSize(CELL, CELL); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.3;
const box = (root) => { root.updateMatrixWorld(true); const b = new T.Box3(); root.traverse((o) => { if (o.isSkinnedMesh) for (let i = 0; i < o.geometry.attributes.position.count; i++) b.expandByPoint(o.getVertexPosition(i, v3).applyMatrix4(o.matrixWorld)); }); return b; };
const rows = [];
for (const key of (qs.get('keys') ?? 'polar_bear').split(',')) {
  const cells = [], add = (t) => { const c = document.createElement('canvas'); c.width = c.height = CELL; const x = c.getContext('2d'); x.drawImage(renderer.domElement, 0, 0); x.font = '12px system-ui'; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(3, 3, x.measureText(t).width + 8, 18); x.fillStyle = '#fff'; x.fillText(t, 7, 16); cells.push(c); };
  try {
    const sc = new T.Scene(); sc.background = new T.Color(0x8fa9b4);
    const h = new T.HemisphereLight(0xe8f3ff, 0x8a8f80, 2), d = new T.DirectionalLight(0xfff0dc, 2), f = new T.DirectionalLight(0xa2d8e2, .8); d.position.set(2, 5, 4); f.position.set(-3, 2, -5); sc.add(h, d, f);
    const m = (await loader.parseAsync(await (await fetch(`${dir}/${key}.glb`, {cache: 'no-store'})).arrayBuffer(), '/')).scene; sc.add(m);
    if (prepareFishSource && !qs.get('raw')) prepareFishSource(m, key);
    const c0 = box(m).getCenter(new T.Vector3()), size = box(m).getSize(new T.Vector3()), half = Math.max(size.x, size.y, size.z) * .56;
    const shot = (c, v) => { const cam = new T.OrthographicCamera(-half, half, half, -half, .01, 100); if (Math.abs(v[1]) > .9) cam.up.set(0, 0, -1); cam.position.copy(c).add(new T.Vector3(...v).normalize().multiplyScalar(10)); cam.lookAt(c); renderer.render(sc, cam); };
    const WT = qs.get('top'), S = [0, .03, 1], U = [0, 1, .001], F = [1, .12, .001], Q = [1, .5, 1.1];
    const VW = {옆: S, 위: U, 앞: F, '3/4': Q}, want = qs.get('views')?.split(',') ?? Object.keys(VW);
    want.forEach((n, i) => { shot(c0, VW[n]); add(i ? n : key); }); if (qs.get('contact')) { rows.push(cells); m.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); continue; }
    const anim = fishMotion(m, key.replace(/^(fry|juv)_/, ''), key); let t = 2;
    const run = (sec, p) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { t += 1 / 60; WATER_LIGHT.aquaTime.value = t; anim(t, 1, {dt: 1 / 60, effort: 1, ...p}); } m.updateMatrixWorld(true); };
    const land = qs.get('land'), p = land ? {land: 1, upright: qs.get('up') ? 1 : 0, amp: .4, speed: .25, ground: 0} : {land: 0, amp: 1, speed: .45, hover: 0}; run(3, p);
    for (let i = 0; i < 3; i++) { run(.28, p); const c = box(m).getCenter(new T.Vector3()); shot(c, S); add((land ? '땅 옆 ' : '헤엄 옆 ') + (i + 1)); shot(c, land && !WT ? Q : U); add((land ? '땅 3/4 ' : '헤엄 위 ') + (i + 1)); }
  } catch (e) { status.textContent += ' ' + key + ': ' + e; }
  rows.push(cells);
}
const CT = +(qs.get('contact') ?? 0), V = CT ? (qs.get('views')?.split(',').length ?? 4) : 10, cv = document.createElement('canvas'); cv.width = (CT || 1) * V * CELL; cv.height = (CT ? Math.ceil(rows.length / CT) : rows.length) * CELL; const x = cv.getContext('2d'); rows.forEach((r, j) => r.forEach((c, i) => x.drawImage(c, (CT ? j % CT * V : 0) * CELL + i * CELL, (CT ? Math.floor(j / CT) : j) * CELL))); out.append(cv);
if (qs.get('save')) { const blob = await new Promise((r) => cv.toBlob(r, 'image/webp', .9)); await fetch('/save/' + qs.get('save'), {method: 'PUT', body: blob}); }
status.textContent += ' done';

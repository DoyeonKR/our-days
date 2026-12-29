// 대결에서 릴에 붙는 것의 그림(2026-12-29) — 게임 모델(GLB)을 게임과 같은 몸 바꾸기(voyage3d/critters.ts)로 자세 잡아 투명 배경으로 굽는다. 한 줄에 칸 여러 개.
//   node design/aqua3d-review/tools/shoot.mjs duelart what=crab|eel|puff alpha=1 cell=288 out=duel-crab   → design/aqua3d-review/out/duel-crab.webp 를 public/aqua/duel/crab.webp 로 옮긴다
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const qs = new URLSearchParams(location.search), what = qs.get('what') ?? 'crab', CELL = +(qs.get('cell') ?? 288), KEY = {crab: 'sally_lightfoot_crab', eel: 'ribbon_eel', puff: 'porcupinefish'}[what];
const {fishMotion, prepareFishSource} = await import('/src/lib/aqua3d/glb.ts'), {bakeRest, coil, puffRest, puff} = await import('/src/lib/voyage3d/critters.ts');
const renderer = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}); renderer.setSize(CELL * 2, CELL * 2); renderer.setClearColor(0, 0); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = +(qs.get('light') ?? (what === 'eel' ? 1.9 : 1.35));
const sc = new T.Scene(), h = new T.HemisphereLight(0xeaf4ff, 0x9a9484, 2.1), d = new T.DirectionalLight(0xfff0dc, 2.4), f = new T.DirectionalLight(0xa2d8e2, .7); d.position.set(-2, 4, 5); f.position.set(3, -2, 3); sc.add(h, d, f);
const src = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await (await fetch(`/public/aqua/models/fish/${KEY}.glb`)).arrayBuffer(), '/')).scene; prepareFishSource?.(src, KEY);
const cells = [], snap = (half, look = [0, 0, 0]) => { const cam = new T.OrthographicCamera(-half, half, half, -half, .01, 50); cam.position.set(look[0], look[1], look[2] + 10); cam.lookAt(...look); renderer.render(sc, cam); const c = document.createElement('canvas'); c.width = c.height = CELL; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(renderer.domElement, 0, 0, CELL, CELL); cells.push(c); };
if (what === 'crab') { // 위에서 본 모습 — 화면 위쪽이 머리. 발버둥 여섯 칸
  const g = new T.Group(); g.add(src); sc.add(g); const move = fishMotion(src, KEY, KEY); let t = 1; const run = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { t += 1 / 60; move(t, 1, {dt: 1 / 60, effort: 1.6, land: 1, upright: 0, amp: .8, speed: +(qs.get('speed') ?? .9), ground: 0}); } }; run(2);
  g.rotation.set(Math.PI / 2 - .32, 0, 0); const spin = new T.Group(); sc.add(spin); spin.add(g); spin.rotation.z = +(qs.get('turn') ?? 0); spin.updateMatrixWorld(true); const b = new T.Box3().setFromObject(src, true), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), half = Math.max(z.x, z.y) * .56;
  for (let i = 0; i < 6; i++) { run(+(qs.get('step') ?? .1)); snap(half, c.toArray()); }
} else if (what === 'eel') { // 릴을 휘감은 고리 — 칸마다 풀려 간다
  const r = bakeRest(src), m = new T.Mesh(r.geo, r.mat); m.frustumCulled = false; sc.add(m);
  for (let i = 0; i < 6; i++) { const k = i / 5; coil(r, {turns: 1.95 - 1.15 * k, R: .118 + .03 * k, grow: .62 - .3 * k, pitch: .05, fat: +(qs.get('fat') ?? .92), lift: .5 + .5 * k, at: 1.2, wave: i * 1.3}); r.geo.computeBoundingBox(); snap(.222); }
} else { // 앞 비스듬히 — 부푸는 여섯 칸
  const r = puffRest(bakeRest(src)), g = new T.Group(), m = new T.Mesh(r.geo, r.mat), s = new T.Mesh(r.spikes, new T.MeshStandardMaterial({color: 0xe9dcb4, roughness: .55, flatShading: true})); m.frustumCulled = s.frustumCulled = false; g.add(m, s); g.rotation.set(.16, -Math.PI / 2 + .62, 0, 'XYZ'); sc.add(g);
  for (let i = 0; i < 6; i++) { puff(r, i / 5); snap(.5); }
}
const cv = document.createElement('canvas'); cv.width = CELL * cells.length; cv.height = CELL; const x = cv.getContext('2d'); cells.forEach((c, i) => x.drawImage(c, i * CELL, 0)); document.querySelector('#out').append(cv);
const blob = await new Promise((r) => cv.toBlob(r, 'image/webp', +(qs.get('q') ?? .8))); await fetch('/save/shot.webp', {method: 'PUT', body: blob});

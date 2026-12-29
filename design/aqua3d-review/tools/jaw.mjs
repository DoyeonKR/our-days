// 입 벌린 모습을 종마다 가까이(2026-12-29) — 실제 게임 코드(mouth.ts · mouths.ts 의 표)로 벌린다. 한 종에 네 칸: 다문 옆 · 반쯤 옆 · 활짝 옆 · 활짝 앞 3/4
//   node design/aqua3d-review/tools/shoot.mjs jaw keys=orca,great_white [cell=260] [cols=2] [rest=1 다문 모습만 두 칸 · 2 옆모습 한 칸] [line=0 입술 선 안 그림] [grid=1 눈금 — line=0 이면 자리만 재고 안 그림] [dir=/폴더 lines=/폴더/lines.json 굽는 중인 모델] [cx=머리에서 뒤로 볼 자리] [open=1] [hw=1.1 보이는 넓이 배]
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const qs = new URLSearchParams(location.search), status = document.querySelector('#status'), out = document.querySelector('#out'), CELL = +(qs.get('cell') ?? 260), dir = qs.get('dir') ?? '/public/aqua/models/fish', OPEN = +(qs.get('open') ?? 1), HW = +(qs.get('hw') ?? 1);
const {fishMotion, prepareFishSource} = await import('/src/lib/aqua3d/glb.ts'), {addJaw, cutMouth} = await import('/src/lib/aqua3d/mouth.ts'), {mouthOf, seamed} = await import('/src/lib/aqua3d/mouths.ts'), {WATER_LIGHT} = await import('/src/lib/aqua3d/waterlight.ts');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), v3 = new T.Vector3();
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setSize(CELL, CELL); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.3;
const rows = [], seams = qs.get('lines') ? await (await fetch(qs.get('lines'), {cache: 'no-store'})).json() : {};
for (const key of (qs.get('keys') ?? 'orca').split(',')) {
  const cells = [], add = (t) => { const c = document.createElement('canvas'); c.width = c.height = CELL; const x = c.getContext('2d'); x.drawImage(renderer.domElement, 0, 0); x.font = '12px system-ui'; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(3, 3, x.measureText(t).width + 8, 18); x.fillStyle = '#fff'; x.fillText(t, 7, 16); cells.push(c); };
  try {
    const sc = new T.Scene(); sc.background = new T.Color(0x6f97ab);
    const h = new T.HemisphereLight(0xe8f3ff, 0x8a8f80, 2), d = new T.DirectionalLight(0xfff0dc, 2), f = new T.DirectionalLight(0xa2d8e2, .8); d.position.set(2, 5, 4); f.position.set(-3, 2, -5); sc.add(h, d, f);
    const m = (await loader.parseAsync(await (await fetch(`${dir}/${key}.glb`, {cache: 'no-store'})).arrayBuffer(), '/')).scene; sc.add(m); if (prepareFishSource) prepareFishSource(m, key);
    const fam = key.replace(/^(fry|juv)_/, ''), anim = fishMotion(m, fam, key); let t = 2;
    let body = null; m.traverse((o) => { if (o.isSkinnedMesh && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o; });
    const look = seams[key] ? seamed(mouthOf(fam), seams[key], key) : mouthOf(fam, false, key);
    const t0 = performance.now(), cut = cutMouth(body.geometry, look), took = performance.now() - t0; let rule = null;
    // 형상 좌표(앞 +X) → 화면. 머리 뼈 하나에 붙은 점으로 옮긴다. 눈금은 몸길이의 몫(주둥이 끝에서 뒤로 x · 높이 y)
    const bp = body.geometry.attributes.position, bb0 = new T.Box3().setFromBufferAttribute(bp), GL = bb0.max.x - bb0.min.x; let near = 0; const nearest = (x, y) => { let bestD = 1e9; for (let i = 0; i < bp.count; i++) { const dd = (bp.getX(i) - x) ** 2 + (bp.getY(i) - y) ** 2 + bp.getZ(i) ** 2 * .2; if (dd < bestD) { bestD = dd; near = i; } } }; nearest(cut ? cut.front.x : bb0.max.x, cut ? cut.front.y : 0);
    const toWorld = (x, y) => { const q = new T.Vector3(x, y, 0); body.applyBoneTransform(near, q); return q.applyMatrix4(body.matrixWorld); }; rule = cut; const tipX = bb0.max.x;
    if (!cut) status.textContent += ' ' + key + ': 입 없음';
    const jaw = addJaw(m, look);
    const run = (n) => { for (let i = 0; i < n; i++) { t += 1 / 60; WATER_LIGHT.aquaTime.value = t; anim(t, 0, {dt: 1 / 60, effort: 0, land: 0, amp: 0, speed: 0, hover: 1}); } m.updateMatrixWorld(true); }; run(4);
    const b = new T.Box3(), tip = new T.Vector3(-1e9, 0, 0); m.traverse((o) => { if (o.isSkinnedMesh) for (let i = 0; i < o.geometry.attributes.position.count; i++) { o.getVertexPosition(i, v3).applyMatrix4(o.matrixWorld); b.expandByPoint(v3); if (v3.x > tip.x) tip.copy(v3); } });
    const L = b.max.x - b.min.x, half = L * .15 * HW, at = look.seam, mid = at?.length ? at.reduce((q, s) => [q[0] + s[0] / at.length, q[1] + s[1] / at.length], [0, 0]) : null, c = mid ? toWorld(tipX - mid[0] * GL + GL * .05, mid[1] * GL).setZ(0) : new T.Vector3(tip.x - L * +(qs.get('cx') ?? .1), tip.y - L * +(qs.get('cy') ?? .005), 0);
    const shot = (v) => { const cam = new T.OrthographicCamera(-half, half, half, -half, .01, 100); cam.position.copy(c).add(new T.Vector3(...v).normalize().multiplyScalar(L * 3 + 5)); cam.lookAt(c); renderer.render(sc, cam); return cam; };
    for (const [o, v, n] of qs.get('rest') ? [[0, [0, .0, 1], key], [0, [1, .1, .75], '다문 앞 3/4']].slice(0, 3 - qs.get('rest')) : [[0, [0, .03, 1], key], [OPEN * .5, [0, .03, 1], '반쯤'], [OPEN, [0, .03, 1], '활짝'], [OPEN, [1, .1, .75], '활짝 앞 3/4']]) { jaw.set(o); run(2); const cam = shot(v); add(o ? n : `${n} ${took.toFixed(0)}ms`);
      const bare = qs.get('line') === '0'; if (o || v[0] || (bare && !qs.get('grid'))) continue; // 다문 옆모습에만 — 입술 선(하늘색) · grid=1 이면 눈금
      const x2 = cells[cells.length - 1].getContext('2d'), px = (x, y) => { const q = toWorld(x, y).project(cam); return [(q.x + 1) / 2 * CELL, (1 - q.y) / 2 * CELL]; };
      if (qs.get('grid')) { const o0 = px(tipX, 0), o1 = px(tipX - GL * .1, 0), o2 = px(tipX, GL * .1); (window.GRID ??= {})[key] = [...o0, ...o1, ...o2].map((q) => +q.toFixed(2)); if (bare) continue; x2.font = '9px system-ui'; for (let g = -4; g <= 30; g++) { const big = g % 5 === 0; x2.strokeStyle = big ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.22)'; x2.lineWidth = 1; const X = tipX - GL * g / 100, a = px(X, -GL), e = px(X, GL); x2.beginPath(); x2.moveTo(...a); x2.lineTo(...e); x2.stroke(); if (big) { x2.fillStyle = '#ff0'; x2.fillText((g / 100).toFixed(2), px(X, 0)[0] + 1, CELL - 3); } }
        for (let g = -40; g <= 40; g++) { const big = g % 5 === 0; x2.strokeStyle = big ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.22)'; const Y = GL * g / 100, a = px(tipX - GL, Y), e = px(tipX + GL, Y); x2.beginPath(); x2.moveTo(...a); x2.lineTo(...e); x2.stroke(); if (big) { x2.fillStyle = '#ff0'; const l = px(tipX, Y), k = px(tipX - GL * .1, Y); x2.fillText((g / 100).toFixed(2), 1, l[1] + (k[1] - l[1]) / (k[0] - l[0]) * (1 - l[0]) - 1); } } }
      if (rule) { x2.strokeStyle = '#00ffff'; x2.lineWidth = 1.5; x2.beginPath(); for (let i = 0; i <= 20; i++) { const X = rule.front.x - rule.hinge.w * i / 20, q = px(X, rule.line(X)); if (i) x2.lineTo(...q); else x2.moveTo(...q); } x2.stroke(); } }
  } catch (e) { status.textContent += ' ' + key + ': ' + e; console.error(e); const c = document.createElement('canvas'); c.width = c.height = CELL; c.getContext('2d').fillText(key + ' ' + e, 4, 40); while (cells.length < (qs.get('rest') ? 3 - qs.get('rest') : 4)) cells.push(c); }
  rows.push(cells);
}
const CT = +(qs.get('cols') ?? 2), cv = document.createElement('canvas'); const PER = qs.get('rest') ? 3 - qs.get('rest') : 4; cv.width = CT * PER * CELL; cv.height = Math.ceil(rows.length / CT) * CELL; const x = cv.getContext('2d'); rows.forEach((r, j) => r.forEach((c, i) => x.drawImage(c, (j % CT * PER + i) * CELL, Math.floor(j / CT) * CELL))); out.append(cv);
if (window.GRID && qs.get('save')) await fetch('/note', {method: 'POST', body: 'GRID' + JSON.stringify(window.GRID)});
if (qs.get('save')) { const blob = await new Promise((r) => cv.toBlob(r, 'image/webp', .9)); await fetch('/save/' + qs.get('save'), {method: 'PUT', body: blob}); }
status.textContent += ' done';

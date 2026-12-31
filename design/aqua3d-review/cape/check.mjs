// 케이프 무척추동물 검수 숫자 — 삼각형 · KB · 크기 · 떠 있는 조각 · 바닥 뚫림 · 짚은 발의 미끄러짐(실제 게임 움직임으로)
// node design/aqua3d-review/cape/check.mjs <계열> [폴더] [빠르기(몸길이/초)]
import {readFileSync, statSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {loadMesh, analyze} from '../floating-parts-node.mjs';
Object.assign(globalThis, {self: globalThis, createImageBitmap: async () => ({width: 4, height: 4, close() {}})});
const {fishMotion} = await import('../../../src/lib/aqua3d/glb.ts');
const [family, dir = `design/aqua3d-review/out/${family}`, sp = '.05'] = process.argv.slice(2), speed = +sp;
for (const key of [family, `juv_${family}`, `fry_${family}`]) {
  const file = `${dir}/${key}.glb`, {pos, tris} = await loadMesh(file), fl = analyze(pos, tris), kb = statSync(file).size / 1024, b = readFileSync(file);
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), inner = new T.Group(), holder = new T.Group(); inner.add(g.scene); holder.add(inner);
  let mesh; g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); holder.updateMatrixWorld(true); const v = new T.Vector3(), n = mesh.geometry.attributes.position.count, box = new T.Box3(); for (let i = 0; i < n; i++) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)); const size = box.getSize(new T.Vector3()).toArray();
  const names = mesh.skeleton.bones.map((o) => o.name), basket = names.includes('bsk0_1'), si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
  // 발끝 정점 — 삼천발이는 바닥 뼈의 가장 낮은 정점, 다리 있는 몸은 foot_* 의 가장 낮은 정점
  const feet = (basket ? names.filter((s) => /^bsk\d+_2a$/.test(s)) : names.filter((s) => /^foot_/.test(s))).map((s) => { const k = names.indexOf(s); let best = -1, y = 9; for (let i = 0; i < n; i++) if ((si.getX(i) === k && sw.getX(i) > .4) || (si.getY(i) === k && sw.getY(i) > .4)) { mesh.getVertexPosition(i, v); if (v.y < y) { y = v.y; best = i; } } return best; });
  const run = (pose, sec, move, each) => { const dt = 1 / 60; for (let k = 0; k < sec * 60; k++) { holder.position.x += move * 2 * dt; anim(k / 60 + run.t, .5, {...pose, dt}); holder.updateMatrixWorld(true); each?.(k); } run.t += sec; }; run.t = 0;
  let lowAt = ''; const anim = fishMotion(inner, family, key), low = () => { let y = 9, k = 0; for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, v); if (v.y < y) { y = v.y; k = i; } } lowAt = names[si.getX(k)]; return y; };
  run({ground: 1}, 2, 0); const floor = low(), lows = {}; for (const [name, pose, move, sec] of [['쉼', {ground: 1}, 0, 60], ['기기', {ground: 1}, speed, 20], ['잠', {ground: 1, sleep: 1}, 0, 12]]) { let y = 9, at = ''; run(pose, sec, move, (k) => { if (k % 12) return; const q = low(); if (q < y) { y = q; at = lowAt; } }); lows[name] = `${(y - floor).toFixed(3)} ${at}`; }
  run({ground: 1}, 6, 0); /* 짚은 발만 센다 — 떼고 내딛는 동안은 .005 넘게 뜬다 */ const near = .005, slips = [], last = feet.map(() => null); run({ground: 1}, 20, speed, (k) => { if (k < 120) return; feet.forEach((i, f) => { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); const q = last[f], y = v.y; if (q && Math.max(y, q[1]) < floor + near && speed) slips.push(Math.hypot(v.x - q[0], v.z - q[2]) / (2 * speed / 60)); last[f] = [v.x, y, v.z]; }); }); slips.sort((a, b) => a - b);
  console.log(key.padEnd(24), `삼각형 ${tris.length / 3} · ${kb.toFixed(1)}KB · 뼈 ${names.length} · 크기 ${size.map((c) => c.toFixed(2)).join('×')} · 떠 있는 조각 ${fl.floating.length}${fl.floating.length ? ' (틈 ' + Math.max(...fl.floating.map((q) => q.gap)).toFixed(3) + ')' : ''} · 바닥 ${floor.toFixed(3)} · 가장 낮은 곳(바닥 기준) ${JSON.stringify(lows)} · 발 미끄러짐 가운데 ${(slips[slips.length >> 1] ?? NaN).toFixed(3)} · 90% ${(slips[Math.floor(slips.length * .9)] ?? NaN).toFixed(3)} · 95% ${(slips[Math.floor(slips.length * .95)] ?? NaN).toFixed(3)} (${slips.length}프레임)`);
}

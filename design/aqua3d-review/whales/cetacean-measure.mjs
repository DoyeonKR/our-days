// 고래류 열두 종의 헤엄을 숫자로(2026-12-25) — 실제 GLB · 실제 fishMotion 으로 잰다. 고치기 전 · 뒤에 돌려 견준다.
//   node design/aqua3d-review/whales/cetacean-measure.mjs [key…] [--speed 0.45] [--sec 24] [--dir public/aqua/models/fish]
// 꼬리 끝(가장 뒤 꼭짓점)이 오르내린 폭 · 머리 폭 · 1초에 차는 수 · 꼬리지느러미가 꺾이는 각 · 가슴지느러미 끝이 움직인 폭 · 고개 끄덕임 · 한 프레임에 가장 크게 돈 뼈(도)
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fishMotion} from '../../../src/lib/aqua3d/glb.ts';
const ALL = ['manatee', 'dugong', 'bottlenose_dolphin', 'spotted_dolphin', 'beluga', 'orca', 'pilot_whale', 'minke_whale', 'gray_whale', 'humpback_whale', 'sperm_whale', 'blue_whale', 'brydes_whale'];
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : d; }, speed = +opt('speed', .45), sec = +opt('sec', 24), dir = opt('dir', 'public/aqua/models/fish'), keys = args.length ? args : ALL;
await MeshoptDecoder.ready;
const webp = {name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())}, f2 = (x) => Number.isFinite(x) ? x.toFixed(2) : '-', span = (a) => Math.max(...a) - Math.min(...a), deg = (x) => (x * 180 / Math.PI).toFixed(0);
console.log(`빠르기 ${speed} 몸길이/초 · ${sec}초 — 꼬리끝 폭 │ 머리 폭 │ 차는 수/초 │ 꼬리지느러미 꺾임 │ 가슴지느러미 끝 폭(위아래 · 앞뒤) │ 고개 끄덕임 │ 한 프레임 최대 회전`);
for (const key of keys) {
  const b = readFileSync(`${dir}/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  const holder = new T.Group(); holder.add(g.scene); let mesh; g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); holder.updateMatrixWorld(true);
  const v = new T.Vector3(); let tip = 0, lo = 9; for (let i = 0; i < mesh.geometry.attributes.position.count; i++) { mesh.getVertexPosition(i, v); if (v.x < lo) { lo = v.x; tip = i; } }
  const fam = key.replace(/^(fry|juv)_/, ''), anim = fishMotion(g.scene, fam, key), bones = mesh.skeleton.bones, prev = bones.map((o) => o.quaternion.clone()), bone = (n) => g.scene.getObjectByName(n), at = (n) => bone(n).getWorldPosition(new T.Vector3());
  const tail = [], head = [], tb = [], fy = [], fx = [], nod = [], fl = [], q = new T.Quaternion(), q2 = new T.Quaternion(), f = new T.Vector3(); let jump = 0, beats = 0, last = 0, mean = 0; const N = Math.round(sec * 60), flukeBone = bone('tail_1') ?? bone('spine_5'), before = bone('tail_1') ? bone('spine_5') : bone('spine_4');
  for (let k = 0; k < N + 180; k++) {
    anim(k / 60, 1, {dt: 1 / 60, effort: 1, amp: 1, speed, turn: 0, hover: 0}); holder.updateMatrixWorld(true); mesh.skeleton.update();
    if (k >= 180) bones.forEach((o, i) => { jump = Math.max(jump, prev[i].angleTo(o.quaternion)); });
    bones.forEach((o, i) => prev[i].copy(o.quaternion)); if (k < 180) continue;
    mesh.getVertexPosition(tip, v).applyMatrix4(mesh.matrixWorld); tail.push(v.y); tb.push(flukeBone.getWorldPosition(new T.Vector3()).y); head.push(at('spine_0').y); const r = at('fin_L'), t = at('fin_L_tip'); fy.push(t.y - r.y); fx.push(t.x - r.x);
    bone('spine_0').getWorldQuaternion(q); f.set(1, 0, 0).applyQuaternion(q); nod.push(Math.asin(Math.max(-1, Math.min(1, f.y))));
    flukeBone.getWorldQuaternion(q); before.getWorldQuaternion(q2); f.set(1, 0, 0).applyQuaternion(q2.invert().multiply(q)); fl.push(Math.atan2(f.y, f.x));
  }
  mean = tail.reduce((a, c) => a + c, 0) / tail.length; for (const y of tail) { const s = Math.sign(y - mean); if (s > 0 && last < 0) beats++; if (s) last = s; }
  console.log(`${key.padEnd(20)} ${f2(span(tail))}(뼈 ${f2(span(tb))}) │ ${f2(span(head))} │ ${f2(beats / sec)} │ ${deg(span(fl))}° │ ${f2(span(fy))} · ${f2(span(fx))} │ ${deg(span(nod))}° │ ${(jump * 180 / Math.PI).toFixed(1)}°`);
}

// 폴스만 포유류 셋(코끼리물범 · 참고래 · 참돌고래) 검수 숫자 — 삼각형 · KB · 크기 · 떠 있는 조각, 고래는 cetaceanmotion.test.ts, 물범은 sealmotion.test.ts 와 같은 잣대를 등록 전 폴더에서 잰다.
// node design/aqua3d-review/cape/mammals-check.mjs <계열> [폴더]
import {readFileSync, statSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {loadMesh, analyze} from '../floating-parts-node.mjs';
import {fishMotion} from '../../../src/lib/aqua3d/glb.ts';
import {isCetaceanRig} from '../../../src/lib/aqua3d/cetaceanmotion.ts';
import {isSealRig, SEAL_HEIGHT} from '../../../src/lib/aqua3d/sealmotion.ts';
const [fam, dir = `design/aqua3d-review/out/${fam}`] = process.argv.slice(2), webp = {name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())}, DEG = 180 / Math.PI; await MeshoptDecoder.ready;
const span = (a) => a.reduce((x, y) => Math.max(x, y), -1e9) - a.reduce((x, y) => Math.min(x, y), 1e9), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, ok = (c) => c ? '' : ' ✗';
for (const key of [fam, `juv_${fam}`, `fry_${fam}`]) {
  const file = `${dir}/${key}.glb`, {pos, tris} = await loadMesh(file), fl = analyze(pos, tris), kb = statSync(file).size / 1024, b = readFileSync(file), max = key.startsWith('fry_') ? 3000 : 8000;
  const load = async () => { const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''), holder = new T.Group(); holder.add(g.scene); let mesh; g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); return {scene: g.scene, holder, mesh, anim: fishMotion(g.scene, fam, key), at: (n) => g.scene.getObjectByName(n).getWorldPosition(new T.Vector3())}; };
  const m0 = await load(), size = (() => { m0.holder.updateMatrixWorld(true); const q = new T.Box3(), v = new T.Vector3(); for (let i = 0; i < m0.mesh.geometry.attributes.position.count; i++) q.expandByPoint(m0.mesh.localToWorld(m0.mesh.getVertexPosition(i, v))); return q.getSize(new T.Vector3()).toArray(); })(), whale = isCetaceanRig(m0.scene, fam), seal = isSealRig(m0.scene);
  console.log(`■ ${key} 삼각형 ${tris.length / 3}${ok(tris.length / 3 <= max)} · ${kb.toFixed(1)}KB${ok(kb <= 300)} · 뼈 ${m0.mesh.skeleton.bones.length} · 크기 ${size.map((c) => c.toFixed(2)).join('×')}${ok(Math.abs(size[0] - 2) < .02)} · 머리 ${m0.at('spine_0').x > m0.at('tail_1').x ? '+X' : '−X ✗'} · 떠 있는 조각 ${fl.floating.length}${ok(!fl.floating.length)} · 움직임 ${whale ? '고래' : seal ? '물범' : '보통 물고기 ✗'}`);
  const run = (m, sec, from, pose, each) => { for (let k = 0; k < sec * 60; k++) { const t = k / 60; m.anim(t, 1, {dt: 1 / 60, effort: 1, amp: 1, turn: 0, hover: 0, ...pose(t)}); if (t < from) continue; m.holder.updateMatrixWorld(true); each(t, k); } };
  if (whale) {
    let m = await load(); const ys = []; run(m, 40, 4, () => ({speed: .3}), () => ys.push(m.at('tail_1').y)); let still = 9; for (let i = 0; i + 180 <= ys.length; i += 30) still = Math.min(still, span(ys.slice(i, i + 180)));
    m = await load(); const a = [], e = new T.Euler(), j = m.scene.getObjectByName('tail_1'); run(m, 16, 4, () => ({speed: .45}), () => a.push(e.setFromQuaternion(j.quaternion, 'YXZ').z * DEG));
    m = await load(); const bones = m.mesh.skeleton.bones, prev = bones.map((o) => o.quaternion.clone()), root = m.scene.getObjectByName('spine_0'), was = root.position.clone(); let rot = 0, move = 0; run(m, 60, 0, (t) => ({speed: .1 + 1.3 * Math.abs(Math.sin(t * .37)), turn: [1.4, -1.4, 0][Math.floor(t / 4) % 3], amp: .6 + .6 * Math.abs(Math.sin(t)), arch: t > 40 && t < 46 ? Math.sin((t - 40) / 6 * Math.PI) : 0}), (t) => { bones.forEach((o, i) => { if (t > .1) rot = Math.max(rot, prev[i].angleTo(o.quaternion)); prev[i].copy(o.quaternion); }); if (t > .1) move = Math.max(move, was.distanceTo(root.position)); was.copy(root.position); });
    const side = async (turn) => { const n = await load(), d = []; run(n, 10, 5, () => ({speed: .4, turn}), () => d.push(n.at('fin_L_tip').y - n.at('fin_R_tip').y)); return mean(d); }, lift = await side(.8) - await side(-.8);
    console.log(`   꼬리 폭 ${span(ys).toFixed(3)}${ok(span(ys) > .2 && span(ys) < .6)} · 조용한 3초 ${still.toFixed(3)}${ok(still > .05)} · 꼬리지느러미 꺾임 ${span(a).toFixed(0)}°${ok(span(a) > 38 && span(a) < 70)} · 한 프레임 회전 ${(rot * DEG).toFixed(1)}°${ok(rot * DEG < 8)} 이동 ${move.toFixed(3)}${ok(move < .05)} · 돌 때 바깥 지느러미 ${lift.toFixed(2)}${ok(lift > .15)}`);
  }
  if (seal) for (const V of [.1, .15, .2]) {
    const m = await load(), rows = [], real = [], low = [], v = new T.Vector3(), si = m.mesh.geometry.attributes.skinIndex, sw = m.mesh.geometry.attributes.skinWeight, names = m.mesh.skeleton.bones.map((o) => o.name), foot = []; let px = NaN, last = null;
    for (let i = 0; i < si.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^(paw|blade)_L/.test(names[si.getComponent(i, k)])) w += sw.getComponent(i, k); if (w > .8) foot.push(i); }
    for (let k = 0; k < 1200; k++) { m.holder.position.x += 2 * V / 60; m.anim(k / 60, 1, {dt: 1 / 60, effort: 1, amp: .4, speed: V, land: 1, fours: 1}); m.holder.updateMatrixWorld(true); const p = m.at('paw_L').lerp(m.at('blade_L'), .75); if (k > 300) rows.push([p.y, Math.abs(p.x - px) * 60 / (2 * V)]); px = p.x;
      if (k > 290) { const now = foot.map((i) => m.mesh.localToWorld(m.mesh.getVertexPosition(i, v)).toArray()); if (last) { const lo = Math.min(...now.map((q) => q[1])); real.push([lo, now.map((q, i) => q[1] < lo + .016 ? Math.hypot(q[0] - last[i][0], q[2] - last[i][2]) * 60 / (2 * V) : -1).filter((q) => q >= 0).sort((x, y) => x - y)]); } last = now; }
      if (k > 300 && k % 15 === 0) { let y = 9; for (let i = 0; i < si.count; i += 2) y = Math.min(y, m.mesh.localToWorld(m.mesh.getVertexPosition(i, v)).y); low.push(y); } }
    const lo = Math.min(...rows.map((r) => r[0])), slip = rows.filter((r) => r[0] < lo + .012).map((r) => r[1]).sort((x, y) => x - y), G = -2 * SEAL_HEIGHT, l2 = Math.min(...real.map((r) => r[0])), s2 = real.filter((r) => r[0] < l2 + .02).map((r) => r[1][r[1].length >> 1]).sort((x, y) => x - y), md = slip[slip.length >> 1];
    console.log(`   뭍 ${V}배/초 — 짚은 앞발바닥 미끄러짐 뼈 ${md.toFixed(3)}${ok(md < .1)} (90% ${slip[Math.floor(slip.length * .9)].toFixed(2)}) · 살 ${s2[s2.length >> 1].toFixed(3)} (90% ${s2[Math.floor(s2.length * .9)].toFixed(2)}) · 짚은 몫 ${(slip.length / rows.length * 100).toFixed(0)}% · 드는 높이 ${span(rows.map((r) => r[0])).toFixed(3)} · 몸 맨 아래 ${(Math.min(...low) - G).toFixed(3)} ~ ${(Math.max(...low) - G).toFixed(3)} (모래 0 기준)`);
  }
}

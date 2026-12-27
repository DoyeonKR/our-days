// 고래류 열두 종을 실제 수조 길(stepFish)에 태워 잰다(2026-12-25) — 길이 주는 값(빠르기 · 도는 빠르기 · 폭 · 기울기)과 그 위에서 몸이 실제로 얼마나 움직이는지.
//   node design/aqua3d-review/whales/cetacean-game.mjs [key…] [--tier 9] [--sec 240]
// 꼬리 폭(몸 틀 · 3초 창의 가운데값) │ 가슴지느러미 끝 폭 │ 멈춘 몫(모든 뼈가 초당 3도 아래로만 도는 프레임) │ 한 프레임 최대 회전 │ 길: 빠르기 가운데 · 빠른 쪽, 도는 빠르기 95%, 기울기 95%(도), 기울기 바뀌는 빠르기 95%(도/초), 떠 있는 몫
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fishMotion} from '../../../src/lib/aqua3d/glb.ts';
import {stepFish} from '../../../src/lib/aqua3d/fishstep.ts';
import {WATER_LIGHT} from '../../../src/lib/aqua3d/waterlight.ts';
import {BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight} from '../../../src/lib/aqua3d/habitat.ts';
import {tankAxes} from '../../../src/lib/aqua3d/tiers.ts';
import {tankDeep} from '../../../src/lib/aqua3d/tunnel.ts';
import {WORLD, fishLength, schoolsOf, tankTall, wideScale} from '../../../src/lib/aqua3d/world.ts';
import {FISH_BASE_CM} from '../../../src/lib/aquarium.ts';
const ALL = ['manatee', 'dugong', 'bottlenose_dolphin', 'spotted_dolphin', 'beluga', 'orca', 'pilot_whale', 'minke_whale', 'gray_whale', 'humpback_whale', 'sperm_whale', 'blue_whale', 'brydes_whale'];
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : d; }, tier = +opt('tier', 9), sec = +opt('sec', 240), keys = args.length ? args : ALL;
await MeshoptDecoder.ready; const webp = {name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())}, f2 = (x) => Number.isFinite(x) ? x.toFixed(2) : '-', q = (a, p) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }, deg = 180 / Math.PI;
console.log(`${tier}단계 · ${sec}초 — 꼬리 폭(3초 창 가운데 · 큰 쪽) │ 가슴지느러미 끝 폭 │ 멈춘 몫 │ 한 프레임 최대 회전 │ 길: 빠르기 가운데 · 95% │ 도는 빠르기 95% │ 기울기 95% · 바뀌는 빠르기 95% │ 떠 있는 몫 · 폭 가운데`);
for (const fam of keys) {
  const buf = readFileSync(`public/aqua/models/fish/${fam}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp).parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), ''), holder = new T.Group(); holder.add(g.scene);
  let mesh; g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); const bones = mesh.skeleton.bones, prev = bones.map((o) => o.quaternion.clone()), anim = fishMotion(g.scene, fam, fam), bone = (n) => g.scene.getObjectByName(n), tailB = bone('tail_1') ?? bone('spine_5'), finB = bone('fin_L_tip');
  const ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier), L = fishLength(FISH_BASE_CM[fam] ?? 50, 'adult');
  const heightAt = (x, z) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall, shore = beach ? (y, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide : undefined;
  const fish = [{id: 11, family: fam, length: L}], bodies = [[11, {family: fam, key: fam, length: L, phase: 0, course: {}}]], b = {positions: new Float32Array(3), heading: new Float32Array(3), lengths: new Float32Array(1), pinned: new Float32Array(1), offsets: new Float32Array(3), rolls: new Float32Array(1), courses: [], count: 0, shore, beach: beach ? {x: 4.65 * wide, z: 3 * deep * -.5, r: 2, h: BEACH_TOP - WORLD.floor, kind: 'beach'} : undefined};
  const HZ = 60, sv = [], tv = [], pv = [], prv = [], av = [], tail = [], fin = [], v = new T.Vector3(), fwd = new T.Vector3(), X = new T.Vector3(1, 0, 0); let who = '', p = null, dead = 0, n = 0, jump = 0, hov = 0, lastPitch = NaN, phase = 0; holder.scale.setScalar(L / 2);
  for (let k = 0; k < sec * HZ; k++) {
    const t = k / HZ, dt = k ? 1 / HZ : 0; stepFish(bodies, schoolsOf(fish), () => L, t, dt, {wide, tall, deep, heightAt, obstacles: rockObstacles(tier, wide, deep), feed: null, hall: null}, b); const c = bodies[0][1].course, x = b.positions[0], y = b.positions[1], z = b.positions[2];
    WATER_LIGHT.aquaTime.value = t + 100; holder.position.set(x, y, z); fwd.set(b.heading[0], b.heading[1], b.heading[2]); if (fwd.lengthSq() > 1e-9) holder.quaternion.setFromUnitVectors(X, fwd.normalize()); phase += dt * Math.max(.6, c.effort ?? 1) * .4; anim(phase, 1, c); holder.updateMatrixWorld(true);
    let m = 0, mi = 0; bones.forEach((o, i) => { const a = prev[i].angleTo(o.quaternion); if (a > m) { m = a; mi = i; } prev[i].copy(o.quaternion); }); if (k < 5 * HZ) { p = [x, y, z]; continue; }
    n++; if (m > jump) { jump = m; who = bones[mi].name; } if (m * HZ * deg < 3) dead++; sv.push(Math.hypot(x - p[0], y - p[1], z - p[2]) * HZ / L); p = [x, y, z]; tv.push(Math.abs(c.turn ?? 0)); av.push(c.amp ?? 1); if ((c.hover ?? 0) > .5) hov++;
    const pitch = Math.atan2(c.dy ?? 0, Math.hypot(c.dx ?? 0, c.dz ?? 0)); pv.push(Math.abs(pitch) * deg); if (Number.isFinite(lastPitch)) prv.push(Math.abs(pitch - lastPitch) * HZ * deg); lastPitch = pitch;
    tail.push(holder.worldToLocal(tailB.getWorldPosition(v)).y); fin.push(holder.worldToLocal(finB.getWorldPosition(v)).y);
  }
  const win = (a) => { const o = []; for (let i = 0; i + 180 <= a.length; i += 90) { let lo = 9, hi = -9; for (let j = i; j < i + 180; j++) { lo = Math.min(lo, a[j]); hi = Math.max(hi, a[j]); } o.push(hi - lo); } return o; }, tw = win(tail), fw = win(fin);
  console.log(`${fam.padEnd(20)} ${f2(q(tw, .5))} · ${f2(q(tw, .9))} │ ${f2(q(fw, .5))} · ${f2(q(fw, .9))} │ ${(dead / n * 100).toFixed(0)}% │ ${(jump * deg).toFixed(1)}°(${who}) │ ${f2(q(sv, .5))} · ${f2(q(sv, .95))} │ ${f2(q(tv, .95))} │ ${q(pv, .95).toFixed(0)}° · ${q(prv, .95).toFixed(0)}°/초 │ ${(hov / n * 100).toFixed(0)}% · ${f2(q(av, .5))}`);
}

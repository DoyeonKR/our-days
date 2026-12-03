// 움직임을 숫자로(2026-12-03) — 눈으로만 보면 놓치는 것(발 미끄러짐 · 떠 있음 · 헤엄 빈도)을 실제 게임 코드로 잰다. 고치기 전 · 뒤에 돌려 견준다.
//   node design/aqua3d-review/tools/measure.mjs marine_iguana [--tiers 6,9] [--sec 600]
// ① 길 — stepFish(게임의 한 프레임)를 sec 초 동안: 헤엄 · 물가 · 뭍 몫, 헤엄 빠르기(몸길이/초), 수면 가까이 있는 몫, 뭍에서 걷는 몫, 뭍에서 몸 가운데 높이, 한 프레임에 튄 최대 빠르기, 꼿꼿이 선 몫(upright — 네발 동물은 0 이어야 한다)
// ② 걸음 — GLB + fishMotion 을 걷는 빠르기로: 몸 맨 아래 높이(바닥에서 얼마나 뜨거나 묻히나) · 발마다 들린 높이 · 딛은 발이 미끄러지는 빠르기(몸 빠르기의 몇 배 — 0.2 아래가 좋다)
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fishMotion} from '../../../src/lib/aqua3d/glb.ts';
import {stepFish} from '../../../src/lib/aqua3d/fishstep.ts';
import {FLOAT_Y} from '../../../src/lib/aqua3d/habits.ts';
import {BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight} from '../../../src/lib/aqua3d/habitat.ts';
import {tankAxes} from '../../../src/lib/aqua3d/tiers.ts';
import {tankDeep} from '../../../src/lib/aqua3d/tunnel.ts';
import {WORLD, fishLength, schoolsOf, tallY, tankTall, wideScale} from '../../../src/lib/aqua3d/world.ts';
import {FISH_BASE_CM} from '../../../src/lib/aquarium.ts';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; }, fam = args[0], sec = +opt('sec', 600), tiers = opt('tiers', '6,9').split(',').map(Number);
const pc = (x) => (x * 100).toFixed(0) + '%', q = (a, p) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }, f2 = (x) => Number.isFinite(x) ? x.toFixed(2) : '-';
console.log(`■ ${fam} — 길(${sec}초, 어른 한 마리)`);
for (const tier of tiers) {
  const ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier), water = tallY(FLOAT_Y, tall), L = fishLength(FISH_BASE_CM[fam] ?? 50, 'adult');
  const heightAt = (x, z) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall, shore = beach ? (y, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide : undefined;
  const fish = [{id: 11, family: fam, length: L}], bodies = [[11, {family: fam, key: fam, length: L, phase: 0, course: {}}]], b = {positions: new Float32Array(3), heading: new Float32Array(3), lengths: new Float32Array(1), pinned: new Float32Array(1), offsets: new Float32Array(3), rolls: new Float32Array(1), courses: [], count: 0, shore, beach: beach ? {x: 4.65 * wide, z: 3 * deep * -.5, r: 2, h: BEACH_TOP - WORLD.floor, kind: 'beach'} : undefined};
  let top = 1e9; const HZ = 30, sv = [], lv = [], clear = [], jump = []; let swim = 0, land = 0, edge = 0, surf = 0, walk = 0, up = 0, n = 0, p = null;
  for (let k = 0; k < sec * HZ; k++) {
    stepFish(bodies, schoolsOf(fish), () => L, k / HZ, k ? 1 / HZ : 0, {wide, tall, deep, heightAt, obstacles: rockObstacles(tier, wide, deep), feed: null, hall: null}, b); const c = bodies[0][1].course, g = c.gait, x = b.positions[0], y = b.positions[1], z = b.positions[2]; if (k < 5 * HZ) { p = [x, y, z]; continue; }
    const v = Math.hypot(x - p[0], y - p[1], z - p[2]) * HZ / L; p = [x, y, z]; n++; jump.push(v); const onland = g ? Math.min(g.f, g.h) : Math.max(0, ((c.land ?? 0) - .7) / .3), dry = heightAt(x, z) > water - .3 * L;
    if (onland > .9 && (dry || c.land > .9)) { land++; lv.push(v); if (v > .03) walk++; clear.push((y - heightAt(x, z)) / L); if ((c.upright ?? 0) > .5) up++; } else if (onland < .1 && !(c.land > .1)) { swim++; sv.push(v); top = Math.min(top, (water - y) / L); if (water - y < .4 * L) surf++; } else edge++;
  }
  console.log(`  ${tier}단계${beach ? '(모래사장)' : ''}  헤엄 ${pc(swim / n)} · 물가 ${pc(edge / n)} · 뭍 ${pc(land / n)} │ 헤엄 빠르기 가운데 ${f2(q(sv, .5))} · 빠른 쪽 ${f2(q(sv, .95))} 몸길이/초 · 수면 가까이 ${pc(surf / Math.max(1, swim))}(가장 얕게 ${f2(top)}) │ 뭍에서 걷는 몫 ${pc(walk / Math.max(1, land))} · 걷는 빠르기 ${f2(q(lv.filter((v) => v > .03), .5))} · 몸 가운데 높이 ${f2(q(clear, .05))} ~ ${f2(q(clear, .95))} 몸길이 · 꼿꼿이 선 몫 ${pc(up / Math.max(1, land))} │ 가장 크게 튄 빠르기 ${f2(q(jump, 1))}`);
}
await MeshoptDecoder.ready; const webp = {name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())};
for (const key of [fam, 'juv_' + fam, 'fry_' + fam]) {
  let buf; try { buf = readFileSync(`public/aqua/models/fish/${key}.glb`); } catch { continue; } const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp).parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), ''), holder = new T.Group(); holder.add(g.scene);
  const feet = ['paw_L', 'paw_R', 'ankle_L', 'ankle_R'].map((n) => g.scene.getObjectByName(n)); if (feet.some((x) => !x)) { console.log(`■ ${key} — 네발 뼈(paw_* · ankle_*)가 없어 걸음은 안 잰다`); continue; }
  const anim = fishMotion(g.scene, fam, key), dt = 1 / 60, V = .2, v3 = new T.Vector3(), low = [], pts = feet.map(() => null);
  // 발마다 바닥에 닿는 점 하나 — 쉬는 자세에서 그 발 뼈에 가장 많이 묶인 꼭짓점 중 가장 낮은 것
  let mesh; g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); g.scene.updateMatrixWorld(true); const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, jy = feet.map(() => 1e9);
  for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { if (sw.getComponent(i, k) < .8) continue; const f = feet.indexOf(mesh.skeleton.bones[si.getComponent(i, k)]); if (f < 0) continue; const y = mesh.getVertexPosition(i, v3).y; if (y < jy[f]) { jy[f] = y; pts[f] = i; } }
  const last = feet.map(() => null), slip = [], hi = feet.map(() => -1e9), lo = feet.map(() => 1e9), track = feet.map(() => []);
  for (let k = 0; k < 900; k++) { holder.position.x += V * 2 * dt; anim(k * dt, 1, {dt, effort: 1, speed: V, land: 1, amp: .4, gait: {f: 1, h: 1, dive: 0, look: 0, sniff: 0, rear: 0, shake: 0, gf: 0, gh: 0}}); holder.updateMatrixWorld(true); if (k < 200) continue; if (k % 20 === 0) { let y = 1e9; for (let i = 0; i < si.count; i += 2) y = Math.min(y, mesh.localToWorld(mesh.getVertexPosition(i, v3)).y); low.push(y / 2); } feet.forEach((_, f) => { const w = mesh.localToWorld(mesh.getVertexPosition(pts[f], v3)).clone(); track[f].push(w); lo[f] = Math.min(lo[f], w.y); hi[f] = Math.max(hi[f], w.y); }); }
  track.forEach((t, f) => { for (let i = 1; i < t.length; i++) if (t[i].y - lo[f] < .012 && t[i - 1].y - lo[f] < .012) slip.push(Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt / (V * 2)); });
  console.log(`■ ${key} — 걸음(몸길이 ${V}배/초)  몸 맨 아래 높이 ${f2(q(low, 0))} ~ ${f2(q(low, 1))} 몸길이(몸 가운데 기준 — 길의 높이와 같아야 안 뜨고 안 묻힌다) · 발 들린 높이 ${hi.map((h, i) => ((h - lo[i]) / 2).toFixed(3)).join(' ')} · 딛은 발 미끄러짐 가운데 ${f2(q(slip, .5))} · 90% ${f2(q(slip, .9))} 배`);
}

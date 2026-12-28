// 해변 걸음을 게임 그대로 잰다(2026-12-28) — 길(stepFish) → 몸 세우기(scene.ts 와 같은 순서) → 움직임(fishMotion) → 진짜 메시 꼭짓점과 그 자리 모래 높이.
//   measure.mjs 는 평평한 바닥 · 제 크기 몸으로만 재서, 큰 물고기가 있는 수조에서 작게 그려진 몸이 떠서 걷는 것 · 몸이 카메라 쪽으로 돌아가 옆으로 미끄러지는 것을 못 잡았다.
//   node design/aqua3d-review/tools/landwalk.mjs otter,walrus [--max 2500] [--tier 9] [--sec 500] [--hz 30] [--json]
//   --foot HL [--n 60] 그 발의 걸음을 프레임마다(빠르기 · 도는 빠르기 · 틈 · 미끄럼)
//   --brief 발마다 미끄러짐 · 디딘 몫만 한 줄로(배 = 몸 빠르기의 몇 배)
//   --max 수조에서 가장 큰 물고기(cm) — 이 값이 클수록 다른 몸이 작게 그려진다. 0 이면 저 혼자
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fishMotion} from '../../../src/lib/aqua3d/glb.ts';
import {bodyMeasure, glbUpright} from '../../../src/lib/aqua3d/anatomy.ts';
import {stepFish} from '../../../src/lib/aqua3d/fishstep.ts';
import {BEACH_SHELF, BEACH_TOP, hasBeach, rockObstacles, shoreLocal, tankBed} from '../../../src/lib/aqua3d/habitat.ts';
import {reefReach} from '../../../src/lib/aqua3d/reef.ts';
import {SEA, seaAxes} from '../../../src/lib/aqua3d/tiers.ts';
import {tankDeep} from '../../../src/lib/aqua3d/tunnel.ts';
import {WORLD, bankAngle, fishLength, realLength, schoolsOf, setSizeUnit, sizeUnitFor, tankTall, wideScale} from '../../../src/lib/aqua3d/world.ts';
import {faceSide, landHold, limitPitch, sideOnOf, turnRate, SIDE_HOLD, SIDE_SWITCH_S} from '../../../src/lib/aqua3d/sideon.ts';
import {BEACH_RIGHT_X} from '../../../src/lib/aqua3d/habits.ts';
import {FISH_BASE_CM} from '../../../src/lib/aquarium.ts';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const fams = args[0].split(','), maxCm = +opt('max', 0), tier = +opt('tier', 9), sec = +opt('sec', 500), HZ = +opt('hz', 30), trace = args.includes('--trace'), one = opt('foot', ''); let yaw0 = null;
const q = (a, p) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }, f = (x, n = 3) => Number.isFinite(x) ? x.toFixed(n) : '-';
await MeshoptDecoder.ready; const webp = {name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())};
const ax = seaAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier);
const bed = tankBed(Math.min(tier, 6), beach), heightAt = (x, z) => WORLD.floor + (bed.sample(x / wide, z / deep) - WORLD.floor) * tall, shore = beach ? (y, z = 0) => { const ly = WORLD.floor + (y - WORLD.floor) / tall; return (shoreLocal(ly, z / deep, beach) - reefReach(ly, BEACH_SHELF, ax.x)) * wide; } : undefined, obstacles = rockObstacles(tier, wide, deep);
export const rows = [];
for (const fam of fams) {
  const cm = FISH_BASE_CM[fam] ?? 50, unit = sizeUnitFor(Math.max(maxCm, cm), WORLD.width * wide / SEA.x); setSizeUnit(unit); const shown = realLength(cm), L = Math.max(fishLength(cm, fam), shown);
  const buf = readFileSync(`public/aqua/models/fish/${fam}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp).parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const inner = g.scene, root = new T.Group(); inner.rotation.z = glbUpright(fam, fam); inner.updateMatrixWorld(true); const box = new T.Box3().setFromObject(inner), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()); inner.position.sub(mid); root.add(inner); root.scale.setScalar(shown / bodyMeasure(fam, fam, size));
  const anim = fishMotion(inner, fam, fam); let mesh; inner.traverse((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  // 발 꼭짓점 — 가장 큰 뼈가 발(앞발 paw · blade, 뒷발 ankle · toe · sole, 무릎이 없는 몸은 다리 끝)인 점. 나머지는 배 · 꼬리(틈만 잰다)
  const N = mesh.geometry.attributes.position.count, SI = mesh.geometry.attributes.skinIndex, SW = mesh.geometry.attributes.skinWeight, names = mesh.skeleton.bones.map((o) => o.name), FEET = names.some((n) => /^(ankle|sole)_/.test(n)) ? /^(paw|blade|ankle|toe|sole)_/ : /^leg_/, footOf = (i) => { let w = 0, j = 0; for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > w) { w = SW.getComponent(i, k); j = SI.getComponent(i, k); } const n = names[j]; return FEET.test(n) ? (/paw|blade/.test(n) ? 'F' : 'H') + n.slice(-1) : ''; };
  const pick = [], feet = new Map(); { const all = Array.from({length: N}, (_, i) => footOf(i)), nf = all.filter(Boolean).length, sf = Math.max(1, Math.floor(nf / 900)), sb = Math.max(1, Math.floor((N - nf) / 700)); let a = 0, c0 = 0; for (let i = 0; i < N; i++) { const h = all[i]; if (h ? a++ % sf : c0++ % sb) continue; if (h) { if (!feet.has(h)) feet.set(h, []); feet.get(h).push(pick.length); } pick.push(i); } }
  const id = 11, fish = [{id, family: fam, length: L}], bodies = [[id, {family: fam, key: fam, length: L, shown, phase: 0, course: {}}]], b = {positions: new Float32Array(3), heading: new Float32Array(3), lengths: new Float32Array(1), pinned: new Float32Array(1), offsets: new Float32Array(3), rolls: new Float32Array(1), courses: [], count: 0, shore, beach: beach ? {x: 5.8 * wide, z: 3 * deep * -.5, r: 2, h: BEACH_TOP - WORLD.floor, kind: 'beach', maxX: BEACH_RIGHT_X * wide} : undefined}, schools = schoolsOf(fish);
  const dir = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(0, 1, 0), vert = new T.Vector3(), M = new T.Matrix4(), want = new T.Quaternion(), qa = new T.Quaternion(), X = new T.Vector3(1, 0, 0), v = new T.Vector3(), viewH = {x: 0, z: -1}, owner = {};
  const footSlip = new Map([...feet.keys()].map((h) => [h, []])), best = []; let fresh = true, prev = null; const gapW = [], gapS = [], slip = [], held = [], yaw = [], sp = [], footGap = new Map([...feet.keys()].map((h) => [h, []])), last = new Float32Array(pick.length * 3), gapL = new Float32Array(pick.length).fill(9), mv3 = new Float32Array(pick.length); let nw = 0, ns = 0, had = false;
  for (let k = 0; k < sec * HZ; k++) {
    const dt = k ? 1 / HZ : 0, m = bodies[0][1]; stepFish(bodies, schools, () => L, k / HZ, dt, {wide, tall, deep, heightAt, obstacles, feed: null, hall: null}, b); const c = m.course;
    const x = b.positions[0], y = b.positions[1], z = b.positions[2]; root.position.set(x, y, z); dir.set(b.heading[0], b.heading[1], b.heading[2]).normalize(); const quad = !!m.swim?.quad, so = sideOnOf(fam) * (1 - landHold(c.land));
    if (so > 0) { faceSide(dir, viewH, so, owner, dt, SIDE_HOLD, SIDE_SWITCH_S); limitPitch(dir, viewH); }
    side.crossVectors(dir, up).normalize(); vert.crossVectors(side, dir).normalize(); want.setFromRotationMatrix(M.makeBasis(dir, vert, side)); want.multiply(qa.setFromAxisAngle(X, bankAngle(c.turn) * (1 - landHold(c.land)) + (b.rolls[0] ?? 0))); const qk = dt * turnRate(c.land, quad); if (fresh || qk >= 1) { root.quaternion.copy(want); fresh = false; } else root.quaternion.slerp(want, qk);
    const land = c.gait ? Math.min(c.gait.f, c.gait.h) : c.land ?? 0; if (land < .5) { had = false; prev = null; if (k % 3) continue; anim(m.phase, 1, {...c, dt: dt * 3}); continue; }
    anim(m.phase, 1, {...c, dt}); root.updateMatrixWorld(true); const bv = prev ? Math.hypot(x - prev[0], z - prev[2]) / dt / shown : 0; const mv = prev ? [x - prev[0], z - prev[2]] : [0, 0]; prev = [x, y, z];
    let lo = 1e9; for (let i = 0; i < pick.length; i++) { mesh.localToWorld(mesh.getVertexPosition(pick[i], v)); const gp = (v.y - heightAt(v.x, v.z)) / shown; if (gp < lo) lo = gp; mv3[i] = had ? Math.hypot(v.x - last[i * 3], v.z - last[i * 3 + 2]) / dt / shown : 0; last[i * 3] = v.x; last[i * 3 + 1] = v.y; last[i * 3 + 2] = v.z; gapL[i] = gp; }
    // 디딘 발 — 발에서 가장 낮은 점이 모래에 닿은 발(틈 0.015 안). 그 발바닥(가장 낮은 점 0.008 안)이 옆으로 움직인 빠르기
    const sl = [], who = []; for (const [h, ids] of feet) { let fl = 9; for (const i of ids) if (gapL[i] < fl) fl = gapL[i]; if (land > .95) footGap.get(h).push(fl); if (fl > .015) continue; const mm = ids.filter((i) => gapL[i] < fl + .008).map((i) => mv3[i]); sl.push(q(mm, .5)); who.push(h); }
    if (had && land > .95 && heightAt(x, z) > WORLD.floor + (5.5 - WORLD.floor) * tall) { if (bv > .04) { nw++; sp.push(bv); gapW.push(lo); held.push(sl.length); for (const e of sl) slip.push(e / bv); who.forEach((h, i) => footSlip.get(h).push(sl[i] / bv)); if (sl.length) best.push(Math.min(...sl) / bv); dir.set(1, 0, 0).applyQuaternion(root.quaternion); const a = Math.atan2(dir.x * mv[1] - dir.z * mv[0], dir.x * mv[0] + dir.z * mv[1]); yaw.push(Math.abs(a) * 57.3); } else { ns++; gapS.push(lo); } if (one) { const j = who.indexOf(one), y2 = Math.atan2(-dir.z, dir.x), dy = y2 - (yaw0 ?? y2); yaw0 = y2; if (nw > 60 && nw < 60 + (+opt('n', 60))) console.log(f(k / HZ, 2), '빠르기', f(bv, 2), '돎', f(Math.atan2(Math.sin(dy), Math.cos(dy)) / dt, 2), one, '틈', f(footGap.get(one).at(-1)), '미끄럼', j < 0 ? '들림' : f(sl[j] / bv, 2), '│ 발 높이', [...footGap].map(([h, g]) => h + f(g.at(-1))).join(' '), '코 들림', f(Math.asin(dir.y) * 57.3, 1), '모래 비탈', f(Math.atan2(heightAt(x + dir.x * .2 * shown, z + dir.z * .2 * shown) - heightAt(x - dir.x * .2 * shown, z - dir.z * .2 * shown), .4 * shown) * 57.3, 1), '몸 구름', f((b.rolls[0] ?? 0) * 57.3, 1)); }
    if (trace && k % 15 === 0) console.log((k / HZ).toFixed(1), 'v', f(bv, 2), 'gap', f(lo), 'slip', sl.map((e) => f(e / Math.max(.01, bv), 2)).join('/')); }
    had = true;
  }
  // 시험(landwalk.test.ts)이 읽는 값 — 빠르기(몸길이/초) · 바닥 틈(몸길이) · 발마다 미끄러짐(몸 빠르기의 배) · 디딘 발이 없는 몫 · 가는 쪽과 어긋남(도)
  rows.push({fam, shown, L, walk: nw, speed: q(sp, .5), gap: [q(gapW, .1), q(gapW, .5), q(gapW, .9)], stand: q(gapS, .5), slip: Object.fromEntries([...footSlip].map(([h, a]) => [h, q(a, .5)])), none: held.filter((n) => !n).length / Math.max(1, held.length), off: q(yaw, .9)}); if (args.includes('--json')) continue; if (args.includes('--brief')) { console.log(`${fam.padEnd(20)} 빠르기 ${f(q(sp, .5), 2)} │ 틈 ${f(q(gapW, .1))}/${f(q(gapW, .5))}/${f(q(gapW, .9))} 설 때 ${f(q(gapS, .5))} │ 발마다 미끄러짐 ${[...footSlip].map(([h, a]) => h + ' ' + f(q(a, .5), 2) + '(' + f(a.length / Math.max(1, nw) * 100, 0) + '%)').join(' ')} │ 가장 덜 미끄러진 발 ${f(q(best, .5), 2)}/${f(q(best, .9), 2)} · 디딘 발 0개 ${f(held.filter((n) => !n).length / Math.max(1, held.length) * 100, 0)}%`); continue; }
  console.log(`${fam.padEnd(20)} 그린 ${f(shown, 2)} · 길 ${f(L, 2)} │ 걷기 ${String(nw).padStart(5)} 서기 ${String(ns).padStart(5)}프레임 · 빠르기 ${f(q(sp, .5), 2)}/${f(q(sp, .95), 2)} 몸길이/초 │ 걸을 때 바닥 틈 10% ${f(q(gapW, .1))} 가운데 ${f(q(gapW, .5))} 90% ${f(q(gapW, .9))} · 설 때 ${f(q(gapS, .5))} │ 디딘 곳 미끄러짐 가운데 ${f(q(slip, .5), 2)} 90% ${f(q(slip, .9), 2)} 배 · 디딘 발 0개 ${f(held.filter((n) => !n).length / Math.max(1, held.length) * 100, 0)}% │ 발마다 가장 낮은 점 10%/90% ${[...footGap].map(([h, a]) => h + ' ' + f(q(a, .1), 2) + '~' + f(q(a, .9), 2)).join(' ')} │ 가는 쪽과 어긋남 가운데 ${f(q(yaw, .5), 0)}° 90% ${f(q(yaw, .9), 0)}°`);
}
if (args.includes('--json')) console.log(JSON.stringify(rows));

// 갈라파고스 개체 업그레이드(2026-12-04) [사용자: "갈라파고스 개체 확인하고 업그레이드 해줘 모델과 움직임 모두"] — 실제 GLB · 실제 fishMotion · 실제 한 프레임으로 잰다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { isRayRig } from "./raymotion.ts";
import { isSealionRig } from "./sealionmotion.ts";
import { isTurtleRig } from "./seaturtlemotion.ts";
import { FLOAT_Y, habitOf, type Course } from "./habits.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { fishLength, tankTall, wideScale, WORLD } from "./world.ts";
import { FISH_BASE_CM } from "../aquarium.ts";
import { bodyMeasure } from "./anatomy.ts";
import { WATER_LIGHT } from "./waterlight.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { ALL_FORMS } from "../aquarium.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) }, ages = (f: string) => [f, "juv_" + f, "fry_" + f];
async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); let mesh!: T.SkinnedMesh; g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; }); return { holder, scene: g.scene, mesh };
}
const at = (s: T.Object3D, n: string) => s.getObjectByName(n)!.getWorldPosition(new T.Vector3());
const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

// 2026-12-04 밤 — 남극 펭귄 넷 · 물개 · 큰바다사자 · 강치도 같은 몸 · 같은 움직임이라 같은 기준으로 잰다
const PENGUINS = ["galapagos_penguin", "emperor_penguin", "gentoo_penguin", "chinstrap_penguin", "adelie_penguin"];
const SEALIONS = ["galapagos_sea_lion", "galapagos_fur_seal", "fur_seal", "steller_sea_lion", "japanese_sea_lion"];
const stepBuffers = (n: number) => ({ positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0 });

test("새로 지은 종은 세 나이가 서로 다른 모델이다", () => {
  const rigs = JSON.parse(readFileSync("design/aqua3d-review/galapagos/sculpt/rigs.json", "utf8")) as Record<string, unknown>;
  // 다 큰 모습 하나뿐인 종(별무리어의 끝 모습) — 어린 모습은 별무리어 것이라 견줄 세 나이가 없다. 정말 없는지도 본다
  const solo = ["moon_jelly", "aurora_ray"], forms = new Set<string>(ALL_FORMS.map((f) => f.key));
  for (const f of solo) assert.deepEqual(ages(f).filter((k) => forms.has(k)), [f], f);
  for (const f of Object.keys(rigs).filter((k) => k !== "_" && !solo.includes(k) && !/^(fry|juv)_/.test(k))) assert.equal(new Set(ages(f).map((k) => readFileSync(`public/aqua/models/fish/${k}.glb`).toString("base64"))).size, 3, f);
});

test("바다사자 · 물개 — 땅에선 앞지느러미로 상체를 세우고(머리가 골반보다 몸길이 20% 넘게 높다), 걸을 때 딛은 네 발이 안 미끄러진다", async () => {
  for (const fam of SEALIONS) for (const key of ages(fam)) {
    const { holder, scene } = await load(key); assert.ok(isSealionRig(scene), key); const anim = fishMotion(scene, fam, key), dt = 1 / 60, V = 0.15, feet = ["paw_L", "paw_R", "ankle_L", "ankle_R"], track = feet.map(() => [] as T.Vector3[]);
    for (let k = 0; k < 900; k++) { holder.position.x += V * 2 * dt; anim(k * dt, 1, { dt, effort: 1, amp: 0.4, speed: V, land: 1, fours: 1 } as never); holder.updateMatrixWorld(true); if (k < 300) continue; feet.forEach((n, f) => track[f].push(at(scene, n))); assert.ok(at(scene, "spine_0").y - at(scene, "spine_5").y > 0.25, `${key} 걷는데 머리가 낮다`); }
    track.forEach((t, f) => { const lo = Math.min(...t.map((p) => p.y)), hi = Math.max(...t.map((p) => p.y)), slip: number[] = []; for (let i = 1; i < t.length; i++) if (t[i].y - lo < 0.004 && t[i - 1].y - lo < 0.004) slip.push(t[i].distanceTo(t[i - 1]) / dt / (V * 2)); assert.ok(hi - lo > 0.04, `${key} ${feet[f]} 안 들린다`); assert.ok(slip.length > 60 && med(slip) < 0.12, `${key} ${feet[f]} 미끄러짐 ${med(slip).toFixed(2)}`); });
    // 가만히 있으면 앉아서 상체를 더 높이 세운다
    let top = 0; for (let k = 0; k < 2600; k++) { anim(20 + k * dt, 1, { dt, effort: 0.1, amp: 0.12, speed: 0, land: 1, fours: 1 } as never); if (k % 30 === 0) { holder.updateMatrixWorld(true); top = Math.max(top, at(scene, "spine_0").y - at(scene, "spine_5").y); } }
    assert.ok(top > 0.42, `${key} 앉은 높이 ${top.toFixed(2)}`);
  }
});

test("바다사자 · 물개 — 앉아 쉬다 가끔 왼쪽 뒷지느러미를 들어 옆구리를 긁는다(2026-12-25), 그 밖엔 두 뒷지느러미가 같은 높이다", async () => {
  for (const key of ["galapagos_sea_lion", "juv_steller_sea_lion", "fry_fur_seal", "japanese_sea_lion", "galapagos_fur_seal"]) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, key.replace(/^(juv|fry)_/, ""), key), d: number[] = [];
    for (let k = 0; k < 60 * 70; k++) { anim(20 + k / 60, 1, { dt: 1 / 60, effort: 0.1, amp: 0.12, speed: 0, land: 1, fours: 1 } as never); if (k < 300 || k % 6) continue; holder.updateMatrixWorld(true); d.push(at(scene, "toe_L").y - at(scene, "toe_R").y); }
    assert.ok(Math.max(...d) > 0.12, `${key} 안 긁는다 ${Math.max(...d).toFixed(2)}`); assert.ok(med(d) < 0.01 && Math.min(...d) > -0.02, `${key} 늘 들고 있다 ${med(d).toFixed(2)}`);
  }
});

test("바다사자 · 물개 헤엄 — 앞지느러미를 옆으로 벌렸다 뒤로 쓸어 배에 붙이고, 뒷지느러미는 뒤로 모은다", async () => {
  for (const key of SEALIONS) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, key, key); const out: number[] = [], back: number[] = [];
    for (let k = 0; k < 600; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.45, hover: 0 } as never); if (k < 120) continue; holder.updateMatrixWorld(true); const s = at(scene, "fin_L"), b = at(scene, "blade_L"), spine = new T.Quaternion(); scene.getObjectByName("spine_2")!.getWorldQuaternion(spine).invert(); b.sub(s).applyQuaternion(spine); out.push(b.z); back.push(b.x); const h = at(scene, "ankle_L"), t = at(scene, "toe_L"); const hp = new T.Quaternion(); scene.getObjectByName("spine_5")!.getWorldQuaternion(hp).invert(); t.sub(h).applyQuaternion(hp); assert.ok(t.x < -0.1 && Math.abs(t.z) < 0.1, `${key} 뒷지느러미가 벌어졌다 ${t.toArray().map((v) => v.toFixed(2))}`); }
    assert.ok(Math.max(...out) > 0.35, `${key} 옆으로 벌림 ${Math.max(...out).toFixed(2)}`); assert.ok(Math.min(...back) < -0.4, `${key} 뒤로 쓸기 ${Math.min(...back).toFixed(2)}`); assert.ok(Math.min(...out) < 0.22, `${key} 몸에 붙이기 ${Math.min(...out).toFixed(2)}`);
  }
});

test("모래사장이 없으면 바닥에 앉지 않고 수면에 떠서 쉰다 — 있으면 올라가 걷는다(raft)", () => {
  for (const f of SEALIONS) { const h = habitOf(f); assert.ok(h.raft && h.fours && h.walk && h.haul, f); }
  for (const f of PENGUINS) assert.equal(habitOf(f).raft, "prone", f);
  // 펭귄(2026-12-04) — 모래사장이 없는 4 · 6단계에선 물속 바닥에 서지 않고(upright 0) 수면에 엎드려 뜬다. 9단계에선 모래사장에 서서 걷는다
  for (const tier of [4, 6, 9]) {
    const ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), beach = hasBeach(tier), wide = wideScale(0) * ax.x, { tall, deep } = ax, L = fishLength(FISH_BASE_CM.galapagos_penguin, "adult" as never), b = { ...stepBuffers(1), shore: beach ? (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, true) * wide : undefined, beach: beach ? { x: 4.65 * wide, z: -0.5, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" } : undefined } as never as { positions: Float32Array; rolls: Float32Array; courses: { upright?: number; belly?: number }[] };
    const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall, m = [[7, { family: "galapagos_penguin", key: "galapagos_penguin", length: L, phase: 0, course: {} }]] as never, water = WORLD.floor + (FLOAT_Y - WORLD.floor) * tall; let up = 0, float = 0, worst = 0, rolled = 0, n = 0;
    for (let k = 0; k < 400 * 15; k++) { stepFish(m, new Map(), () => L, k / 15, k ? 1 / 15 : 0, { wide, tall, deep, heightAt, obstacles: rockObstacles(tier, wide, deep), feed: null, hall: null } as never, b as never); const c = b.courses[0]; n++; if ((c.upright ?? 0) > 0.5) up++; if ((c.belly ?? 0) > 0.98) { float++; worst = Math.max(worst, Math.abs(water - b.positions[1]) / L); rolled = Math.max(rolled, Math.abs(b.rolls[0])); } }
    if (beach) assert.ok(up / n > 0.3 && float === 0, `${tier}단계 선 몫 ${(up / n).toFixed(2)} 뜬 몫 ${(float / n).toFixed(2)}`); else assert.ok(up === 0 && float / n > 0.3 && worst < 0.25 && rolled < 0.6, `${tier}단계 선 몫 ${(up / n).toFixed(2)} 뜬 몫 ${(float / n).toFixed(2)} 수면에서 ${worst.toFixed(2)} 구름 ${rolled.toFixed(2)}`);
  }
});

test("가오리 — 날개 끝이 크게 · 뿌리보다 늦게 움직인다(예전 악마가오리 · 매가오리 날개는 굳어 있었다). 대리석가오리는 가장자리 물결이 머리에서 꼬리로 흐른다", async () => {
  const lagOf = (a: number[], b: number[], max: number) => { const n = (v: number[]) => { const m = v.reduce((s, x) => s + x, 0) / v.length; return v.map((x) => x - m); }, A = n(a), B = n(b); let best = -9, lag = 0; for (let k = -max; k <= max; k++) { let s = 0, sa = 0, sb = 0; for (let i = max; i < A.length - max; i++) { s += A[i] * B[i + k]; sa += A[i] ** 2; sb += B[i + k] ** 2; } const c = s / Math.sqrt(sa * sb || 1); if (c > best) { best = c; lag = k; } } return lag; };
  for (const fam of ["golden_cownose_ray", "spotted_eagle_ray", "mobula_ray", "marble_ray"]) for (const key of ages(fam)) {
    const { holder, scene } = await load(key); assert.ok(isRayRig(scene), key); const anim = fishMotion(scene, fam, key), inBody = (n: string) => { const b = scene.getObjectByName("spine_2")!, q = b.getWorldQuaternion(new T.Quaternion()).invert(); return at(scene, n).sub(at(scene, "spine_2")).applyQuaternion(q); };
    const root: number[] = [], tip: number[] = [], lead: number[] = [], trail: number[] = []; for (let k = 0; k < 1200; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.45, hover: 0 } as never); if (k < 120) continue; holder.updateMatrixWorld(true); root.push(inBody("wing_L_01").y); tip.push(inBody("wing_L_31").y); lead.push(inBody("wing_L_30").y); trail.push(inBody("wing_L_33").y); }
    const range = (v: number[]) => Math.max(...v) - Math.min(...v);
    if (fam === "marble_ray") { assert.ok(range(lead) > 0.06 && range(trail) > 0.06, `${key} 물결 ${range(lead).toFixed(2)} ${range(trail).toFixed(2)}`); assert.ok(lagOf(lead, trail, 30) > 3, `${key} 물결 방향 ${lagOf(lead, trail, 30)}`); }
    else { assert.ok(range(tip) > 0.3, `${key} 날개 끝 ${range(tip).toFixed(2)}`); assert.ok(range(tip) > 4 * range(root), key); assert.ok(lagOf(root, tip, 40) > 2, `${key} 끝이 안 늦다 ${lagOf(root, tip, 40)}`); }
  }
});

test("바다거북 — 앞지느러미 둘을 같이 위아래로 크게 젓고(내려칠 때 앞날을 숙인다) 끝이 늦게 따라온다. 등딱지는 휘지 않는다", async () => {
  for (const fam of ["hawksbill_turtle", "loggerhead_turtle", "leatherback_turtle"]) for (const key of ages(fam)) {
    const { holder, scene } = await load(key); assert.ok(isTurtleRig(scene) && !isSealionRig(scene), key); const anim = fishMotion(scene, fam, key), L: number[] = [], R: number[] = [], el: number[] = [], feather: number[] = [], q = new T.Quaternion(), shell = new T.Quaternion(), e = new T.Vector3();
    const edge0 = (() => { scene.updateMatrixWorld(true); const b = scene.getObjectByName("paw_L")!; return new T.Vector3(0.95, 0.05, 0.42).normalize().applyQuaternion(b.getWorldQuaternion(new T.Quaternion()).invert()); })();
    for (let k = 0; k < 900; k++) {
      anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.6, hover: 0, feed: 1 } as never); if (k < 120) continue; holder.updateMatrixWorld(true); scene.getObjectByName("spine_2")!.getWorldQuaternion(shell).invert();
      const rel = (n: string, o: string) => at(scene, n).sub(at(scene, o)).applyQuaternion(shell); L.push(rel("blade_L", "fin_L").y); R.push(rel("blade_R", "fin_R").y); el.push(rel("paw_L", "fin_L").y); scene.getObjectByName("paw_L")!.getWorldQuaternion(q); feather.push(e.copy(edge0).applyQuaternion(q).applyQuaternion(shell).y);
      for (const n of ["spine_3", "spine_4"]) assert.ok(scene.getObjectByName(n)!.quaternion.angleTo(new T.Quaternion()) < 1e-3, `${key} 등딱지가 휜다`);
    }
    const hi = Math.max(...L), lo = Math.min(...L); assert.ok(hi > 0.14 && lo < -0.14, `${key} 젓기 ${lo.toFixed(2)} ~ ${hi.toFixed(2)}`); assert.ok(Math.max(...L.map((v, i) => Math.abs(v - R[i]))) < 0.02, `${key} 좌우가 따로 젓는다`);
    const down: number[] = [], up: number[] = []; for (let i = 1; i < L.length; i++) { const v = (L[i] - L[i - 1]) * 60; if (v < -0.3) down.push(feather[i]); else if (v > 0.3) up.push(feather[i]); } assert.ok(med(down) < -0.15 && med(up) > 0.1, `${key} 앞날 — 내려칠 때 ${med(down).toFixed(2)} · 올릴 때 ${med(up).toFixed(2)}`);
  }
});

/** 발끝 — 그 뼈에 묶인 가장 먼 정점 */
const tipOf = (mesh: T.SkinnedMesh, name: string) => { const k = mesh.skeleton.bones.findIndex((b) => b.name === name), si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, o = mesh.skeleton.bones[k].getWorldPosition(new T.Vector3()), v = new T.Vector3(); let best = 0, r = 0; for (let i = 0; i < si.count; i++) if (si.getX(i) === k && sw.getX(i) > 0.6) { mesh.getVertexPosition(i, v); const d = v.distanceTo(o); if (d > best) { best = d; r = i; } } return r; };
const sizeOf = (mesh: T.SkinnedMesh) => { const b = new T.Box3(), v = new T.Vector3(); for (let i = 0; i < mesh.geometry.attributes.position.count; i++) b.expandByPoint(mesh.getVertexPosition(i, v)); return b.getSize(new T.Vector3()); };

test("게 · 가재 — 딛은 발은 땅에 붙어 있고(도는 동안에도) 번갈아 든다. 게는 옆으로, 가재는 앞으로 걷는다", async () => {
  for (const [fam, V, W] of [["sally_lightfoot_crab", 0.2, -0.4], ["galapagos_lobster", 0.12, 0.3], ["snow_crab", 0.2, -0.4], ["king_crab", 0.2, -0.4], ["lobster", 0.12, 0.3]] as const) for (const key of ages(fam)) {
    const { holder, scene, mesh } = await load(key); holder.updateMatrixWorld(true); const U = bodyMeasure(fam, key, sizeOf(mesh)), feet = mesh.skeleton.bones.map((b) => b.name).filter((n) => n.startsWith("foot_")), tips = feet.map((n) => tipOf(mesh, n)), tr = feet.map(() => [] as T.Vector3[]), anim = fishMotion(scene, fam, key), v = new T.Vector3(), dt = 1 / 60; assert.equal(feet.length, { galapagos_lobster: 10, king_crab: 6 }[fam as string] ?? 8); let up = 0, cnt = 0;
    for (let k = 0; k < 1100; k++) { holder.rotation.y += W * dt; holder.position.add(new T.Vector3(V * U * dt, 0, 0).applyQuaternion(holder.quaternion)); anim(k * dt, 1, { dt, effort: 1, amp: 0.4, speed: V, turn: W, ground: 1 } as never); holder.updateMatrixWorld(true); mesh.skeleton.update(); if (k < 400) continue; tips.forEach((i, f) => { mesh.getVertexPosition(i, v); tr[f].push(v.clone().applyMatrix4(mesh.matrixWorld)); }) }
    const lo = tr.map((t) => [...t.map((p) => p.y)].sort((a, b) => a - b)[Math.floor(t.length * 0.03)]), hi = tr.map((t) => Math.max(...t.map((p) => p.y))); assert.ok(Math.max(...lo) - Math.min(...lo) < 0.02, `${key} 발 높이가 다르다`);
    tr.forEach((t, f) => { const slip: number[] = []; for (let i = 1; i < t.length; i++) if (t[i].y - lo[f] < 0.005 && t[i - 1].y - lo[f] < 0.005) slip.push(Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt / (V * U)); assert.ok(hi[f] - lo[f] > 0.035, `${key} ${feet[f]} 안 든다`); assert.ok(slip.length > 150 && med(slip) < 0.06, `${key} ${feet[f]} 미끄러짐 ${med(slip).toFixed(2)}`); });
    for (let i = 0; i < tr[0].length; i++) { const n = tr.filter((t, f) => t[i].y - lo[f] > 0.012).length; up = Math.max(up, n); cnt += n; } assert.ok(up < feet.length * 0.8 && cnt / tr[0].length > 1, `${key} 한꺼번에 든 발 ${up}`);
    // 몸이 보는 쪽 — 게는 가는 쪽과 직각, 가재는 나란히
    const q = scene.getObjectByName("spine_0")!.getWorldQuaternion(new T.Quaternion()), f = new T.Vector3(1, 0, 0).applyQuaternion(q), g = new T.Vector3(1, 0, 0).applyQuaternion(holder.quaternion), c = Math.abs(f.dot(g)); if (/lobster/.test(fam)) assert.ok(c > 0.95, `${key} ${c}`); else assert.ok(c < 0.45, `${key} 게가 앞으로 걷는다 ${c.toFixed(2)}`);
  }
});

test("파란고리문어 — 팔 여덟이 따로 움직이고 쉴 때도 끝이 꿈틀댄다. 뿜을 땐 외투막을 앞세워 팔을 한 다발로 끈다", async () => {
  for (const key of ages("blue_ringed_octopus")) {
    const { holder, scene } = await load(key); const anim = fishMotion(scene, "blue_ringed_octopus", key), names = ["L", "R"].flatMap((s) => [1, 2, 3, 4].map((i) => `arm_${s}${i}_6`)), run = (n: number, p: object, f?: () => void) => { for (let k = 0; k < n; k++) { anim(0, 1, { dt: 1 / 60, effort: 1, amp: 0.5, ...p } as never); holder.updateMatrixWorld(true); f?.(); } }; WATER_LIGHT.aquaTime.value = 0; let t = 0; const tick = (n: number, p: object, f?: () => void) => run(n, p, () => { WATER_LIGHT.aquaTime.value = (t += 1 / 60); f?.(); });
    tick(120, { speed: 0, ground: 1 }); const tr = names.map(() => [] as number[]); tick(900, { speed: 0, ground: 1 }, () => names.forEach((n, i) => tr[i].push(at(scene, n).z))); tr.forEach((v, i) => assert.ok(Math.max(...v) - Math.min(...v) > 0.03, `${key} ${names[i]} 가만히 굳어 있다`));
    const cor = (a: number[], b: number[]) => { const m = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length, A = m(a), B = m(b); let s = 0, p = 0, q = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - A) * (b[i] - B); p += (a[i] - A) ** 2; q += (b[i] - B) ** 2; } return Math.abs(s / Math.sqrt(p * q || 1)); }; let sum = 0, n = 0; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { sum += cor(tr[i], tr[j]); n++; } assert.ok(sum / n < 0.6, `${key} 팔이 같이 움직인다 ${(sum / n).toFixed(2)}`);
    tick(150, { speed: 0.6, jet: 0.7, rev: 1, ground: 0 }); const root = at(scene, "spine_0"), tips = names.map((x) => at(scene, x).sub(root)); assert.ok(at(scene, "mantle_2").x < root.x - 0.1, key); for (const v of tips) assert.ok(v.x > 0.2 && Math.hypot(v.y, v.z) < 0.45, `${key} 팔이 안 모였다 ${v.toArray().map((x) => x.toFixed(2))}`); WATER_LIGHT.aquaTime.value = 0;
  }
});

test("앵무조개 — 껍데기를 앞세워 헤엄치고, 먹이 때는 돌아서서 촉수를 앞으로 편다", async () => {
  const { holder, scene } = await load("nautilus"), anim = fishMotion(scene, "nautilus", "nautilus"), run = (n: number, p: object) => { for (let k = 0; k < n; k++) anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, ...p } as never); holder.updateMatrixWorld(true); return at(scene, "tent_L3_2").x; };
  assert.ok(run(300, { speed: 0.1 }) < -0.2); assert.ok(run(400, { speed: 0.1, feed: 1 }) > 0.2);
});

test("대왕조개 — 한자리에 박혀 있고(장식 · 터널 · 돔을 피한 자리, 여러 마리는 떨어져서) 껍데기를 벌렸다 가끔 닫는다", async () => {
  const h = habitOf("giant_clam"); assert.equal(h.seat, "alone"); assert.equal(habitOf("garden_eel").seat, "colony");
  const swim = (ids: [number, string][], obstacles: { x: number; z: number; r: number; h: number }[], sec = 20) => { const L = 1.2, bodies: [number, StepFish][] = ids.map(([id, family]) => [id, { family, key: family, length: L, phase: 0, course: {} } as unknown as StepFish]), b = stepBuffers(ids.length), tr = ids.map(() => [] as T.Vector3[]); for (let k = 0; k < sec * 30; k++) { stepFish(bodies, new Map(), () => L, k / 30, k ? 1 / 30 : 0, { wide: 1.6, tall: 1, deep: 1, heightAt: () => -5.3, obstacles, feed: k > 200 ? { t: 200 / 30, x: 0 } : null, hall: null } as never, b); ids.forEach((_, i) => tr[i].push(new T.Vector3(b.positions[i * 3], b.positions[i * 3 + 1], b.positions[i * 3 + 2]))); } return tr; };
  const rocks = [{ x: 0.4, z: 0.2, r: 1.1, h: 1 }, { x: -2.5, z: 0.6, r: 0.9, h: 1 }], tr = swim([[3, "giant_clam"], [9, "giant_clam"], [14, "carp"]], rocks); for (const i of [0, 1]) { assert.ok(Math.max(...tr[i].map((p) => p.distanceTo(tr[i][0]))) < 1e-3, "움직인다"); for (const r of rocks) assert.ok(Math.hypot(tr[i][0].x - r.x, tr[i][0].z - r.z) > r.r + 0.4, "장식 속"); } assert.ok(tr[0][0].distanceTo(tr[1][0]) > 1, "포개졌다");
  const eels = swim([1, 2, 3, 4, 5].map((i) => [i, "garden_eel"] as [number, string]), rocks, 2); for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { const d = eels[i][0].distanceTo(eels[j][0]); assert.ok(d > 0.25 && d < 3.5, `정원장어 사이 ${d.toFixed(2)}`); }
  const { scene } = await load("giant_clam"), anim = fishMotion(scene, "giant_clam", "giant_clam"), a: number[] = []; for (let k = 0; k < 60 * 70; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 0.3, amp: 0.3, speed: 0, ground: 1 } as never); a.push(2 * Math.asin(scene.getObjectByName("valve_L")!.quaternion.x)); } assert.ok(Math.max(...a) > 0.05 && Math.min(...a) < -0.04, `벌림 ${Math.min(...a).toFixed(2)} ~ ${Math.max(...a).toFixed(2)}`); assert.ok(a.filter((x) => x < 0).length / a.length < 0.3);
});

test("정원장어 — 모래 굴에 꼬리를 박고 서서 하늘거리다 가끔 쏙 들어간다", async () => {
  for (const key of ages("garden_eel")) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, "garden_eel", key), hy: number[] = [], hx: number[] = []; let burrow = 0; for (let k = 0; k < 60 * 100; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 0.3, amp: 0.35, speed: 0, ground: 1, hover: 1 } as never); if (k < 900 || k % 3) continue; holder.updateMatrixWorld(true); const h = at(scene, "body_0"); hy.push(h.y); hx.push(h.x); const c = Array.from({ length: 14 }, (_, i) => at(scene, `body_${i}`)); for (let i = 1; i < 14; i++) if (c[i - 1].y >= 0 && c[i].y < 0) { const q = c[i].clone().lerp(c[i - 1], -c[i].y / (c[i - 1].y - c[i].y)); burrow = Math.max(burrow, Math.hypot(q.x, q.z)); } }
    assert.ok(Math.max(...hy) > 0.95, `${key} 안 선다 ${Math.max(...hy).toFixed(2)}`); assert.ok(Math.min(...hy) < 0.25, `${key} 안 숨는다`); assert.ok(Math.max(...hx) - Math.min(...hx) > 0.2, key); assert.ok(burrow < 0.05, `${key} 굴에서 미끄러진다 ${burrow.toFixed(2)}`); assert.ok(hy.filter((y) => y > 0.6).length / hy.length > 0.45, key);
  }
});

test("리본장어 — 물결이 머리에서 꼬리로 흐르며 커진다. 트럼펫피시 — 몸은 곧고 등지느러미가 물결치며, 멈추면 머리를 아래로 선다", async () => {
  const { holder, scene } = await load("ribbon_eel"), anim = fishMotion(scene, "ribbon_eel", "ribbon_eel"), tr = [1, 7, 10, 14].map(() => [] as number[]); for (let k = 0; k < 900; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.3, hover: 0 } as never); if (k < 200) continue; holder.updateMatrixWorld(true); [1, 7, 10, 14].forEach((n, i) => tr[i].push(at(scene, `body_${n}`).z)); } const range = (v: number[]) => Math.max(...v) - Math.min(...v); assert.ok(range(tr[3]) > 0.15 && range(tr[3]) > 1.6 * range(tr[0]), `꼬리 ${range(tr[3]).toFixed(2)} 머리 ${range(tr[0]).toFixed(2)}`);
  let best = -9, lag = 0; for (let l = -40; l <= 40; l++) { let s = 0; for (let i = 60; i < tr[1].length - 60; i++) s += tr[1][i] * tr[2][i + l]; if (s > best) { best = s; lag = l; } } assert.ok(lag > 0, `물결 방향 ${lag}`);
  const t = await load("spotted_trumpetfish"), a2 = fishMotion(t.scene, "spotted_trumpetfish", "spotted_trumpetfish"), bend: number[] = [], fin: number[] = []; for (let k = 0; k < 400; k++) { a2(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.2, hover: 0 } as never); t.holder.updateMatrixWorld(true); bend.push(Math.abs(at(t.scene, "spine_5").z - at(t.scene, "spine_0").z)); fin.push(t.scene.getObjectByName("df_2")!.quaternion.x); } assert.ok(Math.max(...bend) < 0.12); assert.ok(range(fin) > 0.2); for (let k = 0; k < 500; k++) a2(k / 60, 1, { dt: 1 / 60, effort: 0.3, amp: 0.4, speed: 0, hover: 1 } as never); t.holder.updateMatrixWorld(true); assert.ok(at(t.scene, "spine_5").y - at(t.scene, "spine_0").y > 0.5, "머리를 아래로");
});

test("레드립 배트피시 — 지느러미 네 발로 걷고 딛은 발은 안 미끄러진다", async () => {
  for (const key of ages("red_lipped_batfish")) {
    const { holder, scene, mesh } = await load(key), V = 0.09, W = 0.2, dt = 1 / 60; holder.updateMatrixWorld(true); const feet = ["foot_L1", "foot_R1", "foot_L2", "foot_R2"], tips = feet.map((n) => tipOf(mesh, n)), tr = feet.map(() => [] as T.Vector3[]), anim = fishMotion(scene, "red_lipped_batfish", key), v = new T.Vector3();
    for (let k = 0; k < 1100; k++) { holder.rotation.y += W * dt; holder.position.add(new T.Vector3(V * 2 * dt, 0, 0).applyQuaternion(holder.quaternion)); anim(k * dt, 1, { dt, effort: 1, amp: 0.4, speed: V, turn: W, ground: 1 } as never); holder.updateMatrixWorld(true); mesh.skeleton.update(); if (k > 300) tips.forEach((i, f) => { mesh.getVertexPosition(i, v); tr[f].push(v.clone().applyMatrix4(mesh.matrixWorld)); }); }
    tr.forEach((t, f) => { const lo = Math.min(...t.map((p) => p.y)), slip: number[] = []; for (let i = 1; i < t.length; i++) if (t[i].y - lo < 0.005 && t[i - 1].y - lo < 0.005) slip.push(Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt / (V * 2)); assert.ok(Math.max(...t.map((p) => p.y)) - lo > 0.03, `${key} ${feet[f]}`); assert.ok(slip.length > 150 && med(slip) < 0.06, `${key} ${feet[f]} 미끄러짐 ${med(slip).toFixed(2)}`); });
  }
});

test("피그미해마는 서서 떠다니고 꼬리를 감았다 푼다 · 나뭇잎해룡은 빠를수록 잎이 뒤로 눕는다", async () => {
  for (const key of ages("pygmy_seahorse")) { const { holder, scene } = await load(key), anim = fishMotion(scene, "pygmy_seahorse", key), curl: number[] = []; for (let k = 0; k < 3000; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 0.6, speed: k % 1500 < 750 ? 0 : 0.15, hover: 0 } as never); if (k < 100 || k % 5) continue; holder.updateMatrixWorld(true); const h = at(scene, "head"), m = at(scene, "spine_0"), t = at(scene, "tail_4"); assert.ok(h.y - m.y > 0.35 && m.y - t.y > 0.3, `${key} 안 섰다`); curl.push(at(scene, "tail_8").distanceTo(at(scene, "tail_3"))); } assert.ok(Math.max(...curl) - Math.min(...curl) > 0.05, `${key} 꼬리 ${(Math.max(...curl) - Math.min(...curl)).toFixed(2)}`); }
  const { holder, scene } = await load("leafy_seadragon"), anim = fishMotion(scene, "leafy_seadragon", "leafy_seadragon"), run = (v: number) => { const s: number[] = []; for (let k = 0; k < 1500; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: v } as never); if (k > 300) { holder.updateMatrixWorld(true); s.push(at(scene, "leaf_8_2").x - at(scene, "leaf_8_1").x); } } return s.reduce((a, b) => a + b, 0) / s.length; }; assert.ok(run(0) - run(0.5) > 0.03);
});

// 2026-12-04 밤 — 큰돌고래 · 벨루가 · 범고래 · 밍크 · 귀신 · 혹등 · 향유 · 대왕고래도 꼬리 관절이 생겨 같은 기준으로 잰다
const CETACEANS = ["spotted_dolphin", "pilot_whale", "brydes_whale", "bottlenose_dolphin", "beluga", "orca", "minke_whale", "gray_whale", "humpback_whale", "sperm_whale", "blue_whale"];
/** 가끔 구르는 종 — 구르는 동안은 꼬리가 옆으로 가므로 옆 · 머리 폭은 안 잰다 */
const ROLLS = new Set(["spotted_dolphin", "bottlenose_dolphin", "beluga"]);
test("고래류 열한 종 — 꼬리가 위아래로 크게 차고(머리의 세 배 넘게, 좌우로는 안 흔들린다) 꼬리지느러미는 올라갈 때 앞을 든다", async () => {
  for (const fam of CETACEANS) for (const key of ages(fam)) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, fam, key), tail: number[] = [], head: number[] = [], side: number[] = []; let up = 0, n = 0, prev = NaN; const f = new T.Vector3(), q = new T.Quaternion();
    for (let k = 0; k < 1500; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.9, turn: 0 } as never); holder.updateMatrixWorld(true); if (k < 200) continue; const t = at(scene, "tail_1"), vy = t.y - prev; prev = t.y; tail.push(t.y); side.push(Math.abs(t.z)); head.push(at(scene, "spine_0").y); scene.getObjectByName("tail_1")!.getWorldQuaternion(q); f.set(1, 0, 0).applyQuaternion(q); if (Math.abs(vy) > 0.002) { n++; if (Math.sign(f.y) === Math.sign(vy)) up++; } }
    const span = (a: number[]) => Math.max(...a) - Math.min(...a); if (!ROLLS.has(fam)) assert.ok(Math.max(...side) < 0.08, `${key} 꼬리가 옆으로 ${Math.max(...side).toFixed(2)}`);
    assert.ok(span(tail) > 0.22 && span(tail) < 0.6, `${key} 꼬리 폭 ${span(tail).toFixed(2)}`); if (!ROLLS.has(fam)) assert.ok(span(tail) > span(head) * 3, `${key} 머리 폭 ${span(head).toFixed(2)}`); assert.ok(up / n > 0.75, `${key} 꼬리지느러미가 물을 미는 몫 ${(up / n).toFixed(2)}`);
  }
});

test("펭귄 다섯(갈라파고스 · 황제 · 젠투 · 턱끈 · 아델리) — 물속에선 누워 두 날개를 같이 크게 젓고, 땅에선 꼿꼿이 서서 부리를 앞으로 들고 딛은 발이 안 미끄러진다", async () => {
  for (const fam of PENGUINS) for (const key of ages(fam)) {
    const A = await load(key), swim = fishMotion(A.scene, fam, key), L: number[] = [], R: number[] = [];
    for (let k = 0; k < 600; k++) { swim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.45, turn: 0, upright: 0 } as never); A.holder.updateMatrixWorld(true); if (k > 100) { const r = at(A.scene, "fin_L"); L.push(at(A.scene, "hand_L").y - r.y); R.push(at(A.scene, "hand_R").y - at(A.scene, "fin_R").y); } }
    const sp = Math.max(...L) - Math.min(...L); assert.ok(sp > 0.2, `${key} 날개 폭 ${sp.toFixed(2)}`); assert.ok(L.every((v, i) => Math.abs(v - R[i]) < 0.05), `${key} 좌우 날개가 같이`); assert.ok(Math.abs(at(A.scene, "spine_0").y - at(A.scene, "spine_5").y) < 0.35, `${key} 누워 헤엄친다`);
    const { holder, scene, mesh } = await load(key), V = 0.1, W = 0.25, dt = 1 / 60; holder.updateMatrixWorld(true); const feet = ["sole_L", "sole_R"], tips = feet.map((n) => tipOf(mesh, n)), tr = feet.map(() => [] as T.Vector3[]), anim = fishMotion(scene, fam, key), v = new T.Vector3(), q = new T.Quaternion(); let low = 9;
    for (let k = 0; k < 1100; k++) { holder.rotation.y += W * dt; holder.position.add(new T.Vector3(V * 2 * dt, 0, 0).applyQuaternion(holder.quaternion)); anim(k * dt, 1, { dt, effort: 1, amp: 0.4, speed: V, turn: W, upright: 1, land: 1 } as never); holder.updateMatrixWorld(true); mesh.skeleton.update(); if (k > 300) tips.forEach((i, f) => { mesh.getVertexPosition(i, v); tr[f].push(v.clone().applyMatrix4(mesh.matrixWorld)); }); }
    for (let i = 0; i < mesh.geometry.attributes.position.count; i += 3) low = Math.min(low, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y);
    assert.ok(low > -0.3 && low < -0.2, `${key} 발바닥 높이 ${low.toFixed(3)} (모래 −0.24)`); assert.ok(at(scene, "spine_0").y - at(scene, "spine_4").y > 0.85, `${key} 서 있다`);
    scene.getObjectByName("spine_0")!.getWorldQuaternion(q); const beak = new T.Vector3(1, 0, 0).applyQuaternion(q); assert.ok(Math.abs(beak.y) < 0.35, `${key} 부리가 앞을 본다 ${beak.y.toFixed(2)}`);
    tr.forEach((t, f) => { const lo = Math.min(...t.map((p) => p.y)), slip: number[] = []; for (let i = 1; i < t.length; i++) if (t[i].y - lo < 0.006 && t[i - 1].y - lo < 0.006) slip.push(Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt / (V * 2)); assert.ok(Math.max(...t.map((p) => p.y)) - lo > 0.03, `${key} ${feet[f]} 든다`); assert.ok(slip.length > 150 && med(slip) < 0.08, `${key} ${feet[f]} 미끄러짐 ${med(slip).toFixed(2)} (${slip.length})`); });
  }
});

test("사진풍 여덟 종(photo-age)도 세 나이가 서로 다른 모델이고 새끼 머리가 몸에 견줘 크다", async () => {
  for (const f of ["galapagos_damselfish", "mandarinfish", "moorish_idol", "king_angelfish", "spanish_hogfish", "bumphead_parrotfish", "goliath_grouper", "napoleon_wrasse"]) {
    assert.equal(new Set(ages(f).map((k) => readFileSync(`public/aqua/models/fish/${k}.glb`).toString("base64"))).size, 3, f);
    const neck: number[] = []; for (const k of [f, "fry_" + f]) { const { scene } = await load(k); neck.push(at(scene, "spine_1").x); } assert.ok(neck[0] - neck[1] > 0.02, `${f} 목 자리 어른 ${neck[0].toFixed(2)} 새끼 ${neck[1].toFixed(2)}`);
  }
});

test("쥐치 · 가시복 — 몸은 굳고 등 · 뒷지느러미 끝이 같은 쪽으로 물결친다(앞 살이 먼저). 돛새치는 빨리 헤엄치면 돛을 눕히고 느려지면 세운다", async () => {
  for (const fam of ["clown_triggerfish", "picasso_triggerfish", "porcupinefish"]) for (const key of ages(fam)) {
    const { holder, scene, mesh } = await load(key), anim = fishMotion(scene, fam, key), last = fam === "porcupinefish" ? 4 : 5, tips = ["dor_1", `dor_${last}`, "ana_1"].map((n) => tipOf(mesh, n)), z = tips.map(() => [] as number[]), tail: number[] = [], v = new T.Vector3();
    for (let k = 0; k < 420; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.3, turn: 0 } as never); holder.updateMatrixWorld(true); mesh.skeleton.update(); if (k < 120) continue; tips.forEach((i, j) => { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); z[j].push(v.z); }); tail.push(at(scene, "spine_4").z); }
    const span = (a: number[]) => Math.max(...a) - Math.min(...a), m = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length, corr = (a: number[], b: number[]) => { const p = m(a), q = m(b); let x = 0, y = 0, w = 0; a.forEach((c, i) => { x += (c - p) * (b[i] - q); y += (c - p) ** 2; w += (b[i] - q) ** 2; }); return x / Math.sqrt(y * w); };
    assert.ok(span(z[0]) > 0.06 && span(z[0]) > span(tail) * 2, `${key} 지느러미 ${span(z[0]).toFixed(3)} 몸 ${span(tail).toFixed(3)}`); assert.ok(corr(z[0], z[2]) > 0.8, `${key} 등 · 뒷지느러미 같은 쪽 ${corr(z[0], z[2]).toFixed(2)}`); assert.ok(corr(z[0], z[1]) < 0.8, `${key} 물결이 흐른다 ${corr(z[0], z[1]).toFixed(2)}`);
  }
  for (const key of ages("sailfish")) {
    const { holder, scene, mesh } = await load(key), anim = fishMotion(scene, "sailfish", key), tip = tipOf(mesh, "sail_4"), v = new T.Vector3(); let t = 0; const high = (speed: number) => { for (let k = 0; k < 360; k++) { t += 1 / 60; anim(t, 1, { dt: 1 / 60, effort: 1, amp: 1, speed, turn: 0 } as never); } holder.updateMatrixWorld(true); mesh.skeleton.update(); return mesh.getVertexPosition(tip, v).applyMatrix4(mesh.matrixWorld).y; };
    const slow = high(0.15), fast = high(1.3), again = high(0.15); assert.ok(slow - fast > slow * 0.28 && again - fast > slow * 0.28, `${key} 돛 높이 느림 ${slow.toFixed(2)} 빠름 ${fast.toFixed(2)} 다시 ${again.toFixed(2)}`);
  }
});

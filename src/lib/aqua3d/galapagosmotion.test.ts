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
import { habitOf } from "./habits.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) }, ages = (f: string) => [f, "juv_" + f, "fry_" + f];
async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); let mesh!: T.SkinnedMesh; g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; }); return { holder, scene: g.scene, mesh };
}
const at = (s: T.Object3D, n: string) => s.getObjectByName(n)!.getWorldPosition(new T.Vector3());
const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

test("새로 지은 종은 세 나이가 서로 다른 모델이다", () => {
  const rigs = JSON.parse(readFileSync("design/aqua3d-review/galapagos/sculpt/rigs.json", "utf8")) as Record<string, unknown>;
  for (const f of Object.keys(rigs).filter((k) => k !== "_")) assert.equal(new Set(ages(f).map((k) => readFileSync(`public/aqua/models/fish/${k}.glb`).toString("base64"))).size, 3, f);
});

test("바다사자 · 물개 — 땅에선 앞지느러미로 상체를 세우고(머리가 골반보다 몸길이 20% 넘게 높다), 걸을 때 딛은 네 발이 안 미끄러진다", async () => {
  for (const fam of ["galapagos_sea_lion", "galapagos_fur_seal"]) for (const key of ages(fam)) {
    const { holder, scene } = await load(key); assert.ok(isSealionRig(scene), key); const anim = fishMotion(scene, fam, key), dt = 1 / 60, V = 0.15, feet = ["paw_L", "paw_R", "ankle_L", "ankle_R"], track = feet.map(() => [] as T.Vector3[]);
    for (let k = 0; k < 900; k++) { holder.position.x += V * 2 * dt; anim(k * dt, 1, { dt, effort: 1, amp: 0.4, speed: V, land: 1, fours: 1 } as never); holder.updateMatrixWorld(true); if (k < 300) continue; feet.forEach((n, f) => track[f].push(at(scene, n))); assert.ok(at(scene, "spine_0").y - at(scene, "spine_5").y > 0.25, `${key} 걷는데 머리가 낮다`); }
    track.forEach((t, f) => { const lo = Math.min(...t.map((p) => p.y)), hi = Math.max(...t.map((p) => p.y)), slip: number[] = []; for (let i = 1; i < t.length; i++) if (t[i].y - lo < 0.004 && t[i - 1].y - lo < 0.004) slip.push(t[i].distanceTo(t[i - 1]) / dt / (V * 2)); assert.ok(hi - lo > 0.04, `${key} ${feet[f]} 안 들린다`); assert.ok(slip.length > 60 && med(slip) < 0.12, `${key} ${feet[f]} 미끄러짐 ${med(slip).toFixed(2)}`); });
    // 가만히 있으면 앉아서 상체를 더 높이 세운다
    let top = 0; for (let k = 0; k < 2600; k++) { anim(20 + k * dt, 1, { dt, effort: 0.1, amp: 0.12, speed: 0, land: 1, fours: 1 } as never); if (k % 30 === 0) { holder.updateMatrixWorld(true); top = Math.max(top, at(scene, "spine_0").y - at(scene, "spine_5").y); } }
    assert.ok(top > 0.42, `${key} 앉은 높이 ${top.toFixed(2)}`);
  }
});

test("바다사자 · 물개 헤엄 — 앞지느러미를 옆으로 벌렸다 뒤로 쓸어 배에 붙이고, 뒷지느러미는 뒤로 모은다", async () => {
  for (const key of ["galapagos_sea_lion", "galapagos_fur_seal"]) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, key, key); const out: number[] = [], back: number[] = [];
    for (let k = 0; k < 600; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.45, hover: 0 } as never); if (k < 120) continue; holder.updateMatrixWorld(true); const s = at(scene, "fin_L"), b = at(scene, "blade_L"), spine = new T.Quaternion(); scene.getObjectByName("spine_2")!.getWorldQuaternion(spine).invert(); b.sub(s).applyQuaternion(spine); out.push(b.z); back.push(b.x); const h = at(scene, "ankle_L"), t = at(scene, "toe_L"); const hp = new T.Quaternion(); scene.getObjectByName("spine_5")!.getWorldQuaternion(hp).invert(); t.sub(h).applyQuaternion(hp); assert.ok(t.x < -0.1 && Math.abs(t.z) < 0.1, `${key} 뒷지느러미가 벌어졌다 ${t.toArray().map((v) => v.toFixed(2))}`); }
    assert.ok(Math.max(...out) > 0.35, `${key} 옆으로 벌림 ${Math.max(...out).toFixed(2)}`); assert.ok(Math.min(...back) < -0.4, `${key} 뒤로 쓸기 ${Math.min(...back).toFixed(2)}`); assert.ok(Math.min(...out) < 0.22, `${key} 몸에 붙이기 ${Math.min(...out).toFixed(2)}`);
  }
});

test("모래사장이 없으면 바닥에 앉지 않고 수면에 떠서 쉰다 — 있으면 올라가 걷는다(raft)", () => {
  for (const f of ["galapagos_sea_lion", "galapagos_fur_seal"]) { const h = habitOf(f); assert.ok(h.raft && h.fours && h.walk && h.haul, f); }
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

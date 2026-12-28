// 수달(2026-12-04) — 예전 몸은 다리가 없는 관이라 모래사장에서도 누운 채 미끄러졌다. 실제 GLB 와 게임의 움직임 코드로 잰다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { habitOf } from "./habits.ts";
import { isOtterRig } from "./ottermotion.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) }, KEYS = ["otter", "juv_otter", "fry_otter"];
async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); let mesh!: T.SkinnedMesh; g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; }); assert.ok(isOtterRig(g.scene), key);
  const v = new T.Vector3(), low = () => { holder.updateMatrixWorld(true); mesh.skeleton.update(); let y = 9; for (let i = 0; i < mesh.geometry.attributes.position.count; i += 3) y = Math.min(y, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y); return y; };
  return { holder, scene: g.scene, at: (n: string) => g.scene.getObjectByName(n)!.getWorldPosition(new T.Vector3()), low, anim: fishMotion(g.scene, "otter", key) };
}
const span = (a: number[]) => Math.max(...a) - Math.min(...a), med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

test("걷기 — 네 발이 차례로 들리고 딛은 발은 안 미끄러진다(몸 빠르기의 0.08배 안) · 배가 땅에 안 닿는다", async () => {
  for (const key of KEYS) {
    const m = await load(key), V = 0.1, dt = 1 / 60, feet = ["paw_L", "paw_R", "ankle_L", "ankle_R"], tr = feet.map(() => [] as T.Vector3[]);
    for (let k = 0; k < 1100; k++) { m.holder.position.x += V * 2 * dt; m.anim(k * dt, 1, { dt, effort: 1, amp: 0.4, speed: V, land: 1, fours: 1 } as never); if (k < 300) continue; m.holder.updateMatrixWorld(true); feet.forEach((n, f) => tr[f].push(m.at(n))); assert.ok(m.at("spine_3").y > -0.02, `${key} 허리가 낮다 ${m.at("spine_3").y.toFixed(2)}`); }
    tr.forEach((t, f) => { const lo = Math.min(...t.map((p) => p.y)), slip: number[] = []; for (let i = 1; i < t.length; i++) if (t[i].y - lo < 0.004 && t[i - 1].y - lo < 0.004) slip.push(Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt / (V * 2)); assert.ok(span(t.map((p) => p.y)) > 0.03, `${key} ${feet[f]} 안 들린다`); assert.ok(slip.length > 150 && med(slip) < 0.08, `${key} ${feet[f]} 미끄러짐 ${med(slip).toFixed(2)}`); });
    const l = m.low(); assert.ok(l > -0.27 && l < -0.21, `${key} 발바닥 ${l.toFixed(3)} (모래 −0.24)`);
  }
});

test("멈추면 가끔 뒷발로 앉아 상체를 세운다(망보기) — 꼬리는 모래 밑으로 안 들어간다", async () => {
  for (const key of KEYS) { const m = await load(key); let top = 0, low = 0; for (let k = 0; k < 3600; k++) { m.anim(k / 60, 0.1, { dt: 1 / 60, effort: 0.1, amp: 0.12, speed: 0, land: 1, fours: 1 } as never); if (k % 30) continue; low = Math.min(low, m.low()); top = Math.max(top, m.at("spine_0").y - m.at("spine_4").y); } assert.ok(top > 0.55, `${key} 앉은 높이 ${top.toFixed(2)}`); assert.ok(low > -0.31, `${key} 가장 낮은 곳 ${low.toFixed(3)}`); }
});

test("헤엄 — 꼬리로 갈수록 위아래로 크게 물결치고(옆으로는 거의 안 흔들린다) 두 뒷발을 같이 찬다", async () => {
  for (const key of KEYS) {
    const m = await load(key), y = { spine_1: [] as number[], spine_4: [] as number[], tail_4: [] as number[] }, z: number[] = [], L: number[] = [], R: number[] = [];
    for (let k = 0; k < 900; k++) { m.anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.6, turn: 0 } as never); if (k < 120) continue; m.holder.updateMatrixWorld(true); for (const n of Object.keys(y) as (keyof typeof y)[]) y[n].push(m.at(n).y); z.push(m.at("tail_4").z); const h = m.at("spine_4"); L.push(m.at("ankle_L").sub(h).y); R.push(m.at("ankle_R").sub(h).y); if (k > 400) break; }
    assert.ok(span(y.tail_4) > 0.2 && span(y.tail_4) > span(y.spine_1) * 3, `${key} 꼬리 ${span(y.tail_4).toFixed(2)} 가슴 ${span(y.spine_1).toFixed(2)}`); assert.ok(span(z) < span(y.tail_4) * 0.3, `${key} 옆 ${span(z).toFixed(2)}`); assert.ok(L.every((v, i) => Math.abs(v - R[i]) < 0.03), `${key} 뒷발이 따로 논다`);
  }
});

// 2026-12-25 — 예전 헤엄은 몸통이 널빤지처럼 곧고(가슴 위아래 0.056) 허벅지가 아래로 처져 뒷다리가 몸 밑에 매달렸다(무릎이 골반보다 0.14 아래)
test("헤엄 — 가슴도 같이 물결치고(몸통이 널빤지가 아니다) 뒷다리는 뒤로 뻗는다(몸 밑에 매달리지 않는다)", async () => {
  for (const key of KEYS) {
    const m = await load(key), chest: number[] = [], knee: number[] = [];
    for (let k = 0; k <= 400; k++) { m.anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.6, turn: 0 } as never); if (k < 120) continue; m.holder.updateMatrixWorld(true); chest.push(m.at("spine_1").y); knee.push(m.at("knee_L").y - m.at("leg_L").y); }
    assert.ok(span(chest) > 0.062, `${key} 가슴 ${span(chest).toFixed(3)}`); assert.ok(med(knee) > -0.1, `${key} 무릎 ${med(knee).toFixed(3)}`);
  }
});

test("습성 — 모래사장에선 네 발로 걷고, 모래사장이 없으면 수면에 엎드려 쉰다", () => { const h = habitOf("otter"); assert.ok(h.walk && h.fours && h.haul); assert.equal(h.raft, "prone"); });

test("누운 해달(2026-12-28 [사용자: \"해달 바다에 누워있을떄 발이 너무 어색한 것 같아\"]) — 두 뒷발을 꼬리 곁에 모아 물갈퀴를 물 위로 세운다. 다리를 양옆으로 벌리지 않는다", async () => {
  for (const key of ["sea_otter", "juv_sea_otter", "fry_sea_otter"]) {
    const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
    const holder = new T.Group(); holder.add(g.scene); let mesh!: T.SkinnedMesh; g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; }); holder.updateMatrixWorld(true);
    // 발끝 — 발목 뼈가 가장 세게 잡은 점 가운데 발목에서 가장 먼 점
    const at = (n: string) => g.scene.getObjectByName(n)!.getWorldPosition(new T.Vector3()), v = new T.Vector3(), vert = (i: number) => mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld), SI = mesh.geometry.attributes.skinIndex, SW = mesh.geometry.attributes.skinWeight;
    const toe = ["ankle_L", "ankle_R"].map((n) => { const id = mesh.skeleton.bones.findIndex((o) => o.name === n), a = at(n); let far = 0, pick = -1; for (let i = 0; i < SI.count; i++) { let w = 0, b = -1; for (let c = 0; c < 4; c++) if (SW.getComponent(i, c) > w) { w = SW.getComponent(i, c); b = SI.getComponent(i, c); } if (b === id && vert(i).distanceTo(a) > far) { far = v.distanceTo(a); pick = i; } } return pick; });
    holder.rotation.x = Math.PI; const anim = fishMotion(g.scene, "sea_otter", key), wide: number[] = [], up: number[] = [], lean: number[] = [];
    for (let k = 0; k < 2400; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 0.3, amp: 0.2, speed: 0, hover: 1, belly: 1 } as never); if (k < 400 || k % 6) continue; holder.updateMatrixWorld(true); mesh.skeleton.update(); const [l, r] = toe.map((i) => vert(i).clone()), al = at("ankle_L"), ar = at("ankle_R"); wide.push(Math.abs(al.z - ar.z)); up.push(Math.min(l.y, r.y) - at("spine_4").y); lean.push(Math.max(...[[l, al], [r, ar]].map(([t, a]) => (Math.acos((t.y - a.y) / t.distanceTo(a)) * 180) / Math.PI))); }
    if (process.env.SHOW) console.log(key, med(wide).toFixed(3), med(up).toFixed(3), med(lean).toFixed(0));
    assert.ok(med(wide) < 0.38, `${key} 두 발목이 벌어졌다 ${med(wide).toFixed(2)}`); assert.ok(med(up) > 0.3, `${key} 발이 물에 잠겼다 ${med(up).toFixed(2)}`); assert.ok(med(lean) < 60, `${key} 물갈퀴가 누웠다 ${med(lean).toFixed(0)}°`);
  }
});

// 네 방향 시트로 새로 지은 일곱 종의 움직임(2026-12-13) — 새우 · 대왕등각류 · 홍어 · 해마 · 성게 · 바다돼지. 실제 GLB 와 fishMotion 으로 잰다
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { glbUpright } from "./anatomy.ts";
import type { SwimPose } from "./anatomy.ts";

Object.assign(globalThis, { self: globalThis });
const ages = (f: string) => [f, `juv_${f}`, `fry_${f}`];
async function load(key: string, family: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); loader.register(() => ({ name: "no-textures", loadTexture: async () => new T.Texture() }) as never);
  const g = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, ""), holder = new T.Group(), inner = g.scene as T.Group; holder.add(inner); inner.rotation.z = glbUpright(family, key); holder.updateMatrixWorld(true);
  return { holder, inner, anim: fishMotion(inner, family, key), bone: (n: string) => { const o = inner.getObjectByName(n); assert.ok(o, `${key} ${n}`); return o!; } };
}
const at = (o: T.Object3D) => o.getWorldPosition(new T.Vector3());
const DT = 1 / 60, SPEED = 0.2;
/** 몸길이 2 인 모델을 +X 로 걷게 한다 */
async function walk(key: string, family: string, sec: number, each: (k: number, m: Awaited<ReturnType<typeof load>>) => void, speed = SPEED) {
  const m = await load(key, family); for (let k = 0; k < sec * 60; k++) { m.holder.position.x = k * DT * speed * 2; m.anim(k * DT, 1, { dt: DT, speed, amp: 1 } as SwimPose); m.holder.updateMatrixWorld(true); if (k > 60) each(k, m); } return m;
}

test("새우 · 대왕등각류의 딛은 발은 땅에서 미끄러지지 않고, 발마다 번갈아 든다", async () => {
  for (const [f, n] of [["fleshy_prawn", 5], ["dokdo_shrimp", 5], ["cherry_shrimp", 5], ["giant_isopod", 7]] as const) for (const key of ages(f)) {
    const last = new Map<string, T.Vector3>(), slip: number[] = [], low = new Map<string, number>(), high = new Map<string, number>();
    await walk(key, f, 5, (_k, m) => { for (const s of ["L", "R"]) for (let i = 1; i <= n; i++) { const name = `foot_${s}${i}`, p = at(m.bone(name)), q = last.get(name); low.set(name, Math.min(low.get(name) ?? 9, p.y)); high.set(name, Math.max(high.get(name) ?? -9, p.y)); if (q && Math.abs(p.y - low.get(name)!) < 0.012) slip.push(Math.hypot(p.x - q.x, p.z - q.z) / DT / (SPEED * 2)); last.set(name, p); } });
    slip.sort((a, b) => a - b); assert.ok(slip.length > 200, `${key} 딛은 프레임 ${slip.length}`); assert.ok(slip[slip.length >> 1] < 0.25, `${key} 미끄러짐 가운데값 ${slip[slip.length >> 1].toFixed(2)}`);
    for (const [name, lo] of low) assert.ok(high.get(name)! - lo > 0.015, `${key} ${name} 발을 든다 ${(high.get(name)! - lo).toFixed(3)}`);
  }
});
test("새우는 헤엄다리를 물결치듯 젓는다", async () => {
  for (const f of ["fleshy_prawn", "dokdo_shrimp", "cherry_shrimp"]) { const A: number[][] = [[], []]; await walk(f, f, 5, (_k, m) => { A[0].push(m.bone("plp_1").quaternion.z); A[1].push(m.bone("plp_4").quaternion.z); }); for (const a of A) assert.ok(Math.max(...a) - Math.min(...a) > 0.15, f); assert.ok(A[0].some((v, i) => Math.sign(v - 0.05) !== Math.sign(A[1][i] - 0.05)), `${f} 앞뒤가 같은 박자가 아니다`); }
});
test("해마는 엔진이 세운 만큼만 선다 — 머리가 위, 꼬리가 아래", async () => {
  for (const key of ages("seahorse")) { const m = await load(key, "seahorse"); assert.ok(m.inner.rotation.z > 1.5); let min = 9; for (let k = 0; k < 900; k++) { m.anim(k * DT, 1, { dt: DT, speed: k > 400 ? 0.15 : 0 } as SwimPose); m.holder.updateMatrixWorld(true); min = Math.min(min, at(m.bone("head")).y - at(m.bone("tail_4")).y); } assert.ok(min > 0.9, `${key} ${min.toFixed(2)}`); }
});
test("바다돼지는 발을 번갈아 들고, 성게는 껍데기를 둔 채 가시만 기울인다", async () => {
  for (const key of ages("sea_pig")) { const lo = new Array(7).fill(9), hi = new Array(7).fill(-9); await walk(key, "sea_pig", 8, (_k, m) => { for (let i = 0; i < 7; i++) { const y = at(m.bone(`leg_L${i + 1}_2`)).y; lo[i] = Math.min(lo[i], y); hi[i] = Math.max(hi[i], y); } }, 0.06); for (let i = 0; i < 7; i++) assert.ok(hi[i] - lo[i] > 0.01, `${key} 발 ${i + 1} ${(hi[i] - lo[i]).toFixed(3)}`); }
  for (const key of ages("antarctic_urchin")) { let tilt = 0, spine = 0; await walk(key, "antarctic_urchin", 8, (_k, m) => { spine = Math.max(spine, new T.Vector3(0, 1, 0).applyQuaternion(m.bone("spine_0").quaternion).angleTo(new T.Vector3(0, 1, 0))); tilt = Math.max(tilt, 2 * Math.acos(Math.min(1, Math.abs(m.bone("sec_0_3").quaternion.w)))); }, 0.02); assert.ok(tilt > 0.08 && tilt < 0.3, `${key} 가시 ${tilt.toFixed(2)}`); assert.ok(spine < 0.05, `${key} 몸 ${spine.toFixed(3)}`); }
});
test("살프 사슬은 앞 통부터 차례로 오므리고, 부푸는 것보다 빨리 조인다", async () => {
  for (const key of ages("salp")) { const n = key.startsWith("fry_") ? 1 : key.startsWith("juv_") ? 3 : 5, R: number[][] = Array.from({ length: n }, () => []); await walk(key, "salp", 12, (_k, m) => { for (let i = 0; i < n; i++) R[i].push(m.bone(`zoid_${i}`).scale.y); }, 0.05);
    for (const r of R) { assert.ok(Math.max(...r) - Math.min(...r) > 0.12, `${key} 오므림`); let down = 0, up = 0; for (let k = 1; k < r.length; k++) if (r[k] < r[k - 1] - 1e-5) down++; else if (r[k] > r[k - 1] + 1e-5) up++; assert.ok(down < up * 0.6, `${key} 조이기 ${down} < 부풀기 ${up}`); }
    if (n > 1) { const low = (r: number[]) => r.slice(0, 120).indexOf(Math.min(...r.slice(0, 120))); assert.ok(low(R[0]) !== low(R[1]), `${key} 통마다 때가 다르다`); } }
});

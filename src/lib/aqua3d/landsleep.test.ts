// 뭍에서 자는 자세(2026-12-29) — 실제 모델로: 깨어 있을 때와 확실히 다르고 · 모래에 파묻히지 않고 · 깨면 제자리로 돌아온다
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { LAND_SLEEPS } from "./sleep.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new THREE.Texture()) };
async function sleeper(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new THREE.Group(); holder.add(g.scene); const anim = fishMotion(g.scene, key, key), up = /penguin|kappa|yujin/.test(key) ? 1 : 0; let t = 0;
  const run = (sleep: number, secs: number) => {
    for (let k = 0; k < secs * 30; k++) { t += 1 / 30; anim(t, 1, { dt: 1 / 30, amp: 0.1, effort: 0.1, speed: 0, turn: 0, hover: 0, land: 1, ground: 1, upright: up, sleep, gait: { f: 1, h: 1, dive: 0, look: 0, sniff: 0, rear: 0, shake: 0, gf: 0, gh: 0, sleep } } as never); }
    holder.updateMatrixWorld(true);
    const pts: number[] = [], v = new THREE.Vector3(); let low = Infinity;
    holder.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; if (m.isSkinnedMesh) m.skeleton.update(); const n = m.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 1500)); for (let i = 0; i < n; i += step) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); assert.ok(Number.isFinite(v.x + v.y + v.z), key); pts.push(v.x, v.y, v.z); low = Math.min(low, v.y); } });
    return { pts, low };
  };
  return run;
}
const apart = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i += 3) s += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); return s / (a.length / 3); };
// 선 채로 조는 셋은 고개 · 날개만 움직인다
const STANDING = new Set(["yujin", "chinstrap_penguin", "galapagos_penguin", "emperor_penguin"]);
for (const key of Object.keys(LAND_SLEEPS)) test(`${key} — ${LAND_SLEEPS[key as keyof typeof LAND_SLEEPS]}`, async () => {
  const run = await sleeper(key), up = run(0, 2), nap = run(1, 8), back = run(0, 10);
  // 쉬는 자세 자체가 돌아가며 바뀌므로(둘러보기 · 긁기 …), 한 번도 안 잔 같은 몸이 하는 자세 가운데 하나로 돌아오는지 본다
  const other = await sleeper(key); let off = Infinity; for (let i = 0; i < 160; i++) off = Math.min(off, apart(other(0, 0.5).pts, back.pts));
  const d = apart(up.pts, nap.pts); assert.ok(d > (STANDING.has(key) ? 0.004 : 0.03), `깨어 있을 때와 다르다 ${d.toFixed(3)}`);
  assert.ok(nap.low > up.low - (key === "polar_bear" ? 0.12 : 0.08), `모래에 파묻힌다 ${(up.low - nap.low).toFixed(2)}`); assert.ok(nap.low < up.low + 0.08, `떠 있다 ${(nap.low - up.low).toFixed(2)}`);
  assert.ok(off < 0.05, `깨면 돌아온다 ${off.toFixed(3)}`);
});

/** 해파리 넷의 움직임(2026-12-05) — 실제 GLB 에 게임 코드(fishMotion)를 돌려 잰다 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { bodyMeasure, glbUpright } from "./anatomy.ts";
import { fishMotion } from "./glb.ts";
import { isJellyRig, jellyGlass } from "./jellymotion.ts";

Object.assign(globalThis, { self: globalThis, createImageBitmap: async () => ({ width: 4, height: 4, close() {} }) });
const FORMS = [["jellyfish", "jellyfish"], ["jellyfish", "juv_jellyfish"], ["jellyfish", "fry_jellyfish"], ["astral", "moon_jelly"]] as const;
async function load(family: string, key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(), inner = g.scene as T.Group; holder.add(inner); inner.rotation.z = glbUpright(family, key); holder.updateMatrixWorld(true);
  return { holder, inner, anim: fishMotion(inner, family, key) };
}
const at = (o: T.Object3D, n: string) => o.getObjectByName(n)!.getWorldPosition(new T.Vector3());
/** 갓 박자 — habits.jetAt 과 같은 모양(1 펴짐 · -1 오므림) */
const beat = (t: number, per = 2.8) => { const th = (t / per) % 1, g = th < 0.3 ? (th / 0.3) * 0.5 : 0.5 + ((th - 0.3) / 0.7) * 0.5; return Math.cos(g * Math.PI * 2); };

test("해파리 갓 — 꼭대기는 그대로, 둘레가 안으로 접힌다(가장자리 지름이 4분의 1 넘게 준다) · 새끼 에피라도 여덟 팔을 모은다", async () => {
  for (const [family, key] of FORMS) {
    const { holder, inner, anim } = await load(family, key); assert.ok(isJellyRig(inner), key);
    const size = new T.Box3().setFromObject(holder, true).getSize(new T.Vector3()), L = bodyMeasure(family, key, size); assert.ok(L > 1.8 && L < 2.3, `${key} 몸길이 ${L}`);
    // 가장자리 관절이 아니라 그 끝의 살 — 가장자리 칸 0 과 4 에 가장 크게 묶인 정점
    let mesh!: T.SkinnedMesh; inner.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; });
    const J = mesh.geometry.attributes.skinIndex, W = mesh.geometry.attributes.skinWeight, P = mesh.geometry.attributes.position, far = [0, 4].map((k) => { const b = mesh.skeleton.bones.findIndex((x) => x.name === `lap_${k}`); let best = -1, r = 0; for (let i = 0; i < P.count; i++) for (let c = 0; c < 4; c++) if (J.getComponent(i, c) === b && W.getComponent(i, c) > 0.9) { const d = Math.hypot(P.getY(i), P.getZ(i)); if (d > r) { r = d; best = i; } } return best; });
    assert.ok(far.every((i) => i >= 0), key);
    const a = new T.Vector3(), b = new T.Vector3(); let lo = 9, hi = 0, top0 = 0, move = 0;
    for (let k = 0; k < 60 * 12; k++) {
      anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, pulse: beat(k / 60) } as never); holder.updateMatrixWorld(true); mesh.skeleton.update(); if (k < 180) continue;
      const d = mesh.getVertexPosition(far[0], a).distanceTo(mesh.getVertexPosition(far[1], b)); lo = Math.min(lo, d); hi = Math.max(hi, d);
      const t = at(inner, "spine_0").y; if (k === 180) top0 = t; move = Math.max(move, Math.abs(t - top0));
    }
    assert.ok(lo / hi < 0.75, `${key} 오므린 지름 ${(lo / hi).toFixed(2)}`); assert.ok(move < 1e-6, `${key} 갓 가운데가 오르내린다 ${move}`);
  }
});

test("입팔 — 위 마디보다 끝이 크게 · 저마다 따로 흔들리고, 옆으로 흘러가면 뒤로 끌린다", async () => {
  for (const [family, key] of FORMS.filter(([, k]) => k !== "fry_jellyfish")) {
    const n = key === "moon_jelly" ? 7 : 5;
    const still = await load(family, key), tip: T.Vector3[][] = [[], [], [], []], mid: T.Vector3[][] = [[], [], [], []];
    for (let k = 0; k < 60 * 30; k++) { still.anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, pulse: beat(k / 60) } as never); still.holder.updateMatrixWorld(true); if (k % 6 || k < 120) continue; for (let a = 0; a < 4; a++) { tip[a].push(at(still.inner, `arm_${a}_${n}`)); mid[a].push(at(still.inner, `arm_${a}_2`)); } }
    const span = (q: T.Vector3[]) => new T.Box3().setFromPoints(q).getSize(new T.Vector3()).length();
    for (let a = 0; a < 4; a++) assert.ok(span(tip[a]) > span(mid[a]) * 1.8, `${key} 입팔 ${a} 끝 ${span(tip[a]).toFixed(2)} 위 ${span(mid[a]).toFixed(2)}`);
    const mean = (q: T.Vector3[]) => q.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / q.length), dev = (q: T.Vector3[]) => { const m = mean(q); return q.map((p) => p.x - m.x); }, A = dev(tip[0]), B = dev(tip[2]), c = A.reduce((s, x, i) => s + x * B[i], 0) / Math.sqrt(A.reduce((s, x) => s + x * x, 0) * B.reduce((s, x) => s + x * x, 0));
    assert.ok(Math.abs(c) < 0.9, `${key} 마주 보는 입팔이 같은 박자다 ${c.toFixed(2)}`);
    // 흘려보내기 — 몸은 가는 쪽으로 기울고 팔 끝은 뒤에 남는다
    const go = await load(family, key); let lag = 0, m = 0;
    for (let k = 0; k < 60 * 14; k++) { go.holder.position.x += 0.15 * 2 / 60; go.anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, pulse: beat(k / 60) } as never); go.holder.updateMatrixWorld(true); if (k < 300) continue; let x = 0; for (let a = 0; a < 4; a++) x += at(go.inner, `arm_${a}_${n}`).x / 4; lag += at(go.inner, "spine_0").x - x; m++; }
    assert.ok(lag / m > 0.12, `${key} 팔이 뒤로 안 끌린다 ${(lag / m).toFixed(2)}`);
  }
});

test("얇은 젤리 셰이더 — 재질마다 한 번 · 앞의 셰이더를 이어받는다 · 원문은 ASCII 만", () => {
  const m = new T.MeshStandardMaterial({ transparent: true }), root = new T.Mesh(new T.SphereGeometry(1), m); let prev = 0; m.onBeforeCompile = () => { prev++; };
  jellyGlass(root); const f = m.onBeforeCompile; jellyGlass(root); assert.equal(m.onBeforeCompile, f);
  const sh = { fragmentShader: "void main(){\n#include <emissivemap_fragment>\n}", vertexShader: "", uniforms: {} } as unknown as T.WebGLProgramParametersWithUniforms; m.onBeforeCompile(sh, {} as T.WebGLRenderer);
  assert.equal(prev, 1); assert.match(sh.fragmentShader, /diffuseColor\.a = mix/); assert.ok(/^[\x00-\x7f]*$/.test(sh.fragmentShader)); assert.match(m.customProgramCacheKey(), /jellyGlass1/);
});

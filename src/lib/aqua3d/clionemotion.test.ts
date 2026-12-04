/** 클리오네 · 불가사리의 움직임(2026-12-05) — 실제 GLB 에 게임 코드(fishMotion)를 돌려 잰다 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { glbUpright } from "./anatomy.ts";
import { fishMotion } from "./glb.ts";
import { isClioneRig } from "./clionemotion.ts";

Object.assign(globalThis, { self: globalThis, createImageBitmap: async () => ({ width: 4, height: 4, close() {} }) });
async function load(family: string, key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(), inner = g.scene as T.Group; holder.add(inner); inner.rotation.z = glbUpright(family, key); holder.updateMatrixWorld(true);
  return { holder, inner, anim: fishMotion(inner, family, key) };
}
/** 뼈 b 가 가진 자리를 뼈 a 의 좌표로 */
const rel = (o: T.Object3D, a: string, b: string) => o.getObjectByName(a)!.worldToLocal(o.getObjectByName(b)!.getWorldPosition(new T.Vector3()));
const range = (a: number[]) => Math.max(...a) - Math.min(...a);

test("클리오네 — 선 몸으로 두 날개를 같이 젓고, 끝이 뿌리보다 늦게 따라온다 · 빨리 갈수록 박자가 빠르다 · 가끔 날개를 들고 쉰다", async () => {
  for (const key of ["clione", "juv_clione", "fry_clione"]) {
    const { holder, inner, anim } = await load("clione", key); assert.ok(isClioneRig(inner), key);
    const head = new T.Vector3(), tail = new T.Vector3(), run = (speed: number, sec: number) => {
      const l: number[] = [], r: number[] = [], tip: number[] = []; let up = 9;
      for (let k = 0; k < 60 * sec; k++) {
        anim(k / 60, 1, { dt: 1 / 60, speed, effort: 1, amp: 1 } as never); holder.updateMatrixWorld(true); if (k < 120) continue;
        // 마디마다 등배로 선 각(몸 좌표)
        const seg = (w: string, j: number) => { const p = rel(inner, "spine_0", `ala_${w}_${j}`), q = rel(inner, "spine_0", `ala_${w}_${j + 1}`); return Math.atan2(q.z - p.z, Math.abs(q.y - p.y) + 1e-6); };
        l.push(seg("L", 1)); r.push(seg("R", 1)); tip.push(seg("L", 2));
        inner.getObjectByName("head")!.getWorldPosition(head); inner.getObjectByName("tail_2")!.getWorldPosition(tail); up = Math.min(up, head.y - tail.y);
      }
      return { l, r, tip, up };
    };
    const beats = (a: number[]) => { const m = a.reduce((x, y) => x + y, 0) / a.length; let n = 0; for (let i = 1; i < a.length; i++) if (a[i - 1] <= m && a[i] > m) n++; return n; };
    const fast = run(0.4, 22), cruise = run(0.12, 22);
    assert.ok(fast.up > 0.6, `${key} 머리가 꼬리 위에 있다 ${fast.up}`);
    assert.ok(range(fast.l) > 1.2, `${key} 날개가 크게 젓는다 ${range(fast.l)}`);
    const dot = fast.l.reduce((s, v, i) => s + v * fast.r[i], 0) / Math.sqrt(fast.l.reduce((s, v) => s + v * v, 0) * fast.r.reduce((s, v) => s + v * v, 0)); assert.ok(dot > 0.95, `${key} 두 날개가 같이 젓는다 ${dot}`);
    // 바깥 마디가 몇 프레임 늦을 때 가장 닮았나
    const n = fast.l.length; let best = 0, lag = -1; for (let d = 0; d < 20; d++) { let s = 0; for (let i = 30; i < n; i++) s += fast.l[i - d] * fast.tip[i]; if (s > best) { best = s; lag = d; } } assert.ok(lag >= 1, `${key} 끝이 늦게 따라온다 ${lag}프레임`);
    assert.ok(beats(fast.l) > beats(cruise.l), `${key} 빨리 갈수록 자주 젓는다 ${beats(fast.l)} · ${beats(cruise.l)}`);
    // 천천히 떠 있을 땐 젓기를 거의 멈추는 1초가 있다
    const still = run(0, 60).l; let quiet = 99; for (let i = 0; i + 60 < still.length; i += 10) quiet = Math.min(quiet, range(still.slice(i, i + 60))); assert.ok(quiet < range(still) * 0.3, `${key} 가끔 가라앉는다 ${quiet} / ${range(still)}`);
  }
});

test("불가사리 — 팔 끝이 위로 들리고 옆으로 휜다(제 축으로 비틀리기만 하지 않는다) · 바닥을 파고들지 않는다 · 팔마다 따로", async () => {
  for (const key of ["starfish", "juv_starfish", "fry_starfish"]) {
    const { holder, inner, anim } = await load("starfish", key); let mesh!: T.SkinnedMesh; inner.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; });
    const P = mesh.geometry.attributes.position, v = new T.Vector3(), J = mesh.geometry.attributes.skinIndex, W = mesh.geometry.attributes.skinWeight; holder.updateMatrixWorld(true); mesh.skeleton.update();
    // 팔마다 끝(끝마디에 온전히 묶인 정점 중 가운데서 가장 먼 것)
    const tips = [0, 1, 2, 3, 4].map((i) => { const b = mesh.skeleton.bones.findIndex((x) => x.name === `arm_${i}_2`); let best = -1, far = 0; for (let k = 0; k < P.count; k++) for (let c = 0; c < 4; c++) if (J.getComponent(k, c) === b && W.getComponent(k, c) > 0.9) { mesh.getVertexPosition(k, v); const d = Math.hypot(v.x, v.z); if (d > far) { far = d; best = k; } } return best; });
    assert.ok(tips.every((k) => k >= 0), key); const y0 = tips.map((k) => mesh.getVertexPosition(k, v).y), a0 = tips.map((k) => { mesh.getVertexPosition(k, v); return Math.atan2(v.z, v.x); });
    let low = 0; for (let k = 0; k < P.count; k += 3) low = Math.min(low, mesh.getVertexPosition(k, v).y);
    const Y = tips.map(() => [] as number[]), A = tips.map(() => [] as number[]); let min = 9;
    for (let t = 0; t < 90; t += 0.25) {
      anim(t, 0.35, { dt: 0.25 } as never); holder.updateMatrixWorld(true); mesh.skeleton.update();
      tips.forEach((k, i) => { mesh.getVertexPosition(k, v); Y[i].push(v.y - y0[i]); const d = Math.atan2(v.z, v.x) - a0[i]; A[i].push(Math.atan2(Math.sin(d), Math.cos(d))); }); if (t % 5 === 0) for (let k = 0; k < P.count; k += 7) min = Math.min(min, mesh.getVertexPosition(k, v).y);
    }
    Y.forEach((y, i) => { assert.ok(Math.max(...y) > 0.06, `${key} 팔 ${i} 이 들린다 ${Math.max(...y)}`); assert.ok(Math.min(...y) > -0.02, `${key} 팔 ${i} 이 모래를 파지 않는다 ${Math.min(...y)}`); assert.ok(range(A[i]) > 0.04, `${key} 팔 ${i} 이 옆으로 휜다 ${range(A[i])}`); });
    assert.ok(min > low - 0.02, `${key} 몸 아래 ${min} · 처음 ${low}`);
    const m = Y.map((y) => y.reduce((s, q) => s + q, 0) / y.length), cor = (a: number, b: number) => { let s = 0, p = 0, q = 0; Y[a].forEach((y, i) => { const u = y - m[a], w = Y[b][i] - m[b]; s += u * w; p += u * u; q += w * w; }); return s / Math.sqrt(p * q); };
    const c = [cor(0, 1), cor(1, 2), cor(2, 3), cor(3, 4), cor(4, 0)]; assert.ok(c.reduce((s, x) => s + Math.abs(x), 0) / 5 < 0.6, `${key} 팔마다 따로 ${c.map((x) => x.toFixed(2))}`);
  }
});

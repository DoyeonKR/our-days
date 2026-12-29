// 긴 몸(2026-12-28) [사용자: "이무기어도 꼬리부분이 접힌채로 헤엄치니까 너무 통뼈같아 이런것좀 유연하게 해야해"] — 실제 GLB 와 게임의 움직임 코드로 잰다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { KNEE, LIMIT, joint } from "./longbody.ts";

await MeshoptDecoder.ready;
const RIGS = Object.keys(JSON.parse(readFileSync("design/aqua3d-review/longbody/rigs.json", "utf8"))), DRAGONS = ["imugi_fish", "azure_dragonfish", "golden_dragonfish"], LONG = RIGS.filter((k) => !DRAGONS.includes(k));
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) }, bones = Array.from({ length: 14 }, (_, i) => (i ? `body_${i}` : "spine_0"));
async function load(key: string, family = key) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); let mesh!: T.SkinnedMesh; g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; });
  const p = bones.map(() => new T.Vector3()), read = () => { holder.updateMatrixWorld(true); return bones.map((n, i) => g.scene.getObjectByName(n)!.getWorldPosition(p[i])); };
  return { holder, mesh, scene: g.scene, read, anim: fishMotion(g.scene, family, key) };
}
/** 마디마다 휜 각(도) — 옆(위에서 본 각) · 위아래(옆에서 본 각). 앞이 +X */
const bends = (p: T.Vector3[], axis: "y" | "z") => { const h: number[] = []; for (let i = 1; i < p.length; i++) h.push(Math.atan2(axis === "z" ? p[i - 1].z - p[i].z : p[i - 1].y - p[i].y, p[i - 1].x - p[i].x)); return h.slice(1).map((a, i) => ((a - h[i]) * 180) / Math.PI); };
const swim = { effort: 1, amp: 1, speed: 0.4, turn: 0, hover: 0, ground: 0 }, sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

test("헤엄 — 몸 앞쪽과 뒤쪽이 서로 반대로도 휜다(S 자), 물결은 꼬리로 흐르며 커지고 머리는 거의 가만히 있다", async () => {
  await Promise.all(RIGS.map(async (key) => {
    const m = await load(key); let s = 0, n = 0; const range = bones.map(() => [9, -9]), front: number[] = [], back: number[] = [];
    for (let k = 0; k < 900; k++) {
      m.anim(k / 60, 1, { dt: 1 / 60, ...swim } as never); if (k < 240) continue; const p = m.read(), b = bends(p, "z"), f = sum(b.slice(1, 6)), r = sum(b.slice(6)); n++; if (f * r < 0 && Math.min(Math.abs(f), Math.abs(r)) > 2) s++;
      p.forEach((v, i) => { range[i][0] = Math.min(range[i][0], v.z); range[i][1] = Math.max(range[i][1], v.z); }); front.push(p[6].z); back.push(p[11].z);
    }
    const w = range.map(([a, b]) => b - a); assert.ok(s / n > 0.3, `${key} S 자 ${(s / n).toFixed(2)}`); assert.ok(w[13] > 0.1 && w[13] < 1.1, `${key} 꼬리 폭 ${w[13].toFixed(2)}`); assert.ok(w[0] < w[13] * 0.45, `${key} 머리 폭 ${w[0].toFixed(2)} / ${w[13].toFixed(2)}`);
    let best = -9, lag = 0; for (let l = -30; l <= 30; l++) { let c = 0; for (let i = 40; i < front.length - 40; i++) c += front[i] * back[i + l]; if (c > best) { best = c; lag = l; } } assert.ok(lag > 0, `${key} 물결이 거꾸로 ${lag}`);
  }));
});

test("이무기어 · 용 물고기 — 위아래로도 굽이치고, 꼬리가 접힌 채로 굳어 있지 않다", async () => {
  for (const key of [...DRAGONS, "water_imugi"]) {
    const m = await load(key), acc = Array.from({ length: 12 }, () => [] as number[]); for (let k = 0; k < 1500; k++) { m.anim(k / 60, 1, { dt: 1 / 60, ...swim } as never); if (k >= 240) bends(m.read(), "y").forEach((b, i) => acc[i].push(b)); }
    const mean = acc.map((a) => sum(a) / a.length), span = acc.map((a) => Math.max(...a) - Math.min(...a)); assert.ok(Math.abs(sum(mean.slice(6))) < 45, `${key} 뒤쪽이 ${sum(mean.slice(6)).toFixed(0)}° 접힌 채`);
    assert.ok(Math.max(...span) > 6, `${key} 위아래로 안 굽이친다 ${Math.max(...span).toFixed(1)}°`); assert.ok(Math.max(...acc.flat().map(Math.abs)) < 60, `${key} 한 마디가 꺾인다`);
  }
});

test("돌면 머리가 먼저 틀고 꼬리는 늦게 따라온다 · 바닥에서 쉴 땐 막대로 눕지 않는다", async () => {
  for (const key of ["eel", "loach", "imugi_fish"]) {
    const m = await load(key); let bend = 0; for (let k = 0; k < 600; k++) { if (k > 300) m.holder.rotation.y += 1.4 / 60; m.anim(k / 60, 1, { dt: 1 / 60, ...swim, amp: 0.3, turn: k > 300 ? 1.4 : 0 } as never); if (k < 420) continue; const p = m.read(), inv = m.holder.quaternion.clone().invert(), a = p[1].clone().sub(p[3]).applyQuaternion(inv), b = p[10].clone().sub(p[13]).applyQuaternion(inv); bend += (Math.atan2(-a.z, a.x) - Math.atan2(-b.z, b.x)) / 180; }
    assert.ok(bend > 0.25, `${key} 막대처럼 돈다 ${bend.toFixed(2)}`);
  }
  for (const key of ["eel", "moray", "loach"]) { const m = await load(key); for (let k = 0; k < 900; k++) m.anim(k / 60, 1, { dt: 1 / 60, ...swim, amp: 0.1, effort: 0.2, speed: 0, ground: 1 } as never); const w = m.read().map((p) => p.z); assert.ok(Math.max(...w) - Math.min(...w) > 0.08, `${key} 막대로 누웠다`); }
});

test("다른 나이도 같은 뼈 · 같은 물결이고 꼭짓점이 튀지 않는다", async () => {
  const v = new T.Vector3(); for (const fam of LONG) for (const age of ["juv_", "fry_"]) {
    const m = await load(age + fam, fam); let far = 0; for (let k = 0; k < 90; k++) { m.anim(k / 15, 1, { dt: 1 / 15, ...swim, turn: Math.sin(k) } as never); if (k % 30 !== 29) continue; m.read(); m.mesh.skeleton.update(); const N = m.mesh.geometry.attributes.position.count; for (let i = 0; i < N; i += 11) { m.mesh.getVertexPosition(i, v).applyMatrix4(m.mesh.matrixWorld); far = Math.max(far, v.length()); } }
    assert.ok(far > 0.8 && far < 1.7, `${age + fam} ${far.toFixed(2)}`);
  }
});

test("이웃한 마디끼리 꺾이는 각에는 끝이 있다 — 꼬리가 접히지 않고, 작은 굽이는 그대로다", () => {
  for (const d of [0, 0.1, -0.2, KNEE, -KNEE]) assert.equal(joint(d), d);
  let last = 0; for (let d = 0; d < 4; d += 0.01) { const v = joint(d); assert.ok(v >= last && v <= LIMIT, `${d} → ${v}`); assert.ok(Math.abs(joint(-d) + v) < 1e-12); last = v; }
  assert.ok(joint(KNEE + 1e-4) - KNEE < 1.1e-4, "무릎에서 툭 꺾이지 않는다");
});

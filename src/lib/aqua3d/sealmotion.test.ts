// 점박이물범(2026-12-05) — 예전엔 뒷지느러미가 굳은 노였고 모래사장에서도 헤엄 자세로 누워 미끄러졌다. 실제 GLB 와 게임의 움직임 코드로 잰다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { habitOf } from "./habits.ts";
import { isSealRig, SEAL_HEIGHT } from "./sealmotion.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) }, KEYS = ["spotted_seal", "juv_spotted_seal", "fry_spotted_seal", /* 폴스만(2026-12-31) */ "elephant_seal", "juv_elephant_seal", "fry_elephant_seal"];
async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); let mesh!: T.SkinnedMesh; g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; }); assert.ok(isSealRig(g.scene), key);
  const v = new T.Vector3(), box = () => { holder.updateMatrixWorld(true); mesh.skeleton.update(); const q = new T.Box3(); for (let i = 0; i < mesh.geometry.attributes.position.count; i += 3) q.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)); return q; };
  return { holder, box, at: (n: string) => { holder.updateMatrixWorld(true); return g.scene.getObjectByName(n)!.getWorldPosition(new T.Vector3()); }, anim: fishMotion(g.scene, key.replace(/^(juv|fry)_/, ""), key) };
}
const span = (a: number[]) => Math.max(...a) - Math.min(...a);

test("헤엄 — 몸 뒤쪽이 좌우로 크게 휘젓고(위아래로는 거의 안 움직인다) 끝이 늦게 따라온다 · 앞발은 몸에 붙인다", async () => {
  for (const key of KEYS) {
    // 처음 8초 안 — 그 뒤엔 가끔 배를 위로 굴러 좌우가 위아래로 보인다
    const m = await load(key), tail: number[] = [], toe: number[] = [], up: number[] = [], chest: number[] = [], paw: number[] = [];
    for (let k = 0; k < 470; k++) { m.anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.6, turn: 0 } as never); if (k < 180) continue; tail.push(m.at("tail_1").z); toe.push((m.at("toe_L").z + m.at("toe_R").z) / 2); up.push(m.at("toe_L").y); chest.push(m.at("spine_1").z); paw.push(Math.abs(m.at("blade_L").z)); }
    assert.ok(span(toe) > 0.25 && span(toe) > span(chest) * 4, `${key} 뒷지느러미 ${span(toe).toFixed(2)} 가슴 ${span(chest).toFixed(2)}`); assert.ok(span(up) < span(toe) * 0.5, `${key} 위아래 ${span(up).toFixed(2)}`);
    // 끝이 늦다 — 관절 tail_1 과의 교차상관이 가장 큰 늦음이 0 보다 크다
    let best = -9, lag = 0; for (let d = 0; d < 40; d++) { let s = 0; for (let i = 40; i < tail.length; i++) s += tail[i - d] * toe[i]; if (s > best) { best = s; lag = d; } } assert.ok(lag >= 2, `${key} 끝이 안 늦다 ${lag}`);
    assert.ok(Math.max(...paw) < 0.36, `${key} 앞발이 벌어져 있다 ${Math.max(...paw).toFixed(2)}`);
  }
});

test("뭍 — 배로 기어간다: 가슴이 들렸다 떨어지고 배는 모래에 닿아 있다(떠 있거나 박히지 않는다)", async () => {
  for (const key of KEYS) {
    const m = await load(key), chest: number[] = [], low: number[] = [];
    for (let k = 0; k < 900; k++) { m.anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 0.4, speed: 0.1, land: 1, fours: 1 } as never); if (k < 300) continue; chest.push(m.at("spine_1").y); if (k % 10 === 0) low.push(m.box().min.y); }
    assert.ok(span(chest) > 0.05, `${key} 가슴이 안 들린다 ${span(chest).toFixed(3)}`); const G = -2 * SEAL_HEIGHT; assert.ok(Math.min(...low) > G - 0.06 && Math.max(...low) < G + 0.05, `${key} 배 ${Math.min(...low).toFixed(3)} ~ ${Math.max(...low).toFixed(3)} (모래 ${G})`);
  }
});

test("뭍 — 짚은 앞발바닥은 모래 위 제자리에 머문다(2026-12-25 — 예전엔 몸 빠르기의 1.5 ~ 2.6배로 모래를 쓸고 다녔다) · 던질 땐 든다", async () => {
  for (const key of KEYS) for (const V of [0.1, 0.2]) {
    const m = await load(key), rows: [number, number][] = []; let px = NaN;
    for (let k = 0; k < 1200; k++) { m.holder.position.x += (2 * V) / 60; m.anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 0.4, speed: V, land: 1, fours: 1 } as never); const p = m.at("paw_L").lerp(m.at("blade_L"), 0.75); if (k > 300) rows.push([p.y, (Math.abs(p.x - px) * 60) / (2 * V)]); px = p.x; }
    const low = Math.min(...rows.map((r) => r[0])), slip = rows.filter((r) => r[0] < low + 0.012).map((r) => r[1]).sort((a, b) => a - b);
    assert.ok(slip.length > 150 && slip[slip.length >> 1] < 0.3, `${key} ${V} 앞발 미끄러짐 ${slip[slip.length >> 1].toFixed(2)} (${slip.length})`); assert.ok(span(rows.map((r) => r[0])) > 0.04, `${key} ${V} 앞발이 안 들린다`);
  }
});

test("쉼 — 머리와 뒷지느러미를 함께 드는 바나나 자세와 엎드려 자기를 오간다", async () => {
  for (const key of KEYS) {
    const m = await load(key), both: number[] = []; for (let k = 0; k < 60 * 90; k++) { m.anim(k / 60, 0.1, { dt: 1 / 60, effort: 0.1, amp: 0.1, speed: 0, land: 1, fours: 1 } as never); if (k < 300 || k % 30) continue; const mid = m.at("spine_3").y; both.push(Math.min(m.at("spine_0").y - mid, (m.at("toe_L").y + m.at("toe_R").y) / 2 - mid)); }
    assert.ok(Math.max(...both) > 0.12, `${key} 바나나 ${Math.max(...both).toFixed(2)}`); assert.ok(Math.min(...both) < 0.04, `${key} 눕지 않는다 ${Math.min(...both).toFixed(2)}`);
  }
});

test("모래사장이 없는 수조 — 코를 물 위로 두고 선 채 떠 있는다(바닥에 눕지 않는다)", async () => {
  const h = habitOf("spotted_seal"); assert.ok(h.raft === "prone" && h.walk && h.fours && h.haul);
  for (const key of KEYS) { const m = await load(key); for (let k = 0; k < 60 * 8; k++) m.anim(k / 60, 0.1, { dt: 1 / 60, effort: 0.1, amp: 0.1, speed: 0, belly: 1 } as never); const head = m.at("spine_0"), tail = m.at("tail_1"), b = m.box(); assert.ok(head.y - tail.y > 1, `${key} 안 섰다 ${(head.y - tail.y).toFixed(2)}`); assert.ok(b.max.y > 0.1 && b.max.y < 0.5, `${key} 코 높이 ${b.max.y.toFixed(2)}`); }
});

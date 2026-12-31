import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { BASKET_ARMS, isBasketStarRig } from "./basketstarmotion.ts";
import { fishMotion } from "./glb.ts";

Object.assign(globalThis, { self: globalThis, createImageBitmap: async () => ({ width: 4, height: 4, close() {} }) });
const DT = 1 / 60, V3 = T.Vector3, REST = new T.Quaternion();
/** 그물 없는 뼈대 — 빌더(design/aqua3d-review/cape/basket-star-build.mjs)와 같은 이름 · 비슷한 자리. forks 2 = 다 큰 것 · 1 = 어린 것 · 0 = 치어 */
function rig(forks: number) {
  const inner = new T.Group(), holder = new T.Group(), root = new T.Bone(); root.name = "spine_0"; inner.add(root); holder.add(inner); const tips: T.Object3D[] = [];
  const add = (parent: T.Object3D, name: string, d: T.Vector3) => { const b = new T.Bone(); b.name = name; b.position.copy(d); parent.add(b); return b; }, dir = (az: number, el: number, l: number) => new V3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(l);
  for (let i = 0; i < BASKET_ARMS; i++) {
    const az = (i >> 1) * (Math.PI * 2 / 5) + (i & 1 ? -1 : 1) * 0.314, lean = 0.75 + 0.35 * Math.sin(i * 2.3), b0 = add(root, `bsk${i}_0`, dir(az, -0.07, 0.21)), b1 = add(b0, `bsk${i}_1`, dir(az, -0.15, 0.115));
    for (const [fi, f] of (forks ? [1, -1] : [0]).entries()) { const tag = "ab"[fi], a1 = az + f * 0.3, b2 = add(b1, `bsk${i}_2${tag}`, dir(az, -0.75, 0.14)), b3 = add(b2, `bsk${i}_3${tag}`, dir(a1, 0.3, 0.1)), b3e = dir(a1, lean, 0.1); for (const [hi, h] of (forks > 1 ? [1, -1] : [0]).entries()) { const t = tag + (forks > 1 ? "ab"[hi] : ""), a = a1 + h * 0.3, b4 = add(b3, `bsk${i}_4${t}`, b3e), b5 = add(b4, `bsk${i}_5${t}`, dir(a, lean + 0.1, 0.19)); tips.push(add(b5, `tip${i}${t}`, dir(a, lean + 0.2, 0.18))); } }
  }
  holder.updateMatrixWorld(true); return { inner: inner as T.Group, holder, tips, bones: tips.length };
}
const at = (o: T.Object3D) => new V3().setFromMatrixPosition(o.matrixWorld), feet = (inner: T.Object3D) => Array.from({ length: BASKET_ARMS }, (_, i) => inner.getObjectByName(`bsk${i}_2a`)!);
const spread = (tips: T.Object3D[], c: T.Vector3) => tips.reduce((s, b) => { const p = at(b); return s + Math.hypot(p.x - c.x, p.z - c.z); }, 0) / tips.length;

test("뼈 이름으로 알아보고, 불가사리로 등록돼도 전용 움직임을 탄다", () => {
  for (const f of [0, 1, 2]) assert.ok(isBasketStarRig(rig(f).inner));
  const star = new T.Group(); star.add(new T.Bone()); assert.equal(isBasketStarRig(star), false);
  for (const family of ["basket_star", "starfish"]) { const { inner, holder, tips } = rig(2), anim = fishMotion(inner, family, family); anim(0, 0.5, { dt: DT }); holder.updateMatrixWorld(true); const a = at(tips[0]); anim(2, 0.5, { dt: DT }); holder.updateMatrixWorld(true); assert.ok(at(tips[0]).distanceTo(a) > 1e-3, family); }
});
test("쉴 때 바구니가 물살에 물결친다 — 끝이 뿌리보다 크게, 툭 튀지 않게, 발은 그 자리", () => {
  for (const f of [0, 1, 2]) {
    const { inner, holder, tips } = rig(f), anim = fishMotion(inner, "basket_star", "basket_star"), F = feet(inner), link = (n: string) => inner.getObjectByName(n)!, end = link(`bsk4_5${f > 1 ? "aa" : "a"}`), low = link("bsk4_2a"); let tipMove = 0, rootMove = 0, jump = 0; let last: T.Quaternion[] | null = null, foot: T.Vector3[] | null = null, most = 0;
    for (let k = 0; k < 60 * 20; k++) {
      anim(k * DT, 0.4, { dt: DT, ground: 1 }); holder.updateMatrixWorld(true); const now = tips.map((b) => b.quaternion.clone()); if (last) now.forEach((q, i) => { assert.ok(Number.isFinite(q.x + q.w)); jump = Math.max(jump, q.angleTo(last![i])); }); last = now;
      if (k % 10 === 0) { const p = F.map(at); foot ??= p; if (p[4].y < foot[4].y + 0.001) { tipMove = Math.max(tipMove, end.quaternion.angleTo(REST)); rootMove = Math.max(rootMove, low.getWorldQuaternion(new T.Quaternion()).angleTo(REST)); } p.forEach((v, i) => { if (v.y < foot![i].y + 0.003) assert.ok(Math.hypot(v.x - foot![i].x, v.z - foot![i].z) < 0.006, `짚은 발 ${i} 이 ${v.distanceTo(foot![i]).toFixed(4)} 밀린다`); }); most = Math.max(most, p.filter((v, i) => v.y > foot![i].y + 0.02).length); }
    }
    assert.ok(tipMove > rootMove * 0.9 && tipMove > 0.05, `끝 ${tipMove.toFixed(3)} · 뿌리 ${rootMove.toFixed(3)}`); assert.ok(jump < 0.06, `한 프레임에 ${jump.toFixed(3)} rad`); assert.ok(most <= 2, `뗀 발 ${most}`); assert.ok(tips.length === [10, 20, 40][f]);
  }
});
test("이따금 한두 팔이 원반 밑으로 휘어 들어가 끝을 입(아래 가운데)에 넣는다 — 열 팔이 돌아가며, 바닥을 뚫지 않게", () => {
  for (const f of [0, 1, 2]) {
    const { inner, holder, tips } = rig(f), anim = fishMotion(inner, "basket_star", "basket_star"), per = tips.length / BASKET_ARMS, root = inner.getObjectByName("spine_0")!, fed = new Set<number>(); anim(0, 0.4, { dt: DT, ground: 1 }); holder.updateMatrixWorld(true); const floor = Math.min(...feet(inner).map((b) => at(b).y)); let most = 0, low = 0;
    for (let k = 1; k < 30 * 100; k++) { anim(k / 30, 0.4, { dt: 1 / 30, ground: 1 }); if (k % 10) continue; holder.updateMatrixWorld(true); const c = at(root), now = new Map<number, number>(); tips.forEach((b, i) => { const p = at(b); low = Math.min(low, p.y - floor); if (Math.hypot(p.x - c.x, p.z - c.z) < 0.3 && p.y < c.y - 0.02) now.set(Math.floor(i / per), (now.get(Math.floor(i / per)) ?? 0) + 1); }); const full = [...now].filter(([, n]) => n === per).map(([i]) => i); full.forEach((i) => fed.add(i)); most = Math.max(most, now.size); }
    assert.equal(fed.size, BASKET_ARMS, `${f}: 먹은 팔 ${[...fed]}`); assert.ok(most <= 2, `한 번에 ${most} 팔`); assert.ok(low > -0.05, `${f}: 바닥 밑 ${low.toFixed(3)}`);
  }
});
test("먹이가 오면(pose.feed) 바로 두 팔을 입으로 가져간다", () => {
  const { inner, holder, tips } = rig(2), anim = fishMotion(inner, "basket_star", "basket_star"), root = inner.getObjectByName("spine_0")!; for (let k = 0; k < 60 * 8; k++) anim(k * DT, 0.4, { dt: DT, ground: 1, feed: Math.min(1, k / 180) }); holder.updateMatrixWorld(true); const c = at(root), arms = new Set<number>(); tips.forEach((b, i) => { const p = at(b); if (Math.hypot(p.x - c.x, p.z - c.z) < 0.3 && p.y < c.y) arms.add(i >> 2); }); assert.ok(arms.size >= 2 && arms.size <= 4, `${[...arms]}`);
});
test("잘 때는 팔을 전부 말아 공처럼 뭉치고, 깨면 다시 펼친다 — 발은 바닥에", () => {
  for (const f of [0, 1, 2]) {
    const { inner, holder, tips } = rig(f), anim = fishMotion(inner, "basket_star", "basket_star"), F = feet(inner), go = (t0: number, sleep: number) => { for (let k = 0; k < 60 * 6; k++) anim(t0 + k * DT, 0.4, { dt: DT, ground: 1, sleep }); holder.updateMatrixWorld(true); return { r: spread(tips, at(inner.getObjectByName("spine_0")!)), y: F.map((b) => at(b).y), top: Math.max(...tips.map((b) => at(b).y)) }; };
    const awake = go(0, 0), nap = go(6, 1), again = go(12, 0); assert.ok(nap.r < awake.r * 0.5, `${f}: 편 폭 ${awake.r.toFixed(2)} → ${nap.r.toFixed(2)}`); assert.ok(nap.top < awake.top); assert.ok(again.r > awake.r * 0.75); const floor = Math.min(...awake.y); nap.y.forEach((y, i) => assert.ok(Math.abs(y - floor) < 0.01, `발 ${i} 이 뜬다`));
  }
});
test("아주 느리게 긴다 — 짚은 발은 바닥에서 안 밀리고 두세 팔씩만 든다. 앞의 두 팔은 앞으로 뻗어 번갈아 들고 나머지는 뒤로 쓸린다", () => {
  for (const [f, turn] of [[2, 0], [1, 0.12], [0, 0]] as const) {
    const { inner, holder } = rig(f), anim = fishMotion(inner, "basket_star", "basket_star"), F = feet(inner), speed = 0.05, last: (T.Vector3 | null)[] = F.map(() => null); anim(0, 0.4, { dt: DT }); holder.updateMatrixWorld(true); const floor = Math.min(...F.map((b) => at(b).y)), end = Array.from({ length: BASKET_ARMS }, (_, i) => inner.getObjectByName(`bsk${i}_5${f > 1 ? "aa" : "a"}`)!), high = [9, 9, -9, -9], rel = end.map(() => 0), was = end.map((b) => at(b).x); let seen = 0; const slips: number[] = []; let most = 0, steps = 0; const start = F.map(at);
    for (let k = 1; k < 60 * 30; k++) {
      holder.rotation.y += turn * DT; holder.position.x += Math.cos(holder.rotation.y) * speed * 2 * DT; holder.position.z -= Math.sin(holder.rotation.y) * speed * 2 * DT; anim(k * DT, 0.4, { dt: DT, ground: 1 }); holder.updateMatrixWorld(true); let up = 0;
      F.forEach((b, i) => { const p = at(b); if (p.y > floor + 0.004) { up++; last[i] = null; return; } if (last[i] && k > 60) slips.push(Math.hypot(p.x - last[i]!.x, p.z - last[i]!.z) / (speed * 2 * DT)); last[i] = p; }); if (k > 240) { most = Math.max(most, up); if (!turn && k % 6 === 0) { seen++; end.forEach((b, i) => { const p = at(b); rel[i] += p.x - holder.position.x; if (i < 2) { high[i] = Math.min(high[i], p.y - floor); high[i + 2] = Math.max(high[i + 2], p.y - floor); } }); } } if (up) steps++;
    }
    slips.sort((a, b) => a - b); assert.ok(slips.length > 1000); const p95 = slips[Math.floor(slips.length * 0.95)], top = slips.at(-1)!; assert.ok(p95 < 0.1 && top < 0.25, `미끄러짐 95% ${p95.toFixed(3)} · 최대 ${top.toFixed(3)}(팔 갈래 ${f})`); // 최대는 막 떼기 시작한 한 프레임
    assert.ok(most <= 3 && steps > 100, `든 팔 ${most}`); if (!turn) { const x = rel.map((v) => v / seen); assert.ok(Math.min(x[0], x[1]) > 0.6, `앞팔 ${x[0].toFixed(2)} ${x[1].toFixed(2)}`); for (const i of [2, 3, 4, 5, 6, 7, 8, 9]) assert.ok(x[i] < 0.25 && x[i] < was[i] - ([2, 3, 8, 9].includes(i) ? 0.1 : -0.1), `뒤로 안 쓸린 팔 ${i}: ${was[i].toFixed(2)} → ${x[i].toFixed(2)}`); for (const i of [0, 1]) assert.ok(high[i + 2] - high[i] > 0.15, `앞팔 ${i} 이 안 들린다`); } if (!turn) F.forEach((b, i) => assert.ok(at(b).x - start[i].x > speed * 2 * 30 * 0.9, `발 ${i} 이 안 따라온다`));
  }
});
test("개체마다 다르게 움직이고, 매 프레임 새 객체를 만들지 않는다", () => {
  const [a, b] = [rig(2), rig(2)].map((r) => { const anim = fishMotion(r.inner, "basket_star", "basket_star"); for (let k = 0; k < 120; k++) anim(k * DT, 0.4, { dt: DT }); r.holder.updateMatrixWorld(true); return r.tips.map(at); }); assert.ok(a.some((p, i) => p.distanceTo(b[i]) > 0.01));
  const src = readFileSync(new URL("./basketstarmotion.ts", import.meta.url), "utf8"), body = src.slice(src.indexOf("return (time, _e, pose) =>")); assert.ok(body.length > 500); assert.doesNotMatch(body, /\bnew \w|\.clone\(|\.map\(|\.filter\(|\[\.\.\.|=> \(\{/);
});
test("모델 파일이 있으면 — 뼈 이름 · 삼각형 · 몸길이 2", async (t) => {
  const dirs = ["../../../public/aqua/models/", "../../../design/aqua3d-review/out/basket_star/"], found = ["basket_star", "juv_basket_star", "fry_basket_star"].map((k) => dirs.map((d) => new URL(`${d}${k}.glb`, import.meta.url)).find((u) => existsSync(u))); if (found.some((u) => !u)) return t.skip("아직 등록 전");
  for (const [i, u] of found.entries()) { const b = readFileSync(u!), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, ""); assert.ok(isBasketStarRig(g.scene)); let tris = 0; const box = new T.Box3(), v = new V3(); g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o instanceof T.SkinnedMesh) { tris += o.geometry.index!.count / 3; for (let k = 0; k < o.geometry.attributes.position.count; k++) box.expandByPoint(o.getVertexPosition(k, v)); } }); assert.ok(tris <= (i === 2 ? 3000 : 8000), `${tris}`); assert.ok(Math.abs(box.max.x - box.min.x - 2) < 0.02, `길이 ${(box.max.x - box.min.x).toFixed(3)}`); assert.ok(b.length < 300 * 1024); }
});

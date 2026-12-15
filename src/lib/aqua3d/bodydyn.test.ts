// 물고기 몸의 동역학(2026-12-16) — 실제로 돌고 나아간 만큼 휘고, 꼬리가 늦게 따라오고, 멈출 때 지느러미를 벌린다
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { BodyDyn } from "./bodydyn.ts";
import { bodyKind, type SwimPose } from "./anatomy.ts";
import { fishMotion } from "./glb.ts";

Object.assign(globalThis, { self: globalThis });
const sum = (a: ArrayLike<number>) => Array.from(a).reduce((s, v) => s + v, 0), CARP = { curl: 1, coast: false, soft: 1 }, calm = { yaw: 0, pitch: 0, speed: 0.6, beat: 8 };
const run = (d: BodyDyn, sec: number, f: (t: number) => Parameters<BodyDyn["step"]>[1], hz = 60, each?: (t: number) => void) => { for (let k = 0; k < sec * hz; k++) { d.step(1 / hz, f(k / hz)); each?.(k / hz); } return d; };

test("돌기 시작하면 도는 쪽으로 C 자로 휘고, 굽힘이 머리에서 꼬리로 흐르고, 멈추면 지나쳤다 펴진다", () => {
  const d = new BodyDyn(CARP), tr: number[][] = [[], [], [], [], [], []], all: number[] = []; run(d, 2.5, (t) => ({ ...calm, yaw: t > 0.5 && t < 1.2 ? 2 : 0 }), 120, () => { d.side.forEach((v, i) => tr[i].push(-v)); all.push(-sum(d.side)); });
  assert.ok(Math.max(...all) > 0.6 && Math.max(...all) < 1.5, `휨 ${Math.max(...all).toFixed(2)}`); // 왼쪽(+Y)으로 돌면 마디가 −로
  const half = tr.map((v) => v.findIndex((x) => x > 0.5 * Math.max(...v))); for (let i = 1; i < 6; i++) assert.ok(half[i] >= half[i - 1], `마디 ${i} 가 앞 마디보다 먼저 휜다 ${half}`); assert.ok(half[5] - half[0] >= 4, `꼬리가 늦게 ${half}`);
  assert.ok(Math.min(...all.slice(150)) < -0.02, "조금 지나친다"); assert.ok(Math.abs(all.at(-1)!) < 0.02, "펴진다");
});
test("길이 굽은 만큼 휜다 — 같은 빠르기로 돌아도 천천히 가는 몸이 더 휘고, 단단한 몸은 거의 안 휜다", () => {
  const bend = (kind: typeof CARP, speed: number, yaw = 0.8) => Math.abs(sum(run(new BodyDyn(kind), 2, () => ({ ...calm, speed, yaw })).side));
  assert.ok(bend(CARP, 0.5) > bend(CARP, 1.5) * 1.6); assert.ok(bend(bodyKind("boxfish"), 0.5) < bend(CARP, 0.5) * 0.35); assert.ok(bend(bodyKind("eel"), 0.5) > bend(CARP, 0.5)); assert.ok(bend(CARP, 0.5, 40) < 1.45, "아무리 급해도 반으로 접히지 않는다");
});
test("빨라질 땐 크게 치고, 느려질 땐 몸을 펴고 지느러미를 벌린다", () => {
  const d = new BodyDyn(CARP); run(d, 1, () => calm); let up = 0, low = 9, brake = 0; run(d, 1, (t) => ({ ...calm, speed: 0.6 + 2 * t }), 60, () => { up = Math.max(up, d.gait); }); run(d, 1, (t) => ({ ...calm, speed: Math.max(0.1, 2.6 - 4 * t) }), 60, () => { low = Math.min(low, d.gait); brake = Math.max(brake, d.brake); });
  assert.ok(up > 1.3, `가속 ${up}`); assert.ok(low < 0.6 && brake > 0.5, `감속 ${low} ${brake}`); run(d, 3, () => ({ ...calm, speed: 0.1 })); assert.ok(d.brake < 0.05);
});
test("잉어는 치고 미끄러지고 물고기마다 때가 다르다, 다랑어 · 상어는 쉬지 않고 친다", () => {
  assert.equal(bodyKind("koi").coast, true); for (const f of ["yellowfin_tuna", "blacktip_reef_shark", "eel"]) assert.equal(bodyKind(f).coast, false, f);
  const g = (seed: number) => { const d = new BodyDyn(bodyKind("koi"), seed), a: number[] = [], s: number[] = []; run(d, 30, () => calm, 60, () => { a.push(d.gait); s.push(d.surge); }); return { a, s }; }, A = g(3), B = g(8);
  const still = A.a.filter((v) => v < 0.35).length / A.a.length; assert.ok(still > 0.15 && still < 0.6, `미끄러지는 몫 ${still.toFixed(2)}`); assert.ok(A.a.some((v, i) => Math.abs(v - B.a[i]) > 0.7));
  assert.ok(Math.abs(sum(A.s) / A.s.length) < 0.03 && Math.max(...A.s.map(Math.abs)) > 0.01 && Math.max(...A.s.map(Math.abs)) <= 0.14, "앞뒤로 조금 · 평균은 제자리");
  const fed = new BodyDyn(bodyKind("koi"), 3); let lo = 9; run(fed, 6, () => ({ ...calm, feed: 1 }), 60, () => { lo = Math.min(lo, fed.gait); }); assert.ok(lo > 0.9, "먹이에 몰리면 안 쉰다");
});
test("옆을 지나간 물살에 꼬리가 밀린다", () => { const w = (wash: number) => sum(run(new BodyDyn(CARP), 1, () => ({ ...calm, wash })).side); assert.ok(w(1) > 0.1 && w(-1) < -0.1 && Math.abs(w(0)) < 1e-6); });
test("30 · 60 · 120 프레임이 같은 몸짓이고, 잡음에 떨지 않고, 이상한 값에도 안 터진다", () => {
  const f = (t: number) => ({ ...calm, yaw: 1.5 * Math.sin(t * 1.7), speed: 0.7 + 0.3 * Math.sin(t) }), at = [30, 60, 120].map((hz) => { const d = new BodyDyn(CARP), o: number[] = []; run(d, 8, f, hz, (t) => { if (Math.abs(t * 5 - Math.round(t * 5)) < 1e-6) o.push(sum(d.side)); }); return o; });
  for (let i = 5; i < at[0].length; i++) assert.ok(Math.abs(at[0][i] - at[2][i]) < 0.14 && Math.abs(at[1][i] - at[2][i]) < 0.07, `${i}: ${at.map((a) => a[i].toFixed(3))}`);
  const d = new BodyDyn(CARP); let r = 7, worst = 0, last = 0; run(d, 6, () => { r = (r * 48271) % 2147483647; return { ...calm, yaw: 0.5 * ((r / 2147483647) * 2 - 1) }; }, 60, () => { const s = sum(d.side); worst = Math.max(worst, Math.abs(s - last)); last = s; }); assert.ok(worst < 0.05, `잡음에 한 프레임 ${worst.toFixed(3)}`);
  run(d, 1, (t) => ({ yaw: t > 0.5 ? 1e6 : -1e6, pitch: 1e5, speed: 1e4, beat: 0, wash: -1e5 })); assert.ok([...d.side, ...d.lift, d.gait, d.roll, d.surge].every(Number.isFinite)); d.step(0, calm); d.step(NaN, calm); assert.ok(Number.isFinite(d.gait));
});
test("실제 모델 — 도는 잉어 · 상어의 몸이 휘고, 몸 가운데는 길에서 벗어나지 않는다", async () => {
  for (const [key, min] of [["kohaku_koi", 0.45], ["blacktip_reef_shark", 0.35]] as const) {
    const b = readFileSync(`public/aqua/models/fish/${key}.glb`), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); loader.register(() => ({ name: "no-textures", loadTexture: async () => new T.Texture() }) as never);
    const g = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, ""), holder = new T.Group(), inner = g.scene as T.Group; holder.add(inner); const fam = key === "kohaku_koi" ? "koi" : key, anim = fishMotion(inner, fam, key), at = (n: string) => holder.worldToLocal(inner.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
    let bend = 0, off = 0, n = 0; holder.updateMatrixWorld(true); const mid0 = at("spine_2");
    for (let k = 0; k < 360; k++) { holder.rotation.y += (k > 60 ? 1.2 : 0) / 60; holder.translateX((0.5 * 2) / 60); anim(k / 60, 1, { dt: 1 / 60, speed: 0.5, effort: 1, amp: 0.6, turn: 0 } as SwimPose); holder.updateMatrixWorld(true); if (k < 180) continue; const a = at("spine_0"), c = at("spine_2"), m = at("spine_3"), t = at("spine_5"), h = Math.atan2(a.z - c.z, a.x - c.x), e = Math.atan2(m.z - t.z, m.x - t.x); bend += h - e; off += c.z - mid0.z; n++; }
    assert.ok(Math.abs(bend / n) > min * 0.6, `${key} 휨 ${(bend / n).toFixed(2)}`); assert.ok(bend / n < 0, `${key} 도는 쪽(왼쪽)으로 휜다`); assert.ok(Math.abs(off / n) < 0.16, `${key} 몸 가운데가 ${(off / n).toFixed(2)} 밀렸다`);
  }
});

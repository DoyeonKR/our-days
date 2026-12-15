// 수조의 물(2026-12-16) — 물고기가 민 물이 남고 · 잦아들고 · 막힌 곳으로 안 흐르고 · 화면 빠르기와 무관하다. 물풀은 그 물에 밀린다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as T from "three";
import { DECOR } from "../aquarium.ts";
import { FLOW_CELLS, FLOW_NX, FLOW_NY, TILT_MAX, ambientFlow, makeFlow, type FlowBodies } from "./flow.ts";
import { FLEX, OCEAN, OCEAN_VERTEX, bindOcean, openOcean, pickPushers } from "./ocean.ts";
import { PLANT_GLSL, PLANT_KEYS, isPlant, makePlant } from "./plants.ts";
import { makeTankWater } from "./tankwater.ts";
import { makeMotes } from "./murk.ts";
import { SKIN_RELIEF_GLSL } from "./biofx.ts";
import { waterLit } from "./waterlight.ts";

const BOX = { halfX: 12, halfZ: 6, floor: -5, top: 16 };
const one = (x: number, y: number, z: number, vx: number, length: number): FlowBodies => ({ positions: [x, y, z], velocity: [vx, 0, 0], heading: [1, 0, 0], lengths: [length], count: 1 });
const none: FlowBodies = { positions: [], velocity: [], heading: [], lengths: [], count: 0 };
/** 왼쪽에서 오른쪽으로 초당 3 으로 지나간 뒤 rest 초 — 옆(0,4,1.2)의 가장 센 물살과 끝 물살 */
function pass(length: number, rest = 0, hz = 30) {
  const f = makeFlow(BOX), o = [0, 0, 0]; let peak = 0, t = 0;
  for (; t < 6.6; t += 1 / hz) { f.step(1 / hz, t, one(-10 + t * 3, 4, 0, 3, length)); f.wake(0, 4, 1.2, o); peak = Math.max(peak, Math.hypot(o[0], o[1], o[2])); }
  for (const end = t + rest; t < end; t += 1 / hz) f.step(1 / hz, t, none);
  f.wake(0, 4, 1.2, o); return { f, peak, end: Math.hypot(o[0], o[1], o[2]), t };
}

test("물고기가 지나가면 물이 끌려간다 — 몸이 클수록 세고, 지나간 뒤 잦아든다", () => {
  const guppy = pass(0.5).peak, tuna = pass(4).peak, whale = pass(9).peak;
  assert.ok(guppy < 0.15 && tuna > 0.3 && whale > tuna * 1.5, `구피 ${guppy.toFixed(2)} · 다랑어 ${tuna.toFixed(2)} · 고래 ${whale.toFixed(2)}`);
  const after = pass(4, 12); assert.ok(after.end < tuna * 0.1, `12초 뒤 ${after.end.toFixed(3)}`);
});

test("화면 빠르기와 무관하다 — 30 · 60 · 120Hz 에서 같은 물풀 기움 · dt 0 이면 아무것도 안 바뀐다 · 오래 멈췄다 와도 몰아서 흐르지 않는다", () => {
  const at = Math.floor(FLOW_NX / 2) + 4 * FLOW_NX + 5 * FLOW_NX * FLOW_NY, tilt = [30, 60, 120].map((hz) => pass(5, 1, hz).f.tiltX[at]);
  for (const v of tilt) assert.ok(Math.abs(v - tilt[0]) < 0.09, `기움 ${tilt.map((x) => x.toFixed(3))}`);
  const { f, t } = pass(4), before = [f.u, f.v, f.w, f.tiltX, f.tiltZ].map((a) => Array.from(a));
  assert.equal(f.step(0, t + 5, one(0, 4, 0, 3, 4)), 0);
  assert.deepEqual([f.u, f.v, f.w, f.tiltX, f.tiltZ].map((a) => Array.from(a)), before);
  assert.ok(f.step(30, t, none) <= 3);
});

test("물은 막힌 칸으로 안 흐르고 거의 눌리지 않으며, 이상한 값이 들어와도 번지지 않는다", () => {
  const f = makeFlow(BOX); f.setSolid((_x, y) => y < -2);
  for (let i = 0; i < 120; i++) f.step(1 / 30, i / 30, one(-6 + i * 0.1, -1.5, 0, 3, 5));
  let wet = 0; for (let q = 0; q < FLOW_CELLS; q++) if (f.solid[q]) assert.equal(Math.hypot(f.u[q], f.v[q], f.w[q]), 0); else wet = Math.max(wet, Math.abs(f.u[q]));
  assert.ok(wet > 0.2 && f.solid.some((s) => s === 1));
  // 들고 나는 물의 합이 물살에 견줘 작다
  const hx = (2 * BOX.halfX) / FLOW_NX, hy = (BOX.top - BOX.floor) / FLOW_NY; let div = 0, speed = 0;
  for (let k = 2; k < 8; k++) for (let j = 4; j < 7; j++) for (let i = 3; i < FLOW_NX - 3; i++) { const q = i + j * FLOW_NX + k * FLOW_NX * FLOW_NY; div += Math.abs((f.u[q + 1] - f.u[q - 1]) / (2 * hx) + (f.v[q + FLOW_NX] - f.v[q - FLOW_NX]) / (2 * hy) + (f.w[q + FLOW_NX * FLOW_NY] - f.w[q - FLOW_NX * FLOW_NY]) / 2.4); speed += Math.hypot(f.u[q], f.v[q], f.w[q]) / hx; }
  assert.ok(div < speed * 0.45, `발산 ${div.toFixed(3)} / 물살 ${speed.toFixed(3)}`);
  f.step(1 / 30, 5, { positions: [NaN, 0, 0, 1, 3, 0], velocity: [NaN, 0, 0, 900, 0, 0], heading: [1, 0, 0, 1, 0, 0], lengths: [3, 3], count: 2 });
  for (let q = 0; q < FLOW_CELLS; q++) assert.ok(Number.isFinite(f.u[q]) && Number.isFinite(f.tiltX[q]) && Math.abs(f.u[q]) < 10);
});

test("늘 있는 물살은 밀려왔다 가고 한쪽으로 조금씩 흐른다 · 물풀의 기움은 상한 안", () => {
  const o = [0, 0, 0]; let lo = 9, hi = -9, sum = 0, n = 0;
  for (let t = 0; t < 400; t += 0.5) { ambientFlow(0, 5, 0, t, BOX, o); lo = Math.min(lo, o[0]); hi = Math.max(hi, o[0]); sum += o[0]; n++; }
  assert.ok(lo < -0.2 && hi > 0.4 && sum / n > 0.05 && sum / n < 0.2, `${lo.toFixed(2)} ~ ${hi.toFixed(2)} 평균 ${(sum / n).toFixed(2)}`);
  const { f } = pass(9); for (let q = 0; q < FLOW_CELLS; q++) assert.ok(Math.hypot(f.tiltX[q], f.tiltZ[q]) < TILT_MAX * 1.5);
});

test("물풀 아홉 종 — 가게 물건마다 형상 하나 · 법선이 온전하고 · 밑동은 안 움직이고 · 폰이 감당할 크기", () => {
  for (const key of PLANT_KEYS) {
    assert.ok(DECOR.some((d) => d.key === key), key); assert.ok(isPlant(key));
    const a = makePlant(key), b = makePlant(key), g = a.geometry; assert.equal(a.geometry, b.geometry, "나눠 쓴다"); assert.equal(a.material, b.material); assert.equal(a.userData.glbShared, true);
    assert.notEqual(makePlant(key, true).material, a.material, "미리보기는 물속 빛을 안 단 재질");
    const nor = g.attributes.normal, sway = g.attributes.aSway, pos = g.attributes.position, tris = g.index!.count / 3;
    for (let i = 0; i < nor.count; i++) { assert.ok(Math.abs(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) - 1) < 0.01, `${key} 법선 ${i}`); if (pos.getY(i) < 0.12) assert.equal(sway.getX(i), 0, `${key} 밑동`); }
    for (const at of Object.values(g.attributes)) for (const v of at.array) assert.ok(Number.isFinite(v), key);
    assert.ok(tris < 9000, `${key} 삼각형 ${tris}`);
    const s = g.boundingBox!.getSize(new T.Vector3()); assert.ok(s.y > 0.7 && s.y < 3.8 && Math.max(s.x, s.z) < 3.6, `${key} ${s.toArray().map((v) => v.toFixed(2))}`);
  }
  assert.ok(!isPlant("coral") && !isPlant("moss_ball"));
  for (const g of [...PLANT_GLSL, OCEAN_VERTEX, SKIN_RELIEF_GLSL]) assert.ok(/^[\x00-\x7F]*$/.test(g), "셰이더 원문은 ASCII 만");
});

test("물풀 셰이더 — 물속 빛과 같이 달려도 선언이 겹치지 않고, 살갗 굴곡은 물고기에만", () => {
  const compile = (m: T.Material) => { const s = { uniforms: {} as Record<string, T.IUniform>, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s as never, {} as never); return s; };
  const lit = makePlant("dasima").material as T.Material; waterLit(lit, false); const s = compile(lit);
  for (const name of ["uniform float aquaTime;", "uniform float aquaClarity;"]) assert.equal(s.fragmentShader.split(name).length, 2, `${name} 한 번`);
  assert.equal(s.vertexShader.split("uniform float aquaTime;").length, 2); assert.equal(s.uniforms.aquaFlowTex, OCEAN.aquaFlowTex); assert.ok(!s.fragmentShader.includes("aquaRelief*"));
  const plain = compile(makePlant("dasima", true).material as T.Material); assert.equal(plain.fragmentShader.split("uniform float aquaClarity;").length, 2, "미리보기는 스스로 선언한다");
  const fish = new T.MeshStandardMaterial(); waterLit(fish, true); assert.ok(compile(fish).fragmentShader.includes("aquaRelief*"));
});

test("물살 그림 — 열면 물풀이 읽고 닫으면 예전 흔들림으로 돌아간다", () => {
  const u: Record<string, T.IUniform> = {}; bindOcean(u); assert.equal(OCEAN.aquaOcean.value, 0);
  const { f } = pass(5), o = openOcean(f); o.upload(); assert.equal(OCEAN.aquaOcean.value, 1);
  const data = OCEAN.aquaFlowTex.value!.image.data as unknown as Uint16Array; assert.equal(data.length, FLOW_CELLS * 4); assert.ok(data.some((v) => v !== 0));
  assert.ok(Math.abs(T.DataUtils.fromHalfFloat(data[400]) - f.tiltX[100]) < 0.002); o.dispose(); assert.equal(OCEAN.aquaOcean.value, 0); assert.ok(FLEX > 0.3 && FLEX < 0.9);
});

test("잎을 헤치는 몸 — 물풀 곁의 물고기만, 다가올수록 0 에서 커진다", () => {
  const spots = [0, -5, 0, 3, 0.8], at = (x: number) => { pickPushers(spots, 1, [x, -3, 0, 20, 10, 0], [1, 0, 0, 1, 0, 0], [1, 1], 2); return Math.max(...OCEAN.aquaPushA.value.map((v) => v.w)); };
  assert.equal(at(6), 0); const far = at(1.9), near = at(1.2); assert.ok(far > 0 && far < near, `${far} ${near}`); assert.equal(OCEAN.aquaPushA.value.filter((v) => v.w > 0).length, 1);
});

test("물고기의 길은 그대로 — 물살에 흔들려 보이는 몫은 몸길이 0.22 안이고, 바닥 · 땅의 몸은 안 흔들린다", () => {
  const w = makeTankWater(), P = (x: number, y: number, z: number) => ({ x, y, z }), n = P(0, 0, 0); w.fit("a", BOX, () => false); let most = 0;
  for (let i = 0; i < 300; i++) { const t = i / 30; w.begin(); w.body({ id: 1, at: P(-10 + t * 4, 4, 0), dir: P(1, 0, 0), length: 8, loose: 0.35 }); w.body({ id: 2, at: P(0, 4.3, 1.4), dir: P(1, 0, 0), length: 0.6, loose: 1 }); w.body({ id: 3, at: P(0, 4.3, 1.4), dir: P(1, 0, 0), length: 0.6, loose: 0 }); w.tick(1 / 30, t); w.nudge(2, n); most = Math.max(most, Math.hypot(n.x, n.y, n.z)); w.nudge(3, n); assert.equal(Math.hypot(n.x, n.y, n.z), 0); }
  assert.ok(most > 0.02 && most <= 0.6 * 0.22 + 1e-6, `흔들림 ${most.toFixed(3)}`); assert.deepEqual(w.nudge(99, n), P(0, 0, 0)); w.dispose(); assert.equal(w.flow(), null);
});

test("부유물이 물살에 실렸다가 제 길로 돌아온다 · 움직임 줄이기(dt 0)면 그대로", () => {
  const m = makeMotes({ halfX: 10, halfZ: 5, bottom: -4, top: 14 }), a = m.points.geometry.getAttribute("aStir"), far = () => { let d = 0; for (let i = 0; i < a.count; i++) d = Math.max(d, Math.hypot(a.getX(i), a.getY(i), a.getZ(i))); return d; };
  const push = (_x: number, _y: number, _z: number, o: Float32Array) => { o[0] = 1; o[1] = 0; o[2] = 0; }, still = (_x: number, _y: number, _z: number, o: Float32Array) => { o.fill(0); };
  m.stir(push, 0, 0, 0); assert.equal(far(), 0); for (let i = 0; i < 30; i++) m.stir(push, 1 / 30, i / 30, 0); const out = far(); assert.ok(out > 0.5 && out < 1.1, `${out}`);
  for (let i = 0; i < 600; i++) m.stir(still, 1 / 30, 1 + i / 30, 0); assert.ok(far() < out * 0.1); m.dispose();
});

test("화면 — 물은 그려진 몸 다음에 흐르고 · 물풀은 GLB 를 안 받고 · 먼바다 고래 그림자는 꺼져 있다 · 검수 서버는 이 컴퓨터에서만", () => {
  const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8"), serve = readFileSync("design/aqua3d-review/tools/studio-serve.mjs", "utf8");
  assert.ok(scene.indexOf("water.tick(wdt,elapsed)") > scene.indexOf("puffs.update(") && scene.indexOf("water.tick(wdt,elapsed)") < scene.indexOf("    placeCamera();"));
  assert.match(scene, /wdt=reduced\.matches\?0:dt/); assert.match(scene, /DECOR_GLB\.has\(p\.key\)&&!isPlant\(p\.key\)/); assert.match(scene, /FAR_WHALE_ON=false/); assert.match(scene, /closeWater=\(\)=>water\.dispose\(\)/);
  assert.match(serve, /server\.listen\(PORT, '127\.0\.0\.1'/); assert.match(serve, /const file = allowed\(p\)/); assert.ok(!serve.includes("'0.0.0.0',"));
});

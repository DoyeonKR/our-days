// 북극곰 개헤엄(2026-11-25) — 실제 GLB 와 게임의 fishMotion 으로 잰다.
// 앞발은 좌우가 반 바퀴 어긋나 번갈아 앞뒤(몸 길이 방향 x)로 젓는다 — 옆(z)으로 벌어지지 않는다. 뒤로 밀 때(앞발 끝이 뒤) 팔을 펴고 앞으로 되돌릴 때 굽힌다.
// 몸통(머리)은 거의 흔들리지 않는다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { URSID, MAMMAL } from "./anatomy.ts";
import { isQuadRig } from "./bearmotion.ts";
import { BEAR_SOLE, bearCourse, bearTable, type BearWorld, type Gait } from "./bearcourse.ts";
import { FLOAT_Y, type Course } from "./habits.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, schoolsOf, tallY, tankTall, wideScale } from "./world.ts";
import { stepFish, type StepFish } from "./fishstep.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) };
async function run(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`);
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene);
  const anim = fishMotion(g.scene, "polar_bear", key), L = g.scene.getObjectByName("fin_L_tip")!, R = g.scene.getObjectByName("fin_R_tip")!, head = g.scene.getObjectByName("spine_0")!;
  const ls: T.Vector3[] = [], rs: T.Vector3[] = [], hs: T.Vector3[] = [];
  for (let k = 0; k < 240; k++) {
    holder.position.set(k / 60 * 0.4, 0, 0);
    anim(k / 60, 1, { dt: 1 / 60, effort: 1, amp: 1, speed: 0.4 });
    holder.updateMatrixWorld(true);
    if (k >= 60) { ls.push(g.scene.worldToLocal(L.getWorldPosition(new T.Vector3()))); rs.push(g.scene.worldToLocal(R.getWorldPosition(new T.Vector3()))); hs.push(g.scene.worldToLocal(head.getWorldPosition(new T.Vector3()))); }
  }
  return { ls, rs, hs };
}
const span = (a: T.Vector3[], c: "x" | "y" | "z") => Math.max(...a.map((v) => v[c])) - Math.min(...a.map((v) => v[c]));
const corr = (a: number[], b: number[]) => { const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length; let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db || 1); };

test("북극곰은 포유류 · 개헤엄(URSID) 갈래다", () => {
  assert.ok(URSID.test("polar_bear") && MAMMAL.test("polar_bear"));
});

test("앞발은 좌우 번갈아 앞뒤로 젓는다 — 옆으로 벌어지지 않고, 몸통 · 머리는 거의 안 흔들린다", async () => {
  for (const key of ["polar_bear", "juv_polar_bear", "fry_polar_bear"]) {
    const { ls, rs, hs } = await run(key);
    const fore = span(ls, "x"), side = span(ls, "z");
    assert.ok(fore > 0.12, `${key} 앞발 끝이 앞뒤로 ${fore.toFixed(3)} 움직인다(몸길이 2 기준)`);
    assert.ok(side < fore * 0.35, `${key} 옆으로는 작게 ${side.toFixed(3)} < 앞뒤 ${fore.toFixed(3)} 의 35%`);
    const c = corr(ls.map((v) => v.x), rs.map((v) => v.x));
    assert.ok(c < -0.6, `${key} 좌우가 번갈아 젓는다(상관 ${c.toFixed(2)})`);
    assert.ok(span(hs, "z") < fore * 0.35, `${key} 머리 옆 흔들림 ${span(hs, "z").toFixed(3)} 작다`);
  }
});

/* ── 2026-12-03 [사용자: "북극곰 다리나 엉덩이쪽이 너무 어색하고 이상해 움직임도 4족보행이 너무 이상하고 수영도 실제 북극곰 처럼 하지 않고 수영하는 빈도도 너무 적어"] ── */
const KEYS = ["polar_bear", "juv_polar_bear", "fry_polar_bear"];
async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`);
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); return { holder, scene: g.scene };
}
const gait = (o: Partial<Gait> = {}): Gait => ({ f: 1, h: 1, dive: 0, look: 0, sniff: 0, rear: 0, shake: 0, gf: 0, gh: 0, ...o });
const lowest = (root: T.Object3D) => { root.updateMatrixWorld(true); let y = Infinity; const v = new T.Vector3(); root.traverse((o) => { if (o instanceof T.SkinnedMesh) for (let i = 0; i < o.geometry.attributes.position.count; i++) y = Math.min(y, o.localToWorld(o.getVertexPosition(i, v)).y); }); return y; };

test("새끼 · 어린 · 어른이 서로 다른 모델이고(예전엔 셋이 같은 파일) 네발 뼈대를 갖췄다", async () => {
  const files = KEYS.map((k) => readFileSync(`public/aqua/models/fish/${k}.glb`).toString("base64"));
  assert.equal(new Set(files).size, 3);
  for (const key of KEYS) {
    const { scene } = await load(key); assert.ok(isQuadRig(scene), key);
    for (const n of ["fin_L", "fin_L_tip", "paw_L", "leg_L", "knee_L", "ankle_L", "fin_R", "fin_R_tip", "paw_R", "leg_R", "knee_R", "ankle_R"]) assert.ok(scene.getObjectByName(n), `${key} ${n}`);
  }
});

test("걷기 — 딛은 발은 땅에서 미끄러지지 않고, 발바닥은 늘 같은 높이다(세 모습)", async () => {
  for (const key of KEYS) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, "polar_bear", key), paws = ["paw_L", "paw_R", "ankle_L", "ankle_R"].map((n) => scene.getObjectByName(n)!);
    const V = 0.24, dt = 1 / 60, last = paws.map(() => new T.Vector3()), drift: number[] = [], lifts = paws.map(() => 0), low: number[] = []; let stance = 0, all = 0;
    for (let k = 0; k < 900; k++) {
      // 몸길이 2 — 초당 몸길이 V 배로 앞으로
      holder.position.x += V * 2 * dt; anim(k * dt, 1, { dt, effort: 1, speed: V, land: 1, gait: gait() } as never); holder.updateMatrixWorld(true);
      if (k % 30 === 0 && k > 120) low.push(lowest(holder));
      paws.forEach((b, i) => {
        // 발볼 — 발목에서 앞 · 아래로 나온 점. 땅에 붙은(낮고 납작한) 프레임만 본다
        const v = b.localToWorld(new T.Vector3(i < 2 ? 0.148 : 0.185, -0.1, 0)); if (k > 180) { all++; const fwd = new T.Vector3(1, 0, 0).transformDirection(b.matrixWorld); lifts[i] = Math.max(lifts[i], v.y + 2 * BEAR_SOLE); if (Math.abs(fwd.y) < 0.06 && Math.abs(v.y - last[i].y) < 4e-4) { stance++; drift.push(Math.abs(v.x - last[i].x) / dt / (V * 2)); } } last[i].copy(v);
      });
    }
    drift.sort((x, y) => x - y);
    assert.ok(stance / all > 0.35, `${key} 딛은 프레임 ${(stance / all).toFixed(2)}`);
    assert.ok(drift[Math.floor(drift.length * 0.9)] < 0.2, `${key} 딛은 발이 몸 빠르기의 ${drift[Math.floor(drift.length * 0.9)].toFixed(2)}배로 미끄러진다`);
    assert.ok(lifts.every((y) => y > 0.05), `${key} 네 발이 다 들렸다 놓인다 ${lifts.map((y) => y.toFixed(2))}`);
    for (const y of low) assert.ok(Math.abs(y + 2 * BEAR_SOLE) < 0.035, `${key} 발바닥 높이 ${y.toFixed(3)} ≠ ${(-2 * BEAR_SOLE).toFixed(3)}`);
  }
});

test("헤엄 — 뒷다리는 뒤로 뻗어 끌고(젓지 않는다) 앞발만 크게 젓는다 · 수면에선 얼굴이 등보다 높다", async () => {
  const { holder, scene } = await load("polar_bear"), anim = fishMotion(scene, "polar_bear", "polar_bear"), at = (n: string) => scene.getObjectByName(n)!.getWorldPosition(new T.Vector3());
  const fore: number[] = [], hind: number[] = []; let back = 0, n = 0, head = 0;
  for (let k = 0; k < 480; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, speed: 0.3, gait: gait({ f: 0, h: 0 }) } as never); holder.updateMatrixWorld(true); if (k < 120) continue; n++; const hip = at("leg_L"), an = at("ankle_L"), sh = at("fin_L"); fore.push(at("paw_L").x - sh.x); hind.push(an.x - hip.x); if (hip.x - an.x > 0.38 && an.y - hip.y > -0.3) back++; head += at("spine_0").y - at("spine_3").y; }
  const sp = (v: number[]) => Math.max(...v) - Math.min(...v);
  assert.ok(back / n > 0.98, `뒷다리가 뒤로 뻗은 몫 ${(back / n).toFixed(2)}`);
  assert.ok(sp(fore) > 0.5 && sp(fore) > 5 * sp(hind), `앞발 ${sp(fore).toFixed(2)} · 뒷발 ${sp(hind).toFixed(2)}`);
  assert.ok(head / n > 0.2, `머리가 몸통보다 ${(head / n).toFixed(2)} 높다`);
});

test("헤엄(2026-12-25) — 위에서 봐도 판자처럼 곧지 않다: 당기는 앞발 쪽으로 어깨가 돌고, 앞발은 뻗을 때 어깨 밖으로 내밀었다 가슴 밑으로 모은다", async () => {
  for (const key of KEYS) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, "polar_bear", key), at = (n: string) => scene.getObjectByName(n)!.getWorldPosition(new T.Vector3()), yaw: number[] = [], out: number[] = [];
    for (let k = 0; k < 600; k++) { anim(k / 60, 1, { dt: 1 / 60, effort: 1, speed: 0.3, gait: gait({ f: 0, h: 0 }) } as never); holder.updateMatrixWorld(true); if (k < 120) continue; const l = at("fin_L"), r = at("fin_R"); yaw.push(Math.atan2(l.x - r.x, l.z - r.z)); out.push(at("paw_L").z - at("spine_2").z); }
    const sp = (v: number[]) => Math.max(...v) - Math.min(...v);
    assert.ok(sp(yaw) > 0.2 && sp(yaw) < 0.6, `${key} 어깨 돌림 ${sp(yaw).toFixed(2)}`); assert.ok(sp(out) > 0.12, `${key} 앞발 벌렸다 모으기 ${sp(out).toFixed(2)}`);
  }
});

test("길 — 헤엄이 대부분이고 주로 수면, 물속 바닥에 서 있지 않으며, 뭍에선 걷고 멈춘다(6 ~ 11단계)", () => {
  for (const tier of [6, 7, 8, 9, 11]) for (const L of [6.27, 3.03]) {
    const ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier), water = tallY(FLOAT_Y, tall);
    const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall;
    const w: BearWorld = { wide, tall, deep, heightAt, shore: beach ? (y, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide : undefined, hall: null, obstacles: rockObstacles(tier, wide, deep), water, floor: WORLD.floor };
    const c = {} as Course & { gait: Gait }, t = bearTable(L, w), tag = `${tier}단계 L${L}`; let swim = 0, surf = 0, walk = 0, stop = 0, n = 0, px = 0, py = 0, pz = 0; const sv: number[] = [];
    for (let s = 0; s < t.period; s += 1 / 15) {
      bearCourse(7, s, L, w, 0, 1, c); const g = c.gait;
      for (const e of [0.5, -0.5]) assert.ok(Math.abs(c.x + c.dx * e * L) <= 5 * wide + 0.05 && Math.abs(c.z + c.dz * e * L) <= 3 * deep + 0.05, `${tag} 유리 밖`);
      if (s > 0) { const v = Math.hypot(c.x - px, c.y - py, c.z - pz) * 15 / L; assert.ok(v < 0.75, `${tag} ${s.toFixed(1)}초 빠르기 ${v.toFixed(2)}`); if (Math.max(g.f, g.h) < 0.05) sv.push(v); else if (Math.min(g.f, g.h) > 0.95) { if (v < 0.03) stop++; else walk++; } }
      px = c.x; py = c.y; pz = c.z; n++; if (g.f < 0.5 && g.h < 0.5) { swim++; if (water - c.y < 0.34 * L) surf++; assert.ok(c.y - heightAt(c.x, c.z) > 0.3 * L, `${tag} 헤엄치며 바닥에 닿음`); }
      // 땅에 선 몸은 물 위(뭍)다 — 물속 바닥에 서지 않는다
      if (Math.min(g.f, g.h) > 0.95) assert.ok(heightAt(c.x, c.z) > water - 0.3 * L, `${tag} 물속에 섬`);
    }
    sv.sort((a2, b2) => a2 - b2);
    assert.ok(swim / n >= (beach ? 0.68 : 1), `${tag} 헤엄 ${(swim / n).toFixed(2)}`); assert.ok(surf / swim > 0.6, `${tag} 수면 ${(surf / swim).toFixed(2)}`);
    assert.ok(sv[Math.floor(sv.length / 2)] > 0.24, `${tag} 헤엄 빠르기 ${sv[Math.floor(sv.length / 2)].toFixed(2)}`);
    if (beach) assert.ok(walk / (walk + stop) > 0.25, `${tag} 뭍에서 걷는 몫 ${(walk / (walk + stop)).toFixed(2)}`);
  }
});

test("북극곰이 뭍에 올라오면 물범 · 펭귄은 물로 비킨다 — 곰이 없으면 그대로 쉰다", () => {
  const tier = 9, ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, 6, beach) - WORLD.floor) * tall, shore = (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide, obstacles = rockObstacles(tier, wide, deep);
  const run = (fams: string[]) => {
    const fish = fams.map((family, i) => ({ id: 11 + i * 7, family, length: family === "polar_bear" ? 6.27 : 3.2 })), schools = schoolsOf(fish), n = fish.length, bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
    const b = { positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0, shore, beach: { x: 4.65 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const } };
    let both = 0, rest = 0, frames = 0;
    for (let k = 0; k < 15 * 600; k++) { stepFish(bodies, schools, () => undefined, k / 15, k ? 1 / 15 : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b); if (k < 150) continue; const bear = bodies.find(([, m]) => m.family === "polar_bear")?.[1].swim?.rest ?? 0; for (const [, m] of bodies) if (m.family !== "polar_bear") { frames++; if (m.swim!.rest > 0.9) { rest++; if (bear > 0.9) both++; } } }
    return { both: both / frames, rest: rest / frames };
  };
  const alone = run(["spotted_seal", "emperor_penguin"]), with1 = run(["polar_bear", "spotted_seal", "emperor_penguin"]);
  assert.ok(alone.rest > 0.4, `곰 없이 쉬는 몫 ${alone.rest.toFixed(2)}`); assert.ok(with1.both < 0.001, `곰과 같이 뭍에 있는 몫 ${with1.both.toFixed(3)}`); assert.ok(with1.rest > 0.15, `그래도 쉰다 ${with1.rest.toFixed(2)}`);
});

// 2026-11-26 [사용자: "북극곰 벨루가 모두 태초 등급으로 설정하고 획득 확률 2% 미만으로해"] — 벨루가도 같은 잣대로
test("북극곰 · 벨루가는 태초이고 한 번 던질 때 2% 미만으로만 문다(2026-11-26 [사용자: \"무조건 2퍼센트 미만으로 잡히게\"]) — 가장 좋은 미끼 · 행운 · 던지기, 모든 시간 · 날씨 · 낚시터", async () => {
  const { SPOTS, BAITS, rollCatch } = await import("../fishing.ts");
  const { FAMILIES } = await import("../aquarium.ts");
  for (const key of ["polar_bear", "beluga"]) assert.equal(FAMILIES.find((f) => f.key === key)!.finals[0].grade, "태초", key);
  for (const sp of SPOTS) for (const time of ["dawn", "day", "dusk", "night"] as const) for (const wx of [null, "rain", "snow", "clear"] as const) {
    const n: Record<string, number> = { polar_bear: 0, beluga: 0 }; const N = 3000;
    for (let i = 0; i < N; i++) { const f = rollCatch(sp, 50, 1, i * 41 + 7, { bait: BAITS.length - 1, when: { time, wx } }).family; if (f in n) n[f]++; }
    for (const key of Object.keys(n)) assert.ok(n[key] / N < 0.02, `${key} ${sp.key} ${time} ${wx}: ${(n[key] / N * 100).toFixed(2)}%`);
  }
});

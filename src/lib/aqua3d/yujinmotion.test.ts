// 유진(사람, 2026-11-26) — 물속에선 자유형, 땅 위에선 두 발로 걷는다(glb.fishMotion 의 HUMAN_SWIMMERS · HUMAN_WALKERS).
// [사용자: "사람이 자유영 하느 느낌으로 수영하는 모션도 취해야해"] — 두 팔이 번갈아(반 바퀴 어긋나게) 크게 돌고(한 팔이 등 위로 넘어갈 때 다른 팔은 배 밑), 발은 빠르게 찬다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { habitOf } from "./habits.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) };
async function run(upright: number, speed: number) {
  const b = readFileSync("public/aqua/models/fish/yujin.glb");
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene);
  const anim = fishMotion(g.scene, "yujin", "yujin"), get = (n: string) => g.scene.getObjectByName(n)!;
  const arms = [get("fin_L"), get("fin_R")], tips = [get("fin_L_tip"), get("fin_R_tip")], legs = [get("leg_L"), get("leg_R")], head = get("spine_0"), tail = get("spine_5");
  const ay: number[][] = [[], []], lx: number[][] = [[], []];
  for (let k = 0; k < 240; k++) {
    anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed, upright, hover: 0, ground: 0 } as never);
    if (k > 60) { holder.updateMatrixWorld(true); for (let s = 0; s < 2; s++) { const root = arms[s].getWorldPosition(new T.Vector3()), tip = tips[s].getWorldPosition(new T.Vector3()); ay[s].push(tip.y - root.y); lx[s].push(legs[s].getWorldQuaternion(new T.Quaternion()).z); } }
  }
  holder.updateMatrixWorld(true);
  const hp = head.getWorldPosition(new T.Vector3()), tp = tail.getWorldPosition(new T.Vector3());
  const corr = (a: number[], b: number[]) => { const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length; let c = 0, va = 0, vb = 0; a.forEach((v, i) => { c += (v - ma) * (b[i] - mb); va += (v - ma) ** 2; vb += (b[i] - mb) ** 2; }); return c / Math.sqrt(va * vb || 1); };
  const span = (a: number[]) => Math.max(...a) - Math.min(...a);
  return { armSpan: span(ay[0]), armCorr: corr(ay[0], ay[1]), legSpan: span(lx[0]), legCorr: corr(lx[0], lx[1]), headUp: hp.y - tp.y, along: Math.abs(hp.x - tp.x) };
}

test("물속(upright 0) — 자유형: 두 팔이 번갈아 크게 돈다 · 몸은 엎드려 있다", async () => {
  const s = await run(0, .5);
  assert.ok(s.armSpan > .3, `팔이 등 위 · 배 밑을 오간다 (${s.armSpan.toFixed(2)})`);
  assert.ok(s.armCorr < -.8, `두 팔이 번갈아 (상관 ${s.armCorr.toFixed(2)})`);
  assert.ok(Math.abs(s.headUp) < s.along * .6, `엎드린 자세 (${s.headUp.toFixed(2)} / ${s.along.toFixed(2)})`);
});

test("땅 위(upright 1) — 서서 두 다리를 번갈아 내딛는다", async () => {
  const w = await run(1, .3);
  assert.ok(w.headUp > w.along * 1.5, `머리가 위 (${w.headUp.toFixed(2)})`);
  assert.ok(w.legSpan > .1 && w.legCorr < -.8, `다리 번갈아 (폭 ${w.legSpan.toFixed(2)} · 상관 ${w.legCorr.toFixed(2)})`);
  assert.equal((habitOf("yujin") as { walk?: boolean }).walk, true);
});

// 3차(2026-11-27 [사용자: "관절을 10배 이상 많게 … 동작도 추가하고"]) — 관절 126개 · 걸을 때 무릎 · 서 있을 때 하트 · 손 흔들기 · 머리카락 물결
async function rig() {
  const b = readFileSync("public/aqua/models/fish/yujin.glb");
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene);
  return { holder, anim: fishMotion(g.scene, "yujin", "yujin"), get: (n: string) => g.scene.getObjectByName(n)!, scene: g.scene };
}
const angle = (o: T.Object3D) => 2 * Math.acos(Math.min(1, Math.abs(o.quaternion.w)));

test("관절 126개 — 머리 가닥 72 · 손가락 30 · 무릎 · 발목 · 가방", async () => {
  const { scene } = await rig();
  let n = 0; scene.traverse((o) => { if ((o as T.Bone).isBone) n++; });
  assert.ok(n >= 120, `뼈 ${n}`);
  const r = await rig();
  for (const name of ["head", "hair_0_0", "hair_11_5", "f0_2_R", "f4_2_L", "knee_R", "ankle_L", "toe_R", "bag"]) assert.ok(r.get(name), name);
});

test("걸을 때 — 내딛는 다리의 무릎을 굽히고(번갈아) 머리카락 · 가방이 흔들린다", async () => {
  const { anim, get } = await rig();
  const kr: number[] = [], kl: number[] = [], hair: number[] = [];
  for (let k = 0; k < 200; k++) { anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: .3, upright: 1, hover: 0, ground: 0 } as never); if (k > 60) { kr.push(angle(get("knee_R"))); kl.push(angle(get("knee_L"))); hair.push(get("hair_5_3").quaternion.z); } }
  const span = (a: number[]) => Math.max(...a) - Math.min(...a);
  assert.ok(Math.max(...kr) > .4 && Math.max(...kl) > .4, `무릎 굽힘 ${Math.max(...kr).toFixed(2)} ${Math.max(...kl).toFixed(2)}`);
  const both = kr.filter((v, i) => v > .3 && kl[i] > .3).length;
  assert.ok(both < kr.length * .1, `두 무릎이 같이 굽지 않는다 (${both}/${kr.length})`);
  assert.ok(span(hair) > .005, `머리카락 물결 ${span(hair).toFixed(3)}`);
});

test("서 있을 때 — 가만히 있으면 하트 · 손 흔들기 · 둘러보기를 돌아가며 한다", async () => {
  const { anim, get } = await rig();
  let armMax = 0, headMax = 0;
  for (let k = 0; k < 30 * 22; k++) { anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: 0, upright: 1, hover: 0, ground: 0 } as never); armMax = Math.max(armMax, angle(get("fin_L")), angle(get("fin_R"))); headMax = Math.max(headMax, angle(get("head"))); }
  assert.ok(armMax > 2, `팔을 머리 위로 (${armMax.toFixed(2)})`);
  assert.ok(headMax > .4, `고개를 돌린다 (${headMax.toFixed(2)})`);
});

// 말춤(2026-12-21) 뒤로 첫 마디(0번)의 올가미 팔이 먼저 걸린다 — 그 패스와 함께, 말춤이 끝난 뒤(6.8초~)의 하트 · 손 흔들기도 따로 잰다
for (const [label, fromK] of [["올가미(말춤)", 60], ["하트 · 손 흔들기", 6.8 * 30]] as const) test(`${label} 도중에 걷기 시작해도 팔이 한 프레임에 툭 떨어지지 않는다`, async () => {
  const { anim, get } = await rig();
  const arms = [get("fin_L"), get("fin_R")], prev = arms.map((a) => a.quaternion.clone());
  let k = 0, raised = false;
  for (; k < 30 * 20 && !raised; k++) { anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: 0, upright: 1, hover: 0, ground: 0 } as never); raised = k > fromK && arms.some((a) => angle(a) > 1.6); }
  assert.ok(raised, "팔을 든 동작이 나온다");
  arms.forEach((a, i) => prev[i].copy(a.quaternion));
  let jump = 0;
  for (let j = 0; j < 45; j++, k++) { anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: Math.min(.3, j * .02) /* 실제 빠르기는 점점 오른다 */, upright: 1, hover: 0, ground: 0 } as never); arms.forEach((a, i) => { jump = Math.max(jump, a.quaternion.angleTo(prev[i])); prev[i].copy(a.quaternion); }); }
  assert.ok(jump < .25 /* 예전엔 팔을 든 각(약 2.3 rad)이 한 프레임에 0 으로 */, `한 프레임 팔 변화 ${jump.toFixed(2)} rad`);
  assert.ok(arms.every((a) => angle(a) < 1), "걷는 동안엔 팔을 내린다");
});

test("땅 위에선 오가다 양 끝에서 서 있는다(habits.landStand) — 서서 하는 동작을 할 틈", async () => {
  const { standPhase } = await import("./habits.ts");
  const xs: number[] = [];
  for (let t = 0; t < 120; t += .1) xs.push(Math.sin(standPhase(t * 0.2 * (1 - .45) + 1, .45)));
  assert.equal(standPhase(2.5, 0), 2.5);
  assert.equal((habitOf("yujin") as { landStand?: number }).landStand, .45);
  let stillRuns = 0, run = 0; for (let i = 1; i < xs.length; i++) { if (Math.abs(xs[i] - xs[i - 1]) < 1e-4) run++; else { if (run >= 25) stillRuns++; run = 0; } }
  assert.ok(stillRuns >= 2, `2.5초 넘게 선 구간 ${stillRuns}`);
});

// 말춤(2026-12-21 [사용자: "춤도 싸이 강남스타일 같은 춤 추게 해줘"]) — 서자마자 첫 춤 마디가 말춤: 무릎을 굽혀 박마다 튀고(두 무릎이 같이 굽는다 · 걷기와 다르다),
//   앞 절반은 두 손목을 가슴 앞에 모아 고삐를 쥐고, 뒤 절반은 오른손을 머리 위로 올려 올가미를 돌린다. 디딘 발은 바닥에서 뜨거나 묻히지 않는다
test("서 있을 때 — 첫 춤 마디는 말춤(고삐 → 올가미 · 무릎 굽혀 튀기)", async () => {
  const { anim, get, holder } = await rig();
  const W = (n: string) => get(n).getWorldPosition(new T.Vector3());
  const tick = (k: number) => { anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: 0, upright: 1, hover: 0, ground: 0 } as never); holder.updateMatrixWorld(true); };
  const lows: number[] = [];
  let bothBent = 0, rein = 0, lasso = 0, n = 0, ground = 0;
  for (let k = 0; k < 30 * 7; k++) {
    tick(k); const t = k / 30, hy = W("head").y, wl = W("wrist_L"), wr = W("wrist_R"), low = Math.min(W("toe_L").y, W("toe_R").y);
    if (t > 2.4 && t < 5.4) { n++; lows.push(low); if (angle(get("knee_R")) > .3 && angle(get("knee_L")) > .3) bothBent++; }
    if (t > 2.6 && t < 3.4 && Math.abs(wl.z - wr.z) < .2 && wl.y < hy - .08 && wr.y < hy - .08) rein++;
    if (t > 4.7 && t < 5.4 && wr.y > hy + .05) lasso++;
    if (t > 6.6) ground = low; // 춤이 끝나고 선 자세(다음 마디는 다리를 안 쓰는 동작)
  }
  const planted = Math.max(...lows.map((v) => Math.abs(v - ground)));
  assert.ok(bothBent > n * .9, `두 무릎을 같이 굽힌다 (${bothBent}/${n})`);
  assert.ok(rein > 15, `가슴 앞에 두 손목을 모은다 (${rein})`);
  assert.ok(lasso > 15, `오른손을 머리 위로 (${lasso})`);
  assert.ok(planted < .03, `디딘 발이 바닥 근처 (${planted.toFixed(3)})`);
});

test("유진(2026-12-21) — SIDE_ON=0 으로 정면을 유지하고, 넓은 해변을 랜덤하게 산책하며 멈출 때 주로 정면(+Z)을 보고 춘다", async () => {
  const { sideOnOf } = await import("./sideon.ts");
  const { haulBlend, BEACH_RIGHT_X } = await import("./habits.ts");
  const { BEACH_TOP, substrateHeight } = await import("./habitat.ts");
  const { tankAxes } = await import("./tiers.ts");
  const { WORLD, tankTall, wideScale } = await import("./world.ts");
  const { tankDeep } = await import("./tunnel.ts");
  assert.equal(sideOnOf("yujin"), 0, "유진은 side-on 강제 회전을 쓰지 않는다");
  const tier = 9, ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), W = wideScale(0) * ax.x, D = ax.deep, Tl = ax.tall;
  const sand = (sx: number, sz: number) => substrateHeight(sx / W, sz, tier, true);
  const rock = { x: 5.8 * W, z: -1.5 * D, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const, maxX: BEACH_RIGHT_X * W };
  const stopDirs: [number, number][] = [], stopPos: [number, number][] = [], seeds = new Set<number>();
  let maxFrameTurn = 0;
  // 여러 id 에 걸쳐 1/30초 실제 프레임 간격으로 시선 연속성 · 정면 비율 · 넓은 해변 활동 폭을 검증
  for (const id of [77, 177, 277, 377]) {
    let prevDir: [number, number] | null = null, lastSeed = -1;
    const dt = 1 / 30;
    for (let i = 0; i < 30 * 180; i++) {
      const t = i * dt;
      const c = { x: -3, y: 0, z: 0, dx: 1, dy: 0, dz: 0, effort: 1, turn: 0, amp: 1, pulse: 0, ground: 0, puff: -1, hover: 0 } as Parameters<typeof haulBlend>[6];
      const R = haulBlend(id, t, 2.2, W, WORLD.floor, { rock, share: 0, deep: D, tall: Tl, walk: true, human: true, sand }, c);
      if (R >= 0.999) {
        if (i % 15 === 0) assert.ok(sand(c.x, c.z) > 5.3, `유진 해변 자리 아래 건조 모래 (${sand(c.x, c.z).toFixed(2)})`);
        assert.ok(c.actSeed && c.actSeed > 0, "멈춘 구간마다 actSeed 발급");
        // 월드 시선 방향 (fishstep 이 c.dz *= D 를 곱한 뒤 정규화)
        const wx = c.dx, wz = c.dz * D, wl = Math.hypot(wx, wz) || 1, ux = wx / wl, uz = wz / wl;
        if (prevDir) {
          const dot = Math.max(-1, Math.min(1, ux * prevDir[0] + uz * prevDir[1]));
          maxFrameTurn = Math.max(maxFrameTurn, Math.acos(dot));
        }
        prevDir = [ux, uz];
        if (c.actSeed !== lastSeed) { lastSeed = c.actSeed!; seeds.add(lastSeed); }
        if (i % 15 === 0) {
          const cNext = { x: -3, y: 0, z: 0, dx: 1, dy: 0, dz: 0, effort: 1, turn: 0, amp: 1, pulse: 0, ground: 0, puff: -1, hover: 0 } as Parameters<typeof haulBlend>[6];
          haulBlend(id, t + 0.05, 2.2, W, WORLD.floor, { rock, share: 0, deep: D, tall: Tl, walk: true, human: true, sand }, cNext);
          if (Math.hypot(cNext.x - c.x, (cNext.z - c.z) * D) < 0.0025) {
            stopDirs.push([ux, uz]);
            stopPos.push([c.x, c.z * D]);
          }
        }
      } else prevDir = null;
    }
  }
  assert.ok(seeds.size >= 16, `여러 번 다른 자리 · 씨앗 (${seeds.size})`);
  const frontRatio = stopDirs.filter(([, uz]) => uz > 0.6).length / Math.max(1, stopDirs.length);
  assert.ok(frontRatio > 0.55, `정면(+Z) 쪽 비율 ${(frontRatio * 100).toFixed(1)}%`);
  const xs = stopPos.map((p) => p[0]), zs = stopPos.map((p) => p[1]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 7.0, `넓은 해변 가로 활동 폭 ${(Math.max(...xs) - Math.min(...xs)).toFixed(2)}`);
  assert.ok(Math.max(...zs) - Math.min(...zs) > 3.0, `넓은 해변 앞뒤 활동 폭 ${(Math.max(...zs) - Math.min(...zs)).toFixed(2)}`);
  assert.ok(maxFrameTurn < 0.2, `30fps 프레임당 시선 튐 ${maxFrameTurn.toFixed(3)} rad`);
});

test("유진(2026-12-21) — 라이브 랜덤 춤(actSeed): 씨앗마다 다른 동작 조합 · 발바닥 접지 유지 · 걷기 전환 부드러움", async () => {
  const sigs = new Set<string>();
  let worstPlant = 0, worstJump = 0;
  for (const seed of [101, 202, 303, 404, 505, 606]) {
    const { anim, get, holder } = await rig();
    const W = (n: string) => get(n).getWorldPosition(new T.Vector3());
    // 먼저 서 있는 기준 바닥 높이 측정(t = 0.5s, 춤 시작 전)
    let ground = 0;
    for (let k = 0; k < 20; k++) {
      anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: 0, upright: 1, hover: 0, ground: 0, actSeed: seed } as never);
      holder.updateMatrixWorld(true);
      ground = Math.min(W("toe_L").y, W("toe_R").y);
    }
    const arms = [get("fin_L"), get("fin_R")], prev = arms.map((a) => a.quaternion.clone());
    // 25초 동안 여러 랜덤 마디 관찰 + t=3s 지점 자세 지문 수집
    for (let k = 20; k < 30 * 25; k++) {
      anim(k / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: 0, upright: 1, hover: 0, ground: 0, actSeed: seed } as never);
      holder.updateMatrixWorld(true);
      const low = Math.min(W("toe_L").y, W("toe_R").y);
      // 셔플/치어 점프(+0.05)는 위로 뜰 수 있으므로 땅 아래로 파고드는 오차만 엄격히 본다
      if (low < ground) worstPlant = Math.max(worstPlant, ground - low);
      if (k === 90) {
        const aL = angle(get("fin_L")).toFixed(1), aR = angle(get("fin_R")).toFixed(1), kR = angle(get("knee_R")).toFixed(1);
        sigs.add(`${aL}:${aR}:${kR}`);
      }
      arms.forEach((a, i) => prev[i].copy(a.quaternion));
    }
    // 춤 도중 걷기 시작해도 관절 튐 없음
    for (let j = 0; j < 35; j++) {
      anim((30 * 25 + j) / 30, 1, { dt: 1 / 30, amp: .8, effort: 1, speed: Math.min(.3, j * .02), upright: 1, hover: 0, ground: 0, actSeed: seed } as never);
      arms.forEach((a, i) => { worstJump = Math.max(worstJump, a.quaternion.angleTo(prev[i])); prev[i].copy(a.quaternion); });
    }
  }
  assert.ok(sigs.size >= 4, `서로 다른 씨앗 6개에서 다양한 첫 춤/포즈 (${sigs.size}/6)`);
  assert.ok(worstPlant < 0.035, `모든 랜덤 춤에서 발이 모래 아래로 파고들지 않음 (${worstPlant.toFixed(3)})`);
  assert.ok(worstJump < 0.25, `랜덤 춤 → 걷기 전환 시 한 프레임 팔 변화 ${worstJump.toFixed(2)} rad`);
});


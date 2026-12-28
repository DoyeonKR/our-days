/** 갈라파고스 바다사자 · 물개의 움직임(2026-12-04) [사용자: "갈라파고스 개체 확인하고 업그레이드 해줘 모델과 움직임 모두"]
 *  예전 몸은 헤엄 그림에서 깎아 뒷지느러미 관절이 없었고, 모래사장에서도 헤엄치는 자세 그대로 납작하게 누워 있었다. 실제 바다사자과는:
 *   · 헤엄 — 긴 앞지느러미로 난다: 앞 · 위로 벌렸다가 아래 · 뒤로 쓸어 배에 붙이고(추진) 그대로 미끄러진다. 뒷지느러미는 발바닥을 맞댄 방향타. 목이 먼저 돌고 몸이 따라 휜다. 가끔 몸을 한 바퀴 굴린다.
 *   · 앉기 — 앞지느러미로 바닥을 짚어 상체를 세우고 고개를 높이 든다. 뒷지느러미를 앞으로 돌려 깔고 앉는다. 둘러보다가 가끔 배를 깔고 잔다.
 *   · 걷기 — 앞지느러미를 번갈아 짚고 머리를 좌우로 흔들며, 뒷발은 앞으로 돌린 채 따라 딛는다. 딛은 발은 몸이 나아간 만큼만 뒤로 간다(미끄러지지 않는다).
 *   · 모래사장이 없는 수조에선 수면에 모로 누워 앞지느러미 하나를 물 밖에 들고 쉰다(실제 물개의 '돛 자세', course.belly).
 *  뼈 이름 · 쉬는 자세는 design/aqua3d-review/galapagos/sculpt/sealion-build.mjs. 길이는 모델에서 읽어 새끼도 같은 코드다. */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace, twoBone } from "./rigpose.ts";
import { Plant } from "./footplant.ts";

/** 발이 땅에 붙어 있는 몫 · 한 바퀴에 나아가는 거리(몸길이) · 길의 몸 두께(habits restThick 1 — 몸길이 0.12) */
export const SEALION_DUTY = 0.64, SEALION_HEIGHT = 0.12;
export const sealionStride = (v: number) => clampN(0.16 + 0.34 * v, 0.16, 0.32);
const SPINE = ["spine_0", "neck_1", "neck_2", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5"] as const;
export const isSealionRig = (inner: T.Object3D) => hasBones(inner, ["neck_1", "blade_L", "toe_L", "ankle_L"]);
/** 짓는 자세에서 지느러미 면의 앞날 방향(왼쪽) — 빌더의 blade · hb 틀과 같다 */
const FORE_EDGE = new T.Vector3(0.85, -0.08, 0.5), HIND_EDGE = new T.Vector3(0.3, 0.55, 0.5);

/** 앞지느러미 한 바퀴 — u, 올림(rad, + 위), 앞뒤(rad, + 앞, −1.5 면 뒤로 붙음), 비틀기(앞날 들기). 0 ~ 0.36 추진 · 0.36 ~ 0.68 활공 · 0.68 ~ 1 되돌리기
 *  되돌릴 때도 옆으로 곧게(앞뒤 0) 펴지 않고 뒤로 35° 넘게 젖혀 둔다(2026-12-07 — 위에서 보면 지느러미 하나가 몸 폭만큼 튀어나와 커 보였다. 시트의 위 모습은 뒤로 45°) */
const STROKE: readonly (readonly [number, number, number, number])[] = [
  [0, 0.3, -0.6, 0.1], [0.1, 0.08, -0.66, -0.35], [0.2, -0.52, -0.8, -0.6], [0.28, -0.95, -1.08, -0.42], [0.37, -0.82, -1.3, -0.1], [0.5, -0.48, -1.46, 0], [0.67, -0.4, -1.42, 0.06], [0.8, -0.12, -1.05, 0.42], [0.91, 0.18, -0.72, 0.36],
];
function stroke(u: number, c: 1 | 2 | 3) {
  const n = STROKE.length; let i = 0; while (i < n - 1 && u >= STROKE[i + 1][0]) i++;
  const at = (k: number) => STROKE[((k % n) + n) % n], tOf = (k: number) => at(k)[0] + Math.floor(k / n);
  const t1 = tOf(i), t2 = tOf(i + 1), p1 = at(i)[c], p2 = at(i + 1)[c], h = t2 - t1, t = (u - t1) / h, m1 = ((p2 - at(i - 1)[c]) / (t2 - tOf(i - 1))) * h, m2 = ((at(i + 2)[c] - p1) / (tOf(i + 2) - t1)) * h, tt = t * t, ttt = tt * t;
  return (2 * ttt - 3 * tt + 1) * p1 + (ttt - 2 * tt + t) * m1 + (-2 * ttt + 3 * tt) * p2 + (ttt - tt) * m2;
}
type Fore = { b: T.Object3D[]; side: 1 | -1; at: number; j: T.Vector3; l1: number; l2: number; r1: T.Quaternion; r2: T.Quaternion; r3: T.Quaternion; /** 판의 법선으로 잰 쉬는 자세(물속 — 두 마디가 판과 같이 돈다) */ f1: T.Quaternion; f2: T.Quaternion; home: T.Vector3 };
type Hind = { b: T.Object3D[]; side: 1 | -1; at: number; j: T.Vector3; l1: number; r1: T.Quaternion; r2: T.Quaternion; home: T.Vector3 };

/** 뭍에서 자는 자세(2026-12-29) — 종마다 다르다(sleep.ts LAND_SLEEPS 의 글과 같은 모습). yaw · pitch 는 마디마다(앞 → 뒤), roll 은 몸을 옆으로 굴리는 각,
 *  fore 는 앞지느러미의 어깨 틀 각 [위쪽 φ, ψ, 아래쪽 φ, ψ](없으면 모래에 펴 둔 채), hind 는 뒷지느러미가 향하는 쪽 [뒤, 위, 옆] */
type Doze = { sit?: boolean; roll?: number; yaw: number[]; pitch: number[]; fore?: number[]; hind?: number[] };
const DOZES: Record<string, Doze> = {
  // 북방물개 — 뒷지느러미를 말아 올리고 코를 그쪽으로 파묻어 몸을 둥글린다
  fur_seal: { yaw: [1.7, 1.4, 0.95, 0.45, -0.05, -0.55, -1.05, -1.5], pitch: [-0.1, 0, 0.02, 0.02, 0, 0, 0, 0.05], hind: [0.35, 0.75, 0.35] },
  // 큰바다사자 — 배를 깔고 턱을 모래에 괸다
  steller_sea_lion: { yaw: [0.22, 0.14, 0.06, 0, 0, -0.05, -0.1, -0.12], pitch: [0.04, -0.06, -0.02, 0.03, 0.03, 0.01, 0, 0], hind: [-1, 0, 0.16] },
  // 바다사자(강치) — 옆으로 누워 위쪽 앞지느러미를 배에 얹는다
  japanese_sea_lion: { roll: 1.38, yaw: [0.12, 0.1, 0.06, 0.02, -0.04, -0.12, -0.2, -0.26], pitch: [0.12, 0.08, 0.04, 0, 0, -0.02, -0.06, -0.1], fore: [-0.7, -1.5, 0.3, -1.5], hind: [-1, -0.05, 0.1] },
  // 갈라파고스물개 — 앉은 채 고개를 뒤로 젖힌다
  galapagos_fur_seal: { sit: true, yaw: [0.12, 0.08, 0.03, 0, 0, 0, 0, 0], pitch: [1.35, 1.38, 1.24, 0.94, 0.74, 0.42, 0.3, 0.16] },
  // 갈라파고스바다사자 — 벌러덩 누워 배를 내놓는다
  galapagos_sea_lion: { roll: 2.95, yaw: [0.3, 0.2, 0.1, 0.02, -0.04, -0.1, -0.16, -0.2], pitch: [0.1, 0.06, 0.03, 0, 0, 0, 0, 0], fore: [-0.75, -0.55, 0.22, -0.35], hind: [-1, 0.1, 0.4] },
};
export function sealionMotion(inner: T.Group, family = ""): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!;
  const spine = SPINE.map(bone), off = spine.map((b) => b.position.clone()), N = spine.length, rest: T.Vector3[] = []; { const p = new T.Vector3(); spine.forEach((_, i) => { p.add(off[i]); rest.push(p.clone()); }); }
  // 마디마다 배까지의 두께 — 앉거나 누울 때 배가 모래에 닿는 높이. 그물에서 잰다(지느러미발 정점은 뺀다)
  const under = new Array(N).fill(0) as number[];
  inner.updateMatrixWorld(true); inner.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return; const v = new T.Vector3(), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, idx = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone));
    for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { let own = -1, w = 0; for (let k = 0; k < 4; k++) { const wk = sw.getComponent(i, k), b = idx.indexOf(si.getComponent(i, k)); if (wk > w) { w = wk; own = b; } } if (own < 0 || w < 0.5) continue; o.getVertexPosition(i, v); if (Math.abs(v.x - rest[own].x) < 0.07) under[own] = Math.max(under[own], rest[own].y - v.y); }
  });
  const G = -2 * SEALION_HEIGHT, belly = Math.max(0.08, under[6] || 0.16), hip = Math.max(0.06, under[7] || 0.11), chestR = Math.max(0.1, under[4] || 0.2);
  // 팔이 짧은 몸(새끼)은 상체를 덜 세운다 — 어깨가 팔보다 높으면 발이 땅에 안 닿아 미끄러진다
  const armK = clampN((bone("fin_L_tip").position.length() + bone("paw_L").position.length()) / 0.335, 0.6, 1) ** 2;
  const Yv = new T.Vector3(0, 1, 0), Xv = new T.Vector3(1, 0, 0), Zv = new T.Vector3(0, 0, 1);
  const mk = (names: string[]) => names.map(bone), up = new T.Vector3();
  const fore: Fore[] = ([["L", 1, 0], ["R", -1, 0.5]] as const).map(([s, side, at]) => {
    const b = mk([`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`]), J = rest[4].clone().add(b[0].position), K = J.clone().add(b[1].position), A = K.clone().add(b[2].position), B = A.clone().add(b[3].position);
    const d1 = K.clone().sub(J), d2 = A.clone().sub(K), d3 = B.clone().sub(A), edge = new T.Vector3(FORE_EDGE.x, FORE_EDGE.y, FORE_EDGE.z * side), n3 = d3.clone().cross(edge).multiplyScalar(side), n = d1.clone().cross(d2);
    return { b, side, at, j: b[0].position.clone(), l1: d1.length(), l2: d2.length(), r1: basis(d1, n, new T.Quaternion()).invert(), r2: basis(d2, n, new T.Quaternion()).invert(), r3: basis(d3, n3, new T.Quaternion()).invert(), f1: basis(d1, n3, new T.Quaternion()).invert(), f2: basis(d2, n3, new T.Quaternion()).invert(), home: new T.Vector3(J.x + 0.07, 0, side * (Math.abs(J.z) + 0.15)) };
  });
  const hind: Hind[] = ([["L", 1, 0.5], ["R", -1, 0]] as const).map(([s, side, at]) => {
    const b = mk([`leg_${s}`, `ankle_${s}`, `toe_${s}`]), J = rest[7].clone().add(b[0].position), K = J.clone().add(b[1].position), A = K.clone().add(b[2].position), d1 = K.clone().sub(J), d2 = A.clone().sub(K), edge = new T.Vector3(HIND_EDGE.x, HIND_EDGE.y, HIND_EDGE.z * side), n2 = d2.clone().cross(edge).multiplyScalar(side);
    return { b, side, at, j: b[0].position.clone(), l1: d1.length(), r1: basis(d1, n2, new T.Quaternion()).invert(), r2: basis(d2, n2, new T.Quaternion()).invert(), home: new T.Vector3(J.x + 0.01, 0, side * (Math.abs(J.z) + 0.075)) };
  });
  const Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), qa = new T.Quaternion(), qb = new T.Quaternion(), qg = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), q4 = new T.Quaternion();
  const J = new T.Vector3(), t = new T.Vector3(), d1 = new T.Vector3(), d2 = new T.Vector3(), nn = new T.Vector3(), pole = new T.Vector3(), s1 = new T.Vector3(), s2 = new T.Vector3(), s3 = new T.Vector3(), n3 = new T.Vector3(), g1 = new T.Quaternion(), g2 = new T.Quaternion(), g3 = new T.Quaternion(), c = new T.Vector3(), slide = new T.Vector3();
  const FP = [new Plant(), new Plant()], HP = [new Plant(), new Plant()], armR = [0.3, 0.3], legZ = [9, 9];
  const pace = new Pace(), ph = (inner.id % 97) * 0.37; let walk = (inner.id % 13) / 13, swim = (inner.id % 7) / 7, move = 0, landS = -1, sitS = 1, raftS = 0, rollT = 9 + (inner.id % 11), roll = 0, zS = 0; const DZ = DOZES[family] ?? DOZES.steller_sea_lion, lie = new T.Vector3();
  /** 팔 방향 — 올림 φ · 앞뒤 ψ 에서 어깨 틀의 방향 벡터 */
  const dirOf = (phi: number, psi: number, side: number, o: T.Vector3) => o.set(Math.sin(psi) * Math.cos(phi), Math.sin(phi), side * Math.cos(psi) * Math.cos(phi));
  const faceOf = (d: T.Vector3, feather: number, side: number, o: T.Vector3) => { o.set(Math.cos(feather), Math.sin(feather), 0); return o.crossVectors(d, o).multiplyScalar(side); };

  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { land?: number; fours?: number; belly?: number; nose?: number }; pace.step(inner, time, p); const { dt, vel } = pace, ex = (tau: number) => pace.ex(tau), clk = pace.clock + ph, turn = clampN(pace.turn, -1.1, 1.1);
    const want = Math.max(ease(0.55, 0.95, p.land ?? 0), p.fours ?? 0, p.ground ?? 0); if (landS < 0) landS = want; landS += (want - landS) * ex(0.35); const gl = landS < 0.002 ? 0 : landS, sw = 1 - gl;
    raftS += (clamp01(p.belly ?? 0) - raftS) * ex(0.8); const raft = raftS * sw;
    const go = Math.hypot(vel, 0.16 * pace.oms), stride = Math.min(sealionStride(go), (0.92 * Math.min(armR[0], armR[1])) / SEALION_DUTY); // 보폭은 팔이 닿는 만큼까지(armR) — 짧으면 그만큼 자주 딛는다
    const v2 = 2 * pace.raw * gl, om = pace.om * gl, half2 = go > 1e-3 ? (SEALION_DUTY * stride) / (2 * go) : 0; move += (ease(0.015, 0.08, go) - move) * ex(0.3);
    walk = mod1(walk + (gl > 0.02 ? (go / stride) * dt : 0));
    // 빨리 갈수록 자주 젓고, 느리면 한 번 젓고 길게 미끄러진다
    const thrust = sw * (1 - raft) * clampN((p.amp ?? 1) * 1.15, 0.25, 1); swim = mod1(swim + (sw > 0.02 ? clampN(0.34 + 0.5 * vel, 0.34, 1.05) * dt : 0) * (1 - 0.8 * raft));
    const w2 = walk * 2 * Math.PI, gm = gl * move, still = gl * (1 - move), sd = inner.id & 1 ? 1 : -1, s0 = swim * 2 * Math.PI, A = SEALION_DUTY * stride; // 길이 2 — 보폭의 절반 × 2
    // 앉기 ↔ 눕기 — 44초 한 바퀴의 앞 70% 는 상체를 세우고 둘러보고, 나머지는 배를 깔고 존다(걷는 동안은 늘 세운다)
    zS += (clamp01(p.sleep ?? 0) - zS) * ex(0.5); const zz = zS * still;
    const cyc = mod1(clk / 44), sitWant = move > 0.25 ? 1 : zS > 0.3 ? (DZ.sit ? 1 : 0) : cyc < 0.7 ? 1 : 0; sitS += (sitWant - sitS) * ex(0.9); const sit = ease(0, 1, sitS), nap = 1 - sit;
    const breath = Math.sin(clk * 1.2), look = still * sit * (1 - zz) * (0.55 * Math.sin(clk * 0.37) * ease(-0.3, 0.6, Math.sin(clk * 0.21 + 1)) + 0.12 * Math.sin(clk * 0.83)), chin = still * sit * (1 - zz) * ease(0.75, 0.95, Math.sin(clk * 0.29 + 2)); // 가끔 코를 하늘로 들고 눈을 감은 듯 쉰다

    /* ── 척추 ── */
    // 물을 밀 때 가슴이 들리고 허리가 따라 휜다(2026-12-25 0.085 → 0.13 — 몸이 통나무처럼 곧은 채 지느러미만 움직였다). 미끄러지는 동안은 곧게 편다
    const arch = Math.sin(s0 - 0.7) * 0.13 * thrust * (0.55 + 0.45 * clamp01(vel / 0.5)), sway = Math.cos(w2);
    // 느리게 떠 있을 땐 긴 목으로 둘러본다(물속) — 빠르면 목을 곧게 뻗는다
    const peer = sw * (1 - raft) * (1 - ease(0.12, 0.4, vel)) * (0.42 * Math.sin(clk * 0.43 + 1.3) * ease(-0.2, 0.7, Math.sin(clk * 0.19)) + 0.1 * Math.sin(clk * 0.97));
    // 뭍에 앉아 쉬다 가끔 왼쪽 뒷발을 들어 목덜미를 긁는다(31초에 한 번 · 4초) — 몸을 반대로 기울이고 고개를 숙여 발 쪽으로 돌린다
    const sc = mod1((clk + 11) / 31), scratch = still * sit * (1 - zz) * ease(0, 0.03, sc) * (1 - ease(0.1, 0.13, sc)), scrub = scratch * Math.sin(clk * 19);
    const sitP = [0.1, 1.06, 1.14, 0.92, 0.74, 0.42, 0.3, 0.16], walkP = [0.06, 0.74, 0.8, 0.56, 0.36, 0.17, 0.27, 0.12], napP = [0.02, 0.05, 0.02, 0.02, 0.02, 0.01, 0, 0], gaitY = [0.05, 0.3, 0.26, 0.14, 0.06, -0.05, -0.12, -0.14];
    for (let i = 0; i < N; i++) {
      const along = i / (N - 1), land = lerp(lerp(napP[i], sitP[i], sit), walkP[i], move) * (i >= 3 && i <= 5 ? armK : 1);
      const swimP = [0.05, 0.07, 0.07, 0.03, 0, 0, 0, 0][i] + arch * [-0.4, -0.8, -0.5, 0.2, 0.8, 0.4, -0.5, -1.3][i]; // 물을 밀 때 가슴이 들리고 목 · 허리 뒤가 따라 처진다
      const raftP = [0.5, 0.35, 0.22, 0.1, 0, -0.16, -0.34, -0.5][i];
      const pitch = lerp(lerp(swimP, raftP, raft), land, gl) + gl * (i === 3 || i === 4 ? 0.014 : 0) * breath + (i <= 2 ? chin * (1 - scratch) * [0.55, 0.14, 0.05][i] - scratch * [0.5, 0.42, 0.2][i] : 0) + gm * (i <= 2 ? 0.05 : 0.02) * Math.sin(2 * w2 + 0.4);
      const yaw = lerp(turn * lerp(0.82, -0.6, along) + 0.03 * Math.sin(s0 * 0.5 - i * 0.6) * thrust, gaitY[i] * sway * move + turn * lerp(0.5, -0.3, along), gl) + (i <= 2 ? (look * (1 - scratch) + peer) * [0.75, 0.45, 0.2][i] - scratch * [0.55, 0.5, 0.3][i] + (i === 0 ? 0.05 * scrub : 0) : 0);
      const rl = lerp(-turn * 0.42 * (1 - 0.4 * along), gm * 0.09 * Math.sin(w2 + (i > 5 ? 2.6 : 0)) * (i > 2 ? 1 : 0.3), gl) - scratch * (i > 4 ? 0.2 : i > 2 ? 0.1 : -0.12);
      Q[i].setFromAxisAngle(Yv, lerp(yaw, sd * DZ.yaw[i], zz)).multiply(qa.setFromAxisAngle(Zv, lerp(pitch, DZ.pitch[i] * (DZ.sit && i >= 3 && i <= 5 ? armK : 1) + (i === 3 || i === 4 ? 0.02 : 0) * breath, zz))).multiply(qb.setFromAxisAngle(Xv, rl * (1 - zz)));
    }
    P[0].set(0, 0, 0); for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    // 뿌리가 머리라 — 허리 · 배의 가운데가 제자리에 오게 옮긴다. 땅에선 배(6)와 골반(7)이 모래에 닿는 높이
    c.copy(rest[5]).add(rest[6]).sub(P[5]).sub(P[6]).multiplyScalar(0.5); c.y *= sw;
    if (gl > 0) { const sitY = Math.max(G + belly * 0.93 - P[6].y, G + hip * 0.93 - P[7].y), napY = Math.max(G + chestR * 0.95 - P[4].y, G + belly * 0.95 - P[6].y), walkY = Math.max(G + belly + 0.012 - P[6].y, G + hip + 0.012 - P[7].y) + 0.008 * Math.sin(2 * w2); c.y = lerp(c.y, lerp(lerp(napY, sitY, sit), walkY, move) + 0.003 * breath, gl); c.x = lerp(c.x, c.x - 0.04 * sit, gl); }
    for (let i = 0; i < N; i++) P[i].add(c);
    // 몸 굴리기 — 헤엄치다 가끔 한 바퀴(빠를 때만). 수면에 모로 눕기는 엔진이 배를 위로 돌린 만큼(π) 반을 되돌린다
    if (dt > 0) { rollT -= dt * (sw > 0.9 && vel > 0.28 && raft < 0.05 && Math.abs(turn) < 0.5 ? 1 : 0.15); if (rollT < 0 && roll <= 0) { roll = 1e-4; rollT = 17 + 14 * mod1(Math.sin(clk * 12.9) * 4375.8); } if (roll > 0) { roll += dt / 2.6; if (roll >= 1) roll = 0; } if (sw < 0.5) roll = 0; }
    const ra = ease(0, 1, roll) * Math.PI * 2 * ((inner.id & 1) ? 1 : -1) - raft * Math.PI * 0.42; qg.setFromAxisAngle(Xv, ra); const cy = rest[4].y;
    t.copy(P[0]); t.y -= cy; t.applyQuaternion(qg); t.y += cy; spine[0].position.copy(t); spine[0].quaternion.copy(qg).multiply(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(Q[i - 1]).invert().multiply(Q[i]);
    if (zz > 0.002 && !DZ.sit) { // 자는 자세 — 배 가운데를 축으로 굴려 눕히고, 가장 낮은 데가 모래에 닿게
      const yy = P[5].y; let low = 9; qb.setFromAxisAngle(Xv, sd * (DZ.roll ?? 0) * zz);
      for (let i = 1; i < N; i++) { lie.copy(P[i]); lie.y -= yy; low = Math.min(low, lie.applyQuaternion(qb).y + yy - [0, 0.55, 0.75, 0.9, 0.95, 0.95, 0.95, 0.95][i] * (i > 6 ? hip : i > 4 ? belly : chestR)); }
      lie.copy(P[0]); lie.y -= yy; lie.applyQuaternion(qb); lie.y += yy + (G - low) * Math.min(1, zz * 3); spine[0].position.lerp(lie, Math.min(1, zz * 4)); spine[0].quaternion.premultiply(qb);
    }

    /* ── 앞지느러미 ── */
    const par = Q[4], pi = q4.copy(par).invert();
    for (const l of fore) {
      J.copy(l.j).applyQuaternion(par).add(P[4]);
      // 헤엄 — 어깨 틀에서. 안쪽 마디는 작게, 끝은 늦게 따라온다. 도는 쪽 안쪽 지느러미는 벌려 방향타로
      const inside = clamp01(l.side * turn * 1.2), u = swim, lag = mod1(swim - 0.055), lag2 = mod1(swim - 0.1), hold = 1 - thrust, gp = -0.42, gs = -1.4;
      const phi = lerp(stroke(u, 1), gp, hold), psi = lerp(stroke(u, 2), gs, hold), ph2 = lerp(stroke(lag, 1), gp, hold), ps2 = lerp(stroke(lag, 2), gs, hold), ph3 = lerp(stroke(lag2, 1), gp, hold), ps3 = lerp(stroke(lag2, 2), gs, hold), fe = lerp(stroke(u, 3), 0, hold);
      // 수면에 모로 누워 쉴 땐 위쪽 지느러미를 돛처럼 들고(sail), 아래쪽은 배에 붙인다(hug). 돛은 낮게(2026-12-07 — 높이 들면 위에서 볼 때 카메라 쪽으로 다가와 한쪽 지느러미만 커 보였다)
      const sail = l.side > 0 ? raft : 0, hug = l.side > 0 ? 0 : raft, mixA = (a: number, up2: number, down: number) => lerp(lerp(a, up2, sail), down, hug);
      const a1 = mixA(phi * 0.75 - 0.22, 0.2, -0.9), b1 = mixA(psi * 0.7, 0, -1.0) + 0.35 * inside, a2 = mixA(ph2 * 0.95 - 0.06, 0.45, -1.0) - 0.25 * inside, b2 = mixA(ps2 * 0.9, -0.1, -1.3) + 0.6 * inside, a3 = mixA(ph3, 0.6 + 0.1 * Math.sin(clk * 0.9), -0.95) - 0.3 * inside, b3 = mixA(ps3, -0.25, -1.4) + 0.75 * inside;
      dirOf(a1, b1, l.side, s1); dirOf(a2, b2, l.side, s2); dirOf(a3, b3, l.side, s3); faceOf(s3, fe, l.side, n3);
      g1.copy(basis(s1, n3, qa)).multiply(l.f1); g2.copy(basis(s2, n3, qa)).multiply(l.f2); g3.copy(basis(s3, n3, qa)).multiply(l.r3);
      if (gl > 0.001) {
        // 땅 — 손목이 놓일 자리(모델). 딛은 발은 몸이 나아간 만큼 뒤로
        const uu = mod1(walk - l.at), wristY = G + 0.034, i = l.side > 0 ? 0 : 1, cz = l.home.z * 1.04, L = 0.985 * (l.l1 + l.l2), dz = Math.max(Math.abs(cz - J.z), 0.05), R = Math.sqrt(Math.max(0.004, L * L - (J.y - wristY) ** 2 - dz * dz));
        armR[i] += (R - armR[i]) * (dt > 0 ? ex(0.5) : 1); const f = FP[i]; f.step(uu, SEALION_DUTY, dt, v2, om, 2 * vel * half2, Math.min(l.home.x + 0.04, J.x + armR[i] - A), cz, half2, J.x - R, J.x + R);
        const lift = 0.085 * f.up, tw = f.up, gx = lerp(l.home.x + 0.02 * sit + 0.05 * nap, f.x, move), gz = lerp(l.home.z * lerp(1.15, 1, sit), f.z, move);
        t.set(gx, wristY + lift * move, gz).sub(J).applyQuaternion(pi); pole.set(-0.75, 0.1, l.side * 0.55).applyQuaternion(pi); twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        // 지느러미판 — 바닥에 납작하게 옆 · 뒤로 편다. 들린 동안은 끝을 뒤로 늘어뜨린다
        const spread = lerp(lerp(1.05, 0.62, sit), 0.5, move); s3.set(-Math.sin(spread), -0.15 * tw * move, l.side * Math.cos(spread)).applyQuaternion(pi); n3.set(0, 1, 0).applyQuaternion(pi);
        q1.copy(basis(d1, nn, qa)).multiply(l.r1); q2.copy(basis(d2, nn, qa)).multiply(l.r2); q3.copy(basis(s3, n3, qa)).multiply(l.r3); g1.slerp(q1, gl); g2.slerp(q2, gl); g3.slerp(q3, gl);
        if (zz > 0.002 && DZ.fore) { const k = l.side * sd > 0 ? 2 : 0; dirOf(DZ.fore[k] + 0.03 * breath, DZ.fore[k + 1], l.side, s1); faceOf(s1, 0, l.side, n3); g1.slerp(q1.copy(basis(s1, n3, qa)).multiply(l.f1), zz); g2.slerp(q2.copy(basis(s1, n3, qa)).multiply(l.f2), zz); g3.slerp(q3.copy(basis(s1, n3, qa)).multiply(l.r3), zz); }
      }
      l.b[0].quaternion.copy(g1); l.b[1].quaternion.copy(qa.copy(g1).invert()).multiply(g2); l.b[2].quaternion.copy(qa.copy(g2).invert()).multiply(g3);
      // 판 끝 — 물을 밀 때 뒤로 휜다(2026-12-07 조금 더 — 시트의 헤엄 칸은 끝이 말려 있다)
      const flex = sw * thrust * clampN((stroke(mod1(swim + 0.03), 1) - stroke(mod1(swim - 0.03), 1)) * -1.3, -0.55, 0.55); l.b[3].quaternion.setFromAxisAngle(up.copy(FORE_EDGE).setZ(FORE_EDGE.z * l.side).normalize(), -l.side * flex * 0.85);
    }
    /* ── 뒷지느러미 ── */
    const hp = Q[7], hi = q4.copy(hp).invert();
    for (const l of hind) {
      J.copy(l.j).applyQuaternion(hp).add(P[7]);
      // 물속 — 뒤로 모아 발바닥을 맞대고, 몸 물결에 맞춰 좌우로 살짝
      const fan = 0.07 + 0.1 * raft + 0.22 * clamp01(Math.abs(turn)) + 0.09 * thrust * clamp01(Math.sin(s0 - 0.5)), wag = 0.1 * Math.sin(s0 * 0.5 - 2.4) * thrust + turn * 0.35; s1.set(-1, -0.06 - arch * 0.5, l.side * 0.28 + wag * 0.4).normalize(); s2.set(-1, 0.04 - arch * 1.5 + raft * 0.5, l.side * fan + wag).normalize(); n3.set(0, 0.35, -l.side).normalize();
      g1.copy(basis(s1, n3, q1)).multiply(l.r1); g2.copy(basis(s2, n3, q2)).multiply(l.r2); l.b[0].position.copy(l.j);
      if (gl > 0.001) {
        // 뒷다리는 짧아서 앞지느러미 한 걸음에 두 번 종종 딛는다(보폭 절반 — 그래야 안 미끄러진다)
        const f = HP[l.side > 0 ? 0 : 1]; f.step(mod1(2 * walk - l.at), SEALION_DUTY, dt, v2, om, vel * half2, l.home.x, l.side * Math.min(Math.abs(l.home.z), legZ[l.side > 0 ? 0 : 1]), half2 / 2); const fx = f.x - l.home.x, lift = 0.06 * f.up;
        // 앉을 땐 뒷발을 앞 · 옆으로 돌려 깔고, 잘 땐 뒤로 편다
        const fwd = Math.max(sit, move), scr = l.side > 0 ? scratch : 0, scq = l.side > 0 ? scrub : 0;
        // 정강이 길이가 정해져 있어 — 높이와 앞뒤를 먼저 맞추고 남는 길이만큼 옆으로 벌린다
        const hw = J.y - (G + 0.03 + lift * move + 0.11 * scr + 0.016 * scq), hy = Math.min(l.l1 * 0.95, hw), hx = clampN(l.home.x + (fx + 0.005) * move - 0.05 * (1 - fwd) + 0.07 * scr - J.x, -1, 1), room = Math.sqrt(Math.max(1e-4, l.l1 * l.l1 - hy * hy)), dx = clampN(hx, -0.98 * room, 0.98 * room);
        t.set(dx, -hy, l.side * Math.sqrt(Math.max(1e-5, room * room - dx * dx))); { const j = l.side > 0 ? 0 : 1, w = l.side * (J.z + t.z) + 0.03; legZ[j] = legZ[j] > 5 ? w : legZ[j] + (w - legZ[j]) * (dt > 0 ? ex(0.6) : 1); } // 엉덩이에서 옆으로 닿는 폭 — 이보다 넓게 딛으면 몸이 흔들릴 때 발이 옆으로 끌린다
        d1.copy(t).applyQuaternion(hi);
        // 걷는 동안은 무릎이 살 속에서 움직이는 만큼(몸 안 0.07 까지) 엉덩이 관절을 밀어 발이 정한 자리에 정확히 놓인다
        slide.set(clampN(hx - dx, -0.07, 0.07), -clampN(hw - hy, 0, 0.09), clampN(lerp(l.home.z, f.z, move) - J.z - t.z, -0.12, 0.12)).applyQuaternion(hi).multiplyScalar(move * gl); l.b[0].position.copy(l.j).add(slide);
        const ang = lerp(2.5, lerp(0.98, 0.72, move), fwd) - 0.6 * scr; s2.set(Math.cos(ang), 0.1 * (lift / 0.06) * move + 0.75 * scr + 0.25 * scq, l.side * Math.sin(ang)).normalize().applyQuaternion(hi); n3.set(0, 1, 0).applyQuaternion(hi);
        q1.copy(basis(d1, n3, qa)).multiply(l.r1); q2.copy(basis(s2, n3, qa)).multiply(l.r2); g1.slerp(q1, gl); g2.slerp(q2, gl);
        if (zz > 0.002 && DZ.hind) { s1.set(-1, 0.1, l.side * 0.25).normalize(); s2.set(DZ.hind[0], DZ.hind[1], l.side * DZ.hind[2]).normalize(); n3.set(0, 1, -l.side * 0.2).normalize(); g1.slerp(q1.copy(basis(s1, n3, qa)).multiply(l.r1), zz); g2.slerp(q2.copy(basis(s2, n3, qa)).multiply(l.r2), zz); }
      }
      l.b[0].quaternion.copy(g1); l.b[1].quaternion.copy(qa.copy(g1).invert()).multiply(g2);
      l.b[2].quaternion.setFromAxisAngle(Yv, l.side * 0.1 * sw * Math.sin(s0 * 0.5 - 3.1) * thrust);
    }
  };
}

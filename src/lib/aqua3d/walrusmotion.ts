/** 바다코끼리(Odobenus rosmarus)의 움직임(2026-12-03)
 *  실제 바다코끼리는 기각류 중에서도 독특한 두 가지 움직임을 겸한다:
 *   · 땅(모래사장 · 유빙): 물범과 달리 물개·바다사자처럼 뒷지느러미를 몸 아래 앞으로 돌려 네 지느러미로 묵직한 몸을 들고 느리게 사족 보행한다.
 *     딛은 발(paw_L/R · ankle_L/R)은 두 뼈 IK 로 바닥 자리에 묶여 미끄러지지 않는다. 쉴 땐 상체를 세워 두리번거리다가 배를 깔고 쉰다.
 *   · 물속: 바다사자와 달리 물범처럼 넓은 뒷지느러미를 좌우로 교대해 저어 추진하고(하체 spine_3..5 좌우 파동),
 *     앞지느러미는 주로 조향·균형·저속 노젓기에 쓴다.
 *  뼈 이름 · 쉬는 자세는 design/aqua3d-review/walrus/walrus-build.mjs (22관절). 길이는 모델에서 읽어 어른·어린 것·새끼 모두 같은 코드다. */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace, twoBone } from "./rigpose.ts";
import { Plant } from "./footplant.ts";

/** 발이 땅에 붙어 있는 몫 · 한 바퀴에 나아가는 거리(몸길이) · 길의 몸 두께(habits restThick 1 — 몸길이 0.12) */
export const WALRUS_DUTY = 0.68, WALRUS_HEIGHT = 0.12;
export const walrusStride = (v: number) => clampN(0.15 + 0.28 * v, 0.15, 0.25);
const SPINE = ["spine_0", "neck_1", "neck_2", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5"] as const;
export const isWalrusRig = (inner: T.Object3D) => hasBones(inner, ["neck_1", "blade_L", "toe_L", "ankle_L"]);
/** 짓는 자세에서 지느러미 면의 앞날 방향(왼쪽) — walrus-build.mjs 의 blade · hb 틀과 같다 */
const FORE_EDGE = new T.Vector3(0.85, -0.08, 0.5), HIND_EDGE = new T.Vector3(0.3, 0.55, 0.5);

type Fore = {
  b: T.Object3D[]; side: 1 | -1; at: number; j: T.Vector3; l1: number; l2: number;
  r1: T.Quaternion; r2: T.Quaternion; r3: T.Quaternion;
  f1: T.Quaternion; f2: T.Quaternion; home: T.Vector3;
};
type Hind = {
  b: T.Object3D[]; side: 1 | -1; at: number; j: T.Vector3; l1: number;
  r1: T.Quaternion; r2: T.Quaternion; home: T.Vector3;
};

export function walrusMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!;
  const spine = SPINE.map(bone), off = spine.map((b) => b.position.clone()), N = spine.length;
  const rest: T.Vector3[] = [];
  { const p = new T.Vector3(); spine.forEach((_, i) => { p.add(off[i]); rest.push(p.clone()); }); }

  // 마디마다 배까지의 두께 — 앉거나 걸을 때 배가 모래에 닿는 높이를 그물에서 직접 잰다
  const under = new Array(N).fill(0) as number[];
  inner.updateMatrixWorld(true);
  inner.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    const v = new T.Vector3(), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    const idx = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone));
    for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) {
      let own = -1, w = 0;
      for (let k = 0; k < 4; k++) {
        const wk = sw.getComponent(i, k), b = idx.indexOf(si.getComponent(i, k));
        if (wk > w) { w = wk; own = b; }
      }
      if (own < 0 || w < 0.5) continue;
      o.getVertexPosition(i, v);
      if (Math.abs(v.x - rest[own].x) < 0.08) under[own] = Math.max(under[own], rest[own].y - v.y);
    }
  });
  const G = -2 * WALRUS_HEIGHT;
  const belly = Math.max(0.10, under[6] || 0.21), hip = Math.max(0.08, under[7] || 0.14), chestR = Math.max(0.12, under[4] || 0.26);
  const armK = clampN((bone("fin_L_tip").position.length() + bone("paw_L").position.length()) / 0.30, 0.65, 1) ** 2;

  const Yv = new T.Vector3(0, 1, 0), Xv = new T.Vector3(1, 0, 0), Zv = new T.Vector3(0, 0, 1);
  const mk = (names: string[]) => names.map(bone);

  const fore: Fore[] = ([["L", 1, 0], ["R", -1, 0.5]] as const).map(([s, side, at]) => {
    const b = mk([`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`]);
    const J = rest[4].clone().add(b[0].position), K = J.clone().add(b[1].position), A = K.clone().add(b[2].position), B = A.clone().add(b[3].position);
    const d1 = K.clone().sub(J), d2 = A.clone().sub(K), d3 = B.clone().sub(A);
    const edge = new T.Vector3(FORE_EDGE.x, FORE_EDGE.y, FORE_EDGE.z * side);
    const n3 = d3.clone().cross(edge).multiplyScalar(side), n = d1.clone().cross(d2);
    return {
      b, side, at, j: b[0].position.clone(), l1: d1.length(), l2: d2.length(),
      r1: basis(d1, n, new T.Quaternion()).invert(),
      r2: basis(d2, n, new T.Quaternion()).invert(),
      r3: basis(d3, n3, new T.Quaternion()).invert(),
      f1: basis(d1, n3, new T.Quaternion()).invert(),
      f2: basis(d2, n3, new T.Quaternion()).invert(),
      home: new T.Vector3(J.x + 0.06, 0, side * (Math.abs(J.z) + 0.13)),
    };
  });

  const hind: Hind[] = ([["L", 1, 0.5], ["R", -1, 0]] as const).map(([s, side, at]) => {
    const b = mk([`leg_${s}`, `ankle_${s}`, `toe_${s}`]);
    const J = rest[7].clone().add(b[0].position), K = J.clone().add(b[1].position), A = K.clone().add(b[2].position);
    const d1 = K.clone().sub(J), d2 = A.clone().sub(K);
    const edge = new T.Vector3(HIND_EDGE.x, HIND_EDGE.y, HIND_EDGE.z * side);
    const n2 = d2.clone().cross(edge).multiplyScalar(side);
    return {
      b, side, at, j: b[0].position.clone(), l1: d1.length(),
      r1: basis(d1, n2, new T.Quaternion()).invert(),
      r2: basis(d2, n2, new T.Quaternion()).invert(),
      home: new T.Vector3(J.x + 0.015, 0, side * (Math.abs(J.z) + 0.08)),
    };
  });

  const Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3());
  const qa = new T.Quaternion(), qb = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), q4 = new T.Quaternion();
  const J = new T.Vector3(), t = new T.Vector3(), d1 = new T.Vector3(), d2 = new T.Vector3(), nn = new T.Vector3(), pole = new T.Vector3();
  const s1 = new T.Vector3(), s2 = new T.Vector3(), s3 = new T.Vector3(), n3 = new T.Vector3(), c = new T.Vector3(), slide = new T.Vector3();
  const g1 = new T.Quaternion(), g2 = new T.Quaternion(), g3 = new T.Quaternion();
  const FP = [new Plant(), new Plant()], HP = [new Plant(), new Plant()], armR = [0.3, 0.3], legZ = [9, 9];
  const pace = new Pace(), ph = (inner.id % 97) * 0.37;
  let walk = (inner.id % 13) / 13, swim = (inner.id % 7) / 7, move = 0, landS = -1, sitS = 1, zS = 0;

  const dirOf = (phi: number, psi: number, side: number, o: T.Vector3) =>
    o.set(Math.sin(psi) * Math.cos(phi), Math.sin(phi), side * Math.cos(psi) * Math.cos(phi));
  const faceOf = (d: T.Vector3, feather: number, side: number, o: T.Vector3) => {
    o.set(Math.cos(feather), Math.sin(feather), 0);
    return o.crossVectors(d, o).multiplyScalar(side);
  };

  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { land?: number; fours?: number; nose?: number };
    pace.step(inner, time, p);
    const { dt, vel } = pace, ex = (tau: number) => pace.ex(tau), clk = pace.clock + ph, turn = clampN(pace.turn, -1.0, 1.0);
    const want = Math.max(ease(0.55, 0.95, p.land ?? 0), p.fours ?? 0, p.ground ?? 0);
    if (landS < 0) landS = want;
    landS += (want - landS) * ex(0.35);
    const gl = landS < 0.002 ? 0 : landS, sw = 1 - gl;

    // 보폭은 팔이 닿는 만큼까지(armR) — 짧으면 그만큼 자주 딛는다
    const go = Math.hypot(vel, 0.16 * pace.oms), stride = Math.min(walrusStride(go), (0.92 * Math.min(armR[0], armR[1])) / WALRUS_DUTY);
    const v2 = 2 * pace.raw * gl, om = pace.om * gl, half2 = go > 1e-3 ? (WALRUS_DUTY * stride) / (2 * go) : 0;
    move += (ease(0.015, 0.075, go) - move) * ex(0.32);
    walk = mod1(walk + (gl > 0.02 ? (go / stride) * dt : 0));

    // 물속 추진 박자: 묵직하고 느긋한 뒷지느러미 좌우 교대 스트로크 (0.45 ~ 1.15 Hz)
    const thrust = sw * clampN((p.amp ?? 1) * 1.1, 0.25, 1);
    swim = mod1(swim + (sw > 0.02 ? clampN(0.42 + 0.72 * vel, 0.42, 1.15) * dt : 0));

    const w2 = walk * 2 * Math.PI, gm = gl * move, still = gl * (1 - move), s0 = swim * 2 * Math.PI;
    const A = WALRUS_DUTY * stride;
    // 쉬는 동안: 65% 는 앞지느러미로 상체를 묵직하게 세우고 두리번거림, 35% 는 배를 깔고 편안히 쉼
    zS += (clamp01(p.sleep ?? 0) - zS) * ex(0.6); const zz = zS * still; // 자는 자세(2026-12-29) — 배를 깔고 엄니 끝을 모래에 괴어 고개를 받친다
    const cyc = mod1(clk / 48), sitWant = move > 0.2 ? 1 : zS > 0.3 ? 0 : cyc < 0.65 ? 1 : 0;
    sitS += (sitWant - sitS) * ex(1.0);
    const sit = ease(0, 1, sitS), nap = 1 - sit;
    const breath = Math.sin(clk * 1.05);
    const look = still * sit * (1 - zz) * (0.42 * Math.sin(clk * 0.34) * ease(-0.2, 0.6, Math.sin(clk * 0.19 + 1)) + 0.08 * Math.sin(clk * 0.77));

    // 느리게 떠 있을 때(2026-12-25) — 예전엔 빠르든 느리든 앞지느러미를 옆구리에 붙인 채라, 옆에서 보면 얼어붙은 통나무였다.
    // 실제 바다코끼리는 느릴 때 앞지느러미로 번갈아 물을 젓고(개헤엄), 머리를 조금 들고 둘러본다. 빨라지면(몸길이 0.3배/초) 다시 붙이고 뒷지느러미로만 민다
    const slow = sw * (1 - ease(0.1, 0.3, vel));
    const peer = slow * (0.3 * Math.sin(clk * 0.37 + 0.8) * ease(-0.2, 0.7, Math.sin(clk * 0.17)) + 0.07 * Math.sin(clk * 0.9));

    /* ── 척추 8마디 ── */
    // 바다코끼리는 몸이 무거워 바다사자보다 상체를 낮고 묵직하게 든다. 물속에서는 뒷지느러미 추진에 맞춰 하체(spine_3..5)가 좌우 S자 파동
    const sitP = [0.05, 0.56, 0.60, 0.48, 0.34, 0.18, 0.14, 0.06];
    const walkP = [0.04, 0.44, 0.48, 0.36, 0.24, 0.12, 0.15, 0.07];
    const napP = [lerp(0.08, -0.16, zz), lerp(0.12, 0.3, zz), lerp(0.08, 0.34, zz), lerp(0.04, 0.24, zz), lerp(0.02, 0.1, zz), 0, 0, 0];
    const gaitY = [0.06, 0.22, 0.18, 0.10, 0.04, -0.05, -0.10, -0.12];
    const sway = Math.cos(w2);
    for (let i = 0; i < N; i++) {
      const along = i / (N - 1);
      const landPitch = lerp(lerp(napP[i], sitP[i], sit), walkP[i], move) * (i >= 3 && i <= 5 ? armK : 1);
      // 뒷지느러미를 한 번 찰 때마다 허리가 살짝 위아래로 따라 논다(한 바퀴에 두 번) · 느릴 땐 머리 쪽을 들고 뜬다
      const swimPitch = [0.03, 0.03, 0.02, 0, 0, 0, 0, 0][i] + 0.03 * along * Math.sin(2 * s0 - along * 2.2) * thrust + slow * [0.2, 0.16, 0.12, 0.08, 0.05, 0.03, 0, -0.04][i] + (i <= 2 ? 0.025 * Math.sin(2 * s0 + 1.1) * thrust : 0);
      const pitch = lerp(swimPitch, landPitch, gl)
        + gl * (i === 3 || i === 4 ? 0.015 : 0) * breath
        + gm * (i <= 2 ? 0.04 : 0.015) * Math.sin(2 * w2 + 0.3);
      // 물속 좌우 파동: 머리는 안정적(0.02), 허리·골반(spine_3..5)에서 크게 좌우 추진 파동
      // 어깨는 꼬리와 반대로 조금 돌아 몸이 S 자로 휜다(예전엔 앞 절반이 판자처럼 곧았다)
      const tailWave = (Math.sin(s0 - along * 2.6) * (0.02 + 0.22 * along * along) - Math.sin(s0 - 0.5) * 0.06 * (1 - along) ** 2) * thrust;
      const yaw = lerp(turn * lerp(0.55, -0.45, along) + tailWave, gaitY[i] * sway * move + turn * lerp(0.38, -0.25, along), gl)
        + (i === 0 ? (look + peer) * 0.65 : i === 1 ? (look + peer) * 0.40 : i === 2 ? (look + peer) * 0.20 : 0);
      const rl = lerp(-turn * 0.26 * (1 - 0.35 * along), gm * 0.085 * Math.sin(w2 + (i > 5 ? 2.5 : 0)) * (i > 2 ? 1 : 0.35), gl);
      Q[i].setFromAxisAngle(Yv, yaw).multiply(qa.setFromAxisAngle(Zv, pitch)).multiply(qb.setFromAxisAngle(Xv, rl));
    }
    P[0].set(0, 0, 0);
    for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    // 뿌리(spine_0)를 옮겨 배·골반이 땅 높이에 딱 맞게(미끄러지거나 뜨지 않도록)
    c.copy(rest[5]).add(rest[6]).sub(P[5]).sub(P[6]).multiplyScalar(0.5);
    c.y *= sw;
    if (gl > 0) {
      const sitY = Math.max(G + belly * 0.94 - P[6].y, G + hip * 0.94 - P[7].y);
      const napY = Math.max(G + chestR * 0.96 - P[4].y, G + belly * 0.96 - P[6].y);
      const walkY = Math.max(G + belly + 0.008 - P[6].y, G + hip + 0.008 - P[7].y) + 0.006 * Math.sin(2 * w2);
      c.y = lerp(c.y, lerp(lerp(napY, sitY, sit), walkY, move) + 0.002 * breath, gl);
      c.x = lerp(c.x, c.x - 0.03 * sit, gl);
    }
    for (let i = 0; i < N; i++) P[i].add(c);
    spine[0].position.copy(P[0]);
    spine[0].quaternion.copy(Q[0]);
    for (let i = 1; i < N; i++) spine[i].quaternion.copy(Q[i - 1]).invert().multiply(Q[i]);

    /* ── 앞지느러미 4관절: 물속 조향·저속 노젓기 / 육지 두 뼈 IK 기둥 지지 ── */
    const par = Q[4], pi = q4.copy(par).invert();
    for (const l of fore) {
      J.copy(l.j).applyQuaternion(par).add(P[4]);
      // 물속: 옆구리에 유선형으로 눕힌 채 회전 시 안쪽 지느러미를 벌려 조향 + 느린 균형 노젓기
      const inside = clamp01(l.side * turn * 1.25);
      const scull = Math.sin(s0 + (l.side > 0 ? 0 : Math.PI)) * 0.16 * thrust;
      // 개헤엄 — 앞으로 뻗었다가(pc +) 아래 · 뒤로 당긴다(ps 가 내려갈 때). 끝마디가 늦게 따라와 판이 물을 민다
      const pu = s0 + (l.side > 0 ? 0 : Math.PI), ps = Math.sin(pu), pc = Math.cos(pu), ps2 = Math.sin(pu - 0.5), pc2 = Math.cos(pu - 0.5);
      const a1 = -0.45 + 0.10 * scull - 0.18 * inside + slow * (-0.22 + 0.14 * pc);
      const b1 = -1.05 + 0.20 * scull + 0.55 * inside + slow * (0.5 + 0.3 * ps);
      const a2 = -0.38 + 0.14 * scull - 0.22 * inside + slow * (-0.42 + 0.26 * pc);
      const b2 = -1.25 + 0.26 * scull + 0.72 * inside + slow * (0.7 + 0.5 * ps);
      const a3 = -0.32 + 0.18 * scull - 0.24 * inside + slow * (-0.62 + 0.34 * pc2);
      const b3 = -1.32 + 0.30 * scull + 0.85 * inside + slow * (0.85 + 0.62 * ps2);
      dirOf(a1, b1, l.side, s1);
      dirOf(a2, b2, l.side, s2);
      dirOf(a3, b3, l.side, s3);
      faceOf(s3, 0.18 * scull + slow * 0.45 * pc2, l.side, n3);
      g1.copy(basis(s1, n3, qa)).multiply(l.f1);
      g2.copy(basis(s2, n3, qa)).multiply(l.f2);
      g3.copy(basis(s3, n3, qa)).multiply(l.r3);

      if (gl > 0.001) {
        const uu = mod1(walk - l.at);
        const wristY = G + 0.036, i = l.side > 0 ? 0 : 1, cz = l.home.z * 1.04, L = 0.985 * (l.l1 + l.l2), dz = Math.max(Math.abs(cz - J.z), 0.05);
        const R = Math.sqrt(Math.max(0.004, L * L - (J.y - wristY) ** 2 - dz * dz));
        armR[i] += (R - armR[i]) * (dt > 0 ? ex(0.5) : 1);
        const f = FP[i];
        f.step(uu, WALRUS_DUTY, dt, v2, om, 2 * vel * half2, Math.min(l.home.x + 0.03, J.x + armR[i] - A), cz, half2, J.x - R, J.x + R);
        const lift = 0.072 * f.up, tw = f.up;
        const gx = lerp(l.home.x + 0.02 * sit + 0.04 * nap, f.x, move);
        const gz = lerp(l.home.z * lerp(1.12, 1.0, sit), f.z, move);
        t.set(gx, wristY + lift * move, gz).sub(J).applyQuaternion(pi);
        pole.set(-0.75, 0.12, l.side * 0.55).applyQuaternion(pi);
        twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        const spread = lerp(lerp(1.02, 0.65, sit), 0.52, move);
        s3.set(-Math.sin(spread), -0.14 * tw * move, l.side * Math.cos(spread)).applyQuaternion(pi);
        n3.set(0, 1, 0).applyQuaternion(pi);
        q1.copy(basis(d1, nn, qa)).multiply(l.r1);
        q2.copy(basis(d2, nn, qa)).multiply(l.r2);
        q3.copy(basis(s3, n3, qa)).multiply(l.r3);
        g1.slerp(q1, gl);
        g2.slerp(q2, gl);
        g3.slerp(q3, gl);
      }
      l.b[0].quaternion.copy(g1);
      l.b[1].quaternion.copy(qa.copy(g1).invert()).multiply(g2);
      l.b[2].quaternion.copy(qa.copy(g2).invert()).multiply(g3);
      l.b[3].quaternion.setFromAxisAngle(Yv, l.side * 0.14 * sw * scull);
    }

    /* ── 뒷지느러미 3관절: 물속 좌우 교대 추진(바다코끼리 핵심) / 육지 앞으로 돌려 사족 보행 ── */
    const hp = Q[7], hi = q4.copy(hp).invert();
    for (const l of hind) {
      J.copy(l.j).applyQuaternion(hp).add(P[7]);
      // 물속: 양 뒷지느러미가 골반 좌우 파동에 맞춰 함께 좌우로 크게 스윙하되, 미는 쪽(파워)은 넓게 펴고 끌려가는 쪽(회수)은 오므려 서로 겹치지 않는다
      const strokePh = s0 - 2.2;
      const kick = Math.sin(strokePh) * 0.34 * thrust;
      const lagKick = Math.sin(strokePh - 0.65) * 0.44 * thrust;
      const power = clamp01(l.side * Math.cos(strokePh));
      const fanOut = 0.24 + 0.10 * power + 0.18 * clamp01(Math.abs(turn));
      s1.set(-1, -0.04, l.side * fanOut + kick * 0.55 + turn * 0.25).normalize();
      s2.set(-1, 0.02, l.side * (fanOut * 0.85) + lagKick + turn * 0.35).normalize();
      // 추진하는 쪽 발바닥을 수직으로 세워 물을 밀고, 회수하는 쪽은 날을 눕혀 저항 최소화
      n3.set(0, 0.22 + 0.36 * (power - 0.5) * thrust, -l.side).normalize();
      g1.copy(basis(s1, n3, q1)).multiply(l.r1);
      g2.copy(basis(s2, n3, q2)).multiply(l.r2);
      l.b[0].position.copy(l.j);

      if (gl > 0.001) {
        const f = HP[l.side > 0 ? 0 : 1];
        f.step(mod1(2 * walk - l.at), WALRUS_DUTY, dt, v2, om, vel * half2, l.home.x, l.side * Math.min(Math.abs(l.home.z), legZ[l.side > 0 ? 0 : 1]), half2 / 2);
        const fx = f.x - l.home.x, lift = 0.056 * f.up;
        const fwd = Math.max(sit, move);
        const hw = J.y - (G + 0.032 + lift * move), hy = Math.min(l.l1 * 0.95, hw);
        const hx = clampN(l.home.x + (fx + 0.005) * move - 0.05 * (1 - fwd) - J.x, -1, 1);
        const room = Math.sqrt(Math.max(1e-4, l.l1 * l.l1 - hy * hy));
        const dx = clampN(hx, -0.98 * room, 0.98 * room);
        t.set(dx, -hy, l.side * Math.sqrt(Math.max(1e-5, room * room - dx * dx)));
        { const j = l.side > 0 ? 0 : 1, w = l.side * (J.z + t.z) + 0.03; legZ[j] = legZ[j] > 5 ? w : legZ[j] + (w - legZ[j]) * (dt > 0 ? ex(0.6) : 1); } // 엉덩이에서 옆으로 닿는 폭 — 이보다 넓게 딛으면 몸이 흔들릴 때 발이 옆으로 끌린다
        d1.copy(t).applyQuaternion(hi);
        slide.set(clampN(hx - dx, -0.075, 0.075), -clampN(hw - hy, 0, 0.09), clampN(lerp(l.home.z, f.z, move) - J.z - t.z, -0.12, 0.12))
          .applyQuaternion(hi).multiplyScalar(move * gl);
        l.b[0].position.copy(l.j).add(slide);
        const ang = lerp(2.55, lerp(1.02, 0.76, move), fwd);
        s2.set(Math.cos(ang), 0.1 * (lift / 0.056) * move, l.side * Math.sin(ang)).normalize().applyQuaternion(hi);
        n3.set(0, 1, 0).applyQuaternion(hi);
        q1.copy(basis(d1, n3, qa)).multiply(l.r1);
        q2.copy(basis(s2, n3, qa)).multiply(l.r2);
        g1.slerp(q1, gl);
        g2.slerp(q2, gl);
      }
      l.b[0].quaternion.copy(g1);
      l.b[1].quaternion.copy(qa.copy(g1).invert()).multiply(g2);
      l.b[2].quaternion.setFromAxisAngle(Yv, sw * Math.sin(strokePh - 1.2) * 0.32 * thrust);
    }
  };
}

/** 펭귄 다섯(갈라파고스 · 황제 · 젠투 · 턱끈 · 아델리)의 움직임(2026-12-04 — 남극 넷은 같은 날 밤에 같은 관절 몸으로 새로 지었다). 예전엔 다리 관절이 하나라 서면 발이 매달린 채 미끄러졌고, 물속에선 몸 가운데를 축으로 날개만 까딱였다.
 *   · 헤엄 — 물속에서 난다: 날개를 내려칠 때도 올려칠 때도 앞날을 비틀어 물을 밀고, 안쪽 마디가 먼저 · 끝이 늦게 간다. 몇 번 치고 날개를 뒤로 젖혀 미끄러진다. 몸은 내려칠 때 살짝 떠오른다. 발과 꼬리는 뒤로 모아 방향타로 쓴다.
 *   · 서기 — 몸을 세우고 목을 접어 부리를 앞으로 든다. 둘러보고, 가끔 날개를 벌려 몸을 식힌다(갈라파고스 펭귄은 더위에 날개로 발에 그늘을 만든다).
 *   · 걷기 — 딛은 발은 땅에 붙어 있고(legmotion 의 Walker) 몸이 딛은 발 쪽으로 실리며 뒤뚱거린다. 날개는 벌려 균형을 잡는다.
 *   · 떠서 쉬기 — 모래사장이 없는 수조에선 수면에 엎드려 떠서 고개를 들고 둘러보며 발로 물을 젓는다(course.belly, 습성 raft "prone"). 예전엔 물속 바닥에 서 있었다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/penguin-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace, twoBone } from "./rigpose.ts";
import { type Leg, LEG_DUTY, Walker } from "./legmotion.ts";

const SPINE = ["spine_0", "neck_1", "neck_2", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5"] as const;
export const isPenguinRig = (inner: T.Object3D) => hasBones(inner, ["neck_2", "hand_L", "thigh_L", "sole_R"]);
/** 길이 주는 몸 두께(habits restThick 1) — 발바닥이 놓일 높이(몸길이) */
export const PENGUIN_HEIGHT = 0.12;
/** 짓는 자세에서 날개 앞날 · 발등이 보는 쪽(왼쪽) — 빌더의 wf · ff 틀과 같다 */
const WING_EDGE = new T.Vector3(0.78, -0.1, 0.58), FOOT_TOP = new T.Vector3(0.69, -0.72, 0);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
type Wing = { b: T.Object3D[]; side: 1 | -1; r: T.Quaternion[] };
type Foot = { b: T.Object3D[]; side: 1 | -1; hip: T.Vector3; l1: number; l2: number; r1: T.Quaternion; r2: T.Quaternion; r3: T.Quaternion; g: Leg; /** 발이 보는 쪽(몸 기준) — 딛은 동안은 땅에 붙어 몸이 돈 만큼 되돌아간다 */ yaw: number };

/** 뭍에서 자는 자세(2026-12-29) — 종마다 다르다(sleep.ts LAND_SLEEPS 의 글과 같은 모습). prone 은 배를 깔고 엎드리는 몫, lean 은 구부정한 만큼, head 는 머리 · 목 셋의 [돌리기, 숙이기],
 *  open 은 날개를 벌리는 몫, nod 는 꾸벅꾸벅 조는 몫(턱끈펭귄 — 4초씩 하루 만 번) */
type Doze = { prone?: number; lean?: number; yaw: number[]; pitch: number[]; open?: number; nod?: number };
const DOZES: Record<string, Doze> = {
  emperor_penguin: { yaw: [1.95, 1.05, 0.35], pitch: [-0.75, -0.25, 0] }, // 선 채로 부리를 날개 밑에
  gentoo_penguin: { prone: 1, yaw: [0.12, 0.06, 0], pitch: [-0.06, -0.12, -0.06], open: 0.25 }, // 배를 깔고 부리를 앞으로
  adelie_penguin: { prone: 1, yaw: [2.35, 1.35, 0.5], pitch: [0.05, 0.3, 0.25] }, // 엎드려 고개를 등에
  chinstrap_penguin: { yaw: [0, 0, 0], pitch: [0, 0, 0], nod: 1 }, // 선 채로 깜빡깜빡
  galapagos_penguin: { lean: 0.3, yaw: [0.25, 0.12, 0], pitch: [-0.55, -0.3, -0.1], open: 1 }, // 구부정하게 날개를 벌리고
  african_penguin: { prone: 1, yaw: [1.05, 0.55, 0.2], pitch: [-0.1, -0.5, -0.34], open: 0.55 }, // 모래에 배를 깔고 고개를 옆으로 뉘고 날개를 조금 벌려(2026-12-31)
};
export function penguinMotion(inner: T.Group, family = ""): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!, spine = SPINE.map(bone), off = spine.map((b) => b.position.clone()), N = spine.length, rest: T.Vector3[] = []; { const p = new T.Vector3(); spine.forEach((_, i) => { p.add(off[i]); rest.push(p.clone()); }); }
  const wings: Wing[] = ([["L", 1], ["R", -1]] as const).map(([s, side]) => {
    const b = [`fin_${s}`, `fin_${s}_tip`, `hand_${s}`].map(bone), d = b[1].position.clone().normalize(), n = d.clone().cross(new T.Vector3(WING_EDGE.x, WING_EDGE.y, WING_EDGE.z * side)).multiplyScalar(side), r = basis(d, n, new T.Quaternion()).invert();
    return { b, side, r: [r, r, r] };
  });
  // 발바닥 두께 — 발목에서 발바닥까지. 그물에서 잰다(짓는 자세의 발등 반대쪽으로 가장 먼 정점)
  let soleH = 0.03; inner.updateMatrixWorld(true); inner.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return; const k = o.skeleton.bones.indexOf(bone("sole_L") as T.Bone), at = rest[6].clone().add(bone("thigh_L").position).add(bone("shank_L").position).add(bone("sole_L").position), v = new T.Vector3(), up = FOOT_TOP.clone().normalize(), hs: number[] = [];
    for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { let w = 0; for (let j = 0; j < 4; j++) if (o.geometry.attributes.skinIndex.getComponent(i, j) === k) w += o.geometry.attributes.skinWeight.getComponent(i, j); if (w > 0.9) hs.push(-o.getVertexPosition(i, v).sub(at).dot(up)); }
    if (hs.length) { hs.sort((a, b) => a - b); soleH = hs[Math.floor(hs.length * 0.97)]; }
  });
  const G = -2 * PENGUIN_HEIGHT, size = (rest[3].x - rest[6].x) / 0.74;
  const feet: Foot[] = ([["L", 1, 0], ["R", -1, 0.5]] as const).map(([s, side, phase]) => {
    const b = [`thigh_${s}`, `shank_${s}`, `sole_${s}`].map(bone), hip = b[0].position.clone(), d1 = b[1].position.clone(), d2 = b[2].position.clone(), n = d1.clone().cross(d2), d3 = new T.Vector3(-0.72, -0.69, 0.1 * side), top = FOOT_TOP.clone(), home = new T.Vector3(0.0, G, side * Math.abs(hip.z) * 0.98);
    return { b, side, hip, l1: d1.length(), l2: d2.length(), r1: basis(d1, n, new T.Quaternion()).invert(), r2: basis(d2, n, new T.Quaternion()).invert(), r3: basis(d3, top, new T.Quaternion()).invert(), g: { home, at: home.clone(), from: home.clone(), phase, swing: false } as unknown as Leg, yaw: -0.16 * side };
  });
  const hips = feet[0].hip.clone().setZ(0), W = new Walker(feet.map((f) => f.g), G, 0.075 * size, 0.24 * size), legLen = feet[0].l1 + feet[0].l2, stand = legLen * 0.84 + soleH;
  // 엎드렸을 때 배가 모래에 닿는 높이 — 몸통 마디(3 ~ 5) 아래로 그물이 얼마나 내려오나
  let paunch = 0.12; { const v = new T.Vector3(); inner.updateMatrixWorld(true); inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const idx = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone)), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { const own = idx.indexOf(si.getX(i)); if (own < 3 || own > 5 || sw.getX(i) < 0.5) continue; o.getVertexPosition(i, v); paunch = Math.max(paunch, rest[own].y - v.y); } }); }
  const DZ = DOZES[family] ?? DOZES.emperor_penguin; let zS = 0;
  const Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), qa = new T.Quaternion(), qb = new T.Quaternion(), g1 = new T.Quaternion(), g2 = new T.Quaternion(), g3 = new T.Quaternion(), w1 = new T.Quaternion(), w2q = new T.Quaternion(), w3 = new T.Quaternion(), pi = new T.Quaternion(), wq = new T.Quaternion();
  const J = new T.Vector3(), t = new T.Vector3(), d1 = new T.Vector3(), d2 = new T.Vector3(), d3 = new T.Vector3(), nn = new T.Vector3(), pole = new T.Vector3(), n3 = new T.Vector3(), c = new T.Vector3(), fwd = new T.Vector3(), s = [new T.Vector3(), new T.Vector3(), new T.Vector3()], lead = new T.Vector3();
  const pace = new Pace(), ph = (inner.id % 97) * 0.43; let up = -1, raft = 0, flap = (inner.id % 11) / 11, power = 1, last = NaN, move = 0, roll = 0;
  /** 날개 방향 — 올림 φ(위 +) · 앞뒤 ψ(앞 +, −1.57 이면 꼬리 쪽) */
  const dirOf = (phi: number, psi: number, side: number, o: T.Vector3) => o.set(Math.sin(psi) * Math.cos(phi), Math.sin(phi), side * Math.cos(psi) * Math.cos(phi));

  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { upright?: number; belly?: number }; pace.step(inner, time, p, 0.16); const { dt, vel } = pace, clk = pace.clock + ph, turn = clampN(pace.turn, -1.1, 1.1);
    const want = clamp01(p.upright ?? 0); if (up < 0) up = want; up += (want - up) * pace.ex(0.4); const u = up < 0.002 ? 0 : ease(0, 1, up), sw = 1 - u; raft += (clamp01(p.belly ?? 0) - raft) * pace.ex(0.5); const rf = raft * sw;
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), dy = head - last, om = dt > 0 && !Number.isNaN(last) ? clampN(Math.atan2(Math.sin(dy), Math.cos(dy)) / dt, -4, 4) : 0; last = head;
    const V = vel * 2; W.step(dt, V, 0, om, 0); for (const l of feet) l.yaw = l.g.swing ? l.yaw + (-0.16 * l.side - l.yaw) * pace.ex(0.07) : clampN(l.yaw - om * dt, -0.9, 0.9); const go = ease(0.02, 0.1, V + Math.abs(om) * 0.12); move += (go - move) * pace.ex(0.25); const gw = u * move, still = u * (1 - move), breath = Math.sin(clk * 1.1), wk = (W.walk - LEG_DUTY / 2) * Math.PI * 2; // 왼발을 딛은 가운데가 0

    /* ── 날갯짓 ── 힘차게 몇 번 치고 미끄러진다 */
    const amp = clampN((p.amp ?? 1) * 1.1, 0.35, 1); const cyc = mod1((clk + 0.4 * Math.sin(clk * 0.7)) / 3.6), beatOn = cyc < 0.62 || vel > 0.75 ? 1 : 0; power += (beatOn - power) * pace.ex(0.16);
    flap = mod1(flap + dt * sw * lerp(0.5, 1.35 + 1.15 * clamp01(vel), power)); const w2 = flap * Math.PI * 2, A = sw * amp * power * (1 - rf), heave = Math.cos(w2); // φ = sin → 내려치는 빠르기가 가장 클 때 cos = −1
    if (dt > 0) roll = vel > 0.5 && sw > 0.9 && mod1(clk / 23) < 0.08 ? roll + dt / 1.7 : roll > 0 && roll < 1 ? roll + dt / 1.7 : 0; if (roll >= 1) roll = 1; const spin = ease(0, 1, roll) * Math.PI * 2 * (inner.id & 1 ? 1 : -1) * (sw > 0.5 ? 1 : 0);

    /* ── 척추 ── */
    zS += (clamp01(p.sleep ?? 0) - zS) * pace.ex(0.6); const zz = zS * still, prone = zz * (DZ.prone ?? 0), nd = mod1(clk / 4), nod = zz * (DZ.nod ?? 0) * ease(0.05, 0.7, nd) * (1 - ease(0.84, 0.95, nd));
    const TH = lerp(1.5 - 0.09 * move - zz * (DZ.lean ?? 0), 0.04, prone), look = Math.max(still, rf) * (1 - zz) * (0.75 * Math.sin(clk * 0.41) * ease(-0.4, 0.5, Math.sin(clk * 0.23 + 1)) + 0.12 * Math.sin(clk * 1.07)), bow = still * (1 - zz) * ease(0.88, 0.97, Math.sin(clk * 0.31 + 2.1)), cool = lerp(still * ease(0.35, 0.7, Math.sin(clk * 0.17 + 0.6)), DZ.open ?? 0, zz);
    const along = [0, 0.34, 0.7, 1, 1, 1, 1, 1]; // 머리 · 목이 나눠 접는 몫 — 부리는 늘 앞
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), swimP = A * heave * [0.02, 0.0, -0.03, -0.05, -0.035, 0.0, 0.03, 0.1][i] + (i < 3 ? 0.05 * (1 - k) : 0) + rf * ([0.02, 0.72, 0.66, 0.16, 0.1, 0.08, 0.06, -0.1][i] + 0.025 * Math.sin(clk * 1.3 - i * 0.2)), landP = TH * along[i] + (i === 7 ? -0.95 * (1 - prone) : 0) + (i < 3 ? zz * DZ.pitch[i] - nod * [0.72, 0.42, 0.12][i] : 0) + (i > 1 && i < 6 ? 0.012 * zz * breath : 0) + (i < 3 ? -0.5 * bow * (1 - i * 0.3) + 0.07 * gw * Math.sin(wk * 2 + 0.6) * (i ? 0.5 : 1) : 0) + (i === 3 ? 0.012 * Math.sin(clk * 1.5) : 0);
      const yaw = lerp(turn * lerp(0.6, -0.42, k), 0, u) + (i < 3 ? zz * DZ.yaw[i] * (inner.id & 1 ? 1 : -1) : 0) + (i < 3 ? look * [1, 0.6, 0.28][i] : 0) + gw * 0.1 * Math.sin(wk + Math.PI / 2) * (i < 3 ? 0.2 : 1), rl = lerp(-turn * 0.6, gw * 0.15 * Math.cos(wk) * (i < 3 ? 0.35 : 1), u);
      // 땅에선 옆으로 실리는 기울기가 먼저(모델의 앞뒤 축), 헤엄에선 몸 축으로 구른다
      Q[i].setFromAxisAngle(X, u * rl).multiply(qa.setFromAxisAngle(Y, yaw)).multiply(qb.setFromAxisAngle(Z, lerp(swimP, landP, u))).multiply(qa.setFromAxisAngle(X, sw * rl));
    }
    P[0].set(0, 0, 0); for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    // 헤엄 — 가슴 · 배 가운데가 제자리. 땅 — 골반이 발 위에, 서 있는 높이에
    c.copy(rest[4]).add(rest[5]).sub(P[4]).sub(P[5]).multiplyScalar(0.5); c.y -= 0.028 * A * Math.sin(w2); c.y += rf * (0.06 + 0.014 * Math.sin(clk * 1.3)); // 날개가 내려가면 몸은 떠오른다
    if (u > 0) { t.copy(hips).applyQuaternion(Q[6]).add(P[6]); const hy = G + stand - 0.012 * gw * (0.5 + 0.5 * Math.cos(wk * 2)), tx = -0.02, tz = gw * 0.045 * size * Math.cos(wk); c.x = lerp(c.x, tx - t.x, u); c.y = lerp(c.y, lerp(hy - t.y, G + paunch * 0.94 - P[4].y, prone), u); if (prone > 0) c.x = lerp(c.x, -P[4].x, prone); c.z = lerp(c.z, tz - t.z, u); }
    for (let i = 0; i < N; i++) P[i].add(c);
    if (spin) { qa.setFromAxisAngle(X, spin); for (let i = 0; i < N; i++) { P[i].applyQuaternion(qa); Q[i].premultiply(qa); } }
    spine[0].position.copy(P[0]); spine[0].quaternion.copy(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(qa.copy(Q[i - 1]).invert()).multiply(Q[i]);

    /* ── 날개 ── 어깨 틀에서 */
    for (const l of wings) {
      const inside = clamp01(l.side * turn) * sw, glide = 1 - power * 0.9, q3 = [g1, g2, g3];
      for (let i = 0; i < 3; i++) {
        const lag = w2 - i * 0.42, ap = [0.62, 0.8, 0.92][i], swimPhi = A * ap * Math.sin(lag) - 0.06 - 0.12 * glide + rf * (0.1 + 0.05 * Math.sin(clk * 0.8 + l.side)), swimPsi = -0.3 - 0.1 * i - 0.34 * glide * (0.6 + 0.4 * i) + A * 0.16 * Math.cos(lag) - 0.25 * inside, feather = -A * [0.25, 0.42, 0.55][i] * Math.cos(lag) - 0.05;
        // 땅 — 몸 옆에 늘어뜨린다(몸 틀에서 꼬리 쪽). 걸을 땐 벌리고, 더우면 활짝
        const open = lerp(0.3, 0.62, move) + 0.62 * cool + gw * 0.16 * l.side * Math.sin(wk), landPsi = -1.57 + open * (i ? 0.9 : 1), landPhi = -0.06 - 0.1 * (1 - cool) + 0.03 * Math.sin(clk * 0.9 + l.side) + cool * 0.1;
        dirOf(lerp(swimPhi, landPhi, u), lerp(swimPsi, landPsi, u), l.side, s[i]);
        // 앞날 쪽을 정하고 면의 법선을 — 물속은 비틀기(feather), 땅에선 앞날이 배 쪽을 본다
        lead.set(Math.cos(feather), Math.sin(feather), 0); if (u > 0) { t.set(0.15, -1, l.side * 0.25).normalize(); lead.lerp(t, u).normalize(); } nn.crossVectors(s[i], lead).multiplyScalar(l.side); q3[i].copy(basis(s[i], nn, qa)).multiply(l.r[i]);
      }
      l.b[0].quaternion.copy(g1); l.b[1].quaternion.copy(qa.copy(g1).invert()).multiply(g2); l.b[2].quaternion.copy(qa.copy(g2).invert()).multiply(g3);
    }

    /* ── 다리 ── */
    const par = Q[6]; pi.copy(par).invert();
    for (const l of feet) {
      // 물속 — 뒤로 뻗어 꼬리 옆에 붙인다. 돌 땐 안쪽 발을 벌린다
      const rud = clamp01(l.side * turn) * 0.5, kick = 0.08 * A * Math.sin(w2 - 1.2), pad = Math.sin(clk * 4.2 + (l.side > 0 ? 0 : Math.PI)) * (0.5 + 0.5 * Math.sin(clk * 0.37));
      d1.set(-0.74, -0.5, l.side * 0.05); d2.set(-1, 0.16 + kick, l.side * (0.02 + rud * 0.5)); d3.set(-1, 0.04 + kick * 1.6, l.side * (0.06 + rud)); n3.set(0.04, -1, 0);
      if (rf > 0.001) { d2.lerp(t.set(-0.55 + 0.3 * pad, -0.8, l.side * 0.08), rf); d3.lerp(t.set(-0.5 + 0.5 * pad, -0.75, l.side * 0.12), rf); n3.lerp(t.set(0.75, -0.5 + 0.5 * pad, 0), rf); } nn.crossVectors(d1, d2); // 떠서 쉴 땐 발을 번갈아 젓는다
      g1.copy(basis(d1, nn, qa)).multiply(l.r1); g2.copy(basis(d2, nn, qa)).multiply(l.r2); g3.copy(basis(d3, n3, qa)).multiply(l.r3);
      if (u > 0.001) {
        J.copy(l.hip).applyQuaternion(par).add(P[6]); const high = l.g.at.y - G, droop = Math.min(0.5, 0.35 * high / (0.23 * size)) * u; // 발끝은 든 높이 안에서만 늘어진다(모래를 안 판다)
        // 발목 — 발바닥이 땅에 닿는 높이. 든 발은 발끝을 늘어뜨린다. 발은 조금 바깥을 본다
        t.set(l.g.at.x - 0.05 * size, G + soleH + high, l.g.at.z).sub(J).applyQuaternion(pi); pole.set(1, 0.1, l.side * 0.25).applyQuaternion(pi); twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        d3.set(Math.cos(droop) * Math.cos(l.yaw), -Math.sin(droop), -Math.sin(l.yaw)); n3.set(Math.sin(droop), Math.cos(droop), 0); d3.applyQuaternion(pi); n3.applyQuaternion(pi);
        w1.copy(basis(d1, nn, qa)).multiply(l.r1); w2q.copy(basis(d2, nn, qa)).multiply(l.r2); w3.copy(basis(d3, n3, qa)).multiply(l.r3); { const w = u * (1 - prone); g1.slerp(w1, w); g2.slerp(w2q, w); g3.slerp(w3, w); } // 엎드리면 발을 뒤로 뻗는다
      }
      l.b[0].quaternion.copy(g1); l.b[1].quaternion.copy(qa.copy(g1).invert()).multiply(g2); l.b[2].quaternion.copy(qa.copy(g2).invert()).multiply(g3);
    }
  };
}

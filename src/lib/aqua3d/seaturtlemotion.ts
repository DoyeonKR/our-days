/** 갈라파고스 바다거북 셋의 움직임(2026-12-04) — 실제 바다거북은 앞지느러미로 난다:
 *   · 내려치기 — 앞날을 숙인 채 위 · 앞에서 아래 · 뒤로 크게 쓸어내린다(이때 나아간다). 어깨가 먼저, 팔꿈치 · 손목 · 끝이 차례로 늦게 따라온다.
 *   · 올리기 — 앞날을 들어 비스듬히, 조금 접어서 되돌린다. 내려칠 때 몸이 들리고 올릴 때 가라앉는다.
 *   · 몇 번 치고 날개를 편 채 미끄러진다. 도는 쪽으로 몸을 기울이고 안쪽 지느러미를 덜 젓는다. 뒷발은 방향타 — 벌려서 튼다.
 *   · 숨 쉬러 오르면 목을 빼 들고, 바닥에서 쉴 땐 배를 모래에 대고 앞지느러미를 등딱지 옆으로 접는다. 등딱지는 휘지 않는다.
 *  종마다: 장수거북은 긴 지느러미를 느리고 크게, 대모거북은 좁은 지느러미를 잦게. 뼈 이름은 design/aqua3d-review/galapagos/sculpt/turtles-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

type Style = { /** 박자(초당) 바닥 · 빠르기에 따라 */ f0: number; f1: number; amp: number; glide: number };
const STYLE: Readonly<Record<string, Style>> = { leatherback_turtle: { f0: 0.26, f1: 0.55, amp: 1.1, glide: 0.3 }, loggerhead_turtle: { f0: 0.3, f1: 0.7, amp: 1, glide: 0.4 }, hawksbill_turtle: { f0: 0.34, f1: 0.8, amp: 0.96, glide: 0.45 } };
export const isTurtleRig = (inner: T.Object3D) => hasBones(inner, ["neck_1", "blade_L", "toe_L"]) && !inner.getObjectByName("ankle_L");
/** 한 바퀴 — u, 올림(rad, + 위), 앞뒤(rad, + 앞), 비틀기(앞날 들기). 0 ~ 0.42 내려치기 · 0.42 ~ 0.52 거두기 · 0.52 ~ 1 올리기 */
const STROKE: readonly (readonly [number, number, number, number])[] = [
  [0, 0.92, 0.02, 0.05], [0.09, 0.66, 0.1, -0.42], [0.2, 0.1, 0, -0.62], [0.31, -0.46, -0.28, -0.6], [0.41, -0.8, -0.58, -0.3], [0.5, -0.82, -0.72, 0.12], [0.62, -0.46, -0.6, 0.48], [0.76, 0.14, -0.36, 0.52], [0.89, 0.68, -0.1, 0.34],
];
function stroke(u: number, c: 1 | 2 | 3) {
  const n = STROKE.length; let i = 0; while (i < n - 1 && u >= STROKE[i + 1][0]) i++;
  const at = (k: number) => STROKE[((k % n) + n) % n], tOf = (k: number) => at(k)[0] + Math.floor(k / n), t1 = tOf(i), h = tOf(i + 1) - t1, t = (u - t1) / h, p1 = at(i)[c], p2 = at(i + 1)[c];
  const m1 = ((p2 - at(i - 1)[c]) / (tOf(i + 1) - tOf(i - 1))) * h, m2 = ((at(i + 2)[c] - p1) / (tOf(i + 2) - t1)) * h, tt = t * t, ttt = tt * t;
  return (2 * ttt - 3 * tt + 1) * p1 + (ttt - 2 * tt + t) * m1 + (-2 * ttt + 3 * tt) * p2 + (ttt - tt) * m2;
}
const SPINE = ["spine_0", "neck_1", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5"] as const;
/** 짓는 자세의 앞날 방향(왼쪽) — 빌더의 blade · hbF 틀과 같다 */
const FORE_EDGE = new T.Vector3(0.95, 0.05, 0.42), HIND_EDGE = new T.Vector3(0.6, 0.04, 0.78);
type Limb = { b: T.Object3D[]; side: 1 | -1; r: T.Quaternion[]; rest: T.Vector3[] };

/** 자는 동안 앞지느러미 네 마디의 자리(위아래 · 뒤로) — 매부리는 배 밑으로 접고, 붉은바다거북은 등딱지 위에 얹고, 장수거북은 물에 늘어뜨린다(sleep.ts) */
const TUCK: Readonly<Record<string, readonly [readonly number[], readonly number[], number]>> = {
  hawksbill_turtle: [[-0.3, -0.32, -0.26, -0.2], [-0.35, -1.25, -1.62, -1.75], -0.3],
  loggerhead_turtle: [[0.12, 0.42, 0.52, 0.42], [-0.35, -1.3, -1.75, -1.95], -0.22],
  leatherback_turtle: [[-0.45, -0.62, -0.72, -0.76], [-0.15, -0.55, -0.8, -0.95], -0.16],
};
export function turtleMotion(inner: T.Group, family: string): (time: number, effort: number, pose?: SwimPose) => void {
  const st = STYLE[family] ?? STYLE.loggerhead_turtle, bone = (n: string) => inner.getObjectByName(n)!, spine = SPINE.map(bone), off = spine.map((b) => b.position.clone()), N = SPINE.length;
  const rest: T.Vector3[] = []; { const p = new T.Vector3(); off.forEach((o) => { p.add(o); rest.push(p.clone()); }); }
  const limb = (names: string[], par: T.Vector3, tip: T.Vector3, edge: T.Vector3, side: 1 | -1): Limb => {
    const b = names.map(bone), J: T.Vector3[] = []; let q = par.clone(); for (const x of b) { q = q.clone().add(x.position); J.push(q); } J.push(tip); const e = new T.Vector3(edge.x, edge.y, edge.z * side), dirs = b.map((_, i) => J[i + 1].clone().sub(J[i]).normalize());
    return { b, side, rest: dirs, r: dirs.map((d) => basis(d, d.clone().cross(e).multiplyScalar(side), new T.Quaternion()).invert()) };
  };
  // 끝 마디의 방향 — 끝 뼈에 묶인 가장 먼 정점 쪽(관절이 끝에 없다)
  const far = (name: string, from: T.Vector3) => { const out = new T.Vector3().copy(from); let best = 0; inner.updateMatrixWorld(true); inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const k = o.skeleton.bones.findIndex((b) => b.name === name), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, v = new T.Vector3(); for (let i = 0; i < si.count; i++) for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === k && sw.getComponent(i, c) > 0.6) { o.getVertexPosition(i, v); const d = v.distanceToSquared(from); if (d > best) { best = d; out.copy(v); } } }); return out; };
  const jointAt = (par: T.Vector3, names: string[]) => names.reduce((p, n) => p.add(bone(n).position), par.clone());
  const fore = ([["L", 1], ["R", -1]] as const).map(([s, side]) => limb([`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`], rest[2], far(`blade_${s}`, jointAt(rest[2], [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`])), FORE_EDGE, side));
  const hind = ([["L", 1], ["R", -1]] as const).map(([s, side]) => limb([`leg_${s}`, `toe_${s}`], rest[5], far(`toe_${s}`, jointAt(rest[5], [`leg_${s}`, `toe_${s}`])), HIND_EDGE, side));
  // 배까지의 두께 — 등딱지(spine_2)에 묶인 가장 낮은 정점
  let belly = 0.11; { let lo = 0; inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const k = o.skeleton.bones.findIndex((b) => b.name === "spine_2"), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, v = new T.Vector3(); for (let i = 0; i < si.count; i++) for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === k && sw.getComponent(i, c) > 0.8) { o.getVertexPosition(i, v); lo = Math.min(lo, v.y); } }); if (lo < 0) belly = -lo; }
  const Xv = new T.Vector3(1, 0, 0), Yv = new T.Vector3(0, 1, 0), Zv = new T.Vector3(0, 0, 1), Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), qs = new T.Quaternion(), qa = new T.Quaternion(), qb = new T.Quaternion(), g0 = new T.Quaternion(), g1 = new T.Quaternion(), d = new T.Vector3(), nn = new T.Vector3(), c = new T.Vector3(), mid = rest[3].clone();
  const pace = new Pace(), ph = (inner.id % 97) * 0.37; let beat = (inner.id % 13) / 13, ground = -1, glide = 0, air = 0, feed = 0;
  const dirOf = (phi: number, psi: number, side: number) => d.set(Math.sin(psi) * Math.cos(phi), Math.sin(phi), side * Math.cos(psi) * Math.cos(phi));
  const faceOf = (f: number, side: number) => { nn.set(Math.cos(f), Math.sin(f), 0); return nn.crossVectors(d, nn).multiplyScalar(side); };

  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { nose?: number }; pace.step(inner, time, p, 0.3); const { dt, vel } = pace, ex = (tau: number) => pace.ex(tau), clk = pace.clock + ph, turn = clampN(pace.turn, -1.1, 1.1);
    const g = clamp01(p.ground ?? 0); if (ground < 0) ground = g; ground += (g - ground) * ex(0.6); air += (clamp01(p.hover ?? 0) * (1 - g) - air) * ex(0.8); feed += (clamp01(p.feed ?? 0) - feed) * ex(0.6);
    // 몇 번 치고 미끄러지기 — 빠를수록 덜 쉰다
    const cyc = mod1(clk / 11), want = cyc > 1 - st.glide * (1.2 - clamp01(vel * 2)) && feed < 0.2 && air < 0.3 ? 1 : 0; glide += (want - glide) * ex(0.7);
    const A = st.amp * clampN(0.55 + 1.1 * vel, 0.55, 1.05) * clampN((p.amp ?? 1) * 1.05, 0.35, 1) * (1 - 0.94 * glide) * (1 - 0.97 * ground);
    beat = mod1(beat + clampN(st.f0 + st.f1 * vel, st.f0, 1.1) * (1 - 0.5 * glide) * (1 - 0.8 * ground) * dt); const w = beat * Math.PI * 2;

    /* 등딱지 — 통째로 들리고 숙이고 기운다 */
    const lift = Math.sin(w - 0.9), pitch = 0.055 * A * Math.sin(w - 2.1) + 0.14 * air, roll = -turn * 0.5 * (1 - ground), yaw = 0.02 * A * Math.sin(w * 0.5);
    qs.setFromAxisAngle(Yv, yaw).multiply(qa.setFromAxisAngle(Zv, pitch)).multiply(qb.setFromAxisAngle(Xv, roll));
    // 머리 — 몸이 끄덕여도 머리는 덜 흔들린다. 도는 쪽을 먼저 보고, 숨 쉴 땐 들고, 쉴 땐 내려놓고 가끔 둘러본다
    const look = (0.22 + 0.2 * ground) * Math.sin(clk * 0.33) * ease(-0.2, 0.7, Math.sin(clk * 0.17 + 2)), up = 0.42 * air - 0.1 * ground + 0.12 * ground * ease(0.6, 0.95, Math.sin(clk * 0.21)) - 0.06 * feed;
    const zz = clamp01(p.sleep ?? 0), bed = TUCK[family] ?? TUCK.loggerhead_turtle, nY = turn * 0.4 + look * (1 - zz), nP = lerp(-0.62 * pitch + up, bed[2] + 0.02 * Math.sin(clk * 0.9), zz); // 자는 동안 고개를 내리고 둘러보지 않는다
    for (let i = 0; i < N; i++) {
      if (i === 0) Q[0].copy(qs).multiply(qa.setFromAxisAngle(Yv, nY)).multiply(qb.setFromAxisAngle(Zv, nP)).multiply(qa.setFromAxisAngle(Xv, -roll * 0.5));
      else if (i === 1) Q[1].copy(qs).multiply(qa.setFromAxisAngle(Yv, nY * 0.5)).multiply(qb.setFromAxisAngle(Zv, nP * 0.62)).multiply(qa.setFromAxisAngle(Xv, -roll * 0.25));
      else if (i === 6) Q[6].copy(qs).multiply(qa.setFromAxisAngle(Yv, -turn * 0.4 + 0.08 * Math.sin(w * 0.5 - 1)));
      else Q[i].copy(qs);
    }
    // 뿌리가 머리라 등딱지 가운데를 제자리에 맞춘다. 바닥에 앉으면(habits sandY — 몸길이 0.2 위) 배가 모래에 닿게 내린다
    P[0].set(0, 0, 0); for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    c.copy(mid).sub(P[3]); c.y += 0.036 * A * lift - ground * lerp(0.4 - belly - 0.006, 0.17, clamp01(p.nose ?? 0)); spine[0].position.copy(P[0]).add(c); spine[0].quaternion.copy(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(Q[i - 1]).invert().multiply(Q[i]);

    /* 앞지느러미 — 마디마다 조금씩 늦게. 각은 등딱지 틀에서 */
    for (const l of fore) {
      const inside = clamp01(l.side * turn * 1.1), k = A * (1 - 0.45 * inside);
      for (let i = 0; i < 4; i++) {
        const lag = mod1(beat - [0, 0.025, 0.065, 0.12][i]), gain = [0.62, 0.82, 1, 1.12][i], restPsi = [0.36, -0.1, -0.42, -0.5][i];
        // 활공 · 쉼 — 살짝 처진 날개를 펴고, 바닥에선 등딱지 옆 뒤로 접는다
        let phi = stroke(lag, 1) * gain * k + (1 - clamp01(k)) * [-0.06, -0.04, 0.02, 0.1][i] * (1 + glide), psi = restPsi + stroke(lag, 2) * [0.35, 0.8, 1, 1][i] * k - (1 - clamp01(k)) * 0.12 - 0.35 * inside * (i > 0 ? 1 : 0), f = stroke(lag, 3) * [0.3, 0.65, 1, 1.1][i] * k + 0.12 * inside;
        if (ground > 0.001) { phi = lerp(phi, [-0.22, -0.2, -0.06, -0.02][i], ground); psi = lerp(psi, [0.1, -0.7, -1.08, -1.2][i], ground); f = lerp(f, 0, ground); }
        if (zz > 0.001) { phi = lerp(phi, bed[0][i], zz); psi = lerp(psi, bed[1][i], zz); f = lerp(f, 0, zz); }
        dirOf(phi, psi, l.side); faceOf(f, l.side); basis(d, nn, g1).multiply(l.r[i]); // 등딱지 틀에서의 온 자세
        l.b[i].quaternion.copy(i ? qa.copy(g0).invert() : qa.identity()).multiply(g1); g0.copy(g1);
      }
    }
    /* 뒷발 — 노처럼 뒤로 두고 방향타로. 느릴 땐 번갈아 조금 젓는다 */
    for (const l of hind) {
      const kick = (1 - ground) * (0.1 + 0.14 * air) * Math.sin(w * 0.5 + (l.side > 0 ? 0 : Math.PI)), rud = l.side * turn;
      for (let i = 0; i < 2; i++) {
        const r = l.rest[i], phi = Math.asin(clampN(r.y, -1, 1)) + kick * (i ? 1.3 : 0.7) - 0.22 * clamp01(rud) - 0.06 * ground, psi = Math.atan2(r.x, Math.abs(r.z)) + 0.3 * clamp01(rud) - 0.2 * clamp01(-rud) - 0.12 * (1 - ground) * clamp01(vel * 2) ;
        dirOf(phi, psi, l.side); faceOf(0.5 * kick + 0.45 * rud * (1 - ground), l.side); basis(d, nn, g1).multiply(l.r[i]); l.b[i].quaternion.copy(i ? qa.copy(g0).invert() : qa.identity()).multiply(g1); g0.copy(g1);
      }
    }
  };
}

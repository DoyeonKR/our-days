/** 갈라파고스 게 · 가재의 걸음(2026-12-04) — 예전엔 물고기처럼 몸을 흔들며 바닥을 미끄러졌다.
 *  다리마다 '발이 놓인 자리'를 기억한다. 딛은 발은 몸이 나아가고 도는 만큼 정확히 뒤로 밀려 땅에 붙어 있고(미끄러지지 않는다), 자기 차례가 되면 들어서 갈 자리로 옮긴다. 다리는 두 뼈 IK 로 맞춘다.
 *   · 게 — 옆으로 걷는다: 가는 쪽이 몸 옆이 되게 몸을 돌려 세우고(길이 반대로 꺾이면 돌지 않고 그대로 반대로 걷는다), 왼1 · 오2 · 왼3 · 오4 와 나머지가 번갈아 든다. 멈추면 집게를 번갈아 바닥에서 입으로 가져간다. 눈자루를 세웠다 눕힌다.
 *   · 가재 — 앞으로 걷는다: 다리 다섯 쌍이 뒤에서 앞으로 물결처럼 들리고 좌우가 엇갈린다. 더듬이 채찍이 마디마다 늦게 흔들리고 배마디 · 부채꼬리가 숨 쉬듯 움직인다. 놀라 튈 땐 배를 말아 친다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/crustaceans-build.mjs */
import * as T from "three";
import { bodyMeasure, type SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace, twoBone } from "./rigpose.ts";

export type Leg = { b: [T.Object3D, T.Object3D, T.Object3D]; side: 1 | -1; hip: T.Vector3; l1: number; l2: number; l3: number; r1: T.Quaternion; r2: T.Quaternion; r3: T.Quaternion; home: T.Vector3; /** 지금 발 자리(몸 틀) */ at: T.Vector3; from: T.Vector3; phase: number; swing: boolean; /** 발목에서 발끝까지 */ toe: T.Vector3 };
export const isCrabRig = (inner: T.Object3D) => hasBones(inner, ["hip_L3", "palm_L", "pinch_L"]) && !hasBones(inner, ["abd_6"]);
export const isLobsterRig = (inner: T.Object3D) => hasBones(inner, ["hip_L4", "abd_6", "whip_L3"]);
/** 딛고 있는 몫 */
export const LEG_DUTY = 0.58;

export function legsOf(inner: T.Object3D, n: number, far: (name: string, from: T.Vector3) => T.Vector3, crab = n === 4): Leg[] {
  const root = inner.getObjectByName("spine_0")!.position.clone(), out: Leg[] = [];
  for (let i = 1; i <= n; i++) for (const [s, side] of [["L", 1], ["R", -1]] as const) {
    const b = ["hip", "knee", "foot"].map((k) => inner.getObjectByName(`${k}_${s}${i}`)!) as Leg["b"], hip = b[0].position.clone(), K = hip.clone().add(b[1].position), A = K.clone().add(b[2].position), F = far(b[2].name, A.clone().add(root)).sub(root), d1 = K.clone().sub(hip), d2 = A.clone().sub(K), d3 = F.clone().sub(A), nn = d1.clone().cross(d2);
    out.push({ b, side, hip, l1: d1.length(), l2: d2.length(), l3: d3.length(), r1: basis(d1, nn, new T.Quaternion()).invert(), r2: basis(d2, nn, new T.Quaternion()).invert(), r3: basis(d3, nn, new T.Quaternion()).invert(), home: F.clone(), at: F.clone(), from: F.clone(), phase: crab ? ((i + (side > 0 ? 0 : 1)) % 2) * 0.5 + (i - 1) * 0.035 : mod1((n - i) * 0.2 + (side > 0 ? 0 : 0.5)), swing: false, toe: d3 });
  }
  return out;
}
/** 뼈에 묶인 가장 먼 정점(발끝) — 다리 끝에는 관절이 없다 */
export const farOf = (inner: T.Object3D) => { let mesh: T.SkinnedMesh | null = null; inner.traverse((o) => { if (o instanceof T.SkinnedMesh) mesh = o; }); return (name: string, from: T.Vector3) => { const o = mesh!, k = o.skeleton.bones.findIndex((b) => b.name === name), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, v = new T.Vector3(), out = from.clone(); let best = 0; for (let i = 0; i < si.count; i++) { if (si.getX(i) !== k || sw.getX(i) < 0.6) continue; o.getVertexPosition(i, v); const d = v.distanceToSquared(from); if (d > best) { best = d; out.copy(v); } } return out; }; };

/** 몸길이 1 이 모델에서 얼마인가 — 게는 다리 폭이 더 길어 2 가 아니다 */
export const unitOf = (inner: T.Object3D, family: string) => { const box = new T.Box3(); inner.traverse((o) => { if (o instanceof T.SkinnedMesh) { const v = new T.Vector3(); for (let i = 0; i < o.geometry.attributes.position.count; i++) box.expandByPoint(o.getVertexPosition(i, v)); } }); return bodyMeasure(family, family, box.getSize(new T.Vector3())); };

/** 짓는 자리(빌더)에 견준 크기 — 저장할 때 길이 2 로 늘고 줄었다 */
export const sizeOf = (l: Leg, built: number) => (l.l1 + l.l2 + l.l3) / built;

/** 발을 옮기고 다리를 맞춘다. body: 몸 자세(모델 틀), vx · vz: 몸 틀에서의 빠르기(모델 단위/초), om: 도는 빠르기 */
export class Walker {
  walk = 0; private t = new T.Vector3(); private d1 = new T.Vector3(); private d2 = new T.Vector3(); private d3 = new T.Vector3(); private n = new T.Vector3(); private pole = new T.Vector3(); private q = new T.Quaternion(); private g1 = new T.Quaternion(); private g2 = new T.Quaternion(); private g3 = new T.Quaternion(); private iq = new T.Quaternion(); private J = new T.Vector3();
  private legs: Leg[]; private G: number; private lift: number; private reach: number;
  constructor(legs: Leg[], G: number, lift: number, reach: number) { this.legs = legs; this.G = G; this.lift = lift; this.reach = reach; }
  /** 한 바퀴에 나아가는 거리 = 딛는 동안 밀리는 거리 ÷ DUTY */
  step(dt: number, vx: number, vz: number, om: number, air: number) {
    const sp = Math.hypot(vx, vz) + Math.abs(om) * 0.6, stride = clampN(0.1 + 0.55 * sp, 0.1, this.reach); this.walk = mod1(this.walk + clampN(sp / stride, 0, 3.6) * dt);
    const T2 = sp > 1e-4 ? (stride / sp) * LEG_DUTY * 0.5 : 0; // 딛는 시간의 절반 — 발을 이만큼 앞에 놓으면 가운데가 제자리다
    for (const l of this.legs) {
      const u = mod1(this.walk - l.phase), sw = u >= LEG_DUTY && sp > 0.012; // 멈추면 든 발을 내려놓는다
      if (!sw) { // 땅에 붙어 있다 — 몸이 나아가고 도는 만큼 몸 틀에서 뒤로
        if (l.swing) { l.swing = false; }
        const x = l.at.x - vx * dt, z = l.at.z - vz * dt, c = Math.cos(om * dt), s = Math.sin(om * dt); l.at.x = x * c - z * s; l.at.z = x * s + z * c; l.at.y += (this.G - l.at.y) * (dt > 0 ? 1 - Math.exp(-dt / 0.04) : 0);
        // 너무 멀어졌으면(순간 이동 · 길이 갑자기 바뀜) 끌어온다
        const ex = l.at.x - l.home.x, ez = l.at.z - l.home.z, d = Math.hypot(ex, ez), m = this.reach * 0.75; if (d > m) { l.at.x = l.home.x + (ex * m) / d; l.at.z = l.home.z + (ez * m) / d; }
      } else {
        if (!l.swing) { l.swing = true; l.from.copy(l.at); }
        const k = (u - LEG_DUTY) / (1 - LEG_DUTY), e = k * k * (3 - 2 * k), tx = l.home.x + vx * T2 - om * T2 * -l.home.z, tz = l.home.z + vz * T2 - om * T2 * l.home.x; l.at.x = lerp(l.from.x, tx, e); l.at.z = lerp(l.from.z, tz, e); l.at.y = this.G + this.lift * Math.sin(Math.PI * k) ** 0.8;
      }
      void air;
    }
  }
  /** body · pos: 몸 뿌리의 자세와 자리(모델 틀 — 다리 뿌리의 부모). 발 자리는 몸통의 흔들림과 상관없이 땅에 있다(base: 걷는 방향 틀) */
  fit(body: T.Quaternion, pos: T.Vector3, base: T.Quaternion, tuck: number, sway: (l: Leg, i: number) => number, doze = 0) {
    this.iq.copy(body).invert();
    this.legs.forEach((l, i) => {
      const { t, d1, d2, d3, n, pole, q, g1, g2, g3, J } = this; J.copy(l.hip).applyQuaternion(body).add(pos);
      // 발끝이 땅에 놓이고 발톱은 비스듬히 선다 — 발목은 발끝에서 몸 쪽 위
      t.copy(l.at); if (tuck > 0) { t.x = lerp(t.x, l.hip.x - 0.35, tuck); t.z = lerp(t.z, l.hip.z * 2.1, tuck); t.y = lerp(t.y, l.hip.y - 0.1, tuck); } if (doze > 0) { t.x = lerp(t.x, l.hip.x + (t.x - l.hip.x) * 0.5, doze); t.z = lerp(t.z, l.hip.z + (t.z - l.hip.z) * 0.42, doze); } t.y += sway(l, i); /* 자는 동안(doze) 발을 몸 쪽으로 모은다 */ t.applyQuaternion(base);
      d3.copy(l.toe).applyQuaternion(base); n.copy(t).sub(J).setY(0); const h = Math.max(1e-4, Math.hypot(d3.x, d3.z)); n.normalize().multiplyScalar(h); d3.set(n.x, d3.y, n.z); // 발톱은 늘 바깥 아래로
      t.sub(d3).sub(J).applyQuaternion(this.iq); pole.set(0, 1, 0).applyQuaternion(this.iq); twoBone(t, l.l1, l.l2, pole, d1, d2, n); d3.applyQuaternion(this.iq);
      // 법선은 발톱까지 한 면 — 다리가 꼬이지 않는다
      g1.copy(basis(d1, n, q)).multiply(l.r1); g2.copy(basis(d2, n, q)).multiply(l.r2); g3.copy(basis(d3, n, q)).multiply(l.r3);
      l.b[0].quaternion.copy(g1); l.b[1].quaternion.copy(q.copy(g1).invert()).multiply(g2); l.b[2].quaternion.copy(q.copy(g2).invert()).multiply(g3);
    });
  }
}
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);

export function crabMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const unit = unitOf(inner, family), root = inner.getObjectByName("spine_0")!, p0 = root.position.clone().setX(0), legs = legsOf(inner, hasBones(inner, ["hip_L4"]) ? 4 : 3, farOf(inner), true), foot = legs.reduce((m, l) => Math.min(m, l.home.y), 0), drop = -unit * hug - foot - p0.y, k = sizeOf(legs[2], 0.83), W = new Walker(legs, foot, 0.08 * k, 0.4 * k);
  const arm = (["L", "R"] as const).map((s, k) => ({ side: k ? -1 : 1, a: inner.getObjectByName(`arm_${s}`)!, p: inner.getObjectByName(`palm_${s}`)!, f: inner.getObjectByName(`pinch_${s}`)!, e: inner.getObjectByName(`eye_${s}`)! }));
  const base = new T.Quaternion(), body = new T.Quaternion(), q = new T.Quaternion(), pos = new T.Vector3(), wq = new T.Quaternion(), fwd = new T.Vector3(), up = new T.Vector3(), pace = new Pace(), ph = (inner.id % 97) * 0.41; let yaw = NaN, last = NaN, rest = 1, wait = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.16); const { dt, vel } = pace, clk = pace.clock + ph;
    // 가는 쪽(월드 방위) — 몸은 그 옆을 보고, 지금 방향에서 가까운 쪽 옆을 고른다
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)); if (Number.isNaN(yaw)) yaw = head + (inner.id & 1 ? 1 : -1) * Math.PI * 0.5;
    const a = wrap(head + Math.PI / 2 - yaw), b = wrap(head - Math.PI / 2 - yaw), want = Math.abs(a) < Math.abs(b) ? a : b, rate = clampN(want / 0.45, -1.6, 1.6) * ease(0.01, 0.05, vel); yaw = wrap(yaw + rate * dt);
    const rel = wrap(yaw - head), om = dt > 0 && !Number.isNaN(last) ? clampN(wrap(yaw - last) / dt, -4, 4) : 0; last = yaw; base.setFromAxisAngle(Y, rel);
    // 몸 틀에서의 빠르기 — 모델의 +X 로 나아가는 만큼을 몸 틀로 돌린다
    const V = vel * unit, vx = V * Math.cos(rel), vz = V * Math.sin(rel); W.step(dt, vx, vz, om, 0);
    rest += ((V < 0.03 ? 1 : 0) - rest) * pace.ex(0.5); wait = V < 0.03 ? wait + dt : 0;
    const zz = clamp01(p.sleep ?? 0), w2 = W.walk * Math.PI * 4, go = 1 - rest, crouch = Math.max(rest * ease(0.4, 0.95, Math.sin(clk * 0.23)), 1.5 * zz); // 멈추면 가끔 납작 엎드린다
    pos.copy(p0); pos.y += drop + 0.012 * go * Math.sin(w2) - 0.05 * crouch + 0.004 * rest * Math.sin(clk * 1.6); body.copy(base).multiply(q.setFromAxisAngle(X, 0.03 * go * Math.sin(w2 * 0.5 + 0.6) + 0.05 * go * Math.sign(vz || 1))).multiply(q.setFromAxisAngle(Z, 0.05 + 0.02 * Math.sin(clk * 0.7) * rest));
    root.position.copy(pos); root.quaternion.copy(body); up.set(0, drop, 0); pos.sub(up).sub(p0); W.fit(body, pos, base, 0, (l, i) => (rest > 0.5 && i === Math.floor(mod1(clk / 13) * legs.length) ? 0.05 * Math.max(0, Math.sin(clk * 5)) * rest * (1 - zz) : 0), zz); // 가끔 다리 하나를 들썩인다
    for (const c of arm) {
      // 먹기 — 번갈아 바닥을 집어 입으로. 걷는 동안은 몸 앞에 접어 든다
      const u = mod1(clk / 3.1 + (c.side > 0 ? 0 : 0.5)), eat = rest * (1 - zz) * ease(-0.2, 0.3, Math.sin(clk * 0.31 + 1)), down = Math.sin(Math.PI * ease(0, 0.5, u)) * (u < 0.5 ? 1 : 0), mouth = u >= 0.5 ? Math.sin(Math.PI * ((u - 0.5) / 0.5)) : 0;
      c.a.quaternion.setFromAxisAngle(Z, 0.12 * go - 0.34 * eat * down + 0.22 * eat * mouth + 0.03 * Math.sin(clk * 1.1 + c.side) * (1 - zz) - 0.12 * zz).multiply(q.setFromAxisAngle(Y, c.side * (0.14 * go + 0.3 * zz + 0.1 * eat * mouth))); c.p.quaternion.setFromAxisAngle(Z, 0.16 * go - 0.3 * eat * down + 0.55 * eat * mouth).multiply(q.setFromAxisAngle(Y, c.side * (0.18 * go + 0.5 * eat * mouth)));
      c.f.quaternion.setFromAxisAngle(Z, 0.34 * eat * Math.max(0, Math.sin(Math.PI * 2 * u * 2 - 0.6)) + 0.12 * clamp01(Math.sin(clk * 0.9 + c.side * 2)));
      const blink = Math.max(zz, ease(0.965, 0.99, Math.sin(clk * 0.8 + c.side * 0.7))); c.e.quaternion.setFromAxisAngle(X, c.side * (0.1 * Math.sin(clk * 0.9 + c.side) + 1.0 * blink)).multiply(q.setFromAxisAngle(Z, 0.14 * Math.sin(clk * 0.63 + c.side * 1.7)));
    }
  };
}

const ph0 = (inner: T.Object3D) => (inner.id % 13) / 13;
export function lobsterMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const claw = hasBones(inner, ["pinch_L"]) ? (["L", "R"] as const).map((s, k) => ({ side: k ? -1 : 1, a: inner.getObjectByName(`arm_${s}`)!, p: inner.getObjectByName(`palm_${s}`)!, f: inner.getObjectByName(`pinch_${s}`)! })) : [];
  const unit = unitOf(inner, family), root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), legs = legsOf(inner, hasBones(inner, ["hip_L5"]) ? 5 : 4, farOf(inner), false), foot = legs.reduce((m, l) => Math.min(m, l.home.y), 0), drop = -unit * hug - foot - p0.y, k = sizeOf(legs[claw.length ? 2 : 4], 0.72), W = new Walker(legs, foot, 0.05 * k, 0.34 * k);
  const plp = [1, 2, 3, 4, 5].map((i) => inner.getObjectByName(`plp_${i}`)).filter((b): b is T.Object3D => !!b); // 헤엄다리 — 새우에만 있다(shrimps-build.mjs)
  const nap = family === "cape_rock_lobster" ? -0.015 : 0.26; // 잘 때 배를 마는 몫 — 케이프바위바닷가재는 몸을 낮추는 만큼 꼬리를 들어 바닥에 눕힌다(말면 꼬리가 바닥을 뚫는다)
  let paddle = ph0(inner), pinch = 0; const abd = [1, 2, 3, 4, 5, 6].map((i) => inner.getObjectByName(`abd_${i}`)!), fan = inner.getObjectByName("fan")!, ant = (["L", "R"] as const).map((s, k) => ({ side: k ? -1 : 1, b: [`ant_${s}`, `whip_${s}1`, `whip_${s}2`, `whip_${s}3`].map((n) => inner.getObjectByName(n)!) }));
  const base = new T.Quaternion(), body = new T.Quaternion(), q = new T.Quaternion(), pos = new T.Vector3(), pace = new Pace(), ph = (inner.id % 97) * 0.41, wq = new T.Quaternion(), fwd = new T.Vector3(); let flip = 0, curl = 0, last = NaN;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.16); const { dt, vel, turn } = pace, clk = pace.clock + ph, V = vel * unit, tr = clampN(turn, -1.1, 1.1);
    // 바닥에서 몸길이 0.75 배/초 넘게 튀면 — 배를 말아 쳐서 달아난다(다리는 모은다)
    const dash = ease(0.75, 1.2, vel); flip += (dash - flip) * pace.ex(0.12); curl = mod1(curl + (2.2 + 1.2 * vel) * dt);
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), dy = head - last, om = dt > 0 && !Number.isNaN(last) ? clampN(Math.atan2(Math.sin(dy), Math.cos(dy)) / dt, -4, 4) : 0; last = head;
    W.step(dt, V * (1 - flip), -om * p0.x, om, 0); // 도는 축은 모델 가운데 — 발 자리는 가슴(p0) 기준이라 그만큼 옆으로 밀린다
    const zz = clamp01(p.sleep ?? 0), w2 = W.walk * Math.PI * 2, go = ease(0.01, 0.08, vel);
    pos.copy(p0); pos.y += drop + 0.005 * go * Math.sin(w2 * 2) + 0.004 * Math.sin(clk * 1.3) + 0.1 * flip - 0.045 * zz; body.setFromAxisAngle(Y, tr * 0.12).multiply(q.setFromAxisAngle(Z, 0.05 + 0.012 * Math.sin(clk * 0.8))).multiply(q.setFromAxisAngle(X, 0.018 * go * Math.sin(w2)));
    root.position.copy(pos); root.quaternion.copy(body); pos.y -= drop; pos.sub(p0); W.fit(body, pos, base, flip * 0.8, (l, i) => (go < 0.2 && i === Math.floor(mod1(clk / 11) * legs.length) ? 0.04 * Math.max(0, Math.sin(clk * 4.4)) * (1 - go) * (1 - zz) : 0), zz);
    const beat = Math.max(0, Math.sin(curl * Math.PI * 2)) * flip;
    abd.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, -tr * 0.1 + 0.018 * Math.sin(clk * 0.6 - i * 0.5)).multiply(q.setFromAxisAngle(Z, 0.012 + 0.014 * Math.sin(clk * 1.0 - i * 0.55) + (0.1 + 0.34 * beat) * flip + nap * zz * (i > 0 ? 1 : 0.4)))); fan.quaternion.setFromAxisAngle(Z, 0.05 * Math.sin(clk * 0.8 - 3) + 0.4 * beat);
    // 헤엄다리 — 뒤에서 앞으로 물결치며 젓는다. 걸을 땐 느긋하게, 튈 땐 배에 붙인다
    paddle = mod1(paddle + (0.55 + 1.5 * ease(0.02, 0.4, vel)) * dt); plp.forEach((b, i) => b.quaternion.setFromAxisAngle(Z, (1 - flip) * (0.1 + 0.34 * lerp(0.5, 1, go) * Math.sin((paddle + i * 0.15) * Math.PI * 2)) - 0.9 * flip));
    // 큰 집게(바닷가재) — 앞으로 모아 들고 걸음마다 조금 흔들린다. 멈추면 한쪽씩 들어 벌렸다 탁 닫는다. 튈 땐 앞으로 쭉 모은다
    for (const c of claw) { const u = mod1(clk / 9 + (c.side > 0 ? 0 : 0.5)), up = (1 - go) * (1 - flip) * (1 - zz) * ease(0, 0.2, u) * (1 - ease(0.42, 0.6, u)), open = up * ease(0.1, 0.26, u) * (1 - ease(0.34, 0.37, u)); pinch = Math.max(open, (1 - flip) * 0.12 * Math.max(0, Math.sin(clk * 0.7 + c.side)));
      c.a.quaternion.setFromAxisAngle(Y, c.side * (0.04 * Math.sin(clk * 0.6 + c.side) * (1 - zz) - 0.15 * up + 0.16 * flip + 0.26 * zz) + tr * 0.1).multiply(q.setFromAxisAngle(Z, 0.02 * go * Math.sin(w2 + c.side) + 0.16 * up)); c.p.quaternion.setFromAxisAngle(Y, c.side * (0.05 * Math.sin(clk * 0.5 + c.side * 2) + 0.1 * flip)).multiply(q.setFromAxisAngle(Z, 0.03 * Math.sin(clk * 0.8 + c.side) + 0.2 * up)); c.f.quaternion.setFromAxisAngle(Y, c.side * 0.42 * pinch); }
    for (const a of ant) a.b.forEach((b, i) => { const s = Math.sin(clk * 0.75 + a.side * 1.3 - i * 0.75), s2 = Math.sin(clk * 0.52 + a.side * 2.1 - i * 0.6), k = [0.09, 0.1, 0.12, 0.16][i]; b.quaternion.setFromAxisAngle(Y, a.side * (k * s - 0.14 * flip) - tr * 0.05 - 0.05 * go * a.side * i * 0.3).multiply(q.setFromAxisAngle(Z, k * 0.9 * s2 + 0.02 * go * i - 0.12 * zz)); });
  };
}

/** 남극 대왕등각류(2026-12-13, isopod-build.mjs) — 다리 일곱 쌍이 뒤에서 앞으로 물결처럼 들리고 좌우가 엇갈린다. 더듬이로 앞바닥을 더듬고, 멈추면 배마디가 숨 쉬듯 오르내린다(아가미판에 물을 댄다). 놀라면 꼬리를 말아 친다 */
export const isIsopodRig = (inner: T.Object3D) => hasBones(inner, ["hip_L7", "pl_3", "whip_L1"]);
export function isopodMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const unit = unitOf(inner, family), root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), legs = legsOf(inner, 7, farOf(inner)), foot = legs.reduce((m, l) => Math.min(m, l.home.y), 0), drop = -unit * hug - foot - p0.y, k = sizeOf(legs[6], 0.62), W = new Walker(legs, foot, 0.05 * k, 0.22 * k);
  legs.forEach((l, i) => { l.phase = mod1((6 - (i >> 1)) * 0.16 + (l.side > 0 ? 0 : 0.5)); });
  const pl = [1, 2, 3].map((i) => inner.getObjectByName(`pl_${i}`)!), ant = (["L", "R"] as const).map((s, i) => ({ side: i ? -1 : 1, b: [`ant_${s}`, `whip_${s}1`].map((n) => inner.getObjectByName(n)!) }));
  const base = new T.Quaternion(), body = new T.Quaternion(), q = new T.Quaternion(), pos = new T.Vector3(), pace = new Pace(), ph = (inner.id % 97) * 0.41, wq = new T.Quaternion(), fwd = new T.Vector3(); let last = NaN, dash = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.16); const { dt, vel, turn } = pace, clk = pace.clock + ph, V = vel * unit, tr = clampN(turn, -1.1, 1.1); dash += (ease(0.7, 1.2, vel) - dash) * pace.ex(0.15);
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), dy = head - last, om = dt > 0 && !Number.isNaN(last) ? clampN(Math.atan2(Math.sin(dy), Math.cos(dy)) / dt, -4, 4) : 0; last = head;
    W.step(dt, V * (1 - dash), -om * p0.x, om, 0); const zz = clamp01(p.sleep ?? 0), w = W.walk * Math.PI * 2, go = ease(0.01, 0.08, vel);
    pos.copy(p0); pos.y += drop + 0.004 * go * Math.sin(w * 2) + 0.004 * Math.sin(clk * 1.1) + 0.08 * dash - 0.03 * zz; body.setFromAxisAngle(Y, tr * 0.1).multiply(q.setFromAxisAngle(Z, 0.015 + 0.01 * Math.sin(clk * 0.7))).multiply(q.setFromAxisAngle(X, 0.02 * go * Math.sin(w)));
    root.position.copy(pos); root.quaternion.copy(body); pos.y -= drop; pos.sub(p0); W.fit(body, pos, base, dash * 0.7, (_, i) => (go < 0.2 && i === Math.floor(mod1(clk / 12) * 14) ? 0.03 * k * Math.max(0, Math.sin(clk * 4)) * (1 - go) * (1 - zz) : 0), zz);
    pl.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, -tr * 0.08 + 0.02 * go * Math.sin(w - i * 0.5)).multiply(q.setFromAxisAngle(Z, 0.03 * Math.sin(clk * 1.2 - i * 0.6) + dash * (0.16 + 0.2 * Math.sin(clk * 13)) + 0.5 * zz)));
    for (const a of ant) a.b.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, a.side * (0.14 + 0.06 * i) * Math.sin(clk * 0.9 + a.side * 1.2 - i * 0.8)).multiply(q.setFromAxisAngle(Z, 0.13 * Math.sin(clk * 1.25 + a.side * 2 - i * 0.7) - 0.05)));
  };
}

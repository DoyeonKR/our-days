/** 바다이구아나의 움직임(2026-12-03) — 북극곰(bearmotion.ts)과 같은 생각: 발이 먼저다. 발 자리를 정하고 두 뼈를 거기에 맞춘다(IK).
 *  예전 판은 네발 걸음 코드가 있었는데도 PENGUIN_WALKERS · habit walk 가 그 위에서 몸을 세워, 모래사장에서 꼬리 끝으로 서서 걸었다.
 *   · 걷기 — 도마뱀 걸음. 다리를 옆으로 벌린 채 대각선 다리가 거의 같이 나가고(왼뒤 · 오른앞 → 오른뒤 · 왼앞), 어깨와 골반이 서로 반대로 돌아 몸통이 좌우로 휜다(보폭의 절반이 몸통에서 나온다). 꼬리는 그 물결을 이어 끌린다.
 *     딛은 발은 몸이 나아간 만큼만 뒤로 간다 — 미끄러지지 않는다.
 *   · 헤엄 — 다리는 몸 옆 뒤로 붙이고 안 젓는다. 옆으로 납작한 꼬리의 좌우 물결이 허리에서 커지며 끝으로 간다.
 *   · 바닥에서 해조를 뜯을 때(course.nose) — 네 발을 벌려 바닥을 짚는다.
 *   · 햇볕 쬐기 — 멈추면 앞몸을 들고 고개를 든 채 둘레를 보고, 가끔 고개를 빠르게 끄덕인다(실제 이구아나의 과시 몸짓).
 *  뼈 이름 · 자리는 design/aqua3d-review/marineiguana/iguana-build.mjs. 길이는 모델에서 읽어 새끼도 같은 코드로 걷는다. */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { WATER_LIGHT } from "./waterlight.ts";

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), clampN = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ease = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod1 = (x: number) => ((x % 1) + 1) % 1, lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 발이 땅에 붙어 있는 몫 · 한 바퀴에 나아가는 거리(몸길이) · 땅에서 몸 가운데 높이(몸길이 — 길의 몸 두께 0.12 와 같다) */
export const IGUANA_DUTY = 0.68, IGUANA_HEIGHT = 0.12;
export const iguanaStride = (v: number) => clampN(0.17 + 0.3 * v, 0.17, 0.27);
const SPINE = ["spine_0", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5", "tail_1", "tail_2", "tail_3", "tail_4"];
export const isIguanaRig = (inner: T.Object3D) => !!inner.getObjectByName("tail_4") && inner.getObjectByName("leg_L")?.parent?.name === "spine_4";

type Leg = { up: T.Object3D; lo: T.Object3D; ft: T.Object3D; hind: boolean; side: 1 | -1; at: number; girdle: number; j: T.Vector3; l1: number; l2: number; rest1: T.Quaternion; rest2: T.Quaternion; home: T.Vector3; ankle: number };

/** 뼈 방향(dir)과 굽는 면의 법선(n)으로 만든 자세 — 비틀림이 없다 */
const mx = new T.Matrix4(), bx = new T.Vector3(), by = new T.Vector3(), bz = new T.Vector3();
function basis(dir: T.Vector3, n: T.Vector3, out: T.Quaternion) { bx.copy(dir).normalize(); bz.copy(n).addScaledVector(bx, -n.dot(bx)).normalize(); by.crossVectors(bz, bx); return out.setFromRotationMatrix(mx.makeBasis(bx, by, bz)); }

export function iguanaMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!;
  const spine = SPINE.map(bone), off = spine.map((b) => b.position.clone()), N = spine.length;
  const rest: T.Vector3[] = []; { const p = new T.Vector3(); spine.forEach((_, i) => { p.add(off[i]); rest.push(p.clone()); }); }
  let sole = Infinity; inner.updateMatrixWorld(true); { const v = new T.Vector3(); inner.traverse((o) => { if (o instanceof T.SkinnedMesh) for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) sole = Math.min(sole, o.getVertexPosition(i, v).y); }); }
  if (!Number.isFinite(sole)) sole = -0.22;
  const raise = -sole - 2 * IGUANA_HEIGHT;
  const leg = (names: [string, string, string], hind: boolean, side: 1 | -1, at: number): Leg => {
    const [up, lo, ft] = names.map(bone), girdle = hind ? 4 : 2, J = rest[girdle].clone().add(up.position), K = J.clone().add(lo.position), A = K.clone().add(ft.position);
    const d1 = K.clone().sub(J), d2 = A.clone().sub(K), n = d1.clone().cross(d2);
    return { up, lo, ft, hind, side, at, girdle, j: up.position.clone(), l1: d1.length(), l2: d2.length(), rest1: basis(d1, n, new T.Quaternion()).invert(), rest2: basis(d2, n, new T.Quaternion()).invert(), home: A.clone(), ankle: A.y - sole };
  };
  // 왼뒤 → 오른앞(거의 같이) → 오른뒤 → 왼앞
  const legs = [leg(["leg_L", "knee_L", "ankle_L"], true, 1, 0), leg(["fin_R", "fin_R_tip", "paw_R"], false, -1, 0.1), leg(["leg_R", "knee_R", "ankle_R"], true, -1, 0.5), leg(["fin_L", "fin_L_tip", "paw_L"], false, 1, 0.6)];

  const Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), X = new T.Vector3(1, 0, 0);
  const Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), qa = new T.Quaternion(), qi = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), qf = new T.Quaternion();
  const v = new T.Vector3(), t3 = new T.Vector3(), pole = new T.Vector3(), E = new T.Vector3(), nn = new T.Vector3(), last = new T.Vector3(), now = new T.Vector3(), sc = new T.Vector3();
  let seen = false, lastT = NaN, walk = (inner.id % 13) / 13, swim = (inner.id % 7) / 7, vel = 0, move = 0, turnS = 0, landS = -1, zS = 0;
  const ph = (inner.id % 97) * 0.37;

  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { land?: number; nose?: number; fours?: number };
    const clock = WATER_LIGHT.aquaTime.value || time, dt = p.dt !== undefined ? p.dt : Number.isFinite(lastT) ? clampN(clock - lastT, 0, 0.1) : 0; lastT = clock;
    inner.updateWorldMatrix(true, false); now.setFromMatrixPosition(inner.matrixWorld); sc.setFromMatrixScale(inner.matrixWorld);
    let raw = p.speed ?? (seen && dt > 1e-4 ? now.distanceTo(last) / (2 * sc.x * dt) : 0); last.copy(now); seen = true; if (!(raw < 4)) raw = 0;
    const ex = (tau: number) => (dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.1) / tau) : 0);
    vel += (raw - vel) * ex(0.18); turnS += (clampN(p.turn ?? 0, -1.5, 1.5) - turnS) * ex(0.25);
    // 땅을 딛는 몫 — 뭍(land) · 바닥에 앉음(ground) · 바닥에서 해조를 뜯는 중(nose)
    const shore = Math.max(ease(0.55, 0.95, p.land ?? 0), p.fours ?? 0), want = Math.max(shore, p.ground ?? 0, ease(0.86, 1, p.nose ?? 0)); if (landS < 0) landS = want; landS += (want - landS) * ex(0.3);
    const gl = landS < 0.002 ? 0 : landS, sw = 1 - gl, pace = Math.hypot(vel, 0.1 * turnS), stride = iguanaStride(pace);
    move += (ease(0.012, 0.07, pace) - move) * ex(0.25);
    walk = mod1(walk + (gl > 0.02 ? (pace / stride) * dt : 0));
    swim = mod1(swim + (sw > 0.02 ? clampN(0.5 + 1.15 * vel, 0.5, 1.7) * dt : 0));
    const A = 2 * IGUANA_DUTY * stride * 0.5, w2 = walk * 2 * Math.PI, gm = gl * move, idle = gl * (1 - move), zz = (zS += (clamp01(p.sleep ?? 0) - zS) * ex(0.6)) * idle, hug = raise * (1 - 0.8 * zz), t = clock + ph, s2 = swim * 2 * Math.PI;

    /* ── 척추 — 마디마다 모델 기준 좌우(yaw) · 위아래(pitch) ── */
    const thrust = sw * clampN(0.35 + 1.3 * vel, 0.35, 1), bend = clampN(turnS, -1, 1);
    // 햇볕 쬐기 — 앞몸을 들고 고개를 든다. 11초마다 고개를 세 번 빠르게 끄덕인다
    const bt = (t * 1.0) % 11, bob = idle * shore * (1 - zz) * (bt < 1.5 ? Math.sin((bt / 1.5) * Math.PI) * Math.max(0, Math.sin(bt * 2 * Math.PI * 2)) : 0), bask = idle * shore * (1 - zz); // 잘 땐 몸을 모래에 붙이고 팔다리를 볕 쪽으로 뻗는다(2026-12-29)
    const look = idle * (1 - zz) * 0.34 * Math.sin(t * 0.31) * ease(-0.2, 0.5, Math.sin(t * 0.17 + 1)), breath = Math.sin(t * 1.25);
    for (let i = 0; i < N; i++) {
      const along = i / (N - 1);
      // 걷기: 골반(4)은 왼뒤발이 앞에 있을 때 왼쪽이 앞으로, 어깨(2)는 반대로. 꼬리는 골반 물결을 늦게 이어받는다
      const gait = i === 0 ? 0.04 : i === 1 ? -0.1 : i === 2 ? -0.24 : i === 3 ? 0.03 : 0.27, wv = i <= 4 ? gait * Math.cos(w2 - 0.25) : 0.27 * (1 - 0.05 * (i - 4)) * Math.cos(w2 - 0.25 - 0.62 * (i - 4));
      // 헤엄: 앞은 거의 곧고 허리 뒤로 크게
      const amp = [0.05, 0.06, 0.09, 0.15, 0.27, 0.42, 0.56, 0.69, 0.8, 0.88][i], sv = amp * Math.sin(s2 - i * 0.78);
      let yaw = wv * gm + sv * thrust + bend * lerp(0.4, -0.42, along) + (i === 0 ? look * 0.7 : i === 1 ? look * 0.45 : 0);
      let pitch = i === 0 ? -0.1 * sw + 0.1 * bask + 0.3 * bob : i === 1 ? -0.24 * sw + 0.26 * bask + 0.2 * bob : i === 2 ? -0.04 * sw + 0.15 * bask : i === 3 ? 0.1 * bask : 0;
      pitch += (i === 1 || i === 2 ? 0.012 : 0) * breath; if (i >= 5) { pitch += 0.015 * sw; yaw += idle * 0.07 * Math.sin(t * 0.4 - i * 0.5) * (i - 4) * 0.4; }
      Q[i].setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(Z, pitch)).multiply(q1.setFromAxisAngle(X, -bend * 0.18 * sw * (1 - along) + 0.05 * Math.sin(s2) * thrust));
    }
    P[0].set(0, 0, 0); for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    // 뿌리가 머리라 — 어깨 · 골반의 가운데가 제자리에 오게 옮긴다
    v.copy(rest[2]).add(rest[4]).sub(P[2]).sub(P[4]).multiplyScalar(0.5); v.y += hug * gl + (0.006 * Math.cos(2 * w2) * gm) + 0.02 * bask + 0.004 * breath * idle;
    for (let i = 0; i < N; i++) P[i].add(v);
    spine[0].position.copy(P[0]); spine[0].quaternion.copy(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(Q[i - 1]).invert().multiply(Q[i]);

    /* ── 다리 ── */
    for (const l of legs) {
      const u = mod1(walk - l.at); let fx: number, lift = 0, toe = 0;
      if (u < IGUANA_DUTY) { const s = u / IGUANA_DUTY; fx = A - 2 * A * s; toe = -0.6 * ease(0.74, 1, s); }
      else { const s = (u - IGUANA_DUTY) / (1 - IGUANA_DUTY), e = s * s * (3 - 2 * s); fx = -A + 2 * A * e; lift = (l.hind ? 0.055 : 0.06) * Math.sin(Math.PI * s); toe = lerp(-0.6, 0, ease(0.05, 0.8, s)); }
      const still = l.at === 0 || l.at === 0.6 ? 0.3 * A : -0.3 * A; fx = lerp(still, fx, move); lift *= move; toe *= move;
      // 땅 — 발목 자리(모델). 발가락으로 미는 동안 발가락 끝은 땅에 남고 발목이 들린다
      const ankleY = sole + hug + l.ankle + lift + (l.hind ? 0.165 : 0.125) * Math.sin(-toe), gx = l.home.x + fx * (1 - zz) + zz * (l.hind ? -0.13 : 0.1), gz = l.home.z + zz * l.side * (l.hind ? 0.03 : 0.07) + l.side * 0.012 * Math.sin(Math.PI * clamp01((u - IGUANA_DUTY) / (1 - IGUANA_DUTY))) * move;
      // 물속 — 발목을 몸 옆 뒤로(뒷다리는 꼬리 뿌리 옆). 꼬리 물결에 맞춰 조금 흔들린다
      const J = t3.copy(l.j).applyQuaternion(Q[l.girdle]).add(P[l.girdle]), R = l.l1 + l.l2, tr = Math.sin(s2 - (l.hind ? 2.6 : 1.6) + (l.side > 0 ? 0 : 0.5)) * 0.03 * thrust, back = v.set(-R * (l.hind ? 0.9 : 0.86), -0.03 * R, l.side * R * (l.hind ? 0.1 : 0.2) + tr).applyQuaternion(Q[l.girdle]);
      const tx = lerp(J.x + back.x, gx, gl), ty = lerp(J.y + back.y, ankleY, gl) , tz = lerp(J.z + back.z, gz, gl);
      // 골반 · 어깨 틀에서 두 뼈 IK — 팔꿈치 · 무릎은 옆 · 위로 굽는다(앞다리는 조금 뒤로, 뒷다리는 앞으로)
      qi.copy(Q[l.girdle]).invert(); v.set(tx, ty, tz).sub(P[l.girdle]).applyQuaternion(qi).sub(l.j);
      const d = clampN(v.length(), Math.abs(l.l1 - l.l2) + 0.02, R * 0.995); v.normalize();
      pole.set(l.hind ? 0.55 : -0.5, 0.62, l.side * lerp(0.45, 1, gl)).normalize().addScaledVector(v, -pole.dot(v)).normalize();
      const ca = clampN((l.l1 * l.l1 + d * d - l.l2 * l.l2) / (2 * l.l1 * d), -1, 1); E.copy(v).multiplyScalar(l.l1 * ca).addScaledVector(pole, l.l1 * Math.sqrt(1 - ca * ca));
      v.multiplyScalar(d).sub(E); nn.crossVectors(E, v); if (nn.lengthSq() < 1e-9) nn.crossVectors(pole, v);
      basis(E, nn, q1).multiply(l.rest1); basis(v, nn, q2).multiply(l.rest2);
      l.up.quaternion.copy(q1); l.lo.quaternion.copy(qa.copy(q1).invert()).multiply(q2);
      // 발 — 땅에선 바닥에 납작(모델 기준), 물속에선 발가락이 뒤로 늘어진다
      qf.setFromAxisAngle(Y, -l.side * 0.1 * (fx / (A || 1)) * gm).multiply(qa.setFromAxisAngle(Z, lerp(-2.7, toe, gl)));
      l.ft.quaternion.copy(q1.copy(Q[l.girdle]).multiply(q2).invert()).multiply(qf);
    }
  };
}

/** 북극곰의 네발 움직임(2026-12-03) [사용자: "북극곰 다리나 엉덩이쪽이 너무 어색하고 이상해 움직임도 4족보행이 너무 이상하고 수영도 실제 북극곰 처럼 하지 않고"]
 *  예전 식은 관절마다 각도 곡선을 손으로 정해 돌려서 발이 땅에서 미끄러지고(몸이 나아간 거리와 발이 민 거리가 달랐다) 발 높이도 들쭉날쭉했다.
 *  이제 발이 먼저다 — 발바닥이 놓일 자리를 정하고 관절은 거기에 맞춘다(두 뼈 IK):
 *   · 걷기 — 왼뒤 → 왼앞 → 오른뒤 → 오른앞(측면 순차, 곰 · 개 · 고양이가 천천히 걸을 때). 딛은 발은 몸이 나아간 만큼만 뒤로 밀리고(땅에 붙어 있다), 들린 발은 손목 · 발목을 접어 앞으로.
 *     어깨뼈가 앞뒤로 미끄러지고 엉덩이가 좌우로 실리며 머리는 낮게, 걸음마다 조금 끄덕인다.
 *   · 헤엄 — 앞발만 번갈아 젓는다(개헤엄: 앞으로 뻗어 물을 잡고 → 가슴 밑을 지나 뒤로 밀고 → 발을 접어 턱 밑으로 당겨 온다). 뒷다리는 뒤로 뻗어 끌며 방향타. 수면에선 목을 들어 얼굴을 물 밖에, 잠수하면 목을 곧게.
 *   · 물가 — 앞발 · 뒷발이 따로 땅에 닿는다(gait.f · gait.h). 앞발이 먼저 딛고 올라서는 동안 뒷다리는 아직 헤엄친다. 다 올라오면 몸을 털어 물을 뺀다(gait.shake).
 *  뼈 이름은 design/aqua3d-review/polarbear/bear-build.mjs 와 같다. 길이 · 관절 자리는 모델에서 읽으므로 새끼 · 어린 개체도 같은 코드로 걷는다. */
import { strikeAt, type Strike } from "./paws.ts";
import { basis, twoBone } from "./rigpose.ts";
import * as T from "three";
import { BEAR_SOLE, type Gait } from "./bearcourse.ts";
import type { SwimPose } from "./anatomy.ts";
import { WATER_LIGHT } from "./waterlight.ts";

type V = [number, number, number];
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), clampN = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ease = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod1 = (x: number) => ((x % 1) + 1) % 1, lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 발이 땅에 붙어 있는 몫(한 바퀴 중) · 한 바퀴에 나아가는 거리(몸길이) — 빠를수록 보폭이 는다 */
export const DUTY = 0.64;
export const strideOf = (v: number) => clampN(0.3 + 0.42 * v, 0.3, 0.46);
/** 측면 순차 — 왼앞 · 오른앞 · 왼뒤 · 오른뒤가 딛기 시작하는 때(한 바퀴의 몫) */
const STEP_AT = [0.75, 0.25, 0, 0.5] as const; // 발을 딛는 순서: 왼뒤(0) → 왼앞(0.25 뒤) → 오른뒤(0.5) → 오른앞(0.75)

/** 앞발 젓기 한 바퀴 — 어깨에서 본 손목의 자리(앞 x · 위 y, 팔 길이 배)와 손목 각도(선 자세가 0 — 앞발이 팔뚝과 직각, −1.4 면 팔뚝과 곧다). 앞 55% 가 물을 미는 몫 */
const STROKE: readonly (readonly [number, number, number, number])[] = [
  // u, x, y, 손목 — 뻗어 잡기 → 가슴 밑으로 당기기 → 뒤로 밀기 → 접어서 턱 밑으로 되돌리기
  [0, 0.84, -0.4, -1.3], [0.13, 0.74, -0.66, -1.12], [0.28, 0.36, -0.91, -0.92], [0.42, -0.1, -0.93, -1.0], [0.55, -0.42, -0.74, -1.3], [0.67, -0.3, -0.53, -1.5], [0.79, 0.08, -0.41, -1.5], [0.9, 0.52, -0.35, -1.42],
];
/** 주기적인 캣멀롬 — 표의 c 번째 값 */
function stroke(u: number, c: 1 | 2 | 3) {
  const n = STROKE.length; let i = 0; while (i < n - 1 && u >= STROKE[i + 1][0]) i++;
  const at = (k: number) => STROKE[((k % n) + n) % n], tOf = (k: number) => at(k)[0] + Math.floor(k / n);
  const t0 = tOf(i - 1), t1 = tOf(i), t2 = tOf(i + 1), t3 = tOf(i + 2), p0 = at(i - 1)[c], p1 = at(i)[c], p2 = at(i + 1)[c], p3 = at(i + 2)[c];
  const h = t2 - t1, t = (u - t1) / h, m1 = ((p2 - p0) / (t2 - t0)) * h, m2 = ((p3 - p1) / (t3 - t1)) * h, tt = t * t, ttt = tt * t;
  return (2 * ttt - 3 * tt + 1) * p1 + (ttt - 2 * tt + t) * m1 + (-2 * ttt + 3 * tt) * p2 + (ttt - tt) * m2;
}

type Leg = {
  up: T.Object3D; lo: T.Object3D; ft: T.Object3D; hind: boolean; side: 1 | -1; at: number;
  /** 관절이 매달린 척추 마디 번호 · 마디에서 본 관절 자리(쉬는 자세) */ parent: number; j: V;
  l1: number; l2: number; th1: number; th2: number; zr: number;
  /** 발목(손목)에서 본 발볼 자리 · 쉬는 자세에서 관절 바로 밑 발볼이 놓일 자리(모델) */ ball: V; home: V; reach: number;
  /** 지난 각도(부드럽게) */ a: V;
};

export const isQuadRig = (inner: T.Object3D) => !!inner.getObjectByName("paw_L") && !!inner.getObjectByName("ankle_L") && inner.getObjectByName("fin_L")?.parent?.name === "spine_2";

export function bearMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!;
  const spine = [0, 1, 2, 3, 4, 5].map((i) => bone(`spine_${i}`)), off = spine.map((b) => b.position.clone());
  const rest: T.Vector3[] = []; { const p = new T.Vector3(); spine.forEach((_, i) => { p.add(off[i]); rest.push(p.clone()); }); }
  // 발바닥 높이 — 쉬는 자세의 몸 맨 아래(모델 좌표). 뼈 자세를 그대로 둔 채 그물에서 잰다
  let sole = Infinity; inner.updateMatrixWorld(true); { const v = new T.Vector3(); inner.traverse((o) => { if (o instanceof T.SkinnedMesh) for (let i = 0, n = o.geometry.attributes.position.count; i < n; i += 2) sole = Math.min(sole, o.getVertexPosition(i, v).y); }); }
  if (!Number.isFinite(sole)) sole = -2 * BEAR_SOLE;
  // 길(bearcourse)은 어른의 다리 길이로 몸 높이를 정한다 — 새끼는 몸길이에 비해 키가 커서 그만큼 몸을 들어 발바닥을 같은 높이에 둔다
  const raise = -sole - 2 * BEAR_SOLE;
  const leg = (names: [string, string, string], hind: boolean, side: 1 | -1, at: number): Leg => {
    const [up, lo, ft] = names.map(bone), parent = hind ? 5 : 2, J = rest[parent].clone().add(up.position), K = J.clone().add(lo.position), A = K.clone().add(ft.position);
    const ball: V = [hind ? 0.185 : 0.148, sole - A.y + 0.012, 0];
    return { up, lo, ft, hind, side, at, parent, j: [up.position.x, up.position.y, up.position.z], l1: Math.hypot(K.x - J.x, K.y - J.y), l2: Math.hypot(A.x - K.x, A.y - K.y), th1: Math.atan2(K.y - J.y, K.x - J.x), th2: Math.atan2(A.y - K.y, A.x - K.x), zr: A.z - J.z, ball, home: [J.x + (hind ? 0.11 : 0.118), sole + raise + 0.012, A.z], reach: 0, a: [0, 0, 0] };
  };
  const legs = [leg(["fin_L", "fin_L_tip", "paw_L"], false, 1, STEP_AT[0]), leg(["fin_R", "fin_R_tip", "paw_R"], false, -1, STEP_AT[1]), leg(["leg_L", "knee_L", "ankle_L"], true, 1, STEP_AT[2]), leg(["leg_R", "knee_R", "ankle_R"], true, -1, STEP_AT[3])];
  for (const l of legs) l.reach = l.l1 + l.l2 + Math.abs(l.ball[1]);

  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
  const Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), qi = new T.Quaternion(), qa = new T.Quaternion(), v = new T.Vector3(), t3 = new T.Vector3(), last = new T.Vector3(), now = new T.Vector3(), sc = new T.Vector3();
  let seen = false, lastT = NaN, walk = (inner.id % 13) / 13, swim = (inner.id % 7) / 7, vel = 0, move = 0, turnS = 0;
  const ph = (inner.id % 97) * 0.37;

  /** 다리 하나 — 발볼을 (x,y,z)(모델)에, 발 각도 psi(모델, 0 이면 바닥과 나란). wrist 를 주면 (x,y,z)는 손목 자리이고 손목 각도는 그 값 그대로. 각도(위 · 가운데 · 끝 · 벌림)를 out 에 */
  const out: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  const solve = (l: Leg, x: number, y: number, z: number, psi: number, jx: number, jy: number, wrist?: number) => {
    const c = Math.cos(psi), s = Math.sin(psi), b = l.ball, kb = wrist === undefined ? 1 : 0;
    // 발목 = 발볼 − 돌린 발
    t3.set(x - kb * (c * b[0] - s * b[1]), y - kb * (s * b[0] + c * b[1]), z).sub(P[l.parent]).applyQuaternion(qi.copy(Q[l.parent]).invert());
    const dx = t3.x - l.j[0] - jx, dy = t3.y - l.j[1] - jy, dz = t3.z - l.j[2];
    /* 옆 기울기 — X 축으로 +t 돌리면 아래로 뻗은 다리는 −z 로 간다. 부호가 거꾸로라 디딘 발이 걸음마다 몸길이의 3 ~ 4% 옆으로 미끄러졌다(2026-12-30) */
    const py = -Math.sqrt(Math.max(1e-4, dy * dy + dz * dz - l.zr * l.zr)) * (dy > 0 ? -1 : 1), lean = Math.atan2(l.zr, -py) - Math.atan2(dz, -dy), tilt = clampN(Math.atan2(Math.sin(lean), Math.cos(lean)), -0.5, 0.5);
    const max = (l.l1 + l.l2) * 0.998, min = Math.abs(l.l1 - l.l2) * 1.05 + 0.02, d = clampN(Math.hypot(dx, py), min, max), al = Math.atan2(py, dx);
    const A = Math.acos(clampN((l.l1 * l.l1 + d * d - l.l2 * l.l2) / (2 * l.l1 * d), -1, 1)), d1 = al + (l.hind ? A : -A);
    const kx = l.l1 * Math.cos(d1), ky = l.l1 * Math.sin(d1), d2 = Math.atan2(d * Math.sin(al) - ky, d * Math.cos(al) - kx);
    const wrap = (r: number) => r - Math.round(r / (2 * Math.PI)) * 2 * Math.PI;
    // 척추 마디가 숙인 만큼은 발 각도에서 뺀다
    const f = v.set(1, 0, 0).applyQuaternion(Q[l.parent]), par = Math.atan2(f.y, Math.hypot(f.x, f.z));
    out[0] = wrap(d1 - l.th1); out[1] = wrap(wrap(d2 - l.th2) - out[0]); out[2] = wrist ?? wrap(psi - par - out[0] - out[1]); out[3] = tilt; if (wrist !== undefined) return;
    // 손목 · 발목은 접히는 만큼만 — 넘으면 부드럽게 멈춘다(더 접으면 살이 겹쳐 찢어진 조각이 보였다)
    const lo = l.hind ? -1.05 : -1.12, hi = 0.75, soft = 0.3; if (out[2] < lo + soft) out[2] = lo + soft * Math.exp((out[2] - lo - soft) / soft); else if (out[2] > hi - soft) out[2] = hi - soft * Math.exp(-(out[2] - hi + soft) / soft);
    out[4] = out[2] + par + out[0] + out[1];
  };
  const setLeg = (l: Leg, a0: number, a1: number, a2: number, tilt: number, jx: number, jy: number, flat: number, psi: number) => {
    l.up.position.set(l.j[0] + jx, l.j[1] + jy, l.j[2]);
    l.up.quaternion.setFromAxisAngle(X, tilt).multiply(qa.setFromAxisAngle(Z, a0)); l.lo.quaternion.setFromAxisAngle(Z, a1); l.ft.quaternion.setFromAxisAngle(Z, a2);
    // 땅을 딛은 발은 몸통이 좌우로 굴러도(엉덩이 실리기 · 몸 털기) 바닥에 납작하다 — 모델 기준 발 각도(psi)가 되게 거꾸로 푼다
    if (flat > 0.001) { qi.copy(Q[l.parent]).multiply(l.up.quaternion).multiply(l.lo.quaternion).invert().multiply(qa.setFromAxisAngle(Z, psi)); l.ft.quaternion.slerp(qi, flat); }
  };
  const W: [number, number, number, number] = [0, 0, 0, 0];
  const hit: Strike = { w: 0, x: 0, y: 0, a: 0 }, muzzle = 1 - rest[0].x;
  // 몸을 말고 자기(2026-12-29) — 척추 마디의 좌우 각(머리 → 엉덩이) · 위아래 각, 마디 밑 몸 두께(그물에서 잰다), 다리마다 쉬는 자세의 뼈 방향
  const CURL_YAW = [2.75, 2.1, 1.25, 0.35, -0.5, -1.2], CURL_PITCH = [-0.08, -0.36, -0.2, 0.06, 0.2, 0.2], deep = new Array(6).fill(0.1) as number[], side0 = inner.id & 1 ? 1 : -1;
  { const v = new T.Vector3(); inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const at = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone)), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { const own = at.indexOf(si.getX(i)); if (own < 0 || sw.getX(i) < 0.4) continue; o.getVertexPosition(i, v); deep[own] = Math.max(deep[own], rest[own].y - v.y); } }); }
  const dir = (a: number) => new T.Vector3(Math.cos(a), Math.sin(a), 0), lay = legs.map((l) => ({ r1: basis(dir(l.th1), new T.Vector3(0, 0, 1), new T.Quaternion()).invert(), r2: basis(dir(l.th2), new T.Vector3(0, 0, 1), new T.Quaternion()).invert() }));
  const J = new T.Vector3(), pole = new T.Vector3(), d1 = new T.Vector3(), d2 = new T.Vector3(), nn = new T.Vector3(), g1 = new T.Quaternion(), g2 = new T.Quaternion(), pi = new T.Quaternion(); let zS = 0;

  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { gait?: Gait; land?: number };
    // 물속 시계(WATER_LIGHT.aquaTime)로 잰다 — time 은 꼬리 박자(phase)라 초가 아니다
    const clock = WATER_LIGHT.aquaTime.value || time, dt = p.dt !== undefined ? p.dt : Number.isFinite(lastT) ? clampN(clock - lastT, 0, 0.1) : 0; lastT = clock;
    // 실제로 나아간 빠르기(몸길이/초) — 길이 넘기지 않으면 화면에서 움직인 거리로
    inner.updateWorldMatrix(true, false); now.setFromMatrixPosition(inner.matrixWorld); sc.setFromMatrixScale(inner.matrixWorld);
    let raw = p.speed ?? (seen && dt > 1e-4 ? now.distanceTo(last) / (2 * sc.x * dt) : 0); last.copy(now); seen = true; if (!(raw < 4)) raw = 0;
    const g = p.gait, land = clamp01(p.land ?? 0), gf = g ? g.f : land, gh = g ? g.h : land, lf = 2 * (g?.gf ?? 0), lh = 2 * (g?.gh ?? 0), dive = g?.dive ?? 0, look = g?.look ?? 0, rear = clamp01(g?.rear ?? 0) * (1 - zS);
    // 앞발(paws.ts) — 움켜쥐기 · 좌우 휘두르기 · 냄새 맡다 모래 파기
    const paws = p.paws, hold = paws?.hold ?? 0, sl = strikeAt(paws?.l ?? 0, hit).w * (hit.y + 0.4), sr = strikeAt(paws?.r ?? 0, hit).w * (hit.y + 0.4), dig = ease(0.6, 0.95, g?.sniff ?? 0) * gf * (1 - rear);
    const k = dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.1) / 0.18) : 0; vel += (raw - vel) * k; turnS += (clampN(p.turn ?? 0, -1.5, 1.5) - turnS) * k;
    const grounded = Math.max(gf, gh), swimK = 1 - Math.min(gf, gh);
    // 제자리에서 돌 때도 발을 옮긴다
    const pace = Math.hypot(vel, 0.14 * turnS), stride = strideOf(pace);
    move += ((pace > 0.02 ? ease(0.015, 0.09, pace) : 0) - move) * (dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.1) / 0.3) : 0);
    walk = mod1(walk + (grounded > 0.02 ? (pace / stride) * dt : 0));
    const beat = clampN(0.42 + 0.62 * vel, 0.42, 0.95); swim = mod1(swim + (swimK > 0.02 ? beat * dt : 0));
    zS += (clamp01(g?.sleep ?? 0) * Math.min(gf, gh) - zS) * (dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.1) / 0.4) : 0); const zz = zS * (1 - move) * grounded;
    const A = DUTY * stride, w2 = walk * 2 * Math.PI, gl = grounded * move, t = clock + ph;
    const breath = Math.sin(t * 1.5);

    /* ── 척추 — 마디마다 모델 기준 좌우(yaw) · 위아래(pitch) · 구르기(roll) ── */
    const surf = swimK * (1 - dive), shake = g?.shake ?? 0, sh = shake > 0 ? 0.24 * Math.sin(Math.PI * shake) ** 1.5 : 0, shW = shake * 2 * Math.PI * 8;
    const pelvisYaw = 0.075 * Math.cos(w2) * gl, pelvisRoll = 0.05 * Math.sin(w2 + 0.5) * gl, chestYaw = -0.05 * Math.cos(w2 - 1.2) * gl, chestRoll = 0.035 * Math.sin(w2 - 1.1) * gl;
    const nod = 0.045 * Math.cos(2 * w2 - 0.6) * gl, sway = Math.sin(swim * 2 * Math.PI), bodyRoll = 0.07 * sway * swimK, wob = 0.035 * Math.sin(swim * 2 * Math.PI + 0.8) * swimK;
    const bend = clampN(turnS, -1, 1), idle = grounded * (1 - move);
    const lookYaw = look * 0.5 + idle * 0.12 * Math.sin(t * 0.37) + swimK * 0.1 * Math.sin(t * 0.23), sniff = (g?.sniff ?? 0) * (0.22 + 0.04 * Math.sin(t * 7));
    const headUp = lerp(surf * 0.5 - dive * 0.04, -0.2 + sniff, grounded), neckUp = lerp(surf * 0.62 - dive * 0.06, -0.24 + sniff * 0.8, grounded);
    for (let i = 0; i < 6; i++) {
      // 돌 때 몸이 도는 안쪽으로 휜다 — 머리 쪽은 도는 쪽을 먼저 보고 엉덩이는 늦게 따라온다
      const along = i / 5, curve = bend * lerp(0.42, -0.32, along);
      let yaw = curve + (i <= 2 ? chestYaw * (i === 2 ? 1 : 0.4) : i >= 4 ? pelvisYaw : pelvisYaw * 0.4) + wob * (along - 0.4);
      // 헤엄(2026-12-25) — 위에서 보면 몸이 판자처럼 곧았다. 당기는 앞발 쪽으로 어깨가 따라 돌고 엉덩이는 반대로 논다. 머리는 앞을 본다. 앞발이든 뒷발이든 땅에 닿으면 거둔다(물가에서 딛은 발이 비틀리지 않게)
      yaw += (1 - grounded) * (1 - dive * 0.4) * 0.13 * Math.sin(swim * 2 * Math.PI - 0.9) * [-0.25, 0.35, 1, 0.5, -0.45, -0.8][i];
      let pitch = (i === 0 ? headUp * 0.42 : i === 1 ? neckUp : i === 2 ? surf * 0.1 : i === 5 ? -surf * 0.06 : 0) + (i === 0 ? nod * 0.4 : i === 1 ? nod : 0) + breath * (i === 1 ? 0.012 : 0);
      let roll = (i <= 2 ? chestRoll : pelvisRoll) + bodyRoll * lerp(1, 0.35, along) + (sh ? sh * Math.sin(shW - along * 2.2) * lerp(1.25, 0.8, along) : 0);
      // 뒷발로 일어서기 — 몸통은 약 64° 세우고 목 · 얼굴은 앞을 본다
      if (rear > 0) pitch += rear * [0.06, 0.62, 1.08, 1.12, 1.08, 0.98][i] + rear * 0.02 * Math.sin(t * 1.9);
      // 앞발을 치켜들면 그쪽 어깨가 들리고 가슴이 따라 돈다. 움켜쥔 것 쪽으로 고개를 숙인다
      if (i <= 2) { roll += (sl - sr) * [0.05, 0.12, 0.2][i]; yaw += (sl - sr) * [0.02, 0.06, 0.12][i]; pitch += Math.max(sl, sr) * 0.1 - hold * [0.2, 0.3, 0][i]; }
      if (i === 0) { yaw += lookYaw * 0.65; roll *= 0.25; pitch += sniff * 0.1; }
      if (i === 1) { yaw += lookYaw * 0.5; roll *= 0.6; }
      if (i === 2) roll += -bend * 0.1 * swimK;
      if (zz > 0) { yaw = lerp(yaw, side0 * CURL_YAW[i], zz); pitch = lerp(pitch, CURL_PITCH[i] + 0.012 * Math.sin(t * 1.1) * (i > 1 && i < 5 ? 1 : 0), zz); roll = lerp(roll, 0, zz); }
      Q[i].setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(Z, pitch)).multiply(qa.setFromAxisAngle(X, roll));
    }
    // 뿌리 뼈는 머리라, 머리를 돌리면 몸이 통째로 돈다 — 어깨 · 엉덩이 마디가 제자리에 오게 뿌리를 옮긴다
    P[0].set(0, 0, 0); for (let i = 1; i < 6; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    const bob = (-0.012 + 0.011 * Math.cos(2 * w2 + 0.4)) * gl + 0.004 * breath * idle + 0.012 * Math.cos(swim * 4 * Math.PI) * swimK;
    v.copy(rest[2]).add(rest[5]).sub(P[2]).sub(P[5]).multiplyScalar(0.5); v.y += bob + raise;
    if (rear > 0) { const h = legs[2], up = h.home[1] + 0.97 * (h.l1 + h.l2) - h.ball[1]; t3.set(h.home[0] - h.j[0] - 0.1, up - h.j[1] * 0.35, 0).sub(P[5]); v.lerp(t3, rear); v.z *= 1 - rear; } v.z += 0.014 * Math.sin(w2 + 0.5) * gl;
    if (zz > 0) { let low = 9; for (let i = 1; i < 6; i++) low = Math.min(low, P[i].y - deep[i] * 0.9); v.y = lerp(v.y, sole + raise - low + 0.006 * Math.sin(t * 1.1), zz); }
    for (let i = 0; i < 6; i++) P[i].add(v);
    spine[0].position.copy(P[0]); spine[0].quaternion.copy(Q[0]); for (let i = 1; i < 6; i++) spine[i].quaternion.copy(Q[i - 1]).invert().multiply(Q[i]);

    /* ── 다리 ── */
    for (const l of legs) {
      const gk = l.hind ? gh : gf; let jx = 0, jy = 0, has = false, fpsi = 0;
      if (gk > 0.001) {
        // 딛기 · 들기. 발 앞쪽 반은 몸 앞에, 뒤쪽 반은 몸 뒤에
        const u = mod1(walk - l.at), still = (l.at * 2 % 1 - 0.25) * 0.16; // 멈추면 발을 조금 엇갈려 선다
        let fx: number, lift = 0, psi = 0;
        if (u < DUTY) { const s = u / DUTY; fx = A - 2 * A * s; const he = ease(0.72, 1, s); psi = -(l.hind ? 0.62 : 0.55) * he; lift = 0; if (s < 0.1) psi = (l.hind ? 0.06 : 0.12) * (1 - s / 0.1); }
        else { const s = (u - DUTY) / (1 - DUTY), e = s * s * (3 - 2 * s); fx = -A + 2 * A * lerp(s, e, 0.8); lift = (l.hind ? 0.075 : 0.105) * Math.sin(Math.PI * Math.min(1, s * 1.04)) ** 0.9; const a0 = l.hind ? -0.62 : -0.55, mid = l.hind ? -0.62 : -1.1; psi = s < 0.4 ? lerp(a0, mid, ease(0, 0.4, s)) : lerp(mid, l.hind ? 0.06 : 0.12, ease(0.4, 0.97, s)); }
        fx = lerp(still, fx, move); lift *= move; psi *= move;
        // 모래 파기 — 두 앞발을 번갈아 앞으로 뻗어 제 쪽으로 긁는다
        if (dig > 0 && !l.hind) { const q = mod1(t * 1.45 + (l.side > 0 ? 0 : 0.5)), pull = q < 0.5, s = pull ? q / 0.5 : (q - 0.5) / 0.5; fx = lerp(fx, pull ? 0.17 - 0.3 * s : -0.13 + 0.3 * ease(0, 1, s), dig); lift = lerp(lift, pull ? 0 : 0.13 * Math.sin(Math.PI * s), dig); psi = lerp(psi, pull ? -0.35 * s : -0.35 - 0.5 * Math.sin(Math.PI * s) + 0.35 * s, dig); }
        // 어깨뼈가 발을 따라 앞뒤로 미끄러진다(곰의 들썩이는 어깨). 엉덩관절은 거의 그대로
        if (!l.hind) { jx = clampN(fx * 0.4, -0.11, 0.11); jy = -0.12 * Math.abs(fx) + 0.022 * (lift > 0 ? 1 : -0.4) * Math.sin(Math.PI * u) * move; } else jx = fx * 0.06;
        const splay = -turnS * 0.1 * (l.home[0] > 0 ? 1 : -1) * (fx / (A || 1)) * move; // 도는 동안 앞발은 도는 쪽으로 · 뒷발은 반대로 놓는다
        solve(l, l.home[0] + fx, l.home[1] + lift + (l.hind ? lh : lf), l.home[2] + splay * 0.6, psi, jx, jy); W[0] = out[0]; W[1] = out[1]; W[2] = out[2]; W[3] = out[3]; fpsi = out[4]; has = true;
      }
      if (gk < 0.999) {
        let s0: number, s1: number, s2: number, s3: number;
        if (l.hind) {
          // 뒤로 뻗어 끈다 — 좌우가 느리게 엇갈려 흔들리고, 돌 때는 도는 바깥쪽 다리가 조금 벌어진다
          const a = Math.sin(swim * 2 * Math.PI + (l.side > 0 ? 0 : Math.PI)), b = Math.sin(swim * 2 * Math.PI + (l.side > 0 ? 0 : Math.PI) - 0.9);
          s0 = -0.86 + 0.085 * a; s1 = 0.02 + 0.12 * Math.max(0, b) - 0.03; s2 = -1.08 + 0.1 * b; s3 = l.side * -0.04 - turnS * 0.07;
        } else {
          const u = mod1(swim + (l.side > 0 ? 0 : 0.5)), R = l.l1 + l.l2, push = u < 0.55 ? Math.sin((u / 0.55) * Math.PI) : 0;
          // 어깨가 뻗을 때 앞으로, 밀 때 뒤로 실린다
          const sx = stroke(u, 1), jsx = 0.05 * sx; const J = v.set(l.j[0], l.j[1], l.j[2]).applyQuaternion(Q[2]).add(P[2]), x = J.x + R * sx, y = J.y + R * stroke(u, 2), out2 = 0.5 + 0.5 * Math.cos(2 * Math.PI * (u - 0.04)), z = l.home[2] + l.side * (0.035 * push + 0.2 * out2 * out2 - 0.03 * (u > 0.6 && u < 0.95 ? Math.sin(((u - 0.6) / 0.35) * Math.PI) : 0)); // 뻗을 때 어깨 너비 밖으로 내민다(위에서 보이는 넓은 앞발) → 가슴 밑으로 모아 당긴다
          solve(l, x, y, z, 0, jsx, 0, stroke(u, 3)); s0 = out[0]; s1 = out[1]; s2 = out[2]; s3 = out[3]; jx = lerp(jsx, jx, gk); jy *= gk;
        }
        if (has) { W[0] = lerp(s0, W[0], gk); W[1] = lerp(s1, W[1], gk); W[2] = lerp(s2, W[2], gk); W[3] = lerp(s3, W[3], gk); } else { W[0] = s0; W[1] = s1; W[2] = s2; W[3] = s3; }
      }
      // 일어서면 앞발은 가슴 앞에 늘어뜨린다
      if (rear > 0 && !l.hind) { const sw = 0.05 * Math.sin(t * 1.9 + l.side); W[0] = lerp(W[0], -0.78 + sw, rear); W[1] = lerp(W[1], 0.42 - sw, rear); W[2] = lerp(W[2], -1.12, rear); W[3] = lerp(W[3], l.side * 0.05, rear); jx *= 1 - rear; jy *= 1 - rear; }
      let grip = 0;
      if (!l.hind) {
        if (hold > 0) { // 두 앞발로 입가의 것을 양옆에서 움켜쥔다
          const knead = 0.03 * Math.sin(t * 9 + l.side * 1.4); v.set(muzzle * 0.72 + knead, -0.15, 0).applyQuaternion(Q[0]).add(P[0]); const mx = v.x, my = v.y;
          solve(l, mx, my, l.side * 0.1, 0.15, 0.06, 0); for (let k = 0; k < 4; k++) W[k] = lerp(W[k], out[k], hold); jx = lerp(jx, 0.06, hold); jy *= 1 - hold; grip = hold;
        }
        const sw = strikeAt((l.side > 0 ? paws?.l : paws?.r) ?? 0, hit).w;
        if (sw > 0) { const R = l.l1 + l.l2, f = 0.07 * Math.max(0, hit.x); v.set(l.j[0], l.j[1], l.j[2]).applyQuaternion(Q[2]).add(P[2]); solve(l, v.x + R * hit.x, v.y + R * hit.y, l.home[2] * 0.8, 0, f, 0, hit.a); for (let k = 0; k < 4; k++) W[k] = lerp(W[k], out[k], sw); jx = lerp(jx, f, sw); jy *= 1 - sw; grip = Math.max(grip, sw); }
      }
      setLeg(l, W[0], W[1], W[2], W[3], jx, jy, (l.hind ? gk : gk * (1 - rear) * (1 - grip)) * (1 - zz), fpsi);
      if (zz > 0) { // 자는 다리 — 뒷다리와 바깥 앞다리는 배 밑에 접고, 머리 쪽 앞발은 코 위에 얹는다
        const q = Q[l.parent], over = !l.hind && l.side === -side0, k = lay[legs.indexOf(l)]; pi.copy(q).invert(); J.set(l.j[0], l.j[1], l.j[2]).applyQuaternion(q).add(P[l.parent]);
        if (over) t3.set(muzzle * 0.45, 0.15, l.side * 0.02).applyQuaternion(Q[0]).add(P[0]);
        else { t3.set(0, 0, 0); for (const p1 of P) t3.addScaledVector(p1, 1 / 6); const w = l.hind ? 0.62 : 0.7, h = Math.hypot(t3.x - J.x, t3.z - J.z) || 1, d = Math.min(w * h, 0.3) / h; t3.set(lerp(J.x, t3.x, d), sole + raise + (l.hind ? 0.1 : 0.08), lerp(J.z, t3.z, d)); }
        t3.sub(J).applyQuaternion(pi); if (over) pole.set(-0.2, 1, l.side * 0.6); else pole.set(l.hind ? 1 : -1, 0.8, l.side * 0.1); twoBone(t3, l.l1, l.l2, pole, d1, d2, nn); if (nn.z < 0) nn.negate();
        g1.copy(basis(d1, nn, qa)).multiply(k.r1); g2.copy(basis(d2, nn, qa)).multiply(k.r2);
        l.up.quaternion.slerp(g1, zz); l.lo.quaternion.slerp(g1.invert().multiply(g2), zz); l.ft.quaternion.slerp(qa.setFromAxisAngle(Z, over ? -0.9 : l.hind ? -0.3 : 0.2), zz);
      }
    }
  };
}

/** 전용 움직임(바다사자 · 문어 · 게 · 거북 …, 2026-12-04)이 같이 쓰는 작은 도구 — 시계 · 빠르기 재기 · 비틀림 없는 뼈 자세 · 두 뼈 IK */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { WATER_LIGHT } from "./waterlight.ts";

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), clampN = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const ease = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mod1 = (x: number) => ((x % 1) + 1) % 1, lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mx = new T.Matrix4(), bx = new T.Vector3(), by = new T.Vector3(), bz = new T.Vector3();
/** 뼈 방향(dir)과 면의 법선(n)으로 만든 자세 — 비틀림이 없다 */
export function basis(dir: T.Vector3, n: T.Vector3, out: T.Quaternion) {
  bx.copy(dir).normalize(); bz.copy(n).addScaledVector(bx, -n.dot(bx)); if (bz.lengthSq() < 1e-8) bz.set(0, 0, 1).addScaledVector(bx, -bx.z); bz.normalize(); by.crossVectors(bz, bx);
  return out.setFromRotationMatrix(mx.makeBasis(bx, by, bz));
}
/** 한 마리의 시계와 빠르기 — 길이 안 넘기면 화면에서 실제로 움직인 거리로 잰다(몸길이/초) */
export class Pace {
  clock = 0; dt = 0; vel = 0; turn = 0; /** 고르지 않은 이번 프레임의 빠르기(몸길이/초) · 실제로 돈 빠르기(rad/초, + = 앞이 −Z 쪽) — 딛은 발은 이 값 그대로 뒤로 민다(footplant) */ raw = 0; om = 0; /** 고른 도는 빠르기 — 박자용 */ oms = 0; private yaw = NaN; private last = new T.Vector3(); private now = new T.Vector3(); private sc = new T.Vector3(); private seen = false; private lastT = NaN;
  step(inner: T.Object3D, time: number, p: SwimPose, tau = 0.18) {
    this.clock = WATER_LIGHT.aquaTime.value || time; this.dt = p.dt !== undefined ? p.dt : Number.isFinite(this.lastT) ? clampN(this.clock - this.lastT, 0, 0.1) : 0; this.lastT = this.clock;
    inner.updateWorldMatrix(true, false); this.now.setFromMatrixPosition(inner.matrixWorld); this.sc.setFromMatrixScale(inner.matrixWorld);
    let raw = p.speed ?? (this.seen && this.dt > 1e-4 ? this.now.distanceTo(this.last) / (2 * this.sc.x * this.dt) : 0); this.last.copy(this.now); this.seen = true; if (!(raw < 4)) raw = 0;
    this.raw = raw; const m = inner.matrixWorld.elements, yaw = Math.atan2(-m[2], m[0]), dy = yaw - this.yaw; this.om = this.dt > 1e-4 && !Number.isNaN(this.yaw) ? clampN(Math.atan2(Math.sin(dy), Math.cos(dy)) / this.dt, -4, 4) : 0; this.yaw = yaw; this.oms += (this.om - this.oms) * this.ex(0.14);
    this.vel += (raw - this.vel) * this.ex(tau); this.turn += (clampN(p.turn ?? 0, -1.5, 1.5) - this.turn) * this.ex(0.25);
  }
  /** 시상수 tau 로 따라가는 몫 */
  ex(tau: number) { return this.dt > 0 ? 1 - Math.exp(-Math.min(this.dt, 0.1) / tau) : 0; }
}
const E = new T.Vector3(), V = new T.Vector3(), N = new T.Vector3(), PL = new T.Vector3();
/** 두 뼈 IK — 뿌리 자리에서 목표까지(target 은 뿌리 기준 벡터, 같은 좌표). pole 쪽으로 굽는다. 두 마디의 방향을 d1 · d2 에, 굽는 면의 법선을 n 에 */
export function twoBone(target: T.Vector3, l1: number, l2: number, pole: T.Vector3, d1: T.Vector3, d2: T.Vector3, n: T.Vector3) {
  const d = clampN(target.length(), Math.abs(l1 - l2) + 0.02 * (l1 + l2), (l1 + l2) * 0.997); V.copy(target).normalize(); PL.copy(pole).addScaledVector(V, -pole.dot(V)); if (PL.lengthSq() < 1e-8) PL.set(0, 1, 0).addScaledVector(V, -V.y); PL.normalize();
  const ca = clampN((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); E.copy(V).multiplyScalar(l1 * ca).addScaledVector(PL, l1 * Math.sqrt(1 - ca * ca)); d1.copy(E); d2.copy(V).multiplyScalar(d).sub(E);
  N.crossVectors(d1, d2); if (N.lengthSq() < 1e-9) N.crossVectors(PL, V); n.copy(N).normalize();
}
/** 뼈 이름이 다 있나 */
export const hasBones = (inner: T.Object3D, names: readonly string[]) => names.every((n) => !!inner.getObjectByName(n));

/** 남극성게 · 바다돼지의 움직임(2026-12-13) — 예전엔 물고기 몸 물결을 아주 작게 줄여 통째로 흔들었다.
 *   · 성게 — 껍데기는 단단하고 가시만 움직인다: 열 칸의 가시 묶음이 둘레로 물결치며 기울고, 나아갈 땐 앞쪽 아래 가시가 먼저 뻗는다. 몸은 아주 천천히 돈다.
 *   · 바다돼지 — 물이 찬 발 일곱 쌍을 뒤에서 앞으로 물결처럼 든다(좌우 엇갈림). 든 발은 앞으로, 짚은 발은 뒤로 — 짚은 동안 몸이 나아간 만큼만 밀린다. 몸은 꿈틀거리고 등의 돌기가 물살에 늦게 흔들리며, 멈추면 촉수로 진흙을 떠먹는다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/benthic-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clampN, ease, hasBones, mod1, Pace } from "./rigpose.ts";
import { LEG_DUTY, unitOf } from "./legmotion.ts";

export const isUrchinRig = (inner: T.Object3D) => hasBones(inner, ["sec_0_9", "sec_1_9"]);
export const isSeaPigRig = (inner: T.Object3D) => hasBones(inner, ["leg_L7_2", "horn_fL_2", "ten_R"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), TAU = Math.PI * 2;
/** 뼈에 안 묶고 맨 처음 자세에서 잰 가장 낮은 곳 */
const lowest = (inner: T.Object3D) => { let y = 0; inner.traverse((o) => { if (o instanceof T.SkinnedMesh) { const v = new T.Vector3(); for (let i = 0; i < o.geometry.attributes.position.count; i++) y = Math.min(y, o.getVertexPosition(i, v).y); } }); return y; };

export function urchinMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), drop = -unitOf(inner, family) * hug - lowest(inner) + 0.05, secs = [0, 1].flatMap((l) => Array.from({ length: 10 }, (_, s) => { const a = ((s + 0.5) / 10) * TAU; return { b: inner.getObjectByName(`sec_${l}_${s}`)!, l, a, tan: new T.Vector3(-Math.sin(a), 0, Math.cos(a)) }; }));
  const q = new T.Quaternion(), pace = new Pace(), seed = (inner.id % 97) * 0.71;
  return (time, _e, pose) => {
    pace.step(inner, time, (pose ?? {}) as SwimPose, 0.5); const t = pace.clock + seed, go = ease(0.004, 0.05, pace.vel);
    root.position.copy(p0); root.position.y += drop + 0.006 * Math.sin(t * 0.7); root.quaternion.setFromAxisAngle(Y, t * 0.035).multiply(q.setFromAxisAngle(Z, 0.02 * Math.sin(t * 0.5))).multiply(q.setFromAxisAngle(X, 0.02 * Math.sin(t * 0.43 + 1)));
    for (const s of secs) { const w = Math.sin(t * (0.9 + 0.9 * go) - s.a * 2 - s.l * 0.8), tw = Math.sin(t * 0.63 + s.a * 3 + s.l * 1.7); s.b.quaternion.setFromAxisAngle(s.tan, (0.075 + 0.07 * go) * w).multiply(q.setFromAxisAngle(Y, 0.06 * tw)); }
  };
}

export function seaPigMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!, root = bone("spine_0"), p0 = root.position.clone(), unit = unitOf(inner, family), low = lowest(inner), drop = -unit * hug - low, spine = [1, 2, 3].map((i) => bone(`spine_${i}`));
  const legs = (["L", "R"] as const).flatMap((s, k) => Array.from({ length: 7 }, (_, i) => { const a = bone(`leg_${s}${i + 1}_1`), b = bone(`leg_${s}${i + 1}_2`); return { a, b, side: k ? -1 : 1, ph: mod1((6 - i) * 0.17 + k * 0.5) }; })), H = Math.max(0.2, -low * 0.72); // 발뿌리에서 바닥까지
  const horns = ["fL", "fR", "bL", "bR"].map((n, i) => ({ a: bone(`horn_${n}_1`), b: bone(`horn_${n}_2`), s: i * 1.6 })), ten = [bone("ten_L"), bone("ten_R")];
  const q = new T.Quaternion(), pace = new Pace(), seed = (inner.id % 97) * 0.71; let walk = (inner.id % 13) / 13, drag = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.3); const { dt, vel, turn } = pace, t = pace.clock + seed, tr = clampN(turn, -1.1, 1.1), V = vel * unit, go = ease(0.004, 0.04, vel), stride = clampN(0.06 + 0.5 * V, 0.06, 0.26); walk = mod1(walk + clampN(V / stride, 0, 2.4) * dt); drag += (clampN(vel * 2.5, 0, 0.5) - drag) * pace.ex(0.8);
    const half = (stride * LEG_DUTY) / 2; // 짚은 동안 앞뒤로 이만큼
    root.position.copy(p0); root.position.y += drop + 0.008 * Math.sin(t * 0.9) + 0.006 * go * Math.sin(walk * TAU * 2); root.quaternion.setFromAxisAngle(Y, tr * 0.1 + 0.02 * Math.sin(t * 0.4)).multiply(q.setFromAxisAngle(Z, 0.015 * Math.sin(t * 0.6))).multiply(q.setFromAxisAngle(X, 0.02 * go * Math.sin(walk * TAU)));
    spine.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, -tr * 0.1).multiply(q.setFromAxisAngle(Z, (0.016 + 0.02 * go) * Math.sin(walk * TAU - i * 0.9) + 0.012 * Math.sin(t * 0.8 - i))));
    for (const l of legs) { const u = mod1(walk - l.ph), st = u < LEG_DUTY, k = st ? u / LEG_DUTY : (u - LEG_DUTY) / (1 - LEG_DUTY), x = st ? half * (1 - 2 * k) : half * (2 * (k * k * (3 - 2 * k)) - 1), lift = st ? 0 : Math.sin(Math.PI * k), sw = Math.atan2(x, H) * go, up = (0.3 * lift * go + 0.03 * (1 - go) * Math.max(0, Math.sin(t * 0.7 + l.ph * TAU))) * l.side; l.a.quaternion.setFromAxisAngle(Z, sw).multiply(q.setFromAxisAngle(X, -up)); l.b.quaternion.setFromAxisAngle(Z, -0.35 * sw + 0.12 * lift * go).multiply(q.setFromAxisAngle(X, -0.6 * up)); }
    for (const h of horns) { const w = Math.sin(t * 0.8 + h.s), w2 = Math.sin(t * 0.57 + h.s * 1.7); h.a.quaternion.setFromAxisAngle(Z, 0.22 * drag + 0.07 * w).multiply(q.setFromAxisAngle(X, 0.06 * w2)); h.b.quaternion.setFromAxisAngle(Z, 0.25 * drag + 0.11 * Math.sin(t * 0.8 + h.s - 0.9)).multiply(q.setFromAxisAngle(X, 0.1 * Math.sin(t * 0.57 + h.s * 1.7 - 0.8))); }
    ten.forEach((b, i) => { const f = Math.sin(t * 1.5 + i * Math.PI); b.quaternion.setFromAxisAngle(Z, -0.12 * (1 - 0.5 * go) * (0.6 + f)).multiply(q.setFromAxisAngle(Y, (i ? -1 : 1) * (0.1 + 0.16 * f))); });
  };
}

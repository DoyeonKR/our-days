/** 고래류 열한 종의 헤엄(2026-12-04 — 갈라파고스 셋, 같은 날 밤 나머지 여덟) — 예전 고래류 갈래는 꼬리가 몸길이의 몇 % 만 까딱여 멈춘 채 미끄러지는 것처럼 보였다.
 *   · 몸을 위아래로 물결친다. 머리는 거의 가만히, 꼬리자루로 갈수록 크게(꼬리 끝이 몸길이의 약 20% 를 오르내린다). 수평 꼬리지느러미는 올라갈 땐 앞을 들고 내려갈 땐 숙여 늘 물을 뒤로 민다(관절 tail_1).
 *   · 몇 번 차고 미끄러진다(큰 고래일수록 느리게 차고 길게 미끄러진다). 빨라지면 자주 찬다.
 *   · 돌 땐 안쪽으로 몸을 기울이고 허리로 휜다. 가슴지느러미는 젓지 않고 방향타로 — 안쪽은 내리고 바깥쪽은 든다. 돌고래는 가끔 모로 누워 위를 보거나 한 바퀴 구른다.
 *  뼈는 design/aqua3d-review/galapagos/sculpt/cetaceans-build.mjs · whales-build.mjs(spine_0 ~ 5 + tail_1). 큰돌고래 · 벨루가는 예전 몸에 관절만 더했다(whales/fluke-joint.mjs). */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

const FAMILY: Record<string, { /** 1초에 차는 수 — 느릴 때 · 빠르기(몸길이/초)마다 더 */ f: [number, number]; /** 차는 폭 */ a: number; /** 차고 미끄러지는 한 바퀴(초) · 차는 몫 */ bout: [number, number]; /** 가끔 구르기(초 간격, 0 이면 안 함) */ roll: number; /** 고개 돌리기(벨루가는 목뼈가 안 붙어 있어 고개를 돌린다) */ look?: number }> = {
  spotted_dolphin: { f: [0.75, 1.25], a: 1, bout: [4.6, 0.66], roll: 26 }, pilot_whale: { f: [0.42, 0.95], a: 0.95, bout: [8.5, 0.62], roll: 0 }, brydes_whale: { f: [0.22, 0.8], a: 0.9, bout: [15, 0.6], roll: 0 },
  bottlenose_dolphin: { f: [0.8, 1.3], a: 1, bout: [4.2, 0.66], roll: 24 }, beluga: { f: [0.46, 0.95], a: 0.85, bout: [7, 0.62], roll: 48, look: 0.42 }, orca: { f: [0.45, 0.95], a: 0.94, bout: [8, 0.64], roll: 0 }, minke_whale: { f: [0.34, 0.9], a: 0.9, bout: [10, 0.62], roll: 0 },
  gray_whale: { f: [0.24, 0.8], a: 0.9, bout: [13, 0.6], roll: 0 }, humpback_whale: { f: [0.23, 0.8], a: 0.95, bout: [13.5, 0.6], roll: 0 }, sperm_whale: { f: [0.21, 0.78], a: 0.86, bout: [14.5, 0.6], roll: 0 }, blue_whale: { f: [0.17, 0.75], a: 0.86, bout: [17, 0.6], roll: 0 },
};
export const isCetaceanRig = (inner: T.Object3D, family: string) => family in FAMILY && hasBones(inner, ["spine_5", "tail_1", "fin_L_tip"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), WAVE = 2.35;
/** 자리 x(머리 1 → 꼬리 −1)에서 위아래로 흔들리는 폭(모델 단위, 몸길이 2) */
const width = (x: number) => { const s = clamp01((1 - x) / 2); return 2 * (0.016 - 0.042 * s + 0.128 * s * s); };

export function cetaceanMotion(inner: T.Group, family: string): (time: number, effort: number, pose?: SwimPose) => void {
  const K = FAMILY[family], spine = ["spine_0", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5", "tail_1"].map((n) => inner.getObjectByName(n)!), off = spine.map((b) => b.position.clone()), N = spine.length, xs: number[] = [], ys: number[] = []; { const p = new T.Vector3(); for (const o of off) { p.add(o); xs.push(p.x); ys.push(p.y); } }
  const fins = (["L", "R"] as const).map((s, i) => ({ side: i ? -1 : 1, a: inner.getObjectByName(`fin_${s}`)!, b: inner.getObjectByName(`fin_${s}_tip`)! })), Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), q = new T.Quaternion(), g = new T.Quaternion(), c = new T.Vector3(), pace = new Pace(), ph = (inner.id % 97) * 0.53; let w = ph, power = 1, bank = 0, roll = 0, wait = (K.roll || 1) * (0.4 + mod1(ph));
  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.35); const { dt, vel } = pace, clk = pace.clock + ph, turn = clampN(pace.turn, -1.2, 1.2) * (p.arch ? 1 - p.arch : 1), arch = p.arch ?? 0, amp = clampN((p.amp ?? 1) * 1.1, 0.4, 1);
    const on = mod1(clk / K.bout[0]) < K.bout[1] || vel > 0.8 ? 1 : 0; power += (on - power) * pace.ex(0.45); w += dt * Math.PI * 2 * Math.min(2.6, lerp(0.5, 1, power) * (K.f[0] + K.f[1] * vel));
    const A = K.a * amp * lerp(0.16, 1, power) * lerp(0.78, 1.12, clamp01(vel)), y = (x: number) => A * width(x) * Math.sin(w + WAVE * x);
    bank += (turn - bank) * pace.ex(0.5); if (K.roll && dt > 0) { wait -= dt * (vel > 0.15 && Math.abs(turn) < 0.4 ? 1 : 0.2); if (wait < 0 && roll <= 0) { roll = 1e-4; wait = K.roll * (0.8 + 0.7 * mod1(clk * 7.3)); } if (roll > 0) { roll += dt / 3.2; if (roll >= 1) roll = 0; } }
    const spin = roll > 0 ? (mod1(ph * 3.1) < 0.5 ? Math.PI * 2 * ease(0.05, 0.95, roll) : 1.35 * ease(0, 0.25, roll) * (1 - ease(0.72, 1, roll))) : 0; // 한 바퀴 구르거나 모로 누워 위를 본다
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), slope = i < N - 1 ? (y(xs[i]) - y(xs[i + 1])) / (xs[i] - xs[i + 1]) : 1.25 * (y(-0.9) - y(-0.98)) / 0.08;
      Q[i].setFromAxisAngle(Y, turn * [0.42, 0.26, 0.1, -0.06, -0.2, -0.32, -0.4][i] + 0.012 * Math.sin(clk * 0.6 - k * 2) + (i === 0 && K.look ? K.look * Math.sin(clk * 0.43) * ease(-0.3, 0.5, Math.sin(clk * 0.19 + 1)) : 0)).multiply(q.setFromAxisAngle(Z, Math.atan(slope) + arch * 0.62 * clampN(xs[i] - 0.05, -0.8, 0.8)));
    }
    P[0].set(0, 0, 0); for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    c.set((xs[2] + xs[3]) / 2, (ys[2] + ys[3]) / 2 + y((xs[2] + xs[3]) / 2), 0).sub(P[2].clone().add(P[3]).multiplyScalar(0.5)); g.setFromAxisAngle(X, -bank * 0.55 + spin);
    for (let i = 0; i < N; i++) { P[i].add(c).applyQuaternion(g); Q[i].premultiply(g); }
    spine[0].position.copy(P[0]); spine[0].quaternion.copy(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(q.copy(Q[i - 1]).invert()).multiply(Q[i]);
    for (const f of fins) { const inside = f.side * turn, slow = 1 - ease(0.05, 0.3, vel); f.a.quaternion.setFromAxisAngle(X, f.side * (0.1 * Math.sin(w * 0.5 + 0.5) * A - 0.28 * inside + 0.16 * slow * Math.sin(clk * 0.8 + f.side))).multiply(q.setFromAxisAngle(Y, f.side * (0.12 * slow - 0.1 * clamp01(vel)))).multiply(g.setFromAxisAngle(Z, 0.18 * inside)); f.b.quaternion.setFromAxisAngle(X, f.side * (0.08 * Math.sin(w * 0.5 - 0.3) * A - 0.14 * inside)); }
  };
}

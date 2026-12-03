/** 등 · 뒷지느러미 살 관절이 있는 물고기의 지느러미(2026-12-04) — 몸통의 헤엄은 glb.fishMotion 의 보통 길 그대로, 지느러미만 덧입힌다.
 *   · 쥐치(clown · picasso_triggerfish) — 몸은 굳힌 채 등 · 뒷지느러미를 같은 쪽으로 물결쳐 나간다. 멈추면 작게 떨어 제자리를 지키고, 앞의 굵은 등가시(trig)는 눕혀 두었다가 쉬거나 놀랄 때 세운다.
 *   · 가시복 — 등 · 뒷지느러미를 좌우로 같이 펄럭인다(살 관절이 짧아 물결보다 펄럭임).
 *   · 돛새치 — 빨리 헤엄칠 땐 돛을 눕혀 등에 붙이고, 느려지거나 돌 때 · 먹이 때 활짝 세운다. 세운 돛은 물살에 일렁인다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/fishkit.mjs 의 rig(dor_1 ~ · ana_1 ~ · trig_1 · sail_1 ~, 앞에서 뒤로) */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, lerp, Pace } from "./rigpose.ts";

const X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
const row = (inner: T.Object3D, name: string) => { const out: T.Object3D[] = []; for (let i = 1; ; i++) { const b = inner.getObjectByName(`${name}_${i}`); if (!b) return out; out.push(b); } };
export function finOverlay(inner: T.Object3D): ((time: number, pose?: SwimPose) => void) | null {
  const dor = row(inner, "dor"), ana = row(inner, "ana"), sail = row(inner, "sail"), trig = row(inner, "trig"); if (!dor.length && !ana.length && !sail.length) return null;
  const pace = new Pace(), q = new T.Quaternion(), seed = (inner.id % 97) * 0.61, wave = trig.length ? 0.95 : 0.35; let w = seed, up = 0.6, lay = 0.2, A = 0.4;
  return (time, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.25); const { dt, vel, turn } = pace, t = pace.clock + seed, tr = clampN(turn, -1.2, 1.2), feed = clamp01(p.feed ?? 0), startled = ease(1.2, 2, p.effort ?? 1);
    // 빠를수록 크고 잦게 물결친다 — 멈춰 있어도 작게 떤다
    A += (lerp(0.2, 0.58, ease(0.02, 0.35, vel)) - A) * pace.ex(0.3); w += dt * Math.PI * 2 * (1.1 + 2.6 * clamp01(vel * 1.6));
    const ripple = (b: T.Object3D, i: number, side: 1 | -1) => b.quaternion.setFromAxisAngle(X, side * (A * Math.sin(w - i * wave) + tr * 0.22)).multiply(q.setFromAxisAngle(Z, side * 0.12 * ease(0.2, 0.8, vel)));
    dor.forEach((b, i) => ripple(b, i, 1)); ana.forEach((b, i) => ripple(b, i, -1)); // 아래로 뻗은 지느러미라 같은 쪽으로 눕히려면 반대로 돈다
    if (trig.length) { const want = Math.max(startled, feed * 0.6, ease(0.62, 0.8, Math.sin(t * 0.33)) * (1 - ease(0.1, 0.3, vel))); up += (want - up) * pace.ex(0.22); trig[0].quaternion.setFromAxisAngle(Z, lerp(1.18, 0, up)); }
    if (sail.length) {
      const open = clamp01(1 - ease(0.45, 1, vel) + 0.9 * Math.abs(tr) + feed + 0.35 * Math.sin(t * 0.21) * ease(0.2, 0.5, vel)); lay += (1 - open - lay) * pace.ex(0.5); const n = sail.length - 1;
      sail.forEach((b, i) => { const k = i / n; b.quaternion.setFromAxisAngle(X, (0.05 + 0.1 * (1 - lay)) * Math.sin(t * 2.1 - i * 0.8) * (0.4 + 0.6 * k) - tr * 0.08).multiply(q.setFromAxisAngle(Z, lerp(0, lerp(1.28, 1.0, k), lay) + 0.03 * Math.sin(t * 1.3 - i * 0.6))); });
    }
  };
}

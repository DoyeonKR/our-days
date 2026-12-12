/** 레드립 배트피시 · 피그미해마 · 나뭇잎해룡의 움직임(2026-12-04).
 *   · 배트피시 — 헤엄을 거의 안 치고 바닥을 걷는다. 배지느러미 · 가슴지느러미 넷을 다리처럼 짚고(발은 안 미끄러진다 — legmotion 의 Walker), 걸을 때마다 몸과 꼬리가 좌우로 씰룩인다.
 *   · 피그미해마 — 몸을 세우고 등지느러미를 빠르게 떨어 떠다닌다. 나아갈 때만 앞으로 조금 숙이고, 꼬리를 감았다 풀었다 하며 고개를 까딱인다.
 *   · 나뭇잎해룡 — 몸은 거의 안 휘고 잎이 물살에 늦게 끌린다(빠를수록 뒤로 눕는다). 등 · 가슴지느러미만 파르르 떤다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/oddfish-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";
import { farOf, legsOf, sizeOf, unitOf, Walker } from "./legmotion.ts";

export const isBatfishRig = (inner: T.Object3D) => hasBones(inner, ["hip_L2", "foot_R2", "spine_4"]) && !inner.getObjectByName("hip_L3");
export const isSeahorseRig = (inner: T.Object3D) => hasBones(inner, ["tail_8", "head", "df_3"]);
export const isSeadragonRig = (inner: T.Object3D) => hasBones(inner, ["leaf_16_2", "tail_5", "df_3"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);

export function batfishMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const unit = unitOf(inner, family), root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), legs = legsOf(inner, 2, farOf(inner)), foot = legs.reduce((m, l) => Math.min(m, l.home.y), 0), drop = -unit * hug - foot - p0.y, k = sizeOf(legs[2], 0.665), W = new Walker(legs, foot, 0.05 * k, 0.26 * k), tail = [1, 2, 3, 4].map((i) => inner.getObjectByName(`spine_${i}`)!);
  const base = new T.Quaternion(), body = new T.Quaternion(), q = new T.Quaternion(), pos = new T.Vector3(), wq = new T.Quaternion(), fwd = new T.Vector3(), pace = new Pace(), ph = (inner.id % 97) * 0.41; let last = NaN, dash = 0, swim = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.16); const { dt, vel, turn } = pace, clk = pace.clock + ph, V = vel * unit, tr = clampN(turn, -1.1, 1.1); dash += (ease(0.6, 1.1, vel) - dash) * pace.ex(0.15); swim = mod1(swim + (1 + 2 * vel) * dt);
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), dy = head - last, om = dt > 0 && !Number.isNaN(last) ? clampN(Math.atan2(Math.sin(dy), Math.cos(dy)) / dt, -4, 4) : 0; last = head;
    W.step(dt, V * (1 - dash), -om * p0.x, om, 0); const w = W.walk * Math.PI * 2, go = ease(0.01, 0.08, vel) * (1 - dash), rest = 1 - ease(0.01, 0.06, vel), low = 0.045 * k * rest * ease(0.1, 0.8, Math.sin(clk * 0.27)); // 쉬면 배를 깔았다 일어선다
    pos.copy(p0); pos.y += drop - low + 0.008 * go * Math.sin(w * 2) + 0.05 * dash; body.setFromAxisAngle(Y, 0.075 * go * Math.sin(w + 0.4) + 0.03 * rest * Math.sin(clk * 0.5)).multiply(q.setFromAxisAngle(Z, 0.05 + 0.03 * rest * Math.sin(clk * 0.62))).multiply(q.setFromAxisAngle(X, 0.06 * go * Math.sin(w) - tr * 0.06));
    root.position.copy(pos); root.quaternion.copy(body); pos.y -= drop; pos.sub(p0); W.fit(body, pos, base, dash * 0.8, (_, i) => (rest > 0.6 && i === Math.floor(mod1(clk / 12) * 4) ? 0.035 * k * Math.max(0, Math.sin(clk * 4)) * rest : 0));
    tail.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, -tr * 0.12 - 0.13 * go * Math.sin(w + 0.4 - i * 0.5) + 0.035 * rest * Math.sin(clk * 0.8 - i * 0.7) + 0.26 * dash * Math.sin(swim * Math.PI * 2 - i * 0.9)));
  };
}

export function seahorseMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!, root = bone("spine_0"), stand = new T.Quaternion().setFromAxisAngle(Z, Math.PI / 2), p0 = root.position.clone(), neck = bone("neck_1"), headB = bone("head"), tail = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => bone(`tail_${i}`)), df = [1, 2, 3].map((i) => bone(`df_${i}`)), fins = [bone("fin_L"), bone("fin_R")];
  const q = new T.Quaternion(), g = new T.Quaternion(), pace = new Pace(), seed = (inner.id % 97) * 0.71; const lay = new T.Quaternion(); let f = seed, lean = 0, grip = 0.5;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.4); const { dt, vel, turn } = pace, t = pace.clock + seed, go = ease(0.01, 0.16, vel), tr = clampN(turn, -1.1, 1.1); lean += (0.1 + 0.34 * go - lean) * pace.ex(0.7); grip += ((go > 0.5 ? 0.25 : 0.5 + 0.5 * Math.sin(t * 0.23)) - grip) * pace.ex(1.4); f += dt * Math.PI * 2 * (3.4 + 2.6 * go);
    // 저장은 누워 있다(머리 +x) — 세우고(90°) 나아가는 쪽으로 숙인다
    g.setFromAxisAngle(Y, 0.06 * Math.sin(t * 0.4) + tr * 0.1).multiply(q.setFromAxisAngle(X, 0.05 * Math.sin(t * 0.55) - tr * 0.1)).multiply(q.setFromAxisAngle(Z, -lean + 0.03 * Math.sin(t * 0.8))).multiply(stand); root.quaternion.copy(g); root.position.copy(p0).applyQuaternion(g); root.position.y += 0.035 * Math.sin(t * 0.8) + 0.004 * Math.sin(f * 0.5);
    if (inner.rotation.z) { lay.setFromAxisAngle(Z, -inner.rotation.z); root.quaternion.premultiply(lay); root.position.applyQuaternion(lay); } // 해마(2026-12-13)는 엔진이 이미 세웠다(glbUpright) — 두 번 서지 않게 그만큼 되돌린다
    neck.quaternion.setFromAxisAngle(Z, 0.4 * lean + 0.05 * Math.sin(t * 0.62)); headB.quaternion.setFromAxisAngle(Z, 0.35 * lean + 0.09 * Math.sin(t * 0.62 - 0.6) - 0.22 * clamp01(p.feed ?? 0) * Math.max(0, Math.sin(t * 3))).multiply(q.setFromAxisAngle(X, 0.2 * Math.sin(t * 0.37) + tr * 0.25));
    tail.forEach((b, i) => { const k = i / 7; b.quaternion.setFromAxisAngle(Z, lerp(-0.34, 0.13, grip) * lerp(0.35, 1, k) + 0.05 * Math.sin(t * 0.7 - i * 0.55)).multiply(q.setFromAxisAngle(Y, 0.04 * Math.sin(t * 0.5 - i * 0.6))); });
    df.forEach((b, i) => b.quaternion.setFromAxisAngle(X, 0.42 * Math.sin(f - i * 1.5))); fins.forEach((b, i) => b.quaternion.setFromAxisAngle(X, (i ? -1 : 1) * (0.15 + 0.38 * Math.sin(f * 1.2 + i))));
  };
}

export function seadragonMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!, root = bone("spine_0"), p0 = root.position.clone(), neck = bone("neck_1"), s1 = bone("spine_1"), s2 = bone("spine_2"), tail = [1, 2, 3, 4, 5].map((i) => bone(`tail_${i}`)), df = [1, 2, 3].map((i) => bone(`df_${i}`)), fins = [bone("fin_L"), bone("fin_R")];
  const leaf = Array.from({ length: 16 }, (_, i) => { const a = bone(`leaf_${i + 1}_1`), b = bone(`leaf_${i + 1}_2`), d = b.position.clone().normalize(), drag = d.clone().cross(new T.Vector3(-1, 0, 0)); if (drag.lengthSq() < 1e-3) drag.set(0, 0, 1); drag.normalize(); return { a, b, drag, side: d.clone().cross(drag).normalize(), wag: drag.clone(), s: i * 1.37, v: 0, u: 0 }; });
  const q = new T.Quaternion(), pace = new Pace(), seed = (inner.id % 97) * 0.71; let f = seed, pull = 0, tw = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.3); const { dt, vel, turn } = pace, t = pace.clock + seed, tr = clampN(turn, -1.1, 1.1); pull += (clamp01(vel * 2.4) - pull) * pace.ex(0.7); tw += (tr - tw) * pace.ex(0.6); f += dt * Math.PI * 2 * (3 + 2.6 * clamp01(vel * 3));
    root.quaternion.setFromAxisAngle(Y, 0.05 * Math.sin(t * 0.36)).multiply(q.setFromAxisAngle(Z, 0.05 * Math.sin(t * 0.5) + 0.04)).multiply(q.setFromAxisAngle(X, 0.07 * Math.sin(t * 0.43) - tr * 0.16)); root.position.copy(p0); root.position.y += 0.03 * Math.sin(t * 0.62);
    s2.quaternion.setFromAxisAngle(Y, tr * 0.1); s1.quaternion.setFromAxisAngle(Y, tr * 0.12).multiply(q.setFromAxisAngle(Z, 0.04 * Math.sin(t * 0.5 - 0.5))); neck.quaternion.setFromAxisAngle(Y, tr * 0.2 + 0.1 * Math.sin(t * 0.31)).multiply(q.setFromAxisAngle(Z, 0.07 * Math.sin(t * 0.47 - 1) - 0.18 * clamp01(p.feed ?? 0) * Math.max(0, Math.sin(t * 2.6))));
    tail.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, -tr * 0.1 + 0.035 * Math.sin(t * 0.8 - i * 0.6)).multiply(q.setFromAxisAngle(Z, 0.05 * Math.sin(t * 0.45 - i * 0.5) - 0.05 * pull)));
    for (const l of leaf) { const w = Math.sin(t * 0.95 + l.s), w2 = Math.sin(t * 1.6 + l.s * 2.3), a = 0.3 * pull + 0.1 * w, b = 0.2 * pull + 0.15 * Math.sin(t * 0.95 + l.s - 0.9), c = 0.11 * w2 - tw * 0.2; l.a.quaternion.setFromAxisAngle(l.drag, a).multiply(q.setFromAxisAngle(l.side, c)); l.b.quaternion.setFromAxisAngle(l.drag, b).multiply(q.setFromAxisAngle(l.side, 0.14 * Math.sin(t * 1.6 + l.s * 2.3 - 1))); }
    df.forEach((b, i) => b.quaternion.setFromAxisAngle(X, 0.4 * Math.sin(f - i * 1.5))); fins.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, (i ? -1 : 1) * (0.1 + 0.35 * Math.sin(f * 1.15 + i))));
  };
}

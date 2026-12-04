/** 클리오네의 움직임(2026-12-05) — 예전엔 몸 전체가 한 덩어리로 흔들리고 날개는 굳어 있었다.
 *   · 날개(익족) 둘을 등 쪽 · 배 쪽으로 크게 젓는다. 뿌리가 먼저, 끝이 늦게 따라오고, 내려갈 때와 올라갈 때 앞 가장자리를 먼저 숙여 늘 물을 아래로 민다(팔자 젓기).
 *   · 몇 초 젓다가 날개를 V 로 들고 가만히 가라앉는다. 먹이를 보거나 빨리 갈 땐 박자가 빨라진다.
 *   · 젓는 박자마다 몸이 조금 떠올랐다 내려앉고, 꼬리 끝과 더듬이가 늦게 흔들린다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/jelly-build.mjs 의 clione. 모델은 머리 +x · 날개 좌우 ±y · 등배 ±z(엔진이 glbUpright 로 세운다) */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, Pace } from "./rigpose.ts";

export const isClioneRig = (inner: T.Object3D) => hasBones(inner, ["ala_L_3", "horn_R_2"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);

export function clioneMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!, root = bone("spine_0"), p0 = root.position.clone(), head = bone("head"), tail = [bone("tail_1"), bone("tail_2")];
  const wings = (["L", "R"] as const).map((s) => ({ s: s === "L" ? 1 : -1, b: [1, 2, 3].map((j) => bone(`ala_${s}_${j}`)) })), horns = (["L", "R"] as const).map((s) => ({ s: s === "L" ? 1 : -1, b: [1, 2].map((j) => bone(`horn_${s}_${j}`)) }));
  const q = new T.Quaternion(), q2 = new T.Quaternion(), pace = new Pace(), seed = (inner.id % 89) * 0.83; let f = seed * 2, beat = 1, lean = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.4); const { dt, vel, turn } = pace, t = pace.clock + seed, go = ease(0.02, 0.3, vel), feed = clamp01(p.feed ?? 0), tr = clampN(turn, -1.1, 1.1);
    // 젓기 ↔ 날개를 들고 가라앉기
    const want = Math.max(go, feed, ease(-0.62, -0.3, Math.sin(t * 0.37) + 0.35 * Math.sin(t * 0.83 + 1))); beat += (want - beat) * pace.ex(0.35); lean += (0.28 * go - lean) * pace.ex(0.8);
    f += dt * Math.PI * 2 * lerp(0.7, 1.35 + 0.8 * go + 0.9 * feed, beat); const A = 0.1 + 0.84 * beat, hold = (1 - beat) * 0.55;
    for (const w of wings) for (let j = 0; j < 3; j++) {
      const ph = f - j * 0.75, a = j === 0 ? A * Math.sin(ph) + hold : (j === 1 ? 0.42 : 0.36) * A * Math.sin(ph) + hold * 0.25;
      // 앞 가장자리(+x)를 젓는 쪽으로 먼저 숙인다
      w.b[j].quaternion.setFromAxisAngle(X, a * w.s); w.b[j].quaternion.multiply(q.setFromAxisAngle(Y, -(j === 0 ? 0.46 : 0.16) * A * Math.cos(ph)));
    }
    // 몸 — 저을 때마다 떠오르고, 아주 천천히 몸을 돌려 날개를 보인다
    root.position.copy(p0); root.position.x += 0.035 * beat * Math.cos(f * 2 - 0.9) + 0.03 * Math.sin(t * 0.37);
    root.quaternion.setFromAxisAngle(X, 0.42 * Math.sin(t * 0.17) + 0.18 * Math.sin(t * 0.41) - tr * 0.2).multiply(q.setFromAxisAngle(Y, 0.07 * beat * Math.sin(f - 2.6) + 0.06 * Math.sin(t * 0.29))).premultiply(q2.setFromAxisAngle(Z, -lean + 0.05 * Math.sin(t * 0.33)));
    head.quaternion.setFromAxisAngle(Y, -0.08 * beat * Math.sin(f - 3.1) + 0.06 * Math.sin(t * 0.47)).multiply(q.setFromAxisAngle(Z, 0.5 * lean + 0.07 * Math.sin(t * 0.39 + 2)));
    tail.forEach((b, i) => b.quaternion.setFromAxisAngle(Y, (0.07 + 0.05 * i) * beat * Math.sin(f - 3.4 - i * 0.8) + 0.05 * Math.sin(t * 0.53 - i)).multiply(q.setFromAxisAngle(Z, 0.35 * lean + 0.06 * Math.sin(t * 0.61 - i * 0.9))));
    for (const h of horns) h.b.forEach((b, j) => b.quaternion.setFromAxisAngle(Z, h.s * (0.06 * Math.sin(t * 0.9 - j * 0.7 + h.s) - 0.16 * feed)).multiply(q.setFromAxisAngle(Y, 0.1 * beat * Math.sin(f - 3.6 - j * 0.6) + 0.07 * Math.sin(t * 0.7 + h.s * 1.3))));
  };
}

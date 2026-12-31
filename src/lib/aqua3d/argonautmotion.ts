/** 조개낙지(Argonauta)의 움직임 — 깔때기로 물을 뿜을 때마다 톡 튀어 나가고 다음 박자까지 미끄러지며 조금 가라앉는다. 껍데기가 앞이고 머리와 팔은 뒤에 끌린다(앵무조개처럼 몸을 돌려 놓는다 — 길은 늘 +x 로 간다). 먹이를 볼 땐 머리를 앞으로 돌린다.
 *   · 껍데기 — 뿜는 순간 뒤로 젖혔다 천천히 돌아오며 까딱인다
 *   · 막(등 쪽 두 팔) — 부챗살 여섯이 머리 쪽부터 차례로 들렸다 붙으며 껍데기를 쓰다듬는다. 껍데기 안으로는 파고들지 않게 늘 바깥으로만 든다
 *   · 끌리는 두 팔 — 뿜을 때 뒤로 곧게 펴지고 미끄러지는 동안 느슨히 처진다
 *   치어는 껍데기 · 막이 없는 작은 문어다 — 외투막을 조이며 뿜고 여덟 팔이 모였다 펴진다
 *   뼈는 design/aqua3d-review/cape/argonaut-build.mjs. 프레임마다 새 객체를 만들지 않는다 */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

export const WEB = 6, ARGO_SEG = 5;
export const isArgonautRig = (inner: T.Object3D) => hasBones(inner, ["shell", "funnel", "mantle_1", "arm_L4_5", "arm_R2_5"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
/** 물 뿜기 한 박자(0 ~ 1) — 앞 0.3 에 뿜는다 */
export const jetPush = (beat: number) => (beat < 0.3 ? Math.sin((beat / 0.3) * Math.PI) : 0);
/** 고른 빠르기로 갈 때보다 앞선 자리 — 뿜는 동안 확 나가고 나머지 동안 천천히 따라잡힌다(한 바퀴 뒤 0) */
export const jetSurge = (beat: number) => ease(0, 0.42, beat) - beat - 0.29;

export function argonautMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const get = (n: string) => inner.getObjectByName(n)!, root = get("spine_0"), p0 = root.position.clone(), shell = get("shell"), mantle = get("mantle_1"), head = get("head"), fun = get("funnel"), web0 = inner.getObjectByName("web_root"), bare = !web0;
  // 막 — 부챗살마다 껍데기에서 떨어지는 축(살에 수직, 바깥으로만)
  const webs = web0 ? ([["L", 1], ["R", -1]] as const).flatMap(([s, side]) => Array.from({ length: WEB }, (_, k) => { const b = get(`web_${s}${k + 1}`), d = b.position.clone().sub(web0.position).setZ(0).normalize(); return { b, side, k, lift: d.cross(Z).multiplyScalar(side) }; })) : [];
  const arms = ([["L", 1], ["R", -1]] as const).flatMap(([s, side]) => [1, 2, 3, 4].filter((i) => !!inner.getObjectByName(`arm_${s}${i}_1`)).map((i) => ({ side, i, b: Array.from({ length: ARGO_SEG }, (_, k) => get(`arm_${s}${i}_${k + 1}`)), seed: i * 1.7 + (side > 0 ? 0 : 2.3) })));
  const q = new T.Quaternion(), pace = new Pace(), ph = (inner.id % 97) * 0.41, spin = inner.id & 1 ? 1 : -1; let face = 1, beat = mod1(ph), feedS = 0, lowS = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.4); const { dt, vel } = pace, turn = clampN(pace.turn, -1, 1), clk = pace.clock + ph;
    feedS += (clamp01(p.feed ?? 0) - feedS) * pace.ex(0.7); lowS += (Math.max(clamp01(p.sleep ?? 0), clamp01(p.ground ?? 0) * 0.7) - lowS) * pace.ex(0.9);
    // 껍데기(치어는 외투막)가 앞. 먹이를 볼 땐 머리가 앞 — 돌아서는 데 3초쯤
    const want = feedS > 0.3 ? 0 : 1; face += clampN(want - face, -dt / 3, dt / 3); const f = ease(0, 1, face), dir = 1 - 2 * f;
    beat = mod1(beat + lerp(0.5 + 1.0 * Math.min(vel, 1.4), 0.24, lowS) * dt * (bare ? 1.35 : 1)); const push = jetPush(beat), surge = jetSurge(beat), late = jetPush(mod1(beat - 0.1)), k = (0.5 + 0.5 * clamp01(vel * 3)) * (1 - 0.65 * lowS);
    const nod = k * (0.15 * Math.sin((beat - 0.16) * Math.PI * 2) - 0.07 * push) + 0.045 * Math.sin(clk * 0.57);
    root.quaternion.setFromAxisAngle(Y, Math.PI * f * spin + 0.06 * Math.sin(clk * 0.37)).multiply(q.setFromAxisAngle(Z, nod)).multiply(q.setFromAxisAngle(X, turn * 0.16 * dir + 0.04 * Math.sin(clk * 0.49)));
    root.position.copy(p0); root.position.x += 0.17 * k * surge; root.position.y += 0.075 * k * surge + 0.025 * Math.sin(clk * 0.71);
    shell.quaternion.setFromAxisAngle(Z, 0.035 * k * Math.sin((beat - 0.3) * Math.PI * 2)); // 껍데기는 몸보다 한 박자 늦게 까딱인다
    // 몸 — 뿜을 때 외투막이 조이고 머리가 움찔한다
    const sq = (bare ? 0.17 : 0.05) * push - (bare ? 0.05 : 0.02) * ease(0.3, 0.8, beat) * (1 - ease(0.8, 1, beat)); mantle.scale.set(1 + sq * 0.4, 1 - sq, 1 - sq); head.scale.set(1 / (1 + sq * 0.4), 1 / (1 - sq), 1 / (1 - sq));
    head.quaternion.setFromAxisAngle(Z, 0.05 * push * k + 0.035 * Math.sin(clk * 0.63 + 1)).multiply(q.setFromAxisAngle(Y, turn * 0.1 + 0.05 * Math.sin(clk * 0.31)));
    fun.scale.set(1 + 0.16 * push, 1 - 0.2 * push, 1 - 0.2 * push); fun.quaternion.setFromAxisAngle(Z, -0.1 - 0.12 * Math.sin(clk * 0.45) + 0.14 * push).multiply(q.setFromAxisAngle(Y, turn * 0.4));
    // 막 — 머리 쪽 살부터 차례로 들렸다 붙는다. 뿜는 순간엔 껍데기를 꼭 감싼다
    for (const w of webs) { const s = w.k / (WEB - 1), a = clk * 1.35 - w.k * 0.95 + w.side * 0.5, up = 0.5 + 0.5 * Math.sin(a); w.b.quaternion.setFromAxisAngle(Z, 0.1 * s * Math.sin(a - 1.1) * (1 - 0.5 * lowS)).multiply(q.setFromAxisAngle(w.lift, (0.02 + 0.13 * up * up * (0.35 + 0.65 * s)) * (1 - 0.75 * push) * (1 - 0.5 * lowS))); }
    for (const a of arms) {
      const trail = bare || a.i === 4;
      for (let n = 0; n < ARGO_SEG; n++) {
        const t = n / (ARGO_SEG - 1), wave = Math.sin(clk * 1.15 - n * 0.85 + a.seed), sway = Math.sin(clk * 0.7 - n * 0.6 + a.seed * 1.9); let up: number, yaw: number;
        if (bare) { const v = (2.5 - a.i) / 1.5, open = lerp(0.1, -0.2, late) + 0.3 * feedS; up = v * open * (n < 2 ? 1 : -0.35) + 0.07 * wave * (0.3 + t); yaw = -a.side * (open * 0.8 * (n < 2 ? 1 : -0.4) + 0.05 * sway * t); }
        else if (trail) { up = k * late * [0.16, 0.12, 0.08, -0.04, -0.12][n] + feedS * [0.4, 0.22, 0.06, -0.1, -0.16][n] + 0.075 * wave * (0.3 + t); yaw = -a.side * (0.05 * sway * (0.4 + t) + 0.12 * feedS * (n < 2 ? 1 : 0) - 0.05 * late * k); }
        else { up = 0.03 * wave * (0.4 + t) - feedS * (n < 2 ? 0.1 : 0.02); yaw = -a.side * (0.03 + 0.03 * sway) * (0.4 + t) * (a.i === 2 ? -1 : -0.7); } // 접은 팔은 뒤로 누워 있어 바깥으로 벌리는 쪽이 거꾸로다
        a.b[n].quaternion.setFromAxisAngle(Y, yaw).multiply(q.setFromAxisAngle(Z, up));
      }
    }
  };
}

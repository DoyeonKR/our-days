/** 갈라파고스 가오리의 날개(2026-12-04) — 예전 V4 몸(얼룩매가오리 · 악마가오리)은 날개에 관절이 묶여 있지 않아 헤엄쳐도 판처럼 굳어 있었다.
 *  날개마다 폭 네 칸 × 앞뒤 네 칸의 관절 그물을 날개 뿌리에서 끝으로 이어 가며 세운다(길이가 안 늘어난다). 실제 가오리의 두 가지 헤엄:
 *   · 날갯짓(매가오리 · 악마가오리) — 뿌리가 먼저, 끝이 늦게 크게 따라온다. 앞날이 먼저, 뒷날이 조금 늦다. 내려칠 때 빠르고 올릴 때 느리다. 몇 번 치고 날개를 편 채 미끄러진다. 몸은 날개와 반대로 조금 오르내린다.
 *   · 가장자리 물결(대리석가오리) — 납작한 원반 가장자리를 따라 물결이 머리에서 꼬리로 흘러간다. 바닥에 앉으면 가장자리를 모래에 붙이고 잔물결만.
 *  도는 쪽 날개를 내리고 몸을 기울인다. 꼬리는 도는 쪽 반대로 늦게 끌린다. 악마가오리의 머리지느러미는 헤엄칠 땐 말고, 먹이 때 편다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/rays-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

type Style = { wave: boolean; /** 끝에서의 날개 각(rad) */ amp: number; /** 폭으로 늦는 위상 · 앞뒤로 늦는 위상 */ span: number; chord: number; /** 박자(초당) 바닥 · 빠르기에 따라 */ f0: number; f1: number; glide: number; lift: number };
const STYLE: Readonly<Record<string, Style>> = {
  marble_ray: { wave: true, amp: 0.5, span: 0.5, chord: 5.6, f0: 0.5, f1: 1.3, glide: 0, lift: 0.02 },
  skate: { wave: true, amp: 0.36, span: 0.6, chord: 3.4, f0: 0.45, f1: 1.2, glide: 0, lift: 0.02 }, // 홍어(2026-12-13) — 날개 가장자리 물결로 바닥 위를 미끄러진다
  golden_cownose_ray: { wave: false, amp: 0.82, span: 1.15, chord: 0.75, f0: 0.42, f1: 0.85, glide: 0.25, lift: 0.06 },
  spotted_eagle_ray: { wave: false, amp: 0.78, span: 1.1, chord: 0.8, f0: 0.34, f1: 0.75, glide: 0.4, lift: 0.07 },
  mobula_ray: { wave: false, amp: 0.86, span: 1.2, chord: 0.7, f0: 0.3, f1: 0.7, glide: 0.4, lift: 0.07 },
};
export const isRayRig = (inner: T.Object3D) => hasBones(inner, ["wing_L_33", "wing_R_33", "tail_2"]);
const SPINE = ["spine_0", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5", "tail_1", "tail_2"] as const;

export function rayMotion(inner: T.Group, family: string): (time: number, effort: number, pose?: SwimPose) => void {
  const st = STYLE[family] ?? STYLE.spotted_eagle_ray, bone = (n: string) => inner.getObjectByName(n)!, spine = SPINE.map(bone), root0 = spine[0].position.clone(), chest = spine[0].position.clone().add(spine[1].position);
  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), q = new T.Quaternion(), q2 = new T.Quaternion();
  const wings = (["L", "R"] as const).map((s) => ({ side: s === "L" ? 1 : -1, cols: [0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((i) => { const b = bone(`wing_${s}_${i}${c}`); return { b, p: b.position.clone() }; })) }));
  const lobes = (["L", "R"] as const).map((s) => inner.getObjectByName(`lobe_${s}`) ?? null);
  const span = Math.abs(wings[0].cols[1][3].p.z), front = wings[0].cols[0][0].p.x, chordL = Math.max(0.2, front - wings[0].cols[3][0].p.x), pace = new Pace(); let beat = (inner.id % 17) / 17, ground = -1, feed = 0, glideS = 0; const tailS = [0, 0, 0, 0];
  const ph = (inner.id % 89) * 0.41, H = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.3); const { dt, vel, clock } = pace, t = clock + ph, turn = clampN(pace.turn, -1.1, 1.1);
    const g = clamp01(p.ground ?? 0); if (ground < 0) ground = g; ground += (g - ground) * pace.ex(0.5); feed += (clamp01(p.feed ?? 0) - feed) * pace.ex(0.6);
    // 몇 번 치고 미끄러지기 — 느릴수록 오래 미끄러진다(바닥에 앉은 동안엔 없다)
    const cyc = mod1(t / 9.5), wantG = st.glide > 0 && cyc > 1 - st.glide * (1.15 - clamp01(vel)) && feed < 0.2 ? 1 : 0; glideS += (wantG - glideS) * pace.ex(0.8);
    const still = ground * (1 - ease(0.03, 0.12, vel)), power = (p.amp ?? 1) * clampN(0.5 + 0.9 * vel, 0.5, 1.12), A = st.amp * lerp(power, 0.1, still) * (1 - 0.86 * glideS) * (1 - 0.35 * ground);
    beat = mod1(beat + clampN(st.f0 + st.f1 * vel, st.f0, 1.7) * lerp(1, 0.55, still) * dt); const w = beat * Math.PI * 2;
    const heave = st.wave ? 0 : -0.055 * A * Math.sin(w - 0.35);
    for (const wing of wings) {
      const bank = -wing.side * turn * 0.2 * (1 - ground);
      for (let c = 0; c < 4; c++) {
        const col = wing.cols[c]; let y = 0, z = 0, pz = 0;
        for (let i = 0; i < 4; i++) {
          const rz = Math.abs(col[i].p.z), s = rz / span, a = w - st.span * s - st.chord * ((front - col[i].p.x) / chordL); // 늦는 정도는 몇 번째 칸이 아니라 실제 앞뒤 자리로 — 날개 끝에선 네 칸이 한 점에 모인다
          // 내려칠 때 빠르게(2차 성분), 뿌리는 조금 · 끝은 크게
          const wave = Math.sin(a + 0.32 * Math.sin(a)), grow = st.wave ? ease(0.1, 0.95, s) * 1.1 : 0.34 + 0.95 * s;
          const th = A * grow * wave + (st.wave ? -0.09 * ground * s : st.lift * (1 + 1.6 * glideS) * (1 - 0.5 * s)) + bank * (0.4 + 0.6 * s) + (c - 1.5) * 0.02 * glideS;
          // 이 칸의 앞 칸까지 길이를 지키며 바깥으로
          const L = rz - pz; pz = rz; y += Math.sin(th) * L; z += Math.cos(th) * L; H[c][i] = y;
          const o = col[i]; o.b.position.set(o.p.x, o.p.y + y, wing.side * z); o.b.quaternion.setFromAxisAngle(X, -wing.side * th);
        }
      }
      // 앞뒤 기울기 — 이웃 칸의 높이 차이로(빛이 물결을 따라 흐른다)
      for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) { const a = wing.cols[Math.max(0, c - 1)][i], b = wing.cols[Math.min(3, c + 1)][i], dx = a.p.x - b.p.x, dy = H[Math.max(0, c - 1)][i] - H[Math.min(3, c + 1)][i]; if (dx > 1e-3) wing.cols[c][i].b.quaternion.premultiply(q.setFromAxisAngle(Z, Math.atan2(dy, dx) * 0.85 * ease(0.05, 0.3, dx))); }
    }
    const pitch = st.wave ? 0.02 * Math.sin(w) * A : 0.07 * A * Math.sin(w + 0.9) + 0.03 * glideS, roll = -turn * 0.32 * (1 - ground);
    spine[0].quaternion.setFromAxisAngle(Z, pitch).multiply(q.setFromAxisAngle(Y, turn * 0.14)).multiply(q2.setFromAxisAngle(X, roll));
    // 가슴이 제자리에 오게 뿌리(머리)를 옮긴다
    const v = chest.clone().sub(root0).applyQuaternion(spine[0].quaternion); spine[0].position.set(chest.x - v.x, chest.y - v.y + heave, chest.z - v.z);
    spine[1].quaternion.setFromAxisAngle(Y, -turn * 0.14); for (let i = 2; i < 4; i++) spine[i].quaternion.setFromAxisAngle(Y, -turn * 0.07).multiply(q.setFromAxisAngle(Z, -pitch * 0.5));
    for (let i = 0; i < 4; i++) { const want = -turn * 0.24 + 0.05 * Math.sin(t * 0.9 - i * 0.8) * (1 - 0.6 * still); tailS[i] += (want - tailS[i]) * pace.ex(0.35 + 0.18 * i); spine[4 + i].quaternion.setFromAxisAngle(Y, tailS[i]).multiply(q.setFromAxisAngle(Z, (st.wave ? 0.02 : 0.07 * A) * Math.sin(w - 1.4 - i * 0.7) + 0.02 * ground)); }
    // 악마가오리의 머리지느러미 — 평소엔 앞으로 모으고 먹이 때 아래로 편다
    lobes.forEach((b, i) => b?.quaternion.setFromAxisAngle(Y, (i ? 1 : -1) * lerp(0.1, -0.5, feed)).multiply(q.setFromAxisAngle(Z, -0.35 * feed + 0.03 * Math.sin(t * 1.1 + i))));

  };
}

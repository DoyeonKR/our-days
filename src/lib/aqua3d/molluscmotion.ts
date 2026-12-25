/** 갈라파고스 파란고리문어 · 앵무조개 · 대왕조개의 움직임(2026-12-04) — 예전엔 셋 다 꼬리 물결을 쳤고 조개가 바닥을 돌아다녔다.
 *   · 문어 — 팔마다 빨판을 붙인 자리를 기억한다. 붙인 팔은 몸이 나아가는 만큼 제자리에 남고(안 미끄러진다), 차례가 되면 떼어 앞으로 뻗어 다시 붙인다. 팔 끝은 말렸다 폈다 저마다 꿈틀댄다.
 *     물을 뿜을 땐 외투막을 앞세우고 팔을 한 다발로 끈다(course.jet · rev — habits.ceph). 외투막은 늘 숨을 쉰다.
 *     2026-12-25: 쉴 때 팔이 곧은 별 모양으로 바닥에 납작했다 → 쉬면 팔을 몸 쪽으로 당겨 어깨에서 봉긋 솟았다 내려오고, 끝은 저마다 위로 말아 올린다. 가끔 팔 하나를 들어 더듬는다.
 *     뿜는 동안 외투막이 박자마다 오므렸다 부풀고(팔 다발도 같이 조였다 풀린다), 미끄러진 끝(rev 인데 jet 이 작다)엔 팔을 우산처럼 펴 내려앉는다. 크라켄은 같은 몸짓을 느리게.
 *   · 앵무조개 — 껍데기를 앞세워 뒤로 간다. 깔때기로 물을 뿜을 때마다 앞뒤로 까딱인다. 먹이에 다가갈 땐 돌아서서 촉수를 편다.
 *   · 대왕조개 — 한자리에 박혀(habits.seat) 껍데기를 벌리고 살 주름이 물결친다. 가끔 놀란 듯 탁 닫았다가 천천히 다시 연다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/molluscs-build.mjs */
import * as T from "three";
import { bodyMeasure, type SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

export const isOctoRig = (inner: T.Object3D) => hasBones(inner, ["mantle_2", "arm_L4_6"]);
export const isNautilusRig = (inner: T.Object3D) => hasBones(inner, ["hood", "tent_L5_2", "funnel"]);
export const isClamRig = (inner: T.Object3D) => hasBones(inner, ["valve_L", "lip_L5", "siphon"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const unitOf = (inner: T.Object3D, family: string) => { const box = new T.Box3(), v = new T.Vector3(); inner.traverse((o) => { if (o instanceof T.SkinnedMesh) for (let i = 0; i < o.geometry.attributes.position.count; i++) box.expandByPoint(o.getVertexPosition(i, v)); }); return { unit: bodyMeasure(family, family, box.getSize(new T.Vector3())), box }; };
const SEG = 6, NC = 22;
type Arm = { b: T.Object3D[]; side: 1 | -1; j: T.Vector3; len: number[]; total: number; r: T.Quaternion[]; azi: number; home: T.Vector3; at: T.Vector3; from: T.Vector3; phase: number; swing: boolean; seed: number };

export function octopusMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const { unit } = unitOf(inner, family), root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), m1 = inner.getObjectByName("mantle_1")!, m2 = inner.getObjectByName("mantle_2")!, G = -unit * hug;
  const arms: Arm[] = []; for (let i = 1; i <= 4; i++) for (const [s, side] of [["L", 1], ["R", -1]] as const) {
    const b = Array.from({ length: SEG }, (_, k) => inner.getObjectByName(`arm_${s}${i}_${k + 1}`)!), J: T.Vector3[] = []; let q = new T.Vector3(); for (const x of b) { q = q.clone().add(x.position); J.push(q); } const last = J[SEG - 1].clone().sub(J[SEG - 2]); J.push(J[SEG - 1].clone().add(last));
    const dirs = J.slice(1).map((v, k) => v.clone().sub(J[k])), len = dirs.map((d) => d.length()), total = len.reduce((a, c) => a + c, 0), far = J[4], azi = Math.atan2(far.z, far.x), R = total * 0.56, home = new T.Vector3(J[0].x + Math.cos(azi) * R, 0, J[0].z + Math.sin(azi) * R), n = new T.Vector3();
    arms.push({ b, side, j: J[0].clone(), len, total, r: dirs.map((d) => basis(d, n.crossVectors(d, Y).clone(), new T.Quaternion()).invert()), azi, home, at: home.clone(), from: home.clone(), phase: mod1(i * 0.37 + (side > 0 ? 0 : 0.53)), swing: false, seed: i * 1.7 + (side > 0 ? 0 : 0.9) + (inner.id % 31) });
  }
  const A0 = arms[0].total, thick = 0.02 * A0, body = new T.Quaternion(), iq = new T.Quaternion(), q = new T.Quaternion(), q2 = new T.Quaternion(), g = new T.Quaternion(), gp = new T.Quaternion(), J = new T.Vector3(), tip = new T.Vector3(), n = new T.Vector3(), d = new T.Vector3(), c1 = new T.Vector3(), c2 = new T.Vector3(), out = new T.Vector3(), C = Array.from({ length: NC + 1 }, () => new T.Vector3()), K = Array.from({ length: SEG + 1 }, () => new T.Vector3()), pos = new T.Vector3(), wq = new T.Quaternion(), fwd = new T.Vector3();
  const pace = new Pace(), ph = (inner.id % 97) * 0.41, slow = family === "kraken" || family === "abyss_kraken" ? 0.62 : 1; let walk = 0, jetS = 0, flS = 0, last = NaN, breath = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.2); const { dt, vel } = pace, clk = (pace.clock + ph) * slow, V = vel * unit;
    const want = clamp01(Math.max(p.jet ?? 0, (p.rev ?? 0) * 0.95)); jetS += (want - jetS) * pace.ex(want > jetS ? 0.1 : 0.4); const jet = ease(0.04, 0.6, jetS), pump = clamp01(p.jet ?? 0);
    const wantF = clamp01((p.rev ?? 0) * (1 - Math.min(1, (p.jet ?? 0) * 4))); flS += (wantF - flS) * pace.ex(wantF > flS ? 0.3 : 0.5); const flare = ease(0.05, 0.9, flS) * jet; /* 미끄러진 끝 — 팔을 우산처럼 편다 */
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), dh = head - last, om = dt > 0 && !Number.isNaN(last) ? clampN(Math.atan2(Math.sin(dh), Math.cos(dh)) / dt, -3, 3) : 0; last = head;
    const sp = (V + Math.abs(om) * 0.5 * A0) * (1 - jet), stride = clampN(0.3 * A0 + 0.5 * sp, 0.3 * A0, 0.62 * A0), DUTY = 0.66; walk = mod1(walk + clampN(sp / stride, 0, 1.6) * dt); const T2 = sp > 1e-4 ? (stride / sp) * DUTY * 0.5 : 0;

    /* 몸 — 기어갈 땐 낮게 꿀렁, 쉴 땐 외투막을 뒤로 눕히고 숨 쉰다. 뿜을 땐 외투막을 앞(−x)으로 눕힌다 */
    const go = ease(0.015, 0.1, vel) * (1 - jet), rest = (1 - go) * (1 - jet), slump = rest * ease(0.2, 0.9, Math.sin(clk * 0.19)), low = G + 0.15 * A0 - 0.03 * A0 * slump + 0.014 * A0 * go * Math.sin(walk * Math.PI * 6);
    pos.copy(p0); pos.y = lerp(low, p0.y + 0.03, jet); body.setFromAxisAngle(Y, 0.1 * Math.sin(clk * 0.31) * rest).multiply(q.setFromAxisAngle(Z, lerp(0.05 * Math.sin(clk * 0.5) + 0.12 * slump - 0.12 * go, 0.62, jet))).multiply(q.setFromAxisAngle(X, 0.06 * Math.sin(clk * 0.43 + 1) * (1 - jet)));
    root.position.copy(pos); root.quaternion.copy(body); iq.copy(body).invert();
    breath = mod1(breath + (dt * slow) / lerp(lerp(2.5, 1.1, Math.max(go * 0.4, jet)), 0.62, pump * jet)); const b = breath < 0.62 ? Math.sin((breath / 0.62) * Math.PI * 0.5) : Math.cos(((breath - 0.62) / 0.38) * Math.PI * 0.5), puff = lerp(0.05 * b, 0.05 - 0.17 * pump * (1 - 0.6 * b), jet); // 천천히 들이쉬고 빨리 내쉰다. 뿜는 동안은 박자마다(0.62초) 오므렸다 부푼다
    m1.scale.set(1 + puff * 0.35, 1 + puff, 1 + puff * 1.15); m2.scale.set(1 + puff * 0.2, 1 + puff * 0.5, 1 + puff * 0.5); m1.quaternion.setFromAxisAngle(Z, 0.05 * Math.sin(clk * 0.7) - 0.1 * go + 0.16 * slump).multiply(q.setFromAxisAngle(X, 0.07 * Math.sin(clk * 0.39) * (1 - jet))); m2.quaternion.setFromAxisAngle(Z, 0.06 * Math.sin(clk * 0.7 - 0.8) + 0.14 * slump);

    for (const a of arms) {
      J.copy(a.j).applyQuaternion(body).add(pos);
      /* 빨판 자리 */
      const u = mod1(walk - a.phase), sw = u >= DUTY && sp > 0.02, probe = rest * ease(0.9, 0.995, Math.sin(clk * 0.21 + a.seed * 2.37)); let lift = probe * 0.2 * A0; /* 쉬는 동안 가끔 팔 하나를 들어 더듬는다 */
      if (!sw) { a.swing = false; const c = Math.cos(om * dt), s = Math.sin(om * dt), x = a.at.x - V * (1 - jet) * dt, z = a.at.z; a.at.x = x * c - z * s; a.at.z = x * s + z * c; const ex = a.at.x - a.home.x, ez = a.at.z - a.home.z, e = Math.hypot(ex, ez), m = 0.42 * A0; if (e > m) { a.at.x = a.home.x + (ex * m) / e; a.at.z = a.home.z + (ez * m) / e; } if (jet > 0.3 || sp < 0.02) { const k = pace.ex(jet > 0.3 ? 0.3 : 2.5); a.at.x += (a.home.x - a.at.x) * k; a.at.z += (a.home.z - a.at.z) * k; } }
      else { if (!a.swing) { a.swing = true; a.from.copy(a.at); } const k = (u - DUTY) / (1 - DUTY), e = ease(0, 1, k); a.at.x = lerp(a.from.x, a.home.x + V * T2 + om * T2 * a.home.z, e); a.at.z = lerp(a.from.z, a.home.z - om * T2 * a.home.x, e); lift = Math.sin(Math.PI * k) * 0.19 * A0; }
      /* 팔의 중심선 — 어깨에서 바깥 · 아래로 휘어 빨판 자리까지(3차 곡선), 그 뒤는 바닥을 따라가며 말린다 */
      const tuck = 1 - rest * (0.34 + 0.08 * Math.sin(clk * 0.11 + a.seed)); tip.set(J.x + (a.at.x - J.x) * tuck, G + thick + lift, J.z + (a.at.z - J.z) * tuck); out.set(tip.x - J.x, 0, tip.z - J.z); /* 쉬면 팔을 몸 쪽으로 당긴다(남는 길이는 끝에서 말린다) */ const reach = out.length() || 1e-3; out.multiplyScalar(1 / reach); const bend = (0.16 * Math.sin(clk * 0.55 + a.seed * 2) + 0.1 * Math.sin(clk * 0.93 + a.seed * 5)) * (1 + 1.3 * rest);
      c1.copy(J).addScaledVector(out, reach * 0.36); c1.y += A0 * (0.08 + 0.11 * rest) * (1 + lift * 4); c1.x += -out.z * bend * reach * 0.7; c1.z += out.x * bend * reach * 0.7; c2.copy(tip).addScaledVector(out, -reach * 0.42); c2.x += out.z * bend * reach * 0.5; c2.z += -out.x * bend * reach * 0.5; c2.y += lift * 0.4;
      const NB = 12; for (let k = 0; k <= NB; k++) { const t = k / NB, s = 1 - t; C[k].set(0, 0, 0).addScaledVector(J, s * s * s).addScaledVector(c1, 3 * s * s * t).addScaledVector(c2, 3 * s * t * t).addScaledVector(tip, t * t * t); }
      let psi = Math.atan2(C[NB].z - C[NB - 1].z, C[NB].x - C[NB - 1].x), x = C[NB].x, y = C[NB].y, z = C[NB].z; const st = (a.total * 0.62) / (NC - NB), curl = (1.5 + 1.1 * Math.sin(clk * 0.37 + a.seed * 1.3)) * Math.sign(Math.sin(a.seed * 3.1 + Math.floor(clk / 60))) * lerp(1, 0.5, go), upc = (0.4 + 2.8 * Math.max(0, Math.sin(clk * 0.23 + a.seed * 1.9)) ** 2) * lerp(1, 0.4, go) + probe * 2 + lift * 3; let th = 0; /* 끝을 위로 말아 올린다(팔마다 때가 다르다) */
      for (let k = NB + 1; k <= NC; k++) { const t = (k - NB) / (NC - NB); psi += curl * t * 1.9 * (1 / (NC - NB)) * (1.4 + 0.9 * rest) + 0.1 * Math.sin(clk * 1.1 - t * 5 + a.seed); th = Math.min(2.1, th + upc * t * 0.21); const ch = Math.cos(th); x += Math.cos(psi) * ch * st; z += Math.sin(psi) * ch * st; y = Math.max(G + thick * (1 - 0.6 * t), y + Math.sin(th) * st - (y - G - thick) * 0.05 * (1 - probe)); C[k].set(x, y, z); }
      // 길이를 지키며 마디를 놓는다
      K[0].copy(J); let ci = 1, cx = C[0]; for (let k = 0; k < SEG; k++) { const L = a.len[k]; while (ci < NC && C[ci].distanceTo(K[k]) < L) ci++; cx = C[ci]; const pr = C[ci - 1], dA = pr.distanceTo(K[k]), dB = cx.distanceTo(K[k]), t = dB > dA + 1e-6 ? clamp01((L - dA) / (dB - dA)) : 1; d.copy(pr).lerp(cx, t).sub(K[k]); K[k + 1].copy(K[k]).addScaledVector(d.normalize(), L); }
      gp.copy(body);
      for (let k = 0; k < SEG; k++) {
        d.copy(K[k + 1]).sub(K[k]).normalize(); n.crossVectors(d, Y); if (n.lengthSq() < 0.05) n.set(-Math.sin(a.azi), 0, Math.cos(a.azi)); g.copy(basis(d, n, q)).multiply(a.r[k]);
        if (jet > 0.001) { // 뒤로 모아 끈다 — 다발이 물결친다
          const w = 0.1 * Math.sin(clk * 5.5 - k * 0.8 + a.seed) * (0.3 + k * 0.2) * (1 - 0.6 * flare), sp2 = lerp(0.62, 0.05, clamp01(k / 2.2)) * (1 - 0.5 * pump * (1 - 0.6 * b)), f = flare * lerp(0.4, 1.3, k / (SEG - 1)), sf = Math.sin(f); d.set(Math.cos(f), Math.sin(a.azi * 2) * 0.05 - 0.1 * sp2 + w * 0.6 + Math.cos(a.azi) * sf, Math.sin(a.azi) * (sp2 + sf) + w * 0.4).normalize(); d.x = Math.abs(d.x); n.crossVectors(d, Y); q2.copy(basis(d, n, q)).multiply(a.r[k]); g.slerp(q2, jet);
        }
        a.b[k].quaternion.copy(q.copy(gp).invert()).multiply(g); gp.copy(g);
      }
    }
  };
}

export function nautilusMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), hood = inner.getObjectByName("hood")!, fun = inner.getObjectByName("funnel")!, tent = (["L", "R"] as const).flatMap((s, k) => [1, 2, 3, 4, 5].map((i) => ({ side: k ? -1 : 1, i, a: inner.getObjectByName(`tent_${s}${i}_1`)!, b: inner.getObjectByName(`tent_${s}${i}_2`)! })));
  const q = new T.Quaternion(), pace = new Pace(), ph = (inner.id % 97) * 0.41; let face = 1, beat = 0, feed = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.4); const { dt, vel, turn } = pace, clk = pace.clock + ph; feed += (clamp01(p.feed ?? 0) - feed) * pace.ex(0.8);
    // 헤엄칠 땐 껍데기가 앞(뒤돌기 π), 먹이를 볼 땐 촉수가 앞. 돌아서는 데 3초쯤
    const want = feed > 0.3 ? 0 : 1; face += clampN(want - face, -dt / 3, dt / 3); const f = ease(0, 1, face), yaw = Math.PI * f * (inner.id & 1 ? 1 : -1);
    beat = mod1(beat + (0.42 + 1.1 * vel) * dt); const push = beat < 0.3 ? Math.sin((beat / 0.3) * Math.PI) : 0, rock = Math.sin(beat * Math.PI * 2 - 0.9), k = 0.45 + clamp01(vel * 3) * 0.55;
    /* 2026-12-25 까딱임을 키웠다 — 앵무조개는 물을 뿜을 때마다 껍데기가 앞뒤로 크게 끄덕이고(뿜는 순간 뒤로 젖혔다 천천히 돌아온다) 위아래로 출렁인다. 예전 값(0.1 rad · 0.035)은 수조 크기에서 안 보였다 */
    const nod = 0.2 * k * rock - 0.1 * k * push;
    root.quaternion.setFromAxisAngle(Y, yaw + 0.05 * Math.sin(clk * 0.4)).multiply(q.setFromAxisAngle(Z, nod + 0.05 * Math.sin(clk * 0.6))).multiply(q.setFromAxisAngle(X, clampN(turn, -1, 1) * 0.14 * (1 - 2 * f) + 0.03 * Math.sin(clk * 0.5)));
    root.position.copy(p0); root.position.x += 0.06 * k * Math.sin(beat * Math.PI * 2) * (1 - 2 * f) * -1; root.position.y += 0.045 * k * Math.sin(beat * Math.PI * 2 + 0.6) + 0.03 * Math.sin(clk * 0.7);
    hood.quaternion.setFromAxisAngle(Z, 0.03 * rock - 0.05 * push); fun.scale.setScalar(1 - 0.22 * push); fun.quaternion.setFromAxisAngle(Z, -0.18 * Math.sin(clk * 0.5) - 0.2 * push).multiply(q.setFromAxisAngle(Y, clampN(turn, -1, 1) * 0.4));
    // 촉수 — 헤엄칠 땐 모으고, 먹이 때 활짝 편다. 다발마다 따로
    for (const t of tent) { const sp = lerp(-0.16, 0.34, feed) + 0.1 * Math.sin(clk * 0.8 + t.i * 1.7 + t.side), v = (t.i - 3) / 2, s1 = Math.sin(clk * 1.25 + t.i * 1.3 + t.side * 0.9), s2 = Math.sin(clk * 1.25 + t.i * 1.3 + t.side * 0.9 - 0.9); t.a.quaternion.setFromAxisAngle(Y, -t.side * sp * (1 - Math.abs(v) * 0.5) + 0.07 * s1).multiply(q.setFromAxisAngle(Z, -v * sp * 0.9 + 0.08 * s2 - 0.06 * push)); t.b.quaternion.setFromAxisAngle(Y, t.side * 0.1 + 0.13 * s2).multiply(q.setFromAxisAngle(Z, 0.14 * Math.sin(clk * 1.05 + t.i * 2.1) - 0.1)); }
  };
}

export function clamMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const { unit, box } = unitOf(inner, family), root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), vL = inner.getObjectByName("valve_L")!, vR = inner.getObjectByName("valve_R")!, siphon = inner.getObjectByName("siphon")!, s0 = siphon.position.clone(), keep = (n: string) => { const b = inner.getObjectByName(n)!; return { b, p: b.position.clone() }; };
  const lips = (["L", "R"] as const).flatMap((s, k) => [1, 2, 3, 4, 5].map((i) => ({ ...keep(`lip_${s}${i}`), side: k ? -1 : 1, i }))), mids = [1, 2, 3].map((i) => ({ ...keep(`mid_${i}`), i })), sink = -unit * hug - box.min.y - 0.07 * unit, q = new T.Quaternion(), pace = new Pace(), ph = (inner.id % 97) * 1.7; let shut = 0, next = 14 + (inner.id % 17), hold = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p); const { dt } = pace, clk = pace.clock + ph;
    // 가끔 탁 닫고(0.2초) 잠깐 있다가 7초에 걸쳐 연다
    next -= dt; if (next < 0) { next = 34 + 26 * mod1(Math.sin(clk * 12.9) * 4375.8); hold = 1.2; } if (hold > 0) { hold -= dt; shut += (1 - shut) * pace.ex(0.07); } else shut += clampN(-shut, -dt / 7, 0);
    const s = ease(0, 1, shut), open = 0.07 + 0.025 * Math.sin(clk * 0.23) - 0.16 * s; root.position.copy(p0); root.position.y += sink; vL.quaternion.setFromAxisAngle(X, open); vR.quaternion.setFromAxisAngle(X, -open);
    for (const l of lips) { const w = Math.sin(clk * 0.95 - l.i * 1.15 + (l.side > 0 ? 0 : 1.4)), w2 = Math.sin(clk * 1.5 - l.i * 1.9 + l.side); l.b.position.copy(l.p); l.b.position.y += (0.022 * w + 0.008 * w2) * (1 - s) - 0.085 * s; l.b.position.z += l.side * ((0.012 * w2 + 0.006) * (1 - s) - 0.075 * s); l.b.quaternion.setFromAxisAngle(X, l.side * (0.1 * w * (1 - s) - 0.2 * s)).multiply(q.setFromAxisAngle(Z, 0.07 * w2 * (1 - s))); }
    for (const m of mids) { m.b.position.copy(m.p); m.b.position.y += 0.012 * Math.sin(clk * 0.95 - m.i * 1.6 - 0.8) * (1 - s) - 0.07 * s; }
    siphon.position.copy(s0); const puff = Math.sin(clk * 0.6); siphon.scale.set(1 + 0.1 * puff - 0.35 * s, 1 + 0.12 * puff - 0.4 * s, 1 + 0.1 * puff - 0.35 * s); siphon.quaternion.setFromAxisAngle(Z, 0.1 * Math.sin(clk * 0.41));
  };
}

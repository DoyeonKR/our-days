/** 점박이물범의 움직임(2026-12-05). 예전엔 뒷지느러미가 노처럼 굳은 채 몸 뒤만 흔들렸고, 모래사장에서도 헤엄 자세 그대로 누워 미끄러졌다. 실제 물범(귀 없는 물범과)은:
 *   · 헤엄 — 몸 뒤쪽을 좌우로 휘젓고 뒷지느러미 둘을 번갈아 편다: 쓸어 내는 쪽은 부채처럼 펴고 되돌리는 쪽은 접는다. 앞발은 몸에 붙이고, 돌 때 · 느릴 때만 내밀어 방향을 잡는다. 몇 번 차고 길게 미끄러진다. 가끔 배를 위로 뒤집고 헤엄친다.
 *   · 뭍 — 뒷지느러미를 앞으로 못 돌려 걷지 못한다. 배로 기어간다(자벌레): 앞발을 짚고 허리를 둥글게 세워 엉덩이를 끌어오고 → 허리를 펴며 가슴을 들어 앞으로 던진다. 뒷지느러미는 끌려온다.
 *     2026-12-25 — 예전엔 몸 전체가 시소처럼 끄덕였고 앞발 끝이 모래 위를 몸 빠르기의 1.5 ~ 2.6배로 쓸고 다녔다(딛은 자리가 없었다). 이제 짚은 앞발 끝은 그 자리에 머문다.
 *   · 쉼 — 배를 깔고 누워 머리와 뒷지느러미를 함께 든다(바나나 자세). 둘러보고, 앞발로 배를 긁고, 엎드려 잔다.
 *   · 모래사장이 없는 수조에선 물 위로 코만 내밀고 선 채 잔다(병처럼 떠 있기 — course.belly, 습성 raft "prone").
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/seal-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

/** 기는 한 바퀴 중 앞발을 짚고 엉덩이를 끌어오는 몫(나머지는 가슴을 던진다) */
export const SEAL_GATHER = 0.55;
const PADK = 0.1; // 2026-12-28 0.75 → 발목 바로 앞: 손바닥은 이제 돌지 않으니(아래 hold) 발목이 머물면 손바닥 전체가 머문다

const SPINE = ["spine_0", "neck_1", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5", "tail_1"] as const;
export const isSealRig = (inner: T.Object3D) => hasBones(inner, ["neck_1", "tail_1", "blade_L", "toe_L"]);
/** 길이 주는 몸 두께(habits restThick 1) — 배가 놓일 높이(몸길이) · 한 번 던질 때 나아가는 거리(몸길이) */
export const SEAL_HEIGHT = 0.12;
export const sealHop = (v: number) => clampN(0.08 + 0.4 * v, 0.08, 0.18); // 2026-12-25 0.1 + 0.55v(최대 0.24) → 짧고 잦게: 앞발이 닿는 거리 안에서 짚은 자리를 지킨다
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);

export function sealMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!, spine = SPINE.map(bone), off = spine.map((b) => b.position.clone()), N = spine.length, rest: T.Vector3[] = []; { const p = new T.Vector3(); spine.forEach((_, i) => { p.add(off[i]); rest.push(p.clone()); }); }
  // 마디마다 배까지의 두께 — 배가 모래에 닿는 높이를 그물에서 잰다(발 정점은 뺀다)
  const under = new Array(N).fill(0.05) as number[]; inner.updateMatrixWorld(true); inner.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return; const v = new T.Vector3(), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, idx = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone));
    for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { const own = idx.indexOf(si.getX(i)); if (own < 0 || sw.getX(i) < 0.5) continue; o.getVertexPosition(i, v); if (Math.abs(v.x - rest[own].x) < 0.07) under[own] = Math.max(under[own], rest[own].y - v.y); }
  });
  /** 몸이 두꺼운 물범(코끼리물범 수컷)은 길 때 가슴을 더 크게 던진다 — 점박이물범은 1 그대로(2026-12-31) */
  const heft = clampN(Math.max(...under) / 0.24, 1, 1.4), heavy = clamp01((heft - 1) / 0.1), sag = new Array(N).fill(0) as number[];
  // 두꺼운 몸은 마디 사이가 멀어 뒤쪽 마디를 못 쟀다(0.05 그대로 — 배가 한 점만 닿고 뒤가 떠 보였다). 그 마디의 x 둘레에서 다시 재고, 배 밑선이 모래와 나란하게 뒤를 내린다
  if (heavy > 0) {
    inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const v = new T.Vector3(), si = o.geometry.attributes.skinIndex, idx = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone)), got = under.map((u) => u > 0.05); for (let i = 0, n = si.count; i < n; i++) { if (idx.indexOf(si.getX(i)) < 0) continue; o.getVertexPosition(i, v); for (let k = 0; k < N; k++) if (!got[k] && Math.abs(v.x - rest[k].x) < 0.05) under[k] = Math.max(under[k], rest[k].y - v.y); } });
    for (let i = 3; i < 5; i++) sag[i] = heavy * clampN(Math.atan2(under[i] - under[i + 1], off[i + 1].length()), 0, 0.3);
  }
  const G = -2 * SEAL_HEIGHT, fore = (["L", "R"] as const).map((s, i) => ({ side: i ? -1 : 1, b: [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`].map(bone), hip: bone(`fin_${s}`).position.clone(), /** 어깨에서 발끝까지(짓는 자세) */ tip: [1, 2, 3].reduce((v, k) => v.add(bone([`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`][k]).position), new T.Vector3()).add(bone(`blade_${s}`).position.clone().multiplyScalar(1)), /** 모래를 짚는 발바닥 가운데(어깨 기준) — 이 점이 제자리에 머문다 */ pad: bone(`fin_${s}_tip`).position.clone().add(bone(`paw_${s}`).position).addScaledVector(bone(`blade_${s}`).position, PADK) })), hind = (["L", "R"] as const).map((s, i) => ({ side: i ? -1 : 1, b: [`leg_${s}`, `ankle_${s}`, `toe_${s}`].map(bone) }));
  const Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), qa = new T.Quaternion(), qb = new T.Quaternion(), qg = new T.Quaternion(), c = new T.Vector3(), t = new T.Vector3(), wq = new T.Quaternion(), fwd = new T.Vector3();
  const pace = new Pace(), ph = (inner.id % 97) * 0.43; let landS = -1, raftS = 0, swim = (inner.id % 11) / 11, hop = (inner.id % 7) / 7, hop2 = hop / 2, move = 0, power = 1, roll = 0, rollWant = 0, rollT = 8 + (inner.id % 9), last = NaN, lift = 0, napS = 0, zS = 0;
  /** 앞발 끝이 놓인 자리(몸 기준 x) · 떼는 순간의 자리 · 지난 프레임에 푼 앞뒤 거리 */
  const pawX = [NaN, NaN], pawX0 = [0, 0], pawXl = [0, 0], hold = [0, 0], hold0 = [0, 0];
  // 자는 자세(2026-12-29) — 옆으로 누워 머리와 뒷지느러미를 함께 든 바나나 모양. 마디마다 옆으로 굽는 각(누운 몸에선 위로 휜다)
  const DOZE = [0.62, 0.5, 0.34, 0.12, -0.06, -0.24, -0.46, -0.66], lie = new T.Vector3();
  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { land?: number; fours?: number; belly?: number; nose?: number }; pace.step(inner, time, p); const { dt, vel } = pace, ex = (tau: number) => pace.ex(tau), clk = pace.clock + ph, turn = clampN(pace.turn, -1.1, 1.1);
    const want = Math.max(ease(0.55, 0.95, p.land ?? 0), p.fours ?? 0); if (landS < 0) landS = want; landS += (want - landS) * ex(0.35); const gl = landS < 0.002 ? 0 : landS, sw = 1 - gl; raftS += (clamp01(p.belly ?? 0) - raftS) * ex(0.9); const raft = raftS * sw, floor = clamp01(p.ground ?? 0) * sw;
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), dy = head - last, om = dt > 0 && !Number.isNaN(last) ? clampN(Math.atan2(Math.sin(dy), Math.cos(dy)) / dt, -4, 4) : 0; last = head;

    /* ── 헤엄 ── 네댓 번 차고 미끄러진다 */
    const go = ease(0.015, 0.09, vel + Math.abs(om) * 0.08); move += (go - move) * ex(0.3); const gm = gl * move, still = gl * (1 - move); zS += (clamp01(p.sleep ?? 0) - zS) * ex(0.5); const zz = zS * still, sd = inner.id & 1 ? 1 : -1;
    const cyc = mod1((clk + 0.6 * Math.sin(clk * 0.5)) / 3.6), on = vel > 0.6 ? 1 : cyc < 0.6 ? 1 : 0.12; power += (on - power) * ex(0.25);
    swim = mod1(swim + dt * sw * (0.62 + 0.95 * clamp01(vel))); const s0 = swim * Math.PI * 2, A = sw * (1 - raft) * (1 - 0.85 * floor) * power * clampN((p.amp ?? 1) * 1.1, 0.2, 1);
    /* ── 기기 ── 한 번 던질 때마다 hop 한 바퀴. 앞 40% 에 가슴이 떠서 나아가고, 뒤 60% 에 배가 끌려온다 */
    const stride = sealHop(vel) * 2; if (gl > 0.02) hop2 = mod1(hop2 + (Math.max(vel * 2, Math.abs(om) * 0.1) / stride) * dt * 0.5); hop = mod1(hop2 * 2); const h0 = hop * Math.PI * 2, h2 = hop2 * Math.PI * 2; // h2: 두 번에 한 바퀴 — 좌우로 번갈아 기운다(2026-12-28 — 예전엔 h0 의 반을 써서 늘 같은 쪽으로만 기울어 한쪽 앞발이 떠 있었다)
    // 쉬는 자세 — 바나나(머리 · 뒷지느러미를 든다) ↔ 엎드려 자기, 40초 한 바퀴
    const nap = mod1(clk / 41) > 0.62 ? 1 : 0; napS += (nap - napS) * ex(1.4); const ban = still * (1 - ease(0, 1, napS)) * (1 - zz), look = (ban + raft * 0.5) * (0.62 * Math.sin(clk * 0.39) * ease(-0.3, 0.6, Math.sin(clk * 0.23 + 1)) + 0.1 * Math.sin(clk * 0.9)), breath = Math.sin(clk * 1.15), scratch = ban * ease(0.82, 0.93, Math.sin(clk * 0.31 + 2.2));

    /* ── 척추 ── 절대 각(앞 → 뒤), + 면 그 마디의 뒤가 내려간다 */
    const SIDE = [0.05, 0.03, 0.02, 0.05, 0.11, 0.2, 0.33, 0.5], BAN = [0.12, 0.62, 0.5, 0.16, 0, -0.05, -0.2, -0.52], NAP = [-0.02, 0.04, 0.03, 0.02, 0, -0.01, -0.02, -0.02], CRAWL = [0.14, 0.36, 0.2, 0.04, 0, 0, 0, -0.02];
    // 자벌레: 끌어오는 동안 허리가 둥글게 선다(ARCH — 앞 절반은 코가 내려가고 뒤 절반은 꼬리가 내려간다), 던지는 동안 가슴이 들린다(LIFT)
    const ARCH = [0.03, 0.16, -0.02, -0.3, -0.18, 0.14, 0.32, 0.22], LIFT = [0, 0.08, 0.17, 0.13, 0.04, 0, 0, 0];
    const thr = hop < SEAL_GATHER ? 0 : (hop - SEAL_GATHER) / (1 - SEAL_GATHER), ar = hop < SEAL_GATHER ? ease(0, SEAL_GATHER, hop) : 1 - ease(0, 1, thr), cl = Math.sin(Math.PI * thr);
    let roll2 = 0; /** 어깨 마디의 옆 기울기 */
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), hump = gm * heft * (ar * ARCH[i] + cl * LIFT[i]);
      const land = lerp(lerp(NAP[i], BAN[i] * (1 + 0.05 * breath), ban / Math.max(1e-4, still || 1)), CRAWL[i], move) + hump + sag[i];
      const pitch = lerp(lerp([0.02, 0.03, 0.02, 0, 0, 0, 0, 0][i] + 0.02 * A * Math.sin(s0 * 0.5 - i * 0.5) + (i < 2 ? 0.16 * (p.hover ?? 0) : 0), [-0.12, 0.08, 0.04, 0, 0, 0, 0, 0][i] + 0.02 * Math.sin(clk * 0.8 - i * 0.6), raft), land, gl);
      const wave = -A * SIDE[i] * Math.sin(s0 - i * 0.5) * 1.05, yaw = lerp(wave + turn * lerp(0.75, -0.85, k), turn * lerp(0.55, -0.4, k) + gm * (i < 3 ? 0.07 : -0.05) * Math.sin(h2), gl) + (i === 0 ? look * 0.7 : i === 1 ? look * 0.45 : 0);
      const rl = lerp(-turn * 0.4 * (1 - 0.5 * k), gm * 0.05 * Math.sin(h2 + i * 0.3) + scratch * 0.28 * ease(0, 1, (i - 1) / 3) * (inner.id & 1 ? 1 : -1), gl);
      if (i === 2) roll2 = rl;
      Q[i].setFromAxisAngle(Y, lerp(yaw, sd * DOZE[i] * (1 + 0.03 * breath), zz)).multiply(qa.setFromAxisAngle(Z, lerp(pitch, i < 3 ? 0.1 : 0, zz))).multiply(qb.setFromAxisAngle(X, rl * (1 - zz)));
    }
    P[0].set(0, 0, 0); for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    c.copy(rest[3]).add(rest[4]).sub(P[3]).sub(P[4]).multiplyScalar(0.5);
    if (gl > 0) { // 가장 낮은 마디의 배가 모래에 닿게 — 던질 때는 가슴이 들리고 배가 받친다
      let low = 9; for (let i = 1; i < N; i++) low = Math.min(low, P[i].y - under[i] * Math.cos(Math.asin(clampN(2 * (Q[i].x * Q[i].y + Q[i].w * Q[i].z), -1, 1)))); const y = G - low - 0.012 * napS * still; lift += (y - lift) * (dt > 0 ? ex(0.05) : 1); if (dt <= 0) lift = y;
      c.y = lerp(c.y, lift, gl); c.x += gm * (stride / (Math.PI * 2)) * 0.72 * Math.sin(h0 - 4.9); // 던질 때 쑥 나가고 끌어올 때 머문다 — 2026-12-28 0.35 → 0.72: 배를 깐 채 고르게 미끄러져 얼음판 위 같았다. 끌어오는 동안은 거의 멈춘다
    }
    // 배를 위로 — 빠르지 않게 헤엄칠 때 가끔 반 바퀴 굴러 한동안 그대로 간다
    if (dt > 0) { rollT -= dt * (sw > 0.9 && raft < 0.05 && floor < 0.1 && vel > 0.08 ? 1 : 0.15); if (rollT < 0) { rollWant = rollWant ? 0 : 1; rollT = rollWant ? 5 + 5 * mod1(Math.sin(clk * 7.7) * 4375.8) : 16 + 14 * mod1(Math.sin(clk * 12.9) * 4375.8); } if (sw < 0.9 || raft > 0.05 || floor > 0.2) rollWant = 0; roll += clampN(rollWant - roll, -dt / 1.8, dt / 1.8); }
    // 병처럼 떠 있기 — 코끝을 물 위에 두고 몸은 아래로 늘어뜨린다(살짝 기울고 천천히 흔들린다)
    const stand = raft * (1.28 + 0.07 * Math.sin(clk * 0.5)), cy = rest[3].y; qg.setFromAxisAngle(Z, stand).multiply(qa.setFromAxisAngle(X, ease(0, 1, roll) * Math.PI * (inner.id & 1 ? 1 : -1)));
    t.copy(P[0]).add(c); t.y -= cy; t.applyQuaternion(qg); t.y += cy - raft * (0.62 + 0.03 * Math.sin(clk * 0.9)); spine[0].position.copy(t); spine[0].quaternion.copy(qg).multiply(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(Q[i - 1]).invert().multiply(Q[i]);
    if (zz > 0.002) { // 배 가운데를 축으로 옆으로 눕히고, 가장 낮은 옆구리가 모래에 닿게
      const yy = P[3].y + c.y; let low = 9; qb.setFromAxisAngle(X, sd * 1.3 * zz);
      for (let i = 1; i < N; i++) { lie.copy(P[i]).add(c); lie.y -= yy; low = Math.min(low, lie.applyQuaternion(qb).y + yy - under[i] * 0.95); }
      lie.copy(P[0]).add(c); lie.y -= yy; lie.applyQuaternion(qb); lie.y += yy + (G - low) * Math.min(1, zz * 3); spine[0].position.lerp(lie, Math.min(1, zz * 4)); spine[0].quaternion.premultiply(qb);
    }

    /* ── 앞발 ── 짓는 자세는 45° 로 벌렸다. fold 1 = 몸 옆에 붙임. 돌 때 바깥 발을 내밀고, 느리면 살살 젓는다 */
    const idle = sw * ease(0.16, 0.05, vel) * (1 - floor), w = clk * 1.3;
    for (const f of fore) {
      const steer = sw * clamp01(Math.abs(turn) * 0.9 + (Math.sign(turn) === f.side ? 0.25 * Math.abs(turn) : 0)), open = Math.max(steer * 0.7, idle * 0.6, raft * 0.55, floor * 0.35), fold = sw * (1 - open), row = Math.sin(w + f.side * 0.9);
      const paw = scratch * (f.side === (inner.id & 1 ? 1 : -1) ? 1 : 0), scr = Math.sin(clk * 8.5), fi = f.side > 0 ? 0 : 1;
      let back = fold * 0.62 - idle * 0.3 * row; const swimDown = fold * 0.12 + idle * 0.22 * Math.cos(w + f.side); let down = swimDown, palm = 0;
      if (gl > 0) { // 뭍에선 발끝이 모래에 놓이게 어깨 각을 푼다(상체를 들면 더 내리고, 던질 때는 떼었다 짚는다)
        t.copy(f.hip).applyQuaternion(Q[2]).add(P[2]).add(c); const pitch = Math.asin(clampN(2 * (Q[2].x * Q[2].y + Q[2].w * Q[2].z), -1, 1)), dy2 = f.tip.y, dz = Math.abs(f.tip.z), r = Math.hypot(dy2, dz), want2 = G + 0.02 + 0.06 * gm * cl - t.y - pawXl[fi] * Math.sin(pitch), a0 = Math.atan2(-dy2, dz);
        const dn = clampN(Math.asin(clampN(-want2 / r, -0.98, 0.98)) - a0, -0.7, 0.8) - f.side * roll2 * gm; down = lerp(swimDown, dn - paw * 0.55, gl);
        // 짚은 발끝은 모래 위 그 자리에 둔다: 끌어오는 동안 몸이 나아간 만큼 발끝 자리를 뒤로 물리고(몸 기준), 던지는 동안 들어서 다음 자리로 옮긴다. 어깨를 앞뒤로 돌려 그 자리를 맞춘다
        const homeX = t.x + lerp(f.pad.x, -0.03, move), reach = 0.24 * stride;
        if (Number.isNaN(pawX[fi]) || gm < 0.02) pawX[fi] = pawX0[fi] = homeX;
        else if (thr <= 0) pawX0[fi] = pawX[fi] = Math.max(pawX[fi] - 2 * pace.raw * dt, homeX - 0.22);
        else pawX[fi] = lerp(pawX0[fi], homeX + reach, ease(0, 1, thr));
        const ca = Math.cos(dn), sa = Math.sin(dn), yr = f.pad.y * ca - Math.abs(f.pad.z) * sa, zr = f.pad.y * sa + Math.abs(f.pad.z) * ca, R = Math.hypot(f.pad.x, zr), xl = (pawX[fi] - t.x + yr * Math.sin(pitch)) / Math.cos(pitch);
        pawXl[fi] = clampN(xl, -0.92 * R, 0.92 * R);
        const swing = Math.atan2(f.pad.x, Math.abs(zr)) - Math.asin(pawXl[fi] / R); back = lerp(back, lerp(-0.2, swing, move), gl);
        // 짚은 손바닥은 돌지 않는다 — 어깨가 도는 만큼 발목에서 되돌린다(예전엔 손바닥이 어깨를 축으로 쓸려 앞발 끝이 몸 빠르기의 0.6 ~ 0.9배로 미끄러졌다)
        if (gm < 0.02) hold[fi] = hold0[fi] = swing; else if (thr <= 0) hold0[fi] = hold[fi]; else hold[fi] = lerp(hold0[fi], swing, ease(0, 1, thr));
        palm = clampN(swing - hold[fi], -0.9, 0.9) * gm;
      }
      back = lerp(back, 0.72, zz); down = lerp(down, 0.12, zz); palm *= 1 - zz; // 잘 땐 앞발을 옆구리에 붙인다
      back -= paw * (0.5 + 0.2 * scr); f.b[0].quaternion.setFromAxisAngle(Y, -f.side * back).multiply(qa.setFromAxisAngle(X, f.side * down)); // Y − = 뒤로 붙이기(왼쪽 기준), X + = 끝을 내리기
      f.b[1].quaternion.setFromAxisAngle(Y, -f.side * (fold * 0.22 - paw * 0.4));
      f.b[2].quaternion.setFromAxisAngle(Y, -f.side * (-palm + fold * 0.2 - idle * 0.25 * Math.sin(w + f.side * 0.9 - 0.7) - paw * 0.3 * scr)).multiply(qa.setFromAxisAngle(X, f.side * (sw * 0.1 * fold)));
      f.b[3].quaternion.setFromAxisAngle(X, f.side * (idle * 0.16 * Math.cos(w + f.side - 0.9)));
    }
    /* ── 뒷지느러미 ── 몸 끝과 같이 좌우로 쓸되 끝이 늦고, 쓸어 내는 쪽만 부채를 편다 */
    const beat = s0 - 7 * 0.5;
    // 뭍에선 뒷지느러미가 모래에 얹힌다(2026-12-28 — 예전엔 꼬리 끝에서 곧게 뻗어 몸길이 0.04 ~ 0.08 만큼 떠 있었다). 던질 때만 살짝 들린다. 바나나 자세는 그대로 든다
    const T1 = N - 1, tailP = Math.asin(clampN(2 * (Q[T1].x * Q[T1].y + Q[T1].w * Q[T1].z), -1, 1)), rest3 = gl > 0 ? clampN(Math.asin(clampN((P[T1].y + c.y - G - 0.058 - 0.03 * gm * cl) / 0.4, -0.5, 0.9)) - tailP, -0.5, 0.8) * gl * (1 - ban) * (1 - zz) : 0;
    for (const l of hind) {
      const lead = 0.5 + 0.5 * Math.sin(beat + (l.side > 0 ? -0.9 : 2.24)), fan = lerp(0.62, 1.16, lerp(0.45, lead, A)), rest2 = gl * lerp(0.8, 0.95, ban) + raft * 0.1;
      l.b[0].quaternion.setFromAxisAngle(Y, -A * 0.16 * Math.sin(beat - 0.5) + l.side * (0.1 * A * lead - 0.1 * gl)).multiply(qa.setFromAxisAngle(Z, -0.1 * ban + rest3 * 1.15));
      l.b[1].quaternion.setFromAxisAngle(Y, -A * 0.34 * Math.sin(beat - 1.0) + l.side * (0.06 * A - 0.08 * gl)).multiply(qa.setFromAxisAngle(Z, -0.12 * ban - rest3 * 0.2 + gm * 0.06 * Math.sin(h0 - 4.6)));
      l.b[2].quaternion.setFromAxisAngle(Y, -A * 0.42 * Math.sin(beat - 1.55) + l.side * 0.03 * Math.sin(clk * 0.8)); l.b[1].scale.y = lerp(fan, rest2, Math.max(gl, raft * 0.6)); l.b[2].scale.y = 1;
    }
  };
}

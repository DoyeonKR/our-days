/** 수달의 움직임(2026-12-04). 예전 몸은 다리가 없는 관이라 모래사장에서도 누운 채 미끄러졌다. 실제 수달은:
 *   · 헤엄 — 몸통에서 꼬리 끝까지 위아래로 물결친다(뒤로 갈수록 크게). 두 뒷발을 같이 차고 앞발은 가슴에 붙인다. 몇 번 치고 미끄러지고, 가끔 몸을 한 바퀴 굴린다. 천천히 갈 땐 네 발을 번갈아 젓는다.
 *   · 걷기 — 등을 둥글게 굽히고 머리를 낮춘 채 네 발을 차례로 딛는다(왼뒤 · 왼앞 · 오른뒤 · 오른앞). 딛은 발은 땅에 붙어 있다(legmotion 의 Walker). 꼬리는 뒤로 끌린다.
 *   · 멈추면 — 둘러보고, 코를 박고 냄새를 맡고, 가끔 뒷발로 앉아 상체를 곧게 세우고 망을 본다(앞발은 가슴 앞에).
 *   · 모래사장이 없는 수조에선 수면에 엎드려 떠서 고개를 들고 쉰다(습성 raft "prone" · course.belly).
 *  해달(sea, 2026-12-05) — 같은 관절, 다른 버릇. 수면에 누워 쉰다(엔진이 course.belly 만큼 몸을 뒤집는다): 머리 · 뒷발 · 꼬리를 물 밖으로 들고 앞발을 가슴에 모은다. 가끔 조개를 두드려 깨고 배를 문지른다. 헤엄은 수달보다 느리게, 큰 뒷발을 같이 찬다.
 *  민발톱수달(wipe, 2026-12-31) — 뒷발로 앉은 때의 두 번에 한 번은 망을 보는 대신 손가락으로 얼굴을 닦는다(먹고 나면 늘 그런다). 잠은 말리지 않고 배를 깔고 턱을 두 손에 얹는다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/otter-build.mjs · seaotter-build.mjs · cape/clawless-otter-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace, twoBone } from "./rigpose.ts";
import { type Leg, Walker } from "./legmotion.ts";

const SPINE = ["spine_0", "neck_1", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5", "tail_2", "tail_3", "tail_4"] as const;
/** 가슴 · 골반이 사슬에서 몇 번째인가 */
const CHEST = 2, HIP = 5;
export const isOtterRig = (inner: T.Object3D) => hasBones(inner, ["neck_1", "spine_5", "tail_4", "knee_L", "paw_L"]) && inner.getObjectByName("fin_L")?.parent?.name === "spine_1";
/** 길이 주는 몸 두께(habits restThick 1) — 발바닥이 놓일 높이(몸길이) */
export const OTTER_HEIGHT = 0.12;
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
type Limb = { b: T.Object3D[]; side: 1 | -1; fore: boolean; par: number; hip: T.Vector3; l1: number; l2: number; d1: T.Vector3; d2: T.Vector3; d3: T.Vector3; hz: T.Vector3; r1: T.Quaternion; r2: T.Quaternion; r3: T.Quaternion; f1: T.Quaternion; f2: T.Quaternion; g: Leg; wrist: number };

export function otterMotion(inner: T.Group, sea = false, wipe = false): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (n: string) => inner.getObjectByName(n)!, spine = SPINE.map(bone), off = spine.map((b) => b.position.clone()), N = spine.length, rest: T.Vector3[] = []; { const p = new T.Vector3(); spine.forEach((_, i) => { p.add(off[i]); rest.push(p.clone()); }); }
  // 발바닥 높이 · 꼬리 마디마다의 굵기 — 그물에서 잰다
  let sole = 0; const thick = new Array(N).fill(0.03) as number[]; inner.updateMatrixWorld(true); inner.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return; const v = new T.Vector3(), idx = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone)), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { o.getVertexPosition(i, v); sole = Math.min(sole, v.y); const own = idx.indexOf(si.getX(i)); if (own >= HIP + 1 && sw.getX(i) > 0.5) thick[own] = Math.max(thick[own], rest[own].y - v.y); }
  });
  const G = -2 * OTTER_HEIGHT, sitHip = 0.17, drop = G - sole; // 짓는 자세에서 발바닥이 모래에 닿게 몸 전체를 옮기는 만큼
  const limbs: Limb[] = ([["L", 1, true, 0.25], ["R", -1, true, 0.75], ["L", 1, false, 0], ["R", -1, false, 0.5]] as const).map(([s, side, fore, phase]) => {
    const b = (fore ? [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`] : [`leg_${s}`, `knee_${s}`, `ankle_${s}`]).map(bone), par = fore ? CHEST : HIP, hip = b[0].position.clone(), d1 = b[1].position.clone(), d2 = b[2].position.clone(), n = d1.clone().cross(d2), W = rest[par].clone().add(hip).add(d1).add(d2), home = new T.Vector3(W.x, 0, W.z), d3 = new T.Vector3(1, 0, 0), hz = new T.Vector3(0, 0, fore ? 1 : -1);
    return { b, side, fore, par, hip, l1: d1.length(), l2: d2.length(), d1, d2, d3, hz, r1: basis(d1, n, new T.Quaternion()).invert(), r2: basis(d2, n, new T.Quaternion()).invert(), r3: basis(d3, hz, new T.Quaternion()).invert(), f1: basis(d1, hz, new T.Quaternion()).invert(), f2: basis(d2, hz, new T.Quaternion()).invert(), g: { home, at: home.clone(), from: home.clone(), phase, swing: false } as unknown as Leg, wrist: W.y - sole };
  });
  const W = new Walker(limbs.map((l) => l.g), 0, 0.062, 0.3);
  const Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), qa = new T.Quaternion(), qb = new T.Quaternion(), qg = new T.Quaternion(), pi = new T.Quaternion(), g1 = new T.Quaternion(), g2 = new T.Quaternion(), g3 = new T.Quaternion(), w1 = new T.Quaternion(), w2q = new T.Quaternion(), w3 = new T.Quaternion(), wq = new T.Quaternion();
  const J = new T.Vector3(), t = new T.Vector3(), d1 = new T.Vector3(), d2 = new T.Vector3(), d3 = new T.Vector3(), nn = new T.Vector3(), pole = new T.Vector3(), c = new T.Vector3(), fwd = new T.Vector3(), hn = new T.Vector3();
  const pace = new Pace(), ph = (inner.id % 97) * 0.39; let landS = -1, raftS = 0, swim = (inner.id % 11) / 11, power = 1, move = 0, sitS = 0, roll = 0, rollT = 6 + (inner.id % 9), last = NaN, paddle = 0, zS = 0;
  // 자는 자세(2026-12-29) — 수달은 도넛처럼 말려 꼬리로 코를 덮는다: 마디마다 절대 각(앞 → 뒤, 합쳐 거의 한 바퀴). 몸통 두께는 그물에서 잰다
  const RING = wipe ? [0.42, 0.26, 0.1, 0.02, -0.04, -0.12, -0.26, -0.44, -0.62, -0.8] : [3, 2.2, 1.25, 0.5, -0.15, -0.85, -1.6, -2.35, -3.1, -3.75], deep = new Array(N).fill(0.05) as number[];
  inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const v = new T.Vector3(), idx = spine.map((b) => o.skeleton.bones.indexOf(b as T.Bone)), si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { const own = idx.indexOf(si.getX(i)); if (own < 0 || sw.getX(i) < 0.6) continue; o.getVertexPosition(i, v); deep[own] = Math.max(deep[own], rest[own].y - v.y); } });
  // 얼굴 닦는 손이 볼 속으로 들지 않게 — 새끼는 머리가 커서 볼이 바깥으로 더 나온다(다 큰 것 0.105 보다 넓은 만큼 손을 벌린다)
  let cheek = 0; if (wipe) inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const v = new T.Vector3(), own = o.skeleton.bones.indexOf(spine[0] as T.Bone), si = o.geometry.attributes.skinIndex; for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { if (si.getX(i) !== own) continue; o.getVertexPosition(i, v); if (Math.abs(v.x - rest[0].x) < 0.04 && v.y < rest[0].y) cheek = Math.max(cheek, Math.abs(v.z) - 0.105); } });
  const ang = (a: number, splay: number, side: number, o: T.Vector3) => o.set(Math.sin(a) * Math.cos(splay), -Math.cos(a) * Math.cos(splay), side * Math.sin(splay)); // 아래(0)에서 앞으로 a 만큼 든 방향

  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { land?: number; fours?: number; belly?: number; upright?: number }; pace.step(inner, time, p); const { dt, vel } = pace, ex = (tau: number) => pace.ex(tau), clk = pace.clock + ph, turn = clampN(pace.turn, -1.1, 1.1);
    const want = Math.max(ease(0.55, 0.95, p.land ?? 0), p.fours ?? 0); if (landS < 0) landS = want; landS += (want - landS) * ex(0.35); const gl = landS < 0.002 ? 0 : landS, sw = 1 - gl; raftS += (clamp01(p.belly ?? 0) - raftS) * ex(0.7); const raft = raftS * sw;
    // 앞발(paws.ts) — 사냥에선 두 앞발로 움켜쥐고, 해달은 누워 조개를 다룬다(clam)
    const hold = p.paws?.hold ?? 0, clam = sea ? (p.paws?.clam ?? 0) * raft : 0, raise = p.paws?.lift ?? 0, pry = p.paws?.pry ?? 0, eat = p.paws?.eat ?? 0;
    inner.getWorldQuaternion(wq); fwd.set(1, 0, 0).applyQuaternion(wq); const head = Math.atan2(-fwd.z, fwd.x), dy = head - last, om = dt > 0 && !Number.isNaN(last) ? clampN(Math.atan2(Math.sin(dy), Math.cos(dy)) / dt, -4, 4) : 0; last = head;
    // 2026-12-28 — 디딘 발은 거른 빠르기가 아니라 이번 프레임에 실제로 나아간 만큼 물러난다
    const V = vel * 2; if (gl > 0.02) W.step(dt, lerp(V, pace.raw * 2, 0.7), 0, om, 0); const go = ease(0.02, 0.12, V + Math.abs(om) * 0.12); move += (go - move) * ex(0.25); const wk = W.walk * Math.PI * 2, still = gl * (1 - move), gm = gl * move; zS += (clamp01(p.sleep ?? 0) - zS) * ex(0.6); const zz = zS * still, zr = sea ? zS * raft * (1 - clam) : 0, sd = inner.id & 1 ? 1 : -1; // zz 뭍에서 말려 자기 · zr 물에 누워 앞발을 턱 밑에 모으고 자기

    /* ── 물결 ── 몇 번 세게 치고 미끄러진다. 아주 느리면(0.22 아래) 물결 대신 네 발을 번갈아 젓는다 */
    const slow = sea ? 0 : Math.max(raft, ease(0.26, 0.14, vel)); paddle += (slow - paddle) * ex(0.4); const cyc = mod1((clk + 0.5 * Math.sin(clk * 0.6)) / 3.1), on = cyc < 0.68 || vel > 0.8 ? 1 : 0.34; power += (on - power) * ex(0.28); // 2026-12-25 — 미끄러질 때도 몸이 굳지 않게(0.16 → 0.34), 치기와 미끄러지기 사이를 더 천천히 넘는다
    swim = mod1(swim + dt * sw * lerp((0.75 + 1.25 * clamp01(vel)) * (sea ? 0.72 : 1), 0.8, paddle)); const s0 = swim * Math.PI * 2, A = sw * (1 - paddle) * power * clampN((p.amp ?? 1) * 1.1, 0.35, 1) * (sea ? (1 - raft) * 0.85 : 1);
    // 배 문지르기(해달이 누웠을 때) — 저마다 다른 때. 2026-12-29 — 조개도 없이 가슴을 두드리던 몸짓은 뺐다(조개는 특기 crack 이 진짜로 쥐여 준다)
    const rub = sea ? raft * (1 - clam) * (1 - zr) * ease(0.2, 0.7, Math.sin(clk * 0.23 + 4)) : 0, chew = eat * Math.sin(clk * 7.5);
    // 망보기 — 멈춰 있으면 24초마다 한 번 뒷발로 앉아 상체를 세운다
    const up = still * (1 - zz) * ease(0.74, 0.84, Math.sin(clk * 0.26 + 0.8)); sitS += (up - sitS) * ex(0.5); const U = sitS * gl, sitK = clk * 0.26 + 0.8, wp = wipe && Math.floor(sitK / (Math.PI * 2)) % 2 === 0 ? U * ease(0.84, 0.93, Math.sin(sitK)) : 0, sniff = still * (1 - U) * (1 - zz) * ease(0.45, 0.75, Math.sin(clk * 0.41 + 2.6)), look = (still * (1 - sniff) * (1 - zz) + raft * (1 - clam) * (1 - zr)) * (0.7 * Math.sin(clk * 0.47) * ease(-0.35, 0.5, Math.sin(clk * 0.27 + 1)) + 0.1 * Math.sin(clk * 1.3));

    /* ── 척추 ── 자세는 모델 틀의 절대 각(앞 → 뒤). 각이 + 면 그 마디의 뒤가 내려간다 */
    const WAVE = [0.04, 0.065, 0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.45, 0.5], // 2026-12-25 — 가슴 · 허리도 같이 물결친다(예전엔 몸통이 널빤지처럼 곧고 꼬리만 흔들렸다)
       WALK = [-0.02, 0.1, -0.14, -0.06, 0.1, 0.34, 0.42, 0.34, 0.16, 0.04], STAND = [0.06, 0.5, -0.06, -0.05, 0.06, 0.32, 0.44, 0.36, 0.17, 0.02], SNIFF = [-0.34, -0.34, -0.2, -0.08, 0.08, 0.32, 0.42, 0.34, 0.16, 0.04], SIT = [0.1, 1.1, 1.24, 1.2, 1.05, 0.62, 0.4, 0.1, 0, 0], RAFT = sea ? [-0.62, -0.66, -0.3, -0.12, -0.02, 0.05, 0.1, 0.12, 0.1, 0.06] : [0.14, 0.34, 0.22, 0.12, 0.07, 0.05, 0.04, 0.02, 0, 0], GAIT = [0.05, 0.09, 0.07, 0, -0.07, -0.08, 0.04, 0.12, 0.16, 0.16];
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), wave = A * WAVE[i] * Math.sin(s0 - i * 0.66) * 1.15 + (i === 0 ? -0.6 * A * 0.07 * Math.sin(s0 - 0.66) : 0);
      const land = lerp(lerp(lerp(STAND[i], SNIFF[i], sniff), WALK[i], move), SIT[i], U) + gm * (i >= 2 && i <= 5 ? 0.035 * Math.sin(2 * wk + 0.5 - i * 0.5) : i < 2 ? 0.03 * Math.sin(2 * wk) : 0) + still * (i === 0 ? 0.04 * Math.sin(clk * 9) * sniff : i > 1 && i < 5 ? 0.008 * Math.sin(clk * 1.7) : 0);
      const pitch = lerp(lerp(wave, RAFT[i] + 0.025 * Math.sin(clk * 1.1 - i * 0.5) + (i < 2 ? -clam * ([0.16, 0.1][i] + eat * ([0.46, 0.2][i] + 0.035 * chew) - 0.09 * raise * (1 - pry)) : 0) - (i < 4 ? zr * [0.3,0.25,0.1,0][i] : 0), raft) + sw * (1 - raft) * paddle * [0.1, 0.16, 0.1, 0.04, 0, 0, 0, 0, 0, 0][i], land, gl) - hold * (i === 0 ? 0.4 : i === 1 ? 0.16 : 0) - (wp > 0 ? wp * (i === 0 ? 0.62 + 0.05 * Math.sin(clk * 5.2) : i === 1 ? 0.3 : 0) : 0);
      const yaw = lerp(turn * lerp(0.7, -0.95, k) + (i > 6 ? 0.1 * paddle * Math.sin(clk * 1.3 - i * 0.7) : 0), GAIT[i] * Math.cos(wk - (i > 5 ? (i - 5) * 0.6 : 0)) * move * 1.4 + turn * lerp(0.5, -0.4, k) + (i > 5 ? still * 0.1 * Math.sin(clk * 0.6 - i * 0.5) : 0), gl) + (i === 0 ? look * 0.7 : i === 1 ? look * 0.4 : 0);
      const rl = lerp(-turn * 0.5 * (1 - 0.5 * k), gm * 0.07 * Math.sin(wk + (i > 3 ? Math.PI * 0.75 : 0)), gl);
      Q[i].setFromAxisAngle(Y, lerp(yaw, sd * RING[i], zz)).multiply(qa.setFromAxisAngle(Z, lerp(pitch, (i === 0 ? (wipe ? 0.02 : -0.12) : i === 1 ? (wipe ? -0.36 : -0.1) : wipe && i === 2 ? -0.16 : 0) + 0.01 * Math.sin(clk * 1.3), zz))).multiply(qb.setFromAxisAngle(X, rl * (1 - zz)));
    }
    P[0].set(0, 0, 0); for (let i = 1; i <= HIP + 1; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    // 뿌리가 머리라 — 허리(3 · 4)가 제자리에 오게 옮긴다. 땅에선 어깨와 골반의 높이, 앉으면 골반이 모래 가까이
    c.copy(rest[3]).add(rest[4]).sub(P[3]).sub(P[4]).multiplyScalar(0.5);
    if (gl > 0) { const stand = (rest[CHEST].y + rest[HIP].y - P[CHEST].y - P[HIP].y) / 2 + drop - 0.012 * move + 0.007 * Math.sin(2 * wk + 1) * move - 0.03 * sniff, low = G + sitHip - P[HIP].y, sx = rest[HIP].x - 0.02 - P[HIP].x; c.y = lerp(c.y, lerp(stand, low, U), gl); c.x = lerp(c.x, lerp(c.x, sx, U), gl); if (zz > 0) { let low = 9; for (let i = 1; i <= HIP; i++) low = Math.min(low, P[i].y - deep[i] * 0.92); c.y = lerp(c.y, G + 0.035 - low, zz); } }
    for (let i = 0; i <= HIP + 1; i++) P[i].add(c);
    // 꼬리 — 모래 밑으로 들어가지 않게 마디마다 내려가는 각을 묶는다
    for (let i = HIP + 1; i < N; i++) {
      if (gl > 0 && i > HIP) { const len = i < N - 1 ? off[i + 1].length() : 0.2, floor = G + thick[Math.min(N - 1, i + 1)] * 0.9, dropMax = Math.asin(clampN((P[i].y - floor) / len, -0.9, 0.95)); qa.copy(Q[i]); J.set(-1, 0, 0).applyQuaternion(qa); const a = Math.asin(clampN(-J.y, -1, 1)); if (a > dropMax) Q[i].premultiply(qb.setFromAxisAngle(t.set(-J.z, 0, J.x).normalize(), (a - dropMax) * gl)); }
      if (i < N - 1) P[i + 1].copy(off[i + 1]).applyQuaternion(Q[i]).add(P[i]);
    }
    // 굴리기 — 빠르게 헤엄치다 가끔 한 바퀴
    if (dt > 0) { rollT -= dt * (sw > 0.9 && vel > 0.35 && raft < 0.05 ? 1 : 0.1); if (rollT < 0 && roll <= 0) { roll = 1e-4; rollT = 10 + 12 * mod1(Math.sin(clk * 12.9) * 4375.8); } if (roll > 0) { roll += dt / 1.7; if (roll >= 1) roll = 0; } if (sw < 0.5) roll = 0; }
    qg.setFromAxisAngle(X, ease(0, 1, roll) * Math.PI * 2 * (inner.id & 1 ? 1 : -1)); const cy = rest[3].y; t.copy(P[0]); t.y -= cy; t.applyQuaternion(qg); t.y += cy; spine[0].position.copy(t); spine[0].quaternion.copy(qg).multiply(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(Q[i - 1]).invert().multiply(Q[i]);

    /* ── 다리 ── */
    for (const l of limbs) {
      const par = Q[l.par]; pi.copy(par).invert(); J.copy(l.hip).applyQuaternion(par).add(P[l.par]);
      // 물속(몸 틀) — 앞발은 가슴에 접어 붙이고 뒷발은 뒤로 뻗어 같이 찬다. 느리면 번갈아 젓는다
      const kick = Math.sin(s0 - 5 * 0.66 - 0.5) * A, u = Math.PI * 2 * (swim + l.g.phase), row = Math.sin(u), lift = Math.max(0, Math.cos(u)); let a1: number, a2: number, a3: number, sp: number;
      if (l.fore) { a1 = lerp(-0.95, -0.15 + 0.55 * row, paddle); a2 = lerp(-1.42, -0.05 + 0.75 * row + 0.9 * lift, paddle); a3 = lerp(-1.6, 0.35 + 0.95 * row - 0.5 * lift, paddle); sp = lerp(0.16, 0.22, paddle); }
      else { // 2026-12-25 — 뒷다리는 꼬리 옆으로 뒤로 뻗는다(예전엔 허벅지가 아래로 처져 몸 밑에 매달렸다). 해달은 큰 물갈퀴를 꼬리와 같이 위아래로 친다
        const fl = Math.sin(s0 - 5 * 0.66 - 1.2) * A;
        a1 = lerp(sea ? -1.16 + 0.3 * kick : -1.04 + 0.4 * kick, -0.25 + 0.4 * row, paddle); a2 = lerp(sea ? -1.5 + 0.26 * kick : -1.48 + 0.3 * kick, -1.15 + 0.5 * row + 0.2 * lift, paddle); a3 = lerp((sea ? -1.6 : -1.46) + (sea ? 0.6 : 0.42) * fl, -1.0 + 0.85 * row, paddle); sp = lerp(sea ? 0.26 : 0.3, 0.34, paddle); }
      if (sea && raft > 0.001) { // 누운 자세(몸이 뒤집혀 있어 '아래' 가 하늘) — 앞발은 가슴 앞에 모으고 뒷발은 발가락을 들고 까딱인다
        // 2026-12-28 — 뒷발은 꼬리 옆에 모아 물갈퀴를 하늘로 세운다(예전엔 두 다리가 양옆으로 벌어져 뒤로 뻗은 노 같았다). 발끝은 머리 쪽으로 살짝 굽고, 가끔 한 발씩 물을 젓는다
        const w = Math.sin(clk * 0.9 + l.side * 1.4), scull = ease(0.35, 0.8, Math.sin(clk * 0.29 + 2)) * Math.sin(clk * 2.1 + l.side * 1.57), toe = 0.22 + 0.12 * Math.sin(clk * 0.7 + l.side * 1.1) - 0.42 * scull, 
          F = l.fore ? [-0.12 + 0.08 * w, lerp(1.42, 0.7 + 0.4 * w, rub), lerp(1.95, 2.0, rub), lerp(-0.34, -0.14, rub)] : [-0.8 + 0.06 * w, -1.3 + 0.1 * w, toe, 0.13];
        a1 = lerp(a1, F[0], raft); a2 = lerp(a2, F[1], raft); a3 = lerp(a3, F[2], raft); sp = lerp(sp, F[3], raft);
      }
      // 움켜쥐기 — 두 앞발을 턱 밑으로 뻗어 양옆에서 잡고, 번갈아 고쳐 쥔다
      if (hold > 0 && l.fore) { const w = 0.1 * Math.sin(clk * 8 + l.side * 1.5); a1 = lerp(a1, 0.82 + w, hold); a2 = lerp(a2, 1.34 - w * 0.6, hold); a3 = lerp(a3, 1.6 + w, hold); sp = lerp(sp, -0.06, hold); }
      if (zz > 0.001) { const F = l.fore ? [-0.75, 1.2, 1.5, 0.3] : [1.05, -1.2, 1.45, 0.4]; a1 = lerp(a1, F[0], zz); a2 = lerp(a2, F[1], zz); a3 = lerp(a3, F[2], zz); sp = lerp(sp, F[3], zz); } // 네 발을 배 밑에 접는다
      ang(a1, sp, l.side, d1); ang(a2, sp * 0.6, l.side, d2); ang(a3, l.fore ? 0.12 : lerp(0.12, 0.2, sea ? raft : 0), l.side, d3);
      g1.copy(basis(d1, l.hz, qa)).multiply(l.f1); g2.copy(basis(d2, l.hz, qa)).multiply(l.f2); g3.copy(basis(d3, l.hz, qa)).multiply(l.r3);
      // 조개를 든 앞발 — 각이 아니라 자리로 정한다(어깨에서 잰 몸 틀, '아래' 가 하늘): 가슴 위의 돌(raise 0) ↔ 팔을 다 편 높이(1), 벌릴 땐 양옆으로 당기고(pry), 먹을 땐 입가로(eat)
      if (clam > 0.001 && l.fore) {
        const R = l.l1 + l.l2, dx = lerp(lerp(lerp(-0.3, 0.02, raise), -0.06, pry), 0.34 + 0.03 * chew, eat), dy = lerp(lerp(lerp(0.56, 0.95, raise), 0.7, pry), 0.9 + 0.03 * chew, eat), dz = 0.075 + 0.045 * pry * (1 - 0.5 * eat) + 0.012 * pry * Math.sin(clk * 9 + l.side);
        t.set(J.x + dx * R, J.y - dy * R, l.side * dz).sub(J).applyQuaternion(pi); pole.set(-1, 0.25, l.side * 0.7).applyQuaternion(pi); twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        ang(lerp(lerp(0.9, 0.5, raise), 0.8, eat), -0.1, l.side, d3).applyQuaternion(pi); hn.copy(l.hz).applyQuaternion(pi);
        g1.slerp(w1.copy(basis(d1, nn, qa)).multiply(l.r1), clam); g2.slerp(w2q.copy(basis(d2, nn, qa)).multiply(l.r2), clam); g3.slerp(w3.copy(basis(d3, hn, qa)).multiply(l.r3), clam);
      }
      // 해달의 잠 — 두 앞발을 턱 밑에 모은다(머리 틀에서 정한 자리로 손목을 뻗는다 · 앞발이 짧아 눈까지는 못 닿는다)
      if (zr > 0.001 && l.fore) {
        t.set(0.03, -0.12 + 0.006 * Math.sin(clk * 1.1), l.side * 0.04).applyQuaternion(Q[0]).add(P[0]).sub(J).applyQuaternion(pi); pole.set(-0.4, -0.2, l.side * 1.2).applyQuaternion(pi); twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        d3.set(0.75, -0.15, -l.side * 0.65).normalize().applyQuaternion(Q[0]).applyQuaternion(pi); hn.copy(l.hz).applyQuaternion(pi);
        g1.slerp(w1.copy(basis(d1, nn, qa)).multiply(l.r1), zr); g2.slerp(w2q.copy(basis(d2, nn, qa)).multiply(l.r2), zr); g3.slerp(w3.copy(basis(d3, hn, qa)).multiply(l.r3), zr);
      }
      // 민발톱수달의 잠 — 두 손을 모래에 펴 턱 밑에 받친다
      if (wipe && zz > 0.001 && l.fore) {
        t.set(-0.02, 0, l.side * 0.05).applyQuaternion(Q[0]).add(P[0]); t.y = G + l.wrist; t.sub(J).applyQuaternion(pi); pole.set(-1, 0.2, l.side * 0.9).applyQuaternion(pi); twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        d3.set(1, 0, -l.side * 0.3).normalize().applyQuaternion(pi); hn.copy(l.hz).applyQuaternion(pi);
        g1.slerp(w1.copy(basis(d1, nn, qa)).multiply(l.r1), zz); g2.slerp(w2q.copy(basis(d2, nn, qa)).multiply(l.r2), zz); g3.slerp(w3.copy(basis(d3, hn, qa)).multiply(l.r3), zz);
      }
      if (gl > 0.001) {
        const k = l.g, air = Math.max(0, k.at.y), hang = l.fore ? U : 0;
        t.set(k.at.x + (l.fore ? 0 : 0.085 * U), G + l.wrist + air + (l.fore ? 0 : 0.35 * air), k.at.z * (l.fore ? 0.96 : 0.96 + 0.32 * U)).sub(J).applyQuaternion(pi); pole.set(l.fore ? -1 : 1, 0.1, l.side * 0.3).applyQuaternion(pi); twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        d3.set(Math.cos(air * 3.2), -Math.sin(air * 3.2), 0).applyQuaternion(pi); hn.copy(l.hz).applyQuaternion(pi);
        w1.copy(basis(d1, nn, qa)).multiply(l.r1); w2q.copy(basis(d2, nn, qa)).multiply(l.r2); w3.copy(basis(d3, hn, qa)).multiply(l.r3);
        // 앉아 망볼 땐 앞발을 가슴 앞에 늘어뜨린다
        if (hang > 0.001) { const w = 0.05 * Math.sin(clk * 1.4 + l.side); ang(0.5 + w, 0.12, l.side, d1).applyQuaternion(qb.setFromAxisAngle(Z, 1.1)).applyQuaternion(pi); ang(1.05 + w, -0.05, l.side, d2).applyQuaternion(pi); ang(0.15 + w, 0, l.side, d3).applyQuaternion(pi); hn.copy(l.hz).applyQuaternion(pi); w1.slerp(qa.copy(basis(d1, hn, qb)).multiply(l.f1), hang); w2q.slerp(qa.copy(basis(d2, hn, qb)).multiply(l.f2), hang); w3.slerp(qa.copy(basis(d3, hn, qb)).multiply(l.r3), hang); }
        const plant = (l.fore ? gl * (1 - hold) : gl) * (1 - zz); g1.slerp(w1, plant); g2.slerp(w2q, plant); g3.slerp(w3, plant);
      }
      // 얼굴 닦기 — 두 손을 뺨에 대고 귀 밑에서 주둥이 끝으로 번갈아 쓸어내린다(머리 틀에서 정한 자리로 손목을 뻗는다)
      if (wp > 0.001 && l.fore) {
        const w = Math.sin(clk * 5.2 + l.side * 0.7);
        t.set(0.075 + 0.045 * w, -0.1 - 0.012 * w, l.side * (0.078 + cheek - 0.014 * w)).applyQuaternion(Q[0]).add(P[0]).sub(J).applyQuaternion(pi); pole.set(-0.3, -0.5, l.side).applyQuaternion(pi); twoBone(t, l.l1, l.l2, pole, d1, d2, nn);
        d3.set(0.5 + 0.2 * w, 0.72, -l.side * 0.3).normalize().applyQuaternion(Q[0]).applyQuaternion(pi); hn.copy(l.hz).applyQuaternion(pi);
        g1.slerp(w1.copy(basis(d1, nn, qa)).multiply(l.r1), wp); g2.slerp(w2q.copy(basis(d2, nn, qa)).multiply(l.r2), wp); g3.slerp(w3.copy(basis(d3, hn, qa)).multiply(l.r3), wp);
      }
      l.b[0].quaternion.copy(g1); l.b[1].quaternion.copy(qa.copy(g1).invert()).multiply(g2); l.b[2].quaternion.copy(qa.copy(g2).invert()).multiply(g3);
    }
  };
}

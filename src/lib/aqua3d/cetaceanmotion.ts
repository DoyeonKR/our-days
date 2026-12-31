/** 고래류 열한 종의 헤엄(2026-12-04 — 갈라파고스 셋, 같은 날 밤 나머지 여덟) — 예전 고래류 갈래는 꼬리가 몸길이의 몇 % 만 까딱여 멈춘 채 미끄러지는 것처럼 보였다.
 *   · 몸을 위아래로 물결친다. 머리는 거의 가만히, 꼬리자루로 갈수록 크게(꼬리 끝이 몸길이의 약 20% 를 오르내린다). 수평 꼬리지느러미는 올라갈 땐 앞을 들고 내려갈 땐 숙여 늘 물을 뒤로 민다(관절 tail_1).
 *   · 몇 번 차고 미끄러진다(큰 고래일수록 느리게 차고 길게 미끄러진다). 빨라지면 자주 찬다.
 *   · 돌 땐 안쪽으로 몸을 기울이고 허리로 휜다. 가슴지느러미는 젓지 않고 방향타로 — 안쪽은 내리고 바깥쪽은 든다. 돌고래는 가끔 모로 누워 위를 보거나 한 바퀴 구른다.
 *  뼈는 design/aqua3d-review/galapagos/sculpt/cetaceans-build.mjs · whales-build.mjs(spine_0 ~ 5 + tail_1). 큰돌고래 · 벨루가는 예전 몸에 관절만 더했다(whales/fluke-joint.mjs).
 *
 *  2026-12-25 — 열두 종(매너티 포함)의 종마다 다른 몸짓:
 *   · 매너티도 여기서 움직인다. 예전엔 꼬리 관절이 없어 보통 물고기 갈래로 빠졌고, 꼬리 끝이 몸길이의 1.5% 만 움직여 굳은 채 떠다녔다. 주걱 꼬리(spine_5)를 아주 천천히 크게 치고,
 *     느릴 땐 앞지느러미발을 번갈아 앞뒤로 저어 짚는다(빨라지면 몸에 붙인다).
 *   · 차기 시작할 때 세게 · 빠르게 차고 차츰 풀린다(한 바퀴의 차기가 다 같지 않다). 미끄러지는 동안은 가슴지느러미를 펴 균형을 잡는다.
 *   · 꼬리지느러미는 꼬리자루보다 조금 늦게 뒤집히며 더 꺾인다(물에 밀려 휘는 끝).
 *   · 길이 위아래로 휘면 몸도 그 호를 따라 휜다 — 숨 쉬고 내려갈 때 등이 둥글게 말린다.
 *   · 몸이 뻣뻣한 종(향유고래 · 대왕고래 …)은 물결이 꼬리자루에만 실린다. 혹등고래는 긴 가슴지느러미를 날개처럼 천천히 젓는다.
 *   · 바닥에 내려앉아 풀을 뜯는 동안(course.ground — 매너티)은 꼬리를 거의 멈추고 앞지느러미발로 짚는다(예전 보통 물고기 갈래도 바닥에선 물결을 껐다).
 *   · 큰돌고래는 가슴지느러미가 곧게 아래로 달려 위에서 보면 몸에 가려 안 보였다 — 늘 옆으로 조금 펴 둔다(splay).
 *   · 움직임 줄이기 설정이면 구르기 · 두리번 · 젓기를 하지 않고 폭을 줄인다. */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

type Kind = {
  /** 1초에 차는 수 — 느릴 때 · 빠르기(몸길이/초)마다 더 */ f: [number, number]; /** 차는 폭 */ a: number; /** 차고 미끄러지는 한 바퀴(초) · 차는 몫 */ bout: [number, number]; /** 가끔 구르기(초 간격, 0 이면 안 함) */ roll: number;
  /** 고개 돌리기(벨루가는 목뼈가 안 붙어 있어 고개를 돌린다 · 매너티는 풀을 찾아 두리번거린다) */ look?: number;
  /** 몸이 뻣뻣한 정도 0 ~ 1 — 클수록 물결이 꼬리자루에만 실린다 */ stiff?: number; /** 꼬리지느러미가 꼬리자루보다 더 꺾이는 각(rad) */ fluke: number;
  /** 가슴지느러미 — 미끄러질 때 펴는 각 · 느릴 때 번갈아 젓는 폭(rad) */ fin: [number, number]; /** 날개처럼 젓기(혹등고래) — 폭(rad) · 1초에 젓는 수 */ wing?: [number, number]; /** 가슴지느러미를 늘 이만큼 옆으로 편다(rad) — 큰돌고래는 지느러미가 곧게 아래로 달려 위에서 안 보였다 */ splay?: number;
  /** 꼬리 관절이 없는 주걱 꼬리 · 아래로 늘어진 앞지느러미발(매너티) */ paddle?: boolean;
};
const FAMILY: Record<string, Kind> = {
  spotted_dolphin: { f: [0.75, 1.25], a: 1, bout: [4.6, 0.66], roll: 26, fluke: 0.15, fin: [0.2, 0.16] }, pilot_whale: { f: [0.42, 0.95], a: 0.95, bout: [8.5, 0.62], roll: 0, stiff: 0.3, fluke: 0.14, fin: [0.2, 0.12] }, brydes_whale: { f: [0.22, 0.8], a: 0.9, bout: [15, 0.6], roll: 0, stiff: 0.5, fluke: 0.12, fin: [0.16, 0.09] },
  bottlenose_dolphin: { f: [0.8, 1.3], a: 0.92, bout: [4.2, 0.66], roll: 24, fluke: 0.15, fin: [0.22, 0.16], splay: 0.6 }, beluga: { f: [0.46, 0.95], a: 0.85, bout: [7, 0.62], roll: 48, look: 0.42, fluke: 0.13, fin: [0.26, 0.24] }, orca: { f: [0.45, 0.95], a: 0.94, bout: [8, 0.64], roll: 0, stiff: 0.3, fluke: 0.14, fin: [0.2, 0.12] }, minke_whale: { f: [0.34, 0.9], a: 0.9, bout: [10, 0.62], roll: 0, stiff: 0.4, fluke: 0.13, fin: [0.18, 0.1] },
  gray_whale: { f: [0.24, 0.8], a: 0.9, bout: [13, 0.6], roll: 0, stiff: 0.4, fluke: 0.13, fin: [0.24, 0.14] }, humpback_whale: { f: [0.23, 0.8], a: 0.95, bout: [13.5, 0.6], roll: 0, stiff: 0.45, fluke: 0.14, fin: [0.22, 0.08], wing: [0.36, 0.11] }, sperm_whale: { f: [0.21, 0.78], a: 0.86, bout: [14.5, 0.6], roll: 0, stiff: 0.85, fluke: 0.16, fin: [0.12, 0.06] }, blue_whale: { f: [0.17, 0.75], a: 0.86, bout: [17, 0.6], roll: 0, stiff: 0.6, fluke: 0.11, fin: [0.14, 0.06] },
  manatee: { f: [0.24, 1.1], a: 0.84, bout: [11, 0.7], roll: 0, look: 0.2, stiff: 0.3, fluke: 0.06, fin: [0, 0], paddle: true },
  // 희망봉(2026-12-31) — 참돌고래는 알락돌고래보다 잰 박자로 차고 자주 구른다 · 남방긴수염고래는 뻣뻣한 통짜 몸이라 꼬리자루로만 느리게 치고 넓은 가슴지느러미를 크게 편다
  common_dolphin: { f: [0.85, 1.35], a: 1, bout: [4.2, 0.68], roll: 22, fluke: 0.15, fin: [0.2, 0.16] }, southern_right_whale: { f: [0.2, 0.78], a: 0.9, bout: [14, 0.6], roll: 0, stiff: 0.45, fluke: 0.14, fin: [0.24, 0.12] },
  // 듀공 — 매너티처럼 느긋하지만 갈라진 꼬리(tail_1 관절)로 고래처럼 친다. 앞지느러미발은 방향만 잡는다
  dugong: { f: [0.3, 1.1], a: 0.9, bout: [9, 0.66], roll: 0, look: 0.2, stiff: 0.25, fluke: 0.13, fin: [0.2, 0.2] },
};
export const isCetaceanRig = (inner: T.Object3D, family: string) => family in FAMILY && hasBones(inner, FAMILY[family].paddle ? ["spine_5", "fin_L_tip", "fin_R_tip"] : ["spine_5", "tail_1", "fin_L_tip"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), WAVE = 2.35, /** 미끄러지는 동안 남는 폭 — 예전 0.16 은 큰 고래가 5 ~ 7초씩 굳은 채 떠 있었다. 느리고 작게라도 꼬리를 젓는다 */ REST = 0.36, YAW = [0.42, 0.26, 0.1, -0.06, -0.2, -0.32, -0.4];
/** 자리 x(머리 1 → 꼬리 −1)에서 위아래로 흔들리는 폭(모델 단위, 몸길이 2). stiff 가 크면 앞 · 가운데는 덜, 꼬리자루에서 한꺼번에 */
const width = (x: number, stiff = 0) => { const s = clamp01((1 - x) / 2), soft = 0.016 - 0.042 * s + 0.128 * s * s; return 2 * (stiff ? lerp(soft, 0.008 - 0.012 * s + 0.106 * Math.pow(s, 3.2), stiff) : soft); };
/** 움직임 줄이기 설정 — 움직임을 지을 때 한 번 읽는다(브라우저가 아니면 꺼짐) */
const calm = () => typeof matchMedia === "function" && !!matchMedia("(prefers-reduced-motion: reduce)").matches;

export function cetaceanMotion(inner: T.Group, family: string): (time: number, effort: number, pose?: SwimPose) => void {
  const K = FAMILY[family], spine = ["spine_0", "spine_1", "spine_2", "spine_3", "spine_4", "spine_5", "tail_1"].map((n) => inner.getObjectByName(n)).filter((b): b is T.Object3D => !!b), off = spine.map((b) => b.position.clone()), N = spine.length, xs: number[] = [], ys: number[] = []; { const p = new T.Vector3(); for (const o of off) { p.add(o); xs.push(p.x); ys.push(p.y); } }
  const fins = (["L", "R"] as const).map((s, i) => ({ side: i ? -1 : 1, a: inner.getObjectByName(`fin_${s}`)!, b: inner.getObjectByName(`fin_${s}_tip`)! })), Q = spine.map(() => new T.Quaternion()), P = spine.map(() => new T.Vector3()), q = new T.Quaternion(), g = new T.Quaternion(), c = new T.Vector3(), pace = new Pace(), ph = (inner.id % 97) * 0.53;
  const still = calm(), live = still ? 0 : 1, stiff = K.stiff ?? 0, rollT = 3.2; let w = ph, power = 1, kick = 0, bank = 0, roll = 0, wait = (K.roll || 1) * (0.4 + mod1(ph)), lastPitch = NaN, dive = 0;
  return (time, _effort, pose) => {
    const p = (pose ?? {}) as SwimPose & { dx?: number; dy?: number; dz?: number }; pace.step(inner, time, p, 0.35); const { dt, vel } = pace, clk = pace.clock + ph, arch = p.arch ?? 0, turn = clampN(pace.turn, -1.2, 1.2) * (arch ? 1 - arch : 1), a0 = p.amp ?? 1, amp = a0 <= 1 ? clampN(a0 * 1.1, 0.4, 1) : Math.min(1.15, 1 + (a0 - 1) * 0.5);
    // 차고 미끄러지기 — 차기 시작할 때 세게 · 빠르게, 한 바퀴 안에서 차츰 풀린다. 빠르게 달릴 땐 쉬지 않고 고르게 찬다
    const bp = mod1(clk / K.bout[0]), cruise = vel > 0.8, on = bp < K.bout[1] || cruise ? 1 : 0; power += (on - power) * pace.ex(0.45); kick += ((cruise || !on ? 0 : 1 - bp / K.bout[1]) * (1 - ease(0.4, 0.8, vel)) * live - kick) * pace.ex(0.35);
    const beats = Math.min(2.6, lerp(0.58, 1, power) * (1 + 0.14 * kick) * (K.f[0] + K.f[1] * vel) * (still ? 0.8 : 1)); w += dt * Math.PI * 2 * beats;
    const A = K.a * amp * lerp(REST, 1, power) * (1 + 0.16 * kick) * (1 + 0.06 * live * Math.sin(w * 0.29 + ph)) * lerp(0.78, 1.12, clamp01(vel)) * lerp(1, 0.88, ease(1.8, 2.6, beats)) * (1 - 0.8 * clamp01(p.ground ?? 0)) * (still ? 0.7 : 1), y = (x: number) => A * width(x, stiff) * Math.sin(w + WAVE * x);
    // 길이 위아래로 휘는 빠르기(rad/초) — 몸이 그 호를 따라 휜다(숨 쉬고 내려갈 때 등이 말린다). 느린 고래는 같은 호를 천천히 돌므로 빠르기로 나눠 호의 굽은 정도로 본다
    const hx = p.dx ?? 0, hy = p.dy ?? 0, hz = p.dz ?? 0, flat = Math.hypot(hx, hz), pitch = flat + Math.abs(hy) > 1e-6 ? Math.atan2(hy, flat) : NaN;
    if (dt > 0 && Number.isFinite(pitch)) { if (Number.isFinite(lastPitch)) dive += (clampN((pitch - lastPitch) / dt, -1, 1) - dive) * pace.ex(0.4); lastPitch = pitch; } else if (!Number.isFinite(pitch)) dive -= dive * pace.ex(0.4);
    const curve = arch * 0.62 + clampN(0.3 * dive / Math.max(vel, 0.25), -0.3, 0.3) * ease(0.03, 0.15, vel) * (1 - arch);
    bank += (turn - bank) * pace.ex(0.5); if (K.roll && live && dt > 0) { wait -= dt * (vel > 0.15 && Math.abs(turn) < 0.4 ? 1 : 0.2); if (wait < 0 && roll <= 0) { roll = 1e-4; wait = K.roll * (0.8 + 0.7 * mod1(clk * 7.3)); } if (roll > 0) { roll += dt / rollT; if (roll >= 1) roll = 0; } }
    const spin = roll > 0 ? (mod1(ph * 3.1) < 0.5 ? Math.PI * 2 * ease(0.05, 0.95, roll) : 1.35 * ease(0, 0.25, roll) * (1 - ease(0.72, 1, roll))) : 0; // 한 바퀴 구르거나 모로 누워 위를 본다
    const tailTheta = w + WAVE * xs[N - 1];
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), last = i === N - 1, slope = last ? 1.25 * (y(-0.9) - y(-0.98)) / 0.08 : (y(xs[i]) - y(xs[i + 1])) / (xs[i] - xs[i + 1]);
      // 꼬리지느러미 — 꼬리자루가 방향을 바꾼 조금 뒤에 뒤집히며 더 꺾인다(올라갈 땐 앞을 들어 물을 뒤로 민다). 자주 찰수록 덜 꺾는다 — 1초에 두세 번 찰 때까지 크게 꺾으면 끝이 한 프레임에 10도씩 튄다
      const flip = last ? K.fluke * (A / K.a) * lerp(1, 0.2, ease(1, 2.4, beats)) * Math.cos(tailTheta - 0.3) : 0, look = i === 0 && K.look ? K.look * live * Math.sin(clk * 0.43) * ease(-0.3, 0.5, Math.sin(clk * 0.19 + 1)) : 0;
      Q[i].setFromAxisAngle(Y, turn * YAW[Math.round(k * 6)] + 0.012 * Math.sin(clk * 0.6 - k * 2) + look).multiply(q.setFromAxisAngle(Z, Math.atan(slope) + flip + curve * clampN(xs[i] - 0.05, -0.8, 0.8)));
    }
    P[0].set(0, 0, 0); for (let i = 1; i < N; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]);
    c.set((xs[2] + xs[3]) / 2, (ys[2] + ys[3]) / 2 + y((xs[2] + xs[3]) / 2), 0).sub(P[2].clone().add(P[3]).multiplyScalar(0.5)); g.setFromAxisAngle(X, -bank * 0.55 + spin + 0.04 * live * Math.sin(clk * 0.47 + 2));
    for (let i = 0; i < N; i++) { P[i].add(c).applyQuaternion(g); Q[i].premultiply(g); }
    spine[0].position.copy(P[0]); spine[0].quaternion.copy(Q[0]); for (let i = 1; i < N; i++) spine[i].quaternion.copy(q.copy(Q[i - 1]).invert()).multiply(Q[i]);
    // 가슴지느러미 — out 은 도는 바깥쪽이면 +(바깥쪽은 들고 안쪽은 내린다). 드는 각 lift 는 X 축으로 −side 배, 앞뒤는 Y · Z 축
    const slow = 1 - ease(0.05, 0.3, vel), fast = clamp01(vel), glide = 1 - power, beat = w + WAVE * 0.4;
    for (const f of fins) {
      const out = f.side * turn;
      if (K.paddle) { // 매너티 — 아래로 늘어진 앞지느러미발을 느릴 땐 번갈아 앞뒤로 저어 짚고, 빨라지면 뒤로 젖혀 몸에 붙인다
        const row = (1 - ease(0.1, 0.32, vel)) * live, sw = clk * 1.25 + (f.side > 0 ? 0 : Math.PI), ground = clamp01(p.ground ?? 0), tuck = ease(0.1, 0.32, vel);
        f.a.quaternion.setFromAxisAngle(Z, -0.42 * tuck + (0.34 + 0.16 * ground) * row * Math.sin(sw) + 0.05 * (A / K.a) * Math.sin(beat)).multiply(q.setFromAxisAngle(X, -f.side * (0.06 + 0.3 * out + 0.14 * row * Math.max(0, Math.cos(sw)))));
        f.b.quaternion.setFromAxisAngle(Z, 0.24 * row * Math.sin(sw - 0.9) - 0.16 * tuck); continue;
      }
      const scull = K.fin[1] * slow * live, sc = clk * 1.1 + f.side * 0.9, wp = clk * Math.PI * 2 * (K.wing?.[1] ?? 0) + ph, wing = (K.wing?.[0] ?? 0) * live * (0.55 + 0.45 * glide);
      const lift = (K.splay ?? 0) + K.fin[0] * (0.45 * glide + 0.55 * slow) - 0.08 * fast + 0.36 * out + 0.06 * (A / K.a) * Math.sin(beat - 1.2) + scull * Math.sin(sc) + wing * Math.sin(wp);
      f.a.quaternion.setFromAxisAngle(X, -f.side * lift).multiply(q.setFromAxisAngle(Y, f.side * (0.14 * slow - 0.12 * fast + 0.35 * wing * Math.cos(wp)))).multiply(g.setFromAxisAngle(Z, 0.2 * out + 0.5 * scull * Math.cos(sc)));
      f.b.quaternion.setFromAxisAngle(X, -f.side * (0.16 * out + 0.05 * (A / K.a) * Math.sin(beat - 1.8) + 0.7 * scull * Math.sin(sc - 0.7) + 0.8 * wing * Math.sin(wp - 0.8)));
    }
  };
}

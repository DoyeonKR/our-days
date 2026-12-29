/** 긴 몸(2026-12-28) — 뱀장어 · 곰치 · 갈치 · 산갈치 · 미꾸라지 · 이무기 · 용 물고기 [사용자: "이무기어도 꼬리부분이 접힌채로 헤엄치니까 너무 통뼈같아 이런것좀 유연하게"]
 *   · 마디 14개 — 예전엔 몸 전체가 6마디라 S 자를 그릴 수 없어 온몸이 막대 · C 자로만 돌았다.
 *   · 물결 — 목에서 꼬리로 흐르며 커진다. 용은 옆으로만이 아니라 위아래로도 굽이친다.
 *   · 앞을 따라간다 — 돌거나 오르내리면 머리가 먼저 틀고, 몸은 머리가 지나간 방향을 마디마다 늦게 물려받는다(막대는 온몸이 한꺼번에 돈다).
 *   · 쉴 때 — 곧은 막대로 눕지 않고 느슨한 S 자로 놓인다.
 *  박자 · 입 · 지느러미 막은 glb.ts 가 그대로 하고 여기서는 등뼈(와 용의 수염 · 지느러미 · 꼬리 부채)만 놓는다.
 *  뼈는 design/aqua3d-review/longbody/{straight,dragon}.mjs — spine_0(머리) · body_1 ~ body_13, 용은 wisk_L/R · fin_L/R(_1) · hind_L/R(_1) · fan(_1,_2) 까지 */
import * as T from "three";
import { clamp01, clampN, ease, lerp } from "./rigpose.ts";

const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), TAU = Math.PI * 2, N = 14;
/** waves: 몸에 담기는 물결 수 · amp: 꼬리 쪽 마디가 도는 각(rad) · head: 목이 받는 몫 · from: 물결이 다 자라는 자리 · up: 위아래 물결(옆 물결의 몇 배) · rest: 쉴 때 S 자(rad) */
type Style = { waves: number; amp: number; head: number; from: number; up: number; rest: number };
const DRAGON: Style = { waves: 1.12, amp: 0.72, head: 0.1, from: 0.7, up: 0.6, rest: 0.2 };
const STYLE: Readonly<Record<string, Style>> = {
  eel: { waves: 1.3, amp: 0.66, head: 0.2, from: 0.7, up: 0, rest: 0.5 },
  moray: { waves: 1.15, amp: 0.6, head: 0.12, from: 0.75, up: 0, rest: 0.5 },
  // 긴 지느러미를 물결쳐 나가는 셋 — 몸은 크게 안 흔들지만 막대는 아니다. 느린 물결이 끝까지 지나간다
  electric_eel: { waves: 0.95, amp: 0.3, head: 0.15, from: 0.8, up: 0, rest: 0.3 },
  hairtail: { waves: 1.15, amp: 0.32, head: 0.12, from: 0.8, up: 0, rest: 0.2 },
  oarfish: { waves: 1.3, amp: 0.3, head: 0.12, from: 0.75, up: 0, rest: 0.2 },
  gulper_eel: { waves: 0.95, amp: 0.62, head: 0.06, from: 0.8, up: 0.25, rest: 0.3 },
  frilled_shark: { waves: 1.05, amp: 0.46, head: 0.1, from: 0.8, up: 0, rest: 0.3 },
  water_imugi: { ...DRAGON, amp: 0.62, up: 0.5 },
};
const LOACH: Style = { waves: 1.1, amp: 0.56, head: 0.14, from: 0.8, up: 0, rest: 0.4 };
/** 마디가 앞마디를 따라오는 데 걸리는 시간(초) */
const FOLLOW = 0.075;
/** 이웃한 두 마디가 꺾일 수 있는 각(rad) — KNEE 까지는 그대로, 그 위는 눌러서 LIMIT 을 못 넘는다(2026-12-29).
 *  몸부림칠 때 물결 · 몸 말기 · 돌기가 한 마디에 겹치면 곰치 꼬리가 한 점에서 180도로 접혀 잘린 관처럼 보였다. 넘친 몫은 다음 마디들이 나눠 굽는다 */
export const KNEE = 0.36, LIMIT = 0.48;
export const joint = (d: number): number => { const a = Math.abs(d); return a <= KNEE ? d : Math.sign(d) * (KNEE + (LIMIT - KNEE) * (1 - Math.exp(-(a - KNEE) / (LIMIT - KNEE)))); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** 무게중심 — 몸은 앞이 무겁다. 모든 마디를 똑같이 치면 가는 꼬리가 흔들릴 때 머리까지 크게 흔들렸다 */
const MASS = Array.from({ length: N }, (_, i) => 1 - 0.9 * (i / (N - 1))).map((m, _, a) => m / a.reduce((x, y) => x + y, 0));
export type LongPose = { phase: number; time: number; dt: number; amp: number; hover: number; ground: number; curl: number; nod: number; speed: number };
export const longStyle = (family: string): Style => STYLE[family] ?? LOACH;
/** 긴 몸 뼈대면 등뼈를 놓는 함수, 아니면 null. dragon 이면 가슴 · 뒤 지느러미까지 놓는다(보통 물고기의 지느러미 젓기를 끈다) */
export function longBody(inner: T.Object3D, family: string): { dragon: boolean; step: (p: LongPose) => void } | null {
  const b = Array.from({ length: N }, (_, i) => inner.getObjectByName(i ? `body_${i}` : "spine_0")).filter((o): o is T.Object3D => !!o); if (b.length < N) return null;
  const off = b.map((o) => o.position.clone()), rest = off.map((_, i) => off.slice(0, i + 1).reduce((a, c) => a.add(c), new T.Vector3()));
  const chain = (name: string) => [name, `${name}_1`, `${name}_2`].map((k) => inner.getObjectByName(k)).filter((o): o is T.Object3D => !!o);
  const pair = (name: string) => ([["L", 1], ["R", -1]] as const).map(([s, side]) => ({ side, c: chain(`${name}_${s}`) }));
  const fan = chain("fan"), dragon = fan.length > 0, S = dragon ? DRAGON : longStyle(family), fins = dragon ? pair("fin") : [], hinds = pair("hind"), wisks = pair("wisk");
  const Q = b.map(() => new T.Quaternion()), P = b.map(() => new T.Vector3()), q = new T.Quaternion(), mean = new T.Vector3(), home = rest.reduce((a, c, i) => a.addScaledVector(c, MASS[i]), new T.Vector3());
  const seed = (inner.id % 97) * 0.71, yaws = new Float32Array(N), els = new Float32Array(N); let A = 0.7, R = 0, go = 0, ready = false;
  return { dragon, step: ({ phase, time, dt, amp, hover, ground, curl, nod, speed }) => {
    const live = dt > 0 && dt < 0.25, ex = (tau: number) => (live ? 1 - Math.exp(-dt / tau) : 0), w = phase + seed, t = time + seed, g0 = clamp01(ground);
    if (!ready) { A = lerp(0.3, 1, clamp01(amp)); R = 1 - clamp01(amp); go = clamp01(speed * 1.6); }
    A += (lerp(0.3 - 0.2 * g0, 1, clampN(amp, 0, 1.25)) * (1 - 0.3 * clamp01(hover) * (1 - g0)) - A) * ex(0.4); R += ((1 - clamp01(amp * 1.3)) * lerp(0.5, 1, g0) - R) * ex(0.9); go += (clamp01(speed * 1.6) - go) * ex(0.4);
    // 머리가 보는 방향을 마디마다 늦게 물려준다
    const m = inner.matrixWorld.elements, yaw = Math.atan2(-m[2], m[0]), el = Math.asin(clampN(m[1] / (Math.hypot(m[0], m[1], m[2]) || 1), -1, 1)), k = ex(FOLLOW);
    if (!ready || Math.abs(wrap(yaw - yaws[0])) > 1.2 || Math.abs(el) > 1.2) { yaws.fill(yaw); els.fill(el); ready = true; }
    for (let i = N - 1; i > 0; i--) { yaws[i] += wrap(yaws[i - 1] - yaws[i]) * k; els[i] += (els[i - 1] - els[i]) * k; } yaws[0] += wrap(yaw - yaws[0]) * k; els[0] += (el - els[0]) * k;
    // 머리는 거의 안 흔들린다 — 꼬리와 반대로 조금만
    const headSide = -0.12 * S.amp * A * Math.sin(w - 0.7) + clampN(wrap(yaws[0] - yaw), -0.3, 0.3); let lastSide = headSide, lastUp = nod;
    for (let i = 1; i < N; i++) {
      const s = i / (N - 1), g = S.amp * A * lerp(S.head, 1, ease(0, S.from, s)), a = w - s * TAU * S.waves;
      const side = g * Math.sin(a) + S.rest * R * ease(0, 0.4, s) * Math.sin(s * 5.6 + seed + 0.15 * Math.sin(t * 0.3)) + curl * ease(0, 1, s) + clampN(wrap(yaws[i] - yaw), -1.3, 1.3);
      const up = S.up * g * (Math.sin(a + 1.25) + 0.33 * Math.sin(a * 0.5 + seed + s)) * (1 - g0) + clampN(els[i] - el, -0.9, 0.9) + nod;
      lastSide += joint(side - lastSide); lastUp += joint(up - lastUp);
      Q[i].setFromAxisAngle(Y, lastSide).multiply(q.setFromAxisAngle(Z, lastUp)); if (S.up) Q[i].multiply(q.setFromAxisAngle(X, 0.72 * S.up * g * Math.cos(a)));
    }
    Q[0].setFromAxisAngle(Y, headSide).multiply(q.setFromAxisAngle(Z, nod + S.up * (0.08 * A * Math.sin(w * 0.5) + 0.05 * Math.sin(t * 0.8))));
    P[0].set(0, 0, 0); mean.set(0, 0, 0); for (let i = 1; i < N; i++) { P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]); mean.addScaledVector(P[i], MASS[i]); }
    b[0].position.copy(home).sub(mean); b[0].quaternion.copy(Q[0]); for (let i = 1; i < N; i++) b[i].quaternion.copy(q.copy(Q[i - 1]).invert()).multiply(Q[i]);
    if (!dragon) return;
    // 곁가지 — 지느러미는 물결을 타고 느리게 젓고, 빠르면 뒤로 눕는다
    for (const [set, lag, wide] of [[fins, 1.6, 0.3], [hinds, 3.6, 0.36]] as const) for (const { side, c } of set) c.forEach((o, j) => o.quaternion.setFromAxisAngle(X, -side * (wide * Math.sin(w - lag - j * 0.8 + (side > 0 ? 0 : 0.5)) + 0.08)).multiply(q.setFromAxisAngle(Z, -(0.12 + 0.3 * go) * (j ? 0.6 : 1) + 0.12 * Math.sin(w - lag - 0.9 - j))));
    for (const { side, c } of wisks) c.forEach((o, j) => o.quaternion.setFromAxisAngle(Z, -(0.06 + 0.26 * go) + (0.1 + 0.09 * j) * Math.sin(t * 1.5 - j * 0.95 + side * 0.4)).multiply(q.setFromAxisAngle(X, side * (0.05 + 0.08 * Math.sin(t * 1.1 - j * 0.8 + side)))));
    fan.forEach((o, j) => { const a = w - TAU * S.waves - 0.55 * (j + 1); o.quaternion.setFromAxisAngle(Y, -A * (0.2 + 0.08 * j) * Math.cos(a)).multiply(q.setFromAxisAngle(Z, -A * (0.13 + 0.05 * j) * Math.cos(a + 1.25))); });
  } };
}

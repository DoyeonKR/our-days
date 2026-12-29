/** 갈라파고스의 긴 물고기(2026-12-04) — 정원장어 · 파란 리본장어 · 점박이 트럼펫피시.
 *   · 정원장어 — 꼬리를 모래 굴에 박고 몸을 세워 물살에 하늘거린다. 무리가 같은 쪽을 보고, 흘러오는 먹이를 콕콕 쫀다. 가끔(또는 놀라면) 굴로 쏙 들어갔다가 천천히 다시 나온다. 길은 안 움직인다(habits.seat "colony").
 *   · 파란 리본장어 — 온몸으로 물결친다. 물결이 머리에서 꼬리로 흐르며 커지고, 머리는 거의 안 흔들린다. 늘 입을 벌렸다 닫으며 숨 쉰다(곰치과).
 *   · 트럼펫피시 — 몸은 뻣뻣한 막대. 꼬리 쪽 등 · 뒷지느러미에 물결을 흘려 미끄러지듯 간다. 멈추면 머리를 아래로 하고 비스듬히 서서 산호인 척한다.
 *  뼈 이름은 design/aqua3d-review/galapagos/sculpt/longfish-build.mjs */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { basis, clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

export const isGardenEelRig = (inner: T.Object3D, family: string) => family === "garden_eel" && hasBones(inner, ["body_13", "jaw"]);
export const isRibbonEelRig = (inner: T.Object3D) => hasBones(inner, ["body_15", "jaw", "leaf"]);
export const isTrumpetRig = (inner: T.Object3D) => hasBones(inner, ["df_4", "af_4", "jaw", "tail"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
/** body_0(머리) … body_n — 이어진 사슬. 머리가 뿌리라 온 자세를 정한 뒤 자리를 되맞춘다 */
const chainOf = (inner: T.Object3D) => { const b: T.Object3D[] = []; for (let i = 0; ; i++) { const o = inner.getObjectByName(`body_${i}`); if (!o) break; b.push(o); } return { b, off: b.map((o) => o.position.clone()) }; };

/** 물려고 벌린 정도(0~1.2) — 싸움 · 사냥 장면이 턱뼈에 적어 둔다(mouth.ts addJaw) */
const bite = (jaw: T.Object3D): number => Number(jaw.userData.gape ?? 0);

export function gardenEelMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const { b, off } = chainOf(inner), n = b.length, jaw = inner.getObjectByName("jaw")!, L: number[] = []; for (let i = 1; i < n; i++) L.push(off[i].length()); const head = 1 - off[0].x, total = L.reduce((a, c) => a + c, 0) + head + (1 + (off[0].x - L.reduce((a, c) => a + c, 0))); void total;
  const P = b.map(() => new T.Vector3()), Q = b.map(() => new T.Quaternion()), d = new T.Vector3(), q = new T.Quaternion(), r0 = basis(X, Z, new T.Quaternion()).invert(), pace = new Pace(), seed = (inner.id % 97) * 0.71; let out = 0.2 + 0.5 * mod1(seed), hide = 0, wait = 16 + (inner.id % 23), peck = 0, next = 2 + (inner.id % 5);
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p); const { dt } = pace, clk = pace.clock, t = clk + seed;
    // 나온 길이 — 몸의 62%. 가끔 · 놀라면(몸이 밀려 움직이면) 0.35초 만에 숨고 9초에 걸쳐 나온다
    wait -= dt; if (wait < 0 || pace.vel > 0.35) { hide = 2.2 + 2 * mod1(Math.sin(t * 7.1) * 99); wait = 38 + 30 * mod1(Math.sin(t * 3.7) * 77); } hide -= dt; const want = hide > 0 || (p.sleep ?? 0) > 0.2 ? 0.07 : 0.62 + 0.04 * Math.sin(t * 0.21); out += want < out ? (want - out) * pace.ex(0.13) : clampN(want - out, 0, dt * 0.065);
    next -= dt; if (next < 0) { peck = 1; next = 2.2 + 4 * mod1(Math.sin(t * 5.3) * 43); } peck = Math.max(0, peck - dt / 0.5); const hit = Math.sin(Math.PI * peck) * ease(0.35, 0.55, out);
    const H = out * 2, sway = 0.14 * Math.sin(clk * 0.55 + seed * 0.12) + 0.07 * Math.sin(t * 0.93), side = 0.11 * Math.sin(clk * 0.43 + seed * 0.15 + 1) + 0.06 * Math.sin(t * 0.77);
    // 굴 입구에서 위로 — 각도 θ(위에서 앞으로 기운 정도)를 정하고 적분한다. 위쪽은 갈고리처럼 앞으로 굽는다
    const N = n + 1, seg = (i: number) => (i === 0 ? head : L[i - 1]); let s = H, x = 0, y = 0, z = 0; const ang = (h: number) => { const u = clamp01(h / Math.max(0.2, H)), up = ease(0.45, 1, u); return { th: 0.1 + sway * u * 1.1 + up * (0.62 + 0.5 * hit) + 0.05 * Math.sin(t * 1.3 - h * 4), ph: side * u * 1.6 + 0.16 * Math.sin(t * 0.6 - h * 2.6) * u }; };
    // 먼저 굴 입구(0,0,0)에서 머리까지의 자리를 구해 사슬을 위에서 아래로 놓는다
    const M = 26, st = H / M; const cx = [0], cy = [0], cz = [0]; for (let k = 0; k < M; k++) { const a = ang((k + 0.5) * st); x += Math.sin(a.th) * Math.cos(a.ph) * st; y += Math.cos(a.th) * st; z += Math.sin(a.ph) * Math.sin(a.th + 0.35) * st; cx.push(x); cy.push(y); cz.push(z); }
    const at = (h: number, o: T.Vector3) => { if (h <= 0) return o.set(0, h, 0); const k = clampN(h / st, 0, M - 1e-4), i = Math.floor(k), f = k - i; return o.set(lerp(cx[i], cx[i + 1], f), lerp(cy[i], cy[i + 1], f), lerp(cz[i], cz[i + 1], f)); };
    const top = new T.Vector3(); at(H, top); for (let i = 0; i < n; i++) { s -= seg(i); at(s, P[i]); d.copy(i === 0 ? top : P[i - 1]).sub(P[i]); if (d.lengthSq() < 1e-9) d.set(0, 1, 0); Q[i].copy(basis(d, Z, q)).multiply(r0); } void N;
    // 뼈 i 는 자리 P[i], 앞쪽(머리 쪽)으로 뻗은 마디의 자세를 쓴다. 머리는 물살 쪽으로 더 숙여 앞을 본다
    // 굽은 곳은 마디가 현(弦)이라 조금씩 밀린다 — 실제로 놓인 사슬이 모래를 지나는 자리를 굴에 맞춘다
    for (let i = 1; i < n; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]); let gx = P[n - 1].x, gz = P[n - 1].z; for (let i = 1; i < n; i++) if (P[i - 1].y >= 0 && P[i].y < 0) { const k = -P[i].y / (P[i - 1].y - P[i].y); gx = lerp(P[i].x, P[i - 1].x, k); gz = lerp(P[i].z, P[i - 1].z, k); break; }
    b[0].position.copy(P[0]); b[0].position.x -= gx; b[0].position.z -= gz; b[0].quaternion.copy(Q[0]); for (let i = 1; i < n; i++) { b[i].position.copy(off[i]); b[i].quaternion.copy(q.copy(Q[i - 1]).invert()).multiply(Q[i]); }
    jaw.quaternion.setFromAxisAngle(Z, -0.08 - 0.06 * Math.sin(t * 2.2) - 0.5 * Math.max(hit, bite(jaw)));
  };
}

export function ribbonEelMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const { b, off } = chainOf(inner), n = b.length, jaw = inner.getObjectByName("jaw")!, leaf = inner.getObjectByName("leaf")!, rest: T.Vector3[] = []; { const p = new T.Vector3(); off.forEach((o) => { p.add(o); rest.push(p.clone()); }); } const mid = n >> 1;
  const Q = b.map(() => new T.Quaternion()), P = b.map(() => new T.Vector3()), q = new T.Quaternion(), c = new T.Vector3(), pace = new Pace(), seed = (inner.id % 97) * 0.71; let w = seed, A = 0.5;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.3); const { dt, vel, turn } = pace, t = pace.clock + seed, hov = clamp01(p.hover ?? 0); A += ((0.42 + 0.62 * clamp01(vel * 2.2)) * (1 - 0.45 * hov) * clampN(p.amp ?? 1, 0.4, 1.1) - A) * pace.ex(0.5); w += dt * Math.PI * 2 * (0.55 + 1.5 * clamp01(vel)) ;
    // 물결 — 파장은 몸의 0.62, 꼬리로 갈수록 커진다. 마디의 방향(기울기)을 바로 정한다
    const tr = clampN(turn, -1.2, 1.2); for (let i = 0; i < n; i++) { const s = i / (n - 1), g = lerp(0.18, 1, ease(0, 0.75, s)), a = w - s * Math.PI * 2 * 1.6; const yaw = A * 0.62 * g * Math.sin(a) + tr * lerp(0.75, -0.75, s) + (p.curl ?? 0) * ease(0, 1, s), /* 몸 말기 — 자는 동안 똬리(sleep.ts) */ pit = A * 0.16 * g * Math.sin(a * 0.5 + 1.2) + 0.05 * Math.sin(t * 0.5 - s * 3); Q[i].setFromAxisAngle(Y, yaw).multiply(q.setFromAxisAngle(Z, pit)).multiply(q.setFromAxisAngle(X, 0.34 * A * g * Math.cos(a) - tr * 0.25)); }
    P[0].set(0, 0, 0); for (let i = 1; i < n; i++) P[i].copy(off[i]).applyQuaternion(Q[i - 1]).add(P[i - 1]); c.copy(rest[mid]).sub(P[mid]); let mz = 0; for (const x of P) mz += x.z / n; c.z = -mz; b[0].position.copy(P[0]).add(c); b[0].quaternion.copy(Q[0]); for (let i = 1; i < n; i++) b[i].quaternion.copy(q.copy(Q[i - 1]).invert()).multiply(Q[i]);
    const gape = 0.5 + 0.5 * Math.sin(t * 1.5); jaw.quaternion.setFromAxisAngle(Z, -0.1 - Math.max(0.34 * gape ** 1.5, 0.72 * bite(jaw))); leaf.quaternion.setFromAxisAngle(Z, 0.18 * Math.sin(t * 2.3));
  };
}

export function trumpetMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const bone = (k: string) => inner.getObjectByName(k)!, sp = [0, 1, 2, 3, 4, 5].map((i) => bone(`spine_${i}`)), off0 = sp[0].position.clone(), df = [1, 2, 3, 4].map((i) => bone(`df_${i}`)), af = [1, 2, 3, 4].map((i) => bone(`af_${i}`)), tail = bone("tail"), jaw = bone("jaw"), fins = (["L", "R"] as const).map((s, k) => ({ side: k ? -1 : 1, a: bone(`fin_${s}`), b: bone(`fin_${s}_tip`) }));
  const q = new T.Quaternion(), g = new T.Quaternion(), v = new T.Vector3(), pace = new Pace(), seed = (inner.id % 97) * 0.71; let w = seed, hang = 0, dash = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.3); const { dt, vel, turn } = pace, t = pace.clock + seed, tr = clampN(turn, -1.1, 1.1), hov = clamp01(p.hover ?? 0);
    hang += ((hov > 0.5 && vel < 0.12 ? 1 : 0) - hang) * pace.ex(1.6); dash += (ease(0.5, 1, vel) - dash) * pace.ex(0.25); w += dt * Math.PI * 2 * (1.5 + 2.2 * clamp01(vel * 1.6));
    // 막대 같은 몸 — 빨리 튈 때만 꼬리 쪽이 친다. 매달리면 머리를 아래로 50° 쯤
    const tilt = -0.88 * hang * (0.75 + 0.25 * Math.sin(seed * 3)) + 0.03 * Math.sin(t * 0.5); g.setFromAxisAngle(Y, tr * 0.16 + 0.015 * Math.sin(w * 0.5)).multiply(q.setFromAxisAngle(Z, tilt)).multiply(q.setFromAxisAngle(X, -tr * 0.2 + 0.06 * Math.sin(t * 0.37) * hang)); sp[0].quaternion.copy(g); v.copy(off0).applyQuaternion(g); sp[0].position.copy(v); sp[0].position.y += 0.02 * Math.sin(t * 0.7) * hang;
    for (let i = 1; i < 6; i++) sp[i].quaternion.setFromAxisAngle(Y, -tr * 0.07 * (i > 3 ? 1.5 : 1) + dash * 0.16 * (i / 5) * Math.sin(w - i * 0.8));
    const rip = 0.34 + 0.22 * clamp01(vel * 2); [df, af].forEach((f, k) => f.forEach((x, i) => x.quaternion.setFromAxisAngle(X, rip * Math.sin(w - i * 1.5 + k * 0.5) * (k ? -1 : 1) * (1 - 0.6 * dash)))); tail.quaternion.setFromAxisAngle(Y, 0.1 * Math.sin(w * 0.5) - tr * 0.3);
    for (const f of fins) { const s = Math.sin(w * 1.15 + (f.side > 0 ? 0 : 1.4)); f.a.quaternion.setFromAxisAngle(Y, f.side * (0.2 + 0.26 * s)).multiply(q.setFromAxisAngle(X, f.side * 0.2 * Math.cos(w * 1.15))); f.b.quaternion.setFromAxisAngle(Y, f.side * 0.22 * Math.sin(w * 1.15 - 0.9)); }
    jaw.quaternion.setFromAxisAngle(Z, -0.1 - 0.08 * Math.sin(t * 1.4) - 0.35 * Math.max(clamp01(p.feed ?? 0) * Math.max(0, Math.sin(t * 4)), bite(jaw)));
  };
}

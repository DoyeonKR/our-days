/** 수조 싸움의 몸 계산(2026-12-29) [사용자: "제일 중요한건 그 전투 애니메이션이 실제와 같았으면 좋겠어"]
 *  정해진 자세를 이어 붙이지 않는다. 두 몸이 무게 · 속도 · 회전 관성을 갖고 실제로 부딪히는 계산을 한 프레임씩 푼다 —
 *  들이받으면 맞은 쪽이 밀리며 몸이 맞은 자리에서 휘고 구르고, 때린 쪽도 튕겨 느려진다. 물고 흔들면 물린 몸이 이빨 자리에 끌려다닌다.
 *  큰 몸은 느리게 돌고 늦게 빨라진다. 몸끼리 파고들지 않는다(캡슐 둘을 밀어낸다).
 *  차례는 실제 싸움의 차례다: 다가섬 → 겨루기(위협) → 서로 돌며 재기 → 주고받기(들이받기 · 물기 · 꼬리치기 · 빗나감) → 엉겨 붙기
 *  → 지친 쪽이 달아남(몸을 꺾으며 도망 · 헛물기) → 홱 돌아 되받아치기 → 물렸다가 버둥대며 빠져나오기 → 다시 쫓기다 잡혀 입에 물린 채 힘이 빠짐.
 *  마지막 셋은 2026-12-29 두 번째 요청이다 [사용자: "한번에 먹히는게 아니고 반항도하고 도망도 가다가 극적으로 먹히는 그런 액션들"]. 보통 사냥(hunt)도 첫 덮침 뒤부터 같은 계산을 탄다.
 *  누가 이기는지는 lib/brawl 이 이미 정했다 — 여기는 그 싸움을 보여 주기만 한다. 끝나면 사냥 장면(hunt.ts)이 그 자리에서 이어받는다.
 *  순수 — three · 화면 · Math.random 없음. 같은 seed 면 같은 싸움이다. */

import { TUSSLE_LONGEST, type HuntStyle } from "./hunt.ts";
export type FightStyle = "whale" | "shark" | "fish" | "bill" | "eel" | "arm" | "bear" | "seal" | "croc" | "claw" | "bulk";
type V = [number, number, number];

const STYLE: readonly [FightStyle, RegExp][] = [
  ["bear", /^polar_bear$/],
  ["seal", /(walrus|sea_lion|fur_seal|_seal$|^seal$|otter|penguin)/],
  ["claw", /(crab|lobster|crayfish|shrimp|isopod)/],
  ["arm", /(octopus|squid|kraken|cuttlefish|nautilus|argonaut)/],
  ["croc", /(caiman|crocodile|iguana)/],
  ["bill", /(marlin|sailfish|swordfish|sawfish|sawshark|narwhal|garfish|needlefish|paddlefish)/],
  ["eel", /(eel$|moray|sea_snake|oarfish|hairtail|cutlassfish|wolffish|frilled_shark)/],
  ["shark", /(shark|great_white|hammerhead|megalodon)/],
  ["whale", /(orca|dolphin(?!fish)|pilot_whale|sperm_whale|beluga|porpoise|beaked_whale)/],
];
/** 이빨 없이 몸으로만 맞서는 큰 몸 */
const BULK = /(whale_shark|megamouth|basking_shark|manta|blue_whale|humpback|brydes|gray_whale|minke|fin_whale|right_whale|manatee|dugong|sunfish|mola|turtle|sturgeon)/;
export function fightStyleOf(family: string): FightStyle {
  if (BULK.test(family)) return "bulk";
  for (const [s, re] of STYLE) if (re.test(family)) return s;
  return "fish";
}
/** 몸 굵기(반지름 ÷ 몸길이) — 모델을 아직 못 쟀을 때 */
export const GIRTH: Record<FightStyle, number> = { whale: 0.13, shark: 0.11, fish: 0.13, bill: 0.08, eel: 0.05, arm: 0.13, bear: 0.2, seal: 0.16, croc: 0.1, claw: 0.2, bulk: 0.15 };

/** 화면이 그 순간에 그려야 하는 것 — blood 는 피구름, size 는 그 몸길이 대비 크기 */
export type FightHit = { kind: "ram" | "bite" | "tear" | "slash" | "tail" | "slam" | "paw" | "miss" | "trail" | "ink"; at: V; dir: V; by: 0 | 1; size: number; blood: boolean };
export type FightPhase = "near" | "display" | "circle" | "trade" | "clinch" | "flee" | "turn" | "grab" | "finish" | "fall" | "done";

export type FightBody = {
  id: 0 | 1; len: number; rad: number; mass: number; style: FightStyle; armed: boolean;
  p: V; yaw: number; pitch: number; /** 나아가는 빠르기 */ u: number; /** 밀려나는 속도(부딪힌 힘 · 옆걸음) */ k: V;
  /** 도는 빠르기(좌우 · 위아래) */ w: number; q: number; roll: number; rr: number; curl: number; cr: number;
  rollTo: number; curlTo: number;
  /** 입 벌림 0~1 · 축 늘어짐 0~1 · 꼬리 박자(Hz) · 꼬리 폭 · 앞발 0~1 · 몸 일으킴 0~1 · 팔로 감기 0~1 · 다친 정도 */
  jaw: number; jawTo: number; limp: number; beat: number; amp: number; paw: number; rear: number; rearTo: number; grip: number; hurt: number; thrash: number;
};
export type FightSetup = {
  a: { len: number; rad?: number; family: string; armed: boolean; pos: V; dir: V };
  b: { len: number; rad?: number; family: string; armed: boolean; pos: V; dir: V };
  /** 이기는 쪽 · 먼저 건 쪽 */ winner: 0 | 1; by: 0 | 1;
  seed: number;
  /** 이긴 쪽의 승산(0~1) — 팽팽할수록 오래 주고받는다 */ odds: number;
  box: { minX: number; maxX: number; minZ: number; maxZ: number; top: number };
  floor: (x: number, z: number) => number;
  /** 보통 사냥 — 노려보기 · 주고받기 없이 첫 덮침이 닿은 순간부터(이기는 쪽이 사냥꾼). 사냥 방식마다 놓치고 · 빠져나오는 법이 다르다 */
  hunt?: HuntStyle;
};

/** 무슨 일이 있어도 이 시간 안에 끝난다(초) — 화면의 '끝났다' 타이머가 기댄다 */
export const FIGHT_LONGEST = 30;
/** 여기를 넘기면 남은 차례를 건너뛰고 마지막 한 방으로 */
const HURRY = 11.5;
/** 여기를 넘기면 되받아치기 · 빠져나오기를 줄이고 끝맺는다 */
const LATE = 19;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 몸 크기에 따른 빠르기 — 큰 몸은 몸길이당 느리다. charge 는 온 힘으로 내달릴 때, turn 은 초당 라디안 */
export const cruiseOf = (len: number) => 1.15 * Math.max(0.3, len) ** 0.55;
export const chargeOf = (len: number) => 4.5 * Math.max(0.3, len) ** 0.55;
export const turnOf = (len: number) => 3.6 / Math.max(0.6, len) ** 0.42;
/** 물고 머리를 흔드는 박자(Hz) */
const shakeOf = (len: number) => clamp(2.7 / Math.max(0.5, len) ** 0.38, 0.9, 3.2);

export const forwardOf = (b: { yaw: number; pitch: number }): V => { const c = Math.cos(b.pitch); return [Math.cos(b.yaw) * c, Math.sin(b.pitch), Math.sin(b.yaw) * c]; };
/** 몸을 일으킨 만큼(rear 1) 눈에 보이는 몸통이 더 서는 각 — 장면도 같은 값으로 그린다 */
export const REAR_TILT = 0.85;
/** 눈에 보이는 몸통이 향하는 쪽 — 일어선 몸은 헤엄치는 쪽보다 더 위를 본다. 닿는 자리는 이 몸통으로 잰다(누운 몸통으로 재면 일어선 두 몸이 떨어진 채 부딪쳤다) */
const axisOf = (b: FightBody): V => { const e = b.pitch + b.rear * REAR_TILT, c = Math.cos(e); return [Math.cos(b.yaw) * c, Math.sin(e), Math.sin(b.yaw) * c]; };
const sideOf = (b: { yaw: number }): V => [-Math.sin(b.yaw), 0, Math.cos(b.yaw)];
export const noseOf = (b: FightBody): V => { const f = axisOf(b); return [b.p[0] + f[0] * b.len * 0.47, b.p[1] + f[1] * b.len * 0.47, b.p[2] + f[2] * b.len * 0.47]; };
/** 몸을 캡슐로 볼 때 가운데 선의 반 길이 */
const HALF = 0.34;

/** 두 몸의 가운데 선에서 가장 가까운 두 점 */
export function closest(a: FightBody, b: FightBody): { d: number; pa: V; pb: V; sa: number; sb: number } {
  const fa = axisOf(a), fb = axisOf(b), ha = a.len * HALF, hb = b.len * HALF;
  const r: V = [a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]], k = dot(fa, fb), c = dot(fa, r), f = dot(fb, r), den = 1 - k * k;
  let s = den > 1e-5 ? clamp((k * f - c) / den, -ha, ha) : 0;
  let t = clamp(k * s + f, -hb, hb);
  s = clamp(k * t - c, -ha, ha); t = clamp(k * s + f, -hb, hb);
  const pa: V = [a.p[0] + fa[0] * s, a.p[1] + fa[1] * s, a.p[2] + fa[2] * s], pb: V = [b.p[0] + fb[0] * t, b.p[1] + fb[1] * t, b.p[2] + fb[2] * t];
  return { d: Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]), pa, pb, sa: s, sb: t };
}
/** 점에서 몸 겉까지의 거리(안이면 음수) · 몸의 어디(−.5 꼬리 ~ .5 머리) */
function toBody(p: V, b: FightBody): { gap: number; s: number; at: V } {
  const f = axisOf(b), s = clamp(dot([p[0] - b.p[0], p[1] - b.p[1], p[2] - b.p[2]], f), -b.len * 0.42, b.len * 0.42);
  const at: V = [b.p[0] + f[0] * s, b.p[1] + f[1] * s, b.p[2] + f[2] * s];
  return { gap: Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) - b.rad, s: s / b.len, at };
}

export type Fight = {
  /** 끝났을 때 진 몸이 이긴 쪽 입에 물려 있다 — 그대로 먹는 장면으로 이어진다 */
  readonly held: boolean;
  bodies: [FightBody, FightBody]; readonly t: number; readonly phase: FightPhase; readonly done: boolean;
  step(dt: number): void;
  /** 그사이 생긴 일을 꺼낸다(꺼내면 비운다) */ take(): FightHit[];
};

export function createFight(o: FightSetup): Fight {
  let seed = (o.seed >>> 0) || 1;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const make = (id: 0 | 1, s: FightSetup["a"]): FightBody => {
    const style = fightStyleOf(s.family), len = Math.max(0.2, s.len), rad = clamp(s.rad ?? len * GIRTH[style], len * 0.03, len * 0.26), flat = Math.hypot(s.dir[0], s.dir[2]);
    return { id, len, rad, mass: len * rad * rad, style, armed: s.armed, p: [...s.pos], yaw: Math.atan2(s.dir[2], s.dir[0]), pitch: Math.atan2(s.dir[1], flat || 1), u: cruiseOf(len) * 0.6, k: [0, 0, 0],
      w: 0, q: 0, roll: 0, rr: 0, curl: 0, cr: 0, rollTo: 0, curlTo: 0, jaw: 0, jawTo: 0, limp: 0, beat: 1, amp: 1, paw: 0, rear: 0, rearTo: 0, grip: 0, hurt: 0, thrash: 0 };
  };
  const A = make(0, o.a), B = make(1, o.b), bodies: [FightBody, FightBody] = [A, B];
  const W = bodies[o.winner], L = bodies[o.winner === 0 ? 1 : 0], first = bodies[o.by], foeOf = (b: FightBody) => (b === A ? B : A);
  const shareOf = (b: FightBody) => { const f = foeOf(b); return f.mass / (b.mass + f.mass); }; // 밀리는 몫 — 가벼울수록 많이
  let t = 0, phase: FightPhase = "near", h = 1 / 120;
  let hits: FightHit[] = [];
  /** 물고 있는 동안의 이음 — 문 쪽 주둥이가 물린 몸의 한 점에 붙어 있다 */
  let bond: { by: FightBody; s: number; side: number; up: number; from: number } | null = null;
  /** 물러나 자리 만들기를 건너뛰고 바로 덮친다 · 진 쪽이 거의 다 지쳤다 · 문 채로 끝났다 */
  let press = false, spent = false, held = false;
  const hit = (kind: FightHit["kind"], by: FightBody, at: V, dir: V, size: number, blood: boolean) => { hits.push({ kind, by: by.id, at: [...at], dir: [...dir], size, blood }); };

  /* ── 몸을 모는 법 ── */
  const box = o.box, floorAt = (x: number, z: number) => o.floor(x, z);
  /** 벽 · 바닥 · 수면이 가까우면 안쪽으로 튼 방향 */
  const steerIn = (b: FightBody, d: V): V => {
    const m = b.len * 0.75, push = (gap: number) => (gap < m ? (1 - gap / m) ** 2 * 1.6 : 0), n = Math.hypot(...d) || 1;
    const x = d[0] / n + push(b.p[0] - box.minX) - push(box.maxX - b.p[0]), z = d[2] / n + push(b.p[2] - box.minZ) - push(box.maxZ - b.p[2]);
    const lo = b.p[1] - b.rad - floorAt(b.p[0], b.p[2]), hi = box.top - b.p[1] - b.rad, mv = b.len * 0.35, pv = (g: number) => (g < mv ? (1 - Math.max(0, g) / mv) * 0.8 : 0);
    return [x, d[1] / n + pv(lo) - pv(hi), z];
  };
  /** 한 점을 향해 speed 로 — agility 는 그 몸의 보통 회전력의 몇 배 */
  const drive = (b: FightBody, to: V, speed: number, agility = 1, pitchMax = 1.05) => {
    const d = steerIn(b, [to[0] - b.p[0], to[1] - b.p[1], to[2] - b.p[2]]);
    face(b, d, agility, pitchMax); throttle(b, speed);
  };
  const face = (b: FightBody, d: V, agility = 1, pitchMax = 1.05) => {
    const flat = Math.hypot(d[0], d[2]), max = turnOf(b.len) * agility * (1 - 0.75 * b.limp) * (1 - 0.35 * b.hurt);
    if (flat > 1e-4) { const e = wrapPi(Math.atan2(d[2], d[0]) - b.yaw), want = clamp(e * 3.6, -max, max); b.w += (want - b.w) * Math.min(1, h * 7.5); }
    const e = clamp(Math.atan2(d[1], Math.max(1e-4, flat)), -pitchMax, pitchMax) - b.pitch, want = clamp(e * 3.2, -max * 0.75, max * 0.75); b.q += (want - b.q) * Math.min(1, h * 6);
  };
  const throttle = (b: FightBody, speed: number) => { const s = speed * (1 - b.limp) * (1 - 0.3 * b.hurt); b.u += (s - b.u) * Math.min(1, h * (s > b.u ? 5 : 1.8)); };
  /** 옆걸음 — 상대를 마주 본 채 옆으로(네발 · 물범 · 문어 · 게) */
  const strafe = (b: FightBody, v: V) => { for (let i = 0; i < 3; i++) b.k[i] += (v[i] - b.k[i]) * Math.min(1, h * 4); };
  const toward = (a: FightBody, b: FightBody): V => [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
  const gapOf = (a: FightBody, b: FightBody) => Math.hypot(...toward(a, b));
  const upright = (b: FightBody) => b.style === "bear" || b.style === "seal";
  const crawls = (b: FightBody) => upright(b) || b.style === "arm" || b.style === "claw";

  /* ── 부딪힘 ── 빠르기 · 무게로 밀리고, 맞은 자리에 따라 돌고 휘고 구른다 */
  const strike = (by: FightBody, at: V, dir: V, speed: number, power: number) => {
    const b = foeOf(by), f = forwardOf(b), sd = sideOf(b), n = Math.hypot(...dir) || 1, d: V = [dir[0] / n, dir[1] / n, dir[2] / n];
    const s = clamp(dot([at[0] - b.p[0], at[1] - b.p[1], at[2] - b.p[2]], f) / b.len, -0.5, 0.5), push = speed * power * shareOf(b) * 1.25, lat = dot(d, sd), small = 1 / Math.max(0.7, b.len) ** 0.4;
    for (let i = 0; i < 3; i++) { b.k[i] += d[i] * push; by.k[i] -= d[i] * speed * power * shareOf(by) * 0.5; }
    by.u *= 0.22; b.u *= 0.45;
    b.w += clamp(lat * (s * 2 || 0.2) * push * 1.5 * small, -3.4, 3.4); b.q += clamp(d[1] * s * push * small, -1.6, 1.6);
    b.rr += clamp((lat * 1.1 + d[1] * 1.4 * (lat < 0 ? -1 : 1)) * push * small, -5, 5);
    b.cr -= clamp((lat || 0.4) * push * 2.4 * small, -9, 9); // 가운데가 밀리고 머리 · 꼬리가 뒤처진다 — 맞은 쪽으로 몸이 활처럼 휜다
    by.cr += clamp(lat * 1.5, -2, 2); by.q -= 0.5;
    b.hurt = Math.min(1, b.hurt + 0.12 * power);
  };

  /** 한 걸음의 몸 — 관성 · 휨 · 구름 · 벽 · 서로 밀어내기 */
  const settle = () => {
    for (const b of bodies) {
      const most = turnOf(b.len) * 3.6; b.w = clamp(b.w, -most, most); b.cr = clamp(b.cr, -14, 14); // 꺾기가 겹쳐도 팽이처럼 돌지 않는다
      b.yaw += b.w * h; b.pitch = clamp(b.pitch + b.q * h, -1.35, 1.35);
      b.w *= 1 - 0.6 * h; b.q *= 1 - 0.6 * h;
      // 게 · 가재는 바닥을 딛고 싸운다 — 몸은 조금만 들리고, 상대가 헤엄치는 몸이면 그쪽이 바닥 가까이 내려온다
      if (b.style === "claw") { b.pitch = clamp(b.pitch, -0.12, 0.16); b.rear = Math.min(b.rear, 0.12); b.k[1] *= 1 - 4 * h; b.p[1] += clamp((floorAt(b.p[0], b.p[2]) + b.rad - b.p[1]) * Math.min(1, h * 5), -b.len * 1.6 * h, b.len * 1.6 * h); }
      else if (foeOf(b).style === "claw") b.p[1] += clamp((floorAt(b.p[0], b.p[2]) + b.rad * 1.6 - b.p[1]) * Math.min(1, h * 0.9), -b.len * 1.2 * h, b.len * 1.2 * h);
      const f = forwardOf(b), dv = b.u * h; for (let i = 0; i < 3; i++) b.p[i] += f[i] * dv + b.k[i] * h;
      const drag = Math.exp(-h * (b.limp > 0.5 ? 1.1 : 1.9)); for (let i = 0; i < 3; i++) b.k[i] *= drag;
      // 구름 · 휨은 되돌아오는 용수철 — 맞으면 넘치게 돌았다가 가라앉는다
      const lean = b.style === "claw" || bond ? 0 : clamp(-b.w / turnOf(b.len) * Math.min(1, Math.abs(b.u) / cruiseOf(b.len)) * 0.34, -0.62, 0.62) * (1 - b.limp); // 내달리며 꺾을 때 안쪽으로 눕는다
      const e = b.rollTo + lean - b.roll; b.rr += (e * 13 - b.rr * 4.6) * h; b.roll += b.rr * h;
      const bend = b.style === "whale" || b.style === "bulk" ? 0.75 : b.style === "eel" ? 1.9 : 1.25;
      b.rear += (b.rearTo - b.rear) * Math.min(1, h * 5);
      b.cr += ((b.curlTo - b.curl) * 58 - b.cr * 7.5) * h; b.curl = clamp(b.curl + b.cr * h, -bend, bend);
      b.jaw += (b.jawTo - b.jaw) * Math.min(1, h * (b.jawTo < b.jaw ? 20 : 11));
      const live = 1 - b.limp, stroke = Math.abs(b.u) / Math.max(0.2, b.len) / 0.72;
      b.beat += (clamp((0.35 + stroke + b.thrash * shakeOf(b.len) * 1.3) * live, 0.05, 5) - b.beat) * Math.min(1, h * 6);
      b.amp += (clamp((0.75 + 0.4 * Math.min(1, stroke) + 0.75 * b.thrash) * live, 0.04, 1.7) - b.amp) * Math.min(1, h * 6);
    }
    // 이빨이 박힌 자리 — 문 쪽 주둥이와 물린 자리를 무게대로 서로 끌어 붙인다
    if (bond) {
      const by = bond.by, b = foeOf(by), f = forwardOf(b), sd = sideOf(b), n = noseOf(by), r = b.rad * 0.72, wb = shareOf(b);
      for (let i = 0; i < 3; i++) { const c = b.p[i] + f[i] * bond.s * b.len + sd[i] * bond.side * r + (i === 1 ? bond.up * r : 0), e = (c - n[i]) * Math.min(1, h * 26 * Math.min(1, 0.25 + (t - bond.from) / 0.16)); /* 문 순간 이빨까지 툭 끌려오지 않게 0.12초에 걸쳐 죈다(팔로 감는 몸은 from -1 — 바로 죄어야 큰 몸끼리 파고들지 않는다) */ b.p[i] -= e * wb; by.p[i] += e * (1 - wb); }
    }
    // 몸끼리 파고들지 않게(물고 있는 동안은 주둥이만 닿아 있다)
    for (let pass = 0; pass < 2; pass++) {
      const c = closest(A, B), need = (A.rad + B.rad) * (bond ? 0.86 : 0.96), over = need - c.d;
      if (over > 0) {
        let n: V = c.d > 1e-3 ? [(c.pa[0] - c.pb[0]) / c.d, (c.pa[1] - c.pb[1]) / c.d, (c.pa[2] - c.pb[2]) / c.d] : [0, 1, 0]; if (!Number.isFinite(n[0])) n = [0, 1, 0];
        const wa = shareOf(A), g = Math.min(over, h * (3 + 2.2 * Math.max(A.len, B.len))) * (o.hunt ? Math.min(1, 0.2 + t / 0.25) : 1); /* 사냥은 입에 닿아 몸이 겹친 채 시작한다 — 한 번에 밀어내면 먹이가 툭 튀었다 */
        for (let i = 0; i < 3; i++) { A.p[i] += n[i] * g * wa; B.p[i] -= n[i] * g * (1 - wa); }
        const va = forwardOf(A), vb = forwardOf(B), rel = (va[0] * A.u + A.k[0] - vb[0] * B.u - B.k[0]) * n[0] + (va[1] * A.u + A.k[1] - vb[1] * B.u - B.k[1]) * n[1] + (va[2] * A.u + A.k[2] - vb[2] * B.u - B.k[2]) * n[2];
        if (rel < 0) { const j = -rel; for (let i = 0; i < 3; i++) { A.k[i] += n[i] * j * wa; B.k[i] -= n[i] * j * (1 - wa); } A.u *= 1 - 3 * h; B.u *= 1 - 3 * h; }
      }
      for (const b of bodies) contain(b);
    }
  };
  /** 몸 전체가 수조 안에 — 머리 · 꼬리 끝까지 잰다 */
  const contain = (b: FightBody) => {
    const f = forwardOf(b), ex = Math.abs(f[0]) * b.len * 0.46 + b.rad, ez = Math.abs(f[2]) * b.len * 0.46 + b.rad, ey = Math.abs(f[1]) * b.len * 0.42 + b.rad * 0.9;
    const fit = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi)), x = fit(b.p[0], box.minX + ex, box.maxX - ex), z = fit(b.p[2], box.minZ + ez, box.maxZ - ez);
    if (x !== b.p[0]) b.k[0] *= 0.6; if (z !== b.p[2]) b.k[2] *= 0.6;
    const lo = floorAt(x, z) + ey, y = Math.max(lo, Math.min(box.top - ey * 0.8, b.p[1])); if (b.p[1] <= lo && b.k[1] < 0) b.k[1] = 0;
    // 한 번에 옮기지 않는다 — 벽 밖에서 시작한 몸도 미끄러져 들어온다
    const lim = h * (1.5 + 1.2 * b.len), dx = x - b.p[0], dy = y - b.p[1], dz = z - b.p[2], n = Math.hypot(dx, dy, dz), g = n > lim ? lim / n : 1; b.p[0] += dx * g; b.p[1] += dy * g; b.p[2] += dz * g;
  };

  /* ── 차례 ── 한 걸음마다 yield. 모든 고리에 시간 상한이 있다 */
  const rest = (b: FightBody) => { b.thrash = 0; b.curlTo = 0; b.rollTo = 0; b.jawTo = 0; b.paw = 0; b.rearTo = 0; b.grip = 0; };
  const middle = (): V => { const m = (lo: number, hi: number, v: number, pad: number) => (hi - lo < pad * 2 ? (lo + hi) / 2 : clamp(v, lo + pad, hi - pad)), x = m(box.minX, box.maxX, (A.p[0] + B.p[0]) / 2, Math.max(A.len, B.len) * 0.8), z = m(box.minZ, box.maxZ, (A.p[2] + B.p[2]) / 2, Math.max(A.len, B.len) * 0.55), g = floorAt(x, z), r = Math.max(A.rad, B.rad); return [x, m(g, box.top, (A.p[1] + B.p[1]) / 2, r * 2.4), z]; };

  function* near(): Generator<void> {
    phase = "near"; const t0 = t, stop = 0.62 * (A.len + B.len), other = foeOf(first), run = Math.max(cruiseOf(first.len) * 1.5, (gapOf(A, B) - stop) / 2.1);
    while (t - t0 < 3.4 && gapOf(A, B) > stop) {
      const far = gapOf(A, B) - stop, m = middle();
      drive(first, other.p, Math.min(run, 0.6 + far * 1.6)); first.jawTo = 0;
      // 다가오는 것을 알아채고 돌아선다 — 멀면 가운데로 마주 나온다
      if (t - t0 > 0.35) drive(other, far > other.len ? m : first.p, far > other.len ? cruiseOf(other.len) * 1.2 : cruiseOf(other.len) * 0.2); else throttle(other, cruiseOf(other.len) * 0.5);
      yield;
    }
  }
  /** 겨루기 — 종마다 실제 위협 몸짓: 상어는 몸을 과장해 흔들며 느리게, 물고기는 옆구리를 보이며 꼬리로 물을 밀고, 물범 · 곰은 몸을 일으켜 입을 벌린다 */
  const threaten = (b: FightBody, s: number, lead: number) => {
    const f = foeOf(b), to = toward(b, f), T = s * TAU, slow = shakeOf(b.len) * 0.55, wave = Math.sin(T * slow + lead);
    if (b.style === "shark") { face(b, [to[0] - to[2] * 0.55 * wave, to[1], to[2] + to[0] * 0.55 * wave], 1.2); throttle(b, cruiseOf(b.len) * 0.35); b.rollTo = 0.38 * wave; b.curlTo = 0.42 * wave; b.jawTo = 0.35; b.thrash = 0.25; }
    else if (b.style === "fish" || b.style === "eel") {
      if (b.style === "eel") { face(b, [to[0], Math.abs(to[0] + to[2]) * 0.25 + 0.4, to[2]], 1); b.jawTo = 0.55 + 0.45 * wave; b.curlTo = 0.9 * Math.sin(T * slow * 0.7); throttle(b, 0); }
      else { const sg = lead > 1 ? 1 : -1; face(b, [-to[2] * sg, to[1] * 0.3, to[0] * sg], 1.3); throttle(b, cruiseOf(b.len) * 0.12); b.curlTo = 0.62 * Math.sin(T * slow * 2.1 + lead); b.thrash = 0.55; b.jawTo = 0.15; }
    } else if (upright(b)) { face(b, to, 1.2); throttle(b, 0); b.rearTo = Math.min(1, s / 0.55); b.jawTo = 0.65 + 0.35 * Math.sin(T * 0.9 + lead); b.curlTo = 0.28 * Math.sin(T * 0.7 + lead); }
    else if (b.style === "bill") { face(b, [to[0] - to[2] * 0.4 * wave, to[1], to[2] + to[0] * 0.4 * wave], 1.5); throttle(b, cruiseOf(b.len) * 0.15); b.rollTo = 0.3 * wave; }
    else if (b.style === "whale") { face(b, [to[0], to[1] + Math.hypot(to[0], to[2]) * 0.22 * wave, to[2]], 1.1); throttle(b, cruiseOf(b.len) * 0.1); b.jawTo = Math.sin(T * 1.25 + lead) > 0.2 ? 0.95 : 0.05; b.rollTo = 0.22 * wave; }
    else if (b.style === "arm") { face(b, to, 1.2); throttle(b, 0); b.grip = 0; b.curlTo = 0.2 * wave; b.jawTo = 0; b.thrash = 0.4; }
    else if (b.style === "claw") { face(b, to, 1); throttle(b, 0); strafe(b, [-to[2] * 0.25 * wave, 0, to[0] * 0.25 * wave]); b.rearTo = 0.5; b.paw = 1; }
    else if (b.style === "croc") { face(b, to, 1); throttle(b, 0); b.jawTo = 0.9; b.curlTo = 0.55 * Math.sin(T * slow); }
    else { face(b, [-to[0] - to[2] * 0.7, to[1], -to[2] + to[0] * 0.7], 0.8); throttle(b, cruiseOf(b.len) * 0.4); b.curlTo = 0.25 * wave; }
  };
  function* display(): Generator<void> {
    phase = "display"; const t0 = t, dur = 0.95 + rnd() * 0.25;
    while (t - t0 < dur) { threaten(first, t - t0, 0); threaten(foeOf(first), Math.max(0, t - t0 - 0.25), 1.7); yield; }
    rest(A); rest(B);
  }
  /** 서로 돌며 재기 — 지름을 좁혀 가며. 헤엄치는 몸은 원을 그리고, 기어다니는 몸은 마주 본 채 옆걸음 */
  function* circle(): Generator<void> {
    phase = "circle"; const t0 = t, dur = 0.95 + rnd() * 0.3, spin = rnd() < 0.5 ? 1 : -1, m = middle(), big = Math.max(A.len, B.len);
    while (t - t0 < dur) {
      const u = (t - t0) / dur, rx = Math.min((box.maxX - box.minX) * 0.32, big * (0.78 - 0.24 * u)), rz = Math.min((box.maxZ - box.minZ) * 0.3, big * (0.62 - 0.2 * u));
      for (const b of bodies) {
        const f = foeOf(b), a = Math.atan2((b.p[2] - m[2]) / rz, (b.p[0] - m[0]) / rx) + spin * 0.95;
        if (crawls(b)) { const to = toward(b, f), n = Math.hypot(to[0], to[2]) || 1, v = cruiseOf(b.len) * 0.75; face(b, to, 1.3); throttle(b, 0); strafe(b, [-to[2] / n * v * spin, 0, to[0] / n * v * spin]); }
        else drive(b, [m[0] + Math.cos(a) * rx, m[1] + Math.sin(a * 2 + b.id) * b.rad, m[2] + Math.sin(a) * rz], cruiseOf(b.len) * (1.35 + 0.5 * u), 1.35);
        b.jawTo = b.armed ? 0.3 : 0; b.rollTo = -spin * 0.12;
      }
      yield;
    }
    rest(A); rest(B);
  }

  type Move = "ram" | "bite" | "slash" | "tail" | "wrap" | "paw";
  const movesOf = (b: FightBody): readonly Move[] => b.style === "whale" ? ["ram", "tail", "bite"] : b.style === "shark" ? ["ram", "bite", "bite"] : b.style === "bill" ? ["slash", "slash", "ram"] : b.style === "eel" ? ["bite"] : b.style === "arm" ? ["wrap"]
    : b.style === "bear" ? ["paw", "bite"] : b.style === "seal" ? ["bite", "ram"] : b.style === "croc" ? ["bite", "tail"] : b.style === "claw" ? ["paw"] : b.style === "bulk" ? ["tail", "ram"] : ["ram", "bite"];

  /** 내달려 주둥이가 닿을 때까지. dodge 면 마지막 순간 상대가 몸을 꺾어 피한다. 닿으면 true */
  function* charge(by: FightBody, s: number, reach: number, dodge: boolean, below = 0): Generator<void, boolean> {
    const b = foeOf(by), t0 = t, room = by.len * (0.5 + 0.3 * b.len / (b.len + by.len)), top = chargeOf(by.len);
    // 물러나 자리를 만든다 — 바로 앞에서는 힘이 안 실린다
    const away = Math.atan2(by.p[2] - b.p[2], by.p[0] - b.p[0]) + (rnd() - 0.5) * 1.1;
    while (!press && t - t0 < 0.4 && gapOf(by, b) < room) {
      if (crawls(by)) { face(by, toward(by, b), 1.2); strafe(by, [Math.cos(away) * cruiseOf(by.len) * 1.4, below ? -1 : 0, Math.sin(away) * cruiseOf(by.len) * 1.4]); throttle(by, 0); }
      else drive(by, [by.p[0] + Math.cos(away) * by.len, by.p[1] - below * by.len, by.p[2] + Math.sin(away) * by.len], cruiseOf(by.len) * 1.9, 1.7);
      watch(b, by); yield;
    }
    const t1 = t; let ducked = 0;
    while (t - t1 < 1.9) {
      const f = forwardOf(b), n = noseOf(by), d = gapOf(by, b), lead = clamp(d / top, 0, 0.5) * 0.7, aim: V = [0, 0, 0];
      for (let i = 0; i < 3; i++) aim[i] = b.p[i] + f[i] * (s * b.len + b.u * lead) + b.k[i] * lead;
      aim[1] -= below * b.rad * 1.2;
      const g = toBody(n, b), look = forwardOf(by), to: V = [aim[0] - by.p[0], aim[1] - by.p[1], aim[2] - by.p[2]], line = dot(look, to) / (Math.hypot(...to) || 1);
      // 겨냥이 맞을수록 힘껏 — 옆을 보며 내달리지 않는다
      drive(by, aim, top * clamp((line - 0.35) / 0.5, 0.25, 1), 1.9, 1.25); by.jawTo = reach > 0.02 ? clamp(1.5 - g.gap / (by.len * 0.5), 0, 1) : 0; by.thrash = 0.35;
      if (dodge && !ducked && g.gap < by.len * 0.34) {
        ducked = t; const side = dot(sideOf(b), look) > 0 ? 1 : -1; b.w += side * turnOf(b.len) * 2.2; b.cr += side * 8; b.u = chargeOf(b.len) * 0.85; b.k[1] += (rnd() < 0.5 ? 1 : -1) * cruiseOf(b.len);
      }
      if (ducked) { throttle(b, chargeOf(b.len) * 0.8); if (t - ducked > 0.42) { by.jawTo = 0; hit("miss", by, n, look, 0.4, false); return false; } } else watch(b, by);
      const c = closest(by, b), brushed = c.d < (by.rad + b.rad) * 1.02 && c.sa > by.len * 0.12;
      if (!ducked && (g.gap < by.len * reach || (brushed && g.gap < by.len * 0.16))) return true;
      if (ducked && g.gap < by.len * 0.01) return false;
      yield;
    }
    return !dodge && toBody(noseOf(by), b).gap < by.len * 0.3;
  }
  /** 공격받는 쪽 — 상대를 보며 돌아서려 하지만 늦다 */
  const watch = (b: FightBody, by: FightBody) => {
    if (b.limp > 0.3) { throttle(b, 0); return; }
    // 마지막 덮침 앞 — 다친 몸으로도 끝까지 달아난다: 기운 채, 힘이 붙었다 빠졌다 하며
    if (spent && b === L) { const d = toward(by, b), n = Math.hypot(...d) || 1, k = Math.max(0, Math.sin(t * 7.5)); drive(b, [b.p[0] + d[0] / n * b.len, b.p[1] + 0.25 * b.len * Math.sin(t * 2.3), b.p[2] + d[2] / n * b.len], cruiseOf(b.len) * (0.5 + 0.9 * k), 1.1); b.rollTo = b.roll < 0 ? -0.55 : 0.55; b.curlTo = 0.55 * k * Math.sin(t * 9); b.thrash = 0.5 * k; b.jawTo = 0.45; return; }
    face(b, toward(b, by), 1.05); throttle(b, cruiseOf(b.len) * 0.6); b.jawTo = b.armed ? 0.6 : 0; };
  /** 때린 뒤 지나쳐 가며 숨을 고른다 */
  function* pass(by: FightBody, dur: number): Generator<void> {
    const b = foeOf(by), t0 = t, side = rnd() < 0.5 ? 1 : -1, f = forwardOf(by), yaw = Math.atan2(f[2], f[0]) + side * 0.9; by.jawTo = 0; by.thrash = 0;
    while (t - t0 < dur) { drive(by, [by.p[0] + Math.cos(yaw) * by.len, by.p[1] + (by.p[1] > b.p[1] ? 0.3 : -0.1) * by.len, by.p[2] + Math.sin(yaw) * by.len], cruiseOf(by.len) * 1.6, 1.2); face(b, toward(b, by), 0.5 * Math.min(1, (t - t0) / 0.4)); throttle(b, cruiseOf(b.len) * 0.4); b.jawTo = 0.2; yield; }
  }
  /** 물고 흔들기 — 이빨 자리에 붙은 채 머리를 좌우로. 물린 쪽은 온몸으로 튕기고, 숨을 고르고, 다시 튕긴다. spin 이면 몸을 축으로 돌려 비튼다(악어 · 장어).
   *  quiet 1 이면 튕기는 힘이 점점 줄어 축 늘어지고, keep 이면 놓지 않은 채 끝난다 */
  function* shake(by: FightBody, dur: number, spin: number, quiet = 0, keep = false): Generator<void> {
    const b = foeOf(by), n = noseOf(by), g = toBody(n, b), sd = sideOf(b), t0 = t, hz = shakeOf(by.len), yaw0 = by.yaw, roll0 = b.roll, own0 = by.roll;
    const dx: V = [n[0] - g.at[0], n[1] - g.at[1], n[2] - g.at[2]], r = Math.max(b.rad * 0.5, Math.hypot(...dx)); bond = { by, s: g.s, side: clamp(dot(dx, sd) / r, -1, 1), up: clamp(dx[1] / r, -1, 1), from: t };
    const beat = clamp(0.36 + 0.035 * b.len, 0.38, 0.62), flip = rnd() < 0.5 ? 1 : -1; let next = 0.16, kicks = -1; by.jaw = Math.max(by.jaw, 0.7);
    while (t - t0 < dur) {
      const s = t - t0, ease = Math.min(1, s / 0.18) * (keep ? 1 : Math.min(1, (dur - s) / 0.15)), wave = Math.cos(s * TAU * hz);
      // 버둥대기 — 한 번 튕길 때마다 반대로. 힘이 빠지면(quiet) 튕김이 작아지고 사이가 비어 보인다
      const k = Math.floor(s / beat), fr = s / beat - k, sg = (k % 2 ? 1 : -1) * flip, power = quiet ? Math.max(0, 1 - s / (dur * 0.86)) ** 0.7 : 1, burst = fr < 0.66 ? Math.sin(fr / 0.66 * Math.PI) : 0, fight = power * (0.2 + 0.8 * burst);
      if (k > kicks) { kicks = k; if (power > 0.08) { const f = forwardOf(b), q = sideOf(b), v = chargeOf(b.len) * 0.34 * power, up = (rnd() - 0.45) * 0.9; b.k[0] += (f[0] * 0.8 + q[0] * sg * 0.7) * v; b.k[1] += up * v; b.k[2] += (f[2] * 0.8 + q[2] * sg * 0.7) * v; b.cr += sg * 7 * power; b.rr -= sg * 3.4 * power; } }
      by.jawTo = 0.32; by.thrash = 0.7; const own = 0.55 + 0.45 * (1 - burst * power); by.w = 0.36 * TAU * hz * wave * ease * own + wrapPi(yaw0 - by.yaw) * 1.5; by.curlTo = -0.3 * Math.sin(s * TAU * hz); by.q += ((0.12 * Math.sin(s * TAU * hz * 0.5)) - by.pitch * 0.4 - by.q) * Math.min(1, h * 5); throttle(by, cruiseOf(by.len) * 0.35);
      b.thrash = fight; b.curlTo = sg * 1.05 * burst * power; b.w += (sg * 1.5 * turnOf(b.len) * burst * power - b.w) * Math.min(1, h * 9); b.q += (sg * 0.5 * turnOf(b.len) * burst * power - b.pitch * 0.8 - b.q) * Math.min(1, h * 6); throttle(b, cruiseOf(b.len) * 1.7 * burst * power); b.jawTo = 0.25 + 0.65 * fight;
      if (spin) { by.rollTo = own0 + spin * TAU * s * 0.95; b.rollTo = roll0 + spin * TAU * s * 0.75; } else b.rollTo = -sg * 0.85 * burst * power;
      if (quiet) b.limp = Math.max(b.limp, quiet * clamp((s / dur - 0.62) / 0.36, 0, 1));
      if (s > next) { next += 0.5 / hz; hit("bite", by, noseOf(by), sideOf(by), 0.55, true); b.hurt = Math.min(1, b.hurt + 0.07); }
      yield;
    }
    if (keep) { b.thrash = 0; b.curlTo = 0.3 * flip; by.thrash = 0; by.curlTo = 0; return; }
    bond = null; const f = forwardOf(by), nn = noseOf(by); hit("tear", by, nn, [-f[0], -f[1], -f[2]], 0.8, true);
    for (let i = 0; i < 3; i++) { b.k[i] += f[i] * chargeOf(b.len) * 0.3; by.k[i] -= f[i] * cruiseOf(by.len) * 0.6; }
    // 도는 동안 감긴 바퀴를 되감지 않는다
    for (const x of bodies) { const k = Math.round(x.roll / TAU) * TAU; x.roll -= k; x.rollTo = 0; } rest(by); b.thrash = 0; b.curlTo = 0; b.jawTo = 0;
  }
  /** 꼬리치기 — 몸을 홱 돌려 꼬리로 때린다(범고래의 옆치기) */
  function* tailSwing(by: FightBody): Generator<void, boolean> {
    const b = foeOf(by), t0 = t;
    while (t - t0 < 1.9 && toBody(by.p, b).gap > by.len * 0.4 + by.rad) { drive(by, b.p, cruiseOf(by.len) * 2.1, 1.6); watch(b, by); yield; }
    const side = dot(sideOf(by), toward(by, b)) > 0 ? -1 : 1, t1 = t, y0 = by.yaw; let landed = false;
    while (t - t1 < 0.95) {
      const s = (t - t1) / 0.95, spinTo = 2.75 * (s * s * (3 - 2 * s)); by.w += (wrapPi(y0 + side * spinTo - by.yaw) * 9 - by.w) * Math.min(1, h * 14); by.curlTo = -side * (s < 0.45 ? 0.9 : -0.7); by.thrash = 0.6; throttle(by, cruiseOf(by.len) * 0.5); watch(b, by);
      const f = forwardOf(by), tail: V = [by.p[0] - f[0] * by.len * 0.44, by.p[1] - f[1] * by.len * 0.44, by.p[2] - f[2] * by.len * 0.44], g = toBody(tail, b);
      if (!landed && s > 0.3 && g.gap < by.len * 0.13) { landed = true; const sw = sideOf(by), d: V = [-sw[0] * side, 0.18, -sw[2] * side]; strike(by, tail, d, chargeOf(by.len), 1.05); hit("tail", by, g.at, d, 1, b.hurt > 0.3); }
      yield;
    }
    rest(by); return landed;
  }
  /** 창날 휘두르기 — 스쳐 지나가며 주둥이를 옆으로 후려친다(청새치 · 톱상어) */
  function* slash(by: FightBody, dodge: boolean): Generator<void, boolean> {
    if (!(yield* charge(by, 0.12, 0.12, dodge))) return false;
    const b = foeOf(by), t0 = t, side = dot(sideOf(by), toward(by, b)) > 0 ? 1 : -1; let cuts = 0;
    while (t - t0 < 0.8) { const s = t - t0, k = Math.sin(s * TAU * 2.5) * side; by.w += (k * 6.5 - by.w) * Math.min(1, h * 16); by.curlTo = -0.5 * k; throttle(by, cruiseOf(by.len) * 1.4);
      if (s > cuts * 0.2 + 0.06 && cuts < 3) { const n = noseOf(by), g = toBody(n, b), d = sideOf(by), sg = k > 0 ? 1 : -1; if (g.gap < by.len * 0.22) { strike(by, g.at, [d[0] * sg, 0.1, d[2] * sg], chargeOf(by.len) * 0.55, 0.6); hit("slash", by, g.at, [d[0] * sg, 0, d[2] * sg], 0.75, true); } cuts++; }
      watch(b, by); yield; }
    rest(by); return true;
  }
  /** 앞발 · 집게로 후려치기 — 몸을 일으켜 번갈아(북극곰) */
  function* paws(by: FightBody, blows: number): Generator<void, boolean> {
    const b = foeOf(by), t0 = t, near = by.len * 0.42 + by.rad * 0.3;
    while (t - t0 < 2 && toBody(by.p, b).gap > near) { drive(by, b.p, cruiseOf(by.len) * 2.4, 1.6); by.rearTo = Math.min(0.5, (t - t0)); by.jawTo = 0.5; watch(b, by); yield; }
    let landed = false;
    for (let i = 0; i < blows; i++) {
      const t1 = t; let done = false; const sg = i % 2 ? 1 : -1;
      while (t - t1 < 0.62) {
        const s = (t - t1) / 0.62; by.paw = s; by.rearTo = 0.85; by.jawTo = 0.55; by.curlTo = 0.3 * sg * Math.sin(s * Math.PI); face(by, toward(by, b), 1.8); throttle(by, toBody(by.p, b).gap > near ? cruiseOf(by.len) * 1.4 : 0);
        if (!done && s > 0.55) { done = true; const g = toBody(noseOf(by), b); if (g.gap < by.len * 0.34) { landed = true; const d = sideOf(by), f = forwardOf(by), v: V = [d[0] * sg * 0.8 + f[0] * 0.5, -0.25, d[2] * sg * 0.8 + f[2] * 0.5]; strike(by, g.at, v, chargeOf(by.len) * 0.62, 0.8); hit("paw", by, g.at, v, 0.8, true); } }
        if (b.limp < 0.3 && upright(b)) { b.rearTo = 0.7; b.jawTo = 0.8; } watch(b, by); yield;
      }
    }
    by.paw = 0; by.rearTo = 0; by.jawTo = 0; b.rearTo = 0; return landed;
  }
  /** 팔로 감기 — 덮쳐 감고 조인다. 물린 쪽은 비틀며 끌고 다닌다(문어 · 오징어) */
  function* wrap(by: FightBody, dur: number, quiet = 0, keep = false): Generator<void, boolean> {
    if (!(yield* charge(by, 0.05, 0.1, false))) return false;
    const b = foeOf(by), t0 = t, hz = shakeOf(b.len); bond = { by, s: 0.08, side: 0.4, up: 0.7, from: -1 }; hit("bite", by, noseOf(by), forwardOf(by), 0.4, false);
    while (t - t0 < dur) { const s = t - t0, fight = 1 - quiet * Math.min(1, s / dur); by.grip = Math.min(1, s / 0.35); by.jawTo = 0.4; face(by, toward(by, b), 0.8); throttle(by, 0); b.thrash = fight; b.curlTo = 0.9 * fight * Math.sin(s * TAU * hz); b.rollTo = 1.1 * fight * Math.sin(s * TAU * 0.55); b.w += (turnOf(b.len) * 1.3 * fight * Math.sin(s * TAU * 0.8) - b.w) * Math.min(1, h * 6); throttle(b, cruiseOf(b.len) * 1.7 * fight); if (quiet) b.limp = Math.max(b.limp, quiet * Math.max(0, s / dur - 0.35) / 0.65); if (Math.floor(s * 2.4) !== Math.floor((s - h) * 2.4) && s > 0.3) { hit("bite", by, noseOf(by), forwardOf(by), 0.45, true); b.hurt = Math.min(1, b.hurt + 0.05); } yield; }
    if (keep) { b.thrash = 0; b.curlTo = 0.2; return true; }
    bond = null; rest(by); b.thrash = 0; b.curlTo = 0; b.rollTo = 0; return true;
  }
  /** 가슴 부딪치기 — 둘 다 몸을 일으켜 가슴으로 밀치고 목을 문다(코끼리물범 · 바다코끼리 · 곰) */
  /** 맞붙은 둘이 서로의 둘레를 돌아 앞 유리와 나란히 선다 — 유리와 직각으로 붙으면 한 몸의 등만 보였다 */
  const wheel = (b: FightBody): V => {
    const to = toward(b, foeOf(b)), n = Math.hypot(to[0], to[2]) || 1, sn = -to[2] / n, cs = -to[0] / n, w = -Math.sign(sn * cs || 1) * Math.min(1, Math.abs(sn) * 2) * 0.9;
    return [to[2] * 0.5 * w, 0, -to[0] * 0.5 * w];
  };
  function* chests(blows: number): Generator<void> {
    phase = "clinch"; const near = (A.rad + B.rad) * 0.92;
    // 먼저 마주 서서 가슴이 닿을 때까지 다가선다
    for (const t0 = t; t - t0 < 1.6 && (closest(A, B).d > near * 1.25 || A.rear < 0.9);) { for (const x of bodies) { const to = toward(x, foeOf(x)), n = Math.hypot(to[0], to[2]) || 1, v = cruiseOf(x.len) * 1.5 * clamp((closest(A, B).d - near) / x.len * 6, -0.6, 1); x.rearTo = 1.3; x.jawTo = 0.7; face(x, [to[0], 0, to[2]], 1.6); throttle(x, 0); const o = wheel(x); strafe(x, [to[0] / n * v + o[0], to[1] * 1.2, to[2] / n * v + o[2]]); } yield; }
    for (let i = 0; i < blows; i++) {
      const by = i % 2 ? foeOf(first) : first, b = foeOf(by), t0 = t; let done = false;
      while (t - t0 < 1.05) {
        const s = (t - t0) / 1.05;
        for (const x of bodies) { const f = foeOf(x), to = toward(x, f), n = Math.hypot(to[0], to[2]) || 1, back = s < 0.3, g = closest(A, B).d - near, v = back ? -cruiseOf(x.len) * 0.7 : x === by ? chargeOf(x.len) * 0.95 : cruiseOf(x.len) * 0.8; x.rearTo = 1.3; face(x, [to[0], 0, to[2]], 1.5); throttle(x, 0); const o = wheel(x), e = g > 0.02 || back ? v : 0; strafe(x, [to[0] / n * e + o[0], to[1] * 1.2, to[2] / n * e + o[2]]); x.jawTo = back ? 0.35 : 0.95; x.curlTo = (x === by ? 0.35 : -0.25) * Math.sin(s * TAU); }
        if (!done && s > 0.45 && closest(A, B).d < near * 1.12) { done = true; const c = closest(A, B), d = toward(by, b); strike(by, c.pb, [d[0], 0.25 * Math.hypot(d[0], d[2]), d[2]], chargeOf(by.len) * 0.8, 0.85); hit("slam", by, [(c.pa[0] + c.pb[0]) / 2, Math.max(A.p[1], B.p[1]) + Math.min(A.len, B.len) * 0.2, (c.pa[2] + c.pb[2]) / 2], d, 1, i > 0); }
        yield;
      }
    }
    rest(A); rest(B);
  }
  /** 입 맞물고 밀기 — 비슷한 물고기끼리의 힘겨루기 */
  function* jawLock(dur: number): Generator<void> {
    phase = "clinch"; const t0 = t;
    while (t - t0 < 1.3 && Math.hypot(...((): V => { const a = noseOf(A), b = noseOf(B); return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; })()) > Math.min(A.len, B.len) * 0.12) { for (const b of bodies) { drive(b, noseOf(foeOf(b)), cruiseOf(b.len) * 1.5, 2); b.jawTo = 0.9; } yield; }
    const t1 = t; let next = 0.45;
    while (t - t1 < dur) {
      const s = t - t1, a = noseOf(A), b = noseOf(B), pull = Math.min(1, h * 22), wa = shareOf(A);
      for (let i = 0; i < 3; i++) { const e = (b[i] - a[i]) * pull; A.p[i] += e * wa; B.p[i] -= e * (1 - wa); }
      for (const x of bodies) { const f = foeOf(x), shove = Math.sin(s * TAU * 0.75 + x.id * Math.PI) * 0.5 + (x === W ? 0.35 : 0.1); face(x, toward(x, f), 1.6); x.w += Math.sin(s * TAU * shakeOf(x.len) + x.id * 2) * 5 * h * turnOf(x.len); throttle(x, cruiseOf(x.len) * 1.3 * shove); x.thrash = 0.95; x.jawTo = 0.35; x.curlTo = 0.4 * Math.sin(s * TAU * shakeOf(x.len) + x.id * 2); x.rollTo = 0.45 * Math.sin(s * TAU * 0.5) * (x.id ? -1 : 1); }
      if (s > next) { next += 0.55; hit("bite", W, a, forwardOf(W), 0.45, true); } yield;
    }
    const f = forwardOf(W); for (let i = 0; i < 3; i++) L.k[i] += f[i] * chargeOf(L.len) * 0.35; hit("tear", W, noseOf(L), f, 0.7, true); rest(A); rest(B);
  }

  function* attack(by: FightBody, move: Move, dodge: boolean): Generator<void> {
    phase = "trade";
    if (move === "tail") { yield* tailSwing(by); yield* pass(by, 0.25); return; }
    if (move === "slash") { yield* slash(by, dodge); yield* pass(by, 0.3); return; }
    if (move === "paw") { yield* paws(by, 2); return; }
    if (move === "wrap") { if (yield* wrap(by, 1.25)) { const b = foeOf(by), f = forwardOf(by); if (by.style === "arm") hit("ink", by, by.p, f, 1, false); for (let i = 0; i < 3; i++) by.k[i] -= f[i] * chargeOf(by.len) * 0.7; b.w += turnOf(b.len); } yield* pass(by, 0.4); return; }
    const bite = move === "bite", s = (rnd() - 0.35) * 0.5, below = by.style === "whale" || by.style === "shark" ? 0.35 + rnd() * 0.4 : 0;
    if (!(yield* charge(by, s, bite ? 0.035 : 0.012, dodge, below))) { yield* pass(by, 0.2); return; }
    const v = by.u + 0.3 * chargeOf(by.len), n = noseOf(by), f = forwardOf(by), g = toBody(n, foeOf(by));
    strike(by, g.at, f, v, bite ? 0.4 : 1); hit(bite ? "bite" : "ram", by, n, f, bite ? 0.8 : 1, bite || by.armed);
    if (bite) yield* shake(by, 0.75 + rnd() * 0.35, by.style === "eel" || by.style === "croc" ? (rnd() < 0.5 ? 1 : -1) : 0); else by.cr += (rnd() - 0.5) * 6;
    yield* pass(by, bite ? 0.25 : 0.35);
  }
  /* ── 쫓기는 쪽 ── 몸을 꺾어 튀어 나가고, 헛물게 하고, 돌아서 받아치고, 물리면 뜯고 빠져나온다 */
  /** 진 몸이 얼마나 버티나(0~1) — 이긴 몸에 견준 크기. 아주 작은 먹이는 힘으로는 못 빠져나오고 몸을 꺾어 피한다 */
  const grit = Math.min(1, Math.cbrt(L.mass / W.mass));
  /** 달아나는 빠르기 — 작은 몸은 온 힘을 다하고, 큰 몸은 수조가 좁아 다 내지 못한다 */
  const dash = Math.min(chargeOf(L.len) * 1.6, Math.max(chargeOf(L.len) * 0.62, chargeOf(W.len) * 0.5));
  /** C 자로 확 꺾는다 — 물고기가 놀라 튀어 나가는 첫 몸짓. 휘었다 펴지는 힘으로 앞으로 나간다 */
  const kick = (b: FightBody, side: number, power = 1) => { b.cr += side * 9 * power; b.w += side * turnOf(b.len) * 1.5 * power; b.u = Math.max(b.u, (b === L ? dash : cruiseOf(b.len)) * 0.6 * power); };
  /** 이긴 쪽이 진 쪽 꼬리에 붙는다 — 겨냥이 맞을수록 힘껏, 너무 붙으면 늦춘다 */
  const tail = (v: number, agility = 1.55): number => {
    const f = forwardOf(L), g = toBody(noseOf(W), L).gap, aim: V = [L.p[0] - f[0] * L.len * 0.15 + L.k[0] * 0.2, L.p[1] - f[1] * L.len * 0.15, L.p[2] - f[2] * L.len * 0.15 + L.k[2] * 0.2];
    const to: V = [aim[0] - W.p[0], aim[1] - W.p[1], aim[2] - W.p[2]], line = dot(forwardOf(W), to) / (Math.hypot(...to) || 1);
    drive(W, aim, v * clamp((line - 0.2) / 0.55, 0.35, 1), agility, 1.15); return g;
  };
  /** 쫓고 쫓기기 — 수조 끝에서 끝으로 가로지르며(옆에서 보는 화면이라 앞뒤로 달리면 안 보인다) 위아래로 꺾는다. 바짝 붙어 물려는 순간 몸을 꺾어 헛물게 한다(snaps 번) */
  function* pursue(dur: number, snaps: number): Generator<void> {
    phase = "flee"; const t0 = t; let gx = 0, gy = 0, gz = 0, born = t, swerve = 0, dive = 0, left = snaps, ready = t + 0.42 + rnd() * 0.2, shut = -1, wide = -1, trail = 0;
    const pad = Math.min(L.len * 0.55, (box.maxX - box.minX) * 0.4), lo = box.minX + pad, hi = box.maxX - pad, zr = Math.max(0, (box.maxZ - box.minZ) / 2 - pad) * 0.7, zm = (box.maxZ + box.minZ) / 2;
    const goal = () => {
      const away = L.p[0] >= W.p[0] ? 1 : -1, room = away > 0 ? hi - L.p[0] : L.p[0] - lo, dir = room > L.len * 0.7 ? away : -away; gx = dir > 0 ? hi : lo; gz = zm + (rnd() * 2 - 1) * zr; born = t;
      const g = floorAt(gx, gz) + L.rad * 1.6, top = box.top - L.rad * 1.4, y = L.p[1]; gy = top <= g ? (g + top) / 2 : y - g > top - y ? g + (y - g) * rnd() * 0.45 : top - (top - y) * rnd() * 0.45; // 높으면 아래로, 낮으면 위로
      if (dir !== away) { const over = W.p[1] + (W.rad + L.rad) * 1.7, under = W.p[1] - (W.rad + L.rad) * 1.7; dive = (over < box.top - L.rad && (under < floorAt(L.p[0], L.p[2]) + L.rad || rnd() < 0.5)) ? 0.9 : -0.9; swerve = (rnd() < 0.5 ? 1 : -1) * 0.7; } // 막다른 벽 — 쫓는 몸의 위나 아래로 되돌아 빠진다
    };
    goal(); L.rollTo = 0; W.thrash = 0; L.thrash = 0.35;
    while (t - t0 < dur) {
      const s = t - t0; if (t - born > 0.5 && (Math.abs(gx - L.p[0]) < L.len * 0.5 || t - born > 2)) { goal(); kick(L, rnd() < 0.5 ? 1 : -1, 0.7); }
      swerve *= 1 - 2.6 * h; dive *= 1 - 2.2 * h; const dx = gx - L.p[0], dz = gz - L.p[2], c = Math.cos(swerve), sn = Math.sin(swerve), flat = Math.hypot(dx, dz);
      const pant = 1 - 0.22 * Math.max(0, Math.sin(s * TAU * 0.9)); // 내달리다 잠깐 미끄러진다
      drive(L, [L.p[0] + dx * c - dz * sn, L.p[1] + (gy - L.p[1]) * 0.8 + dive * flat, L.p[2] + dx * sn + dz * c], dash * pant, 2.3, 1.1); L.jawTo = 0.3; L.curlTo = 0;
      const g = tail(clamp(L.u + (toBody(noseOf(W), L).gap - W.len * 0.1) * 2.6, cruiseOf(W.len) * 0.9, chargeOf(W.len)), t < wide ? 0.55 : 1.6), n = noseOf(W);
      W.jawTo = !W.armed ? 0 : t < shut ? 1 : t < wide ? 0.05 : 0.3 + 0.4 * clamp(1 - g / (W.len * 0.4), 0, 1);
      if (left > 0 && t > ready && g < W.len * 0.2 + 0.1) {
        // 덮치는 순간 꺾는다 — 문 쪽은 물만 물고 지나친다
        left--; ready = t + 0.6 + rnd() * 0.3; shut = t + 0.13; wide = t + 0.42; const f = forwardOf(W), q = sideOf(L), side = dot(q, f) > 0 ? 1 : -1, way = rnd() < 0.75 ? side : -side; kick(L, way, 1); swerve = way * 1.25; dive = (L.p[1] > (box.top + floorAt(L.p[0], L.p[2])) / 2 ? -1 : 1) * (0.35 + rnd() * 0.5);
        for (let i = 0; i < 3; i++) W.k[i] += f[i] * chargeOf(W.len) * 0.22; W.cr += -way * 2.5;
      }
      if (shut > 0 && t >= shut) { shut = -1; hit("miss", W, n, forwardOf(W), 0.4, false); W.q += 0.5; }
      if (L.hurt > 0.3 && s > trail) { trail += 0.42; hit("trail", W, L.p, [0, 0, 0], 0.35, true); }
      yield;
    }
    L.thrash = 0;
  }
  /** 쫓기던 쪽이 홱 돌아서 받아친다 — 이빨이 있으면 머리를 물고, 없으면 꼬리로 후려친다. 맞은 쪽은 움찔하며 머리를 턴다 */
  function* turnOn(): Generator<void> {
    phase = "turn"; const t0 = t;
    if (L.style === "arm") { const f = forwardOf(L); hit("ink", L, L.p, [-f[0], 0, -f[2]], 1, false); kick(L, rnd() < 0.5 ? 1 : -1, 1.1); L.k[1] += cruiseOf(L.len); while (t - t0 < 0.4) { tail(cruiseOf(W.len) * 0.5, 0.6); W.jawTo = 0.1; throttle(L, dash); yield; } return; }
    if (L.style === "bear" || L.style === "claw") { yield* paws(L, 1); }
    else if (!L.armed || L.style === "bulk") yield* tailSwing(L);
    else {
      kick(L, dot(sideOf(L), toward(L, W)) > 0 ? 1 : -1, 1.05);
      while (t - t0 < 0.7) { const to = toward(L, W); if (dot(forwardOf(L), to) > 0.8 * Math.hypot(...to)) break; face(L, to, 3, 1.1); throttle(L, cruiseOf(L.len) * 0.8); L.jawTo = 0.9; tail(cruiseOf(W.len) * 1.1); W.jawTo = 0.5; yield; }
      const t1 = t; let g = toBody(noseOf(L), W);
      while (t - t1 < 0.6 && g.gap > L.len * 0.035) { const f = forwardOf(W); drive(L, [W.p[0] + f[0] * W.len * 0.22, W.p[1], W.p[2] + f[2] * W.len * 0.22], chargeOf(L.len) * 0.95, 2.4, 1.2); L.jawTo = 1; L.thrash = 0.4; face(W, toward(W, L), 0.9); throttle(W, cruiseOf(W.len) * 0.8); W.jawTo = 0.7; g = toBody(noseOf(L), W); yield; }
      if (g.gap < L.len * 0.22) { const f = forwardOf(L); strike(L, g.at, f, L.u + 0.45 * chargeOf(L.len), 0.8); hit(L.style === "bill" ? "slash" : "bite", L, noseOf(L), f, 0.8, true); }
    }
    // 움찔 — 물려던 쪽이 고개를 젖히고 머리를 턴다. 그 틈에 달아난다
    const t2 = t, away = rnd() < 0.5 ? 1 : -1; W.cr += away * 6; W.q += 0.9; for (let i = 0; i < 3; i += 2) W.k[i] -= forwardOf(W)[i] * cruiseOf(W.len) * 0.9; L.thrash = 0; L.jawTo = 0.2;
    kick(L, -away, 0.9);
    while (t - t2 < 0.42) { const s = t - t2, to = toward(W, L), n = Math.hypot(...to) || 1; W.curlTo = 0.55 * away * Math.sin(s * TAU * shakeOf(W.len) * 1.2); W.jawTo = 0.75 - s; throttle(W, cruiseOf(W.len) * 0.1); drive(L, [L.p[0] + to[0] / n * L.len, L.p[1], L.p[2] + to[2] / n * L.len], dash, 2.4); yield; }
    rest(W); L.jawTo = 0;
  }
  /** 따라잡아 문다 — 돌 수 있는 만큼만 빠르게 몰아(너무 빠르면 작은 먹이를 지나쳐 빙빙 돈다) 입을 몸에 갖다 댄다. 끝내 못 잡으면 false */
  /** 다 지친 먹이를 끝내 문다 — 큰 몸은 그 자리에서 맴돌기만 하고 못 물었다(도는 반지름이 먹이보다 컸다). 속도를 죽이고 고개를 돌리며 머리째 덮친다.
   *  먹이는 거의 멈췄고, 입 앞에선 벌린 입으로 드는 물살에 끌린다 — 그래서 반드시 닿는다 */
  const lunge = (n: V, e: number): void => {
    const to: V = [L.p[0] - n[0], L.p[1] - n[1], L.p[2] - n[2]], far = Math.hypot(...to) || 1, look = forwardOf(W), line = dot(look, to) / far, v = Math.min(far * 5, cruiseOf(W.len) * 1.6) * e, m = Math.min(1, h * 8);
    face(W, [L.p[0] - W.p[0], L.p[1] - W.p[1], L.p[2] - W.p[2]], 2.6); W.u += (cruiseOf(W.len) * 0.5 * Math.max(0, line) - W.u) * Math.min(1, h * 4);
    const pull = far < W.len * 0.3 ? Math.min(far * 3, cruiseOf(L.len) * 1.5) * e : 0;
    for (let i = 0; i < 3; i++) { W.k[i] += (to[i] / far * v - look[i] * W.u * 0.5 - W.k[i]) * m; L.k[i] += (-to[i] / far * pull - L.k[i]) * m; }
    L.u *= 1 - Math.min(1, h * 5); L.curlTo = 0.4 * Math.sin(t * 13); L.thrash = 0.3; W.jawTo = clamp(1.4 - far / (W.len * 0.4), 0.2, 1); W.thrash = 0.3;
  };
  function* catchIt(s: number, below: number): Generator<void, boolean> {
    const t0 = t, near = Math.max(W.len * 0.035, 0.05), top = chargeOf(W.len), nimble = turnOf(W.len) * 2;
    while (t - t0 < 2.4) {
      const f = forwardOf(L), n = noseOf(W), g = toBody(n, L), look = forwardOf(W), lead = clamp(g.gap / top, 0, 0.35) * 0.6, aim: V = [0, 0, 0], c = closest(W, L);
      if (g.gap < near || (c.d < (W.rad + L.rad) * 1.04 && c.sa > W.len * 0.12 && g.gap < W.len * 0.16)) return true; // 굵은 머리는 몸끼리 먼저 닿는다
      if (spent && t - t0 > 0.5 && L.len < W.len * 0.7) { lunge(n, clamp((t - t0 - 0.5) / 0.6, 0, 1)); yield; continue; }
      for (let i = 0; i < 3; i++) aim[i] = L.p[i] + f[i] * (s * L.len + L.u * lead) + L.k[i] * lead; aim[1] -= below * L.rad * 1.2 * clamp(g.gap / (W.len * 0.4), 0, 1);
      const to: V = [aim[0] - n[0], aim[1] - n[1], aim[2] - n[2]], far = Math.hypot(...to) || 1, line = dot(look, to) / far, bent = Math.sqrt(Math.max(0, 1 - line * line));
      const v = line < 0 ? cruiseOf(W.len) * 0.5 : Math.min(top, Math.max(L.u, 0) + cruiseOf(W.len) + far * 3, nimble * (far + W.len * 0.25) / (2 * bent + 0.05));
      drive(W, aim, v, 2.1, 1.25); if (g.gap < W.len * 0.3) { const e = Math.min(1, h * 7); for (let i = 0; i < 3; i++) W.k[i] += (to[i] - look[i] * line * far) / far * cruiseOf(W.len) * e; }
      W.jawTo = clamp(1.4 - g.gap / (W.len * 0.4), 0.15, 1); W.thrash = 0.35; watch(L, W); if (t - t0 > 1) L.u *= 1 - 3 * h; yield;
    }
    return toBody(noseOf(W), L).gap < W.len * 0.16 + 0.12;
  }
  /** 물렸다가 뜯고 빠져나온다 */
  function* tearLoose(dur: number): Generator<void> {
    phase = "grab"; if (W.style === "arm") { yield* wrap(W, dur + 0.2); } else {
      if (!(yield* catchIt(-0.12 + rnd() * 0.25, W.style === "whale" || W.style === "shark" ? 0.4 : 0))) return;
      const f = forwardOf(W); strike(W, toBody(noseOf(W), L).at, f, W.u + 0.2 * chargeOf(W.len), 0.35); hit("bite", W, noseOf(W), f, 0.9, true); yield* shake(W, dur, W.style === "eel" || W.style === "croc" ? (rnd() < 0.5 ? 1 : -1) : 0);
    }
    kick(L, rnd() < 0.5 ? 1 : -1, 1.1); const f = forwardOf(W); for (let i = 0; i < 3; i++) L.k[i] += f[i] * dash * 0.25; W.cr += (rnd() - 0.5) * 6;
  }
  /** 마지막 — 다친 몸으로 달아나는 것을 끝내 붙잡는다. 이빨 · 팔이 있으면 문 채로 끝나고(true), 없으면 들이받아 쓰러뜨린다 */
  function* finish(): Generator<void, boolean> {
    phase = "finish"; spent = true; const st = W.style, spin = st === "eel" || st === "croc" ? 1 : 0; let on = false;
    if (st === "arm") on = yield* wrap(W, 1.5, 1, true);
    else if (st === "claw") yield* paws(W, 2);
    else if (st === "bulk" || !W.armed) { if (!(yield* tailSwing(W))) { yield* charge(W, 0.1, 0.02, false); const f = forwardOf(W), n = noseOf(W); strike(W, n, f, chargeOf(W.len), 1.2); hit("ram", W, n, f, 1.2, true); } }
    else {
      if (st === "bear") yield* paws(W, 1);
      else if (st === "whale" && grit > 0.3) { // 아래에서 솟구쳐 배를 들이받아 띄운다 — 범고래가 상어를 기절시키는 법. 그리고 떠오르는 몸을 문다
        const t0 = t, d = toward(L, W), n0 = Math.hypot(d[0], d[2]) || 1; press = true;
        while (t - t0 < 0.5) { drive(W, [L.p[0] + d[0] / n0 * W.len * 0.6, L.p[1] - W.len * 0.7, L.p[2] + d[2] / n0 * W.len * 0.6], cruiseOf(W.len) * 2.2, 1.8); watch(L, W); yield; }
        if (yield* charge(W, 0.06, 0.015, false, 1)) { const f = forwardOf(W), n = noseOf(W), up: V = [f[0], Math.max(0.55, f[1]), f[2]]; strike(W, toBody(n, L).at, up, chargeOf(W.len), 1); hit("ram", W, n, up, 1.4, true); }
        const t1 = t; while (t - t1 < 0.45) { L.thrash = 0.3; L.curlTo = 0.5 * Math.sin((t - t1) * 12); throttle(L, 0); drive(W, [L.p[0], L.p[1] - W.len * 0.1, L.p[2]], cruiseOf(W.len), 1.6); W.jawTo = 0.4; yield; }
      }
      if (yield* catchIt(grit > 0.3 ? 0.18 : 0, st === "shark" ? 0.7 : 0)) {
        const f = forwardOf(W), n = noseOf(W); strike(W, toBody(n, L).at, f, W.u + 0.3 * chargeOf(W.len), 0.5); hit("bite", W, n, f, 1.2, true); yield* shake(W, grit > 0.3 ? 1.7 : 1.05, spin, 1, true); on = true;
      }
    }
    return on;
  }
  /** 입에 물린 채 힘이 빠진다 — 문 쪽은 천천히 나아가며 고쳐 문다 */
  function* slack(): Generator<void> {
    phase = "fall"; const t0 = t, dir = forwardOf(W); while (t - t0 < 0.5) { const s = (t - t0) / 0.5; L.limp = Math.max(L.limp, s); L.curlTo = 0.3; L.jawTo = 0.3; L.thrash = 0; L.rollTo = L.roll; throttle(L, 0); face(W, [dir[0], dir[1] * 0.4, dir[2]], 0.5); throttle(W, cruiseOf(W.len) * 0.45); W.thrash = 0; W.curlTo = 0; W.jawTo = 0.3; yield; } L.limp = 1;
  }
  /** 축 늘어져 뒤집힌다 — 이긴 쪽은 한 바퀴 돌아 다시 본다 */
  function* fall(): Generator<void> {
    phase = "fall"; bond = null; const t0 = t, turn = L.roll >= 0 ? 1 : -1, side = rnd() < 0.5 ? 1 : -1; let next = 0.1; rest(L); const away = W.yaw + side * 1.4;
    while (t - t0 < 1.25) {
      const s = t - t0; L.limp = Math.max(L.limp, Math.min(1, s / 0.55)); L.rollTo = turn * Math.PI * Math.min(1, s / 0.9); L.curlTo = 0.35 * turn; L.jawTo = 0.3; L.q += (-L.pitch * 1.2 - L.q) * Math.min(1, h * 3); L.w *= 1 - 1.5 * h; L.k[1] -= 0.35 * h * L.len ** 0.5; throttle(L, 0);
      if (s < 0.6 && !crawls(W)) drive(W, [W.p[0] + Math.cos(away) * W.len, W.p[1], W.p[2] + Math.sin(away) * W.len], cruiseOf(W.len) * 1.3, 1.3); else { face(W, toward(W, L), 1.4); throttle(W, cruiseOf(W.len) * 0.3); } W.jawTo = 0;
      if (s > next) { next += 0.22; hit("trail", W, L.p, [0, 0, 0], 0.4, true); } yield;
    }
  }
  function* script(): Generator<void> {
    yield* near(); yield* display(); yield* circle();
    const second = foeOf(first), even = 1 - Math.abs(clamp(o.odds, 0, 1) - 0.5) * 2, meek = !L.armed && L.style === "bulk";
    // 주고받기 — 팽팽하면 넷, 기울면 셋(뒤에 쫓고 쫓기는 대목이 길어 그만큼 줄였다). 첫 합은 비키지 못한다(첫 충돌이 늦으면 서로 빙빙 돌기만 하는 것으로 보였다). 진 쪽도 한 번은 제대로 때린다(순한 몸은 달아나기만 한다)
    const order = even > 0.45 ? [first, second, W, L] : [first, second, W]; let misses = 0, beat = 0;
    for (const by of order) {
      if (t > HURRY) break; if (meek && by === L) { yield* pass(L, 0.8); continue; }
      const list = movesOf(by), dodge = beat++ > 0 && misses < 1 && foeOf(by).style !== "bulk" && rnd() < (by === W ? 0.16 : 0.4); if (dodge) misses++;
      yield* attack(by, list[Math.floor(rnd() * list.length) % list.length], dodge); rest(A); rest(B);
    }
    if (t < HURRY && !meek) {
      if (upright(A) && upright(B)) yield* chests(3);
      else if (A.style === "fish" && B.style === "fish" && Math.max(A.len, B.len) < 1.7 * Math.min(A.len, B.len)) yield* jawLock(1.5);
      else if (W.armed && movesOf(W).includes("bite")) { phase = "clinch"; if (yield* charge(W, 0.2, 0.035, false)) { hit("bite", W, noseOf(W), forwardOf(W), 0.9, true); yield* shake(W, 1.15, W.style === "eel" || W.style === "croc" ? 1 : 0); } }
    }
    rest(A); rest(B); L.hurt = Math.max(L.hurt, 0.6);
    const run = W.armed ? 1 : 0.7; kick(L, rnd() < 0.5 ? 1 : -1); yield* pursue((1.7 + rnd() * 0.5) * run, W.armed ? (grit > 0.3 ? 1 : 2) : 0);
    if (W.armed && grit > 0.22) { yield* turnOn(); if (t < LATE) { yield* pursue(0.8 + rnd() * 0.3, 0); } }
    if (W.armed && W.style !== "claw" && grit > 0.3 && t < LATE) { yield* tearLoose(0.95 + rnd() * 0.3); yield* pursue(0.95 + rnd() * 0.35, 1); }
    yield* close();
  }
  /** 끝맺음 — 문 채로 끝나면 그대로 힘이 빠지고, 아니면 떨어져 나가 축 늘어진다 */
  function* close(): Generator<void> { held = yield* finish(); if (held && bond) yield* slack(); else { held = false; yield* fall(); } }
  /** 보통 사냥 — 첫 덮침이 닿은 순간부터. 방식마다 다르다: 쫓는 사냥꾼은 놓치고 또 쫓고, 숨어 덮치는 사냥꾼은 한 번 물었다 놓치고 되덮치고, 삼키는 사냥꾼은 헛입질 끝에 삼킨다 */
  function* chaseDown(style: HuntStyle): Generator<void> {
    W.u = chargeOf(W.len) * (style === "gulp" ? 0.4 : 0.6); L.u = cruiseOf(L.len); // 달려들던 기세 그대로 이어진다
    const side = () => (rnd() < 0.5 ? 1 : -1), spin = W.style === "eel" || W.style === "croc" ? side() : 0, brisk = 0.65 + 0.35 * clamp((grit - 0.2) / 0.2, 0, 1); // 한참 작은 먹이는 짧고 빠르게
    const nip = function* (dur: number): Generator<void> { phase = "grab"; const f = forwardOf(W); hit("bite", W, noseOf(W), f, 0.7, true); yield* shake(W, dur, spin); kick(L, side(), 1.1); };
    if (style === "gulp") { kick(L, side(), 1.1); yield* pursue((1.7 + rnd() * 0.5) * brisk, grit < 0.3 ? 1 : 2); if (grit > 0.3) { yield* turnOn(); yield* pursue(0.8, 1); } phase = "finish"; spent = true; if (yield* catchIt(0.3, 0)) { const n = noseOf(W), g = toBody(n, L); bond = { by: W, s: g.s, side: 0, up: 0, from: t }; const t0 = t; phase = "fall"; while (t - t0 < 0.22) { W.jawTo = 1; throttle(W, cruiseOf(W.len) * 0.8); L.thrash = 1; L.curlTo = 0.8 * Math.sin((t - t0) * 30); yield; } held = true; } else yield* close(); return; }
    if (style === "wrap") { yield* wrap(W, 0.85); kick(L, side(), 1.2); yield* pursue(1.3 + rnd() * 0.4, 1); yield* close(); return; }
    if (style === "ambush" || style === "strike") { yield* nip(grit > 0.3 ? 0.8 : 0.5); yield* pursue(1.05 + rnd() * 0.35, 1); if (grit > 0.45) yield* turnOn(); yield* close(); return; }
    if (grit < 0.3 || rnd() < 0.55) { kick(L, side(), 1.15); yield* pursue((1.9 + rnd() * 0.6) * brisk, 2); } else { yield* nip(0.55); yield* pursue(1.5 + rnd() * 0.4, 1); }
    if (grit > 0.3) { yield* turnOn(); yield* pursue(0.8 + rnd() * 0.3, 0); }
    if (grit > 0.3) yield* tearLoose(0.9); yield* pursue((0.85 + rnd() * 0.35) * brisk, 1); yield* close();
  }
  const run = o.hunt ? chaseDown(o.hunt) : script(), cap = (o.hunt ? TUSSLE_LONGEST : FIGHT_LONGEST) - 0.5; let over = false;
  return {
    bodies, get t() { return t; }, get phase() { return phase; }, get done() { return over; }, get held() { return held; },
    step(dt) {
      if (over || !(dt > 0)) return; const n = Math.max(1, Math.ceil(Math.min(dt, 0.25) * 120)); h = Math.min(dt, 0.25) / n;
      for (let i = 0; i < n && !over; i++) { t += h; if (run.next().done || t >= cap) { over = true; phase = "done"; if (held && !bond) held = false; L.limp = 1; } settle(); if (over) bond = null; }
    },
    take() { const r = hits; hits = []; return r; },
  };
}

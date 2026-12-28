/** 범고래 뛰어오르기(2026-11-15) [사용자: "범고래는 클릭하면 상호작용으로 수조 위를 박차고 올라가서 쩜프하고 다시 들어오는 액션 … 돌고래 쇼 처럼 수조를 나갈때와 들어갈때 물 효과도"]
 *  누르면 깊이 잠수했다가 꼬리를 세게 쳐서 솟구쳐 수면을 박차고 나가 포물선을 그리고 다시 들어온 뒤 원래 길로 돌아온다. 화면 전용 — 저장 · 길 함수는 그대로다.
 *  순수 · three 없음. 시작 자리 · 수면 높이 · 수조 폭만으로 길을 정하고, 시각(초)으로 자리 · 속도를 낸다(같은 입력 = 같은 길).
 *  단계: 잠수(dive) → 솟구침(rise, 등가속 — 수면에서 날아오를 속도에 닿는다) → 공중(air, 포물선) → 다시 들어가 느려짐(sink) → 원래 길로(back) */

export const BREACH_FAMILIES: ReadonlySet<string> = new Set(["orca"]);
export const canBreach = (family: string) => BREACH_FAMILIES.has(family);

export type BreachPlan = {
  /** 전체 길이(초) — 끝나면 원래 길 그대로 */
  total: number;
  /** 수면을 박차고 나가는 때 · 다시 들어오는 때(초) — 물보라를 터뜨린다 */
  exitT: number;
  enterT: number;
  /** 나가는 자리 · 들어오는 자리(가로) — 물보라 자리 */
  exitX: number;
  enterX: number;
  z: number;
  surface: number;
  /** 가장 높이 닿는 몸 가운데 높이 */
  peak: number;
  /** 가로로 가는 쪽(±1) */
  dir: number;
  /** 단계 끝 시각 */
  t: { dive: number; rise: number; air: number; sink: number };
  x0: number; y0: number; z0: number;
  diveY: number; diveX: number;
  vx: number; vUp: number; g: number;
  sinkY: number;
};

export type BreachState = {
  x: number; y: number; z: number;
  /** 몸이 가는 쪽(길이 1) */
  hx: number; hy: number; hz: number;
  /** 원래 길과 섞는 몫(1 = 이 길 그대로, 0 = 원래 길) */
  w: number;
  /** 공중에 있는가 — 꼬리를 멈추고 몸을 비튼다 */
  air: boolean;
  /** 꼬리 박자 배수 */
  beat: number;
  /** 공중 몸 비틀기(rad) */
  roll: number;
  phase: "dive" | "rise" | "air" | "sink" | "back" | "done";
};

const DIVE_S = 0.9, BACK_S = 1.4;

/** start — 지금 자리, surface — 수면의 월드 높이, floor — 그 자리 바닥, halfW — 몸 가운데가 갈 수 있는 가로 끝(±), L — 몸길이 */
export function planBreach(start: { x: number; y: number; z: number; hx: number }, surface: number, floor: number, halfW: number, L: number, zFront: number): BreachPlan {
  const len = Math.max(.3, L);
  // 공중 시간 · 높이 — 몸이 통째로 수면 위로(가운데가 수면 위 몸길이 0.85배)
  const air = 1.3, H = .9 * len;
  const vUp = 4 * H / air, g = 8 * H / (air * air);
  // 솟구칠 깊이 — 수면 아래 몸길이 2배(바닥 위에 머문다)
  const diveY = Math.max(floor + len * .45, Math.min(start.y - len * .3, surface - 2.1 * len));
  const riseD = Math.max(.4, surface - diveY);
  const rise = Math.min(1.8, Math.max(.6, 2 * riseD / vUp));
  const sink = rise * .8;
  // 가로 — 넓은 쪽으로. 솟구침 + 공중 + 가라앉음 동안 같은 빠르기
  const room = (d: number) => d > 0 ? halfW - start.x : start.x + halfW;
  let dir = start.hx >= 0 ? 1 : -1;
  if (room(dir) < room(-dir) * .6) dir = -dir;
  // 공중에서 몸길이 2배를 날아간다(약 60° 로 솟는다). 수조가 좁으면 줄인다
  const want = 2 * len / air, flight = rise + air + sink * .7;
  const vx = Math.min(want, Math.max(0, 2 * halfW - .3 * len) / flight);
  // 잠수하며 솟구칠 자리로 — 날아갈 길이 수조 안에 들어오게(넓은 쪽으로)
  const diveX = clampN(start.x - dir * .4 * len, dir > 0 ? -halfW : -halfW + vx * flight, dir > 0 ? halfW - vx * flight : halfW);
  // 앞쪽으로 — 뒤쪽 위의 조명 덮개를 피하고 카메라에 잘 보이게
  const z = Math.max(start.z, Math.min(zFront, .9));
  // 솟구칠 자리가 멀면 잠수를 길게(몸길이 2.5배/초)
  const t1 = Math.min(2.4, DIVE_S + Math.abs(diveX - start.x) / (2.5 * len)), t2 = t1 + rise, t3 = t2 + air, t4 = t3 + sink;
  const exitX = diveX + dir * vx * rise, enterX = exitX + dir * vx * air;
  return {
    total: t4 + BACK_S, exitT: t2, enterT: t3, exitX, enterX, z, surface, peak: surface + H, dir,
    t: { dive: t1, rise: t2, air: t3, sink: t4 }, x0: start.x, y0: start.y, z0: start.z, diveY, diveX, vx, vUp, g,
    sinkY: Math.max(floor + len * .45, surface - .5 * vUp * sink),
  };
}

const clampN = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
const ease = (x: number) => { const v = clampN(x, 0, 1); return v * v * (3 - 2 * v); };

/** 뛰어오르기 t 초의 자리 · 방향 */
export function breachAt(p: BreachPlan, t: number): BreachState {
  const { dive, rise, air, sink } = p.t, d = p.dir;
  const norm = (vx: number, vy: number, vz: number) => { const l = Math.hypot(vx, vy, vz) || 1; return [vx / l, vy / l, vz / l] as const; };
  if (!(t >= 0) || t >= p.total) return { x: p.x0, y: p.y0, z: p.z0, hx: d, hy: 0, hz: 0, w: 0, air: false, beat: 1, roll: 0, phase: "done" };
  if (t < dive) {
    // 잠수 — 시작 자리에서 솟구칠 자리로, 머리를 숙이고
    const k = ease(t / dive), x = p.x0 + (p.diveX - p.x0) * k, y = p.y0 + (p.diveY - p.y0) * k, z = p.z0 + (p.z - p.z0) * k;
    const s = t / dive, [hx, hy, hz] = norm(d * (1 - .6 * s) + 1e-3, -.9 * Math.sin(Math.PI * Math.min(1, s * 1.2)) + 1.4 * s * s, (p.z - p.z0) * .2);
    return { x, y, z, hx, hy, hz, w: Math.min(1, t / .25), air: false, beat: 1.6, roll: 0, phase: "dive" };
  }
  if (t < rise) {
    // 솟구침 — 등가속으로 수면에서 vUp 에 닿는다
    const T = rise - dive, s = t - dive, vy = 2 * (p.surface - p.diveY) / T * (s / T);
    const y = p.diveY + (p.surface - p.diveY) * (s / T) ** 2;
    const x = p.diveX + d * p.vx * s, [hx, hy, hz] = norm(d * p.vx, Math.max(vy, .25 * p.vUp), 0);
    return { x, y, z: p.z, hx, hy, hz, w: 1, air: false, beat: 2.6, roll: 0, phase: "rise" };
  }
  if (t < air) {
    // 공중 — 포물선, 꼬리는 멈추고 몸을 비틀었다 돌아온다
    const s = t - rise, A = air - rise, vy = p.vUp - p.g * s, y = p.surface + p.vUp * s - .5 * p.g * s * s;
    const x = p.exitX + d * p.vx * s, [hx, hy, hz] = norm(d * p.vx, vy, 0);
    return { x, y, z: p.z, hx, hy, hz, w: 1, air: true, beat: 0, roll: d * 1.1 * Math.sin(Math.PI * s / A), phase: "air" };
  }
  if (t < sink) {
    // 다시 들어와 물의 저항으로 느려진다 — 들어온 속도에서 0 으로
    const T = sink - air, s = t - air, k = s / T, vy0 = -p.vUp, vy = vy0 * (1 - k);
    const y = p.surface + vy0 * (s - s * s / (2 * T)), yy = Math.max(p.sinkY, y);
    const x = p.enterX + d * p.vx * (s - s * s / (2 * T) * .6), [hx, hy, hz] = norm(d * p.vx * (1 - .6 * k) + d * .3, vy * .8, 0);
    return { x, y: yy, z: p.z, hx, hy, hz, w: 1, air: false, beat: 1.4, roll: 0, phase: "sink" };
  }
  // 원래 길로 — 섞는 몫이 1 → 0
  const T = sink - air, endX = p.enterX + d * p.vx * (T - T / 2 * .6);
  const k = (t - sink) / (p.total - sink);
  return { x: endX, y: p.sinkY, z: p.z, hx: d, hy: .15, hz: 0, w: 1 - ease(k), air: false, beat: 1.3, roll: 0, phase: "back" };
}

/* ── 포유류 재주(2026-11-15 · 2026-12-11 개체별 생태 세분화) ──
 *  · breach(범고래 · 혹등 · 밍크 · 브라이드고래) — 깊이 잠수 후 힘차게 솟구쳐 공중 포물선
 *  · spin(큰돌고래 · 점박이돌고래) — 날렵하게 솟구쳐 공중에서 2바퀴 시원하게 회전하는 돌고래 스핀 점프
 *  · fluke(흰수염고래 · 향유고래 · 귀신고래) — 수면으로 묵직하게 떠올라 숨을 고른 뒤 머리를 숙이고 거대한 꼬리를 높이 들며 잠수
 *  · hop(물개 · 큰바다사자 · 독도 강치 · 갈라파고스 바다사자/물개 · 펭귄) — 수면 위로 1~3번 연달아 뛰기(포퍼싱)
 *  · loop(벨루가, 2026-12-13) — 물 밖으로 나가지 않고 물속에서 세로로 크게 한 바퀴(공중제비). 거품이 원을 그린다
 *  · spyhop(점박이물범 · 바다코끼리 · 들쇠고래 · 북극곰) — 수면 아래에서 몸을 세워 머리만 물 밖으로 내밀고 두리번거리기
 *  · float(해달) — 수면에 배를 위로 하고 누워 가슴 위에서 조개를 톡톡 깨기
 *  · twirl(수달) — 물속에서 두 바퀴 빙글 돌며 쏜살같이 앞으로(거품 줄)
 *  · roll(매너티) — 물속에서 느긋하게 배를 보이며 한 바퀴 둥글게 뒤집어 구르기
 *  모두 같은 틀(TrickPlan)이다: 시각 → 자리 · 몸 방향 · 원래 길과 섞는 몫, 그리고 물보라를 터뜨릴 때 목록. 순수 · 같은 입력 = 같은 길. */
export type TrickKind = "breach" | "spin" | "fluke" | "hop" | "spyhop" | "float" | "twirl" | "roll" | "loop";
const TRICK_OF: Record<string, TrickKind> = {
  orca: "breach", bottlenose_dolphin: "spin", manatee: "roll", dugong: "roll", polar_bear: "spyhop",
  humpback_whale: "breach", minke_whale: "breach", blue_whale: "fluke", gray_whale: "fluke", sperm_whale: "fluke",
  fur_seal: "hop", emperor_penguin: "hop", gentoo_penguin: "hop", chinstrap_penguin: "hop", adelie_penguin: "hop",
  walrus: "spyhop", beluga: "loop", kappa: "twirl", yujin: "twirl",
  steller_sea_lion: "hop", japanese_sea_lion: "hop", spotted_seal: "spyhop", sea_otter: "float", otter: "twirl",
  // 갈라파고스 대형종 · 포유류 · 가오리 · 새치류(2026-12-03)
  galapagos_fur_seal: "hop", galapagos_sea_lion: "hop", galapagos_penguin: "hop",
  spotted_dolphin: "spin", pilot_whale: "spyhop", brydes_whale: "breach",
  mobula_ray: "breach", spotted_eagle_ray: "hop", sailfish: "breach", blue_marlin: "breach",
  // 뛰어오르는 물고기(2026-12-28 — 높은 등급엔 꼭 기믹이 있게, gimmicks.ts 의 OWN). 백상아리는 실제로 머리를 내밀고 둘러본다
  marlin: "breach", great_white: "spyhop", arowana: "breach", unmu_trout: "breach", lenok: "breach", arapaima: "breach", dolphinfish: "breach", giant_trevally: "breach",
  sturgeon: "breach", yellowfin_tuna: "breach", salmon: "breach", masu_salmon: "breach", japanese_flyingfish: "hop",
};
export const trickOf = (family: string): TrickKind | null => TRICK_OF[family] ?? null;
/** 포유류 가족 동시 재주 간격(초) · 최대 동참 수(2026-12-11) — 돌고래는 거의 동시 군무, 큰 고래는 묵직한 시간차, 기각류·해달·수달은 연쇄 반응 */
export function familyEcho(family: string): { delay: number; max: number } {
  if (/dolphin$/.test(family)) return { delay: 0.2, max: 4 };
  if (family === "orca") return { delay: 0.28, max: 3 };
  if (family === "beluga") return { delay: 1.3, max: 2 }; // 한 원을 셋이 쫓아 돈다 — 거의 같이 돌면 흰 몸이 한 덩어리로 겹쳐 보였다
  if (family === "sea_otter" || family === "otter") return { delay: 0.22, max: 3 };
  if (/seal$|sea_lion$/.test(family) && family !== "spotted_seal") return { delay: 0.25, max: 3 };
  if (family === "blue_whale" || family === "sperm_whale" || family === "humpback_whale" || family === "gray_whale" || family === "brydes_whale") return { delay: 0.65, max: 2 };
  if (family === "minke_whale" || family === "manatee" || family === "dugong") return { delay: 0.55, max: 2 };
  if (family === "polar_bear") return { delay: 0.5, max: 2 };
  return { delay: 0.42, max: 3 };
}
export type TrickSplash = { t: number; x: number; z: number; enter: boolean; scale: number; amount: number };
export type TrickState = Omit<BreachState, "phase"> & { phase: string; trail: boolean; /** 허리를 등 쪽으로 젖힌 정도(0~1) — 원을 따라 몸이 휜다 */ arch?: number };
export type TrickPlan = { kind: TrickKind; total: number; surface: number; peak: number; splashes: TrickSplash[]; at: (t: number) => TrickState };

const BACK = 1.4;
const unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] as const; };
const finished = (x: number, y: number, z: number, d: number): TrickState => ({ x, y, z, hx: d, hy: 0, hz: 0, w: 0, air: false, beat: 1, roll: 0, phase: "done", trail: false });

/** 재주 빠르기(2026-11-18 · 2026-12-11 개체별 생태 속도) — 시간을 늘인다(1 = 가장 날렵).
 *  범고래 · 돌고래는 날렵하게(1.0~1.05), 기각류 · 수달 · 해달은 1.6, 매너티 · 바다코끼리 · 초대형 고래는 체급에 맞게 묵직하게 */
const TRICK_SLOW: Readonly<Record<string, number>> = {
  orca: 1,
  bottlenose_dolphin: 1.05,
  spotted_dolphin: 1.05,
  minke_whale: 1.45,
  beluga: 1.35,
  brydes_whale: 1.65,
  humpback_whale: 1.75,
  polar_bear: 1.75,
  gray_whale: 1.85,
  sperm_whale: 1.95,
  walrus: 2.0,
  blue_whale: 2.1,
  manatee: 2.2,
  dugong: 2,
};
export const trickSlow = (family: string) => TRICK_SLOW[family] ?? (/whale$/.test(family) ? 1.7 : 1.6);
export function planTrick(kind: TrickKind, start: { x: number; y: number; z: number; hx: number; /** 가족이 같이 돌 때 앞뒤로 나눠 설 깊이(loop) */ lane?: number }, surface: number, floor: number, halfW: number, L: number, zFront: number, slow = 1): TrickPlan {
  const p = planTrickRaw(kind, start, surface, floor, halfW, L, zFront), raw = p.at, k = Math.max(1, slow);
  return { ...p, total: p.total * k, splashes: p.splashes.map((s) => ({ ...s, t: s.t * k })), at: (t) => { const s = raw(t / k); s.x = clampN(s.x, -halfW, halfW); return s; } };
}
function planTrickRaw(kind: TrickKind, start: { x: number; y: number; z: number; hx: number; lane?: number }, surface: number, floor: number, halfW: number, L: number, zFront: number): TrickPlan {
  const len = Math.max(.3, L), lo = floor + len * .45;
  if (kind === "breach" || kind === "spin") {
    const p = planBreach(start, surface, floor, halfW, L, zFront);
    const isSpin = kind === "spin";
    return {
      kind, total: p.total, surface, peak: p.peak,
      splashes: [{ t: p.exitT, x: p.exitX, z: p.z, enter: false, scale: isSpin ? .85 : 1, amount: isSpin ? .85 : 1 }, { t: p.enterT, x: p.enterX, z: p.z, enter: true, scale: isSpin ? .85 : 1, amount: isSpin ? .85 : 1 }],
      at: (t) => {
        const b = breachAt(p, t);
        // 돌고래 스핀 점프 — 공중 포물선 동안 시원하게 2바퀴(4π) 회전
        if (isSpin && b.air) {
          const s = (t - p.t.rise) / Math.max(1e-3, p.t.air - p.t.rise);
          b.roll = p.dir * Math.PI * 4 * ease(s);
        }
        return { ...b, trail: b.phase === "rise" || b.phase === "sink" };
      },
    };
  }
  // 가로로 갈 쪽 — 넓은 쪽(가는 쪽이 좁으면 돌아선다)
  const room = (dd: number) => dd > 0 ? halfW - start.x : start.x + halfW;
  let d = start.hx >= 0 ? 1 : -1;
  if (room(d) < room(-d) * .6) d = -d;
  const z = start.lane !== undefined ? clampN(start.lane, -zFront, zFront) : Math.max(start.z, Math.min(zFront, .9));
  if (kind === "hop") {
    // 세 번 뛴다 — 한 번에 공중 .7초 · 높이 몸길이 .45, 사이 물속 .45초 · 깊이 .3
    // 2026-11-20 [사용자: "포유류 … 선택했을 때의 상호작용도"] — 예전엔 뛸 자리(세 번 뛸 만큼 넓은 쪽 끝)로 먼저 옮겨 가느라 수조 절반을 3초 안에 가로질렀다.
    //   이제 지금 자리에서 넓은 쪽으로 뛰고, 자리가 모자라면 덜 뛴다(1 ~ 3번). 수면까지 오르는 시간은 깊이만큼(몸길이 1.4배/초)
    const A = .7, U = .45, H = .45 * len, D = .3 * len, per = A + U, vx = 1.5 * len / per;
    const n = Math.max(1, Math.min(3, Math.floor(Math.max(0, room(d) - len * .5) / (vx * per))));
    const xa = clampN(start.x, -halfW, halfW);
    const T0 = Math.min(4, .9 + Math.abs(surface - start.y) / (1.4 * len)), Tend = T0 + n * per, total = Tend + BACK;
    const splashes: TrickSplash[] = [];
    for (let i = 0; i < n; i++) {
      const t = T0 + i * per;
      splashes.push({ t, x: xa + d * vx * i * per, z, enter: false, scale: .6, amount: .55 });
      splashes.push({ t: t + A, x: xa + d * vx * (i * per + A), z, enter: true, scale: .6, amount: .5 });
    }
    const endX = xa + d * vx * n * per, endY = surface - .25 * len;
    return {
      kind, total, surface, peak: surface + H, splashes, at: (t) => {
        if (!(t >= 0) || t >= total) return finished(start.x, start.y, start.z, d);
        if (t < T0) {
          // 수면 바로 아래로 다가가며 빨라진다(수면에서 첫 뜀으로 이어진다)
          const u = t / T0, k = ease(u), x = start.x + (xa - start.x) * k, y = start.y + (surface - start.y) * u * u, zz = start.z + (z - start.z) * k;
          const [hx, hy, hz] = unit(d * (.4 + u), Math.max(-.6, Math.min(.9, (surface - start.y) * u / len)), 0);
          return { x, y, z: zz, hx, hy, hz, w: Math.min(1, t / .25), air: false, beat: 1.8, roll: 0, phase: "dive", trail: u > .5 };
        }
        if (t < Tend) {
          const s = t - T0, i = Math.floor(s / per), r = s - i * per, x = xa + d * vx * s;
          if (r < A) { const q = r / A, y = surface + 4 * H * q * (1 - q), vy = 4 * H * (1 - 2 * q) / A, [hx, hy, hz] = unit(d * vx, vy, 0); return { x, y, z, hx, hy, hz, w: 1, air: true, beat: 0, roll: 0, phase: "air", trail: false }; }
          const q = (r - A) / U, y = surface - 4 * D * q * (1 - q), vy = -4 * D * (1 - 2 * q) / U, [hx, hy, hz] = unit(d * vx, vy, 0);
          return { x, y, z, hx, hy, hz, w: 1, air: false, beat: 2.4, roll: 0, phase: "rise", trail: true };
        }
        const k = (t - Tend) / BACK, y = surface + (endY - surface) * ease(Math.min(1, k * 2));
        return { x: endX + d * vx * .4 * ease(k), y, z, hx: d, hy: -.2 * (1 - k), hz: 0, w: 1 - ease(k), air: false, beat: 1.3, roll: 0, phase: "back", trail: k < .3 };
      },
    };
  }
  if (kind === "spyhop") {
    // 몸을 세워 머리를 물 밖으로 — 몸 가운데가 수면 위 몸길이 .12(머리 · 어깨가 나온다)
    const x = clampN(start.x + d * .4 * len, -halfW, halfW), under = Math.max(lo, surface - .7 * len), up = surface + .12 * len;
    const T0 = Math.min(4, 1.1 + Math.abs(under - start.y) / (1.4 * len)), T1 = T0 + .8, T2 = T1 + 2.2, T3 = T2 + .9, total = T3 + BACK;
    const upright = (k: number) => unit(d * (1 - .78 * k), .25 + .72 * k, 0);
    return {
      kind, total, surface, peak: up + .4 * len,
      splashes: [{ t: T0 + .55, x, z, enter: false, scale: .4, amount: .35 }, { t: T2 + .3, x, z, enter: true, scale: .4, amount: .35 }],
      at: (t) => {
        if (!(t >= 0) || t >= total) return finished(start.x, start.y, start.z, d);
        if (t < T0) { const k = ease(t / T0), [hx, hy, hz] = upright(k * .2); return { x: start.x + (x - start.x) * k, y: start.y + (under - start.y) * k, z: start.z + (z - start.z) * k, hx, hy, hz, w: Math.min(1, t / .25), air: false, beat: 1.4, roll: 0, phase: "dive", trail: false }; }
        if (t < T1) { const k = ease((t - T0) / (T1 - T0)), [hx, hy, hz] = upright(.2 + .8 * k); return { x, y: under + (up - under) * k, z, hx, hy, hz, w: 1, air: false, beat: 1.6, roll: 0, phase: "rise", trail: true }; }
        if (t < T2) {
          // 떠 있으며 두리번 — 머리를 좌우로(옆 z 로 조금) · 숨 쉬듯 오르내린다
          const s = t - T1, [hx, hy] = upright(1), look = Math.sin(s * 2.4) * .35, [ux, uy, uz] = unit(hx, hy, look);
          return { x, y: up + Math.sin(s * 5.2) * .035 * len, z, hx: ux, hy: uy, hz: uz, w: 1, air: true, beat: .3, roll: 0, phase: "air", trail: false };
        }
        if (t < T3) { const k = ease((t - T2) / (T3 - T2)), [hx, hy, hz] = upright(1 - k); return { x: x + d * .3 * len * k, y: up + (under - up) * k, z, hx, hy: hy - .5 * k, hz, w: 1, air: false, beat: 1.2, roll: 0, phase: "sink", trail: true }; }
        const k = (t - T3) / BACK;
        return { x: x + d * .3 * len, y: under, z, hx: d, hy: 0, hz: 0, w: 1 - ease(k), air: false, beat: 1.2, roll: 0, phase: "back", trail: false };
      },
    };
  }
  if (kind === "float") {
    // 수면에 누워(배를 위로) 가슴을 톡톡 — 몸 가운데가 수면 바로 아래, 천천히 떠 간다
    const x = clampN(start.x + d * .3 * len, -halfW + len, halfW - len), at0 = surface - .08 * len, under = Math.max(lo, surface - .9 * len);
    const T0 = Math.min(4, 1.3 + Math.abs(at0 - start.y) / (1.4 * len)), T1 = T0 + .6, T2 = T1 + 3.2, T3 = T2 + .6, T4 = T3 + .8, total = T4 + BACK, drift = .05 * len;
    const splashes: TrickSplash[] = [{ t: T0, x, z, enter: false, scale: .35, amount: .25 }];
    for (let i = 0; i < 5; i++) { const t = T1 + .3 + i * .55; splashes.push({ t, x: x + d * (.15 * len + drift * (t - T0)), z, enter: false, scale: .22, amount: .2 }); }
    const ex = x + d * drift * (T3 - T0);
    return {
      kind, total, surface, peak: surface + .3 * len, splashes, at: (t) => {
        if (!(t >= 0) || t >= total) return finished(start.x, start.y, start.z, d);
        if (t < T0) { const k = ease(t / T0), [hx, hy, hz] = unit(d, .5 * (1 - k), 0); return { x: start.x + (x - start.x) * k, y: start.y + (at0 - start.y) * k, z: start.z + (z - start.z) * k, hx, hy, hz, w: Math.min(1, t / .25), air: false, beat: 1.5, roll: 0, phase: "rise", trail: true }; }
        const dx = x + d * drift * (Math.min(t, T3) - T0);
        if (t < T1) { const k = ease((t - T0) / (T1 - T0)); return { x: dx, y: at0, z, hx: d, hy: 0, hz: 0, w: 1, air: false, beat: .4, roll: d * Math.PI * k, phase: "air", trail: false }; }
        if (t < T2) {
          // 톡톡 — 0.55초마다 가슴 쪽이 살짝 들렸다 내려온다
          const s = t - T1, tap = Math.max(0, Math.sin(s / .55 * Math.PI * 2)) ** 3;
          return { x: dx, y: at0 + tap * .03 * len, z, hx: d, hy: .12 * tap, hz: 0, w: 1, air: true, beat: 0, roll: d * Math.PI, phase: "air", trail: false };
        }
        if (t < T3) { const k = ease((t - T2) / (T3 - T2)); return { x: dx, y: at0, z, hx: d, hy: 0, hz: 0, w: 1, air: false, beat: .5, roll: d * Math.PI * (1 - k), phase: "air", trail: false }; }
        if (t < T4) { const k = ease((t - T3) / (T4 - T3)), [hx, hy, hz] = unit(d, -.6 * (1 - k * .5), 0); return { x: ex + d * .4 * len * k, y: at0 + (under - at0) * k, z, hx, hy, hz, w: 1, air: false, beat: 1.6, roll: 0, phase: "sink", trail: true }; }
        const k = (t - T4) / BACK;
        return { x: ex + d * .4 * len, y: under, z, hx: d, hy: 0, hz: 0, w: 1 - ease(k), air: false, beat: 1.3, roll: 0, phase: "back", trail: false };
      },
    };
  }
  if (kind === "fluke") {
    // 대형 고래 꼬리 들기 잠수(fluking, 2026-12-11) — 수면 위로 묵직하게 등을 내밀어 숨 고른 뒤, 머리를 깊게 숙이며 꼬리가 수면 위로 들렸다가 유유히 잠수
    const x1 = clampN(start.x + d * .65 * len, -halfW + .2 * len, halfW - .2 * len);
    const x2 = clampN(x1 + d * .9 * len, -halfW + .2 * len, halfW - .2 * len);
    const crest = surface - .08 * len, deepY = Math.max(lo, surface - 1.35 * len);
    const T0 = Math.min(3.5, 1.1 + Math.abs(crest - start.y) / (1.1 * len)), T1 = T0 + 1.0, T2 = T1 + 1.4, total = T2 + BACK;
    const splashes: TrickSplash[] = [
      { t: T0, x: x1, z, enter: false, scale: .75, amount: .65 },
      { t: T1 + .55, x: x1 + (x2 - x1) * .45, z, enter: true, scale: .9, amount: .8 },
    ];
    return {
      kind, total, surface, peak: surface + .35 * len, splashes,
      at: (t) => {
        if (!(t >= 0) || t >= total) return finished(start.x, start.y, start.z, d);
        if (t < T0) {
          const k = ease(t / T0), [hx, hy, hz] = unit(d * .85, .38 * (1 - k) + .12, 0);
          return { x: start.x + (x1 - start.x) * k, y: start.y + (crest - start.y) * k, z: start.z + (z - start.z) * k, hx, hy, hz, w: Math.min(1, t / .25), air: false, beat: 1.2, roll: 0, phase: "rise", trail: true };
        }
        if (t < T1) {
          // 수면에서 묵직하게 등을 굽히며 잠수 준비
          const u = (t - T0) / (T1 - T0), k = ease(u), x = x1 + (x2 - x1) * .35 * k;
          const y = crest + Math.sin(Math.PI * u) * .08 * len - .12 * len * k;
          const [hx, hy, hz] = unit(d * (1 - .45 * k), .18 * (1 - k) - .68 * k, 0);
          return { x, y, z, hx, hy, hz, w: 1, air: false, beat: .8, roll: 0, phase: "air", trail: false };
        }
        if (t < T2) {
          // 머리를 깊게 숙이고 꼬리가 수면 위로 들렸다가 깊게 잠수
          const u = (t - T1) / (T2 - T1), k = ease(u), x = x1 + (x2 - x1) * (.35 + .65 * k);
          const y = crest - .12 * len + (deepY - (crest - .12 * len)) * k;
          const [hx, hy, hz] = unit(d * (.55 + .45 * k), -.68 * (1 - k) - .15 * k, 0);
          return { x, y, z, hx, hy, hz, w: 1, air: false, beat: 1.3, roll: 0, phase: "sink", trail: true };
        }
        const k = (t - T2) / BACK;
        return { x: x2, y: deepY, z, hx: d, hy: 0, hz: 0, w: 1 - ease(k), air: false, beat: 1, roll: 0, phase: "back", trail: false };
      },
    };
  }
  if (kind === "loop") {
    // 벨루가 공중제비(2026-12-13 [사용자: "물속에서 한바퀴 도는 기믹을 추가해 밖으로 나오는게 아니고"]) — 앞으로 가다 머리를 들어 위로 · 거꾸로 · 아래로, 세로 원을 한 바퀴.
    //   원은 수면 아래 · 바닥 위에 들어가는 만큼만 크다(얕은 수조면 작게 돈다). 몸은 원을 따라 등 쪽으로 휘고, 꼬리가 거품으로 원을 그린다
    const top = surface - .38 * len, R = clampN((top - lo) / 2, .05 * len, .62 * len), cy = clampN(start.y + R, lo + R, Math.max(lo + R, top - R));
    const cx = clampN(start.x + d * .45 * len, -halfW + R, halfW - R), y0 = cy - R;
    const T0 = Math.min(4, .55 + Math.hypot(cx - start.x, y0 - start.y, z - start.z) / (1.15 * len)), T1 = T0 + 1.1 + 2.9 * R / len, total = T1 + BACK;
    return {
      kind, total, surface, peak: cy + R, splashes: [],
      at: (t) => {
        if (!(t >= 0) || t >= total) return finished(start.x, start.y, start.z, d);
        if (t < T0) {
          const u = t / T0, k = ease(u), [hx, hy, hz] = unit(d, clampN((y0 - start.y) / len, -.5, .5) * Math.sin(Math.PI * u), (z - start.z) / len * .4 * Math.sin(Math.PI * u));
          return { x: start.x + (cx - start.x) * k, y: start.y + (y0 - start.y) * k, z: start.z + (z - start.z) * k, hx, hy, hz, w: Math.min(1, t / .25), air: false, beat: 1.7, roll: 0, phase: "dive", trail: false, arch: .4 * ease((u - .6) / .4) };
        }
        if (t < T1) {
          const u = (t - T0) / (T1 - T0), a = Math.PI * 2 * (.45 * u + .55 * ease(u)), c = Math.cos(a), hx = d * (Math.abs(c) < 1e-3 ? 1e-3 * (c < 0 ? -1 : 1) : c);
          // 등이 원 안쪽 — 거꾸로 선 반 바퀴는 몸을 180° 돌려 잇는다(방향만 쓰면 엔진이 배를 늘 아래로 세워 꼭대기에서 홱 뒤집힌다)
          return { x: cx + d * R * Math.sin(a), y: cy - R * Math.cos(a), z, hx, hy: Math.sin(a), hz: 0, w: 1, air: false, beat: 2, roll: c < 0 ? Math.PI : 0, phase: "rise", trail: true, arch: .4 + .6 * Math.sin(Math.PI * Math.min(1, u * 1.02)) };
        }
        const k = (t - T1) / BACK;
        return { x: cx + d * .3 * len * ease(k), y: y0, z, hx: d, hy: 0, hz: 0, w: 1 - ease(k), air: false, beat: 1.3, roll: 0, phase: "back", trail: k < .25, arch: .4 * (1 - ease(k * 2)) };
      },
    };
  }
  if (kind === "roll") {
    // 매너티 느긋한 배 뒤집기 구르기(2026-12-11) — 물속에서 천천히 앞으로 미끄러지며 배를 보이고 한 바퀴(2π) 둥글게 돈다
    const T0 = .45, T1 = T0 + 2.4, total = T1 + BACK, x0 = start.x;
    const midY = clampN(start.y + .22 * len, lo, surface - .55 * len), xEnd = clampN(x0 + d * 1.1 * len, -halfW, halfW);
    return {
      kind, total, surface, peak: midY, splashes: [],
      at: (t) => {
        if (!(t >= 0) || t >= total) return finished(start.x, start.y, start.z, d);
        if (t < T0) return { x: x0, y: start.y, z: start.z, hx: d, hy: 0, hz: 0, w: Math.min(1, t / T0 * 1.5), air: false, beat: 1.1, roll: 0, phase: "dive", trail: false };
        if (t < T1) {
          const u = (t - T0) / (T1 - T0), k = ease(u), x = x0 + (xEnd - x0) * k, y = start.y + (midY - start.y) * Math.sin(Math.PI * u);
          const [hx, hy, hz] = unit(d, Math.cos(Math.PI * u) * .18, 0);
          return { x, y, z: start.z, hx, hy, hz, w: 1, air: false, beat: 1.2, roll: d * Math.PI * 2 * k, phase: "rise", trail: false };
        }
        const k = (t - T1) / BACK;
        return { x: xEnd, y: start.y, z: start.z, hx: d, hy: 0, hz: 0, w: 1 - ease(k), air: false, beat: 1, roll: 0, phase: "back", trail: false };
      },
    };
  }
  // twirl — 물속에서 두 바퀴 빙글 돌며 앞으로(몸길이 1.8 · 살짝 위로 솟았다 내려온다)
  const T0 = .35, T1 = T0 + 1.5, total = T1 + BACK, x0 = start.x;
  const top = Math.min(surface - .6 * len, Math.max(lo, start.y + .5 * len)), xEnd = clampN(x0 + d * 1.8 * len, -halfW, halfW);
  return {
    kind, total, surface, peak: top, splashes: [], at: (t) => {
      if (!(t >= 0) || t >= total) return finished(start.x, start.y, start.z, d);
      if (t < T0) return { x: x0, y: start.y, z: start.z, hx: d, hy: 0, hz: 0, w: Math.min(1, t / T0 * 1.5), air: false, beat: 2.2, roll: 0, phase: "dive", trail: false };
      if (t < T1) {
        const u = (t - T0) / (T1 - T0), k = ease(u), x = x0 + (xEnd - x0) * k, y = start.y + (top - start.y) * Math.sin(Math.PI * u);
        const vx = (xEnd - x0) * 6 * u * (1 - u), vy = (top - start.y) * Math.PI * Math.cos(Math.PI * u), [hx, hy, hz] = unit(Math.abs(vx) > 1e-3 ? vx : d * .1, vy * .5, 0);
        return { x, y, z: start.z, hx, hy, hz, w: 1, air: false, beat: 2.8, roll: d * Math.PI * 4 * k, phase: "rise", trail: true };
      }
      const k = (t - T1) / BACK;
      return { x: xEnd, y: start.y, z: start.z, hx: d, hy: 0, hz: 0, w: 1 - ease(k), air: false, beat: 1.4, roll: 0, phase: "back", trail: false };
    },
  };
}

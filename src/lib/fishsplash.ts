/* 뜰채 v5 — 공중 베기(2026-12-12) [사용자: "지금 1마리 잡는데까지 시간이 1초도 안걸려 조금 어렵게 만들어주고 퀄리티도 높여줘 닌자후르츠 같은 게임으로"]
 * v4 는 손가락을 문지르기만 해도 다 잡혔고(빠르기 · 획 구분 없음) 첫 물결 3마리로 판이 끝났다. 지금은 과일 베기 장르의 뼈대를 갖춘다:
 *  · 획 — 손가락을 **빠르게** 그을 때만 날이 선다(BLADE_SPEED). 손을 떼지 않고 지그재그 · 곡선으로 이어 그어도 끊기지 않는다(2026-12-15).
 *    톡 누르기로는 안 잡힌다. 한 획에 3마리 이상이면 콤보 — 하트를 하나 되찾는다.
 *  · 하트 — 물고기를 놓치거나 쓰레기를 베면 하나 준다. 다 떨어지면 판이 끝난다.
 *  · 물결 — 5~7번. 갈수록 많이 · 빠르게 · 쓰레기를 끼고 뛴다. 얼음 물고기는 시간을 늦추고, 황금 물고기는 물고기 떼를 부른다.
 *  · 대물 — 마지막에 이번 판의 주인공이 뛴다. 여러 번 베어 공중에 띄워야 건진다.
 * 경제: 판마다 물고기 한 마리(prize). 실제 뽑기는 PRIZE_ROLLS 번 중 가장 귀한 것이고(몰이 시절 4~5마리 중 고르기보다 적다),
 * 물결에 뛰는 물고기는 그 낚시터의 흔한 얼굴이라 대물보다 귀하지 않다 — 판이 길어져도 귀한 물고기가 더 나오지 않는다.
 * 2026-12-14 [사용자: "난이도가 너무 높아서 쓰레기 나오는 빈도수를 살짝 내리고 목숨도 하나 많이 줘야"] 하트 3 → 4(줄 22 이상 5) · 쓰레기를 낮은 낚시터 물결 셋째와
 *  높은 낚시터(난이도 6~7)에서 하나씩 덜 끼운다. 비비기 막기(꺾으면 무뎌짐 · 한 획 0.6초 한도)는 2026-12-15 에 뺐다 —
 *  [사용자: "지그재그로 드래그할떄도 안끊기게"] 손을 떼지 않고 이어 그으면 첫 획 뒤로 하나도 안 벴다. 지금은 꺾을 때 콤보만 새로 센다.
 * 순수 함수 · 결정적(난수는 seed 하나) · 고정 걸음(1/60초). 좌표는 화면 비율(0~1), 세로는 HY 로 편다. */
import { GRADES } from "./aquarium.ts";
import { fightLevel, rollCatch, shadowSize, softStat, type FishCatch, type FishSpot, type FishStat } from "./fishing.ts";
import type { FishMoment } from "./fishingworld.ts";

type Eff = Pick<Record<FishStat, number>, "power" | "line">;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export const SPLASH_WATER_Y = 0.77;
/** 쓰레기를 벤 뒤 뜰채가 튕겨 못 쓰는 시간 */
export const SPLASH_STUN_S = 0.5;
/** 날이 서는 손가락 빠르기(화면 너비/초) — 천천히 끄는 것으로는 안 잡힌다 */
export const BLADE_SPEED = 0.6;
/** 한 획에 이만큼 베면 콤보(하트 +1) */
export const COMBO_N = 3;
/** 한 획 안에서 방향을 재는 길이 · 이보다 거꾸로 꺾이면(cos) 새 획으로 센다(2026-12-15 — 예전엔 무뎌졌다) */
export const TURN_LEN = 0.06, TURN_DOT = -0.35;
/** 실제 물고기 뽑기 수 — 이 중 가장 귀한 것이 대물(이번 판의 수확) */
export const PRIZE_ROLLS = 3;
export const ICE_S = 2.6, ICE_SLOW = 0.45, BOSS_SLOW = 0.72;
/** 대물이 뛰는 횟수 — 다 놓치면 달아난다 */
export const BOSS_LEAPS = 3;
const STEP = 1 / 60, HY = 1.25;

export type SplashTune = {
  /** 그물 폭 — 판정에 더하는 반지름(뜰채가 좋을수록 넓다) */
  bladeR: number;
  /** 정점 판정 폭(|vy|) — 줄 다루기가 넓힌다 */
  apexVel: number;
  /** 중력 배율 — 힘이 셀수록 오래 떠 있다 */
  grav: number;
  hearts: number;
};

export type SplashKind = "fish" | "junk" | "ice" | "gold" | "bonus" | "boss";
export type SplashFishPhase = "warn" | "air" | "caught" | "miss";
export type SplashFish = {
  id: number; kind: SplashKind; haul: FishCatch; phase: SplashFishPhase;
  warnLeft: number; warnMax: number;
  launchX: number; launchY: number; x: number; y: number; vx: number; vy: number; g: number;
  /** 몸길이(화면 너비 비율) · 판정 반지름 */
  len: number; r: number;
  spin: number; apex: boolean; fadeLeft: number; perfect?: boolean;
  gradeIdx: number;
  hp: number; maxHp: number; hitCd: number; leap: number;
};

export type SplashEventKind = "launch" | "catch" | "perfect" | "combo" | "junk" | "miss" | "ice" | "gold" | "wave" | "boss" | "hit" | "leap" | "win";
export type SplashEvent = { seq: number; kind: SplashEventKind; x: number; y: number; n: number; ang: number; gradeIdx: number };
export type SplashStatus = "on" | "caught" | "out";
type Spawn = { kind: SplashKind; at: number; x: number; to: number; apexY: number };
type Wave = Spawn[];

export type SplashState = {
  t: number; status: SplashStatus;
  fish: SplashFish[];
  /** 대물 — 이번 판에 걸린 물고기 · 실제로 건진 것(끝날 때 정해진다, 쓰레기로 끝나면 쓰레기) */
  target: FishCatch; prize: FishCatch | null;
  /** 물결에 뛰는 얼굴들 · 쓰레기들 */
  faces: FishCatch[]; junks: FishCatch[];
  waves: Wave[]; wave: number; waveT: number; queue: Wave; rest: number;
  /** 물고기 떼(황금) 남은 시간 · 느려진 시간 · 튕김 */
  rush: number; ice: number; stun: number;
  /** 벤 순간의 멈칫 — 그동안 물고기가 공중에 선다 */
  freeze: number;
  boss: boolean;
  hearts: number; maxHearts: number;
  /** 벤 물고기 · 놓친 물고기 · 정점 · 콤보 · 쓰레기 */
  cuts: number; missed: number; perfects: number; combos: number; maxCombo: number; junkHits: number; score: number;
  /** 지금 획 — 번호 · 벤 수 · 쓴 길이/시간 · 무뎌졌나 */
  stroke: { id: number; hits: number; len: number; time: number; dull: boolean; dir?: [number, number]; acc?: [number, number] };
  events: SplashEvent[]; eventSeq: number;
  quality: number; acc: number; nextId: number; rs: number;
};

export function splashTune(netTier: number, eff: Eff): SplashTune {
  const power = softStat(eff.power), line = softStat(eff.line);
  return {
    bladeR: 0.012 + clamp(netTier, 0, 5) * 0.005,
    apexVel: 0.2 + line * 0.003,
    grav: Math.max(0.8, 1 - power * 0.004),
    hearts: 5 + (line >= 22 ? 1 : 0),
  };
}

function rand(s: { rs: number }): number {
  s.rs = (Math.imul(s.rs ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0;
  return s.rs / 4294967296;
}
const gradeOf = (c: FishCatch) => (c.junk ? -1 : Math.max(0, GRADES.indexOf(c.grade)));
/** 이번 판에 실제로 건진 것(끝나기 전엔 null) */
export const splashPrize = (s: Pick<SplashState, "prize">) => s.prize;
/** 판의 난이도 0~10 — 걸린 물고기 + 낚시터 힘(다른 방식의 fightLevel 과 같다) */
export const splashLevel = (target: FishCatch) => clamp(fightLevel(target), 0, 10);
export const bossHp = (gradeIdx: number) => 6 + clamp(gradeIdx, 0, 7);

/** 물결 짜기 — 갈수록 많이 · 겹쳐 뛰고 쓰레기가 낀다 */
function makeWaves(s: { rs: number }, lv: number): Wave[] {
  const wave = (n: number, junk: number, pat: "fan" | "volley" | "cross", extra?: "ice" | "gold"): Wave => {
    const out: Wave = [];
    const left = rand(s) < 0.5;
    const total = n + junk + (extra ? 1 : 0);
    const gap = pat === "volley" ? 0.26 : pat === "cross" ? 0.12 : 0.05;
    // 자리를 고르게 나눈 뒤 섞는다 — 겹쳐 뛰면 하나를 벨 수 없다
    const slots = Array.from({ length: total }, (_, i) => 0.14 + (0.72 * (i + 0.5)) / total);
    for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
    if (pat === "volley") slots.sort((a, b) => (left ? a - b : b - a));
    const kinds: SplashKind[] = [...Array<SplashKind>(n).fill("fish"), ...Array<SplashKind>(junk).fill("junk")];
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    if (extra) kinds.push(extra);
    kinds.forEach((kind, i) => {
      const x = slots[i] + (rand(s) - 0.5) * 0.04;
      const dir = pat === "cross" ? (x < 0.5 ? 1 : -1) : x < 0.35 ? 1 : x > 0.65 ? -1 : rand(s) < 0.5 ? 1 : -1;
      const to = x + dir * (pat === "cross" ? 0.34 + rand(s) * 0.16 : 0.06 + rand(s) * 0.16);
      out.push({ kind, at: i * gap + rand(s) * 0.05, x: clamp(x, 0.1, 0.9), to: clamp(to, 0.1, 0.9), apexY: 0.2 + rand(s) * 0.2 });
    });
    return out;
  };
  const j1 = lv >= 1 ? 1 : 0, j2 = lv >= 7 ? 2 : 1;
  const w: Wave[] = [
    wave(2, 0, "fan"),
    wave(3, 1, "fan"),
    wave(4, lv >= 3 ? 1 : 0, "volley"),
    wave(3, j1, "cross", "ice"),
    wave(5, j2, "fan"),
  ];
  if (lv >= 1.5) w.push(wave(4, 1, "volley", "gold"));
  if (lv >= 4) w.push(wave(5, lv >= 7 ? 2 : 1, "cross"));
  return w;
}

export function startSplash(spot: FishSpot, luck: number, bait: number, seed: number, tune: SplashTune, when?: FishMoment, eventDone?: readonly string[]): SplashState {
  const roll = (i: number) => rollCatch(spot, luck, 0.5, (seed + i * 7919) >>> 0, { bait, method: "scoop", junk: true, when, eventDone });
  const real: FishCatch[] = [], junks: FishCatch[] = [], rest: FishCatch[] = [];
  for (let i = 1; i <= 60 && (real.length < PRIZE_ROLLS || junks.length < 2 || rest.length < 8); i++) {
    const c = roll(i);
    if (c.junk) junks.push(c);
    else if (real.length < PRIZE_ROLLS) real.push(c);
    else rest.push(c);
  }
  const target = real.reduce((a, b) => (gradeOf(b) !== gradeOf(a) ? (gradeOf(b) > gradeOf(a) ? b : a) : (b.cm ?? 0) > (a.cm ?? 0) ? b : a));
  const faces = [...real, ...rest].filter((c) => c !== target && gradeOf(c) <= gradeOf(target));
  const r = { rs: ((seed * 2654435761) ^ 0x517cc1b7) >>> 0 || 1 };
  const waves = makeWaves(r, splashLevel(target));
  return {
    t: 0, status: "on", fish: [], target, prize: null, faces: faces.length ? faces : [target], junks: junks.length ? junks : [],
    waves, wave: 0, waveT: 0, queue: [], rest: 0.5, rush: 0, ice: 0, stun: 0, freeze: 0, boss: false,
    hearts: tune.hearts, maxHearts: tune.hearts,
    cuts: 0, missed: 0, perfects: 0, combos: 0, maxCombo: 0, junkHits: 0, score: 0,
    stroke: { id: 0, hits: 0, len: 0, time: 0, dull: false },
    events: [], eventSeq: 0, quality: 0, acc: 0, nextId: 1, rs: r.rs,
  };
}

function emit(s: SplashState, kind: SplashEventKind, x = 0.5, y = 0.45, n = 0, ang = 0, gradeIdx = 0) {
  s.eventSeq++;
  s.events = [...s.events.slice(-23), { seq: s.eventSeq, kind, x, y, n, ang, gradeIdx }];
}

function launch(s: SplashState, sp: Spawn, tune: SplashTune, leap = 0) {
  const boss = sp.kind === "boss", junk = sp.kind === "junk";
  if (junk && s.junks.length === 0) return;
  const haul = boss ? s.target : junk ? s.junks[Math.floor(rand(s) * s.junks.length)] : s.faces[Math.floor(rand(s) * s.faces.length)];
  const lv = splashLevel(s.target);
  const g = (1.5 + lv * 0.1) * tune.grav * (boss ? 0.92 : 1);
  const y0 = SPLASH_WATER_Y + 0.02;
  const vy = -Math.sqrt(2 * g * (y0 - sp.apexY));
  const air = (-2 * vy) / g;
  const len = boss ? 0.56 : junk ? 0.21 : 0.29 + shadowSize(haul) * 0.07;
  const warn = sp.kind === "bonus" ? 0.12 : boss ? 0.75 : Math.max(0.32, 0.5 - lv * 0.018);
  const hp = boss ? bossHp(gradeOf(haul)) : 1;
  s.fish.push({
    id: s.nextId++, kind: sp.kind, haul, phase: "warn", warnLeft: warn, warnMax: warn,
    launchX: sp.x, launchY: SPLASH_WATER_Y, x: sp.x, y: y0, vx: (sp.to - sp.x) / air, vy, g,
    len, r: boss ? 0.14 : len * (junk ? 0.28 : 0.25), spin: (rand(s) - 0.5) * (junk ? 7 : 1.6), apex: false, fadeLeft: 0,
    gradeIdx: gradeOf(haul), hp, maxHp: hp, hitCd: 0, leap,
  });
}

/** 선분과 점의 거리(세로를 편 값) */
function segDist(x0: number, y0: number, x1: number, y1: number, px: number, py: number): number {
  const dx = x1 - x0, dy = (y1 - y0) * HY, cx = px - x0, cy = (py - y0) * HY;
  const l2 = dx * dx + dy * dy;
  const t = l2 < 1e-9 ? 0 : clamp((cx * dx + cy * dy) / l2, 0, 1);
  return Math.hypot(cx - dx * t, cy - dy * t);
}

function finish(s: SplashState, won: boolean) {
  if (won) {
    const seen = Math.max(1, s.cuts + s.missed);
    s.status = "caught";
    s.prize = s.target;
    s.quality = clamp(0.45 * (s.cuts / seen) + Math.min(0.2, s.perfects * 0.03) + Math.min(0.15, s.combos * 0.05) + 0.25 * (s.hearts / s.maxHearts) - s.junkHits * 0.05, 0.05, 1);
  } else {
    s.status = "out";
  }
}

function loseHeart(s: SplashState, junk?: FishCatch) {
  s.hearts--;
  if (s.hearts > 0) return;
  if (junk) {
    // 마지막 하트를 쓰레기에 썼다 — 그물에 남은 건 그 쓰레기다(꽝 수집은 다른 방식과 같다)
    s.status = "caught";
    s.prize = junk;
    s.quality = 0.2;
  } else finish(s, false);
}

/** 손가락 한 토막 — stroke 는 획 번호(손을 댈 때마다 하나 는다), dt 는 그 토막에 걸린 초. 느리거나 무뎌진 획은 아무것도 안 벤다 */
export function slashSplash(s0: SplashState, x0: number, y0: number, x1: number, y1: number, stroke: number, dt: number, tune: SplashTune): SplashState {
  if (s0.status !== "on") return s0;
  const len = Math.hypot(x1 - x0, (y1 - y0) * HY);
  const st = s0.stroke.id === stroke ? { ...s0.stroke } : { id: stroke, hits: 0, len: 0, time: 0, dull: false };
  const fast = len / Math.max(0.004, dt) >= BLADE_SPEED;
  // 이어 긋기(2026-12-15) [사용자: "한방향말고 이어서 지그재그로 드래그할떄도 안끊기게"] — 손을 떼지 않아도 거꾸로 꺾거나(TURN_DOT) 천천히 끌면
  //   새 획처럼 날이 다시 선다(한도 · 콤보를 새로 센다). 예전엔 꺾으면 무뎌지고 한 획 0.6초가 지나도 무뎌져, 손을 떼지 않고 이어 그으면 첫 획 뒤로 아무것도 안 벴다
  const acc: [number, number] = [(st.acc?.[0] ?? 0) + (x1 - x0), (st.acc?.[1] ?? 0) + (y1 - y0) * HY];
  const al = Math.hypot(acc[0], acc[1]);
  let turned = false;
  if (al >= TURN_LEN) {
    const u: [number, number] = [acc[0] / al, acc[1] / al];
    turned = !!st.dir && st.dir[0] * u[0] + st.dir[1] * u[1] < TURN_DOT;
    st.dir = u;
    st.acc = [0, 0];
  } else st.acc = acc;
  // 콤보만 꺾을 때 새로 센다 — 천천히 지나간 한 토막(손가락 샘플은 빠르기가 고르지 않다)으로 콤보가 끊기지 않게.
  //   쓰레기로 무뎌진 날은 튕김(SPLASH_STUN_S)이 끝나면 손을 떼지 않아도 다시 선다
  if (turned) st.hits = 0;
  if (s0.stun <= 0) st.dull = false;
  st.len += len;
  st.time += dt;
  const s: SplashState = { ...s0, stroke: st };
  if (s.stun > 0 || st.dull || !fast) return s;

  const ang = Math.atan2((y1 - y0) * HY, x1 - x0);
  s.fish = s.fish.map((f) => ({ ...f }));
  for (const f of s.fish) {
    if (f.phase !== "air" || f.hitCd > 0 || s.status !== "on") continue;
    if (segDist(x0, y0, x1, y1, f.x, f.y) > f.r + tune.bladeR * (f.kind === "junk" ? 0.4 : 1)) continue;
    if (f.kind === "junk") {
      f.phase = "caught"; f.fadeLeft = 0.5;
      s.junkHits++;
      s.stun = SPLASH_STUN_S;
      st.dull = true;
      emit(s, "junk", f.x, f.y, 0, ang);
      loseHeart(s, f.haul);
      break;
    }
    st.hits++;
    s.freeze = Math.max(s.freeze, f.kind === "boss" ? 0.07 : 0.045);
    s.maxCombo = Math.max(s.maxCombo, st.hits);
    if (f.kind === "boss") {
      f.hp--;
      f.hitCd = 0.11;
      s.score += 20;
      if (f.hp <= 0) {
        f.phase = "caught"; f.fadeLeft = 0.7; f.perfect = true;
        emit(s, "win", f.x, f.y, 0, ang, f.gradeIdx);
        finish(s, true);
        break;
      }
      // 벨 때마다 다시 떠오른다 — 화면 안에서 튕긴다
      f.vy = Math.min(f.vy, 0) * 0.35 - (f.y < 0.3 ? 0.08 : 0.34);
      f.vx = clamp(f.vx * 0.5 + Math.cos(ang) * 0.14 + (0.5 - f.x) * 0.35, -0.4, 0.4);
      f.spin = (rand(s) - 0.5) * 5;
      emit(s, "hit", f.x, f.y, f.maxHp - f.hp, ang, f.gradeIdx);
      continue;
    }
    f.perfect = Math.abs(f.vy) <= tune.apexVel;
    f.phase = "caught"; f.fadeLeft = 0.6;
    if (f.perfect) s.perfects++;
    if (f.kind === "fish") s.cuts++;
    s.score += f.perfect ? 15 : 10;
    emit(s, f.perfect ? "perfect" : "catch", f.x, f.y, st.hits, ang, f.gradeIdx);
    if (f.kind === "ice") { s.ice = ICE_S; emit(s, "ice", f.x, f.y); }
    if (f.kind === "gold") {
      s.rush = 2.4;
      for (let i = 0; i < 10; i++) {
        const left = i % 2 === 0;
        s.queue = [...s.queue, { kind: "bonus", at: s.waveT + 0.25 + i * 0.17, x: left ? 0.08 : 0.92, to: left ? 0.5 + rand(s) * 0.35 : 0.5 - rand(s) * 0.35, apexY: 0.18 + rand(s) * 0.26 }];
      }
      emit(s, "gold", f.x, f.y);
    }
    if (st.hits >= COMBO_N) {
      if (st.hits === COMBO_N) { s.combos++; s.hearts = Math.min(s.maxHearts, s.hearts + 1); }
      s.score += st.hits * 5;
      emit(s, "combo", f.x, f.y, st.hits, ang);
    }
  }
  return s;
}

function bossLeap(s: SplashState, tune: SplashTune, leap: number) {
  const lv = splashLevel(s.target);
  const x = 0.3 + rand(s) * 0.4;
  launch(s, { kind: "boss", at: 0, x, to: 1 - x, apexY: 0.26 }, tune, leap);
  // 대물 곁에 쓰레기가 같이 뛴다 — 마구 문지르면 걸린다
  const n = lv >= 8 ? 2 : lv >= 2 || leap > 0 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const side = (i + leap) % 2 === 0 ? 0.12 : 0.88;
    s.queue = [...s.queue, { kind: "junk", at: s.waveT + 0.9 + i * 0.5, x: side, to: side < 0.5 ? 0.34 : 0.66, apexY: 0.3 + rand(s) * 0.15 }];
  }
}

function stepOnce(s0: SplashState, tune: SplashTune): SplashState {
  const s: SplashState = { ...s0, t: s0.t + STEP, fish: s0.fish.map((f) => ({ ...f })) };
  s.stun = Math.max(0, s.stun - STEP);
  s.ice = Math.max(0, s.ice - STEP);
  s.rush = Math.max(0, s.rush - STEP);
  s.freeze = Math.max(0, s.freeze - STEP);
  const dt = STEP * splashSlow(s);
  s.waveT += dt;

  // 예약된 것 띄우기
  if (s.queue.length) {
    const due = s.queue.filter((q) => q.at <= s.waveT);
    if (due.length) { s.queue = s.queue.filter((q) => q.at > s.waveT); for (const q of due) launch(s, q, tune); }
  }

  for (const f of s.fish) {
    f.hitCd = Math.max(0, f.hitCd - dt);
    if (f.phase === "warn") {
      f.warnLeft -= dt;
      if (f.warnLeft <= 0) { f.phase = "air"; emit(s, "launch", f.launchX, f.launchY, f.kind === "boss" ? 1 : 0); }
    } else if (f.phase === "air") {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += f.g * dt;
      if (f.kind === "boss") {
        if (f.x < 0.2) f.vx = Math.abs(f.vx); else if (f.x > 0.8) f.vx = -Math.abs(f.vx);
        if (f.y < 0.18) f.vy = Math.max(f.vy, 0.02);
      }
      f.apex = f.kind !== "junk" && f.kind !== "boss" && Math.abs(f.vy) <= tune.apexVel;
      if (f.y > SPLASH_WATER_Y + 0.05 && f.vy > 0) {
        f.phase = "miss"; f.fadeLeft = 0.3;
        if (f.kind === "fish" || f.kind === "boss") {
          emit(s, "miss", f.x, SPLASH_WATER_Y);
          if (f.kind === "fish") s.missed++;
          if (s.rush <= 0 || f.kind === "boss") loseHeart(s);
          if (s.status === "on" && f.kind === "boss") {
            if (f.leap + 1 >= BOSS_LEAPS) finish(s, false);
            else { bossLeap(s, tune, f.leap + 1); const b = s.fish[s.fish.length - 1]; b.hp = f.hp; emit(s, "leap", b.launchX, b.launchY, f.leap + 1); }
          }
        }
      }
    } else f.fadeLeft -= STEP;
  }
  s.fish = s.fish.filter((f) => f.phase === "warn" || f.phase === "air" || f.fadeLeft > 0);
  if (s.status !== "on" || s.boss) return s;

  // 다음 물결 — 앞 물결이 다 가라앉으면 짧게 쉬고
  // 깊은 낚시터일수록 앞 물결의 마지막 한 마리가 떠 있을 때 다음 물결이 겹쳐 온다(마지막 물결 뒤엔 비울 때까지 기다린다)
  const live = s.fish.reduce((n, f) => n + (f.phase === "warn" || f.phase === "air" ? 1 : 0), 0);
  if (s.queue.length || live > (splashLevel(s.target) >= 3 && s.wave > 1 && s.wave < s.waves.length ? 1 : 0)) { s.rest = Math.max(0.22, 0.45 - splashLevel(s.target) * 0.02); return s; }
  s.rest -= STEP;
  if (s.rest > 0) return s;
  s.waveT = 0;
  if (s.wave < s.waves.length) {
    s.queue = s.waves[s.wave];
    s.wave++;
    emit(s, "wave", 0.5, 0.4, s.wave);
  } else {
    s.boss = true;
    emit(s, "boss", 0.5, 0.4, 0, 0, gradeOf(s.target));
    bossLeap(s, tune, 0);
  }
  return s;
}

/** 지금 시간이 흐르는 빠르기 — 얼음 · 대물 때 느려진다(화면의 보간도 같은 값을 쓴다) */
export const splashSlow = (s: Pick<SplashState, "ice" | "boss" | "freeze">) => (s.freeze > 0 ? 0 : s.ice > 0 ? ICE_SLOW : s.boss ? BOSS_SLOW : 1);

export function stepSplash(s0: SplashState, dt: number, tune: SplashTune): SplashState {
  if (s0.status !== "on") return s0;
  let s: SplashState = { ...s0, acc: s0.acc + clamp(dt, 0, 0.25) };
  while (s.acc >= STEP && s.status === "on") {
    const acc = s.acc - STEP;
    s = stepOnce(s, tune);
    s.acc = acc;
  }
  return s;
}

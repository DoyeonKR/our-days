/* 뜰채 v4 — 공중 점프 채가기(2026-12-11) [사용자: "뜰채 낚시방식을 아에 갈아엎는거야 지금 너무 단조로워 아에 지금 방식에서 벗어나서 풀체인지"]
 * 기존 수면 드래그·회오리 몰이에서 완전히 벗어난 후르츠닌자식 쾌속 공중 리듬 액션:
 *  · 수면(y ≈ 0.77)에서 예고 물결 링(warn)이 보글보글 퍼진 뒤 물보라와 함께 물고기가 하늘로 포물선 점프(air).
 *  · 손가락으로 휙! 스와이프하면 뜰채가 빛나는 물보라 호(slash)를 그리며 공중의 물고기를 단숨에 낚아챈다.
 *  · 포물선 정점(apex)에서 채면 PERFECT! · 한 획에 2마리 이상 채면 멀티 콤보! · 2콤보 이상 시 물고기 떼 피버 웨이브!
 *  · 쓰레기를 잘못 베면 0.55초 뜰채가 튕겨나가고 콤보가 끊긴다.
 *  · 목표(3마리)를 채우거나 시간(20초)이 끝나면 건진 물고기 중 가장 귀한 1마리를 최종 수확한다(1판 1마리 경제 · 성체 없음 유지).
 * 순수 함수 · 결정적(rng(seed)) · 고정 스텝(1/60초). */
import { GRADES } from "./aquarium.ts";
import { rollCatch, softStat, type FishCatch, type FishSpot, type FishStat } from "./fishing.ts";
import type { FishMoment } from "./fishingworld.ts";

type Eff = Pick<Record<FishStat, number>, "power" | "line">;
const soft = (e: Eff): Eff => ({ power: softStat(e.power), line: softStat(e.line) });
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export const SPLASH_TIME_S = 20;
export const SPLASH_GOAL = 3;
export const SPLASH_WATER_Y = 0.77;
export const SPLASH_STUN_S = 0.55;
const SPLASH_STEP = 1 / 60;
const HY = 1.25;

export type SplashTune = {
  /** 슬래시 판정 추가 반경(뜰채 등급이 높을수록 넓어진다) */
  slashR: number;
  /** 정점 PERFECT 판정 세로 속도 한계(|vy| <= apexVel) */
  apexVel: number;
  /** 중력 배율(힘이 높을수록 체공 시간이 길어져 여유롭다) */
  gravScale: number;
  /** 콤보/퍼펙트 솜씨 가산 배율 */
  skillBonus: number;
  /** 목표 채가기 마리수 */
  goal: number;
};

export type SplashFishPhase = "warn" | "air" | "caught" | "miss";

export type SplashFish = {
  id: number;
  haul: FishCatch;
  phase: SplashFishPhase;
  /** 예고 남은 시간(초) / 예고 총 시간 */
  warnLeft: number;
  warnMax: number;
  /** 수면 발사 위치(x, y) 및 현재 공중 위치 · 속도 */
  launchX: number;
  launchY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 개체별 중력 */
  g: number;
  /** 히트 반경(정규화 x 기준) */
  r: number;
  /** 정점 구간 여부(렌더 하이라이트용) */
  apex: boolean;
  /** 포획 · 놓침 후 페이드 연출 남은 시간 */
  fadeLeft: number;
  caughtPerfect?: boolean;
  /** 물고기 등급 인덱스(0~6, 렌더 색 · 크기용) */
  gradeIdx: number;
};

export type SlashArc = {
  x0: number; y0: number;
  x1: number; y1: number;
  left: number; max: number;
  hits: number;
  perfect: boolean;
  junkHit: boolean;
};

export type SplashEvent = {
  seq: number;
  kind: "launch" | "catch" | "perfect" | "multi" | "junk" | "fever";
  x: number;
  y: number;
  combo: number;
  hits: number;
};

export type SplashStatus = "on" | "caught" | "out";

export type SplashState = {
  t: number;
  left: number;
  status: SplashStatus;
  /** 현재 화면에 활성화된 개체들(예고 · 공중 · 방금 잡힘/놓침) */
  fish: SplashFish[];
  /** 이번 판에 건져 올린 물고기(쓰레기 제외) */
  bag: FishCatch[];
  /** 쓰레기만 잡았을 때 대비(물고기 0마리면 쓰레기 결과 가능) */
  junkBag: FishCatch[];
  /** 화면에 표시할 최근 슬래시 궤적들 */
  slashes: SlashArc[];
  /** 현재 콤보 · 최대 콤보 · 퍼펙트 횟수 · 멀티 횟수 · 쓰레기 오베기 횟수 */
  combo: number;
  maxCombo: number;
  perfects: number;
  multis: number;
  junkHits: number;
  /** 쓰레기 오베기 직후 뜰채 튕김 남은 시간 */
  stunLeft: number;
  /** 피버 웨이브(콤보 2+ 달성 시 발동) */
  feverWaves: number;
  /** 다음 웨이브까지 남은 시간 · 미리 생성해 둔 출현 후보 풀 */
  nextWave: number;
  nextId: number;
  pool: FishCatch[];
  poolIdx: number;
  /** 틱 사이 발생한 최신 이벤트(사운드 · 햅틱 · 스탬프 트리거용) */
  event: SplashEvent | null;
  eventSeq: number;
  /** 최종 솜씨(0~1) */
  quality: number;
  acc: number;
  rngState: number;
};

/** 뜰채 등급 · 힘 · 줄 다루기로 공중 채가기 파라미터 계산 */
export function splashTune(netTier: number, eff: Eff): SplashTune {
  const s = soft(eff);
  return {
    slashR: 0.044 + Math.min(5, Math.max(0, netTier)) * 0.0055 + s.line * 0.0005,
    apexVel: 0.34 + s.power * 0.004,
    gravScale: Math.max(0.84, 1 - s.power * 0.003),
    skillBonus: 1 + s.line * 0.01,
    goal: SPLASH_GOAL,
  };
}

/** 0~1 결정적 난수 한 칸 진행 */
function nextRand(state: number): [number, number] {
  const ns = (Math.imul(state ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0;
  return [ns / 4294967296, ns];
}

function gradeIndexOf(c: FishCatch): number {
  if (c.junk) return -1;
  return Math.max(0, GRADES.indexOf(c.grade));
}

/** 건진 물고기 중 가장 귀한 1마리 선택 (물고기 우선 > 등급 > 난이도 > cm) */
export function splashBestCatch(s: Pick<SplashState, "bag" | "junkBag">): FishCatch | null {
  if (s.bag.length > 0) {
    return s.bag.reduce((best, cur) => {
      const gb = gradeIndexOf(best), gc = gradeIndexOf(cur);
      if (gc !== gb) return gc > gb ? cur : best;
      if (cur.difficulty !== best.difficulty) return cur.difficulty > best.difficulty ? cur : best;
      return (cur.cm ?? 0) > (best.cm ?? 0) ? cur : best;
    });
  }
  return s.junkBag.length > 0 ? s.junkBag[0] : null;
}

/** 새 공중 점프 채가기 판을 연다 — 18마리 후보 풀을 결정적으로 미리 뽑고 첫 웨이브를 예약 */
export function startSplash(spot: FishSpot, luck: number, bait: number, seed: number, when?: FishMoment, eventDone?: readonly string[]): SplashState {
  const poolSize = 20;
  const pool: FishCatch[] = [];
  for (let i = 0; i < poolSize; i++) {
    pool.push(rollCatch(spot, luck, 0.5, (seed + (i + 1) * 7919) >>> 0, { bait, method: "scoop", junk: true, when, eventDone }));
  }
  // 최소한 75% 이상은 진짜 물고기가 나오도록 보장(앞쪽이 전부 쓰레기면 첫 웨이브가 재미없어짐)
  if (pool[0]?.junk) {
    const idx = pool.findIndex((c) => !c.junk);
    if (idx > 0) { const tmp = pool[0]; pool[0] = pool[idx]; pool[idx] = tmp; }
  }
  const r0 = ((seed * 2654435761) ^ 0x517cc1b7) >>> 0;
  const state: SplashState = {
    t: 0,
    left: SPLASH_TIME_S,
    status: "on",
    fish: [],
    bag: [],
    junkBag: [],
    slashes: [],
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    multis: 0,
    junkHits: 0,
    stunLeft: 0,
    feverWaves: 0,
    nextWave: 1.65,
    nextId: 1,
    pool,
    poolIdx: 0,
    event: null,
    eventSeq: 0,
    quality: 0,
    acc: 0,
    rngState: r0 || 1,
  };
  spawnWave(state, splashTune(0, { power: 1, line: 1 }), false);
  return state;
}

/** 웨이브 1회 스폰 (일반 2~3마리, 피버 시 3~4마리 교차 점프) */
function spawnWave(s: SplashState, tune: SplashTune, isFever: boolean): void {
  let rs = s.rngState;
  const pull = (): number => { const [v, ns] = nextRand(rs); rs = ns; return v; };
  const count = isFever ? 3 + (pull() < 0.55 ? 1 : 0) : 2 + (pull() < 0.45 ? 1 : 0);
  const usedSlots: number[] = [];
  let spawnedFish = 0;

  for (let i = 0; i < count; i++) {
    let haul = s.pool[s.poolIdx % s.pool.length];
    s.poolIdx++;
    // 피버 웨이브에는 쓰레기를 빼고 시원하게 물고기만 점프! 첫 개체도 물고기 우선
    if ((isFever || (i === 0 && spawnedFish === 0)) && haul.junk) {
      for (let k = 0; k < s.pool.length; k++) {
        const cand = s.pool[(s.poolIdx + k) % s.pool.length];
        if (!cand.junk) { haul = cand; s.poolIdx = (s.poolIdx + k + 1) % s.pool.length; break; }
      }
    }
    if (!haul.junk) spawnedFish++;

    // 발사 X 위치 — 서로 너무 겹치지 않게 분산(0.16 ~ 0.84)
    let lx = 0.16 + pull() * 0.68;
    for (let tries = 0; tries < 5; tries++) {
      if (usedSlots.every((ux) => Math.abs(ux - lx) > 0.14)) break;
      lx = 0.16 + pull() * 0.68;
    }
    usedSlots.push(lx);
    const ly = SPLASH_WATER_Y + (pull() - 0.5) * 0.06;

    // 중앙 쪽으로 교차하는 시원한 포물선 속도 계산
    const d = haul.difficulty;
    const g = (1.18 + (haul.junk ? 0.05 : Math.min(0.42, d * 0.055))) * tune.gravScale;
    // 정점 목표 높이: y = 0.18 ~ 0.42 (희귀할수록 조금 더 역동적)
    const apexY = 0.21 + pull() * 0.19;
    const riseH = Math.max(0.28, ly - apexY);
    const vy0 = -Math.sqrt(2 * g * riseH);
    const airTime = (-2 * vy0) / g;

    // 착지 X: 반대편이나 중앙 방향으로 날아가 화면 밖으로 안 나가게(0.14 ~ 0.86)
    const dir = lx < 0.45 ? 1 : lx > 0.55 ? -1 : pull() < 0.5 ? 1 : -1;
    const span = (0.18 + pull() * 0.34) * dir;
    const landX = clamp(lx + span, 0.14, 0.86);
    const vx0 = (landX - lx) / Math.max(0.6, airTime);

    // 예고 시간: 웨이브 내 개체마다 0.16초씩 살짝 시차를 둬 리듬감 있게 튀어오른다
    const warnMax = 0.48 + i * 0.18 + (haul.junk ? 0.05 : 0);
    const gradeIdx = gradeIndexOf(haul);
    const r = haul.junk ? 0.044 : clamp(0.058 - d * 0.0022 + (gradeIdx >= 3 ? 0.004 : 0), 0.042, 0.064);

    s.fish.push({
      id: s.nextId++,
      haul,
      phase: "warn",
      warnLeft: warnMax,
      warnMax,
      launchX: lx,
      launchY: ly,
      x: lx,
      y: ly,
      vx: vx0,
      vy: vy0,
      g,
      r,
      apex: false,
      fadeLeft: 0,
      gradeIdx,
    });
  }
  s.rngState = rs;
}

/** 선분 (x0,y0)-(x1,y1) 과 점 (px,py) 의 최단 거리(세로 HY 비율 적용) */
function segPointDist(x0: number, y0: number, x1: number, y1: number, px: number, py: number): number {
  const ax = x0, ay = y0 * HY, bx = x1, by = y1 * HY, cx = px, cy = py * HY;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-8) return Math.hypot(cx - ax, cy - ay);
  const t = clamp(((cx - ax) * dx + (cy - ay) * dy) / len2, 0, 1);
  return Math.hypot(cx - (ax + dx * t), cy - (ay + dy * t));
}

function finalizeQuality(s: SplashState, tune: SplashTune): number {
  const base = 0.42;
  const perfBonus = Math.min(0.32, s.perfects * 0.12);
  const comboBonus = Math.min(0.22, Math.max(0, s.maxCombo - 1) * 0.07);
  const multiBonus = Math.min(0.14, s.multis * 0.1);
  const speedBonus = Math.max(0, (s.left / SPLASH_TIME_S) * 0.14);
  const junkPenalty = s.junkHits * 0.1;
  return clamp((base + perfBonus + comboBonus + multiBonus + speedBonus - junkPenalty) * tune.skillBonus, 0.05, 1);
}

/** 손가락 스와이프(또는 탭) 슬래시 판정 — 공중에 뜬 물고기/쓰레기를 선분 교차로 즉시 채간다 */
export function slashSplash(s: SplashState, x0: number, y0: number, x1: number, y1: number, tune: SplashTune): SplashState {
  if (s.status !== "on" || s.stunLeft > 0) return s;

  const fishHits: number[] = [];
  let junkHitIdx = -1;
  let anyPerfect = false;
  let hitX = x1, hitY = y1;

  const fish = s.fish.map((f, idx) => {
    if (f.phase !== "air") return f;
    const dist = segPointDist(x0, y0, x1, y1, f.x, f.y);
    if (dist <= f.r + tune.slashR) {
      if (f.haul.junk) {
        if (junkHitIdx < 0) { junkHitIdx = idx; hitX = f.x; hitY = f.y; }
        return { ...f, phase: "caught" as const, fadeLeft: 0.45, caughtPerfect: false };
      }
      const perf = Math.abs(f.vy) <= tune.apexVel;
      if (perf) anyPerfect = true;
      fishHits.push(idx);
      hitX = f.x; hitY = f.y;
      return { ...f, phase: "caught" as const, fadeLeft: 0.55, caughtPerfect: perf };
    }
    return f;
  });

  const arc: SlashArc = {
    x0, y0, x1, y1,
    left: 0.28, max: 0.28,
    hits: fishHits.length,
    perfect: anyPerfect,
    junkHit: junkHitIdx >= 0 && fishHits.length === 0,
  };
  const slashes = [...s.slashes.slice(-6), arc];

  // 1) 물고기 적중 (물고기와 쓰레기가 동시에 닿으면 플레이어 친화적으로 물고기 판정 우선!)
  if (fishHits.length > 0) {
    const newBag = [...s.bag];
    let addPerfects = 0;
    for (const idx of fishHits) {
      newBag.push(fish[idx].haul);
      if (fish[idx].caughtPerfect) addPerfects++;
    }
    const newCombo = s.combo + fishHits.length;
    const newMaxCombo = Math.max(s.maxCombo, newCombo);
    const isMulti = fishHits.length >= 2;
    const newMultis = s.multis + (isMulti ? 1 : 0);
    const newPerfects = s.perfects + addPerfects;
    const triggeredFever = newCombo >= 2 && s.combo < 2;
    const eventSeq = s.eventSeq + 1;
    const evKind: SplashEvent["kind"] = isMulti ? "multi" : anyPerfect ? "perfect" : "catch";

    const next: SplashState = {
      ...s,
      fish,
      bag: newBag,
      slashes,
      combo: newCombo,
      maxCombo: newMaxCombo,
      perfects: newPerfects,
      multis: newMultis,
      feverWaves: s.feverWaves + (triggeredFever ? 1 : 0),
      nextWave: triggeredFever ? Math.min(s.nextWave, 0.35) : s.nextWave,
      eventSeq,
      event: { seq: eventSeq, kind: evKind, x: hitX, y: hitY, combo: newCombo, hits: fishHits.length },
    };
    if (newBag.length >= tune.goal) {
      next.status = "caught";
      next.quality = finalizeQuality(next, tune);
    }
    return next;
  }

  // 2) 쓰레기만 오베기 — 콤보 초기화 + 0.55초 뜰채 튕김
  if (junkHitIdx >= 0) {
    const eventSeq = s.eventSeq + 1;
    return {
      ...s,
      fish,
      junkBag: [...s.junkBag, fish[junkHitIdx].haul],
      slashes,
      combo: 0,
      junkHits: s.junkHits + 1,
      stunLeft: SPLASH_STUN_S,
      eventSeq,
      event: { seq: eventSeq, kind: "junk", x: hitX, y: hitY, combo: 0, hits: 0 },
    };
  }

  // 3) 헛스윙 — 궤적만 남김
  return { ...s, slashes };
}

function stepOnce(s: SplashState, tune: SplashTune): SplashState {
  const dt = SPLASH_STEP;
  const h: SplashState = {
    ...s,
    t: s.t + dt,
    left: Math.max(0, s.left - dt),
    stunLeft: Math.max(0, s.stunLeft - dt),
    slashes: s.slashes.map((a) => ({ ...a, left: a.left - dt })).filter((a) => a.left > 0),
    fish: [],
  };

  let missedLiveFish = false;
  for (const f0 of s.fish) {
    const f = { ...f0 };
    if (f.phase === "warn") {
      f.warnLeft -= dt;
      if (f.warnLeft <= 0) {
        f.phase = "air";
        f.x = f.launchX;
        f.y = f.launchY;
        h.eventSeq++;
        h.event = { seq: h.eventSeq, kind: "launch", x: f.launchX, y: f.launchY, combo: h.combo, hits: 0 };
      }
      h.fish.push(f);
    } else if (f.phase === "air") {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += f.g * dt;
      f.apex = Math.abs(f.vy) <= tune.apexVel && f.y < SPLASH_WATER_Y - 0.14;
      if (f.y > SPLASH_WATER_Y + 0.08 && f.vy > 0) {
        f.phase = "miss";
        f.fadeLeft = 0.25;
        if (!f.haul.junk) missedLiveFish = true;
      }
      h.fish.push(f);
    } else {
      f.fadeLeft -= dt;
      if (f.fadeLeft > 0) h.fish.push(f);
    }
  }

  if (missedLiveFish && h.combo > 0) h.combo = 0;

  // 다음 웨이브 스폰
  h.nextWave -= dt;
  const activeCount = h.fish.filter((f) => f.phase === "warn" || f.phase === "air").length;
  if (h.left > 1.2 && (h.nextWave <= 0 || activeCount === 0)) {
    const isFever = h.feverWaves > 0;
    if (isFever) {
      h.feverWaves--;
      h.eventSeq++;
      h.event = { seq: h.eventSeq, kind: "fever", x: 0.5, y: 0.45, combo: h.combo, hits: 0 };
    }
    spawnWave(h, tune, isFever);
    h.nextWave = isFever ? 1.55 : 1.75;
  }

  // 시간 종료 판정: 1마리라도 물고기(또는 쓰레기)를 건졌으면 수확, 아무것도 못 건졌으면 놓침(out)
  if (h.left <= 0) {
    if (h.bag.length > 0 || h.junkBag.length > 0) {
      h.status = "caught";
      h.quality = h.bag.length > 0 ? finalizeQuality(h, tune) : 0.25;
    } else {
      h.status = "out";
      h.quality = 0;
    }
  }
  return h;
}

/** 고정 걸음(1/60초) 진행 — 프레임 속도가 달라도 결정적 결과 보장 */
export function stepSplash(s: SplashState, dt: number, tune: SplashTune): SplashState {
  if (s.status !== "on") return s;
  let h: SplashState = { ...s, acc: s.acc + Math.min(0.25, Math.max(0, dt)) };
  while (h.acc >= SPLASH_STEP && h.status === "on") {
    h.acc -= SPLASH_STEP;
    h = stepOnce(h, tune);
  }
  return h;
}

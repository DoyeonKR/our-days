// 사냥시키기(2026-12-28) — 제일 약한 한 마리 · 하루 3번 · 보여 준 먹이만 · 소식과 추모가 남는다 · 저절로 일어나는 사냥은 그대로
import { test } from "node:test";
import assert from "node:assert/strict";
import { FAMILIES, aquaOf, huntNow, huntTarget, stow, type AquaFish, type AquaState } from "./aquarium.ts";
import { HUNT_CALLERS, HUNT_CALLS_PER_DAY, canHuntDown, huntCallsLeft, huntLogOf, weakestPrey } from "./huntcall.ts";
import { isImugiFamily } from "./imugifamilies.ts";
import { PREDATORS } from "./predation.ts";
import { createIsland, type IslandState } from "./island.ts";
import { kstDate } from "./kst.ts";

const T0 = Date.UTC(2026, 11, 28, 3), DAY = 86_400_000;
const fish = (id: number, family: string, cm: number, extra: Partial<AquaFish> = {}): AquaFish => ({ id, family, stage: 2, growH: 0, goodH: 0, totalH: 0, adultCm: cm, ...extra });
const tank = (f: AquaFish[]): AquaState => ({ tank: 6, hunger: 100, water: 100, at: T0, nextId: 90, fish: f, placed: [], bag: {}, dex: [] });
const island = (f: AquaFish[]): IslandState => { const st = createIsland("몽이", null, T0); return stow(st, tank(f), st.coins); };
const cm = (id: number, family: string, n: number, grade: number, extra = {}) => ({ id, family, stage: 2 as const, cm: n, grade, ...extra });

test("시키면 사냥하는 종은 범고래 · 북극곰뿐이고, 저절로 사냥하는 표에는 들어가지 않는다", () => {
  const keys = new Set(FAMILIES.map((f) => f.key));
  assert.deepEqual([...HUNT_CALLERS].sort(), ["orca", "polar_bear"]);
  for (const k of HUNT_CALLERS) { assert.ok(keys.has(k), k); assert.ok(!PREDATORS.has(k), `${k} 는 배고파도 저절로는 안 먹는다`); }
});

test("제일 약한 놈 — 등급 → 몸집 → 먼저 들어온 순서, 물고기 차례를 섞어도 같다", () => {
  const orca = cm(1, "orca", 650, 6);
  const list = [cm(5, "koi", 60, 5), cm(4, "guppy", 5, 0), cm(3, "guppy", 4, 0), cm(2, "guppy", 4, 0), cm(6, "medaka", 2, 1)];
  assert.equal(weakestPrey(orca, list)?.id, 2);
  assert.equal(weakestPrey(orca, [...list].reverse())?.id, 2);
  assert.equal(weakestPrey(orca, list.filter((f) => f.grade > 0))?.id, 6, "등급이 먼저다");
  assert.equal(weakestPrey(orca, []), null);
});

test("안 먹히는 것 — 큰 몸 · 같은 종 · 왕관 · 이무기 · 빨판상어 · 이벤트 개체, 새끼는 사냥을 못 한다", () => {
  const orca = cm(1, "orca", 650, 6);
  assert.ok(canHuntDown(orca, cm(2, "guppy", 5, 0)));
  assert.ok(!canHuntDown(orca, cm(2, "whale_shark", 1200, 6)));
  assert.ok(!canHuntDown(orca, cm(2, "orca", 200, 6)));
  assert.ok(!canHuntDown(orca, cm(2, "guppy", 5, 0, { crown: "돌쇠" })));
  for (const k of ["water_imugi", "live_sharksucker", "kappa", "yujin"]) assert.ok(!canHuntDown(orca, cm(2, k, 50, 0)), k);
  // 이무기의 못 여덟 종은 담길 확률 2% — 하나도 안 먹힌다
  const pond = FAMILIES.filter((f) => isImugiFamily(f.key)); assert.equal(pond.length, 8);
  for (const { key } of pond) assert.equal(weakestPrey(orca, [cm(2, key, 5, 0)]), null, key);
  assert.ok(!canHuntDown({ ...orca, stage: 0 }, cm(2, "guppy", 5, 0)));
  assert.ok(!canHuntDown(cm(1, "great_white", 500, 5), cm(2, "guppy", 5, 0)), "다른 사냥꾼은 시킬 수 없다");
});

test("누르면 보여 준 한 마리가 사라지고 소식 · 추모가 남는다 — 하루 3번, 다음 날 다시", () => {
  let st = island([fish(1, "orca", 650), ...[2, 3, 4, 5, 6].map((id) => fish(id, "guppy", id))]);
  for (let k = 0; k < HUNT_CALLS_PER_DAY; k++) {
    const prey = huntTarget(aquaOf(st), 1)!;
    assert.equal(prey.id, k + 2);
    const r = huntNow(st, 1, prey.id, T0 + k * 1000);
    assert.ok(r.ok, r.ok ? "" : r.reason); if (!r.ok) return;
    st = r.state;
    const a = aquaOf(st), n = a.news!.at(-1)!;
    assert.ok(!a.fish.some((f) => f.id === prey.id), "정말로 사라진다");
    assert.equal(n.ate?.id, prey.id); assert.equal(n.id, 1);
  }
  assert.equal(st.coins, island([]).coins, "하트는 오가지 않는다");
  const full = huntNow(st, 1, 5, T0 + 9000);
  assert.ok(!full.ok && /배가 불러요/.test(full.reason));
  assert.equal(huntCallsLeft(st, 1, kstDate(T0)), 0);
  const next = huntNow(st, 1, 5, T0 + DAY);
  assert.ok(next.ok); if (next.ok) assert.equal(huntCallsLeft(next.state, 1, kstDate(T0 + DAY)), HUNT_CALLS_PER_DAY - 1);
});

test("그 사이 더 약한 물고기가 들어왔으면 먹지 않고 다시 묻는다 · 횟수도 안 준다", () => {
  const st = island([fish(1, "polar_bear", 250), fish(2, "guppy", 5), fish(3, "guppy", 3)]);
  const r = huntNow(st, 1, 2, T0);
  assert.ok(!r.ok && /다시 봐/.test(r.reason));
  assert.equal(huntCallsLeft(st, 1, kstDate(T0)), HUNT_CALLS_PER_DAY);
  assert.ok(!huntNow(st, 2, 3, T0).ok, "사냥꾼이 아닌 물고기");
  assert.ok(!huntNow(island([fish(1, "orca", 650, { stage: 0 }), fish(2, "guppy", 5)]), 1, 2, T0).ok, "새끼");
});

test("횟수 칸 — 사냥꾼마다 따로 · 날짜를 되돌려도 안 열린다 · 이상한 저장값은 버린다", () => {
  const st = { aquaHunt: { day: "2026-12-28", n: { 1: 3, 2: 1, x: 9, 3: -1, 4: "2" } } };
  assert.equal(huntCallsLeft(st, 1, "2026-12-28"), 0);
  assert.equal(huntCallsLeft(st, 2, "2026-12-28"), 2);
  assert.equal(huntCallsLeft(st, 1, "2026-12-27"), 0, "폰 날짜를 어제로 돌려도 그대로");
  assert.equal(huntCallsLeft(st, 1, "2026-12-29"), 3);
  assert.deepEqual(huntLogOf(st).n, { 1: 3, 2: 1 });
  for (const bad of [undefined, null, 3, [], { day: 1, n: [] }]) assert.equal(huntCallsLeft({ aquaHunt: bad } as never, 1, "2026-12-28"), 3);
});

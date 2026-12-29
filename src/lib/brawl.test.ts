import { test } from "node:test";
import assert from "node:assert/strict";
import { FIGHT_KEEP, FIGHT_SINCE, FIGHT_SLOTS, armsOf, canRival, fightPairs, isArmed, isEasyPrey, isShielded, nextFightTime, pickFight, settleFight, winOdds, type Fighter } from "./brawl.ts";
import { FAMILIES } from "./aquarium.ts";
import { DAY_MS } from "./predation.ts";

const f = (id: number, family: string, cm: number, stage: 0 | 1 | 2 = 2, more: Partial<Fighter> = {}): Fighter => ({ id, family, cm, stage, grade: 3, ...more });

test("승산 — 큰 쪽 · 무기 있는 쪽이 유리하고, 둘을 더하면 1 이며, 0 이나 1 은 없다", () => {
  const orca = f(1, "orca", 650), shark = f(2, "great_white", 480), whale = f(3, "blue_whale", 2500), bear = f(4, "polar_bear", 250), walrus = f(5, "walrus", 330), cow = f(6, "manatee", 350);
  assert.ok(Math.abs(winOdds(orca, shark) + winOdds(shark, orca) - 1) < 1e-9);
  assert.ok(winOdds(orca, shark) > 0.6 && winOdds(orca, shark) < 0.8, `범고래 : 백상아리 ${winOdds(orca, shark)}`);
  assert.ok(winOdds(orca, whale) < 0.2, "혼자서 대왕고래는 목숨을 건 도전");
  assert.ok(winOdds(bear, walrus) > 0.3 && winOdds(bear, walrus) < 0.55, "북극곰 : 바다코끼리는 팽팽");
  assert.equal(winOdds(bear, cow), 1, "순한 매너티는 몸이 커도 못 이긴다"); assert.equal(winOdds(cow, bear), 0);
  assert.ok(winOdds(orca, f(9, "orca", 640, 1)) > 0.55, "어린 쪽은 힘이 덜 여물었다");
  for (const a of [orca, shark, whale, bear, walrus]) for (const b of [orca, shark, whale, bear, walrus]) { const p = winOdds(a, b); assert.ok(p >= 0.03 && p <= 0.97); }
});

test("무기 표의 종은 모두 진짜 계열이고, 순한 종은 이겨도 먹지 않는다", () => {
  const keys = new Set(FAMILIES.map((x) => x.key));
  for (const k of ["walrus", "sperm_whale", "sea_otter", "king_crab", "toothfish", "orca", "polar_bear", "pilot_whale"]) { assert.ok(keys.has(k), k); assert.ok(isArmed(k), k); }
  for (const k of ["manatee", "dugong", "blue_whale", "guppy", "sea_turtle"]) { assert.ok(keys.has(k), k); assert.ok(!isArmed(k), k); assert.ok(armsOf(k) < 1); }
});

test("보호받는 개체는 거는 쪽으로도 맞는 쪽으로도 싸우지 않는다", () => {
  const shark = f(1, "great_white", 200);
  for (const x of [f(2, "orca", 200, 2, { crown: "boss" }), f(3, "water_imugi", 200), f(4, "live_sharksucker", 200), f(5, "kappa", 150), f(6, "yujin", 165)]) {
    assert.ok(isShielded(x), x.family);
    assert.equal(canRival(shark, x), false, x.family); assert.equal(canRival(x, shark), false, x.family);
    assert.equal(fightPairs([shark, x, ...[7, 8, 9, 10, 11].map((i) => f(i, "guppy", 4))]).length, 0, x.family);
  }
});

test("맞수 — 치어 · 자기 자신 · 너무 큰 차이는 안 되고, 거는 쪽은 무기가 있어야 한다", () => {
  const a = f(1, "great_white", 300);
  assert.equal(canRival(a, a), false);
  assert.equal(canRival(a, f(2, "orca", 300, 0)), false);
  assert.equal(canRival(a, f(2, "orca", 800)), false);
  assert.equal(canRival(a, f(2, "manatee", 320)), true, "순한 종도 상대는 된다");
  assert.equal(canRival(f(2, "manatee", 320), a), false, "순한 종은 걸지 않는다");
  assert.ok(isEasyPrey(a, f(3, "guppy", 4)) && isEasyPrey(a, f(3, "orca", 290, 0)) && !isEasyPrey(a, f(3, "blue_whale", 700, 0)) && !isEasyPrey(a, f(3, "tiger_shark", 290)));
});

test("결과 — 차례를 바꿔도 같고, 다시 눌러도 같으며, 많이 돌리면 승산대로 이긴다", () => {
  const a = f(11, "orca", 650), b = f(12, "great_white", 480), p = winOdds(a, b);
  let won = 0; const N = 4000;
  for (let d = 0; d < N; d++) {
    const r = settleFight(a, b, d), q = settleFight(b, a, d);
    assert.equal(r.winner.id, q.winner.id); assert.equal(r.seed, q.seed);
    assert.notEqual(r.winner.id, r.loser.id);
    if (r.winner.id === a.id) { won++; assert.ok(Math.abs(r.odds - p) < 1e-9); }
  }
  assert.ok(Math.abs(won / N - p) < 0.03, `${won / N} : ${p}`);
  assert.ok([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].some((n) => settleFight(a, b, 5, n).winner.id !== settleFight(a, b, 5, 0).winner.id), "같은 날 다음 싸움은 다시 겨룬다");
});

test("저절로 — 하루 한두 번, 시작 날 전으로는 거슬러 가지 않고, 쪼개 물어도 같은 시각", () => {
  assert.equal(nextFightTime(FIGHT_SINCE - 9 * DAY_MS, FIGHT_SINCE), null);
  const end = FIGHT_SINCE + 60 * DAY_MS, all: number[] = [];
  for (let t = FIGHT_SINCE; ;) { const n = nextFightTime(t, end); if (!n) break; all.push(n.t); t = n.t; }
  assert.ok(all.length >= 60 && all.length <= 60 * FIGHT_SLOTS, `${all.length}`);
  const cut: number[] = [];
  for (let t = FIGHT_SINCE; t < end; t += 1_700_000) for (let q = t; ;) { const n = nextFightTime(q, Math.min(end, t + 1_700_000)); if (!n) break; cut.push(n.t); q = n.t; }
  assert.deepEqual(cut, all);
});

test("저절로 붙는 짝 — 다른 종 · 둘 다 무기 · 두 배 안쪽, 몇 마리 안 남은 수조는 조용하다", () => {
  const small = [21, 22, 23, 24].map((i) => f(i, "guppy", 4)), big = [f(1, "orca", 650), f(2, "great_white", 480), f(3, "manatee", 350), f(4, "great_white", 470), f(5, "piranha", 30)];
  const pairs = fightPairs([...big, ...small]);
  assert.deepEqual(pairs.map(([a, b]) => [a.id, b.id]), [[1, 2], [1, 4]]);
  assert.equal(fightPairs(big.slice(0, FIGHT_KEEP)).length, 0);
  assert.equal(pickFight(small, 3), null);
  assert.ok(pickFight([...big, ...small], 3));
});

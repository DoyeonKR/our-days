// 사냥시키기(2026-12-28 · 고르기 2026-12-29) — 고른 한 마리 · 큰 놈이면 싸움 · 하루 3번 · 소식과 추모가 남는다 · 저절로 일어나는 사냥은 그대로
import { test } from "node:test";
import assert from "node:assert/strict";
import { FAMILIES, aquaOf, eatenReplays, fightNow, huntChoices, huntNow, nextFight, rivalChoices, tickAqua, stow, type AquaFish, type AquaState } from "./aquarium.ts";
import { FIGHT_SINCE, fightNoteOf, nextFightTime } from "./brawl.ts";
import { HUNT_CALLERS, HUNT_CALLS_PER_DAY, huntCallsLeft, huntLogOf } from "./huntcall.ts";
import { isImugiFamily } from "./imugifamilies.ts";
import { PREDATORS } from "./predation.ts";
import { createIsland, type IslandState } from "./island.ts";
import { kstDate } from "./kst.ts";

const T0 = Date.UTC(2026, 11, 28, 3), DAY = 86_400_000;
const fish = (id: number, family: string, cm: number, extra: Partial<AquaFish> = {}): AquaFish => ({ id, family, stage: 2, growH: 0, goodH: 0, totalH: 0, adultCm: cm, ...extra });
const tank = (f: AquaFish[]): AquaState => ({ tank: 6, hunger: 100, water: 100, at: T0, nextId: 90, fish: f, placed: [], bag: {}, dex: [] });
const island = (f: AquaFish[]): IslandState => { const st = createIsland("몽이", null, T0); return stow(st, tank(f), st.coins); };

test("시키면 사냥하는 종은 범고래 · 북극곰뿐이고, 저절로 사냥하는 표에는 들어가지 않는다", () => {
  const keys = new Set(FAMILIES.map((f) => f.key));
  assert.deepEqual([...HUNT_CALLERS].sort(), ["orca", "polar_bear"]);
  for (const k of HUNT_CALLERS) { assert.ok(keys.has(k), k); assert.ok(!PREDATORS.has(k), `${k} 는 배고파도 저절로는 안 먹는다`); }
});

test("고를 수 있는 먹이 — 크기 상관없이 전부, 약한 것부터, 물고기 차례를 섞어도 같다", () => {
  const list = [fish(1, "orca", 650), fish(5, "koi", 60), fish(4, "guppy", 5), fish(3, "guppy", 4), fish(7, "blue_whale", 2500), fish(6, "great_white", 480), fish(8, "orca", 640)];
  const got = huntChoices({ fish: list }, 1);
  assert.deepEqual(got.map((x) => x.fish.id), huntChoices({ fish: [...list].reverse() }, 1).map((x) => x.fish.id));
  assert.deepEqual(got.map((x) => x.fish.id).sort(), [3, 4, 5, 6, 7, 8], "저 말고 전부");
  assert.deepEqual(got.slice(0, 2).map((x) => x.fish.id), [3, 4], "맨 앞은 제일 약한 놈 — 미리 골라 둔다");
  assert.ok(got.find((x) => x.fish.id === 5)!.odds === 1 && got.find((x) => x.fish.id === 6)!.odds < 1 && got.at(-1)!.fish.id === 7, "대왕고래가 가장 불리하다");
});

test("고를 수 없는 것 — 왕관 · 이무기 · 빨판상어 · 이벤트 개체, 새끼와 다른 종은 사냥을 못 시킨다", () => {
  const orca = fish(1, "orca", 650), ids = (f: AquaFish[], id = 1) => huntChoices({ fish: f }, id).map((x) => x.fish.id);
  assert.deepEqual(ids([orca, fish(2, "guppy", 5, { crown: "돌쇠" })]), []);
  for (const k of ["water_imugi", "live_sharksucker", "kappa", "yujin"]) assert.deepEqual(ids([orca, fish(2, k, 50)]), [], k);
  // 이무기의 못 여덟 종은 담길 확률 2% — 하나도 안 먹힌다
  const pond = FAMILIES.filter((f) => isImugiFamily(f.key)); assert.equal(pond.length, 8);
  for (const { key } of pond) assert.deepEqual(ids([orca, fish(2, key, 5)]), [], key);
  assert.deepEqual(ids([{ ...orca, stage: 0 }, fish(2, "guppy", 5)]), []);
  assert.deepEqual(ids([fish(1, "great_white", 500), fish(2, "guppy", 5)]), [], "다른 사냥꾼은 싸움만 붙일 수 있다");
});

test("큰 놈을 고르면 싸움 — 진 쪽이 사라지고, 누가 이기든 소식에 싸움이 남고, 취소했다 다시 눌러도 같다", () => {
  let lost = 0, won = 0;
  for (let day = 0; day < 24; day++) {
    const st = island([fish(1, "orca", 650), fish(2, "great_white", 480), fish(3, "guppy", 4)]), t = T0 + day * DAY;
    const r = huntNow(st, 1, 2, t), again = huntNow(st, 1, 2, t + 3_600_000);
    assert.ok(r.ok && again.ok); if (!r.ok || !again.ok) return;
    const n = aquaOf(r.state).news!.at(-1)!, m = aquaOf(again.state).news!.at(-1)!;
    assert.equal(n.ate!.id, m.ate!.id, "같은 날 같은 싸움은 결과가 정해져 있다");
    assert.deepEqual([n.id, n.ate!.id].sort(), [1, 2]);
    assert.ok(!aquaOf(r.state).fish.some((f) => f.id === n.ate!.id), "진 쪽은 정말로 사라진다");
    const note = fightNoteOf(n)!; assert.equal(note.by, 1); assert.ok(note.p >= 3 && note.p <= 97);
    assert.deepEqual(fightNoteOf(eatenReplays(aquaOf(r.state).news, t)[0]), note, "다시 보기에도 싸움으로");
    assert.equal(huntCallsLeft(r.state, 1, kstDate(t)), HUNT_CALLS_PER_DAY - 1);
    if (n.ate!.id === 1) lost++; else won++;
  }
  assert.ok(lost >= 1 && won > lost, `이김 ${won} · 짐 ${lost}`);
});

test("싸움 붙이기 — 무기 있는 물고기가 몸집이 비슷한 맞수에게, 하루 3번", () => {
  const list = [fish(1, "great_white", 480), fish(2, "hammerhead", 350), fish(3, "manatee", 350), fish(4, "guppy", 4), fish(5, "piranha", 30)];
  assert.deepEqual(rivalChoices({ fish: list }, 1).map((x) => x.fish.id), [3, 2]);
  assert.deepEqual(rivalChoices({ fish: list }, 3), [], "순한 종은 걸지 않는다");
  const st = island(list), r = fightNow(st, 1, 2, T0);
  assert.ok(r.ok); if (!r.ok) return;
  assert.equal(aquaOf(r.state).fish.length, 4); assert.equal(huntCallsLeft(r.state, 1, kstDate(T0)), 2);
  assert.ok(!fightNow(st, 1, 4, T0).ok && !fightNow(st, 1, 99, T0).ok && !fightNow(st, 3, 1, T0).ok);
});

test("저절로 나는 싸움 — 하루 한두 번, 안 보는 사이에도, 쪼개 정산해도 같은 물고기가 남는다", () => {
  const big = [fish(1, "orca", 650), fish(2, "great_white", 480), fish(3, "tiger_shark", 450), fish(4, "walrus", 330), fish(5, "hammerhead", 350), fish(6, "blue_shark", 280)];
  const a: AquaState = { ...tank([...big, ...[11, 12, 13, 14, 15, 16].map((id) => fish(id, "manta", 420))]), at: FIGHT_SINCE }; // 먹히지도 싸우지도 않는 큰 순한 종 — 배고픈 사냥 때문에 마릿수가 줄어 싸움이 멎지 않게
  const soon = nextFight(a, FIGHT_SINCE)!; assert.ok(soon.at > FIGHT_SINCE && soon.at <= FIGHT_SINCE + 3 * DAY && soon.a.id !== soon.b.id);
  const end = FIGHT_SINCE + 2 * DAY, once = tickAqua(a, end).a;
  let cut = a; for (let t = FIGHT_SINCE; t < end; t += 3_700_000) cut = tickAqua(cut, Math.min(end, t + 3_700_000)).a;
  assert.deepEqual(cut.fish.map((f) => f.id), once.fish.map((f) => f.id));
  const fights = once.news!.filter((n) => fightNoteOf(n));
  let due = 0; for (let q = FIGHT_SINCE; ;) { const n = nextFightTime(q, end); if (!n) break; due++; q = n.t; }
  assert.ok(due >= 2 && due <= 5 && fights.length === due, `이틀에 ${fights.length}번 · 정해진 때 ${due}번`);
  assert.equal(fights[0].at, soon.at, "미리 알린 때에"); assert.deepEqual([fights[0].id, fights[0].ate!.id].sort(), [soon.a.id, soon.b.id].sort());
  // 시작 날 전으로는 거슬러 싸우지 않는다(배고픈 사냥은 예전 그대로)
  assert.ok((tickAqua({ ...a, at: FIGHT_SINCE - 3 * DAY }, FIGHT_SINCE).a.news ?? []).every((n) => !fightNoteOf(n)));
});

test("누르면 보여 준 한 마리가 사라지고 소식 · 추모가 남는다 — 하루 3번, 다음 날 다시", () => {
  let st = island([fish(1, "orca", 650), ...[2, 3, 4, 5, 6].map((id) => fish(id, "guppy", id))]);
  for (let k = 0; k < HUNT_CALLS_PER_DAY; k++) {
    const prey = huntChoices(aquaOf(st), 1)[0].fish;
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

test("고른 먹이가 그 사이 사라졌으면 먹지 않고 다시 묻는다 · 횟수도 안 준다 · 더 약한 놈이 있어도 고른 놈을 먹는다", () => {
  const st = island([fish(1, "polar_bear", 250), fish(2, "guppy", 5), fish(3, "guppy", 3)]);
  const r = huntNow(st, 1, 9, T0);
  assert.ok(!r.ok && /다시 봐/.test(r.reason));
  assert.equal(huntCallsLeft(st, 1, kstDate(T0)), HUNT_CALLS_PER_DAY);
  const pick = huntNow(st, 1, 2, T0); assert.ok(pick.ok && aquaOf(pick.state).news!.at(-1)!.ate!.id === 2);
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

// 2026-11-03 낚시 네 기능 — 크기 기록 · 때 손님 · 주인 · 주간 원정. 그리고 같이 고친 버그 잠금.
import { EVENT_FISH, isEventFamily } from "./eventfish.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_FORMS, ALL_SPECIES, FAMILIES, FISH_BASE_CM, fishCm, aquaOf, familyOf, fishName, speciesOf } from "./aquarium.ts";
import { ACTIVE_IMUGI, isImugiFamily } from "./imugifamilies.ts";
import { rollImugi } from "./imugi.ts";
import { bossPhase } from "./fishing.ts";
import { BAITS, FRESH_FAMILIES, ORNAMENTAL_FAMILIES, RODS, SPOTS, poolFor, catchArt, catchTable, catchableCount, coinValue, recordCoins, bossCatch, bossLost, bossOpen, bossTune, bossWon, currentSpot, effectiveStats, expedFor, fishingOf, rollCatch, sellCatch, startFight, stepFight, storeBlock, tryStore } from "./fishing.ts";
import { BOSSES, BOSS_RETURN_DAYS, BOSS_TRIES, TIMED_CHANCE, TIMED_FISH, TIMED_ONLY, bossBeaten, bossBlock, bossHp, bossHurt, bossLeft, bossStarted, expedAdd, fishTimeOf, fishWxOf, kgOf, newExpedition, noteSize, rollCm, timedMatches, weekOf, type FishMoment } from "./fishingworld.ts";
import { createIsland, type IslandState } from "./island.ts";
import { fishLength } from "./aqua3d/world.ts";
import { FEVER_PITY, rollFever } from "./fishingfever.ts";
import { FISH_GLB } from "./aqua3d/glb.ts";
import { appCss } from "./cssfiles.ts";

const code = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const T0 = Date.UTC(2026, 10, 3, 3);
const TODAY = "2026-11-03";
const island = () => createIsland("a", null, T0) as IslandState;

test("크기 — 같은 물고기도 길이가 다르고, 대물은 드물다 · 다 큰 물고기가 치어보다 크다", () => {
  const all: number[] = [];
  for (let i = 0; i < 4000; i++) all.push(rollCatch(SPOTS.find((x) => x.key === "brook")!, 5, 0.4, i * 53 + 7, { bait: 0 }).cm ?? 0);
  assert.ok(new Set(all).size > 20, "길이가 고르게 갈린다");
  assert.ok(all.every((x) => x > 0));
  let big = 0;
  for (let i = 0; i < 4000; i++) if (rollCm("koi", 2, 5, 0.4, (i * 0.618) % 1, (i * 0.414) % 1) > 65 * 1.3) big++;
  assert.ok(big / 4000 < 0.12 && big > 0, `대물 ${big / 40}%`);
  assert.ok(rollCm("koi", 2, 0, 0, 0.5, 0.5) > rollCm("koi", 0, 0, 0, 0.5, 0.5));
  for (const f of FAMILIES.map((x) => x.key)) assert.ok(f in FISH_BASE_CM && Number.isFinite(FISH_BASE_CM[f]) && FISH_BASE_CM[f] > 0, `${f} 길이 표 빠짐`);
});
test("크기 — 길이를 더해도 물고기 뽑기 순서는 그대로다 · 쓰레기엔 길이가 없다", () => {
  const a = rollCatch(SPOTS.find((x) => x.key === "pond")!, 5, 0.4, 991, { bait: 2 });
  const { cm: _cm, ...rest } = a;
  assert.ok(_cm);
  assert.equal(rest.family, rollCatch(SPOTS.find((x) => x.key === "pond")!, 5, 0.4, 991, { bait: 2, junk: false }).family);
  for (let i = 0; i < 300; i++) {
    const c = rollCatch(SPOTS.find((x) => x.key === "brook")!, 1, 0.4, i * 11, { bait: 0, junk: true });
    if (c.junk) assert.equal(c.cm, undefined);
  }
});
test("크기 기록 — 첫 기록은 소식이 아니다 · 내 기록 경신 · 상대를 넘는 순간이 제일 큰 소식", () => {
  let r = noteSize({}, "koi", "a", 30);
  assert.equal(r.note, null);
  r = noteSize(r.book, "koi", "a", 40);
  assert.equal(r.note, "mine");
  assert.equal(noteSize(r.book, "koi", "a", 35).note, null);
  r = noteSize(r.book, "koi", "b", 20);
  assert.equal(r.note, null);
  assert.equal(noteSize(r.book, "koi", "b", 50).note, "top");
  assert.equal(r.book.koi.a, 40);
});
test("크기 기록 — 끌어올린 판이 사람별로 남는다", () => {
  const c = { ...rollCatch(SPOTS.find((x) => x.key === "brook")!, 5, 0.4, 5, { bait: 0 }), cm: 12.3 };
  const r = sellCatch(island(), c, TODAY, { who: "u1", couple: true });
  assert.ok(r.ok);
  if (r.ok) assert.equal(fishingOf(r.state).sizes[catchArt(c)].u1, 12.3);
});

test("때 — KST 로 나누고, 날씨 그림을 낚시 날씨로 옮긴다", () => {
  // 섬 시간(2026-11-26) — 섬의 하루 = 실제 2시간. KST 0시(= 섬 0시)에서 섬의 h 시는 h × 5분 뒤
  const g = (h: number) => Date.UTC(2026, 10, 2, 15) + h * 5 * 60_000;
  assert.equal(fishTimeOf(g(7)), "dawn");
  assert.equal(fishTimeOf(g(12)), "day");
  assert.equal(fishTimeOf(g(18)), "dusk");
  assert.equal(fishTimeOf(g(23)), "night");
  assert.equal(fishTimeOf(g(7) + 2 * 3_600_000), "dawn", "2시간 뒤 같은 때");
  assert.equal(fishWxOf("thunder"), "rain");
  assert.equal(fishWxOf("snow"), "snow");
  assert.equal(fishWxOf("sun"), "clear");
  assert.equal(fishWxOf("cloud"), null);
  assert.equal(fishWxOf(null), null);
});
test("때 손님 — 그 낚시터 계열의 품종이고, 그림 없는 새 물고기가 아니다 · 낚시터마다 있다", () => {
  for (const t of TIMED_FISH) {
    const spot = SPOTS.find((x) => x.key === t.spot);
    assert.ok(spot, t.spot);
    const onlyThen = TIMED_ONLY.has(t.species);
    assert.ok(onlyThen || spot!.pool.some(([k]) => familyOf(k)?.finals.some((x) => x.key === t.species)), `${t.species} 는 ${t.spot} 에 없다`);
    assert.ok(!onlyThen || !spot!.pool.some(([k]) => k === t.species), "이때만 오는 물고기는 pool 에 없다");
    assert.ok(speciesOf(t.species), t.species);
    assert.ok(t.time || t.wx || t.always);
    assert.ok(t.time !== "dawn", `${t.species} 새벽에만 오는 손님은 없앴다(2026-11-26)`);
  }
  for (const s of SPOTS) assert.ok(TIMED_FISH.some((t) => t.spot === s.key), s.key);
});
test("때 손님 — 때가 맞으면 약 10% 오고, 안 맞으면 다 큰 모습으로 절대 안 온다 · 미끼 상한을 넘지 않는다", () => {
  const spot = SPOTS.find((x) => x.key === "starsea")!;
  const night: FishMoment = { time: "night", wx: null }, day: FishMoment = { time: "day", wx: null };
  let hit = 0, leak = 0;
  for (let i = 0; i < 6000; i++) {
    if (rollCatch(spot, 5, 0.4, i * 41 + 3, { bait: 6, when: night }).species === "moon_jelly") hit++;
    if (rollCatch(spot, 40, 1, i * 41 + 3, { bait: 6, when: day, method: "lure" }).species === "moon_jelly") leak++;
  }
  assert.ok(Math.abs(hit / 6000 - TIMED_CHANCE) < 0.03, `${hit / 60}%`);
  assert.equal(leak, 0);
  const brook = SPOTS.find((x) => x.key === "brook")!;
  for (let i = 0; i < 3000; i++) assert.notEqual(rollCatch(brook, 5, 0.4, i * 7, { bait: 0, when: { time: "dawn", wx: null } }).species, "diamond_tetra", "지렁이로는 희귀가 안 문다");
  assert.ok(timedMatches({ wx: "rain" }, { time: "day", wx: "rain" }));
  assert.ok(!timedMatches({ wx: "rain" }, { time: "day", wx: null }), "날씨를 모르면 날씨 손님은 안 온다");
});

test("은어 · 메기 — 어릴 땐 늘 오고 다 큰 모습은 때에만 · 해파리 — 그때만 온다 · 미끼 규칙을 따른다", () => {
  const roll = (spot: string, bait: number, when: FishMoment, family: string, n = 6000) => {
    const out = { fry: 0, juv: 0, adult: 0 };
    for (let i = 0; i < n; i++) {
      const c = rollCatch(SPOTS.find((x) => x.key === spot)!, 5, 0.4, i * 71 + 5, { bait, when });
      if (c.family === family) out[c.stage === 0 ? "fry" : c.stage === 1 ? "juv" : "adult"]++;
    }
    return out;
  };
  assert.ok(roll("pond", 1, { time: "day", wx: "rain" }, "catfish").adult > 0);
  const clear = roll("pond", 1, { time: "day", wx: "clear" }, "catfish");
  assert.equal(clear.adult, 0, "비가 안 오면 다 큰 메기는 없다");
  assert.ok(clear.fry > 0, "어린 메기는 늘 온다");
  // 은어는 2026-11-26 부터 아무 때나(드물게) — 낮과 새벽이 같다
  const swDay = roll("seomjin", 0, { time: "day", wx: null }, "sweetfish").adult, swDawn = roll("seomjin", 0, { time: "dawn", wx: null }, "sweetfish").adult;
  assert.ok(swDay > 0 && swDay === swDawn, `${swDay} / ${swDawn}`);
  const night = roll("reef", 3, { time: "night", wx: null }, "jellyfish");
  assert.ok(night.fry > night.juv && night.juv > night.adult && night.adult > 0, JSON.stringify(night));
  const dusk = roll("reef", 3, { time: "dusk", wx: null }, "jellyfish");
  assert.equal(dusk.fry + dusk.juv + dusk.adult, 0, "밤이 아니면 해파리는 없다");
});

test("주인 — 낚시터마다 하나 · 품종이 그 계열이다 · 뒤로 갈수록 세다", () => {
  assert.deepEqual(BOSSES.map((b) => b.spot), SPOTS.map((s) => s.key));
  for (const b of BOSSES) {
    assert.ok(familyOf(b.family)?.finals.some((x) => x.key === b.species), b.key);
    assert.ok(b.level >= (SPOTS.find((s) => s.key === b.spot)?.minLevel ?? 0));
  }
  for (let i = 1; i < BOSSES.length; i++) assert.ok(BOSSES[i].difficulty > BOSSES[i - 1].difficulty);
});
test("주인 — 줄이 끊겨도 깎은 만큼 남고, 쉬면 조금만 되찾고, 도망쳐 멀어져도 체력이 차지 않는다", () => {
  let r = bossStarted(undefined, "a", TODAY);
  assert.equal(r.hp, 1);
  r = bossHurt(r, 0.3, TODAY);
  assert.equal(r.hp, 0.7);
  assert.equal(bossHurt(r, -0.2, TODAY).hp, 0.7, "멀어져도 그대로");
  assert.equal(bossLeft(0.7, 0.2, 1.3), 0.7, "멀어진 만큼 되찾지 않는다");
  assert.ok(Math.abs(bossLeft(0.7, 0.2, 0.5) - 0.6) < 1e-9);
  assert.ok(Math.abs(bossLeft(0.7, 0.2, 0) - 0.5) < 1e-9, "다 끌어와도 한 조각만");
  assert.ok(Math.abs(bossHp(r, "2026-11-05") - 0.78) < 1e-9);
  assert.equal(bossHp(r, TODAY), 0.7);
  assert.ok(bossHurt(r, 1, TODAY).hp > 0, "마지막은 끌어올려야 한다");
});
test("주인 — 한 사람이 하루 세 번 · 상대는 따로 센다 · 다음 날 다시 · 잡으면 쉬었다 온다", () => {
  const b = BOSSES[0];
  let s = island();
  s = { ...s, fishing: { ...fishingOf(s), level: 10 } };
  for (let i = 0; i < BOSS_TRIES; i++) {
    const got = bossOpen(s, b.key, "a", TODAY);
    assert.ok(got.ok);
    if (got.ok) s = got.state;
  }
  assert.equal(bossOpen(s, b.key, "a", TODAY).ok, false);
  assert.equal(bossOpen(s, b.key, "b", TODAY).ok, true, "상대는 따로");
  assert.equal(bossOpen(s, b.key, "a", "2026-11-04").ok, true);
  const before = s.coins;
  const w = bossWon(s, b.key, "a", TODAY);
  assert.ok(w.ok);
  if (w.ok) {
    assert.equal(w.state.coins, before + b.coins);
    const r = fishingOf(w.state).bosses[b.key];
    assert.equal(r.caught, 1);
    assert.equal(r.hp, 1);
    assert.match(bossBlock(b, r, 10, "z", TODAY) ?? "", new RegExp(`${BOSS_RETURN_DAYS}일 뒤`));
    assert.equal(bossBlock(b, r, 10, "z", "2026-11-10"), null);
    const again = bossWon(w.state, b.key, "a", "2026-11-10");
    if (again.ok) assert.equal(again.state.coins, w.state.coins + Math.round(b.coins / 4), "두 번째부턴 4분의 1");
  }
  assert.ok(bossBlock(b, undefined, 1, "a", TODAY));
  assert.equal(bossLost(island(), b.key, 0.5, TODAY).ok, false);
});
test("주인 — 왕관을 쓰고 수조에 들어온다 · 수조 단계가 낮아도 담긴다 · 이름에 드러난다", () => {
  const b = BOSSES[BOSSES.length - 1], c = bossCatch(b), s = island();
  assert.equal(storeBlock(s, c), null, "작은 수조여도 담긴다");
  const r = tryStore(s, c, 1, 0, T0, TODAY);
  assert.ok(r.ok);
  if (r.ok) {
    const f = aquaOf(r.state).fish[0];
    assert.equal(f.crown, b.name);
    assert.match(fishName(f), new RegExp(b.name));
    assert.ok(aquaOf(r.state).dex.includes(b.species), "도감에 오른다");
  }
});

/** 사람 흉내 — 0.28초 늦게 보고, 장력 0.7 이면 떼고 0.45 밑이면 누른다 · 차고 나가면 뗀다 */
function humanFight(key: string, seed: number, stats: { power: number; line: number }, hp = 1) {
  const b = BOSSES.find((x) => x.key === key)!;
  let tune = bossTune(b, stats, hp);
  let phase = bossPhase(hp);
  let f = startFight(seed, tune);
  let hold = true, delay = 0;
  const dt = 1 / 30;
  while (f.status === "on") {
    delay -= dt;
    if (delay <= 0) {
      delay = 0.28;
      const danger = f.surgeLeft > 0 && f.event === "surge";
      hold = !danger && (hold ? f.tension < 0.7 : f.tension < 0.45);
    }
    f = stepFight(f, dt, hold, tune);
    // 화면과 같이 — 판 도중 체력 눈금을 넘으면 화가 난다
    const p = bossPhase(bossLeft(hp, b.chunk, f.dist));
    if (p > phase) {
      phase = p;
      tune = bossTune(b, stats, p === 2 ? 0.2 : 0.5);
    }
  }
  return f;
}
test("주인 — 그 낚시터 수준의 장비로 며칠에 걸려 잡히고, 한 판에 끝나지 않는다", () => {
  const GEAR: Record<string, [number, number]> = { neuti: [0, 5], dammit: [1, 7], eunjasa: [1, 9], eoreum: [2, 10], dodam: [2, 11], simyeon: [5, 20], darwin: [5, 22], pokpung: [5, 23], dolsoe: [0, 3], hongryeon: [1, 6], geurimja: [2, 10], gwihyang: [1, 8], baetmeori: [2, 12], sanho: [2, 14], geomeun: [3, 16], munji: [4, 18], bingbyeok: [4, 19], byeol: [5, 20] };
  for (const b of BOSSES) {
    const [rod, pts] = GEAR[b.key];
    const stats = effectiveStats({ stats: { catch: 1, power: 1 + pts, line: 1 + pts, luck: 1 }, rod, net: 0 });
    let total = 0;
    const RUNS = 30;
    let oneShot = 0;
    for (let run = 0; run < RUNS; run++) {
      let hp = 1, fights = 0;
      while (hp > 0 && fights < 60) {
        fights++;
        const f = humanFight(b.key, run * 1009 + fights * 37, stats, hp);
        if (f.status === "landed" && bossLeft(hp, b.chunk, 0) <= 0) break;
        hp = Math.max(0.03, bossLeft(hp, b.chunk, f.dist));
      }
      total += fights;
      if (fights === 1) oneShot++;
    }
    const avg = total / RUNS;
    console.log(`  ${b.key} 평균 ${avg.toFixed(1)}판`);
    assert.ok(avg >= 5 && avg <= 24, `${b.key}: 평균 ${avg.toFixed(1)}판 (RODS ${RODS[rod].name})`);
    assert.equal(oneShot, 0, `${b.key}: 한 판에 ${oneShot}번`);
  }
});

test("원정 — 주가 월요일로 묶이고, 주가 바뀌면 새로 시작한다 · 주 중간엔 목표가 안 도망간다", () => {
  assert.equal(weekOf("2026-11-03"), "2026-11-02");
  assert.equal(weekOf("2026-11-08"), "2026-11-02");
  assert.equal(weekOf("2026-11-09"), "2026-11-09");
  const e = expedFor({ level: 1, exped: null }, TODAY, true);
  assert.equal(expedFor({ level: 40, exped: e }, "2026-11-05", true), e);
  assert.notEqual(expedFor({ level: 40, exped: e }, "2026-11-09", true).week, e.week);
});
test("원정 — 둘이 합쳐 채운다 · 다 채운 순간 한 번만 들어온다 · 둘 다 낚으면 마지막 보너스가 1.5배", () => {
  const play = (whos: string[]) => {
    let e = newExpedition("2026-11-02", 1, true, 0.001), coins = 0, big = 0;
    for (let i = 0; i < 60; i++) {
      const r = expedAdd(e, whos[i % whos.length], 0.01, `k${i % 8}`);
      e = r.e;
      coins += r.coins;
      big = Math.max(big, r.coins);
    }
    return { e, coins };
  };
  const both = play(["a", "b"]), solo = play(["a"]);
  assert.equal(both.e.done.length, 3);
  assert.ok(both.coins > solo.coins, "같이 간 맛");
  const again = expedAdd(both.e, "a", 1, "x");
  assert.equal(again.coins, 0, "다 채운 뒤엔 더 안 들어온다");
  assert.equal(both.e.by.a + both.e.by.b, 60);
});
test("원정 — 낚으면 게이지가 오르고, 쓰레기는 안 친다 · 다 채우면 하트가 더 들어온다", () => {
  let s = island();
  const f0 = fishingOf(s);
  s = { ...s, fishing: { ...f0, day: TODAY, dayCoins: 1500, exped: { ...newExpedition(weekOf(TODAY), 1, true, 0.001), count: 49 } } };
  const c = { ...rollCatch(SPOTS.find((x) => x.key === "brook")!, 5, 0.4, 5, { bait: 0 }), cm: 5 };
  const r = sellCatch(s, c, TODAY, { who: "a", couple: true });
  assert.ok(r.ok);
  if (r.ok) {
    assert.deepEqual(r.exped?.includes("count"), true);
    assert.ok(r.expedCoins! > 0);
    assert.ok(r.state.coins >= s.coins + r.coins + r.expedCoins!, "판매 하트 + 원정 하트");
    assert.equal(fishingOf(r.state).exped?.by.a, 1);
  }
});
test("원정 — 지금 낚시터로 한 주에 채울 만한 무게다", () => {
  for (const level of [1, 3, 7, 12, 18, 25, 32]) {
    const open = SPOTS.filter((x) => x.minLevel <= level);
    const spot = open[Math.max(0, open.length - 2)];
    const e = expedFor({ level, exped: null }, TODAY, true);
    let kg = 0;
    for (let i = 0; i < e.need.count; i++) kg += kgOf(rollCatch(spot, 5, 0.4, i * 131 + 9, { bait: BAITS.findIndex((b) => poolFor(spot, b.maxGrade).length > 0), eventDone: ["yujin", "kappa"] }).cm ?? 0);
    assert.ok(kg >= e.need.kg, `Lv.${level}: ${kg.toFixed(2)} < ${e.need.kg}`);
    assert.ok(kg < e.need.kg * 60, `Lv.${level}: 너무 쉽다 ${kg.toFixed(2)} / ${e.need.kg}`);
  }
});

test("버그 — 낚시터는 한 함수가 정하고, 연출도 그걸 본다", () => {
  const f = fishingOf({ fishing: { level: 12 } as never });
  assert.equal(currentSpot(f, "brook", TODAY).key, "brook");
  assert.equal(currentSpot(f, "starsea", TODAY).key, currentSpot(f, null, TODAY).key, "못 가는 곳을 골라 두면 기본값");
  const src = code("src/components/FishingGame.tsx");
  assert.match(src, /place = currentSpot\(cur, spotPick/);
  assert.match(src, /const spot = currentSpot\(fs, spotPick, today\)/);
  assert.match(src, /setSpotPick\(spot\.key\);/);
});
test("버그 — 판의 저장은 줄을 선다 · 확인창 동안 판이 멈춘다 · 쓰레기엔 피버가 없다 · 카드 버튼의 Enter 를 삼키지 않는다", () => {
  const src = code("src/components/FishingGame.tsx");
  // 집어등(2026-11-12)이 밤 판정(night)을 뒤에 붙였다 — 줄을 서는 저장(queued true)인지가 이 줄의 요점이다
  // 시즌 미션(2026-11-13)이 바나나킥 한 번을 같은 저장에 더하느라 make 를 블록으로 감쌌다 — 줄을 서는 저장(true)인지는 그대로 본다
  assert.match(src, /spendBait\(s, sp, m, key, kstDate\(t\), castM, night\);[\s\S]{0,160}?\}, true\)/);
  assert.match(src, /haulJunk\(s, c, kstDate\(t\)\), true\)/);
  assert.match(src, /if \(pausedRef\.current \|\| document\.hidden\) return;/);
  assert.match(src, /if \(pausedRef\.current \|\| document\.hidden\) timers\.current\.push/);
  assert.match(src, /if \(fishRef\.current\?\.junk \|\| fishRef\.current\?\.special\) return false;\s+const dry/, "쓰레기 · 특별한 것(편지 · 보물)엔 피버가 없다 — 모든 방식이 feverRoll 한 곳을 지난다");
  assert.equal(src.split("rollFever(").length - 1, 1, "뽑기는 한 곳");
  assert.match(src, /e\.target !== e\.currentTarget/);
  assert.match(src, /setInterval\(\(\) => setToday\(kstDate\(clock\(\)\)\), 60_000\)/);
  assert.doesNotMatch(src, /confirmDialog\(\{/, "확인창은 ask 로만 — 판을 멈춘다");
});

test("크기 혜택 — 내 기록을 넘기면 하트와 경험치 1.5배 · 첫 기록엔 없다 · 주인은 기록이 아니다", () => {
  const fish = (cm: number) => ({ ...rollCatch(SPOTS.find((x) => x.key === "brook")!, 5, 0.4, 5, { bait: 0 }), cm });
  const by = { who: "a", couple: false };
  const first = sellCatch(island(), fish(5), TODAY, by);
  assert.ok(first.ok);
  if (!first.ok) return;
  assert.equal(first.sizeCoins, 0);
  const full = { ...first.state, fishing: { ...fishingOf(first.state), day: TODAY, dayCoins: 1500 } };
  const bigger = sellCatch(full, fish(6), TODAY, by);
  assert.ok(bigger.ok);
  if (!bigger.ok) return;
  const c = fish(6);
  assert.equal(bigger.sizeCoins, recordCoins(c.difficulty));
  assert.ok(bigger.state.coins >= full.coins + recordCoins(c.difficulty), "기록 하트가 더 들어온다");
  const smaller = sellCatch(bigger.state, fish(5.5), TODAY, by);
  if (smaller.ok) assert.equal(smaller.sizeCoins, 0);
  const b = sellCatch(island(), bossCatch(BOSSES[0]), TODAY, by);
  if (b.ok) assert.deepEqual(fishingOf(b.state).sizes, {});
});
test("판매가 — 가장 싼 물고기도 미끼값의 두 배 넘게 받는다", () => {
  for (let i = 0; i < BAITS.length; i++) assert.ok(coinValue(Math.max(0, BAITS[i].maxGrade - 1)) >= (BAITS[i].price / BAITS[i].uses) * (i < 2 ? 2 : 0.9), BAITS[i].key);
});
test("소리는 전부 지웠다 · 커플 순위는 화면에 없다 · 크기 순위는 종류별 · 방문자 수는 서버가 가린다", () => {
  for (const f of ["src/components/FishingGame.tsx", "src/components/FishFever.tsx", "src/components/MergeGame.tsx", "src/components/AquariumGame.tsx", "src/components/GameHead.tsx"]) assert.doesNotMatch(code(f), /gamesound|sfx\(|SoundToggle/, f);
  const rank = code("src/components/FishRank.tsx");
  assert.doesNotMatch(rank, /setScope|커플/);
  assert.match(rank, /getFishSizeBoardAll\(\)/);
  const sql = readFileSync(join(process.cwd(), "supabase/migrations/20261103010000_daily_visits.sql"), "utf8");
  assert.match(sql, /revoke all on function public\.today_visitors\(\) from public, anon/);
  assert.doesNotMatch(sql + code("src/components/HomeWorld.tsx") + code("src/lib/visits.ts"), /naver\.com/, "공개 레포에 이메일을 적지 않는다");
});
test("결과 카드 — 두 버튼이 떨어져 있고 터치 면이 안 겹친다 · 누른 쪽이 밝아진다", () => {
  const css = appCss();
  assert.match(css, /\.fish-choice \.tap::after \{ display: none; \}/);
  assert.match(css, /\.fish-choice \{[^}]*gap: 14px/);
  assert.match(code("src/components/FishingGame.tsx"), /picked-\$\{picked\}/);
});

test("몸집 — 잡은 cm 가 어항 크기가 된다 · 더 긴 물고기가 더 크다 · 자라면 커진다 · 수조를 넘지 않는다", () => {
  assert.ok(fishLength(950) >= fishLength(5) * 3.5, "고래상어는 구피의 3.5배 이상");
  assert.ok(fishLength(1600) <= 5.4, "대물도 수조 폭의 절반 안");
  assert.ok(fishLength(1.5) >= 0.45, "치어도 집을 수 있다");
  for (const [a, b] of [[1.7, 2], [5, 6], [22, 30], [65, 90], [220, 280], [420, 950]]) assert.ok(fishLength(a) < fishLength(b), `${a} < ${b}`);
  // 어항에 넣으면 잡은 길이가 남고, 자라면 함께 커진다
  const c = { ...rollCatch(SPOTS.find((x) => x.key === "brook")!, 5, 0.4, 5, { bait: 0 }), stage: 0 as const, species: undefined, cm: 2.5 };
  const r = tryStore(island(), c, 1, 0, T0, TODAY);
  assert.ok(r.ok);
  if (r.ok) {
    const f = aquaOf(r.state).fish[0];
    assert.equal(fishCm(f), 2.5, "넣을 때의 길이 그대로");
    assert.equal(fishCm({ ...f, stage: 2 }), 6.3, "다 크면 2.5배");
    assert.ok(fishLength(fishCm({ ...f, stage: 2 })) > fishLength(fishCm(f)));
  }
  assert.equal(fishCm({ family: "koi", stage: 2 }), 65, "옛 물고기는 보통 크기");
  // 2026-11-19 — 그려지는 몸은 실제 비율(realLength), 헤엄 길은 둘 중 큰 쪽
  assert.match(code("src/lib/aqua3d/scene.ts"), /cm=fishCm\(f\),drawn=realLength\(cm\),length=Math\.max\(fishLength\(cm,f\.family\),drawn\)/);
});
test("잡을 수 있는 물고기 — 실제 뽑기로 잰 표 · 때 손님이 때에만 · 합이 100% · 버튼 숫자와 맞다 · 화면에 있다", () => {
  const spot = SPOTS.find((s) => s.key === "reef")!;
  const dry = catchTable(spot, 5, 2, "float", { time: "dusk", wx: "clear" });
  const wet = catchTable(spot, 5, 2, "float", { time: "night", wx: "clear" });
  assert.ok(Math.abs(dry.reduce((n, r) => n + r.chance, 0) - 1) < 1e-9);
  assert.ok(!dry.some((r) => r.family === "jellyfish"));
  assert.ok(wet.some((r) => r.family === "jellyfish" && r.chance > 0.05));
  assert.equal(catchableCount(spot, 2, { time: "dusk", wx: "clear" }), dry.length);
  assert.equal(catchableCount(spot, 2, { time: "night", wx: "clear" }), wet.length);
  const src = code("src/components/FishingGame.tsx");
  assert.match(src, /setWorldSheet\("fish"\)/);
  assert.match(src, /<FishListSheet/);
  const panel = code("src/components/FishingPanels.tsx");
  for (const f of FAMILIES) assert.ok(SPOTS.some((s) => s.pool.some(([k]) => k === f.key)) || TIMED_FISH.some((t) => t.species === f.key) || EVENT_FISH.some((e) => e.species === f.key) || isImugiFamily(f.key), f.key);
  assert.match(panel, /모든 물고기/);
});

test("모든 어종 — 376종이 도감에 있고, 낚시터에서 실제로 잡히고, 상어 · 횟감이 빠지지 않는다", () => {
  assert.equal(ALL_SPECIES.length, 376); // 240 + 이무기의 못 8(2026-12-09) + 듀공 + 낚시터마다 더한 113(2026-12-28) + 폴스만 14(2026-12-31)
  for (const k of ["nurse_shark", "leopard_shark", "blue_shark", "hammerhead", "great_white", "megamouth", "flounder", "rockfish", "sea_bream", "sea_bass", "salmon", "yellowtail", "croaker", "striped_jack"]) {
    assert.ok(speciesOf(k), k);
    assert.ok(SPOTS.some((s) => s.pool.some(([f]) => f === k)), k);
  }
  const seen = new Set<string>();
  for (const spot of SPOTS) for (let i = 0; i < 12000; i++) seen.add(rollCatch(spot, 20, 0.6, i * 97 + 3, { bait: BAITS.length - 1 }).family);
  for (const s of SPOTS) for (const [k] of s.pool) assert.ok(seen.has(k), `${k} 가 안 잡힌다`);
  assert.doesNotMatch(code("src/components/FishRank.tsx"), /SPOTS/);
});

test("모델 하나 = 물고기 하나 — 1,056폼이 도감에 있고, 낚시로 전부 만날 수 있다", () => {
  assert.equal(ALL_FORMS.length, 1056); // 648 + 이무기의 못 8 × 3 + 듀공 3 + 낚시터마다 더한 113 × 3 + 폴스만 14 × 3
  assert.equal(new Set(ALL_FORMS.map((x) => x.key)).size, 1056);
  for (const f of ALL_FORMS) if (f.family !== "sea_turtle") assert.ok(FISH_GLB.has(f.key), f.key);
  const seen = new Set<string>();
  const times = ["dawn", "day", "dusk", "night"] as const, wxs = ["rain", "snow", "clear", null] as const;
  // 시간 · 날씨 조합마다 다른 seed — 같은 seed 2,500개를 되풀이하면(때 손님만 달라진다) 드문 계열의 치어를 놓쳤다(2026-11-14 귀한 몫을 다시 맞춘 뒤)
  let combo = 0;
  for (const spot of SPOTS) for (const time of times) for (const wx of wxs) { combo++; for (let i = 0; i < 2500; i++) {
    const seed = i * 113 + 7 + combo * 1_000_003;
    seen.add(catchArt(rollCatch(spot, 40, 1, seed, { bait: BAITS.length - 1, method: "lure", when: { time, wx } })));
    seen.add(catchArt(rollCatch(spot, 1, 0.4, seed, { bait: BAITS.length - 1, when: { time, wx } })));
  } }
  // 이무기의 못(SPOTS 밖) — 부적 솜씨를 바꿔 가며
  for (let i = 0; i < 20000; i++) { const c = rollImugi(i * 131 + 11, (i % 11) / 10, 0.5, 20); if (c) seen.add(catchArt(c)); }
  const missing = ALL_FORMS.filter((x) => !seen.has(x.key)).map((x) => x.key);
  assert.deepEqual(missing, [], "낚시로 못 만나는 모습");
});
test("다 큰 모습이 예전보다 자주 온다 · 첫 낚시터부터 원래 네 계열 + 새 흔한 다섯 — 그래도 치어가 가장 많다", () => {
  let adult = 0, fry = 0;
  const fams = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const c = rollCatch(SPOTS.find((x) => x.key === "brook")!, 1, 0.4, i * 89 + 3, { bait: 0 });
    if (!isEventFamily(c.family)) fams.add(c.family); // 이벤트 물고기(유진 — 청계천 0.1%)는 따로 센다
    if (c.stage === 2) adult++;
    if (c.stage === 0) fry++;
  }
  assert.ok(adult / 6000 > 0.05 && adult / 6000 < 0.14, String(adult / 6000));
  assert.ok(fry > adult * 4);
  // 2026-12-28 청계천에 흔함 · 보통 다섯(참붕어 · 돌고기 · 밀어 · 몰개 · 민물검정망둑)이 더해졌다 — 고급 셋은 시작 미끼로 안 나온다
  assert.equal(fams.size, 9);
});
test("피버 — 오래 안 나오면 꼭 나온다 · 평소엔 3%", () => {
  assert.equal(rollFever(0.5, FEVER_PITY - 1), false);
  assert.equal(rollFever(0.5, FEVER_PITY), true);
  assert.equal(rollFever(0.02), true);
  assert.equal(rollFever(0.04), false);
  const src = code("src/components/FishingGame.tsx");
  assert.match(src, /logDebug\("fever_start"/);
});
test("미끼 — 낚시 화면이 실제 미끼 그림을 쓴다", () => {
  const src = code("src/components/FishingGame.tsx");
  assert.match(src, /fish-loadout-icon"><BaitIcon k=\{bait\.key\}/);
  assert.match(src, /bait: currentBait\(/);
  assert.match(code("src/lib/fishingfx.ts"), /this\.drawBait\(c, this\.hang\.x/);
});

test("낚시터 — 전부 실제 한국 지역 · 강과 늪엔 민물고기만 · 바다엔 바닷물고기만 · 때 손님도 같다", () => {
  const isFresh = (spot: string) => SPOTS.find((s) => s.key === spot)!.water !== "sea";
  for (const s of SPOTS) {
    assert.doesNotMatch(s.name, /별의 바다|열대 강|동네 개울|먼 바다/, s.name);
    if (s.water === "wetland" || (s.water === "river" && s.key !== "brook")) for (const [k] of s.pool) assert.ok(!ORNAMENTAL_FAMILIES.has(k), `${s.name}: ${k} 는 관상어다`);
    for (const [k] of s.pool) assert.equal(FRESH_FAMILIES.has(k), isFresh(s.key), `${s.name}: ${k}`);
  }
  for (const t of TIMED_FISH) {
    const f = FAMILIES.find((x) => x.finals.some((y) => y.key === t.species))!;
    assert.equal(FRESH_FAMILIES.has(f.key), isFresh(t.spot), `${t.spot}: ${t.species}`);
  }
  for (const b of BOSSES) assert.equal(FRESH_FAMILIES.has(b.family), isFresh(b.spot), b.key);
  for (const k of FRESH_FAMILIES) assert.ok(familyOf(k), k);
  assert.ok(SPOTS.some((s) => s.water === "wetland") && SPOTS.some((s) => s.water === "river") && SPOTS.some((s) => s.water === "sea"));
});

test("주인 — 체력이 3분의 2 · 3분의 1 밑이면 화가 나서 더 자주 · 세게 차고 나간다(예고는 그대로)", () => {
  const b = BOSSES[3], st = { power: 8, line: 8 };
  assert.equal(bossPhase(1), 0);
  assert.equal(bossPhase(0.5), 1);
  assert.equal(bossPhase(0.2), 2);
  const t0 = bossTune(b, st, 1), t1 = bossTune(b, st, 0.5), t2 = bossTune(b, st, 0.2);
  assert.ok(t1.surgeEvery < t0.surgeEvery && t2.surgeEvery < t1.surgeEvery);
  assert.ok(t1.surgePull > t0.surgePull && t2.surgePull > t1.surgePull);
  assert.equal(t2.warn, t0.warn, "대처할 틈은 같다");
});

test("낚시터 화면 — 같은 부모 안의 key 는 숫자만 쓰지 않는다(던진 거리 · 도장 · 주인 등장이 겹치면 React 가 DOM 을 지우지 못하고 쌓았다)", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../components/FishingGame.tsx", import.meta.url), "utf8");
  for (const bad of ["key={thrown.id}", "key={stamp.id}", "key={bossIntro}"]) assert.ok(!src.includes(bad), bad);
  for (const good of ["key={`throw-", "key={`stamp-", "key={`boss-intro-"]) assert.ok(src.includes(good), good);
});

test("커플 레이드 — 사람마다 깎은 몫이 쌓이고, 오늘 둘 다 겨루면 협공 1.5배, 잡으면 마지막 일격과 몫이 남고 다음 출현은 새로", async () => {
  const { bossChunk, bossDuo, BOSS_DUO } = await import("./fishingworld.ts");
  const b = BOSSES[0];
  let r = bossStarted(undefined, "a", TODAY);
  assert.equal(bossDuo(r, "a", TODAY), false, "혼자면 협공 없음");
  assert.equal(bossChunk(b, r, "a", TODAY), b.chunk);
  r = bossHurt(r, 0.2, TODAY, "a");
  assert.ok(Math.abs((r.dmg?.a ?? 0) - 0.2) < 1e-9);
  r = bossStarted(r, "b", TODAY);
  assert.equal(bossDuo(r, "a", TODAY), true, "상대가 오늘 겨뤘다");
  assert.ok(Math.abs(bossChunk(b, r, "a", TODAY) - b.chunk * BOSS_DUO) < 1e-9);
  assert.equal(bossDuo(r, "a", "2026-11-04"), false, "어제 겨룬 건 안 센다");
  r = bossHurt(r, 0.3, TODAY, "b");
  assert.ok(Math.abs((r.dmg?.b ?? 0) - 0.3) < 1e-9);
  assert.equal(r.log?.length, 2);
  const w = bossBeaten(r, "a", TODAY);
  assert.equal(w.last?.by, "a");
  assert.ok(Math.abs((w.last?.dmg.a ?? 0) - 0.7) < 1e-9, "마지막 일격이 남은 체력을 가져간다");
  assert.ok(Math.abs(Object.values(w.last!.dmg).reduce((x, y) => x + y, 0) - 1) < 1e-9, "몫의 합은 1");
  assert.deepEqual(w.dmg, {}, "다음 출현은 새로");
  assert.ok(w.log!.at(-1)!.fin);
  for (let i = 0; i < 12; i++) r = bossHurt(r, 0.01, TODAY, "a");
  assert.ok((r.log?.length ?? 0) <= 8, "기록은 8줄까지");
});

// 2026-11-26 [사용자: "새벽에만 잡히는 생물 없애주고 대신 확률을 반 이상 낮춰줘 … 날씨도 너무 제한적이라 … 어플 안의 별도의 시간이나 날씨"]
test("새벽 손님은 아무 때나 — 한 번 던질 때의 몫이 예전 새벽의 절반 아래 · 다른 손님 몫은 그대로", async () => {
  const { ALWAYS_CHANCE, ALWAYS_SIDE_CHANCE, TIMED_SIDE_CHANCE } = await import("./fishingworld.ts");
  assert.ok(ALWAYS_CHANCE <= TIMED_CHANCE * 0.5 && ALWAYS_SIDE_CHANCE <= TIMED_SIDE_CHANCE * 0.5);
  const always = TIMED_FISH.filter((t) => t.always);
  assert.ok(always.length >= 15);
  for (const t of always) {
    const spot = SPOTS.find((x) => x.key === t.spot)!;
    const n = 6000, hit = (when: FishMoment) => { let k = 0; for (let i = 0; i < n; i++) if (rollCatch(spot, 5, 0.4, i * 41 + 7, { bait: BAITS.length - 1, when }).species === t.species) k++; return k / n; };
    const a = hit({ time: "day", wx: null }), b = hit({ time: "night", wx: "rain" });
    const band = t.side ? TIMED_SIDE_CHANCE : TIMED_CHANCE;
    assert.ok(a > 0 && b > 0, `${t.species} 낮 · 밤 모두 온다 (${a} / ${b})`);
    assert.ok(a < band * 0.5, `${t.species} ${(a * 100).toFixed(2)}% — 예전 새벽 칸 ${band * 100}% 의 절반 아래`);
  }
  // 원래 손님(밤 · 비 손님)의 몫은 always 가 생겨도 그대로 — 문섬 비 오는 밤 해파리 5%
  const reef = SPOTS.find((x) => x.key === "reef")!;
  let j = 0; for (let i = 0; i < 8000; i++) if (rollCatch(reef, 5, 0.4, i * 41 + 7, { bait: BAITS.length - 1, when: { time: "night", wx: "rain" } }).family === "jellyfish") j++;
  assert.ok(Math.abs(j / 8000 - TIMED_CHANCE / 2) < 0.015, `해파리 ${j / 8000}`);
});
test("섬 날씨 — 20분마다 바뀌고 같은 시각이면 같다 · 비 · 눈 · 맑음이 하루에 여러 번 온다", async () => {
  const { gameWxAt, gameWxNext, GAME_WX_MS } = await import("./fishingworld.ts");
  const t0 = Date.UTC(2026, 10, 26, 3, 0, 0);
  assert.equal(gameWxAt(t0), gameWxAt(t0 + 60_000));
  const day: Record<string, number> = {};
  for (let i = 0; i < 72; i++) { const w = String(gameWxAt(t0 + i * GAME_WX_MS)); day[w] = (day[w] ?? 0) + 1; }
  for (const w of ["clear", "rain", "snow", "null"]) assert.ok((day[w] ?? 0) >= 3, `하루에 ${w} ${day[w] ?? 0}칸`);
  const cnt: Record<string, number> = {};
  for (let i = 0; i < 20000; i++) { const w = String(gameWxAt(t0 + i * GAME_WX_MS)); cnt[w] = (cnt[w] ?? 0) + 1; }
  assert.ok(Math.abs(cnt.snow / 20000 - 0.15) < 0.02 && Math.abs(cnt.rain / 20000 - 0.2) < 0.02, JSON.stringify(cnt));
  const nx = gameWxNext(t0);
  assert.ok(nx.at > t0 && nx.wx !== gameWxAt(t0) && gameWxAt(nx.at - 1) === gameWxAt(t0));
});
test("섬 시간 — 2시간마다 하루가 돌고 해질녘 · 밤이 매번 온다 · 다음 때를 알려준다", async () => {
  const { GAME_DAY_MS, gameTimeNext, lightNight } = await import("./fishingworld.ts");
  assert.equal(GAME_DAY_MS, 2 * 3_600_000);
  const t0 = Date.UTC(2026, 10, 26, 3, 7);
  const seen: Record<string, number> = {};
  for (let m = 0; m < 120; m++) { const k = fishTimeOf(t0 + m * 60_000); seen[k] = (seen[k] ?? 0) + 1; }
  assert.deepEqual(seen, { dawn: 15, day: 45, dusk: 15, night: 45 });
  for (let m = 0; m < 240; m += 7) {
    const now = t0 + m * 60_000, nx = gameTimeNext(now);
    assert.ok(nx.at > now && nx.at - now <= 45 * 60_000 + 1, `${m}분`);
    assert.notEqual(nx.time, fishTimeOf(now));
    assert.equal(fishTimeOf(nx.at + 1000), nx.time);
    assert.equal(fishTimeOf(nx.at - 1000), fishTimeOf(now));
  }
  let lit = 0; for (let m = 0; m < 120; m++) if (lightNight(t0 + m * 60_000)) lit++;
  assert.equal(lit, 50, "집어등 밤은 섬의 19 ~ 5시 = 2시간에 50분");
});
// 2026-11-26 [사용자: "북극곰은 왜 안보여 ? 모든물고기 목록에"] — '모든 물고기' 목록(낚시터 pool + 때 손님 + 이벤트)이 모든 계열을 담는다
test("모든 물고기 목록 — 모든 계열이 어느 낚시터 칸엔가 나온다(북극곰 · 갓파 포함)", () => {
  const listed = new Set([...SPOTS.flatMap((s) => s.pool.map(([k]) => k)), ...TIMED_FISH.filter((t) => FAMILIES.some((f) => f.key === t.species)).map((t) => t.species), ...EVENT_FISH.map((e) => e.species), ...ACTIVE_IMUGI.map((f) => f.key)]);
  for (const f of FAMILIES) assert.ok(listed.has(f.key), `${f.key} 가 목록에 없다`);
  assert.ok(listed.has("polar_bear") && listed.has("kappa"));
  const panels = readFileSync(join(process.cwd(), "src/components/FishingPanels.tsx"), "utf8");
  assert.ok(panels.includes("...events.map((e) => e.species)"), "이벤트 물고기를 목록에 넣는다");
  assert.ok(panels.includes("ACTIVE_IMUGI.map((f) => f.key)"), "이무기의 못 개체를 목록에 넣는다");
});

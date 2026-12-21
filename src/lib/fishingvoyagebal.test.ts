/* 바다 낚시 밸런스(2026-12-21 [사용자: "이제 낚시 관련해서 검토해봐" → "밸런스까지 전부"]).
 *  · 화면 안내("초록 빠르기로")대로만 감으면 첫 물고기부터 줄이 끊겼다 → 레벨에 맞게 능력치를 찍은 사람은 안내대로 감아 낚는다
 *  · 능력치를 안 찍은 사람은 울릉도부터 서두르는 손으로 못 낚는다(능력치가 의미 있게)
 *  · 가망 없는 싸움은 2분을 끌지 않고 15초 만에 놓아 준다
 *  · 새로 열린 낚시터가 앞 곳보다 1분에 버는 하트가 적지 않다
 *  · 유진(이벤트)은 팔면 30 하트 — 청계천만 돌며 버는 길을 막는다(낚일 확률 · 담기 확률은 그대로) */
import test from "node:test";
import assert from "node:assert/strict";
import { SPOTS, baitIndex, buyNet, buyRod, catchValue, fishingOf, rollCatch, spendPoint, spotMinBait, startSpin, waitPlan, type FishCatch } from "./fishing.ts";
import { EVENT_FISH } from "./eventfish.ts";
import { gearStats } from "./fishlooks.ts";
import { createIsland, type IslandState } from "./island.ts";
import { LOST_LINE, STALL_S, charge, tense, idleRound, reelBand, release, stepRound, strike, type Round } from "./voyageround.ts";

/** 그 레벨의 보통 사람 — 포인트를 힘 · 줄에 반반, 레벨에 맞는 낚싯대 · 뜰채(Lv.6 · 12 · 20 · 28 · 36 에 한 단계씩) */
function statsAt(lv: number, spend = true, gear = true) {
  let st: IslandState = { ...createIsland("밸런스", null, 0), coins: 10_000_000 };
  st.fishing = { ...fishingOf(st), level: lv, points: (lv - 1) * 2 };
  if (spend) for (let i = 0; i < (lv - 1) * 2; i++) { const r = spendPoint(st, i % 2 ? "line" : "power"); if (r.ok) st = r.state; }
  const tier = lv < 6 ? 0 : lv < 12 ? 1 : lv < 20 ? 2 : lv < 28 ? 3 : lv < 36 ? 4 : 5;
  if (gear) for (let i = 0; i < tier; i++) for (const f of [buyRod, buyNet]) { const r = f(st); if (r.ok) st = r.state; }
  return gearStats(st, fishingOf(st), 0);
}
/** 사람 흉내 — lag 초 늦게 보고, 빠르기는 ±noise 흔들린다. 장력이 rest 를 넘으면 초록 아래로 늦추고 0.4 아래로 내려오면 다시 감는다. 파고들 땐 멈춘다 */
function fight(c: FishCatch, eff: { power: number; line: number }, seed: number, bot: { lag: number; noise: number; rest: number }) {
  let r: Round = release(charge(idleRound()), { rod: 0, power: eff.power, aim: 0, seed, waitScale: 1, spin: startSpin(), flick: 0 });
  r = strike({ ...r, phase: "bite", t: 0, biteMs: 9999 }, c, eff, 0);
  const dt = 1 / 30, lag = Math.round(bot.lag / dt), seen: { ten: number; dive: boolean; lo: number; hi: number }[] = [];
  let rest = false, k = seed >>> 0;
  for (let g = 0; r.phase === "fight" && g < 9000; g++) {
    const de = r.deep!, b = reelBand(r); seen.push({ ten: de.tension, dive: de.diveLeft > 0 || de.warnLeft > 0, lo: b.lo, hi: b.hi });
    const o = seen[Math.max(0, seen.length - 1 - lag)]; if (o.ten > bot.rest) rest = true; else if (o.ten < 0.4) rest = false;
    k = (k * 1103515245 + 12345) >>> 0; const nz = 1 - bot.noise + 2 * bot.noise * (k / 2 ** 32);
    const rps = o.dive ? 0 : rest ? 0.5 * o.lo * nz : ((o.lo + o.hi) / 2) * nz;
    r = stepRound(r, dt, { hold: true, lean: 0, catch: c, line: eff.line, spin: rps * Math.PI * 2 * dt, back: 0 });
  }
  return { ok: r.phase === "landed", t: r.deep?.t ?? 0, why: r.why };
}
const HINT = { lag: 0.35, noise: 0.3, rest: 9 }, CAREFUL = { lag: 0.35, noise: 0.3, rest: 0.7 }, HASTY = { lag: 0.5, noise: 0.5, rest: 0.85 };
const spotOf = (k: string) => SPOTS.find((s) => s.key === k)!;
function play(key: string, eff: ReturnType<typeof statsAt>, bot: typeof HINT, n = 60) {
  const spot = spotOf(key), bait = baitIndex(spotMinBait(spot).key);
  let won = 0, tries = 0, secs = 0, coins = 0;
  for (let i = 0; i < n; i++) {
    const seed = 11 + i * 7919, c = rollCatch(spot, eff.luck, 0.6, seed, { bait }); if (c.junk || EVENT_FISH.some((e) => e.species === c.family)) continue;
    tries++; const f = fight(c, eff, seed, bot); secs += 1.15 + waitPlan(seed, 1).waitMs / 1000 + 0.5 + f.t + 4;
    if (f.ok) { won++; coins += catchValue(c); }
  }
  return { rate: won / tries, perMin: coins / (secs / 60) };
}

test("화면 안내대로(초록 빠르기로만) 감아도 — 레벨에 맞게 능력치를 찍었으면 낚는다(예전엔 첫 낚시터부터 0%)", () => {
  for (const k of ["brook", "pond", "reef", "ocean", "palace", "galapagos"]) { const r = play(k, statsAt(spotOf(k).minLevel), HINT); assert.ok(r.rate >= 0.95, `${k} ${r.rate.toFixed(2)}`); }
});
test("능력치를 안 찍으면 울릉도부터는 서두르는 손으로 못 낚는다 — 능력치가 가르는 몫", () => {
  for (const k of ["ocean", "palace", "abyss"]) { const lv = spotOf(k).minLevel, bare = play(k, statsAt(lv, false, false), HASTY), full = play(k, statsAt(lv), HASTY); assert.ok(bare.rate < 0.2 && full.rate >= 0.95, `${k} 맨손 ${bare.rate.toFixed(2)} · 찍음 ${full.rate.toFixed(2)}`); }
  assert.ok(play("brook", statsAt(1, false, false), HASTY).rate >= 0.95, "첫 낚시터는 시작 능력치로도");
});
test("새로 열린 낚시터일수록 1분에 버는 하트가 늘어난다(청계천 → 울릉도 · 장력을 보고 쉬는 손)", () => {
  const order = ["brook", "dumulmeori", "pond", "soyang", "seomjin", "bonghwa", "jungle", "hwacheon", "harbor", "sanriver", "reef", "ocean"];
  const v = order.map((k) => play(k, statsAt(spotOf(k).minLevel), CAREFUL, 80).perMin);
  for (let i = 1; i < order.length; i++) assert.ok(v[i] > v[i - 1], `${order[i]} ${v[i].toFixed(0)} > ${order[i - 1]} ${v[i - 1].toFixed(0)}`);
});
/* 15초 동안 가장 가까이 온 거리보다 3% 넘게 더 끌어오지 못하면 놓아 준다 — 아주 조금씩 끌려오는 싸움(심해 · 능력치 1)은 몇 번 기록을 넘다가 1분쯤에 끝난다(예전엔 2분을 다 채우고 '너무 오래 버텨 놓쳤어요') */
test(`가망 없는 싸움은 2분을 끌지 않는다 — ${STALL_S}초 동안 더 못 끌어오면 놓아 주고 이유를 말한다`, () => {
  const c = rollCatch(spotOf("abyss"), 1, 0.6, 11, { bait: baitIndex(spotMinBait(spotOf("abyss")).key) });
  let r = strike({ ...idleRound(), phase: "bite", t: 0, biteMs: 9999, seed: 7 }, c, { power: 1, line: 1 }, 0), t = 0;
  for (; r.phase === "fight" && t < 130; t += 1 / 30) { const b = reelBand(r), de = r.deep!; r = stepRound(r, 1 / 30, { hold: true, lean: 0, catch: c, line: 1, spin: (de.diveLeft > 0 || de.tension > 0.6 ? 0 : (b.lo + b.hi) / 2) * Math.PI * 2 / 30, back: 0 }); }
  assert.equal(r.phase, "lost"); assert.equal(r.why, "beyond"); assert.ok(t < 75, `${t.toFixed(1)}초`);
  assert.match(LOST_LINE.beyond, /능력치와 낚싯대/); assert.match(LOST_LINE.snapped, /장력 막대/); assert.match(LOST_LINE.escaped, /2분/);
});
test("유진은 팔면 30 하트 — 등급 값(400 넘게)이 아니다 · 갓파는 그대로", () => {
  const y = EVENT_FISH.find((e) => e.species === "yujin")!, k = EVENT_FISH.find((e) => e.species === "kappa")!;
  assert.equal(y.sale, 30); assert.equal(y.chance, 0.05, "낚일 확률은 그대로"); assert.equal(k.sale, undefined);
  assert.equal(catchValue({ family: "yujin", difficulty: 7.5, at: "brook" }), 30);
  assert.ok(catchValue({ family: "kappa", difficulty: 7.5, at: "bonghwa" }) > 300);
});
test("장력 안내는 0.68 에 켜고 0.5 아래에서 끈다 — 경계에서 깜박이지 않는다 · 화면 아래 글과 다이얼 꼬리표가 같은 규칙", async () => {
  assert.equal(tense(false, 0.6), false); assert.equal(tense(false, 0.7), true); assert.equal(tense(true, 0.6), true); assert.equal(tense(true, 0.45), false);
  const { readFileSync } = await import("node:fs"), src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.match(src("../components/VoyageGame.tsx"), /tense\(!!seenHot\.current, f\.tension\)/); assert.match(src("../components/voyage/ReelDial.tsx"), /s\.hot = tense\(s\.hot,/);
  assert.match(src("../components/DeepDial.tsx"), /hot \? "장력 높아요 · 천천히"/); assert.match(src("../components/VoyageGame.tsx"), /data-label="장력"/);
});

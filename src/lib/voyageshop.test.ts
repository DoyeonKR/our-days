/* 바다 여행의 낚시 가게(2026-12-17) — 옛 낚시 화면을 닫으며 능력치 · 장비 · 목표 · 수집 · 랭킹에 들어갈 길이 없어졌던 것.
   여기가 다시 끊기면 레벨만 오르고 먼 바다 물고기를 낚을 수 없게 된다(장비 없이 울릉도 성공률 9%) */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { craftEffects } from "./fishcraft.ts";
import { buyNet, buyRod, fishingOf, rollCatch, spendPoint, SPOTS, type FishCatch } from "./fishing.ts";
import { gearStats } from "./fishlooks.ts";
import { createIsland, type IslandState } from "./island.ts";
import { charge, idleRound, reelBand, release, stepRound, strike } from "./voyageround.ts";
import { startSpin } from "./fishing.ts";

const code = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
const game = code("../components/VoyageGame.tsx"), shop = code("../components/voyage/Tackle.tsx"), panels = code("../components/FishingPanels.tsx");

test("바다 여행에서 능력치 · 장비 · 목표 · 수집 · 랭킹에 모두 들어갈 수 있다", () => {
  assert.match(game, /<Tackle st=\{st\}/);
  assert.equal(game.split("onClick={openShop}").length - 1, 3, "항구 · 항해 중 · 낚시 중 세 곳");
  for (const k of ["FishAbility", "FishGear", "FishLooks", "FishCraft", "FishStats", "FishCollect", "FishRank"]) assert.match(shop, new RegExp(`<${k} `), k);
});
test("바다 여행에서 효과가 없는 것은 팔지 않는다 — 봉돌 · 심해 릴 · 낚싯대 색", () => {
  assert.doesNotMatch(shop, /onBuySinker|onBuyReel|buySinker|buyReel/);
  assert.match(shop, /kinds=\{\["bobber", "line"\]\}/);
  assert.match(panels, /\{onBuySinker && <GearList title="봉돌"/); assert.match(panels, /\{onBuyReel && <GearList title="심해 릴"/);
  assert.match(game, /game\.current\?\.tackle\(bobber, cord\)/, "찌 · 줄 빛깔은 장면에 실제로 보인다");
});
test("두 번 눌러도 한 단계만 산다 — 다시 그려지기 전의 누르기까지 잠근다", () => { assert.match(shop, /if \(lock\.current\) return null;\s*lock\.current = true;/); });
test("만든 미끼는 던질 때 그 횟수에서 빠지고 덤이 듣는다", () => {
  assert.match(game, /ck \? spendCraft\(x, sp, "float", ck,/); assert.match(game, /\* fx\.wait, spin: thrown\.spin, flick \}\)/); /* 2026-12-21 — 튕김은 한 값(flick: 키보드는 VOY_KEY_FLICK 까지)으로 */ assert.match(game, /size: fx\.size/);
  assert.match(game, /craftEffects\(roundCraft, \{ spot, method: "float" \}\)\.capture/);
  const s = SPOTS[0]; assert.ok(craftEffects("craft_scent", { spot: s, method: "float" }).wait < 1); assert.ok(craftEffects("craft_sticky", { spot: s, method: "float" }).capture > 0);
});

/** 사람 흉내 — 0.28초 늦게 보고 릴을 돌린다(2026-12-19 릴 돌리기로 바뀌어 손 떼기 · 눕히기 흉내를 바꿨다). 빠르기는 ±25% 흔들린다.
 *  rest — 장력이 이만큼 넘으면 멈춘다(0.8 = 장력을 보고 쉬는 손 · 9 = 화면 안내대로 초록으로만 감는 손, 2026-12-21) */
function land(c: FishCatch, eff: { power: number; line: number }, seed: number, rest = 0.8): boolean {
  let r = charge(idleRound()); const go = (spin = 0) => { r = stepRound(r, 1 / 30, { hold: spin > 0, lean: 0, catch: c, line: eff.line, spin: (spin * Math.PI * 2) / 30 }); };
  r = release(r, { rod: 0, power: eff.power, aim: 0, seed, waitScale: 1, spin: startSpin(), flick: 0 });
  while (r.phase === "fly" || r.phase === "wait") go();
  for (let i = 0; i < 9 && r.phase === "bite"; i++) go();
  if (r.phase !== "bite") return false;
  r = strike(r, c, eff); const seen: { ten: number; dive: boolean; mid: number }[] = []; let k = seed;
  for (let g = 0; r.phase === "fight" && g < 6000; g++) { const de = r.deep!, b = reelBand(r); seen.push({ ten: de.tension, dive: de.diveLeft > 0 || de.warnLeft > 0, mid: (b.lo + b.hi) / 2 }); const o = seen[Math.max(0, seen.length - 9)]; k = (k * 1103515245 + 12345) >>> 0; go(o.ten > rest || o.dive ? 0 : o.mid * (0.75 + 0.5 * (k / 2 ** 32))); }
  return r.phase === "landed";
}
test("가게에서 올린 장비가 먼 바다를 연다 — 울릉도(Lv.18)", () => {
  const spot = SPOTS.find((s) => s.key === "ocean")!, won = (st: IslandState, rest = 0.8) => { const e = gearStats(st, fishingOf(st), 0); let n = 0; for (let i = 0; i < 120; i++) if (land(rollCatch(spot, e.luck, 0.9, 13 + i * 7919, { bait: 1 }), e, 13 + i * 7919, rest)) n++; return n / 120; };
  const bare: IslandState = { ...createIsland("가게", null, 0), coins: 100_000 }; bare.fishing = { ...fishingOf(bare), level: 18, points: 34 };
  let st = bare; for (let i = 0; i < 34; i++) { const r = spendPoint(st, i % 2 ? "line" : "power"); assert.ok(r.ok); st = r.state; } for (let i = 0; i < 3; i++) for (const f of [buyRod, buyNet]) { const r = f(st); assert.ok(r.ok); st = r.state; }
  /* 2026-12-21 — 초록 칸 장력을 능력치에 견주게 바꾼 뒤(BOAT_TIGHT · BOAT_CALM): 장력을 보고 쉬는 손은 능력치 없이도 대부분 낚아(0.88)
   *  예전 '장비 > 맨손 + 0.3'(쉬는 손 기준)은 더 맞지 않는다. 대신 화면 안내대로 초록으로만 감는 손에서 능력치 · 장비가 가르는 몫을 잠근다 */
  const a = won(bare, 9), b = won(st, 9), c = won(st);
  assert.ok(b >= 0.95 && c >= 0.95, `능력치 · 장비 — 안내대로 ${b.toFixed(2)} · 쉬는 손 ${c.toFixed(2)}`);
  assert.ok(a < 0.2 && b > a + 0.75, `안내대로 감는 손 — 맨손 ${a.toFixed(2)} → 장비 ${b.toFixed(2)}`);
});

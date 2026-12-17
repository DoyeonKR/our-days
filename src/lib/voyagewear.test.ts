import assert from "node:assert/strict";
import { test } from "node:test";
import { createIsland } from "./island.ts";
import { deedsOf, dressUp, isNewcomer, outfitOf, voyageOf } from "./voyage.ts";
import { BARE, DYES, HAIRS, LOOKS, SKINS, SLOTS, WEARS, dyesOf, fitting, hasWear, needMet, outfitFrom, sameOutfit, shuffle, wearId, wearOf, wearsOf, withBody, type Deeds, type Outfit } from "./voyagewear.ts";

const T0 = Date.UTC(2026, 11, 16, 3);
const isle = (coins = 60_000) => ({ ...createIsland("여행", null, T0), coins });
const NONE: Deeds = { level: 1, found: 0, combo: 0, km: 0 };
const put = (o: Outfit, p: Partial<Outfit>) => ({ ...o, ...p }) as Outfit;
/** 조건 없이 살 수 있는 옷 중 가장 싼 것 */
const cheap = WEARS.filter((w) => w.price > 0 && !w.need).sort((a, b) => a.price - b.price)[0];

test("옷 표 — 열쇠가 안 겹치고, 공짜는 머리 모양 · 벗기 · 기본 낚싯대뿐이고, 색 번호가 팔레트 안이다", () => {
  assert.equal(new Set(WEARS.map(wearId)).size, WEARS.length);
  for (const s of SLOTS) { assert.deepEqual(wearsOf(s).filter((w) => hasWear(w, [])).map((w) => w.key), s === "hair" ? wearsOf(s).map((w) => w.key) : [s === "rod" ? "classic" : "none"], s); for (const w of wearsOf(s)) assert.ok(w.dye === undefined || w.dye < dyesOf(s).length, wearId(w)); }
  assert.ok(DYES.length >= 8 && HAIRS.length >= 6 && SKINS.length >= 5);
});
test("처음엔 남자든 여자든 맨몸이고 값이 없다. 한 벌은 있는 옷으로만 짜였다", () => {
  for (const { name, outfit } of LOOKS) assert.ok(sameOutfit(outfitFrom(outfit, BARE.f), outfit), name);
  for (const b of ["m", "f"] as const) { assert.deepEqual(fitting(BARE[b], [], NONE, 0), { buy: [], cost: 0, why: null }); assert.equal(BARE[b].body, b); for (const s of SLOTS) if (s !== "hair" && s !== "rod") assert.equal(BARE[b][s][0], "none"); }
  const st = isle(); assert.ok(isNewcomer(st, "a")); assert.ok(sameOutfit(outfitOf(st, "a"), BARE.m)); const r = dressUp(st, "a", BARE.f); assert.ok(r.ok); assert.equal(r.state.coins, st.coins); assert.ok(!isNewcomer(r.state, "a") && isNewcomer(r.state, "b")); assert.ok(sameOutfit(outfitOf(r.state, "a"), BARE.f));
});
test("남자 ↔ 여자만 바꿔도 다른 차림이고 공짜다. 고른 머리와 옷은 그대로다", () => {
  const f = withBody(BARE.m, "f"); assert.ok(sameOutfit(f, BARE.f)); assert.ok(!sameOutfit(BARE.m, { ...BARE.m, body: "f" })); const o = put(BARE.m, { hair: ["curl", 3], hat: ["cap", 2] }), g = withBody(o, "f"); assert.deepEqual([g.hair, g.hat, g.body], [o.hair, o.hat, "f"]);
});
test("섞어 입기는 가진 것만 고르고 몸 · 살갗 · 머리는 그대로 둔다", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, own = ["hat:cap", "top:tee", "bottom:shorts"], seen = new Set<string>();
  for (let i = 0; i < 300; i++) { const o = shuffle(BARE.f, own, rnd); assert.deepEqual(fitting(o, own, NONE, 0), { buy: [], cost: 0, why: null }); assert.deepEqual([o.body, o.skin, o.hair], [BARE.f.body, BARE.f.skin, BARE.f.hair]); assert.ok(sameOutfit(outfitFrom(o, BARE.m), o)); seen.add(o.hat[0]); }
  assert.deepEqual([...seen].sort(), ["cap", "none"]); for (const edge of [0, 0.999999, 1]) assert.ok(shuffle(BARE.m, own, () => edge));
});
test("입어 본 옷을 사면 그 값만 한 번 빠지고, 같은 저장이 또 와도 다시 안 빠진다", () => {
  const st = isle(), o = put(outfitOf(st, "a"), { [cheap.slot]: [cheap.key, cheap.dye ?? 0] });
  const r = dressUp(st, "a", o); assert.ok(r.ok); assert.equal(r.state.coins, 60_000 - cheap.price); assert.deepEqual(voyageOf(r.state).closet, [wearId(cheap)]);
  const again = dressUp(r.state, "a", o); assert.ok(again.ok); assert.equal(again.state.coins, r.state.coins); assert.deepEqual(voyageOf(again.state).closet, [wearId(cheap)]);
});
test("산 옷은 둘이 같이 쓰고, 차림은 사람마다 따로다", () => {
  const st = isle(), base = outfitOf(st, "b"), o = put(outfitOf(st, "a"), { skin: 4, [cheap.slot]: [cheap.key, cheap.dye ?? 0] }), r = dressUp(st, "a", o); assert.ok(r.ok);
  assert.ok(sameOutfit(outfitOf(r.state, "a"), o)); assert.ok(sameOutfit(outfitOf(r.state, "b"), base));
  const two = dressUp(r.state, "b", put(base, { [cheap.slot]: [cheap.key, 0] })); assert.ok(two.ok); assert.equal(two.state.coins, r.state.coins); assert.ok(sameOutfit(outfitOf(two.state, "a"), o));
});
test("하트가 모자라거나 조건이 안 되면 아무것도 안 바뀐다", () => {
  const poor = isle(cheap.price - 1), r = dressUp(poor, "a", put(outfitOf(poor, "a"), { [cheap.slot]: [cheap.key, 0] })); assert.ok(!r.ok && /모자라/.test(r.reason));
  const rich = isle(9_999_999); for (const w of WEARS.filter((x) => !needMet(x.need, deedsOf(rich)))) assert.equal(dressUp(rich, "a", put(outfitOf(rich, "a"), { [w.slot]: [w.key, w.dye ?? 0] })).ok, false, wearId(w));
});
test("깨진 저장을 읽어도 차림이 되고, 안 산 옷은 입고 있지 않다", () => {
  const read = (voyage: unknown) => outfitOf({ ...isle(), fishPlus: { voyage } } as never, "a");
  for (const wear of [null, 3, "x", [], { a: null }, { a: { hat: "straw", body: "x" } }, { a: { hat: ["없는모자", 99], skin: -3, top: ["tee", 1e9] } }]) { const o = read({ wear, closet: [1, null, "hat:없는모자"] }); assert.ok(sameOutfit(o, BARE.m)); for (const s of SLOTS) assert.equal(wearOf(s, o[s][0]).key, o[s][0]); }
  const wear = { a: { ...LOOKS[0].outfit, body: "f" } }, o = read({ wear, closet: ["hat:straw"] }); assert.equal(o.body, "f"); assert.equal(o.hat[0], "straw"); for (const s of ["top", "vest", "bottom", "shoes"] as const) assert.equal(o[s][0], "none");
});
test("옷값 — 위 · 아래 · 신발 한 벌은 첫날 사고, 다 모으는 데는 대충 하는 커플도 한 달 남짓이다(하루 10,316 하트 · README §10.25)", () => {
  const total = WEARS.reduce((n, w) => n + w.price, 0); const first = (["top", "bottom", "shoes"] as const).reduce((n, s) => n + Math.min(...wearsOf(s).filter((w) => w.price > 0).map((w) => w.price)), 0); assert.ok(first <= 600, `${first}`); assert.ok(cheap.price <= 150, "새 섬의 하트 150 으로 하나는 바로 산다"); assert.ok(total / 10_316 > 20 && total / 10_316 < 60, `${(total / 10_316).toFixed(1)}일`); assert.ok(Math.max(...WEARS.map((w) => w.price)) < 10_316 * 8);
});

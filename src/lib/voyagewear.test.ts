import assert from "node:assert/strict";
import { test } from "node:test";
import { createIsland } from "./island.ts";
import { closetOf, deedsOf, dressUp, isNewcomer, mateLook, noteTrip, outfitOf, voyageOf } from "./voyage.ts";
import { BARE, DYES, HAIRS, LOOKS, NOEL_WEARS, SKINS, SLOTS, WEARS, dyesOf, fitting, hasWear, isNoelLook, needMet, outfitFrom, sameOutfit, shuffle, wearId, wearOf, wearsOf, withBody, type Deeds, type Outfit } from "./voyagewear.ts";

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
  const r = dressUp(st, "a", o); assert.ok(r.ok); assert.equal(r.state.coins, 60_000 - cheap.price); assert.deepEqual(closetOf(r.state, "a"), [wearId(cheap)]);
  const again = dressUp(r.state, "a", o); assert.ok(again.ok); assert.equal(again.state.coins, r.state.coins); assert.deepEqual(closetOf(again.state, "a"), [wearId(cheap)]);
});
test("캐릭터 · 옷장은 사람마다 — 내가 산 옷은 상대 옷장에 안 걸리고, 상대가 입으려면 제 값을 낸다", () => {
  const st = isle(), base = outfitOf(st, "b"), o = put(outfitOf(st, "a"), { skin: 4, [cheap.slot]: [cheap.key, cheap.dye ?? 0] }), r = dressUp(st, "a", o); assert.ok(r.ok);
  assert.ok(sameOutfit(outfitOf(r.state, "a"), o)); assert.ok(sameOutfit(outfitOf(r.state, "b"), base)); assert.deepEqual(closetOf(r.state, "b"), []); assert.deepEqual(voyageOf(r.state).closet, [], "같이 쓰던 옷장엔 더 넣지 않는다");
  const two = dressUp(r.state, "b", put(BARE.f, { [cheap.slot]: [cheap.key, 0] })); assert.ok(two.ok); assert.equal(two.state.coins, r.state.coins - cheap.price); assert.ok(sameOutfit(outfitOf(two.state, "a"), o)); assert.deepEqual(closetOf(two.state, "a"), [wearId(cheap)]); assert.equal(outfitOf(two.state, "b").body, "f");
  assert.ok(sameOutfit(mateLook(two.state, "b"), o), "상대 배에 올라탈 때도 제 옷차림");
});
test("산 옷을 잃지 않는다 — 같이 쓰던 옷장의 옷은 둘 다 갖고, 항해 칸을 다시 짓는 옛 앱이 저장해도 내 옷장이 남는다", () => {
  const was = { ...isle(), fishPlus: { voyage: { closet: ["hat:straw"], wear: {} } } } as ReturnType<typeof isle>; for (const who of ["a", "b"]) assert.deepEqual(closetOf(was, who), ["hat:straw"]);
  const r = dressUp(was, "a", put(BARE.m, { [cheap.slot]: [cheap.key, 0] })); assert.ok(r.ok); assert.deepEqual(closetOf(r.state, "a").sort(), ["hat:straw", wearId(cheap)].sort());
  const old = { ...r.state, fishPlus: { ...r.state.fishPlus, voyage: { boats: ["raft"], boat: "raft", closet: ["hat:straw"], wear: (r.state.fishPlus as { voyage: { wear: object } }).voyage.wear } } } as typeof r.state, next = noteTrip(old, { at: "brook", found: [], crates: [], dist: 10, combo: 0 }, "2026-12-18", "b"); assert.ok(closetOf(next.state, "a").includes(wearId(cheap))); assert.equal(outfitOf(next.state, "a")[cheap.slot][0], cheap.key);
  const solo = dressUp(isle(), "me", put(BARE.m, { [cheap.slot]: [cheap.key, 0] })); assert.ok(solo.ok); assert.ok(closetOf(solo.state, "a").includes(wearId(cheap)), "로그인 전에 산 옷");
  for (const wardrobe of [null, 3, [], { a: "x" }, { a: [1, "hat:없는모자"] }]) assert.deepEqual(closetOf({ ...isle(), fishPlus: { wardrobe } } as never, "a"), []);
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
// 2026-12-27 다시 고정: 칸마다 10가지 이상으로 늘리며(사용자 요청) 표가 52 → 101줄, 값 합이 438,850 → 771,550 이 됐다.
// 예전 상한(60일)은 '한 달 남짓'이라는 뜻이었고 지금은 두 달 반(약 75일)이다 — 상한을 그냥 푼 게 아니라 새 합에 맞춰 60 ~ 90일로 다시 묶는다.
// 2026-12-30: 새 옷 열둘(사용자 요청)로 101 → 113줄, 771,550 → 856,850(약 83일). 상한 · 하한은 그대로다.
// 2026-12-31: 크리스마스 옷 스물일곱(사용자 요청)으로 113 → 140줄, 856,850 → 926,850(89.8일). 상한 90일은 그대로다 — 다음에 옷을 더할 땐 값을 다시 본다.
// 2027-01-01: 연말 파티 옷 열둘(사용자 요청)로 140 → 152줄, 926,850 → 957,250(92.8일). 값을 평소의 3분의 2쯤으로 낮춰 매겨도 90일을 넘어, 새 합에 맞춰 상한을 95일로 다시 묶는다.
// 첫날 한 벌(600 이하) · 새 섬의 150 하트 · 가장 비싼 한 벌(8일치 미만)은 그대로다.
test("옷값 — 위 · 아래 · 신발 한 벌은 첫날 사고, 다 모으는 데는 대충 하는 커플이 두 달 반 안팎이다(하루 10,316 하트 · README §10.25)", () => {
  const total = WEARS.reduce((n, w) => n + w.price, 0); const first = (["top", "bottom", "shoes"] as const).reduce((n, s) => n + Math.min(...wearsOf(s).filter((w) => w.price > 0).map((w) => w.price)), 0); assert.ok(first <= 600, `${first}`); assert.ok(cheap.price <= 150, "새 섬의 하트 150 으로 하나는 바로 산다"); assert.ok(total / 10_316 > 60 && total / 10_316 < 95, `${(total / 10_316).toFixed(1)}일`); assert.ok(Math.max(...WEARS.map((w) => w.price)) < 10_316 * 8);
});
/** 2026-12-27 전부터 있던 열쇠 — 저장된 차림이 가리키므로 이름 · 순서를 바꾸지 않는다(새 물건은 뒤에만 붙인다) */
const OLD_KEYS: Record<string, string[]> = { hair: ["short", "bob", "pony", "long", "curl", "bun"], hat: ["none", "straw", "cap", "bucket", "beanie", "rain", "captain", "bandana", "crown"], face: ["none", "round", "sun", "goggle"], top: ["none", "tee", "stripe", "check", "hoodie", "knit", "rain"], vest: ["none", "life", "pocket", "puffer", "captain"], bottom: ["none", "shorts", "jeans", "cargo", "wader"], shoes: ["none", "sandal", "sneaker", "boots", "hike"], back: ["none", "pack", "net", "cooler", "guitar", "shell"], rod: ["classic", "bamboo", "carbon", "coral", "gold"] };
test("칸마다 고를 것이 열 가지 이상이고('안 입기' 빼고), 한 칸 안에서 열쇠 · 이름이 안 겹치고, 예전 열쇠는 그 순서 그대로 앞에 있다", () => {
  for (const s of SLOTS) { const ws = wearsOf(s), keys = ws.map((w) => w.key); assert.ok(ws.filter((w) => w.key !== "none").length >= 10, `${s} ${ws.length}`); assert.equal(new Set(keys).size, keys.length, s); assert.equal(new Set(ws.map((w) => w.name)).size, ws.length, `${s} 이름`); assert.deepEqual(keys.slice(0, OLD_KEYS[s].length), OLD_KEYS[s], s); }
  assert.ok(LOOKS.length >= 12); for (const name of ["하와이 휴가", "항구 멋쟁이", "방파제 산책", "해적 선장"]) assert.ok(LOOKS.some((l) => l.name === name), name);
  for (const w of WEARS) { assert.ok(w.price >= 0 && w.price <= 80_000, wearId(w)); if (w.slot === "hair") assert.equal(w.price, 0, wearId(w)); }
});
test("모르는 열쇠(새 옷을 모르는 옛 앱 · 지워진 옷)는 그 칸의 기본으로 돌아가고 나머지 칸은 그대로다", () => {
  const o = outfitFrom({ ...LOOKS[0].outfit, hat: ["없는모자", 0], back: ["cape2", 3] }, BARE.m); assert.equal(o.hat[0], BARE.m.hat[0]); assert.equal(o.back[0], BARE.m.back[0]); assert.deepEqual(o.top, LOOKS[0].outfit.top);
  for (const s of SLOTS) for (const w of wearsOf(s)) { const one = outfitFrom({ ...BARE.f, [s]: [w.key, w.dye ?? 0] }, BARE.m); assert.equal(one[s][0], w.key, wearId(w)); }
});

test("크리스마스 칸 — 옷 서른아홉 · 한 벌 아홉이 갈래를 넘어 모이고, 모두 조건 없이 산다(2027-01-01)", () => {
  assert.equal(NOEL_WEARS.length, 39); assert.ok(NOEL_WEARS.every((w) => w.price > 0 && !w.need));
  assert.deepEqual(LOOKS.filter((l) => isNoelLook(l.outfit)).map((l) => l.name), ["산타", "산타걸", "빨간 코 순록", "산타의 요정", "눈 오는 저녁", "벨벳 롱드레스", "벨벳 턱시도", "겨울밤 롱코트", "금빛 연말 파티"]);
  for (const slot of ["hat", "face", "top", "vest", "bottom", "shoes", "back", "rod"]) assert.ok(NOEL_WEARS.some((w) => w.slot === slot), `${slot} 칸에 크리스마스 옷이 없다`);
});

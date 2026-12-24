// 첫 낚시 선물(README §10.99) — 지정한 계정 하나가 다음 던지기에 다 큰 갓파를 낚고 반드시 담는다. 한 번만.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createIsland, type IslandState } from "./island.ts";
import { fightLevel, sellCatch, storeBlock, tryStore } from "./fishing.ts";
import { GRADES, RARE_ANY_TANK, aquaOf } from "./aquarium.ts";
import { EVENT_FISH } from "./eventfish.ts";
import { FIRST_GIFT, FIRST_GIFT_ACCOUNTS, emailDigest, firstGiftCatch, firstGiftDone, isGiftAccount, settleFirstGift } from "./firstgift.ts";

const T0 = Date.UTC(2026, 11, 24, 3), DAY = "2026-12-24";
const root = join(import.meta.dirname, "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const fresh = (): IslandState => createIsland("콩", null, T0);
// 시험용 가짜 주소 — 진짜 주소는 저장소 어디에도 적지 않는다
const FAKE = ["tester", "example.test"].join(String.fromCharCode(64));

test("계정은 이메일 지문으로만 견준다 — 주소를 소스에 적지 않는다", async () => {
  assert.equal(FIRST_GIFT_ACCOUNTS.length, 1);
  for (const h of FIRST_GIFT_ACCOUNTS) assert.match(h, /^[0-9a-f]{64}$/);
  const d = await emailDigest(FAKE);
  assert.match(d ?? "", /^[0-9a-f]{64}$/);
  assert.equal(await emailDigest(`  ${FAKE.toUpperCase()} `), d, "앞뒤 공백 · 대소문자는 같은 계정");
  assert.equal(await isGiftAccount(FAKE, [d!]), true);
  assert.equal(await isGiftAccount(FAKE), false, "다른 계정은 아니다");
  assert.equal(await isGiftAccount(null), false);
  assert.equal(await isGiftAccount(""), false);
  for (const f of ["src/lib/firstgift.ts", "src/lib/firstgift.test.ts"]) assert.equal(read(f).includes(String.fromCharCode(64)), false, `${f} 에 주소 글자가 없다`);
});

test("선물은 다 큰 갓파 — 어느 낚시터에서든 · 싸움은 흔한 물고기 수준 · 등급은 그대로", () => {
  for (const spot of ["brook", "bonghwa", "deep"]) {
    const c = firstGiftCatch(spot, 0, 0.5, 12345);
    assert.ok(c, spot);
    assert.equal(c.family, "kappa");
    assert.equal(c.stage, 2);
    assert.equal(c.species, "kappa");
    assert.equal(c.at, spot);
    assert.equal(c.grade, "신화");
    assert.equal(fightLevel(c), FIRST_GIFT.difficulty, "맨손 장비로도 끌어올린다");
    assert.ok((c.cm ?? 0) > 0);
  }
  assert.equal(FIRST_GIFT.difficulty, 1);
  assert.ok(GRADES.indexOf("신화") >= RARE_ANY_TANK, "신화는 수조 단계를 안 본다");
});

test("첫 수조(1단계)에도 담긴다 — 확률 1 이면 어떤 주사위로도", () => {
  const st = fresh(), c = firstGiftCatch("brook", 0, 0.5, 7)!;
  assert.equal(aquaOf(st).tank, 1);
  assert.equal(storeBlock(st, c), null);
  for (const roll of [0, 0.5, 0.999999]) {
    const r = tryStore(st, c, 1, roll, T0, DAY, { who: "u1", couple: false });
    assert.ok(r.ok && r.outcome === "stored", String(roll));
    assert.equal(aquaOf(r.state).fish.filter((f) => f.family === "kappa").length, 1);
  }
});

test("한 번만 · 사람마다 따로 — 섬은 둘이 같이 쓴다", () => {
  const st = fresh();
  assert.equal(firstGiftDone(st, "u1"), false);
  const a = settleFirstGift(st, "u1", T0 + 0.7);
  assert.equal(firstGiftDone(a, "u1"), true);
  assert.equal(firstGiftDone(a, "u2"), false, "상대가 대신 받지도 · 쓰지도 않는다");
  assert.equal(settleFirstGift(a, "u1", T0 + 99), a, "두 번째는 그대로");
  assert.deepEqual(a.firstGift, { u1: T0 });
  const b = settleFirstGift(a, "u2", T0 + 5);
  assert.deepEqual(b.firstGift, { u1: T0, u2: T0 + 5 });
  // 저장값은 모양을 본다 · 맨 위 칸이라 낚시 칸 밖이다
  assert.equal(firstGiftDone({ firstGift: { u1: "x" } }, "u1"), false);
  assert.equal(firstGiftDone({ firstGift: [] as unknown as Record<string, unknown> }, "u1"), false);
  assert.equal(Object.hasOwn(a, "firstGift"), true);
  assert.equal(Object.hasOwn((a.fishing ?? {}) as object, "firstGift"), false);
});

test("담은 저장 · 판 저장에 '받음'이 같이 실린다", () => {
  const st = fresh(), c = firstGiftCatch("brook", 0, 0.5, 7)!;
  const stored = tryStore(st, c, 1, 0.42, T0, DAY, { who: "u1", couple: false });
  assert.ok(stored.ok);
  const s1 = settleFirstGift(stored.state, "u1", T0);
  assert.equal(firstGiftDone(s1, "u1"), true);
  assert.equal(aquaOf(s1).fish.some((f) => f.family === "kappa"), true);
  const sold = sellCatch(st, c, DAY, { who: "u1", couple: false });
  assert.ok(sold.ok && sold.outcome === "sold");
  assert.ok(sold.coins < 2000, "싸움을 낮춘 만큼 파는 값도 낮다(되팔이 금고가 아니다)");
});

test("이벤트 주사위는 그대로다 — 갓파 1% · 봉화 계곡", () => {
  assert.deepEqual(EVENT_FISH.find((e) => e.species === "kappa"), { species: "kappa", spot: "bonghwa", chance: 0.01 });
  assert.equal(code(read("src/lib/fishing.ts")).includes("firstgift"), false, "rollCatch 쪽은 선물을 모른다");
});

test("바다 낚시 화면 — 던질 때 끼우고 · 확률 1 · 정하는 저장에 표시 · 대결 중엔 없음", () => {
  const v = code(read("src/components/VoyageGame.tsx"));
  assert.match(v, /giftId && !firstGiftDone\(st, giftId\) && dk0 !== "count" && dk0 !== "play" && dk0 !== "end" \? firstGiftCatch\(spot\.key, eff\.luck, next\.score, seed\) : null/);
  assert.match(v, /const c = gift \?\? \(isEventFamily\(base\.family\) \? base : rollSpecial\(/);
  assert.match(v, /gifted = !!fish && giftFish === fish, chance = gifted \? 1 : fish\?\.boss \? 1 :/);
  assert.match(v, /const wasGift = giftFish === c, giftKept = \(q: FishResult\): FishResult => \(wasGift && giftId && q\.ok \? \{ \.\.\.q, state: settleFirstGift\(q\.state, giftId, t\) \} : q\);/);
  assert.match(v, /haulJunk\(x, c, kstDate\(t\)\) : giftKept\(trophy\(how === "sell" \?/, "담기 · 그물 · 바꿔 담기 · 팔기 모두 같은 저장에");
  // 켜는 길은 계정 확인 하나뿐 — 처음엔 꺼져 있고(null), 열쇠는 그 계정의 로그인 id(who 가 "me" 로 떨어져도 같은 열쇠)
  assert.match(v, /const \[giftId, setGiftId\] = useState<string \| null>\(null\), \[giftFish, setGiftFish\] = useState<FishCatch \| null>\(null\);/);
  assert.match(v, /getAuthInfo\(\)\.then\(async \(i\) => \(i && \(await isGiftAccount\(i\.email\)\) \? i\.id : null\)\)\.then\(\(id\) => \{ if \(live && id\) setGiftId\(id\); \}\)/);
  assert.equal(v.split("setGiftId(").length - 1, 1);
});

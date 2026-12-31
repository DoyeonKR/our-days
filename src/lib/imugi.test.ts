// 이무기의 못(README §10.44) — 스위치를 켠 뒤(2026-12-09)의 규칙: 계열 표 · 고정 확률 · 횟수 · 정하지 않은 개체 · 인연 · 열림 · 경제.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createIsland, type IslandState } from "./island.ts";
import { FIXED_CAPTURE, IMUGI_CAPTURE, SPOT_VALUE, fishingOf, type FishCatch } from "./fishing.ts";
import { BOSSES, type BossRecord } from "./fishingworld.ts";
import { FAMILIES, GRADES, TANKS, addFish, saleValue } from "./aquarium.ts";
import { canEat } from "./predation.ts";
import { breedPairs } from "./aquarium.ts";
import { ACTIVE_IMUGI, IMUGI_FAMILIES, IMUGI_ON } from "./imugifamilies.ts";
import { IMUGI_BOSSES, IMUGI_BOND, IMUGI_DAILY, IMUGI_STAGE_MIX, IMUGI_TILT, imugiBond, imugiBossesCaught, imugiCast, imugiChance, imugiDecide, imugiLeft, imugiOf, imugiPending, imugiUnlocked, imugiWeights, rollImugi, rollImugiPick, settleBond } from "./imugi.ts";

const T0 = Date.UTC(2026, 11, 8, 3);
const DAY = "2026-12-08";
const rec = (caught: number): BossRecord => ({ hp: 1, at: DAY, tries: {}, caught, until: "" });
const opened = (st: IslandState = createIsland("콩", null, T0)): IslandState => ({ ...st, fishing: { ...fishingOf(st), level: 45, bosses: Object.fromEntries(BOSSES.map((b) => [b.key, rec(1)])) } });
const fish = (family = "water_imugi", stage: 0 | 1 | 2 = 2): FishCatch => ({ family, stage, grade: "태초", difficulty: 7 + stage * 0.5, cm: 500, at: "yongyeon" });
function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  assert.ok(r.ok, JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
}

test("스위치가 켜지면(2026-12-09) 여덟 종이 계열 표 · 고정 확률에 들어간다", () => {
  assert.equal(IMUGI_ON, true);
  assert.equal(ACTIVE_IMUGI.length, 8);
  for (const f of IMUGI_FAMILIES) {
    assert.equal(FAMILIES.filter((x) => x.key === f.key).length, 1, f.key);
    assert.equal(FIXED_CAPTURE[f.key], IMUGI_CAPTURE, f.key);
  }
  const c = rollImugi(1, 0.5, 0.5, 10);
  assert.ok(c && IMUGI_FAMILIES.some((f) => f.key === c.family));
});

test("개체 표 — 여덟 종 · 영웅 이상 · key 가 기존 계열과 겹치지 않는다 · 습성을 빌릴 물고기가 있다", () => {
  assert.equal(IMUGI_FAMILIES.length, 8);
  const keys = new Set(IMUGI_FAMILIES.map((f) => f.key));
  assert.equal(keys.size, 8);
  for (const f of IMUGI_FAMILIES) {
    assert.ok(GRADES.indexOf(f.grade) >= GRADES.indexOf("영웅"), f.key);
    assert.equal(FAMILIES.filter((x) => x.key === f.key).length, 1, `${f.key} 는 이미 있는 계열과 겹친다`);
    assert.ok(FAMILIES.some((x) => x.key === f.like), `${f.key} 의 바탕 ${f.like}`);
  }
  assert.equal(IMUGI_FAMILIES.filter((f) => f.grade === "태초").length, 1);
});

test("주인 17종을 한 번씩 모두 토벌해야 열린다", () => {
  const st = createIsland("콩", null, T0);
  assert.equal(IMUGI_BOSSES.length, 17);
  // 못이 열린 뒤에 더한 주인(폴스만)은 조건이 아니다 — 넣으면 이미 들어가던 사람에게 못이 다시 닫힌다
  assert.deepEqual(BOSSES.filter((b) => !IMUGI_BOSSES.includes(b)).map((b) => b.key), ["pokpung"]);
  const old: IslandState = { ...st, fishing: { ...fishingOf(st), bosses: Object.fromEntries(IMUGI_BOSSES.map((b) => [b.key, rec(1)])) } };
  assert.equal(imugiUnlocked(old), true);
  assert.equal(imugiUnlocked(st), false);
  const almost: IslandState = { ...st, fishing: { ...fishingOf(st), bosses: Object.fromEntries(IMUGI_BOSSES.slice(1).map((b) => [b.key, rec(2)])) } };
  assert.equal(imugiBossesCaught(almost), 16);
  assert.equal(imugiUnlocked(almost), false);
  assert.equal(imugiCast(almost, "me", DAY, fish(), 1).ok, false);
  assert.equal(imugiUnlocked(opened()), true);
});

test("사람마다 하루 3번 — 넷째는 막히고, 상대는 따로 센다, 다음 날 다시 열린다", () => {
  let st = opened();
  for (let i = 0; i < IMUGI_DAILY; i++) {
    st = ok(imugiCast(st, "a", DAY, fish(), 100 + i)).state;
    assert.equal(imugiLeft(st, "a", DAY), IMUGI_DAILY - i - 1);
    st = ok(imugiDecide(st, "a", "sell", 0.5, T0, DAY, { who: "a", couple: true })).state;
  }
  assert.equal(imugiCast(st, "a", DAY, fish(), 200).ok, false);
  assert.equal(imugiLeft(st, "b", DAY), IMUGI_DAILY);
  st = ok(imugiCast(st, "b", DAY, fish(), 300)).state;
  assert.equal(imugiLeft(st, "b", DAY), IMUGI_DAILY - 1);
  assert.equal(imugiLeft(st, "a", "2026-12-09"), IMUGI_DAILY);
});

test("날짜를 되돌려도 다시 열리지 않는다(앞으로만)", () => {
  let st = opened();
  for (let i = 0; i < IMUGI_DAILY; i++) st = ok(imugiDecide(ok(imugiCast(st, "a", DAY, fish(), i + 1)).state, "a", "sell", 0.5, T0, DAY, { who: "a", couple: false })).state;
  assert.equal(imugiLeft(st, "a", "2026-12-07"), 0);
  assert.equal(imugiCast(st, "a", "2026-12-07", fish(), 99).ok, false);
});

test("정하지 않은 개체가 있으면 다시 던질 수 없다 · 같은 판을 두 번 저장해도 한 번만 쓴다", () => {
  let st = ok(imugiCast(opened(), "a", DAY, fish(), 7)).state;
  assert.equal(imugiPending(st, "a")?.id, 7);
  assert.equal(imugiCast(st, "a", DAY, fish("sansin_sturgeon"), 8).ok, false);
  const again = ok(imugiCast(st, "a", DAY, fish(), 7)).state;
  assert.equal(imugiLeft(again, "a", DAY), IMUGI_DAILY - 1);
  st = ok(imugiDecide(st, "a", "sell", 0.5, T0, DAY, { who: "a", couple: false })).state;
  assert.equal(imugiPending(st, "a"), null);
  assert.equal(imugiDecide(st, "a", "sell", 0.5, T0, DAY, { who: "a", couple: false }).ok, false);
});

test("담지 못한 경우(수조가 참)엔 개체도 인연도 그대로 남는다", () => {
  let full = opened();
  for (let i = 0; i < TANKS[0].fish; i++) full = addFish(full, "guppy", 0, undefined, T0);
  const st = ok(imugiCast(full, "a", DAY, fish(), 1)).state;
  const r = imugiDecide(st, "a", "store", 0, T0, DAY, { who: "a", couple: false });
  assert.equal(r.ok, false);
  assert.ok(imugiPending(st, "a"));
  assert.equal(imugiBond(st, "water_imugi"), 0);
});

test("팔면 하트를 받고 인연은 그대로다", () => {
  const st0 = { ...opened(), imugi: { day: DAY, n: {}, bond: { water_imugi: 5 }, pend: {} } };
  const st = ok(imugiCast(st0, "a", DAY, fish(), 1)).state;
  const r = ok(imugiDecide(st, "a", "sell", 0.5, T0, DAY, { who: "a", couple: false }));
  assert.ok(r.state.coins > st.coins);
  assert.equal(imugiBond(r.state, "water_imugi"), 5);
});

test("인연 — 빠져나가면 하나 쌓이고(상한 30), 담기면 비운다, 30 이면 다음 담기는 반드시", () => {
  let b: Record<string, number> = {};
  for (let i = 0; i < IMUGI_BOND + 5; i++) b = settleBond(b, "water_imugi", "slipped");
  assert.equal(b.water_imugi, IMUGI_BOND);
  assert.equal(settleBond(b, "water_imugi", "sold").water_imugi, IMUGI_BOND);
  assert.equal(settleBond(b, "water_imugi", "stored").water_imugi, undefined);
  const st = { ...opened(), imugi: { day: DAY, n: {}, bond: b, pend: {} } };
  assert.equal(imugiChance(st, "water_imugi"), 1);
  assert.equal(imugiChance(st, "unmu_trout"), IMUGI_CAPTURE);
  assert.equal(IMUGI_CAPTURE, 0.02);
});

test("저장값 읽기 — 모양이 틀리거나 상한을 넘으면 걸러 낸다", () => {
  const m = imugiOf({ imugi: { day: "x", n: { a: 99 }, bond: { water_imugi: 999, guppy: 3 }, pend: { a: { family: "guppy", stage: 2, grade: "흔함", difficulty: 1, id: 1 }, b: { family: "unmu_trout", stage: 5 } } } });
  assert.equal(m.day, "");
  assert.deepEqual(m.n, {});
  assert.deepEqual(m.bond, { water_imugi: IMUGI_BOND });
  assert.deepEqual(m.pend, {});
  assert.equal(imugiOf({ imugi: { day: DAY, n: { a: 99 } } }).n.a, IMUGI_DAILY);
});

test("부적 솜씨가 귀한 쪽으로 기울인다 — 솜씨 0 이면 표의 무게 그대로, 1 이면 태초가 1 + 3 × 기울기 배", () => {
  const w0 = Object.fromEntries(imugiWeights(0)), w1 = Object.fromEntries(imugiWeights(1));
  for (const f of IMUGI_FAMILIES) assert.equal(w0[f.key], f.weight);
  assert.equal(w1.water_imugi, 1.5 * (1 + 3 * IMUGI_TILT));
  assert.equal(w1.dokkaebi_ricefish, 30);
  // 뽑기 분포 — 솜씨가 높을수록 태초 · 신화가 잦다
  const share = (aim: number) => { let rare = 0; for (let s = 1; s <= 20000; s++) { const p = rollImugiPick(s * 7919, aim); if (p.family === "water_imugi" || p.family === "unmu_trout" || p.family === "sansin_sturgeon") rare++; } return rare / 20000; };
  assert.ok(share(1) > share(0) * 1.6, `${share(0)} → ${share(1)}`);
  const stages = [0, 0, 0];
  for (let s = 1; s <= 20000; s++) stages[rollImugiPick(s, 0.5).stage]++;
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(stages[i] / 20000 - IMUGI_STAGE_MIX[i]) < 0.02);
});

test("경제 — 커플 하루 6번을 다 팔아도 하루 순수입(대충 10,316)의 5% 안", () => {
  // 팔 때 값 = saleValue(등급 + 모습 × 0.5) × 낚시터 값. 솜씨 1(가장 귀한 쪽)로 잰다
  const w = imugiWeights(1), total = w.reduce((n, [, x]) => n + x, 0);
  let ev = 0;
  for (const [k, x] of w) {
    const g = GRADES.indexOf(IMUGI_FAMILIES.find((f) => f.key === k)!.grade);
    const v = IMUGI_STAGE_MIX.reduce((n, p, s) => n + p * saleValue(g + s * 0.5), 0);
    ev += (x / total) * v * SPOT_VALUE.yongyeon;
  }
  const perDay = ev * IMUGI_DAILY * 2;
  assert.ok(perDay <= 10316 * 0.05, `하루 ${Math.round(perDay)}`);
});

test("못의 개체는 알을 낳지 않고 잡아먹히지 않는다", () => {
  const two = [{ id: 1, family: "water_imugi", stage: 2 }, { id: 2, family: "water_imugi", stage: 2 }] as const;
  assert.deepEqual(breedPairs({ fish: two as never }), []);
  assert.equal(canEat({ id: 1, family: "great_white", stage: 2, cm: 480 }, { id: 2, family: "dokkaebi_ricefish", stage: 2, cm: 6 }), false);
  assert.equal(canEat({ id: 1, family: "great_white", stage: 2, cm: 480 }, { id: 2, family: "guppy", stage: 2, cm: 5 }), true);
});

test("그림 프롬프트 — 개체마다 시트 한 장, 배경 · 부적 아이콘", () => {
  const doc = readFileSync(join(process.cwd(), "design/IMUGI-ART.md"), "utf8");
  for (const f of IMUGI_FAMILIES) assert.ok(doc.includes(`\`${f.key}\``), f.key);
  assert.ok(doc.includes("`spot_yongyeon`") && doc.includes("`charm_imugi`"));
});

test("손맛 — 물결이 부적 테에 꼭 맞으면 솜씨 1, 멀면 0 · 줄다리기 판은 씨앗으로 정해지고 헛당김은 깎인다", async () => {
  const { AIM_TARGET, TUG_DUR, aimQuality, aimScale, pullQuality, tugWindows } = await import("./imugiplay.ts");
  assert.equal(aimQuality(AIM_TARGET), 1);
  assert.equal(aimQuality(1.7), 0);
  assert.ok(aimScale(0) > aimScale(1));
  const w = tugWindows(42);
  assert.deepEqual(w, tugWindows(42));
  assert.ok(w.length >= 3 && w.length <= 7, String(w.length));
  for (const [a, b] of w) assert.ok(a >= 0 && b <= TUG_DUR && b > a);
  assert.equal(pullQuality(w.length, w.length, 0), 1);
  assert.equal(pullQuality(w.length, w.length, 2), Math.max(0, (w.length - 1) / w.length));
  assert.equal(pullQuality(0, w.length, 5), 0);
});

test("못의 개체는 주간 원정에 세지 않는다 — 원정 칸 · 원정 하트가 정하기 전과 같다", () => {
  const st0 = opened();
  const before = st0.fishing?.exped;
  const st = ok(imugiCast(st0, "a", DAY, { ...fish(), cm: 900 }, 1)).state;
  const r = ok(imugiDecide(st, "a", "sell", 0.5, T0, DAY, { who: "a", couple: false }));
  assert.deepEqual(r.state.fishing?.exped, before);
  assert.equal(r.expedCoins, 0);
  assert.equal(r.state.coins, st.coins + r.coins + (r.sizeCoins ?? 0));
});

test("다 큰 개체는 종을 갖고 온다 — 그림 · 도감이 다 큰 모습을 쓴다(2026-12-09)", () => {
  let adult: FishCatch | null = null;
  for (let i = 0; i < 400 && !adult; i++) { const c = rollImugi(i * 17 + 5, 0.5, 0.5, 10); if (c?.stage === 2) adult = c; }
  assert.ok(adult && adult.species === adult.family, JSON.stringify(adult));
  const st = ok(imugiCast(opened(), "a", DAY, fish("water_imugi", 2), 1)).state;
  assert.equal(imugiPending(st, "a")?.species, "water_imugi");
  assert.equal(imugiPending(ok(imugiCast(opened(), "a", DAY, fish("water_imugi", 1), 1)).state, "a")?.species, undefined);
});

/* 바다 여행에서 만나는 것(2026-12-17) — 옛 낚시 화면을 닫으며 길이 없어졌던 주인 레이드 · 유리병 편지 · 이무기의 못 · 바나나킥 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { sendBottle } from "./fishbottle.ts";
import { bossOpen, bossWon, fishingOf } from "./fishing.ts";
import { BOSSES } from "./fishingworld.ts";
import { imugiUnlocked } from "./imugi.ts";
import { createIsland, type IslandState } from "./island.ts";
import { MISSION_POOL, SEASON_QUOTA, SEA_MISSIONS_FROM, missionsFor } from "./season.ts";
import { PLACES, buyBoat, groundAt, noteTrip, pickBoat, placeAt, startPose, voyageFor, voyageOf, zoneOf } from "./voyage.ts";
import { BOTTLE_FLOAT_MS, IMUGI_GATE, bossLength, bossesOut, bottleSpot, floatingBottle, metBoss, openFloating } from "./voyagemeet.ts";
import { charge, idleRound, release } from "./voyageround.ts";
import { FLICK_FULL, startSpin, stepSpin } from "./fishing.ts";
import { bossCentre } from "./voyage3d/bossfish.ts";

const code = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
const game = code("../components/VoyageGame.tsx"), raid = code("../components/voyage/useRaid.ts");
const DAY = "2026-12-17", NOW = Date.parse("2026-12-17T12:00:00+09:00"), at = (level: number): IslandState => { const s = createIsland("만남", null, NOW); return { ...s, coins: 999_999, fishing: { ...fishingOf(s), level } }; };

test("주인 — 낚시터마다 하나씩 앞바다에 있고, 레벨이 모자라면 안 보인다", () => {
  assert.ok(BOSSES.every((b) => PLACES.some((p) => p.key === b.spot)), "모든 주인의 낚시터가 바다에 있다");
  assert.equal(bossesOut(at(50), "a", DAY).length, BOSSES.length); assert.equal(bossesOut(at(1), "a", DAY).length, 0);
  assert.equal(metBoss(at(50), "home", "a", DAY), null); assert.equal(metBoss(at(50), null, "a", DAY), null);
});
test("주인 — 오늘 세 번 다 겨루면 나와는 있되 도전은 못 하고, 잡으면 이레 동안 안 보인다", () => {
  let s = at(50); for (let i = 0; i < 3; i++) { assert.equal(metBoss(s, "brook", "a", DAY)?.why, null); const r = bossOpen(s, "dolsoe", "a", DAY); assert.ok(r.ok); s = r.state; }
  const m = metBoss(s, "brook", "a", DAY)!; assert.ok(m.here && m.why); assert.equal(metBoss(s, "brook", "b", DAY)?.why, null, "상대 몫은 따로다");
  const w = bossWon(s, "dolsoe", "a", DAY, 0); assert.ok(w.ok); assert.equal(metBoss(w.state, "brook", "b", DAY)?.here, false); assert.equal(metBoss(w.state, "brook", "b", "2026-12-25")?.here, true);
});
test("주인의 바다 크기 — 큰 주인이 더 크고, 가장 작아도 멀리서 보인다", () => { for (const a of BOSSES) { const l = bossLength(a.cm); assert.ok(l >= 3.6 && l <= 9, a.key); for (const b of BOSSES) if (a.cm > b.cm) assert.ok(l >= bossLength(b.cm)); } });
test("주인이 맴도는 자리는 늘 깊은 물이다 — 항해 중 · 낚시꾼이 어느 쪽을 봐도", () => {
  for (const p of PLACES) { if (p.key === "home") continue; const z = startPose(p.key); for (const boat of [null, ...[0, 1, 2, 3, 4, 5].map((k) => ({ x: z.x, z: z.z, yaw: k * Math.PI / 3 }))]) { const c = bossCentre(p.key, boat); assert.ok(groundAt(c.x, c.z) < -2, `${p.key} ${JSON.stringify(boat)}`); } }
});
test("레이드 — 옛 화면의 저장 약속을 그대로 지킨다", () => {
  assert.match(raid, /bossOpen\(s, b\.key, who, day\)/); assert.match(raid, /if \(!alive\.current\) \{ void act\(\(s\) => bossRefund/, "여는 사이 닫았으면 도전을 돌려준다");
  assert.match(raid, /first && won\.ok \? \{ \.\.\.won, state: seasonAdd\(won\.state, gameNow\(\), \{ boss: 1 \}\) \} : won/, "시즌은 처음 적는 저장에만");
  assert.match(raid, /!saved\?\.res \|\| !saved\.res\.ok\) \{ say/, "저장이 없으면 왕관 물고기를 건네지 않는다"); assert.ok(raid.indexOf("onCaught(b, saved.note)") > raid.indexOf("!saved?.res || !saved.res.ok"));
  assert.match(raid, /raidInterrupted\(r\) \? undefined : raidScore\(r\)/); assert.match(game, /fish\?\.boss \? 1 :/, "왕관 물고기는 반드시 담긴다");
});
test("유리병 — 상대가 띄운 지 한 시간 지난 병만 떠 있고, 건지면 편지가 한 번만 열린다", () => {
  const s0 = at(5), sent = sendBottle(s0, "a", "보고 싶어", NOW); assert.ok(sent.ok); const s = sent.state;
  assert.equal(floatingBottle(s, "b", true, NOW + BOTTLE_FLOAT_MS - 1), null); assert.equal(floatingBottle(s, "a", true, NOW + BOTTLE_FLOAT_MS), null, "내가 띄운 병은 아니다"); assert.equal(floatingBottle(s, "b", false, NOW + BOTTLE_FLOAT_MS), null);
  const b = floatingBottle(s, "b", true, NOW + BOTTLE_FLOAT_MS)!; assert.ok(b); const ctx = { who: "b", couple: true, spot: { key: "brook" } as never, method: "float" as const, seed: 0, now: NOW + BOTTLE_FLOAT_MS, today: DAY };
  const r = openFloating(s, b.id, ctx); assert.ok(r.ok && r.special?.body === "보고 싶어"); assert.equal(r.ok && openFloating(r.state, b.id, ctx).ok, false); assert.equal(r.ok && floatingBottle(r.state, "b", true, NOW * 2), null);
});
test("유리병이 뜨는 자리 — 어느 낚시터에서 열어도 가까운 깊은 물이고 낚시 자리 밖이다", () => {
  for (const p of PLACES) for (const id of ["a1", "b.2", "zz.k9"]) { const z = zoneOf(p), q = bottleSpot(id, z); assert.ok(q, `${p.key} ${id}`); assert.ok(groundAt(q!.x, q!.z) < -8); assert.equal(placeAt(q!.x, q!.z), null); assert.ok(Math.hypot(q!.x - z.x, q!.z - z.z) <= 171); assert.deepEqual(q, bottleSpot(id, z)); }
});
test("유리병 · 보물 · 왕관 물고기는 물고기 순위 · 기록을 어지럽히지 않는다", () => {
  assert.match(game, /if \(!r\?\.ok \|\| c\.special\) return;/); assert.match(game, /c\.junk \|\| c\.boss \? null : c\.family/); assert.match(game, /if \(!c\.junk && !c\.special\) streak/); assert.match(game, /isEventFamily\(base\.family\) \? base : rollSpecial\(/);
});
test("이무기의 못 — 제주 문섬에 닻을 내리면 들어가고, 주인을 모두 잡을 수 있으니 잠금도 풀린다", () => {
  assert.ok(PLACES.some((p) => p.key === IMUGI_GATE)); assert.match(game, /seen\.place === IMUGI_GATE/); assert.match(game, /<ImugiPond st=\{st\}/);
  let s = at(50); for (const b of BOSSES) { const o = bossOpen(s, b.key, "a", DAY); assert.ok(o.ok); const r = bossWon(o.state, b.key, "a", DAY, 0); assert.ok(r.ok); s = r.state; } assert.ok(imugiUnlocked(s));
});
test("바나나킥 — 빙글빙글 돌려 가득 찬 순간 휙 튕기면 더 멀리(2026-12-19 돌려 던지기 — 예전 '힘 꼭대기에서 놓기' 시험을 바꿨다)", () => {
  // 초당 2.6바퀴로 고르게 돌려 막 가득 찬 순간(과열 전)을 찾는다
  let s = startSpin(); for (let i = 0; i < 600 && s.energy < 0.995; i++) s = stepSpin(s, (2.6 * Math.PI * 2) / 60, 1 / 60);
  const cast = (flick: number) => release(charge(idleRound()), { rod: 5, power: 40, aim: 0, seed: 3, waitScale: 1, spin: s, flick }); const k = cast(FLICK_FULL), n = cast(0);
  assert.ok(k.kick && !n.kick, "튕겨야 바나나킥"); assert.ok(k.meters > n.meters * 1.2); assert.ok(k.score <= 1); assert.ok(k.meters >= 85, `던지기 목표 85m 에 닿는다 ${k.meters}`);
});
test("시즌의 낚시 미션은 모두 바다 여행에서 채울 수 있다", () => {
  /* 2026-12-27 바다 미션 셋(항해 · 인양 · 고리)이 풀에 들어왔다 — 2027-01 부터만 뽑힌다(from). 그 전 달은 예전처럼 넷이 그대로 나온다 */
  const fish = MISSION_POOL.filter((m) => m.game === "fish"), base = fish.filter((m) => !m.from), sea = fish.filter((m) => m.from);
  assert.equal(base.length, SEASON_QUOTA.fish, "from 없는 미션은 몫과 같아 2026 년 달마다 넷 다 나온다"); assert.deepEqual(sea.map((m) => [m.stat, m.from]), [["sail", SEA_MISSIONS_FROM], ["salvage", SEA_MISSIONS_FROM], ["rings", SEA_MISSIONS_FROM]]);
  assert.deepEqual(missionsFor("2026-12").filter((m) => m.game === "fish").map((m) => m.id).sort(), base.map((m) => m.id).sort(), "이번 달 미션은 그대로"); assert.equal(missionsFor("2027-01").filter((m) => m.game === "fish").length, SEASON_QUOTA.fish);
  const all = game + raid; for (const m of base) assert.match(all, m.stat === "kinds" ? /\{ kind: c\.family \}/ : new RegExp(`\\{ ${m.stat}: 1 \\}`), m.id);
  const log = readFileSync(new URL("./sealog.ts", import.meta.url), "utf8"); assert.ok(log.includes("seasonAdd(next, at, { salvage: 1 })"), "인양"); assert.ok(log.includes("{ sail: km }") && log.includes("{ rings }"), "항해 · 고리"); assert.ok(game.includes("noteSeaTrip(x, take, kstDate(gameNow()), whoRef.current, gameNow())"), "항해 저장이 바다 미션을 센다");
});
test("타는 배 · 있던 곳은 사람마다 — 상대가 갈아타도 내 배는 그대로다", () => {
  let s = at(50); for (const [k, who] of [["fisher", "a"], ["yacht", "b"]] as const) { const r = buyBoat(s, k, who); assert.ok(r.ok); s = r.state; }
  assert.equal(voyageFor(s, "a").boat, "fisher"); assert.equal(voyageFor(s, "b").boat, "yacht"); const r = pickBoat(s, "raft", "b"); assert.ok(r.ok); s = noteTrip(r.state, { at: "reef", found: [], crates: [], dist: 40, combo: 0 }, DAY, "b").state;
  assert.deepEqual([voyageFor(s, "a").boat, voyageFor(s, "a").at, voyageFor(s, "b").boat, voyageFor(s, "b").at], ["fisher", "reef", "raft", "reef"], "a 는 자리를 적은 적이 없어 커플의 것을 본다");
  assert.equal(voyageFor(s, "처음").boat, "raft", "기록이 없는 사람은 예전 칸"); assert.deepEqual(voyageOf({ fishPlus: { voyage: { rides: { x: { boat: "없는배", at: 3 }, y: null } } } } as never).rides, {});
});
test("자리만 적어 둔 사람도 상대가 배를 사면 타던 배 그대로다(2026-12-18 리뷰)", () => {
  let s = noteTrip(at(50), { at: "reef", found: [], crates: [], dist: 40, combo: 0 }, DAY, "a").state; // a 는 자리만 적었다(배 칸 없음)
  assert.equal(voyageFor(s, "a").boat, "raft");
  const r = buyBoat(s, "yacht", "b"); assert.ok(r.ok); s = r.state;
  assert.equal(voyageFor(s, "b").boat, "yacht"); assert.equal(voyageFor(s, "a").boat, "raft", "예전엔 a 도 요트로 바뀌었다"); assert.equal(voyageFor(s, "a").at, "reef");
});
test("찌가 나가 있는 동안 주인은 숨고, 장면을 새로 지어도 찌 색 · 멈춤이 이어진다", () => {
  const scene = code("./voyage3d/scene.ts"), boss = code("./voyage3d/bossfish.ts");
  assert.match(scene, /\(round\.phase !== "idle" && round\.phase !== "power" && round\.phase !== "lost"\) \|\| !!dressing/); assert.match(boss, /if \(!up && !quiet && Math\.random\(\)/, "찌 옆에 물결을 내면 입질로 보인다");
  assert.match(game, /tackle\(bobber, cord\); \}, \[bobber, cord, ready, gen\]\)/); assert.match(game, /pause\(covered\); \}, \[covered, ready, gen\]\)/);
});

test("주인 물고기가 떠나면 몸의 뼈대 · 얼굴 그림까지 지운다 — 준비가 끝나기 전에 떠나도", async () => {
  const { SeaBoss } = await import("./voyage3d/bossfish.ts"), { zoneOf, placeOf } = await import("./voyage.ts"), T = await import("three");
  const b = { place: "brook", key: "k", name: "없는 주인", family: "carp", species: "common_carp", len: 1 }, at = zoneOf(placeOf(b.place)!), tick = () => new Promise((r) => setTimeout(r, 0));
  const run = async (leaveEarly: boolean) => {
    let done = () => {}; const gone: unknown[] = [], freed: string[] = [], body = new T.Group();
    const chief = new SeaBoss({ lib: { load: async () => new T.Group(), release: (k: string, g: string) => freed.push(`${k}/${g}`) }, wrap: () => ({ root: body, move: () => {} }), ready: () => new Promise<void>((r) => { done = r; }), scrap: (o: unknown) => { gone.push(o); }, spray: {}, ripple: () => {} } as unknown as ConstructorParameters<typeof SeaBoss>[0]);
    chief.set([b]); chief.update(0.016, 0, at, null, true, true, () => 0); await tick(); assert.equal(gone.length, 0);
    if (leaveEarly) { chief.set([]); done(); await tick(); } else { done(); await tick(); assert.ok(chief.root.children.includes(body), "준비가 끝나면 바다에 나온다"); chief.set([]); }
    assert.deepEqual(gone, [body], "한 번만 지운다"); assert.deepEqual(freed, ["fish/common_carp"]); assert.ok(!chief.root.children.includes(body));
  };
  await run(false); await run(true);
});

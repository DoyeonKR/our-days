/* 사람마다의 배 · 대포(2026-12-23 "커플이더라도 독립적으로" → "사는 것도 사람마다") — 저장 자리 · 예전에 같이 산 것 · 옛 앱과 섞일 때 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fishingOf } from "./fishing.ts";
import { fishPlusOf } from "./fishplus.ts";
import { createIsland, type IslandState } from "./island.ts";
import { dockOf, withDock } from "./seadock.ts";
import { buyGun, gunRackOf, pickGun } from "./seaguns.ts";
import { boatBlock, boatsOf, buyBoat, dressUp, noteTrip, outfitOf, pickBoat, voyageFor, voyageOf } from "./voyage.ts";

const T0 = Date.UTC(2026, 11, 23, 3);
const rich = (level: number, coins = 1_000_000) => { const st = createIsland("부두", null, T0); return { ...st, coins, fishing: { ...fishingOf(st), level } }; };

test("배 — 산 사람만 갖고 탄다. 하트는 같은 지갑에서 나간다", () => {
  const st = rich(20, 50_000);
  assert.deepEqual(boatsOf(st, "a"), ["raft"]); assert.equal(voyageFor(st, "a").boat, "raft");
  const r = buyBoat(st, "yacht", "a"); assert.ok(r.ok); if (!r.ok) return;
  assert.equal(r.state.coins, 30_000); assert.deepEqual(boatsOf(r.state, "a"), ["raft", "yacht"]); assert.equal(voyageFor(r.state, "a").boat, "yacht"); assert.deepEqual(voyageFor(r.state, "a").boats, ["raft", "yacht"]);
  /* 상대는 못 탄다 — 제 몫을 따로 사야 한다 */
  assert.deepEqual(boatsOf(r.state, "b"), ["raft"]); assert.equal(voyageFor(r.state, "b").boat, "raft"); assert.deepEqual(pickBoat(r.state, "yacht", "b"), { ok: false, reason: "아직 없는 배예요" });
  assert.equal(boatBlock(r.state, "yacht", "a"), "이미 가진 배예요"); assert.equal(boatBlock(r.state, "yacht", "b"), null); assert.equal(buyBoat(r.state, "yacht", "a").ok, false);
  const b = buyBoat(r.state, "yacht", "b"); assert.ok(b.ok); if (!b.ok) return; assert.equal(b.state.coins, 10_000, "상대도 제값을 낸다"); assert.equal(voyageFor(b.state, "b").boat, "yacht");
  assert.equal(boatBlock(b.state, "speed", "a"), "낚시 Lv.27부터 탈 수 있어요"); assert.match(boatBlock({ ...b.state, coins: 10 }, "fisher", "a") ?? "", /모자라요/);
  /* 같이 가진 배 목록 · 커플의 기본 배는 건드리지 않는다 — 옛 앱이 그것만 보고 둘 다 가진 것으로 치지 않게 */
  assert.deepEqual(voyageOf(b.state).boats, ["raft"]); assert.equal(voyageOf(b.state).boat, "raft"); assert.deepEqual(voyageOf(b.state).rides, {});
  /* 가진 배로 갈아타기 */
  const k = pickBoat(b.state, "raft", "a"); assert.ok(k.ok); if (!k.ok) return; assert.equal(voyageFor(k.state, "a").boat, "raft"); assert.equal(voyageFor(k.state, "b").boat, "yacht"); assert.equal(k.state.coins, 10_000);
  const y = pickBoat(k.state, "yacht", "a"); assert.ok(y.ok); if (!y.ok) return; assert.equal(voyageFor(y.state, "a").boat, "yacht");
});

test("예전에 같이 산 배 — 둘 다 가진 것으로 치고, 그 뒤로 산 배만 산 사람의 것", () => {
  const st = rich(30, 200_000), first = buyBoat(st, "rowboat"); assert.ok(first.ok); if (!first.ok) return; /* 사람 없이 사는 옛 길 = 같이 가진 배 */
  const old = buyBoat(first.state, "fisher"); assert.ok(old.ok); if (!old.ok) return;
  assert.deepEqual(voyageOf(old.state).boats, ["raft", "rowboat", "fisher"]);
  for (const who of ["a", "b"]) { assert.deepEqual(boatsOf(old.state, who), ["raft", "rowboat", "fisher"]); assert.equal(boatBlock(old.state, "fisher", who), "이미 가진 배예요"); assert.equal(voyageFor(old.state, who).boat, "fisher", "예전에 타던 배 그대로"); }
  const p = pickBoat(old.state, "rowboat", "b"); assert.ok(p.ok); if (!p.ok) return; assert.equal(voyageFor(p.state, "b").boat, "rowboat"); assert.equal(voyageOf(p.state).rides.b?.boat, "rowboat", "같이 가진 배는 옛 칸에도 적는다");
  const n = buyBoat(p.state, "speed", "b"); assert.ok(n.ok); if (!n.ok) return;
  assert.deepEqual(boatsOf(n.state, "b"), ["raft", "rowboat", "fisher", "speed"]); assert.deepEqual(boatsOf(n.state, "a"), ["raft", "rowboat", "fisher"]); assert.equal(voyageFor(n.state, "b").boat, "speed"); assert.equal(voyageFor(n.state, "a").boat, "rowboat");
  assert.equal(voyageOf(n.state).rides.b?.boat, "rowboat", "옛 칸에는 같이 가진 배만 남는다");
  /* 옛 앱이 항해 칸을 다시 지어 rides 를 갈아도(제가 산 배는 옛 칸에 없다) 타는 배는 dock 이 기준이라 그대로다 */
  const v = fishPlusOf(n.state).voyage as Record<string, unknown>, rebuilt = { ...n.state, fishPlus: { ...fishPlusOf(n.state), voyage: { ...v, boat: "raft", rides: { a: { boat: "raft", at: "home" } } } } } as typeof st;
  assert.equal(voyageFor(rebuilt, "b").boat, "speed"); assert.ok(boatsOf(rebuilt, "b").includes("speed"));
});

test("제 배를 탄 채 항해를 적고 · 옷을 입고 · 대포를 바꿔도 같이 쓰는 칸으로 새지 않는다(상대가 덩달아 갖지 않는다)", () => {
  /* voyageFor 가 돌려주는 값(boats 에 제 배가 섞여 있다)을 그대로 저장하는 곳이 생기면 이 시험이 잡는다 */
  const b0 = buyBoat(rich(44, 900_000), "yacht", "a"); assert.ok(b0.ok); if (!b0.ok) return;
  const g0 = buyGun(b0.state, "laser", "a"); assert.ok(g0.ok); if (!g0.ok) return;
  let s: IslandState = g0.state;
  const leaked = (where: string) => {
    assert.deepEqual(voyageOf(s).boats, ["raft"], `${where}: 같이 가진 배`); assert.deepEqual(boatsOf(s, "b"), ["raft"], `${where}: 상대의 배`); assert.deepEqual(gunRackOf(s, "b").own, ["wood"], `${where}: 상대의 대포`);
    assert.equal(voyageFor(s, "a").boat, "yacht", `${where}: 내가 타는 배`); assert.equal(voyageFor(s, "b").boat, "raft", `${where}: 상대가 타는 배`); assert.equal(voyageOf(s).boat, "raft", `${where}: 커플의 기본 배`);
  };
  leaked("산 직후");
  /* 닻을 내릴 때 · 닫을 때 자리를 적는다 — 옛 칸(rides)에는 같이 가진 배만 적히고, 제 자리(at)는 남는다 */
  s = noteTrip(s, { at: "brook", found: ["brook"], crates: [], dist: 1200, combo: 2 }, "2026-12-23", "a").state; leaked("내 항해 기록");
  assert.equal(voyageFor(s, "a").at, "brook"); assert.equal(voyageOf(s).rides.a?.boat, "raft", "옛 칸에는 같이 가진 배");
  s = noteTrip(s, { at: "home", found: [], crates: [], dist: 300, combo: 0 }, "2026-12-23", "b").state; leaked("상대의 항해 기록"); assert.equal(voyageFor(s, "a").at, "brook", "상대가 적어도 내 자리는 그대로"); assert.equal(voyageFor(s, "b").at, "home");
  const d = dressUp(s, "a", outfitOf(s, "a")); assert.ok(d.ok); if (!d.ok) return; s = d.state; leaked("옷 입기");
  const r = pickBoat(s, "raft", "a"); assert.ok(r.ok); if (!r.ok) return; s = r.state; assert.equal(voyageFor(s, "a").boat, "raft");
  const y = pickBoat(s, "yacht", "a"); assert.ok(y.ok); if (!y.ok) return; s = y.state; leaked("갈아탔다 돌아오기"); assert.equal(voyageFor(s, "a").at, "brook");
  const w = pickGun(s, "wood", "a"); assert.ok(w.ok); if (!w.ok) return; const l = pickGun(w.state, "laser", "a"); assert.ok(l.ok); if (!l.ok) return; s = l.state; leaked("대포 바꿔 달기");
  /* 상대가 배를 사도 내 배는 그대로 */
  const p = buyBoat(s, "rowboat", "b"); assert.ok(p.ok); if (!p.ok) return; s = p.state;
  assert.equal(voyageFor(s, "a").boat, "yacht"); assert.equal(voyageFor(s, "b").boat, "rowboat"); assert.deepEqual(boatsOf(s, "a"), ["raft", "yacht"]); assert.deepEqual(boatsOf(s, "b"), ["raft", "rowboat"]); assert.deepEqual(voyageOf(s).boats, ["raft"]);
});

test("저장 — fishPlus.dock 한 칸(voyage · guns 밖). 망가진 값은 걸러 내고 사람은 넷까지", () => {
  const st = rich(20);
  assert.deepEqual(dockOf(st, "a"), { boats: [], guns: [] }); assert.deepEqual(dockOf(st, undefined), { boats: [], guns: [] });
  const bad = { ...st, fishPlus: { ...fishPlusOf(st), dock: { a: { boats: ["yacht", "yacht", 7, "ghost", ""], guns: "laser", boat: 3, gun: "nuke" }, b: [], c: "x" } } } as typeof st;
  assert.deepEqual(dockOf(bad, "a"), { boats: ["yacht", "ghost"], guns: [], gun: "nuke" }); assert.deepEqual(dockOf(bad, "b"), { boats: [], guns: [] }); assert.deepEqual(dockOf(bad, "c"), { boats: [], guns: [] });
  /* 모르는 배 · 대포는 읽는 쪽(voyage · seaguns)이 버린다 */
  assert.deepEqual(boatsOf(bad, "a"), ["raft", "yacht"]); assert.equal(voyageFor(bad, "a").boat, "raft");
  for (const junk of [null, 7, "x", []]) assert.deepEqual(dockOf({ ...st, fishPlus: { ...fishPlusOf(st), dock: junk } } as typeof st, "a"), { boats: [], guns: [] }, JSON.stringify(junk));
  let s: IslandState = st; for (const who of ["a", "b", "c", "d", "e"]) s = withDock(s, who, { boats: ["rowboat"] });
  assert.deepEqual(Object.keys(fishPlusOf(s).dock as object), ["b", "c", "d", "e"]); s = withDock(s, "b", { boat: "rowboat" }); assert.deepEqual(Object.keys(fishPlusOf(s).dock as object), ["c", "d", "e", "b"]); assert.deepEqual(dockOf(s, "b"), { boats: ["rowboat"], guns: [], boat: "rowboat" });
  /* 다른 칸은 건드리지 않는다 */
  const g = buyBoat(st, "yacht", "a"); assert.ok(g.ok); if (!g.ok) return; assert.deepEqual(fishPlusOf(g.state).voyage, fishPlusOf(st).voyage); assert.equal(fishPlusOf(g.state).guns, fishPlusOf(st).guns);
});

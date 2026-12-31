import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ASK_GAP_MS, ASK_MS, BEAT_MS, besideOf, CREW_RANGE, crewNearby, DROP_MS, readCrew, Riders, SeaCrew, sideOf, type CrewCtx } from "./seacrew.ts";

const A: string = "aaaaaaaa", B: string = "bbbbbbbb", C: string = "cccccccc", OK: CrewCtx = { accept: true, busy: false, near: () => true };
/** 두 사람을 잇는다 — lose 가 true 를 주는 말은 사라진다 */
function pair(seed = 1) { let k = seed; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, a = new SeaCrew(A, rnd), b = new SeaCrew(B, rnd), seen: unknown[] = [];
  const flush = (now: number, ca = OK, cb = OK) => { for (let i = 0; i < 6; i++) { const xa = a.out.splice(0), xb = b.out.splice(0); seen.push(...xa, ...xb); for (const m of xa) b.room(m, now, cb); for (const m of xb) a.room(m, now, ca); } }; return { a, b, flush, seen }; }
const aboard = () => { const p = pair(); assert.ok(p.a.ask(B, 0)); p.flush(0); p.b.answer(true, 1000); p.flush(1000); return p; };

test("신청하고 받아 주면 신청한 사람이 상대 배에 탄다 — 두 화면이 같은 배 · 같은 운전자를 본다", () => {
  const { a, b } = aboard(); assert.ok(a.state.k === "crew" && b.state.k === "crew");
  assert.deepEqual([a.state.owner, b.state.owner], [false, true]); assert.deepEqual([a.state.driver, b.state.driver], [B, B]); assert.equal(a.drive, false); assert.equal(b.drive, true);
  assert.deepEqual(a.notes.map((n) => n.k), ["aboard"]); assert.deepEqual(b.notes.map((n) => n.k), ["guest"]);
});
test("거절 · 바쁨 · 멀리 있음 · 받지 않음 · 답 없음", () => {
  let p = pair(); p.a.ask(B, 0); p.flush(0); p.b.answer(false, 1); p.flush(1); assert.equal(p.a.state.k, "idle"); assert.equal(p.a.notes[0].k, "no");
  for (const bad of [{ ...OK, busy: true }, { ...OK, accept: false }, { ...OK, near: () => false }]) { p = pair(); p.a.ask(B, 0); p.flush(0, OK, bad); assert.equal(p.a.state.k, "idle"); assert.equal(p.a.notes[0].k, "busy"); assert.equal(p.b.state.k, "idle"); }
  p = pair(); p.a.ask(B, 0); p.flush(0); p.a.tick(ASK_MS + 1); p.flush(ASK_MS + 1); assert.equal(p.a.notes[0].k, "late"); assert.equal(p.b.state.k, "idle", "늦은 신청 카드는 내려간다");
  assert.equal(p.a.canAsk(B, ASK_GAP_MS - 1), false); assert.equal(p.a.canAsk(B, ASK_GAP_MS), true);
});
test("서로 동시에 신청해도 한 배로 모인다", () => {
  const p = pair(); p.a.ask(B, 0); p.b.ask(A, 0); p.flush(0); assert.ok(p.a.state.k === "crew" && p.b.state.k === "crew"); assert.equal(p.a.state.driver, p.b.state.driver); assert.notEqual(p.a.state.owner, p.b.state.owner);
});
test("키 넘기기 — 잡은 사람이 넘기고, 배 주인은 언제든 돌려받는다. 손님은 가져가지 못한다", () => {
  const { a, b, flush } = aboard(); assert.equal(a.helm(1500), false, "손님이 먼저 가져갈 수는 없다");
  assert.ok(b.helm(2000)); flush(2000); assert.ok(a.state.k === "crew" && a.state.driver === A && a.drive); assert.equal(a.notes.at(-1)?.k, "helm");
  assert.ok(b.helm(3000)); flush(3000); assert.ok(a.state.k === "crew" && a.state.driver === B); assert.equal(a.notes.at(-1)?.k, "rider");
});
test("동시에 키를 바꿔도 배 주인 쪽으로 모이고, 늦게 온 옛 소식은 버린다", () => {
  const { a, b, flush, seen } = aboard(); const old = seen.filter((m) => (m as { a: string }).a === "on" && (m as { t: string }).t === B)[0];
  b.helm(2000); flush(2000); a.helm(3000); b.helm(3000); flush(3000); a.tick(9000); b.tick(9000); flush(9000);
  assert.ok(a.state.k === "crew" && b.state.k === "crew"); assert.equal(a.state.driver, b.state.driver); const now = a.state.driver; a.room(old, 9500, OK); assert.equal(a.state.k === "crew" && a.state.driver, now);
});
test("내리면 둘 다 끝나고, 소식이 끊겨도 끝난다", () => {
  let p = aboard(); p.a.leave(5000); p.flush(5000); assert.equal(p.a.state.k, "idle"); assert.equal(p.b.state.k, "idle"); assert.equal(p.b.notes.at(-1)?.k, "off");
  p = aboard(); for (let t = 1000; t < 60_000; t += 500) { p.a.tick(t); p.b.tick(t); p.flush(t); } assert.equal(p.a.state.k, "crew", "소식이 오가면 이어진다");
  p.a.out.length = 0; p.b.tick(60_000 + DROP_MS + 1); assert.equal(p.b.state.k, "idle"); assert.equal(p.b.notes.at(-1)?.k, "lost");
  p.flush(73_000); assert.equal(p.a.state.k, "idle", "끊긴 쪽도 내린다");
});
test("소식은 3초에 한 번만", () => { const { a } = aboard(); a.out.length = 0; for (let t = 1000; t < 31_000; t += 100) { if (a.state.k === "crew") a.state.heard = t; a.tick(t); } assert.ok(a.out.length <= 31_000 / BEAT_MS + 1); });
test("틀린 말 · 남에게 온 말 · 다른 번호의 말은 듣지 않는다", () => {
  for (const m of [null, {}, { k: "r", a: "on", t: A, to: A, id: "abcdefghij", d: A, n: 0 }, { k: "r", a: "on", t: A, to: B, id: "abcdefghij", d: C, n: 0 }, { k: "r", a: "on", t: A, to: B, id: "x", d: A, n: 0 }, { k: "r", a: "on", t: A, to: B, id: "abcdefghij", d: A, n: 1.5 }, { k: "r", a: "boo", t: A, to: B, id: "abcdefghij" }]) assert.equal(readCrew(m), null);
  const { a, b } = aboard(); assert.ok(b.state.k === "crew"); const id = b.state.id; b.room({ k: "r", a: "off", t: C, to: B, id }, 2000, OK); b.room({ k: "r", a: "off", t: A, to: B, id: "zzzzzzzzzz" }, 2000, OK); b.room({ k: "r", a: "off", t: A, to: C, id }, 2000, OK); assert.equal(b.state.k, "crew"); assert.equal(a.state.k, "crew");
  b.out.length = 0; b.room({ k: "r", a: "ask", t: C, to: B, id: "cccccccccc" }, 2000, OK); assert.deepEqual(b.out.map((m) => [m.a, m.to, m.w]), [["no", C, 1]], "이미 둘이면 거절");
});
test("다른 사람 화면 — 탄 사람은 모는 사람의 배에, 소식이 끊기면 풀린다", () => {
  const { seen, b, flush } = aboard(), r = new Riders(); for (const m of seen) r.hear(m, 1000);
  assert.equal(r.driverOf(A, 1000), B); assert.equal(r.driverOf(B, 1000), null); assert.ok(r.full(A, 1000) && r.full(B, 1000)); assert.equal(r.full(C, 1000), false);
  const k = seen.length; b.helm(2000); flush(2000); for (const m of seen.slice(k)) r.hear(m, 2000); assert.equal(r.driverOf(B, 2000), A); assert.equal(r.driverOf(A, 2000), null);
  assert.equal(r.driverOf(B, 2000 + DROP_MS + BEAT_MS + 1), null); assert.equal(r.full(B, 2000 + DROP_MS + BEAT_MS + 1), false);
});
test("가까운 배만 · 찬 배 · 가라앉는 배는 뺀다", () => {
  const me = { x: 0, z: 0 }, p = (t: string, x: number, o = {}) => ({ t, n: t, x, z: 0, full: false, down: false, ...o });
  assert.equal(crewNearby(me, [p(A, 40), p(B, 20)])?.t, B); assert.equal(crewNearby(me, [p(A, 40), p(B, 20, { full: true })])?.t, A); assert.equal(crewNearby(me, [p(B, 20, { down: true })]), null); assert.equal(crewNearby(me, [p(A, CREW_RANGE + 1)]), null);
});
test("낚는 뱃전은 배가 도는 동안에도 같은 쪽 · 내릴 자리는 물 위", () => {
  const place = { x: 100, z: 0 }; for (let h0 = -3; h0 < 3.1; h0 += 0.37) { const side = sideOf(place, { x: 0, z: 0, h: h0 }), to = side > 0 ? -Math.PI / 2 : Math.PI / 2, d = Math.atan2(Math.sin(to - h0), Math.cos(to - h0)); for (let u = 0; u <= 1; u += 0.1) assert.equal(sideOf(place, { x: 0, z: 0, h: h0 + d * u }), side); }
  const at = besideOf({ x: 0, z: 0, h: 0 }, 10, (x, z) => z < 5); assert.ok(at.z < 5 && Math.hypot(at.x, at.z) >= 9.9); assert.deepEqual(besideOf({ x: 3, z: 4, h: 0 }, 10, () => false), { x: 3, z: 4 });
});
test("배 · 닻은 주인 · 키를 잡은 사람 것만 전해지고, 키를 넘겨도 내린 닻은 그대로다", () => {
  const { a, b, flush: pass } = pair(); b.mine("yacht", false, 0); a.mine("raft", false, 0); a.ask(B, 0); pass(0); b.answer(true, 10); pass(10);
  assert.ok(a.state.k === "crew" && a.state.boat === "yacht" && !a.state.moored); assert.ok(b.state.k === "crew" && b.state.boat === null);
  b.mine("yacht", true, 500); assert.equal(b.out.length, 1, "닻은 바뀌는 즉시 보낸다"); pass(500); assert.ok(a.state.k === "crew" && a.state.moored);
  assert.ok(a.wish(600)); assert.ok(!a.wish(700), "연달아 조르지 않는다"); pass(600); assert.deepEqual(b.notes.map((n) => n.k), ["guest", "wish"]); assert.ok(!b.wish(5000), "키를 잡은 사람은 부탁할 게 없다");
  a.mine("yacht", true, 800); b.helm(1000); assert.ok(b.state.k === "crew" && b.state.moored, "넘긴 직후에도 닻은 내려져 있다"); pass(1000); assert.ok(b.state.k === "crew" && b.state.moored && b.state.driver === A);
  a.mine("yacht", false, 2000); pass(2000); assert.ok(b.state.k === "crew" && !b.state.moored);
});
test("배 이름이 이상하면 버린다", () => {
  const on = { k: "r", a: "on", t: A, to: B, id: "abcdefghij", d: A, n: 0 }; assert.equal(readCrew({ ...on, b: "yacht" })?.b, "yacht"); assert.equal(readCrew({ ...on, b: "<b>" })?.b, undefined); assert.equal(readCrew({ ...on, f: 2 })?.f, undefined);
});

test("화면 — 스위치로 끄고, 남의 배에 탄 동안 내 배 체력 기록을 덮지 않고, 못 쓰는 단추를 보여 주지 않는다", () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8"), game = read("../components/VoyageGame.tsx"), ui = read("../components/voyage/SeaCrewUi.tsx"), scene = read("./voyage3d/scene.ts"), sw = JSON.parse(read("../../public/sea.json")) as { crew?: boolean };
  assert.equal(sw.crew, true); assert.ok(game.includes('useSeaSwitch("crew")') && game.includes("on: meet && ready && crewSwitch"));
  assert.ok(game.includes("if (h.gun && (rideRef.current?.own ?? true)"), "내 배 기록은 내 배일 때만");
  assert.ok(ui.includes("{own && <ActionButton onClick={onHelm}>키 돌려받기") && ui.includes("{(drive || own) && "), "손님은 키를 가져가지 못한다");
  assert.ok(scene.includes("filter((p) => p.t !== ride?.t)"), "같은 배의 짝은 겨누지 않는다");
});

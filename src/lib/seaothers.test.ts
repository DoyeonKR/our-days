// 바다에서 만난 사람을 그리는 수 — 품질 단계가 낮아져도 가까운 사람은 배 위에 선다(2026-12-22)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { otherCap } from "./voyage3d/others.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("남의 사람 — 어느 품질 단계에서도 가까운 사람은 적어도 둘 그린다(빈 배만 떠 있지 않게)", () => {
  for (let lv = 0; lv <= 3; lv++) { const c = otherCap(lv); assert.ok(c.heroes >= 2, `단계 ${lv} 사람 ${c.heroes}`); assert.ok(c.boats >= c.heroes, `단계 ${lv} 배 ${c.boats} < 사람 ${c.heroes}`); }
});

test("남의 사람 — 단계가 낮아질수록 늘지는 않는다 · 배 수는 예전 그대로(8 · 8 · 8 · 3)", () => {
  const caps = [0, 1, 2, 3].map(otherCap);
  for (let i = 1; i < caps.length; i++) { assert.ok(caps[i].heroes <= caps[i - 1].heroes); assert.ok(caps[i].boats <= caps[i - 1].boats); }
  assert.deepEqual(caps.map((c) => c.boats), [8, 8, 8, 3]); assert.deepEqual(caps.map((c) => c.heroes), [6, 6, 3, 2]);
});

test("남의 사람 — 장면은 그 수를 한 곳(otherCap)에서만 받는다", () => {
  const scene = src("./voyage3d/scene.ts");
  assert.match(scene, /others\.update\(otherSrc\(\), Date\.now\(\), dt, seaT, s, yAt, pal\.night, \{ \.\.\.otherCap\(level\), hide: !!dressing,/);
  assert.equal(scene.includes("heroes: level > 1 ? 0"), false, "2단계부터 사람 0명이던 예전 줄이 남았다");
});

// 사람 수 칩 — '혼자 있다'와 '연결이 안 됐다'를 가른다(2026-12-22: 두 폰이 같이 접속해도 서로 '이 바다 1명' 이라 무엇이 문제인지 알 수 없었다)
import { HEAR_RANGE, LINK_SLOW_MS, SEA_ROOM, SHARD_CAP, seaAlone, seaChip, seaDiag, topicOf } from "./searoom.ts";
import { BOAT_RANGE } from "./voyage3d/others.ts";
import { PLACES, zoneOf } from "./voyage.ts";

test("사람 수 칩 — 내 자리가 방에 실리기 전엔 사람 수를 말하지 않는다", () => {
  assert.deepEqual(seaChip(true, "on", "wait", 0), { long: "연결 중", short: "…" });
  assert.deepEqual(seaChip(true, "on", "slow", 0), { long: "연결 안 됨", short: "!" });
  assert.deepEqual(seaChip(true, "on", "ok", 0), { long: "이 바다 1명", short: "1명" });
  assert.deepEqual(seaChip(true, "on", "ok", 2), { long: "이 바다 3명", short: "3명" });
});

test("사람 수 칩 — 남이 보이면 내 자리 확인을 기다리지 않는다 · 끔 · 쉼 · 스위치 읽는 중은 예전 글 그대로", () => {
  assert.equal(seaChip(true, "on", "wait", 1).long, "이 바다 2명"); assert.equal(seaChip(true, "on", "slow", 3).short, "4명");
  assert.deepEqual(seaChip(false, "on", "ok", 5), { long: "혼자 항해", short: "끔" });
  assert.deepEqual(seaChip(true, "off", "ok", 0), { long: "만나기 쉬는 중", short: "쉼" });
  assert.deepEqual(seaChip(true, "wait", "wait", 0), { long: "연결 중", short: "…" });
});

test("사람 목록이 비었을 때 — 연결 중 · 연결 안 됨 · 혼자를 따로 말한다", () => {
  assert.equal(seaAlone("ok"), "지금 바다에 다른 사람이 없어요. 누가 들어오면 어디에 있든 여기 목록에 보여요");
  assert.equal(seaAlone("wait"), "바다에 연결하는 중이에요");
  assert.match(seaAlone("slow"), /연결되지 않고 있어요/);
  assert.ok(LINK_SLOW_MS >= 10_000 && LINK_SLOW_MS <= 30_000);
});

test("접속 표시 — 내 자리가 명단에 실린 때만 ok, 방을 옮기거나 떠나면 다시 기다린다", () => {
  const sea = src("./useSea.ts"), game = src("../components/VoyageGame.tsx");
  assert.ok(sea.includes('if (all.some((p) => p.t === tag)) setC("ok"); else if (connNow === "ok") waitLink(); else note();'));
  assert.ok(sea.includes('dTopic = seaStats.room; dRaw = -1; dOk = 0; waitLink();'), "방에 들어갈 때 다시 기다린다");
  assert.ok(sea.includes('dTopic = ""; dRaw = -1; dOk = 0; waitLink();'), "떠날 때 다시 기다린다");
  assert.ok(sea.includes('if (connNow === "wait" && seaNow() - linkAt > LINK_SLOW_MS) setC("slow");'));
  assert.ok(sea.indexOf('setC("slow")') < sea.indexOf("const me = selfRef.current(); if (!!me !== dSelf)"), "내 모습을 못 얻어 방에 못 들어가도 '연결 안 됨'이 뜬다");
  assert.ok(sea.includes("return { list, state, api, duelOn, cannonOn, conn, diag };"));
  assert.ok(game.includes("const seaLabel = seaChip(meet, sea.state, sea.conn, sea.list.length);"));
  assert.ok(game.includes('<span className="voy-sea-long">{seaLabel.long}</span><span className="voy-sea-short" aria-hidden>{seaLabel.short}</span>'));
  assert.equal(game.includes("`이 바다 ${sea.list.length + 1}명`"), false, "스위치만 읽히면 1명이라던 예전 줄이 남았다");
});

test("연결 정보 한 줄 — 막힌 자리를 차례대로 말한다(내 배 → 방 → 명단 → 내 자리)", () => {
  const base = { topic: "sea:all", raw: 2, ok: 2, self: true, mine: true, tag: "abcdwxyz" };
  assert.equal(seaDiag(base), "sea:all · 명단 2 · 읽음 2 · 내 자리 실림 · 번호 abcd");
  assert.match(seaDiag({ ...base, self: false }), /내 배를 아직 못 읽음/);
  assert.equal(seaDiag({ ...base, topic: "", raw: -1, ok: 0, mine: false }), "방 없음 · 명단 - · 읽음 - · 방에 안 들어감 · 번호 abcd");
  assert.match(seaDiag({ ...base, raw: -1, mine: false }), /명단 - · 읽음 - · 명단을 아직 못 받음/);
  assert.match(seaDiag({ ...base, raw: 1, ok: 0, mine: false }), /명단 1 · 읽음 0 · 내 자리가 명단에 없음/);
  // 받은 수와 읽은 수가 다르면 받는 쪽 검사(readMeta)에서 떨어진 것이다 — 둘 다 보여야 가른다
  assert.match(seaDiag({ ...base, raw: 2, ok: 1 }), /명단 2 · 읽음 1 /);
});

test("연결 정보 한 줄 — 화면에 나온다 · 익명 번호는 이름표에 이미 보이는 앞 네 자만", () => {
  const sea = src("./useSea.ts"), game = src("../components/VoyageGame.tsx");
  assert.ok(sea.includes("dRaw = raw.length; dOk = all.length;"));
  assert.ok(game.includes('{meet && sea.state === "on" && sea.diag && <p className="voy-note voy-sea-diag">연결 정보 · {sea.diag}</p>}'));
  assert.equal(seaDiag({ topic: "sea:all", raw: 1, ok: 1, self: true, mine: true, tag: "abcdwxyz" }).includes("wxyz"), false);
});

// 바다 전체가 한 방(2026-12-22) — 예전엔 낚시터 · 먼바다 칸마다 방이 달랐고 낚시터 방끼리 겹쳐, 같은 낚시 자리에 있어도 온 길에 따라 방이 갈렸다
test("한 방 — 어디에 있든 같은 채널 하나에 들어간다(자리를 보고 방을 고르지 않는다)", () => {
  const sea = src("./useSea.ts");
  assert.equal(topicOf(SEA_ROOM, 0), "sea:all");
  assert.ok(sea.includes("const r = SEA_ROOM;"), "방은 늘 SEA_ROOM");
  for (const gone of ["nextRoom", "roomOf", "stayIn"]) assert.equal(sea.includes(gone), false, `${gone} — 자리로 방을 고르던 것이 남았다`);
  assert.match(sea, /openBroadcast<unknown>\(topicOf\(room, shard\), tag, listener\)/);
  // 방 이름은 자리와 무관하다 — 낚시터 18곳 어디서든 같은 이름
  assert.equal(new Set(PLACES.map((p) => { void zoneOf(p); return topicOf(SEA_ROOM, 0); })).size, 1);
});

test("한 방 — 사람 상한은 그대로(넘치면 늦게 온 사람부터 옆 칸) · 말과 몸짓은 배가 보이는 거리 안에서만 · 자랑은 온 바다", () => {
  const sea = src("./useSea.ts");
  assert.equal(SHARD_CAP, 8); assert.equal(HEAR_RANGE, BOAT_RANGE);
  assert.ok(sea.includes("if (!peer || !e || tooFar(peer) || now - (heardE.get(o.t) ?? 0) < HEAR_EVERY_MS) return;"), "몸짓");
  assert.ok(sea.includes("if ((!said && !b) || (said && tooFar(peer))) return;"), "말은 가까이서만 · 자랑은 거리와 상관없이");
  assert.ok(sea.includes("return !!me && Math.hypot(p.track.shown.x - me.pos.x, p.track.shown.z - me.pos.z) > HEAR_RANGE;"), "내 자리를 모르면 듣는다");
  // 먼 사람의 자랑엔 축하 단추를 띄우지 않는다 — 축하 말이 거기까지 안 닿는데 '보냈어요'라고 하지 않게
  assert.ok(sea.includes("...(b && tooFar(peer) ? { far: true } : {})"));
  assert.ok(src("../components/VoyageGame.tsx").includes("if (!h.far) setCheer({ t: h.t, n: h.n, id: Date.now() });"));
});

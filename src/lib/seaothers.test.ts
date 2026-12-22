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
import { LINK_SLOW_MS, seaAlone, seaChip, seaDiag } from "./searoom.ts";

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

test("사람 목록이 비었을 때 — 연결 중 · 연결 안 됨 · 혼자(어느 낚시터인지)를 따로 말한다", () => {
  assert.match(seaAlone("ok", "서울 청계천"), /^지금 서울 청계천엔 다른 사람이 없어요\. 같은 낚시터에 있어야 서로 보여요$/);
  assert.match(seaAlone("ok", ""), /^지금 이 먼바다엔 /);
  assert.equal(seaAlone("wait", "서울 청계천"), "바다에 연결하는 중이에요");
  assert.match(seaAlone("slow", ""), /연결되지 않고 있어요/);
  assert.ok(LINK_SLOW_MS >= 10_000 && LINK_SLOW_MS <= 30_000);
});

test("접속 표시 — 내 자리가 명단에 실린 때만 ok, 방을 옮기거나 떠나면 다시 기다린다", () => {
  const sea = src("./useSea.ts"), game = src("../components/VoyageGame.tsx");
  assert.ok(sea.includes('if (all.some((p) => p.t === tag)) setC("ok"); else if (connNow === "ok") waitLink(); else note();'));
  assert.ok(sea.includes('dTopic = seaStats.room; dRaw = -1; dOk = 0; waitLink(); setWhere(room);'), "방에 들어갈 때 다시 기다린다");
  assert.ok(sea.includes('dTopic = ""; dRaw = -1; dOk = 0; waitLink(); setWhere("");'), "떠날 때 다시 기다린다");
  assert.ok(sea.includes('if (connNow === "wait" && seaNow() - linkAt > LINK_SLOW_MS) setC("slow");'));
  assert.ok(sea.indexOf('setC("slow")') < sea.indexOf("const me = selfRef.current(); if (!!me !== dSelf)"), "내 모습을 못 얻어 방에 못 들어가도 '연결 안 됨'이 뜬다");
  assert.ok(sea.includes("return { list, state, api, duelOn, conn, where, diag };"));
  assert.ok(game.includes("const seaLabel = seaChip(meet, sea.state, sea.conn, sea.list.length);"));
  assert.ok(game.includes('<span className="voy-sea-long">{seaLabel.long}</span><span className="voy-sea-short" aria-hidden>{seaLabel.short}</span>'));
  assert.equal(game.includes("`이 바다 ${sea.list.length + 1}명`"), false, "스위치만 읽히면 1명이라던 예전 줄이 남았다");
});

test("연결 정보 한 줄 — 막힌 자리를 차례대로 말한다(내 배 → 방 → 명단 → 내 자리)", () => {
  const base = { topic: "sea:brook", raw: 2, ok: 2, self: true, mine: true, tag: "abcdwxyz" };
  assert.equal(seaDiag(base), "sea:brook · 명단 2 · 읽음 2 · 내 자리 실림 · 번호 abcd");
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
  assert.equal(seaDiag({ topic: "sea:brook", raw: 1, ok: 1, self: true, mine: true, tag: "abcdwxyz" }).includes("wxyz"), false);
});

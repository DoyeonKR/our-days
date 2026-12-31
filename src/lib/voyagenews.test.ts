import assert from "node:assert/strict";
import { test } from "node:test";
import { fishingOf, rollCatch, sellCatch, SPOTS, baitStock } from "./fishing.ts";
import { createIsland } from "./island.ts";
import { catchNews, openedBoats, openedSpots } from "./voyagenews.ts";

test("늘어난 하트는 전부 화면에 적힌다 — 판 값 · 크기 · 원정 · 의뢰의 합이 실제로 늘어난 하트와 같다", () => {
  let st = createIsland("소식", null, Date.parse("2026-12-16T12:00:00+09:00")), extra = 0, level = 1;
  for (let i = 0; i < 60; i++) {
    const c = rollCatch(SPOTS[0], 0, 0.5, 1 + i * 7919); const r = sellCatch(st, { ...c, junk: undefined } as typeof c, "2026-12-16", { who: "나", couple: false }); if (!r.ok) continue;
    const got = r.state.coins - st.coins, text = catchNews(r, fishingOf(r.state).level), said = r.coins + text.reduce((n, t) => n + Number(/하트 \+([\d,]+)/.exec(t)?.[1].replace(/,/g, "") ?? 0), 0);
    assert.equal(said, got, `${i}: ${text.join(" / ")}`); if (got > r.coins) extra++; level = Math.max(level, fishingOf(r.state).level); st = r.state;
  }
  assert.ok(extra > 0, "원정 · 크기 보상이 한 번은 나와야 뜻이 있다"); assert.ok(level > 1); assert.ok(baitStock(fishingOf(st), "worm", "2026-12-16") >= 0);
});

test("레벨이 오르면 새로 열린 낚시터와 배만 알린다", () => {
  assert.deepEqual(openedSpots(5, 0), []);
  assert.ok(openedSpots(5, 1).every((s) => s.minLevel === 5));
  assert.deepEqual(openedBoats(8, 5).map((b) => b.key), ["rowboat", "snowman", "tongtong"]); // 2026-12-31: 눈사람 배(Lv.6)가 사이에 들어왔다
  assert.deepEqual(catchNews({ ok: false, reason: "x" }, 1), []);
});

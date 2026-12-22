import assert from "node:assert/strict";
import { test } from "node:test";
import { bearingOf, bearingText, dropLook, pickLook } from "./voyagelook.ts";

test("새 화면 스위치 — 주소 값이 먼저고 기억한다 · 없으면 기억해 둔 값 · 모르는 값은 예전 화면", () => {
  assert.deepEqual(pickLook("", null), { look: 1, save: null });
  assert.deepEqual(pickLook("?look=2", null), { look: 2, save: "2" });
  assert.deepEqual(pickLook("?a=1&look=2", "1"), { look: 2, save: "2" });
  assert.deepEqual(pickLook("?look=1", "2"), { look: 1, save: "1" }, "주소로 끈다");
  assert.deepEqual(pickLook("", "2"), { look: 2, save: null });
  assert.deepEqual(pickLook("?look=9", "2"), { look: 2, save: null }, "모르는 값은 무시");
  assert.deepEqual(pickLook("?outlook=2", null), { look: 1, save: null }, "이름이 다르면 아니다");
  assert.deepEqual(pickLook("", "x"), { look: 1, save: null });
});

test("나침반 방위 — 뱃머리 0(동)은 90도, 북(-z)은 0도. 음수 · 한 바퀴 넘는 각도 0~359 로 접는다", () => {
  assert.equal(bearingOf(0), 90); assert.equal(bearingOf(-Math.PI / 2), 0); assert.equal(bearingOf(Math.PI / 2), 180); assert.equal(bearingOf(Math.PI), 270);
  assert.equal(bearingOf(-Math.PI / 2 - 2 * Math.PI), 0); assert.equal(bearingOf(3 * Math.PI), 270);
  assert.equal(bearingText(0), "동 90°"); assert.equal(bearingText(-Math.PI / 2), "북 0°"); assert.equal(bearingText(-Math.PI / 4), "북동 45°");
  assert.equal(bearingText(-Math.PI / 2 - 0.2), "북 349°", "북쪽 바로 왼편도 북");
});

test("스위치로 바꾸면 주소의 look 값만 뺀다 — 다른 값은 그대로", () => {
  assert.equal(dropLook("?look=2"), ""); assert.equal(dropLook("?a=1&look=2&b=3"), "?a=1&b=3"); assert.equal(dropLook("?a=1"), "?a=1"); assert.equal(dropLook(""), ""); assert.equal(dropLook("?outlook=2"), "?outlook=2");
});

test("새 화면에서 그래픽이 멈추면 스스로 예전 화면으로 돌아온다 — 폰 앱엔 주소창이 없다", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/VoyageGame.tsx", import.meta.url), "utf8");
  assert.match(src, /if \(lookRef\.current && rebuilt\.current\.length >= 1\) \{ lookOff\(lookRef\); setLook2\(false\);/, "두 번째로 끊기면 끈다");
  assert.match(src, /if \(lookRef\.current\) \{ lookOff\(lookRef\); queueMicrotask\(\(\) => \{ setLook2\(false\); setGen\(/, "못 지으면 예전 화면으로 다시 짓는다");
  assert.ok(src.indexOf("if (lookRef.current) { lookOff(lookRef); queueMicrotask") < src.indexOf("queueMicrotask(() => setNoGl(true))"), "'열 수 없어요'보다 먼저");
});

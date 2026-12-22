import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { bearingOf, bearingText } from "./voyagelook.ts";
import * as look from "./voyagelook.ts";

// 2026-12-22 예전 화면과 고르는 스위치를 없앴다(사용자 요청) — 아래 세 시험은 스위치의 규칙(주소 값 · 기억한 값 · 스스로 예전 화면으로)을
// 고정하던 것을 '스위치가 없다 · 늘 새 화면 · 끊기면 빛 효과만 끈다'로 바꿔 고정한다
const game = () => readFileSync(new URL("../components/VoyageGame.tsx", import.meta.url), "utf8");

test("바다 화면은 새 화면 하나뿐이다 — 고르는 스위치 · 기억하던 값 · 주소 값이 없다", () => {
  for (const k of ["pickLook", "voyageLook", "setVoyageLook", "lookOff", "dropLook", "LOOK_KEY"]) assert.equal(k in look, false, k);
  const src = game();
  for (const gone of ["voy:look", "look2 ?", "setLook2", "lookRef", "새 화면 미리보기 켜기", "예전 화면으로 돌아왔어요", "새 화면 끄기"]) assert.equal(src.includes(gone), false, gone);
  assert.match(src, /className=\{`aqua-shell voy-shell fixed inset-0 z-\[90\] [^`]*\bis-look2\b/, "새 화면의 클래스가 늘 붙는다");
  assert.ok(src.includes('<div className="voy-scrim" aria-hidden />') && !src.includes("&& <div className=\"voy-scrim\""), "글자 받침 그늘이 늘 있다");
  assert.ok(src.includes('<div className="voy-rose" aria-hidden>') && !src.includes("&& <div className=\"voy-rose\""), "나침반 고리가 늘 있다");
});

test("나침반 방위 — 뱃머리 0(동)은 90도, 북(-z)은 0도. 음수 · 한 바퀴 넘는 각도 0~359 로 접는다", () => {
  assert.equal(bearingOf(0), 90); assert.equal(bearingOf(-Math.PI / 2), 0); assert.equal(bearingOf(Math.PI / 2), 180); assert.equal(bearingOf(Math.PI), 270);
  assert.equal(bearingOf(-Math.PI / 2 - 2 * Math.PI), 0); assert.equal(bearingOf(3 * Math.PI), 270);
  assert.equal(bearingText(0), "동 90°"); assert.equal(bearingText(-Math.PI / 2), "북 0°"); assert.equal(bearingText(-Math.PI / 4), "북동 45°");
  assert.equal(bearingText(-Math.PI / 2 - 0.2), "북 349°", "북쪽 바로 왼편도 북");
});

test("그래픽이 멈추면 빛 효과만 끄고 다시 짓는다 — 화면은 그대로 새 화면 · 끈 것은 이 실행 동안만", () => {
  const src = game();
  assert.ok(src.includes('const fxRef = useRef<"on" | "off">("on");'), "늘 켠 채 시작한다(기억하지 않는다)");
  assert.ok(src.includes('fx: fxRef.current === "on", reduced:'), "장면은 이 값으로 빛 효과를 켠다");
  assert.ok(src.includes('if (fxRef.current === "on" && rebuilt.current.length >= 1) { fxRef.current = "off"; say('), "두 번째로 끊기면 끈다");
  assert.ok(src.includes('if (fxRef.current === "on") { fxRef.current = "off"; queueMicrotask(() => { setGen('), "못 지으면 끄고 다시 짓는다");
  assert.ok(src.indexOf('if (fxRef.current === "on") { fxRef.current = "off"; queueMicrotask') < src.indexOf("queueMicrotask(() => setNoGl(true))"), "'열 수 없어요'보다 먼저");
  assert.equal(src.includes('fxRef.current = "on"'), false, "한 번 끄면 이 실행 동안은 다시 켜지 않는다(끊김이 되풀이되지 않게)");
});

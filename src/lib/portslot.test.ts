/* 닻 · 가게 단추 자리와 낮은 화면의 알림 자리(README 10.149) — 단추가 배를 덮지 않고, 알림이 메뉴 줄을 덮지 않는다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("src/styles/voyage.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

test("세로 폰에서 닻 · 가게 단추는 아래 가운데(빠르기 칸 자리)에 서고, 그동안 빠르기 칸은 숨는다", () => {
  const i = css.indexOf("@media (min-width: 350px) and (max-width: 639px) and (orientation: portrait)"); assert.ok(i > 0, "세로 폰 규칙이 있다");
  assert.match(css.slice(Math.max(0, i - 200), i), /@supports selector\(:has\(\*\)\)/, ":has 를 모르는 브라우저는 예전 자리 그대로");
  const block = css.slice(i, i + 2600);
  assert.match(block, /left: calc\(50% \+ 19px\)/); assert.match(block, /width: min\(132px, calc\(100vw - 272px\)\)/, "왼쪽 조이스틱 · 오른쪽 질주 사이에 들어가는 폭");
  assert.match(block, /:has\(:is\(\.voy-anchor, \.voy-port\)\)/, "빠르기 칸과 같은 자리라 둘 중 하나만 보인다");
});

test("메뉴가 한 줄로 눕는 높이에서는 알림이 그 줄 아래에 뜬다", () => {
  const side = css.match(/@media \(max-height: 719px\) and \(orientation: portrait\) \{ \.voy-side,[^}]*top: min\(calc\(var\(--game-safe-top, 0px\) \+ (\d+)px/), toast = css.match(/@media \(min-height: 641px\) and \(max-height: 719px\) and \(orientation: portrait\) \{ \.voy-toast \{ top: calc\(var\(--game-safe-top, 0px\) \+ (\d+)px/);
  assert.ok(side && toast, "두 규칙이 짝으로 있다"); assert.ok(Number(toast[1]) >= Number(side[1]) + 56, `메뉴 줄 ${side[1]}px + 단추 높이 아래 — 알림 ${toast[1]}px`);
  const cheer = css.match(/:where\(\.voy-shell:not\(\.is-lineout\)\) \.voy-cheer \{ top: calc\(var\(--game-safe-top, 0px\) \+ (\d+)px/); assert.equal(Number(cheer?.[1]), Number(toast[1]) + 80, "응원 단추는 알림 아래 80px — 다른 높이의 짝과 같다");
});

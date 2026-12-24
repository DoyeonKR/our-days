import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ambientMoodOf, dayCountEm, nextMilestoneOf } from "./homeMilestone.ts";

test("nextMilestoneOf computes 100-day milestone progress accurately", () => {
  const d1 = nextMilestoneOf(1);
  assert.equal(d1.prev, 0);
  assert.equal(d1.target, 100);
  assert.equal(d1.left, 99);
  assert.equal(d1.isToday, false);
  assert.equal(d1.label, "100일까지 99일");

  const d247 = nextMilestoneOf(247);
  assert.equal(d247.prev, 200);
  assert.equal(d247.target, 300);
  assert.equal(d247.left, 53);
  assert.equal(d247.pct, 47);
  assert.equal(d247.isToday, false);
  assert.equal(d247.label, "300일까지 53일");

  const d300 = nextMilestoneOf(300);
  assert.equal(d300.isToday, true);
  assert.equal(d300.pct, 100);
  assert.equal(d300.left, 0);
  assert.equal(d300.label, "오늘은 300일!");

  const d1000 = nextMilestoneOf(1000);
  assert.equal(d1000.isToday, true);
  assert.equal(d1000.label, "오늘은 1,000일!");
});

test("ambientMoodOf maps KST hours to five calm atmospheric tones", () => {
  assert.equal(ambientMoodOf(6).tone, "dawn");
  assert.equal(ambientMoodOf(9).tone, "morning");
  assert.equal(ambientMoodOf(14).tone, "day");
  assert.equal(ambientMoodOf(18).tone, "golden");
  assert.equal(ambientMoodOf(23).tone, "night");
  assert.equal(ambientMoodOf(2).tone, "night");
});

// 2026-12-24 — 1,000일을 넘긴 날짜 숫자가 375px 폰에서 "1,08 / 9" 로 꺾였다(숫자 154px > 칸 139px)
test("홈 날짜 숫자는 칸 폭에 맞춰 줄고 한 줄에 선다", () => {
  // 잰 값(56px): "999" 1.90em · "1,089" 2.75em — 어림은 그보다 작지 않아야 칸을 넘지 않는다
  assert.ok(dayCountEm("999") >= 1.9);
  assert.ok(dayCountEm("1,089") >= 2.75 && dayCountEm("1,089") <= 3.1);
  assert.ok(dayCountEm("D+1,089") > dayCountEm("1,089") + 1.2);
  assert.ok(dayCountEm("10,000") > dayCountEm("9,999"));
  assert.equal(dayCountEm(""), 1);
  // 375px 폰의 칸(139px)에 96% 로 들어가는 크기에서 실제 폭(2.75em)이 칸 안이다
  const size = Math.min(56, (139 * 0.96) / dayCountEm("1,089"));
  assert.ok(size * 2.754 <= 139 && size >= 40, `size ${size}`);
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const block = css.slice(css.indexOf("@supports (container-type: inline-size)"));
  assert.match(block, /\.home-story-v3 \.home-personal-story-block \{ container-type: inline-size; \}/);
  assert.match(block, /\.home-story-v3 \.home-day-count strong \{[^}]*var\(--day-em[^}]*white-space: nowrap/);
  assert.match(block, /\.home-story-v3 \.home-day-count\.is-long strong \{[^}]*var\(--day-em/);
  const tsx = readFileSync(new URL("../components/HomeExperience.tsx", import.meta.url), "utf8");
  assert.match(tsx, /"--day-em": dayCountEm\(dayText\)/);
});

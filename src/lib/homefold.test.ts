// 홈 개편(2026-12-30) — 접히는 '오늘의 우리' · 첫 화면 순서 · 수조 위에서 페이지 스크롤. README §10.126
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { nextRow, rowOpen, type FoldStep } from "./homefold.ts";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");
const css = read("src/app/globals.css");

type K = "log" | "mood" | "question";
const ORDER: K[] = ["log", "mood", "question"];
const st = (log: boolean, mood: boolean, question: boolean, ready = true): Record<K, FoldStep> => ({
  log: { done: log, ready }, mood: { done: mood, ready }, question: { done: question, ready },
});
const opened = (s: Record<K, FoldStep>, pick: Partial<Record<K, boolean>> = {}, kept: K[] = []) =>
  ORDER.filter((k) => rowOpen(k, nextRow(ORDER, s), pick, kept));

test("아직 안 한 첫 줄만 펼친다 · 다 했으면 전부 접는다", () => {
  assert.deepEqual(opened(st(false, false, false)), ["log"]);
  assert.deepEqual(opened(st(true, false, false)), ["mood"]);
  assert.deepEqual(opened(st(false, true, true)), ["log"]);
  assert.deepEqual(opened(st(true, true, true)), []);
});

test("셋이 다 답하기 전엔 저절로 펴지 않는다", () => {
  assert.deepEqual(opened(st(false, false, false, false)), []);
  const half = st(true, false, false);
  half.question.ready = false;
  assert.deepEqual(opened(half), []);
  assert.deepEqual(opened(half, { question: true }), ["question"], "손으로 펴는 건 언제나 된다");
});

test("손댄 줄은 다 해도 발밑에서 접히지 않고, 다음 줄이 이어서 펴진다", () => {
  assert.deepEqual(opened(st(false, true, false), {}, ["log"]), ["log"]);
  assert.deepEqual(opened(st(true, true, false), {}, ["log"]), ["log", "question"]);
  assert.deepEqual(opened(st(true, true, false), { log: false }, ["log"]), ["question"], "내가 접은 것이 이긴다");
});

test("접힌 카드도 살아 있다(hidden) · 알림으로 오면 그 줄을 편다", () => {
  const hub = code("src/components/TodayTogether.tsx");
  assert.match(hub, /className="home-daily-body" hidden=\{!open\}>\{body\}/, "지웠다 다시 그리면 쓰던 답과 진행 알림이 끊긴다");
  assert.match(css, /\.home-daily-body\[hidden\] \{ display: none; \}/);
  assert.match(hub, /aria-expanded=\{open\} aria-controls=\{`\$\{st\.id\}-body`\}/);
  assert.match(hub, /dispatchEvent\(new CustomEvent<HomeFocus>\(OPEN_EVENT, \{ detail: id \}\)\)/);
  assert.match(hub, /addEventListener\(OPEN_EVENT, onAsk\)/);
  for (const f of ["TodayLogCard", "MoodLine", "DailyQuestion"]) {
    const c = code(`src/components/${f}.tsx`);
    assert.match(c, /onStatus\?\.\([^)]*, ready\)/, `${f} 가 다 받았는지 안 알려 준다`);
    assert.match(c, /const ready = loaded && !!uid;/, f);
    assert.match(c, /\.finally\(/, `${f}: 조회가 실패해도 기다림은 끝나야 한다`);
  }
});

test("첫 화면 순서 — 날짜 띠 · 수조 · 빠른 실행 · 오늘의 우리 · 다음 일정 · 사진 · 쿡", () => {
  const page = code("src/app/page.tsx");
  const at = ["<HomeExperience", "<HomeCommandCards", "<TodayTogether", "<HomeNextPlan", "<HomeMemories", "<MemoryTeaser", "<CoupleSync", "<HomeJournalEnd"].map((x) => page.indexOf(x));
  assert.ok(at.every((v) => v > 0), at.join());
  assert.deepEqual([...at].sort((a, b) => a - b), at, "홈 순서");
  const home = code("src/components/HomeExperience.tsx");
  assert.doesNotMatch(home, /home-next-tag|OUR GALLERY/, "다음 일정은 아래 표가 한 번만 말한다 · 영어 머리말 없음");
  assert.doesNotMatch(code("src/components/TodayTogether.tsx"), /DAILY RITUAL|✨/);
});

test("홈 수조 — 위아래 쓸기는 페이지가, 옆 · 두 손가락은 수조가 받는다", () => {
  const scene = read("src/lib/aqua3d/scene.ts");
  assert.match(scene, /state\.hero\?"pan-y":""/);
  assert.match(scene, /const wheel=\(e:WheelEvent\)=>\{if\(photoOn\|\|inTunnel\|\|!\(e\.ctrlKey\|\|\(state\.freeCam&&!state\.hero\)/, "홈에서 마우스 휠이 수조에 갇힌다");
  // 넓은 수조가 주인공이다(2026-11-21 사용자) — 남는 높이를 다 쓰되 360px 아래로 줄이지 않는다
  assert.match(css, /--home-hero-h: clamp\(min\(50svh, 360px\), calc\(100svh - \d+px[^;]*\), 480px\)/);
  assert.match(css, /\.home-aqua-hero-shell \{[^}]*height: var\(--home-hero-h\)/);
  assert.match(read("src/components/HomeWorld.tsx"), /var\(--home-hero-h, /, "계절 풍경도 같은 높이");
});

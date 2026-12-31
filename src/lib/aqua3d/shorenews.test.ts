import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SHORE_SEEN, emptyNews, sameNews, shoreGuide, shoreMid, shoreStop, sideLabel } from "./shorenews.ts";

const scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8"), view = readFileSync("src/components/Aquarium3D.tsx", "utf8"), css = readFileSync("src/styles/games.css", "utf8");

test("옆으로 가기 — 그쪽에서 가장 가까운 동물과 함께 있는 무리의 가운데", () => {
  assert.equal(shoreStop([], 1, 5), null);
  assert.equal(shoreStop([12], 1, 5), 12);
  // 오른쪽: 10 이 가장 가깝고 13 은 함께(5 안), 30 은 다음 걸음 몫
  assert.equal(shoreStop([30, 13, 10], 1, 5), 11.5);
  // 왼쪽: -4 가 가장 가깝고 -8 은 함께, -20 은 다음
  assert.equal(shoreStop([-20, -4, -8], -1, 5), -6);
});

test("비스듬한 해변 카메라 — 앞에 선 몸일수록 더 옆을 봐야 가운데 온다", () => {
  assert.equal(shoreMid(20, -3, -3, 0.52), 20);
  // 눈으로 본 값: 오른쪽 아래의 펭귄을 눌러도 화면이 0.5 밖에 안 갔다(2026-12-31). 몸이 보는 깊이보다 10 앞이면 5.7 더 간다
  assert.ok(Math.abs(shoreMid(20, 7, -3, 0.52) - 25.73) < 0.02);
  assert.ok(shoreMid(20, -9, -3, 0.52) < 20);
});

test("안내 줄 — 오르는 동물이 있는데 모두 물에 있을 때만 말한다", () => {
  const n = emptyNews(); assert.equal(shoreGuide(n), null, "오르는 동물이 없는 수조엔 말하지 않는다");
  n.can = 2; assert.match(shoreGuide(n) ?? "", /모두 바다에서/);
  n.here = 1; assert.equal(shoreGuide(n), null); n.here = 0; n.left.n = 1; assert.equal(shoreGuide(n), null);
  assert.equal(sideLabel({ n: 2, id: 7, mix: false }, "아프리카펭귄"), "아프리카펭귄 2"); assert.equal(sideLabel({ n: 3, id: 7, mix: true }, "아프리카펭귄"), "동물 3"); assert.equal(sideLabel({ n: 1, id: 7, mix: false }, undefined), "동물 1");
});

test("달라졌을 때만 알린다 — 안 바뀌면 화면을 다시 그리지 않는다", () => {
  const a = emptyNews(), b = emptyNews(); assert.ok(sameNews(a, b));
  a.here = 1; b.here = 3; assert.ok(sameNews(a, b), "화면 안 마릿수는 있다 · 없다만 본다");
  b.right = { n: 1, id: 5, mix: false }; assert.ok(!sameNews(a, b)); a.right = { n: 1, id: 6, mix: false }; assert.ok(!sameNews(a, b), "가까운 동물이 바뀌면 이름도 바뀐다");
  a.right.id = 5; assert.ok(sameNews(a, b)); a.right.n = 0; b.right.n = 0; a.right.id = 1; assert.ok(sameNews(a, b));
});

test("해변 보기에서만 세고, 화면은 눌렀을 때만 옮긴다", () => {
  assert.ok(SHORE_SEEN > 0.8 && SHORE_SEEN < 1);
  assert.ok(scene.includes("shoreTell(beachNow&&!sel&&!photoOn);"));
  // 물에 누워 쉬는 해달은 뭍에 오르지 않는다 — 세면 '모두 바다에서'가 거짓말이 된다
  assert.match(scene, /const lander=[^\n]*sw\.haul&&!sw\.float/);
  assert.match(scene, /shoreGo\(side\)\{if\(disposed\|\|beachPan===null\)return;/);
  assert.equal(scene.split("shoreStop(").length - 1, 1, "자리를 옮기는 곳은 누른 때 하나뿐");
  // 세기 · 들어서기 · 누르기가 같은 자리 셈을 쓴다
  assert.equal(scene.split("midPan(").length - 1, 3);
});

test("단추 — 손가락에 맞는 크기 · 한 곳에서 그린다", () => {
  assert.equal(view.split("<ShoreSides").length - 1, 1); assert.match(view, /controller\.current\?\.shoreGo\(/);
  const rule = css.match(/\.aqua-shore-go \{[^}]*\}/)?.[0] ?? ""; assert.match(rule, /min-height: 44px/); assert.match(rule, /bottom: 92px/);
});

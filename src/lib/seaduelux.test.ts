/* 바다 낚시 대결 UX/UI 개선(2026-12-21) 잠금 — 거절 vs 시간 초과 · 신청 카운트다운 · '시작!' 표시 · 레벨 미달 대결 차단 ·
 * 그만두기/닫기/뒤로가기 보호 · 카운트다운 던지기 차단 · 협동 뜰채 충돌 차단 · 대결 중 빠른 낚시 흐름 · 가로/세로 겹침 방지 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ASK_GAP_MS, ASK_MS, COUNT_S, Duel } from "./seaduel.ts";

const code = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const game = code("../components/VoyageGame.tsx");
const duelUi = code("../components/voyage/SeaDuel.tsx");
const hook = code("./useSeaDuel.ts");
const css = readFileSync(new URL("../styles/voyage.css", import.meta.url), "utf8");

const A = "aaaaaaa2", B = "bbbbbbb3";

test("신청 거절 vs 시간 초과 사유를 가르고, 신청 카운트다운 · 재신청 남은 초 · 시작! 구간을 정확히 잰다", () => {
  const a = new Duel(A);
  assert.ok(a.ask(B, 1000));
  assert.equal(Math.ceil(a.askLeft(1000)!), Math.ceil(ASK_MS / 1000));
  assert.equal(Math.ceil(a.askLeft(6000)!), Math.ceil((ASK_MS - 5000) / 1000));
  assert.equal(a.canAskLeft(B, 6000), Math.ceil((ASK_GAP_MS - 5000) / 1000));
  a.tick(1000 + ASK_MS + 10);
  assert.equal(a.state.k, "idle");
  assert.equal(a.takeDeclineWhy(), "timeout");
  assert.equal(a.takeDeclineWhy(), null, "한 번 읽으면 지워진다");

  // 상대가 직접 거절한 경우
  const c = new Duel(A);
  assert.ok(c.ask(B, 50_000));
  const id = (c.state as { id: string }).id;
  c.room({ k: "d", a: "no", t: B, to: A, id }, 51_000, true, () => true);
  assert.equal(c.takeDeclineWhy(), "no");

  // 받은 신청(asked)도 남은 초가 줄고, 시작 직후 0.9초 동안 goFlash 가 켜진다
  const b = new Duel(B), bk = () => b.state.k;
  b.room({ k: "d", a: "ask", t: A, to: B, id: "abcdefghij" }, 2000, true, () => true);
  assert.equal(bk(), "asked");
  assert.equal(Math.ceil(b.askLeft(7000)!), Math.ceil((ASK_MS - 5000) / 1000));
  b.answer(true, 7500);
  b.presence(true, 7600);
  b.duel({ k: "g", t: A }, 10_000, () => true);
  assert.equal(bk(), "count");
  assert.equal(b.goFlash(10_500), false);
  b.tick(10_000 + COUNT_S * 1000);
  assert.equal(bk(), "play");
  assert.equal(b.goFlash(10_000 + COUNT_S * 1000 + 200), true, "시작 직후 '시작!' 표시");
  assert.equal(b.goFlash(10_000 + COUNT_S * 1000 + 950), false, "0.9초 뒤 사라짐");
});

test("레벨 미달 낚시터 · 경계 밖 상대 차단 + 카운트다운 중 던지기 차단 + 대결 중 협동 뜰채 충돌 차단", () => {
  assert.match(game, /if \(!p \|\| !seaApi\.current\.here\(t\) \|\| !h \|\| !fishSpotAt\(h\.x, h\.z\)\) return false; if \(lockedRef\.current\) return false; const q = p\.track\.shown; if \(!fishSpotAt\(q\.x, q\.z\)\) return false;/);
  assert.match(game, /function duelAnchor\(\): boolean \{ const g = game\.current, h = hud\.current; if \(!g \|\| !h \|\| lockedRef\.current\) return false;/);
  assert.match(game, /duelRef\.current\.duel\.state\.k === "count"\) return;/);
  assert.match(game, /if \(duelK !== "count"\) return;[\s\S]*?again\(\)/);
  assert.match(game, /coopRef\.current = \{ ask: \(dist\) => \{ if \(!duelingRef\.current && !bossLive\.current\) C\.ask\(dist\); \}/);
  assert.match(game, /!dueling && !duelDone && !isNewcomer\(st!, who\)/);
  assert.doesNotMatch(game, /둘 다 닻을 내리고/);
});

test("그만두기 · 닫기 · 뒤로가기 보호 + 대결 중 빠른 낚시 · 재대결 · 상대 상태 배지 · 레이아웃 충돌 해소", () => {
  assert.match(game, /const quitDuelAsk = \(\) => ask\(\{ message: "대결을 그만둘까요\?"/);
  assert.match(game, /if \(duelLive\) \{ void ask\(\{ message: "지금 닫으면 대결이 끝나요"/);
  assert.match(game, /if \(D\.duel\.state\.k === "done"\) \{ D\.reset\(\); return false; \}/);
  assert.match(game, /if \(\(dkNow === "play" \|\| dkNow === "end"\) && !c\.special\) \{[\s\S]*?again\(\); return true;/);
  assert.match(game, /대결 점수 제외/);
  assert.match(duelUi, /if \(onAskQuit && !\(await onAskQuit\(\)\)\) return; api\.quit\(\);/);
  assert.match(duelUi, /다시 겨루기/);
  assert.match(duelUi, /voy-duel-peer-st/);
  assert.match(duelUi, /voy-duel-bar/);
  assert.match(duelUi, /이 기기 누적 전적/);
  assert.match(hook, /left < 0 \? -Math\.ceil\(-left\) : Math\.ceil\(left\)/);
  assert.match(css, /\.voy-duel-quit \{[^}]*left: 12px;[^}]*min-height: 40px;/);
  assert.match(css, /\.voy-shell\.is-duel \.voy-dock \.voy-round:not\(\.is-bait\)/);
  assert.match(css, /\.voy-shell\.is-duel \.voy-fight \{ left: 10px; right: calc\(50% \+ 22px \+ min\(44vh, 152px\)\);/);
});

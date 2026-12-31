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
  assert.match(game, /if \(!p \|\| !seaApi\.current\.here\(t\) \|\| !h \|\| !fishSpotAt\(h\.x, h\.z\)\) return false; if \(lockedRef\.current\) return false; const q = p\.at\(\); if \(!fishSpotAt\(q\.x, q\.z\)\) return false;/);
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

/* ── 대결 화면 다듬기(2026-12-29, §10.116) ── */
const duel29 = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("겨루는 동안과 결과 창 위에는 남의 소식 · 축하 단추 · 낚시 안내가 뜨지 않는다", () => {
  const game = duel29("../components/VoyageGame.tsx");
  assert.match(game, /const tell = useCallback\(\(text: string, big = false\) => \{ if \(!duelingRef\.current\) \{ say\(text, big\); return; \}/, "소식은 tell 한 곳에서 거른다");
  const hear = game.slice(game.indexOf("const hear = useCallback"), game.indexOf("}, [tell, logChat]);"));
  assert.ok(hear.length > 200 && !/\bsay\(/.test(hear), "남의 말 · 자랑은 say 를 바로 부르지 않는다");
  assert.match(hear, /if \(busy\) logChat\(h\.n, h\.line\);[^\n]*else if \(!h\.far\) setCheer/, "겨루는 동안 온 자랑은 채팅 기록에 남는다");
  assert.match(game, /\{cheer && !dueling && !duelDone && <button type="button" className="voy-cheer"/, "대결 전에 떠 있던 축하 단추도 걷는다");
  assert.match(game, /const fishCoachOn = fishCoach && [^;]*&& !dueling && !duelDone && !duelAsk;/, "낚시 안내는 결과를 닫은 뒤에");
  assert.match(game, /if \(duelK !== "idle" \|\| !heldNews\.current\) return;[^\n]*heldNews\.current = null; say\(h\.text, h\.big\);/, "들고 있던 소식은 결과를 닫으면 한 번만");
});

test("가로 화면 대결 안내는 점수판(아래 끝 114px) 밑, 왼쪽 끝에 선다", () => {
  const css = duel29("../styles/voyage.css"), at = css.indexOf("/* 가로모드 대결 전용 배치"), land = css.slice(at, css.indexOf("\n}", at));
  assert.ok(at > 0);
  const hint = land.match(/\.voy-shell\.is-duel \.voy-hint, \.voy-shell\.is-duel \.voy-hint\.is-reel \{([^}]*)\}/)?.[1] ?? "";
  assert.ok(Number(hint.match(/top: calc\(var\(--game-safe-top, 0px\) \+ (\d+)px\)/)?.[1]) >= 114, hint);
  assert.match(hint, /left: 12px; transform: none;/);
  assert.match(land, /\.voy-hint\.is-bite \{[^}]*left: 25%; transform: translateX\(-50%\);/, "입질 말풍선은 예전처럼 내 반쪽 가운데");
  assert.match(land, /:has\(> :is\(\.voy-duel-ask, \.voy-duel-invite, \.voy-duel-turn\)\) \.voy-hint:not\(\.is-bite\) \{ visibility: hidden; \}/, "신청 · 연결 중 칸 · 역전 띠와 겹치지 않는다");
});

test("둘로 나눈 화면에서만 뱃전 거품을 잘게 찢고, 상대 카메라는 상대 배와 같이 옮긴다", () => {
  const scene = duel29("./voyage3d/scene.ts"), ocean = duel29("./voyage3d/ocean.ts");
  assert.match(scene, /ocean\.uniforms\.uClose\.value = split \? 1 : 0;/);
  assert.match(ocean, /uClose: \{ value: 0 \}/, "평소 항해 · 낚시는 0 — 그림이 그대로다");
  assert.match(ocean, /vec2 br=vec2\(1\.,0\.\); ?if\(uClose>\.5\)/);
  assert.match(scene, /const sx = f\.x - cam2Boat\.x, sz = f\.z - cam2Boat\.y; cam2Pos\.x \+= sx; cam2Pos\.z \+= sz; cam2Look\.x \+= sx; cam2Look\.z \+= sz;/);
  assert.ok(scene.indexOf("cam2Boat.set(f.x, f.z)") > scene.indexOf("const sx = f.x - cam2Boat.x"), "옮긴 뒤에 자리를 적는다");
});

test("낚시 설명이 떠 있어도 대결 신청이 앞에 보이고, 설명은 비켜 있는 동안 키보드를 막지 않는다(2026-12-30)", () => {
  assert.match(game, /duelAsk = duelK === "asking" \|\| duelK === "asked" \|\| duelK === "linking"/);
  assert.match(game, /const coachOn = coach && !duelAsk && !dueling && !duelDone && !crewAsk;/);
  assert.match(game, /\{coachOn && ready && !newcomer && <GameCoach id="voyage_v1"/);
  assert.match(game, /const fishCoachOn = [^;]*!duelAsk;/);
  assert.equal(game.split("coach: coachOn || fishCoachOn").length - 1, 2, "키보드 막기도 보이는 설명만 본다");
});

test("점수판 밑의 글은 띠 → 가운데 글 → 내 쪽 한 줄 순서로 서로 안 겹친다(세로 · 가로)", () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, ""), top = (sel: string) => [...plain.matchAll(new RegExp(sel.replace(/[.:()]/g, "\\$&") + " \\{[^}]*?top: calc\\(var\\(--game-safe-top, 0px\\) \\+ (\\d+)px", "g"))].map((m) => +m[1]);
  const toast = top(".voy-shell.is-duel .voy-toast"), toastUnder = top(".voy-shell.is-duel:has(.voy-duel-turn) .voy-toast"), line = top(".voy-shell:has(.voy-toast) .voy-duel-line"), lineUnder = top(".voy-shell:has(.voy-toast):has(.voy-duel-turn) .voy-duel-line");
  assert.deepEqual([toast.length, toastUnder.length, line.length, lineUnder.length], [3, 3, 3, 3], "넓은 화면 · 세로 · 가로 폰 하나씩");
  // 점수판 아래 끝: 넓은 화면(옛 상자) 174 · 세로 122(상자를 걷었다, 2026-12-30) · 가로 폰 112, 띠 아래 끝: 262 · 208 · 183, 가운데 글 높이 38(화면에서 잰 값)
  [[174, 262], [122, 208], [112, 183]].forEach(([board, band], i) => { assert.ok(toast[i] >= board + 4); assert.ok(toastUnder[i] >= band + 4); assert.ok(line[i] >= toast[i] + 40); assert.ok(lineUnder[i] >= toastUnder[i] + 40); });
});

test("가로 화면의 결과 창은 두 칸으로 눕고 단추는 창 아래에 붙어 늘 눌린다", () => {
  assert.match(css, /\.voy-duel-result:has\(> table\) \{[^}]*grid-template-columns: minmax\(0, ?\.7fr\) minmax\(0, ?1fr\)/);
  assert.match(css, /\.voy-duel-result[^{]*> :last-child[^{]*\{[^}]*position: sticky;[^}]*bottom: 0/);
});

test("밤 대결 — 등불 하나를 상대 화면을 그리는 동안만 상대 배로 옮겼다가 되돌린다(내 쪽만 밝았다)", () => {
  const scene = duel29("./voyage3d/scene.ts"), others = duel29("./voyage3d/others.ts");
  assert.match(others, /lampAt\(/); const at = scene.indexOf("others.lampAt(foeLamp)"), draw = scene.indexOf("renderer.render(scene, cam2)", at), back = scene.indexOf("lamp.position.copy(myLamp)", draw);
  assert.ok(at > 0 && draw > at && back > draw, "옮기고 → 그리고 → 되돌린다");
});

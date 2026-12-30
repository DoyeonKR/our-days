/* 바다 낚시 화면 조작(2026-12-21 [사용자: "이제 낚시 관련해서 검토해봐" → "밸런스까지 전부"]) — 이른 챔질 · 뒤로 가기 · 안 보이는 카드 · 두 번 누른 다시 던지기 ·
 * 시스템이 가져간 손가락 · 레벨이 모자란 낚시터 · 저장 못 한 던지기 · 힘겨루기를 가리던 대결 신청. 화면 파일은 @/ 별칭이라 소스(주석을 뗀)로 잠근다 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AGAIN_GUARD_MS, TAP_MS, TAP_PX, sceneTapStrikes } from "./voyageround.ts";

const code = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const game = code("../components/VoyageGame.tsx"), css = readFileSync(new URL("../styles/voyage.css", import.meta.url), "utf8"), duel = code("../components/voyage/SeaDuel.tsx");

test("바다를 만져 챔질 — 기다리는 동안은 움직이지 않은 짧은 톡만, 끌기는 둘러보기", () => {
  assert.equal(sceneTapStrikes("wait", 3, 120), true);
  assert.equal(sceneTapStrikes("wait", TAP_PX + 30, 120), false, "끌기");
  assert.equal(sceneTapStrikes("wait", 2, TAP_MS + 200), false, "길게 누름");
  assert.equal(sceneTapStrikes("fight", 0, 50), false); assert.equal(sceneTapStrikes("idle", 0, 50), false);
  assert.match(game, /const bite = seen\.mode === "fish" && game\.current\?\.round\(\)\.phase === "bite";[^\n]*if \(bite\) press\(\);/, "입질은 누르는 순간");
  assert.match(game, /sceneTapStrikes\(p, Math\.hypot\(e\.clientX - d\.x0, e\.clientY - d\.y0\), performance\.now\(\) - d\.at\)\) press\(\);/, "기다림은 손을 뗄 때");
  assert.doesNotMatch(game, /phase !== "idle"\) press\(\)/, "예전: 누르는 순간 언제나 챔질");
});
test("뒤로 가기는 맨 위 창부터 — 편지 · 물고기 표 · 주인 · 바꿔 담기 · 시트 다음에 바다 여행", () => {
  assert.match(game, /useBackClose\(\(\) => \{ if \(letter\) \{ setLetter\(null\); return false; \} if \(fishList\) \{ setFishList\(null\); return false; \} if \(bossSheet\) \{ setBossSheet\(false\); return false; \} if \(swapOpen\) \{ setSwapOpen\(false\); return false; \} if \(sheet\)/);
});
test("결과 카드는 보이기 전엔 못 누른다 · 다시 던지기 두 번 누름 · 시스템이 가져간 손가락은 던지지 않는다", () => {
  assert.match(css, /@keyframes voy-card \{ from \{ opacity: 0; translate: 0 40px; visibility: hidden; \} \}/);
  assert.ok(AGAIN_GUARD_MS >= 300 && AGAIN_GUARD_MS <= 600);
  assert.match(game, /againAt\.current = performance\.now\(\)/); assert.match(game, /if \(performance\.now\(\) - againAt\.current < AGAIN_GUARD_MS\) return;/);
  assert.match(game, /onPointerCancel=\{castCancel\}/); assert.match(game, /const castCancel = [^\n]*castStop\(\); trace\.current = null;[^\n]*phase: "idle"/);
});
test("레벨이 모자란 낚시터는 닻을 내리기 전에 말한다 · 같은 말을 두 번 띄우지 않는다 · 저장 못 한 던지기를 알린다", () => {
  assert.match(game, /locked \? <p className="voy-slow">/); assert.match(game, /if \(!g \|\| lockedRef\.current\) return;/);
  assert.doesNotMatch(game, /if \(blocked\) \{ say\(blocked\); return; \}/);
  assert.match(game, /say\(x && "reason" in x && x\.reason \?/);
});
test("받은 대결 신청은 내 판이 도는 동안 위에 작게 — 힘겨루기를 가리지 않는다", () => {
  assert.match(game, /<SeaDuel [^>]*busy=\{phase === "fly" \|\| phase === "wait" \|\| phase === "bite" \|\| phase === "fight"\}/);
  assert.match(duel, /voy-duel-invite \$\{busy \? "is-compact" : ""\}/); assert.match(css, /\.voy-duel-invite\.is-compact p \{ display: none; \}/);
});
test("함께 끌어올리기 — 부르기는 1분에 한 번(seaNow) · 받쳐 주면 그 물고기 경험치 +1/4(낚는 사람 저장이 넣는다)", async () => {
  const coop = code("../components/voyage/useCoop.ts");
  assert.match(coop, /export const ASK_GAP_MS = 60_000;/); assert.match(coop, /if \(seaNow\(\) - lastAsk\.current < ASK_GAP_MS\) return; lastAsk\.current = seaNow\(\);/);
  assert.match(game, /me = C\.helped \? \{ \.\.\.by, helped: true \} : by; C\.keep\(\);/);
  const { sellCatch, rollCatch, SPOTS, COOP_HELP_XP, fishingOf } = await import("./fishing.ts"), { createIsland } = await import("./island.ts");
  assert.equal(COOP_HELP_XP, 0.25);
  const st = { ...createIsland("돕기", null, 0), coins: 0 }, c = rollCatch(SPOTS[3], 1, 0.6, 77, { bait: 0 });
  const a = sellCatch(st, c, "2026-12-21", { who: "a", couple: true }), b = sellCatch(st, c, "2026-12-21", { who: "a", couple: true, helped: true });
  assert.ok(a.ok && b.ok); const xa = fishingOf(a.state).xp, xb = fishingOf(b.state).xp; assert.ok(xb > xa && Math.abs(xb - Math.round(xa * 1.25)) <= 1, `${xa} → ${xb}`);
  assert.equal(a.coins, b.coins, "하트는 그대로");
});
test("밸런스 잔손질 — 키보드 튕김 70% · 완벽한 챔질 바닥 380ms · 심해 탐사선 부품 · 상자는 장면의 날만 · 낚싯배 설명 · 릴 단계 보이기", async () => {
  const { VOY_KEY_FLICK, PERFECT_MIN_MS, seaDepthM, reelBoost, strike, idleRound } = await import("./voyageround.ts"), F = await import("./fishing.ts");
  assert.equal(VOY_KEY_FLICK, F.FLICK_FULL * 0.7); assert.equal(F.castBoost({ energy: 1, heat: 0, rate: 2.6 } as never, VOY_KEY_FLICK), 1, "키보드는 튕김 덤 없음");
  assert.match(game, /const flick = keySpin\.current \? Math\.min\(thrown\.flick, VOY_KEY_FLICK\) : thrown\.flick;/); assert.match(game, /castBoost\(thrown\.spin, flick\)/);
  const fish = F.rollCatch(F.SPOTS.find((s) => s.key === "abyss")!, 1, 0.6, 3, { bait: 4 }), at = (ms: number, win: number) => strike({ ...idleRound(), phase: "bite", t: ms / 1000, biteMs: win, seed: 1 }, fish, { power: 30, line: 30 }).perfect;
  assert.equal(PERFECT_MIN_MS, 380); assert.equal(at(370, 600), true, "뒤 낚시터 600ms 창에서 370ms"); assert.equal(at(400, 600), false); assert.equal(at(450, 1000), true, "첫 낚시터는 45% 그대로");
  assert.equal(seaDepthM("abyss"), 2000); assert.equal(seaDepthM("brook"), 0); assert.match(game, /depthM: seaDepthM\(spot\.key\)/);
  const abyss = F.SPOTS.find((s) => s.key === "abyss")!, has = (depthM?: number) => Array.from({ length: 3000 }, (_, i) => F.rollCatch(abyss, 1, 0.6, 9 + i * 7919, { bait: 4, junk: true, method: "float", ...(depthM ? { depthM } : {}) })).some((c) => JSON.stringify(c).includes("junk_probe"));
  assert.equal(has(), false, "깊이 없이는 안 걸린다(예전 바다 여행)"); assert.equal(has(seaDepthM("abyss")), true, "바다 여행 심해에선 걸린다");
  assert.match(game, /if \(d !== day\) \{ g\.clearCrates\(\);/); assert.match(game, /crates: kstDate\(gameNow\(\)\) === sceneDay\.current \? t\.crates : \[\]/);
  assert.doesNotMatch(readFileSync(new URL("./voyage.ts", import.meta.url), "utf8"), /line: "어군탐지기/);
  assert.equal(reelBoost(4), 0.48); assert.equal(reelBoost(9), 0.48); assert.equal(reelBoost(0), 0);
  assert.match(code("../components/voyage/Tackle.tsx"), /reelOf\(st\) > 0 && <p className="aqua-note">릴 \{reelOf\(st\)\}단계/);
});
test("알아보기 쉽게 — 담기 확률의 뜻 · 레벨 · 바꿔 담기 확인 · 낚시 안내 · 입질 낭독 · 릴 값 글 · 미끼 시트 · 저장 중", () => {
  assert.match(game, /수조에 담길 확률 \{pct\(chance\)\} · 빠져나가도 하트 \{Math\.round\(catchValue\(fish\) \/ 2\)/);
  assert.match(game, /상대가 뜰채로 받치면 \+15%p/);
  assert.match(game, /낚시 Lv\.\$\{f\.level\}로 올랐어요!/); assert.match(game, /다음 레벨까지 경험치/);
  assert.match(game, /바다로 보내고 담을까요\?/);
  assert.match(game, /<GameCoach id="voyage_fish_v1" title="낚시" steps=\{FISH_COACH\}/);
  assert.match(game, /aria-live=\{phase === "bite" \? "assertive" : "polite"\}/);
  assert.match(code("../components/voyage/ReelDial.tsx"), /aria-valuetext=\{`/);
  assert.match(game, /no = n > 0 && spot \? castBlock\(fs, spot, "float", b\.key, today, night\) : null/); assert.match(game, /disabled=\{busy \|\| b\.price === 0 \|\| poor\}/);
  assert.match(css, /\.voy-toast \{ position: absolute; z-index: 7;/); assert.match(css, /\.voy-shell:has\(\.voy-sheet\) \.voy-toast \{ z-index: 21; \}/);
  assert.match(game, /seen\.phase === "idle" && !covered && !dueling && !duelDone && !duelAsk;/, "대결 신청 · 대결 · 받쳐 주는 중 · 대결 결과 위엔 낚시 안내를 띄우지 않는다");
  assert.match(game, /저장하는 중이에요…/);
});

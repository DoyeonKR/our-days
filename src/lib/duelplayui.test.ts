/* 대결 놀이 화면(2026-12-29) 잠금 — 릴 · 던지기 · 챔질을 빼앗지 않는다 · 먹물이 누르기를 안 막는다 · 끄는 스위치 · 소리 없음 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const ui = code("../components/voyage/DuelPlay.tsx"), panel = code("../components/voyage/SeaDuel.tsx"), game = code("../components/VoyageGame.tsx"), hook = code("./useSeaDuel.ts"), scene = code("./voyage3d/scene.ts");
const css = readFileSync(new URL("../styles/voyage.css", import.meta.url), "utf8");
const rule = (sel: string) => { const at = css.indexOf(`${sel} {`); assert.ok(at >= 0, sel); return css.slice(at, css.indexOf("}", at)); };

test("놀이 화면은 세는 동안 · 겨루는 동안에만 뜨고, 두 앱이 서로 안 뒤에만 그린다", () => {
  assert.match(panel, /\(s\.k === "count" \|\| s\.k === "play"\) && <DuelPlay key=\{id\} api=\{api\} counting=\{s\.k === "count"\} \/>/);
  assert.match(ui, /if \(!on\) return null;/);
  assert.match(panel, /뛰는 물고기는 눌러서 건지고, 문어를 던져 방해할 수 있어요/);
});

test("화면을 눌러 건지는 손가락은 단추 · 릴 · 카드의 것을 빼앗지 않고, 입질 중 챔질도 그대로 보낸다", () => {
  const down = ui.slice(ui.indexOf("const down = "), ui.indexOf("const guard = "));
  assert.match(down, /!t\.closest\("\.voy-stage"\)\) return;/, "물 화면을 누른 손가락만 듣는다");
  // 릴 · 던지기 · 카드가 물 화면(voy-stage) 안에 들어가면 다시 가로채게 된다 — 물 화면은 자식 없이 닫힌다
  assert.match(game, /className="voy-stage" \{\.\.\.sceneOn\}[^>]*\/>/);
  assert.match(down, /if \(th === "now" && !p\.inn\?\.guard\) guard\(\);/, "이른 헛손질은 막기 단추로만 · 튕기는 판에서는 물을 눌러도 기회를 쓰지 않는다");
  assert.equal(down.match(/e\.stopPropagation\(\)/g)?.length, 4);
  assert.equal(down.match(/!bite/g)?.length, 3, "세 군데 모두 입질 중이면 막지 않는다"); assert.match(down, /if \(t\.closest\("\.voy-stage"\) && !t\.closest\("\.voy-shell"\)\?\.querySelector\("\.voy-hint\.is-bite"\)\) e\.stopPropagation\(\)/, "릴에 붙은 것을 누른 손가락도 물 화면에서만, 입질이 아닐 때만 막는다");
  assert.match(ui, /window\.addEventListener\("pointerdown", down, true\)/, "장면보다 먼저 듣는다");
  assert.match(ui, /window\.removeEventListener\("pointerdown", down, true\)/);
});

test("먹물은 릴 위를 덮는다 — 누르기는 안 막고, 감는 손가락으로는 안 닦인다", () => {
  const z = (sel: string) => Number(/z-index: (\d+)/.exec(rule(sel))![1]);
  assert.ok(z(".voy-duel-inkbox") >= z(".voy-reel") && z(".voy-duel-inkbox") > z(".voy-fight"), "릴 · 장력 막대보다 위 층"); assert.ok(z(".voy-duel-act") > z(".voy-duel-inkbox") && z(".voy-duel-line") > z(".voy-duel-inkbox"));
  assert.match(css, /\.voy-shell\.is-duel \.voy-hint\.is-bite \{ z-index: 6; \}/, "입질 신호는 가리지 않는다");
  assert.ok(game.indexOf("<ReelDial") < game.indexOf("<SeaDuel"), "같은 층이면 뒤에 그린 것이 위");
  // 자(voy-duel-dial)는 다이얼과 같은 자리 — 세로 · 가로
  assert.match(rule(".voy-duel-dial"), /bottom: calc\(var\(--game-safe-bottom, 0px\) \+ 112px\); width: min\(42vw, 190px\)/); assert.match(css, /\.voy-shell\.is-duel \.voy-reel \{ left: 25%; width: min\(42vw, 190px\); \}/); assert.match(rule(".voy-reel"), /bottom: calc\(var\(--game-safe-bottom, 0px\) \+ 112px\)/);
  const wide = "bottom: calc(var(--game-safe-bottom, 0px) + 10px); width: min(44vh, 152px); }"; assert.ok(css.includes(`.voy-duel-dial { left: auto; right: 10px; transform: none; ${wide}`) && css.includes(`.voy-reel { left: auto; right: calc(50% + 10px); transform: none; ${wide}`));
  assert.match(ui, /if \(reelId < 0 && [^\n]*closest\?\.\("\.voy-reel"\)\) \{ reelId = e\.pointerId;/); assert.match(ui, /e\.pointerId === reelId \|\|/); assert.match(ui, /if \(e\.pointerId === reelId\) \{ reelId = -1;/);
  assert.match(ui, /paintInk\(ink\.current, me\.n \* 7 \+ 3, h, spot\)/);
  assert.match(rule(".voy-duel-inkbox"), /pointer-events: none/);
  assert.match(rule(".voy-duel-line"), /pointer-events: none/);
  assert.match(ui, /window\.addEventListener\("pointermove", wipe, \{ capture: true, passive: true \}\)/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.voy-duel-inkbox canvas\.is-hit, \.voy-duel-line, \.voy-duel-act\.is-block\.is-now, \.voy-duel-act\.is-ripe \{ animation: none; \} \}/);
});

test("튕겨 쳐내기 — 단추에서 시작한 손가락만 보고, 릴을 감는 손은 그대로 둔다 · 누르기만으로는 아무 일도 없다 · 때를 떨림으로 알려 주지 않는다", () => {
  assert.match(ui, /onPointerDown=\{\(e\) => \{ e\.stopPropagation\(\); flicks\.current\.down\(e\.pointerId, /); assert.equal(ui.match(/flicks\.current\.down\(/g)?.length, 1, "손가락을 받는 자리는 단추 하나"); assert.doesNotMatch(ui, /setPointerCapture/);
  assert.match(ui, /if \(flicking \|\| performance\.now\(\) < calm\.current\) return;/, "막으려던 손가락이 문어를 던지지 않게"); assert.match(ui, /landed = inn\.n; calm\.current = performance\.now\(\) \+ HIT_CALM_MS;/, "못 막고 맞은 직후에도"); assert.match(ui, /if \(th === "now" && !inn\.guard && nowSaid !== inn\.n\)/);
  for (const t of ["pointermove", "keydown"]) assert.equal(ui.split(`EventListener("${t}"`).length % 2, 1, `${t} 붙인 만큼 뗀다`);
  assert.equal(typeof JSON.parse(readFileSync(new URL("../../public/sea.json", import.meta.url), "utf8")).duelguard, "boolean"); assert.match(game, /useSeaSwitch\("duelguard"\)/);
  const arrow = css.indexOf(".voy-shell .voy-duel-way svg {"); assert.ok(arrow > 0, "voy-shell svg 22px 규칙을 이겨야 화살표가 크다");
});

test("sea.json 의 duelplay 로 끄고, 낚시터 안에서만 켠다 · 장면은 반쪽마다 따로 놓는다 · 소리는 없다", () => {
  assert.match(game, /useSeaSwitch\("duelplay"\)/);
  assert.match(game, /spot: duelSpotKey/);
  assert.match(hook, /duel\.stand\(opts\.current\.spot\(\), opts\.current\.kinds\(\), opts\.current\.flicks\(\)\)/);
  assert.match(scene, /antics\.place\("mine", camera, hero\.palm\(/);
  assert.match(scene, /antics\.place\("foe", cam2, others\.palm\(/);
  assert.match(scene, /antics\.dispose\(\)/);
  assert.match(code("./voyage3d/duelstage.ts"), /offDeck\(p\.x, p\.z, dx, dz, hull\); if \(k === null\) return;/);
  assert.match(code("./voyage3d/hero.ts"), /ak !== "toss" && ak !== "scoop" && ak !== "bat" \? G \* \(1 - s\.grip\) : G/); // 감는 손은 릴에서 떼지 않는다
  // 몸짓 — 상대는 던진 쪽 · 맞은 쪽이 거꾸로고, 움직임 줄이기면 하지 않는다
  assert.match(scene, /!start\.reduced \? anticOf\(playing\.T, playing\.out, playing\.inn, playing\.mine, playing\.inn0\)/);
  assert.match(scene, /anticOf\(foePlay\.T, foePlay\.inn, foePlay\.out, foePlay\.theirs, foePlay\.out0, true\)/);
  assert.doesNotMatch(ui, /new Audio|AudioContext|\.play\(\)/);
});

test("릴에 붙는 것의 그림 — 둘 다 넷을 안다는 약속이 판 도중에 닿아도 받는다", () => {
  const src = code("../components/voyage/DuelPlay.tsx"); assert.match(src, /const fetchSheets = \(\) => \{ if \(asked \|\| !duel\.play\.kinds\) return; asked = true;/); assert.match(src, /raf = requestAnimationFrame\(step\); fetchSheets\(\);/, "매 프레임 본다 — 받은 뒤에는 그냥 지나간다");
  assert.match(code("../components/VoyageGame.tsx"), /busy: r\.deep\.diveLeft > 0 \|\| r\.deep\.warnLeft > 0, dive: r\.deep\.diveLeft > 0, stall:/, "릴이 진짜 파고드는 중인지 알려 준다 — 빠지면 붙어 있는 동안 줄이 더 끊긴다");
});

test("★ 던지기 단추의 그림은 막기 고리와 조각을 나눠 쓴다 — 고리가 남긴 투명도를 물려받지 않는다", () => {
  const src = readFileSync(new URL("../components/voyage/DuelPlay.tsx", import.meta.url), "utf8");
  assert.match(src, /<i key="ring" ref=\{ring\}/);
  assert.match(src, /<i key="pic" className=\{`voy-duel-pic/);
});

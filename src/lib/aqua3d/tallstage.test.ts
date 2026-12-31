import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const ui = src("../../components/Aquarium3D.tsx"), game = src("../../components/AquariumGame.tsx"), css = src("../../styles/games.css");

test("수조가 화면을 채운다 — 창 · 터널 · 해변만, 홈 · 전체 보기 · 사진 · 꾸미기 · 바다 전체는 예전 모양", () => {
  assert.match(ui, /const tall = !hero && !full && !photo && !view\.editing && !\(close && !view\.tunnel && !view\.beach\);/);
  assert.match(ui, /style=\{fitShape && !tall \?/);
  assert.match(css, /\.aqua-tank-3d\.is-tall \{[^}]*height: clamp\(400px, calc\(100dvh - var\(--game-safe-top, 0px\) - var\(--game-safe-bottom, 0px\) - 208px\), 860px\)/, "먹이 주기 줄은 첫 화면에 남긴다");
});

test("물고기를 고르면 수조가 줄어 카드가 한 화면에 들어온다", () => {
  assert.match(game, /className=\{`aqua-stage \$\{sel && !editing \? "has-card" : ""\}`\}/);
  assert.match(css, /\.aqua-stage\.has-card \.is-tall \{ height: clamp\(300px,/);
  assert.ok(css.indexOf(".aqua-stage.has-card .is-tall") > css.indexOf(".aqua-tank-3d.is-tall {"), "뒤에 있어야 이긴다");
});

test("물 위에 뜬 오늘 할 일은 빈 곳에서 물고기 누르기를 막지 않는다 · 사진과 다시 보기에는 안 뜬다", () => {
  assert.match(css, /\.aqua-stage:has\(\.is-tall\) \.aqua-today \{[^}]*pointer-events: none/);
  assert.match(css, /\.aqua-stage:has\(\.is-tall\) \.aqua-today-chip \{ pointer-events: auto; \}/);
  assert.match(game, /today\.length > 0 && !replaying && !photoOpen && \(/);
});

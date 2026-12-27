/* 대결 화면 앞모습 · 역전 · 막판 스퍼트(2026-12-27) 잠금.
 * 규칙(leadOf · leadTurn · finalOf)은 그리기만 정한다 — 점수 · 판정 · 소식 종류는 그대로라 옛 앱과 붙어도 결과가 같다. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type * as T from "three";
import { DUEL_S, FINAL_COUNT_S, FINAL_S, finalOf, leadOf, leadTurn, tally, verdict, type Lead } from "./seaduel.ts";
import { makeBoat } from "./voyage3d/boats.ts";
import { copyBoat } from "./voyage3d/life.ts";

const code = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const duelUi = code("../components/voyage/SeaDuel.tsx");
const rules = code("./seaduel.ts");
const scene = code("./voyage3d/scene.ts");
const others = code("./voyage3d/others.ts");
const css = readFileSync(new URL("../styles/voyage.css", import.meta.url), "utf8");

test("누가 앞서나 — 판정과 같은 문턱, 두 폰이 서로 거울", () => {
  assert.equal(leadOf(30, 0), 1); assert.equal(leadOf(0, 30), -1); assert.equal(leadOf(0, 0), 0);
  assert.equal(leadOf(50.04, 50), 0, "0.05 cm 안은 동점"); assert.equal(leadOf(50.1, 50), 1);
  for (const [a, b] of [[12.3, 40], [40, 12.3], [20, 20], [20.04, 20], [0, 0.1]]) {
    assert.equal(leadOf(a, b) + leadOf(b, a), 0, `${a} · ${b}`);
    const v = verdict({ sum: a, n: 1, best: null }, { sum: b, n: 1, best: null });
    assert.equal(leadOf(a, b), v === "win" ? 1 : v === "lose" ? -1 : 0, `판정과 같다 ${a} · ${b}`);
  }
});

test("역전 — 앞서던 쪽이 바뀔 때만 한 번, 첫 리드는 역전이 아니다", () => {
  let held: Lead = 0; const seen: (string | null)[] = [];
  const step = (now: Lead) => { const t = leadTurn(held, now); held = t.held; seen.push(t.turn); };
  step(0); step(1); step(1); step(-1); step(-1); step(0); step(1); step(0); step(1);
  assert.deepEqual(seen, [null, null, null, "down", null, null, "up", null, null]);
  assert.deepEqual(leadTurn(1, 0), { turn: null, held: 1 }, "동점은 앞섰던 쪽을 잊지 않는다");
});

test("역전은 두 폰에서 반대말로 같은 때 — 같은 잡은 순서를 양쪽에서 세면", () => {
  const order: ["a" | "b", number][] = [["a", 30], ["b", 22], ["b", 15], ["a", 9], ["b", 41], ["a", 80]];
  let sa = 0, sb = 0, ha: Lead = 0, hb: Lead = 0; const ta: (string | null)[] = [], tb: (string | null)[] = [];
  for (const [who, cm] of order) {
    if (who === "a") sa += cm; else sb += cm;
    const x = leadTurn(ha, leadOf(sa, sb)), y = leadTurn(hb, leadOf(sb, sa)); ha = x.held; hb = y.held; ta.push(x.turn); tb.push(y.turn);
  }
  assert.deepEqual(ta, [null, null, "down", "up", "down", "up"]);
  assert.deepEqual(tb, ta.map((t) => (t === "up" ? "down" : t === "down" ? "up" : null)));
});

test("막판 — 남은 초로만 정한다(대결 시계). 15초부터, 마지막 5초는 숫자", () => {
  assert.ok(FINAL_S < DUEL_S && FINAL_COUNT_S < FINAL_S);
  assert.deepEqual(finalOf(null), { on: false, fresh: false, count: 0 });
  assert.deepEqual(finalOf(DUEL_S), { on: false, fresh: false, count: 0 });
  assert.deepEqual(finalOf(FINAL_S + 0.01), { on: false, fresh: false, count: 0 });
  assert.deepEqual(finalOf(FINAL_S), { on: true, fresh: true, count: 0 });
  assert.deepEqual(finalOf(12), { on: true, fresh: false, count: 0 });
  assert.deepEqual(finalOf(5), { on: true, fresh: false, count: 5 });
  assert.deepEqual(finalOf(4.2), { on: true, fresh: false, count: 5 });
  assert.deepEqual(finalOf(0.3), { on: true, fresh: false, count: 1 });
  assert.deepEqual(finalOf(0), { on: false, fresh: false, count: 0 }, "끝난 뒤엔 끈다");
  assert.deepEqual(finalOf(-2), { on: false, fresh: false, count: 0 }, "셈 중(음수)엔 안 켠다");
});

test("연출은 점수 · 소식을 건드리지 않는다 — 새 소식 종류 없음, 판정 함수 그대로", () => {
  assert.match(rules, /export function verdict\(mine: Tally, theirs: Tally\): "win" \| "lose" \| "draw" \{\n {2}if \(Math\.abs\(mine\.sum - theirs\.sum\) < 0\.05\) return "draw";\n {2}return mine\.sum > theirs\.sum \? "win" : "lose";\n\}/);
  const fx = rules.slice(rules.indexOf("export type Lead"), rules.indexOf("export function verdict"));
  assert.ok(fx.length > 200 && !/this\.|out\.push|Date\.now|Math\.random/.test(fx), "연출 규칙은 순수 함수");
  assert.equal(tally([{ i: 0, family: "carp", cm: 30.04 }, { i: 1, family: "carp", cm: 12 }]).sum, 42, "합은 예전 그대로 0.1 단위");
});

test("대결 화면 — 역전 띠 · 막판 열기 · 마지막 숫자를 그리고 진동으로 알린다(소리 없음)", () => {
  assert.match(duelUi, /leadTurn\(seen\.current\.held, lead\)/);
  assert.match(duelUi, /finalOf\(s\.k === "play" \? left : null\)/);
  assert.match(duelUi, /voy-duel-turn is-\$\{turn\.dir\}/); assert.match(duelUi, /voy-duel-turn is-final/);
  assert.match(duelUi, /voy-duel-heat/); assert.match(duelUi, /voy-duel-count is-last/);
  assert.match(duelUi, /haptic\(t\.turn === "up" \?/);
  assert.ok(!/new Audio|AudioContext|\.play\(\)/.test(duelUi), "소리는 쓰지 않는다");
  for (const k of [".voy-duel-turn {", ".voy-duel-turn.is-up", ".voy-duel-turn.is-down", ".voy-duel-heat {", ".voy-duel-count.is-last", "@keyframes voy-duel-slam"]) assert.ok(css.includes(k), k);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.voy-duel-count,[^}]*\.voy-duel-turn, \.voy-duel-split, \.voy-duel-heat \{ animation: none; \}/);
  /* 번쩍임 규칙(.voy-duel-split.is-up)은 클래스 둘이라 .voy-duel-split 하나로는 못 끈다 — 같은 무게의 선택자로 꺼야 한다(화면에서 animation-name 을 재서 찾았다) */
  assert.match(css, /prefers-reduced-motion: reduce\) \{[^}]*\.voy-duel-split\.is-up, \.voy-duel-split\.is-down,[^}]*\{ animation: none; \}/);
  /* 막판 5초 안에 역전이 나면 띠와 큰 숫자가 겹친다(세 크기에서 재서 찾았다) — 띠가 떠 있는 동안 숫자를 숨긴다 */
  assert.match(css, /\.voy-shell:has\(\.voy-duel-turn\) \.voy-duel-count\.is-last \{ visibility: hidden; \}/);
  /* 가로 화면 — 띠는 점수판(아래 끝 114px) 밑 */
  assert.match(css, /\.voy-duel-turn \{ top: calc\(var\(--game-safe-top, 0px\) \+ 124px\);/);
  assert.match(css, /\.voy-duel-(turn|heat) \{[^}]*pointer-events: none;/);
});

test("대결 카메라 — 나도 상대도 던지는 쪽 물 위에서 앞모습(뒤에서 보지 않는다)", () => {
  assert.match(scene, /const FACE = \{ out: 3, side: 1\.9, up: 1\.9, at: 0\.95 \};/);
  assert.match(scene, /tmp\.set\(f\.x \+ f\.dx \* FACE\.out \+ f\.dz \* FACE\.side, f\.y \+ FACE\.up, f\.z \+ f\.dz \* FACE\.out - f\.dx \* FACE\.side\); tmp2\.set\(f\.x, f\.y \+ FACE\.at, f\.z\);/);
  assert.match(scene, /tmp\.set\(o\.x \+ cx \* out - cz \* FACE\.side, o\.y \+ FACE\.up, o\.z \+ cz \* out \+ cx \* FACE\.side\); tmp2\.set\(o\.x, o\.y \+ FACE\.at, o\.z\);/);
  assert.ok(!scene.includes("f.x - f.dx * back"), "상대 뒤에 서던 옛 카메라");
  assert.match(scene, /if \(split !== splitWas\) \{ splitWas = split; first = true; arc = 0; \}/, "나누고 합칠 땐 한 번에 옮긴다");
  assert.match(scene, /\(round\.phase === "landed" \|\| split\) \? railTo : 0;/, "대결 내내 낚시하는 쪽 난간을 내린다");
});

test("대결 상대 배 — 가까이 보는 모델로 바꾸고 돛을 접고 난간을 내린다, 돌려줄 땐 처음대로", () => {
  assert.match(others, /if \(o\.t === cap\.focus && !s\.own\) this\.closeUp\(s, o\.b\);/);
  assert.match(others, /private closeUp\(s: Slot, key: string\) \{\n\s+const old = s\.boat, nb = makeBoat\(key\);/);
  assert.match(others, /this\.untrim\(s\);[^\n]*this\.life\.give\(old\);/, "빌린 배는 처음 모양으로 돌려준다");
  assert.match(others, /if \(s\.own\) disposeTree\(s\.boat\.root\); else this\.life\.give\(s\.boat\);/);
  assert.match(others, /this\.trim\(s, o\.s === "fish" \|\| isFocus \|\| !!o\.fishing\?\.\(\), isFocus, dt, !!cap\.still\);/, "낚시하는 배는 돛을 접는다");
  const drop = others.slice(others.indexOf("private drop(tag: string, s: Slot) {"));
  assert.ok(drop.indexOf("this.untrim(s);") > 0 && drop.indexOf("this.untrim(s);") < drop.indexOf("this.life.give(s.boat)"));
});

test("복사한 배의 난간은 복사본 것 — 원본 난간을 내리지 않는다", () => {
  const inside = (o: T.Object3D, root: T.Object3D) => { for (let c: T.Object3D | null = o; c; c = c.parent) if (c === root) return true; return false; };
  for (const key of ["yacht", "explorer", "cruise", "fisher"]) {
    const m = makeBoat(key), c = copyBoat(m);
    assert.equal(c.rails.length, m.rails.length, key);
    c.rails.forEach((r, i) => { assert.equal(!!r, !!m.rails[i], key); if (r) { assert.ok(inside(r, c.root) && !inside(r, m.root), `${key} 난간 ${i}`); assert.notEqual(r, m.rails[i]); } });
    const far = makeBoat(key, true); assert.deepEqual(copyBoat(far).rails, far.rails.map(() => null), `${key} 오가는 배는 난간이 따로 없다`);
  }
});

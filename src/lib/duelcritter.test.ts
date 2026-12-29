/* 릴에 붙은 게 · 장어 · 가시복(2026-12-29) 잠금 — 어느 손가락으로든 떼어진다 · 거꾸로 도는지 안다 · 그림 · 스위치 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { PULL, ReelCritter, Sense } from "./duelcritter.ts";
import { HOLD_S, PUFF_POKES, type Cling, type Kind } from "./duelplay.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const on = (kind: Kind, t = 1): Cling => ({ kind, t, off: null, wiped: false });
const put = (kind: Kind, d = 164) => { const c = new ReelCritter(); c.place(100, 400, d); c.step(on(kind), 1, null, 0, 1 / 60); return c; };

test("게 — 릴 위에서 눌러 밖으로 끌면 떨어진다. 살짝 끌다 놓으면 도로 문다. 다른 손가락은 상관없다", () => {
  const c = put("crab"); assert.equal(c.press(7, 100, 400), "grab"); assert.equal(c.move(7, 100 + 164 * PULL - 4, 400), false); assert.equal(c.move(3, 400, 400), false, "잡지 않은 손가락"); assert.equal(c.move(7, 100 + 164 * PULL + 4, 400), true);
  const b = put("crab"); b.press(1, 100, 400); b.move(1, 160, 400); b.lift(1); for (let i = 0; i < 40; i++) b.step(on("crab", 1 + i / 60), 1, null, 0, 1 / 60); assert.equal(b.press(1, 100, 400), "grab", "제자리로 돌아왔다"); assert.equal(put("crab").press(1, 300, 400), "none", "릴 밖을 누른 손가락은 안 잡는다");
});

test("가시복 — 세 번 콕콕이면 떨어지고, 누를 때마다 조금 꺼진다. 새로 맞으면 처음부터", () => {
  const c = put("puff"), was = c.swell; assert.equal(c.press(1, 100, 400), "poke"); assert.ok(c.swell < was); for (let i = 2; i < PUFF_POKES; i++) assert.equal(c.press(i, 100, 400), "poke"); assert.equal(c.press(9, 104, 396), "clear");
  c.step(on("puff", 0.1), 2, null, 0, 1 / 60); assert.equal(c.pokes, 0); assert.equal(c.press(1, 100, 400), "poke"); assert.ok(put("puff").swell < 1); const full = put("puff"); full.step(on("puff", HOLD_S.puff), 1, null, 0, 1 / 60); assert.equal(full.swell, 1);
});

test("작은 화면에서도 손가락에 걸린다 — 릴이 작아도 누르는 자리는 지름 76px 아래로 안 준다", () => {
  assert.equal(put("crab", 90).press(1, 100 + 36, 400), "grab"); assert.equal(put("puff", 90).press(1, 100 + 42, 400), "poke");
});

test("떨어진 뒤 · 장어 · 먹물은 눌러도 아무 일 없다 — 장어는 거꾸로 돌려야 풀린다", () => {
  for (const k of ["eel", "ink"] as const) assert.equal(put(k).press(1, 100, 400), "none"); const c = put("crab"); c.step({ ...on("crab"), off: 0.1, wiped: true }, 1, null, 0, 1 / 60); assert.equal(c.press(1, 100, 400), "none");
});

test("도는 쪽 — 떨림으로는 안 바뀌고, 어느 쪽이든 조금 돌리면 바뀐다. 한 바퀴 경계도 넘는다", () => {
  const s = new Sense(); let a = 3; for (let i = 0; i < 30; i++) s.feel(a += 0.2); assert.equal(s.now, 1); for (let i = 0; i < 40; i++) s.feel(a + (i % 2 ? 0.05 : -0.05)); assert.equal(s.now, 1, "떨림"); let turned = 0, now: number = s.now; while (now !== -1 && turned < 1.2) { now = s.feel(a -= 0.1); turned += 0.1; } assert.ok(turned < 0.7, `돌아선 것을 ${turned} 라디안 만에 안다`);
  const w = new Sense(); for (const v of [3.0, 3.1, -3.08, -2.95]) w.feel(v); assert.equal(w.now, 1, "π 를 넘어도 같은 쪽"); w.reset(); assert.equal(w.now, 0);
});

test("그림 셋이 있고 가볍다 · sea.json 의 duelkinds 로 끈다", () => {
  for (const k of ["crab", "eel", "puff"]) { const n = statSync(new URL(`../../public/aqua/duel/${k}.webp`, import.meta.url)).size; assert.ok(n > 8000 && n < 70000, `${k} ${n}`); }
  assert.equal(typeof JSON.parse(read("../../public/sea.json")).duelkinds, "boolean"); assert.match(read("../components/VoyageGame.tsx"), /useSeaSwitch\("duelkinds"\)/);
});

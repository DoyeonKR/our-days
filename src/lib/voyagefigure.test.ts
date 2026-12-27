import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ROD_FORM, RODS, armKits, headKit, legKits, torsoKit } from "./voyage3d/figure.ts";
import { BARE, SLOTS, WEARS, wearId, wearsOf, type Outfit } from "./voyagewear.ts";

/* 옷 표(voyagewear)의 물건마다 조각 코드(voyage3d/figure)에 실제 모양이 있는지 — 표에만 있고 모양이 없으면 기본 옷으로 보인다.
 * figure.ts 는 three 만 불러 node 에서 그대로 지을 수 있다(장면 · 바다 파일은 여기서 부르지 않는다). */
const SRC = readFileSync(new URL("./voyage3d/figure.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
type Built = { index: { count: number } | null; attributes: { position: { count: number; array: ArrayLike<number> } } };
/** 한 조각의 [삼각형 수, 모양 지문(좌표 절댓값의 합)] — 색만 다른 복제는 지문까지 같다 */
const tris = (k: { build(): unknown }): [number, number] => { const g = k.build() as Built, p = g.attributes.position; let sum = 0; for (let i = 0; i < p.array.length; i++) { if (!Number.isFinite(p.array[i])) throw new Error("좌표가 숫자가 아니다"); sum += Math.abs(p.array[i]) * (1 + (i % 3)); } return [(g.index ? g.index.count : p.count) / 3, sum]; };
const shape = (o: Outfit): [number, number] => { const parts = [tris(headKit(o).head), tris(torsoKit(o))]; for (const s of [1, -1] as const) { const a = armKits(o, s), l = legKits(o, s); parts.push(tris(a.up), tris(a.low), tris(a.hand), tris(l.up), tris(l.low), tris(l.foot)); } return [parts.reduce((n, q) => n + q[0], 0), Math.round(parts.reduce((n, q) => n + q[1], 0) * 1e4)]; };
const total = (o: Outfit): number => shape(o)[0];
/** 따로 가지가 없어도 되는 것 — 그 칸의 기본 모양으로 그려지는 옷 */
const DEFAULT_SHAPE = new Set(["top:tee", "bottom:jeans", "shoes:sneaker", "hair:short", "face:round"]);

test("옷 표의 열쇠마다 조각 코드에 그 이름이 있다(없으면 기본 옷으로 보인다)", () => {
  for (const w of WEARS) { if (w.key === "none" || DEFAULT_SHAPE.has(wearId(w))) continue; assert.ok(new RegExp(`"${w.key}"|\\b${w.key}:`).test(SRC), wearId(w)); }
  for (const w of wearsOf("rod")) assert.ok(RODS[w.key], `rod:${w.key}`);
  for (const k of Object.keys(ROD_FORM)) assert.ok(RODS[k], `ROD_FORM.${k}`);
  assert.equal(new Set(wearsOf("rod").map((w) => RODS[w.key].join())).size, wearsOf("rod").length, "낚싯대 색이 서로 다르다");
  const forms = wearsOf("rod").slice(5).map((w) => JSON.stringify(ROD_FORM[w.key] ?? null)); assert.ok(!forms.includes("null"), "새 낚싯대는 색만이 아니라 모양(릴 · 감개 · 장식)도 다르다"); assert.equal(new Set(forms).size, forms.length);
});
test("물건을 하나씩 입혀 남자 · 여자 몸으로 지으면 좌표가 멀쩡하고, 한 칸 안에서 모양이 서로 다르고(색만 다른 복제 없음), 한 물건이 삼각형 9,000개를 넘지 않는다", () => {
  for (const b of ["m", "f"] as const) { const base = total(BARE[b]), seen = new Map<string, string>();
    for (const s of SLOTS) { if (s === "rod") continue; // 낚싯대 모양은 hero.ts 가 RODS · ROD_FORM 으로 짓는다(위 시험)
      for (const w of wearsOf(s)) { const o = { ...BARE[b], [s]: [w.key, 0] } as Outfit, [n, print] = shape(o), id = `${b} ${wearId(w)}`;
        assert.ok(n - base < 9000, `${id} +${n - base}`); const was = seen.get(`${s}:${print}`); assert.ok(!was, `${id} 가 ${was} 와 모양이 같다`); seen.set(`${s}:${print}`, w.key); } } }
});
test("한 벌을 다 입혀도(새 차림 포함) 사람 하나가 삼각형 80,000개 안이다 — 다른 사람은 프레임마다 한 명씩 짓는다", async () => {
  const { LOOKS } = await import("./voyagewear.ts"); for (const { name, outfit } of LOOKS) for (const b of ["m", "f"] as const) { const n = total({ ...outfit, body: b }); assert.ok(n < 80_000, `${name} ${b} ${n}`); }
});

// 그림 카드(README 10.132) — 넓히기 · 항해 일지가 부르는 그림이 하나라도 빠지면 빈 칸이 된다. 표(단계 · 유물 · 이벤트 · 물보라)에 줄을 더하면 그림도 같이 있어야 한다.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { TANKS } from "./aquarium.ts";
import { DECOS, EVENT_KINDS, RELICS } from "./sealog.ts";

const file = (p: string) => new URL(`../../public/${p}`, import.meta.url);
const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const has = (p: string, most: number) => { assert.ok(existsSync(file(p)), `${p} 가 없다`); const n = statSync(file(p)).size; assert.ok(n > 1000 && n < most, `${p} 크기 ${n}`); };

test("넓히기: 수조 단계마다 그림이 있다", () => { for (let t = 1; t <= TANKS.length; t++) has(`aqua/tank/sm/tank_${t}.webp`, 60_000); });
test("항해 일지: 유물 · 할 일 · 물보라 그림이 표와 짝이 맞는다", () => {
  for (const r of RELICS) has(`voyage/relics/${r.key}.webp`, 40_000);
  for (const k of [...EVENT_KINDS, "trial", "wreck", "side", "light"]) has(`voyage/log/${k}.webp`, 40_000);
  for (const d of DECOS) if (d.slot === "wake") has(`voyage/wake/${d.id.replace("wake_", "")}.webp`, 40_000);
});
test("깃발 그림은 바다의 깃발과 같은 무늬를 안다", () => {
  const log = src("components/voyage/SeaLog.tsx"), sea = src("lib/voyage3d/seaplay.ts");
  for (const d of DECOS) if (d.slot === "flag" && d.mark !== "plain") { assert.ok(log.includes(`d.mark === "${d.mark}"`), `일지에 ${d.mark}`); assert.ok(sea.includes(`"${d.mark}"`), `바다에 ${d.mark}`); }
});
test("큰 수조: 보는 자리 넷은 수조 위 한 줄에 있다 — 메뉴 안에만 숨기지 않는다", () => {
  const a = src("components/Aquarium3D.tsx"), row = a.indexOf('className="aqua-spots"');
  assert.ok(row > 0 && a.indexOf('className="aqua-spots"', row + 1) < 0, "줄은 하나");
  assert.match(a, /role="radiogroup" aria-label="수조를 보는 자리"/);
  for (const t of ["바다 창", "터널 안", "돔 안", "해변", "바다 전체"]) assert.ok(a.includes(t), t);
});

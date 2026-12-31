/* 검은 섬의 비탈과 기둥(README 10.149) — 비탈은 층 · 골 · 흰 줄이 보이고, 물가 기둥은 여섯모 돌기둥 다발이다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PLANTS } from "./voyage3d/foliage.ts";

test("비탈의 층은 두 벽 방향을 따로 읽어 섞는다 — 자리값을 섞어 한 번 읽으면 꺾이는 곳에 물결무늬가 생겼다", () => {
  const s = readFileSync("src/lib/voyage3d/matter.ts", "utf8"), i = s.indexOf("if(dk>.01){"), b = s.slice(i, i + 1100); assert.ok(i > 0);
  assert.equal((b.match(/mix\(texture2D\(uMatter,q0\*[^;]*?texture2D\(uMatter,q1\*/g) ?? []).length, 3); assert.doesNotMatch(b, /mix\(vWp\.z,vWp\.x,wz\)/);
  assert.match(s, /float dk=st\*\(1\.-grass\)\*\(1\.-icy\)/, "풀밭 · 얼음은 그대로");
});

test("돌기둥 다발은 예전(삼각형 168개)보다 무겁지 않고 가운데가 높다", () => {
  const made = PLANTS.column(), g = (Array.isArray(made) ? made[0] : made).wood!, at = g.getAttribute("position"), tris = (g.index ? g.index.count : at.count) / 3; assert.ok(tris <= 168 && tris >= 120, `삼각형 ${tris}개`);
  let rim = 0; for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); if (r > 1.1) rim = Math.max(rim, at.getY(i)); }
  let top = 0, topR = 9; for (let i = 0; i < at.count; i++) if (at.getY(i) > top) { top = at.getY(i); topR = Math.hypot(at.getX(i), at.getZ(i)); }
  assert.ok(topR < 0.5, "가장 높은 기둥이 가운데"); assert.ok(rim < top - 0.25, `가장자리 ${rim.toFixed(2)} · 가운데 ${top.toFixed(2)}`);
});

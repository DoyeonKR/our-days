// 바다 지도 · 배 사진(2026-12-30) — 그림과 자리가 어긋나거나 빠지지 않게
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { BOATS, PLACES } from "./voyage.ts";
import { CHART_AT, CHART_H, CHART_SRC, CHART_W, chartAt } from "./voyagechart.ts";

const pub = (p: string) => new URL(`../../public${p.split("?")[0]}`, import.meta.url), src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("섬마다 지도 자리가 있고 서로 안 겹친다 — 가장 좁은 폰(320)에서도 섬 그림이 안 닿는다", () => {
  assert.deepEqual(Object.keys(CHART_AT).sort(), PLACES.map((p) => p.key).sort());
  for (const p of PLACES) { const [x, y] = chartAt(p.x, p.z), at = CHART_AT[p.key]; assert.ok(Math.hypot(x - at[0], y - at[1]) < 1e-6, `${p.key} 에 있는 배가 그 섬 위에 보인다`); assert.ok(x > 0.06 && x < 0.94 && y > 0.05 && y < 0.93, `${p.key} 가 지도 안`); }
  const k = 320 / CHART_W; for (const a of PLACES) for (const b of PLACES) if (a !== b) { const A = CHART_AT[a.key], B = CHART_AT[b.key], dx = Math.abs(A[0] - B[0]) * CHART_W * k, dy = Math.abs(A[1] - B[1]) * CHART_H * k; assert.ok(Math.hypot(dx, dy) > 40, `${a.key} ↔ ${b.key}`); }
});

test("섬 사이의 자리는 매끄럽다 — 배가 움직이는 동안 지도에서 툭 튀지 않는다", () => {
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; let prev = chartAt(Math.cos(a) * 40, Math.sin(a) * 40); for (let r = 60; r < 1700; r += 20) { const q = chartAt(Math.cos(a) * r, Math.sin(a) * r); assert.ok(Math.hypot(q[0] - prev[0], q[1] - prev[1]) < 0.06, `${i} · ${r}m`); assert.ok(q.every((v) => v >= 0 && v <= 1)); prev = q; } }
});

test("지도 그림 · 배 사진 파일이 있고 가볍다 · 화면이 그것을 쓴다", () => {
  assert.ok(existsSync(pub(CHART_SRC)) && statSync(pub(CHART_SRC)).size < 90_000);
  for (const b of BOATS) { const f = pub(`/voyage/boats/${b.key}.webp`); assert.ok(existsSync(f) && statSync(f).size < 24_000, b.key); }
  const v = src("../components/VoyageGame.tsx"), m = src("../components/voyage/SeaMap.tsx");
  assert.ok(v.includes("asset(`/voyage/boats/${b.key}.webp`)") && m.includes("asset(CHART_SRC)"));
  assert.ok(v.includes('duelK !== "count" && duelK !== "play"') && v.includes("<CloseButton onClose={requestClose} />"), "겨루는 동안 나가는 문은 그만두기 하나");
});

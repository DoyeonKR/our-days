import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BLADES, DUNE, TUFTS, duneRise, duneShape, makeDuneGrass } from "./dunes.ts";

test("모래언덕 — 수조 상자 안 · 바다 쪽에서는 솟지 않고, 마루는 정한 높이를 넘지 않는다", () => {
  let top = 0, low = 9;
  for (let x = -30; x <= 30; x += 0.5) {
    for (const back of [-6, -1, 0, DUNE.from]) assert.equal(duneRise(x, back, 1), 0, "동물이 걷는 자리의 높이는 그대로다");
    for (const back of [2, 6, 12]) assert.equal(duneRise(x, back, 0), 0, "앞이 바다면 언덕도 없다");
    assert.equal(duneRise(x, DUNE.end, 1), 0, "뒤로는 다시 바다로 내려간다");
    const crest = duneRise(x, DUNE.crest, 1); top = Math.max(top, crest); low = Math.min(low, crest);
    assert.ok(duneShape(x, 5) >= 0.35 && duneShape(x, 5) <= 1);
  }
  assert.ok(top <= DUNE.high + 1e-9 && top - low > 1, `한 높이의 둑이 아니라 들쭉날쭉한 언덕(${low.toFixed(2)} ~ ${top.toFixed(2)})`);
});

test("언덕 풀 — 전부 수조 뒤에 나고, 한 덩어리로 한 번에 그린다", () => {
  const m = makeDuneGrass({ ground: () => 0, land: () => 1, x0: 1.5, x1: 13, scale: [1.4, 1.1, 1.3], time: { value: 0 } });
  const p = m.geometry.attributes.position, tris = m.geometry.index!.count / 3;
  for (let i = 0; i < p.count; i++) assert.ok(p.getZ(i) < -3, "수조 안에는 아무것도 놓지 않는다");
  assert.ok(tris > 3000 && tris <= TUFTS * BLADES * 3, `삼각형 ${tris}`);
  assert.equal(m.frustumCulled, true, "안 보이는 보기(바다 창 · 터널)에서는 그리지 않는다");
  const again = makeDuneGrass({ ground: () => 0, land: () => 1, x0: 1.5, x1: 13, scale: [1.4, 1.1, 1.3], time: { value: 0 } });
  assert.deepEqual([...again.geometry.attributes.position.array.slice(0, 60)], [...p.array.slice(0, 60)], "열 때마다 같은 언덕");
});

test("가까운 파도 거품 — 넓은 무늬 하나로 뭉개지지 않게 카메라 앞에서만 잔그물로 쪼갠다", () => {
  const sea = readFileSync("src/lib/voyage3d/ocean.ts", "utf8");
  assert.match(sea, /float nearF=1\.-smoothstep\(22\.,70\.,dist\); if\(foam\*nearF>\.004\)/);
});

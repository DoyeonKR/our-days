// 깊이 나들이(2026-12-16 [사용자: "물고기들이 움직임도 다 거의 윗부분에서만 하잖아 … 자유롭게좀"]) — 2026-12-14 판은 무리 짓는 작은 물고기만 재서,
//   숨 쉬는 동물 · 큰 물고기가 대부분인 진짜 수조(9단계 · 깊게 판 수조)는 그대로 위에 몰려 있었다. 그런 구성 그대로 재서 잠근다
import { test } from "node:test";
import assert from "node:assert/strict";
import { FLOAT_Y, habitOf, type Course } from "./habits.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, deepScale, fishCourse, schoolsOf, sinkScale, tallY, tankTall, wideScale } from "./world.ts";
import { stepFish, type StepFish } from "./fishstep.ts";

const TANK: [number, string, number][] = [
  [61, "bluefin", 11.5], [94, "sea_turtle", 6], [164, "japanese_sea_lion", 5.7], [168, "spotted_seal", 4.9], [212, "gentoo_penguin", 2.3], [229, "adelie_penguin", 2.2],
  [230, "steller_sea_lion", 6.7], [242, "spotted_dolphin", 4.5], [256, "spotted_dolphin", 5.3], [250, "manatee", 7.5], [251, "spotted_eagle_ray", 6.4], [260, "walrus", 9],
  [264, "galapagos_sea_lion", 6.6], [268, "great_white", 11.9], [299, "orca", 19.5], [312, "orca", 12.4], [319, "fur_seal", 4.1], [320, "emperor_penguin", 3.3], [326, "sunfish", 4.3], [328, "beluga", 3.7],
];
test("큰 동물이 많은 높은 수조 — 물속 시간의 아래 40% 를 25% 넘게 쓰고, 아래로 안 가던 종도 내려간다", () => {
  const ax = tankAxes(9, tankTall(9), tankDeep(9)), wide = wideScale(3) * ax.x, tall = ax.tall * sinkScale(1), deep = ax.deep * deepScale(1), beach = hasBeach(9);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, 6, beach) - WORLD.floor) * tall;
  const shore = (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide;
  const obstacles = rockObstacles(9, wide, deep), n = TANK.length, byId = new Map(TANK.map(([id, , L]) => [id, L])), H = tallY(FLOAT_Y, tall) - WORLD.floor;
  const schools = schoolsOf(TANK.map(([id, family, length]) => ({ id, family, length })));
  let low = 0, high = 0, wet = 0; const lows = new Map<string, number>(), wets = new Map<string, number>();
  for (const t0 of [0, 1e5]) {
    const bodies = TANK.map(([id, family, length]) => [id, { family, key: family, length, phase: 0, course: {} as Course }] as [number, StepFish]);
    const b = { positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0, shore, beach: { x: 4.65 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const } };
    for (let k = 0; k < 600 * 5; k++) {
      stepFish(bodies, schools, (id) => byId.get(id), t0 + k / 5, k ? 0.2 : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b);
      if (k > 25) for (let i = 0; i < n; i++) {
        const sw = bodies[i][1].swim!, family = TANK[i][1];
        if (sw.haul && (sw.rest ?? 0) > 0.5) continue;
        const f = (b.positions[i * 3 + 1] - WORLD.floor) / H; wet++; wets.set(family, (wets.get(family) ?? 0) + 1);
        if (f < 0.4) { low++; lows.set(family, (lows.get(family) ?? 0) + 1); } else if (f > 0.6) high++;
      }
    }
  }
  assert.ok(low / wet > 0.25, `아래 40% ${(100 * low / wet).toFixed(0)}%`);
  assert.ok(high / wet < 0.5, `위 40% ${(100 * high / wet).toFixed(0)}%`);
  for (const family of ["orca", "spotted_dolphin", "beluga", "galapagos_sea_lion", "steller_sea_lion", "great_white"]) assert.ok(lows.get(family)! / wets.get(family)! > 0.08, `${family} 아래 40% ${(100 * (lows.get(family) ?? 0) / wets.get(family)!).toFixed(0)}%`);
});

test("깊이 나들이는 이어진 길이다 — 높은 수조에서 한 프레임에 튀지 않고 숨 쉬러 수면까지 오른다", () => {
  const tall = 3.94, opts = { tall, deep: 3.75 };
  for (const [family, length] of [["orca", 12], ["beluga", 4], ["great_white", 8], ["sunfish", 4.3], ["fur_seal", 4.1], ["bluefin", 8]] as const) for (const id of [3, 40, 268]) {
    let prev = NaN, worst = 0, top = -Infinity, bottom = Infinity;
    for (let t = 1000; t < 1900; t += 1 / 30) { const y = fishCourse(id, t, length, family, 5.25, opts).y; if (!Number.isNaN(prev)) worst = Math.max(worst, Math.abs(y - prev) * tall); prev = y; top = Math.max(top, y); bottom = Math.min(bottom, y); }
    assert.ok(worst < length * 0.12, `${family} ${id} 한 프레임 위아래 ${worst.toFixed(2)}(몸길이 ${length})`);
    assert.ok(bottom < 0.4 * (FLOAT_Y - WORLD.floor) + WORLD.floor, `${family} ${id} 가장 낮은 자리 ${bottom.toFixed(2)}`);
    if (habitOf(family).breathe) assert.ok(top > 4, `${family} ${id} 숨 쉬는 높이 ${top.toFixed(2)}`);
  }
});

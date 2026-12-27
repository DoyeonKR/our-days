import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { breachAt, canBreach, planBreach } from "./breach.ts";

// 범고래 뛰어오르기(2026-11-15) — 수면 위로 통째로 나갔다 들어오고, 수조 안에 머물고, 끝나면 원래 길로
const cases = [
  { start: { x: -4.6, y: 8.5, z: -.4, hx: 1 }, surface: 18.3, floor: -5.3, halfW: 10, L: 4.6, front: 4.5 },
  { start: { x: 9, y: 2, z: 1, hx: 1 }, surface: 11, floor: -5.3, halfW: 9.4, L: 3, front: 2.5 },
  { start: { x: 0, y: 4, z: 0, hx: -1 }, surface: 6.2, floor: -5.3, halfW: 3.5, L: 1.2, front: 2.4 },
];

test("only the orca breaches", () => {
  assert.ok(canBreach("orca"));
  for (const f of ["spotted_seal", "goldfish", "great_white", "octopus"]) assert.ok(!canBreach(f), f);
});

test("breach leaves the water whole, stays inside the tank and comes back smoothly", () => {
  for (const c of cases) {
    const p = planBreach(c.start, c.surface, c.floor, c.halfW, c.L, c.front);
    assert.ok(p.exitT < p.enterT && p.enterT < p.total, "order");
    let maxY = -Infinity, prev = breachAt(p, 0), airFrames = 0;
    assert.equal(prev.x, c.start.x); assert.equal(prev.y, c.start.y);
    for (let t = 1 / 60; t < p.total; t += 1 / 60) {
      const b = breachAt(p, t);
      maxY = Math.max(maxY, b.y);
      assert.ok(Math.abs(b.x) <= c.halfW + 1e-6, `x inside ${b.x}`);
      assert.ok(b.y >= c.floor, `above floor ${b.y}`);
      // 한 프레임에 몸길이의 40% 넘게 튀지 않는다(공중 · 솟구침 빠르기 포함)
      assert.ok(Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z) < .4 * c.L, `jump at ${t.toFixed(2)}`);
      if (b.air) { airFrames++; assert.ok(b.y >= c.surface - 1e-6, "air is above water"); assert.ok(Math.abs(b.hx) > .2, "never straight up"); }
      prev = b;
    }
    assert.ok(maxY >= c.surface + .8 * c.L, "whole body clears the surface");
    assert.ok(airFrames > 50, "about a second in the air");
    // 수면에서 나가고 들어온다(물보라 자리)
    assert.ok(Math.abs(breachAt(p, p.exitT).y - c.surface) < .05);
    assert.ok(Math.abs(breachAt(p, p.enterT).y - c.surface) < .05);
    // 끝나면 원래 길과 섞는 몫이 0
    assert.ok(breachAt(p, p.total - 1e-3).w < .01);
    assert.equal(breachAt(p, p.total).phase, "done");
  }
});

test("scene wires the breach with splashes on exit and entry", () => {
  const src = readFileSync(new URL("./scene.ts", import.meta.url), "utf8");
  assert.match(src, /trickOf\(m\.family\)&&!inTunnel&&!inDome&&startBreach\(id,m\)/);
  // 물보라 — 계획의 때(나갈 때 · 들어올 때 · 톡톡)마다 한 번씩
  assert.match(src, /while\(br\.fired<pl\.splashes\.length&&t>=pl\.splashes\[br\.fired\]\.t\)/);
  assert.match(src, /splash\.burst\(sp\.x,sp\.z,pl\.surface,L\*sp\.scale,elapsed,sp\.enter,Math\.sign\(b\.hx\)\|\|1,sp\.amount\)/);
  const sp = readFileSync(new URL("./splash.ts", import.meta.url), "utf8");
  // 셰이더 원문은 ASCII 만
  const shaders = [...sp.matchAll(/(?:vertex|fragment)Shader:\s*"([^"]*)"/g)].map((m) => m[1]).join("");
  assert.ok(shaders.length > 100);
  assert.ok(/^[\x00-\x7f]*$/.test(shaders), "shader ascii");
});

// 포유류 재주(2026-11-15 · 2026-12-11 개체별 생태 세분화)
import { familyEcho, planTrick, trickOf, trickSlow } from "./breach.ts";

test("every marine mammal has its own trick", () => {
  assert.equal(trickOf("orca"), "breach");
  for (const f of ["bottlenose_dolphin", "spotted_dolphin"]) assert.equal(trickOf(f), "spin", f);
  for (const f of ["blue_whale", "sperm_whale", "gray_whale"]) assert.equal(trickOf(f), "fluke", f);
  for (const f of ["fur_seal", "steller_sea_lion", "japanese_sea_lion", "galapagos_fur_seal", "galapagos_sea_lion"]) assert.equal(trickOf(f), "hop", f);
  for (const f of ["spotted_seal", "walrus", "pilot_whale", "polar_bear"]) assert.equal(trickOf(f), "spyhop", f);
  assert.equal(trickOf("sea_otter"), "float");
  assert.equal(trickOf("otter"), "twirl");
  assert.equal(trickOf("manatee"), "roll");
  assert.equal(trickOf("dugong"), "roll");
  assert.equal(trickOf("beluga"), "loop", "벨루가는 물 밖으로 나오지 않고 물속에서 한 바퀴(2026-12-13 사용자 요청)");
  assert.equal(trickOf("goldfish"), null);
  // 돌고래는 날렵하게, 대형 고래 · 매너티는 묵직하게
  assert.ok(trickSlow("bottlenose_dolphin") < 1.2 && trickSlow("blue_whale") >= 2.0 && trickSlow("manatee") >= 2.0 && trickSlow("dugong") >= 2.0);
  assert.ok(familyEcho("bottlenose_dolphin").delay < familyEcho("blue_whale").delay);
});

test("tricks stay in the tank, move smoothly and end on the path", () => {
  const surface = 11, floor = -5.3, halfW = 9, L = 2.6;
  for (const kind of ["breach", "spin", "fluke", "hop", "spyhop", "float", "twirl", "roll", "loop"] as const) for (const start of [{ x: -8, y: 2, z: 0, hx: -1 }, { x: 0, y: -2, z: 1, hx: 1 }, { x: 8.5, y: 6, z: -1, hx: 1 }]) {
    const p = planTrick(kind, start, surface, floor, halfW, L, 2.5);
    let prev = p.at(0), above = 0, segments = 0, wasAbove = false, maxRoll = 0, minHy = 1;
    assert.ok(Math.abs(prev.x - start.x) < 1e-6 && Math.abs(prev.y - start.y) < 1e-6, `${kind} starts on the path`);
    for (let t = 1 / 60; t < p.total; t += 1 / 60) {
      const b = p.at(t);
      assert.ok(Math.abs(b.x) <= halfW + 1e-6 && b.y >= floor, `${kind} inside ${b.x} ${b.y}`);
      assert.ok(Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z) < .4 * L, `${kind} no jump at ${t.toFixed(2)}`);
      assert.ok(Number.isFinite(b.hx + b.hy + b.hz + b.roll));
      const up = b.y > surface;
      if (up) above++; if (up && !wasAbove) segments++; wasAbove = up; maxRoll = Math.max(maxRoll, Math.abs(b.roll)); minHy = Math.min(minHy, b.hy);
      prev = b;
    }
    assert.ok(p.at(p.total - 1e-3).w < .02, `${kind} blends back`);
    assert.deepEqual(p.splashes.map((s) => s.t), [...p.splashes.map((s) => s.t)].sort((a, b) => a - b), `${kind} splash order`);
    // 2026-11-20 — 지금 자리에서 넓은 쪽으로, 자리만큼 1 ~ 3번(예전엔 뛸 자리로 먼저 날아가 몸길이 6배/초 넘게 가로질렀다)
    if (kind === "spin") { assert.ok(above > 50, "dolphin spin clears surface"); assert.ok(maxRoll > 3.8 * Math.PI, "two aerial spins"); }
    if (kind === "fluke") { assert.equal(p.splashes.length, 2, "fluke surface + dive splashes"); assert.ok(minHy < -0.5, "dives steep head-down so fluke lifts"); }
    if (kind === "hop") { assert.ok(segments >= 1 && segments <= 3, "one to three hops"); assert.equal(p.splashes.length, segments * 2); }
    if (kind === "spyhop") assert.ok(above > 60, "head above water about two seconds");
    if (kind === "float") { assert.equal(above, 0, "lies at the surface"); assert.ok(Math.abs(maxRoll - Math.PI) < 1e-6, "on its back"); assert.ok(p.splashes.length >= 5, "taps"); }
    if (kind === "twirl") { assert.equal(above, 0, "stays under water"); assert.ok(maxRoll > 3.9 * Math.PI, "two full rolls"); }
    if (kind === "loop") { assert.equal(above, 0, "never leaves the water"); assert.ok(p.peak < surface - .3 * L); assert.equal(p.splashes.length, 0); assert.ok(minHy < -.95, "comes down head first"); }
    if (kind === "roll") { assert.equal(above, 0, "manatee stays underwater"); assert.ok(maxRoll > 1.9 * Math.PI && maxRoll < 2.1 * Math.PI, "one gentle barrel roll"); }
  }
});

test("포유류 재주는 실제 빠르기 — 어디서 눌러도 몸길이 2배/초 안팎(2026-11-20, 예전엔 뛸 자리로 날아가 6.5배/초)", () => {
  for (const [kind, fam] of [["hop", "fur_seal"], ["spyhop", "spotted_seal"], ["float", "sea_otter"], ["twirl", "otter"], ["fluke", "blue_whale"], ["roll", "manatee"], ["roll", "dugong"], ["loop", "beluga"]] as const) for (const sx of [-10, 0, 9]) for (const sy of [-6, 2]) {
    const L = 2.8, p = planTrick(kind, { x: sx, y: sy, z: 0, hx: 1 }, 7.3, -7, 11, L, 4, trickSlow(fam));
    let vmax = 0, prev = p.at(0);
    for (let t = 1 / 60; t < p.total; t += 1 / 60) { const c = p.at(t); if (c.phase !== "back" && prev.phase !== "back") vmax = Math.max(vmax, Math.hypot(c.x - prev.x, c.y - prev.y, c.z - prev.z) * 60 / L); prev = c; }
    assert.ok(vmax < 2.2, `${kind} ${sx},${sy}: ${vmax.toFixed(2)}`);
  }
});

test("벨루가 공중제비 — 물속에서 세로로 한 바퀴, 몸의 위쪽이 끊기지 않고 이어져 꼭대기에서 거꾸로 선다 · 얕은 수조면 작게", () => {
  for (const surface of [11, 4.4, 1.2]) for (const hx of [1, -1]) {
    const floor = -2, L = 2.6, p = planTrick("loop", { x: 0, y: 1, z: 0, hx }, surface, floor, 9, L, 2.5, trickSlow("beluga"));
    let turned = 0, prevA: number | null = null, prevUp: number[] | null = null, flipped = 0, top = -Infinity;
    for (let t = 0; t < p.total; t += 1 / 60) {
      const b = p.at(t); top = Math.max(top, b.y);
      assert.ok(b.y >= floor + .4 * L - 1e-6 || b.phase === "dive" || b.phase === "back", "바닥 위");
      if (b.phase !== "rise") continue;
      const a = Math.atan2(b.hy, b.hx); if (prevA !== null) { let e = a - prevA; e -= Math.PI * 2 * Math.round(e / (Math.PI * 2)); turned += e; } prevA = a;
      // scene 과 같은 식: side = 방향 × 위, 몸 위쪽 = side × 방향, 그 뒤 구르기
      const s = Math.sign(b.hx), up = [-b.hy * s, Math.abs(b.hx)].map((v) => v * (Math.abs(b.roll) > 1 ? -1 : 1));
      if (prevUp) assert.ok(prevUp[0] * up[0] + prevUp[1] * up[1] > .95, `몸 위쪽이 이어진다 ${t.toFixed(2)}`);
      prevUp = up; if (up[1] < -.9) flipped++;
    }
    assert.ok(Math.abs(Math.abs(turned) - Math.PI * 2) < .15, "한 바퀴");
    assert.ok(flipped > 10, "꼭대기에서 거꾸로");
    assert.ok(top <= Math.max(1, surface - .35 * L) + 1e-6, "수면 아래");
  }
});

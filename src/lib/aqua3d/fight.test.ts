import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FAMILIES } from "../aquarium.ts";
import { isArmed, isGentle } from "../brawl.ts";
import { FIGHT_LONGEST, closest, createFight, fightStyleOf, noseOf, turnOf, type FightHit, type FightPhase, type FightStyle } from "./fight.ts";
import { TUSSLE_LONGEST, type HuntStyle } from "./hunt.ts";

// 싸움 장면의 몸놀림(2026-12-29) — 누가 이기는지는 brawl.ts 가 이미 정했고, 여기선 그 결과까지 가는 길이 살아 있는 몸처럼 보이는지를 본다.
const BOX = { minX: -10, maxX: 10, minZ: -4.8, maxZ: 4.8, top: 4.6 };
const FLOOR = -5.3;
// [이기는 쪽 자리에 올 종, 몸길이, 상대, 몸길이] — 몸 쓰는 법이 서로 다른 짝
const PAIRS: [string, number, string, number][] = [
  ["orca", 8, "great_white", 6], ["polar_bear", 4, "walrus", 5], ["polar_bear", 4, "great_white", 7], ["hammerhead", 4, "blue_marlin", 4],
  ["piranha", 1, "mandarin_fish", 1.6], ["moray", 2, "octopus", 2.4], ["king_crab", 2, "snow_crab", 1.6], ["king_crab", 2, "barracuda", 2],
  ["steller_sea_lion", 4, "walrus", 5], ["kraken", 8, "sperm_whale", 10], ["giant_trevally", 2, "goliath_grouper", 2.8],
];
const make = ([fa, la, fb, lb]: (typeof PAIRS)[number], winner: 0 | 1, seed: number) => createFight({
  a: { len: la, family: fa, armed: isArmed(fa), pos: [-6, 0, -1], dir: [1, 0, 0] }, b: { len: lb, family: fb, armed: isArmed(fb), pos: [5, 2, 2], dir: [0, 0, 1] },
  winner, by: 0, seed, odds: 0.55, box: BOX, floor: () => FLOOR,
});
type Run = { t: number; hits: FightHit[]; phases: Set<FightPhase>; over: number; spin: number; jump: number; low: number; out: number; f: ReturnType<typeof make> };
function play(pair: (typeof PAIRS)[number], winner: 0 | 1, seed: number): Run {
  const f = make(pair, winner, seed), r: Run = { t: 0, hits: [], phases: new Set(), over: 0, spin: 0, jump: 0, low: 9, out: 0, f };
  let was = f.bodies.map((b) => [...b.p]);
  while (!f.done && f.t < 40) {
    f.step(1 / 60); r.phases.add(f.phase); r.hits.push(...f.take());
    const [a, b] = f.bodies, c = closest(a, b); r.over = Math.max(r.over, (a.rad + b.rad - c.d) / Math.min(a.rad, b.rad));
    f.bodies.forEach((x, i) => {
      assert.ok([...x.p, x.yaw, x.pitch, x.roll, x.curl, x.jaw].every(Number.isFinite), `${pair[0]} · ${pair[2]} 숫자가 깨졌다`);
      r.spin = Math.max(r.spin, Math.abs(x.w) / turnOf(x.len)); r.jump = Math.max(r.jump, Math.hypot(...x.p.map((v, k) => v - was[i][k])) / x.len);
      r.low = Math.min(r.low, x.p[1] - FLOOR); r.out = Math.max(r.out, BOX.minX - x.p[0], x.p[0] - BOX.maxX, BOX.minZ - x.p[2], x.p[2] - BOX.maxZ, x.p[1] - BOX.top);
    });
    was = f.bodies.map((x) => [...x.p]);
  }
  r.t = f.t; return r;
}
const RUNS = PAIRS.flatMap((p) => ([0, 1] as const).filter((w) => w === 0 || !isGentle(p[2])).map((w) => ({ p, w, r: play(p, w, 7919 * (w + 2)) })));
const name = (x: (typeof RUNS)[number]) => `${x.p[0]} > ${x.p[2]}(이긴 쪽 ${x.w})`;

test("싸움은 정해진 시간 안에 끝나고, 서로 노려보고 · 돌고 · 맞붙고 · 쓰러지는 순서를 다 거친다", () => {
  for (const x of RUNS) {
    assert.ok(x.r.f.done && x.r.t > 8 && x.r.t < FIGHT_LONGEST, `${name(x)} ${x.r.t.toFixed(1)}초`);
    for (const k of ["display", "circle", "trade", "finish", "fall"] as const) assert.ok(x.r.phases.has(k), `${name(x)} — ${k} 가 없다`);
  }
});

test("이긴 쪽만 때리지 않는다 — 부딪침이 세 번 넘고, 거의 모든 싸움에서 진 쪽도 한 번은 문다", () => {
  let both = 0;
  for (const x of RUNS) {
    const real = x.r.hits.filter((h) => !["trail", "miss", "ink"].includes(h.kind)); assert.ok(real.length >= 3, `${name(x)} 부딪침 ${real.length}`);
    if (new Set(real.map((h) => h.by)).size === 2) both++;
  }
  assert.ok(both >= RUNS.length * 0.7, `둘 다 때린 판 ${both}/${RUNS.length}`);
});

test("몸이 순간 이동하거나 팽이처럼 돌지 않고, 수조 밖 · 바닥 아래로 나가지 않는다", () => {
  for (const x of RUNS) {
    assert.ok(x.r.jump < 0.25, `${name(x)} 한 장(1/60초)에 몸길이의 ${x.r.jump.toFixed(2)}`);
    assert.ok(x.r.spin < 4.2, `${name(x)} 도는 빠르기 ${x.r.spin.toFixed(1)}배`);
    assert.ok(x.r.out < 0.05 && x.r.low > -0.05, `${name(x)} 밖으로 ${x.r.out.toFixed(2)} · 바닥 ${x.r.low.toFixed(2)}`);
    assert.ok(x.r.over < 1.05, `${name(x)} 몸이 겹친 깊이 ${x.r.over.toFixed(2)}`);
  }
});

test("끝에는 진 쪽만 축 늘어진다", () => {
  for (const x of RUNS) { const w = x.r.f.bodies[x.w], l = x.r.f.bodies[1 - x.w]; assert.ok(l.limp > 0.8 && w.limp < 0.2, `${name(x)} 이긴 쪽 ${w.limp.toFixed(2)} · 진 쪽 ${l.limp.toFixed(2)}`); }
});

test("같은 씨앗이면 두 폰에서 같은 싸움이고, 씨앗이 다르면 다른 싸움이다", () => {
  const sum = (r: Run) => JSON.stringify([r.t.toFixed(4), r.hits.length, r.f.bodies.map((b) => b.p.map((v) => v.toFixed(5)))]);
  assert.equal(sum(play(PAIRS[0], 0, 11)), sum(play(PAIRS[0], 0, 11))); assert.notEqual(sum(play(PAIRS[0], 0, 11)), sum(play(PAIRS[0], 0, 12)));
});

test("게 · 가재는 바닥을 딛고 싸운다 — 몸을 곧추세우지 않는다", () => {
  for (const foe of ["snow_crab", "barracuda"]) {
    const f = make(["king_crab", 2, foe, 1.6], 0, 5); let tilt = 0, high = 0;
    while (!f.done && f.t < 40) { f.step(1 / 60); f.take(); for (const b of f.bodies) if (b.style === "claw") { tilt = Math.max(tilt, Math.abs(b.pitch) + b.rear); if (f.t > 6) high = Math.max(high, b.p[1] - b.rad - FLOOR); } }
    assert.ok(tilt < 0.35 && high < 0.6, `${foe} 기울기 ${tilt.toFixed(2)} · 뜬 높이 ${high.toFixed(2)}`);
  }
});

test("곰 · 물범류는 일어서서 가슴을 맞대고, 그때 몸통이 실제로 닿는다", () => {
  let met = 0;
  for (const seed of [3, 4, 5, 6]) {
    const f = make(["steller_sea_lion", 4, "walrus", 5], 0, seed); let gap = 9, up = 0, seen = false;
    while (!f.done && f.t < 40) { f.step(1 / 60); f.take(); if (f.phase !== "clinch") continue; seen = true; const [a, b] = f.bodies; gap = Math.min(gap, closest(a, b).d - a.rad - b.rad); up = Math.max(up, Math.min(a.rear, b.rear)); }
    if (seen) met++;
    if (seen) assert.ok(gap < 0.15 && up > 0.8, `씨앗 ${seed} 사이 ${gap.toFixed(2)} · 선 정도 ${up.toFixed(2)}`);
  }
  assert.ok(met >= 2, `맞붙은 판이 ${met}번뿐이라 아무것도 재지 못했다`);
});

test("몸 쓰는 법은 실제 동물을 따른다 — 모든 계열에 하나씩", () => {
  const want: [string, FightStyle][] = [["orca", "whale"], ["great_white", "shark"], ["blue_marlin", "bill"], ["moray", "eel"], ["octopus", "arm"], ["polar_bear", "bear"], ["walrus", "seal"], ["king_crab", "claw"], ["piranha", "fish"]];
  for (const [k, s] of want) assert.equal(fightStyleOf(k), s, k);
  for (const f of FAMILIES) assert.ok(fightStyleOf(f.key), f.key);
  const b = make(PAIRS[1], 0, 1).bodies[0], low = noseOf(b)[1]; b.rear = 1; assert.ok(noseOf(b)[1] > low + b.len * 0.2, "일어서면 입도 올라간다");
});

test("물속 피는 물빛을 입힌 뒤에 그린다 — 먼 바다를 등진 자리에서 사라지지 않게", () => {
  const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8"), post = readFileSync(new URL("./post.ts", import.meta.url), "utf8");
  assert.match(scene, /setMurk\(murkBursts\)/); assert.match(scene, /isMurk=\(k:BurstKind\)=>k==="blood"\|\|k==="ink"\|\|k==="chunk"/); assert.match(post, /setMurk\(/);
  assert.match(scene, /gone=bt\.fell<0\?0:/, "이빨 없는 쪽이 이기면 쓰러진 쪽을 비춘다");
});

// ── 물고 물리는 싸움(2026-12-29) [사용자: "한번에 먹히는게 아니고 반항도하고 도망도 가다가 극적으로 먹히는 그런 액션들"]
type Story = { t: number; held: boolean; breaks: number; back: number; fled: boolean; far: number; kinds: Set<string>; done: boolean; out: number; jump: number };
function story(a: [string, number], b: [string, number], winner: 0 | 1, seed: number, hunt?: HuntStyle): Story {
  // 장면은 첫 덮침이 닿은 순간 이 계산으로 넘어온다 — 게임에서 재니 두 몸의 가운데 거리가 사냥꾼 몸길이의 0.13 ~ 0.69배였다(2026-12-29) — 씨앗마다 0.3 ~ 0.7배를 고루 본다. 쫓는 사냥은 멀리서도 되는지 본다
  const near0 = hunt && hunt !== "charge", f = createFight({ a: { len: a[1], family: a[0], armed: isArmed(a[0]), pos: near0 ? [-2, 0, 0] : [-6, 0, -1], dir: [1, 0, 0] }, b: { len: b[1], family: b[0], armed: isArmed(b[0]), pos: near0 ? [-2 + a[1] * (0.3 + (seed % 5) * 0.1), 0, 0] : [5, 2, 2], dir: [0, 0, 1] }, winner, by: 0, seed, odds: 0.6, box: BOX, floor: () => FLOOR, ...(hunt ? { hunt } : {}) });
  const W = f.bodies[winner], L = f.bodies[1 - winner], r: Story = { t: 0, held: false, breaks: 0, back: 0, fled: false, far: 0, kinds: new Set(), done: false, out: 0, jump: 0 };
  let bit = false, near = true, was = f.bodies.map((x) => [...x.p]);
  while (!f.done && f.t < 60) {
    f.step(1 / 60);
    for (const h of f.take()) { r.kinds.add(h.kind); if (/trail|miss|ink/.test(h.kind)) continue; if (h.by === winner && /bite|tear/.test(h.kind)) bit = true; else if (h.by !== winner && bit) r.back++; }
    const gap = closest(W, L).d - W.rad - L.rad;
    if (bit && near && gap > Math.min(W.len, L.len) * 0.5) { r.breaks++; near = false; } if (gap < 0.1) near = true;
    if (f.phase === "flee") { r.fled = true; r.far = Math.max(r.far, gap); }
    if (f.held) r.held = true;
    f.bodies.forEach((x, i) => { r.jump = Math.max(r.jump, Math.hypot(...x.p.map((v, k) => v - was[i][k])) / x.len); r.out = Math.max(r.out, BOX.minX - x.p[0], x.p[0] - BOX.maxX, BOX.minZ - x.p[2], x.p[2] - BOX.maxZ, x.p[1] - BOX.top); }); was = f.bodies.map((x) => [...x.p]);
  }
  r.t = f.t; r.done = f.done; return r;
}
const SEEDS = [1, 2, 3, 4, 5, 6].map((s) => s * 7919);

test("한 번 물렸다고 끝나지 않는다 — 진 쪽이 뿌리치고 떨어져 달아나고, 달아나다 되받아치고, 끝내 물려서 끝난다", () => {
  const pairs: [[string, number], [string, number]][] = [[["orca", 8], ["great_white", 6]], [["polar_bear", 4], ["walrus", 5]], [["moray", 2], ["octopus", 2.4]], [["giant_trevally", 2], ["goliath_grouper", 2.8]], [["hammerhead", 4], ["blue_marlin", 4]]];
  for (const [a, b] of pairs) {
    const runs = SEEDS.map((s) => story(a, b, 0, s)), name = `${a[0]} > ${b[0]}`, sum = (k: (r: Story) => number) => runs.reduce((n, r) => n + k(r), 0) / runs.length;
    assert.ok(runs.every((r) => r.done && r.t < FIGHT_LONGEST - 0.55), `${name} 시간에 쫓겨 잘렸다`);
    assert.ok(runs.every((r) => r.fled), `${name} 달아나는 장면이 없다`);
    assert.ok(sum((r) => r.breaks) >= 1, `${name} 물린 뒤 떨어져 나오지 않는다 ${sum((r) => r.breaks)}`);
    assert.ok(sum((r) => r.back) >= 0.5, `${name} 물린 뒤 반격이 없다 ${sum((r) => r.back)}`);
    assert.ok(runs.every((r) => r.held), `${name} 마지막에 물고 있지 않다`);
  }
});

test("사냥도 한입에 끝나지 않는다 — 어느 방식이든 달아나고, 잡혀서 끝나고, 순간 이동 · 수조 밖은 없다", () => {
  const hunts: [[string, number], [string, number], HuntStyle][] = [[["orca", 8], ["mackerel", 1.2], "charge"], [["polar_bear", 4], ["atlantic_salmon", 1.5], "charge"], [["moray", 2], ["blue_tang", 0.6], "strike"], [["octopus", 2], ["snow_crab", 1.4], "wrap"], [["snakehead", 2], ["goldfish", 0.6], "ambush"], [["grouper", 3], ["mackerel", 1.2], "gulp"]];
  for (const [a, b, style] of hunts) for (const s of SEEDS) {
    const r = story(a, b, 0, s, style), name = `${a[0]} 의 ${style} 사냥 ${s}`;
    assert.ok(r.done && r.t < TUSSLE_LONGEST - 0.55, `${name} ${r.t.toFixed(1)}초`);
    assert.ok(r.held, `${name} 입에 문 채 끝나지 않는다`); assert.ok(r.t > 1.5, `${name} 너무 빨리 끝난다 ${r.t}`);
    assert.ok(r.jump < 0.25, `${name} 순간 이동 ${r.jump}`); assert.ok(r.out < 0.6, `${name} 수조 밖 ${r.out}`);
  }
});

test("몸놀림만 늘었다 — 새 효과 · 새 부딪침 종류가 없고, 사냥의 몸싸움은 물보라를 더 뿌리지 않는다", () => {
  const src = readFileSync("src/lib/aqua3d/fight.ts", "utf8"), scene = readFileSync("src/lib/aqua3d/scene.ts", "utf8");
  assert.match(src, /kind: "ram" \| "bite" \| "tear" \| "slash" \| "tail" \| "slam" \| "paw" \| "miss" \| "trail" \| "ink";/);
  assert.doesNotMatch(src, /Math\.random\(/, "두 폰에서 같은 싸움이어야 한다");
  assert.match(scene, /if\(!bt\.hunt\)fightSurfaces\.set/, "싸움 상처는 싸움에만");
});

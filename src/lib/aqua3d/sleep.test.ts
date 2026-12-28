// 종마다 다른 잠(2026-12-29 [사용자: "개체들이 웅크려서 자는 모습도 각각 개체마다 특성있게 만들어"]) — 시각만으로 정해지고 · 무리는 함께 자며 · 누르면 깨고 · 자세는 0 에서 시작해 0 으로 끝난다
import "./pinrandom.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FAMILIES, FISH_BASE_CM } from "../aquarium.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { gimmickAt, newGimmickPose, type GimmickPose } from "./gimmicks.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import type { Course } from "./habits.ts";
import { LAND_SLEEPS, SLEEPS, SLEEP_S, WAKE_S, nextSleep, sleepAt, sleepBlocks, sleepLag, sleepPose, sleepStyle, sleepText, wakeUp } from "./sleep.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, fishLength, schoolsOf, tankTall, wideScale } from "./world.ts";

const KEYS = FAMILIES.map((f) => f.key as string), WATER = KEYS.filter((k) => sleepStyle(k));
const STILL = ["starfish", "antarctic_urchin", "giant_clam", "sea_pig", "salp"];

test("모든 종에 잠자는 모습이 하나씩 있다 — 움직이지 않는 다섯 종만 빼고, 글은 카드 한 줄에 든다", () => {
  for (const k of KEYS) {
    const s = sleepText(k);
    if (STILL.includes(k)) { assert.equal(s, "", k); continue; }
    assert.ok([...s].length >= 5 && [...s].length <= 30, `${k} "${s}"`);
  }
  // 해변에 올라가는 종은 뭍에서 자고(열여덟 종이 다 다르다), 물속 잠의 표엔 없다
  assert.equal(Object.keys(LAND_SLEEPS).length, 18); assert.equal(new Set(Object.values(LAND_SLEEPS)).size, 18);
  for (const k of Object.keys(LAND_SLEEPS)) assert.equal(sleepStyle(k), null, k);
  assert.ok(new Set(Object.values(SLEEPS).map((s) => s.kind)).size >= 14, "자는 방식이 다양하다");
  assert.ok(new Set(KEYS.map(sleepText)).size > 90, `서로 다른 글 ${new Set(KEYS.map(sleepText)).size}`);
});

test("시각만으로 정해진다 — 3 ~ 5분에 한 번 32초, 같은 종은 5초 안쪽으로 함께 잠든다", () => {
  for (const k of WATER) {
    const a = nextSleep(11, k, 1000), b = nextSleep(11, k, a + 1);
    assert.ok(b - a > 200 && b - a < 290, `${k} ${b - a}`);
    assert.ok(sleepAt(11, k, a + 10) && !sleepAt(11, k, a - 0.5) && !sleepAt(11, k, a + SLEEP_S + 0.1), k);
    assert.deepEqual({ ...sleepAt(11, k, a + 10)! }, { ...sleepAt(11, k, a + 10)! });
    for (const id of [18, 25, 32]) assert.ok(Math.abs(nextSleep(id, k, a - 20) - a) < 5.01, `${k} 무리`);
  }
  // 수조 전체가 한꺼번에 잠들지 않는다 — 40종이 있을 때 자는 종은 늘 절반 아래
  const mix = WATER.filter((_, i) => i % Math.ceil(WATER.length / 40) === 0);
  let most = 0; for (let t = 0; t < 1500; t += 5) most = Math.max(most, mix.filter((k) => sleepAt(7, k, t)).length);
  assert.ok(most < mix.length / 2, `${most}/${mix.length}`);
});

test("자세는 0 에서 시작해 0 으로 끝나고, 한 프레임에 튀지 않는다", () => {
  const p = newGimmickPose(), q = newGimmickPose(), F = Object.keys(p) as (keyof GimmickPose)[], dt = 1 / 60;
  for (const k of WATER) for (const id of [3, 8]) {
    let moved = 0;
    for (let s = 0; s <= SLEEP_S; s += dt) {
      sleepPose(k, id, s, 1, p);
      if (s > 0) for (const f of F) { const d = Math.abs(p[f] - q[f]); assert.ok(d < (/pitch|yaw|roll/.test(f) ? 0.1 : 0.12), `${k} ${f} ${s.toFixed(2)}초 ${d.toFixed(3)}`); }
      for (const f of F) { assert.ok(Number.isFinite(p[f]), `${k} ${f}`); q[f] = p[f]; }
      moved = Math.max(moved, Math.abs(p.pitch) + Math.abs(p.roll) + Math.abs(p.bend) + Math.abs(p.top) + Math.abs(p.floor) + Math.abs(p.sink) + (1 - p.beat));
    }
    assert.ok(moved > 0.3, `${k} 자는 티가 난다 ${moved.toFixed(2)}`);
    sleepPose(k, id, SLEEP_S - 1e-4, 1, p); for (const f of F) assert.ok(Math.abs(p[f] - (/beat|amp|puff/.test(f) ? 1 : 0)) < 0.02, `${k} 끝 ${f} ${p[f]}`);
  }
});

test("누르면 0.7초에 깨고 그 잠은 다시 들지 않는다 — 길은 뒤로 가지 않고, 깨우지 않은 폰과 다시 같아진다", () => {
  for (const k of ["mackerel", "sperm_whale", "octopus", "moray", "clown"].filter((x) => sleepStyle(x))) {
    const a = nextSleep(5, k, 500), w = wakeUp(5, k, a + 12)!;
    assert.equal(w, a + 12, k); assert.equal(wakeUp(5, k, a + 14, w), w, "두 번 눌러도 처음 깨운 때");
    assert.ok(sleepAt(5, k, w + 0.3, w)!.fade < 1); assert.equal(sleepAt(5, k, w + WAKE_S + 0.05, w), null); assert.equal(sleepAt(5, k, w + 10, w), null);
    assert.ok(sleepAt(5, k, nextSleep(5, k, w) + 8, w), "다음 잠은 그대로 온다");
    let last = NaN; for (let t = a - 2; t < a + 130; t += 1 / 30) { const path = t - sleepLag(5, k, t, w); if (last === last) assert.ok(path - last > -1e-9, `${k} 길이 뒤로 ${path - last}`); last = path; }
    assert.ok(Math.abs(sleepLag(5, k, a + 130, w) - sleepLag(5, k, a + 130)) < 1e-9, `${k} 다시 같은 자리`);
  }
});

test("자는 동안엔 저절로 하는 특기가 끼어들지 않는다", () => {
  for (const k of ["orca", "humpback_whale", "octopus", "mackerel", "moray"]) for (let t = 0; t < 1200; t += 0.5) if (sleepAt(9, k, t)) { assert.equal(gimmickAt(9, k, t), null, `${k} ${t}`); assert.ok(sleepBlocks(9, k, t - 1, t + 1)); }
});

test("뭍의 잠 — 멈춰서 · 모래 위에서만 자고, 한 번 머무는 동안 한 번이다", () => {
  // 물범은 북극곰이 뭍에 있으면 해변을 피한다(haultraits) — 곰은 따로 잰다
  for (const [SEC, fams] of [[1000, ["spotted_seal", "walrus", "otter", "gentoo_penguin", "kappa"]], [800, ["polar_bear"]]] as const) {
  const tier = 9;
  const ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall;
  const shore = (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide, water = WORLD.floor + (5.56 - WORLD.floor) * tall;
  const fish = fams.map((family, i) => ({ id: 100 + i * 7, family, length: fishLength(FISH_BASE_CM[family] ?? 50, "adult" as never) })), n = fish.length, schools = schoolsOf(fish), byId = new Map(fish.map((f) => [f.id, f]));
  const bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 측정용 버퍼(beachwalk.test 와 같다)
  const b: any = { positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0, shore,
    beach: { x: 4.65 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" } };
  const obstacles = rockObstacles(tier, wide, deep), from = new Float32Array(n * 2), naps = fams.map(() => 0), on = fams.map(() => false), HZ = 12;
  for (let k = 0; k < SEC * HZ; k++) {
    stepFish(bodies, schools, (id) => byId.get(id)?.length, k / HZ, k ? 1 / HZ : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b);
    for (let i = 0; i < n; i++) {
      const s = (bodies[i][1] as unknown as { course: Course }).course.sleep ?? 0, x = b.positions[i * 3], y = b.positions[i * 3 + 1], z = b.positions[i * 3 + 2];
      if (s > 0.95 ) {
        if (!on[i]) { on[i] = true; naps[i]++; from[i * 2] = x; from[i * 2 + 1] = z; }
        // 곁을 지나는 이웃에게 조금 밀릴 수는 있어도 자리를 옮기지는 않는다
        const d = Math.hypot(x - from[i * 2], z - from[i * 2 + 1]) / b.lengths[i];
        assert.ok(d < 0.3, `${fams[i]} 자면서 ${d.toFixed(2)} L 옮겨 갔다`); assert.ok(y > water, `${fams[i]} 물속에서 잔다`);
      } else if (s < 0.05) on[i] = false;
    }
  }
  naps.forEach((c, i) => assert.ok(c >= 1 && c <= 16, `${fams[i]} ${SEC}초에 ${c}번`));
  }
});

test("장면 — 뭍에서 자던 몸은 처음 누르면 깨기만 하고, 물속에선 깨면서 특기를 한다", () => {
  const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8");
  assert.match(scene, /if\(\(m\.course\.sleep\?\?0\)>\.2&&!roused\.has\(id\)\)\{roused\.set\(id,fishT\);if\(onLand&&!sw\?\.quad\)/);
  assert.match(scene, /sleepAt\(id,m\.family,fishT,wakes\.get\(id\),SLP\)/);
  const cards = readFileSync(new URL("../../components/aquarium/AquaCards.tsx", import.meta.url), "utf8");
  assert.match(cards, /<b>잠<\/b>/);
});

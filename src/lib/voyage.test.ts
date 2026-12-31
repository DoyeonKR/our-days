import assert from "node:assert/strict";
import { test } from "node:test";
import { SPOTS, fishingOf } from "./fishing.ts";
import { createIsland } from "./island.ts";
import { BOATS, COMBO_MAX, CRATES_A_DAY, CRATE_N, HOME_KEY, PLACES, WORLD_R, boatOf, buyBoat, comboBoost, courseLanes, cratesOf, ferriesAt, flowAt, groundAt, lanesOf, loopsOf, noteTrip, passRing, pickBoat, placeAt, placeOf, ringMissed, ringsTo, schoolAt, shoreCalm, speedOf, startPose, startSail, stepSail, swellAt, voyageOf, windAt, zoneOf, type Sail, type Sea } from "./voyage.ts";

const T0 = Date.UTC(2026, 11, 16, 3);
const isle = () => createIsland("여행", null, T0);
const sea = (o: Partial<Sea> = {}): Sea => ({ t: 0, amp: 0.5, wind: { angle: 0, power: 0 }, ground: groundAt, ...o });
const drive = (boat: string, s: Sail, sec: number, helm: (s: Sail, t: number) => { steer: number; gas: number; boost: boolean }, o: Partial<Sea> = {}) => { const b = boatOf(boat); for (let t = 0; t < sec; t += 1 / 60) s = stepSail(s, helm(s, t), b, sea({ t, ...o }), 1 / 60); return s; };
const toward = (p: { x: number; z: number }) => (s: Sail) => { let d = Math.atan2(p.z - s.z, p.x - s.x) - s.heading; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return { steer: Math.max(-1, Math.min(1, d * 2)), gas: 1, boost: false }; };

test("낚시터 17곳이 전부 지도에 있고 낚시 자리는 깊은 물 위다", () => {
  assert.deepEqual(PLACES.map((p) => p.key).filter((k) => k !== HOME_KEY).sort(), SPOTS.map((s) => s.key).sort());
  for (const p of PLACES) { const z = zoneOf(p); assert.ok(groundAt(z.x, z.z) < -3, `${p.name} 자리 바닥 ${groundAt(z.x, z.z).toFixed(1)}`); assert.ok(Math.hypot(z.x, z.z) < WORLD_R - 100, p.name); assert.equal(placeAt(z.x, z.z)?.key, p.key); assert.ok(groundAt(p.x, p.z) > 1, `${p.name} 섬이 물 위로`); }
});
test("섬끼리 · 낚시 자리끼리 겹치지 않는다", () => {
  for (const a of PLACES) for (const b of PLACES) if (a.key < b.key) { assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + 60, `${a.name} · ${b.name}`); const p = zoneOf(a), q = zoneOf(b); assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > p.r + q.r, `${a.name} · ${b.name} 자리`); }
});
test("낮은 레벨의 낚시터일수록 항구에서 가깝다 — 뗏목의 첫 항해는 30초 안", () => {
  const d = (k: string) => Math.hypot(zoneOf(placeOf(k)!).x, zoneOf(placeOf(k)!).z);
  assert.ok(d("brook") < 260); assert.ok(d("galapagos") > 1300); assert.ok(d("abyss") > 1300);
  const z = zoneOf(placeOf("brook")!); let s = startSail(startPose(), boatOf("raft")), t = 0;
  while (t < 60 && placeAt(s.x, s.z)?.key !== "brook") { s = stepSail(s, toward(z)(s), boatOf("raft"), sea({ t }), 1 / 60); t += 1 / 60; }
  assert.ok(t < 30, `${t.toFixed(1)}초`);
});
test("비싼 배일수록 먼 길을 빨리 간다 — 이름값은 속도 · 튼튼함 · 레이더 중 하나는 더 낫다", () => {
  for (let i = 1; i < BOATS.length; i++) { const a = BOATS[i - 1], b = BOATS[i]; assert.ok(b.level > a.level && b.price > a.price); assert.ok(b.speed > a.speed || b.hull > a.hull, b.name); }
  const run = (k: string) => drive(k, startSail({ x: 900, z: 900, heading: 0.8 }, boatOf(k)), 20, () => ({ steer: 0, gas: 1, boost: false }), { ground: () => -26, amp: 1.5 }).dist;
  assert.ok(run("cruise") > run("raft") * 3.5, `${run("cruise").toFixed(0)} / ${run("raft").toFixed(0)}`);
});
test("튼튼한 배는 높은 물결에 덜 느려진다", () => {
  const ratio = (k: string) => { const v = (amp: number) => speedOf(drive(k, startSail({ x: 0, z: 0, heading: 0 }, boatOf(k)), 12, () => ({ steer: 0, gas: 1, boost: false }), { ground: () => -26, amp })); return v(2.2) / v(0.5); };
  assert.ok(ratio("raft") < 0.75); assert.ok(ratio("explorer") > 0.93);
});
test("부딪히면 튕겨 나오고 땅에 올라서지 않는다 — 열아홉 배 모두", () => {
  for (const b of BOATS) for (const key of ["ocean", "pond", "harbor"]) {
    const p = placeOf(key)!; let s = startSail({ x: p.x + p.r + 160, z: p.z + 12, heading: Math.PI }, b), hit = false;
    for (let t = 0; t < 40; t += 1 / 60) { s = stepSail(s, { steer: 0, gas: 1, boost: true }, b, sea({ t }), 1 / 60); hit ||= s.crash > 0; assert.ok(Number.isFinite(s.x + s.z + s.y)); }
    assert.ok(hit, `${b.name} ${p.name} 안 부딪힘`); assert.ok(groundAt(s.x, s.z) < 0.6, `${b.name} ${p.name} 땅 위 ${groundAt(s.x, s.z).toFixed(2)}`);
  }
});
test("쾌속정은 먼 바다 물결에서 날아오르고, 크루즈는 안 뜬다", () => {
  const jumps = (k: string) => { let s = startSail({ x: 0, z: 0, heading: Math.PI + 0.53 }, boatOf(k)), n = 0; for (let t = 0; t < 40; t += 1 / 60) { const was = s.air; s = stepSail(s, { steer: 0, gas: 1, boost: true }, boatOf(k), sea({ t, amp: 1.55, ground: () => -26 }), 1 / 60); if (was > 0.35 && s.air === 0) n++; } return n; };
  assert.ok(jumps("speed") >= 3, `${jumps("speed")}`); assert.equal(jumps("cruise"), 0);
});
test("고리를 이으면 빨라지고, 안 이으면 풀린다", () => {
  let s = startSail({ x: 0, z: 0, heading: 0 }, boatOf("raft")); for (let i = 0; i < 20; i++) s = passRing(s, boatOf("raft"));
  assert.equal(comboBoost(s.combo), 1 + COMBO_MAX * 0.025); s = drive("raft", s, 10, () => ({ steer: 0, gas: 1, boost: false }), { ground: () => -26 }); assert.equal(s.combo, 0);
});
test("물길 고리는 어느 두 곳 사이에서도 물 위에만 놓인다", () => {
  for (const a of PLACES) for (const b of PLACES) if (a !== b) { const r = ringsTo(zoneOf(a), zoneOf(b), a.seed * 31 + b.seed, groundAt); for (const p of r) assert.ok(groundAt(p.x, p.z) <= -5); if (Math.hypot(zoneOf(a).x - zoneOf(b).x, zoneOf(a).z - zoneOf(b).z) > 200) assert.ok(r.length >= 2, `${a.name} → ${b.name}`); }
});
test("안내하는 물길은 섬을 가로지르지 않는다 — 고리만 따라가면 닿는다", () => {
  for (const a of PLACES) for (const b of PLACES) if (a !== b) for (const seed of [1, 7, 23]) {
    const from = zoneOf(a), to = zoneOf(b), way = [from, ...ringsTo(from, to, seed, groundAt), to];
    for (let i = 1; i < way.length; i++) { const p = way[i - 1], q = way[i], n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 4); for (let k = 0; k <= n; k++) assert.ok(groundAt(p.x + (q.x - p.x) * k / n, p.z + (q.z - p.z) * k / n) <= -3, `${a.name} → ${b.name} (${seed}) ${i}번째 구간이 뭍을 지난다`); }
  }
});
test("상자 — 날마다 같은 자리, 물 위, 하루 10개까지만 하트", () => {
  const day = "2026-12-16", c = cratesOf(day); assert.equal(c.length, CRATE_N); assert.deepEqual(c, cratesOf(day)); assert.notDeepEqual(c, cratesOf("2026-12-17")); for (const p of c) assert.ok(groundAt(p.x, p.z) < -8);
  const st = isle(), trip = { at: "brook", found: ["brook"], crates: [0, 1, 2, 2], dist: 120.4, combo: 5 };
  const a = noteTrip(st, trip, day); assert.ok(a.coins > 0); assert.equal(a.state.coins - st.coins, a.coins); assert.equal(voyageOf(a.state).crates.length, 3);
  assert.equal(noteTrip(a.state, trip, day).coins, 0, "같은 상자는 두 번 안 친다");
  const all = noteTrip(a.state, { ...trip, crates: c.map((x) => x.id) }, day); assert.equal(voyageOf(all.state).crates.length, CRATES_A_DAY);
  assert.equal(voyageOf(noteTrip(all.state, trip, "2026-12-17").state).crates.length, 3, "다음 날은 새로"); assert.equal(noteTrip(all.state, { ...trip, crates: [40] }, "2026-12-15").coins, 0, "지난 날로 돌려도 더 안 준다");
});
test("배 사기 — 레벨 · 하트를 보고, 산 배는 남고, 낚시 저장은 그대로", () => {
  const st = { ...isle(), coins: 5000 }; assert.equal(voyageOf(st).boat, "raft"); assert.equal(buyBoat(st, "rowboat").ok, false);
  const hi = { ...st, fishing: { ...fishingOf(st), level: 8 } }, r = buyBoat(hi, "tongtong"); assert.ok(r.ok); if (!r.ok) return;
  assert.equal(r.state.coins, 2000); assert.deepEqual(voyageOf(r.state).boats, ["raft", "tongtong"]); assert.equal(voyageOf(r.state).boat, "tongtong"); assert.deepEqual(r.state.fishing, hi.fishing);
  assert.equal(buyBoat(r.state, "tongtong").ok, false); assert.equal(pickBoat(r.state, "cruise").ok, false); assert.ok(pickBoat(r.state, "raft").ok);
});
test("망가진 저장값을 읽어도 뗏목으로 시작한다", () => {
  for (const voyage of [null, 3, "x", [], { boats: "a", boat: 7, crates: [-1, 999, "2"], found: [1], dist: NaN, look: -4 }]) { const v = voyageOf({ fishPlus: { voyage } }); assert.deepEqual(v.boats, ["raft"]); assert.equal(v.boat, "raft"); assert.deepEqual(v.crates, []); }
});
test("바다 상태 — 먼 바다가 더 높고 물가는 잔잔하며, 물고기 떼는 낚시 자리 안에 온다", () => {
  assert.ok(swellAt(1600, 0, null) > swellAt(0, 0, null) * 2); assert.ok(shoreCalm(0) < 0.3 && shoreCalm(-20) > 0.95); let n = 0;
  for (let k = 0; k < 60; k++) for (const p of PLACES) { const s = schoolAt(p, T0 + k * 600_000); if (s) { n++; assert.equal(placeAt(s.x, s.z)?.key, p.key); } } assert.ok(n > 60 * 17 * 0.2 && n < 60 * 17 * 0.5, `${n}`);
  const w = windAt(T0); assert.ok(w.power >= 0.4 && w.power <= 1);
});
test("크게 틀었다가 펴면 튀어 나간다 — 살짝 튼 것은 아니다", () => {
  // 시각을 이어서 돌린다 — 되감으면 물결이 한 칸에 바뀌어 배가 떠오른다
  for (const boat of BOATS) {
    const go = (hold: number) => { let s = startSail({ x: 0, z: 0, heading: 0 }, boat), kicks = 0, top = 0; for (let i = 0; i < (8 + hold + 1.5) * 60; i++) { const t = i / 60, steer = t >= 8 && t < 8 + hold ? 1 : 0; s = stepSail(s, { steer, gas: 1, boost: false }, boat, sea({ t, ground: () => -26 }), 1 / 60); if (s.kicked) kicks++; if (t >= 8 + hold) top = Math.max(top, speedOf(s)); } return { kicks, top }; };
    const big = go(1.1), small = go(0.3); assert.equal(big.kicks, 1, boat.name); assert.equal(small.kicks, 0, boat.name); assert.ok(big.top > small.top * 1.15, `${boat.name} ${big.top.toFixed(1)} / ${small.top.toFixed(1)}`);
  }
});
test("물살 — 깊은 물에만 흐르고, 타면 빨라진다", () => {
  const L = lanesOf(); assert.ok(L.length >= 24, `${L.length}`); for (const l of L) for (const p of l.pts) assert.ok(groundAt(p.x, p.z) < -8);
  const l = L[0], a = l.pts[10], b = l.pts[11], f = flowAt(a.x, a.z)!; assert.ok(f.x * (b.x - a.x) + f.z * (b.z - a.z) > 0); assert.equal(flowAt(99999, 0), null);
  const v = (flow?: Sea["flow"]) => speedOf(drive("raft", startSail({ x: 0, z: 0, heading: 0 }, boatOf("raft")), 8, () => ({ steer: 0, gas: 1, boost: false }), { ground: () => -26, flow })); assert.ok(v(() => ({ x: 1, z: 0 })) > v() * 1.3);
  assert.ok(L.filter((x) => Math.hypot(x.x, x.z) < 500).length >= 3, "첫 바다에도 물살이 있다");
});
test("오가는 배 — 땅을 지나지 않고, 시각이 같으면 같은 자리, 뚝뚝 끊기지 않는다", () => {
  assert.ok(loopsOf().length >= 7, `${loopsOf().length}`); assert.deepEqual(ferriesAt(T0), ferriesAt(T0));
  for (let k = 0; k < 400; k++) { const a = ferriesAt(T0 + k * 7000), b = ferriesAt(T0 + k * 7000 + 16); a.forEach((f, i) => { assert.ok(groundAt(f.x, f.z) < -6, `${f.boat} ${f.id}`); assert.ok(Math.hypot(f.x - b[i].x, f.z - b[i].z) < 0.6); }); }
});
test("긴 배도 물길만 따라가면 물가에 걸려 서 있지 않는다 — 크루즈 · 탐사선으로 모든 구간", () => {
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const key of ["cruise", "explorer"]) for (const A of PLACES) for (const B of PLACES) {
    if (A === B) continue; const b = boatOf(key), p = startPose(A.key), z = zoneOf(B), rings = ringsTo(p, z, 7, groundAt, b); let s = startSail(p, b), i = 0, t = 0, still = 0, worst = 0;
    while (t < 300 && Math.hypot(s.x - z.x, s.z - z.z) >= z.r) {
      while (i < rings.length && (Math.hypot(rings[i].x - s.x, rings[i].z - s.z) < 5 + b.len * 0.22 || (rings[i].x - s.x) * Math.cos(rings[i].a) + (rings[i].z - s.z) * Math.sin(rings[i].a) < -6)) i++;
      const g = rings[i] ?? z, a = wrap(Math.atan2(g.z - s.z, g.x - s.x) - s.heading);
      s = stepSail(s, { steer: Math.max(-1, Math.min(1, a * 2)), gas: Math.abs(a) > 0.9 ? 0.45 : 1, boost: false }, b, { t, amp: 0.6, wind: { angle: 0, power: 0 }, ground: groundAt, flow: flowAt }, 1 / 30); t += 1 / 30;
      still = t > 6 && speedOf(s) < b.speed * 0.15 ? still + 1 / 30 : 0; worst = Math.max(worst, still);
    }
    assert.ok(t < 300 && worst < 3, `${key} ${A.key}>${B.key} ${t.toFixed(0)}s 멈춤 ${worst.toFixed(1)}s`);
  }
});

test("비껴 지나친 고리는 넘어간다 — 앞에 있는 고리는 남는다", () => {
  const rings = [{ x: 50, z: 0, a: 0 }, { x: 110, z: 0, a: 0 }];
  assert.equal(ringMissed(rings, 0, { x: 40, z: 20 }), false);
  assert.equal(ringMissed(rings, 0, { x: 60, z: 20 }), true);
  assert.equal(ringMissed(rings, 1, { x: 60, z: 20 }), false);
  assert.equal(ringMissed(rings, 0, { x: 60, z: 300 }), false); // 딴 데를 다니는 중이면 그대로 둔다
  assert.equal(ringMissed(rings, 2, { x: 0, z: 0 }), false);
});

test("물길을 놓으면 길 위에 물살이 있다 — 앞으로 밀어 주고 얕은 곳은 안 지난다", () => {
  let trips = 0, withLane = 0;
  for (const a of PLACES) for (const b of PLACES) {
    if (a === b) continue; const rings = ringsTo(startPose(a.key), zoneOf(b), 7, groundAt, boatOf("fisher")), lanes = courseLanes(rings, groundAt); if (rings.length >= 5) { trips++; if (lanes.length) withLane++; }
    for (const l of lanes) { assert.equal(l.pts.length, 26); for (let i = 0; i + 1 < l.pts.length; i++) { const p = l.pts[i], q = l.pts[i + 1]; assert.ok(groundAt(p.x, p.z) <= -4); assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 14); } const p = l.pts[12], q = l.pts[13], f = flowAt(p.x, p.z, lanes)!; assert.ok(f.x * (q.x - p.x) + f.z * (q.z - p.z) > 0); }
  }
  assert.ok(withLane / trips > 0.9, `${withLane}/${trips}`);
});

/** 케이프타운 폴스만 — 가장 나중에 연 낚시터(2026-12-31, README §10.146).
 *  생물이 다른 바다와 겹치지 않는지 · 무리 비율 · 스위치 · 주인과 이무기의 못 · 섬 모양을 잠근다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAMILIES } from "./aquarium.ts";
import { CAPE_ANATOMY, CAPE_FAMILIES, CAPE_KEY, CAPE_KEYS, CAPE_NIGHT, CAPE_ON, CAPE_POOL, CAPE_TIMED } from "./capefamilies.ts";
import { SPOTS, baitIndex, catchValue, rollCatch, spotMinBait } from "./fishing.ts";
import { BOSSES, TIMED_FISH, TIMED_ONLY } from "./fishingworld.ts";
import { IMUGI_BOSSES } from "./imugi.ts";
import { PLACES, placeHeight } from "./voyage.ts";
import { FISH_HABITS, habitOf } from "./aqua3d/habits.ts";
import { GIMMICKS } from "./aqua3d/gimmicks.ts";
import { sleepText } from "./aqua3d/sleep.ts";

test("스위치 하나로 낚시터 · 계열 · 때 손님 · 주인 · 자리가 함께 켜진다", () => {
  assert.equal(CAPE_ON, true);
  assert.equal(CAPE_FAMILIES.length, CAPE_KEYS.length);
  assert.ok(SPOTS.some((s) => s.key === CAPE_KEY)); assert.ok(PLACES.some((p) => p.key === CAPE_KEY));
  assert.ok(readFileSync("src/lib/voyage.ts", "utf8").includes('["cruise", "palace", CAPE_KEY]'), "여객선 길");
});

test("생물 — 모두 새 종이고 다른 낚시터 어디에도 살지 않는다 · 두족류 · 포유류 · 해변 동물 · 상어가 다 있다", () => {
  const keys = FAMILIES.map((f) => f.key);
  assert.equal(new Set(keys).size, keys.length, "계열 key 겹침");
  for (const f of CAPE_FAMILIES) assert.equal(FAMILIES.filter((x) => x.name === f.name).length, 1, `이름 겹침 ${f.name}`);
  for (const k of CAPE_KEYS) {
    assert.ok(keys.includes(k), k);
    for (const s of SPOTS) if (s.key !== CAPE_KEY) assert.ok(!s.pool.some(([f]) => f === k), `${k} 가 ${s.key} 에도 산다`);
    for (const t of TIMED_FISH) if (t.species === k) assert.equal(t.spot, CAPE_KEY, `${k} 때 손님 자리`);
    assert.ok(CAPE_ANATOMY[k], `${k} 몸 표`); assert.ok(GIMMICKS[k], `${k} 특기`); assert.ok(sleepText(k).length > 4, `${k} 잠`);
  }
  // 이 만에 사는 종은 이 표의 종뿐이다(다른 바다의 물고기를 빌려 채우지 않는다)
  for (const [f] of SPOTS.find((s) => s.key === CAPE_KEY)!.pool) assert.ok(CAPE_KEYS.includes(f), `${f} 는 다른 바다의 종`);
  assert.ok(CAPE_KEYS.filter((k) => FISH_HABITS[k]?.ceph || /argonaut/.test(k)).length >= 2, "두족류 둘");
  assert.ok(CAPE_KEYS.filter((k) => FISH_HABITS[k]?.haul).length >= 3, "해변에 오르는 동물 셋");
  assert.ok(CAPE_KEYS.filter((k) => /seal|otter|dolphin|whale/.test(k)).length >= 4, "포유류 넷");
  assert.ok(CAPE_KEYS.filter((k) => /shark$/.test(k)).length >= 4, "상어 넷");
});

test("가장 멋진 놈들만 — 희귀 아래는 없다 · 시작 미끼(오징어살)로 넷이 문다", () => {
  for (const f of CAPE_FAMILIES) assert.ok(["희귀", "영웅", "전설", "신화", "태초"].includes(f.grade), `${f.key} ${f.grade}`);
  const spot = SPOTS.find((s) => s.key === CAPE_KEY)!;
  assert.equal(baitIndex(spotMinBait(spot).key), baitIndex("bait_squid"));
  assert.equal(CAPE_FAMILIES.filter((f) => f.grade === "희귀").length, 4);
  assert.equal(CAPE_POOL.length + CAPE_TIMED.length, CAPE_FAMILIES.length, "무리에 살거나 때 손님이거나 하나다");
  for (const t of CAPE_TIMED) assert.ok(TIMED_ONLY.has(t.species), `${t.species} 는 때에만`);
});

test("실제 크기 — 남방긴수염고래가 가장 크고 갑오징어 · 조개낙지가 가장 작다", () => {
  const by = [...CAPE_FAMILIES].sort((a, b) => b.cm - a.cm).map((f) => f.key);
  assert.equal(by[0], "southern_right_whale"); assert.deepEqual(by.slice(-2).sort(), ["argonaut", "patchwork_cuttlefish"]);
  for (const k of CAPE_KEYS) assert.ok(habitOf(k), k);
});

test("주인 '폭풍을 부르는 꼬리' — 이 만의 환도상어이고, 이무기의 못 조건은 예전 열일곱 그대로다", () => {
  const b = BOSSES.find((x) => x.spot === CAPE_KEY)!;
  assert.equal(b.family, "thresher_shark"); assert.equal(BOSSES[BOSSES.length - 1], b);
  assert.ok(!IMUGI_BOSSES.includes(b)); assert.equal(IMUGI_BOSSES.length, BOSSES.length - 1);
});

test("섬 — 테이블마운틴은 꼭대기가 평평하고, 낚시하는 앞쪽은 낮은 모래톱과 바다다", () => {
  const p = PLACES.find((x) => x.key === CAPE_KEY)!;
  let top = 0; for (let a = 0; a < 72; a++) for (let r = 0; r <= p.r; r += 4) top = Math.max(top, placeHeight(p, p.x + Math.cos(a / 72 * Math.PI * 2) * r, p.z + Math.sin(a / 72 * Math.PI * 2) * r));
  assert.ok(top > 40, `가장 높은 곳 ${top.toFixed(1)}`);
  let flat = 0, all = 0; for (let x = -p.r; x <= p.r; x += 3) for (let z = -p.r; z <= p.r; z += 3) { const h = placeHeight(p, p.x + x, p.z + z); if (h > top * 0.7) all++; if (h > top * 0.9) flat++; }
  assert.ok(flat / all > 0.45, `높은 곳 가운데 평평한 꼭대기 ${(flat / all).toFixed(2)}`);
});

test("화면 글 — 벼랑 · 오두막 · 구름은 이 섬에만 세운다", () => {
  const src = readFileSync("src/lib/voyage3d/scene.ts", "utf8");
  assert.match(src, /CapeSea/); assert.ok(readFileSync("src/lib/voyage3d/capesea.ts", "utf8").length > 400);
});

test("펭귄 떼 — 모두 같은 때 같은 길로, 물 위로 낮게만 뛴다", async () => {
  const { RAFT, raftAt } = await import("./voyage3d/penguinraft.ts"), t0 = 1_800_000_000_000; let seen = 0, high = -9, gone = 0;
  for (let k = 0; k < 1200; k++) { const now = t0 + k * 250, a = [...Array(RAFT.n)].map((_, i) => raftAt(now, i)); assert.deepEqual(a, [...Array(RAFT.n)].map((_, i) => raftAt(now, i)));
    if (a.some(Boolean)) seen++; else gone++; for (const s of a) if (s) { high = Math.max(high, s.y); assert.ok(s.u > 172 && s.u < 197, `u ${s.u}`); assert.ok(Math.abs(s.v) < 45, `v ${s.v}`); } }
  assert.ok(seen > 200 && gone > 400, `지나가는 때와 쉬는 때가 있다 ${seen}/${gone}`); assert.ok(high > 0.3 && high <= 0.5, `낮게 뛴다 ${high}`);
});

test("새 종의 싸움 방식 · 몸짓이 제 몸에 맞는다 — 고래가 물고기처럼 물어뜯거나 조개낙지가 몸을 떨지 않는다", async () => {
  const { fightStyleOf } = await import("./aqua3d/fight.ts");
  const { anticRepertoire } = await import("./aqua3d/antics.ts");
  assert.equal(fightStyleOf("southern_right_whale"), "bulk");
  assert.equal(fightStyleOf("argonaut"), "arm");
  assert.equal(fightStyleOf("common_dolphin"), "whale");
  for (const k of ["sevengill_shark", "thresher_shark", "pyjama_shark", "puffadder_shyshark"]) assert.equal(fightStyleOf(k), "shark", k);
  assert.equal(anticRepertoire("argonaut"), null, "제 움직임(톡톡 튀기 · 껍데기 끄덕임)이 따로 있다");
});

test("멀리 있는 것은 가볍게 — 먼 다시마는 성긴 판, 섬에서 먼 배에는 펭귄을 그리지 않는다", async () => {
  const { kelpGeo } = await import("./voyage3d/capesea.ts"), tris = (far: boolean) => { const g = kelpGeo(far), n = g.index!.count / 3; g.dispose(); return n; };
  assert.ok(tris(true) < tris(false) * 0.4, `${tris(true)} / ${tris(false)}`);
  const { PenguinRaft, RAFT, raftAt } = await import("./voyage3d/penguinraft.ts"), T = await import("three"), { placeOf } = await import("./voyage.ts");
  const p = placeOf("falsebay")!, raft = new PenguinRaft(p, () => {}); raft.birds = Array.from({ length: RAFT.n }, () => ({ root: new T.Group(), move: () => {} }));
  let now = 1_800_000_000_000; while (!raftAt(now, 0)) now += 250;
  raft.step(now, 0, () => 0, { x: p.x + 150, z: p.z, r: 3 }); assert.ok(raft.birds.some((b) => b.root.visible), "가까우면 보인다");
  raft.step(now, 0, () => 0, { x: p.x + 2000, z: p.z, r: 3 }); assert.ok(raft.birds.every((b) => !b.root.visible), "멀면 안 보인다");
});
test("밤에는 밤에 나오는 종이 더 문다 — 값은 그대로, 다른 낚시터는 한 판도 달라지지 않는다(2026-12-31)", () => {
  const N = 6000, night = new Set(CAPE_NIGHT), spot = SPOTS.find((s) => s.key === CAPE_KEY)!;
  const roll = (at: typeof spot, time: "day" | "night", i: number) => rollCatch(at, 20, 0.8, i * 7919 + 13, { bait: 6, method: "float", when: { time, wx: "rain" } });
  const share = (time: "day" | "night") => { let n = 0, sum = 0; for (let i = 0; i < N; i++) { const c = roll(spot, time, i); if (night.has(c.family)) n++; sum += catchValue(c); } return { n: n / N, coins: sum / N }; };
  const d = share("day"), k = share("night");
  assert.ok(k.n > d.n * 1.3, `${d.n.toFixed(3)} → ${k.n.toFixed(3)}`); assert.ok(k.n < 0.75, `${k.n}`); assert.ok(Math.abs(k.coins / d.coins - 1) < 0.08, `${d.coins} → ${k.coins}`);
  // 다른 낚시터 — 때 손님이 아닌 판은 밤이라고 달라지지 않는다
  const other = SPOTS.find((s) => s.key === "ocean")!, pool = new Set(other.pool.map(([f]) => f)); let same = 0, all = 0;
  for (let i = 0; i < 1500; i++) { const a = roll(other, "day", i), b = roll(other, "night", i); if (a.stage === 2 || b.stage === 2 || !pool.has(a.family) || !pool.has(b.family)) continue; all++; if (a.family === b.family) same++; }
  assert.ok(all > 300); assert.equal(same, all);
});

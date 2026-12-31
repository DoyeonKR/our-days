import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { giant, laneStep, newLane, planHaul, readTow, rockFrom, Tow, TOW_MAX_MS, TOW_QUIET_MS, TOW_V, TOW_WAIT_MS, towArc, towAt, towBump, towPull, towRock, towSlip, type Haul } from "./seatow.ts";
import { idleRound, type Round } from "./voyageround.ts";
import type { FishCatch } from "./fishing.ts";
import { BOATS, ZONE_R } from "./voyage.ts";

const A = "aaaaaaaa", B = "bbbbbbbb", ID = "crewcrewcr", zone = { x: 100, z: -40, r: ZONE_R }, DEEP = () => true;
const plan = (at = { x: 110, z: -30, h: 0.4 }, seed = 7, boat = { len: 10.5, wide: 3.6 }, deep: (x: number, z: number) => boolean = DEEP) => planHaul(at, zone, boat, deep, seed, 1000);
const duo = () => { const rod = new Tow(A), helm = new Tow(B); rod.aboard({ id: ID, mate: B, drive: false }); helm.aboard({ id: ID, mate: A, drive: true }); return { rod, helm }; };
const flush = (x: Tow, y: Tow, now: number, p: () => Haul | null = () => plan()) => { for (let i = 0; i < 5; i++) { const a = x.out.splice(0), b = y.out.splice(0); for (const m of a) y.room(JSON.parse(JSON.stringify(m)), now, p); for (const m of b) x.room(JSON.parse(JSON.stringify(m)), now, p); } };

test("큰 물고기만 끈다 — 쓰레기 · 손님 · 주인은 아니다", () => {
  const c = (o: Partial<FishCatch>) => ({ family: "tuna", stage: 2, grade: "common", difficulty: 1, ...o }) as FishCatch;
  assert.equal(giant(c({ cm: 140 })), true); assert.equal(giant(c({ cm: 12 })), false); assert.equal(giant(c({ cm: 140, junk: "boot" })), false); assert.equal(giant(c({ cm: 140, boss: "boss_x" })), false); assert.equal(giant(null), false);
});
test("끌려가는 길은 언제나 낚시터 안 · 깊은 물 위 — 배마다 · 자리마다", () => {
  let n = 0; for (const b of BOATS) for (let k = 0; k < 24; k++) {
    const q = k * 0.7, d = (k % 6) * 8, at = { x: zone.x + Math.cos(q) * d, z: zone.z + Math.sin(q) * d, h: k }, h = planHaul(at, zone, { len: b.len, wide: b.len * 0.36 }, DEEP, k, 0); if (!h) continue; n++;
    const p = towAt(h, 0, 0, { x: 0, z: 0, h: 0 }); assert.ok(Math.hypot(p.x - at.x, p.z - at.z) < 1e-6, "지금 자리에서 떠난다");
    for (let a = 0; a < 200; a += 5) for (const u of [-h.l, h.l]) { towAt(h, a, u, p); assert.ok(Math.hypot(p.x - zone.x, p.z - zone.z) <= zone.r); }
  }
  assert.ok(n > BOATS.length * 14, `길을 찾은 자리 ${n}`);
  assert.equal(plan(undefined, 1, undefined, () => false), null, "얕으면 끌려가지 않는다"); assert.equal(plan(undefined, 1, { len: 34, wide: 9 }), null, "여객선은 못 끈다");
});
test("두 화면이 같은 자리 · 같은 바위를 본다 — 시작 소식과 시각만으로", () => {
  const h = plan()!, copy = readTow({ k: "r", a: "haul", t: A, to: B, id: ID, h: JSON.parse(JSON.stringify(h)) })!.h!;
  for (let t = 0; t < 40_000; t += 700) { assert.equal(towArc(h, h.w + t), towArc(copy, h.w + t)); assert.equal(towPull(h, t / 100), towPull(copy, t / 100)); } for (let i = 1; i < 12; i++) assert.deepEqual(towRock(h, i), towRock(copy, i));
  assert.equal(towArc(h, h.w - 500), 0); assert.ok(Math.abs(towArc(h, h.w + 11_000) - towArc(h, h.w + 10_000) - TOW_V) < 1e-9);
  for (let i = 1; i < 60; i++) { const k = towRock(h, i); assert.ok(towRock(h, i + 1).arc - k.arc > 16, "바위 사이가 너무 붙지 않는다"); assert.ok(Math.abs(k.u) + 0.01 < h.l); assert.ok(rockFrom(k.arc) <= i, "지나는 바위는 보인다"); }
});
/** 한 판 — hand(지금 u, 다음 바위까지 · 그 바위의 u) 가 손 */
function run(h: Haul, hand: (u: number, gap: number, rock: number) => number) { let L = newLane(), hits = 0, n = 0; for (let t = 0; t < 45; t += 1 / 30) { const arc = towArc(h, h.w + t * 1000), k = towRock(h, L.i), r = laneStep(h, L, arc, hand(L.u, k.arc - arc, k.u), 1 / 30); L = r.lane; if (r.passed) n++; if (r.hit) hits++; assert.ok(Math.abs(L.u) <= h.l + 1e-9); } return { hits, n }; }
test("조타 — 보고 피하면 거의 다 피하고, 가만히 두면 자주 부딪힌다", () => {
  let good = 0, idle = 0, all = 0; for (let s = 1; s <= 40; s++) { const h = plan(undefined, s * 131)!;
    const g = run(h, (u, gap, k) => { if (gap > 22) return 0; const need = h.b + 3, want = Math.abs(k - need) > h.l || (k + need <= h.l && Math.abs(k + need - u) < Math.abs(k - need - u)) ? k + need : k - need; return Math.max(-1, Math.min(1, (want - u) * 0.8)) * -h.d; }), z = run(h, () => 0); good += g.hits; idle += z.hits; all += g.n; }
  assert.ok(good / all < 0.12, `피하는 손 ${(good / all).toFixed(2)}`); assert.ok(idle / all > 0.22, `가만히 ${(idle / all).toFixed(2)}`);
});
test("약속 — 낚는 사람이 부르면 키를 잡은 사람이 길을 정하고, 판이 끝나면 둘 다 끝난다", () => {
  const { rod, helm } = duo(); assert.equal(helm.hook(0), false, "키를 잡은 사람은 부르지 않는다"); assert.ok(rod.hook(0)); flush(rod, helm, 100);
  assert.ok(rod.state.k === "on" && rod.state.role === "reel" && helm.state.k === "on" && helm.state.role === "steer"); if (rod.state.k === "on" && helm.state.k === "on") assert.deepEqual(rod.state.h, helm.state.h);
  helm.rock(1, true); helm.rock(2, false); flush(rod, helm, 4000); assert.deepEqual(rod.notes.map((n) => n.k), ["start", "bump", "slip"]); assert.ok(rod.state.k === "on" && rod.state.hits === 1 && rod.state.slips === 1);
  rod.done(); flush(rod, helm, 5000); assert.equal(rod.state.k, "idle"); assert.equal(helm.state.k, "idle"); assert.equal(helm.notes.at(-1)!.k, "end");
});
test("못 끌려가는 자리 · 답 없음 · 소식 끊김 · 너무 오래 — 늘 끝이 있다", () => {
  { const { rod, helm } = duo(); rod.hook(0); flush(rod, helm, 0, () => null); assert.equal(helm.state.k, "idle"); rod.tick(TOW_WAIT_MS + 1, true); assert.equal(rod.state.k, "idle"); }
  { const { rod, helm } = duo(); rod.hook(0); flush(rod, helm, 0); for (let t = 200; t < TOW_QUIET_MS * 3; t += 200) { rod.tick(t, true); helm.tick(t, false); rod.out.length = 0; helm.out.length = 0; } assert.equal(rod.state.k, "idle"); assert.equal(helm.state.k, "idle"); }
  { const { rod, helm } = duo(); rod.hook(0); flush(rod, helm, 0); let t = 0; for (; t < TOW_MAX_MS + 4000; t += 200) { helm.tick(t, true); rod.tick(t, true); flush(rod, helm, t); if (helm.state.k === "idle") break; } assert.ok(t <= TOW_MAX_MS + 2200); }
  { const { rod, helm } = duo(); rod.hook(0); flush(rod, helm, 0); rod.aboard(null); helm.aboard({ id: ID, mate: A, drive: false }); assert.equal(rod.state.k, "idle"); assert.equal(helm.state.k, "idle", "키가 넘어가면 끝난다"); }
});
test("늦은 답 · 남의 소식 · 망가진 소식은 듣지 않는다", () => {
  const { rod, helm } = duo(); rod.hook(0); rod.tick(TOW_WAIT_MS + 1, true); flush(rod, helm, 1700); assert.equal(rod.state.k, "idle"); assert.equal(helm.state.k, "idle", "늦게 온 길에는 끝났다고 답한다");
  const h = plan()!; assert.equal(readTow({ k: "r", a: "haul", t: A, to: B, id: ID, h: { ...h, r: 4000 } }), null); assert.equal(readTow({ k: "r", a: "bump", t: A, to: B, id: ID }), null); assert.equal(readTow({ k: "r", a: "ask", t: A, to: B, id: ID }), null); assert.equal(readTow(null), null);
  rod.room({ k: "r", a: "bump", t: "cccccccc", to: A, id: ID, i: 1 }, 0, () => null); assert.equal(rod.notes.length, 0);
});
test("바위 — 부딪히면 물고기가 달아나되 그 한 번에 줄이 끊기지는 않고, 피하면 조금 지친다", () => {
  const deep = { depth: 0.5, tension: 0.4 } as Round["deep"], r = { ...idleRound(), phase: "fight", deep, fight: { dist: 0.5, tension: 0.4 } as Round["fight"], best: 0.5, stall: 9 } as Round, b = towBump(r), s = towSlip(r);
  assert.ok(b.deep!.depth > 0.55 && b.fight!.dist === b.deep!.depth && b.deep!.tension < 0.9 && b.stall === 0); let k = r; for (let i = 0; i < 30; i++) k = towBump(k); assert.ok(k.deep!.tension <= 0.86 && k.deep!.depth <= 1); assert.ok(s.deep!.depth < 0.5 && s.phase === "fight"); assert.equal(towBump(idleRound()).phase, "idle");
});

test("이어 붙인 곳 — 스위치 · 보호 · 끝맺음. 끌려가는 동안 충돌 · 큰 파도 · 대포가 끼어들지 않는다", () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8"), game = read("../components/VoyageGame.tsx"), scene = read("voyage3d/scene.ts");
  assert.equal(JSON.parse(read("../../public/sea.json")).tow, true); assert.match(game, /towSwitch = useSeaSwitch\("tow"\)/, "public/sea.json 의 tow 하나로 끈다");
  assert.match(game, /const gunGuard = !!raidKey \|\| !!T\.view/); assert.match(game, /\$\{T\.view \? "is-tow" : ""\}/);
  assert.match(game, /<TowStrip steer=\{T\.view\.role === "steer"\} line=\{!sailing\}/, "모는 쪽 · 감는 쪽 모두 본다");
  assert.match(scene, /if \(!ramOn \|\| auto \|\| tow \|\| ramSafe\(\)/); assert.match(scene, /if \(!ramOn \|\| tow \|\| !others\.root\.visible\) return false;/);
  assert.match(scene, /others\.pull = tow\?\.steer && ride \? towF : null;/, "짝의 줄은 앞에서 끄는 물고기로 간다");
  assert.doesNotMatch(read("useSeaTow.ts"), /hearts|coins/, "따로 하트를 주지 않는다 — 보상은 잡은 물고기");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Bumper, Lurch, RAM_AGAIN_S, RAM_FERRY_S, RAM_HARD, RAM_PUSH_MAX, RAM_SHOVE_MAX, RAM_SOFT, boatMass, newTouch, packRam, ramPower, ramPush, ramShare, ramSpin, readRam, touch } from "./seabump.ts";

const o = newTouch(), near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test("배 모양대로 닿는다 — 나란히 달릴 땐 폭만큼, 앞뒤로는 길이만큼 떨어지면 안 닿는다", () => {
  // 길이 10 · 폭 3 인 배 둘
  assert.equal(touch(0, 3.1, 0, 10, 3, 0, 0, 0, 10, 3, o), false, "옆으로 3.1m 떨어져 나란히");
  assert.equal(touch(0, 2.8, 0, 10, 3, 0, 0, 0, 10, 3, o), true); near(o.nx, 0); near(o.nz, 1); near(o.depth, 0.2);
  assert.equal(touch(10.1, 0, 0, 10, 3, 0, 0, 0, 10, 3, o), false, "앞뒤로 줄지어");
  assert.equal(touch(9.8, 0, 0, 10, 3, 0, 0, 0, 10, 3, o), true); near(o.nx, 1); near(o.depth, 0.2);
  // 뱃머리로 옆구리를 받는다 — 밀리는 쪽은 옆구리의 바깥
  assert.equal(touch(0, -6.3, Math.PI / 2, 10, 3, 0, 0, 0, 10, 3, o), true); near(o.nz, -1); near(o.z, -1.5);
});

test("완전히 겹쳐도 · 엇갈려도 숫자가 깨지지 않는다", () => {
  for (const [x, z, h] of [[0, 0, 0], [0, 0, 1], [1, 0.4, 1.2], [0, 0, Math.PI]] as const) { assert.equal(touch(x, z, h, 34, 8, 0, 0, 0, 4.6, 2.8, o), true); near(Math.hypot(o.nx, o.nz), 1); assert.ok(o.depth > 0 && Number.isFinite(o.x + o.z)); }
});

test("닿음은 어느 쪽에서 재도 같다(두 폰이 같은 계산을 한다)", () => {
  const b = newTouch(); let hits = 0;
  for (let i = 0; i < 400; i++) { const x = Math.cos(i * 1.7) * (i % 13), z = Math.sin(i * 2.3) * (i % 11), h = i * 0.37, g = i * 0.91, p = touch(x, z, h, 12.5, 3.3, 0, 0, g, 7.6, 2.6, o), q = touch(0, 0, g, 7.6, 2.6, x, z, h, 12.5, 3.3, b); assert.equal(p, q); if (p) { hits++; near(o.depth, b.depth, 1e-6); if (o.depth < 2.9) near(o.nx * b.nx + o.nz * b.nz, -1, 1e-5); } }
  assert.ok(hits > 60, `${hits}`);
});

test("작은 배가 크게 밀리고 큰 배는 조금 밀린다 · 상한이 있다", () => {
  const raft = boatMass(4.6, 2.8), cruise = boatMass(34, 8); assert.ok(ramShare(raft, cruise) > 0.9 && ramShare(cruise, raft) < 0.1); near(ramShare(raft, raft), 0.5);
  assert.ok(ramPush(12, 0.5) > 6 && ramPush(12, 0.5) < 12); assert.equal(ramPush(60, 1), RAM_PUSH_MAX); assert.equal(ramPush(-3, 1), 0);
  assert.equal(ramPower(RAM_SOFT), 0); assert.ok(ramPower(RAM_HARD) > 0.15 && ramPower(RAM_HARD) < 0.5); assert.equal(ramPower(60), 1);
});

test("뱃머리를 옆에서 받으면 돈다 · 한가운데를 받으면 안 돈다 · 한 바퀴 돌 만큼은 아니다", () => {
  near(ramSpin(0, 1.5, 0, -1, 8, 10), 0); const a = ramSpin(4, 1.5, 0, -1, 8, 10), b = ramSpin(-4, 1.5, 0, -1, 8, 10); assert.ok(a < -0.3 && b > 0.3); assert.ok(Math.abs(ramSpin(40, 0, 0, 1, 15, 34)) <= 1.1);
});

test("겹친 채 나타난 배는 한 번 떨어질 때까지 통과한다(항구 · 닻 올리기)", () => {
  const b = new Bumper(), frame = (on: boolean) => { b.begin(); const r = b.live("a", on); b.end(); return r; };
  assert.equal(frame(true), false); assert.equal(frame(true), false); assert.equal(b.ghost("a"), true); assert.equal(frame(false), false); assert.equal(frame(true), true, "떨어졌다 다시 닿으면 부딪힌다");
  b.rest(); assert.equal(frame(true), false, "쉬었다 다시 보면 처음부터"); b.begin(); b.end(); assert.equal(b.ghost("a"), false, "안 보인 배는 잊는다");
});

test("같은 둘의 충돌은 잠깐 동안 한 번만 — 제 화면에서 닿은 것과 소식이 겹치지 않는다", () => {
  const b = new Bumper(); assert.equal(b.fresh("a", 10), true); assert.equal(b.fresh("a", 10.4), false); assert.equal(b.fresh("b", 10.4), true); assert.equal(b.fresh("a", 10 + RAM_AGAIN_S), true);
  for (let i = 0; i < 200; i++) b.fresh(`p${i}`, 20 + i); assert.ok((b as unknown as { at: Map<string, number> }).at.size < 60);
});

test("기우뚱은 밀린 쪽으로 기울었다가 5초 안에 멎는다 · 큰 배는 덜 흔들린다 · 뒤집히지 않는다", () => {
  const peak = (len: number, dt = 1 / 60) => { const l = new Lurch(); l.kick(0, 1, 0, 1, len, 6 /* 밀려나는 빠르기 m/s */); let m = 0, s = 0; for (let t = 0; t < 5; t += dt) { l.step(dt); m = Math.max(m, Math.abs(l.r)); s = Math.max(s, l.sz); } assert.ok(l.still, `${len}m 배가 아직 흔들린다`); return { m, s }; };
  const small = peak(4.6), big = peak(34); assert.ok(small.m > 0.2 && small.m < 0.6, `${small.m}`); assert.ok(big.m < small.m * 0.6 && big.m > 0.05, `${big.m}`); assert.ok(small.s > 0.5 && small.s < 2);
  near(peak(9.5, 1 / 60).m, peak(9.5, 1 / 20).m, 0.03); const l = new Lurch(); for (let i = 0; i < 20; i++) l.kick(0, 1, 0, 1, 4.6); l.step(0.2); assert.ok(Math.abs(l.r) <= 0.6);
});

test("소식 한 줄 — 돌려 읽으면 같고, 엉뚱한 값은 버린다", () => {
  assert.deepEqual(readRam(packRam("ab12cd34", 14.26, -1.234)), { to: "ab12cd34", into: 14.3, a: -1.23 });
  for (const bad of [{}, { v: 1, s: 9, a: 0 }, { v: "a", s: "9", a: 0 }, { v: "a", s: NaN, a: 0 }, { v: "a", s: 0.5, a: 0 }, { v: "a", s: 900, a: 0 }, { v: "a", s: 9, a: 99 }]) assert.equal(readRam(bad as Record<string, unknown>), null);
  assert.deepEqual(Object.keys(packRam("a", 9, 0)).sort(), ["a", "k", "s", "v"], "번호 · 세기 · 쪽 말고는 싣지 않는다");
});

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
test("스위치 — public/sea.json 의 ram 이 true 일 때만 다른 사람 배와 부딪힌다(못 읽으면 꺼짐)", () => {
  assert.equal(typeof (JSON.parse(src("../../public/sea.json")) as { ram?: unknown }).ram, "boolean"); assert.match(src("../components/VoyageGame.tsx"), /useSeaSwitch\("ram"\)/); assert.match(src("./voyage3d/scene.ts"), /let ramOn = false/);
});

test("낚시 중이면 배를 밀지도 판을 건드리지도 않는다 · 체력을 깎지 않는다 · 소리가 없다", () => {
  const scene = src("./voyage3d/scene.ts"), i = scene.indexOf("function rammed("), body = scene.slice(i, scene.indexOf("\n  }\n", i)); assert.ok(i > 0);
  assert.match(body, /mode === "sail" && sinkT < 0/); assert.doesNotMatch(body, /round\s*=|hullHit|hull\s*=|hold\s*=|reelSpin|Audio/); assert.doesNotMatch(src("./seabump.ts"), /Audio|hullHit/);
});

test("널빤지 — 세게 부딪힐 때만 나오고, 물에 떠 있다가 다 가라앉으면 그리지 않는다", async () => {
  const { Planks } = await import("./voyage3d/planks.ts");
  const p = new Planks(); assert.equal(p.mesh.visible, false, "평소에는 그리지 않는다");
  p.burst(10, 1, 5, 1, 0, 12, 1); assert.equal(p.mesh.visible, true);
  const m = p.mesh.instanceMatrix.array; for (let i = 0; i < 120; i++) p.step(1 / 60, () => 0);
  for (let i = 0; i < p.mesh.count; i++) assert.ok(Number.isFinite(m[i * 16 + 13]) && m[i * 16 + 13] < 8, "2초 뒤엔 높이 떠 있지 않다");
  for (let i = 0; i < 360; i++) p.step(1 / 60, () => 0); assert.equal(p.mesh.visible, false, "6초쯤이면 다 가라앉는다");
});

test("낚시 중 · 움직임 줄이기 — 널빤지와 큰 물방울이 화면을 가리지 않는다", () => {
  const scene = readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8"), at = scene.indexOf("function clash("), body = scene.slice(at, scene.indexOf("\n  }\n", at));
  const quiet = body.indexOf("start.reduced) return"), calm = body.indexOf('(mode !== "sail" || ramSafe()) && Math.hypot(x - s.x, z - s.z) < 30'), planks = body.indexOf("planks.burst");
  assert.ok(quiet > 0 && calm > quiet && planks > calm, "움직임 줄이기 → 낚시 중 → 널빤지 차례로 거른다");
});

test("보호 — 주인 겨루기 · 돕는 중 · 대결 · 옷 갈아입기 · 가라앉는 중엔 닿아도, 소식이 와도 아무 일 없다 · 자동 항해도", () => {
  const scene = readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8"), safe = /const ramSafe = \(\) => ([^;]+);/.exec(scene)?.[1] ?? "";
  for (const k of ["gunGuard", "duelSpec", "dressing", "showing", "sinkT >= 0", '"landed"']) assert.ok(safe.includes(k), k);
  assert.ok(scene.includes("if (!ramOn || auto || tow || ramSafe() || !others.root.visible) { bumper.rest(); return; }"), "내 화면에서 닿은 것");
  assert.ok(scene.includes("if (auto || ramSafe() || !bumper.fresh(e.from, t)) return false;"), "소식으로 받힌 것");
});

test("여객선은 멈추지 않는다 — 뱃머리 앞에서 밀리는 동안 거푸 부딪히지 않게 더 드물게 친다", () => {
  assert.ok(RAM_FERRY_S >= 6 && RAM_FERRY_S > RAM_AGAIN_S); const b = new Bumper();
  assert.equal(b.fresh("f1", 10, RAM_FERRY_S), true); assert.equal(b.fresh("f1", 10 + RAM_AGAIN_S + 1, RAM_FERRY_S), false); assert.equal(b.fresh("f1", 10 + RAM_FERRY_S, RAM_FERRY_S), true);
});

test("큰 배는 작은 배를 밀치고 지나간다 — 남의 배는 내 화면에서만 밀려났다가 제자리로 돌아온다 (README 10.135)", () => {
  const l = new Lurch(); for (let i = 0; i < 600; i++) { l.push(0.2, 0, Math.max(0, 25 - l.wx) * 0.2, 0); assert.ok(Math.hypot(l.sx, l.sz) <= RAM_SHOVE_MAX + 1e-6, "끝없이 밀려나지 않는다"); l.step(1 / 60); }
  assert.ok(l.sx > 4, "눌린 만큼은 비켜난다"); for (let i = 0; i < 360; i++) l.step(1 / 60); assert.ok(Math.hypot(l.sx, l.sz) < 0.1, `놓으면 6초 안에 진짜 자리로(${l.sx.toFixed(2)})`);
  const scene = src("./voyage3d/scene.ts"), i = scene.indexOf("function press("), body = scene.slice(i, scene.indexOf("\n  }\n", i));
  assert.match(body, /if \(who && share < 1\) others\.shove\(/, "내 몫이 다인 배(닻 내린 배 · 여객선)는 밀지 않는다"); assert.doesNotMatch(body, /start\.reduced/, "움직임 줄이기에서도 길은 열린다");
});

test("섬 · 바위에 박아도 배끼리 부딪힌 것과 같은 물보라 — 움직임 줄이기면 예전의 작은 물방울 (README 10.135)", () => {
  const scene = src("./voyage3d/scene.ts"), i = scene.indexOf("if (s.crash > 0)"), body = scene.slice(i, i + 900); assert.ok(i > 0); assert.match(body, /clash\(/); assert.match(body, /start\.reduced/);
});

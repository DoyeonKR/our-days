import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAZE_HOLD_S, GAZE_SPEED, gazeMove, gazeScore, gazeThink, newGaze, HERO_ASK_S, HERO_BIG, HERO_HOLD_S, HERO_IN, HERO_NEAR, HERO_REST_S, HERO_SPEED, HERO_WAIT_S, heroDrop, heroMove, heroPoor, heroPut, heroRatio, heroThink, heroWidth, newHeroLook, type HeroBody, type HeroView } from "./herolook.ts";

/** 폰의 홈 수조 칸(354×418) · 시야각 50° — 작은 수조와 큰 수조 */
const view = (camD: number, reach: number, o: Partial<HeroView> = {}): HeroView => ({ x: 0, y: 1.4, camD, half: Math.tan(Math.PI * 25 / 180), aspect: 354 / 418, reach, right: 1e9, floor: -2.6, top: 5, ...o });
type Swim = { id: number; len: number; at: (t: number) => [number, number, number] };
/** 장면이 하는 순서 그대로 — 1/60 초마다 움직이고 HERO_ASK_S 마다 판단한다 */
function run(v: HeroView, swims: Swim[], sec: number, dt = 1 / 60, each?: (t: number, s: ReturnType<typeof newHeroLook>, bodies: HeroBody[], v: HeroView) => void) {
  const s = newHeroLook(), bodies: HeroBody[] = [];
  for (let t = 0; t < sec; t += dt) {
    s.x = v.x; s.ask += dt;
    if (s.ask >= HERO_ASK_S) { swims.forEach((f, i) => heroPut(bodies, i, f.id, ...f.at(t), f.len, s.ask)); heroThink(s, bodies, swims.length, v, s.ask); s.ask = 0; }
    heroMove(s, v, dt); if (s.on) v.x = s.x;
    each?.(t, s, bodies, v);
  }
  return s;
}
/** 작은 물고기 — 좌우로 오가며 위아래로 조금 흔들린다(빠르기 약 1칸/초까지) */
const guppy = (id: number, x0: number, y: number, span = 3): Swim => ({ id, len: 0.55, at: t => [x0 + span * Math.sin(t * 0.33 + id), y + 0.6 * Math.sin(t * 0.5 + id * 2), Math.sin(t * 0.21 + id)] });

test("볼만한 몸이 보이는 수조는 카메라를 건드리지 않는다", () => {
  const v = view(30, 40), whale: Swim = { id: 1, len: 9, at: t => [6 * Math.sin(t * 0.1), 2, 0] };
  const s = run(v, [whale, guppy(2, 4, 1), guppy(3, -6, 2)], 120);
  assert.equal(s.used, false); assert.equal(s.k, 0); assert.equal(v.x, 0);
});

test("큰 몸이 잠깐(3초 안) 나가는 건 비어 보이는 게 아니다", () => {
  const v = view(30, 40), whale: Swim = { id: 1, len: 9, at: t => [t % 12 > 9.6 ? 60 : 0, 2, 0] };
  const s = run(v, [whale, guppy(2, 4, 1)], 90, 1 / 60, (t, q) => { if (t > 1) assert.equal(q.on, false); });
  assert.equal(s.used, false);
});

test("작은 물고기뿐이면 다가가서 크게 · 늘 화면 안에", () => {
  const v = view(14.2, 9), swims = [guppy(1, -4, 1), guppy(2, -3, 1.6), guppy(3, 4, 0.5), guppy(4, 5, 2.4)];
  const far = heroWidth({ id: 1, x: 0, y: 1.4, z: 0, len: 0.55, vx: 0, vy: 0 }, 0, 1.4, 0, v.camD, v);
  assert.ok(far > 0 && far < 0.06, `넓게 보면 점이다 ${far}`);
  let seen = 0, all = 0, best = 0;
  run(v, swims, 120, 1 / 60, (t, s, bodies) => {
    if (t < 12) return; all++;
    let w = 0; for (const b of bodies) w = Math.max(w, heroWidth(b, v.x, s.y, s.z, v.camD * s.r, v, 0.95));
    if (w > 0) seen++; best = Math.max(best, w);
  });
  assert.ok(seen / all > 0.93, `화면 안 ${(seen / all).toFixed(3)}`);
  assert.ok(best > far * 2, "두 배 넘게 크게 보인다");
});

test("카메라는 천천히 — 옆 빠르기 · 다가가기 · 거리에 상한이 있고 한 장에 튀지 않는다", () => {
  const v = view(14.2, 9), swims = [guppy(1, -6, 1, 1), guppy(2, 6, 1.6, 1)];
  let px = 0, pk = 0, first = true;
  run(v, swims, 150, 1 / 60, (_, s) => {
    const hw = v.camD * s.r * v.half * v.aspect;
    if (!first) { assert.ok(Math.abs(v.x - px) <= hw * HERO_SPEED * 1.1 / 60 + 1e-9, "옆으로"); assert.ok(Math.abs(s.k - pk) <= HERO_IN * 1.1 / 60 + 1e-3, `다가가기 ${s.k - pk}`); }
    assert.ok(s.r >= HERO_NEAR - 1e-9 && s.r <= 1 + 1e-9, "너무 다가가지 않는다"); first = false; px = v.x; pk = s.k;
  });
});

test("한 무리만 보지 않는다 — 시간이 지나면 다른 몸으로", () => {
  const v = view(14.2, 12), ids = new Set<number>();
  run(v, [guppy(1, -7, 1, 1), guppy(2, 7, 1.6, 1)], HERO_HOLD_S * 5, 1 / 60, (_, s) => { if (s.on) ids.add(s.id); });
  assert.deepEqual([...ids].sort(), [1, 2]);
});

test("바다 끝 · 물가 앞에서 멈춘다 — 저절로 해변으로 떠오르지 않는다", () => {
  const v = view(20, 14, { right: 2 });
  run(v, [guppy(1, 12, 1, 1), guppy(2, -13, 1, 0.5)], 90, 1 / 60, (_, s) => {
    assert.ok(v.x <= 2 + 1e-6, `물가 ${v.x}`); assert.ok(v.x >= -(v.reach - v.camD * HERO_NEAR * v.half * v.aspect) - 1e-6, `바다 끝 ${v.x}`); assert.ok(s.k <= 1);
  });
});

test("물속에 아무도 없으면 가만히 · 놓으면 천천히 제자리(넓게)로", () => {
  const empty = run(view(20, 14), [], 30); assert.equal(empty.used, false);
  const v = view(14.2, 9), s = run(v, [guppy(1, 0, 1)], 20); assert.ok(s.k > 0.9);
  heroDrop(s); const y = s.y; for (let i = 0; i < 60 * 25; i++) heroMove(s, v, 1 / 60);
  assert.equal(s.k, 0); assert.equal(s.y, y, "물러나는 동안 보던 높이가 튀지 않는다");
});

test("같은 자리 · 같은 시각이면 같은 값 — 프레임 빠르기가 달라도 거의 같은 곳", () => {
  const at = (dt: number) => { const v = view(14.2, 9), s = run(v, [guppy(1, -2, 1), guppy(2, 3, 2)], 15, dt); return [v.x, s.y, s.r, s.k]; };
  assert.deepEqual(at(1 / 60), at(1 / 60));
  const a = at(1 / 60), b = at(1 / 30); a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 0.35, `${i}: ${n} ${b[i]}`));
});

test("물러난 뒤엔 쉰다 — 다가갔다 물러났다를 되풀이하지 않는다", () => {
  // 하나뿐인 몸이 10초마다 물속과 화면 밖을 오간다
  const v = view(14.2, 9), one: Swim = { id: 1, len: 0.55, at: t => [t % 20 < 10 ? 0 : 500, 1, 0] }; let was = false, off = -1; const gaps: number[] = [];
  run(v, [one], 240, 1 / 60, (t, s) => { if (was && !s.on) off = t; if (!was && s.on && off >= 0) gaps.push(t - off); was = s.on; });
  assert.ok(gaps.length > 0); for (const g of gaps) assert.ok(g >= HERO_REST_S + HERO_WAIT_S - 0.5, `쉰 시간 ${g}`);
});

test("큰 몸은 덜 다가간다 · 볼만함의 문턱", () => {
  const v = view(30, 40); assert.equal(heroRatio(20, v), 1); assert.equal(heroRatio(0.3, v), HERO_NEAR); assert.ok(heroRatio(3, v) > heroRatio(1.5, v) || heroRatio(3, v) === HERO_NEAR);
  const b = (len: number): HeroBody[] => [{ id: 1, x: 0, y: 1.4, z: 0, len, vx: 0, vy: 0 }], edge = HERO_BIG * 2 * v.camD * v.half * v.aspect / 0.8;
  assert.equal(heroPoor(b(edge * 1.02), 1, v), false); assert.equal(heroPoor(b(edge * 0.98), 1, v), true);
});

test("장면 연결 — 홈 화면에서만 · 손이 먼저 · 움직임 줄이기 · 모델이 다 온 뒤", () => {
  const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8"), ui = readFileSync(new URL("../../components/Aquarium3D.tsx", import.meta.url), "utf8"), look = readFileSync(new URL("./herolook.ts", import.meta.url), "utf8");
  assert.match(scene, /heroCan=!!state\.hero&&win&&!state\.beach&&!photoOn&&!reduced\.matches/);
  assert.match(scene, /heroLive=heroCan&&dt>0&&!start&&!sel&&!meal&&elapsed-lastTouch>8/);
  assert.match(scene, /hero\.ask>=HERO_ASK_S&&\(elapsed>12\|\|\(announced&&dressed\(\)\)\)/, "모델이 덜 온 순간을 빈 수조로 보지 않는다");
  assert.match(scene, /else if\(userZoom!==1\)heroDrop\(hero\);/, "손으로 정한 배율이 이긴다");
  assert.ok(scene.indexOf("else if(userZoom!==1)heroDrop(hero);") < scene.indexOf("else if(heroLive){"), "배율을 먼저 본다");
  assert.match(ui, /\.\.\.\(!full && !hero \? \[\{ key: "full"/, "홈 수조엔 전체 화면이 없다"); assert.match(ui, /hero = false/); assert.match(ui, /freeCam: freeCam \|\| full, hero \}/);
  assert.doesNotMatch(look, /Math\.random|Date\.now|performance\.now/);
});

test("수조 화면의 눈길 — 빈 바다에 머물지 않고 물고기가 모인 쪽으로 천천히 간다", () => {
  const v = { x: 0, y: 0, camD: 25, half: Math.tan((50 * Math.PI) / 360), aspect: 0.8, reach: 40, right: 30, floor: -3, top: 4 };
  const hw = v.camD * v.half * v.aspect, bodies: HeroBody[] = [];
  // 오른쪽에 작은 물고기 다섯, 왼쪽 끝에 하나
  [18, 19, 20, 21, 22].forEach((x, i) => heroPut(bodies, i, i + 1, x, (i % 3) - 1, 8, 0.9, 0)); heroPut(bodies, 5, 9, -25, 0, 0, 0.9, 0);
  assert.equal(gazeScore(bodies, 6, 0, v), 0, "처음 자리는 비어 있다");
  const g = newGaze(); let fast = 0;
  for (let i = 0; i < 60 * 40; i++) { if (i % 30 === 0) gazeThink(g, bodies, 6, v, -30, 30, 0.5); const x = g.x; gazeMove(g, v, 1 / 60); fast = Math.max(fast, Math.abs(g.x - x) * 60); if (i === 60 * (GAZE_HOLD_S - 1)) assert.ok(gazeScore(bodies, 6, g.x, v) > 0.1, `머무는 동안 물고기가 보인다 x=${g.x}`); }
  assert.ok(fast <= hw * GAZE_SPEED * 1.05, `천천히 ${fast} <= ${hw * GAZE_SPEED}`);
  assert.ok(g.x >= -30 && g.x <= 30);
});
test("수조 화면의 눈길 — 물고기가 없으면 제자리, 같은 입력이면 같은 길", () => {
  const v = { x: 0, y: 0, camD: 25, half: 0.46, aspect: 0.8, reach: 40, right: 30, floor: -3, top: 4 }, a = newGaze(), b = newGaze();
  gazeThink(a, [], 0, v, -30, 30, 0.5); gazeMove(a, v, 0.5); assert.ok(Math.abs(a.x) < 1e-9);
  const bodies: HeroBody[] = []; heroPut(bodies, 0, 1, 12, 0, 5, 1, 0); const c = newGaze();
  for (let i = 0; i < 200; i++) { if (i % 10 === 0) { gazeThink(b, bodies, 1, v, -30, 30, 0.5); gazeThink(c, bodies, 1, v, -30, 30, 0.5); } gazeMove(b, v, 0.05); gazeMove(c, v, 0.05); }
  assert.equal(b.x, c.x);
});

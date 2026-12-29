// 수조 프레임 lock. [사용자 2026-11-02 "프레임이 조금 떨어지는 것 같아 최대한 프레임을 높여줘"]
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MIN_FRAME_MS, POST_LEVELS, createPacer, framesPerDraw, ratioFloor, screenCadence, type Pacer } from "./framepace.ts";

function run(p: Pacer, ms: number, seconds: number) {
  const changes: number[] = [];
  for (let t = 0; t < seconds * 1000; t += ms) {
    const r = p.feed(ms);
    if (r !== null) changes.push(r);
  }
  return changes;
}

/** scene.ts 의 tick 과 같은 판단 — vsync 마다 rAF 가 오고, MIN_FRAME_MS 를 넘긴 것만 그린다 */
function display(p: Pacer, vsync: number, seconds: number) {
  let previous = 0, last = 0, draws = 0;
  const changes: number[] = [];
  for (let time = vsync; time < seconds * 1000; time += vsync) {
    const raw = last ? time - last : 0; last = time;
    const gap = previous ? time - previous : 0;
    if (!previous || gap >= MIN_FRAME_MS) {
      previous = time; draws++;
      const r = p.feed(gap, raw);
      if (r !== null) changes.push(r);
    } else p.observe(raw);
  }
  return { fps: draws / seconds, changes };
}

test("넉넉하면 해상도를 건드리지 않는다", () => {
  const p = createPacer(1.5);
  assert.deepEqual(run(p, 16.7, 60), []);
  assert.equal(p.ratio(), 1.5);
});

test("느리면 해상도를 내리고, 바닥 밑으로는 안 내려간다", () => {
  const p = createPacer(1.5);
  // 해상도를 내릴수록 빨라지는 기기를 흉내 낸다 — 비율이 넉넉히 낮아져야 60 에 닿는다
  for (let i = 0; i < 2000; i++) p.feed(16.7 + (p.ratio() - 0.75) * 20, 16.7);
  assert.ok(p.ratio() < 1.5, String(p.ratio()));
  assert.ok(p.ratio() >= 0.75);
});

test("저전력 모드처럼 30Hz 로 묶인 화면이면 내렸다가 되돌린다 — 선명도만 잃지 않는다", () => {
  const p = createPacer(1.5);
  run(p, 33.3, 120);
  assert.equal(p.ratio(), 1.5);
});

test("30Hz 로 묶인 화면은 10분 동안 흐려지는 시험을 두 번 넘게 하지 않는다 — 예전엔 31.5초마다 1.5초씩 흐려졌다", () => {
  const p = createPacer(1.5);
  const drops = run(p, 33.3, 600).filter(r => r < 1.5);
  assert.ok(drops.length <= 2, String(drops.length));
});

test("실패한 시험 뒤 쉬는 시간은 두 배씩 늘어난다(5분까지)", () => {
  // 주사율은 60Hz 로 보이는데 GPU 와 상관없이 40ms 에 묶인 기기 — 해상도를 내려도 안 빨라진다
  const p = createPacer(1.5);
  const at: number[] = [];
  let t = 0;
  for (let i = 0; i < 40000; i++) { t += 40; const r = p.feed(40, 16.7); if (r !== null && r < 1.5) at.push(t); }
  assert.ok(at.length >= 3, String(at.length));
  const gaps = at.slice(1).map((v, i) => v - at[i]);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] >= gaps[i - 1] * 1.5 || gaps[i] >= 290000, gaps.join(","));
});

test("90Hz · 120Hz · 144Hz — 각각 90 · 60 · 72fps 로 그리고, 영원히 느린 기기로 보지 않는다", () => {
  for (const [hz, fps] of [[60, 60], [90, 90], [120, 60], [144, 72]] as const) {
    const p = createPacer(1.5);
    const r = display(p, 1000 / hz, 120);
    assert.ok(Math.abs(r.fps - fps) < 1.5, `${hz}Hz → ${r.fps}`);
    assert.deepEqual(r.changes, [], `${hz}Hz 에서 해상도를 바꿨다`);
    assert.equal(p.ratio(), 1.5);
  }
  assert.equal(framesPerDraw(1000 / 120), 2);
  assert.equal(framesPerDraw(1000 / 90), 1);
  assert.equal(framesPerDraw(1000 / 144), 2);
});

test("여유가 생기면 천천히 되돌리고, 탭 전환 같은 긴 틈은 세지 않는다", () => {
  const p = createPacer(1.5);
  for (let i = 0; i < 400; i++) p.feed(16.7 + (p.ratio() - 1.1) * 40, 16.7);
  const low = p.ratio();
  assert.ok(low < 1.5);
  run(p, 16.7, 40);
  assert.ok(p.ratio() > low);
  assert.equal(createPacer(1.5).feed(5000), null);
});

test("기기 배율이 낮아도 바닥이 위로 뒤집히지 않는다 · DPR 2 이상은 CSS 픽셀 1:1 이 바닥", () => {
  const p = createPacer(0.5);
  assert.equal(p.ratio(), 0.75);
  assert.equal(ratioFloor(1), 0.75);
  assert.equal(ratioFloor(2), 1);
  assert.equal(ratioFloor(3), 1);
  const phone = createPacer(1.5, ratioFloor(2));
  for (let i = 0; i < 4000; i++) phone.feed(60, 16.7);
  assert.ok(phone.ratio() >= 1, String(phone.ratio()));
});

test("장면 — 초당 30프레임 상한이 없다 · 고성능 GPU 를 달라고 한다 · 다시 그릴 때 물고기를 튀게 하지 않는다", () => {
  const raw = readFileSync(join(process.cwd(), "src/lib/aqua3d/scene.ts"), "utf8");
  const src = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  assert.doesNotMatch(src, /1000\/30/);
  assert.ok(src.includes("MIN_FRAME_MS"));
  assert.ok(MIN_FRAME_MS < 11, "90Hz(11.1ms) 프레임을 걸러 내면 안 된다");
  assert.ok(MIN_FRAME_MS > 8.4, "120Hz 는 격 프레임만 그린다");
  assert.ok(src.includes('powerPreference: "high-performance"'));
  assert.ok(src.includes("pacer.feed(") && src.includes("pacer.observe("));
  assert.ok(src.includes("ratioFloor("));
  // 2026-11-05 — 돌아가는 중엔 update 가 그리지 않는다(바뀐 모양은 다음 프레임에 맡긴다). 예전 lock 은 모양이 바뀌면 바로 draw(0) 해서 모든 물고기 방향이 튀었다
  assert.match(src, /if\(!active\)draw\(0\)/, "돌아가는 중엔 다음 프레임에 맡긴다");
  assert.doesNotMatch(src, /topologyChanged\|\|!active\)draw\(0\)/);
  assert.match(src, /if\(!b\.dynamic&&b\.ready\)continue/, "안 움직이는 묶음을 매 프레임 올리지 않는다");
});

// 2026-11-11 — 해상도가 바닥에 닿은 느린 폰은 거기서 멈췄다. 그 아래 후처리 계단(색 갈라짐 → 빛 번짐 → 장면 그림 0.75배)
test("해상도 바닥에서도 느리면 후처리를 한 칸씩 덜어 내고(해상도는 바닥 그대로), 빨라지면 거기서 멈춘다", () => {
  assert.equal(POST_LEVELS, 3);
  const p = createPacer(1, ratioFloor(2)); // DPR 2 폰 — 해상도는 이미 바닥(1)
  // 계단 하나마다 7ms 씩 빨라지는 폰: 0 → 36ms · 1 → 29 · 2 → 22 · 3 → 15
  const changes: number[] = [];
  for (let i = 0; i < 3000; i++) { const r = p.feed(36 - p.level() * 7, 16.7); if (r !== null) changes.push(r); }
  assert.equal(p.ratio(), 1, "해상도는 바닥 밑으로 안 내려간다");
  assert.ok(p.level() >= 2, String(p.level()));
  assert.ok(p.level() <= POST_LEVELS);
  assert.deepEqual(changes, [], "계단만 바뀔 땐 캔버스 크기(setPixelRatio)를 다시 잡지 않는다");
});

test("해상도를 먼저 내리고, 바닥에 닿은 뒤에야 후처리를 덜어 낸다", () => {
  const p = createPacer(1.5, 1);
  let firstLevelAt = -1, ratioAtFirstLevel = 0;
  for (let i = 0; i < 4000; i++) {
    p.feed(40 - p.level() * 6 - (1.5 - p.ratio()) * 30, 16.7);
    if (p.level() > 0 && firstLevelAt < 0) { firstLevelAt = i; ratioAtFirstLevel = p.ratio(); }
  }
  assert.ok(firstLevelAt > 0, "계단이 한 번은 내려가야 한다");
  assert.equal(ratioAtFirstLevel, 1, "해상도가 바닥에 닿기 전엔 후처리를 건드리지 않는다");
});

test("30Hz 로 묶인 화면(무엇을 덜어도 안 빨라진다)은 후처리를 잃지 않는다 — 시험하고 되돌린다", () => {
  const p = createPacer(1, 1); // 해상도 바닥에서 시작 — 곧장 계단 시험으로 간다
  let worst = 0;
  for (let t = 0; t < 600000; t += 33.3) { p.feed(33.3, 16.7); worst = Math.max(worst, p.level()); }
  assert.equal(p.level(), 0);
  assert.ok(worst <= 1, `한 번에 한 칸만 시험한다(최대 ${worst})`);
});

test("여유가 생기면 거꾸로 — 후처리를 먼저 되찾고, 다 되찾은 뒤에 해상도를 올린다(점점 드물게)", () => {
  const p = createPacer(1.5, 1);
  for (let i = 0; i < 6000; i++) p.feed(45 - p.level() * 6 - (1.5 - p.ratio()) * 30, 16.7);
  assert.ok(p.level() > 0 && p.ratio() === 1, `${p.level()} ${p.ratio()}`);
  let ratioRoseWhileLevel = false, t = 0, last = p.level();
  const levelUps: number[] = [];
  for (let i = 0; i < 30000; i++) {
    t += 16.7; p.feed(16.7, 16.7);
    if (p.ratio() > 1 && p.level() > 0) ratioRoseWhileLevel = true;
    if (p.level() < last) levelUps.push(t);
    last = p.level();
  }
  assert.equal(p.level(), 0);
  assert.equal(p.ratio(), 1.5);
  assert.equal(ratioRoseWhileLevel, false, "후처리를 다 되찾기 전엔 해상도를 안 올린다");
  for (let i = 2; i < levelUps.length; i++) assert.ok(levelUps[i] - levelUps[i - 1] >= levelUps[i - 1] - levelUps[i - 2] - 50, "되찾는 간격은 줄지 않는다(오르내림 반복 방지)");
});

test("장면 — 후처리 계단을 post 에 옮기고 점 입자 크기도 맞춘다", () => {
  const raw = readFileSync(join(process.cwd(), "src/lib/aqua3d/scene.ts"), "utf8");
  const src = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  assert.match(src, /if\(pacer\.level\(\)!==postLevel\)\{postLevel=pacer\.level\(\);postNow\.setLevel\(postLevel\);syncPointScale\(\);\}/);
  assert.match(src, /canvas\.height\*postNow\.scale\(\)\/2/);
  const post = readFileSync(join(process.cwd(), "src/lib/aqua3d/post.ts"), "utf8");
  assert.match(post, /level >= 3 \? 0\.75 : 1/);
  assert.match(post, /split\.value = level < 1 \? 1 : 0/);
  assert.match(post, /const bloom = level < 2/);
});

// 2026-12-16 — 60Hz 화면에서 GPU 가 느리면 간격이 16.7 → 33.3 으로 건너뛴다. 한 칸 내려서는 여전히 33.3 이라 예전 조절기는 30 에 영영 머물렀다
/** 그리는 데 cost(ms) 걸리는 기기 — 화면은 다음 vsync 에 맞춰서만 바뀐다 */
function locked(p: Pacer, cost: (ratio: number, level: number) => number, seconds: number) {
  const log: { ms: number; ratio: number; level: number }[] = [];
  for (let t = 0; t < seconds * 1000; ) { const ms = Math.ceil(cost(p.ratio(), p.level()) / (1000 / 60)) * (1000 / 60); p.feed(ms, 1000 / 60); t += ms; log.push({ ms, ratio: p.ratio(), level: p.level() }); }
  return log;
}
const slowShare = (log: { ms: number }[]) => log.filter((f) => f.ms > 17).reduce((n, f) => n + f.ms, 0) / log.reduce((n, f) => n + f.ms, 0);

test("GPU 가 느려 30에 딱 걸린 폰은 바닥까지 내려 보고 60을 찾는다 — 되찾다 무거우면 그 칸만 물리고 오르내리지 않는다", () => {
  const cost = (r: number, l: number) => 6 * r * r - l * 0.6; // 2배에서 24ms, 1.6배쯤이면 16.7 안
  const old = createPacer(2, 1); assert.ok(slowShare(locked(old, cost, 120)) > 0.9, "예전 조절기는 30에 머문다(고친 까닭)");
  const p = createPacer(2, 1, true); locked(p, cost, 60);
  const log = locked(p, cost, 600);
  assert.ok(slowShare(log) < 0.03, `느린 시간 ${slowShare(log)}`);
  assert.ok(p.ratio() >= 1.4, `괜히 흐리지 않다 ${p.ratio()}`);
  assert.ok(log.filter((f, i) => i && f.ratio !== log[i - 1].ratio).length <= 16, "10분 동안 해상도가 오르내리지 않는다");
});

test("probe — 바닥이어야 겨우 60인 폰은 덜어 낸 채 머물고, 저전력 30Hz 는 선명도를 되돌린다, 넉넉하면 건드리지 않는다", () => {
  const weak = createPacer(2, 1, true); locked(weak, (r, l) => 17.5 * r - l * 0.6, 60);
  assert.ok(slowShare(locked(weak, (r, l) => 17.5 * r - l * 0.6, 600)) < 0.03); assert.equal(weak.ratio(), 1); assert.ok(weak.level() >= 2);
  const saver = createPacer(2, 1, true); const drops = run(saver, 33.3, 600).filter((r) => r < 2);
  assert.equal(saver.ratio(), 2); assert.equal(saver.level(), 0); assert.ok(drops.length <= 4, String(drops.length));
  const fine = createPacer(2, 1, true); assert.deepEqual(run(fine, 16.7, 120), []);
});

// 2026-12-27 [사용자: "게임을 들어가면 모자이크 처럼 되어있다가 일정시간 지나면 다시 해상도가 좋아지고"] — 들어갈 때의 끊김을 느린 기기로 잘못 알았다
/** 끊김 무늬를 loadMs 동안 넣고, 그 뒤로는 60으로 고르게 — 지나간 자리(해상도 · 계단)를 돌려준다 */
function entry(p: Pacer, pattern: readonly number[], loadMs: number, seconds = 60) {
  const seen: { t: number; ratio: number; level: number }[] = [];
  let t = 0, i = 0;
  const step = (ms: number) => { p.feed(ms, 1000 / 60); t += ms; const l = seen[seen.length - 1]; if (!l || l.ratio !== p.ratio() || l.level !== p.level()) seen.push({ t, ratio: p.ratio(), level: p.level() }); };
  while (t < loadMs) step(pattern[i++ % pattern.length]);
  while (t < seconds * 1000) step(1000 / 60);
  return seen.slice(1);
}
/** 화면 없는 크롬(390x844 · 배율 3 · CPU 6배 느리게)으로 바다에 들어가 잰 첫 구간 — 250ms 를 넘는 멈춤(2817 · 350)은 조절기가 원래 버려서 뺐다 */
const MEASURED_ENTRY = [50, 249.9, 250, ...Array<number>(39).fill(16.7), 166.5, 33.4];
const JANK = [16.7, 50, 33.3, 120, 16.7, 66.7, 33.3, 16.7, 200, 33.3];

test("calm — 들어갈 때의 끊김은 느린 기기가 아니다: 해상도를 건드리지 않는다(예전 조절기는 내렸다)", () => {
  const before = entry(createPacer(2, 1, true), MEASURED_ENTRY, 1400);
  assert.ok(before.some((s) => s.ratio < 2), "예전 조절기는 잰 그대로의 진입에서 해상도를 내렸다(고친 까닭)");
  const mosaic = entry(createPacer(2, 1, true), JANK, 4000);
  assert.ok(mosaic.some((s) => s.ratio === 1 && s.level === POST_LEVELS), "끊김이 4초 이어지면 예전 조절기는 바닥 + 계단 3 까지 갔다");
  assert.ok(mosaic[mosaic.length - 1].t > 35000, "그리고 되찾는 데 35초 넘게 걸렸다");
  assert.deepEqual(entry(createPacer(2, 1, true, true), MEASURED_ENTRY, 1400), []);
  assert.deepEqual(entry(createPacer(2, 1, true, true), JANK, 4000), []);
  assert.deepEqual(entry(createPacer(2, 1, true, true), [...Array<number>(84).fill(16.7), 180, 16.7, 16.7], 1600), [], "모델 하나가 올 때의 한 번 끊김");
});

test("calm — 끊김이 길게 이어져도 모자이크(바닥 · 계단 3)까지는 가지 않고, 끝없이 미루지도 않는다", () => {
  const long = entry(createPacer(2, 1, true, true), JANK, 20000, 120);
  assert.ok(long.every((s) => s.level < POST_LEVELS), JSON.stringify(long));
  assert.ok(long.length > 0 && long[0].t >= 7000, "8초쯤은 미룬 뒤에 판정한다");
  const p = createPacer(2, 1, true, true); entry(p, JANK, 20000, 240);
  assert.equal(p.ratio(), 2); assert.equal(p.level(), 0);
});

test("calm — 진짜 느린 기기는 여전히 60을 찾는다(바닥에 내려 볼 땐 계단 2 까지만)", () => {
  const cost = (r: number, l: number) => 6 * r * r - l * 0.6;
  const p = createPacer(2, 1, true, true); const first = locked(p, cost, 60);
  assert.ok(first.every((f) => f.level < POST_LEVELS), "바닥 시험이 계단 3(캔버스째 0.75배)까지 내려가지 않는다");
  const log = locked(p, cost, 600);
  assert.ok(slowShare(log) < 0.03, `느린 시간 ${slowShare(log)}`);
  assert.ok(p.ratio() >= 1.4, `괜히 흐리지 않다 ${p.ratio()}`);
  assert.ok(log.filter((f, i) => i && f.ratio !== log[i - 1].ratio).length <= 16, "10분 동안 해상도가 오르내리지 않는다");
  const weak = createPacer(2, 1, true, true); locked(weak, (r, l) => 17.5 * r - l * 0.6, 60);
  assert.ok(slowShare(locked(weak, (r, l) => 17.5 * r - l * 0.6, 600)) < 0.03); assert.equal(weak.ratio(), 1); assert.ok(weak.level() >= 2);
  const fine = createPacer(2, 1, true, true); assert.deepEqual(run(fine, 16.7, 120), []);
  const slow20 = createPacer(2, 1, true, true); const down = run(slow20, 50, 20);
  assert.ok(down.length > 0 && down[0] < 2, "초당 20장으로 계속 느린 기기는 끊김으로 치지 않고 내린다");
});

/** 장면처럼 돈다 — 조절기가 물으면(asking) 그리기를 쉬고 화면 박자(vsync)로 답한다. 지나간 자리를 돌려준다 */
function scene(p: Pacer, cost: (ratio: number, level: number) => number, vsync: number, seconds: number, hz: (asked: number) => number | null = () => vsync) {
  const log: { t: number; ms: number; ratio: number; level: number }[] = []; let asked = 0;
  for (let t = 0; t < seconds * 1000; ) {
    if (p.asking()) { t += vsync * 7; p.answer(hz(asked++)); continue; }
    const ms = Math.max(1, Math.ceil(cost(p.ratio(), p.level()) / vsync - 1e-9)) * vsync; p.feed(ms, vsync); t += ms; log.push({ t, ms, ratio: p.ratio(), level: p.level() });
  }
  return Object.assign(log, { asked });
}
const moved = (log: { ratio: number; level: number }[]) => log.filter((f, i) => i && (f.ratio !== log[i - 1].ratio || f.level !== log[i - 1].level)).length;

test("calm — 저전력 30Hz: 내려 보기 전에 화면 박자를 물어서, 화면이 30Hz 면 해상도를 건드리지 않는다", () => {
  assert.equal(screenCadence([33.3, 33.4, 33.3, 33.3, 33.2, 33.4]), 33.3);
  assert.equal(screenCadence([33.3, 50, 33.3, 33.3, 33.2, 33.4]), 33.3, "한 번 밀린 것은 봐준다");
  assert.ok(Math.abs(screenCadence([16.7, 16.6, 16.7, 16.7, 16.7, 16.7])! - 16.7) < 0.01);
  assert.equal(screenCadence([50, 350, 250, 250, 16.7, 16.7]), null, "불러오기로 밀린 간격은 박자가 아니다");
  assert.equal(screenCadence([33.3, 33.3, 33.3]), null, "여섯 번은 재야 한다");
  const p = createPacer(2, 1, true, true), log = scene(p, () => 5, 33.3, 600);
  assert.equal(moved(log), 0, "한 번도 안 내린다"); assert.equal(log[0].ratio, 2); assert.equal(log.asked, 1, "한 번만 묻는다");
  // 저전력이 풀려 60 이 돼도 건드릴 게 없다
  assert.equal(moved(scene(p, () => 5, 16.7, 60)), 0); assert.ok(Math.abs(p.vsync() - 16.7) < 0.1, "더 짧은 간격이 오면 그쪽을 따른다");
  // 예전 조절기는 같은 화면에서 들어갈 때마다 바닥 + 계단 3 까지 내려 봤다(고친 까닭)
  const old = createPacer(2, 1, true), was = scene(old, () => 5, 33.3, 30);
  assert.ok(was.some((f) => f.ratio === 1 && f.level === POST_LEVELS));
  // 답을 못 받으면(화면이 숨었다 · 옛 장면) 1초 뒤 모르는 것으로 치고 내려 보지만, 계단 3 은 안 가고 제자리로 돌아온다
  const mute = createPacer(2, 1, true, true); const seen: number[] = [];
  for (let t = 0; t < 600000; t += 33.3) { mute.feed(33.3); seen.push(mute.level()); }
  assert.ok(seen.every((l) => l < POST_LEVELS)); assert.equal(mute.ratio(), 2); assert.equal(mute.level(), 0);
});

test("calm — 정말 느린 폰: 처음 한 번만 찾고, 자리 잡은 곳을 기억해 다음엔 거기서 시작한다(들어갈 때마다 흐려지지 않는다)", () => {
  const cost = (r: number, l: number) => 6 * r * r - l * 0.6;
  const first = createPacer(2, 1, true, true), a = scene(first, cost, 1000 / 60, 180);
  assert.ok(a.some((f) => f.ratio === 1), "처음엔 바닥까지 내려 본다(예전과 같다)"); assert.ok(a.every((f) => f.level < POST_LEVELS));
  const memo = first.settled(); assert.ok(memo, "3분이면 자리 잡는다"); assert.ok(memo.ratio >= 1.4 && memo.ratio < 2, JSON.stringify(memo));
  assert.equal(createPacer(2, 1, true, true).settled(), null, "막 시작한 조절기는 아직 모른다");
  // 두 번째 들어가기 — 기억한 자리에서 시작하고, 한 칸 넘게 내려가지 않는다
  const again = createPacer(2, 1, true, true, memo), b = scene(again, cost, 1000 / 60, 180);
  assert.equal(again.ratio(), memo.ratio); assert.equal(b[0].ratio, memo.ratio);
  assert.ok(b.every((f) => f.ratio >= memo.ratio - 0.11 && f.level <= memo.level), "기억한 자리 아래로 한 칸 넘게 안 내려간다");
  assert.ok(slowShare(b) < 0.03, `느린 시간 ${slowShare(b)}`); assert.ok(moved(b) <= 4, `오르내림 ${moved(b)}`);
  assert.ok(b.findIndex((f) => f.ratio > memo.ratio) < 0 || b.find((f) => f.ratio > memo.ratio)!.t >= 20000, "올려 보는 것도 20초는 지난 뒤");
});

test("calm — 기억이 낡았다(그때만 느렸다): 빠른 기기는 다시 끝까지 되찾는다. 틀린 기억 · 수조는 무시", () => {
  const fast = createPacer(2, 1, true, true, { ratio: 1, level: 2, wait: 300000 }), log = scene(fast, () => 5, 1000 / 60, 240);
  assert.equal(log[0].ratio, 1); assert.equal(fast.ratio(), 2); assert.equal(fast.level(), 0);
  assert.ok(log.find((f) => f.ratio === 2)!.t < 200000, "3분 남짓 안에");
  assert.ok(log.every((f, i) => !i || f.ratio >= log[i - 1].ratio), "되찾는 동안 내려가지 않는다");
  // 계단 3(모자이크)에서는 시작하지 않는다 · 범위 밖 값은 범위 안으로 · 숫자가 아니면 버린다
  const odd = createPacer(2, 1, true, true, { ratio: 0.2, level: 9 }); assert.equal(odd.ratio(), 1); assert.equal(odd.level(), POST_LEVELS - 1);
  const nan = createPacer(2, 1, true, true, { ratio: Number.NaN, level: 0 }); assert.equal(nan.ratio(), 2);
  // calm 이 아니면(수조) 기억을 받지도, 묻지도, 내놓지도 않는다
  const tank = createPacer(2, 1, false, false, { ratio: 1, level: 2 }); assert.equal(tank.ratio(), 2); assert.equal(tank.level(), 0);
  run(tank, 33.3, 60); assert.equal(tank.asking(), false); assert.equal(tank.settled(), null);
});

test("장면 — 바다만 calm · 기억을 켜고, 조절기가 물으면 그리지 않고 박자를 재서 답한다. 수조는 예전 그대로", () => {
  const strip = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  const sea = strip("src/lib/voyage3d/scene.ts");
  assert.match(sea, /createPacer\(Math\.min\(RENDER_RATIO_MAX, dpr\), ratioFloor\(dpr\), true, true, paceMemo\)/);
  assert.match(sea, /if \(pacer\.asking\(\) && !contextLost && !document\.hidden && !paused\) \{ beat\.push\(raw\); last = at;/);
  assert.match(sea, /pacer\.answer\(hz\);[^\n]*return; \}/);
  assert.match(sea, /const m = pacer\.settled\(\); if \(m && [^\n]*localStorage\.setItem\(paceKey, JSON\.stringify\(m\)\)/);
  assert.match(strip("src/lib/aqua3d/scene.ts"), /createPacer\(Math\.min\(dpr, RENDER_RATIO_MAX\), ratioFloor\(dpr\)\)/);
});

/* 진짜 아이폰의 박자(2026-12-29 voy_pace 기록) — 고르게 도는데 어쩌다 한 장이 늦고, 다음 장은 그만큼 일찍 온다(합은 같다) */
function late(p: ReturnType<typeof createPacer>, screen: number, rate: number, secs: number, seed: number, cost: (r: number) => number = () => 0) {
  let s = seed, t = 0, last = 0, debt = 0, low = p.ratio(), blur = 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32), beat: number[] = [];
  while (t < secs * 1000) {
    const asked = p.asking(), base = asked ? screen : Math.max(1, Math.ceil(cost(p.ratio()) / screen - 1e-6)) * screen; let gap = base - debt; debt = 0; if (rnd() < rate) { debt = rnd() * 0.6 * screen; gap += debt; } t += gap; const raw = t - last;
    if (asked) { beat.push(raw); last = t; if (beat.length > 6) { const hz = screenCadence(beat.slice(1)); if (hz === null && beat.length < 14) continue; beat.length = 0; p.answer(hz); } continue; }
    p.observe(raw); if (raw < MIN_FRAME_MS) continue; last = t; p.feed(raw, 0); low = Math.min(low, p.ratio()); if (p.ratio() < 1.5) blur += raw;
  }
  return { low, blur: blur / 1000, vsync: p.vsync() };
}
test("★ 어쩌다 한 장 늦어도 화면 박자를 잘못 알지 않는다 — 고르게 도는 폰은 2분 동안 흐려지지 않는다", () => {
  for (const screen of [1000 / 30, 1000 / 60, 1000 / 90, 1000 / 120]) for (const rate of [0.02, 0.05, 0.1]) for (let seed = 1; seed <= 12; seed++) {
    if (screen < 12 && screen > 10 && rate > 0.05) continue; // 90Hz 에서 열 장에 하나씩 늦으면 일찍 온 장을 거르느라(MIN_FRAME_MS) 정말 덜 그린다 — 화면 박자를 잘못 안 것이 아니다
    const o = late(createPacer(2, 1, true, true, null), screen, rate, 120, seed);
    assert.ok(o.low >= 1.8, `${Math.round(1000 / screen)}Hz 늦는 장 ${rate * 100}% seed ${seed}: 가장 낮은 해상도 ${o.low}`); assert.equal(o.blur, 0);
    assert.ok(Math.abs(o.vsync - screen) < screen * 0.12, `${Math.round(1000 / screen)}Hz 를 ${o.vsync.toFixed(1)}ms 로 안다`);
  }
});
test("★ 그래도 정말 느린 폰은 늦는 장이 섞여 있어도 해상도를 내려 초당 60장을 찾는다", () => {
  for (let seed = 1; seed <= 8; seed++) { const p = createPacer(2, 1, true, true, null), o = late(p, 1000 / 60, 0.03, 120, seed, (r) => 6 * r * r); assert.ok(o.low < 1.7 && p.ratio() <= 1.7, `seed ${seed} ${o.low} ${p.ratio()}`); }
});

test("★ 들어가는 몇 초 동안 늦는 장이 몰려도(셰이더 · 모델 올리기) 그 뒤 고르게 돌면 흐려지지 않는다", () => {
  for (const hz of [30, 60, 120]) for (const [secs, rate, drop] of [[3, 0.45, 0], [3, 0.45, 0.5], [4, 0.5, 0.2]] as const) for (let seed = 1; seed <= 8; seed++) {
    const gapMs = 1000 / hz, p = createPacer(2, 1, true, true, null); let s = seed, t = 0, last = 0, debt = 0, beat: number[] = [];
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    while (t < 40_000) {
      const busy = t < secs * 1000; let gap = gapMs - debt; debt = 0;
      if (r() < (busy ? rate : 0.03)) { if (busy && r() < drop) gap += gapMs * (1 + Math.floor(r() * 3)); else { debt = r() * 0.5 * gapMs; gap += debt; } }
      t += gap; const raw = t - last;
      if (p.asking()) { beat.push(raw); last = t; if (beat.length > 6) { const a = screenCadence(beat.slice(1)); if (a === null && beat.length < 14) continue; beat = []; p.answer(a); } continue; }
      beat = []; p.observe(raw); if (raw < MIN_FRAME_MS) continue; last = t; p.feed(raw, 0);
      assert.ok(p.ratio() >= 1.5, `${hz}Hz 처음 ${secs}초 ${rate * 100}% seed ${seed}: ${(t / 1000).toFixed(1)}초에 해상도 ${p.ratio()}`);
    }
  }
});

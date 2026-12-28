// 바다 3D 리뷰 고침(2026-12-21) — 구름 칸 이음매 · 따라잡기, 2시간 이음매의 빠르기, 남의 줄 · 찌, 지운 그림 다시 올리기, 매 프레임 쓰레기, 공용 스프라이트 판
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { SEA_LOOP_S } from "./voyage.ts";
import { glslRate, loopCycle, loopRate } from "./voyage3d/sealoop.ts";
import { CloudMap } from "./voyage3d/sky.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const DONE = 72;

/** 그래픽 없이 CloudMap 의 칸 넘김만 돌린다 — 굽기(work) · 시작(begin)은 기록만 */
type Fake = Pick<CloudMap, "step" | "fill" | "uniforms"> & { work: (t: { texture: string }, i: number) => void; begin: () => void; clock: number; epoch: number; goal: number };
function fakeClouds() {
  const m = Object.create(CloudMap.prototype) as Fake;
  const tex = (n: string) => ({ texture: n });
  const log = { work: [] as [string, number][], clocks: [] as number[], fills: 0 };
  Object.assign(m, { uniforms: { uCloudA: { value: null }, uCloudB: { value: null }, uMix: { value: 0 } }, t: [tex("t0"), tex("t1"), tex("t2")], i: 0, clock: 0, ready: false, epoch: -9, goal: -1, stage: 0 });
  m.work = (t: { texture: string }, i: number) => { log.work.push([t.texture, i]); };
  m.begin = () => { log.clocks.push(m.clock); };
  const fill = CloudMap.prototype.fill; m.fill = function (this: CloudMap, p: Parameters<CloudMap["fill"]>[0], e?: number) { log.fills++; return fill.call(this, p, e); };
  return { m, log, shown: () => [m.uniforms.uCloudA.value, m.uniforms.uCloudB.value] as unknown as [string, string] };
}
const pal = {} as Parameters<CloudMap["step"]>[0];

test("구름 — 719 칸 다음 0 칸은 보통 넘김이다(2시간마다 두 장을 한꺼번에 굽지 않는다)", () => {
  const { m, log, shown } = fakeClouds();
  m.step(pal, 0, 1, SEA_LOOP_S - 15); assert.equal(log.fills, 1);
  assert.deepEqual(log.clocks.slice(-1), [0], "718 칸에서 시작하면 그다음에 구울 칸(718 + 2)은 0 칸");
  let frame = 1, b719 = ""; const per: number[] = [];
  for (let sea = SEA_LOOP_S - 15; sea < SEA_LOOP_S + 25; sea += 1 / 60) { const w = sea % SEA_LOOP_S, before = log.work.length;
    if (Math.floor(w / 10) === 719) b719 = shown()[1];
    m.step(pal, frame++, 1, w); per.push(log.work.length - before);
    if (Math.floor(w / 10) === 0 && b719) { assert.equal(shown()[0], b719, "0 칸의 A 는 719 칸 때의 B — 그림이 이어진다"); b719 = ""; } }
  assert.equal(log.fills, 1, "이음매에서 fill() 을 다시 부르지 않는다");
  assert.ok(Math.max(...per) <= 1, `한 그림에 굽는 조각은 많아야 하나(보통 넘김) — ${Math.max(...per)}`);
  assert.equal(m.epoch, 2, "0 칸 다음 1 · 2 칸까지 그대로 넘어간다");
  // 넘길 때 구운 시계는 늘 (칸 % 720) × 4 — 모든 폰이 같은 구름
  for (const c of log.clocks) assert.ok(c >= 0 && c < 720 * 4 && c % 4 === 0, `구운 시계 ${c}`);
});

test("구름 — 칸을 건너뛰면 옛 그림을 보여 주며 몇 장에 나눠 굽는다(fill 없이, 한 장에 많아야 넷)", () => {
  for (const every of [1, 3]) {
    const { m, log, shown } = fakeClouds();
    m.step(pal, 0, every, 100); const old = shown(); assert.equal(log.fills, 1);
    const per: number[] = []; let f = 1, sea = 3000.2; const target = Math.floor(sea / 10);
    while (f < 400) { const before = log.work.length; m.step(pal, f++, every, sea); per.push(log.work.length - before); sea += 1 / 60;
      const [a, b] = shown(), ep = m.epoch;
      if (ep !== target) assert.deepEqual([a, b], old, "새 칸이 다 구워지기 전엔 옛 그림 그대로");
      if (m.goal < 0 && ep === target) break; }
    assert.equal(log.fills, 1, "복귀 · 건너뜀에 fill() 을 부르지 않는다");
    assert.ok(Math.max(...per) <= (every > 1 ? 2 : 4), `한 장에 ${Math.max(...per)} 조각`);
    assert.equal(m.epoch, target);
    assert.ok(per.length >= (DONE * 2) / (every > 1 ? 2 : 4), "두 장(그 칸 · 다음 칸)을 나눠 구웠다");
    const [a, b] = shown(); assert.notEqual(a, b, "다 되면 A = 그 칸, B = 다음 칸");
    assert.ok(log.clocks.includes(target * 4) && log.clocks.includes((target + 1) * 4), "그 칸 · 다음 칸의 시계로 구웠다");
    // 그 뒤로는 보통 넘김
    const fills = log.fills; for (let s = sea; s < sea + 30; s += 1 / 60) m.step(pal, f++, every, s); assert.equal(log.fills, fills);
  }
});

test("구름 — 칸 어디에서 건너뛰어도(따라잡기가 칸 끝에 끝나도) 그 뒤 30초 동안 한 장에 많아야 넷", () => {
  for (const every of [1, 3]) for (let k = 0; k < 20; k++) {
    const { m, log } = fakeClouds(); m.step(pal, 0, every, 100); let f = 1, worst = 0;
    for (let s = 3000 + k * 0.5; s < 3000 + k * 0.5 + 30; s += 1 / 60) { const before = log.work.length; m.step(pal, f++, every, s); worst = Math.max(worst, log.work.length - before); }
    assert.equal(log.fills, 1); assert.ok(worst <= (every > 1 ? 2 : 4), `every ${every} · 칸 안 ${k * 0.5}초에서 건너뜀 → 한 장에 ${worst} 조각`);
  }
});

test("구름 — 719 칸 근처로 건너뛰어도 다음 칸은 0 칸 시계로 굽는다", () => {
  const { m, log } = fakeClouds();
  m.step(pal, 0, 1, 50); let f = 1;
  for (let s = 7195; s < 7195 + 2; s += 1 / 60) m.step(pal, f++, 1, s);
  assert.ok(log.clocks.includes(719 * 4) && log.clocks.includes(0), `구운 시계 ${[...new Set(log.clocks)].slice(-4)}`);
  assert.ok(!log.clocks.some((c) => c >= 720 * 4), "720 칸 이상의 시계가 없다");
});

test("2시간 이음매 — 바다 시계에 곱하는 빠르기는 한 바퀴에 정수 번 · 예전과 5% 안", () => {
  assert.equal(loopRate(0.01, 1) * SEA_LOOP_S, 72);
  for (const [r, period] of [[0.004, 1], [-0.019, 1], [0.0012, 1], [2.1, 2 * Math.PI], [0.85, 2 * Math.PI], [0.55, 1.7], [0.42, 2 * Math.PI], [7, 2 * Math.PI]] as const) {
    const q = loopRate(r, period), k = q * SEA_LOOP_S / period;
    assert.ok(Math.abs(k - Math.round(k)) < 1e-9, `${r}: ${k} 바퀴`); assert.ok(Math.abs(q - r) / Math.abs(r) <= 0.05, `${r} → ${q}`);
    const g = Number(glslRate(r, period)); assert.ok(Math.abs(g * SEA_LOOP_S / period - Math.round(k)) < 1e-4, "셰이더 글의 반올림도 한 바퀴 끝에서 1만분의 1 바퀴 안");
  }
  const c = loopCycle(10.4); assert.ok(Number.isInteger(Math.round(SEA_LOOP_S / c)) && Math.abs(SEA_LOOP_S / c - Math.round(SEA_LOOP_S / c)) < 1e-9 && Math.abs(c - 10.4) < 0.01);
  // 소스가 다듬은 빠르기를 쓴다 — 날 숫자가 다시 들어오면 여기서 걸린다
  const ocean = src("./voyage3d/ocean.ts"), sky = src("./voyage3d/sky.ts"), life = src("./voyage3d/life.ts"), fx = src("./voyage3d/fx.ts"), matter = src("./voyage3d/matter.ts"), others = src("./voyage3d/others.ts"), boss = src("./voyage3d/bossfish.ts"), scene = src("./voyage3d/scene.ts");
  assert.doesNotMatch(ocean, /uTime\s*\*\s*\.?\d/, "바다 셰이더에 날 빠르기");
  assert.doesNotMatch(ocean, /[-.\d]\s*\*\s*uTime/, "바다 셰이더에 날 빠르기");
  assert.match(ocean, /vec2\(\$\{UV\(0\.010\)\},\$\{UV\(0\.004\)\}\)/);
  assert.match(sky, /sin\(uTime\*\$\{glslRate\(1\.7\)\}\+r\*60\.\)/); assert.match(matter, /sin\(uTime\*\$\{glslRate\(1\.6\)\}\+ph\)/);
  assert.match(fx, /uTime\*\$\{glslRate\(0\.004, 1\)\}/); assert.match(life, /uT\*\$\{glslRate\(7\)\}/); assert.match(life, /r\.rotation\.y = seaT \* SPIN;/);
  assert.match(others, /r\.rotation\.y = t \* SPIN;/); assert.match(others, /time: t \+ p\.x \* 0\.01/); // 다른 사람 몸 흔들림은 바다 시계 — 두 화면이 같게
  assert.match(boss, /const CYC = loopCycle\(LEAP_EVERY \+ LEAP_S\), ORBIT = loopRate\(0\.42\);/); assert.match(boss, /a = time \* \(still \? 0 : ORBIT\)/);
  assert.match(scene, /const du = dt \* POD_R \/ 1\.7;/);
});

test("남의 줄 · 찌 — 사람을 내리거나 대결 상대가 되면 거둔다", () => {
  const o = src("./voyage3d/others.ts"); const upd = o.slice(o.indexOf("// 사람 — 가까운 사람만"), o.indexOf("// 이름표 — 멀어도"));
  const hide = upd.indexOf("if (s.gear) s.gear.line.visible = s.gear.bob.visible = false;"), hero = upd.indexOf("if (s.hero) {");
  assert.ok(hide > 0 && hide < hero, "사람이 있든 없든 매 프레임 먼저 거둔다");
  assert.doesNotMatch(upd, /else if \(s\.gear\)/);
  const place = o.slice(o.indexOf("private place("), o.indexOf("private makeGear"));
  assert.match(place, /const gear = focus \? this\.fg : \(s\.gear \?\?= this\.makeGear\(\)\);/, "대결 상대 줄은 따로 둔 하나");
  assert.doesNotMatch(place, /\{ line: this\.line/); assert.doesNotMatch(place, /const at = \{/);
  assert.match(place, /localToWorld\(TIP\.copy\(h\.tip\)\)/, "줄 끝 자리가 사람 자리(V)를 덮지 않는다");
  assert.match(o, /const lookKey = \(l: Outfit\): string => \{ let k = LOOK\.get\(l\);/); assert.doesNotMatch(upd, /JSON\.stringify/);
  // 옷 열쇠 캐시는 '옷이 바뀌면 새 객체'에 기댄다 — useSea 가 presence 마다 새 옷 객체로 갈아 끼우고, 아무도 옷 객체를 고쳐 쓰지 않는다
  const sea = src("./useSea.ts"), room = src("./searoom.ts");
  assert.match(sea, /Object\.assign\(had, \{ n: m\.n, l: m\.l,/); assert.match(sea, /const m = readMeta\(v\);/);
  for (const t of [sea, room, src("./voyage3d/scene.ts")]) assert.doesNotMatch(t, /\.l\.\w+\s*=[^=]|\.l\[[^\]]+\]\s*=[^=]|Object\.assign\([\w.]*\.l\b/);
});

test("지운 그림 · 두 번 받은 물고기 · 멈춘 동안 돌린 릴", () => {
  const s = src("./voyage3d/scene.ts");
  // 2026-12-28 — 내 물고기와 대결 상대 물고기가 같은 길(bring)로 지어진다. fishObj · target 자리에 그 손(hand)의 것이 들어갔을 뿐 막는 것은 같다
  assert.match(s, /\(x\) => \{ if \(!gone && hand\.has\(\)\?\.root === g\) renderer\.initTexture\(x\); \}/);
  assert.match(s, /const put = \(\) => \{ if \(gone \|\| hand\.want\(\) !== c \|\| hand\.has\(\)\) \{ scrap\(w\.root\); lib\.release\(kind, glb\); return; \}/);
  assert.match(s, /if \(!src\) \{ if \(!hand\.has\(\)\) card\(\); return; \}/);
  assert.match(s, /const MINE: Grip = \{ want: \(\) => target, has: \(\) => fishObj, take: \(o\) => \{ fishObj = o; \} \}, FOE: Grip = \{ want: \(\) => foeWant, has: \(\) => foeObj, take: \(o\) => \{ foeObj = o; \} \};/);
  assert.match(s, /pause: \(v: boolean\) => \{ if \(paused && !v\) \{ reelSpin = 0; reelBack = 0; \} paused = v; \}/);
  assert.match(s, /if \(was === "fight" && round\.phase !== "fight"\) hold = false;/, "힘겨루기가 끝나면 릴 손을 뗀다(그대로 둔다)");
  assert.doesNotMatch(s, /getWorldPosition\(new T\.Vector3\(\)\)/);
});

test("매 프레임 쓰레기 · 공용 스프라이트 판", () => {
  const h = src("./voyage3d/hero.ts"), upd = h.slice(h.indexOf("  update(o: HeroState"), h.indexOf("  /* 스프라이트"));
  assert.doesNotMatch(upd, /new T\.Vector3|\.clone\(\)/, "Hero.update 는 미리 만든 벡터만 쓴다");
  assert.match(h, /dispose\(\) \{ this\.card\.material\.dispose\(\); this\.root\.traverse\(\(o\) => \{ if \(\(o as T\.Sprite\)\.isSprite\) return;/);
  const fx = src("./voyage3d/fx.ts"); const emit = fx.slice(fx.indexOf("  emit("), fx.indexOf("  /** 물보라 한 움큼"));
  assert.doesNotMatch(emit, /\.set\(\[/); const wake = fx.slice(fx.indexOf("  update(x: number, z: number, heading"), fx.indexOf("/** 갈매기 떼"));
  assert.doesNotMatch(wake, /\.\.\.this\.pts|this\.last = \{/);
});

test("셰이더 글은 ASCII 만(주석 속 한글은 괜찮다)", () => {
  const dir = new URL("./voyage3d/", import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".ts"))) {
    const sf = ts.createSourceFile(f, readFileSync(new URL(f, dir), "utf8"), ts.ScriptTarget.Latest, true);
    const visit = (n: ts.Node) => {
      // 다듬은 빠르기(${glslRate(..)})가 따옴표 글에 들어가면 셰이더에 글자 그대로 실린다 — 템플릿 안에만
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) assert.ok(!/\$\{(glslRate|UV|RAD)\(/.test(n.text), `${f}: 빠르기가 따옴표 글에 들어갔다`);
      const t = ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : ts.isTemplateExpression(n) ? [n.head.text, ...n.templateSpans.map((x) => x.literal.text)].join(" ") : "";
      if (/(gl_|void main|uniform |varying |#include)/.test(t)) assert.ok(!/[^\x00-\x7f]/.test(t), `${f}: 셰이더 글에 ASCII 밖 글자`);
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
});

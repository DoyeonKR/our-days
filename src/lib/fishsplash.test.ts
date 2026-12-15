/* 뜰채 v5 공중 베기 — 획 · 하트 · 콤보 · 대물 · 봇 난이도 · 경제 · 화면 연결 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GRADES } from "./aquarium.ts";
import { SPOTS } from "./fishing.ts";
import { startHerd } from "./fishingmodes.ts";
import { BLADE_SPEED, BOSS_LEAPS, COMBO_N, PRIZE_ROLLS, SPLASH_STUN_S, bossHp, slashSplash, splashPrize, splashSlow, splashTune, startSplash, stepSplash, type SplashFish, type SplashKind, type SplashState } from "./fishsplash.ts";
import { FX_SPLASH_MAX, FxSplashLayer } from "./fishingfxsplash.ts";
import { CASUAL, SKILLED, ZIGZAG, playSplash } from "./splashbots.ts";

const code = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");
const spotOf = (k: string) => SPOTS.find((s) => s.key === k)!;
const tune = splashTune(1, { power: 6, line: 6 });
const base = () => startSplash(spotOf("harbor"), 5, 2, 202, tune);
const put = (s: SplashState, list: { kind?: SplashKind; x: number; y?: number; vy?: number; hp?: number }[]): SplashState => ({
  ...s, wave: 1,
  fish: list.map((v, i): SplashFish => ({ id: 900 + i, kind: v.kind ?? "fish", haul: v.kind === "junk" ? { ...s.target, junk: "junk_boot" } : s.target, phase: "air", warnLeft: 0, warnMax: 0.4, launchX: v.x, launchY: 0.77, x: v.x, y: v.y ?? 0.4, vx: 0, vy: v.vy ?? 0, g: 1.5, len: 0.22, r: 0.07, spin: 0, apex: true, fadeLeft: 0, gradeIdx: 0, hp: v.hp ?? 1, maxHp: v.hp ?? 1, hitCd: 0, leap: 0 })),
});
/** 한 획을 n 토막으로 — 실제 손가락 사건처럼 */
const swipe = (s: SplashState, x0: number, x1: number, y: number, stroke: number, secs = 0.12, n = 8) => {
  for (let i = 0; i < n; i++) s = slashSplash(s, x0 + ((x1 - x0) * i) / n, y, x0 + ((x1 - x0) * (i + 1)) / n, y, stroke, secs / n, tune);
  return s;
};

test("날은 빠르게 그을 때만 선다 — 천천히 끌기 · 톡 누르기로는 안 잡힌다", () => {
  const s = put(base(), [{ x: 0.5 }]);
  assert.equal(swipe(s, 0.3, 0.7, 0.4, 1).cuts, 1);
  assert.equal(swipe(s, 0.3, 0.7, 0.4, 1, 0.4 / (BLADE_SPEED * 0.8)).cuts, 0, "느린 끌기");
  assert.equal(slashSplash(s, 0.5, 0.4, 0.5, 0.4, 1, 0.02, tune).cuts, 0, "제자리 누르기");
});

test("손을 떼지 않고 지그재그로 이어 그어도 끊기지 않는다 — 꺾을 때마다 날이 다시 서고 콤보는 새로 센다(2026-12-15)", () => {
  // 0.1 → 0.9 → 0.1 → 0.9 를 한 획(손을 안 뗌)으로 — 예전엔 꺾자마자 무뎌져 첫 줄의 물고기만 벴다
  const s = put(base(), [{ x: 0.3, y: 0.3 }, { x: 0.7, y: 0.3375 }, { x: 0.3, y: 0.4875 }]);
  let z = s;
  const leg = (x0: number, x1: number, y0: number, y1: number) => { for (let i = 0; i < 8; i++) z = slashSplash(z, x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8, x0 + ((x1 - x0) * (i + 1)) / 8, y0 + ((y1 - y0) * (i + 1)) / 8, 1, 0.12 / 8, tune); };
  leg(0.1, 0.9, 0.3, 0.3);
  leg(0.9, 0.1, 0.3, 0.45);
  leg(0.1, 0.9, 0.45, 0.6);
  assert.equal(z.cuts, 3, "세 줄 모두");
  assert.ok(!z.stroke.dull);
  assert.equal(z.combos, 0, "꺾을 때 콤보를 새로 세니 줄마다 하나씩은 콤보가 아니다");
  // 1초 넘게 이어 그어도(곡선) 날이 그대로다 — 예전엔 0.6초에서 무뎌졌다
  let c = put(base(), [{ x: 0.5, y: 0.25 }]);
  for (let i = 0; i < 90; i++) { const a0 = (i * Math.PI) / 30, a1 = ((i + 1) * Math.PI) / 30; c = slashSplash(c, 0.5 + 0.25 * Math.cos(a0), 0.45 + 0.2 * Math.sin(a0), 0.5 + 0.25 * Math.cos(a1), 0.45 + 0.2 * Math.sin(a1), 1, 1 / 60, tune); }
  assert.equal(c.cuts, 1, "원을 1.5초 그리는 동안 위쪽 물고기");
});

test("콤보는 획으로 센다 — 토막이 나뉘어도 한 획에 셋이면 하트가 돌아온다", () => {
  const s = { ...put(base(), [{ x: 0.2 }, { x: 0.5 }, { x: 0.8 }]), hearts: 1 };
  const one = swipe(s, 0.08, 0.95, 0.4, 1, 0.2, 24);
  assert.equal(one.cuts, COMBO_N);
  assert.equal(one.combos, 1);
  assert.equal(one.hearts, 2);
  assert.ok(one.events.some((e) => e.kind === "combo" && e.n === 3));
  let three = swipe(s, 0.1, 0.3, 0.4, 1);
  three = swipe(three, 0.4, 0.6, 0.4, 2);
  three = swipe(three, 0.7, 0.9, 0.4, 3);
  assert.equal(three.cuts, 3);
  assert.equal(three.combos, 0, "세 획이면 콤보가 아니다");
  assert.equal(three.hearts, 1);
});

test("쓰레기는 하트와 함께 뜰채를 튕긴다 · 놓친 물고기도 하트를 쓴다 · 얼음 · 황금은 놓쳐도 된다", () => {
  const s = put(base(), [{ kind: "junk", x: 0.4 }, { x: 0.7 }]);
  const hit = swipe(s, 0.25, 0.9, 0.4, 1);
  assert.equal(hit.hearts, s.hearts - 1);
  assert.ok(hit.stun > 0 && hit.stun <= SPLASH_STUN_S);
  assert.equal(hit.cuts, 0, "튕긴 획은 거기서 끝");
  assert.equal(swipe(hit, 0.55, 0.9, 0.4, 2).cuts, 0, "튕긴 동안엔 새 획도 안 듣는다");
  const fall = (kind: SplashKind) => stepSplash(put(base(), [{ kind, x: 0.5, y: 0.83, vy: 0.9 }]), 0.1, tune);
  assert.equal(fall("fish").hearts, tune.hearts - 1);
  for (const k of ["ice", "gold", "bonus", "junk"] as const) assert.equal(fall(k).hearts, tune.hearts, k);
  const last = swipe({ ...s, hearts: 1 }, 0.25, 0.5, 0.4, 1);
  assert.equal(last.status, "caught");
  assert.ok(splashPrize(last)?.junk, "마지막 하트를 쓰레기에 쓰면 쓰레기를 건진다(꽝 수집)");
});

test("얼음은 시간을 늦추고 황금은 떼를 부른다 · 벤 순간 잠깐 멈춘다", () => {
  const ice = swipe(put(base(), [{ kind: "ice", x: 0.5 }]), 0.3, 0.7, 0.4, 1);
  assert.equal(splashSlow(ice), 0, "멈칫");
  assert.ok(splashSlow(stepSplash(ice, 0.1, tune)) < 0.6);
  const gold = swipe(put(base(), [{ kind: "gold", x: 0.5 }]), 0.3, 0.7, 0.4, 1);
  assert.equal(gold.queue.filter((q) => q.kind === "bonus").length, 10);
});

test("대물은 여러 번 베어야 건진다 · 벨 때마다 떠오르고 · 세 번 뛰어도 못 건지면 달아난다", () => {
  const hp = 4;
  let s: SplashState = { ...put(base(), [{ kind: "boss", x: 0.5, hp, vy: 0.3 }]), boss: true };
  s = { ...s, fish: s.fish.map((f) => ({ ...f, r: 0.13 })) };
  let n = 0;
  for (let i = 1; i <= 20 && s.status === "on"; i++) {
    const was = s.fish.find((f) => f.kind === "boss")!;
    s = swipe(s, was.x - 0.2, was.x + 0.2, was.y, i);
    n++;
    const b = s.fish.find((f) => f.kind === "boss")!;
    if (s.status === "on") assert.ok(b.hp === was.hp - 1 && b.vy < 0, "한 획에 한 번 · 위로 튕긴다");
    s = stepSplash(s, 0.25, tune);
  }
  assert.equal(n, hp);
  assert.equal(splashPrize(s), s.target);
  assert.ok(bossHp(7) > bossHp(0), "귀할수록 질기다");
  let gone: SplashState = { ...put({ ...base(), hearts: 9, maxHearts: 9 }, [{ kind: "boss", x: 0.5, y: 0.83, vy: 0.9, hp: 5 }]), boss: true };
  for (let i = 0; i < 200 && gone.status === "on"; i++) gone = stepSplash(gone, 0.1, tune);
  assert.equal(gone.status, "out");
  assert.equal(gone.events.filter((e) => e.kind === "leap").length, BOSS_LEAPS - 1);
});

test("사람 흉내 봇 — 보통 손은 대체로, 익숙한 손은 거의 건진다 · 문지르기 · 누르기 · 가만히는 안 된다 · 한 판은 15초 넘게", () => {
  const runs = 60, mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
  for (const [key, net, stat, bait] of [["brook", 0, 2, 1], ["harbor", 1, 6, 2], ["ocean", 3, 20, 4]] as const) {
    const t = splashTune(net, { power: stat, line: stat });
    const many = (bot: Parameters<typeof playSplash>[3]) => Array.from({ length: runs }, (_, i) => playSplash(spotOf(key), t, 1000 + i * 37, bot, 5, bait));
    const won = (r: ReturnType<typeof many>) => r.filter((v) => v.s.status === "caught" && !v.s.prize!.junk);
    const casual = many(CASUAL), skilled = many(SKILLED), rub = many("scribble"), zig = many(ZIGZAG);
    const rate = (r: ReturnType<typeof many>) => won(r).length / runs;
    assert.ok(rate(casual) >= 0.9, `${key} 보통 손 ${rate(casual)}`);
    assert.ok(rate(skilled) >= 0.9, `${key} 익숙한 손 ${rate(skilled)}`);
    // 2026-12-15 비비기 막기를 뺐다(지그재그 이어 긋기를 살리려고) — 마구 문지르기도 조금 통하지만 겨누는 손보다 확실히 못하다(쓰레기 · 놓침)
    assert.ok(rate(rub) <= 0.65 && rate(rub) <= rate(casual) - 0.3, `${key} 문지르기 ${rate(rub)}`);
    // 손을 떼지 않고 이어 긋는 손도 한 판에 열 마리 넘게 벤다 — 예전엔 첫 획 뒤로 날이 무뎌져 1.4 마리였다
    const zc = zig.reduce((a, v) => a + v.s.cuts, 0) / runs;
    assert.ok(zc >= 10, `${key} 이어 긋기 벤 수 ${zc}`);
    assert.ok(mid(won(skilled).map((v) => v.s.t)) >= 14, `${key} 판 길이`);
    assert.ok(Math.min(...won(skilled).map((v) => v.s.t)) >= 11, `${key} 가장 빠른 판도 11초`);
    for (const bot of ["tap", "idle"] as const) assert.equal(won(many(bot)).length, 0, `${key} ${bot}`);
  }
});

test("경제 — 판마다 한 마리, 뽑기 수는 몰이 시절보다 적고 물결의 얼굴은 대물보다 귀하지 않다 · 성체 없음 · 같은 씨앗 같은 판", () => {
  let now = 0, herd = 0;
  for (let i = 0; i < 400; i++) {
    const spot = spotOf("ocean"), seed = 77 + i * 911;
    const s = startSplash(spot, 25, 6, seed, tune), g = (c: { grade: string }) => GRADES.indexOf(c.grade as (typeof GRADES)[number]);
    assert.ok(!s.target.junk && s.target.stage !== 2);
    assert.ok(s.faces.every((c) => !c.junk && g(c) <= g(s.target)));
    assert.ok(s.junks.every((c) => c.junk));
    if (g(s.target) >= 5) now++;
    if (startHerd(spot, 25, 6, seed).fish.some((f) => !f.haul.junk && g(f.haul) >= 5)) herd++;
  }
  assert.equal(PRIZE_ROLLS, 3);
  assert.ok(now <= herd, `전설 이상 ${now} ≤ 몰이 ${herd}`);
  assert.deepEqual(playSplash(spotOf("brook"), tune, 5, CASUAL).s, playSplash(spotOf("brook"), tune, 5, CASUAL).s);
});

test("장비가 듣는다 — 뜰채는 폭, 힘은 체공, 줄은 정점 폭과 하트", () => {
  const lo = splashTune(0, { power: 1, line: 1 }), hi = splashTune(5, { power: 60, line: 60 });
  assert.ok(hi.bladeR > lo.bladeR && hi.grav < lo.grav && hi.apexVel > lo.apexVel && hi.hearts > lo.hearts);
});

test("그림 — 한 판 내내 값이 멀쩡하고 상한 안이며, 움직임 줄이기면 번쩍임 · 얼룩이 없다", () => {
  for (const reduced of [false, true]) {
    const bad: unknown[] = [], calls: string[] = [];
    const c = new Proxy({} as Record<string, unknown>, {
      get: (t, k: string) => k in t ? t[k] : (...a: unknown[]) => { calls.push(k); for (const v of a) if (typeof v === "number" && !Number.isFinite(v)) bad.push([k, a]); if (k === "arc" && (a[2] as number) < 0) bad.push([k, a]); return k.startsWith("create") ? { addColorStop() {} } : undefined; },
      set: (t, k: string, v) => { if (typeof v === "string" && /NaN|undefined/.test(v)) bad.push([k, v]); t[k] = v; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const layer = new FxSplashLayer();
    let q = 1; const env = { W: 375, H: 520, u: 375 / 360, t: 0, reduced, rnd: () => (q = (q * 16807) % 2147483647) / 2147483647, img: () => ({}) as CanvasImageSource, net: () => {} };
    let s = startSplash(spotOf("harbor"), 5, 2, 11, tune), seen = 0;
    for (let i = 0; i < 1500; i++) {
      env.t = i / 60;
      const x = 0.5 + 0.35 * Math.sin(i * 0.2);
      layer.bladeAt(x, 0.45, i % 40 === 0);
      if (i % 2 === 0 && s.status === "on") {
        const f = s.fish.find((v) => v.phase === "air" && v.kind !== "junk");
        if (f) s = slashSplash(s, f.x - 0.1, f.y, f.x + 0.1, f.y, i, 0.03, tune);
        s = stepSplash(s, 1 / 30, tune);
        for (const ev of s.events) if (ev.seq > seen) { seen = ev.seq; layer.event(env, ev, ev.kind === "catch" ? { art: "a", len: 0.2, flip: true } : undefined); }
        layer.set({ fish: s.fish.map((f) => ({ ...f, art: "a" })), slow: splashSlow(s), dull: false, stun: s.stun > 0, ice: s.ice > 0, rush: s.rush > 0, boss: s.boss });
      }
      layer.step(1 / 60);
      layer.draw(c, env);
      const n = layer.counts();
      for (const k of Object.keys(n) as (keyof typeof n)[]) assert.ok(n[k] <= FX_SPLASH_MAX[k], k);
      if (reduced) assert.equal(n.blots, 0);
    }
    assert.deepEqual(bad.slice(0, 3), []);
    assert.ok(s.boss, "대물까지 그렸다");
    layer.clear();
  }
});

test("화면 연결 — 손가락 토막에 획 번호와 걸린 시간을 싣고, 날은 바로 그리고, 물고기는 도감 그림이다", () => {
  const game = code("src/components/FishingGame.tsx"), tick = code("src/components/fishing/roundTick.ts"), fx = code("src/lib/fishingfxsplash.ts");
  assert.match(game, /splashSlashesRef\.current\.push\(\{ x0: p\.x, y0: p\.y, x1: x, y1: y, stroke: p\.stroke, dt:/);
  assert.match(game, /fx\?\.splashBlade\(x, y, false\)/);
  assert.match(game, /fish_scoop_v5/);
  assert.match(game, /k\.startsWith\("fishL:"\)/);
  assert.match(tick, /if \(splashHud\(next\) !== splashHud\(was\)\) setSplashS\(next\)/, "보이는 것이 바뀔 때만 다시 그린다");
  assert.doesNotMatch(fx.replace(/\/\*[\s\S]*?\*\//g, ""), /shadowBlur|\.filter\s*=|Date\.now|performance\.now/);
  assert.doesNotMatch(game + tick, /PERFECT!|PERFECT ×|CATCH!/);
});

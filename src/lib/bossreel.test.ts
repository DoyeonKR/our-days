/* 주인과의 릴 겨루기(2026-12-22) — 예전 판(화살표 막기 · 연타)을 바다 낚시의 릴로 바꿨다. 정산은 그대로라 점수의 범위를 사람 흉내 봇으로 잠근다(값이 아니라 범위다 — 봇은 사람보다 규칙적이다).
 *  예전 판의 기준(bossraid.ts): 잘하는 손 ≈ 0.85 ~ 1, 대충 ≈ 0.6 ~ 0.7 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INTERRUPT_SEC, KILL_PACE_MIN, raidInterrupted, raidKillPace, raidLeft, raidScore, raidTune } from "./bossraid.ts";
import { BOSS_REEL_S, bossReelAt, bossReelBest, bossReelEnd, bossReelGoal, bossReelHp, bossReelPull, bossReelRaid, bossReelTune, type BossReelEnd } from "./bossreel.ts";
import { bossCatch, buyNet, buyRod, fishingOf, spendPoint } from "./fishing.ts";
import { startDeep, stepDeep } from "./fishingmodes.ts";
import { BOSSES } from "./fishingworld.ts";
import { gearStats } from "./fishlooks.ts";
import { createIsland, type IslandState } from "./island.ts";
import { idleRound, reelBand, stepRound, strike, type Round } from "./voyageround.ts";

/** 그 레벨의 보통 사람(fishingvoyagebal.test 와 같은 식) — 포인트를 힘 · 줄에 반반, 레벨에 맞는 낚싯대 · 뜰채 */
function statsAt(lv: number, spend = true, gear = true) {
  let st: IslandState = { ...createIsland("주인", null, 0), coins: 10_000_000 };
  st.fishing = { ...fishingOf(st), level: lv, points: (lv - 1) * 2 };
  if (spend) for (let i = 0; i < (lv - 1) * 2; i++) { const r = spendPoint(st, i % 2 ? "line" : "power"); if (r.ok) st = r.state; }
  const tier = lv < 6 ? 0 : lv < 12 ? 1 : lv < 20 ? 2 : lv < 28 ? 3 : lv < 36 ? 4 : 5;
  if (gear) for (let i = 0; i < tier; i++) for (const f of [buyRod, buyNet]) { const r = f(st); if (r.ok) st = r.state; }
  return gearStats(st, fishingOf(st), 0);
}
type Bot = { lag: number; noise: number; rest: number };
/** 사람 흉내 — lag 초 늦게 보고 빠르기는 ±noise 흔들린다. 장력이 rest 를 넘으면 늦추고 0.4 아래로 내려오면 다시 감는다. 파고들 땐 멈춘다.
 *  게임이 도는 길 그대로 돈다(useBossReel): strike 로 걸고 릴 조율만 주인 것으로 바꾼 뒤 stepRound — 다이얼 빠르기 셈 · 15초 동안 못 끌어오면 놓아 주는 규칙(STALL_S)까지 지난다 */
function run(d: number, phase: 0 | 1 | 2, eff: { power: number; line: number }, seed: number, bot: Bot, hp = 1, chunk = 1) {
  const c = bossCatch(BOSSES[0]), tune = bossReelTune(d, phase, eff, 0, raidTune(d, phase, eff).power);
  let r: Round = { ...strike({ ...idleRound(), phase: "bite", t: 0, biteMs: 9999, seed }, c, eff, 0), tune, deep: startDeep(seed, tune), perfect: false };
  const dt = 1 / 30, lag = Math.round(bot.lag / dt), seen: { ten: number; dive: boolean; lo: number; hi: number }[] = []; let rest = false, k = seed >>> 0, best = 0, end: BossReelEnd | null = bossReelEnd(r.deep!, hp, chunk);
  for (let g = 0; g < 9000 && !end; g++) {
    const de = r.deep!, b = reelBand(r); seen.push({ ten: de.tension, dive: de.diveLeft > 0 || de.warnLeft > 0, lo: b.lo, hi: b.hi });
    const o = seen[Math.max(0, seen.length - 1 - lag)]; if (o.ten > bot.rest) rest = true; else if (o.ten < 0.4) rest = false;
    k = (k * 1103515245 + 12345) >>> 0; const nz = 1 - bot.noise + 2 * bot.noise * (k / 2 ** 32), rps = o.dive ? 0 : rest ? 0.5 * o.lo * nz : ((o.lo + o.hi) / 2) * nz;
    r = stepRound(r, dt, { hold: true, lean: 0, catch: c, line: eff.line, spin: rps * Math.PI * 2 * dt, back: 0 });
    best = bossReelBest(best, r.deep!); end = r.phase === "lost" ? "down" : bossReelEnd(r.deep!, hp, chunk);
  }
  return { de: r.deep!, end, score: best, why: r.why };
}
const CAREFUL: Bot = { lag: 0.35, noise: 0.3, rest: 0.7 }, HASTY: Bot = { lag: 0.5, noise: 0.5, rest: 0.85 };
const mean = (d: number, eff: { power: number; line: number }, bot: Bot, n = 24) => { let s = 0; for (let i = 0; i < n; i++) s += run(d, (i % 3) as 0 | 1 | 2, eff, 11 + i * 7919, bot).score; return s / n; };

/* 예전 판(bossraid.test 의 봇 · 같은 장비)으로 잰 자리: 잘하는 손 0.93 ~ 1 · 대충 하는 손 0.67 ~ 0.79 · 서툰 손 0.49 ~ 0.53, 능력치를 안 찍으면 잘하는 손 0.92 ~ 0.96 · 대충 0.50 ~ 0.75.
 * 보상 단계(lib/bossmark)의 문턱은 0.5 · 0.68 · 0.86 · 0.93 이다 — 같은 손이 같은 단계 언저리에 머물러야 한다 */
test("점수의 범위 — 레벨에 맞는 장비면 잘하는 손 0.93 ~ 1, 서두르는 손 0.68 ~ 0.9(예전 판과 같은 자리) · 뒤 주인이 더 쉽지 않다", () => {
  let lastGood = 2;
  for (const b of BOSSES) {
    const eff = statsAt(b.level), good = mean(b.difficulty, eff, CAREFUL), hasty = mean(b.difficulty, eff, HASTY);
    assert.ok(good >= 0.93 && good <= 1, `${b.key} 잘하는 손 ${good.toFixed(2)}`);
    assert.ok(hasty >= 0.68 && hasty <= 0.9 && hasty < good, `${b.key} 서두르는 손 ${hasty.toFixed(2)}`);
    assert.ok(good <= lastGood + 0.03, `${b.key} 가 앞 주인보다 쉽다 ${good.toFixed(2)} > ${lastGood.toFixed(2)}`); lastGood = good;
  }
});
test("장비 — 능력치를 안 찍어도 잘하는 손이면 0.75 넘게 깎는다(예전 판처럼 장비는 거들 뿐) · 그래도 찍은 사람보다 높지 않다", () => {
  for (const b of BOSSES) {
    const bare = mean(b.difficulty, statsAt(b.level, false, false), CAREFUL), full = mean(b.difficulty, statsAt(b.level), CAREFUL);
    assert.ok(bare >= 0.75, `${b.key} 맨손 ${bare.toFixed(2)}`); assert.ok(bare <= full + 0.02, `${b.key} 맨손 ${bare.toFixed(2)} · 찍음 ${full.toFixed(2)}`);
  }
});
test("판의 끝 — 다 끌어오면 끝 · 남은 체력이 한 판 몫보다 적으면 그만큼만 끌어와도 토벌 · 시간 · 줄 끊김", () => {
  const eff = statsAt(12), b = BOSSES[3];
  assert.equal(bossReelGoal(1, 0.18), 1); assert.ok(Math.abs(bossReelGoal(0.09, 0.18) - 0.5) < 1e-9); assert.equal(bossReelGoal(0, 0.18), 0);
  // 남은 체력이 적다 — 절반만 끌어오면 토벌
  const kill = run(b.difficulty, 2, eff, 7, CAREFUL, 0.05, 0.18);
  assert.equal(kill.end, "kill"); assert.ok(kill.de.t < BOSS_REEL_S, "시간 안에"); assert.ok(kill.score < 0.6, `다 끌어오기 전에 ${kill.score.toFixed(2)}`);
  // 체력이 넉넉하다 — 한 판 몫을 다 끌어와도 토벌은 아니다
  const full = { depth: 0, status: "landed" as const, t: 21 };
  assert.equal(bossReelEnd(full, 0.9, 0.18), "time"); assert.equal(bossReelEnd(full, 0.18, 0.18), "kill");
  assert.equal(bossReelEnd({ depth: 0.6, status: "on", t: BOSS_REEL_S + 0.01 }, 1, 0.18), "time");
  assert.equal(bossReelEnd({ depth: 0.6, status: "on", t: 12 }, 1, 0.18), null);
  for (const s of ["snapped", "slack", "escaped"] as const) assert.equal(bossReelEnd({ depth: 0.6, status: s, t: 12 }, 1, 0.18), "down");
  assert.ok(Math.abs(bossReelHp({ depth: 0.5 }, 0.8, 0.2) - 0.7) < 1e-9, "끌어온 만큼 체력이 깎여 보인다");
  // 주인이 파고들어 다시 멀어져도 깎은 체력은 돌아오지 않는다 — 가장 가까이 끌어온 거리로 정산한다
  let near = bossReelBest(0, { depth: 0.6 }); near = bossReelBest(near, { depth: 0.75 }); assert.ok(Math.abs(near - 0.4) < 1e-9); assert.ok(Math.abs(bossReelAt(near, 12).depth - 0.6) < 1e-9); assert.equal(bossReelAt(near, 12).t, 12);
  // 아무것도 안 하면 바늘이 빠진다(3초) — 못 깎은 판
  const tune = bossReelTune(b.difficulty, 0, eff); let de = startDeep(3, tune); for (let i = 0; i < 300 && !bossReelEnd(de, 1, 0.18); i++) de = stepDeep(de, 1 / 30, 0, tune);
  assert.equal(bossReelEnd(de, 1, 0.18), "down"); assert.ok(bossReelPull(de) < 0.02);
});
test("정산에 건네는 결과 — 예전 판과 같은 식(raidScore · raidKillPace · raidInterrupted · raidLeft)이 그대로 읽는다", () => {
  const rt = raidTune(3, 1, { power: 20, line: 20 });
  const half = bossReelRaid({ depth: 0.5, t: BOSS_REEL_S }, rt, 77, "time");
  assert.ok(Math.abs(raidScore(half) - 0.5) < 1e-9); assert.equal(half.seed, 77); assert.equal(half.tune.dur, BOSS_REEL_S); assert.equal(raidInterrupted(half), false);
  assert.ok(Math.abs(raidLeft(0.8, 0.2, half) - 0.7) < 1e-9);
  // 토벌 판 — 끌어온 빠르기를 한 판 길이로 늘려 잰다. 너무 짧은 판은 평균에 안 넣는다
  const fast = bossReelRaid({ depth: 0.5, t: BOSS_REEL_S / 4 }, rt, 1, "kill"); assert.equal(raidKillPace(fast), 1); assert.equal(raidLeft(0.1, 0.2, fast), 0);
  const slow = bossReelRaid({ depth: 0.5, t: BOSS_REEL_S }, rt, 1, "kill"); assert.ok(Math.abs((raidKillPace(slow) ?? 0) - 0.5) < 1e-9);
  assert.equal(raidKillPace(bossReelRaid({ depth: 0.9, t: KILL_PACE_MIN - 1 }, rt, 1, "kill")), null);
  // 앱이 숨어 시작 직후 끝난 판 — 깎은 양은 남기지만 평균엔 안 넣는다
  assert.equal(raidInterrupted(bossReelRaid({ depth: 0.97, t: INTERRUPT_SEC - 2 }, rt, 1, "time", true)), true);
  assert.equal(raidInterrupted(bossReelRaid({ depth: 0.97, t: INTERRUPT_SEC - 2 }, rt, 1, "time")), false, "그만하기로 끝낸 판은 진짜 점수");
  assert.equal(raidInterrupted(bossReelRaid({ depth: 0.5, t: INTERRUPT_SEC + 5 }, rt, 1, "time", true)), false);
  assert.equal(raidScore(bossReelRaid({ depth: -0.2, t: 20 }, rt, 1, "time")), 1); assert.equal(raidScore(bossReelRaid({ depth: 1.2, t: 20 }, rt, 1, "down")), 0);
});
test("규칙은 화면 · 저장을 모른다 — 순수 모듈이고 물고기 릴의 규칙 파일은 고치지 않는다", () => {
  const src = readFileSync("src/lib/bossreel.ts", "utf8");
  assert.doesNotMatch(src, /from "react"|window\.|document\.|Date\.now|Math\.random/);
  assert.match(src, /import \{ boatTune \} from "\.\/voyageround\.ts"/);
});
test("바다 여행 — 옛 판을 덮어 띄우지 않고 릴로 겨룬다 · 정산은 useRaid 그대로 · 저장 전엔 건지지 않는다", () => {
  const game = readFileSync("src/components/VoyageGame.tsx", "utf8"), hook = readFileSync("src/components/voyage/useBossReel.ts", "utf8"), raid = readFileSync("src/components/voyage/useRaid.ts", "utf8"), css = readFileSync("src/styles/voyage.css", "utf8");
  assert.doesNotMatch(game, /<BossRaidGame|import\("@\/components\/BossRaidGame"\)/, "옛 판(화살표 막기 · 연타)은 바다 여행에서 띄우지 않는다");
  assert.match(game, /useBossReel\(\{ game, raid: R\.raid, gear: bossGear, onEnd: R\.end, onClose: R\.close,/);
  assert.match(game, /const masked = shop \|\| asking \|\| pond \|\| bossSheet \|\| !!fishList \|\| R\.opening \|\| BR\.landing/, "겨루는 동안은 바다가 돈다 — 토벌을 저장하는 동안만 멈춘다");
  assert.doesNotMatch(game, /\|\| !!R\.raid/);
  assert.match(game, /if \(r\.phase === "landed" && bossLive\.current\) return;/, "다 끌어와도 저장되기 전엔 왕관 물고기를 건네지 않는다");
  assert.match(game, /bossGear\.current = \{ eff, reel: reelOf\(st\) \}; R\.open\(b, eff\);/);
  assert.match(game, /if \(BR\.fighting\) \{ void ask\(\{ message: "지금 닫으면 주인과의 겨루기가 끝나요"/);
  assert.match(game, /phase === "fight" && BR\.hud && <div className="voy-boss" role="status"/);
  // 화면 쪽 — 물고기 릴의 규칙(strike)으로 걸고 릴 조율만 주인 것으로. 끝나는 순간 저장(onEnd)하고 닫는다(onClose)
  assert.match(hook, /g\.setRound\(\{ \.\.\.hooked, tune, deep, perfect: false \}\)/);
  assert.match(hook, /bossReelTune\(b\.difficulty, bossPhase\(raid\.hp\), e\.eff, e\.reel, raid\.tune\.power\)/);
  assert.match(hook, /d = bossReelAt\(bossReelBest\(cur\.best, now\), now\.t\)/, "깎은 체력은 돌아오지 않는다");
  assert.match(hook, /if \(end === "kill"\) \{ cb\.current\.leave\(null\); h\.setRound\(idleRound\(\)\); setLanding\(true\); \}/);
  assert.match(hook, /if \(!d \|\| \(r\.phase !== "fight" && r\.phase !== "landed" && r\.phase !== "lost"\)\) \{ finish\("time", false, true\); return; \}/, "판이 다른 길로 끝나도 영영 기다리지 않는다");
  assert.match(game, /const duelNear = useCallback\(\(t: string\) => \{ if \(bossLive\.current\) return false;/, "겨루는 중엔 대결 신청 · 받기를 막는다"); assert.match(game, /if \(yes && bossLive\.current\) \{ say\("주인과 겨루는 중엔 대결을 받을 수 없어요"\); D\.answer\(false\); return; \}/); assert.match(game, /!sheet && !covered && !R\.raid \? nearDuel\.pick : null/);
  assert.match(hook, /document\.addEventListener\("visibilitychange", vis\); window\.addEventListener\("pagehide", away\)/, "앱이 숨으면 그 자리에서 끝낸다");
  assert.ok(hook.indexOf("cb.current.onEnd(bossReelRaid(d, raid.tune, raid.seed, end, away))") < hook.indexOf("cb.current.onClose();"), "저장을 먼저 건다");
  assert.match(raid, /export type RaidDone = Pick<Raid, "dealt" \| "tune" \| "t" \| "end"> & \{ away\?: boolean \}/);
  assert.match(css, /\.voy-boss \{ position: absolute; z-index: 4; left: 12px; right: 132px;/); assert.match(css, /\.voy-shell:has\(> \.voy-boss\) > \.voy-dest\.is-here \{ opacity: 0;/);
  assert.match(readFileSync("src/components/voyage/ReelDial.tsx", "utf8"), /shell\?\.querySelector\("\.voy-boss"\)/, "화면 올림의 위 한계는 체력 줄 아랫선");
  // 좁은 폰 · 긴 이름(2026-12-22) — 이름이 줄어들고(말줄임), 가로 360 미만에선 왕관을 뺀다. 막대 · 숫자가 줄 밖으로 밀리지 않게
  assert.match(game, /<strong><CrownIcon size=\{16\} \/><span>\{BR\.hud\.name\}<\/span><\/strong>/); assert.match(css, /\.voy-boss strong \{ display: inline-flex; align-items: center; gap: 4px; flex: 0 1 auto; min-width: 0; max-width: 46%;/); assert.match(css, /\.voy-boss strong span \{ min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; \}/);
  assert.match(css, /@media \(max-width: 359px\) \{ \.voy-boss \{ gap: 6px; padding: 5px 9px; \} \.voy-boss strong \{ max-width: 34%; \} \.voy-boss strong svg \{ display: none; \}/);
  assert.match(readFileSync("src/components/voyage/useRaid.ts", "utf8"), / · 겨루기 \$\{raidTierOfMult\(mult\)\.name\} ×\$\{mult\}/, "보상 줄도 겨루기라 부른다");
  // 옛 낚시 화면은 그대로 옛 판
  assert.match(readFileSync("src/components/FishingPanels.tsx", "utf8"), /\{reel \? "주인과 겨루기 시작" : "주인 레이드 시작"\}/);
});

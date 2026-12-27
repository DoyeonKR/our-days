/* 바다에서 할 거리(2026-12-27) — 규칙 시험. 화면 · 3D 는 seaplayui.test 가 소스로 본다 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createIsland, type IslandState } from "./island.ts";
import { HOME_KEY, PLACES, groundAt, noteTrip, voyageOf } from "./voyage.ts";
import { withFishPlus } from "./fishplus.ts";
import { seasonOf, missionsFor, MISSION_POOL, SEASON_QUOTA, SEA_MISSIONS_FROM } from "./season.ts";
import { gameHourOf } from "./fishingworld.ts";
import {
  BADGES, DECOS, DECO_TOTAL, EVENT_COINS, EVENT_KINDS, EVENT_MS, EVENT_NEAR, EVENT_SLOTS, LIGHT_COINS, RELICS, SEA_DAILY_MAX, SEA_ONCE_TOTAL, SIDE_COINS, TRIAL_COINS, TRIAL_COURSES, TRIAL_GATES, TRIAL_MIN_MS, WINCH_LIMIT_S, WRECKS_A_DAY, WRECK_COINS, WRECK_N,
  badgeRows, badgesReady, buyDeco, claimBadge, decoFor, decoFromTag, decoTag, eventPos, eventSeen, eventsOf, finishTrial, fmtMs, journalOf, lightSpot, lightUp, nextSeaEvent, noteSeaTrip, relicFor, salvage, seaEventAt, seaLogOf, sideBonus, stampEvent, startWinch, stepWinch, swellAt, trialCourseOf, trialGates, wearDeco, winchGrade, wrecksOf, wrecksTaken,
} from "./sealog.ts";

const DAY = "2026-12-27", NEXT = "2026-12-28";
const base = (coins = 1000): IslandState => ({ ...createIsland("바다", null, Date.parse(`${DAY}T03:00:00Z`)), coins });
const found = (st: IslandState, keys: string[]) => withFishPlus(st, { voyage: { ...voyageOf(st), found: keys } });
const ok = <T extends { ok: boolean }>(r: T) => { assert.ok(r.ok, JSON.stringify(r)); return r as Extract<T, { ok: true }>; };

test("난파선 — 날마다 여섯 척이 깊은 물 · 섬에서 떨어진 곳에 서로 멀리 놓이고, 같은 날엔 누구에게나 같다", () => {
  for (const d of [DAY, NEXT, "2027-02-11", "2027-07-30"]) {
    const w = wrecksOf(d); assert.equal(w.length, WRECK_N, d); assert.deepEqual(w, wrecksOf(d));
    for (const x of w) { assert.ok(groundAt(x.x, x.z) < -13); for (const p of PLACES) assert.ok(Math.hypot(p.x - x.x, p.z - x.z) > p.r + 70); assert.ok([0, 1, 2].includes(x.tier)); }
    for (const a of w) for (const b of w) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 300);
    assert.deepEqual(w.map((x) => x.id), [0, 1, 2, 3, 4, 5]);
  }
  assert.notDeepEqual(wrecksOf(DAY).map((w) => Math.round(w.x)), wrecksOf(NEXT).map((w) => Math.round(w.x)), "다음 날엔 자리가 바뀐다");
});

test("인양 — 하루 네 척 · 같은 난파선은 한 번 · 하트는 솜씨대로 · 다음 날 다시 열리고 날짜를 되돌리면 안 열린다", () => {
  let st = base(0); const a = ok(salvage(st, 0, 2, DAY)); assert.equal(a.coins, WRECK_COINS[2]); assert.equal(a.state.coins, WRECK_COINS[2]); assert.ok(a.fresh); st = a.state;
  assert.equal(salvage(st, 0, 2, DAY).ok, false, "같은 난파선");
  assert.equal(salvage(st, 9, 2, DAY).ok, false, "없는 번호");
  st = ok(salvage(st, 1, 0, DAY)).state; st = ok(salvage(st, 2, 1, DAY)).state; st = ok(salvage(st, 3, 7, DAY)).state;
  assert.equal(st.coins, WRECK_COINS[2] + WRECK_COINS[0] + WRECK_COINS[1] + WRECK_COINS[2], "솜씨는 0 ~ 2 로 자른다");
  assert.equal(salvage(st, 4, 2, DAY).ok, false, "다섯 번째"); assert.equal(wrecksTaken(seaLogOf(st), DAY).length, WRECKS_A_DAY); assert.equal(seaLogOf(st).salv, 4);
  const n = ok(salvage(st, 0, 1, NEXT)); assert.equal(wrecksTaken(seaLogOf(n.state), NEXT).length, 1);
  assert.equal(salvage(n.state, 1, 1, DAY).ok, false, "어제로 되돌린 날짜"); assert.equal(seaLogOf(n.state).day, NEXT);
  assert.equal(seasonOf(n.state, "2026-12").n.salvage, 5, "시즌 미션이 센다");
});

test("유물 — 그 등급에서 아직 없는 것부터 나온다. 열두 가지 · 등급 셋", () => {
  assert.equal(RELICS.length, 12); assert.equal(new Set(RELICS.map((r) => r.key)).size, 12); assert.deepEqual([0, 1, 2].map((t) => RELICS.filter((r) => r.tier === t).length), [6, 4, 2]);
  const w = { id: 3, x: 0, z: 0, depth: 26, tier: 1 }, own: string[] = [];
  for (let i = 0; i < 4; i++) { const r = relicFor(DAY, w, own); assert.equal(r.tier, 1); assert.ok(!own.includes(r.key)); own.push(r.key); }
  assert.equal(relicFor(DAY, w, own).tier, 1, "다 모은 뒤에도 그 등급에서");
  let st = base(); for (const d of ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"]) for (const x of wrecksOf(d).slice(0, WRECKS_A_DAY)) st = ok(salvage(st, x.id, 1, d)).state;
  const l = seaLogOf(st); assert.equal(l.salv, 20); assert.ok(l.relics.length >= 6, `겹치지 않게 모인다 ${l.relics.length}`); assert.equal(journalOf(st).relics, l.relics.length);
});

test("줄 감기 — 너울을 피해 당기면 완벽, 누르고만 있으면 미끄러지며 겨우, 안 당기면 놓친다. 화면이 숨어도 한 번에 0.1초만 흐른다", () => {
  const play = (rule: (tension: number, swell: number) => boolean, seed: number) => { let w = startWinch(); while (!w.done && !w.lost) w = stepWinch(w, rule(w.tension, swellAt(seed, w.t)), 1 / 60, seed); return w; };
  for (const seed of [0, 1, 2, 3, 4, 5]) {
    const good = play((t, s) => s < 0.25 || t < 0.35, seed); assert.ok(good.done); assert.equal(good.slips, 0); assert.equal(winchGrade(good), 2, `seed ${seed} t ${good.t}`);
    const hold = play(() => true, seed); assert.ok(hold.done, "누르고만 있어도 건진다"); assert.ok(hold.slips >= 5); assert.equal(winchGrade(hold), 0); assert.ok(hold.t > good.t + 4);
    const none = play(() => false, seed); assert.ok(none.lost); assert.ok(none.t >= WINCH_LIMIT_S); assert.equal(none.depth, 1);
    for (let t = 0; t < 20; t += 0.05) { const s = swellAt(seed, t); assert.ok(s >= 0 && s <= 1); }
  }
  const w = stepWinch(startWinch(), true, 30, 0); assert.ok(Math.abs(w.t - 0.1) < 1e-9, "긴 멈춤은 0.1초로"); assert.equal(stepWinch({ ...w, done: true }, true, 1, 0).t, w.t, "끝난 판은 안 움직인다");
  assert.equal(winchGrade({ ...startWinch(), slips: 2, t: 29 }), 1); assert.equal(winchGrade({ ...startWinch(), slips: 0, t: 31 }), 0);
});

test("깜짝 이벤트 — 하루 여섯 번 20분씩, 날짜로 정해진 자리. 별똥별은 20분 내내 밤일 때만. 지금 · 다음을 시각으로 찾는다", () => {
  const kinds = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const d = new Date(Date.parse(`${DAY}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10), ev = eventsOf(d); assert.equal(ev.length, EVENT_SLOTS.length); assert.deepEqual(ev, eventsOf(d));
    for (const [k, e] of ev.entries()) {
      assert.equal(e.id, `${d}#${k}`); assert.equal(e.end - e.start, EVENT_MS); assert.equal(new Date(e.start + 9 * 3_600_000).toISOString().slice(0, 10), d, "KST 그 날"); kinds.add(e.kind);
      if (e.kind === "stars") for (const t of [e.start, e.start + EVENT_MS / 2, e.end]) { const h = gameHourOf(t); assert.ok(h >= 20 || h < 5, `밤 ${h}`); }
      else { assert.ok(groundAt(e.x, e.z) < -12); for (const p of PLACES) assert.ok(Math.hypot(p.x - e.x, p.z - e.z) > p.r + 190, "도는 길(반지름 150)이 섬에 안 닿는다"); }
    }
    for (let k = 1; k < ev.length; k++) assert.ok(ev[k].start >= ev[k - 1].end, "겹치지 않는다");
  }
  assert.deepEqual([...kinds].sort(), [...EVENT_KINDS].sort(), "두 달 안에 세 종류가 다 나온다");
  const e = eventsOf(DAY)[2]; assert.equal(seaEventAt(e.start - 1), null); assert.equal(seaEventAt(e.start)?.id, e.id); assert.equal(seaEventAt(e.end - 1)?.id, e.id); assert.equal(seaEventAt(e.end), null);
  assert.equal(nextSeaEvent(e.start - 1).id, e.id); assert.equal(nextSeaEvent(e.start).id, eventsOf(DAY)[3].id, "열린 것은 빼고"); assert.equal(nextSeaEvent(eventsOf(DAY)[5].start).id, `${NEXT}#0`, "오늘 것이 끝나면 내일 첫 번째");
  const ship = eventsOf(DAY).find((x) => x.kind !== "stars")!, p0 = eventPos(ship, ship.start), p1 = eventPos(ship, ship.start + 10_000);
  assert.deepEqual(p0, eventPos(ship, ship.start), "자리는 시각의 함수"); const sp = Math.hypot(p1.x - p0.x, p1.z - p0.z) / 10; assert.ok(sp > 2 && sp < 7, `초속 ${sp}`);
  assert.ok(eventSeen(ship, ship.start + 5000, eventPos(ship, ship.start + 5000))); assert.equal(eventSeen(ship, ship.start + 5000, { x: p0.x + EVENT_NEAR + 60, z: p0.z + EVENT_NEAR + 60 }), false); assert.equal(eventSeen(ship, ship.end, p0), false, "끝난 뒤");
});

test("이벤트 도장 — 이벤트 하나에 한 번, 하트는 하루 한 번, 종류마다 도장", () => {
  const [a, b] = eventsOf(DAY).filter((e) => e.kind !== "stars"); let st = base(0);
  const r = ok(stampEvent(st, a, DAY)); assert.equal(r.coins, EVENT_COINS); assert.ok(r.first); st = r.state; assert.equal(stampEvent(st, a, DAY).ok, false, "같은 이벤트");
  const r2 = ok(stampEvent(st, b, DAY)); assert.equal(r2.coins, 0, "하트는 하루 한 번"); st = r2.state; assert.equal(st.coins, EVENT_COINS);
  const n = eventsOf(NEXT)[0], r3 = ok(stampEvent(st, n, NEXT)); assert.equal(r3.coins, EVENT_COINS, "다음 날"); assert.equal(r3.first, !seaLogOf(st).stamps.includes(n.kind));
  assert.ok(seaLogOf(r3.state).seen.length <= 12); assert.equal(ok(stampEvent(r3.state, eventsOf(DAY)[5], DAY)).coins, 0, "날짜를 되돌려도 하트는 없다");
});

test("등대 — 찾은 곳에서 한 번씩 켠다. 자리는 물 밖 땅", () => {
  for (const p of PLACES) { const s = lightSpot(p); assert.ok(s.y > 1, `${p.key} ${s.y}`); assert.ok(Math.hypot(s.x - p.x, s.z - p.z) <= p.r * 1.15 + 0.01); assert.deepEqual(s, lightSpot(p)); }
  let st = base(0); assert.equal(lightUp(st, "reef").ok, false, "못 찾은 곳"); assert.equal(lightUp(st, "nowhere").ok, false);
  st = ok(lightUp(st, HOME_KEY)).state; assert.equal(st.coins, LIGHT_COINS); assert.equal(lightUp(st, HOME_KEY).ok, false, "두 번");
  st = found(st, ["reef"]); st = ok(lightUp(st, "reef")).state; assert.deepEqual(seaLogOf(st).lit, [HOME_KEY, "reef"]); assert.equal(journalOf(st).lit, 2);
});

test("기록 코스 — 요일마다 하나, 문 열 개가 깊은 물에. 최고 기록만 고치고 그날 첫 완주에 하트", () => {
  assert.deepEqual(Array.from({ length: 7 }, (_, i) => trialCourseOf(new Date(Date.parse(`${DAY}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10))).sort(), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(trialCourseOf(DAY), trialCourseOf("2027-01-03"), "한 주 뒤 같은 코스");
  for (let c = 0; c < TRIAL_COURSES; c++) {
    const g = trialGates(c); assert.equal(g.length, TRIAL_GATES); assert.deepEqual(g, trialGates(c)); let len = 0;
    for (const [i, p] of g.entries()) { assert.ok(groundAt(p.x, p.z) < -7, `코스 ${c} 문 ${i}`); for (const q of PLACES) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > q.r + 45); if (i) { const d = Math.hypot(p.x - g[i - 1].x, p.z - g[i - 1].z); assert.ok(d > 30, `문 사이 ${d}`); len += d; } }
    assert.ok(len > 900 && len < 2400, `코스 ${c} 길이 ${len}`);
  }
  const c = trialCourseOf(DAY); let st = base(0); assert.equal(finishTrial(st, c, TRIAL_MIN_MS - 1, DAY).ok, false, "너무 빠른 기록"); assert.equal(finishTrial(st, 9, 60_000, DAY).ok, false);
  const a = ok(finishTrial(st, c, 80_000, DAY)); assert.ok(a.best); assert.equal(a.coins, TRIAL_COINS); st = a.state;
  const b = ok(finishTrial(st, c, 90_000, DAY)); assert.equal(b.best, false); assert.equal(b.coins, 0); assert.equal(seaLogOf(b.state).best[`c${c}`], 80_000);
  const d = ok(finishTrial(st, c, 70_000, DAY)); assert.ok(d.best); assert.equal(d.was, 80_000); assert.equal(seaLogOf(d.state).best[`c${c}`], 70_000);
  assert.equal(ok(finishTrial(st, (c + 1) % 7, 70_000, DAY)).coins, 0, "오늘의 코스가 아니면 기록만"); assert.equal(ok(finishTrial(st, trialCourseOf(NEXT), 70_000, NEXT)).coins, TRIAL_COINS);
  assert.equal(fmtMs(83_450), "1:23.5"); assert.equal(fmtMs(9_040), "0:09.0");
});

test("나란히 달리기 — 하루 한 번", () => {
  let st = base(0); st = ok(sideBonus(st, DAY)).state; assert.equal(st.coins, SIDE_COINS); assert.equal(sideBonus(st, DAY).ok, false); assert.equal(ok(sideBonus(st, NEXT)).coins, SIDE_COINS); assert.equal(sideBonus(ok(sideBonus(st, NEXT)).state, DAY).ok, false);
});

test("하트 — 날마다 받는 것의 끝과 한 번뿐인 것의 합. 꾸미기는 쓰는 곳", () => {
  assert.equal(SEA_DAILY_MAX, WRECKS_A_DAY * WRECK_COINS[2] + EVENT_COINS + TRIAL_COINS + SIDE_COINS); assert.equal(SEA_DAILY_MAX, 410);
  assert.equal(SEA_ONCE_TOTAL, BADGES.reduce((n, b) => n + b.coins, 0) + PLACES.length * LIGHT_COINS); assert.ok(SEA_ONCE_TOTAL <= 12_000, String(SEA_ONCE_TOTAL));
  assert.equal(DECO_TOTAL, DECOS.reduce((n, d) => n + d.price, 0)); assert.ok(DECO_TOTAL >= 500_000);
  // 하루를 끝까지 다 받아도 SEA_DAILY_MAX 를 넘지 않는다
  let st = base(0); for (const w of wrecksOf(DAY)) { const r = salvage(st, w.id, 2, DAY); if (r.ok) st = r.state; } for (const e of eventsOf(DAY)) { const r = stampEvent(st, e, DAY); if (r.ok) st = r.state; }
  for (let i = 0; i < 3; i++) { const r = finishTrial(st, trialCourseOf(DAY), 60_000, DAY); if (r.ok) st = r.state; const q = sideBonus(st, DAY); if (q.ok) st = q.state; }
  assert.equal(st.coins, SEA_DAILY_MAX);
});

test("배 꾸미기 — 사람마다 사고 단다. 하트는 섬의 것. 두 번 사지 않고, 상대 것은 못 단다", () => {
  assert.equal(new Set(DECOS.map((d) => d.id)).size, DECOS.length); for (const slot of ["flag", "wake"] as const) { const p = DECOS.filter((d) => d.slot === slot).map((d) => d.price); assert.deepEqual(p, [...p].sort((a, b) => a - b), "값은 사다리"); }
  let st = base(10_000); assert.equal(buyDeco(st, "a", "flag_skull").ok, false, "하트가 모자라요"); assert.equal(buyDeco(st, "a", "nope").ok, false);
  const r = ok(buyDeco(st, "a", "flag_stripe")); assert.equal(r.coins, -5000); st = r.state; assert.equal(st.coins, 5000); assert.deepEqual(decoFor(st, "a"), { own: ["flag_stripe"], flag: "flag_stripe" });
  assert.equal(ok(buyDeco(st, "a", "flag_stripe")).state.coins, 5000, "다시 불러도 두 번 사지 않는다");
  assert.deepEqual(decoFor(st, "b"), { own: [] }, "상대 칸은 비어 있다"); assert.equal(wearDeco(st, "b", "flag", "flag_stripe").ok, false);
  st = ok(buyDeco(st, "b", "flag_white")).state; assert.deepEqual(decoFor(st, "a").own, ["flag_stripe"]); assert.deepEqual(decoFor(st, "b").own, ["flag_white"]);
  st = ok(wearDeco(st, "a", "flag", null)).state; assert.equal(decoFor(st, "a").flag, undefined); assert.equal(wearDeco(st, "a", "wake", "flag_stripe").ok, false, "자리가 다르다");
  st = ok(wearDeco(st, "a", "flag", "flag_stripe")).state; assert.equal(decoTag(decoFor(st, "a")), "flag_stripe,"); assert.deepEqual(decoFromTag("flag_stripe,wake_gold"), { flag: "flag_stripe", wake: "wake_gold" });
  assert.deepEqual(decoFromTag("wake_gold,flag_stripe"), {}, "자리가 바뀐 값은 버린다"); assert.deepEqual(decoFromTag(7), {}); assert.deepEqual(decoFromTag("x".repeat(99)), {});
});

test("일지 · 훈장 — 채운 것만 한 번 받는다", () => {
  assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
  let st = base(0); assert.equal(badgesReady(st), 0); assert.equal(claimBadge(st, "km_10").ok, false);
  st = noteSeaTrip(st, { at: "", found: [], crates: [], dist: 10_400, combo: 9, rings: 120 }, DAY, "a", Date.parse(`${DAY}T03:00:00Z`)).state;
  const j = journalOf(st); assert.equal(j.km, 10.4); assert.equal(j.combo, 9); assert.equal(j.rings, 120);
  assert.deepEqual(badgeRows(st).filter((r) => r.done).map((r) => r.badge.id).sort(), ["combo_8", "km_10", "rings_100"]); assert.equal(badgesReady(st), 3);
  const r = ok(claimBadge(st, "km_10")); assert.equal(r.coins, 100); st = r.state; assert.equal(claimBadge(st, "km_10").ok, false, "두 번"); assert.equal(badgesReady(st), 2); assert.equal(claimBadge(st, "zzz").ok, false);
});

test("항해 적기 — noteTrip 그대로에 고리 · km 를 일지와 시즌에 더한다(km 는 천 단위를 넘긴 만큼만)", () => {
  const at = Date.parse(`${DAY}T03:00:00Z`), trip = { at: "", found: [], crates: [0, 1], dist: 700, combo: 3 };
  let st = base(0); const a = noteSeaTrip(st, { ...trip, rings: 5 }, DAY, "a", at), plain = noteTrip(st, trip, DAY, "a");
  assert.equal(a.coins, plain.coins); assert.deepEqual(voyageOf(a.state), voyageOf(plain.state), "항해 칸은 noteTrip 과 같다"); st = a.state;
  assert.equal(seasonOf(st, "2026-12").n.sail, undefined, "아직 1km 가 안 됐다"); assert.equal(seasonOf(st, "2026-12").n.rings, 5);
  st = noteSeaTrip(st, { ...trip, crates: [], dist: 2400, rings: 9999 }, DAY, "a", at).state; assert.equal(seasonOf(st, "2026-12").n.sail, 3, "0.7 → 3.1km"); assert.equal(seaLogOf(st).rings, 405, "한 번에 400 개까지");
  const same = noteSeaTrip(st, { ...trip, crates: [], dist: 0, combo: 0 }, DAY, "a", at).state; assert.deepEqual(same.seaLog, st.seaLog);
});

test("저장 — 모르는 칸은 남기고, 틀린 모양은 버린다", () => {
  const st = { ...base(), seaLog: { future: { x: 1 }, day: "bad", wrecks: [1, 1, "x", 99], relics: ["anchor", "nope", "anchor"], lit: ["reef", "zzz"], badges: ["km_10", "x"], best: { c1: 50_000, c9: 1, c2: 3 }, salv: -4, deco: { a: { own: ["flag_white", "zzz"], flag: "wake_gold", wake: "flag_white" } } } } as IslandState;
  const l = seaLogOf(st); assert.equal(l.day, ""); assert.deepEqual(l.wrecks, [1]); assert.deepEqual(l.relics, ["anchor"]); assert.deepEqual(l.lit, ["reef"]); assert.deepEqual(l.badges, ["km_10"]); assert.deepEqual(l.best, { c1: 50_000 }); assert.equal(l.salv, 0); assert.deepEqual(l.deco.a, { own: ["flag_white"] });
  const next = ok(lightUp(st, HOME_KEY)).state; assert.deepEqual((next.seaLog as { future: unknown }).future, { x: 1 }, "다음 버전의 칸을 지우지 않는다");
  assert.deepEqual(seaLogOf({} as IslandState), { day: "", wrecks: [], evPaid: false, sidePaid: false, trialPaid: false, salv: 0, rings: 0, relics: [], stamps: [], seen: [], lit: [], badges: [], best: {}, deco: {} });
});

test("시즌 — 바다 미션 셋은 2027-01 부터 뽑힌다. 넣은 달(2026-12)의 열두 미션은 그대로다", () => {
  const sea = MISSION_POOL.filter((m) => m.id.startsWith("sea_")); assert.equal(sea.length, 3); for (const m of sea) { assert.equal(m.game, "fish"); assert.equal(m.from, SEA_MISSIONS_FROM); }
  for (const m of ["2026-11", "2026-12"]) assert.deepEqual(missionsFor(m).filter((x) => x.game === "fish").map((x) => x.id), ["fish_kinds", "fish_landed", "fish_boss", "fish_kick"], m);
  assert.deepEqual(missionsFor("2026-12").map((x) => x.id), ["fish_kinds", "fish_landed", "fish_boss", "fish_kick", "aqua_hatch", "aqua_guest", "aqua_feed", "merge_score", "merge_top", "merge_games", "island_harvest", "island_evolve"]);
  const seen = new Set<string>(); for (let i = 0; i < 12; i++) { const m = `2027-${String(i + 1).padStart(2, "0")}`, f = missionsFor(m).filter((x) => x.game === "fish"); assert.equal(f.length, SEASON_QUOTA.fish); assert.equal(missionsFor(m).length, 12); for (const x of f) seen.add(x.id); }
  for (const m of sea) assert.ok(seen.has(m.id), `${m.id} 가 2027년 안에 한 번은 나온다`);
});

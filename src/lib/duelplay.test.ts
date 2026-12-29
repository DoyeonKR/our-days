/* 대결 놀이 둘(뛰는 물고기 뜰채 · 문어 던지기) — 두 폰이 같은 것을 보고 같은 점수를 내는지, 옛 앱과는 예전 대결 그대로인지. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { AGREE_BY_S, BLOCK_FROM_S, BLOCK_TO_S, INK_S, inkLeft, LEAP_S, LEAPERS, leapAt, leapersOf, nearLeap, offDeck, OCTO_MAX, OCTO_START, Play, readPlay, SHOAL_N, SHOALS, shoalAt, TOSS_FAIR_S, TOSS_S, tossAt, WARN_S, type PlayMsg, ANTIC_S, anticOf } from "./duelplay.ts";
import { catchArt, SPOTS } from "./fishing.ts";
import { Duel, DUEL_S, FINAL_S, readDuel, type DuelState } from "./seaduel.ts";
import { duelFishKnown } from "./seaphrases.ts";

const IDS = Array.from({ length: 60 }, (_, i) => `duel${String(i).padStart(6, "0")}`);
const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("뛰는 물고기 — 같은 id · 낚시터면 두 폰이 똑같이 짓고, 떼는 셋 · 한 떼에 셋 · 겨루기 안에서 다 끝난다", () => {
  for (const id of IDS) {
    const a = leapersOf(id, "harbor"); assert.deepEqual(a, leapersOf(id, "harbor")); assert.equal(a.length, SHOALS.length * SHOAL_N);
    a.forEach((l, i) => { assert.equal(l.j, i); assert.ok(l.cm > 0 && l.top > l.low && l.top <= 0.72 && l.low >= 0.3, "점수판(위) · 다이얼(아래)에 안 가린다"); });
    const shoals = SHOALS.map((_, s) => a.filter((l) => l.shoal === s)); shoals.forEach((g, s) => { assert.equal(g.length, SHOAL_N); assert.ok(g[0].at >= SHOALS[s][0] && g[0].at <= SHOALS[s][1]); });
    assert.equal(a.filter((l) => l.gold).length, 1); assert.ok(a.at(-1)!.gold && a.at(-1)!.species, "금빛은 맨 마지막 한 마리 — 다 큰 것");
    // 막판 숫자(5 · 4 · 3 …)와 안 겹치고, 막판 띠(15초 전, 1.8초 동안)가 끝난 뒤에 뛴다
    const last = shoals.at(-1)!; assert.ok(last[0].at >= DUEL_S - FINAL_S + 1.8, "막판 띠 뒤"); assert.ok(last.at(-1)!.at + LEAP_S < DUEL_S - 5, "마지막 다섯을 세기 전");
    assert.ok(a[0].at - WARN_S > AGREE_BY_S, "켜는 때가 첫 알림보다 먼저다");
  }
  assert.notDeepEqual(leapersOf(IDS[0], "harbor").map((l) => l.at), leapersOf(IDS[1], "harbor").map((l) => l.at), "대결마다 다르다");
});

test("뛰는 물고기의 종 — 낚시터마다 있고, 상대 앱이 아는 계열 · 종이고, 모델 파일이 있다", () => {
  for (const s of SPOTS) assert.ok(LEAPERS[s.key], `${s.key} 에 뛰는 물고기가 없다`);
  for (const [spot, k] of Object.entries(LEAPERS)) {
    assert.ok(duelFishKnown(k.family, k.species) && duelFishKnown(k.family), `${spot}: ${k.family} · ${k.species}`); assert.ok(k.gold > k.small * 2 && k.gold < k.small * 4);
    for (const l of leapersOf("aaaaaaaaaa", spot).filter((x) => x.j === 0 || x.gold)) { const key = catchArt({ family: l.family, stage: l.species ? 2 : 1, species: l.species }); assert.ok(existsSync(fileURLToPath(new URL(`../../public/aqua/models/fish/${key}.glb`, import.meta.url))), `${spot}: ${key}.glb`); }
  }
});

test("뛰는 길 — 물에서 나와 반쪽을 가로질러 들어간다. 손가락으로 누른 자리에 걸린다", () => {
  const [l] = leapersOf(IDS[3], "ocean"); assert.equal(leapAt(l, l.at - 0.01), null); assert.equal(leapAt(l, l.at + LEAP_S + 0.01), null);
  const a = leapAt(l, l.at)!, m = leapAt(l, l.at + LEAP_S / 2)!, z = leapAt(l, l.at + LEAP_S)!; assert.ok(Math.abs(a.x + z.x - 1) < 1e-9 && Math.abs(m.x - 0.5) < 1e-9); assert.ok(Math.abs(m.v - l.top) < 1e-9 && a.v < m.v && z.v < m.v);
  const w = 195, h = 844, T = l.at + LEAP_S / 2, none = new Map<number, number>();
  assert.equal(nearLeap([l], none, T, w / 2, (1 - l.top) * h, w, h), l); assert.equal(nearLeap([l], none, T, w / 2 + 60, (1 - l.top) * h + 20, w, h), l, "조금 빗나가도 걸린다");
  assert.equal(nearLeap([l], none, T, w / 2, (1 - l.top) * h + 160, w, h), null); assert.equal(nearLeap([l], new Map([[l.j, T]]), T, w / 2, (1 - l.top) * h, w, h), null, "이미 건진 것은 안 걸린다");
  // 320px 폰의 반쪽에서도 손가락 하나는 된다
  assert.equal(nearLeap([l], none, T, 80 + 50, (1 - l.top) * 568, 160, 568), l);
});

test("떼 알림 — 2초 전에 '곧', 뛰는 동안 '지금', 그 밖엔 없다", () => {
  const list = leapersOf(IDS[5], "reef"); assert.equal(shoalAt(list, 5), null);
  assert.equal(shoalAt(list, list[0].at - 1)?.k, "soon"); assert.equal(shoalAt(list, list[0].at + 0.1)?.k, "on"); assert.equal(shoalAt(list, list[2].at + LEAP_S - 0.05)?.k, "on"); assert.equal(shoalAt(list, list[2].at + LEAP_S + 0.05), null);
  assert.equal(shoalAt(list, list[6].at)?.last, true); assert.equal(shoalAt(list, list[3].at)?.last, false);
});

test("문어 길 — 나눔선에서 두 반쪽이 이어지고, 맞기 직전엔 화면 앞까지 온다", () => {
  const a = tossAt(0, "from")!, z = tossAt(TOSS_S, "to")!; assert.ok(a.x > 0.4 && a.x < 0.6 && a.d > 3); assert.equal(tossAt(0, "to"), null, "던질 땐 던진 쪽에만"); assert.equal(tossAt(TOSS_S, "from"), null); assert.ok(z.d < 1 && z.x > 0.4 && z.x < 0.6); assert.equal(tossAt(TOSS_S + 0.01, "to"), null);
  let was: { x: number; v: number; d: number } | null = null;
  for (let t = 0; t <= TOSS_S; t += 0.02) { const p = tossAt(t, "from"), q = tossAt(t, "to"); assert.ok(p || q, "어느 반쪽에서든 보인다"); if (p && q) assert.ok(Math.abs(p.x + q.x - 2) < 1e-9 && p.v === q.v && p.d === q.d, "나눔선에서 이어진다"); const g = p ?? { ...q!, x: 2 - q!.x }; if (was) assert.ok(Math.abs(g.x - was.x) < 0.03 && Math.abs(g.v - was.v) < 0.03 && Math.abs(g.d - was.d) < 0.1, "튀지 않는다"); was = g; }
  assert.ok(BLOCK_FROM_S > 0.4 && BLOCK_TO_S < TOSS_S && TOSS_S - BLOCK_TO_S >= 0.15, "막은 소식이 닿기 전에 상대 화면에서 맞지 않게 틈을 둔다"); assert.ok(BLOCK_TO_S - BLOCK_FROM_S >= 0.7, "막을 틈이 너무 짧지 않다");
});

test("문어 — 처음 하나 · 낚으면 하나 · 많아야 둘, 시작 직후와 끝날 때는 못 던진다", () => {
  const said: PlayMsg[] = [], p = new Play((m) => said.push(m)); assert.equal(p.toss(10), false, "꺼져 있으면 안 나간다"); p.start("aaaaaaaaaa", "reef");
  assert.equal(p.octo, OCTO_START); assert.equal(p.toss(1), false); assert.equal(p.toss(10), true); assert.equal(p.octo, OCTO_START - 1); assert.deepEqual(said, [{ k: "i", n: 1, e: 10000 }]); assert.equal(p.toss(20), false, "없으면 못 던진다");
  p.gain(); p.gain(); p.gain(); assert.equal(p.octo, OCTO_MAX); assert.equal(p.toss(11), false, "날아가는 동안은 못 던진다"); assert.equal(p.toss(88), false, "닿기 전에 끝난다"); assert.equal(p.toss(80), true);
  p.tick(80.5); p.tick(82); assert.equal(said.filter((m) => m.k === "i" && m.n === 2).length, 2 + 1, "버려질 때를 대비해 두 번 더");
});

test("막기 — 때를 맞춰야 막힌다. 이르면 헛손질, 막으면 그 문어는 내 것", () => {
  const said: PlayMsg[] = [], p = new Play((m) => said.push(m)); p.start("aaaaaaaaaa", "reef"); p.hear({ k: "i", n: 1, e: 20000 }, 20.05);
  assert.equal(p.threat(20.1), "early"); assert.equal(p.block(20.3), "miss"); assert.equal(p.block(20.5), "wait", "헛손질 뒤 잠깐"); assert.equal(p.threat(21), "now"); assert.equal(p.block(21), "ok"); assert.equal(p.octo, OCTO_START + 1);
  assert.deepEqual(said, [{ k: "b", n: 1 }]); assert.equal(inkLeft(p.inn, 22), 0); assert.equal(p.threat(21.2), "none");
  p.hear({ k: "i", n: 1, e: 20000 }, 21.6); assert.equal(said.length, 2, "같은 소식을 또 받으면 막았다고 다시 답한다"); assert.equal(p.octo, OCTO_START + 1, "문어는 한 번만 는다");
});

test("먹물 — 못 막으면 묻고, 닦으면 걷히고, 안 닦아도 5초면 사라진다", () => {
  const p = new Play(() => {}); p.start("aaaaaaaaaa", "reef"); p.hear({ k: "i", n: 1, e: 30000 }, 30.1); assert.equal(inkLeft(p.inn, 30 + TOSS_S - 0.01), 0); assert.equal(inkLeft(p.inn, 30 + TOSS_S + 0.01), 1);
  assert.ok(inkLeft(p.inn, 30 + TOSS_S + INK_S - 0.5) < 0.5); assert.equal(inkLeft(p.inn, 30 + TOSS_S + INK_S), 0); p.wiped(33); assert.equal(inkLeft(p.inn, 33.4), 0);
});

test("늦게 닿은 문어 — 막을 틈이 없으면 빗나간 것으로 친다. 흉내 · 너무 잦은 던지기는 버린다", () => {
  const said: PlayMsg[] = [], p = new Play((m) => said.push(m)); p.start("aaaaaaaaaa", "reef");
  p.hear({ k: "i", n: 1, e: 40000 }, 40 + BLOCK_TO_S - TOSS_FAIR_S + 0.05); assert.equal(p.inn?.dud, true); assert.equal(inkLeft(p.inn, 42), 0); assert.deepEqual(said, [{ k: "b", n: 1 }], "던진 쪽 화면에서도 안 묻는다");
  p.hear({ k: "i", n: 2, e: 41000 }, 41.1); assert.equal(p.inn?.n, 1, "앞의 것이 닿기도 전에 또 던질 수는 없다"); p.hear({ k: "i", n: 3, e: 60000 }, 45); assert.equal(p.inn?.n, 1, "앞날에서 온 말");
  assert.equal(readPlay({ k: "i", n: 0, e: 5 }), null); assert.equal(readPlay({ k: "i", n: 1, e: 91000 }), null); assert.equal(readPlay({ k: "i", n: 1.5, e: 5 }), null); assert.deepEqual(readPlay({ k: "b", n: 2, w: 1, z: 9 }), { k: "b", n: 2, w: 1 });
});

/* ── 두 기기 모의 — 지연 · 버림이 있는 채널 위에서 90초를 끝까지 ── */
type Side = { d: Duel; now: () => number };
const A = "aaaaaaa1", B = "bbbbbbb2";
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
/** old: 옛 앱(놀이를 모르는 쪽) — 모르는 말은 버리고 v · j 도 읽지도 싣지도 않는다 */
function match(o: { lag: number; drop: number; seed: number; spots?: [string | null, string | null]; old?: 0 | 1; /** 던지는 것 넷을 아는 앱인가(말의 a) */ more?: [boolean, boolean]; /** 튕겨 쳐내기를 아는 앱인가(말의 f) */ flick?: [boolean, boolean]; act?: (i: 0 | 1, d: Duel, now: number, T: number) => void }) {
  const rnd = rng(o.seed), skew = [0, 5000 * rnd()], mk = (tag: string, i: 0 | 1): Side => ({ d: new Duel(tag, rnd), now: () => t + skew[i] }); let t = 1000; const dev = [mk(A, 0), mk(B, 1)];
  dev.forEach((v, i) => { v.d.stand(o.old === i ? null : (o.spots ?? ["harbor", "harbor"])[i], o.more?.[i] ?? false, o.flick?.[i] ?? false); }); const mail: { at: number; to: 0 | 1; room: boolean; m: unknown }[] = [], raw: { from: 0 | 1; m: { k?: string } }[] = [];
  const flush = (i: 0 | 1) => { for (const x of dev[i].d.out.splice(0)) { if (!("to" in x)) { if ("open" in x) { const j = (1 - i) as 0 | 1; if (dev[j].d.topic()) { dev[0].d.presence(true, dev[0].now()); dev[1].d.presence(true, dev[1].now()); } } continue; } if (x.to === "duel") raw.push({ from: i, m: x.msg as { k?: string } }); if (x.to === "duel" && rnd() < o.drop) continue; mail.push({ at: t + o.lag * (0.6 + 0.8 * rnd()), to: (1 - i) as 0 | 1, room: x.to === "room", m: JSON.parse(JSON.stringify(x.msg)) }); } };
  dev[0].d.ask(B, dev[0].now()); flush(0);
  for (; t < 130000; t += 20) {
    for (const x of mail.filter((y) => y.at <= t)) { mail.splice(mail.indexOf(x), 1); const v = dev[x.to], m = x.m as Record<string, unknown>; if (o.old === x.to) { if (m.k === "i" || m.k === "b") continue; delete m.v; delete m.j; } if (x.room) v.d.room(m, v.now(), true, () => true); else v.d.duel(m, v.now(), duelFishKnown); flush(x.to); }
    for (const i of [0, 1] as const) { const v = dev[i]; if (v.d.state.k === "asked") v.d.answer(true, v.now()); if (t % 200 === 0) v.d.tick(v.now()); const T = v.d.clock(v.now()); if (T >= 0 && o.act) o.act(i, v.d, v.now(), T); flush(i); }
    if (dev[0].d.state.k === "done" && dev[1].d.state.k === "done") break;
  }
  return { a: dev[0].d, b: dev[1].d, raw };
}
const done = (d: Duel) => { assert.equal(d.state.k, "done"); return d.state as Extract<DuelState, { k: "done" }>; };

test("두 폰 — 둘 다 새 앱이면 둘 다 켜지고 같은 물고기, 낚시터가 갈려도 시작 신호를 내는 쪽 것으로 같다", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const seen: unknown[][] = [[], []], r = match({ lag: 40 + seed * 12, drop: 0.2, seed, spots: ["harbor", "ocean"], act: (i, d, _n, T) => { if (T > AGREE_BY_S + 1 && !seen[i].length) seen[i].push(d.play.on, d.play.list.map((l) => [l.j, l.at, l.cm, l.family])); } });
    assert.equal(seen[0][0], true, `seed ${seed}`); assert.deepEqual(seen[0], seen[1], `seed ${seed}`); done(r.a); done(r.b);
  }
});

test("두 폰 — 뜰채로 건진 것은 낚은 것과 한 갈래로 쌓여 두 화면의 점수 · 승패가 같다(말 20% 버림)", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const r = match({ lag: 90, drop: 0.2, seed, act: (i, d, now, T) => { for (const l of d.play.list) if ((l.j + i + seed) % 2 === 0 && T >= l.at + 0.5 && !d.play.mine.has(l.j)) d.net(l.j, now); if (i === 0 && T > 30 && d.score().mine.n < 2 && T < 31) d.caught({ family: "crucian", species: "crucian", cm: 24 }, now); } }), a = done(r.a), b = done(r.b);
    assert.ok(a.mine.n >= 4 && b.mine.n >= 4, `seed ${seed}`); assert.ok(Math.abs(a.mine.sum - b.theirs.sum) < 0.05 && Math.abs(a.theirs.sum - b.mine.sum) < 0.05, `seed ${seed}: ${a.mine.sum}/${b.theirs.sum}`);
    assert.deepEqual([a.result, b.result].sort(), a.result === "draw" ? ["draw", "draw"] : ["lose", "win"]);
  }
});

test("두 폰 — 문어를 막았나 맞았나를 두 화면이 같게 안다(지연 80ms), 점수는 안 바뀐다", () => {
  for (let seed = 1; seed <= 30; seed++) {
    let hit: (number | null)[] = []; const guard = seed % 2 === 0;
    const r = match({ lag: 80, drop: 0.1, seed, act: (i, d, now, T) => { if (i === 0 && T >= 12 && T < 12.1) d.toss(now); if (i === 1 && guard && d.play.threat(T) === "now") d.block(now); if (T >= 12 + TOSS_S + 0.5 && T < 12 + TOSS_S + 0.52) hit[i] = i === 0 ? inkLeft(d.play.out, T) : inkLeft(d.play.inn, T); } });
    assert.equal(hit.length, 2); if (guard) assert.deepEqual(hit, [0, 0], `seed ${seed} 막았다`); else assert.ok(hit[0] === 1 && hit[1] === 1, `seed ${seed} 맞았다 ${hit}`);
    assert.equal(done(r.a).mine.sum, 0); assert.equal(done(r.b).result, "draw"); hit = [];
  }
});

test("두 폰 — 튕겨 쳐내기: 같은 쪽으로 휘고, 받았나 · 쳐냈나 · 헛쳤나와 그 때가 두 화면에서 같다. 한쪽만 알면 둘 다 예전처럼 누른다", () => {
  const ends = new Set<string>();
  for (const flick of [[true, true], [true, true], [true, false], [false, true]] as [boolean, boolean][]) for (let seed = 1; seed <= 24; seed++) {
    const both = flick[0] && flick[1], plan = seed % 4, look: unknown[] = [], tick: number[] = [];
    match({ lag: 85, drop: 0.12, seed, more: [true, true], flick, act: (i, d, now, T) => {
      if (T > AGREE_BY_S + 1) assert.equal(d.play.flicks, both, `seed ${seed}`); if (i === 0 && T >= 12 && T < 12.1) d.toss(now); const inn = d.play.inn;
      if (i === 1 && inn && T < 14) { const g = inn.guard, age = T - inn.at; assert.equal(!!g, both); if (!g) { if (d.play.threat(T) === "now") d.block(now); } else if (inn.block === null && !inn.miss && plan !== 3) { const k = d.play.stepOf(inn), last = k === g.way.length - 1, at = !last ? g.show + 0.05 : plan === 1 ? Math.max(g.from + 0.02, g.show + 0.1) : g.best[0] + 0.06; if (age >= at) d.flick(plan === 2 ? "down" : g.way[k], now); } else if (plan !== 3) d.flick("down", now); }
      const o = i === 0 ? d.play.out : inn; if (T >= 12 + TOSS_S + 0.5 && !tick[i]) { tick[i] = 1; look[i] = o && { n: o.n, kind: o.kind ?? "ink", way: o.guard?.way, arrows: o.guard?.arrows, away: !!o.away, miss: o.miss && [o.miss.dir, Math.round(o.miss.at * 100)], block: o.block === null ? null : both ? Math.round(o.block * 100) : 1 }; }
    } });
    assert.ok(look[0] && look[1], `seed ${seed}`); assert.deepEqual(look[0], look[1], `seed ${seed} ${flick}`); const o = look[1] as { block: number | null; miss?: unknown; away: boolean }; ends.add(`${both}:${o.block !== null ? (o.away ? "away" : "got") : o.miss ? "miss" : "hit"}`); if (!both) assert.notEqual(o.block, null, "예전처럼 눌러 막힌다");
  }
  assert.deepEqual([...ends].sort(), ["false:got", "true:away", "true:got", "true:hit", "true:miss"]);
});

test("튕기기 약속은 두 폰이 같다 — 말이 한쪽으로만 많이 버려져도, 스위치가 판 도중에 바뀌어도 한쪽에만 휘는 길이 생기지 않는다", () => {
  let both = 0, bent = 0; for (let seed = 1; seed <= 60; seed++) {
    const lose = (seed % 2) as 0 | 1, d2: Duel[] = [], seen: (boolean | null)[] = [null, null], say = seed % 3; // 0 둘 다 안다 · 1 한쪽만 · 2 한쪽이 판 도중에 켠다
    const r = match({ lag: 60 + (seed % 5) * 60, drop: 0.55, seed, more: [true, true], flick: [true, say === 0], act: (i, d, now, T) => {
      d2[i] = d; if (say === 2 && i === 1 && T > 0.4) d.stand("harbor", true, true); if (d.play.on) { assert.ok(seen[i] === null || seen[i] === d.play.flicks, "한 판 안에서 안 바뀐다"); seen[i] = d.play.flicks; }
      if (d2[0]?.play.on && d2[1]?.play.on) { both++; assert.equal(d2[0].play.flicks, d2[1].play.flicks, `seed ${seed}`); assert.equal(d2[0].play.flicks, say === 0); }
      if (i === lose && T > 12 && T < 60) d.toss(now); const a = d2[lose]?.play.out, b = d2[1 - lose]?.play.inn; if (a && b && a.n === b.n) { bent++; assert.equal(!!a.guard, !!b.guard); assert.deepEqual(a.guard?.way, b.guard?.way); }
    } }); assert.ok(r.a);
  }
  assert.ok(both > 1000 && bent > 1000, `${both} ${bent}`);
});

test("옛 앱과 붙으면 예전 대결 그대로 — 한쪽만 알면 안 켜지고, 새 말(i · b · j)을 하나도 안 보낸다", () => {
  for (const old of [0, 1] as const) for (let seed = 1; seed <= 6; seed++) {
    const r = match({ lag: 80, drop: 0.1, seed, old, act: (i, d, now, T) => { assert.equal(d.play.on, false); assert.equal(d.toss(now), false); for (let j = 0; j < 9; j++) assert.equal(d.net(j, now), null); if (i === 0 && T > 30 && d.score().mine.n < 1) d.caught({ family: "crucian", cm: 11 }, now); } });
    assert.equal(done(r.a).result, "win"); assert.equal(done(r.b).result, "lose"); assert.equal(r.raw.filter((x) => x.m.k === "i" || x.m.k === "b" || "j" in x.m).length, 0); assert.equal(r.a.play.octo, OCTO_START);
  }
});

test("두 폰 — 넷을 아는 앱끼리만 넷을 던진다. 한쪽이 문어만 아는 앱(12-29 판)이면 둘 다 문어만이고, 새 칸(x)도 안 간다", () => {
  for (const more of [[true, true], [true, false], [false, true]] as [boolean, boolean][]) for (let seed = 1; seed <= 8; seed++) {
    const got: (string | undefined)[] = [], both = more[0] && more[1], tell: (string | undefined)[] = [];
    const r = match({ lag: 90, drop: 0.15, seed, more, act: (i, d, now, T) => { if (T > AGREE_BY_S + 1) assert.equal(d.play.kinds, both, `seed ${seed}`); if (i === 0 && T >= 12 && T < 12.1) { if (d.toss(now)) got.push(d.play.out?.kind ?? "ink"); } if (i === 1 && T >= 14.5 && T < 14.52) tell.push(d.play.inn?.kind ?? "ink"); } });
    assert.equal(got.length, 1); assert.deepEqual(tell, got, `seed ${seed} 받은 쪽도 같은 것으로 안다`); if (!both) assert.equal(got[0], "ink"); assert.equal(r.raw.some((x) => "x" in x.m), both && got[0] !== "ink"); done(r.a); done(r.b);
  }
});

test("받은 말 — 놀이를 아는지(v) · 건진 번호(j)를 읽고, 옛 모양은 그대로다", () => {
  assert.deepEqual(readDuel({ k: "p", q: 3, v: "harbor" }, duelFishKnown), { k: "p", q: 3, v: "harbor" }); assert.deepEqual(readDuel({ k: "p", q: 3, v: "<b>" }, duelFishKnown), { k: "p", q: 3 }); assert.deepEqual(readDuel({ k: "g" }, duelFishKnown), { k: "g" });
  assert.deepEqual(readDuel({ k: "c", i: 0, f: "crucian", cm: 3, j: 4 }, duelFishKnown), { k: "c", i: 0, f: "crucian", cm: 3, j: 4 }); assert.deepEqual(readDuel({ k: "c", i: 0, f: "crucian", cm: 3, j: -4 }, duelFishKnown), { k: "c", i: 0, f: "crucian", cm: 3 });
});

test("건진 물고기는 손에 들지 않는다 — 상대 화면에서 낚은 물고기만 손에", () => {
  const d = new Duel(A); d.stand("harbor"); d.ask(B, 0); const id = (d.state as { id: string }).id; d.room({ k: "d", a: "yes", t: B, to: A, id }, 10, true, () => true); d.presence(true, 20); d.tick(30); d.duel({ k: "p", q: 1, v: "harbor", t: B }, 40, duelFishKnown); assert.equal(d.play.on, true);
  d.tick(3100); assert.equal(d.state.k, "play"); d.duel({ k: "c", i: 0, f: "flathead_grey_mullet", cm: 5, j: 1, t: B }, 25000, duelFishKnown); assert.equal(d.theirFish(), null); assert.equal(d.score().theirs.sum, 5); assert.ok(d.play.theirs.has(1));
});

test("스위치 — public/sea.json 의 duelplay 가 true 일 때만 놀이를 켠다고 알린다", () => {
  const flag = JSON.parse(src("../../public/sea.json")) as { duelplay?: unknown }; assert.equal(typeof flag.duelplay, "boolean");
});

test("몸짓 — 던지기 · 건지기 · 막기 · 먹물 맞기가 두 화면에서 같은 값으로 정해진다", () => {
  const none = new Map<number, number>(), toss = { n: 1, at: 10, block: null, wipe: null };
  assert.deepEqual(anticOf(10.25, toss, null, none), { k: "toss", t: 0.25 }); // 던진 사람
  assert.equal(anticOf(10.25, null, toss, none), null); // 받는 사람은 아직 가만히
  assert.equal(anticOf(10 + ANTIC_S.toss + 0.01, toss, null, none), null);
  const hit = anticOf(10 + TOSS_S + 0.5, null, toss, none); assert.equal(hit?.k, "hit"); assert.ok(Math.abs(hit!.t - 0.5) < 1e-9);
  const stop = anticOf(11.5, null, { ...toss, block: 11.25 }, none); assert.deepEqual(stop, { k: "scoop", t: 0.25 }); // 막으면 먹물 몸짓이 없다
  assert.equal(anticOf(10 + TOSS_S + 1, null, { ...toss, block: 11.25 }, none), null);
  assert.equal(anticOf(10 + TOSS_S + 0.5, null, { ...toss, dud: true }, none), null);
  assert.deepEqual(anticOf(20.5, null, null, new Map([[0, 12], [1, 20.25]])), { k: "scoop", t: 0.25 });
  assert.equal(anticOf(10.5, toss, null, new Map([[0, 10.4]]))?.k, "scoop"); // 겹치면 나중 것
});

test("물보라는 갑판이 아니라 뱃전 바깥 물에서 솟는다 — 큰 배라 물이 안 보이면 하지 않는다", () => {
  const raft = { x: 5, z: -3, h: 0.7, len: 4.4, beam: 2.8 }, on = (x: number, z: number, b: typeof raft) => { const c = Math.cos(b.h), s = Math.sin(b.h), ax = x - b.x, az = z - b.z; return Math.abs(ax * c + az * s) < b.len / 2 && Math.abs(az * c - ax * s) < b.beam / 2; };
  for (let a = 0; a < 6.28; a += 0.4) { const dx = Math.cos(a), dz = Math.sin(a), k = offDeck(5 + dx * 0.9, -3 + dz * 0.9, dx, dz, raft, 3); assert.ok(k !== null); assert.ok(!on(5 + dx * (0.9 + k), -3 + dz * (0.9 + k), raft)); }
  assert.equal(offDeck(9, 9, 1, 0, raft), 0); // 이미 물 위
  assert.equal(offDeck(0, 0, 0, 1, { x: 0, z: 0, h: 0, len: 60, beam: 14 }), null);
  assert.equal(offDeck(0, 0, 0, 1, null), 0);
});

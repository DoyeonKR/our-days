/* 바다 동기화 리뷰(2026-12-21) 여덟 가지의 잠금 — 몸짓 예산 · 숨김/닫힘의 대결 '그만' · 거둔 신청 · 뒤로 가는 폰 시계 ·
 * 넘친 칸에서 내려오기 · 대결 말 흉내 · 떠난 사람에게 신청 · 예산 하한. 순수 함수는 돌려 보고, 훅(useSea · useSeaDuel)은 소스를 본다. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { ACT_EVERY_MS, AHEAD_MAX_S, BUDGET, BUDGET_MAX, MIN_BUDGET, PRESENCE_TRUST_MS, SEND_MAX_MS, SHARD_CAP, SendGate, actDue, budgetGap, budgetOf, seaClock, sendEvery } from "./searoom.ts";
import { ASK_MS, Duel, LINK_MS } from "./seaduel.ts";
import type { DuelOut, DuelState } from "./seaduel.ts";

const here = dirname(fileURLToPath(import.meta.url));
const src = (f: string) => readFileSync(join(here, f), "utf8");
const known = () => true;
const A = "aaaaaaa2", B = "bbbbbbb3", X = "xxxxxxx9";
const st = (d: Duel): DuelState => d.state;
const done = (d: Duel) => (d.state.k === "done" ? d.state : null);

/** 두 기기 사이 — 쌓인 말을 건넨다(drop 으로 버린다). 두 사람 채널은 둘 다 같은 id 를 열었을 때만 */
function net(a: Duel, b: Duel, drop: (o: DuelOut, from: Duel) => boolean = () => false) {
  const linkOf = new Map<Duel, string | null>([[a, null], [b, null]]);
  const deliver = (from: Duel, to: Duel, now: number) => {
    for (const o of from.out.splice(0)) {
      if ("open" in o) { linkOf.set(from, o.open); continue; } if ("close" in o) { linkOf.set(from, null); continue; }
      if (drop(o, from)) continue;
      if (o.to === "room") to.room(o.msg, now, true, () => true);
      else if (linkOf.get(from) && linkOf.get(to) === linkOf.get(from)) to.duel(o.msg, now, known);
    }
  };
  return { step(now: number) { a.tick(now); b.tick(now); deliver(a, b, now); deliver(b, a, now); const both = !!linkOf.get(a) && linkOf.get(a) === linkOf.get(b); a.presence(both, now); b.presence(both, now); } };
}

// #1 낚시 몸짓도 칸 예산 안
test("#1 한 칸 8명이 다 같이 힘겨루기 · 낚시해도 몸짓 소식이 칸 예산(초당 budget)을 넘지 않는다", () => {
  for (const n of [2, 4, 8]) for (const busy of [true, false]) {
    let sent = 0, last = -Infinity, ph = "", t = 0;
    for (; t < 60_000; t += 100) {
      // 1.5초마다 단계가 바뀐다(가장 시끄러운 낚시) — 바뀐 단계는 예산 간격이 될 때까지 기다린다
      const now = `f${Math.floor(t / 1500)}`;
      if (actDue({ changed: now !== ph, busy, fishing: true }, t - last, n)) { sent++; last = t; ph = now; }
    }
    const roomPerS = (n * n * sent) / (t / 1000);
    assert.ok(roomPerS <= BUDGET * 1.05, `n ${n} busy ${busy}: 칸 전체 초당 ${roomPerS.toFixed(1)}개 > ${BUDGET}`);
  }
  // 둘뿐이면 예전처럼 힘겨루기 0.4초마다
  assert.equal(budgetGap(2), 250); assert.ok(actDue({ changed: false, busy: true, fishing: true }, ACT_EVERY_MS, 2));
  assert.ok(!actDue({ changed: false, busy: true, fishing: true }, ACT_EVERY_MS, 8), "8명이면 0.4초로는 못 보낸다");
  assert.ok(actDue({ changed: true, busy: false, fishing: true }, budgetGap(8), 8), "바뀐 단계는 예산 간격이 되면 바로");
});

// #4 뒤로 가는 폰 시계
test("#4 seaClock 은 폰 시계가 뒤로 가도 멈추지 않고, 앞으로 뛴 건 따라간다", () => {
  let perf = 1000, wall = 1_700_000_000_000; const now = seaClock(() => perf, () => wall);
  const t0 = now(); assert.equal(t0, wall);
  perf += 500; wall -= 3_600_000; assert.equal(now(), t0 + 500, "한 시간 뒤로 — 시계는 0.5초만 간다");
  perf += 500; wall += 500; assert.equal(now(), t0 + 1000);
  perf += 100; wall += 3_600_000 + 10_000; assert.equal(now(), wall, "앞으로 뛰면(잠자기 · 시간 맞추기) 따라간다");
  const a = now(); perf += 0; assert.ok(now() >= a);
});
test("#4 위치 보내기 — 폰 시계가 1분 뒤로 가도 seaNow 로 재면 계속 보낸다", () => {
  let perf = 0, wall = 1_700_000_000_000; const now = seaClock(() => perf, () => wall);
  const gate = new SendGate(), p = { x: 0, z: 0, h: 0, v: 5 }; let sent = 0;
  for (let i = 0; i < 300; i++) {
    perf += 200; wall += 200; if (i === 50) wall -= 60_000;
    const t = now(), q = { ...p, x: i }; gate.turn(q, t); if (gate.due(q, t, 4)) { gate.sent(q, 0, t); if (i > 50 && i <= 350) sent++; }
  }
  assert.ok(sent >= 10, `뒤로 간 뒤 50초 동안 ${sent}번`);
});
test("#4 소스 — 간격은 이 폰 시계로, 남에게 싣는 보낸 때(w)는 Date.now 그대로", () => {
  const sea = src("./useSea.ts"), duel = src("./useSeaDuel.ts"), cb = src("./couplebroadcast.ts");
  assert.match(sea, /const now = Date\.now\(\), mono = seaNow\(\);/);
  assert.match(sea, /gate\.due\(me\.pos, mono, n, budget\)/);
  assert.match(sea, /w: now, f: fishing \? 1 : 0/);
  assert.match(sea, /say: \(i\) => \{ const now = seaNow\(\);/);
  assert.match(sea, /emote: \(i, fish\) => \{ const now = seaNow\(\)/);
  // 대결 훅은 Date.now 를 상대 몸짓 시각(화면 시계)에만 쓴다
  assert.deepEqual(duel.match(/Date\.now\(\)/g), ["Date.now()"]);
  assert.match(duel, /new Duel\(tag, Math\.random, \(\) => Date\.now\(\)\)/);
  const push = cb.slice(cb.indexOf("function pushTrack"), cb.indexOf("const _closing"));
  assert.doesNotMatch(push, /Date\.now\(\)/); assert.match(push, /\(e\.trackAt \?\? -Infinity\) \+ TRACK_GAP_MS - performance\.now\(\)/);
});

// #8 예산 하한
test("#8 sea.json budget 은 [MIN_BUDGET, BUDGET_MAX] 로 — 8명의 가장 긴 간격이 presence 믿는 문턱 · 앞 예측보다 짧다", () => {
  assert.equal(budgetOf(2), MIN_BUDGET); assert.equal(budgetOf(1), MIN_BUDGET); assert.equal(budgetOf(1000), BUDGET_MAX);
  assert.equal(budgetOf("20"), BUDGET); assert.equal(budgetOf(NaN), BUDGET); assert.equal(budgetOf(undefined), BUDGET); assert.equal(budgetOf(30), 30);
  const longest = sendEvery(SHARD_CAP, MIN_BUDGET);
  assert.ok(longest <= SEND_MAX_MS, `${longest}`); assert.ok(SEND_MAX_MS < PRESENCE_TRUST_MS); assert.ok(PRESENCE_TRUST_MS < AHEAD_MAX_S * 1000);
  assert.match(src("./useSea.ts"), /budget: budgetOf\(j\.budget\)/);
});

// #3 거둔 신청
test("#3 답이 없어 신청을 거두면 상대에게 '그만'을 보내고, 막 '좋아요'를 누른 상대는 연결을 12초 기다리지 않는다", () => {
  const a = new Duel(A), b = new Duel(B);
  // A 의 신청만 건너가고, B 의 '좋아요'는 한 번 버려진다(B 는 15초 끝에야 누른다)
  let lostYes = 1; const n = net(a, b, (o, from) => from === b && "to" in o && o.to === "room" && o.msg.a === "yes" && lostYes-- > 0);
  a.ask(B, 0); n.step(0); assert.equal(st(b).k, "asked");
  b.answer(true, ASK_MS - 100); n.step(ASK_MS - 100);
  let t = ASK_MS - 100; while (st(b).k !== "done" && t < ASK_MS + LINK_MS + 1000) { t += 100; n.step(t); }
  assert.equal(st(a).k, "idle"); assert.equal(done(b)?.result, "void"); assert.equal(done(b)?.why, "left");
  assert.ok(t < ASK_MS + 3000, `받은 쪽이 ${t - ASK_MS}ms 뒤에야 닫혔다`);
});
test("#3 늦게 온 '좋아요'에는 '그만'을 다시 알린다", () => {
  const a = new Duel(A); a.ask(B, 0); a.tick(ASK_MS + 1); a.out.splice(0);
  a.room({ k: "d", a: "yes", t: B, to: A, id: (a as unknown as { gaveUp: { id: string } }).gaveUp.id }, ASK_MS + 2000, true, () => true);
  const o = a.out.at(-1); assert.ok(o && "to" in o && o.to === "room" && o.msg.a === "no");
});
test("#3 연결 중에 받은 쪽이 그만두면 시작 신호를 내는 쪽도 바로 닫는다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b, (o) => "to" in o && o.to === "duel");
  a.ask(B, 0); n.step(0); b.answer(true, 100); n.step(100); assert.equal(st(a).k, "linking");
  b.quit(200); n.step(200);
  assert.equal(done(b)?.why, "quit"); assert.equal(done(a)?.result, "void"); assert.equal(done(a)?.why, "left");
});

test("#3 동시 신청에서 '좋아요'가 신청보다 먼저 닿아도 둘 다 셈으로 간다(늦은 신청에 '그만'으로 답하지 않는다)", () => {
  const a = new Duel(A), b = new Duel(B); a.ask(B, 0); b.ask(A, 0);
  const askA = a.out.splice(0), askB = b.out.splice(0);
  for (const o of askB) if ("to" in o && o.to === "room") a.room(o.msg, 10, true, () => true); // A(시작 신호를 내는 쪽)가 B 의 신청을 먼저 받는다 → 잇기 + '좋아요'
  const fromA = a.out.splice(0); const yes = fromA.filter((o) => "to" in o && o.to === "room");
  for (const o of yes) if ("to" in o && o.to === "room") b.room(o.msg, 20, true, () => true); // B 엔 '좋아요'가 먼저
  for (const o of askA) if ("to" in o && o.to === "room") b.room(o.msg, 30, true, () => true); // 그다음 A 의 신청
  for (const o of b.out.splice(0)) if ("to" in o && o.to === "room") a.room(o.msg, 40, true, () => true);
  assert.equal(st(a).k, "linking", "시작 신호를 내는 쪽이 닫히지 않는다"); assert.equal(st(b).k, "linking"); assert.equal(a.topic(), b.topic());
});

// #6 대결 말 흉내
test("#6 두 사람 채널의 말엔 이름표가 실리고, 다른 이름표 · 서명 뒤 이름표 없는 말은 버린다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); a.ask(B, 0); n.step(0); b.answer(true, 100);
  // 둘 다 겨루기에 들 때까지(2026-12-21 싱크 — 받은 쪽이 핑으로 시작 시각을 맞춘다. 이 가짜 연결은 핑을 같은 걸음에, 답을 다음 걸음에 건네
  // 왕복이 한쪽으로 쏠리므로 받은 쪽이 50ms 늦게 들어간다 — 예전엔 같은 걸음이었다)
  let t = 100; while ((st(a).k !== "play" || st(b).k !== "play") && t < 10_000) { t += 100; n.step(t); }
  assert.equal(st(a).k, "play"); assert.equal(st(b).k, "play");
  b.caught({ family: "carp", cm: 20 }, t);
  const sent = b.out.filter((o) => "to" in o && o.to === "duel"); assert.ok(sent.length > 0);
  for (const o of sent) if ("to" in o && o.to === "duel") assert.equal(o.msg.t, B);
  n.step(t + 100); assert.equal(a.score().theirs.sum, 20);
  a.duel({ k: "c", i: 5, f: "carp", cm: 999, t: X }, t + 200, known); assert.equal(a.score().theirs.sum, 20, "남의 이름표");
  a.duel({ k: "c", i: 6, f: "carp", cm: 999 }, t + 200, known); assert.equal(a.score().theirs.sum, 20, "서명한 상대 뒤의 이름표 없는 말");
  a.duel({ k: "x" }, t + 200, known); assert.equal(st(a).k, "play", "흉내 낸 '그만'으로 끝나지 않는다");
  // 끝까지 — 서명만 오갔으니 기록에 센다
  b.caught({ family: "carp", cm: 5 }, t + 300); while ((st(a).k !== "done" || st(b).k !== "done") && t < 200_000) { t += 250; n.step(t); }
  assert.equal(done(a)?.result, "lose"); assert.equal(done(a)?.trust, undefined); assert.equal(done(b)?.trust, undefined);
});
test("#6 이름표 없는 말만 오는 상대(옛 앱)와도 겨루지만 승패 기록에 세지 않는다 · 채널에 남이 끼어도", () => {
  const a = new Duel(A); a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 }; a.presence(true, 0);
  a.duel({ k: "c", i: 0, f: "carp", cm: 10 }, 1, known); assert.equal(a.score().theirs.sum, 10, "옛 앱의 물고기도 센다");
  a.tick(1); a.duel({ k: "e", sum: 10, n: 1 }, 100_000, known);
  for (let t = 90_000; t < 100_000; t += 500) a.tick(t);
  assert.equal(st(a).k, "done"); assert.equal(done(a)?.trust, false);
  const c = new Duel(A); c.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 }; c.presence(true, 0); c.crowd(); c.quit(10);
  assert.equal(done(c)?.trust, false);
  const duel = src("./useSeaDuel.ts");
  assert.match(duel, /s\.result !== "void" && s\.trust !== false && counted\.current !== s\.id/);
  assert.match(duel, /if \(other\) duel\.crowd\(\);/);
});
test("#6 상대 몸짓의 시작 때는 화면 시계(wall)로", () => {
  const a = new Duel(A, Math.random, () => 123); a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 };
  a.duel({ k: "m", p: 5, w: 0, n: 50, h: 1, l: 0, t: B }, 9_999_999, known); assert.equal(a.theirMotionAt, 123);
});

// #2 숨김 · 닫힘의 '그만'
test("#2 칸을 떠나도 같은 순간의 대결 '그만'은 막 떠난 링크로 나간다 · 다시 들어가면 그 링크부터 닫는다", () => {
  const sea = src("./useSea.ts");
  assert.match(sea, /duel: \(m\) => \{ const l = link \?\? parting; if \(!l\) return false;/);
  assert.match(sea, /if \(l\) \{ dropParting\(\); parting = l; window\.setTimeout\(\(\) => \{ if \(parting === l\) dropParting\(\); \}, 0\); \}/);
  assert.match(sea, /if \(!room\) return; dropProbe\(\); dropParting\(\);[^\n]*\n\s*joined = Date\.now\(\); link = openBroadcast/);
  assert.match(sea, /duel: \(m\) => !!parting && parting\.send\(m\)/);
});

// #5 넘친 칸에서 내려오기
test("#5 위 칸에서는 아래 칸을 엿보고, 지금 칸 사람까지 다 들어가면 내려간다", () => {
  const sea = src("./useSea.ts");
  assert.match(sea, /export const SHARD_PROBE_MS = 30_000, PROBE_WAIT_MS = 5000;/);
  assert.match(sea, /if \(shard === 0 \|\| probe \|\| !room \|\| !link \|\| mono - probeAt < SHARD_PROBE_MS\) return;/);
  assert.match(sea, /below\.size \+ mine \+ 1 <= SHARD_CAP\) \{ shard = s; join\(\); \}/);
  // 엿보는 링크는 presence 를 싣지 않는다(아래 칸 사람 수를 늘리지 않는다)
  const probe = sea.slice(sea.indexOf("function probeDown"), sea.indexOf("function tick"));
  assert.doesNotMatch(probe, /\.track\(/);
  assert.match(sea, /const now = Date\.now\(\), mono = seaNow\(\); probeDown\(mono\);/);
});

// #7 떠난 사람
test("#7 presence 에서 빠지고 소식도 끊긴 사람은 대결 상대가 아니고, 예산의 사람 수에도 안 센다", () => {
  const sea = src("./useSea.ts");
  assert.match(sea, /const stillHere = \(p: SeaPeer, now: number\) => !p\.lost \|\| now - p\.heard < PRESENCE_TRUST_MS;/);
  assert.match(sea, /here: \(t\) => \{ const p = map\.get\(t\); return !!p && stillHere\(p, Date\.now\(\)\); \}/);
  assert.match(sea, /let live = 0; for \(const p of map\.values\(\)\) if \(stillHere\(p, now\)\) live\+\+;\s*const n = Math\.min\(SHARD_CAP, live \+ 1\);/);
  assert.match(sea, /actDue\(\{ changed: ph !== actSent\.ph, busy, fishing \}, mono - actSent\.at, n, budget\)/);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { ASK_MS, COUNT_S, DROP_MS, DUEL_S, Duel, DUEL_RANGE, END_WAIT_MS, duelNearby, LINK_MS, readDuel, readRoom, tally, verdict, type DuelOut, type DuelState } from "./seaduel.ts";

/** 지금 상태(메서드를 부른 뒤에도 좁혀진 타입이 남지 않게) */
const st = (d: Duel): DuelState => d.state;
const done = (d: Duel) => { const s = st(d); return s.k === "done" ? s : null; };

const known = (f: string) => f !== "nope";
/** 두 기기 사이 가짜 연결 — loss 확률로 버리고 dup 확률로 두 번, 순서를 섞는다 */
function net(a: Duel, b: Duel, opt: { loss?: number; dup?: number; shuffle?: boolean; seed?: number; drop?: (o: DuelOut, from: Duel) => boolean } = {}) {
  let s = opt.seed ?? 7; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const linkOf = new Map<Duel, string | null>([[a, null], [b, null]]);
  // 보낼 것은 쌓인 순서대로 — 닫기 전에 보낸 말은 닫기 앞에 나간다
  const deliver = (from: Duel, to: Duel, now: number) => {
    const sent: { o: DuelOut; link: string | null }[] = [];
    for (const o of from.out.splice(0)) {
      if ("open" in o) { linkOf.set(from, o.open); continue; } if ("close" in o) { linkOf.set(from, null); continue; }
      if (opt.drop?.(o, from) || rnd() < (opt.loss ?? 0)) continue; const one = { o, link: linkOf.get(from) ?? null }; sent.push(one); if (rnd() < (opt.dup ?? 0)) sent.push(one);
    }
    if (opt.shuffle) sent.sort(() => rnd() - 0.5);
    for (const { o, link } of sent) {
      if (!("to" in o)) continue;
      if (o.to === "room") to.room(o.msg, now, true, () => true);
      else if (link && linkOf.get(to) === link) to.duel(o.msg, now, known);
    }
  };
  return {
    step(now: number) {
      a.tick(now); b.tick(now); deliver(a, b, now); deliver(b, a, now);
      const both = !!linkOf.get(a) && linkOf.get(a) === linkOf.get(b); a.presence(both, now); b.presence(both, now);
    },
  };
}
const A = "aaaaaaa2", B = "bbbbbbb3";

test("신청 → 수락 → 셈 → 겨루기 → 끝 — 크기 합이 큰 쪽이 이긴다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); let now = 1000;
  assert.ok(a.ask(B, now)); n.step(now);
  assert.equal(st(b).k, "asked"); b.answer(true, now);
  for (let i = 0; i < 10; i++) { now += 200; n.step(now); }
  assert.equal(st(a).k, "count"); assert.equal(st(b).k, "count");
  now += COUNT_S * 1000 + 50; n.step(now);
  assert.equal(st(a).k, "play"); assert.equal(st(b).k, "play");
  assert.ok(a.caught({ family: "carp", cm: 40 }, now)); assert.ok(b.caught({ family: "carp", cm: 30 }, now)); assert.ok(b.caught({ family: "trout", cm: 5 }, now));
  n.step(now); assert.equal(a.score().theirs.sum, 35); assert.equal(b.score().theirs.sum, 40);
  now += DUEL_S * 1000 + 100; n.step(now); now += 200; n.step(now);
  assert.equal(st(a).k, "done"); assert.equal(st(b).k, "done");
  if (done(a) && done(b)) { assert.equal(done(a)!.result, "win"); assert.equal(done(b)!.result, "lose"); assert.equal(done(a)!.theirs.n, 2); }
  // 시간이 끝난 뒤 잡은 것은 세지 않는다
  assert.equal(a.caught({ family: "carp", cm: 99 }, now), false);
});

test("말이 버려지고 · 겹치고 · 섞여도 두 기기의 결과가 맞는다", () => {
  let played = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const a = new Duel(A), b = new Duel(B), n = net(a, b, { loss: 0.25, dup: 0.3, shuffle: true, seed }); let now = 0;
    a.ask(B, now); for (let i = 0; i < 6 && st(b).k !== "asked"; i++) { now += 300; n.step(now); if (st(b).k === "idle" && st(a).k === "asking") { /* 신청이 버려졌다 — 기다리면 거두어진다 */ } }
    if (st(b).k !== "asked") continue;
    b.answer(true, now);
    for (let i = 0; i < 80; i++) { now += 250; n.step(now); if (i === 30 && st(a).k === "play") { a.caught({ family: "carp", cm: 22 }, now); b.caught({ family: "carp", cm: 18 }, now); } }
    while (st(a).k !== "done" || st(b).k !== "done") { now += 500; n.step(now); if (now > 400000) break; }
    assert.equal(st(a).k, "done", `seed ${seed}`); assert.equal(st(b).k, "done", `seed ${seed}`);
    if (done(a) && done(b)) {
      if (done(a)!.result === "void" || done(b)!.result === "void") continue;
      played++;
      // 끝 점수(e)를 받았으면 둘의 판정이 반대다
      const flip = { win: "lose", lose: "win", draw: "draw" } as const;
      if (done(a)!.theirs.sum === done(b)!.mine.sum && done(b)!.theirs.sum === done(a)!.mine.sum) assert.equal(flip[done(a)!.result as "win"], done(b)!.result, `seed ${seed}`);
    }
  }
  assert.ok(played >= 15, `끝까지 겨룬 판 ${played}`);
});

test("같은 물고기 말이 두 번 와도 한 번만 센다 · 모르는 계열은 버린다", () => {
  const b = new Duel(B); b.state = { k: "play", id: "abcdefghij", peer: A, host: false, from: 0 };
  b.duel({ k: "c", i: 0, f: "carp", cm: 10 }, 1, known); b.duel({ k: "c", i: 0, f: "carp", cm: 10 }, 2, known); b.duel({ k: "c", i: 1, f: "nope", cm: 50 }, 3, known);
  assert.equal(b.score().theirs.sum, 10); assert.equal(b.score().theirs.n, 1);
});

test("거절 · 답 없음 · 다시 신청 간격 · 바쁠 때 자동 거절", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); const now = 0;
  a.ask(B, now); n.step(now); b.answer(false, now); n.step(now);
  assert.equal(st(a).k, "idle"); assert.equal(a.declined, true);
  assert.equal(a.ask(B, now + 1000), false, "같은 사람에게 바로 다시는 못 한다");
  const c = new Duel("ccccccc4"); c.ask(B, now); assert.equal(st(c).k, "asking"); c.tick(now + ASK_MS + 1); assert.equal(st(c).k, "idle");
  // 이미 다른 대결을 묻는 중이면 새 신청은 거절로 답한다
  b.state = { k: "asked", id: "zzzzzzzzzz", peer: "ddddddd5", at: now };
  b.room({ k: "d", a: "ask", t: "eeeeeee6", to: B, id: "yyyyyyyyyy" }, now, true, () => true);
  assert.equal((st(b) as { peer?: string }).peer, "ddddddd5"); assert.deepEqual(b.out.at(-1), { to: "room", msg: { k: "d", a: "no", t: B, to: "eeeeeee6", id: "yyyyyyyyyy" } });
  // '신청 받지 않기' · 거리 밖
  const d = new Duel("ddddddd5");
  d.room({ k: "d", a: "ask", t: A, to: "ddddddd5", id: "xxxxxxxxxx" }, now, false, () => true); assert.equal(st(d).k, "idle");
  d.room({ k: "d", a: "ask", t: "fffffff7", to: "ddddddd5", id: "wwwwwwwwww" }, now, true, () => false); assert.equal(st(d).k, "idle");
});

test("서로 동시에 신청하면 한 대결로 묶인다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); const now = 0;
  a.ask(B, now); b.ask(A, now); n.step(now);
  for (let i = 1; i < 6; i++) n.step(now + i * 200);
  assert.equal(st(a).k, "count"); assert.equal(st(b).k, "count");
  assert.equal(a.topic(), b.topic());
});

test("상대가 사라지면 무효 — 진 것으로 세지 않는다", () => {
  const a = new Duel(A); a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 }; a.presence(true, 0);
  a.presence(false, 1000); a.tick(1000 + DROP_MS + 1);
  assert.equal(st(a).k, "done"); if (done(a)) { assert.equal(done(a)!.result, "void"); assert.equal(done(a)!.why, "left"); }
  const b = new Duel(B); b.state = { k: "linking", id: "abcdefghij", peer: A, host: false, at: 0 }; b.tick(LINK_MS + 1); b.tick(LINK_MS * 2 + 2); // 2026-12-22 — 12초 끝에 채널을 한 번 새로 열고 12초 더 기다린다
  assert.equal(st(b).k, "done"); if (done(b)) assert.equal(done(b)!.why, "link");
  const c = new Duel(A); c.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 }; c.presence(true, 0); c.duel({ k: "x" }, 10, known);
  if (done(c)) assert.equal(done(c)!.result, "void"); else assert.fail("x 를 받으면 끝");
  // 끝 점수를 못 받아도 기다렸다 받은 물고기로 판정
  const e = new Duel(A); e.state = { k: "end", id: "abcdefghij", peer: B, at: 0 }; e.tick(END_WAIT_MS + 1); assert.equal(st(e).k, "done");
});

test("몸짓은 단계가 바뀔 때 · 싸우는 동안은 간격마다 · 기다리는 동안은 2초마다 한 번 보낸다", () => {
  const a = new Duel(A); a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 };
  const mo = (phase: "wait" | "fight", tension = 0) => ({ phase, power: 0, tension, hold: false, lean: 0 });
  a.motion(mo("wait"), 0); a.motion(mo("wait"), 100); a.motion(mo("wait"), 1500);
  assert.equal(a.out.length, 1);
  // 2026-12-19 — 기다리는 동안에도 2초(MOTION_KEEP_MS)마다 한 번(두 사람 채널의 '아직 있다' 신호)
  a.motion(mo("wait"), 5000);
  assert.equal(a.out.length, 2);
  a.motion(mo("fight", 0.5), 5100); a.motion(mo("fight", 0.6), 5200); a.motion(mo("fight", 0.7), 5600);
  assert.equal(a.out.length, 4);
});

test("받는 말은 모양을 본다 — 남이 만든 글은 싣지 않는다", () => {
  assert.equal(readRoom({ k: "d", a: "ask", t: A, to: B, id: "abcdefghij" }, B)?.a, "ask");
  assert.equal(readRoom({ k: "d", a: "ask", t: A, to: "ccccccc4", id: "abcdefghij" }, B), null, "남에게 온 것");
  assert.equal(readRoom({ k: "d", a: "hack", t: A, to: B, id: "abcdefghij" }, B), null);
  assert.equal(readRoom({ k: "d", a: "ask", t: B, to: B, id: "abcdefghij" }, B), null, "나 자신");
  assert.equal(readDuel({ k: "c", i: 0, f: "<b>x</b>", cm: 3 }, known), null);
  assert.equal(readDuel({ k: "c", i: 0, f: "carp", cm: 99999 }, known), null);
  assert.equal(readDuel({ k: "m", p: 99, w: 0, n: 0, h: 0, l: 0 }, known), null);
  assert.deepEqual(readDuel({ k: "m", p: 5, w: 50, n: 80, h: 1, l: -20 }, known), { k: "m", p: 5, w: 50, n: 80, h: 1, l: -20 });
});

test("점수 · 판정", () => {
  assert.equal(tally([{ i: 0, family: "a", cm: 10.04 }, { i: 1, family: "a", cm: 3 }]).sum, 13);
  assert.equal(verdict(tally([]), tally([])), "draw");
  assert.equal(verdict({ sum: 5, n: 1, best: null }, { sum: 4.9, n: 1, best: null }), "win");
});

// 2026-12-18 리뷰 — 거둔 신청 · 동시 신청 · 버려진 끝 점수 · 먼저 나간 상대
const run = (n: { step(now: number): void }, from: number, to: number, every = 100) => { for (let t = from; t <= to; t += every) n.step(t); return to; };
const play = (a: Duel, b: Duel, n: { step(now: number): void }, now: number) => {
  now = run(n, now, now + 1500); assert.equal(st(a).k, "count"); assert.equal(st(b).k, "count");
  now = run(n, now, now + COUNT_S * 1000 + 300); assert.equal(st(a).k, "play"); assert.equal(st(b).k, "play");
  return now;
};

test("신청을 거두면 받은 쪽의 신청 창도 바로 닫힌다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); const now = 1000;
  a.ask(B, now); n.step(now); assert.equal(st(b).k, "asked");
  a.quit(now + 500); n.step(now + 500);
  assert.equal(st(a).k, "idle"); assert.equal(st(b).k, "idle", "15초 기다리지 않는다");
});

test("받아들이는 순간 신청자가 거두면 받은 쪽은 연결을 기다리지 않고 닫는다('상대가 나갔어요')", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b, { drop: (o, from) => from === b && "to" in o && o.to === "room" && o.msg.k === "d" && o.msg.a === "yes" }); const now = 1000;
  a.ask(B, now); n.step(now); b.answer(true, now + 100); a.quit(now + 100); n.step(now + 100);
  assert.equal(st(a).k, "idle"); assert.equal(st(b).k, "done"); assert.equal(done(b)?.result, "void"); assert.equal(done(b)?.why, "left");
});

for (const [name, lostFrom] of [["둘 다 닿음", null], ["작은 쪽(A) 신청만 버려짐", "a"], ["큰 쪽(B) 신청만 버려짐", "b"]] as const) {
  test(`동시에 신청해도 대결이 열린다 — ${name}`, () => {
    let first = true; const a = new Duel(A), b = new Duel(B);
    const n = net(a, b, { drop: (o, from) => { if (!lostFrom || !first || !("to" in o) || o.to !== "room" || o.msg.k !== "d" || o.msg.a !== "ask") return false; return (lostFrom === "a" ? from === a : from === b); } });
    const now = 1000; assert.ok(a.ask(B, now)); assert.ok(b.ask(A, now)); n.step(now); first = false;
    const end = play(a, b, n, now + 100);
    assert.equal(a.topic(), b.topic(), "같은 두 사람 채널");
    a.caught({ family: "carp", cm: 30 }, end); run(n, end, end + DUEL_S * 1000 + END_WAIT_MS + 500);
    assert.equal(done(a)?.result, "win"); assert.equal(done(b)?.result, "lose");
  });
}

test("끝 점수가 몇 번 버려져도 둘이 같은 결과를 본다(둘 다 이겼다고 보지 않는다)", () => {
  let lose = 3; const a = new Duel(A), b = new Duel(B);
  // A 의 물고기 소식은 다 버려지고 끝 점수도 세 번 버려진다 — 끝 점수만이 A 의 점수를 알린다(예전엔 한 번 보내고 닫아 B 가 '이겼어요')
  const n = net(a, b, { drop: (o, from) => from === a && "to" in o && o.to === "duel" && (o.msg.k === "c" || (o.msg.k === "e" && lose-- > 0)) });
  a.ask(B, 1000); n.step(1000); b.answer(true, 1100); let now = play(a, b, n, 1100);
  a.caught({ family: "carp", cm: 40 }, now);
  b.caught({ family: "carp", cm: 30 }, now); now = run(n, now, now + DUEL_S * 1000 + END_WAIT_MS + 500);
  assert.equal(done(a)?.result, "win"); assert.equal(done(b)?.result, "lose");
});

test("상대가 그만두면 '상대가 나갔어요'로 보인다(내가 그만둔 것과 다르다)", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); a.ask(B, 1000); n.step(1000); b.answer(true, 1100);
  const now = play(a, b, n, 1100); b.quit(now); n.step(now);
  assert.equal(done(b)?.why, "quit"); assert.equal(done(a)?.why, "left"); assert.equal(done(a)?.result, "void");
});

test("시간이 끝나기 직전에 상대가 나가면 이긴 것으로 세지 않는다", () => {
  const a = new Duel(A), b = new Duel(B); let gone = false;
  const n = net(a, b, { drop: (_o, from) => gone && from === b });
  a.ask(B, 1000); n.step(1000); b.answer(true, 1100); let now = play(a, b, n, 1100);
  a.caught({ family: "carp", cm: 40 }, now);
  now = run(n, now, now + DUEL_S * 1000 - 3000);
  gone = true; a.presence(false, now); // 앱을 닫았다 — 끝 점수도 안 온다
  const s0 = st(a); assert.equal(s0.k, "play");
  for (let t = now; t <= now + 3000 + END_WAIT_MS + 500; t += 100) { a.tick(t); a.out.splice(0); }
  assert.equal(done(a)?.result, "void"); assert.equal(done(a)?.why, "left");
});

test("끝 점수와 '받았다'가 둘 다 몇 번씩 버려져도 둘이 같은 결과를 보고, 옛 앱(받았다를 안 보냄)과도 기다림 끝에 닫힌다", () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    let lostA = 2, lostB = 2; const a = new Duel(A), b = new Duel(B);
    const n = net(a, b, { seed, drop: (o, from) => "to" in o && o.to === "duel" && (o.msg.k === "c" || (o.msg.k === "e" && (from === a ? lostA-- > 0 : lostB-- > 0))) });
    a.ask(B, 1000); n.step(1000); b.answer(true, 1100); let now = play(a, b, n, 1100);
    a.caught({ family: "carp", cm: 40 }, now); b.caught({ family: "carp", cm: 30 }, now);
    now = run(n, now, now + DUEL_S * 1000 + END_WAIT_MS + 3000);
    assert.equal(done(a)?.result, "win", `seed ${seed}`); assert.equal(done(b)?.result, "lose", `seed ${seed}`);
  }
  // 옛 앱 — 받았다(a) 칸을 지워 보낸다
  const a = new Duel(A), b = new Duel(B), n = net(a, b, { drop: (o, from) => { if (from === b && "to" in o && o.to === "duel" && o.msg.k === "e") delete (o.msg as { a?: 1 }).a; return false; } });
  a.ask(B, 1000); n.step(1000); b.answer(true, 1100); let now = play(a, b, n, 1100);
  a.caught({ family: "carp", cm: 40 }, now); now = run(n, now, now + DUEL_S * 1000 + END_WAIT_MS + 3000);
  assert.equal(done(a)?.result, "win"); assert.equal(done(b)?.result, "lose");
});

test("화면 대결 단추 — 80m 안의 가장 가까운 사람, 항해 중이어도 둘 다 낚시터 안이면 단추 · 낚시터 밖이면 안내", () => {
  const P = (t: string, x: number, spot: boolean) => ({ t, n: t, x, z: 0, spot });
  assert.equal(duelNearby({ x: 0, z: 0, spot: true }, []), null);
  assert.equal(duelNearby({ x: 0, z: 0, spot: true }, [P("far", DUEL_RANGE + 1, true)]), null);
  assert.deepEqual(duelNearby({ x: 0, z: 0, spot: true }, [P("a", DUEL_RANGE, true)]), { t: "a", n: "a", why: "ok" });
  // 더 가까워도 낚시터 밖 사람보다 낚시터 안 사람이 먼저
  assert.equal(duelNearby({ x: 0, z: 0, spot: true }, [P("out", 5, false), P("in", 60, true)])?.t, "in");
  assert.equal(duelNearby({ x: 0, z: 0, spot: true }, [P("b", 50, true), P("a", 20, true)])?.t, "a");
  assert.equal(duelNearby({ x: 0, z: 0, spot: true }, [P("s", 10, false)])?.why, "spot");
  assert.equal(duelNearby({ x: 0, z: 0, spot: false }, [P("f", 10, true)])?.why, "spot");
  assert.equal(duelNearby({ x: 0, z: 0, spot: true }, [{ t: "nan", n: "nan", x: NaN, z: 0, spot: true }]), null);
});

/* ── 두 폰 시계 맞추기(2026-12-21 싱크) ── 말마다 지연이 있고 두 폰 시계가 몇 초씩 다른 연결 */
function lagNet(a: Duel, b: Duel, o: { base: number; jit: number; skew?: number; loss?: number; seed?: number; offA?: number; offB?: number; mute?: (msg: { k: string }, from: Duel) => boolean }) {
  let s = o.seed ?? 3; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const dev = [{ d: a, off: o.offA ?? 1234, link: null as string | null, tick: 0 }, { d: b, off: o.offB ?? 7_654_321, link: null as string | null, tick: 97 }];
  const q: { at: number; to: number; o: DuelOut; link: string | null }[] = []; let T = 0;
  const flush = (i: number) => { const v = dev[i]; for (const x of v.d.out.splice(0)) {
    if ("open" in x) { v.link = x.open; continue; } if ("close" in x) { v.link = null; continue; }
    if (o.mute && x.to === "duel" && o.mute(x.msg, v.d)) continue; if (rnd() < (o.loss ?? 0)) continue;
    q.push({ at: T + o.base + (i === 0 ? o.skew ?? 0 : 0) + rnd() * o.jit, to: 1 - i, o: x, link: v.link }); } };
  return {
    now: (d: Duel) => T + (d === a ? dev[0].off : dev[1].off), flush: (d: Duel) => flush(d === a ? 0 : 1),
    /** 진짜 시각으로 바꾸기 */ real: (d: Duel, t: number) => t - (d === a ? dev[0].off : dev[1].off),
    run(ms: number, each?: () => void) {
      for (const end = T + ms; T < end; T += 5) {
        for (let k = q.length - 1; k >= 0; k--) { const m = q[k]; if (m.at > T) continue; q.splice(k, 1); const v = dev[m.to], now = T + v.off;
          if (!("to" in m.o)) continue; if (m.o.to === "room") v.d.room(m.o.msg, now, true, () => true); else if (m.link && v.link === m.link) v.d.duel(m.o.msg, now, known); flush(m.to); }
        const both = !!dev[0].link && dev[0].link === dev[1].link;
        for (let i = 0; i < 2; i++) { const v = dev[i]; v.d.presence(both, T + v.off); if (T >= v.tick) { v.tick += 200; v.d.tick(T + v.off); flush(i); } }
        each?.();
      }
    },
  };
}
const playFrom = (d: Duel) => { const s = st(d); return s.k === "play" ? s.from : NaN; };

test("두 폰이 같은 순간에 겨루기를 시작한다 — 지연 · 시계 차이 · 버려진 시작 신호가 있어도(예전엔 받은 쪽이 지연 + 1초씩 늦었다)", () => {
  for (const [name, o] of [["빠름", { base: 40, jit: 40 }], ["보통", { base: 80, jit: 160 }], ["버림 20%", { base: 80, jit: 160, loss: 0.2 }]] as const) {
    for (let seed = 1; seed <= 12; seed++) {
      const a = new Duel(A), b = new Duel(B), n = lagNet(a, b, { ...o, seed });
      a.ask(B, n.now(a)); n.flush(a); n.run(12000, () => { if (st(b).k === "asked") { b.answer(true, n.now(b)); n.flush(b); } });
      const ga = n.real(a, playFrom(a)), gb = n.real(b, playFrom(b));
      assert.ok(Number.isFinite(ga) && Number.isFinite(gb), `${name} ${seed}: 둘 다 겨루는 중`);
      assert.ok(Math.abs(ga - gb) < 120, `${name} ${seed}: 시작 어긋남 ${Math.abs(ga - gb).toFixed(0)}ms`);
    }
  }
});

test("시작 신호를 내는 쪽이 옛 앱(흐른 시간 · 핑 답 없음)이어도 대결은 그대로 열린다", () => {
  const a = new Duel(A), b = new Duel(B);
  // A 가 옛 앱인 척 — g 의 e 를 지우고 핑에 답하지 않는다
  const n = lagNet(a, b, { base: 60, jit: 40, mute: (m, from) => from === a && m.k === "q" });
  const strip = () => { for (const x of a.out) if ("to" in x && x.to === "duel" && (x.msg as { k: string }).k === "g") delete (x.msg as { e?: number }).e; };
  a.ask(B, n.now(a)); n.flush(a); n.run(400, () => { strip(); if (st(b).k === "asked") { b.answer(true, n.now(b)); n.flush(b); } });
  n.run(8000, strip);
  assert.equal(st(a).k, "play"); assert.equal(st(b).k, "play");
});

test("신청이 버려져도 2초마다 다시 보내 열린다 · 거절이 버려져도 다시 온 신청에 거절을 다시 보낸다", () => {
  let first = true;
  const a = new Duel(A), b = new Duel(B), n = net(a, b, { drop: (o) => { if (first && "to" in o && o.to === "room" && o.msg.a === "ask") { first = false; return true; } return false; } });
  let now = 0; a.ask(B, now); n.step(now); assert.equal(st(b).k, "idle");
  for (let i = 0; i < 12 && st(b).k !== "asked"; i++) { now += 200; n.step(now); }
  assert.equal(st(b).k, "asked");
  // 거절 — 그 거절이 버려진다
  const c = new Duel(A), d = new Duel(B); let drops = 1;
  const m = net(c, d, { drop: (o) => "to" in o && o.to === "room" && o.msg.a === "no" && drops-- > 0 });
  now = 0; c.ask(B, now); m.step(now); d.answer(false, now); m.step(now); assert.equal(st(c).k, "asking");
  for (let i = 0; i < 12 && st(c).k === "asking"; i++) { now += 200; m.step(now); }
  assert.equal(st(c).k, "idle"); assert.equal(c.takeDeclined(), true);
});

test("90초를 다 채운 뒤 점수를 기다리다 나가도(화면 내림 · 닻 올림) 결과가 남는다 — 무효가 아니다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); let now = 0;
  a.ask(B, now); n.step(now); b.answer(true, now); for (let i = 0; i < 6; i++) { now += 200; n.step(now); }
  now += COUNT_S * 1000 + 50; n.step(now); a.caught({ family: "carp", cm: 30 }, now); b.caught({ family: "carp", cm: 20 }, now); n.step(now);
  now = (st(a) as { from: number }).from + DUEL_S * 1000 + 10; a.tick(now); // A 만 먼저 끝
  assert.equal(st(a).k, "end"); a.quit(now); n.step(now);
  assert.equal(done(a)?.result, "win"); assert.equal(done(a)?.why, "time");
  // B 는 아직 겨루는 중이었지만 끝 1.5초 안 — '나갔어요'가 아니라 결과로 닫힌다
  assert.equal(done(b)?.result, "lose"); assert.equal(done(b)?.why, "time");
});

test("상대 몸짓은 보낸 쪽의 '단계에 들어선 뒤 흐른 시간'만큼 앞당겨 그린다 — 늦게 온 같은 단계 말이 그림을 뒤로 돌리지 않는다", () => {
  let wall = 50_000; const a = new Duel(A, Math.random, () => wall);
  a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 };
  a.duel({ k: "m", p: 5, w: 0, n: 40, h: 1, l: 0, e: 300, t: B }, 0, known);
  assert.equal(a.theirMotion.phase, "fight"); assert.equal(a.theirMotionAt, 50_000 - 300 - 60); // 왕복을 못 쟀으면 한쪽 60ms 로 친다
  wall = 50_500; a.duel({ k: "m", p: 5, w: 0, n: 50, h: 1, l: 0, e: 600, t: B }, 0, known); // 이 말은 더 늦게 왔다(지연 큼)
  assert.equal(a.theirMotionAt, 50_000 - 360);
  wall = 51_000; a.duel({ k: "m", p: 6, w: 0, n: 0, h: 0, l: 0, e: 100, t: B }, 0, known); // 새 단계
  assert.equal(a.theirMotionAt, 51_000 - 160);
});

test("핑 · 시작 신호 · 몸짓의 새 칸은 모양을 본다 · 화면 숫자가 바뀌는 때", () => {
  assert.deepEqual(readDuel({ k: "g", e: 1200 }, known), { k: "g", e: 1200 }); assert.deepEqual(readDuel({ k: "g", e: -5 }, known), { k: "g" });
  assert.deepEqual(readDuel({ k: "p", q: 123 }, known), { k: "p", q: 123 }); assert.equal(readDuel({ k: "p", q: "x" }, known), null);
  assert.deepEqual(readDuel({ k: "q", q: 1, e: -1 }, known), { k: "q", q: 1, e: -1 }); assert.equal(readDuel({ k: "q", q: 1, e: -2 }, known), null);
  assert.equal((readDuel({ k: "m", p: 1, w: 0, n: 0, h: 0, l: 0, e: 9e9 }, known) as { e?: number }).e, undefined);
  const a = new Duel(A); a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 10_000 };
  assert.equal(a.edgeIn(10_000 + 1300), 700); assert.equal(a.edgeIn(10_000 + 2000), 1000);
  a.state = { k: "idle" }; assert.equal(a.edgeIn(0), null);
});

test("끝나기 1초 전에 그만두면 두 쪽 다 무효 — 끝을 다 채운 뒤 나간 것만 결과로 닫는다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); let now = 0;
  a.ask(B, now); n.step(now); b.answer(true, now); for (let i = 0; i < 6; i++) { now += 200; n.step(now); }
  now += COUNT_S * 1000 + 50; n.step(now); a.caught({ family: "carp", cm: 30 }, now); n.step(now);
  now = (st(b) as { from: number }).from + DUEL_S * 1000 - 1000; b.quit(now); n.step(now);
  assert.equal(done(b)?.result, "void"); assert.equal(done(b)?.why, "quit");
  assert.equal(done(a)?.result, "void"); assert.equal(done(a)?.why, "left");
});

test("시작 신호를 모두 잃어도 받은 쪽은 핑 답으로 셈 · 겨루기에 들어간다 — '연결 실패'가 아니다(2026-12-22)", () => {
  for (let seed = 1; seed <= 8; seed++) {
    const a = new Duel(A), b = new Duel(B), n = lagNet(a, b, { base: 80, jit: 120, seed, mute: (m, from) => from === a && m.k === "g" });
    a.ask(B, n.now(a)); n.flush(a); n.run(12000, () => { if (st(b).k === "asked") { b.answer(true, n.now(b)); n.flush(b); } });
    assert.equal(st(a).k, "play"); assert.equal(st(b).k, "play", `${seed}: 받은 쪽도 겨루는 중`);
    assert.ok(Math.abs(n.real(a, playFrom(a)) - n.real(b, playFrom(b))) < 150, `${seed}: 시작 어긋남`);
  }
});

test("12초 안에 두 사람 채널이 안 붙으면 한 번 새로 열고 12초 더 기다린다(2026-12-22)", () => {
  const a = new Duel(A); a.ask(B, 0); a.room({ k: "d", a: "yes", t: B, to: A, id: (st(a) as { id: string }).id }, 100, true, () => true);
  assert.equal(st(a).k, "linking"); a.out.splice(0);
  a.tick(100 + LINK_MS + 1); assert.equal(st(a).k, "linking", "첫 12초 끝 — 아직 연결 중");
  assert.ok(a.out.some((o) => "open" in o), "채널을 새로 연다");
  a.tick(100 + LINK_MS * 2 - 100); assert.equal(st(a).k, "linking");
  a.tick(100 + LINK_MS * 2 + 2); assert.equal(done(a)?.why, "link");
});

test("겨루기 시작 전에 바늘에 건 물고기는 세지 않는다 · 시작 뒤에 건 것만(2026-12-22)", () => {
  const a = new Duel(A); a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 10_000 };
  assert.equal(a.caught({ family: "carp", cm: 40 }, 12_000, 9_000), false, "시작 1초 전에 걸었다");
  assert.equal(a.score().mine.n, 0);
  assert.equal(a.caught({ family: "carp", cm: 30 }, 13_000, 10_500), true, "시작 뒤에 걸었다");
  assert.equal(a.caught({ family: "carp", cm: 20 }, 14_000), true, "건 때를 모르면(옛 길) 센다");
  assert.equal(a.score().mine.n, 2);
});

/* 상대가 든 물고기(2026-12-28) — 예전엔 상대 쪽 반이 배와 자세만 그려, 물고기를 낚아도 빈손을 들고 서 있었다 */
const PH = ["idle", "power", "fly", "wait", "bite", "fight", "landed", "lost"];
const foe = () => {
  const a = new Duel(A); a.state = { k: "play", id: "abcdefghij", peer: B, host: true, from: 0 }; let now = 0;
  return { a, act: (p: string) => { now += 500; a.duel({ k: "m", p: PH.indexOf(p), w: 0, n: 0, h: 0, l: 0, e: 0, t: B }, now, known); }, got: (i: number, f: string, cm = 20, s?: string) => { now += 10; a.duel(s ? { k: "c", i, f, s, cm, t: B } : { k: "c", i, f, cm, t: B }, now, known); } };
};

test("상대가 낚은 물고기 — 몸짓보다 먼저 와도 늦게 와도 그 물고기를 들고, 같은 객체로 남는다", () => {
  const { a, act, got } = foe(); assert.equal(a.theirFish(), null);
  act("power"); act("fight"); got(0, "carp", 40, "carp"); assert.equal(a.theirFish()?.family, "carp"); assert.equal(a.theirFish()?.species, "carp"); assert.equal(a.theirFish()?.cm, 40);
  act("landed"); const one = a.theirFish(); assert.equal(one?.i, 0); act("landed"); got(0, "trout"); assert.equal(a.theirFish(), one, "같은 번호가 또 와도 그대로 — 모델을 다시 받지 않는다");
  act("idle"); assert.equal(a.theirFish(), null, "내려놓았다");
  act("power"); act("fly"); act("wait"); act("fight"); act("landed"); assert.equal(a.theirFish(), null, "아직 모른다"); got(1, "trout"); assert.equal(a.theirFish()?.family, "trout", "들고 있는 동안 늦게 온 소식");
});

test("상대가 쓰레기를 건지면 지난 물고기를 다시 들지 않는다 — 말이 버려져도", () => {
  const { a, act, got } = foe(); act("fight"); got(0, "carp"); act("landed"); assert.ok(a.theirFish());
  act("power"); act("fight"); act("landed"); assert.equal(a.theirFish(), null, "'낚았다'가 안 온 판");
  act("fight"); got(1, "carp"); act("landed"); act("fight"); assert.equal(a.theirFish(), null, "사이 단계가 다 버려져도 다음 힘겨루기에서 비운다"); act("landed"); assert.equal(a.theirFish(), null);
  act("fight"); got(2, "carp"); act("lost"); assert.equal(a.theirFish(), null, "놓쳤다");
  act("idle"); got(3, "trout"); act("idle"); assert.equal(a.theirFish(), null, "내려놓은 뒤 늦게 온 소식은 점수만");
  act("power"); act("wait"); got(4, "trout"); act("fight"); act("landed"); assert.equal(a.theirFish(), null, "기다리는 동안 늦게 온 지난 물고기를 다음 판에 들지 않는다");
  assert.equal(a.score().theirs.n, 5, "점수는 든 것과 상관없이 다 센다");
});

test("새 대결은 빈손으로 시작한다", () => {
  const a = new Duel(A), b = new Duel(B), n = net(a, b); let now = 1000; a.ask(B, now); n.step(now); b.answer(true, now); for (let i = 0; i < 10; i++) { now += 200; n.step(now); }
  now += COUNT_S * 1000 + 50; n.step(now); b.motion({ phase: "fight", power: 0, tension: 0, hold: true, lean: 0 }, now); b.caught({ family: "carp", cm: 30 }, now); b.motion({ phase: "landed", power: 0, tension: 0, hold: false, lean: 0 }, now); n.step(now);
  assert.equal(a.theirFish()?.family, "carp"); a.quit(now); n.step(now); a.reset(); b.reset(); now += 60_000;
  assert.ok(a.ask(B, now)); n.step(now); b.answer(true, now); for (let i = 0; i < 6; i++) { now += 200; n.step(now); } assert.equal(st(a).k, "count"); assert.equal(a.theirFish(), null);
});

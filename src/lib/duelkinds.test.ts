import { test } from "node:test";
import assert from "node:assert/strict";
import { BURST_S, clingAt, EEL_TURNS, HOLD_S, KINDS, orderOf, Play, readPlay, stuckOf, TOSS_S, anticOf, type Kind, type PlayMsg, type ReelNow } from "./duelplay.ts";
import { BITE_MIN_MS, charge, idleRound, reelBand, release, stepRound, strike, type Round } from "./voyageround.ts";
import { SPOTS, rollCatch, startSpin, type FishCatch } from "./fishing.ts";

/* 대결에서 던지는 것 넷(2026-12-29) — 문어 · 게 · 리본장어 · 가시복. 릴에 하는 방해가 물고기를 놓치는 까닭이 되면 안 된다 */
const TAU = Math.PI * 2, ID = "aaaaaaaaaa";
const pair = () => { const a: PlayMsg[] = [], b: PlayMsg[] = [], A = new Play((m) => a.push(m)), B = new Play((m) => b.push(m)); A.start(ID, "reef", 0, true); B.start(ID, "reef", 1, true); return { A, B, a, b }; };
const fish = (spot: number, seed: number): FishCatch => rollCatch(SPOTS[Math.min(spot, SPOTS.length - 1)], 5, 0.7, seed, { bait: 0 });

test("차례 — 대결마다 네 가지가 한 번씩, 두 사람의 첫 던지기는 서로 다르다", () => {
  const first = new Set<string>();
  for (let i = 0; i < 60; i++) { const id = `duel${i}xyzab`, o = orderOf(id); assert.deepEqual([...o].sort(), [...KINDS].sort()); first.add(o[0]); const A = new Play(() => {}), B = new Play(() => {}); A.start(id, "reef", 0, true); B.start(id, "reef", 1, true); assert.notEqual(A.bag[0], B.bag[0]); A.gain(); assert.equal(A.bag.length, 2); assert.notEqual(A.bag[0], A.bag[1]); }
  assert.equal(first.size, KINDS.length, "늘 같은 것으로 시작하지 않는다");
});

test("옛 앱과는 문어만 — 말에도 새 칸이 없다", () => {
  const said: PlayMsg[] = [], p = new Play((m) => said.push(m)); p.start(ID, "reef"); assert.deepEqual(p.bag, ["ink"]); p.toss(10); assert.deepEqual(said[0], { k: "i", n: 1, e: 10000 });
  p.hear({ k: "i", n: 1, e: 12000, x: "eel" }, 12.1); assert.equal(p.inn?.kind, undefined, "넷을 안 쓰는 판이면 무엇이 와도 문어로"); p.wiped(12 + TOSS_S + 1); assert.deepEqual(said.at(-1), { k: "b", n: 1, w: 1 });
  assert.deepEqual(readPlay({ k: "i", n: 1, e: 5, x: "whale" }), { k: "i", n: 1, e: 5 }, "모르는 것도 문어로"); assert.deepEqual(readPlay({ k: "i", n: 1, e: 5, x: "crab" }), { k: "i", n: 1, e: 5, x: "crab" });
});

test("두 화면이 같다 — 던진 것 · 붙은 때 · 뗀 때가 받은 시각이 아니라 대결 시계로 맞는다", () => {
  for (const kind of KINDS) {
    const { A, B, a, b } = pair(); A.bag = [kind]; assert.ok(A.toss(20)); B.hear(a[0], 20.3); const hit = 20 + TOSS_S;
    for (const T of [hit + 0.1, hit + 2]) assert.deepEqual(clingAt(A.onThem(T), T), clingAt(B.onMe(T), T));
    const T0 = hit + (kind === "puff" ? HOLD_S.puff - 0.02 : 2.5); assert.ok(B.wiped(T0)); assert.ok(!B.wiped(T0 + 0.1), "한 번만"); A.hear(b.at(-1)!, T0 + 0.35);
    for (const T of [T0 + 0.4, T0 + 0.8]) { assert.deepEqual(clingAt(A.onThem(T), T), clingAt(B.onMe(T), T), `${kind} 뗀 뒤`); assert.equal(clingAt(B.onMe(T), T)?.wiped, true); }
  }
});

test("붙어 있는 것은 다음 것이 닿을 때 갈린다 — 날아오는 동안 먼저 사라지지 않는다", () => {
  const { A, B, a } = pair(); A.bag = ["crab", "eel"]; A.toss(20); B.hear(a[0], 20.1); const next = 20 + TOSS_S + 1.5; assert.ok(!A.toss(next - 0.3), "맞은 몸짓이 도중에 끊기지 않게"); assert.ok(A.toss(next)); B.hear(a.at(-1)!, next + 0.1);
  for (const p of [B.onMe(next + 1), A.onThem(next + 1)]) assert.equal(p?.kind, "crab"); for (const p of [B.onMe(next + TOSS_S), A.onThem(next + TOSS_S)]) assert.equal(p?.kind, "eel");
  const { A: C, B: D, a: c } = pair(); C.bag = ["crab", "eel"]; C.toss(20); D.hear(c[0], 20.1); C.toss(next); D.hear(c.at(-1)!, next + 0.1); assert.equal(D.block(next + 1), "ok"); assert.equal(D.onMe(next + TOSS_S)?.kind, "crab", "막은 것은 앞의 것을 밀어내지 않는다"); assert.ok(D.bag.includes("eel"), "막은 것은 그대로 내 것");
  assert.equal(stuckOf(null, null, 1), null);
});

const NOW: ReelNow = { depth: 0.6, lo: 1, busy: false, stall: 0 };
const stuck = (kind: Kind) => { const { A, B, a } = pair(); A.bag = [kind]; B.feel(1); A.toss(20); B.hear(a[0], 20.1); return { B, hit: 20 + TOSS_S }; };
/** rps 로 sec 초 돌린다 — 나온 감은 · 푼 바퀴 */
const wind = (B: Play, from: number, sec: number, rps: number, w: ReelNow | null = NOW, back = false) => { let s = 0, b = 0, T = from; for (; T < from + sec - 1e-9; T += 1 / 60) { const d = (rps * TAU) / 60, [x, y] = B.turn(T, 1 / 60, back ? 0 : d, back ? d : 0, w); s += x / TAU; b += y / TAU; } return { s: s / sec, b: b / sec, T }; };

test("게 — 무겁다: 같은 빠르기로는 모자라고, 더 빨리 돌리면 감긴다", () => {
  const { B, hit } = stuck("crab"); wind(B, hit - 1, 1, 1.3); assert.ok(wind(B, hit, 1.5, 1.3).s < 0.9); assert.ok(wind(B, hit + 1.5, 1.5, 2.1).s > 1.2); B.wiped(hit + 3); assert.ok(Math.abs(wind(B, hit + 3, 1, 1.3).s - 1.3) < 1e-6, "떼면 바로 가볍다");
});

test("장어 — 감던 쪽은 헛돌고 반대로 돌려야 감긴다. 거꾸로 세 바퀴면 풀리고, 풀린 순간 줄이 도로 풀려 나가지 않는다", () => {
  for (const was of [1, -1] as const) {
    const { B, hit } = stuck("eel"); B.feel(0); B.feel(was); wind(B, hit - 1, 1, 1.3); assert.equal(B.eelNow(hit + 0.1)?.good, was === 1 ? -1 : 1);
    const slip = wind(B, hit + 0.1, 1.5, 1.3); assert.ok(slip.s < 0.8 && slip.b === 0, "헛돈다 — 풀려 나가지는 않는다"); assert.equal(B.eelNow(hit + 1.6)?.k, 0);
    B.feel(was === 1 ? -1 : 1); const good = wind(B, hit + 1.6, 1, 1.3, NOW, true); assert.ok(Math.abs(good.s - 1.3) < 1e-6 && good.b === 0, "거꾸로 돌리면 그대로 감긴다"); assert.ok((B.eelNow(hit + 2.6)?.k ?? 0) > 0.4);
    const rest = wind(B, hit + 2.6, 2, 1.3, NOW, true); assert.ok(B.onMe(hit + 4.6)?.wipe !== null, "풀렸다"); assert.ok(rest.b === 0 && Math.abs(rest.s - 1.3) < 1e-6);
    B.feel(was); assert.ok(Math.abs(wind(B, hit + 4.6, 0.5, 1.3).s - 1.3) < 1e-6, "원래대로 돌려도 바로 감긴다");
  }
  const { B, hit } = stuck("eel"); B.feel(0); wind(B, hit - 1, 1, 1.2); wind(B, hit, 5.2, 1.2); assert.ok(B.onMe(hit + 5.3)?.wipe !== null, "자판(도는 쪽이 없다)으로도 풀린다"); assert.ok(EEL_TURNS >= 2 && EEL_TURNS <= 4);
});

test("먹물은 감기를 건드리지 않는다 — 파고드는 동안에도", () => {
  const { B, hit } = stuck("ink"); const x = wind(B, hit + 0.5, 0.3, 1.3, { ...NOW, busy: true, dive: true }); assert.ok(Math.abs(x.s - 1.3) < 1e-6 && x.b === 0);
});

test("장어 — 시킨 대로 거꾸로 돌리다 물고기가 파고들어도 줄이 풀려 나가지 않는다(깊이를 더 내주던 흠)", () => {
  const { B, hit } = stuck("eel"); wind(B, hit - 1, 1, 1.3); B.eelNow(hit + 0.1); B.feel(-1); const dive = wind(B, hit + 0.2, 1, 1.2, { ...NOW, busy: true, dive: true }, true); assert.deepEqual([dive.s, dive.b], [0, 0], "멈춘 손으로 친다"); assert.ok((B.eelNow(hit + 1.2)?.k ?? 0) > 0.35, "바퀴는 센다");
  const warn = wind(B, hit + 1.2, 0.5, 1.2, { ...NOW, busy: true }, true); assert.ok(Math.abs(warn.s - 1.2) < 1e-6 && warn.b === 0, "낌새 때는 그대로 감긴다");
});

test("가시복 — 부푸는 동안은 그대로 감기고, 못 누르면 터져 줄이 풀린다. 세 번 누르면 없던 일", () => {
  const { B, hit } = stuck("puff"); assert.ok(Math.abs(wind(B, hit, HOLD_S.puff - 0.05, 1.3).s - 1.3) < 1e-6); const pop = wind(B, hit + HOLD_S.puff + 0.01, BURST_S - 0.05, 1.3); assert.ok(pop.s === 0 && pop.b > 2); assert.ok(Math.abs(wind(B, hit + HOLD_S.puff + BURST_S + 0.02, 0.5, 1.3).s - 1.3) < 1e-6);
  const { B: C } = stuck("puff"); C.wiped(hit + 2); assert.equal(wind(C, hit + 2, 4, 1.3).b, 0); assert.equal(anticOf(hit + HOLD_S.puff + 0.2, null, C.inn, new Map()), null); assert.equal(anticOf(hit + HOLD_S.puff + 0.2, null, B.inn, new Map())?.k, "burst");
});

test("방해가 손을 뗀다 — 파고드는 동안 · 손이 멈췄을 때 · 오래 못 나아갔을 때", () => {
  for (const kind of ["crab", "eel", "puff"] as const) {
    const at = kind === "puff" ? HOLD_S.puff + 0.1 : 0.3, { B, hit } = stuck(kind); const busy = wind(B, hit + at, 0.5, 1.3, { ...NOW, busy: true }); assert.ok(Math.abs(busy.s - 1.3) < 1e-6 && busy.b === 0, `${kind} 파고들 낌새 때는 그대로`);
    assert.deepEqual((({ s, b }) => ({ s, b }))(wind(B, hit + at, 0.3, 1.3, { ...NOW, busy: true, dive: true })), { s: 0, b: 0 }, `${kind} 붙어 있는 동안 파고들면 멈춘 손 — 싸움이 길어진 만큼 줄이 더 끊기지 않게`);
    const rest = wind(B, hit + at, 0.5, 0); assert.equal(rest.s, 0, `${kind} 감는 양을 지어내지 않는다`); const tired = wind(B, hit + at, 0.5, 1.3, { ...NOW, stall: 9 }); assert.ok(Math.abs(tired.s - 1.3) < 1e-6);
  }
});

/** 같은 물고기 · 같은 손으로 한 판 — kind 를 at 초에 맞는다(null 이면 안 맞는다) */
type Hand = (r: Round, T: number) => number;
const green: Hand = (r) => { const b = reelBand(r); return (b.lo + b.hi) / 2; }, careful: Hand = (r, T) => ((r.deep?.diveLeft ?? 0) > 0 ? 0 : green(r, T)), eager: Hand = (r) => ((r.deep?.diveLeft ?? 0) > 0 ? 0 : (r.deep?.tension ?? 0) > 0.7 ? 0.6 : reelBand(r).hi + 0.25);
function fight(d: number, seed: number, hand: Hand, kind: Kind | null, at: number, again: boolean) {
  const c = fish(d, seed); let r = release(charge(idleRound()), { rod: 0, power: 4, aim: 0, seed, waitScale: 1, spin: startSpin(), flick: 0 }), g = 0;
  while (r.phase !== "bite" && g++ < 1800) r = stepRound(r, 1 / 30, { hold: false, lean: 0, catch: c, line: 4 }); r = strike(stepRound(r, BITE_MIN_MS / 1000 + 0.02, { hold: false, lean: 0, catch: c, line: 4 }), c, { power: 4, line: 4 }); if (r.phase !== "fight") return null;
  const { A, B, a } = pair(), t0 = 20 + TOSS_S - at; if (kind) { A.bag = again ? [kind, kind] : [kind]; A.toss(20); B.hear(a[0], 20.05); } B.feel(1);
  let t = 0; const dt = 1 / 60; for (; t < 60 && r.phase === "fight"; t += dt) {
    const T = t0 + t; if (again && kind && !B.inn0 && T > 23.3) { A.toss(T); B.hear(a.at(-1)!, T); }
    const ang = hand(r, t) * TAU * dt, [s, b] = B.turn(T, dt, ang, 0, r.deep ? { depth: r.deep.depth, lo: reelBand(r).lo, busy: r.deep.diveLeft > 0 || r.deep.warnLeft > 0, dive: r.deep.diveLeft > 0, stall: r.stall ?? 0 } : null);
    r = stepRound(r, dt, { hold: true, lean: 0, catch: c, line: 4, spin: s, back: b });
  }
  return { r, t };
}
/* 공격은 시간만 빼앗는다. '초록'은 파고드는 동안에도 안 멈추는 손이라 공격이 없어도 줄이 자주 끊긴다 — 그 손도 공격 때문에 더 놓치지는 않아야 한다(2026-12-29 에 재 보니 게 · 장어가 붙으면 놓치는 판이 62% 에서 95% 로 늘어 있었다) */
test("파고들 때 멈추는 손은 공격 때문에 물고기를 놓치지 않는다(계속 감는 손은 8%p 안) — 같은 물고기 · 같은 손으로 견줘서. 아무것도 떼지 않고 두 번 이어 맞아도", () => {
  const bad: string[] = [], deaf = { base: 0, baseLost: 0, n: 0, lost: 0 }; let n = 0, lost = 0; const slow: Record<string, number[]> = {};
  for (const [name, hand] of [["초록", green], ["멈출 때 멈춤", careful], ["빠르게", eager]] as const) for (const d of [0, 5, 10, 15]) for (let seed = 1; seed <= (name === "초록" ? 22 : 6); seed++) {
    const base = fight(d, seed, hand, null, 0, false), stops = name !== "초록"; if (!base) continue; const kept = base.r.phase === "landed"; if (!kept) lost++; if (!stops) { deaf.base++; if (!kept) deaf.baseLost++; } else if (!kept) continue;
    for (const kind of ["crab", "eel", "puff"] as const) for (const at of [0.2, 2, 5]) for (const again of [false, true]) {
      const x = fight(d, seed, hand, kind, at, again), ok = x?.r.phase === "landed"; n++; if (!stops) { deaf.n++; if (!ok) deaf.lost++; }
      if (!ok && (stops || x?.r.why !== "snapped")) bad.push(`${name} 낚시터 ${d} 씨앗 ${seed} ${kind} ${at}초${again ? " 두 번" : ""} → ${x?.r.phase}/${x?.r.why}`); if (x && kept && ok && !again) (slow[kind] ??= []).push(x.t - base.t);
    }
  }
  if (process.env.SHOW) console.log(n, "판 · 원래 놓친 판", lost, JSON.stringify(deaf), Object.fromEntries(Object.entries(slow).map(([k, v]) => [k, `평균 +${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}초 · 많아야 +${Math.max(...v).toFixed(1)}`])));
  assert.ok(deaf.base >= 50 && deaf.lost / deaf.n < deaf.baseLost / deaf.base + 0.08, `신호를 무시하는 손도 공격이 없을 때보다 더 놓치지 않는다 ${JSON.stringify(deaf)}`);
  assert.ok(n > 200, `견준 판이 너무 적다 ${n}`); assert.deepEqual(bad.slice(0, 12), [], `${bad.length} / ${n}`);
  for (const k of ["crab", "eel", "puff"]) assert.ok(slow[k].reduce((a, b) => a + b, 0) / slow[k].length > 0.4, `${k} 가 진짜로 방해한다`);
});

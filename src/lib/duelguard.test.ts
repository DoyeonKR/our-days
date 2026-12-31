/* 튕겨 쳐내기(2026-12-29 · lib/duelguard) 잠금 — 기회는 한 번 · 마구 튕기면 안 막힌다 · 두 폰이 같은 쪽으로 휘는 것을 본다 · 소식이 맞기 전에 닿는다 · 어려운 정도 */
import test from "node:test";
import assert from "node:assert/strict";
import { BACK, bendAt, FLICK_MS, Flicks, guardOf, judge, LATE_S, NOTICE_S, TIMING, type Dir, type Guard } from "./duelguard.ts";
import { HOLD_S, KINDS, Play, readPlay, TOSS_S, tossAt, type Kind } from "./duelplay.ts";
import { readDuel } from "./seaduel.ts";

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const each = (f: (g: Guard, kind: Kind) => void, n = 60) => { for (const kind of KINDS) { const r = rng(kind.length * 977 + 5); for (let i = 0; i < n; i++) f(guardOf(r, kind), kind); } };

test("때 — 화살표가 뜨고 금빛까지 넉넉하고, 막았다는 소식은 맞기 0.2초 앞에 끝난다", () => {
  for (const k of KINDS) { const t = TIMING[k]; assert.ok(t.show > NOTICE_S && t.show < t.from && t.from <= t.best[0] && t.best[0] < t.best[1] && t.best[1] <= t.to, k); assert.ok(TOSS_S - t.to >= 0.2 - 1e-9, `${k} 늦게 정해지면 상대 화면에서 맞았다가 뒤집힌다`); assert.ok(t.best[0] - t.show >= 0.35 && t.to - t.show - LATE_S >= 0.45, `${k} 볼 틈`); }
});

test("넷이 서로 다르다 — 게는 마주 보지 않는 두 쪽, 장어는 화살표와 거꾸로, 복어는 금빛 때에만", () => {
  const seen: Record<string, Set<string>> = {}; each((g, k) => { (seen[k] ??= new Set()).add(g.way.join()); assert.equal(g.way.length, k === "crab" ? 2 : 1); assert.ok(!g.way.includes("down"), "아래로는 안 튕긴다"); if (k === "crab") assert.ok(g.way[1] !== g.way[0] && g.way[1] !== BACK[g.way[0]]); if (k === "eel") assert.deepEqual(g.arrows, [BACK[g.way[0]]]); else assert.deepEqual(g.arrows, g.way); });
  for (const k of KINDS) assert.ok(seen[k].size >= 3, `${k} 늘 같은 쪽이면 외운다`);
  assert.deepEqual([TIMING.puff.from, TIMING.puff.to], [...TIMING.puff.best]);
});

test("가리기 — 이르면 · 다른 쪽이면 · 늦으면 끝, 금빛이면 받아 내고 그 밖엔 쳐내기", () => {
  each((g, k) => {
    const mid = (g.best[0] + g.best[1]) / 2, bad = (["left", "up", "right", "down"] as Dir[]).filter((d) => d !== g.way[0]);
    assert.equal(judge(g, 0, g.way[0], NOTICE_S - 0.01), "wait"); assert.equal(judge(g, 0, g.way[0], g.show - 0.01), "early"); for (const d of bad) assert.equal(judge(g, 0, d, mid), "wrong"); assert.equal(judge(g, 0, g.way[0], g.to + 0.01), "late");
    if (k === "crab") { assert.equal(judge(g, 0, g.way[0], g.show + 0.05), "next"); assert.equal(judge(g, 1, g.way[1], mid), "caught"); assert.equal(judge(g, 1, g.way[1], g.from + 0.02), "away"); } else { assert.equal(judge(g, 0, g.way[0], mid), "caught"); assert.equal(judge(g, 0, g.way[0], g.from - 0.01), "early"); if (k !== "puff") assert.equal(judge(g, 0, g.way[0], g.from + 0.01), "away"); }
  }, 12);
});

test("휘는 길 — 끊기지 않고, 닿는 자리는 그대로고, 튕길 쪽으로 화면 안에서 휜다(장어는 반대로 가는 척한다)", () => {
  each((g, k) => {
    let last: [number, number] = [0, 0]; for (let t = 0; t <= TOSS_S + 1e-9; t += 0.01) { const b = bendAt(g, t, TOSS_S); assert.ok(Math.hypot(b[0] - last[0], b[1] - last[1]) < 0.04, `${k} ${t.toFixed(2)}`); last = b; }
    assert.deepEqual(tossAt(TOSS_S, "to", g), tossAt(TOSS_S, "to")); assert.deepEqual(tossAt(0.9, "from", g), tossAt(0.9, "from"), "던진 쪽 반쪽에서는 안 휜다");
    const u = k === "crab" ? 0.75 : k === "eel" ? 0.68 : 0.5, b = bendAt(g, g.show + (TOSS_S - g.show) * u, TOSS_S), d = g.way.at(-1)!; assert.ok(d === "left" ? b[0] < -0.15 : d === "right" ? b[0] > 0.15 : b[1] > 0.12, `${k} ${d}`);
    if (k === "eel") { const e = bendAt(g, g.show + (TOSS_S - g.show) * 0.18, TOSS_S), a = g.arrows[0]; assert.ok(a === "left" ? e[0] < -0.1 : a === "right" ? e[0] > 0.1 : e[1] < -0.05, "먼저 화살표 쪽으로 가는 척"); }
    for (let t = 1; t <= TOSS_S; t += 0.05) { const p = tossAt(t, "to", g)!; assert.ok(p.x > 0.05 && p.x < 1.1 && p.v < 0.95, `${k} 화면 밖 ${p.x} ${p.v}`); }
  }, 20);
});

test("손가락 — 빠르게 튕긴 것만 · 이어서 두 번도 · 톡 누르기 · 천천히 밀기 · 되돌아오기는 아니다", () => {
  const go = (pts: [number, number, number][]) => { const f = new Flicks(), out: Dir[] = []; f.down(1, ...pts[0]); for (const p of pts.slice(1)) { const d = f.move(1, ...p); if (d) out.push(d); } return out; };
  const line = (x0: number, y0: number, dx: number, dy: number, t0: number, ms: number, n = 6): [number, number, number][] => Array.from({ length: n }, (_, i) => [x0 + (dx * (i + 1)) / n, y0 + (dy * (i + 1)) / n, t0 + (ms * (i + 1)) / n]);
  assert.deepEqual(go([[100, 100, 0], ...line(100, 100, -60, 6, 0, 80)]), ["left"]); assert.deepEqual(go([[100, 100, 0], ...line(100, 100, 4, -60, 0, 80)]), ["up"]); assert.deepEqual(go([[100, 100, 0], ...line(100, 100, 50, 5, 300, 90)]), ["right"], "누른 채 기다렸다 튕겨도 된다");
  assert.deepEqual(go([[100, 100, 0], [102, 101, 20], [103, 99, 50]]), []); assert.deepEqual(go([[100, 100, 0], ...line(100, 100, -60, 0, 0, FLICK_MS * 4, 20)]), []);
  assert.deepEqual(go([[100, 100, 0], ...line(100, 100, -50, 0, 0, 70), ...line(50, 100, 60, 0, 120, 80)]), ["left"], "되돌아오는 손가락"); assert.deepEqual(go([[100, 100, 0], ...line(100, 100, -50, 0, 0, 70), ...line(50, 100, 3, -60, 100, 80)]), ["left", "up"], "게 — 떼지 않고 이어서");
  const f = new Flicks(); assert.equal(f.move(9, 0, 0, 0), null); assert.equal(f.has(9), false);
});

const toss = (kind: Kind, n = 1, id = "aaa1bbb2"): Play => { const p = new Play(() => {}); p.start(id, "harbor", 0, true, true); p.hear({ k: "i", n, e: 20000, ...(kind === "ink" ? {} : { x: kind }) }, 20.05); return p; };

test("기회는 던져 온 것마다 한 번 — 헛치면 그대로 맞고, 누르기로는 안 막히고, 쳐내기만 하면 내 것이 되지 않는다", () => {
  for (const k of KINDS) {
    const mk = () => toss(k), g = mk().inn!.guard!, mid = 20 + (g.best[0] + g.best[1]) / 2, octo = mk().octo;
    const bad = mk(); assert.equal(bad.block(mid), "wait"); assert.equal(bad.flick(BACK[g.way[0]], 20 + g.show + 0.1), "wrong"); assert.equal(bad.threat(mid), "late"); assert.equal(bad.flick(g.way[0], mid), "wait", "두 번째 기회는 없다"); assert.equal(bad.inn!.block, null); assert.equal(bad.onMe(20 + TOSS_S + 0.1)?.kind ?? "ink", k);
    const good = mk(); let r = good.flick(g.way[0], k === "crab" ? 20 + g.show + 0.1 : mid); if (k === "crab") { assert.equal(r, "next"); assert.equal(good.stepOf(good.inn), 1); r = good.flick(g.way[1], mid); } assert.equal(r, "caught"); assert.equal(good.octo, octo + 1); assert.equal(good.inn!.away, undefined);
    if (k === "puff") continue; const off = mk(); r = off.flick(g.way[0], 20 + (k === "crab" ? g.show + 0.05 : g.from + 0.02)); if (k === "crab") r = off.flick(g.way[1], 20 + g.from + 0.05); assert.equal(r, "away"); assert.equal(off.octo, octo, "받지 못했으니 내 것이 아니다"); assert.equal(off.inn!.away, true);
  }
});

test("늦게 닿은 소식 — 화살표가 뜬 지 0.1초가 넘었으면 빗나간 것으로 친다", () => {
  for (const k of KINDS) for (const [late, dud] of [[LATE_S - 0.02, undefined], [LATE_S + 0.02, true]] as const) { const p = new Play(() => {}); p.start("aaa1bbb2", "harbor", 0, true, true); p.hear({ k: "i", n: 1, e: 20000, ...(k === "ink" ? {} : { x: k }) }, 20 + TIMING[k].show + late); assert.equal(p.inn!.dud, dud, `${k} ${late}`); }
});

test("말 — 헛친 쪽 · 쳐낸 때를 읽고, 이상한 값은 버린다", () => {
  assert.deepEqual(readPlay({ k: "b", n: 2, e: 21300, g: 1 }), { k: "b", n: 2, e: 21300, g: 1 }); assert.deepEqual(readPlay({ k: "b", n: 2, e: 21300, g: 2, d: 2 }), { k: "b", n: 2, e: 21300, g: 2, d: 2 }); assert.deepEqual(readPlay({ k: "b", n: 2, g: 2, d: 99 }), { k: "b", n: 2, g: 2, d: 0 }); assert.deepEqual(readPlay({ k: "b", n: 2, g: 7 }), { k: "b", n: 2 });
});

test("표가 다른 앱과는 튕기지 않는다 — 2026-12-31 전의 표(f: 1)는 모르는 것으로 치고, 둘 다 누르기로 막는다", () => {
  const read = (f: number) => { const m = readDuel({ k: "g", e: 0, v: "harbor", a: 1, f }, () => true); return m?.k === "g" ? m.f : null; };
  assert.equal(read(2), 2); assert.equal(read(1), undefined); assert.equal(read(3), undefined);
});

/* 손 모형 — 사람을 잰 것이 아니라 가정이다(방향을 보고 고르는 데 0.43초 · 릴을 감으며 하는 몫 0.08 · 튕기고 화면에 닿는 데 0.15). 값을 바꾸면 난이도가 얼마나 움직이는지 보려는 자 */
function hand(kind: Kind, h: { rt: number; sd: number; dual: number; err: number; rev: number; revErr: number; two: number; aim: number }, n = 6000): number {
  const u = rng(31 + kind.length), g = (m: number, d: number) => m + d * Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(6.283185 * u()); let ok = 0;
  for (let i = 0; i < n; i++) { const G = guardOf(u, kind), pick = (d: Dir, e: number): Dir => (u() < e ? "down" : d); let t = G.show + Math.max(0.2, g(h.rt + h.dual, h.sd)) + 0.15 + (kind === "eel" ? h.rev : 0); if (kind === "puff") t = Math.max(t, g((G.best[0] + G.best[1]) / 2 + 0.01, h.aim)); let r = judge(G, 0, pick(G.way[0], kind === "eel" ? h.revErr : h.err), t); if (r === "next") r = judge(G, 1, pick(G.way[1], h.err), t + Math.max(0.1, g(h.two, 0.05))); if (r === "caught" || r === "away") ok++; }
  return ok / n;
}
/* 2026-12-31 목표를 옮겼다 [사용자: "대결시막는게 너무 어려워 난이도 조금만 내려줘"] — 둘에 하나쯤 막는 손이 '보통'에서 '조금 느린 손'이 됐다 */
test("어려운 정도 — 조금 느린 손이 둘에 하나쯤, 보통 손은 넷에 셋쯤, 익숙한 손은 열에 여덟 넘게, 마구 튕기면 하나도 못 막는다", () => {
  const all = (h: Parameters<typeof hand>[1]) => KINDS.map((k) => hand(k, h)), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const mid = all({ rt: 0.43, sd: 0.08, dual: 0.08, err: 0.06, rev: 0.15, revErr: 0.16, two: 0.24, aim: 0.075 }), pro = all({ rt: 0.36, sd: 0.06, dual: 0.03, err: 0.03, rev: 0.07, revErr: 0.06, two: 0.18, aim: 0.05 }), under = all({ rt: 0.48, sd: 0.09, dual: 0.1, err: 0.08, rev: 0.17, revErr: 0.18, two: 0.27, aim: 0.1 });
  assert.ok(mean(under) > 0.42 && mean(under) < 0.56, `조금 느린 손 ${mean(under).toFixed(2)}`); for (const [i, k] of KINDS.entries()) assert.ok(under[i] > 0.35 && under[i] < 0.64, `조금 느린 손 ${k} ${under[i].toFixed(2)}`);
  assert.ok(mean(mid) > 0.7 && mean(mid) < 0.83, `보통 ${mean(mid).toFixed(2)}`); for (const [i, k] of KINDS.entries()) assert.ok(mid[i] > 0.68 && mid[i] < 0.85, `${k} ${mid[i].toFixed(2)}`); assert.ok(mean(pro) > 0.8, `익숙 ${mean(pro).toFixed(2)}`);
  const u = rng(7); for (const kind of KINDS) for (let i = 0; i < 500; i++) { const p = toss(kind, 1, `id${i}`); for (let t = 20.06; t < 20 + TOSS_S; t += 0.12) p.flick((["left", "up", "right", "down"] as Dir[])[Math.floor(u() * 4)], t); assert.equal(p.inn!.block, null, `${kind} ${i}`); }
  assert.ok(Object.values(HOLD_S).every((s) => s <= 7));
});

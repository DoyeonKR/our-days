// 종마다 하나씩 가진 특기(2026-12-28) — 높은 등급엔 빠짐없이 있고, "이미 있다"고 적은 종엔 정말 그 동작이 있다
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FAMILIES } from "../aquarium.ts";
import { anticAt } from "./antics.ts";
import { trickOf } from "./breach.ts";
import { CATCH_UP, GIMMICKS, GIMMICK_KINDS, GIMMICK_MAX, GIMMICK_MIN, OWN, SPOUTS, forcedLag, gimmickAt, gimmickClash, gimmickDur, gimmickFree, gimmickOf, gimmickPose, gimmickText, holdLag, lastGimmicks, newGimmickPose, pathLag, settleOf, spoutOf, trickDue } from "./gimmicks.ts";
import { habitOf } from "./habits.ts";
import { isRider } from "./rider.ts";
import { sleepAt, sleepBlocks } from "./sleep.ts";

const RANK = ["흔함", "보통", "고급", "희귀", "영웅", "전설", "신화", "태초"];
const top = (f: (typeof FAMILIES)[number]) => Math.max(...f.finals.map((x) => RANK.indexOf(x.grade)));
const scene = readFileSync(new URL("./scene.ts", import.meta.url), "utf8");

test("영웅 이상은 한 종도 빠짐없이 특기가 있다", () => {
  const hi = FAMILIES.filter((f) => top(f) >= 4);
  assert.ok(hi.length >= 130, `영웅 이상 ${hi.length}`);
  assert.deepEqual(hi.filter((f) => !gimmickText(f.key)).map((f) => f.key), []);
});

test("표의 종은 모두 있는 종이고, 한 종이 두 곳에 있지 않고, 설명은 짧은 한 줄이다", () => {
  const keys = new Set(FAMILIES.map((f) => f.key));
  for (const k of [...Object.keys(GIMMICKS), ...Object.keys(OWN)]) { assert.ok(keys.has(k), `없는 종 ${k}`); const t = gimmickText(k)!; assert.ok(t.length >= 5 && t.length <= 30, `${k} ${t}`); }
  for (const k of Object.keys(GIMMICKS)) { assert.ok(!Object.hasOwn(OWN, k), `두 번 ${k}`); }
  for (const kind of GIMMICK_KINDS) if (kind !== "clap" && kind !== "blow") assert.ok(Object.values(GIMMICKS).some((g) => g.kind === kind), `아무도 안 쓰는 특기 ${kind}`);
});

test("'이미 있다'고 적은 종엔 정말 그 동작이 있다", () => {
  for (const [k, { ref }] of Object.entries(OWN)) {
    if (ref === "ride") assert.ok(isRider(k), k);
    else if (ref === "trick") assert.ok(trickOf(k), `${k} 재주 없음`);
    else if (ref === "escort") assert.ok(scene.includes(`m.family!=="${k}"`), k);
    else { const h = habitOf(k); assert.ok(h.stand || (h.hug ?? 0) >= 0.25, `${k} 서지 않는다`); }
  }
});

test("바닥에 붙어 사는 종도 특기를 한다 — 바닥이라는 이유로 막지 않고, 내려가기만 하는 특기는 주지 않았다", () => {
  const low = Object.keys(GIMMICKS).filter((k) => habitOf(k).hug !== undefined); assert.ok(low.length > 20);
  for (const k of low) assert.notEqual(GIMMICKS[k].kind, "plunge", `${k} 는 이미 바닥이라 내리꽂기가 안 보인다`);
  assert.ok(!/ground/.test(gimmickFree.toString()));
});

test("시작과 끝은 0 이고 그 사이에 자리가 튀지 않는다", () => {
  const p = newGimmickPose(), q = newGimmickPose(), dt = 1 / 60;
  for (const kind of GIMMICK_KINDS) {
    const d = gimmickDur(kind); assert.ok(d >= 4 && d <= (kind === "lodge" ? 24 : 15), kind); // 수달만 길다 — 가지까지 갔다가 집까지 물고 온다
    let moved = 0;
    for (let s = 0; s <= d + 1e-9; s += dt) {
      gimmickPose(kind, s, p); gimmickPose(kind, s + dt, q);
      for (const f of ["fwd", "side", "lift", "top", "floor"] as const) assert.ok(Math.abs(q[f] - p[f]) < 0.1, `${kind}.${f} @${s.toFixed(2)} ${p[f]} → ${q[f]}`);
      for (const f of ["pitch", "yaw", "roll"] as const) assert.ok(2 * Math.asin(Math.min(1, Math.abs(Math.sin((q[f] - p[f]) / 2)))) < 0.19, `${kind}.${f} @${s.toFixed(2)}`); // 한 바퀴 = 제자리
      for (const f of ["pitch", "yaw", "roll", "fwd", "side", "lift", "top", "floor", "bend", "jaw", "puff", "face", "steer", "prop", "ring"] as const) assert.ok(Number.isFinite(p[f]), `${kind}.${f}`);
      assert.ok(p.jaw >= 0 && p.jaw <= 1.01 && p.puff > 0.8 && p.puff < 1.5 && p.beat > 0 && p.amp >= 0, `${kind} 범위`);
      moved = Math.max(moved, Math.abs(p.pitch), Math.abs(p.yaw), Math.abs(p.roll), Math.abs(p.fwd), p.top, p.floor, Math.abs(p.bend), p.jaw, Math.abs(holdLag(kind, s)));
    }
    if (kind !== "lodge") assert.ok(moved > 0.25, `${kind} 는 눈에 안 띈다`); // 수달의 길은 lodge.test 가 본다(몸짓이 아니라 자리를 옮긴다)
    // 끝 자세 — 한 바퀴를 돈 몸은 2π 의 배수로 끝난다
    gimmickPose(kind, d - 1e-6, p); const turn = (a: number) => Math.abs(Math.sin(a / 2));
    assert.ok(turn(p.pitch) < 0.02 && turn(p.yaw) < 0.02 && turn(p.roll) < 0.02, `${kind} 돌다 만다`);
    for (const f of ["fwd", "side", "lift", "top", "floor", "bend", "jaw", "sand", "bubble", "spit", "face", "steer", "prop", "ring", "spout"] as const) assert.ok(Math.abs(p[f]) < 0.02, `${kind}.${f} 끝 ${p[f]}`);
    assert.ok(Math.abs(p.puff - 1) < 0.01, `${kind} 크기`);
  }
});

test("저절로 한다 — 개체마다 30 ~ 42초에 한 번, 같은 시각 = 같은 특기", () => {
  // 수달은 뭍에 오르내리는 제 시계로 한다(lodge.test)
  for (const [k, { kind }] of Object.entries(GIMMICKS).filter(([k]) => k !== "otter").slice(0, 40)) for (const id of [3, 71]) {
    const starts = new Set<number>(); let last = -1, gap = 0, naps = 0, asleep = false;
    for (let t = 0; t < 600; t += 0.25) {
      const a = gimmickAt(id, k, t); assert.deepEqual(a, gimmickAt(id, k, t));
      if (a) { if (a.kind !== "blow" || !spoutOf(k)) { assert.equal(a.kind, kind); starts.add(Math.round(a.t0 * 1000)); } last = t; }
      // 자는 동안(sleep.ts, 앞뒤로 겹치는 특기는 건너뛴다)은 쉬는 시간으로 치지 않는다
      else if (sleepBlocks(id, k, t - GIMMICK_MAX / 2, t + GIMMICK_MAX / 2, CATCH_UP)) { if (last >= 0) last = t; if (sleepAt(id, k, t) && !asleep) { asleep = true; naps++; } }
      else { asleep = false; if (last >= 0) gap = Math.max(gap, t - last); }
    }
    assert.ok(naps <= 3 && starts.size >= Math.floor(600 / GIMMICK_MAX) - 1 - 2 * naps && starts.size <= Math.ceil(600 / GIMMICK_MIN) + 1, `${k} ${starts.size} · 잠 ${naps}`);
    assert.ok(gap < 2 * GIMMICK_MAX, `${k} 쉬는 시간 ${gap}`);
  }
  assert.equal(gimmickAt(3, "guppy", 10), null);
});

test("머무는 특기는 길 시간을 늦췄다가 되찾는다 — 거꾸로 가거나 뚝 바뀌지 않는다", () => {
  assert.ok(CATCH_UP < GIMMICK_MIN);
  for (const kind of GIMMICK_KINDS) { assert.equal(holdLag(kind, 0), 0); const k = Object.keys(GIMMICKS).find((f) => GIMMICKS[f].kind === kind); if (k) assert.ok(Math.abs(holdLag(kind, settleOf(k))) < 1e-9, kind); if (kind !== "lodge") assert.ok(Math.abs(holdLag(kind, gimmickDur(kind) + CATCH_UP)) < 1e-9, kind); }
  const dt = 0.05;
  for (const [k, { kind }] of Object.entries(GIMMICKS)) for (const id of k === "otter" ? [] : [5, 902]) {
    let before = pathLag(id, k, 100), rate0 = 1;
    for (let t = 100 + dt; t < 260; t += dt) {
      const lag = pathLag(id, k, t), rate = 1 - (lag - before) / dt; before = lag;
      assert.ok(rate > -0.06, `${k} 가 뒤로 간다 ${rate.toFixed(2)}`);
      assert.ok(rate < (kind === "sprint" ? 5 : 1.75), `${k} 가 너무 빨리 따라잡는다 ${rate.toFixed(2)}`);
      if (t > 100 + dt * 2) assert.ok(Math.abs(rate - rate0) < 0.4, `${k} 빠르기가 뚝 바뀐다`);
      rate0 = rate;
    }
  }
  assert.equal(pathLag(5, "guppy", 123), 0);
});

test("누르면 바로 시작하고, 그동안 예약된 차례는 통째로 거른다", () => {
  const id = 12, k = "coelacanth", d = gimmickDur("headstand");
  let t0 = 0; for (let t = 200; ; t += 0.05) { const a = gimmickAt(id, k, t); if (a) { t0 = a.t0; break; } }
  const f = [t0 - 3];
  assert.equal(gimmickAt(id, k, t0 - 2.9, undefined, f)!.t0, f[0]);
  assert.equal(gimmickAt(id, k, t0 - 3 + d + 1, undefined, f), null, "예약된 차례가 가운데부터 나오지 않는다");
  for (let t = t0 - 5; t < t0 + d + CATCH_UP; t += 0.05) assert.ok(Math.abs(pathLag(id, k, t + 0.05, f) - pathLag(id, k, t, f)) < 0.06, "길이 튀지 않는다");
});

test("특기는 사는 모습이다 — 재주가 그대로 특기인 종은 셋(악마가오리 · 날치 · 춤추는 유진)뿐이고, 버릇이 있는 종을 누르면 뛰지 않는다 [사용자: \"특성 기믹은 거의 다 물위로 점프하는게 대부분인거같아\"]", () => {
  const jump = Object.keys(OWN).filter((k) => OWN[k].ref === "trick"); assert.deepEqual(jump.sort(), ["japanese_flyingfish", "mobula_ray", "yujin"]); assert.equal(GIMMICKS.sea_otter.kind, "crack", "해달은 조개를 깐다(2026-12-29 — 예전엔 조개 없이 가슴만 두드렸다)");
  for (const k of ["great_white", "arowana", "unmu_trout", "lenok", "arapaima", "dolphinfish", "giant_trevally", "sturgeon", "yellowfin_tuna"]) assert.equal(trickOf(k), null, `${k} 은 이제 안 뛴다`);
  assert.equal(GIMMICKS.otter.kind, "lodge"); for (const k of ["orca", "polar_bear"]) assert.equal(GIMMICKS[k].kind, "menace", k);
  // 누르면: 버릇이 먼저, 뛰는 재주는 버릇이 따로 없는 종만
  const i = scene.indexOf("!gimmickOf(m.family)&&trickOf(m.family)&&!inTunnel"); assert.ok(i > 0); assert.ok(scene.lastIndexOf("forceGimmick(id,m)", i) > 0);
  // 버릇이 있는 종의 재주는 저절로만, 두 배 반 드물게
  assert.ok(scene.includes("const own=!!gimmickOf(m.family),n=trickDue(id,fishT,own)"));
  for (const id of [2, 40]) { const count = (rare: boolean) => { const seen = new Set<number>(); for (let t = 0; t < 3600; t += 0.1) { const n = trickDue(id, t, rare); if (n >= 0) seen.add(n); } return seen.size; }; const a = count(false), b = count(true); assert.ok(b >= 13 && b <= 26 && a > b * 2, `${id} ${a} ${b}`); }
});

test("입에 무는 것 · 고리는 제 종만, 무는 종은 자세에도 무는 때가 있다", () => {
  const p = newGimmickPose(), most = (kind: (typeof GIMMICK_KINDS)[number], f: "prop" | "ring" | "face" | "steer") => { let m = 0; for (let s = 0; s < gimmickDur(kind); s += 0.05) m = Math.max(m, Math.abs(gimmickPose(kind, s, p)[f])); return m; };
  for (const [k, row] of Object.entries(GIMMICKS)) if (row.kind !== "lodge") assert.equal(!!row.prop, most(row.kind, "prop") > 0.5, `${k} ${row.kind} ${row.prop}`);
  assert.ok(most("bubblering", "ring") > 0.5 && most("menace", "face") > 0.5 && most("bubblenet", "steer") > 0.2);
});

test("최근 특기 되짚기 · 눌러서 늦춘 몫", () => {
  const k = "koi", id = 9, list = lastGimmicks(id, k, 900, 4); assert.equal(list.length, 4);
  for (let i = 0; i < 4; i++) { assert.ok(list[i] <= 900 && (i === 0 || list[i] < list[i - 1])); assert.equal(gimmickAt(id, k, list[i] + 0.01)!.t0, list[i]); }
  assert.equal(forcedLag("otter", 100, [90]), holdLag("lodge", 10)); assert.equal(forcedLag("otter", 100), 0); assert.equal(settleOf("guppy"), 0);
});

test("흔한 몸짓과 겹치지 않는다", () => {
  let hit = 0;
  for (const k of ["koi", "napoleon_wrasse", "bluefin", "tiger_shark"]) for (const id of [4, 18, 33]) for (let t = 0; t < 400; t += 0.5) {
    const a = anticAt(id, k, k, t); if (!a) continue;
    const from = t - a.u * a.dur, to = from + a.dur, clash = gimmickClash(id, k, from, to);
    if (gimmickAt(id, k, t)) { hit++; assert.ok(clash, `${k} ${id} ${t}`); }
  }
  assert.ok(hit > 0, "겹치는 때가 표본에 있어야 뜻이 있다");
  assert.ok(scene.includes("gimNow.has(m)||") && scene.includes("!gimmickClash("));
});

test("먹는 중 · 뭍 · 서서 쉴 때는 안 한다", () => {
  assert.equal(gimmickFree({ feed: 1 }, 0), 0);
  assert.equal(gimmickFree({ land: 1 }, 0), 0);
  assert.equal(gimmickFree({ stand: 1 }, 0), 0);
  assert.equal(gimmickFree({}, 1), 0);
  assert.equal(gimmickFree({}, 0), 1);
});

test("물 밖 재주는 저절로도 한다 — 1분쯤에 한 번, 같은 차례를 두 번 세지 않게 번호가 있다", () => {
  for (const id of [2, 40, 511]) {
    const seen: number[] = []; for (let t = 0; t < 1200; t += 0.05) { const n = trickDue(id, t); if (n >= 0 && !seen.includes(n)) seen.push(n); }
    assert.ok(seen.length >= 11 && seen.length <= 21, `${id} ${seen.length}`);
  }
  assert.ok(scene.includes("startBreach(id,m,0,/dolphin$/.test(m.family),0,true)"));
});

test("움직임 줄이기면 특기도 저절로 하는 재주도 없다 · 소리는 없다", () => {
  const i = scene.indexOf("gimNow.clear();"); assert.ok(i > 0 && scene.slice(i, i + 80).includes("!reduced.matches"));
  assert.ok(scene.includes("if(dt>0&&!reduced.matches&&!inTunnel&&!inDome)for(const[id,m]of swimmers){if(id<0||!trickOf"));
  assert.ok(!/Audio|playSound/.test(readFileSync(new URL("./gimmicks.ts", import.meta.url), "utf8")));
  assert.ok(gimmickOf("coelacanth") && !gimmickOf("toString"));
});

test("화면에 특기를 적는다 — 물고기 카드 · 도감(만난 종만)", () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.ok(read("../../components/aquarium/AquaCards.tsx").includes("{gimmickText(f.family)}"));
  assert.ok(read("../../components/aquarium/DexFams.tsx").includes("met > 0 && gimmickText(fam.key)")); // 2026-12-30 도감 한 칸이 이 파일로 옮겨 갔다
});

test("고래 · 돌고래는 모두 물을 뿜는다 — 누르면 늘, 저절로는 두 번에 한 번(늘 하면 물 위에 모여 산다) [사용자: \"고래들은 분수도 뿜는 기믹이있어야함\"]", () => {
  const whales = FAMILIES.map((f) => f.key).filter((k) => /whale|dolphin|orca|beluga/.test(k) && !["whale_shark", "dolphinfish"].includes(k));
  assert.deepEqual(Object.keys(SPOUTS).sort(), whales.sort());
  const p = newGimmickPose(), D = gimmickDur("blow");
  // 물 위에 등을 낸 뒤에만 뿜는다 · 두 번
  let puffs = 0, was = false; for (let s = 0; s < D; s += 1 / 60) { gimmickPose("blow", s, p); const on = p.spout > 0.5; if (on && !was) { puffs++; assert.ok(p.top > 0.95, `${s.toFixed(2)} 물속에서 뿜는다`); } was = on; }
  assert.equal(puffs, 2);
  for (const [k, sp] of Object.entries(SPOUTS)) {
    assert.ok(sp.text.length >= 5 && sp.text.length <= 30, k); assert.ok(sp.size >= 0.4 && sp.size <= 1.3, k);
    const kind = GIMMICKS[k].kind, d = gimmickDur(kind), first = sp.after ? kind : "blow", second = sp.after ? "blow" : kind, a = gimmickDur(first), f = [1000];
    assert.equal(gimmickAt(9, k, 1000 + 0.1, undefined, f)!.kind, first, `${k} 누르면 먼저`); assert.equal(gimmickAt(9, k, 1000 + a + 0.1, undefined, f)!.kind, second, `${k} 이어서`);
    assert.equal(gimmickAt(9, k, 1000 + a + 0.1, undefined, f)!.t0, 1000 + a); assert.ok(gimmickClash(9, k, 1000 + d + D - 0.5, 1000 + d + D + 5, f));
    assert.ok(Math.abs(pathLag(9, k, 1000 + settleOf(k), f) - pathLag(9, k, 1000 + settleOf(k), [])) < 1e-6 || settleOf(k) >= d + D, k);
    for (const id of [4, 57]) { const habit = new Set<number>(), blow = new Set<number>(); let up = 0, n = 0; for (let t = 0; t < 1800; t += 0.2) { const g = gimmickAt(id, k, t); n++; if (!g) continue; (g.kind === "blow" ? blow : habit).add(Math.round(g.t0 * 10)); if (g.kind === "blow" && gimmickPose("blow", t - g.t0, p).top > 0.5) up++; }
      assert.ok(Math.abs(blow.size / habit.size - 0.5) < 0.06, `${k} ${blow.size}/${habit.size}`); assert.ok(up / n < 0.13, `${k} 물 위에 ${(100 * up / n).toFixed(0)}%`); }
  }
  // 모양은 실제 대로 — 혹등 · 귀신고래만 두 갈래, 향유고래만 앞으로 기운다, 대왕고래가 가장 높다
  assert.deepEqual(Object.keys(SPOUTS).filter((k) => SPOUTS[k].twin).sort(), ["gray_whale", "humpback_whale", "southern_right_whale"]); assert.deepEqual(Object.keys(SPOUTS).filter((k) => SPOUTS[k].lean), ["sperm_whale"]);
  assert.equal(Object.keys(SPOUTS).sort((a, b) => SPOUTS[b].size - SPOUTS[a].size)[0], "blue_whale");
  assert.ok(scene.includes("if(spout&&!gimSpout.get(m)&&!inTunnel&&!inDome)blowhole(")); assert.ok(scene.includes("postNow.setOver(splash.points)"), "물 위의 물보라는 마지막 그리기 뒤에 — 아니면 바닷물이 덮는다");
});

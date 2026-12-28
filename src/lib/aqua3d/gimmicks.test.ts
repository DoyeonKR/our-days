// 종마다 하나씩 가진 특기(2026-12-28) — 높은 등급엔 빠짐없이 있고, "이미 있다"고 적은 종엔 정말 그 동작이 있다
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FAMILIES } from "../aquarium.ts";
import { anticAt } from "./antics.ts";
import { trickOf } from "./breach.ts";
import { CATCH_UP, GIMMICKS, GIMMICK_KINDS, GIMMICK_MAX, GIMMICK_MIN, OWN, gimmickAt, gimmickClash, gimmickDur, gimmickFree, gimmickOf, gimmickPose, gimmickText, holdLag, newGimmickPose, pathLag, trickDue } from "./gimmicks.ts";
import { habitOf } from "./habits.ts";
import { isRider } from "./rider.ts";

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
  for (const k of Object.keys(GIMMICKS)) { assert.ok(!Object.hasOwn(OWN, k), `두 번 ${k}`); assert.equal(trickOf(k), null, `${k} 은 재주도 있다`); }
  for (const kind of GIMMICK_KINDS) if (kind !== "clap") assert.ok(Object.values(GIMMICKS).some((g) => g.kind === kind), `아무도 안 쓰는 특기 ${kind}`);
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
    const d = gimmickDur(kind); assert.ok(d >= 4 && d <= 15, kind);
    let moved = 0;
    for (let s = 0; s <= d + 1e-9; s += dt) {
      gimmickPose(kind, s, p); gimmickPose(kind, s + dt, q);
      for (const f of ["fwd", "side", "lift", "top", "floor"] as const) assert.ok(Math.abs(q[f] - p[f]) < 0.1, `${kind}.${f} @${s.toFixed(2)} ${p[f]} → ${q[f]}`);
      for (const f of ["pitch", "yaw", "roll"] as const) assert.ok(2 * Math.asin(Math.min(1, Math.abs(Math.sin((q[f] - p[f]) / 2)))) < 0.19, `${kind}.${f} @${s.toFixed(2)}`); // 한 바퀴 = 제자리
      for (const f of ["pitch", "yaw", "roll", "fwd", "side", "lift", "top", "floor", "bend", "jaw", "puff"] as const) assert.ok(Number.isFinite(p[f]), `${kind}.${f}`);
      assert.ok(p.jaw >= 0 && p.jaw <= 1.01 && p.puff > 0.8 && p.puff < 1.5 && p.beat > 0 && p.amp >= 0, `${kind} 범위`);
      moved = Math.max(moved, Math.abs(p.pitch), Math.abs(p.yaw), Math.abs(p.roll), Math.abs(p.fwd), p.top, p.floor, Math.abs(p.bend), p.jaw, Math.abs(holdLag(kind, s)));
    }
    assert.ok(moved > 0.25, `${kind} 는 눈에 안 띈다`);
    // 끝 자세 — 한 바퀴를 돈 몸은 2π 의 배수로 끝난다
    gimmickPose(kind, d - 1e-6, p); const turn = (a: number) => Math.abs(Math.sin(a / 2));
    assert.ok(turn(p.pitch) < 0.02 && turn(p.yaw) < 0.02 && turn(p.roll) < 0.02, `${kind} 돌다 만다`);
    for (const f of ["fwd", "side", "lift", "top", "floor", "bend", "jaw", "sand", "bubble", "spit"] as const) assert.ok(Math.abs(p[f]) < 0.02, `${kind}.${f} 끝 ${p[f]}`);
    assert.ok(Math.abs(p.puff - 1) < 0.01, `${kind} 크기`);
  }
});

test("저절로 한다 — 개체마다 30 ~ 42초에 한 번, 같은 시각 = 같은 특기", () => {
  for (const [k, { kind }] of Object.entries(GIMMICKS).slice(0, 40)) for (const id of [3, 71]) {
    const starts = new Set<number>(); let last = -1, gap = 0;
    for (let t = 0; t < 600; t += 0.25) {
      const a = gimmickAt(id, k, t); assert.deepEqual(a, gimmickAt(id, k, t));
      if (a) { assert.equal(a.kind, kind); starts.add(Math.round(a.t0 * 1000)); last = t; } else if (last >= 0) gap = Math.max(gap, t - last);
    }
    assert.ok(starts.size >= Math.floor(600 / GIMMICK_MAX) - 1 && starts.size <= Math.ceil(600 / GIMMICK_MIN) + 1, `${k} ${starts.size}`);
    assert.ok(gap < 2 * GIMMICK_MAX, `${k} 쉬는 시간 ${gap}`);
  }
  assert.equal(gimmickAt(3, "guppy", 10), null);
});

test("머무는 특기는 길 시간을 늦췄다가 되찾는다 — 거꾸로 가거나 뚝 바뀌지 않는다", () => {
  assert.ok(CATCH_UP < GIMMICK_MIN);
  for (const kind of GIMMICK_KINDS) { assert.equal(holdLag(kind, 0), 0); assert.ok(Math.abs(holdLag(kind, gimmickDur(kind) + CATCH_UP)) < 1e-9, kind); }
  const dt = 0.05;
  for (const [k, { kind }] of Object.entries(GIMMICKS)) for (const id of [5, 902]) {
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
  assert.ok(read("../../components/AquariumGame.tsx").includes("met > 0 && gimmickText(fam.key)"));
});

// 같은 종은 비슷하게, 그러나 똑같이는 움직이지 않는다(2026-12-29 [사용자: "같은 개체라도 비숫하게 움직이지만 아에 똑같이 움직이는건 이질적 모여서 다니기난해야함"])
// 두 쪽을 함께 잠근다 — 오르내림이 서로 어긋나는지(똑같지 않다)와 거리가 묶여 있는지(흩어지지 않는다)
import "./pinrandom.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { FISH_BASE_CM } from "../aquarium.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { rockObstacles, substrateHeight, hasBeach } from "./habitat.ts";
import type { Course } from "./habits.ts";
import { seaAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, fishLength, schoolsOf, tankTall } from "./world.ts";

function swimTogether(family: string, secs: number, n = 4, tier = 9, hz = 12) {
  const { x: wide, tall, deep } = seaAxes(tier, tankTall(tier), tankDeep(tier)), beach = hasBeach(tier), obstacles = rockObstacles(tier, wide, deep);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall;
  const L = fishLength(FISH_BASE_CM[family] ?? 20, family as never), fish = Array.from({ length: n }, (_, i) => ({ id: 11 + i * 7, family, length: L * [1, 0.96, 1.03, 0.92][i % 4] }));
  const byId = new Map(fish.map((f) => [f.id, f])), schools = schoolsOf(fish), lead = fish.findIndex((f) => schools.get(f.id)!.slot === 0);
  const bodies = fish.map((f) => [f.id, { family, key: family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 측정용 버퍼
  const b: any = { positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0 };
  const up: number[][] = fish.map(() => []), far: number[] = [], rel: number[][] = fish.map(() => []), was = new Float32Array(n);
  for (let k = 0; k < secs * hz; k++) {
    stepFish(bodies, schools, (id) => byId.get(id)?.length, 1000 + k / hz, k ? 1 / hz : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b);
    const P: Float32Array = b.positions;
    if (k > 5 * hz) for (let i = 0; i < n; i++) {
      up[i].push(P[i * 3 + 1] - was[i]);
      if (i === lead) continue;
      const d = Math.hypot(P[i * 3] - P[lead * 3], P[i * 3 + 1] - P[lead * 3 + 1], P[i * 3 + 2] - P[lead * 3 + 2]) / L; far.push(d); rel[i].push(d);
    }
    for (let i = 0; i < n; i++) was[i] = P[i * 3 + 1];
  }
  const corr = (a: number[], c: number[]) => { const m = a.length, ma = a.reduce((x, y) => x + y, 0) / m, mc = c.reduce((x, y) => x + y, 0) / m; let q = 0, qa = 0, qc = 0; for (let i = 0; i < m; i++) { q += (a[i] - ma) * (c[i] - mc); qa += (a[i] - ma) ** 2; qc += (c[i] - mc) ** 2; } return q / Math.sqrt(qa * qc || 1); };
  const mates = fish.map((_, i) => i).filter((i) => i !== lead), sd = (v: number[]) => { const m = v.reduce((x, y) => x + y, 0) / v.length; return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length); };
  far.sort((a, c) => a - c);
  return { same: mates.reduce((s, i) => s + corr(up[lead], up[i]), 0) / mates.length, sway: mates.reduce((s, i) => s + sd(rel[i]), 0) / mates.length, mid: far[far.length >> 1], p95: far[Math.floor(far.length * 0.95)] };
}
// 거리의 끝은 무리가 아닌 종(대구 — 95 % 가 9.9 L)보다 훨씬 안쪽. 예전 값(같은 순간 오르내림의 닮음 · 200초): 고등어 .84 · 비단잉어 .88 · 혹등고래 .84 · 큰돌고래 .64 · 범고래 .79 · 참다랑어 .73 · 흰고래 .91
for (const [family, same, p95] of [["mackerel", 0.6, 7.5], ["koi", 0.78, 4.5], ["orca", 0.55, 4.2], ["bottlenose_dolphin", 0.5, 5.5], ["humpback_whale", 0.6, 3.6], ["bluefin_tuna", 0.62, 6.8]] as const)
  test(`${family} — 똑같이 오르내리지 않고, 그러면서 무리로 다닌다`, () => {
    const m = swimTogether(family, 160), say = `같은 순간 ${m.same.toFixed(2)} · 자리 흔들림 ${m.sway.toFixed(2)} L · 거리 가운데 ${m.mid.toFixed(2)} 95 % ${m.p95.toFixed(2)} L`;
    assert.ok(m.same < same, `똑같이 움직인다 — ${say}`); assert.ok(m.sway > 0.15, `자리가 굳었다 — ${say}`);
    assert.ok(m.p95 < p95 && m.mid > 0.6, `흩어졌거나 겹쳤다 — ${say}`);
  });

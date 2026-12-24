// 뭍에 오르는 동물 — 종마다 리듬 · 한 마리마다 성격 · 북극곰이 오면 그 길에 있는 동물만 비킨다(2026-12-24)
// [사용자: "해변에있는 애들은 무슨일인지 다같이 물속에 들어갔다 다같이 나오는 것 같아 각 개체들만 무리지어 다니는거지 모든 개체가 무리지어 다니는건 말이안되잖아 … 각 개체마다 고유 특성을 만들어 줘야해"]
import "./pinrandom.ts"; // 사람 몸의 해변 산책(세션마다 다른 값)을 고정한다 — 맨 위여야 habits 보다 먼저 돈다
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { FISH_HABITS, HAUL_REST, habitOf, haulBlend, haulInLane, haulRest, type Course } from "./habits.ts";
import { HAUL_SPECIES_KEYS, haulNature, haulPersona, haulRole, haulSpecies, haulTempo, isHaulSpecies, newTempo } from "./haultraits.ts";
import { BEACH_TOP, hasBeach, rockObstacles, shoreLocal, substrateHeight } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankDeep } from "./tunnel.ts";
import { WORLD, fishLength, schoolsOf, tankTall, wideScale } from "./world.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { FISH_BASE_CM } from "../aquarium.ts";

const course = (): Course => ({ x: 0, y: 0, z: 0, dx: 1, dy: 0, dz: 0, effort: 1, turn: 0, amp: 1, pulse: 0, ground: 0, puff: -1, hover: 0, feed: 0 }) as Course;
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("뭍에 오르는 종은 모두 종 특성이 있다 · 가족(pod) 표시는 습성 표와 같다", () => {
  const hauling = Object.keys(FISH_HABITS).filter((k) => FISH_HABITS[k].haul && !FISH_HABITS[k].quad);
  assert.ok(hauling.length >= 15, `뭍에 오르는 종 ${hauling.length}`);
  for (const k of hauling) assert.ok(HAUL_SPECIES_KEYS.includes(k), `${k} 종 특성 없음`);
  for (const k of HAUL_SPECIES_KEYS) {
    assert.equal(habitOf(k).haul, true, `${k} 는 뭍에 안 오른다`);
    assert.equal(!!haulSpecies(k).pod, !!habitOf(k).pod, `${k} pod`);
    assert.ok(haulSpecies(k).word.length > 3, `${k} 설명`);
    assert.ok(isHaulSpecies(k));
  }
  assert.ok(!isHaulSpecies("guppy") && !isHaulSpecies("polar_bear"));
  // 종마다 리듬이 다르다 — 쉬는 몫 · 한 바퀴 길이 · 겁의 짝이 같은 종이 없다
  const sig = new Set(HAUL_SPECIES_KEYS.map((k) => { const s = haulSpecies(k); return `${s.rest}|${s.per}|${s.shy}`; }));
  assert.equal(sig.size, HAUL_SPECIES_KEYS.length);
  // 점박이물범의 쉼 50% 는 사용자가 정한 값(2026-11-15) — 한 마리마다도 바꾸지 않는다
  assert.equal(haulSpecies("spotted_seal").rest, 0.5);
  assert.equal(haulSpecies("spotted_seal").fixRest, true);
});

test("성격은 id 만으로 정해진다 — 범위 안 · 늘 같은 값 · 한 마리마다 다르다", () => {
  const seen = new Set<string>();
  for (let id = 1; id <= 4000; id++) {
    const p = haulPersona(id), q = haulPersona(id);
    assert.deepEqual(p, q);
    assert.ok(Math.abs(p.rest) <= 0.06 + 1e-9 && Math.abs(p.shy) <= 0.22 + 1e-9 && Math.abs(p.pace) <= 0.13 + 1e-9, `id ${id}`);
    assert.ok(p.follow >= 0 && p.follow < 1 && p.linger >= 0 && p.linger < 1, `id ${id} ${p.follow} ${p.linger}`);
    seen.add(`${p.rest.toFixed(4)}|${p.shy.toFixed(4)}|${p.pace.toFixed(4)}`);
  }
  assert.ok(seen.size > 3990, `서로 다른 성격 ${seen.size}`);
  const src = read("./haultraits.ts").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  assert.ok(!/Math\.random|Date\.now|^import /m.test(src), "난수 · 시계 · import 없음");
});

test("뭍 시계 — 범위 · 같은 종은 대장의 시계 · 가족은 바짝 · 그 밖은 느슨하게 · 곰에 놀라는 초는 곰이 뭍에 머무는 시간 안쪽", () => {
  for (const key of HAUL_SPECIES_KEYS) {
    const pod = !!haulSpecies(key).pod;
    for (let id = 1; id <= 300; id++) {
      const solo = haulTempo(key, key, id, id, 0, pod, newTempo());
      assert.equal(solo.id, id); assert.equal(solo.lag, 0);
      assert.ok(solo.per >= 0.55 && solo.per <= 1.75 && solo.rest >= 0.3 && solo.rest <= 0.62, `${key} ${id} per ${solo.per} rest ${solo.rest}`);
      assert.ok(solo.lead >= 1 && solo.lead <= 9 && solo.late >= 2 && solo.late <= 36, `${key} ${id} lead ${solo.lead} late ${solo.late}`);
      const mem = haulTempo(key, key, id, 9001, 1 + (id % 4), pod, newTempo()), head = haulTempo(key, key, 9001, 9001, 0, pod, newTempo());
      assert.equal(mem.id, 9001); assert.equal(mem.per, head.per);
      if (pod) { assert.equal(mem.lag, Math.min(4.2, (1 + (id % 4)) * 1.35), `${key} 가족 lag`); assert.equal(mem.rest, head.rest); assert.ok(mem.late <= 36 + 4.2); }
      else assert.ok(mem.lag >= 5 && mem.lag <= 25, `${key} 무리 lag ${mem.lag}`);
      assert.ok(mem.late < 50, "돌아오는 때가 길면 곰 길에 쉼터가 있는 동물이 뭍에 못 올라온다");
    }
  }
  for (let id = 1; id <= 200; id++) assert.equal(haulTempo("spotted_seal", "spotted_seal", id, id, 0, true, newTempo()).rest, 0.5);
});

test("haulRest — 새 인자를 안 주면 예전과 글자 그대로 같다 · 주면 그 몫만큼 쉬고 오가는 초는 그대로", () => {
  for (const id of [1, 7, 42, 99]) for (let t = 0; t < 900; t += 0.37) assert.equal(haulRest(id, t), haulRest(id, t, 1, HAUL_REST));
  for (const [per, rest] of [[0.65, 0.38], [1.45, 0.56], [1, 0.5], [0.7, 0.4]] as const) {
    let on = 0, n = 0, ramp = 0, cycles = 0, prev = haulRest(11, 0, per, rest);
    for (let t = 0; t < 7200; t += 0.25) { const r = haulRest(11, t, per, rest); n++; if (r > 0.99) on++; if (r > 0.01 && r < 0.99) ramp += 0.25; if (prev < 0.5 && r >= 0.5) cycles++; assert.ok(Math.abs(r - prev) < 0.06, `뚝 끊김 ${per} ${t}`); prev = r; }
    assert.ok(Math.abs(on / n - rest) < 0.04, `per ${per} 쉼 ${on / n} ≠ ${rest}`);
    const each = ramp / cycles / 2;
    assert.ok(each > 8 && each < 14.5, `오가는 데 ${each}초(한 바퀴가 짧아져도 10 ~ 13초)`);
  }
  // 음수 시각(늦게 따라가는 초를 뺀 값)에도 0 ~ 1
  for (let t = -400; t < 0; t += 1.3) { const r = haulRest(5, t, 0.7, 0.4); assert.ok(r >= 0 && r <= 1); }
});

test("다른 종은 따로 · 같은 종은 함께 — 뭍에 있는 때의 겹침", () => {
  const fams = ["spotted_seal", "spotted_seal", "fur_seal", "steller_sea_lion", "emperor_penguin", "emperor_penguin", "adelie_penguin", "adelie_penguin", "kappa", "yujin", "walrus", "otter"];
  const fish = fams.map((family, i) => ({ id: i + 1, family, cm: 100 - i }));
  const sc = schoolsOf(fish);
  const tp = fish.map((f) => haulTempo(f.family, f.family, f.id, sc.get(f.id)!.leader, sc.get(f.id)!.slot, !!habitOf(f.family).pod, newTempo()));
  const T = 12000, on = tp.map((t) => { const a: number[] = []; for (let s = 0; s < T; s += 2) a.push(haulRest(t.id, s - t.lag, t.per, t.rest) > 0.6 ? 1 : 0); return a; });
  const corr = (a: number[], b: number[]) => { const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let c = 0, va = 0, vb = 0; for (let i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } return c / Math.sqrt(va * vb || 1); };
  let cross = 0, nc = 0;
  for (let i = 0; i < fish.length; i++) for (let j = i + 1; j < fish.length; j++) {
    const c = corr(on[i], on[j]);
    if (fams[i] === fams[j]) assert.ok(c > 0.45, `같은 종 ${fams[i]} 은 함께 ${c.toFixed(2)}`);
    else { cross += Math.abs(c); nc++; assert.ok(Math.abs(c) < 0.3, `${fams[i]} · ${fams[j]} 겹침 ${c.toFixed(2)}`); }
  }
  assert.ok(cross / nc < 0.1, `다른 종끼리 평균 겹침 ${(cross / nc).toFixed(3)}`);
  // 모두 뭍에 없는 때는 드물다(예전엔 북극곰이 오면 절반의 시간이 그랬다)
  let empty = 0; for (let k = 0; k < on[0].length; k++) if (on.every((a) => !a[k])) empty++;
  assert.ok(empty / on[0].length < 0.01, `해변이 비는 때 ${(empty / on[0].length).toFixed(3)}`);
});

test("무리에서의 자리는 world.schoolsOf 와 같다 · 성격 줄은 실제로 쓰이는 축만 말한다", () => {
  const fish = [{ id: 4, family: "spotted_seal", cm: 90 }, { id: 2, family: "spotted_seal", cm: 150 }, { id: 9, family: "spotted_seal", cm: 150 }, { id: 7, family: "emperor_penguin", cm: 80 }, { id: 5, family: "emperor_penguin", cm: 120 }, { id: 11, family: "kappa", cm: 60 }];
  const sc = schoolsOf(fish);
  for (const f of fish) { const r = haulRole(fish, f.id)!; assert.equal(r.leader, sc.get(f.id)!.leader, `${f.id} 대장`); assert.equal(r.slot, sc.get(f.id)!.slot, `${f.id} 자리`); }
  assert.equal(haulRole(fish, 999), null);
  assert.match(haulNature("spotted_seal", "spotted_seal", 4, haulRole(fish, 4)).self, /어미/);
  assert.match(haulNature("spotted_seal", "spotted_seal", 2, haulRole(fish, 2)).self, /가족을 이끌어요/);
  assert.match(haulNature("emperor_penguin", "emperor_penguin", 5, haulRole(fish, 5)).self, /무리를 이끌어요/);
  assert.ok(!/이끌어요|어미/.test(haulNature("kappa", "kappa", 11, haulRole(fish, 11)).self));
  // 한 마리뿐인 행사 몸(갓파 · 유진)은 종과 견주는 말('더 …' · '이 아이는')을 쓰지 않는다 — 유진은 사람이다
  for (let id = 1; id < 300; id++) for (const k of ["kappa", "yujin"]) { const n = haulNature(k, k, id); assert.ok(!/더 |이 아이/.test(n.text), `${k} ${id}: ${n.text}`); assert.ok(n.text.startsWith(n.species)); }
  assert.match(haulNature("otter", "otter", 3).text, /이 아이는 /);
  for (let id = 1; id < 200; id++) { const n = haulNature("otter", "otter", id); assert.ok(n.species.length > 3 && n.self.length > 2, `id ${id}`); }
  // 점박이물범은 쉬는 몫이 고정이라 뭍 · 물에 더 오래 있다고 하지 않는다
  for (let id = 1; id < 300; id++) assert.ok(!/뭍에 더|물에 더/.test(haulNature("spotted_seal", "spotted_seal", id).self), `id ${id}`);
});

test("북극곰이 오면 — 곰이 걷는 줄에 쉼터가 걸친 동물만 물로 비키고, 앞쪽에 자리 잡은 동물은 그대로 쉰다(줄을 안 주면 예전처럼 모두)", () => {
  const W = 5.6, D = 6.5, Tl = 2.625, L = 3;
  const beach = { x: 4.65 * W, z: -1.5 * D, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const };
  const opt = (share: number) => ({ rock: beach, share, deep: D, tall: Tl });
  // 쉼터 z(길 좌표)를 share 마다 잰다 — 곰이 없을 때 다 올라온 순간의 자리
  const spots: { share: number; z: number; t: number }[] = [];
  for (let share = 0; share < 9; share++) {
    let t = 0; for (; t < 600; t += 0.5) if (haulBlend(3, t, L, W, WORLD.floor, opt(share), course()) >= 0.999) break;
    const c = course(); haulBlend(3, t + 2, L, W, WORLD.floor, opt(share), c); spots.push({ share, z: c.z, t: t + 2 });
  }
  const zs = spots.map((s) => s.z).sort((a, b) => a - b), lane = (zs[2] + zs[3]) / 2 - (L * 0.5) / D;   // 뒤쪽 셋이 줄에 걸친다
  const here = () => 1;
  let stay = 0, flee = 0;
  for (const s of spots) {
    const c = course(), R = haulBlend(3, s.t, L, W, WORLD.floor, { ...opt(s.share), away: here, lane }, c);
    if (s.z < lane + (L * 0.5) / D) { assert.equal(R, 0, `share ${s.share} 는 줄에 걸쳐 비킨다`); flee++; }
    else { assert.ok(R >= 0.999, `share ${s.share} 는 줄 앞이라 그대로 쉰다(${R})`); assert.ok(Math.abs(c.z - s.z) < 1e-9, "자리도 그대로"); stay++; }
    // 줄을 안 주면(옛 호출) 모두 비킨다
    assert.equal(haulBlend(3, s.t, L, W, WORLD.floor, { ...opt(s.share), away: here }, course()), 0);
    // 곰이 없으면 줄이 있어도 그대로
    assert.ok(haulBlend(3, s.t, L, W, WORLD.floor, { ...opt(s.share), away: () => 0, lane }, course()) >= 0.999);
  }
  assert.ok(stay >= 5 && flee === 3, `남은 ${stay} · 비킨 ${flee}`);
  // 같은 종 무리는 함께 — 제 쉼터는 줄 앞이어도 무리의 누가 걸쳤으면(flee) 같이 비킨다 · 걸쳤는지는 haulInLane 이 같은 식으로 말한다
  for (const s of spots) {
    const hit = s.z < lane + (L * 0.5) / D;
    assert.equal(haulInLane(L, W, { rock: beach, share: s.share, deep: D, lane }), hit, `share ${s.share} haulInLane`);
    assert.equal(haulBlend(3, s.t, L, W, WORLD.floor, { ...opt(s.share), away: here, lane, flee: true }, course()), 0, `share ${s.share} 무리와 함께 비킨다`);
    assert.ok(haulBlend(3, s.t, L, W, WORLD.floor, { ...opt(s.share), away: () => 0, lane, flee: true }, course()) >= 0.999, "곰이 없으면 그대로");
  }
  assert.equal(haulInLane(L, W, { rock: beach, share: 0, deep: D, lane: 99, human: true }), false, "사람 몸은 앞으로 물러선다");
  assert.equal(haulInLane(L, W, { rock: beach, share: 0, deep: D, lane: 99, float: true }), false);
  // 바위 쉼터는 줄이 있으면 곰과 상관없다(곰은 모래사장만 걷는다)
  const rock = { x: 1.2, z: -0.5, r: 1.1, h: 0.9, kind: "rock" as const };
  let tr = 0; for (; tr < 600; tr += 0.5) if (haulBlend(1, tr, 1.2, 1, WORLD.floor, { rock, share: 0 }, course()) >= 0.999) break;
  assert.ok(haulBlend(1, tr, 1.2, 1, WORLD.floor, { rock, share: 0, away: here, lane: 0 }, course()) >= 0.999);
});

test("비키는 · 돌아오는 때는 한 마리마다 다르다 — 겁 많으면 먼저 비키고 늦게 돌아온다 · 곰이 오기 전에 다 비키는 것은 그대로", () => {
  const W = 5.6, D = 6.5, Tl = 2.625, L = 3;
  const beach = { x: 4.65 * W, z: -1.5 * D, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const };
  // 곰: 45초에 뭍에 올라 75초에 물로 — bearcourse 의 창(14 → 5초 전에 차오르고 3 → 13초 뒤에 빠진다)과 같은 모양
  const sm = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const away = (s: number) => Math.min(sm(31, 40, s), 1 - sm(78, 88, s));
  const span = (lead: number, late: number) => {
    // 늘 쉬는 시계로 본다(rest 0.62 · 아주 긴 한 바퀴의 쉬는 구간) — 곰 반응만 남게
    let t0 = -1, who = 0;
    for (let id = 1; id < 400 && t0 < 0; id++) for (let t = 0; t < 700; t += 1) { let ok = true; for (let s = t; s <= t + 170; s += 2) if (haulRest(id, s, 1.75, 0.62) < 1) { ok = false; break; } if (ok) { t0 = t; who = id; break; } }
    assert.ok(t0 >= 0, "쉬는 구간이 170초 넘는 시계");
    const tempo = { id: who, lag: 0, per: 1.75, rest: 0.62, lead, late };
    const aw = (s: number) => away(s - t0);
    let out = -1, back = -1;
    for (let s = 0; s < 168; s += 0.25) {
      const R = haulBlend(3, t0 + s, L, W, WORLD.floor, { rock: beach, share: 0, deep: D, tall: Tl, away: aw, lane: 99, tempo }, course());
      if (out < 0 && R < 0.5) out = s; if (out >= 0 && back < 0 && s > 60 && R > 0.5) back = s;
      if (s >= 40 && s <= 78) assert.equal(R, 0, `곰이 뭍에 있는 동안(${s}) 줄에 있으면 안 된다`);
    }
    return { out, back };
  };
  const bold = span(1, 2), timid = span(9, 36), plain = span(0, 0);
  assert.ok(timid.out < bold.out - 5 && bold.out <= plain.out, `먼저 비킨다 ${timid.out} < ${bold.out} ≤ ${plain.out}`);
  assert.ok(timid.back > bold.back + 25 && bold.back >= plain.back, `늦게 돌아온다 ${timid.back} > ${bold.back} ≥ ${plain.back}`);
});

test("fishstep · 카드가 새 길을 쓴다", () => {
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  const step = strip(read("./fishstep.ts"));
  assert.match(step, /lane: bearLaneZ, tempo: sw\.tempo/);
  assert.match(step, /flee: !sw\.pod && !!sc && GROUP_FLEE\.has\(sc\.leader\)/);
  assert.match(step, /haulTempo\(habitKey\(m\.family, m\.key\), m\.family, id/);
  assert.match(step, /opts\.haul = /);
  const habits = strip(read("./habits.ts"));
  assert.match(habits, /if \(tp\) haulClock\(tp\.id, t - tp\.lag, tp\.per, tp\.rest\)/, "잠수도 같은 뭍 시계를 본다");
  assert.match(strip(read("./bearcourse.ts")), /export const bearLane/);
  assert.match(read("../../components/aquarium/AquaCards.tsx"), /haulNature\(/);
});

// 실제 한 프레임 코드(stepFish)로 해변 수조(9단계)를 돌려 잰다 — 곰의 몸은 진짜 머리 방향의 네모(길이 L · 폭 0.4 L), 다른 동물은 어느 쪽을 보든 닿지 않게 몸길이 절반의 원
test("해변 수조를 실제로 돌려도 — 북극곰이 뭍에 있는 동안 뭍에 남은 동물과 닿지 않고 · 해변이 비지 않고 · 같은 종은 함께 다닌다", (t) => {
  const tier = 9, ax = tankAxes(tier, tankTall(tier), tankDeep(tier));
  const wide = wideScale(0) * ax.x, tall = ax.tall, deep = ax.deep, beach = hasBeach(tier);
  const heightAt = (x: number, z: number) => WORLD.floor + (substrateHeight(x / wide, z / deep, Math.min(tier, 6), beach) - WORLD.floor) * tall;
  const shore = (y: number, z = 0) => shoreLocal(WORLD.floor + (y - WORLD.floor) / tall, z / deep, beach) * wide;
  const obstacles = rockObstacles(tier, wide, deep), beachObs = { x: 4.65 * wide, z: -1.5 * deep, r: 2, h: BEACH_TOP - WORLD.floor, kind: "beach" as const };
  for (const fams of [
    ["spotted_seal", "spotted_seal", "fur_seal", "steller_sea_lion", "emperor_penguin", "emperor_penguin", "adelie_penguin", "kappa", "yujin", "walrus", "otter", "polar_bear"],
    ["kappa", "yujin", "adelie_penguin", "adelie_penguin", "adelie_penguin", "spotted_seal", "otter", "otter", "polar_bear"],
  ]) {
    const fish = fams.map((family, i) => ({ id: i + 1, family, length: fishLength(FISH_BASE_CM[family], family) }));
    const schools = schoolsOf(fish), byId = new Map(fish.map((f) => [f.id, f.length]));
    const bodies = fish.map((f) => [f.id, { family: f.family, key: f.family, length: f.length, phase: 0, course: {} as Course }] as [number, StepFish]);
    const n = fish.length, b = { positions: new Float32Array(n * 3), heading: new Float32Array(n * 3), lengths: new Float32Array(n), pinned: new Float32Array(n), offsets: new Float32Array(n * 3), rolls: new Float32Array(n), courses: [] as Course[], count: 0, shore, beach: beachObs };
    const bi = fams.indexOf("polar_bear"), L = fish[bi].length;
    let min = 99, who = "", both = 0, frames = 0, empty = 0, bearOn = 0, emptyWithBear = 0;
    const on = fish.map(() => 0), same: number[] = [], pairs: [number, number][] = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (fams[i] === fams[j] && i !== bi) { pairs.push([i, j]); same.push(0); }
    for (let k = 0; k < 10 * 800; k++) {
      stepFish(bodies, schools, (id) => byId.get(id), k / 10, k ? 0.1 : 0, { wide, tall, deep, heightAt, obstacles, feed: null, hall: null }, b);
      if (k < 50) continue; frames++;
      const land = bodies.map(([, m]) => (m.course.land ?? 0) >= 0.99);
      land.forEach((v, i) => { if (v) on[i]++; });
      pairs.forEach(([i, j], q) => { if (land[i] === land[j]) same[q]++; });
      const others = land.some((v, i) => v && i !== bi); if (!others) empty++;
      if ((bodies[bi][1].course.land ?? 0) < 0.5) continue;
      bearOn++; if (!others) emptyWithBear++;
      const bx = b.positions[bi * 3], bz = b.positions[bi * 3 + 2], hl = Math.hypot(b.heading[bi * 3], b.heading[bi * 3 + 2]) || 1, hx = b.heading[bi * 3] / hl, hz = b.heading[bi * 3 + 2] / hl;
      for (let i = 0; i < n; i++) { if (i === bi || !land[i]) continue; both++;
        const px = b.positions[i * 3] - bx, pz = b.positions[i * 3 + 2] - bz, along = px * hx + pz * hz, side = -px * hz + pz * hx;
        const gap = Math.hypot(Math.max(0, Math.abs(along) - 0.5 * L), Math.max(0, Math.abs(side) - 0.2 * L)) - 0.5 * fish[i].length;
        if (gap < min) { min = gap; who = fams[i]; } }
    }
    const tag = `${n}마리`;
    assert.ok(bearOn > frames * 0.15, `${tag}: 곰이 뭍에 오른다(${(bearOn / frames).toFixed(2)})`);
    assert.ok(both > 2000, `${tag}: 곰이 뭍에 있어도 남는 동물이 있다(${both} 프레임)`);
    t.diagnostic(`${tag}: 곰과 가장 가까운 틈 ${min.toFixed(2)}(${who}) · 곰과 함께 뭍에 ${both} 프레임 · 해변이 빈 몫 ${(empty / frames).toFixed(2)}`);
    assert.ok(min > 0.2, `${tag}: 곰과 가장 가까운 틈 ${min.toFixed(2)}(${who}) — 닿으면 안 된다`);
    // 예전엔 곰이 뭍에 있는 내내 해변이 비었다(모두 함께 물로)
    assert.ok(emptyWithBear / bearOn < 0.25, `${tag}: 곰이 있는 동안 해변이 비는 몫 ${(emptyWithBear / bearOn).toFixed(2)}`);
    assert.ok(empty / frames < 0.12, `${tag}: 해변이 비는 몫 ${(empty / frames).toFixed(2)}`);
    pairs.forEach(([i, j], q) => assert.ok(same[q] / frames > 0.8, `${tag}: ${fams[i]} 둘(${i} · ${j})이 같은 곳에 있는 몫 ${(same[q] / frames).toFixed(2)}`));
  }
});

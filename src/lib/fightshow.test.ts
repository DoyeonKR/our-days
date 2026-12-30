import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RISE_FROM, SEEN_MAX, SHOWN, fightPose, readFight, riseOf, surfaceScale } from "./fightshow.ts";
import { LEAP_LEN_MAX } from "./seanews.ts";
import { Cord, cordMaterial } from "./voyage3d/cord.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("싸우는 물고기 — 끌려올수록 떠오르고, 달아나면 다시 가라앉는다", () => {
  assert.equal(riseOf(1, false), 0, "처음엔 물속"); assert.equal(riseOf(RISE_FROM, false), 0); assert.equal(riseOf(SHOWN, false), 1); assert.equal(riseOf(0, false), 1);
  let was = 0; for (let d = 1.2; d >= 0; d -= 0.02) { const v = riseOf(d, false); assert.ok(v >= was - 1e-9 && v <= 1, `거리 ${d}`); assert.ok(riseOf(d, true) <= 0.15 + 1e-9, "달아나는 동안은 거의 안 보인다"); was = v; }
});

test("싸우는 물고기 — 작은 물고기만 키우고, 너무 커지지 않는다", () => {
  for (const len of [0.42, 0.8, 1.3, 2, 2.6]) for (const d of [3, 8, 14, 30]) { const k = surfaceScale(d, len); assert.ok(k >= 1 && k * len <= Math.max(len, SEEN_MAX) + 1e-9, `길이 ${len} · 거리 ${d}`); }
  assert.equal(surfaceScale(40, 2.6), 1); assert.ok(surfaceScale(14, 0.42) > 2.5, "멀리 있는 작은 물고기는 점이 아니다");
  assert.ok(SEEN_MAX <= LEAP_LEN_MAX * 1.6, "뛰어오를 때와 크기가 크게 다르지 않다");
});

test("싸우는 물고기 — 같은 시각이면 같은 자세, 튀지 않는다, 물 밖으로 날아가지 않는다", () => {
  const a = fightPose(), b = fightPose(), dt = 1 / 60; readFight(a, 0, 1, 1, 0.6); let top = -9;
  for (let t = dt; t < 12; t += dt) { readFight(b, t, 1, 1, 0.6); for (const k of ["y", "yaw", "pitch", "roll"] as const) assert.ok(Math.abs(b[k] - a[k]) < 0.14, `${k} 가 ${t.toFixed(2)}초에 튄다`); top = Math.max(top, b.y); Object.assign(a, b); }
  assert.ok(top > 0 && top < 0.2, "등이 수면에 나온다 — 공중에 뜨지는 않는다");
  assert.deepEqual(readFight(fightPose(), 3.3, 0.7, -1, 0.4), readFight(fightPose(), 3.3, 0.7, -1, 0.4));
  assert.ok(Math.cos(readFight(fightPose(), 0, 1, 1, 0.5).yaw) < 0 && Math.cos(readFight(fightPose(), 0, 1, -1, 0.5).yaw) < 0, "줄이 입을 당긴다 — 머리는 배 쪽");
});

test("싸움 그림은 규칙을 안 건드린다 · 대결과 움직임 줄이기에서는 떠오르지 않는다", () => {
  for (const f of ["./voyageround.ts", "./fishingmodes.ts"]) assert.ok(!/fightshow|voyage3d/.test(src(f)));
  assert.ok(!/Math\.random|Date\.now/.test(src("./fightshow.ts")));
  const scene = src("./voyage3d/scene.ts"); assert.match(scene, /else if \(f && fishObj\.move && !target\?\.boss && [^{]*!start\.reduced && !duelSpec\) \{\n\s+riseK \+=/);
});

test("낚싯줄 — 1픽셀 선이 아니라 띠, 두 카메라 어디서나 같은 굵기, 프레임마다 새로 만들지 않는다", () => {
  const cord = src("./voyage3d/cord.ts"), scene = src("./voyage3d/scene.ts"), others = src("./voyage3d/others.ts");
  for (const f of [scene, others]) { assert.ok(!/new T\.Line\(/.test(f)); assert.match(f, /new Cord\(\w+, cordMaterial\(/); }
  assert.match(cord, /projectionMatrix\[1\]\[1\]/); assert.match(scene, /cordView\.value = h;/);
  const run = cord.slice(cord.indexOf("  set(i: number")); assert.ok(!/new |\[\]|=> /.test(run), "set · hang · lay 는 있는 버퍼만 쓴다");
});

test("가게 장비 — 지금과 다음을 크게, 단계는 그림 한 줄, 사는 건 바로 다음뿐", () => {
  const p = src("../components/FishingPanels.tsx"), css = src("../styles/games.css");
  assert.match(p, /at > cur \+ 1 \? <ActionButton wide onClick=\{\(\) => setPick\(null\)\}>/); assert.match(p, /<ol className="gear-steps"/); assert.match(p, /disabled=\{busy \|\| coins < view\.price\} onClick=\{onBuy\}/);
  assert.equal(p.match(/ bars=\{\[/g)?.length, 4, "낚싯대 · 봉돌 · 릴 · 뜰채 모두 막대가 있다");
  for (const m of css.matchAll(/^\.gear-[^{]*\{[^}]*font-size: (\d+)px/gm)) assert.ok(+m[1] >= 12, m[0]);
});

test("낚싯줄 — 두 끝은 대 끝과 찌 그대로, 가운데만 처지고 물 밑으로 안 내려간다", () => {
  const c = new Cord(9, cordMaterial(0xffffff, 0.8, 1.8)), pos = c.mesh.geometry.getAttribute("position"), dir = c.mesh.geometry.getAttribute("aDir"), side = c.mesh.geometry.getAttribute("aSide");
  c.hang(0, 3, 0, 8, 0.1, 2, 5, 0.03);
  const at = (i: number) => [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => +v.toFixed(4));
  assert.deepEqual(at(0), [0, 3, 0]); assert.deepEqual(at(16), [8, 0.1, 2]);
  for (let i = 0; i < 9; i++) { assert.deepEqual(at(i * 2), at(i * 2 + 1), "띠의 두 변은 같은 점 — 넓히는 건 셰이더"); assert.deepEqual([side.getX(i * 2), side.getX(i * 2 + 1)], [-1, 1]); assert.ok(pos.getY(i * 2) >= 0.03 - 1e-6); assert.ok(Math.hypot(dir.getX(i * 2), dir.getY(i * 2), dir.getZ(i * 2)) > 0.1); }
  assert.ok(pos.getY(8) < 1.55, "가운데가 처진다"); assert.equal(c.mesh.geometry.index!.count, 8 * 6);
});

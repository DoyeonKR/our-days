// 2026-12-31 바다 · 수조 다시 보기(README §10.151) — 물가 모서리 · 눈 오는 바다 물빛 · 밤 등불 · 나침반 북쪽 표시 · 작은 폰 항구 · 소식 줄바꿈
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BEACH_ROUND, BEACH_Z0, BEACH_ZK, beachReach, beachShift } from "./aqua3d/beachline.ts";
import { makePalette, setPalette } from "./voyage3d/sky.ts";
import { SeaFarms } from "./voyage3d/farms.ts";
import { FARMS, FARM_R } from "./seafarm.ts";
import { harbourInside, quayGround, quayLine, seaFloor } from "./quay.ts";
import { planHaul, towAt } from "./seatow.ts";
import { backHelm, newPilot, pilotRoom, pilotStep, pilotWatch, pilotWay, startWatch } from "./seapilot.ts";
import { BOATS, PLACES, groundAt, speedOf, startPose, startSail, stepSail, swellAt, zoneOf, type Helm, type Sail } from "./voyage.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("해변 물가는 꺾이는 자리가 둥글고, 그 바깥은 예전 선과 같다", () => {
  const old = (z: number) => Math.max(0, z - BEACH_Z0) * BEACH_ZK, H = 0.01;
  for (let z = -3; z <= 3; z += H) {
    if (Math.abs(z - BEACH_Z0) >= BEACH_ROUND) assert.ok(Math.abs(beachShift(z) - old(z)) < 1e-9, `z ${z.toFixed(2)}`);
    assert.ok(beachShift(z) >= old(z) - 1e-9, "모래가 물 쪽으로 튀어나오지 않는다");
    const bend = (beachShift(z + H) - 2 * beachShift(z) + beachShift(z - H)) / H;
    assert.ok(Math.abs(bend) < 0.02, `z ${z.toFixed(2)} 에서 꺾인다(${bend.toFixed(3)})`);
  }
  for (const room of [0.1, 0.4, 0.875, 1.6, 2.5]) assert.ok(Math.abs(beachShift(beachReach(room)) - room) < 1e-9, `되돌리기 ${room}`);
});

test("모래 · 바위벽 · 동물 걷는 자리가 같은 물가 선을 쓴다", () => {
  const habits = read("./aqua3d/habits.ts"), habitat = read("./aqua3d/habitat.ts");
  for (const f of [habits, habitat]) assert.match(f, /from "\.\/beachline\.ts"/);
  assert.doesNotMatch(habits, /- BEACH_Z0\) \* BEACH_ZK/, "동물 쪽에 옛 꺾인 선이 남아 있다");
  assert.doesNotMatch(read("./aqua3d/beachline.ts"), /from "three"/);
});

test("눈 오는 바다도 비 오는 바다처럼 청록을 지킨다", () => {
  for (const wx of ["rain", "snow"] as const) for (const hour of [9, 12, 16]) {
    const { deep, shoal } = setPalette(makePalette(), hour, wx);
    for (const [k, c] of [["deep", deep], ["shoal", shoal]] as const) assert.ok(c.g > c.r * 2.8 && c.b > c.r * 3.2, `${wx} ${hour}시 ${k} 가 잿빛 · 보랏빛이다(${[c.r, c.g, c.b].map((v) => v.toFixed(3))})`);
  }
});

test("밤 등불 — 빛무리는 납작한 원이고, 돛은 등불에 비친다", () => {
  const scene = read("./voyage3d/scene.ts"), boats = read("./voyage3d/boats.ts");
  const halo = scene.slice(scene.indexOf("lampHalo = new T.Mesh"), scene.indexOf("lampHalo.renderOrder"));
  assert.ok(halo.includes("modelViewMatrix*vec4(0.,0.,0.,1.)"), "빛무리가 다시 공이 되면 돛에 다각형으로 박힌다");
  assert.match(boats, /NUM_POINT_LIGHTS > 0[\s\S]{0,200}totalEmissiveRadiance\+=/);
});

test("나침반 북쪽 표시는 테 안에서 돌아 시계를 덮지 않는다", () => {
  const css = read("../styles/voyage.css");
  const top = /\.voy-rose > b > em \{ position: absolute; left: 50%; top: (-?\d+)px;/.exec(css);
  assert.ok(top && +top[1] >= 0, "테 밖으로 나오면 남쪽을 볼 때 시계 글자를 덮는다");
  assert.match(css, /@media \(max-height: 640px\) and \(orientation: portrait\) \{ [^\n]*:has\(\.voy-port\) \.voy-play/, "작은 폰 항구에서 등대 칩이 가게 단추에 덮인다");
});

const DT = 1 / 15;
const step = (s: Sail, helm: Helm, boat: (typeof BOATS)[number], t: number, land = groundAt) => stepSail(s, helm, boat, { t, amp: swellAt(s.x, s.z, null), wind: { angle: 0, power: 0.5 }, ground: (x, z) => Math.max(land(x, z), quayGround(x, z, Math.cos(s.heading), Math.sin(s.heading), boat.len, boat.len * 0.32)), flow: () => ({ x: 0, z: 0 }) }, DT);
/** 화면(scene.autoStep)과 같은 순서로 몬다 */
function drive(s: Sail, to: { x: number; z: number }, boat: (typeof BOATS)[number], limit: number, land = groundAt, floor = seaFloor): "arrive" | "stuck" | "late" {
  let pilot = newPilot(s, to, floor, boat), watch = startWatch(pilot.all);
  for (let t = 0; t < limit; t += DT) {
    const go = pilotStep(pilot, s, boat, null); s = step(s, watch.back > 0 ? backHelm(go.helm) : go.helm, boat, t, land);
    if (Math.hypot(to.x - s.x, to.z - s.z) < 16 && speedOf(s) < 3) return "arrive";
    const w = pilotWatch(watch, DT, go, false); if (w === "stuck") return "stuck"; if (w === "plan") { pilot = newPilot(s, to, floor, boat); watch = startWatch(pilot.all, watch.tries); }
  }
  return "late";
}

test("해안에 닿은 채 자동 이동을 켜도 섬을 돌아 닿는다", () => {
  let n = 0; const bad: string[] = [];
  for (const key of ["raft", "cruise"]) { const boat = BOATS.find((b) => b.key === key)!;
    PLACES.forEach((A, i) => { for (const k of [0, 1]) {
      const a = (k * 2.6 + i * 0.89), r = A.r + 90; let s: Sail = { ...startSail(startPose(A.key), boat), x: A.x + Math.cos(a) * r, z: A.z + Math.sin(a) * r, heading: a + Math.PI }, t = 0; if (groundAt(s.x, s.z) > -6) continue;
      for (; t < 40 && !(s.crash > 0); t += DT) s = step(s, { steer: 0, gas: 1, boost: false }, boat, t); if (!(s.crash > 0)) continue;
      for (let u = 0; u < 3; u += DT) s = step(s, { steer: 0, gas: 0, boost: false }, boat, t + u);
      const B = PLACES[(i * 7 + k * 5 + 3) % PLACES.length]; if (B === A) continue; n++; const to = zoneOf(B), end = drive(s, to, boat, 900); if (end !== "arrive") bad.push(`${key} ${A.key} → ${B.key}: ${end}`);
    } }); }
  assert.ok(n > 40, `해본 길 ${n}`); assert.deepEqual(bad, []);
});

test("갈 길이 없으면 들이받기를 멈춘다", () => {
  const pond = (x: number, z: number) => Math.hypot(x, z) < 45 ? -12 : 6, boat = BOATS[0], s = startSail({ x: 0, z: 0, heading: 0 }, boat);
  assert.equal(drive(s, { x: 400, z: 0 }, boat, 90, pond, pond), "stuck");
});

test("화면도 같은 막힘 살피기를 쓰고, 닻을 내리면 자동 이동이 꺼진다", () => {
  const scene = read("./voyage3d/scene.ts");
  assert.match(scene, /autoChk\.back > 0 \? backHelm\(go\.helm\)/); assert.match(scene, /pilotWatch\(autoChk, dt, go, face != null\)/);
  assert.match(scene, /autoChk = startWatch\(pilot\.all, autoChk\.tries\)/, "길을 다시 짠 뒤 d 가 끝없는 값이면 영영 들이받는다");
  const anchor = scene.slice(scene.indexOf("function anchor("), scene.indexOf("function anchor(") + 700); assert.match(anchor, /if \(auto\) autoStop\("off"\)/);
});

test("부표 밭은 어느 길로 왔든 가까운 셋이 보인다", () => {
  const farms = new SeaFarms(() => {}) as unknown as { seat(x: number, z: number): void; slot: unknown[] };
  for (const a of PLACES) for (const b of PLACES) { if (a === b) continue; const p = startPose(a.key), q = startPose(b.key), d = Math.hypot(q.x - p.x, q.z - p.z);
    for (let u = 0; u <= d; u += 60) { const x = p.x + (q.x - p.x) * u / d, z = p.z + (q.z - p.z) * u / d; farms.seat(x, z);
      for (const f of FARMS) assert.ok(Math.hypot(f.x - x, f.z - z) - FARM_R > 240 || farms.slot.includes(f), `${a.key} → ${b.key} ${Math.round(u)}m 에서 가까운 밭이 안 보인다`); } }
});

const HARBOURS = PLACES.filter((p) => quayLine(p.key));
test("항구의 나무 부두 · 방파제 · 묶인 배를 뚫고 지나가지 못하고, 부딪혀도 빠져나온다", () => {
  assert.equal(HARBOURS.length, 3); let hit = 0;
  for (const p of HARBOURS) for (const key of ["raft", "fisher", "cruise"]) { const boat = BOATS.find((b) => b.key === key)!;
    // 부두 양옆 · 부두 끝 · 방파제 양쪽(안 · 밖)에서 곧장 들이받는다
    for (const [out, side, turn] of [[66, 46, -1], [66, -46, 1], [118, 0, 2], [96, 6, 3], [118, 92, -1]] as const) {
      const fx = Math.cos(p.face), fz = Math.sin(p.face), aim = turn === 2 ? p.face + Math.PI : turn === 3 ? p.face + Math.PI / 2 : Math.atan2(fx * turn, -fz * turn);
      let s: Sail = { ...startSail({ x: p.x + fx * out - fz * side, z: p.z + fz * out + fx * side, heading: aim }, boat) }, deep = -99; if (seaFloor(s.x, s.z) > -4) continue;
      const run = (helm: Helm, sec: number) => { for (let i = 0; i < sec * 60; i++) { s = stepSail(s, helm, boat, { t: 0, amp: 0, wind: { angle: 0, power: 0 }, ground: (x, z) => Math.max(groundAt(x, z), quayGround(x, z, Math.cos(s.heading), Math.sin(s.heading), boat.len, boat.len * 0.32)), flow: () => ({ x: 0, z: 0 }) }, 1 / 60); if (s.crash > 2) hit++; for (const u of [-0.42, 0, 0.42]) deep = Math.max(deep, harbourInside(s.x + Math.cos(s.heading) * boat.len * u, s.z + Math.sin(s.heading) * boat.len * u, 0, 0, 0, 0)); } };
      run({ steer: 0, gas: 1, boost: false }, 14); assert.ok(deep < 0.6, `${p.key} ${key} ${out}/${side}: ${deep.toFixed(1)}m 들어감`);
      const at = { ...s }; let away = 0; for (const helm of [{ steer: 0, gas: -1, boost: false }, { steer: 1, gas: 1, boost: false }]) { s = { ...at }; run(helm, 8); away = Math.max(away, Math.hypot(s.x - at.x, s.z - at.z)); } assert.ok(away > 8, `${p.key} ${key} ${out}/${side}: 갇힘 ${away.toFixed(1)}m`);
    } }
  assert.ok(hit > 20, `부딪힌 횟수 ${hit}`);
});

test("자동 이동 길은 항구의 부두 · 방파제를 돌아간다 — 그림과 부딪힘은 같은 자리 표를 쓴다", () => {
  const bad: string[] = [];
  for (const key of ["raft", "cruise"]) { const boat = BOATS.find((b) => b.key === key)!;
    for (const a of PLACES) for (const b of PLACES) { if (a === b) continue; const w = pilotWay(startPose(a.key), zoneOf(b), seaFloor, pilotRoom(boat));
      for (let i = 1; i < w.length; i++) { const p = w[i - 1], q = w[i], n = Math.hypot(q.x - p.x, q.z - p.z); for (let u = 0; u < n; u += 2) { const x = p.x + (q.x - p.x) * u / n, z = p.z + (q.z - p.z) * u / n; if (harbourInside(x, z, 0, 0, 0, 0) > 0 || groundAt(x, z) > -2) { bad.push(`${key} ${a.key} → ${b.key}`); u = n; } } } } }
  assert.deepEqual([...new Set(bad)], []);
  const isle = read("./voyage3d/islands.ts"), scene = read("./voyage3d/scene.ts");
  for (const w of ["moleLine(p, side)", "pier(k, PIER_LEN)", "pierBoats(p).entries()", "squidBoats(p).entries()"]) assert.ok(isle.includes(w), w);
  assert.match(scene, /newPilot\(s, z, seaFloor, boat\)/); assert.match(scene, /ringsTo\(s, z, 0, seaFloor, boat, pilot\.way\)/); assert.match(scene, /roomy\(seaFloor,/);
});

test("끌려가는 대물은 방파제 · 부두를 지나가지 않는다", () => {
  let n = 0; const o = { x: 0, z: 0, h: 0 };
  for (const p of HARBOURS) for (const len of [6.8, 14, 24]) for (let k = 0; k < 80; k++) {
    const zone = zoneOf(p), a = k * 2.4, r = Math.sqrt((k + 0.5) / 80) * (zone.r - 2), at = { x: zone.x + Math.cos(a) * r, z: zone.z + Math.sin(a) * r, h: k * 1.7 };
    const h = planHaul(at, zone, { len, wide: len * 0.36 }, (x, z) => seaFloor(x, z, 3) < -1.4, k, 0); if (!h) continue; n++;
    for (let arc = 0; arc < h.r * 6.3; arc += 2) for (const u of [-h.l - h.b, 0, h.l + h.b]) { towAt(h, arc, u, o); assert.ok(harbourInside(o.x, o.z, 0, 0, 0, 0) <= 0, `${p.key} ${len}m ${k}`); }
  }
  assert.ok(n > 300, `끌려간 길 ${n}`); assert.match(read("./voyage3d/scene.ts"), /\(x, z\) => seaFloor\(x, z, 3\) < -1\.4, seed, seaNow\(\)/);
});

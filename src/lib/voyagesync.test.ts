// 바다 화면 맞추기 · 자동 항해(2026-12-18 [사용자: "내화면과 상대방화면이 아에 똑같았으면 좋겠어" · "맵에서 목표짂으면 자동으로 움직이는것도 구현해줘"])
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BOATS, HOME_KEY, PLACES, SEA_LOOP_S, WAVES, WHALE_LIFE_S, autoHelm, groundAt, passRing, placeAt, ringMissed, ringReach, ringsTo,
  seaClock, speedOf, startPose, startSail, stepSail, swellAt, swellBase, swellK, waveAt, whalesNear, windAt, zoneOf, type Sail,
} from "./voyage.ts";
import { newPilot, pilotStep } from "./seapilot.ts";
import { readAct, readSink, readSurge, packAct } from "./searoom.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("바다 시계 — 서버 시각만의 함수, 2시간마다 접혀도 물결은 이어진다", () => {
  const P = SEA_LOOP_S * 1000;
  assert.equal(seaClock(0), 0); assert.equal(seaClock(P + 1500), 1.5); assert.equal(seaClock(-500), SEA_LOOP_S - 0.5);
  // 같은 시각이면 어느 폰이든 같은 바다 시계 — 장면을 연 때와 무관
  const now = Date.UTC(2026, 11, 18, 3, 21, 7, 250); assert.equal(seaClock(now), seaClock(now));
  for (const [x, z] of [[0, 0], [431, -912], [-1770, 260], [55.5, 1203]]) {
    const a = waveAt(x, z, SEA_LOOP_S - 1e-7, 1), b = waveAt(x, z, 0, 1);
    assert.ok(Math.abs(a.y - b.y) < 1e-4 && Math.abs(a.nx - b.nx) < 1e-4 && Math.abs(a.nz - b.nz) < 1e-4, `접히는 곳에서 끊김 ${x},${z}`);
  }
  // 빠르기는 2시간에 정수 바퀴 — 예전 값과 0.2% 안
  const RAW = [8.6, 7.1, 5.6, 4.3, 3.4];
  WAVES.forEach(([, , l, , s], i) => { const turns = s * SEA_LOOP_S / l; assert.ok(Math.abs(turns - Math.round(turns)) < 1e-9); assert.ok(Math.abs(s / RAW[i] - 1) < 0.002); });
  // 물결 높이는 자리 · 날씨만의 함수(예전엔 내 배 자리의 높이를 따라가 화면마다 같은 물이 다른 높이였다)
  for (const wx of ["rain", "snow", "clear", null] as const) assert.ok(Math.abs(swellAt(800, -300, wx) - swellBase(800, -300) * swellK(wx)) < 1e-12);
});

test("장면 · 셰이더가 바다 시계를 같이 쓴다 — 물결 · 거품 · 하늘 · 구름 · 오가는 배 · 다른 사람 배", () => {
  const scene = src("./voyage3d/scene.ts"), ocean = src("./voyage3d/ocean.ts"), life = src("./voyage3d/life.ts"), sky = src("./voyage3d/sky.ts");
  assert.match(scene, /const water = \{ t: seaT, amp:/);
  assert.match(scene, /sky\.uniforms\.uTime\.value = seaT; ocean\.uniforms\.uTime\.value = seaT; ocean\.uniforms\.uAmp\.value = wxk;/);
  assert.match(scene, /wake\.uniforms\.uTime\.value = seaT/);
  assert.match(scene, /clouds\.step\(pal, frames, level > 0 \? 3 : 1, seaT\)/);
  assert.match(scene, /others\.update\(otherSrc\(\), Date\.now\(\), dt, seaT,/);
  assert.match(scene, /life\.update\(dt, t, now, seaT,/);
  assert.doesNotMatch(scene, /waveAt\([^)]*, t, /, "물결에 장면 시계(t)를 넘기지 않는다");
  // 시계가 1.5초 넘게 튀면(보정이 막 들어옴) 배를 물 위에 다시 얹는다 — 물결만 튀면 배가 날아간다
  assert.match(scene, /if \(seaJump\) \{ seaJump = false; if \(s\.air <= 0\) s = \{ \.\.\.s, y: yAt\(s\.x, s\.z\), vy: 0 \}; \}/);
  // 셰이더의 물결 높이도 자리마다(swellBase 와 같은 식)
  assert.match(ocean, /float swell\(vec2 p\)\{ return \.5\+1\.05\*smoothstep\(250\.,1500\.,length\(p\)\); \}/);
  assert.match(ocean, /float a=uAmp\*swell\(w\.xz\)\*calm\(depthAt\(w\.xz\)\)/);
  assert.ok(swellBase(250, 0) === 0.5 && Math.abs(swellBase(1500, 0) - 1.55) < 1e-12);
  assert.match(life, /this\.flowU\.uT\.value = seaT;/); assert.match(life, /Math\.sin\(seaT \* ROLL \+ f\.id\) \* 0\.03/); assert.match(life, /const ROLL = loopRate\(0\.9\)/);
  // 구름 — 칸 번호(바다 시계 ÷ 10초)로 정하고 섞는 정도도 시각으로
  assert.match(sky, /const e = Math\.floor\(sea \/ CLOUD_STEP\), u = sea \/ CLOUD_STEP - e;/); assert.match(sky, /this\.uniforms\.uMix\.value = u;/);
  assert.doesNotMatch(sky, /this\.clock \+= 4/);
  // 바람은 원래 서버 시각
  const now = 1_766_000_000_000; assert.deepEqual(windAt(now), windAt(now));
});

test("고래 — 서버 시각으로 정해진 같은 고래를 모두가 본다, 만나는 빈도는 예전과 비슷", () => {
  const now = 1_766_012_345_678, a = whalesNear(900, -700, now), b = whalesNear(900, -700, now);
  assert.deepEqual(a, b);
  // 150m 떨어진 두 사람 — 둘 다 가까이 보는 고래는 같은 자리 · 같은 때
  const p = whalesNear(0, 1200, now), q = whalesNear(150, 1200, now);
  for (const w of p) { const o = q.find((x) => x.id === w.id); if (o) assert.deepEqual(o, w); }
  for (const w of [...a, ...p]) { const age = (now - w.at) / 1000; assert.ok(age >= 0 && age <= WHALE_LIFE_S); assert.ok(groundAt(w.x, w.z) < -16 && !placeAt(w.x, w.z)); }
  // 깊은 바다를 20m/s 로 30분 달리면 몇 번 만나나(예전엔 깊은 물에서 55 ~ 85초마다 앞에 한 마리 — 약 0.8번/분)
  let met = 0; const seen = new Set<string>(), r = 1500, t0 = 1_766_000_000_000;
  for (let k = 0; k < 1800 * 4; k++) {
    const t = t0 + k * 250, ang = (k * 0.25 * 20) / r, x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    for (const w of whalesNear(x, z, t)) { const u = (t - w.at) / 1000, wx = w.x + Math.cos(w.a) * u * w.v, wz = w.z + Math.sin(w.a) * u * w.v; if (!seen.has(w.id) && Math.hypot(wx - x, wz - z) < 64) { seen.add(w.id); met++; } }
  }
  const perMin = met / 30; console.log(`  고래 만남 ${met}번 / 30분 = ${perMin.toFixed(2)}번/분`);
  assert.ok(perMin > 0.3 && perMin < 3, `${perMin}`);
});

test("같은 바다의 몸짓 · 큰 파도 · 가라앉기 — 숫자만 싣고 받은 값은 범위를 본다", () => {
  const m = packAct({ phase: "fight", power: 0.4, tension: 1.7, hold: true, lean: -2 }, 1234.6);
  assert.deepEqual(readAct(m as unknown as Record<string, unknown>), { act: { phase: "fight", power: 0.4, tension: 1, hold: true, lean: -1 }, e: 1235 });
  assert.equal(readAct({ p: 9, w2: 0, n: 0, l: 0 }), null); assert.equal(readAct({ p: 1.5, w2: 0, n: 0, l: 0 }), null); assert.equal(readAct({ p: 1, w2: "x", n: 0, l: 0 }), null);
  assert.deepEqual(readSurge({ x: 10, z: -20, f: 1.2, e: 300 }), { x: 10, z: -20, f: 1.2, e: 300 }); assert.equal(readSurge({ x: 1e9, z: 0, f: 0 }), null); assert.equal(readSurge({ x: 0, z: 0, f: 99 }), null);
  assert.deepEqual(readSink({ r: -1 }), { r: -1, e: 0 }); assert.equal(readSink({ r: 2 }), null);
  const sea = src("./useSea.ts"), scene = src("./voyage3d/scene.ts"), others = src("./voyage3d/others.ts");
  assert.match(sea, /sent = peer\.track\.lag\.at\(now, ob\.w\)/, "보낸 때는 그 사람 LagMeter 로 옮긴다");
  assert.match(sea, /if \(link\.send\(\{ \.\.\.packAct\(a, act \? now - act\.since : 0\), t: tag, w: now, f: fishing \? 1 : 0 \}\)\)/);
  assert.match(scene, /surge\.spawn\(s\.x, s\.z, from\); on\.share\?\.\(\{ k: "g", x: s\.x, z: s\.z, f: from \}\);/);
  assert.match(scene, /on\.share\?\.\(\{ k: "k", r: sinkRoll > 0 \? 1 : -1 \}\)/);
  assert.match(scene, /joinSurge: \(x: number, z: number, from: number, age: number\) => \{ if \(mode !== "sail" \|\| tow \|\| surge\.active/);
  // 대결 밖에서도 낚는 사람의 몸짓 · 줄 · 찌가 보인다
  assert.match(others, /const act = fish \? \(isFocus \? cap\.act\?\.\(o\.t\) \?\? null : null\) \?\? o\.act\?\.\(\) \?\? null : null;/);
  assert.match(others, /if \(isFocus \|\| act\) this\.place\(s, s\.hero, act, t, y, isFocus\)/);
  // 남의 배는 그 사람 화면의 자기 배와 같은 식으로 기운다(scene.place3d) · 가라앉으면 같은 몸짓
  assert.match(others, /m\.root\.position\.set\(p\.x \+ s\.rock\.sx, \(a0 \+ a1\) \/ 2 \* 0\.6 \+ yc \* 0\.4, p\.z \+ s\.rock\.sz\)/, "부딪혀 밀린 몫(seabump — 곧 0 으로 돌아온다)만 더한다");
  assert.match(scene, /rig\.position\.set\(s\.x, fl \? y : \(a0 \+ a1\) \/ 2 \* 0\.6 \+ y \* 0\.4, s\.z\)/);
  assert.match(others, /m\.root\.rotation\.x \+= r \* r \* \(3 - 2 \* r\) \* 1\.35 \* sk\.roll/);
  assert.match(scene, /roll = r \* r \* \(3 - 2 \* r\) \* 1\.35 \* sinkRoll/);
});

/* 자동 항해 — 실제 땅 · 실제 배 물리로 항구에서 낚시터마다, 배 열아홉 척 모두 */
function sail(boatKey: string, to: (typeof PLACES)[number]) {
  const boat = BOATS.find((b) => b.key === boatKey)!, zone = zoneOf(to);
  let s: Sail = startSail(startPose(HOME_KEY), boat);
  const pilot = newPilot(s, zone, groundAt, boat), rings = ringsTo(s, zone, 0, groundAt, boat, pilot.way).slice(0, 60), passed = new Set<number>(), reach = ringReach(boat);
  const dt = 1 / 20, limit = Math.hypot(zone.x - s.x, zone.z - s.z) / boat.speed * 3.2 + 90;
  let arrived = false, rings0 = 0, crash = 0, dist = 0;
  for (let t = 0; t < limit; t += dt) {
    const o = s; s = stepSail(s, pilotStep(pilot, s, boat, null).helm, boat, { t: t, amp: swellAt(s.x, s.z, null), wind: { angle: 0, power: 0.5 }, ground: groundAt }, dt);
    dist += Math.hypot(s.x - o.x, s.z - o.z); if (s.crash > 2) crash++;
    rings.forEach((r, i) => { if (passed.has(i) || Math.hypot(r.x - s.x, r.z - s.z) > reach) return; for (let j = 0; j <= i; j++) passed.add(j); s = passRing(s, boat); rings0++; });
    for (let i = 0; i < rings.length; i++) { if (passed.has(i)) continue; if (!ringMissed(rings, i, s)) break; passed.add(i); }
    if (placeAt(s.x, s.z)?.key === to.key && Math.hypot(zone.x - s.x, zone.z - s.z) < 16 && speedOf(s) < 3) { arrived = true; break; }
  }
  return { arrived, rings: rings.length, passedRings: rings0, crash, at: s, dist, way: pilot.all };
}
test("자동 항해 — 항구에서 낚시터 열일곱 곳 모두, 배 열아홉 척 모두 닿아 멈춘다", () => {
  const spots = PLACES.filter((p) => p.key !== HOME_KEY), fails: string[] = [], round: string[] = []; let rings = 0, through = 0, crashes = 0;
  for (const b of BOATS) for (const p of spots) { const r = sail(b.key, p); rings += r.rings; through += r.passedRings; crashes += r.crash; if (!r.arrived) fails.push(`${b.key}→${p.key}`); if (r.dist > r.way * 1.12 + 40) round.push(`${b.key}→${p.key} ${Math.round(r.dist)}/${Math.round(r.way)}m`); }
  console.log(`  ${BOATS.length * spots.length}길 · 고리 ${through}/${rings} 지남 · 세게 부딪힘 ${crashes}`);
  assert.deepEqual(fails, []);
  assert.deepEqual(round, [], "가장 짧은 길을 거의 그대로 간다 — 고리를 쫓아 구불구불 돌지 않는다(2026-12-31)");
  assert.ok(crashes === 0, "물가에 부딪히지 않는다");
  assert.ok(through / rings > 0.85, "자동으로 가도 고리를 거의 다 지난다");
});

test("자동 항해 — 손으로 몰면 꺼지고, 큰 파도엔 뱃머리를 돌리고, 닻을 내리면 끈다", () => {
  const boat = BOATS[0];
  const h = autoHelm({ x: 0, z: 0, heading: 0, vx: 0, vz: 0 }, { x: 0, z: 100 }, false, boat); assert.ok(h.steer > 0.9 && h.gas < 1);
  const near = autoHelm({ x: 0, z: 0, heading: 0, vx: 8, vz: 0 }, { x: 9, z: 0 }, true, boat); assert.ok(near.gas < 0.1, "닿기 전에 늦춘다");
  const face = autoHelm({ x: 0, z: 0, heading: 0, vx: 5, vz: 0 }, { x: 100, z: 0 }, false, boat, Math.PI / 2); assert.ok(face.steer > 0.9, "파도 쪽으로 돈다");
  const scene = src("./voyage3d/scene.ts"), game = src("../components/VoyageGame.tsx");
  // 바꾼 시험(2026-12-31) — 손으로 몰면(키 · 가속이 0 이 아니면) 꺼지는 것은 그대로다. 창을 열 때 화면이 보내는 '키 놓기(0, 0)'로는 이제 자동 항해도 안 꺼진다(채팅을 켜면 배가 섰다)
  assert.ok(scene.includes('helm: (h: Partial<Helm>) => { if (seated()) return; if (auto) { if (h.steer || h.gas) autoStop("off"); else { autoBoost = !!h.boost; return; } }'));
  assert.ok(scene.includes("go = pilotStep(pilot ?? autoPlan(z), s, boat, face)"), "키는 시험이 몬 것과 같은 함수가 정한다");
  assert.match(scene, /if \(mode !== "sail"\) \{ autoStop\("off"\); return; \}/);
  assert.match(scene, /face = surge\.standing \? surge\.from : null/);
  assert.match(scene, /dest: dest\?\.key \?\? null, \.\.\.\(auto \? \{ auto: true \} : \{\}\)/, "그래픽을 새로 지어도 자동 항해가 이어진다");
  assert.match(game, /if \(g\?\.autoSail\(true\)\) \{ setAuto\(true\);/, "지도에서 고르면 바로 출발");
});

test("대결 화면이 끊기던 것(2026-12-19) — presence 를 너무 자주 실어 서버가 막았다 · 빠져도 10초 남긴다 · 낚는 사람은 몸짓 소식으로도 안다", () => {
  const cb = src("./couplebroadcast.ts"), sea = src("./useSea.ts"), others = src("./voyage3d/others.ts");
  assert.match(cb, /export const TRACK_GAP_MS = 3000;/);
  assert.match(cb, /const json = JSON\.stringify\(e\.meta\); if \(json === e\.sent\) return;/, "같은 값은 다시 안 싣는다");
  assert.match(cb, /track\(meta\) \{\n\s+if \(!open\) return;\n\s+entry\.meta = meta;\n\s+pushTrack\(entry\);/, "모든 싣기가 간격을 지난다");
  assert.doesNotMatch(cb.replace(/function pushTrack[\s\S]*?\n\}/, ""), /\.track\(e\.meta\)|\.track\(meta\)/, "pushTrack 밖에서 바로 싣지 않는다");
  assert.match(sea, /export const PEER_GRACE_MS = 10_000;/);
  assert.match(sea, /for \(const \[k, p\] of map\) if \(!seen\.has\(k\) && !p\.lost\) p\.lost = now;/);
  assert.doesNotMatch(sea, /if \(!seen\.has\(k\)\) map\.delete\(k\)/, "presence 에서 빠졌다고 바로 지우지 않는다");
  assert.match(sea, /fishing: \(\) => p\.s === "fish" \|\| \(!!p\.mo && p\.mo\.fish && Date\.now\(\) - p\.mo\.heard < 6000\)/);
  assert.match(others, /const fish = o\.s === "fish" \|\| isFocus \|\| !!o\.fishing\?\.\(\)/, "대결 상대는 늘 낚는 사람으로 그린다");
});

import { seeded, HOP_SLOT_S } from "./voyage3d/life.ts";
test("날치 · 돌고래 · 주인 물고기도 두 화면이 같다 — 난수 대신 배 번호 + 서버 시각", () => {
  const a = seeded("abcd1234:4711"), b = seeded("abcd1234:4711"), c = seeded("abcd1234:4712");
  const xs = [a(), a(), a()]; assert.deepEqual(xs, [b(), b(), b()]); assert.notDeepEqual(xs, [c(), c(), c()]); assert.ok(xs.every((x) => x >= 0 && x < 1));
  assert.equal(HOP_SLOT_S, 6);
  const life = src("./voyage3d/life.ts"), scene = src("./voyage3d/scene.ts"), boss = src("./voyage3d/bossfish.ts");
  const hop = life.slice(life.indexOf("// 날치 — 빠르게"), life.indexOf("let n = 0; for (const h of this.hop)")); assert.doesNotMatch(hop, /Math\.random/);
  assert.match(scene, /const u = \(\(seaT \* POD_R \+ p\.off\) % 1\.7\) \/ 1\.7/, "돌고래가 뛰는 박자는 바다 시계"); assert.match(scene, /const POD_R = loopRate\(0\.55, 1\.7\);/);
  assert.match(scene, /others\.seen\.filter\(\(o\) => o\.pod/, "남의 배에도 돌고래");
  assert.match(scene, /chief\.update\(dt, seaT, s,/); assert.match(boss, /this\.t = \(\(time \+ seed\) % cyc \+ cyc\) % cyc;/); assert.doesNotMatch(boss, /this\.t \+= dt/);
});

test("끊김 — presence 의 묵은 자리가 위치 소식으로 그리던 배를 뒤로 끌지 않는다(2026-12-19 \"아직도 서로 끊기는 현상\")", async () => {
  const { Track, PRESENCE_TRUST_MS } = await import("./searoom.ts");
  const t0 = 1_000_000, tr = new Track({ x: 0, z: 0, h: 0, v: 10 }, t0);
  // 위치 소식이 오고 있다 — 0.25초마다 10m/s 로 앞으로
  for (let i = 1; i <= 8; i++) tr.hear({ x: i * 2.5, z: 0, h: 0, v: 10 }, t0 + i * 250, t0 + i * 250 - 100, 0);
  const before = tr.last.x;
  // 3초 묵은 presence 자리가 늦게 왔다 — 쓰지 않는다
  assert.equal(tr.seat({ x: 0, z: 0, h: 0, v: 10 }, t0 + 2100), false); assert.equal(tr.last.x, before);
  // 위치 소식이 끊긴 뒤(멈춘 사람 · 막 들어온 사람)엔 presence 자리를 쓴다
  assert.equal(tr.seat({ x: 40, z: 0, h: 0, v: 0 }, t0 + 2000 + PRESENCE_TRUST_MS + 10), true); assert.equal(tr.last.x, 40);
  assert.match(src("./useSea.ts"), /had\.track\.seat\(m\.p, now\)/); assert.doesNotMatch(src("./useSea.ts"), /had\.track\.push\(/);
});
test("끊김 — 대결 중 기다리는 동안에도 2초마다 몸짓을 보내 두 사람 채널이 '아직 있다'를 안다", async () => {
  const { Duel, MOTION_KEEP_MS } = await import("./seaduel.ts");
  assert.ok(MOTION_KEEP_MS <= 2000 && MOTION_KEEP_MS < 8000 / 3, "끊김 판정(8초) 안에 세 번 넘게");
  const d = new Duel("aaaaaaaa"), now = 5_000_000; (d as unknown as { state: unknown }).state = { k: "play", id: "x", peer: "bbbbbbbb", host: true, from: now };
  const mo = { phase: "wait" as const, power: 0, tension: 0, hold: false, lean: 0 };
  d.motion(mo, now); d.motion(mo, now + 1000); d.motion(mo, now + MOTION_KEEP_MS + 10);
  assert.equal(d.out.filter((o) => "to" in o && o.to === "duel").length, 2, "바뀌지 않아도 2초 뒤 한 번 더");
});
test("릴 돌리기 · 돌려 던지기 — 바다 여행의 낚시가 심해 다이얼 · 예전 던지기를 쓴다", () => {
  const g = src("../components/VoyageGame.tsx"), r = src("./voyageround.ts");
  assert.match(g, /<ReelDial game=\{reelGame\}/); assert.match(g, /traceMove\(tr, e\.clientX, e\.clientY/); assert.match(g, /traceRelease\(/);
  assert.match(r, /stepDeep\(r\.deep, dt, rps, r\.tune, back\)/); assert.match(r, /castScore\(o\.spin, o\.flick\)/);
  assert.match(src("../components/voyage/ReelDial.tsx"), /<DeepDial /);
});

test("릴 손 · presence 다시 싣기(2026-12-21) — 누른 채 판이 끝나도 손을 떼고, track 이 'timed out' · 'error' 로 끝나면 다시 싣는다", () => {
  const scene = src("./voyage3d/scene.ts"), dial = src("../components/voyage/ReelDial.tsx"), cb = src("./couplebroadcast.ts");
  // 힘겨루기에서 다른 단계로 넘어가면 hold 를 푼다(장면) · 다이얼이 누른 채 사라지면 hold(false)(화면)
  assert.match(scene, /if \(was === "fight" && round\.phase !== "fight"\) hold = false;/);
  assert.match(dial, /useEffect\(\(\) => \(\) => \{ if \(st\.current\.id !== -1\) \{ st\.current\.id = -1; game\(\)\?\.hold\(false\); \} \}, \[game\]\);/);
  // track() 은 실패해도 던지지 않는다 — 결과 값을 보고, 실패면 보낸 값을 지우고 간격 뒤 다시
  assert.match(cb, /\.track\(e\.meta\)\.then\(\(r\) => \{ if \(r !== "ok"\) failed\(\); \}, failed\)/);
  assert.match(cb, /const failed = \(\) => \{ if \(e\.ch !== ch \|\| e\.sent !== json\) return; e\.sent = undefined; if \(!e\.trackTimer\) e\.trackTimer = setTimeout\(/);
  assert.doesNotMatch(cb, /\.track\(e\.meta\)\.catch\(/);
});

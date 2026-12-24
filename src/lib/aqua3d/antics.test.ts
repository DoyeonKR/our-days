import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANTIC_S, anticAt, anticFree, anticPose, anticRepertoire, newAnticPose, type AnticKind } from "./antics.ts";

const kindsOf = (family: string) => new Set((anticRepertoire(family)?.picks ?? []).map((p) => p[0]));

test("종마다 가진 몸짓이 다르다 — 돌고래는 구르고 상어는 미끄러지고 작은 물고기는 튄다", () => {
  assert.ok(kindsOf("spotted_dolphin").has("roll"));
  assert.ok(kindsOf("steller_sea_lion").has("roll"));
  assert.ok(kindsOf("sea_otter").has("roll"));
  assert.ok(kindsOf("great_white").has("glide") && kindsOf("great_white").has("bank") && !kindsOf("great_white").has("roll"));
  assert.ok(kindsOf("spotted_eagle_ray").has("bank"));
  assert.ok(kindsOf("sea_turtle").has("glide") && !kindsOf("sea_turtle").has("dart"));
  assert.ok(kindsOf("emperor_penguin").has("dart") && kindsOf("emperor_penguin").has("weave"));
  assert.ok(kindsOf("bluefin").has("dart"));
  assert.ok(kindsOf("guppy").has("dart") && kindsOf("guppy").has("shimmy"));
  assert.ok(kindsOf("blue_whale").has("glide") && !kindsOf("blue_whale").has("dart"));
  // 낱말 안에 든 글자로 잘못 묶지 않는다(gray_whale 의 ray)
  assert.ok(!kindsOf("gray_whale").has("bank"));
});

test("제 움직임이 따로 있는 몸은 몸짓이 없다 — 바닥 · 해파리 · 두족류 · 북극곰 · 사람 · 굴/자리", () => {
  for (const f of ["flounder", "megamouth", "jellyfish", "octopus", "squid", "polar_bear", "yujin", "kappa", "moray", "giant_clam", "garden_eel", "starfish", "marine_iguana", "nautilus"])
    assert.equal(anticRepertoire(f), null, f);
  assert.equal(anticAt(7, "flounder", "flounder", 123), null);
});

test("같은 시각 = 같은 몸짓 · 프레임 간격과 무관", () => {
  for (const id of [1, 17, 4242]) for (const t of [0, 3.3, 100.25, 98765.4]) {
    const a = anticAt(id, "spotted_dolphin", "spotted_dolphin", t), b = anticAt(id, "spotted_dolphin", "spotted_dolphin", t);
    assert.deepEqual(a, b);
  }
  // 30 · 60 · 120fps 로 훑어도 같은 시각엔 같은 값
  const at = (hz: number) => { const out: string[] = []; for (let i = 0; i <= 20 * hz; i += hz / 10) { const a = anticAt(31, "guppy", "guppy", 500 + i / hz); out.push(a ? `${a.kind}:${a.u.toFixed(6)}` : "-"); } return out.join("|"); };
  assert.equal(at(30), at(60)); assert.equal(at(60), at(120));
});

test("물고기마다 다른 때에 다른 몸짓을 한다 — 다 같이 하지 않고, 가진 몸짓을 골고루 쓴다", () => {
  const seen = new Map<AnticKind, number>(); let busy = 0, total = 0, together = 0;
  for (let t = 1000; t < 1600; t += 0.5) {
    let now = 0;
    for (let id = 1; id <= 40; id++) { const a = anticAt(id, "guppy", "guppy", t); total++; if (a) { busy++; now++; seen.set(a.kind, (seen.get(a.kind) ?? 0) + 1); } }
    together = Math.max(together, now);
  }
  const share = busy / total;
  // 몸짓 중인 시간은 한 마리당 8 ~ 30% — 늘 헤엄만 하지도, 쉬지 않고 재주만 부리지도 않는다
  assert.ok(share > 0.08 && share < 0.3, `share ${share}`);
  assert.ok(together < 24, `together ${together}`);
  for (const k of ["dart", "shimmy", "weave", "glide", "bank"] as const) assert.ok((seen.get(k) ?? 0) > 0, k);
  // 열 마리가 5분 동안 한 번씩은 한다
  for (let id = 1; id <= 10; id++) { let did = false; for (let t = 0; t < 300 && !did; t += 0.25) did = !!anticAt(id, "steller_sea_lion", "steller_sea_lion", t); assert.ok(did, `id ${id}`); }
});

test("몸짓은 한 창 안에서 시작하고 끝난다 — 시작 · 끝에서 자리 · 기울기가 0 이고 중간에 튀지 않는다", () => {
  const pose = newAnticPose();
  for (const fam of ["spotted_dolphin", "great_white", "guppy", "emperor_penguin", "sea_turtle", "orca", "manatee"]) for (const id of [3, 11, 29, 57]) {
    let prev: { roll: number; fwd: number; side: number; lift: number; pitch: number } | null = null, prevOn = !!anticAt(id, fam, fam, 2000 - 1 / 60), starts = 0; // 재기 시작할 때 이미 하던 몸짓은 시작으로 세지 않는다
    for (let i = 0; i < 240 * 60; i++) {
      const t = 2000 + i / 60, a = anticAt(id, fam, fam, t);
      if (a) {
        anticPose(a, pose);
        assert.ok(a.dur <= ANTIC_S[a.kind] * 2 + 1e-9 && a.u >= 0 && a.u < 1);
        const roll = a.kind === "roll" ? Math.abs(Math.sin(pose.roll / 2)) : Math.abs(pose.roll); // 한 바퀴 = 제자리
        if (!prevOn) { starts++; assert.ok(roll < 0.05 && Math.abs(pose.fwd) < 0.02 && Math.abs(pose.side) < 0.02 && Math.abs(pose.lift) < 0.02 && Math.abs(pose.pitch) < 0.01, `${fam} ${a.kind} start`); }
        else if (prev) {
          // 60fps 한 프레임에: 구르기 12° · 자리 몸길이 5% 안
          assert.ok(Math.abs(pose.roll - prev.roll) < 0.21, `${fam} ${a.kind} roll step ${pose.roll - prev.roll}`);
          assert.ok(Math.abs(pose.fwd - prev.fwd) < 0.05 && Math.abs(pose.side - prev.side) < 0.05 && Math.abs(pose.lift - prev.lift) < 0.05, `${fam} ${a.kind} offset step`);
        }
        assert.ok(pose.beat > 0.1 && pose.beat < 3 && pose.amp > 0.3 && pose.amp < 1.5);
        prev = { roll: pose.roll, fwd: pose.fwd, side: pose.side, lift: pose.lift, pitch: pose.pitch };
      } else if (prevOn && prev) {
        const roll = Math.abs(Math.sin(prev.roll / 2));
        assert.ok((Math.abs(prev.roll) < 0.05 || roll < 0.05) && Math.abs(prev.fwd) < 0.02 && Math.abs(prev.side) < 0.02 && Math.abs(prev.lift) < 0.02, `${fam} end`);
      }
      prevOn = !!a;
    }
    assert.ok(starts >= 2, `${fam} ${id} starts ${starts}`);
  }
});

test("튀어 나간 몸은 뒤로 가 보이지 않는다 — 돌아오는 빠르기가 느린 순항(몸길이 0.5배/초)보다 느리다", () => {
  const pose = newAnticPose(); let worst = 0;
  for (const gain of [0.75, 1.15]) { let prev = 0; for (let i = 0; i <= 280; i++) { const u = i / 280; anticPose({ kind: "dart", u, dur: ANTIC_S.dart, side: 1, gain }, pose); if (i) worst = Math.max(worst, (prev - pose.fwd) / (ANTIC_S.dart / 280)); prev = pose.fwd; } }
  assert.ok(worst < 0.5, `back speed ${worst}`);
});

test("쉬는 중 · 모래 · 땅 위 · 먹이 · 멈춘 몸은 몸짓을 안 한다", () => {
  const swim = { ground: 0, hover: 0 };
  assert.equal(anticFree("roll", swim, 0, 1), 1);
  assert.equal(anticFree("glide", swim, 0, 0), 1); // 미끄러지기는 느려도 된다
  assert.equal(anticFree("dart", swim, 0, 0.1), 0);
  assert.equal(anticFree("roll", { ground: 1, hover: 0 }, 0, 1), 0);
  assert.equal(anticFree("roll", { ground: 0, hover: 1 }, 0, 1), 0);
  assert.equal(anticFree("roll", { ...swim, land: 0.5 }, 0, 1), 0);
  assert.equal(anticFree("roll", { ...swim, upright: 0.5 }, 0, 1), 0);
  assert.equal(anticFree("roll", { ...swim, feed: 0.6 }, 0, 1), 0);
  assert.equal(anticFree("roll", swim, 0.3, 1), 0);
  const half = anticFree("roll", { ground: 0.5, hover: 0 }, 0, 1); assert.ok(half > 0.4 && half < 0.6);
});

test("장면이 몸짓을 얹는다 — 물고기 시계 · 움직임 줄이기 · 놀람/재주/사냥/손님 제외 · 벽 · 물가 · 장식 지키기", () => {
  const src = readFileSync(new URL("./scene.ts", import.meta.url), "utf8");
  assert.ok(src.includes("anticAt(id,m.family,m.key,fishT,ANTIC)"));
  // 열 때마다 다른 시각에서 시작한다(같은 몸짓이 처음부터 되풀이되지 않게) · 겁먹은 먹잇감 · 다가가는 사냥꾼은 안 한다
  assert.ok(src.includes("fishT=Math.floor(gameClock()/1000)%7200;"));
  assert.ok(src.includes("*(1-Math.min(1,Math.abs(motion.fear[j]??0)*3))"));
  assert.ok(src.includes("if(!reduced.matches&&motion.count){let j=0;for(const[id,m]of swimmers)"));
  assert.ok(src.includes("m.visit||startles.has(id)||breaches.has(id)||(meal&&(id===meal.predId||id===meal.ghostId))?null:anticAt("));
  assert.ok(src.includes("let po=motion.hall?0:kf;"));
  // 구르기는 시작할 때 정하고 끝까지 돈다(중간에 풀리면 뒤집힌 채 툭 되돌아온다)
  assert.ok(src.includes("if(!rollOn&&an.u<.12&&kf>.85){rollLatch.set(m,t0);rollOn=true;}"));
  assert.ok(src.includes('if(an.kind==="roll"){if(!rollOn)p.roll=0;}else p.roll*=kf;'));
  assert.ok(src.includes("x=clamp(x,Math.min(-mx,x0),Math.max(mx,x0))"));
  assert.ok(src.includes("habitat.shoreX(y-L*.2,z)-L*.45"));
  // 길(fishstep · habits)은 몸짓을 모른다 — 화면 전용
  for (const f of ["./fishstep.ts", "./habits.ts", "./world.ts"]) assert.ok(!readFileSync(new URL(f, import.meta.url), "utf8").includes("antics"), f);
});

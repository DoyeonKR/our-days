/* 바다 여행의 함께 끌어올리기(2026-12-17) — 규칙 자체(시간 초과 · 묵은 판 · +15%p)는 fishcoop.test 가 잰다. 여기는 바다 여행이 그 규칙을 맞게 잇는지 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as T from "three";
import { coopChance, wantHelp } from "./fishcoop.ts";
import { FIXED_CAPTURE, pinCapture } from "./fishing.ts";
import { createIsland } from "./island.ts";
import { BOATS, mateLook } from "./voyage.ts";
import { makeBoat } from "./voyage3d/boats.ts";
import { crewSpot } from "./voyage3d/crew.ts";
import { BARE } from "./voyagewear.ts";

const code = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "");
const game = code("../components/VoyageGame.tsx"), coop = code("../components/voyage/useCoop.ts"), css = readFileSync(new URL("../styles/voyage.css", import.meta.url), "utf8");

test("담길 확률 — 상대가 건지면 +15%p(95% 까지), 확률이 정해진 물고기는 함께해도 그대로", () => {
  assert.equal(coopChance(0.68, true), 0.83); assert.equal(coopChance(0.9, true), 0.95); assert.equal(coopChance(0.68, false), 0.68);
  for (const [family, p] of Object.entries(FIXED_CAPTURE)) assert.equal(pinCapture(family, coopChance(0.5, true)), p, family);
  assert.match(game, /pinCapture\(fish\.family, coopChance\(captureChance\([^\n]*\), C\.helped\)\)/, "고정 확률이 바깥이어야 한다"); assert.match(game, /fish\?\.boss \? 1 :/);
});
test("부르는 때 — 힘겨루기 끝자락에 한 번. 건졌다고 접지 않고, 담기 · 팔기를 누르거나 놓치면 접는다", () => {
  const o = { linked: true, partnerReady: true, method: "float", boss: false, dist: 0.2, coop: { k: "idle" } as const, asked: false }; assert.ok(wantHelp(o)); assert.ok(!wantHelp({ ...o, asked: true })); assert.ok(!wantHelp({ ...o, dist: 0.6 })); assert.ok(!wantHelp({ ...o, partnerReady: false }));
  assert.match(game, /if \(r\.phase === "fight" && r\.fight\) coopRef\.current\?\.ask\(r\.fight\.dist\)/);
  const landed = game.match(/if \(r\.phase === "landed"\) \{[^\n]*/)?.[0] ?? ""; assert.ok(landed); assert.doesNotMatch(landed, /coop|C\./, "배 위에서는 상대의 결과가 대개 건진 뒤에 온다");
  assert.match(game, /if \(r\.phase === "lost"\) \{ coopRef\.current\?\.lost\(\)/); assert.match(game, /p = chance, me = C\.helped \? \{ \.\.\.by, helped: true \} : by; C\.keep\(\);/, "확률 · 받쳐 준 몫(2026-12-21 경험치 +1/4)을 먼저 잡고 접는다"); assert.match(coop, /const keep = \(\) => \{ setKept\(helped\);/, "저장이 실패해 다시 눌러도 보너스가 남는다");
  assert.match(game, /const again = \(\) => \{[^\n]*C\.clear\(\)/); assert.match(game, /r\.phase !== "power"[^\n]*return; C\.clear\(\)/, "새로 던지면 묵은 판 번호를 비운다");
});
test("돕는 쪽 — 바다가 멈추고 내 조작이 막히며, 저장은 하지 않는다. 내 판 · 덮는 창이 있으면 부탁을 받지 않는다", () => {
  assert.match(game, /covered = masked \|\| C\.helping/); assert.match(game, /pause\(covered\)/); assert.match(game, /L\.coach \|\| L\.covered/); assert.match(game, /busy \|\| sheet \|\| covered\) return/);
  const ready = game.match(/ready: ready && idle && [^}]*/)?.[0] ?? ""; for (const w of ["!masked", "!sheet", "!coach", "!busy", "!glDown", "!noGl", "isNewcomer"]) assert.ok(ready.includes(w), w);
  assert.match(game, /idle = seen\.mode === "sail" \|\| seen\.phase === "idle" \|\| seen\.phase === "lost" \|\| \(seen\.phase === "landed" && !!result\)/);
  assert.doesNotMatch(coop, /saveIsland|islandAct|seasonAdd|\.channel\(|getSupabase/); assert.match(coop, /useFishCoop/, "옛 낚시 화면과 같은 채널이어야 한 사람이 옛 화면이어도 만난다");
  for (const c of [".voy-stick", ".voy-boost", ".voy-dock", ".voy-hint"]) assert.ok(css.match(/\.voy-shell\.is-helping > :is\([^)]*\)/)?.[0].includes(c), c);
});
test("상대가 서는 자리 — 배 열아홉 척 · 양옆 모두 발밑이 갑판이고 낚시꾼 · 뗏목 돛대와 겹치지 않는다", () => {
  for (const b of BOATS) for (const side of [1, -1] as const) {
    const m = makeBoat(b.key); m.root.updateMatrixWorld(true); const p = crewSpot(b.key, side, new T.Vector3()), gaps: number[] = [];
    for (const [dx, dz] of [[0, 0], [0.14, 0.14], [-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14]]) { const hit = new T.Raycaster(new T.Vector3(p.x + dx, p.y + 1.7, p.z + dz), new T.Vector3(0, -1, 0)).intersectObject(m.root, true).find((h) => ((h.object as T.Mesh).material as T.Material).colorWrite); if (hit) gaps.push(hit.point.y - p.y); }
    const top = gaps.sort((a, c) => a - c)[gaps.length >> 1]; assert.ok(gaps.length >= 3 && Math.abs(top) <= 0.06, `${b.key} ${side}: 갑판이 발보다 ${(top * 100).toFixed(0)}cm`);
    assert.ok(Math.hypot(p.x - m.spot.x, p.z - m.spot.z * side) >= 0.65, b.key); if (b.key === "raft") assert.ok(Math.hypot(p.x - 0.1, p.z + 0.75) > 0.5, "돛대");
  }
});
test("상대의 차림 — 저장된 상대의 옷, 아직 안 고른 상대는 나와 다른 몸", () => {
  const s = createIsland("둘", null, 0), w = (wear: object) => ({ ...s, fishPlus: { voyage: { wear } } }) as typeof s;
  assert.equal(mateLook(w({ me: { body: "m" }, you: { body: "f", skin: 3 } }), "me").skin, 3); assert.deepEqual(mateLook(w({ me: { body: "m" } }), "me"), BARE.f); assert.deepEqual(mateLook(w({ me: { body: "f" } }), "me"), BARE.m);
});
test("방해하지 않기 — 거절하면 3분 쉬고, 상대의 몸은 낚는 도중에 짓지 않는다", () => {
  assert.match(coop, /REST_MS = 180_000/); assert.match(coop, /ready: ready && !rest/); assert.match(coop, /link\.decline\(\); setRest\(true\)/); assert.match(game, /if \(calm \|\| crewAct\) game\.current\?\.crew\(/);
});

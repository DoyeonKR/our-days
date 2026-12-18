/* 바다 여행이 말없이 버리지 않는 것(2026-12-17) — 끊긴 그래픽 연결 뒤의 화면 · 건진 물고기 · 하루 상자 상한의 까닭 · 3D 를 못 여는 기기 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CRATES_A_DAY, cratesTaken, noteTrip, voyageOf } from "./voyage.ts";
import { createIsland } from "./island.ts";

const code = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
const game = code("../components/VoyageGame.tsx"), scene = code("./voyage3d/scene.ts"), arcade = code("../components/GameArcade.tsx");

test("그래픽 연결이 끊기면 장면을 통째로 새로 짓고, 배 자리 · 판 · 가던 곳을 이어 간다", () => {
  assert.match(scene, /snapshot: \(\): VoyageSnap => \(\{ sail: s, mode, side, aim, round, dest: dest\?\.key \?\? null, \.\.\.\(auto \? \{ auto: true \} : \{\}\), \.\.\.\(sinkT >= 0 \? \{ sink: \{ t: sinkT, roll: sinkRoll > 0 \? 1 : -1 \} \} : \{\}\) \}\)/);
  // 가라앉던 중에 끊겨도 이어 가라앉고 집으로 — 안 그러면 가라앉는 막이 어두운 채 남았다(2026-12-18 리뷰)
  assert.match(scene, /if \(r\.sink && r\.mode === "sail"\) \{ sinkT = r\.sink\.t; sinkRoll = r\.sink\.roll; \}/);
  assert.match(scene, /if \(start\.resume\) \{ const r = start\.resume; s = \{ \.\.\.r\.sail/);
  assert.match(game, /lost: \(\) => \{ lostAt = Date\.now\(\); setGlDown\("wait"\); rebuild\(\); \}, restored: rebuild/, "돌아와도 구워 둔 그림은 비어 있다 — 두 길 모두 새로 짓는다");
  assert.match(game, /resume\.current = g\.snapshot\(\);/); assert.match(game, /\[ready, fresh, onHud, say, gen, act, coupleId, seaApi\]/);
  assert.match(game, /if \(document\.hidden\) void saveRef\.current\(true\); else rebuild\(\);/, "앱이 숨은 동안 끊겼으면 돌아왔을 때 짓는다");
  assert.match(game, /rebuilt\.current\.length >= REBUILD_MAX\) \{ setGlDown\("stuck"\)/, "끝없이 다시 짓지 않는다");
});
test("건진 물고기를 두고 닫으면 묻고, 판 값이 저장된 뒤에만 닫는다 — 뒤로 가기도 같은 길", () => {
  const close = game.slice(game.indexOf("const requestClose"), game.indexOf("const sheetRef"));
  assert.match(close, /잡은 물고기를 팔고 닫을까요\?/); assert.match(close, /if \(ok && \(await finish\("sell"\)\)\) onClose\(\);/);
  assert.match(close, /지금 닫으면 이번 판은 끝나요/); assert.match(close, /return requestClose\(\); \}\);/);
  assert.match(game, /<CloseButton onClose=\{requestClose\} \/>/); assert.match(game, /masked = shop \|\| asking/, "묻는 동안 판은 멈춘다");
});
test("3D 를 못 여는 기기는 그림 낚시로 보낸다 — 닫힌 화면을 할 수 있다고 말하지 않는다", () => {
  assert.doesNotMatch(game, /원래 낚시는 그대로/); assert.match(game, /onClick=\{onOldFishing\}>그림 낚시로 열기/); assert.match(arcade, /onOldFishing=\{\(\) => setOpen\("fishing"\)\}/);
});
test("상자는 하루 열 개까지 하트를 준다 — 다 건지면 남은 상자를 치우고 까닭을 말한다", () => {
  let st = createIsland("상자", null, 0); const trip = (crates: number[]) => ({ at: "home", found: [], crates, dist: 0, combo: 0 }), day = "2026-12-17";
  const a = noteTrip(st, trip(Array.from({ length: CRATES_A_DAY }, (_, i) => i)), day); st = a.state; assert.ok(a.coins > 0); assert.equal(noteTrip(st, trip([30, 31]), day).coins, 0); assert.equal(cratesTaken(voyageOf(st), day).length, CRATES_A_DAY);
  assert.match(game, /all\.size >= CRATES_A_DAY\) \{ g\.clearCrates\(\); say\("오늘 상자는/); assert.match(game, /내일 또 떠올라요/);
});

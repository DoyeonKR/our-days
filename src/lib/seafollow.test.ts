// 사람 따라가기 · 먼 사람 표시(2026-12-22) — 규칙(seafollow.ts)과 그것을 쓰는 자리(장면 · 그리기 · 화면)를 고정한다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAR_TAG_AT, FOLLOW_GAP, FOLLOW_NEAR, FOLLOW_REPLAN_S, FOLLOW_STUCK_M, followGap, distText, farSpot, farText, followNext, followPoint, followStale, followStuck, roomy } from "./seafollow.ts";
import { BOATS, PLACES, groundAt, seaRoute, zoneOf } from "./voyage.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("큰 배로 따라가도 다 와서 상대 배를 밀지 않는다 — 가장 긴 두 배가 앞뒤로 서도 틈이 남는다", () => {
  const longest = Math.max(...BOATS.map((b) => b.len));
  for (const b of BOATS) { assert.ok(followGap(b.len) >= FOLLOW_GAP); assert.ok(followGap(b.len) - (b.len + longest) / 2 >= 3, b.key); }
  assert.equal(followGap(5), FOLLOW_GAP, "작은 배는 예전 그대로");
});

test("갈 곳 — 상대 배 앞 FOLLOW_GAP 에서 멈춘다 · 이미 그 안이면 더 가지 않는다", () => {
  const p = followPoint({ x: 0, z: 0 }, { x: 100, z: 0 });
  assert.equal(p.x, 100 - FOLLOW_GAP); assert.equal(p.z, 0);
  const q = followPoint({ x: 10, z: 10 }, { x: 10 + 30, z: 10 + 40 }); // 50m 떨어짐
  assert.ok(Math.abs(Math.hypot(40 - q.x, 50 - q.z) - FOLLOW_GAP) < 1e-9, "상대에게서 정확히 gap");
  assert.deepEqual(followPoint({ x: 5, z: 5 }, { x: 5 + FOLLOW_GAP - 1, z: 5 }), { x: 5, z: 5 }, "안이면 내 자리");
  assert.deepEqual(followPoint({ x: 5, z: 5 }, { x: 5, z: 5 }), { x: 5, z: 5 }, "같은 자리여도 NaN 이 아니다");
  assert.ok(FOLLOW_NEAR > FOLLOW_GAP, "멈춰 기다리는 거리는 갈 곳보다 조금 넉넉하다(문턱에서 떨지 않게)");
});

test("길 다시 짜기 — 상대가 움직였을 때만 · 가까울수록 자주 · 매 프레임은 아니다", () => {
  const at = { x: 0, z: 0 };
  assert.equal(followStale(at, { x: 10, z: 0 }, 400, 99), false, "조금 움직인 것으론 안 짠다");
  assert.equal(followStale(at, { x: 31, z: 0 }, 100, FOLLOW_REPLAN_S), true, "가까이선 30m 만 움직여도");
  assert.equal(followStale(at, { x: 31, z: 0 }, 1000, 99), false, "멀리선 남은 거리의 1/5 까지 그대로 간다");
  assert.equal(followStale(at, { x: 201, z: 0 }, 1000, 99), true);
  assert.equal(followStale(at, { x: 500, z: 0 }, 100, FOLLOW_REPLAN_S - 0.1), false, "방금 짰으면 기다린다");
});

test("길의 점 — 가까이 온 점은 지난 것으로 · 다 지나면 길이", () => {
  const way = [{ x: 10, z: 0 }, { x: 100, z: 0 }, { x: 200, z: 0 }];
  assert.equal(followNext(way, 0, { x: 0, z: 0 }), 1, "첫 점은 이미 닿았다");
  assert.equal(followNext(way, 1, { x: 50, z: 0 }), 1);
  assert.equal(followNext(way, 1, { x: 190, z: 0 }), 1, "건너뛰지 않는다 — 차례로만 지난다");
  assert.equal(followNext(way, 2, { x: 190, z: 0 }), 3);
  assert.equal(followNext([], 0, { x: 0, z: 0 }), 0);
});

test("막힘 — 내 배가 못 움직였을 때만 · 달아나는 상대 · 다 온 것 · 파도 마주 보기는 막힘이 아니다", () => {
  assert.equal(followStuck(300, FOLLOW_STUCK_M - 1, false), true);
  assert.equal(followStuck(300, 120, false), false, "나는 잘 가고 있다(상대가 더 빨라 거리가 안 줄어도)");
  assert.equal(followStuck(FOLLOW_NEAR, 0, false), false, "다 와서 서 있는 것");
  assert.equal(followStuck(300, 0, true), false, "큰 파도를 마주 보는 중");
});

test("섬을 돌아간다 — 낚시터에서 낚시터로 가는 길의 점은 모두 물 위", () => {
  const ground = roomy(groundAt, 9); let legs = 0;
  for (const a of PLACES) for (const b of PLACES) { if (a === b) continue; const from = zoneOf(a), to = followPoint(from, zoneOf(b)); const way = seaRoute(from, to, ground);
    assert.ok(way.length >= 2); for (const p of way.slice(1, -1)) { assert.ok(groundAt(p.x, p.z) < -1, `${a.key}→${b.key} 길의 점이 얕다`); legs++; } }
  assert.ok(legs > 0, "돌아가는 길이 하나도 없으면 이 시험이 아무것도 안 본다");
  assert.equal(roomy(groundAt, 0), groundAt, "여유가 없으면 그대로");
});

test("먼 사람 이름표 — 가까우면 그 자리 · 멀면 그 방향 FAR_TAG_AT · 글은 이름과 거리", () => {
  const me = { x: 100, z: -50 };
  assert.deepEqual(farSpot(me, { x: 100 + 300, z: -50 }), { x: 400, z: -50, d: 300 });
  const f = farSpot(me, { x: 100, z: -50 + 3000 });
  assert.ok(Math.abs(f.x - 100) < 1e-9 && Math.abs(f.z - (-50 + FAR_TAG_AT)) < 1e-9 && f.d === FAR_TAG_AT, "방향은 그대로 · 거리만 당긴다");
  assert.equal(farText("유진", 1234), "유진 · 1.2km");
  assert.equal(farText("유진", 874), "유진 · 850m", "1km 안은 50m 단위 — 이름표를 자주 다시 그리지 않는다");
  assert.equal(distText(874), "870m"); assert.equal(distText(2040), "2.0km");
});

test("장면 — 따라가기는 자동 항해 위에 얹는다 · 손으로 몰거나 닻을 내리면 꺼진다 · 떠난 사람은 '떠났어요'", () => {
  const sc = src("./voyage3d/scene.ts");
  assert.ok(sc.includes('if (chase) { chaseStep(dt); return; }'), "자동 항해 걸음에서 갈린다 — 그 앞의 '항해 중이 아니면 끈다'를 그대로 탄다");
  assert.ok(sc.includes('const p = c.at(); if (!p) { autoStop("lost"); return; }'));
  assert.ok(sc.includes("if (followStale(c.planned, p, left, c.t)) chasePlan(p);"));
  assert.ok(sc.includes("if (left <= near && face == null) helm = { steer: 0, gas: 0, boost: false };"), "다 오면 멈춰 기다린다(끄지 않는다)");
  // 창을 열면 화면이 키를 놓는다(0, 0) — 그것으로 꺼지면 안 된다. 바꾼 시험(2026-12-31) — 따라가기만의 예외였는데 낚시터로 가는 자동 항해도 같아졌다(채팅을 켜면 배가 섰다)
  assert.ok(sc.includes('if (auto) { if (h.steer || h.gas) autoStop("off"); else { autoBoost = !!h.boost; return; } }'));
  assert.ok(sc.includes("if (dressing || showing) { helm = { steer: 0, gas: 0, boost: false }; return; }"), "배 고르기 · 옷 갈아입기 중엔 서 있는다(마지막 키로 혼자 가지 않는다)");
  assert.ok(sc.includes("auto = false; autoEnd = null; chase = null;"), "자동 항해가 꺼지는 모든 길에서 같이 꺼진다");
  assert.ok(sc.includes('mode = "fish"; if (chase) autoStop("off");'), "닻을 내리면 바로 끝난다 — 자동 항해 걸음은 항해 중에만 돌아서, 그냥 두면 닻을 올릴 때 다시 따라갔다");
  assert.ok(sc.includes("seaRoute(s, followPoint(s, p, followGap(boat.len)), roomy(groundAt, Math.max(8, boat.len * 0.55))).slice(1)"), "섬을 돌아가는 길 — 물길 고리(점수)는 깔지 않는다");
  assert.ok(sc.includes("if (!dest || mode !== \"sail\" || sinkT >= 0) return false; chase = null; auto = true;"), "낚시터로 자동 항해를 켜면 따라가기는 내려놓는다");
});

test("그리기 — 배를 안 그리는 사람도 이름표는 선다 · 대결 · 옷 갈아입기 중엔 거둔다", () => {
  const o = src("./voyage3d/others.ts");
  assert.ok(o.includes("this.farTags(all, keep, me, y, cap.hide || !!cap.focus || !!cap.quiet);"));
  assert.ok(src("./voyage3d/scene.ts").includes('quiet: mode === "fish" && round.phase !== "idle" });'), "낚시 판이 도는 동안(던지기 ~ 낚아 올린 카드 · 주인 겨루기)엔 거둔다 — 깊이를 안 봐서 당긴 화면의 내 캐릭터를 덮는다");
  assert.ok(o.includes("if (keep.has(e.o.t) || e.o.sink?.()?.gone) continue;"), "배를 그리는 사람 · 가라앉은 사람은 뺀다");
  assert.ok(o.includes("label.material.depthTest = false;"), "섬에 가리지 않는다");
});

test("화면 — 사람 목록 · 큰 지도에서 따라가고, 따라가는 중 칸을 누르면 멈춘다 · 장면이 스스로 멈추면 표시도 지운다", () => {
  const v = src("../components/VoyageGame.tsx"), m = src("../components/voyage/SeaMap.tsx");
  assert.ok(v.includes('onClick={() => followTo(p.t)}>{follow === p.t ? "멈추기" : "따라가기"}</ActionButton>'));
  assert.ok(v.includes("follow={follow} onPerson={followTo}"));
  assert.ok(v.includes("onClick={() => game.current?.follow(null)}"));
  assert.ok(v.includes('if (seen.mode === "fish") { say("닻을 올리면 따라갈 수 있어요"); return; }'), "낚시를 끊지 않는다");
  assert.ok(v.includes("if (followRef.current) { followRef.current = null; setFollow(null); say(e === \"lost\""));
  assert.ok(v.includes("if (!g.follow(() => seaMap.current.get(t)?.track.shown ?? null))"), "잠깐 끊긴 사람(lost)은 떠난 게 아니다 — 목록에서 빠져야 끝난다");
  assert.ok(m.includes("{people?.map((p) => { const [x, y] = spread(p.x, p.z), isle ="));
  assert.ok(m.indexOf("{people?.map(") < m.indexOf("{PLACES.map((p) => { const need"), "사람 핀이 낚시터 핀 아래 — 낚시터에서 낚는 사람이 그 낚시터 핀을 덮지 않는다");
  assert.ok(!src("../styles/voyage.css").includes(".voy-pin.is-person { z-index"), "z-index 로 다시 위에 올리지 않는다");
});

test("새 버전 — 바다를 여는 순간 확인하고, 못 바꿨으면 바다 화면이 안내한다", () => {
  const u = src("../components/UpdateChip.tsx"), v = src("../components/VoyageGame.tsx");
  assert.ok(u.includes("if (entering && canEnterReload() && reloadOnce(j.v)) return;"));
  assert.ok(u.includes("window.addEventListener(UPDATE_CHECK, onEnter);") && u.includes("window.removeEventListener(UPDATE_CHECK, onEnter);"));
  assert.ok(u.includes("window.dispatchEvent(new Event(UPDATE_READY));"));
  const enter = u.slice(u.indexOf("function canEnterReload("), u.indexOf("const MINE"));
  assert.ok(enter.includes("isBusy()") && !enter.includes("aqua-shell"), "올리는 중만 피하고 게임 창은 막지 않는다");
  assert.ok(v.includes("window.addEventListener(UPDATE_READY, on); window.dispatchEvent(new Event(UPDATE_CHECK));"));
  assert.ok(v.includes("{stale && <div className=\"voy-sea-new\">"));
});

// 뜰채 — 몰아서 건지기(2026-11-14) [사용자: "모든 낚시게임이 다 타이밍 류 낚시게임인데 뜰채 낚시 방법을 개편하고 변경하자"]
// 잠그는 것: 언제 누르나가 아니라 어디로 모나가 결과를 가른다 — 물가 · 구석으로 모는 봇이 쫓기만 하는 봇보다 빨리 · 솜씨 좋게 건지고,
// 누르는 때가 없어 반응이 늦어도 끝까지 따라가면 건진다(오래 걸리고 솜씨가 낮을 뿐). 그물을 세워 두기만 하면 물고기를 못 건진다. 봇은 사람보다 규칙적이다 — 값이 아니라 범위를 잠근다.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SPOTS } from "./fishing.ts";
import { HERD_AREA, HERD_DASH_CD, HERD_TIME_S, HERD_VORTEX_CD, herdBest, herdInPocket, herdPinned, herdTune, startHerd, stepHerd, triggerHerdDash, triggerHerdVortex, type Herd } from "./fishingmodes.ts";

const root = join(import.meta.dirname, "../..");
const code = (f: string) => readFileSync(join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const DT = 1 / 30;

type Mode = "corner" | "chase" | "park";
/** 한 판 — corner: 물고기와 가까운 구석을 잇는 줄에서 물고기 바로 뒤(트인 물 쪽)에 그물을 둬 구석으로 민다 · chase: 물고기를 곧장 쫓는다 · park: 그물을 아래 가운데에 세워 둔다 */
function play(spotKey: string, bait: number, eff: number, net: number, seed: number, mode: Mode, lag = 0.15) {
  const spot = SPOTS.find((s) => s.key === spotKey)!;
  const tune = herdTune(net, { power: eff, line: eff });
  let h: Herd = startHerd(spot, 5, bait, seed);
  const hist: Herd[] = [];
  let tgt = h.fish.findIndex((f) => !f.haul.junk);
  if (tgt < 0) tgt = 0;
  while (h.status === "on") {
    hist.push(h);
    const seen = hist[Math.max(0, hist.length - 1 - Math.round(lag / DT))];
    const f = seen.fish[tgt];
    let tx = f.x, ty = f.y;
    if (mode === "park") { tx = 0.5; ty = 0.8; }
    if (mode === "corner") {
      const cx = f.x < 0.5 ? HERD_AREA.x[0] : HERD_AREA.x[1], cy = f.y < 0.66 ? HERD_AREA.y[0] : HERD_AREA.y[1];
      const ux = f.x - cx, uy = (f.y - cy) * 1.25, ul = Math.hypot(ux, uy) || 1;
      tx = f.x + (ux / ul) * 0.1;
      ty = f.y + ((uy / ul) * 0.1) / 1.25;
    }
    h = stepHerd(h, DT, tx, ty, tune);
  }
  return h;
}
const runs = (spot: string, bait: number, eff: number, net: number, mode: Mode, lag = 0.15, n = 120) =>
  Array.from({ length: n }, (_, i) => play(spot, bait, eff, net, i * 131 + 7, mode, lag));
const caughtRate = (hs: Herd[]) => hs.filter((h) => h.status === "caught").length / hs.length;
const fishRate = (hs: Herd[]) => hs.filter((h) => h.status === "caught" && !h.fish[h.caught].haul.junk).length / hs.length;
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : Infinity; };
const gotFish = (h: Herd) => h.status === "caught" && !h.fish[h.caught].haul.junk;
const caughtTimes = (hs: Herd[]) => median(hs.filter((h) => h.status === "caught").map((h) => h.t));
/** 물고기(쓰레기 말고)를 건진 판의 시간 · 솜씨 — 쫓다가 쓰레기에 그물이 걸리는 건 몰이 솜씨가 아니다 */
const fishTimes = (hs: Herd[]) => median(hs.filter(gotFish).map((h) => h.t));
const meanQ = (hs: Herd[]) => hs.reduce((a, h) => a + (gotFish(h) ? h.quality : 0), 0) / hs.length;

test("몰면 잘 건진다 — 첫 낚시터 · 시작 장비로도 대부분 · 한 판은 몇 초 걸린다(한 번에 끝나지 않는다)", () => {
  const hs = runs("brook", 0, 0, 0, "corner");
  assert.ok(caughtRate(hs) > 0.85, `건진 비율 ${caughtRate(hs)}`);
  const t = caughtTimes(hs);
  assert.ok(t > 2.5 && t < 16, `한 판 가운데값 ${t.toFixed(1)}초`);
});

test("길이 결과를 가른다 — 구석으로 모는 쪽이 곧장 쫓는 쪽보다 빨리, 더 좋은 솜씨로 건진다", () => {
  for (const [spot, bait] of [["brook", 0], ["harbor", 1], ["ocean", 4], ["abyss", 6]] as const) {
    const corner = runs(spot, bait, 15, 2, "corner"), chase = runs(spot, bait, 15, 2, "chase");
    assert.ok(fishTimes(corner) < fishTimes(chase), `${spot}: 몰기 ${fishTimes(corner).toFixed(1)}초 · 쫓기 ${fishTimes(chase).toFixed(1)}초`);
    assert.ok(meanQ(corner) > meanQ(chase), `${spot}: 솜씨 몰기 ${meanQ(corner).toFixed(2)} · 쫓기 ${meanQ(chase).toFixed(2)}`);
  }
});

test("타이밍 게임이 아니다 — 누르는 때가 없다: 반응이 0.15초든 0.45초든 끝까지 따라가면 건진다(늦을수록 오래 걸릴 뿐) · 귀한 놈은 쫓기만 해선 오래 걸린다", () => {
  for (const [spot, bait] of [["brook", 0], ["harbor", 1], ["ocean", 4]] as const) {
    const fast = fishRate(runs(spot, bait, 15, 2, "chase", 0.15)), slow = fishRate(runs(spot, bait, 15, 2, "chase", 0.45));
    assert.ok(Math.abs(fast - slow) < 0.1 && slow > 0.85, `${spot}: 0.15초 ${fast} · 0.45초 ${slow}`);
  }
  const t = (spot: string, bait: number) => fishTimes(runs(spot, bait, 15, 2, "chase"));
  assert.ok(t("abyss", 6) > t("brook", 0) + 3, "귀할수록 덜 지쳐 쫓기만 하면 오래 걸린다");
});

test("그물을 세워 두기만 하면 물고기를 못 건진다 — 물고기는 다가오는 그물을 피한다", () => {
  const hs = runs("brook", 0, 0, 0, "park");
  assert.ok(fishRate(hs) < 0.1, `세워 둔 그물에 든 물고기 ${fishRate(hs)}`);
});

test("트인 물에선 그물 밑으로 빠져나간다 · 구석에 몰렸거나 지쳤을 때만 붙잡힌다 · 빠져나가면 진행이 되돌아간다", () => {
  const spot = SPOTS.find((s) => s.key === "brook")!;
  const tune = herdTune(0, { power: 0, line: 0 });
  const h0 = startHerd(spot, 5, 0, 3);
  const open: Herd = { ...h0, nx: 0.5, ny: 0.66, fish: [{ ...h0.fish[0], x: 0.5, y: 0.66, vx: 0, vy: 0, stam: 1, dwell: 0 }] };
  assert.equal(herdPinned(open.fish[0]), false);
  const a = stepHerd(open, 0.05, 0.5, 0.66, tune);
  assert.equal(a.fish[0].dwell, 0, "트인 물 · 기운 있는 물고기는 안 붙잡힌다");
  const pinned: Herd = { ...h0, nx: HERD_AREA.x[0] + 0.03, ny: HERD_AREA.y[1] - 0.02, fish: [{ ...h0.fish[0], x: HERD_AREA.x[0], y: HERD_AREA.y[1], vx: 0, vy: 0, stam: 1, dwell: 0 }] };
  const b = stepHerd(pinned, 0.2, HERD_AREA.x[0], HERD_AREA.y[1], tune);
  assert.ok(b.fish[0].dwell > 0, "구석에 몰린 물고기는 붙잡힌다");
  assert.ok(herdBest(b).p > 0 && herdBest(b).p <= 1);
  const away = stepHerd({ ...b, nx: 0.85, ny: 0.5 }, 0.2, 0.85, 0.5, tune);
  assert.ok(away.fish[0].dwell < b.fish[0].dwell, "빠져나가면 되돌아간다");
});

test("귀할수록 빠르고 덜 지친다 · 같은 입력 같은 결과 · 다 큰 놈은 없다 · 시간이 다 되면 흩어진다", () => {
  const spot = SPOTS.find((s) => s.key === "abyss")!;
  for (let i = 0; i < 30; i++) {
    const h = startHerd(spot, 20, 6, i * 17 + 1);
    for (const f of h.fish) assert.notEqual(f.haul.stage, 2);
    const real = h.fish.filter((f) => !f.haul.junk).sort((a, b) => a.haul.difficulty - b.haul.difficulty);
    if (real.length >= 2 && real[0].haul.difficulty < real[real.length - 1].haul.difficulty) {
      assert.ok(real[real.length - 1].flee > real[0].flee && real[real.length - 1].tire < real[0].tire);
    }
  }
  assert.deepEqual(play("harbor", 1, 5, 1, 99, "corner"), play("harbor", 1, 5, 1, 99, "corner"));
  // 33ms 틱이든 한 번에 0.25초든 고정 걸음이라 결과가 같다
  const tune = herdTune(1, { power: 5, line: 5 });
  let x = startHerd(spot, 5, 1, 7), y = startHerd(spot, 5, 1, 7);
  for (let k = 0; k < 30; k++) x = stepHerd(x, 1 / 30, 0.3, 0.7, tune);
  for (let k = 0; k < 4; k++) y = stepHerd(y, 0.25, 0.3, 0.7, tune);
  assert.ok(Math.abs(x.nx - y.nx) < 0.02 && Math.abs(x.t - y.t) < 0.05);
  let idle = startHerd(spot, 5, 1, 7);
  for (let k = 0; k < (HERD_TIME_S + 1) * 4; k++) idle = stepHerd(idle, 0.25, 0.5, 0.8, tune);
  assert.equal(idle.status === "out" || idle.status === "caught", true);
  assert.ok(play("harbor", 1, 5, 1, 99, "corner").quality <= 1);
});

test("화면 — 뜰채는 몰아서 건지기로 돈다 · 피버는 붙잡는 도중에 · 내리치기 · 들어올리기는 없다", () => {
  const g = code("src/components/FishingGame.tsx") + code("src/components/fishing/roundTick.ts");
  assert.match(g, /stepHerd\(cur, dt, at\.x, at\.y, tune\)/);
  assert.match(g, /herdTune\(fs\.net, eff\)/, "뜰채 · 힘 · 줄 다루기가 그물에 듣는다");
  assert.match(g, /feverNow\(1 - best\.p,/);
  assert.match(g, /function beginScoop\(\) \{[\s\S]{0,400}planFever\(\);/, "판을 열 때 피버를 정한다");
  assert.match(g, /loseRound\("time"\)/);
  assert.doesNotMatch(g, /setPhase\("lift"\)|netDown\(|stepLift\(/);
  assert.match(g, /if \(method === "scoop"\) \{\s*beginScoop\(\);/, "던지지 않고 바로 판(가라앉기 없음)");
});

test("뜰채 v2 — 여울 포켓 안에서는 구석처럼 빠르게 붙잡히고, 휘두르기 대시는 쿨타임 · 돌진 · 물결 충격(기절)을 주며, 황금 거품은 시간 +2초 · 유인 보너스", () => {
  const spot = SPOTS.find((s) => s.key === "brook")!;
  const tune = herdTune(1, { power: 5, line: 5 });
  const h0 = startHerd(spot, 5, 0, 19);
  assert.equal(h0.pockets?.length, 2, "여울 포켓 2곳 생성");
  const pk = h0.pockets![0];
  // 여울 포켓 안에서 붙잡기 가속 확인
  const inPkt: Herd = { ...h0, nx: pk.x, ny: pk.y, fish: [{ ...h0.fish[0], x: pk.x, y: pk.y, vx: 0, vy: 0, stam: 1, dwell: 0 }] };
  assert.equal(herdInPocket(inPkt.fish[0], inPkt.pockets), true);
  const afterPkt = stepHerd(inPkt, 0.2, pk.x, pk.y, tune);
  assert.ok(afterPkt.fish[0].dwell > 0.22, `여울 포켓 가속 붙잡기 (${afterPkt.fish[0].dwell.toFixed(3)})`);
  // 휘두르기 대시 — 쿨타임 진입 + 주변 물고기 기절/스태미나 감소
  const nearFish: Herd = { ...h0, nx: 0.5, ny: 0.66, fish: [{ ...h0.fish[0], x: 0.5 + tune.netR, y: 0.66, vx: 0, vy: 0, stam: 1, dwell: 0, stun: 0 }] };
  const dashed = triggerHerdDash(nearFish, 0.7, 0.66, tune);
  assert.equal(dashed.dashCd, HERD_DASH_CD);
  assert.ok((dashed.dashLeft ?? 0) > 0, "대시 돌진 시작");
  assert.ok((dashed.fish[0].stun ?? 0) > 0.5 && dashed.fish[0].stam < 0.8, "물결 충격으로 기절 및 스태미나 감소");
  assert.equal(triggerHerdDash(dashed, 0.7, 0.66, tune), dashed, "쿨타임 중 재발동 불가");
  // 황금 거품 — 스치면 시간 보너스 + bonuses 증가 + 유인
  const withBubble: Herd = { ...h0, left: 15, nx: 0.4, ny: 0.6, bubble: { x: 0.4, y: 0.6, r: 0.055, life: 4, maxLife: 5.5 } };
  const popped = stepHerd(withBubble, 0.05, 0.4, 0.6, tune);
  assert.equal(popped.bubble, null, "거품 터짐");
  assert.equal(popped.bonuses, 1);
  assert.ok(popped.left > 16.5, `시간 +2초 보너스 (${popped.left.toFixed(2)})`);
  assert.ok(popped.lureAt && popped.lureAt.left > 0.8, "물고기 유인 발동");
});

test("뜰채 모바일 손맛(2026-12-08) — 제자리 대시는 가장 가까운 물고기 쪽으로 돌진 · 멀티터치/더블탭 · 아래 물가 도달 보정 · 도감 원탭 이동", () => {
  const spot = SPOTS.find((s) => s.key === "brook")!;
  const tune = herdTune(1, { power: 5, line: 5 });
  const h0 = startHerd(spot, 5, 0, 29);
  const targetRight: Herd = {
    ...h0, nx: 0.4, ny: 0.65,
    fish: [{ ...h0.fish[0], haul: { ...h0.fish[0].haul, junk: undefined }, x: 0.7, y: 0.65, vx: 0, vy: 0, stam: 1, dwell: 0 }],
  };
  // 그물 바로 위(0.4, 0.65)에서 대시 발동 시 위(0, -1)가 아니라 오른쪽 물고기(+1, 0)로 돌진해야 한다
  const d = triggerHerdDash(targetRight, 0.4, 0.65, tune);
  assert.ok((d.dashDx ?? 0) > 0.9 && Math.abs(d.dashDy ?? 0) < 0.2, `스마트 대시 방향 (${d.dashDx}, ${d.dashDy})`);
  const g = code("src/components/FishingGame.tsx");
  assert.match(g, /herdPtr\.current !== null && herdPtr\.current !== e\.pointerId/, "끌기 중 두 번째 손가락 탭으로 대시");
  assert.match(g, /now - herdTapAt\.current <= 280/, "한 손 더블탭으로 대시");
  assert.match(g, /const lift = HERD_LIFT \* \(1 - 0\.65 \* t\)/, "아래 물가에서 오프셋 완화");
  assert.match(g, /herdDashRef\.current = true;[\s\S]{0,120}pointerEvents:\s*"auto"/, "휘두르기 버튼은 pointer-events:none HUD 안에서 클릭을 받아야 한다");
  const p = code("src/components/FishingPanels.tsx");
  assert.match(p, /onlyUnseen/, "도감 미획득만 필터");
  assert.match(p, /onGoSpot\?\.\(s\.key|onGoSpot\(s\.key/, "도감에서 낚시터 · 추천 미끼 원탭 이동");
});

test("뜰채 v2 역동적 리뉴얼 — 충격파 · 기절 명중 카운트 · 플릭 스와이프 · 중복 대기 뜰채 제거 · 물살 궤적", () => {
  const spot = SPOTS.find((s) => s.key === "brook")!;
  const tune = herdTune(1, { power: 5, line: 5 });
  const h0 = startHerd(spot, 5, 0, 41);
  const near: Herd = {
    ...h0, nx: 0.5, ny: 0.66,
    fish: [{ ...h0.fish[0], haul: { ...h0.fish[0].haul, junk: undefined }, x: 0.5 + tune.netR, y: 0.66, vx: 0, vy: 0, stam: 1, dwell: 0, stun: 0 }],
  };
  const d = triggerHerdDash(near, 0.7, 0.66, tune);
  assert.ok(d.shock && d.shock.hits === 1 && d.shock.left > 0.3, "휘두르기 발동 시 수면 충격파 및 명중 수 기록");
  assert.equal(d.dashHits, 1, "누적 기절 명중 카운트 증가");
  assert.ok(d.fish[0].x < near.fish[0].x, "물결 충격에 걸린 물고기가 그물 쪽으로 와류 흡입된다");
  const stunnedDwell = stepHerd({ ...d, dashLeft: 0, nx: d.fish[0].x, ny: d.fish[0].y }, 0.2, d.fish[0].x, d.fish[0].y, tune);
  assert.ok(stunnedDwell.fish[0].dwell > 0.35, `기절 콤보 2.1배 붙잡기 가속 (${stunnedDwell.fish[0].dwell.toFixed(3)})`);
  const after = stepHerd(stepHerd({ ...d, fish: [{ ...d.fish[0], need: 10 }] }, 0.25, 0.7, 0.66, tune), 0.25, 0.7, 0.66, tune);
  assert.equal(after.shock, null, "충격파는 수명이 다하면 사라진다");
  const g = code("src/components/FishingGame.tsx");
  assert.match(g, /herdPoint\(x, y, true\)/, "첫 터치 시 플릭 기준점 리셋으로 오발 방지");
  assert.match(g, /high=\{phase === "fight" \|\| phase === "glow"\}/, "뜰채 스탬프가 상단 휘두르기 버튼을 가리지 않는다");
  const fx = code("src/lib/fishingfx.ts");
  assert.match(fx, /!this\.aimAt && this\.view\.phase !== "aim"/, "플레이 중 오른쪽 아래 중복 대기 뜰채 숨김");
  assert.match(fx, /aimTrail/, "뜰채 물살 궤적 및 대시 잔상");
  assert.match(fx, /herdDashBurst\(/, "대시 물보라 · 충격파 · 미세 진동 연출");
});

test("뜰채 v3 게임 방식 개편 — 올가미 회오리(원형 감싸 돌기) 대량 흡입 · 기절 · 슬램 즉시 포획 점프", () => {
  const spot = SPOTS.find((s) => s.key === "brook")!;
  const tune = herdTune(1, { power: 5, line: 5 });
  const h0 = startHerd(spot, 5, 0, 53);
  const clustered: Herd = {
    ...h0, nx: 0.5, ny: 0.66,
    fish: [
      { ...h0.fish[0], haul: { ...h0.fish[0].haul, junk: undefined }, x: 0.42, y: 0.64, vx: 0, vy: 0, stam: 1, dwell: 0, stun: 0 },
      { ...h0.fish[1], haul: { ...h0.fish[1].haul, junk: undefined }, x: 0.58, y: 0.68, vx: 0, vy: 0, stam: 1, dwell: 0, stun: 0 },
    ],
  };
  // 1) 올가미 회오리 발동 → 중앙으로 강력 흡입 + 1.45초 기절 + 포획 진행 즉시 점프 + 콤보 증가 + 쿨타임 진입
  const vx = triggerHerdVortex(clustered, 0.5, 0.66, 0.22);
  assert.ok(vx.vortex && vx.vortex.caught === 2, "회오리 안에 든 2마리 포착");
  assert.equal(vx.vortexCd, HERD_VORTEX_CD, "회오리 쿨타임 진입(무한 난사 방지)");
  assert.equal(triggerHerdVortex(vx, 0.5, 0.66, 0.22), vx, "회오리 쿨타임 중 재발동 불가");
  assert.ok((vx.fish[0].stun ?? 0) >= 1.4 && (vx.fish[1].stun ?? 0) >= 1.4, "대량 기절 적용");
  assert.ok(Math.abs(vx.fish[0].x - 0.5) < Math.abs(0.42 - 0.5), "소용돌이 중심으로 흡입");
  assert.ok(vx.fish[0].dwell > 0.25 && (vx.combo ?? 0) >= 1, "회오리 즉시 포획 진행 점프 및 콤보 상승");
  // 2) 빈 물 회오리는 vortexCount 보너스 없음 · 쓰레기는 흡입 대신 바깥으로 밀어냄
  const junkOnly: Herd = {
    ...h0, nx: 0.5, ny: 0.66,
    fish: [{ ...h0.fish[0], haul: { ...h0.fish[0].haul, junk: "boot" }, x: 0.55, y: 0.66, vx: 0, vy: 0, stam: 1, dwell: 0, stun: 0 }],
  };
  const vxJunk = triggerHerdVortex(junkOnly, 0.5, 0.66, 0.22);
  assert.equal(vxJunk.vortex?.caught, 0, "쓰레기는 포착 수에 들지 않는다");
  assert.equal(vxJunk.vortexCount, 0, "빈 물/쓰레기 회오리는 솜씨 보너스를 주지 않는다");
  assert.ok(vxJunk.fish[0].x > 0.55, "쓰레기는 회오리 바깥으로 밀려난다");
  // 3) 기절한 물고기에 슬램 대시 덮치기 → 한 방에 +65% 이상 점프해 단숨에 포획 완료!
  const slammed = triggerHerdDash({ ...vx, dashCd: 0, nx: vx.fish[0].x, ny: vx.fish[0].y }, vx.fish[0].x, vx.fish[0].y, tune);
  assert.ok(slammed.fish[0].dwell >= slammed.fish[0].need, "회오리 기절 + 슬램 대시 콤보로 단숨에 포획 완료");
  assert.ok((slammed.combo ?? 0) >= 2, "연속 콤보 증가");
  const g = code("src/components/FishingGame.tsx");
  assert.match(g, /herdVortexRef\.current = \{/, "원형 스와이프(올가미 회오리) 감지 및 발동");
  assert.match(g, /fish_scoop_v3/, "새 뜰채 v3 안내 키");
  assert.match(g, /e\.key === "Shift"/, "키보드 회오리 단축키(V/Shift)");
  const fx = code("src/lib/fishingfx.ts");
  assert.match(fx, /herdVortexBurst\(/, "회오리 폭발 물보라 · 3중 충격파 연출");
});

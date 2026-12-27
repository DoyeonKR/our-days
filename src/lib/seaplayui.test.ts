// 바다에서 할 거리의 화면 연결(2026-12-27) — 규칙은 sealog.test, 여기는 소스가 그 규칙을 한 길로 부르는지만 본다(장면 · 3D 파일은 불러오지 않는다).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const bare = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const game = bare(src("../components/VoyageGame.tsx")), hud = bare(src("../components/voyage/SeaPlayHud.tsx")), log = bare(src("../components/voyage/SeaLog.tsx")), scene = bare(src("./voyage3d/scene.ts")), css = src("../styles/voyage.css");

test("항해 저장 — 고리 수를 같이 싣고 noteSeaTrip 한 길로(실패하면 고리도 되돌린다)", () => {
  assert.ok(game.includes("saved: 0, rings: 0 })")); assert.ok(game.includes("trip.current.rings++;"));
  assert.ok(game.includes("noteSeaTrip(x, take, kstDate(gameNow()), whoRef.current, gameNow())")); assert.ok(game.includes("rings: n.rings + take.rings"), "저장 실패 때 되돌림");
  assert.ok(!/\bnoteTrip\(/.test(game), "옛 길(noteTrip 직접)은 없다 — 일지 숫자가 빠진다");
});
test("일지 창 — 여섯 번째 옆 단추 · 받을 훈장 수 · 늦게 받는 조각", () => {
  assert.ok(game.includes('"say" | "log" | null')); assert.ok(game.includes('onClick={() => open("log")}')); assert.ok(game.includes("badgesReady(st) > 0"));
  assert.ok(game.includes('const SeaLog = dynamic(() => import("@/components/voyage/SeaLog"), { ssr: false });'), "일지는 열 때 받는다");
  for (const fn of ["claimBadge(x, id)", "buyDeco(x, who, d.id)", "wearDeco(x, who, d.slot"]) assert.ok(log.includes(fn), fn);
  assert.ok(log.includes("confirmDialog({ message:"), "꾸미기는 사기 전에 묻는다"); assert.ok(log.includes("st.coins < d.price"), "모자라면 단추가 잠긴다");
});
test("조작 화면 — 저장은 전부 act 한 길 · 날짜는 gameNow 의 KST · 장면은 play() 로만", () => {
  for (const fn of ["salvage(x, w.id, grade, today, now)", "stampEvent(x, e, today)", "lightUp(x, key)", "finishTrial(x, course, ms, kstDate(gameNow()))", "sideBonus(x, today)"]) assert.ok(hud.includes(fn), fn);
  assert.ok(!hud.includes("Date.now()"), "기기 시계로 하루를 정하지 않는다"); assert.ok(!/Math\.random/.test(hud), "자리 · 판정에 난수 없음");
  assert.ok(hud.includes("void flush().then(() => act((x) => lightUp(x, key)))"), "등대는 찾은 곳을 먼저 적고 켠다");
  assert.ok(hud.includes("busy.stamp !== e.id && !lg.seen.includes(e.id) && eventSeen(e, now, h)"), "도장은 이벤트 하나에 한 번");
  assert.ok(hud.includes("if (P.sideOn && sailing && !busy.side && !(lg.day === today && lg.sidePaid))"), "나란히 달리기는 스위치가 켜져 있고 오늘 안 받았을 때만 센다");
  assert.ok(hud.includes("h.speed < WRECK_SLOW") && hud.includes("< WRECK_R"), "난파선은 가까이 · 천천히");
  assert.ok(hud.includes("c.samp.length < 4800"), "유령 기록 상한(40분)"); assert.ok(hud.includes("GHOST_KEY(course)"));
});
test("줄 감기 — 규칙은 stepWinch 하나 · 시계는 프레임 간격(최대 0.1초) · 포인터와 키보드 둘 다", () => {
  assert.ok(hud.includes("w = stepWinch(w, pull.current, dt, seed)")); assert.ok(hud.includes("Math.min(0.1, (t - last) / 1000)"));
  assert.ok(hud.includes("onPointerDown") && hud.includes("onLostPointerCapture") && hud.includes("onKeyDown") && hud.includes("onContextMenu"));
  assert.ok(hud.includes('role="dialog" aria-modal aria-label="난파선 인양"'));
});
test("나란히 달리기 스위치 — public/sea.json 의 side 가 true 일 때만(못 읽으면 꺼짐)", () => {
  const flag = JSON.parse(src("../../public/sea.json")) as { side?: unknown }, sw = bare(src("../components/voyage/useSeaSwitch.ts"));
  assert.equal(typeof flag.side, "boolean"); assert.ok(sw.includes("setOn(!!j && j[name] === true)")); assert.ok(sw.includes("useState(false)"));
  assert.ok(game.includes('useSeaSwitch("side")')); assert.ok(game.includes('sideOn={sideSwitch && meet && sea.state === "on"}'), "바다 연결이 켜져 있을 때만");
});
test("장면 — 등대 · 난파선 · 이벤트 · 코스는 SeaPlay 하나가 그리고 정리한다 · 깃발은 배를 갈아타도 다시 단다", () => {
  assert.ok(scene.includes("const play = new SeaPlay(spray, low); scene.add(play.root);")); assert.ok(scene.includes("play.dispose();"));
  assert.ok(scene.includes("play: () => play") && scene.includes("clock: () => t") && scene.includes("ghostRun: (on"));
  assert.ok(/flag\?\.dispose\(\); flag = null;[^\n]*disposeTree\(model\.root\)/.test(scene), "옛 배를 지우기 전에 깃발부터"); assert.ok(scene.includes("setFlag(flagId);"));
});
test("스타일 — 새 화면 글자는 12px 아래로 내려가지 않고, 움직임 줄이기를 따른다", () => {
  const mine = css.slice(css.indexOf("바다에서 할 거리(2026-12-27")); assert.ok(mine.length > 2000);
  for (const m of mine.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(+m[1] >= 12, `font-size ${m[1]}px`);
  assert.ok(mine.includes("@media (prefers-reduced-motion: reduce)"));
  assert.ok(css.includes("width: min(50px, calc((100vw - 58px) / 6))"), "옆 단추 여섯이 좁은 폰(320px)에서도 한 줄에"); assert.ok(/\(max-height: 480px\) and \(orientation: landscape\) and \(max-width: 640px\) \{ \.voy-side:not\(\.is-fish\)/.test(css), "낮은 가로 화면에서 자리 이름 칸을 덮지 않게"); assert.ok(mine.includes(".voy-winch-btn") && mine.includes("touch-action: none"));
});

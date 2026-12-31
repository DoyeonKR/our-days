// 바다 소식 — 물고기 떼가 뜬 낚시터 알림 · 싸움 중 뛰어오르기 · 등급 축하 (전부 그림과 알림뿐, 판 규칙은 그대로)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PLACES, SCHOOL_MS, HOME_KEY, schoolAt } from "./voyage.ts";
import { GLORY_FROM, GLORY_TEXT_FROM, LEAP_LEN_MAX, LEAP_ODDS, gloryBursts, leapScale, schoolLine, schoolNote, schoolSlot, schoolsNow } from "./seanews.ts";
import { BRAG_FROM } from "./seaphrases.ts";
import { GRADES } from "./aquarium.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const T0 = Date.UTC(2026, 11, 23, 3, 0, 0);

test("떼 소식은 schoolAt 과 같은 답을 낸다 — 따로 굴리는 주사위가 없다", () => {
  for (let k = 0; k < 40; k++) {
    const now = T0 + k * SCHOOL_MS + 1234, list = schoolsNow(now, { x: 0, z: 0 });
    assert.deepEqual(new Set(list.map((s) => s.key)), new Set(PLACES.filter((p) => schoolAt(p, now)).map((p) => p.key)));
    assert.ok(!list.some((s) => s.key === HOME_KEY), "항구에는 떼가 뜨지 않는다");
    for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].dist <= list[i].dist, "가까운 순");
    for (const s of list) assert.ok(s.left > 0 && s.left <= SCHOOL_MS);
  }
});

test("같은 칸 안에서는 답이 같고, 칸이 바뀌면 번호가 바뀐다 — 모두에게 같은 때 같은 곳", () => {
  const a = schoolsNow(T0 + 1000, { x: 10, z: 10 }), b = schoolsNow(T0 + SCHOOL_MS - 1000, { x: 10, z: 10 });
  assert.deepEqual(a.map((s) => s.key), b.map((s) => s.key));
  assert.equal(schoolSlot(T0 + 1000), schoolSlot(T0 + SCHOOL_MS - 1000));
  assert.equal(schoolSlot(T0 + SCHOOL_MS), schoolSlot(T0) + 1);
  assert.ok(b[0] ? b[0].left <= 1000 : true);
});

test("낚을 수 없는 곳은 알리지 않는다 · 지금 있는 곳은 한 줄에서 뺀다", () => {
  let now = T0; while (schoolsNow(now, { x: 0, z: 0 }).length < 2) now += SCHOOL_MS;
  const all = schoolsNow(now, { x: 0, z: 0 }), first = all[0];
  assert.ok(!schoolsNow(now, { x: 0, z: 0 }, (p) => p.key !== first.key).some((s) => s.key === first.key));
  assert.equal(schoolsNow(now, { x: 0, z: 0 }, () => false).length, 0);
  const line = schoolLine(all, first.key)!;
  assert.ok(line.startsWith(`${all[1].name}에 물고기 떼가 떴어요`) && !line.includes(first.name + "에"));
  assert.match(schoolLine(all, null)!, /물고기 떼가 떴어요\u00a0· [\d.]+(m|km)\u00a0·\u00a0\d+분\u00a0남음/);
  assert.equal(schoolLine([], null), null);
  assert.equal(schoolLine([first], first.key), null, "내가 있는 곳뿐이면 알릴 것이 없다");
  assert.equal(schoolNote([]), null);
  assert.ok(schoolNote(all)!.startsWith("지금 물고기 떼: " + first.name));
});

test("등급 축하 — 희귀부터 불꽃, 등급이 오를수록 많이, 끝없이 늘지는 않는다", () => {
  assert.equal(GRADES[GLORY_FROM], "희귀");
  assert.deepEqual(GRADES.map((_, i) => gloryBursts(i)), [0, 0, 0, 2, 4, 6, 8, 8]);
  assert.ok(LEAP_ODDS > 0.5 && LEAP_ODDS < 1, "뛰는 때가 더 많지만 매번은 아니다");
  assert.equal(GLORY_TEXT_FROM, BRAG_FROM, "큰 글자는 자랑이 나가는 등급과 같은 선에서");
  assert.deepEqual([0, 6, 10, 18, 24, 60].map((d) => leapScale(d, 0.42)), [1, 1, 1, 1.8, 2.4, 2.4], "작은 물고기: 멀수록 크게, 가까이서는 그대로, 끝없이 커지지 않는다");
  for (const len of [0.42, 0.8, 1.3, 2, 2.6]) for (const d of [5, 18, 40]) { const k = leapScale(d, len); assert.ok(k >= 1 && k * len <= Math.max(len, LEAP_LEN_MAX) + 1e-9, `길이 ${len} · 거리 ${d}`); }
  assert.equal(leapScale(40, 2.6), 1, "이미 큰 물고기는 키우지 않는다");
});

test("그림뿐이다 — 판 규칙 파일은 뛰어오르기도 축하도 모른다", () => {
  const scene = src("./voyage3d/scene.ts"), round = src("./voyageround.ts"), modes = src("./fishingmodes.ts"), v = src("../components/VoyageGame.tsx");
  for (const f of [round, modes]) assert.ok(!/gloryBursts|LEAP_ODDS|seanews/.test(f));
  assert.ok(scene.includes('import { LEAP_ODDS, gloryBursts, leapScale } from "../seanews.ts";'));
  // 판은 늘 "surge" 만 알린다(voyageround.asFight) — 그래서 뛰는 그림이 한 번도 나오지 않았다. 잠수가 시작되는 순간을 장면이 스스로 본다
  assert.ok(round.includes('event: "surge"'));
  assert.ok(scene.includes("const breach = ev && !dove && real && !start.reduced && !duelSpec && Math.random() < LEAP_ODDS; dove = ev;"), "잠수 한 번에 한 번만 · 움직임 줄이기에서는 안 뛴다 · 대결 중에는 안 뛴다(상대 폰의 반쪽 화면은 내 물고기를 그리지 않아 두 화면이 달라진다)");
  assert.ok(scene.includes('real = !!fishObj && !target?.boss && !/^(junk_|special_)/.test(fishObj.key);'), "쓰레기 · 유리병 · 보물 · 주인은 뛰지 않는다 — 주인은 모델이 그림 한 장으로 떨어져도 걸러지게 줄 끝의 것(target)으로 본다");
  assert.ok(scene.includes("const n = start.reduced || duelSpec ? 0 : gloryBursts(target?.grade ?? 0);"), "움직임 줄이기 · 대결 중에는 불꽃도 없다");
  assert.ok(v.includes("grade: c.junk || c.special ? undefined : GRADES.indexOf(c.grade)"), "쓰레기와 특별한 것은 등급이 없다");
});

test("화면 — 칸이 바뀔 때 한 번, 항해 중일 때만 알린다 · 지도에 떼 표시", () => {
  const v = src("../components/VoyageGame.tsx"), map = src("../components/voyage/SeaMap.tsx"), css = src("../styles/voyage.css");
  assert.ok(v.includes('if (!h || h.mode !== "sail" || h.round.phase !== "idle") return;'), "낚는 중에는 알림으로 가리지 않는다");
  assert.ok(v.includes("if (schoolSaid.current === slot) return;"));
  assert.ok(v.includes('if (document.querySelector(".voy-toast, .voy-sheet")) return; schoolSaid.current = slot;'), "다른 알림(큰 파도 방향 안내 등)이나 창이 떠 있으면 덮지 않고 다음 차례로 미룬다");
  assert.ok(v.includes("(p) => (LEVELS.get(p.key) ?? 1) <= levelRef.current"), "레벨이 되는 낚시터만");
  assert.ok(map.includes('${schools?.has(p.key) ? "is-school" : ""}') && map.includes(', 물고기 떼가 떠 있어요'));
  assert.ok(css.includes(".voy-pin.is-school i {") && css.includes("@media (prefers-reduced-motion: reduce) { .voy-pin.is-school i { animation: none; } .voy-glory { display: none; } }"));
  assert.ok(css.includes(".voy-shell.is-duel .voy-glory { display: none; }"), "대결 화면은 반쪽이라 큰 글자를 띄우지 않는다");
  assert.ok(css.includes(".voy-glory { position: absolute;") && /\.voy-glory \{[^}]*pointer-events: none/.test(css), "누르는 것을 가리지 않는다");
});

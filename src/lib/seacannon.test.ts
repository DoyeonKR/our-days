import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOAT_HP, FIRE_HEAR_MS, GUN_FLY_S, GUN_HP, GUN_MEND_S, GUN_RANGE, GUN_RELOAD_S, GUN_SHIELD_S, HARBOR_R, boatHp, fireFair, gunKillLine, hitOdds, hpPct, hullFired, hullHit, hullMend, hullPct, hullSafe, hullSwap, inHarbor, newHull, packFire, pickTarget, readFire, readPct } from "./seacannon.ts";
import { BOATS, HOME_KEY, startPose } from "./voyage.ts";
import { SEND_MIN_MS } from "./searoom.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const bare = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const HOME = startPose(HOME_KEY);

test("맞을 확률 — 가까울수록 · 상대가 느릴수록 잘 맞고, 늘 0.2 ~ 0.95 사이다", () => {
  assert.ok(hitOdds(10, 0) > hitOdds(GUN_RANGE, 0)); assert.ok(hitOdds(60, 0) > hitOdds(60, 20));
  for (const d of [0, 30, 90, GUN_RANGE, 400]) for (const v of [0, 8, 20, 60]) { const o = hitOdds(d, v); assert.ok(o >= 0.2 && o <= 0.95, `${d}m ${v}m/s → ${o}`); }
  assert.equal(hitOdds(0, 0), 0.95); assert.equal(hitOdds(-5, -5), 0.95);
});

test("겨눌 배 — 사거리 안에서 가장 가까운 배. 가라앉는 배 · 우리 항구 앞바다의 배는 겨누지 않는다", () => {
  const me = { x: HOME.x + 1000, z: HOME.z };
  const at = (t: string, dx: number, more = {}) => ({ t, x: me.x + dx, z: me.z, v: 3, ...more });
  assert.equal(pickTarget(me, [at("aaaa0001", 90), at("aaaa0002", 40), at("aaaa0003", GUN_RANGE + 1)])?.t, "aaaa0002");
  assert.equal(pickTarget(me, [at("aaaa0001", 40, { down: true }), at("aaaa0002", 90)])?.t, "aaaa0002");
  assert.equal(pickTarget(me, [at("aaaa0003", GUN_RANGE + 1)]), null); assert.equal(pickTarget(me, []), null);
  const edge = { x: HOME.x + HARBOR_R + 20, z: HOME.z };
  assert.equal(pickTarget(edge, [{ t: "aaaa0001", x: HOME.x + HARBOR_R - 30, z: HOME.z, v: 0 }]), null, "항구 안의 배");
  assert.equal(inHarbor(HOME.x, HOME.z), true); assert.equal(inHarbor(HOME.x + HARBOR_R + 1, HOME.z), false);
});

test("내 배의 몸 — 처음 대포로 뗏목은 세 번 맞으면 0, 안 맞고 버티면 3분의 1씩 고쳐지고, 되살아난 뒤엔 잠깐 안 맞는다", () => {
  let h = newHull(100); assert.equal(h.hp, GUN_HP); assert.equal(h.max, GUN_HP); assert.equal(GUN_HP, 100); assert.equal(hullSafe(h, 100), false);
  h = hullHit(h, 101); h = hullHit(h, 102); assert.equal(h.hp, GUN_HP - 68); h = hullHit(h, 103); assert.equal(h.hp, 0); assert.equal(hullHit(h, 104).hp, 0);
  let m = hullHit(newHull(0), 10); assert.equal(hullMend(m, 10 + GUN_MEND_S - 1).hp, GUN_HP - 34); m = hullMend(m, 10 + GUN_MEND_S); assert.equal(m.hp, GUN_HP, "가득 찬 체력을 넘지 않는다"); assert.equal(hullMend(m, 999), m, "가득 차면 그대로");
  assert.equal(hullMend(h, 999).hp, 0, "가라앉은 몸은 고쳐지지 않는다(되살아날 때 새 몸)");
  const s = newHull(50, true); assert.equal(hullSafe(s, 50 + GUN_SHIELD_S - 0.1), true); assert.equal(hullSafe(s, 50 + GUN_SHIELD_S), false);
  assert.equal(hullSafe(hullFired(s), 51), false, "내가 쏘면 보호는 끝난다");
});

test("배마다 체력 — 비싼 배일수록 많다. 고쳐지는 데 걸리는 시간은 어느 배나 같고, 갈아타도 남은 비율은 그대로다", () => {
  /* 2026-12-23 사용자: "비싼 배일수록 체력도 더 많아지는 구조" */
  for (let i = 1; i < BOATS.length; i++) { assert.ok(BOATS[i].price > BOATS[i - 1].price); assert.ok(BOATS[i].hp > BOATS[i - 1].hp, `${BOATS[i].key}: ${BOATS[i].hp}`); }
  assert.equal(BOATS[0].hp, 100); assert.equal(boatHp("cruise"), 300); assert.equal(boatHp("nope"), 100); assert.equal(boatHp(null), 100); assert.deepEqual(Object.keys(BOAT_HP), BOATS.map((b) => b.key)); assert.equal(BOAT_HP.yacht, 190);
  assert.ok(BOATS.every((b) => Number.isInteger(b.hp)));
  for (const b of BOATS) {
    /* 1 만 남은 몸도 세 번(75초)이면 가득 찬다 — 큰 배라고 더 오래 걸리지 않는다 */
    let h = { ...newHull(0, false, b.hp), hp: 1 }, n = 0; while (h.hp < h.max && n < 9) { h = hullMend(h, (n + 1) * GUN_MEND_S); n++; } assert.equal(n, 3, b.key); assert.equal(h.hp, b.hp);
  }
  /* 갈아타기 — 체력이 낮을 때 큰 배로 갈아타 고치지 못한다(비율 유지). 가라앉은 몸은 0 그대로, 조금이라도 남았으면 1 은 남는다 */
  const half = { ...newHull(0, false, 100), hp: 50 }; assert.deepEqual(hullSwap(half, 300), { ...half, max: 300, hp: 150 }); assert.equal(hullSwap(hullSwap(half, 300), 100).hp, 50); assert.equal(hullSwap(half, 100), half);
  assert.equal(hullSwap({ ...half, hp: 0 }, 300).hp, 0); assert.equal(hullSwap({ ...newHull(0, false, 300), hp: 1 }, 100).hp, 1); assert.equal(hullSwap(newHull(0, false, 100), 300).hp, 300);
  /* 남에게 알리는 값 — 백분율(누구의 것인지 · 숫자 그대로는 싣지 않는다). 옛 화면은 이 칸이 없다 → 모르는 것으로 */
  assert.equal(hullPct(newHull(0, false, 255)), 100); assert.equal(hullPct({ ...newHull(0, false, 300), hp: 1 }), 1); assert.equal(hullPct({ ...newHull(0), hp: 0 }), 0); assert.equal(hpPct(95, 190), 50); assert.equal(hpPct(5, 0), 0);
  for (const ok of [0, 1, 50, 100]) assert.equal(readPct(ok), ok); for (const bad of [undefined, null, "50", 50.5, -1, 101, NaN]) assert.equal(readPct(bad), null, String(bad));
});

test("체력 소식 — 위치 소식의 q 한 칸(백분율)으로만 나간다. 자리 값(p)의 모양은 그대로라 옛 화면이 배를 놓치지 않는다", () => {
  const sea = bare(src("./useSea.ts")), room = bare(src("./searoom.ts")), sc = bare(src("./voyage3d/scene.ts")), ot = bare(src("./voyage3d/others.ts")), vg = bare(src("../components/VoyageGame.tsx"));
  assert.ok(room.includes("if (!Array.isArray(v) || v.length !== 4 ||"), "옛 화면은 자리 값이 네 칸이 아니면 버린다 — p 는 늘리지 않는다");
  assert.ok(sea.includes('const q = gunOn && typeof me.hp === "number" ? me.hp : undefined, hpDue = q !== undefined && q !== hpSent && mono - hpAt > 800, qq = q !== undefined ? { q } : {};'), "스위치가 꺼져 있으면 싣지 않는다");
  assert.ok(sea.includes("|| !!me.pod !== podSent || hpDue))") && sea.includes("else if (!go && (moving || hpDue))"), "서 있는 배(닻 · 낚시)도 체력이 바뀌면 한 번 보낸다");
  assert.ok(sea.includes("{ const q = readPct(ox.q); if (q !== null) peer.hp = q; }"), "받은 값은 0~100 정수만"); assert.ok(sea.includes("peer.sk = { at: sent - r.e, roll: r.r }; peer.hp = 0;"));
  assert.ok(sea.includes("hpSent = -1;"), "새로 온 사람에게도 한 번 더");
  assert.ok(sc.includes("hull: Hull = newHull(0, false, boatHp(boat.key))") && sc.includes("boat = b; hull = hullSwap(hull, boatHp(b.key));"), "체력은 타는 배가 정한다 · 갈아타면 비율 유지");
  assert.ok(sc.includes("aim: gunPick?.t ?? null,") && ot.includes('if (cap.gun && cap.aim === o.t && typeof o.hp === "number" && o.hp > 0 && s.boat.root.visible) aimAt ='), "겨눈 배만 · 체력을 아는 배만 막대를 그린다");
  assert.ok(vg.includes('const hp = g?.to ? seaMap.current.get(g.to)?.hp : undefined, box = n.parentElement;') && vg.includes('if (box.hidden === on) box.hidden = !on;'), "단추 위 겨눔 표에도 · 모르면 숨긴다");
  assert.ok(vg.includes("내 배 체력 ${seen.gunHp}/${seen.gunMax}") && !vg.includes("GUN_HP"), "내 체력은 타는 배의 가득 찬 값과 함께");
});

test("쏜 소식 — 겨눈 사람과 맞았는지만 싣는다(좌표 없음). 모양이 틀리면 버린다", () => {
  assert.deepEqual(packFire("abcd1234", true), { k: "f", v: "abcd1234", h: 1 }); assert.deepEqual(packFire("abcd1234", false), { k: "f", v: "abcd1234", h: 0 }); assert.deepEqual(packFire(null, true), { k: "f" });
  assert.deepEqual(readFire({ k: "f", v: "abcd1234", h: 1 }), { to: "abcd1234", hit: true, gun: "wood" }); assert.deepEqual(readFire({ k: "f" }), { to: null, hit: false, gun: "wood" });
  /* 대포 종류(2026-12-23) — 처음 대포는 예전 모양 그대로(g 없음), 모르는 종류는 처음 대포로 읽는다 */
  assert.deepEqual(packFire("abcd1234", true, "laser"), { k: "f", v: "abcd1234", h: 1, g: "laser" }); assert.deepEqual(packFire(null, false, "wood"), { k: "f" });
  assert.equal(readFire({ k: "f", v: "abcd1234", h: 0, g: "laser" })?.gun, "laser"); assert.equal(readFire({ k: "f", g: "nuke" })?.gun, "wood"); assert.equal(readFire({ k: "f", g: 7 })?.gun, "wood");
  for (const bad of [{ v: "x", h: 1 }, { v: "abcd1234" }, { v: "abcd1234", h: 2 }, { v: 7, h: 1 }, { v: "abcd1234", h: true }]) assert.equal(readFire({ k: "f", ...bad }), null, JSON.stringify(bad));
  assert.equal(fireFair(GUN_RANGE), true); assert.equal(fireFair(GUN_RANGE * 1.6 + 41), false);
  assert.ok(FIRE_HEAR_MS < GUN_RELOAD_S * 1000 && FIRE_HEAR_MS > 1000); assert.ok(GUN_FLY_S < SEND_MIN_MS / 1000, "포탄은 자리 소식 한 번 사이에 닿는다");
  assert.equal(gunKillLine(null, "나리"), "나리님의 배를 가라앉혔어요!"); assert.equal(gunKillLine("도연", "나리"), "도연님이 나리님의 배를 가라앉혔어요");
});

test("바다 스위치 — public/sea.json 의 cannon 이 true 일 때만 켜지고, 못 읽으면 꺼진다", () => {
  const sea = bare(src("./useSea.ts")), flag = JSON.parse(src("../../public/sea.json")) as { cannon?: unknown };
  assert.equal(typeof flag.cannon, "boolean");
  assert.ok(sea.includes("cannon: j.cannon === true")); assert.equal((sea.match(/cannon: false/g) ?? []).length, 2, "읽기 실패 두 갈래 모두 꺼짐");
  assert.ok(sea.includes("gunOn = f.on && f.cannon;")); assert.ok(sea.includes("if (!gunOn || !isTag(o.t) || o.t === tag) return;"), "꺼져 있으면 받은 포탄도 버린다");
  assert.ok(sea.includes("if (!gunOn || now - firedAt < fireSendMs(gunOf(e.g))) return false;"), "꺼져 있거나 (그 대포의) 장전 중이면 보내지 않는다");
});

test("받은 포탄 — 아는 사람이 · 아는 사람(또는 나)에게 · 말이 되는 거리에서 · 간격을 지켜 쏜 것만 그린다", () => {
  const sea = bare(src("./useSea.ts")), i = sea.indexOf('if (o.k === "f") {'), part = sea.slice(i, sea.indexOf('if ((o.k === "a" || o.k === "g" || o.k === "k")', i));
  assert.ok(i > 0 && part.length > 200);
  assert.ok(part.includes("r = readFire(ob); if (!peer || !r) return;")); assert.ok(part.includes("< fireHearMs(K)) return;"), "쏜 대포의 장전 간격으로 거른다"); assert.ok(part.includes("K = gunOf(r.gun)") && part.includes(", K.range)) return;"), "쏜 대포의 사거리로 거른다");
  assert.ok(part.includes("if (r.to && !mine && !aim) return;")); assert.ok(part.includes("!fireFair("));
  assert.ok(sea.includes("(ob.b === tag || map.has(ob.b))"), "가라앉힌 사람도 아는 사람만");
  assert.ok(sea.includes("listener.message({ ...packFire("), "확인용 훅도 진짜 받는 길을 지난다");
});

test("장면 — 체력과 가라앉기는 맞은 사람만 정하고, 안 맞는 때가 정해져 있다", () => {
  const sc = bare(src("./voyage3d/scene.ts"));
  assert.ok(sc.includes('const gunSafe = () => gunGuard || !!duelSpec || !!dressing || showing || sinkT >= 0 || hullSafe(hull, t) || inHarbor(s.x, s.z) || (mode === "fish" && round.phase === "landed");'));
  assert.ok(sc.includes('const gunBusy = () => !gunOn || gunGuard || mode !== "sail" || sinkT >= 0 || !!dressing || showing || !!duelSpec;'), "쏘는 건 항해 중에만");
  // 도전 횟수 · 저장이 걸린 판(주인 · 받쳐 주기 · 이무기의 못)은 화면이 알려 준다 — 쏘지도 맞지도 않는다
  const shell = src("../components/VoyageGame.tsx");
  assert.ok(shell.includes("const gunGuard = !!raidKey || C.helping || pond || R.opening || BR.landing;"));
  assert.ok(shell.includes("g.setCannon(gunRef.current); g.setGunGuard(guardRef.current);"), "장면을 다시 지어도 보호가 이어진다");
  assert.ok(sc.includes("if (e.mine && e.hit) { gunHit(e.from, K); return; }"), "나를 겨눈 명중만 내 몸을 깎는다"); assert.ok(sc.includes("hull = hullHit(hull, t, K.dmg);"), "깎이는 칸 수는 쏜 대포가 정한다");
  assert.ok(sc.includes('if (fishing) { mode = "sail"; round = idleRound(); setFish(null); hold = false; turnTo = null; }'), "낚시 중이면 닻을 올린 것과 같은 정리 뒤 가라앉는다");
  assert.ok(sc.includes('on.share?.({ k: "k", r: sinkRoll > 0 ? 1 : -1, b: by });'), "가라앉기 소식에 쏜 사람을 얹는다");
  assert.ok(sc.includes("hull = newHull(t, true, boatHp(boat.key));"), "되살아나면 그 배의 새 몸 + 잠깐 보호");
  assert.ok(sc.includes('if (on.share?.({ k: "f", v: to, h: hit, g: K.key }) === false) hit = false;'), "못 보낸 포탄은 맞은 것으로 그리지 않는다");
  assert.ok(sc.includes("new Shots(low ? 6 : 12, !!start.reduced)"), "움직임 줄이기면 포탄을 그리지 않는다");
  assert.ok(sc.includes("const boom = (p: { x: number; y: number; z: number }, hit: boolean, near: boolean) => { if (start.reduced) return;"), "움직임 줄이기면 폭발 · 흔들림도 없다");
  assert.ok(sc.includes("const muzzle = (K: GunKind, at: { x: number; y: number; z: number }, ux: number, uz: number) => { if (start.reduced) return;") && sc.includes("if (!start.reduced && t - hurtAt > 0.28)"), "움직임 줄이기면 포구 불꽃 · 포연 · 다친 배의 연기도 없다(2026-12-23 연출 다듬기)");
});

test("낚시 판 규칙은 대포를 모른다 · 소리를 내지 않는다", () => {
  for (const f of ["./voyageround.ts", "./fishingmodes.ts"]) assert.equal(/cannon|seacannon|gun/i.test(bare(src(f))), false, f);
  for (const f of ["./seacannon.ts", "./voyage3d/cannon.ts"]) assert.equal(/Audio|\.play\(|AudioContext|\.mp3|\.ogg|\.wav/.test(src(f)), false, f);
  const game = src("../components/VoyageGame.tsx"); assert.equal(/new Audio|AudioContext/.test(game), false);
  assert.ok(game.includes("{seen.gunHp >= 0 && <button type=\"button\" className={`voy-cannon"), "스위치가 꺼지면 버튼도 없다");
});

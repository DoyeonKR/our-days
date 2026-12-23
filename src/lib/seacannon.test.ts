import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIRE_HEAR_MS, GUN_FLY_S, GUN_HP, GUN_MEND_S, GUN_RANGE, GUN_RELOAD_S, GUN_SHIELD_S, HARBOR_R, fireFair, gunKillLine, hitOdds, hullFired, hullHit, hullMend, hullSafe, inHarbor, newHull, packFire, pickTarget, readFire } from "./seacannon.ts";
import { HOME_KEY, startPose } from "./voyage.ts";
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

test("내 배의 몸 — 세 번 맞으면 0, 안 맞고 버티면 한 칸씩 고쳐지고, 되살아난 뒤엔 잠깐 안 맞는다", () => {
  let h = newHull(100); assert.equal(h.hp, GUN_HP); assert.equal(hullSafe(h, 100), false);
  h = hullHit(h, 101); h = hullHit(h, 102); assert.equal(h.hp, GUN_HP - 2); h = hullHit(h, 103); assert.equal(h.hp, 0); assert.equal(hullHit(h, 104).hp, 0);
  let m = hullHit(newHull(0), 10); assert.equal(hullMend(m, 10 + GUN_MEND_S - 1).hp, GUN_HP - 1); m = hullMend(m, 10 + GUN_MEND_S); assert.equal(m.hp, GUN_HP); assert.equal(hullMend(m, 999), m, "가득 차면 그대로");
  assert.equal(hullMend(h, 999).hp, 0, "가라앉은 몸은 고쳐지지 않는다(되살아날 때 새 몸)");
  const s = newHull(50, true); assert.equal(hullSafe(s, 50 + GUN_SHIELD_S - 0.1), true); assert.equal(hullSafe(s, 50 + GUN_SHIELD_S), false);
  assert.equal(hullSafe(hullFired(s), 51), false, "내가 쏘면 보호는 끝난다");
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
  assert.ok(sc.includes("hull = newHull(t, true);"), "되살아나면 새 몸 + 잠깐 보호");
  assert.ok(sc.includes('if (on.share?.({ k: "f", v: to, h: hit, g: K.key }) === false) hit = false;'), "못 보낸 포탄은 맞은 것으로 그리지 않는다");
  assert.ok(sc.includes("new Shots(low ? 6 : 12, !!start.reduced)"), "움직임 줄이기면 포탄을 그리지 않는다");
  assert.ok(sc.includes("const boom = (p: { x: number; y: number; z: number }, hit: boolean, near: boolean) => { if (start.reduced) return;"), "움직임 줄이기면 폭발 · 흔들림도 없다");
});

test("낚시 판 규칙은 대포를 모른다 · 소리를 내지 않는다", () => {
  for (const f of ["./voyageround.ts", "./fishingmodes.ts"]) assert.equal(/cannon|seacannon|gun/i.test(bare(src(f))), false, f);
  for (const f of ["./seacannon.ts", "./voyage3d/cannon.ts"]) assert.equal(/Audio|\.play\(|AudioContext|\.mp3|\.ogg|\.wav/.test(src(f)), false, f);
  const game = src("../components/VoyageGame.tsx"); assert.equal(/new Audio|AudioContext/.test(game), false);
  assert.ok(game.includes("{seen.gunHp >= 0 && <button type=\"button\" className={`voy-cannon"), "스위치가 꺼지면 버튼도 없다");
});

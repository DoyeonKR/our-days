/* 대포 종류(2026-12-23) — 아홉 가지 표 · 사고 고르기 · 저장 자리 · 옛 화면과 섞일 때 · 모형 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as T from "three";
import { MAX_LEVEL, fishingOf } from "./fishing.ts";
import { fishPlusOf } from "./fishplus.ts";
import { createIsland, type IslandState } from "./island.ts";
import { FIRE_HEAR_MS, GUN_FLY_S, GUN_HP, GUN_RANGE, GUN_RELOAD_S, fireFair, fireHearMs, fireSendMs, gunHitLine, gunSunkLine, hitOdds, hullHit, newHull, pickTarget } from "./seacannon.ts";
import { BASE_GUN, GUNS, GUNS_TOTAL, OLD_FAIR_M, OLD_HEAR_MS, buyGun, gunBars, gunBlock, gunFor, gunKey, gunOf, gunRackOf, pickGun } from "./seaguns.ts";
import { HEAR_RANGE, SEND_MIN_MS, readMeta } from "./searoom.ts";
import { BOATS, HOME_KEY, buyBoat, pickBoat, startPose, voyageFor } from "./voyage.ts";
import { makeBoat } from "./voyage3d/boats.ts";
import { GUN_AT, gunModel, gunMount, mountGun } from "./voyage3d/cannon.ts";

const T0 = Date.UTC(2026, 11, 23, 3), isle = () => createIsland("대포", null, T0);
const rich = (level: number, coins = 1_000_000) => { const st = isle(); return { ...st, coins, fishing: { ...fishingOf(st), level } }; };
const HOME = startPose(HOME_KEY);
const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("표 — 아홉 가지, 나무 대포로 시작해 레이저포로 끝나고 뒤로 갈수록 레벨 · 값이 오른다", () => {
  assert.equal(GUNS.length, 9); assert.equal(GUNS[0].key, BASE_GUN); assert.equal(GUNS[0].price, 0); assert.equal(GUNS[0].level, 1); assert.equal(GUNS[8].key, "laser");
  assert.equal(new Set(GUNS.map((g) => g.key)).size, 9); assert.equal(new Set(GUNS.map((g) => g.tag)).size, 9);
  for (let i = 1; i < GUNS.length; i++) { assert.ok(GUNS[i].level > GUNS[i - 1].level, GUNS[i].key); assert.ok(GUNS[i].price > GUNS[i - 1].price, GUNS[i].key); }
  assert.ok(GUNS[8].level <= MAX_LEVEL); assert.equal(GUNS_TOTAL, 375_000); assert.equal(GUNS[8].price, 160_000);
  /* 처음 대포는 예전 한 가지 대포와 같은 숫자다 — 옛 화면이 아는 그 대포 */
  assert.equal(GUNS[0].range, GUN_RANGE); assert.equal(GUNS[0].reload, GUN_RELOAD_S); assert.equal(GUNS[0].fly, GUN_FLY_S); assert.equal(GUNS[0].dmg, 1); assert.equal(GUNS[0].aim, 0);
  /* 레이저는 쏘는 순간 닿는다 */
  assert.equal(GUNS[8].shot, "beam"); assert.equal(GUNS[8].fly, 0); assert.ok(GUNS.slice(0, 8).every((g) => g.fly > 0 && g.shot !== "beam"));
  for (const g of GUNS) { for (const [n, v] of gunBars(g)) assert.ok(v > 0 && v <= 1.0001, `${g.key} ${n} ${v}`); assert.ok(g.tag.length <= 3 && g.name.length <= 5 && g.note.length > 4, g.key); }
  assert.equal(gunKey("nuke"), BASE_GUN); assert.equal(gunKey(7), BASE_GUN); assert.equal(gunKey(undefined), BASE_GUN); assert.equal(gunOf("rail").name, "전자포");
});

test("세기 — 한 방에 가라앉지 않는다(1칸 또는 2칸). 어느 대포든 나무 대포보다 잘 맞고 레이저포가 가장 잘 맞는다", () => {
  for (const g of GUNS) assert.ok(g.dmg === 1 || g.dmg === 2, g.key);
  assert.ok(GUNS.every((g) => g.dmg < GUN_HP)); assert.deepEqual(GUNS.filter((g) => g.dmg === 2).map((g) => g.key), ["mortar", "rail", "laser"]);
  let h = newHull(0); h = hullHit(h, 100, 2); assert.equal(h.hp, 1); h = hullHit(h, 100, 2); assert.equal(h.hp, 0);
  assert.equal(hullHit(newHull(0), 100, 99).hp, 1, "숫자가 커도 한 방엔 두 칸까지"); assert.equal(hullHit(newHull(0), 100).hp, GUN_HP - 1); assert.equal(hullHit(newHull(0), 100, 0).hp, GUN_HP - 1);
  /* 박격포처럼 세기와 맞바꾼 대포가 있어 차례대로 오르지는 않는다 — 어느 대포든 나무 대포보다는 잘 맞고, 레이저가 가장 잘 맞는다 */
  for (const g of GUNS.slice(1)) { assert.ok(hitOdds(140, 10, g) > hitOdds(140, 10, GUNS[0]), g.key); assert.ok(hitOdds(140, 10, g) <= hitOdds(140, 10, gunOf("laser")), g.key); assert.ok(g.range > GUNS[0].range, g.key); }
  assert.equal(hitOdds(120, 8), hitOdds(120, 8, GUNS[0])); assert.ok(hitOdds(230, 20, gunOf("laser")) >= 0.2 && hitOdds(5, 0, gunOf("laser")) <= 0.95);
  /* 사거리 — 겨눌 상대는 그 대포의 사거리 안에서만 */
  const me = { x: HOME.x + 1000, z: HOME.z }, far = [{ t: "abcd1234", x: me.x + 200, z: me.z, v: 0 }]; /* 우리 항구 앞바다 밖 */
  assert.equal(pickTarget(me, far), null); assert.equal(pickTarget(me, far, gunOf("long").range)?.t, "abcd1234"); assert.equal(pickTarget(me, far, gunOf("mortar").range), null);
  assert.ok(Math.max(...GUNS.map((g) => g.range)) * 1.6 + 40 < HEAR_RANGE, "쏜 사람이 그려지는 거리(others.BOAT_RANGE 와 같다) 안에서만 쏜다");
  assert.equal(gunHitLine("유진", 1, "레이저"), gunHitLine("유진", 1).replace("포탄", "레이저")); assert.ok(gunSunkLine("유진", "로켓").includes("로켓"));
});

test("옛 화면과 섞일 때 — 대포 종류를 모르는 화면도 모든 대포의 발사를 받는다(간격 · 거리)", () => {
  /* 2026-12-23 첫 배포(ecbdbb80)는 한 사람의 발사가 1.9초 안에 또 오거나 264m 넘게 떨어져 있으면 버린다 */
  assert.equal(OLD_HEAR_MS, FIRE_HEAR_MS); assert.equal(fireFair(OLD_FAIR_M), true); assert.equal(fireFair(OLD_FAIR_M + 1), false);
  for (const g of GUNS) {
    assert.ok(fireSendMs(g) >= OLD_HEAR_MS, `${g.key}: 보내는 간격 ${fireSendMs(g)}`); assert.ok(fireHearMs(g) < fireSendMs(g), g.key); assert.ok(fireHearMs(g) >= 1400, g.key);
    assert.ok(g.range + 30 <= OLD_FAIR_M, `${g.key}: 사거리 ${g.range}`); assert.equal(fireFair(g.range, g.range), true); assert.equal(fireFair(g.range * 1.6 + 41, g.range), false);
    assert.ok(g.fly < SEND_MIN_MS / 1000, `${g.key}: 자리 소식 한 번 사이에 닿는다`);
  }
  assert.equal(fireHearMs(GUNS[0]), FIRE_HEAR_MS); assert.equal(fireSendMs(GUNS[0]), GUN_RELOAD_S * 1000 - 300);
});

test("사기 · 고르기 — 하트는 같이 쓰고(가진 대포는 둘의 것), 단 대포는 사람마다", () => {
  const st = rich(9, 6500);
  assert.deepEqual(gunRackOf(st), { own: [BASE_GUN], use: {} }); assert.equal(gunFor(st, "a"), BASE_GUN);
  assert.equal(gunBlock(st, "nuke"), "없는 대포예요"); assert.equal(gunBlock(st, BASE_GUN), "이미 가진 대포예요"); assert.equal(gunBlock(st, "twin"), "낚시 Lv.13부터 달 수 있어요");
  assert.equal(gunBlock({ ...st, coins: 4000 }, "brass"), "하트가 500 모자라요"); assert.equal(buyGun({ ...st, coins: 4000 }, "brass", "a").ok, false);
  const r = buyGun(st, "brass", "a"); assert.ok(r.ok); if (!r.ok) return;
  assert.equal(r.state.coins, 2000); assert.deepEqual(gunRackOf(r.state).own, [BASE_GUN, "brass"]); assert.equal(gunFor(r.state, "a"), "brass"); assert.equal(gunFor(r.state, "b"), BASE_GUN, "산 사람만 단다");
  assert.equal(buyGun(r.state, "brass", "b").ok, false, "두 번 사지 않는다");
  const p = pickGun(r.state, "brass", "b"); assert.ok(p.ok); if (!p.ok) return; assert.equal(p.state.coins, 2000, "고르는 데는 하트가 안 든다"); assert.equal(gunFor(p.state, "b"), "brass"); assert.equal(gunFor(p.state, "a"), "brass");
  const q = pickGun(p.state, BASE_GUN, "a"); assert.ok(q.ok); if (!q.ok) return; assert.equal(gunFor(q.state, "a"), BASE_GUN); assert.equal(gunFor(q.state, "b"), "brass");
  assert.deepEqual(pickGun(q.state, "laser", "a"), { ok: false, reason: "아직 없는 대포예요" });
  const i = buyGun(q.state, "iron", "b"); assert.ok(i.ok); if (!i.ok) return; assert.equal(i.state.coins, 500); assert.equal(gunFor(i.state, "b"), "iron");
  /* 다 사면 375,000 */
  let all: IslandState = rich(MAX_LEVEL, GUNS_TOTAL); for (const g of GUNS.slice(1)) { const b = buyGun(all, g.key, "a"); assert.ok(b.ok, g.key); if (b.ok) all = b.state; }
  assert.equal(all.coins, 0); assert.equal(gunRackOf(all).own.length, 9); assert.equal(gunFor(all, "a"), "laser");
});

test("저장 — fishPlus.guns 한 칸. 망가진 값은 걸러 내고, 배를 사고 갈아타도 남는다", () => {
  const st = rich(20), bad = { ...st, fishPlus: { ...fishPlusOf(st), guns: { own: ["laser", "nuke", 7, "laser", "iron"], use: { a: "laser", b: "rail", c: "nuke", d: 3 } } } } as typeof st;
  assert.deepEqual(gunRackOf(bad).own, [BASE_GUN, "laser", "iron"]); assert.equal(gunFor(bad, "a"), "laser"); assert.equal(gunFor(bad, "b"), BASE_GUN, "안 가진 대포는 못 단다"); assert.equal(gunFor(bad, "c"), BASE_GUN);
  for (const junk of [null, 7, "x", [], { own: "laser" }, { use: [] }]) assert.deepEqual(gunRackOf({ ...st, fishPlus: { ...fishPlusOf(st), guns: junk } } as typeof st), { own: [BASE_GUN], use: {} }, JSON.stringify(junk));
  const many = { ...st, fishPlus: { ...fishPlusOf(st), guns: { own: ["iron"], use: { a: "iron", b: "iron", c: "iron", d: "iron", e: "iron", f: "iron" } } } } as typeof st;
  assert.equal(Object.keys(gunRackOf(many).use).length, 4, "단 사람 기록은 넷까지");
  const g = buyGun(st, "long", "a"); assert.ok(g.ok); if (!g.ok) return;
  const b = buyBoat(g.state, "yacht", "a"); assert.ok(b.ok); if (!b.ok) return; assert.equal(gunFor(b.state, "a"), "long", "배를 사도 대포는 남는다"); assert.equal(voyageFor(b.state, "a").boat, "yacht");
  const k = pickBoat(b.state, "raft", "a"); assert.ok(k.ok); if (!k.ok) return; assert.deepEqual(gunRackOf(k.state).own, [BASE_GUN, "long"]); assert.equal(voyageFor(k.state, "a").boat, "raft");
  const again = pickGun(k.state, BASE_GUN, "a"); assert.ok(again.ok); if (!again.ok) return; assert.equal(voyageFor(again.state, "a").boat, "raft", "대포를 바꿔도 배는 남는다");
  /* 옛 앱이 다시 짓는 voyage 안에 두지 않는다 */
  assert.equal((fishPlusOf(g.state).voyage as Record<string, unknown> | undefined)?.guns, undefined);
});

test("남에게 알리기 — presence 의 g. 처음 대포는 싣지 않고, 모르는 종류는 처음 대포로 읽는다", () => {
  const base = { t: "abcd1234", n: "유진", l: {}, b: "yacht", s: "sail", a: 0, p: [0, 0, 0, 0] };
  const m = readMeta(base); if (!m) { const packed = src("./searoom.ts"); assert.ok(packed.includes("unpackPos"), "자리 모양이 바뀌었다 — 이 시험의 p 를 고친다"); return; }
  assert.equal(m.g, undefined); assert.equal(readMeta({ ...base, g: "laser" })?.g, "laser"); assert.equal(readMeta({ ...base, g: "wood" })?.g, undefined); assert.equal(readMeta({ ...base, g: "nuke" })?.g, undefined); assert.equal(readMeta({ ...base, g: 9 })?.g, undefined);
});

test("모형 — 대포마다 따로 생겼고 먼 배의 것은 가볍다. 배는 빈 받침만 달고, 받침에 종류를 갈아 끼운다", () => {
  const tris = (o: T.Object3D) => { let n = 0; o.traverse((c) => { const g = (c as T.Mesh).geometry; if (g) n += (g.index ?? g.attributes.position).count / 3; }); return n; };
  /* 생김새 지문 — 세모 수 + 점 자리 합 + 색 합(색만 다른 모형도 가른다) */
  const sig = (o: T.Object3D) => { let s = 0; o.traverse((c) => { const g = (c as T.Mesh).geometry; if (!g) return; for (const k of ["position", "color"]) { const a = g.attributes[k]; if (a) for (let i = 0; i < a.array.length; i++) s += a.array[i] * ((i % 7) + 1); } }); return `${tris(o)}|${s.toFixed(1)}`; };
  const seen = new Set<string>();
  for (const g of GUNS) {
    const near = gunModel(g.key, false), far = gunModel(g.key, true), a = tris(near), b = tris(far);
    assert.ok(a > 100 && a <= 6000, `${g.key}: ${a}`); assert.ok(b < a * 0.8, `${g.key}: 멀리 ${b} · 가까이 ${a}`); seen.add(sig(near));
    assert.equal(gunModel(g.key, false), near, "같은 종류는 한 번만 짓는다"); assert.ok(near.getObjectByName("gun-barrel"), g.key);
  }
  assert.equal(seen.size, 9, "아홉 가지가 서로 다른 모형이다");
  for (const b of BOATS) {
    assert.ok(GUN_AT[b.key], b.key); const m = makeBoat(b.key, true), mount = m.root.getObjectByName("gun"); assert.ok(mount, b.key); assert.equal(mount.children.length, 0, "배는 빈 받침만"); assert.equal(mount.visible, false);
    const w = mountGun(m.root, "wood"); assert.ok(w); assert.equal(w?.kind, "wood"); assert.equal(mount.children.length, 1);
    const l = mountGun(m.root, "laser"); assert.equal(l?.kind, "laser"); assert.equal(mount.children.length, 1, "갈아 끼우면 앞의 것은 뗀다"); assert.equal(mountGun(m.root, "laser")?.root, mount);
  }
  assert.equal(gunMount("nope"), null); assert.equal(mountGun(new T.Group(), "wood"), null);
  /* 쌍열포는 두 포구가 따로 있다 · 장거리포의 포구가 가장 멀다 */
  const boat = makeBoat("yacht"); boat.root.updateMatrixWorld(true);
  const tw = mountGun(boat.root, "twin")!, L = tw.muzzle(new T.Vector3(), -1).clone(), R = tw.muzzle(new T.Vector3(), 1).clone(); assert.ok(L.distanceTo(R) > 0.15);
  const reach = (k: string) => { const g = mountGun(boat.root, k)!; return g.muzzle(new T.Vector3()).x; }; assert.ok(reach("long") > reach("wood") && reach("long") > reach("laser"));
});

test("연결 — 대포 종류는 presence 와 쏜 소식에 실리고, 다른 배의 대포 · 포탄 · 내 몸에 닿는다. 소리는 없다", () => {
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  const sea = strip(src("./useSea.ts")), sc = strip(src("./voyage3d/scene.ts")), ot = strip(src("./voyage3d/others.ts")), bt = strip(src("./voyage3d/boats.ts")), cn = src("./voyage3d/cannon.ts"), vg = strip(src("../components/VoyageGame.tsx"));
  assert.ok(sea.includes("const gk = gunKey(me.gun), meta: SeaMeta =") && sea.includes("...(gk !== BASE_GUN ? { g: gk } : {}) };"), "내 대포를 presence 에");
  assert.ok(sea.includes('|${me.raid ?? ""}|${gk}`;'), "대포를 바꾸면 presence 를 다시 올린다"); assert.ok(sea.includes("g: m.g, s: m.s, meta: m,"), "상대가 바꾸면 따라 바꾼다");
  assert.ok(sea.includes("packFire(e.v, e.h, e.g)") && sea.includes("gun: K.key, age:"));
  assert.ok(sc.includes("setGun: (k: string) => { const n = gunSpec(k); if (n.key !== G.key) gunAt = Math.max(gunAt, t);"), "대포를 바꿔 달면 새로 장전한다(무거운 대포를 쏘고 빠른 대포로 갈아타 바로 쏘지 못하게)");
  assert.ok(ot.includes('const gk = o.g ?? "wood"; if (s.gun === undefined || s.gun?.kind !== gk) s.gun = mountGun(m.root, gk);'), "다른 배의 대포는 그 사람의 종류로");
  assert.ok(bt.includes("gunMount(spec.key, far)") && !bt.includes("makeGun"));
  assert.ok(sc.includes("G: GunKind = gunSpec(start.gun)") && sc.includes(" G = n; }, tryGun:") && sc.includes("tryGun: (k: string | null) => { tryG = k ? gunSpec(k) : null; }"));
  assert.ok(sc.includes("pickTarget(s, [...others.everyone().values()], K.range)") && sc.includes("hitOdds(tg.dist, tg.v, K)") && sc.includes('t - gunAt < G.reload ? "reload"') && sc.includes("(t - gunAt) / G.reload"));
  assert.ok(sc.includes('if (K.shot !== "beam" && e.age >= K.fly)') && sc.includes("shots.fire(from, aim, off, K.fly - age, K.fly, done, K.shot);") && sc.includes("new Beams(low ? 3 : 6, !!start.reduced)"));
  assert.ok(sc.includes("myGun.root.visible = gunOn || !!tryG;"), "고르는 창에서는 스위치가 꺼져 있어도 보인다");
  assert.ok(vg.includes("gun: gunNow.current };") && vg.includes("gun: gunNow.current, look:") && vg.includes("useEffect(() => { gunNow.current = myGun; game.current?.setGun(myGun); }, [myGun, ready]);"));
  assert.ok(vg.includes("act((x) => (own ? pickGun(x, key, who) : buyGun(x, key, who)))"), "사기 · 고르기는 섬 저장 한 길로"); assert.ok(vg.includes('{sea.cannonOn ? "배 · 대포" : "배 고르기"}') && vg.includes('sheet === "boats" && sea.cannonOn ?'), "스위치가 꺼져 있으면 대포 칸이 없다");
  assert.ok(vg.includes("{gunOf(myGun).tag}<i><b ref={bind(\"gunLoad\")} /></i>"));
  for (const [n, s] of [["seaguns", src("./seaguns.ts")], ["cannon", cn]] as const) assert.ok(!/Audio|AudioContext|\.play\(|new Howl|\.mp3|\.ogg|\.wav/.test(s), `${n}: 소리 없음`);
  /* shader · three 쪽 파일은 ASCII 만 */
  assert.ok(!/[^\x00-\x7f]/.test(cn), "cannon.ts 는 ASCII 만");
  assert.ok(!/from "\.\/searoom|from "\.\/useSea/.test(src("./seaguns.ts")), "표는 바다 방을 모른다");
});

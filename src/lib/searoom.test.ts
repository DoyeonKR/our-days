// 바다에서 만나기 1단계(2026-12-18) [사용자: "문서에 반영하는게 아니고 너가 작업을 진행해" — design/VOYAGE-METAVERSE-PLAN.md]
// 폰 두 대 없이 잠글 수 있는 것: 방 나누기 · 경계 머뭇거림 · 칸 넘침 · 보내는 간격 상한 · 위치 묶기 · 이어 그리기,
// 그리고 이 채널에 사용자 id · 커플 id · 이메일이 실리지 않는지 · 숨으면 떠나는지 · DB 변경 구독이 없는지(소스 스캔).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BARE } from "./voyagewear.ts";
import { PLACES } from "./voyage.ts";
import { GRID, LagMeter, QUICK_MIN_MS, SHARD_CAP, SendGate, Track, quickEvery, isTag, newTag, nextRoom, overflow, packPos, readMeta, roomOf, seaNick, sendEvery, stayIn, topicOf, unpackPos, writeMeta, type SeaMeta } from "./searoom.ts";

const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const src = (p: string) => strip(readFileSync(new URL(p, import.meta.url), "utf8"));

test("낚시터 안은 그 낚시터 방, 바다는 600m 칸", () => {
  for (const p of PLACES) assert.equal(roomOf(p.x, p.z), p.key, p.key);
  // 어느 낚시터에서도 먼 곳
  let far: [number, number] | null = null;
  for (let x = -2000; x <= 2000 && !far; x += 50) for (let z = -2000; z <= 2000 && !far; z += 50) if (PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 400)) far = [x, z];
  assert.ok(far);
  const [x, z] = far!;
  assert.equal(roomOf(x, z), `g${Math.floor(x / GRID)}_${Math.floor(z / GRID)}`);
});

test("경계에서 오락가락해도 방이 바뀌지 않는다(머뭇거림 띠)", () => {
  // 바다 칸 경계 위를 좌우로 30m 흔든다
  let found: [number, number] | null = null;
  for (let z = -1800; z <= 1800 && !found; z += 25) { const x = GRID; if (PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 400)) found = [x, z]; }
  assert.ok(found);
  const [x0, z] = found!;
  let room = nextRoom(null, x0 - 10, z), changes = 0;
  for (let i = 0; i < 40; i++) { const r = nextRoom(room, x0 + (i % 2 ? 25 : -25), z); if (r !== room) changes++; room = r; }
  assert.ok(changes <= 1, `방이 ${changes}번 바뀌었다`);
  // 확실히 넘어가면 바뀐다
  assert.equal(stayIn(room, x0 + (room.startsWith(`g${Math.floor((x0 - 10) / GRID)}`) ? 120 : -120), z), false);
});

test("칸 넘침 — 들어온 차례로 cap 번째부터 다음 칸, 모두 같은 답", () => {
  // 들어온 차례가 이름표 차례와 반대 — 이름표가 아니라 차례로 옮긴다(차례가 같은 셋만 이름표로)
  const NOW = 1_800_000_000_000, peers = Array.from({ length: 11 }, (_, i) => ({ t: `tag${String(i).padStart(5, "0")}`, a: i < 3 ? NOW - 60_000 : NOW - (11 - i) * 1000 }));
  const moved = peers.filter((p) => overflow(peers, p.t, SHARD_CAP, NOW)).map((p) => p.t);
  assert.equal(moved.length, peers.length - SHARD_CAP); assert.deepEqual(moved, ["tag00008", "tag00009", "tag00010"]);
  // 순서를 섞어도 같은 사람이 옮긴다
  const shuffled = [...peers].reverse();
  assert.deepEqual(shuffled.filter((p) => overflow(shuffled, p.t, SHARD_CAP, NOW)).map((p) => p.t).sort(), [...moved].sort());
  // 같은 이름표가 둘(탭 둘 · 끊긴 연결의 그림자)이어도 한 사람 — 예전엔 둘로 세어 마지막 사람이 괜히 밀려났다(2026-12-18 리뷰)
  const ghost = [...peers.slice(0, 8), { ...peers[0], a: NOW - 30_000 }];
  assert.equal(ghost.some((p) => overflow(ghost, p.t, SHARD_CAP, NOW)), false);
  // 남이 보낸 엉뚱한 차례(미래 · 아주 옛날)는 [하루 전, 지금] 안으로
  const odd = [...peers.slice(0, 8), { t: "zzzzzzz1", a: -1e15 }];
  assert.ok(overflow(odd, "tag00007", SHARD_CAP, NOW), "아주 옛날 값은 하루 전으로 — 맨 앞에 서지만 무한히 앞서지는 않는다");
  assert.equal(overflow([...peers.slice(0, 8), { t: "zzzzzzz2", a: 1e15 }], "zzzzzzz2", SHARD_CAP, NOW), true, "미래 값은 지금으로 — 맨 뒤");
  assert.equal(topicOf("home", 0), "sea:home"); assert.equal(topicOf("home", 2), "sea:home:2");
});

test("보내는 간격 — 한 칸 메시지가 초당 budget 을 넘지 않는다", () => {
  for (let n = 1; n <= SHARD_CAP; n++) {
    const every = sendEvery(n, 16), perSec = (n * (n - 1)) / (every / 1000); // n명이 보내고 n-1명이 받는다
    assert.ok(every >= 3000, `n=${n}`);
    assert.ok(perSec <= 16, `n=${n}: 초당 ${perSec.toFixed(1)}`);
  }
});

test("위치 묶기 — 되풀어도 같고, 틀린 값은 버린다", () => {
  const p = { x: 1234.56, z: -987.65, h: 2.5, v: 13.37 };
  const q = unpackPos(JSON.parse(JSON.stringify(packPos(p))))!;
  assert.ok(Math.abs(q.x - p.x) < 0.06 && Math.abs(q.z - p.z) < 0.06 && Math.abs(q.h - p.h) < 0.001 && Math.abs(q.v - p.v) < 0.06);
  assert.equal(unpackPos([1, 2, 3]), null);
  assert.equal(unpackPos([1.5, 2, 3, 4]), null);
  assert.equal(unpackPos([99999999, 0, 0, 0]), null);
  assert.equal(unpackPos([0, 0, 0, 9999]), null);
  assert.equal(unpackPos("x"), null);
});

test("이어 그리기 — 3초마다 오는 소식 사이에도 한 프레임에 튀지 않는다", () => {
  const v = 20, h = 0.4; let t = 0, x = 0, z = 0;
  const tr = new Track({ x, z, h, v }, t);
  let maxStep = 0, prev = { ...tr.shown };
  for (let f = 0; f < 60 * 30; f++) {
    const dt = 1 / 60; t += dt * 1000; x += Math.cos(h) * v * dt; z += Math.sin(h) * v * dt;
    if (f % 180 === 179) tr.push({ x, z, h, v }, t);
    const s = tr.step(t, dt); maxStep = Math.max(maxStep, Math.hypot(s.x - prev.x, s.z - prev.z)); prev = { ...s };
  }
  assert.ok(maxStep < (v * 1.6 + 4) / 60 + 1e-6, `한 프레임 ${maxStep.toFixed(2)}m`);
  assert.ok(Math.hypot(prev.x - x, prev.z - z) < 12, "실제 자리에서 멀어지지 않는다");
});

test("받은 모습 — 이름표 · 옷 · 배를 걸러 낸다", () => {
  const tag = newTag(() => 0.3); assert.ok(isTag(tag)); assert.equal(isTag("ABC"), false);
  const m: SeaMeta = { t: tag, n: "도연", l: BARE.f, b: "yacht", s: "fish", a: 1, p: { x: 1, z: 2, h: 0, v: 0 } };
  const back = readMeta(JSON.parse(JSON.stringify(writeMeta(m))))!;
  assert.equal(back.t, tag); assert.equal(back.b, "yacht"); assert.equal(back.s, "fish"); assert.equal(back.l.body, "f");
  assert.equal(readMeta({ ...writeMeta(m), t: "nope" }), null);
  assert.equal(readMeta({ ...writeMeta(m), b: "ufo", s: "dance" })!.b, "raft");
  assert.equal(seaNick("", tag), `낚시꾼 ${tag.slice(0, 4)}`);
  assert.equal(seaNick("https://x.y", tag), `낚시꾼 ${tag.slice(0, 4)}`);
});

test("바다 채널엔 사용자 id · 커플 id · 이메일이 없다 · 숨으면 떠난다 · DB 변경 구독 없음", () => {
  const sea = src("./useSea.ts"), room = src("./searoom.ts"), others = src("./voyage3d/others.ts");
  for (const [name, s] of [["useSea", sea], ["searoom", room], ["others", others]] as const) {
    assert.doesNotMatch(s, /user_?id|userId|couple_?id|coupleId|email|myUserId|\bwho\b/i, name);
    assert.doesNotMatch(s, /postgres_changes/, name);
  }
  // presence 키는 무작위 익명 번호
  assert.match(sea, /openBroadcast<unknown>\(topicOf\(room, shard\), tag, listener\)/);
  assert.match(sea, /document\.hidden\)\s*\{?\s*if \(link\) leave\(\)/);
  assert.match(sea, /visibilitychange/);
  // 서버 스위치를 못 읽으면 끈다
  assert.match(sea, /on: j\.on === true/);
  const flag = JSON.parse(readFileSync(new URL("../../public/sea.json", import.meta.url), "utf8")) as { on: unknown; budget: unknown };
  assert.equal(typeof flag.on, "boolean"); assert.equal(typeof flag.budget, "number");
  // 게임 화면이 useSea 에 넘기는 값에도 id 가 없다
  const game = src("../components/VoyageGame.tsx"), call = /useSea\(\{([^}]*)\}\)/.exec(game);
  assert.ok(call); assert.doesNotMatch(call![1], /myUserId|coupleId|who/);
});

// 2 · 3단계 — 정해진 말 · 자랑(번호 · 물고기 key 만 싣는다)
import { BRAG_FROM, PHRASES, bragOf, bragText, phraseOf } from "./seaphrases.ts";
import { FAMILIES, GRADES } from "./aquarium.ts";
import { BOSSES } from "./fishingworld.ts";

test("정해진 말 — 번호 범위 밖 · 모양이 틀린 값은 버린다", () => {
  assert.equal(PHRASES.length, 12);
  assert.equal(phraseOf(0), PHRASES[0]); assert.equal(phraseOf(11), PHRASES[11]);
  for (const v of [-1, 12, 1.5, "0", null, undefined, {}]) assert.equal(phraseOf(v), null, String(v));
});

test("자랑 — 영웅부터 · 받는 쪽은 우리 표에 있는 계열 · 종 · 등급만", () => {
  const top = (f: (typeof FAMILIES)[number]) => Math.max(...f.finals.map((x) => GRADES.indexOf(x.grade)));
  const rich = FAMILIES.find((f) => top(f) >= BRAG_FROM)!, poor = FAMILIES.find((f) => top(f) < BRAG_FROM)!;
  const sp = rich.finals.find((x) => GRADES.indexOf(x.grade) >= BRAG_FROM)!;
  const b = bragOf({ family: rich.key, stage: 2, species: sp.key, grade: sp.grade })!;
  assert.ok(b && b.g === GRADES.indexOf(sp.grade));
  const t = bragText(JSON.parse(JSON.stringify(b)))!;
  assert.ok(t.line.includes(sp.name) && t.line.includes(sp.grade));
  assert.equal(bragOf({ family: poor.key, stage: 2, species: poor.finals[0].key, grade: poor.finals[0].grade }), null);
  assert.equal(bragOf({ family: rich.key, stage: 2, species: sp.key, grade: sp.grade, junk: "can" }), null);
  // 받는 쪽 걸러 내기
  assert.equal(bragText({ f: "no_such_family", g: 5 }), null);
  assert.equal(bragText({ f: rich.key, g: top(rich) + 1 }), null, "그 계열에 없는 높은 등급");
  assert.equal(bragText({ f: poor.key, g: BRAG_FROM }), null);
  assert.equal(bragText({ f: rich.key, s: poor.finals[0].key, g: BRAG_FROM }), null, "다른 계열의 종");
  assert.equal(bragText({ f: rich.key, g: "5" }), null);
  assert.equal(bragText("x"), null);
  // 주인
  const boss = BOSSES[0];
  assert.ok(bragText(bragOf({ family: boss.family, stage: 2, species: boss.species, grade: "전설", boss: boss.key }))!.line.includes(boss.name));
  assert.equal(bragText({ b: "nobody" }), null);
});

test("말 · 자랑 채널엔 글을 싣지 않는다", () => {
  const sea = src("./useSea.ts");
  assert.match(sea, /link\.send\(\{ k: "s", t: tag, i \}\)/);
  assert.match(sea, /link\.send\(\{ \.\.\.b, t: tag \}\)/);
  // 받은 글은 번호 · 우리 표에서 찾은 것만 화면에 간다
  assert.match(sea, /phraseOf\(o\.i\)/); assert.match(sea, /bragText\(o\)/);
});

// 몸짓 · 축하하기(2026-12-18) — 번호만 싣는다(물고기 들기만 계열 · 단계 · 종 key 를 더 — 받는 쪽이 표로 확인)
import { CHEER, CHEER_MS, CLAP, EMOTES, EMOTE_S, emoteOf } from "./seaphrases.ts";

test("몸짓 — 번호 범위 밖 · 모양이 틀린 값은 버리고, 축하는 '축하해요!' + 박수", () => {
  assert.deepEqual(EMOTES.map((e) => e.key), ["wave", "clap", "thumb", "heart", "dance", "fish"]);
  for (const [i, e] of EMOTES.entries()) assert.equal(emoteOf(i), e.key);
  for (const v of [-1, EMOTES.length, 0.5, "1", null, undefined, {}]) assert.equal(emoteOf(v), null, String(v));
  assert.equal(EMOTES[CLAP].key, "clap"); assert.equal(PHRASES[CHEER], "축하해요!");
  assert.ok(EMOTE_S > 1 && EMOTE_S < 4); assert.ok(CHEER_MS >= 5000);
});

test("몸짓 — 사람 그리기는 물고기 표 없는 작은 파일만 읽고, 채널엔 번호(k:e · i)만, 물고기 들기만 계열 · 단계 · 종을 더 싣는다", () => {
  const em = src("./seaemotes.ts"), hero = src("./voyage3d/hero.ts"), sea = src("./useSea.ts");
  assert.doesNotMatch(em, /^import /m);
  assert.match(hero, /from "\.\.\/seaemotes\.ts"/); assert.doesNotMatch(hero, /seaphrases/);
  // 보통 몸짓은 번호만, 물고기 들기만 계열 · 단계 · 종을 더 싣는다
  assert.match(sea, /link\.send\(e === "fish" && fish \? \{ k: "e", t: tag, i, f: fish\.f, st: fish\.st, \.\.\.\(fish\.s \? \{ s: fish\.s \} : \{\}\) \} : \{ k: "e", t: tag, i \}\)/);
  // 받는 쪽은 아는 사람(presence)만 · 한 사람 1.2초에 하나 · 말과 따로 센다
  assert.match(sea, /o\.k === "e"[\s\S]{0,200}map\.get\(o\.t\)[\s\S]{0,120}heardE/);
});

test("축하하기 — 자랑을 받으면 잠깐 단추가 뜨고, 누르면 정해진 말 번호와 박수 번호만 보낸다", () => {
  const game = src("../components/VoyageGame.tsx");
  assert.match(game, /h\.kind === "brag"\)[^\n]*g\?\.cheer\(h\.t\)[^\n]*setCheer/);
  assert.match(game, /seaApi\.current\.say\(CHEER\)/); assert.match(game, /seaApi\.current\.emote\(CLAP\)/);
  assert.match(game, /CHEER_MS\)/);
});

test("축하하기 — 말이 나갔을 때만 단추를 걷고 박수, 동작 줄이기면 몸짓은 멈춰 서고 축포는 없다, 대를 내리면 줄도 거둔다", () => {
  const game = src("../components/VoyageGame.tsx"), scene = src("./voyage3d/scene.ts"), others = src("./voyage3d/others.ts"), hero = src("./voyage3d/hero.ts");
  assert.match(game, /if \(r === "sent"\) \{ setCheer\(null\);[^\n]*seaApi\.current\.emote\(CLAP\)/);
  assert.match(scene, /cheer: \(tag: string\) => \{[^\n]*start\.reduced\) return false/);
  assert.match(scene, /still: !!start\.reduced/); assert.match(others, /still: !!cap\.still/); assert.match(hero, /this\.emStill \? /);
  assert.match(scene, /line\.visible = mode === "fish" && hero\.rod\.visible/); assert.match(others, /gear\.line\.visible = h\.rod\.visible/);
});

test("물고기 들기 — 계열 · 단계 · 종 key 만 싣고, 받는 쪽은 우리 표에 있는 물고기만 그림 열쇠로 바꾼다", async () => {
  const { EMOTES, FISH_EMOTE, emoteArtOf, emoteFish } = await import("./seaphrases.ts");
  assert.equal(EMOTES[FISH_EMOTE].key, "fish"); assert.equal(FISH_EMOTE, EMOTES.length - 1); // 끝에 붙였다 — 옛 번호는 그대로
  assert.deepEqual(emoteFish({ family: "goldfish", stage: 1 }), { f: "goldfish", st: 1 });
  assert.deepEqual(emoteFish({ family: "goldfish", stage: 2, species: "comet_gold" }), { f: "goldfish", st: 2, s: "comet_gold" });
  for (const c of [null, { family: "goldfish", stage: 1, junk: "boot" }, { family: "goldfish", stage: 1, special: { kind: "bottle" } }, { family: "goldfish", stage: 1, boss: "x" }, { family: "nope", stage: 1 }]) assert.equal(emoteFish(c), null);
  assert.equal(emoteArtOf({ f: "goldfish", st: 1 }), "juv_goldfish"); assert.equal(emoteArtOf({ f: "goldfish", st: 0 }), "fry_goldfish");
  assert.equal(emoteArtOf({ f: "goldfish", st: 2, s: "comet_gold" }), "comet_gold");
  // 남의 계열 종 · 모르는 계열 · 경로 글자 · 이상한 단계는 버린다
  for (const v of [{ f: "goldfish", st: 2, s: "cobra_guppy" }, { f: "goldfish", st: 2 }, { f: "../x", st: 1 }, { f: "goldfish", st: 3 }, { f: "goldfish", st: 0.5 }, { f: "goldfish" }, "goldfish", null]) assert.equal(emoteArtOf(v), null, JSON.stringify(v));
  const sea = src("./useSea.ts"), game = src("../components/VoyageGame.tsx");
  assert.match(sea, /e === "fish" \? emoteArtOf\(o\) : undefined; if \(a === null \|\| !roomRoom\(now\)\) return;/);
  assert.match(game, /ef = emoteFish\(c\); if \(ef\) lastFish\.current = ef;/);
});

/** 화면 맞추기 모의 — 보내는 폰(250ms 틱 · SendGate)과 받는 폰(60fps · Track)을 지연 · 시계 차이와 함께 돌린다 */
function seaSim(skewMs: number, path: (t: number) => number) {
  const v = 20, dt = 1 / 60, lags = [80, 150, 240, 120, 200, 90];
  let x = 0, z = 0, h = 0, t = 0, sends = 0, worst = 0, sum = 0, cnt = 0;
  const gate = new SendGate(), tr = new Track({ x, z, h, v }, 0), box: { at: number; p: { x: number; z: number; h: number; v: number }; w: number; r: number }[] = [];
  for (let f = 0; f < 60 * 14; f++) {
    t += dt * 1000; h += path(t / 1000) * dt; x += Math.cos(h) * v * dt; z += Math.sin(h) * v * dt;
    if (f % 15 === 14) {
      const me = { x, z, h, v }, w = gate.turn(me, t);
      if (gate.due(me, t, 2, 16)) { box.push({ at: t + lags[sends % lags.length], p: me, w: t + skewMs, r: Math.round(w * 1000) / 1000 }); gate.sent(me, w, t); sends++; }
    }
    while (box.length && box[0].at <= t) { const m = box.shift()!; tr.hear(m.p, t, m.w, m.r); }
    const s = tr.step(t, dt); if (t > 1500) { const e = Math.hypot(s.x - x, s.z - z); worst = Math.max(worst, e); sum += e; cnt++; }
  }
  return { worst, mean: sum / cnt, sends };
}

test("화면 맞추기 — 지연 · 시계 차이 · 꺾기 · 회전 끝에도 받는 화면이 실제 자리에 붙어 있다", () => {
  const turnS = (t: number) => (t > 3 && t < 5 ? 0.8 : 0); // 곧게 3초 → 2초 회전 → 곧게(회전이 끝난 뒤를 보려고)
  const zig = (t: number) => (Math.floor(t / 1.5) % 2 ? 0.9 : -0.9); // 1.5초마다 반대로 꺾는 지그재그
  const a = seaSim(0, turnS), b = seaSim(2500, turnS), c = seaSim(-2500, turnS), d = seaSim(0, zig);
  assert.ok(a.worst < 4 && a.mean < 1, `회전 최악 ${a.worst.toFixed(2)}m 평균 ${a.mean.toFixed(2)}m`);
  // 보내는 폰 시계가 ±2.5초 달라도 같다(절대 시계를 안 믿는다)
  assert.ok(Math.abs(b.worst - a.worst) < 0.05 && Math.abs(c.worst - a.worst) < 0.05, `시계 차이 ${a.worst.toFixed(2)} ${b.worst.toFixed(2)} ${c.worst.toFixed(2)}`);
  assert.ok(d.worst < 6 && d.mean < 2, `지그재그 최악 ${d.worst.toFixed(2)}m 평균 ${d.mean.toFixed(2)}m`);
  // 메시지는 방 예산 안 — 2명이면 0.5초에 하나보다 많지 않다
  assert.ok(d.sends <= 14 * 2 + 1 && a.sends <= 14 * 2 + 1, `보낸 수 ${a.sends} ${d.sends}`);
  // 곧게 가면 예전처럼 3초 간격(데드 레커닝이 맞으니 일찍 보내지 않는다)
  assert.ok(seaSim(0, () => 0).sends <= 6);
  // 늦게 도착한 옛 소식은 버린다 · 표 없는 옛 앱 소식은 보통 지연으로
  const tc = new Track({ x: 0, z: 0, h: 0, v: 10 }, 0); tc.hear({ x: 5, z: 0, h: 0, v: 10 }, 5000, 5000); tc.hear({ x: 999, z: 999, h: 0, v: 0 }, 5100, 4000); assert.equal(tc.last.x, 5);
  tc.push({ x: 6, z: 0, h: 0, v: 0 }, 5200); tc.hear({ x: 7, z: 0, h: 0, v: 10 }, 5250, 5240); assert.equal(tc.last.x, 7); // presence 자리 뒤에 곧 온 위치도 받는다
  const m = new LagMeter(); assert.equal(m.at(10_000, "x"), 9_900); assert.equal(m.at(10_000, 4_000), 9_900); assert.equal(m.at(10_500, 4_000), 9_902); assert.equal(m.at(20_000, 13_000), 18_904); assert.equal(m.at(30_000, 20_000), 30_000 - 100 - 1500);
  // 폰 시계가 갑자기 바뀜 — 보내는 폰이 2초 뒤로 가면 예전엔 몇 분 동안 30m 앞에 그렸다. 0.3초 넘게 늦은 소식 세 번이면 새 기준
  const j = new LagMeter(); for (let t = 0; t < 10_000; t += 500) j.at(t + 100, t); j.at(10_100, 8_000); j.at(10_600, 8_500); j.at(11_100, 9_000);
  assert.equal(j.at(11_600, 9_500), 11_500); assert.equal(j.at(12_100, 10_000), 12_000);
  const k = new Track({ x: 0, z: 0, h: 0, v: 0 }, 1_000); k.hear({ x: 1, z: 0, h: 0, v: 0 }, 1_000, 900); k.hear({ x: 2, z: 0, h: 0, v: 0 }, -5_000, -5_100); assert.equal(k.last.x, 2); // 내 폰 시계가 뒤로 가도 소식을 버리지 않는다
  assert.equal(quickEvery(2), QUICK_MIN_MS); assert.equal(quickEvery(8), sendEvery(8));
  const sea = src("./useSea.ts"); assert.match(sea, /gate\.due\(/); assert.match(sea, /track\.hear\(pos, Date\.now\(\), ox\.w, ox\.r\)/);
});

// 남은 자랑 두 가지 · 주인과 싸우는 중(2026-12-22)
import { KICK_BRAG, SMALL_BRAG_MS, isSmallBrag, raidersAt, recordBragOf } from "./seaphrases.ts";
import { FISH_BASE_CM } from "./aquarium.ts";
import { cmRange, fmtCm, rollCm } from "./fishingworld.ts";
import { isKick, isPerfectKick } from "./voyageround.ts";

const wire = (v: unknown) => JSON.parse(JSON.stringify(v));

test("cmRange — rollCm 이 내는 길이는 모두 그 안이고 양 끝에 닿는다", () => {
  for (const f of FAMILIES) for (const st of [0, 1, 2] as const) {
    const [lo, hi] = cmRange(f.key, st); assert.ok(FISH_BASE_CM[f.key] === undefined || lo <= hi);
    for (const r1 of [0, 0.02, 0.3, 0.999999]) for (const r2 of [0, 0.5, 0.999999]) { const cm = rollCm(f.key, st, 100, 1, r1, r2, 0.02); assert.ok(cm >= lo && cm <= hi, `${f.key} ${st} ${cm} [${lo}, ${hi}]`); }
    assert.equal(rollCm(f.key, st, 0, 0, 0, 1), hi);
  }
});

test("크기 기록 자랑 — 기록일 때만, 영웅 이상은 끌어올릴 때 이미 했으니 두 번 안 한다", () => {
  const g = FAMILIES.find((f) => f.key === "guppy")!, cm = cmRange("guppy", 0)[1], fry = { family: "guppy", stage: 0, grade: "흔함", cm };
  const b = recordBragOf(fry, "mine")!; assert.deepEqual(b, { k: "b", f: "guppy", st: 0, c: cm });
  const t = bragText(wire(b))!; assert.ok(t.short.includes(fmtCm(cm)) && t.line.includes("새 기록"));
  const sp = g.finals[0], big = recordBragOf({ ...fry, stage: 2, species: sp.key, cm: cmRange("guppy", 2)[0] }, "top");
  if (GRADES.indexOf(sp.grade) < BRAG_FROM) assert.ok(bragText(wire(big))!.line.includes(sp.name));
  assert.equal(recordBragOf(fry, null), null, "기록이 아니다");
  for (const x of [{ junk: "can" }, { special: {} }, { boss: BOSSES[0].key }, { cm: undefined }]) assert.equal(recordBragOf({ ...fry, ...x }, "mine"), null, JSON.stringify(x));
  const rich = FAMILIES.flatMap((f) => f.finals.map((x) => ({ f, x }))).find(({ x }) => GRADES.indexOf(x.grade) >= BRAG_FROM)!;
  assert.equal(recordBragOf({ family: rich.f.key, stage: 2, species: rich.x.key, grade: rich.x.grade, cm: 50 }, "top"), null, "이미 자랑했다");
});

test("받은 크기 기록 · 바나나킥 — 표에 없는 물고기 · 나올 수 없는 크기 · 이상한 값은 버린다", () => {
  const [lo, hi] = cmRange("guppy", 0), ok = { k: "b", f: "guppy", st: 0, c: hi };
  assert.ok(bragText(ok)); assert.ok(bragText({ ...ok, c: lo }));
  for (const x of [{ c: hi + 0.1 }, { c: lo - 0.1 }, { c: "3" }, { c: NaN }, { c: null }, { f: "no_such" }, { st: 3 }, { st: undefined }, { st: 2, s: "bluefin_tuna" }]) assert.equal(bragText({ ...ok, ...x }), null, JSON.stringify(x));
  assert.equal(bragText(wire(KICK_BRAG))!.short, "퍼펙트 바나나킥!");
  for (const p of [0, 2, "1", true, null]) assert.equal(bragText({ k: "b", p }), null);
});

test("새 자랑은 옛 앱이 버리는 모양이다 — 등급(g) · 주인(b)이 없다", () => {
  for (const b of [KICK_BRAG, recordBragOf({ family: "guppy", stage: 0, grade: "흔함", cm: cmRange("guppy", 0)[1] }, "mine")!]) { assert.ok(!("g" in b) && !("b" in b)); assert.ok(isSmallBrag(b)); }
  assert.ok(!isSmallBrag({ k: "b", f: "bluefin", g: 5 })); assert.ok(!isSmallBrag({ k: "b", f: "guppy", b: BOSSES[0].key }));
  assert.ok(SMALL_BRAG_MS >= 10_000);
  assert.match(src("./useSea.ts"), /small && now - \(kick \? kickAt : sizeAt\) < SMALL_BRAG_MS/);
});

test("퍼펙트 바나나킥만 자랑한다 — 보통 · 슈퍼 바나나킥은 아니다", () => {
  assert.ok(isPerfectKick(1, 3, 1.25)); assert.ok(isKick(1, 3, 1.1) && !isPerfectKick(1, 3, 1.1)); assert.ok(isKick(0.9, 3, 1) && !isPerfectKick(0.9, 3, 1)); assert.ok(!isPerfectKick(1, 0, 1.25));
});

test("주인과 싸우는 중 — presence 의 주인 key 는 우리 표에 있을 때만, 그 낚시터 · 지금 있는 사람만 센다", () => {
  const m: SeaMeta = { t: newTag(), n: "가", l: { ...BARE.m }, b: "raft", s: "fish", a: 1, p: { x: 1, z: 2, h: 0, v: 0 } }, boss = BOSSES[0], other = BOSSES.find((b) => b.spot !== boss.spot)!;
  assert.equal(readMeta(wire(writeMeta({ ...m, w: boss.key })))!.w, boss.key);
  assert.ok(!("w" in writeMeta(m)) && !("w" in readMeta(wire(writeMeta(m)))!), "안 싸우면 칸이 없다");
  for (const w of ["nobody", 3, null, {}]) assert.equal(readMeta({ ...writeMeta(m), w })!.w, undefined);
  const p = (w?: string, lost?: number) => ({ meta: { w }, lost });
  assert.equal(raidersAt([p(boss.key), p(boss.key), p(), p(other.key), p(boss.key, 5)], boss.spot), 2);
  assert.equal(raidersAt([p(boss.key)], null), 0);
  // 싸움을 열고 닫을 때 presence 를 다시 싣는다(모습 열쇠에 들어 있다)
  assert.match(src("./useSea.ts"), /JSON\.stringify\(me\.look\)\}\|\$\{me\.raid \?\? ""\}/);
});

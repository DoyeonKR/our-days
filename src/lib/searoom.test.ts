// 바다에서 만나기 1단계(2026-12-18) [사용자: "문서에 반영하는게 아니고 너가 작업을 진행해" — design/VOYAGE-METAVERSE-PLAN.md]
// 폰 두 대 없이 잠글 수 있는 것: 방 나누기 · 경계 머뭇거림 · 칸 넘침 · 보내는 간격 상한 · 위치 묶기 · 이어 그리기,
// 그리고 이 채널에 사용자 id · 커플 id · 이메일이 실리지 않는지 · 숨으면 떠나는지 · DB 변경 구독이 없는지(소스 스캔).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BARE } from "./voyagewear.ts";
import { PLACES } from "./voyage.ts";
import { GRID, LAG_GUESS_MS, QUICK_MIN_MS, SHARD_CAP, Track, quickEvery, sentAt, isTag, newTag, nextRoom, overflow, packPos, readMeta, roomOf, seaNick, sendEvery, stayIn, topicOf, unpackPos, writeMeta, type SeaMeta } from "./searoom.ts";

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
  assert.match(scene, /line\.visible = mode === "fish" && hero\.rod\.visible/); assert.match(others, /this\.line\.visible = h\.rod\.visible/);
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

test("화면 맞추기 — 보낸 때부터 예측해 전송 지연만큼 뒤처지지 않고, 도는 배도 호를 따라간다", () => {
  // 곧게: 0.3초 지연 · 3초마다 소식. 받는 쪽 자리가 실제 자리와 1m 안
  const v = 20, h = 0.4, lag = 300; let t = 0, x = 0, z = 0;
  const tr = new Track({ x, z, h, v }, t); let worst = 0;
  for (let f = 0; f < 60 * 20; f++) {
    const dt = 1 / 60; t += dt * 1000; x += Math.cos(h) * v * dt; z += Math.sin(h) * v * dt;
    if (f % 180 === 179) { const sx = x - Math.cos(h) * v * lag / 1000, sz = z - Math.sin(h) * v * lag / 1000; tr.push({ x: sx, z: sz, h, v }, sentAt(t, t - lag, t)); }
    const s = tr.step(t, dt); if (f > 400) worst = Math.max(worst, Math.hypot(s.x - x, s.z - z));
  }
  assert.ok(worst < 1, `곧게 ${worst.toFixed(2)}m`);
  // 돌기: 초당 0.5 라디안으로 원을 돈다 · 0.5초마다 소식(지연 0.2초). 받는 쪽 자리가 2m 안 — 곧게만 예측하면 바깥으로 빠진다
  const w = 0.5; let a = 0; t = 0; x = 0; z = 0; const R = v / w;
  const pos = (ang: number) => ({ x: R * Math.sin(ang), z: R - R * Math.cos(ang), h: ang, v });
  const tc = new Track(pos(0), 0); let worstC = 0;
  for (let f = 0; f < 60 * 20; f++) {
    const dt = 1 / 60; t += dt * 1000; a += w * dt;
    if (f % 30 === 29) tc.push(pos(a - w * 0.2), sentAt(t, t - 200, t));
    const s = tc.step(t, dt), p = pos(a); if (f > 300) worstC = Math.max(worstC, Math.hypot(s.x - p.x, s.z - p.z));
  }
  assert.ok(worstC < 2, `돌기 ${worstC.toFixed(2)}m`);
  // 늦게 도착한 옛 소식은 버린다 · 시계가 어긋나 보이면 보통 지연으로
  tc.push({ x: 999, z: 999, h: 0, v: 0 }, 1); assert.ok(tc.last.x !== 999);
  assert.equal(sentAt(10_000, 9_700, 10_000), 9_700);
  assert.equal(sentAt(10_000, 2_000, 10_000), 10_000 - LAG_GUESS_MS);
  assert.equal(sentAt(10_000, "x", 10_000), 10_000 - LAG_GUESS_MS);
  // 바로 보내기도 방 예산 안 — 2명은 0.5초, 8명은 예전 간격과 같다
  assert.equal(quickEvery(2), QUICK_MIN_MS); assert.equal(quickEvery(8), sendEvery(8));
  const sea = src("./useSea.ts"); assert.match(sea, /w: Math\.round\(gameNow\(\)\)/); assert.match(sea, /sentAt\(Date\.now\(\), /);
});

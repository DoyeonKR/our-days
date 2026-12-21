/* 바다 낚시 화면 고침(2026-12-21 리뷰) — 멈춘 동안의 릴 · 저장 상한 · 미끼 되돌리기 · 대결 다시 걸기 · 늦은 토벌 · 던지기 손가락 · 창 떠남 · 나간 사람 대결.
 * 화면 파일은 @/ 별칭을 써 node 가 못 불러온다 — 규칙은 순수 함수로 돌려 보고, 화면은 소스(주석을 뗀)로 잠근다. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { idleRound, reelBand, stepRound, strike, type Round } from "./voyageround.ts";
import { runAct, type ActRes, type ActRow } from "./islandact.ts";
import { withTimeout } from "./logreview.ts";
import type { IslandState } from "./island.ts";

const code = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const game = code("../components/VoyageGame.tsx"), dial = code("../components/voyage/ReelDial.tsx"), raid = code("../components/voyage/useRaid.ts"), act = code("../components/voyage/useIslandAct.ts");

/* 힘겨루기 한 판 — 초록 칸 가운데 빠르기로 감고, 장력이 높거나 물고기가 파고들면 멈춘다. at 초에 queued(라디안)가 한 프레임에 들어간다(멈춘 장면이 풀리는 첫 틱) */
const fish = { difficulty: 3, push: 0 } as unknown as Parameters<typeof strike>[1];
/* 능력치 30(2026-12-21) — 초록 칸 장력을 누그러뜨린 뒤(BOAT_CALM)로 능력치 60 은 쌓인 5초 양을 한 틱에 받아도 안 끊겨 이 시험이 결함을 못 재현했다.
 *  보통 장비(30)로는 옛 동작이 여전히 모두 끊기고 고친 동작은 모두 끌어올린다 — 기준(120 · 60 미만 · 그대로)은 그대로 */
const GEAR = 30;
function fight(seed: number, at: number, queued: number): string {
  let r: Round = strike({ ...idleRound(), phase: "bite", t: 0.05, biteMs: 800, seed }, fish, { power: GEAR, line: GEAR }, 1);
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 30; i++) {
    if (r.phase !== "fight") return r.phase === "lost" ? `lost:${r.why ?? ""}` : r.phase;
    const b = reelBand(r), rps = (b.lo + b.hi) / 2, de = r.deep!;
    let spin = (de.diveLeft > 0 || de.tension > 0.6 ? 0 : rps) * 2 * Math.PI * dt;
    if (Math.abs(i * dt - at) < dt / 2) spin += queued;
    r = stepRound(r, dt, { hold: true, lean: 0, catch: fish, line: GEAR, spin, back: 0 });
  }
  return "timeout";
}
function sweep(queued: (pauseS: number) => number, pauseS: number) {
  const out: Record<string, number> = {};
  for (let s = 1; s <= 20; s++) for (const at of [0.5, 1, 1.5, 2, 2.5, 3]) { const k = fight(s * 104729, at, queued(pauseS)); out[k] = (out[k] ?? 0) + 1; }
  return out;
}

test("#1 멈춘 동안 돌린 양 — 쌓아 넣으면 5초 멈춤에 줄이 끊기고, 막은 뒤 새어 들 수 있는 몫(창이 뜬 그 한두 프레임)으로는 안 끊긴다", () => {
  const KEY = 1.35 * 2 * Math.PI; // 스페이스를 누른 채 1초에 감는 양(ReelDial KEY_RPS)
  const base = sweep(() => 0, 0);
  assert.equal(base.landed, 120, `멈춤 없는 판은 다 끌어올린다: ${JSON.stringify(base)}`);
  const old = sweep((p) => KEY * p, 5);
  assert.ok((old.landed ?? 0) < 60, `옛 동작(쌓아 둔 양이 한 틱에)은 대부분 놓친다 — 시뮬이 결함을 재현하는지: ${JSON.stringify(old)}`);
  // 고친 뒤: 덮는 창이 뜬 렌더와 다이얼의 still 갱신(effect) 사이 한두 프레임만 장면에 쌓일 수 있다 — 그 몫으로는 판이 그대로다
  for (const frames of [1, 2, 3]) assert.deepEqual(sweep(() => KEY * frames / 60, 5), base, `${frames} 프레임 새어 듦`);
});

test("#1 화면 — 다이얼은 멈춘 동안 키 · 손가락 양을 넣지 않고, 덮는 창(covered)을 그대로 받는다", () => {
  assert.match(dial, /paused = false/);
  assert.match(dial, /const still = useRef\(paused\); useEffect\(\(\) => \{ still\.current = paused; \}, \[paused\]\);/);
  assert.match(dial, /if \(keyReel\.current && dt > 0 && !still\.current\) \{/);
  assert.match(dial, /if \(still\.current\) \{ if \(s\.last !== null\) s\.last = ang; return; \}/);
  assert.ok(dial.indexOf("if (still.current)") < dial.indexOf("g?.reel("), "손가락 감기보다 먼저 막는다");
  assert.match(game, /<ReelDial game=\{reelGame\} paused=\{covered\} /);
  assert.match(game, /useEffect\(\(\) => \{ game\.current\?\.pause\(covered\); \}, \[covered, ready, gen\]\);/, "다이얼과 장면이 같은 값으로 멈춘다");
  // 앞서 넣은 것은 그대로
  assert.match(dial, /useEffect\(\(\) => \(\) => \{ if \(st\.current\.id !== -1\) \{ st\.current\.id = -1; game\(\)\?\.hold\(false\); \} \}, \[game\]\);/);
});

type Row = ActRow & { version: number };
const stateWith = (marks: string[], n: number) => ({ n, _saves: marks } as unknown as IslandState);
type Res = ActRes & { n?: number };

test("#2 멎은 저장 — 상한이 지나면 실패로 보고, 늦게라도 들어갔으면 표식으로 알아보아 두 번 하지 않는다", async () => {
  const server = { version: 1, marks: [] as string[], n: 0 };
  let saves = 0, made = 0; const fails: string[] = []; let m = 0;
  const res = await runAct<Res, Row>({
    cached: null,
    load: () => withTimeout(Promise.resolve({ version: server.version, state: stateWith([...server.marks], server.n) }), 50),
    save: (v, st, mark) => { saves++; server.marks.push(mark); server.version = v + 1; server.n = (st as unknown as { n: number }).n; return withTimeout(new Promise<Row>(() => {}), 20); }, // 들어갔지만 응답이 안 온다
    newMark: () => `m${m++}`, keep: () => {}, fail: (w) => fails.push(w),
  }, (st) => { made++; return { ok: true, state: { ...(st as object), n: (st as unknown as { n: number }).n + 1 } as unknown as IslandState, n: 1 }; });
  assert.equal(res?.ok, true); assert.equal(saves, 1, "한 번만 저장"); assert.equal(made, 1); assert.equal(server.n, 1); assert.deepEqual(fails, []);
});

test("#2 멎은 읽기 — 영영 안 와도 줄을 막지 않고 실패로 끝난다", async () => {
  const fails: string[] = []; const t0 = Date.now();
  const res = await runAct<Res, Row>({ cached: null, load: () => withTimeout(new Promise<Row | null>(() => {}), 15), save: () => Promise.reject(new Error("x")), newMark: () => "m", keep: () => {}, fail: (w) => fails.push(w) }, () => ({ ok: true, state: {} as IslandState }));
  assert.equal(res, null); assert.equal(fails.length, 1); assert.ok(Date.now() - t0 < 2000);
});

test("#2 화면 — 바다 화면의 읽기 · 저장만 15초 상한(다른 화면의 저장 함수는 그대로)", () => {
  assert.match(act, /export const VOYAGE_SAVE_MS = 15_000;/);
  assert.match(act, /load: \(\) => withTimeout\(loadIsland\(coupleId\), VOYAGE_SAVE_MS\), save: \(v, st, mark\) => withTimeout\(saveIsland\(coupleId, v, st, mark\), VOYAGE_SAVE_MS\),/);
  const couple = readFileSync(new URL("./couple.ts", import.meta.url), "utf8");
  assert.doesNotMatch(couple.slice(couple.indexOf("export async function saveIsland"), couple.indexOf("export async function saveIsland") + 600), /withTimeout|VOYAGE_SAVE_MS/, "공용 저장 함수는 바꾸지 않는다");
});

test("#3 미끼 저장 실패 — 지금 장면에서 되돌리고, 그 판의 물고기는 담거나 팔지 않는다", () => {
  assert.doesNotMatch(game, /\.then\(\(x\) => \{ if \(!x\?\.ok && alive\.current && g\.round\(\)\.seed === seed\)/, "잡아 둔 g(치운 장면일 수 있다)로 되돌리지 않는다");
  assert.match(game, /const h = game\.current; if \(!x\?\.ok && alive\.current && fishRef\.current === c && h && h\.round\(\)\.seed === seed\) \{ fishRef\.current = null; setFish\(null\); h\.setRound\(/);
  assert.match(game, /return !!x\?\.ok; \}, \(\) => false\);\s*castPaid\.current = \{ c, paid \};/);
  assert.match(game, /const bill = castPaid\.current\?\.c === c \? castPaid\.current\.paid : null; if \(bill && !\(await bill\)\) \{ if \(alive\.current\) \{ setBusy\(false\); again\(\); \} return false; \}/);
  assert.ok(game.indexOf("if (bill && !(await bill))") < game.indexOf("const r = await act((x) => (how === \"open\""), "담기 · 팔기 저장보다 먼저 본다");
});

test("#4 장면을 새로 지으면 대결 상대의 찌를 다시 건다", () => {
  assert.match(game, /\}, \[dueling, duelPeer, D\.duel, fishingNow, ready, gen\]\);/);
  // 효과는 선언 순서로 돈다 — 장면을 짓는 효과보다 아래여야 다시 지은 새 장면(game.current)에 건다
  assert.ok(game.indexOf("g.setDuel(") > game.indexOf("g = createVoyage(node"), "장면을 짓는 효과 뒤에 둔다");
});

test("#5 결과 창을 닫은 뒤 들어간 토벌 — 왕관 물고기를 맡겨 두었다가 낚시 자리에서 쉴 때 건넨다", () => {
  assert.match(raid, /onCaught: \(boss: FishBoss, note: string, late\?: boolean\) => void/);
  assert.match(raid, /const again = retry\.current;/, "닫는 길의 finally 가 retry 를 비우기 전에 잡아 둔다");
  assert.match(raid, /if \(!l\) return; if \(r\.end !== "kill"\) \{ say\(l\.note\); return; \}/);
  assert.match(raid, /!l\.res && again \? again\(\)\.catch\(\(\) => l\) : Promise\.resolve\(l\)/);
  assert.match(raid, /if \(b && s\.res\?\.ok\) onCaught\(b, s\.note, true\);/);
  assert.match(raid, /withTimeout\(saving\.current \?\? Promise\.resolve\(null\), CLOSE_MS, late\)/);
  assert.match(game, /if \(late\) \{ lateCrown\.current = \{ b, note \}; setCrownTick\(\(n\) => n \+ 1\); return; \}/);
  assert.match(game, /if \(!k \|\| seen\.mode !== "fish" \|\| seen\.phase !== "idle" \|\| covered \|\| busy \|\| fish \|\| !game\.current\) return; lateCrown\.current = null;[^\n]*\[crownTick, seen\.mode, seen\.phase, covered, busy, fish, caught, gen\]\);/);
  assert.ok(game.indexOf("const k = lateCrown.current") > game.indexOf("g = createVoyage(node"), "새로 지은 장면에서도 건넨다");
});

test("#6 던지기 단추 — 던지기를 시작한 손가락만 자취 · 놓기를 잰다", () => {
  assert.match(game, /if \(castPtr\.current !== -1 && e\.currentTarget\.hasPointerCapture\(castPtr\.current\)\) return;/, "잡고 있는 손가락이 있을 때만 막는다 — 놓친 손가락에 영영 묶이지 않게");
  assert.match(game, /if \(game\.current\?\.round\(\)\.phase !== "power"\) return; castPtr\.current = e\.pointerId; e\.currentTarget\.setPointerCapture\(e\.pointerId\);/);
  assert.match(game, /if \(e\.pointerId === castPtr\.current && tr && !keySpin\.current\) traceMove\(tr, e\.clientX, e\.clientY/);
  // 2026-12-21 — 시스템이 손가락을 가져가면(pointercancel) 던지지 않고 처음으로(castCancel — voyageux1221.test). 놓기 · 잃은 잡기는 그대로 castUp
  assert.match(game, /onPointerUp=\{castUp\} onPointerCancel=\{castCancel\} onLostPointerCapture=\{castUp\}/);
  assert.match(game, /const castUp = \(e: RPointerEvent<HTMLButtonElement>\) => \{ if \(e\.pointerId !== castPtr\.current\) return; castPtr\.current = -1; lift\(\); \};/);
});

test("#7 스페이스를 누른 채 창을 떠나면 릴만 푼다 — 모으던 던지기는 던지지 않는다", () => {
  assert.match(game, /if \(L\.seen\.mode === "fish"\) \{ space = true; L\.press\(true\); \}/);
  assert.match(game, /if \(k === " "\) \{ space = false;/);
  assert.match(game, /blur = \(\) => \{ if \(keys\.size\) \{ keys\.clear\(\); apply\(\); \} if \(space\) \{ space = false; if \(keyReel\.current\) \{ keyReel\.current = false; game\.current\?\.hold\(false\); \} \} \};/);
  assert.doesNotMatch(game, /blur = \(\) => \{[^\n]*live\.current\.lift\(\)/, "창을 떠날 때 던지지 않는다");
  assert.match(game, /const g = game\.current, r = g\?\.round\(\); if \(!g \|\| !r\) return; if \(keyReel\.current\) \{ keyReel\.current = false; g\.hold\(false\); \}/, "lift 가 키 감기를 푼다");
});

test("대결 — 접속이 끊긴 사람(lost)은 단추 · 신청 상대에서 뺀다", () => {
  assert.match(game, /if \(!p \|\| !seaApi\.current\.here\(t\) \|\| !h \|\| !fishSpotAt\(h\.x, h\.z\)\) return false;/);
  assert.match(game, /spots = \[\.\.\.seaMap\.current\.values\(\)\]\.filter\(\(p\) => seaApi\.current\.here\(p\.t\)\)\.map\(/);
  // 대결 신청 간격은 뒤로 가지 않는 바다 시계로(폰 시계가 뒤로 가도 그 사람에게 다시 신청이 막히지 않게)
  assert.match(game, /D\.duel\.canAsk\(t, seaNow\(\)\)/);
  assert.match(game, /\{sea\.duelOn && duelNear\(p\.t\) && <ActionButton/, "사람 목록의 대결 단추도 duelNear 를 거친다");
});

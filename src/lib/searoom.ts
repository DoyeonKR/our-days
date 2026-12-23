/* 바다에서 만나기 1단계(2026-12-18, 계획 design/VOYAGE-METAVERSE-PLAN.md) — 방 나누기 · 칸 넘침 · 위치 압축 · 이어 그리기 · 보내는 간격 · 받은 값 검사. 순수 모듈.
 *
 * 왜 공개 채널 + 기기에서 만든 번호인가
 *  · 계획의 비공개 채널 정책은 '로그인한 누구나'였는데, 가입 전 사용자도 익명 로그인이라 누구나 들어온다 — 비공개로 해도 막는 사람이 없다.
 *    그래서 1~3단계(보기 · 정해진 말 · 자랑)는 DB 를 바꾸지 않고 공개 채널로 연다. 서버가 주는 번호 · 비공개 채널은 친구(4단계) · 채팅(5단계)에서.
 *  · 남에게 가는 값은 무작위 익명 번호 · 닉네임 · 차림 · 배 · 위치뿐이다 — 사용자 id · 커플 id · 이메일은 싣지 않는다(seaothers.test 가 소스를 본다).
 *  · 번호는 보내는 쪽이 적는 값이라 남의 번호를 흉내 낼 수 있다. 효과가 화면뿐인 1~3단계는 그대로 두고, 믿어야 하는 일(친구 · 차단 · 채팅)은 서버를 거친다.
 *
 * 사용량(Supabase 무료: 초당 100개 · 한 달 200만 · 받는 사람마다 하나로 센다 — supabase.com/docs/guides/realtime/limits · pricing)
 *  · 한 칸 n명이 간격 I 초로 보내면 초당 n²/I 개. 간격을 사람 수로 늘려(sendEvery) 한 칸이 budget 을 넘지 않게 한다.
 *  · 멈춰 있거나 낚는 중엔 안 보낸다 — 자리는 presence 에 실어 두고, 멈추는 순간 한 번만 다시 싣는다. */
import { PLACES, WORLD_R, BOATS, type Place } from "./voyage.ts";
import { BARE, outfitFrom, type Outfit } from "./voyagewear.ts";
import { normalizeNick } from "./merge.ts";
import { bossOf } from "./fishingworld.ts";
import { BASE_GUN, gunKey } from "./seaguns.ts";

/** 채널 이름 앞머리 — 커플 채널(fish-coop:<uuid>)과 겹치지 않는다 */
export const SEA_TOPIC = "sea";
/* 바다 전체가 한 방(2026-12-22) — [사용자: "방 개념이 아니고 그냥 1개의 서버에 사람들 들어오면 무조건 그 1방에만 들어오는 구조로"].
   예전엔 낚시터마다 · 먼바다 600m 칸마다 방이 따로였고, 낚시터 방끼리 겹쳐(방 반지름 = 섬 + 290m, 이웃 낚시터까지 400 ~ 600m)
   옆 낚시터에서 배를 몰고 온 사람은 떠나온 방에 남고 그 자리에서 앱을 연 사람은 그 낚시터 방에 들어갔다 — 같은 낚시 자리에 나란히
   있어도 서로 '이 바다 1명' 이었다(낚시터 18곳 중 11곳). 이제 어디에 있든 모두 이 방 하나에 들어간다.
   아래 roomOf · stayIn · nextRoom 은 더는 쓰지 않는다(규칙과 시험만 남겨 둔다).
   한 방의 사람 상한(SHARD_CAP)은 그대로다 — 그보다 많이 오면 늦게 온 사람부터 옆 칸으로 넘긴다(서버가 1초에 받는 소식 수 한도 때문) */
export const SEA_ROOM = "all";
/** 말 · 몸짓이 들리는 거리(m) — 한 방이 되어 바다 건너편 사람의 말까지 뜨지 않게. 배가 그려지는 거리(others.BOAT_RANGE)와 같다. 자랑은 온 바다에 들린다 */
export const HEAR_RANGE = 800;
/** 먼바다 격자 한 칸(m) */
export const GRID = 600;
/** 경계를 이만큼 넘어야 방을 옮긴다 — 경계에서 들락날락하지 않게 */
export const SLACK = 40;
/** 한 칸의 사람 상한 · 칸 수 상한 */
export const SHARD_CAP = 8, SHARD_MAX = 6;
/** 한 칸이 1초에 쓸 메시지 수의 기본값 — public/sea.json 의 budget 으로 바꾼다(프로젝트 전체 상한 100/s 의 일부) */
export const BUDGET = 16;
/** 가장 짧은 보내는 간격 · 가장 긴 앞 예측 */
// 앞 예측은 가장 긴 보내는 간격(한 칸 8명 · 기본 budget 에서 4초)보다 넉넉히 — 같으면 다음 위치가 오기 직전 배가 멈칫했다(2026-12-18 리뷰)
export const SEND_MIN_MS = 3000, AHEAD_MAX_S = 6;

/** 낚시터 방의 반지름 — 섬 + 닻 자리 둘레 */
const roomR = (p: Place) => p.r + 290;

/** 이 자리의 방 — 낚시터(항구 포함) 안이면 그 낚시터, 아니면 600m 격자 칸 */
export function roomOf(x: number, z: number): string {
  let best: Place | null = null, depth = 0;
  for (const p of PLACES) { const d = Math.hypot(p.x - x, p.z - z) - roomR(p); if (d < depth) { depth = d; best = p; } }
  return best ? best.key : `g${Math.floor(x / GRID)}_${Math.floor(z / GRID)}`;
}
/** 지금 방에 머물러도 되나 — 경계를 slack 만큼 넘기 전까지는 머문다 */
export function stayIn(room: string, x: number, z: number, slack = SLACK): boolean {
  const g = /^g(-?\d+)_(-?\d+)$/.exec(room);
  if (g) {
    const i = Number(g[1]), j = Number(g[2]);
    if (x < i * GRID - slack || x > (i + 1) * GRID + slack || z < j * GRID - slack || z > (j + 1) * GRID + slack) return false;
    return !PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < roomR(p) - slack);
  }
  const p = PLACES.find((q) => q.key === room);
  return !!p && Math.hypot(p.x - x, p.z - z) < roomR(p) + slack;
}
/** 다음 방 — 머물 수 있으면 그대로 */
export const nextRoom = (cur: string | null, x: number, z: number): string => (cur && stayIn(cur, x, z) ? cur : roomOf(x, z));
/* 접속 표시(2026-12-22) — 예전 사람 수 칩은 서버 스위치만 읽히면 '이 바다 1명' 이었다. 방에 아직 못 들어갔어도 · 내 자리를 못 실었어도
   1명이라 '혼자 있다'와 '연결이 안 됐다'를 가를 수 없었다(두 폰이 같이 접속해도 서로 1명). 내 자리가 방 명단에 실린 걸 확인한 뒤에만 사람 수를 말한다 */
export type SeaConn = "wait" | "ok" | "slow";
/** 이만큼 기다려도 내 자리가 방 명단에 안 실리면 '연결 안 됨' */
export const LINK_SLOW_MS = 20_000;
/** 사람 수 칩의 글 — n 은 나를 뺀 사람 수. 남이 보이면 내 자리 확인을 기다리지 않고 수를 말한다 */
export function seaChip(meet: boolean, state: "off" | "wait" | "on", conn: SeaConn, n: number): { long: string; short: string } {
  if (!meet) return { long: "혼자 항해", short: "끔" };
  if (state === "off") return { long: "만나기 쉬는 중", short: "쉼" };
  if (state === "on" && (conn === "ok" || n > 0)) return { long: `이 바다 ${n + 1}명`, short: `${n + 1}명` };
  return state === "on" && conn === "slow" ? { long: "연결 안 됨", short: "!" } : { long: "연결 중", short: "…" };
}
/** 사람 목록이 비었을 때의 안내 */
export function seaAlone(conn: SeaConn): string {
  if (conn === "slow") return "바다에 연결되지 않고 있어요. 인터넷을 확인하고 바다를 닫았다 다시 열어 주세요";
  if (conn === "wait") return "바다에 연결하는 중이에요";
  return "지금 바다에 다른 사람이 없어요. 누가 들어오면 어디에 있든 여기 목록에 보여요";
}
/** 만나기 창의 연결 정보 한 줄 — 폰 화면 한 장으로 어디서 막혔는지 알게(방 이름 · 받은 명단 수 · 그중 읽은 수 · 막힌 자리 · 익명 번호 앞 네 자 — 이름표 '낚시꾼 xxxx' 에 이미 보이는 만큼만).
 *  raw < 0 은 명단을 아직 한 번도 못 받았다는 뜻. 사용자 id · 닉네임은 싣지 않는다 */
export function seaDiag(d: { topic: string; raw: number; ok: number; self: boolean; mine: boolean; tag: string }): string {
  const step = !d.self ? "내 배를 아직 못 읽음" : !d.topic ? "방에 안 들어감" : d.raw < 0 ? "명단을 아직 못 받음" : !d.mine ? "내 자리가 명단에 없음" : "내 자리 실림";
  return `${d.topic || "방 없음"} · 명단 ${d.raw < 0 ? "-" : d.raw} · 읽음 ${d.raw < 0 ? "-" : d.ok} · ${step} · 번호 ${d.tag.slice(0, 4)}`;
}
export const topicOf = (room: string, shard: number) => (shard > 0 ? `${SEA_TOPIC}:${room}:${shard}` : `${SEA_TOPIC}:${room}`);

/** 칸이 넘쳤나 — 들어온 차례(a, 같으면 번호)로 줄 세워 cap 번째부터는 다음 칸으로. 모두가 같은 규칙으로 고르니 한꺼번에 들어와도 한쪽만 옮긴다 */
export function overflow(peers: readonly { t: string; a: number }[], me: string, cap = SHARD_CAP, now = Date.now()): boolean {
  // 같은 이름표가 둘(탭 둘 · 끊긴 연결의 그림자)이면 한 사람으로, 보낸 차례(a)는 [하루 전, 지금] 안으로 — 남이 정한 값에 줄이 휘둘리지 않게(2026-12-18 리뷰)
  const one = new Map<string, number>(); for (const p of peers) { const a = Math.min(now, Math.max(now - 86_400_000, Number.isFinite(p.a) ? p.a : now)); const had = one.get(p.t); if (had === undefined || a < had) one.set(p.t, a); }
  const order = [...one].map(([t, a]) => ({ t, a })).sort((p, q) => p.a - q.a || (p.t < q.t ? -1 : p.t > q.t ? 1 : 0));
  const i = order.findIndex((p) => p.t === me);
  return i >= cap;
}

/** 예산이 허락하는 가장 짧은 간격(ms) — 한 칸 n명이 이 간격으로 보내면 초당 n²/간격 = budget */
export const budgetGap = (n: number, budget = BUDGET) => { const k = Math.max(1, n); return Math.ceil((k * k) / Math.max(1, budget) * 1000); };
/* 예산 하한(2026-12-21 리뷰) — sea.json 은 2까지 받았는데 budget 이 낮으면 한 칸 8명의 보내는 간격이 32초까지 늘어
   앞 예측(AHEAD_MAX_S) · presence 믿는 문턱(PRESENCE_TRUST_MS)보다 길어졌다(배가 멈칫 · 묵은 presence 자리를 받아들임).
   가장 긴 간격을 SEND_MAX_MS 안에 두는 budget 만 받는다 */
export const SEND_MAX_MS = 4000, BUDGET_MAX = 60;
export const MIN_BUDGET = Math.ceil((SHARD_CAP * SHARD_CAP * 1000) / SEND_MAX_MS);
/** sea.json 의 budget — 숫자가 아니면 기본값, 범위 밖이면 [MIN_BUDGET, BUDGET_MAX] 로 */
export const budgetOf = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.max(MIN_BUDGET, Math.min(BUDGET_MAX, v)) : BUDGET);

/* 낚시 몸짓 소식(k "a")도 칸 예산 안에서(2026-12-21 리뷰) — 예전엔 단계가 바뀔 때 · 0.4초 · 2초마다 사람 수와 상관없이 보내
   낚시터에 8명이 낚으면 그것만으로 초당 28개(예산 16), 다 같이 힘겨루기면 140개였다. 한 사람은 위치 소식(항해) 아니면 몸짓(낚시)만
   보내므로 몸짓 간격도 budgetGap 보다 짧지 않으면 칸 전체가 예산 안이다. 늦게 보낸 단계는 받는 쪽이 e(흐른 ms)로 따라잡는다 */
export const ACT_EVERY_MS = 400, ACT_KEEP_MS = 2000;
export function actDue(o: { changed: boolean; busy: boolean; fishing: boolean }, gap: number, n: number, budget = BUDGET): boolean {
  const g = budgetGap(n, budget);
  if (o.changed) return gap >= g;
  if (o.busy && gap >= Math.max(ACT_EVERY_MS, g)) return true;
  return o.fishing && gap >= Math.max(ACT_KEEP_MS, g);
}

/* 이 폰의 간격 시계(2026-12-21 리뷰) — 보내는 간격 · 기다림을 Date.now 로 재면 폰 시계가 뒤로 가는 순간(시간 맞추기 · 손으로 바꿈)
   그만큼 아무것도 안 보냈다(1분 뒤로 가면 1분 동안 위치 0개). performance.now 위에 Date.now 를 '앞으로만' 따라간다 —
   평소엔 Date.now 와 같고(화면 시각과 섞어도 된다), 잠자기처럼 앞으로 뛴 건 따라가고, 뒤로 간 건 따르지 않는다.
   남에게 보내는 '보낸 때(w)'는 여전히 Date.now(받는 쪽 LagMeter 가 시계 차이를 지운다) */
export function seaClock(perf: () => number = () => performance.now(), wall: () => number = () => Date.now()): () => number {
  let off = -Infinity;
  return () => { const p = perf(); off = Math.max(off, wall() - p); return p + off; };
}
export const seaNow = seaClock();

/** 보내는 간격(ms) — 한 칸 n명이 n²/간격 개를 쓰므로 budget 을 넘지 않게 사람이 늘면 늦춘다 */
export function sendEvery(n: number, budget = BUDGET): number {
  const k = Math.max(1, n);
  return Math.max(SEND_MIN_MS, Math.ceil((k * k) / Math.max(1, budget) * 1000));
}

export type Pos = { x: number; z: number; h: number; v: number };
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const LIM = Math.round((WORLD_R + 400) * 10);
/** 위치 한 개 = 정수 넷(10cm · 1/1000 라디안 · 0.1m/s) */
export const packPos = (p: Pos): [number, number, number, number] => [Math.round(p.x * 10), Math.round(p.z * 10), Math.round(wrap(p.h) * 1000), Math.round(Math.max(0, Math.min(60, p.v)) * 10)];
/** 받은 값 — 모양 · 범위가 틀리면 버린다(남이 보낸 값으로 화면이 깨지지 않게) */
export function unpackPos(v: unknown): Pos | null {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => Number.isInteger(n))) return null;
  const [x, z, h, s] = v as number[];
  if (Math.abs(x) > LIM || Math.abs(z) > LIM || Math.abs(h) > 3142 || s < 0 || s > 600) return null;
  return { x: x / 10, z: z / 10, h: h / 1000, v: s / 10 };
}

/** 화면 맞추기(2026-12-18 사용자: "상대방이 보는 화면과 내가 보는 화면을 동시에 놓고보면 조금씩의 레이턴시가 있어 이걸 절대적으로 동일하게") —
 *  위치마다 보낸 때(보내는 폰의 시계, ms · 칸 w)와 도는 빠르기(rad/s · 칸 r)를 싣는다.
 *  두 폰 시계는 몇 초씩 다를 수 있어 보낸 때를 그대로 믿지 않는다 — 사람마다 (받은 때 - 보낸 때)의 가장 작은 값을 '보통 지연'으로 삼고,
 *  그보다 늦게 온 만큼만(1.5초까지) 더 늦은 소식으로 친다(`LagMeter`). 시계 차이는 상쇄되고 지연이 흔들린 만큼만 남는다. */
export const LAG_GUESS_MS = 100, LAG_EXTRA_MAX_MS = 1500;
export const LAG_JUMP_MS = 300, LAG_JUMP_N = 3;
export class LagMeter {
  base = Infinity; high = 0;
  /** 이 소식이 실제로 보내진 때(받는 폰의 시계로) */
  at(now: number, stamp: unknown): number {
    if (typeof stamp !== "number" || !Number.isFinite(stamp)) return now - LAG_GUESS_MS;
    const d = now - stamp;
    this.base = Math.min(this.base + 2, d); // 2ms 씩 천천히 올려 시계가 흘러도 따라간다
    // 폰 시계가 갑자기 바뀌면(보내는 폰이 뒤로 · 받는 폰이 앞으로) 모든 소식이 늦게 온 것처럼 보여 몇 분씩 앞에 그렸다 —
    // 1.5초를 넘거나 0.3초 넘게 늦은 소식이 세 번 이어지면 그때의 지연을 새 기준으로 삼는다(진짜로 늦은 거면 다음 소식에서 다시 내려온다)
    const extra = d - this.base, at = now - LAG_GUESS_MS - Math.min(LAG_EXTRA_MAX_MS, Math.max(0, extra));
    this.high = extra > LAG_JUMP_MS ? this.high + 1 : 0;
    if (extra > LAG_EXTRA_MAX_MS || this.high >= LAG_JUMP_N) { this.base = d; this.high = 0; } // 이 소식은 늦은 소식으로 그리고, 다음부터 새 기준
    return at;
  }
}
/** 도는 빠르기 상한(rad/s) · 그 빠르기로 호를 그리는 시간(그 뒤는 곧게) */
export const TURN_MAX = 1.2, TURN_AHEAD_S = 1.2;
const clampTurn = (w: number) => Math.max(-TURN_MAX, Math.min(TURN_MAX, w));
/** 마지막 소식 L 에서 age 초 뒤 자리 — 보내는 쪽(언제 보낼지)과 받는 쪽(어디에 그릴지)이 같은 식을 쓴다 */
export function predict(L: Pos, w: number, age: number): Pos {
  const a = Math.max(0, Math.min(AHEAD_MAX_S, age)), ta = Math.min(a, TURN_AHEAD_S);
  let x = L.x, z = L.z, h = L.h;
  if (Math.abs(w) > 1e-3) { const h1 = L.h + w * ta; x += (L.v / w) * (Math.sin(h1) - Math.sin(L.h)); z -= (L.v / w) * (Math.cos(h1) - Math.cos(L.h)); h = h1; }
  else { x += Math.cos(h) * L.v * ta; z += Math.sin(h) * L.v * ta; }
  const rest = a - ta; x += Math.cos(h) * L.v * rest; z += Math.sin(h) * L.v * rest;
  return { x, z, h: wrap(h), v: L.v };
}
/** 바로 보내는 문턱 — 받는 쪽이 예측한 자리와 실제가 이만큼 벌어지면(또는 빠르기가 바뀌면) 기다리지 않는다 */
// 둘이 같은 칸이면 0.25초까지 — 상대 화면의 내 배가 키를 돌린 뒤 1m 넘게 어긋나지 않게(2026-12-18 [사용자: "내화면과 상대방화면이 아에 똑같았으면"]). 사람이 늘면 예산이 늦춘다
export const QUICK_MIN_MS = 250, DRIFT_SEND = 1, TURN_SEND = 0.06, SPEED_SEND = 1;
/** 바로 보낼 때의 가장 짧은 간격 — 방 예산(초당 budget)을 넘지 않고 0.5초보다 짧지 않게 */
export function quickEvery(n: number, budget = BUDGET): number {
  const k = Math.max(1, n);
  return Math.max(QUICK_MIN_MS, Math.ceil((k * k) / Math.max(1, budget) * 1000));
}
/** 보내는 쪽 — 받는 쪽과 같은 예측(`predict`)을 돌려 보고 어긋날 때만 일찍 보낸다(데드 레커닝). 그 밖엔 예전 간격(sendEvery) */
export class SendGate {
  last: Pos | null = null; rate = 0; at = 0; lastSend = -Infinity; prevH = 0; prevAt = 0;
  /** 지금 도는 빠르기(틱 사이 방향 변화) — 틱마다 한 번 부른다 */
  turn(p: Pos, now: number): number {
    const dt = (now - this.prevAt) / 1000, ok = this.prevAt > 0 && dt > 0.05 && dt < 1.5 && p.v > 0.5;
    const w = ok ? clampTurn(wrap(p.h - this.prevH) / dt) : 0;
    this.prevH = p.h; this.prevAt = now; return w;
  }
  due(p: Pos, now: number, n: number, budget = BUDGET): boolean {
    const gap = now - this.lastSend;
    if (!this.last || gap >= sendEvery(n, budget)) return true;
    if (gap < quickEvery(n, budget)) return false;
    const q = predict(this.last, this.rate, (now - this.at) / 1000);
    return Math.hypot(q.x - p.x, q.z - p.z) > DRIFT_SEND || Math.abs(wrap(q.h - p.h)) > TURN_SEND || Math.abs(p.v - this.last.v) > SPEED_SEND;
  }
  sent(p: Pos, rate: number, now: number) { this.last = { ...p }; this.rate = rate; this.at = now; this.lastSend = now; }
}

/** 남의 배 이어 그리기 — 보낸 때부터 속도 · 방향 · 도는 빠르기로 지금 자리를 예측하고(배는 관성이 커서 몇 초는 자연스럽다),
 *  예측한 움직임은 그대로 따라가며 남은 어긋남만 부드럽게 끌어당긴다. 예전엔 목표를 지수로 따라가 달리는 동안 늘 속도 ÷ 2.6 만큼(20m/s 면 약 8m) 뒤처졌다. */
export class Track {
  shown: Pos; last: Pos; at: number; turn = 0; lag = new LagMeter(); heard = -Infinity; /** 위치 소식을 마지막으로 받은 때(이 폰 시계) */ gotAt = -Infinity;
  constructor(p: Pos, now: number) { this.shown = { ...p }; this.last = { ...p }; this.at = now; }
  /** 받은 소식 — stamp 는 보낸 폰의 시계(없으면 옛 앱), rate 는 보낸 쪽이 잰 도는 빠르기(없으면 두 소식 사이로 잰다) */
  hear(p: Pos, now: number, stamp?: unknown, rate?: unknown) {
    const at = this.lag.at(now, stamp); if (at < this.heard && at > this.heard - 3000) return; // 3초 넘게 거꾸로면 내 폰 시계가 뒤로 간 것 — 버리지 않는다 // 늦게 도착한 옛 소식은 버린다(위치 메시지끼리만 — presence 로 받은 자리는 순서를 안 정한다)
    this.heard = at; this.gotAt = now; this.push(p, at, rate);
  }
  push(p: Pos, at: number, rate?: unknown) {
    const dt = (at - this.at) / 1000, prev = this.last;
    this.turn = p.v <= 0.5 ? 0 : typeof rate === "number" && Number.isFinite(rate) ? clampTurn(rate)
      : dt > 0.05 && dt < 2.5 && prev.v > 0.5 ? clampTurn(wrap(p.h - prev.h) / dt) : 0;
    this.last = { ...p }; this.at = at;
    // 너무 멀리 어긋났으면(방을 옮겨 오래 못 봤거나 순간 이동) 끌어당기지 않고 바로 놓는다
    if (Math.hypot(p.x - this.shown.x, p.z - this.shown.z) > 80) this.shown = { ...p };
  }
  /** presence 에 실린 자리(2026-12-19 [사용자: "아직도 서로 끊기는 현상"]) — presence 는 모습이 바뀔 때만 · 3초 간격으로 실려 그 자리는 몇 초 묵은 값이다.
   *  위치 소식이 오는 동안 그걸 '지금 자리'로 넣으면 배가 뒤로 끌려갔다 다음 소식에 앞으로 튀었다 — 위치 소식이 PRESENCE_TRUST_MS 넘게 없을 때만(멈춰 있거나 막 들어온 사람) 쓴다 */
  seat(p: Pos, now: number): boolean { if (now - this.gotAt < PRESENCE_TRUST_MS) return false; this.push(p, now); return true; }
  ahead(age: number): Pos { return predict(this.last, this.turn, age); }
  /** 이번 프레임에 그릴 자리 — 한 프레임 이동은 상한이 있어 튀지 않는다 */
  step(now: number, dt: number): Pos {
    const age = (now - this.at) / 1000, T = this.ahead(age), P = this.ahead(age - dt), s = this.shown, k = 1 - Math.exp(-dt * 4);
    let dx = T.x - P.x + (P.x - s.x) * k, dz = T.z - P.z + (P.z - s.z) * k; const d = Math.hypot(dx, dz), cap = stepCap(this.last.v, dt);
    if (d > cap) { dx *= cap / d; dz *= cap / d; }
    s.x += dx; s.z += dz; s.h = wrap(s.h + wrap(T.h - s.h) * (1 - Math.exp(-dt * 8))); s.v = this.last.v;
    return s;
  }
}
// 가장 긴 보내는 간격(SEND_MAX_MS 4초) + 지연 흔들림 1초 — 같으면(예전 4초) 한 칸 8명일 때 다음 위치 직전에 묵은 presence 자리를 받아들였다(2026-12-21 리뷰)
export const PRESENCE_TRUST_MS = SEND_MAX_MS + 1000;
/** 한 프레임에 갈 수 있는 거리 — 배 속도의 1.6배 + 여유 */
export const stepCap = (v: number, dt: number) => (Math.max(2, v) * 1.6 + 4) * dt;

/* ── 같은 바다에서 일어난 일(2026-12-18 화면 맞추기) ─────────────
 * 낚시하는 몸짓(k "a") · 큰 파도(k "g") · 가라앉기(k "k"). 보낸 때(w, 보낸 폰 시계)와 그 일이 시작된 뒤 흐른 ms(e)를 싣는다 —
 * 받는 쪽은 그 사람의 LagMeter 로 보낸 때를 제 시계로 옮기고 e 만큼 앞당겨 같은 순간부터 그린다. 글은 싣지 않는다(숫자 · 정해진 단계만) */
export const ACT_PHASES = ["idle", "power", "fly", "wait", "bite", "fight", "landed", "lost"] as const;
export type ActPhase = (typeof ACT_PHASES)[number];
export type SeaAct = { phase: ActPhase; power: number; tension: number; hold: boolean; lean: number };
const n0 = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const ageMs = (v: unknown) => n0(v, 0, 600_000) ?? 0;
export const packAct = (a: SeaAct, e: number) => ({ k: "a" as const, p: ACT_PHASES.indexOf(a.phase), w2: Math.round(Math.max(0, Math.min(1, a.power)) * 100), n: Math.round(Math.max(0, Math.min(1, a.tension)) * 100), h: a.hold ? 1 : 0, l: Math.round(Math.max(-1, Math.min(1, a.lean)) * 100), e: Math.max(0, Math.round(e)) });
export function readAct(o: Record<string, unknown>): { act: SeaAct; e: number } | null {
  const p = n0(o.p, 0, ACT_PHASES.length - 1), w = n0(o.w2, 0, 100), n = n0(o.n, 0, 100), l = n0(o.l, -100, 100); if (p === null || w === null || n === null || l === null || !Number.isInteger(p)) return null;
  return { act: { phase: ACT_PHASES[p], power: w / 100, tension: n / 100, hold: o.h === 1, lean: l / 100 }, e: ageMs(o.e) };
}
export function readSurge(o: Record<string, unknown>): { x: number; z: number; f: number; e: number } | null {
  const x = n0(o.x, -LIM / 10, LIM / 10), z = n0(o.z, -LIM / 10, LIM / 10), f = n0(o.f, -7, 7); if (x === null || z === null || f === null) return null;
  return { x, z, f, e: ageMs(o.e) };
}
export const readSink = (o: Record<string, unknown>): { r: 1 | -1; e: number } | null => (o.r === 1 || o.r === -1 ? { r: o.r, e: ageMs(o.e) } : null);

/** 남에게 보이는 내 모습(presence 값) — 300바이트 안팎 */
export type SeaMeta = { t: string; n: string; l: Outfit; b: string; s: "sail" | "fish"; a: number; p: Pos; /** 싸우는 중인 주인 key — 아니면 없다 */ w?: string; /** 단 대포(seaguns) — 처음 대포면 없다(옛 화면도 없다) */ g?: string };
const TAG_RE = /^[a-z0-9]{8}$/;
const BOAT_KEYS = new Set(BOATS.map((b) => b.key));
/** 이름표 — 정한 닉네임이 없거나 못 쓰는 글자면 '낚시꾼 + 번호 앞 네 자리' */
export function seaNick(raw: unknown, tag: string): string {
  const r = typeof raw === "string" ? normalizeNick(raw) : null;
  return r?.ok ? r.nick : `낚시꾼 ${tag.slice(0, 4)}`;
}
/** presence 로 받은 값 하나 — 틀린 곳이 있으면 버리거나 기본값으로 */
export function readMeta(v: unknown): SeaMeta | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.t !== "string" || !TAG_RE.test(o.t)) return null;
  const p = unpackPos(o.p); if (!p) return null;
  const look = o.l && typeof o.l === "object" ? (o.l as Record<string, unknown>) : {}, body = look.body === "f" ? "f" : "m";
  return {
    t: o.t,
    n: seaNick(o.n, o.t),
    l: outfitFrom(look, BARE[body]),
    b: typeof o.b === "string" && BOAT_KEYS.has(o.b) ? o.b : "raft",
    s: o.s === "fish" ? "fish" : "sail",
    a: typeof o.a === "number" && Number.isFinite(o.a) ? o.a : 0,
    p,
    ...(typeof o.w === "string" && bossOf(o.w) ? { w: o.w } : {}),
    ...(gunKey(o.g) !== BASE_GUN ? { g: gunKey(o.g) } : {}),
  };
}
/** 보낼 presence 값 — 위치는 압축해서 싣는다 */
export const writeMeta = (m: SeaMeta) => ({ t: m.t, n: m.n, l: m.l, b: m.b, s: m.s, a: m.a, p: packPos(m.p), ...(m.w ? { w: m.w } : {}) });

/** 이 기기의 익명 번호 — 소문자 · 숫자 8자. 사용자 id 와 이어지지 않는 무작위 값 */
export function newTag(rnd: () => number = Math.random): string {
  const A = "abcdefghijkmnpqrstuvwxyz23456789"; let s = "";
  for (let i = 0; i < 8; i++) s += A[Math.floor(rnd() * A.length) % A.length];
  return s;
}
export const isTag = (s: unknown): s is string => typeof s === "string" && TAG_RE.test(s);

/** 그릴 사람 고르기 — 가까운 순으로 max 명, range 밖은 뺀다 */
export function nearest<T extends { p: Pos }>(list: readonly T[], x: number, z: number, max: number, range: number): T[] {
  return list.map((o) => ({ o, d: Math.hypot(o.p.x - x, o.p.z - z) })).filter((e) => e.d < range).sort((a, b) => a.d - b.d).slice(0, max).map((e) => e.o);
}

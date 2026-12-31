/* 대결 놀이 둘(2026-12-29) [사용자: "대결할때 뭔가 더 컨텐츠가 있었으면 좋겠어 지금은 그냥 돌리기 원툴이잖아"] — 릴 말고 할 일. 여기는 규칙(순수)만.
 *  ① 뛰는 물고기 — 90초에 세 번, 세 마리씩 배 앞을 뛰어넘는다. 내 반쪽의 물고기를 누르면 뜰채로 건져 그만큼 점수(cm)에 더한다.
 *     언제 · 어디로 · 얼마나 큰지는 대결 id 와 낚시터에서만 나온다 — 두 폰이 아무 말도 안 주고받고 같은 물고기를 같은 때에 본다. 두 사람이 같은 기회를 갖는다(먼저 누르기 싸움이 아니다 — 지연이 짧은 쪽이 이기지 않게).
 *  ② 문어 던지기 — 상대에게 문어를 던진다. 상대가 뜰채로 때맞춰 받으면 막히고(그 문어는 받은 사람 것), 못 받으면 상대 반쪽에 먹물이 묻는다. 점수는 안 바뀐다.
 *     맞았나 막았나는 **받는 사람의 폰이** 정한다. 던진 때를 대결 시계(겨루기가 시작된 뒤 흐른 초)로 실어 보내 두 화면의 문어가 같은 자리에 있다.
 *     던지는 것은 넷이다(2026-12-29) [사용자: "공격하는게 문어말고 다른것도 추가해줘 그것조차 단조로워" · "반대로 감아야 감기는 물체도 던지고"] — 방해하는 법도 떼는 손짓도 서로 다르다:
 *       ink 문어 — 릴이 먹물에 가려 안 보인다 · 다른 손가락으로 문질러 닦는다 / crab 게 — 릴을 물고 매달려 무겁다(더 빨리 돌려야 감긴다) · 잡아서 밖으로 끌어낸다
 *       eel 리본장어 — 릴을 휘감아 감던 쪽은 헛돈다, 반대로 돌려야 감긴다 · 거꾸로 세 바퀴면 풀린다 / puff 가시복 — 부풀다가 터지면 줄이 풀려 나간다 · 터지기 전에 콕콕콕 세 번
 *     릴에 하는 방해는 turn 한 곳 — 진도만 막는다. 물고기를 놓치거나 줄이 끊기는 까닭이 되지 않는다(파고드는 동안 · 놓치기 직전엔 손을 뗀다)
 *     막는 법은 둘이다(2026-12-29): 둘 다 튕기기를 아는 앱이면 휘는 쪽으로 튕겨 쳐낸다(lib/duelguard), 아니면 전처럼 때맞춰 한 번 누른다
 *  시간은 모두 대결 시계 T(초) — seaduel 의 from 기준이라 두 폰이 같다. 옛 앱은 이 말들을 모르고 버린다(readDuel 이 null). 켜고 끄기는 seaduel 의 plus */

import { BACK, bendAt, guardOf, judge, LATE_S, type Dir, type Guard, type Swat } from "./duelguard.ts";

/** 한 마리가 떠 있는 시간 · 한 떼에서 다음 마리까지 · 떼가 오기 전 알림(초) · 한 떼의 수 */
export const LEAP_S = 1.75, LEAP_GAP_S = 0.65, WARN_S = 2, SHOAL_N = 3;
/** 떼가 오는 때(초, 이 사이에서 대결마다 다르게) — 막판(15초 전 띠 · 5초 전 숫자)과 안 겹치게 */
export const SHOALS: readonly (readonly [number, number])[] = [[18, 22], [44, 49], [78.2, 78.9]];
/** 문어 — 나는 시간 · 나눔선을 넘는 때(나는 시간의 몫) · 막을 수 있는 때(던진 뒤 초) · 묻은 먹물이 남는 시간 · 헛손질 뒤 쉬는 시간 */
export const TOSS_S = 1.7, TOSS_CROSS = 0.42, BLOCK_FROM_S = 0.7, BLOCK_TO_S = 1.5, INK_S = 5, WHIFF_S = 0.45;
/** 이때까지 두 앱이 서로 '안다'고 못 했으면 이 판은 예전 대결로 간다(겨루기 시작 뒤 초) — 첫 떼(18초)의 알림보다 먼저. 도중에 꺼지는 일은 없다 */
export const AGREE_BY_S = 14;
/** 문어 수 — 처음 · 가장 많이. 한 마리 낚을 때마다 하나, 막아도 하나 */
export const OCTO_START = 1, OCTO_MAX = 2;
/** 이만큼(초)도 안 남기고 닿은 문어는 막을 틈이 없다 — 빗나간 것으로 친다(연결이 느린 사람이 억울하지 않게) */
export const TOSS_FAIR_S = 0.45;
/** 겨루기 시작 뒤 던질 수 있기까지 · 끝나기 전 이만큼은 못 던진다(닿기 전에 끝난다) */
/** 던진 것이 닿은 뒤 다음 것을 던질 수 있기까지 — 맞은 몸짓이 도중에 끊기지 않게 */
const TOSS_REST_S = 1.4;
const TOSS_AFTER_S = 3, TOSS_BEFORE_END_S = TOSS_S + 1.3, ROUND_S = 90;
/** 다시 보내는 때(초 뒤) — 말 하나가 버려져도 두 화면이 어긋나지 않게(같은 번호라 받는 쪽은 한 번만 센다) */
const TOSS_AGAIN_S = [0.35, 1.55], BLOCK_AGAIN_S = [0.12, 0.4, 1];

/** 낚시터마다 실제로 잘 뛰는 물고기 — 백연어 · 잉어 · 배스 · 숭어 · 송어 · 아로와나 · 날치. small · gold 는 cm.
 *  크기는 그 낚시터에서 보통 낚이는 물고기의 약 15% · 50% — 여덟 마리를 다 건지고 금빛까지 건져야 한 마리 반쯤이다(낚시가 여전히 주된 점수) */
export const LEAPERS: Readonly<Record<string, { family: string; species: string; small: number; gold: number }>> = {
  brook: { family: "pale_chub", species: "pale_chub", small: 2.4, gold: 7 },
  dumulmeori: { family: "silver_carp", species: "silver_carp", small: 3.2, gold: 11 },
  pond: { family: "common_carp", species: "common_carp", small: 4.2, gold: 14 },
  soyang: { family: "largemouth_bass", species: "largemouth_bass", small: 3.4, gold: 11 },
  seomjin: { family: "flathead_grey_mullet", species: "flathead_grey_mullet", small: 3, gold: 10 },
  bonghwa: { family: "masu_salmon", species: "masu_salmon", small: 2.4, gold: 7 },
  jungle: { family: "arowana", species: "silver_arowana", small: 3.6, gold: 12 },
  hwacheon: { family: "masu_salmon", species: "masu_salmon", small: 2.6, gold: 8 },
  harbor: { family: "flathead_grey_mullet", species: "flathead_grey_mullet", small: 5, gold: 17 },
  sanriver: { family: "common_carp", species: "common_carp", small: 3.6, gold: 12 },
  reef: { family: "japanese_flyingfish", species: "japanese_flyingfish", small: 6, gold: 20 },
  ocean: { family: "japanese_flyingfish", species: "japanese_flyingfish", small: 14, gold: 40 },
  palace: { family: "japanese_flyingfish", species: "japanese_flyingfish", small: 18, gold: 46 },
  sejong: { family: "icefish", species: "icefish", small: 8, gold: 28 },
  starsea: { family: "japanese_flyingfish", species: "japanese_flyingfish", small: 13, gold: 38 },
  abyss: { family: "japanese_flyingfish", species: "japanese_flyingfish", small: 15, gold: 42 },
  galapagos: { family: "japanese_flyingfish", species: "japanese_flyingfish", small: 7.5, gold: 25 },
  falsebay: { family: "flathead_grey_mullet", species: "flathead_grey_mullet", small: 7.5, gold: 25 },
};
const ANY = LEAPERS.reef;

/** 던지는 것 — 옛 앱끼리는 문어만(start 의 kinds) */
export type Kind = "ink" | "crab" | "eel" | "puff";
export const KINDS: readonly Kind[] = ["ink", "crab", "eel", "puff"];
/** 떼지 않아도 이만큼 뒤엔 저절로 떨어진다(초) — 가시복은 이때 터진다 */
export const HOLD_S: Readonly<Record<Kind, number>> = { ink: INK_S, crab: 5.5, eel: 7, puff: 3.8 };
/** 가시복이 터져 줄이 풀리는 시간(초) · 떨어져 나가는 모습을 그리는 시간 · 장어가 풀리기까지 거꾸로 도는 바퀴 · 가시복을 누르는 횟수 */
export const BURST_S = 0.9, LEAVE_S = 1, EEL_TURNS = 3, PUFF_POKES = 3;
/** 게가 물고 있을 때 감기는 몫 · 헛돌 때 빠르기(초록 띠 아랫선의 몫) · 장어가 풀린 뒤 거꾸로 돌려도 감아 주는 시간 */
const CRAB_K = 0.62, SLIP_K = 0.6, EEL_AFTER_S = 3;
/** 이 대결에서 던질 것이 나오는 차례 — 네 가지가 한 번씩. 신청한 쪽은 0번째, 받은 쪽은 2번째부터라 첫 던지기부터 서로 다르다 */
export function orderOf(id: string): readonly Kind[] {
  const rnd = seeded(`atk:${id}`), out = [...KINDS]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out;
}

/** 뛰는 한 마리 — j 번호(떼 × 3 + 순서) · at 물에서 나오는 때(T) · dir 1 이면 바깥 → 나눔선 쪽 · low/top 낮은 · 가장 높은 자리(반쪽 화면 높이의 몫, 아래가 0) */
export type Leaper = { j: number; shoal: number; at: number; dir: 1 | -1; low: number; top: number; gold: boolean; cm: number; family: string; /** 금빛만 — 다 큰 것 */ species?: string };

function seeded(text: string) {
  let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let x = Math.imul(h ^ (h >>> 15), 1 | h); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const r1 = (v: number) => Math.round(v * 10) / 10;
/** 이 대결에서 뛰는 물고기 아홉 마리 — 같은 id · 낚시터면 늘 같다 */
export function leapersOf(id: string, spot: string): readonly Leaper[] {
  const rnd = seeded(`leap:${id}`), kind = LEAPERS[spot] ?? ANY, out: Leaper[] = [];
  SHOALS.forEach(([a, b], shoal) => {
    const start = a + (b - a) * rnd(); let dir: 1 | -1 = rnd() < 0.5 ? 1 : -1;
    for (let k = 0; k < SHOAL_N; k++) {
      const gold = shoal === SHOALS.length - 1 && k === SHOAL_N - 1, high = rnd(), size = rnd();
      out.push({ j: shoal * SHOAL_N + k, shoal, at: Math.round((start + k * LEAP_GAP_S) * 1000) / 1000, dir, low: 0.37, top: gold ? 0.7 : 0.56 + high * 0.12, gold, cm: r1(gold ? kind.gold * (0.92 + size * 0.16) : kind.small * (0.8 + size * 0.4)), family: kind.family, ...(gold ? { species: kind.species } : {}) });
      dir = dir === 1 ? -1 : 1;
    }
  });
  return out;
}
/** 지금 어디 있나 — 반쪽 화면의 몫. x 는 바깥 끝 0 · 나눔선 1(왼쪽 반이면 그대로, 오른쪽 반이면 뒤집는다), v 는 아래 0 · 위 1. 물속이면 null. slope 는 오르는 기울기(x 하나에 v 얼마) */
export function leapAt(l: Leaper, T: number): { x: number; v: number; slope: number; f: number } | null {
  const f = (T - l.at) / LEAP_S; if (!(f >= 0 && f <= 1)) return null;
  const run = 1.3 * l.dir, x = (l.dir === 1 ? -0.15 : 1.15) + run * f;
  return { x, v: l.low + (l.top - l.low) * 4 * f * (1 - f), slope: ((l.top - l.low) * 4 * (1 - 2 * f)) / run, f };
}
/** 누른 자리(px, 내 반쪽의 왼쪽 위 기준 — w · h 는 반쪽 크기)에 걸린 물고기 — 넉넉히(반쪽 폭의 3분의 1, 56 ~ 84px). 누르는 동안 지나간 몫(0.09초)도 본다 */
export function nearLeap(list: readonly Leaper[], done: ReadonlyMap<number, number>, T: number, px: number, py: number, w: number, h: number): Leaper | null {
  const R = Math.max(56, Math.min(84, w * 0.33)); let best: Leaper | null = null, bd = R;
  for (const l of list) {
    if (done.has(l.j)) continue;
    for (const lag of [0, 0.09]) { const p = leapAt(l, T - lag); if (!p) continue; const d = Math.hypot(px - p.x * w, py - (1 - p.v) * h); if (d < bd) { bd = d; best = l; } }
  }
  return best;
}
/** 물고기 떼의 때 — soon: 곧 온다(알림) · on: 뛰는 중. last 는 금빛이 끼는 마지막 떼 */
export function shoalAt(list: readonly Leaper[], T: number): { k: "soon" | "on"; shoal: number; last: boolean; left: number } | null {
  for (let s = 0; s < SHOALS.length; s++) {
    const first = list[s * SHOAL_N], end = list[s * SHOAL_N + SHOAL_N - 1]; if (!first || !end) continue;
    const last = s === SHOALS.length - 1;
    if (T >= first.at - WARN_S && T < first.at) return { k: "soon", shoal: s, last, left: first.at - T };
    if (T >= first.at && T <= end.at + LEAP_S) return { k: "on", shoal: s, last, left: end.at + LEAP_S - T };
  }
  return null;
}

/** 던진 문어 하나 — at 던진 때(T) · block 막은 때 · wipe 먹물을 다 닦은 때(T, 아직이면 null) · dud 늦게 닿아 빗나갔다 */
export type Toss = { n: number; at: number; block: number | null; wipe: number | null; dud?: boolean; /** 무엇을 던졌나 — 없으면 문어 */ kind?: Kind;
  /** 튕겨 쳐내는 판에서만 — 어느 쪽으로 휘나 · 받지 못하고 물로 쳐냈다 · 헛쳤다(그 때와 튕긴 쪽) */ guard?: Guard; away?: boolean; miss?: { at: number; dir: Dir } };
/** 지금 붙어 있는 것 — 방금 던져 온 것이 닿기 전까지는 앞의 것이 그대로 붙어 있다(닿는 때 T 에 갈린다 — 두 폰이 같게) */
export function stuckOf(cur: Toss | null, prev: Toss | null, T: number): Toss | null { const hit = (o: Toss | null) => (o && o.block === null && !o.dud && T >= o.at + TOSS_S ? o : null); return hit(cur) ?? hit(prev); }
/** 붙은 것의 지금 — t 닿은 뒤 초 · off 떨어지기 시작한 뒤 초(아직이면 null) · wiped 손으로 뗐나(아니면 저절로 — 가시복은 터진 것). 다 떨어졌으면 null */
export type Cling = { kind: Kind; t: number; off: number | null; wiped: boolean };
export function clingAt(o: Toss | null, T: number): Cling | null {
  if (!o || o.block !== null || o.dud) return null; const kind = o.kind ?? "ink", t = T - o.at - TOSS_S; if (t < 0) return null;
  const wiped = o.wipe !== null && o.wipe - o.at - TOSS_S < HOLD_S[kind], end = wiped ? (o.wipe as number) - o.at - TOSS_S : HOLD_S[kind], off = t >= end ? t - end : null;
  return off !== null && off >= Math.max(LEAVE_S, kind === "eel" ? EEL_AFTER_S : 0) ? null : { kind, t, off, wiped };
}
/** 문어가 지금 어디 있나 — 두 반쪽을 이은 한 길이다(던진 쪽 0 ~ 나눔선 1 ~ 받는 쪽 2). half 는 어느 반쪽에서 보나: 던진 사람 쪽(from) · 받는 사람 쪽(to).
 *  x · v 는 그 반쪽의 몫(leapAt 과 같다 — 나눔선이 1), d 는 화면에서의 거리(m). 그 반쪽에서 안 보이면 null — 나눔선을 지날 땐 두 반쪽에 반씩 걸친다 */
export function tossAt(age: number, half: "from" | "to", guard?: Guard): { x: number; v: number; d: number; f: number } | null {
  const f = age / TOSS_S; if (!(f >= 0 && f <= 1)) return null;
  const before = f < TOSS_CROSS, k = before ? f / TOSS_CROSS : (f - TOSS_CROSS) / (1 - TOSS_CROSS), g = before ? 0.52 + 0.48 * k : 1 + 0.5 * k, x = half === "from" ? g : 2 - g; if (x > 1.42) return null; const [bx, bv] = guard && !before && half === "to" ? bendAt(guard, age, TOSS_S) : [0, 0]; // 휘는 것은 받는 쪽 반쪽에 들어와서다
  return { x: x + bx, v: bv + (before ? 0.54 + 0.17 * Math.sin((k * Math.PI) / 2) : 0.71 - 0.13 * k * k), d: before ? 3.3 - 0.4 * k : 2.9 - 2.1 * k * k * (3 - 2 * k), f };
}
/** 사람이 지금 하는 몸짓 — toss 던지기 · scoop 뜰채로 건지기(막기도) · hit 먹물 맞기 · crab 게를 털기 · eel 장어에 끌리기 · puff 부푸는 가시복에서 몸 빼기 · burst 터져서 휘청 · bat 뜰채로 쳐내기(dir 쪽으로, 헛쳐도 같다). t 는 시작한 뒤 초 */
export type Antic = { k: "toss" | "scoop" | "hit" | "crab" | "eel" | "puff" | "burst" | "bat"; t: number; dir?: Dir };
export const ANTIC_S: Readonly<Record<Antic["k"], number>> = { toss: 0.75, scoop: 0.9, hit: 1.6, crab: HOLD_S.crab, eel: HOLD_S.eel, puff: HOLD_S.puff, burst: 1.1, bat: 0.7 };
/** threw 그 사람이 던진 문어 · came 그 사람에게 온 문어 · got 그 사람이 건진 물고기와 때. 겹치면 가장 나중에 시작한 것. flip 은 오른쪽 반쪽에 선 사람(상대) — 날아오는 길이 좌우로 뒤집혀 보이니 쳐내는 쪽도 뒤집는다 */
export function anticOf(T: number, threw: Toss | null, came: Toss | null, got: ReadonlyMap<number, number>, came0: Toss | null = null, flip = false): Antic | null {
  const see = (d: Dir | undefined) => (d && flip && (d === "left" || d === "right") ? BACK[d] : d);
  const all: Antic[] = [...got.values()].map((at) => ({ k: "scoop", t: T - at }));
  if (threw) all.push({ k: "toss", t: T - threw.at });
  if (came && came.block !== null && !came.dud) all.push(came.away ? { k: "bat", t: T - came.block, dir: see(came.guard?.way.at(-1)) } : { k: "scoop", t: T - came.block });
  if (came?.miss) all.push({ k: "bat", t: T - came.miss.at, dir: see(came.miss.dir) });
  const on = clingAt(stuckOf(came, came0, T), T); if (on) { if (on.off === null || on.kind === "ink") all.push({ k: on.kind === "ink" ? "hit" : on.kind, t: on.t }); else if (on.kind === "puff" && !on.wiped) all.push({ k: "burst", t: on.off }); }
  return all.filter((a) => a.t >= 0 && a.t < ANTIC_S[a.k]).sort((a, b) => a.t - b.t)[0] ?? null;
}
/** 먹물이 묻어 있나 — 0 이면 없음, 1 이면 가득. 마지막 1.6초는 저절로 옅어진다 */
export function inkLeft(o: Toss | null, T: number): number {
  if (!o || o.block !== null || o.dud || (o.kind ?? "ink") !== "ink") return 0; const k = T - o.at - TOSS_S; if (k < 0 || k >= INK_S) return 0;
  if (o.wipe !== null && T >= o.wipe) return Math.max(0, 1 - (T - o.wipe) / 0.3);
  return Math.min(1, (INK_S - k) / 1.6);
}

/** 말에 싣는 쪽 번호 */
const DIRS: readonly Dir[] = ["left", "up", "right", "down"];
export type PlayMsg =
  /** 던졌다 — n 번호 · e 던진 때(겨루기 시작 뒤 ms) · x 문어가 아니면 무엇(상대도 아는 앱일 때만 싣는다) */
  | { k: "i"; n: number; e: number; x?: Kind }
  /** 던져 온 n 을 막았다. w: 1 — 막은 게 아니라 다 떼어 냈다 · e 뗀 때(x 를 아는 앱끼리만 — 가시복이 터졌나 아닌가가 두 화면에서 같게).
   *  튕겨 쳐내는 판이면 e 는 막은 때이고, g: 1 받지 못하고 쳐냈다 · 2 헛쳤다(d 튕긴 쪽) */
  | { k: "b"; n: number; w?: 1; e?: number; g?: 1 | 2; d?: number };
/** 지금 릴 판 — 깊이(1 시작 · 0 다 끌어올림 · 1.25 놓침) · 초록 띠 아랫선(초당 바퀴) · busy 파고들거나 그 예고 중 · dive 그 가운데 진짜 파고드는 중 · 나아가지 못한 지(초) */
export type ReelNow = { depth: number; lo: number; busy: boolean; dive?: boolean; stall: number };

/** 한 기기가 보는 놀이 한 판 — 대결 하나마다 begin 으로 새로. 보낼 말은 say 로 */
export class Play {
  /** 이 판에 놀이가 켜졌나 — 두 앱이 다 알고 둘 다 켜 두었을 때만(seaduel 이 정한다) */
  on = false;
  list: readonly Leaper[] = [];
  /** 건진 물고기 번호 → 건진 때(T) — 나 · 상대 */
  mine = new Map<number, number>(); theirs = new Map<number, number>();
  /** 가진 것(앞에서부터 던진다) · 내가 던진 것 · 나에게 온 것(마지막 하나씩) */
  bag: Kind[] = ["ink"]; out: Toss | null = null; inn: Toss | null = null;
  /** 바로 앞에 던진 것 · 온 것 — 새것이 닿을 때까지는 아직 붙어 있다(stuckOf) */
  out0: Toss | null = null; inn0: Toss | null = null;
  /** 이 판에 네 가지를 다 쓰나(두 앱이 다 알 때만) — 아니면 문어만 */
  kinds = false; /** 튕겨 쳐내는 판인가(두 앱이 다 알 때만) — 아니면 때맞춰 한 번 누르기 */ flicks = false; private id = ""; private side: 0 | 1 = 0; /** 지금 오는 것에 쓴 손 — 게의 몇 번째 · 기회를 썼나 */ private hand = { n: 0, step: 0, spent: false };
  private order: readonly Kind[] = KINDS; private drawn = 0;
  /** 릴을 도는 쪽(1 시계 방향 · -1 반대 · 0 손을 뗐거나 자판) · 마지막으로 돌던 쪽 · 장어가 막은 쪽과 거꾸로 푼 바퀴(장어마다) · 고른 초당 바퀴 */
  private sense = 0; private wound: 1 | -1 = 1; private eel = { n: 0, bad: 1 as 1 | -1, turns: 0 }; private rps = 0;
  /** 마지막으로 뜰채를 헛휘두른 때(T) */
  whiffAt = -9;
  private sent = 0; private again: { at: number; m: PlayMsg }[] = []; private say: (m: PlayMsg) => void;
  constructor(say: (m: PlayMsg) => void) { this.say = say; }

  /** 새 대결 — 아직 꺼져 있다 */
  reset() { this.on = false; this.list = []; this.mine = new Map(); this.theirs = new Map(); this.bag = ["ink"]; this.out = null; this.inn = null; this.out0 = null; this.inn0 = null; this.kinds = false; this.flicks = false; this.hand = { n: 0, step: 0, spent: false }; this.drawn = 0; this.sense = 0; this.wound = 1; this.eel = { n: 0, bad: 1, turns: 0 }; this.rps = 0; this.whiffAt = -9; this.sent = 0; this.again = []; }
  /** 켠다 — 두 앱이 다 안다고 했을 때 한 번. spot 은 시작 신호를 내는 쪽의 낚시터(두 폰이 같은 물고기를 보게) */
  start(id: string, spot: string, side: 0 | 1 = 0, kinds = false, flicks = false) { if (this.on) return; this.on = true; this.flicks = flicks; this.id = id; this.side = side; this.list = leapersOf(id, spot); this.kinds = kinds; this.order = orderOf(id); this.drawn = side * 2; this.bag = []; for (let i = 0; i < OCTO_START; i++) this.gain(); }
  get octo(): number { return this.bag.length; }
  /** 나 · 상대에게 지금 붙어 있는 것 */
  onMe(T: number): Toss | null { return stuckOf(this.inn, this.inn0, T); }
  onThem(T: number): Toss | null { return stuckOf(this.out, this.out0, T); }
  /** 뛰는 물고기를 건진다 — 떠 있는 동안 한 번만. 건졌으면 그 물고기 */
  net(j: number, T: number): Leaper | null {
    const l = this.list[j]; if (!this.on || !l || this.mine.has(j) || !(T >= l.at && T <= l.at + LEAP_S + 0.12)) return null;
    this.mine.set(j, T); return l;
  }
  /** 하나 는다 — 막아서 받은 것이면 그것 그대로, 아니면 이 대결의 차례대로 */
  gain(kind?: Kind) { if (this.bag.length >= OCTO_MAX) return; this.bag.push(!this.kinds ? "ink" : kind ?? this.order[this.drawn++ % this.order.length]); }
  canToss(T: number) { return this.on && this.octo > 0 && T >= TOSS_AFTER_S && T <= ROUND_S - TOSS_BEFORE_END_S && (!this.out || T - this.out.at >= TOSS_S + TOSS_REST_S); }
  toss(T: number): boolean {
    if (!this.canToss(T)) return false;
    const kind = this.bag.shift() ?? "ink", m: PlayMsg = { k: "i", n: ++this.sent, e: Math.round(T * 1000), ...(kind === "ink" ? {} : { x: kind }) }; this.out0 = this.out; this.out = { n: m.n, at: m.e / 1000, block: null, wipe: null, ...(kind === "ink" ? {} : { kind }), ...this.path(this.side, m.n, kind) };
    this.repeat(m, T, TOSS_AGAIN_S); return true;
  }
  /** 나에게 오는 문어를 지금 막을 수 있나 — early 는 아직 멀다(누르면 헛손질) */
  threat(T: number): "none" | "early" | "now" | "late" {
    const o = this.inn; if (!this.on || !o || o.block !== null || o.dud) return "none"; const a = T - o.at;
    if (o.guard) return a < 0 || a >= TOSS_S ? "none" : this.swung(o) || a > o.guard.to ? "late" : a < o.guard.show ? "early" : "now";
    return a < 0 || a >= TOSS_S ? "none" : a < BLOCK_FROM_S ? "early" : a <= BLOCK_TO_S ? "now" : "late";
  }
  /** 막기 — 때가 맞으면 문어를 받아 내 것이 된다. 이르거나 늦으면 헛손질(잠깐 다시 못 누른다) */
  block(T: number): "ok" | "miss" | "wait" {
    const t = this.threat(T); if (t === "none" || this.inn?.guard || T - this.whiffAt < WHIFF_S) return "wait"; // 튕기는 판에서는 누르기로 안 막힌다
    if (t !== "now" || !this.inn) { this.whiffAt = T; return "miss"; }
    this.inn.block = T; this.gain(this.inn.kind ?? "ink"); this.repeat({ k: "b", n: this.inn.n }, T, BLOCK_AGAIN_S); return "ok";
  }
  private path(thrower: 0 | 1, n: number, kind: Kind): { guard?: Guard } { return this.flicks ? { guard: guardOf(seeded(`guard:${this.id}:${thrower}:${n}`), kind) } : {}; }
  private swung(o: Toss): boolean { return this.hand.n === o.n && this.hand.spent; }
  /** 게의 몇 번째를 튕길 차례인가 */
  stepOf(o: Toss | null): number { return o && this.hand.n === o.n ? this.hand.step : 0; }
  /** 튕겨 쳐내기 — 기회는 던져 온 것마다 한 번이다. caught 는 받아서 내 것 · away 는 물로 쳐냈다 */
  flick(dir: Dir, T: number): Swat {
    const o = this.inn; if (!this.on || !o?.guard || o.block !== null || o.dud || T < o.at || T >= o.at + TOSS_S || this.swung(o)) return "wait"; if (this.hand.n !== o.n) this.hand = { n: o.n, step: 0, spent: false };
    const r = judge(o.guard, this.hand.step, dir, T - o.at); if (r === "wait") return r; if (r === "next") { this.hand.step++; return r; }
    this.hand.spent = true; if (r === "caught" || r === "away") { o.block = T; if (r === "away") o.away = true; else this.gain(o.kind ?? "ink"); } else o.miss = { at: T, dir }; this.repeat(this.answer(o), T, BLOCK_AGAIN_S); return r;
  }
  /** 던져 온 것이 어떻게 됐는지 — 튕기는 판이면 그 때(e)까지 실어 두 화면이 같은 순간을 그린다 */
  private answer(o: Toss): PlayMsg { const e = o.block ?? o.miss?.at; return { k: "b", n: o.n, ...(o.guard && !o.dud && e !== undefined ? { e: Math.round(e * 1000), ...(o.miss ? { g: 2 as const, d: DIRS.indexOf(o.miss.dir) } : o.away ? { g: 1 as const } : {}) } : {}) }; }
  /** 먹물을 다 닦았다 — 상대 화면에서도 걷힌다 */
  wiped(T: number): boolean { const o = this.onMe(T), c = clingAt(o, T); if (!o || !c || c.off !== null) return false; o.wipe = T; this.repeat({ k: "b", n: o.n, w: 1, ...(this.kinds ? { e: Math.round(T * 1000) } : {}) }, T, BLOCK_AGAIN_S); return true; }
  /** 릴 손가락이 도는 쪽 — 화면이 알려 준다(장어는 도는 쪽을 본다). 손을 떼면 0 */
  feel(sense: -1 | 0 | 1) { this.sense = sense; if (sense !== 0 && !(this.eel.n > 0 && this.eel.n === this.onEel)) this.wound = sense; }
  private onEel = 0;
  /** 장어가 붙었을 때 — 감기는 쪽(1 시계 방향 · -1 반대)과 풀린 몫(0 ~ 1). 없으면 null */
  eelNow(T: number): { good: 1 | -1; k: number } | null { const o = this.onMe(T), c = clingAt(o, T); if (!o || c?.kind !== "eel" || c.off !== null) return null; this.wrap(o); return { good: this.eel.bad === 1 ? -1 : 1, k: Math.min(1, this.eel.turns / EEL_TURNS) }; }
  private wrap(o: Toss) { this.onEel = o.n; if (this.eel.n !== o.n) this.eel = { n: o.n, bad: this.wound, turns: 0 }; }
  /** 붙은 것이 릴을 방해한다 — 이번 칸(dt 초)에 감은 · 푼 각도를 바꿔 돌려준다. **진도만 막는다**: 파고드는 동안(busy)은 그대로 두고, 손이 멈춰 있으면 지어내지 않고, 놓치기 쉬운 데(깊이 1 위 · 오래 못 나아감)에서는 내려가지 않게 한다 */
  turn(T: number, dt: number, spin: number, back: number, w: ReelNow | null): [number, number] {
    const all = spin + back; if (dt > 0) this.rps += (all / (Math.PI * 2) / dt - this.rps) * Math.min(1, dt / 0.25);
    const o = this.onMe(T), c = clingAt(o, T); if (!o || !c || c.kind !== "eel") this.onEel = 0;
    if (!o || !c || !w) return [spin, back];
    if (w.busy) {
      if (c.kind === "ink") return [spin, back]; // 먹물은 눈금만 가린다 — 감기는 건드리지 않는다
      // 방해는 시간만 빼앗는다 — 싸움이 길어진 만큼 줄이 더 끊기지 않게, 붙어 있는 동안(복어는 터진 동안) 파고들면 감은 것을 멈춘 것으로 친다
      const held = c.kind === "puff" ? c.off !== null && !c.wiped && c.off < BURST_S : c.off === null;
      if (c.kind === "eel") {
        // 장어를 풀려고 거꾸로 돌리던 손은 줄을 푸는 손이 아니다 — 시킨 대로 한 사람이 깊이를 더 내주지 않게. 바퀴는 센다
        this.wrap(o); if (this.sense !== 0 && this.sense === -this.eel.bad) { if (c.off === null) { this.eel.turns += all / (Math.PI * 2); if (this.eel.turns >= EEL_TURNS) this.wiped(T); } return w.dive ? [0, 0] : [all, 0]; }
      }
      return w.dive && held ? [0, back] : [spin, back];
    }
    const edge = w.depth > 1, tired = w.stall > 8, rps = Math.max(this.rps, 0.01), slip = (v: number) => v * Math.min(1, (w.lo * (edge ? 0.98 : SLIP_K)) / rps);
    if (c.kind === "crab" && c.off === null) return tired ? [spin, back] : [Math.max(spin * CRAB_K, edge ? slip(spin) : 0), back];
    if (c.kind === "puff" && c.off !== null && !c.wiped && c.off < BURST_S) return edge || tired ? [spin, back] : [0, Math.PI * 2 * 3 * dt];
    if (c.kind !== "eel") return [spin, back];
    this.wrap(o); const good = this.sense === -this.eel.bad;
    // 풀린 뒤에도 거꾸로 돌리던 손은 잠깐 감는 것으로 친다 — 안 그러면 풀리는 순간 줄이 도로 풀려 나간다
    if (c.off !== null) return good ? [all, 0] : [spin, back];
    if (tired) return [all, 0];
    if (this.sense === this.eel.bad) return [slip(all), 0];
    // 거꾸로 돌리면 그대로 감긴다. 자판은 한쪽으로만 감으니 절반씩 푼다
    this.eel.turns += (all / (Math.PI * 2)) * (good ? 1 : 0.5); if (this.eel.turns >= EEL_TURNS) this.wiped(T);
    return good ? [all, 0] : [slip(spin), back];
  }
  /** 시계 — 몇 번 더 보낼 소식 */
  tick(T: number) { const due = this.again.filter((x) => T >= x.at); if (!due.length) return; this.again = this.again.filter((x) => T < x.at); for (const x of due) this.say(x.m); }
  private repeat(m: PlayMsg, T: number, at: readonly number[]) { this.say(m); for (const s of at) this.again.push({ at: T + s, m }); }

  hear(m: PlayMsg, T: number) {
    if (!this.on) return;
    if (m.k === "b") { const o = this.out?.n === m.n ? this.out : this.out0; if (!o || o.n !== m.n) return; if (m.w === 1) { if (o.wipe === null) { const e = (m.e ?? -1) / 1000; o.wipe = this.kinds && e >= o.at + TOSS_S && e <= T + 0.5 ? e : T; } } else if (o.block === null) { const e = (m.e ?? -1) / 1000, at = o.guard && e >= o.at && e < o.at + TOSS_S && e <= T + 0.5 ? e : T; if (m.g === 2) { if (o.guard && !o.miss) o.miss = { at, dir: DIRS[m.d ?? 0] ?? "up" }; return; } o.block = at; if (m.g === 1 && o.guard) o.away = true; } return; }
    const at = m.e / 1000, was = this.inn;
    if (was && m.n <= was.n) { /* 같은 소식을 또 받았다 — 이미 막았으면(또는 빗나갔으면) 그 답이 버려졌을 수 있으니 다시 */ if (m.n === was.n && (was.block !== null || was.dud || was.miss)) this.say(this.answer(was)); return; }
    // 말이 안 되는 때 · 너무 잦은 던지기는 버린다(공개 채널이라 흉내 낼 수 있다)
    if (at > T + 1.5 || at < TOSS_AFTER_S - 1 || T - at > TOSS_S + 3 || (was && at - was.at < TOSS_S)) return;
    const kind = this.kinds ? m.x ?? "ink" : "ink", o: Toss = { n: m.n, at, block: null, wipe: null, ...(kind === "ink" ? {} : { kind }), ...this.path(this.side === 0 ? 1 : 0, m.n, kind) }; if (o.guard ? T - at > o.guard.show + LATE_S : at + BLOCK_TO_S - T < TOSS_FAIR_S) { o.dud = true; this.say({ k: "b", n: m.n }); }
    this.inn0 = was; this.inn = o;
  }
}
/** 받은 말의 모양 보기 — seaduel.readDuel 이 부른다 */
export function readPlay(o: Record<string, unknown>): PlayMsg | null {
  const n = o.n; if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 99) return null;
  const e = typeof o.e === "number" && Number.isFinite(o.e) && o.e >= 0 && o.e <= ROUND_S * 1000 ? o.e : null;
  if (o.k === "b") return o.w === 1 ? { k: "b", n, w: 1, ...(e === null ? {} : { e }) } : { k: "b", n, ...(e === null ? {} : { e }), ...(o.g === 1 ? { g: 1 as const } : o.g === 2 ? { g: 2 as const, d: typeof o.d === "number" && DIRS[o.d] ? o.d : 0 } : {}) };
  if (o.k === "i") return e === null ? null : { k: "i", n, e, ...(KINDS.includes(o.x as Kind) && o.x !== "ink" ? { x: o.x as Kind } : {}) }; // 모르는 x 는 문어로
  return null;
}

/** 배가 놓인 자리 · 뱃머리 방향 · 길이 · 폭 */
export type Hull = { x: number; z: number; h: number; len: number; beam: number };
/** 물보라 자리 — (x, z)에서 (dx, dz) 쪽으로 가며 갑판을 벗어난 첫 물까지의 거리(m). far 안에 물이 없으면 null(큰 배 — 물이 안 보인다) */
export function offDeck(x: number, z: number, dx: number, dz: number, b: Hull | null, far = 1.6): number | null {
  if (!b) return 0; const c = Math.cos(b.h), s = Math.sin(b.h), w = Math.hypot(dx, dz) || 1, L = b.len / 2 + 0.15, B = b.beam / 2 + 0.15;
  for (let k = 0; k <= far + 1e-9; k += 0.1) { const ax = x + (dx / w) * k - b.x, az = z + (dz / w) * k - b.z; if (Math.abs(ax * c + az * s) >= L || Math.abs(az * c - ax * s) >= B) return k; }
  return null;
}

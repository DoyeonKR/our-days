/* 대결 놀이 둘(2026-12-29) [사용자: "대결할때 뭔가 더 컨텐츠가 있었으면 좋겠어 지금은 그냥 돌리기 원툴이잖아"] — 릴 말고 할 일. 여기는 규칙(순수)만.
 *  ① 뛰는 물고기 — 90초에 세 번, 세 마리씩 배 앞을 뛰어넘는다. 내 반쪽의 물고기를 누르면 뜰채로 건져 그만큼 점수(cm)에 더한다.
 *     언제 · 어디로 · 얼마나 큰지는 대결 id 와 낚시터에서만 나온다 — 두 폰이 아무 말도 안 주고받고 같은 물고기를 같은 때에 본다. 두 사람이 같은 기회를 갖는다(먼저 누르기 싸움이 아니다 — 지연이 짧은 쪽이 이기지 않게).
 *  ② 문어 던지기 — 상대에게 문어를 던진다. 상대가 뜰채로 때맞춰 받으면 막히고(그 문어는 받은 사람 것), 못 받으면 상대 반쪽에 먹물이 묻는다. 점수는 안 바뀐다.
 *     맞았나 막았나는 **받는 사람의 폰이** 정한다. 던진 때를 대결 시계(겨루기가 시작된 뒤 흐른 초)로 실어 보내 두 화면의 문어가 같은 자리에 있다.
 *  시간은 모두 대결 시계 T(초) — seaduel 의 from 기준이라 두 폰이 같다. 옛 앱은 이 말들을 모르고 버린다(readDuel 이 null). 켜고 끄기는 seaduel 의 plus */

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
};
const ANY = LEAPERS.reef;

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
export type Toss = { n: number; at: number; block: number | null; wipe: number | null; dud?: boolean };
/** 문어가 지금 어디 있나 — 두 반쪽을 이은 한 길이다(던진 쪽 0 ~ 나눔선 1 ~ 받는 쪽 2). half 는 어느 반쪽에서 보나: 던진 사람 쪽(from) · 받는 사람 쪽(to).
 *  x · v 는 그 반쪽의 몫(leapAt 과 같다 — 나눔선이 1), d 는 화면에서의 거리(m). 그 반쪽에서 안 보이면 null — 나눔선을 지날 땐 두 반쪽에 반씩 걸친다 */
export function tossAt(age: number, half: "from" | "to"): { x: number; v: number; d: number; f: number } | null {
  const f = age / TOSS_S; if (!(f >= 0 && f <= 1)) return null;
  const before = f < TOSS_CROSS, k = before ? f / TOSS_CROSS : (f - TOSS_CROSS) / (1 - TOSS_CROSS), g = before ? 0.52 + 0.48 * k : 1 + 0.5 * k, x = half === "from" ? g : 2 - g; if (x > 1.42) return null;
  return { x, v: before ? 0.54 + 0.17 * Math.sin((k * Math.PI) / 2) : 0.71 - 0.13 * k * k, d: before ? 3.3 - 0.4 * k : 2.9 - 2.1 * k * k * (3 - 2 * k), f };
}
/** 사람이 지금 하는 몸짓 — toss 문어 던지기 · scoop 뜰채로 건지기(막기도) · hit 먹물 맞기. t 는 시작한 뒤 초 */
export type Antic = { k: "toss" | "scoop" | "hit"; t: number };
export const ANTIC_S: Readonly<Record<Antic["k"], number>> = { toss: 0.75, scoop: 0.9, hit: 1.6 };
/** threw 그 사람이 던진 문어 · came 그 사람에게 온 문어 · got 그 사람이 건진 물고기와 때. 겹치면 가장 나중에 시작한 것 */
export function anticOf(T: number, threw: Toss | null, came: Toss | null, got: ReadonlyMap<number, number>): Antic | null {
  const all: Antic[] = [...got.values()].map((at) => ({ k: "scoop", t: T - at }));
  if (threw) all.push({ k: "toss", t: T - threw.at });
  if (came && !came.dud) all.push(came.block !== null ? { k: "scoop", t: T - came.block } : { k: "hit", t: T - came.at - TOSS_S });
  return all.filter((a) => a.t >= 0 && a.t < ANTIC_S[a.k]).sort((a, b) => a.t - b.t)[0] ?? null;
}
/** 먹물이 묻어 있나 — 0 이면 없음, 1 이면 가득. 마지막 1.6초는 저절로 옅어진다 */
export function inkLeft(o: Toss | null, T: number): number {
  if (!o || o.block !== null || o.dud) return 0; const k = T - o.at - TOSS_S; if (k < 0 || k >= INK_S) return 0;
  if (o.wipe !== null && T >= o.wipe) return Math.max(0, 1 - (T - o.wipe) / 0.3);
  return Math.min(1, (INK_S - k) / 1.6);
}

export type PlayMsg =
  /** 문어를 던졌다 — n 번호 · e 던진 때(겨루기 시작 뒤 ms) */
  | { k: "i"; n: number; e: number }
  /** 던져 온 문어 n 을 막았다. w: 1 — 막은 게 아니라 먹물을 다 닦았다 */
  | { k: "b"; n: number; w?: 1 };

/** 한 기기가 보는 놀이 한 판 — 대결 하나마다 begin 으로 새로. 보낼 말은 say 로 */
export class Play {
  /** 이 판에 놀이가 켜졌나 — 두 앱이 다 알고 둘 다 켜 두었을 때만(seaduel 이 정한다) */
  on = false;
  list: readonly Leaper[] = [];
  /** 건진 물고기 번호 → 건진 때(T) — 나 · 상대 */
  mine = new Map<number, number>(); theirs = new Map<number, number>();
  /** 가진 문어 · 내가 던진 것 · 나에게 온 것(마지막 하나씩) */
  octo = OCTO_START; out: Toss | null = null; inn: Toss | null = null;
  /** 마지막으로 뜰채를 헛휘두른 때(T) */
  whiffAt = -9;
  private sent = 0; private again: { at: number; m: PlayMsg }[] = []; private say: (m: PlayMsg) => void;
  constructor(say: (m: PlayMsg) => void) { this.say = say; }

  /** 새 대결 — 아직 꺼져 있다 */
  reset() { this.on = false; this.list = []; this.mine = new Map(); this.theirs = new Map(); this.octo = OCTO_START; this.out = null; this.inn = null; this.whiffAt = -9; this.sent = 0; this.again = []; }
  /** 켠다 — 두 앱이 다 안다고 했을 때 한 번. spot 은 시작 신호를 내는 쪽의 낚시터(두 폰이 같은 물고기를 보게) */
  start(id: string, spot: string) { if (this.on) return; this.on = true; this.list = leapersOf(id, spot); }
  /** 뛰는 물고기를 건진다 — 떠 있는 동안 한 번만. 건졌으면 그 물고기 */
  net(j: number, T: number): Leaper | null {
    const l = this.list[j]; if (!this.on || !l || this.mine.has(j) || !(T >= l.at && T <= l.at + LEAP_S + 0.12)) return null;
    this.mine.set(j, T); return l;
  }
  gain() { this.octo = Math.min(OCTO_MAX, this.octo + 1); }
  canToss(T: number) { return this.on && this.octo > 0 && T >= TOSS_AFTER_S && T <= ROUND_S - TOSS_BEFORE_END_S && (!this.out || T - this.out.at >= TOSS_S + 0.3); }
  toss(T: number): boolean {
    if (!this.canToss(T)) return false;
    this.octo--; const m: PlayMsg = { k: "i", n: ++this.sent, e: Math.round(T * 1000) }; this.out = { n: m.n, at: m.e / 1000, block: null, wipe: null };
    this.repeat(m, T, TOSS_AGAIN_S); return true;
  }
  /** 나에게 오는 문어를 지금 막을 수 있나 — early 는 아직 멀다(누르면 헛손질) */
  threat(T: number): "none" | "early" | "now" | "late" {
    const o = this.inn; if (!this.on || !o || o.block !== null || o.dud) return "none"; const a = T - o.at;
    return a < 0 || a >= TOSS_S ? "none" : a < BLOCK_FROM_S ? "early" : a <= BLOCK_TO_S ? "now" : "late";
  }
  /** 막기 — 때가 맞으면 문어를 받아 내 것이 된다. 이르거나 늦으면 헛손질(잠깐 다시 못 누른다) */
  block(T: number): "ok" | "miss" | "wait" {
    const t = this.threat(T); if (t === "none" || T - this.whiffAt < WHIFF_S) return "wait";
    if (t !== "now" || !this.inn) { this.whiffAt = T; return "miss"; }
    this.inn.block = T; this.gain(); this.repeat({ k: "b", n: this.inn.n }, T, BLOCK_AGAIN_S); return "ok";
  }
  /** 먹물을 다 닦았다 — 상대 화면에서도 걷힌다 */
  wiped(T: number) { const o = this.inn; if (!o || o.wipe !== null || inkLeft(o, T) <= 0) return; o.wipe = T; this.repeat({ k: "b", n: o.n, w: 1 }, T, BLOCK_AGAIN_S); }
  /** 시계 — 몇 번 더 보낼 소식 */
  tick(T: number) { const due = this.again.filter((x) => T >= x.at); if (!due.length) return; this.again = this.again.filter((x) => T < x.at); for (const x of due) this.say(x.m); }
  private repeat(m: PlayMsg, T: number, at: readonly number[]) { this.say(m); for (const s of at) this.again.push({ at: T + s, m }); }

  hear(m: PlayMsg, T: number) {
    if (!this.on) return;
    if (m.k === "b") { const o = this.out; if (!o || o.n !== m.n) return; if (m.w === 1) { if (o.wipe === null) o.wipe = T; } else if (o.block === null) o.block = T; return; }
    const at = m.e / 1000, was = this.inn;
    if (was && m.n <= was.n) { /* 같은 소식을 또 받았다 — 이미 막았으면(또는 빗나갔으면) 그 답이 버려졌을 수 있으니 다시 */ if (m.n === was.n && (was.block !== null || was.dud)) this.say({ k: "b", n: was.n }); return; }
    // 말이 안 되는 때 · 너무 잦은 던지기는 버린다(공개 채널이라 흉내 낼 수 있다)
    if (at > T + 1.5 || at < TOSS_AFTER_S - 1 || T - at > TOSS_S + 3 || (was && at - was.at < TOSS_S)) return;
    const o: Toss = { n: m.n, at, block: null, wipe: null }; if (at + BLOCK_TO_S - T < TOSS_FAIR_S) { o.dud = true; this.say({ k: "b", n: m.n }); }
    this.inn = o;
  }
}
/** 받은 말의 모양 보기 — seaduel.readDuel 이 부른다 */
export function readPlay(o: Record<string, unknown>): PlayMsg | null {
  const n = o.n; if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 99) return null;
  if (o.k === "b") return o.w === 1 ? { k: "b", n, w: 1 } : { k: "b", n };
  if (o.k === "i") return typeof o.e === "number" && Number.isFinite(o.e) && o.e >= 0 && o.e <= ROUND_S * 1000 ? { k: "i", n, e: o.e } : null;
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

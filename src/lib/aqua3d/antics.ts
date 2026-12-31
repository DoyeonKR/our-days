/** 혼자 하는 몸짓(2026-12-24, 수조 v2) [사용자: "모델들의 움직임이 너무 단조로워 이런것도 완벽하게 개편해줫으면 좋겠어"]
 *  예전엔 모든 동물이 제 고리를 같은 박자로 돌기만 했다 — 누르기 전에는(startle) 종다운 몸짓이 하나도 없었다.
 *  이제 종마다 가진 몸짓 몇 가지를 저마다 다른 때에 스스로 한다:
 *   · roll(돌고래 · 물범 · 바다사자 · 수달 · 매너티) — 헤엄치며 몸을 한 바퀴 굴린다
 *   · bank(상어 · 가오리 · 다랑어) — 한쪽으로 몸을 눕히며 옆으로 미끄러진다
 *   · dart(작은 물고기 · 펭귄 · 다랑어) — 꼬리를 세게 쳐 앞으로 튀어 나갔다가 제 자리로 흘러 돌아온다
 *   · glide(상어 · 가오리 · 거북 · 고래) — 꼬리를 멈추고 머리를 조금 숙인 채 미끄러진다
 *   · weave(펭귄 · 물범 · 장어 · 물고기) — 좌우로 갈지자를 그린다
 *   · rise(돌고래 · 흰고래 · 거북 · 개복치) — 머리를 들고 떠올랐다(또는 숙이고 내려갔다) 돌아온다
 *   · shimmy(작은 물고기 · 펭귄) — 몸을 파르르 턴다
 *  언제 · 무엇을 하는지는 (id, 물고기 시계)만의 함수다(Math.random 없음) — 프레임 간격과 상관없이 같고, 수조를 열 때마다 시계가 다른 시각에서 시작해 순서가 달라진다. 길(habitCourse)은 그대로이고,
 *  화면이 길 위의 자리에 이 몸짓만큼을 얹는다(startle 과 같은 층). 순수 · three 없음. */
import { habitKey, habitOf } from "./habits.ts";

export type AnticKind = "roll" | "bank" | "dart" | "glide" | "weave" | "rise" | "shimmy";
export type Antic = {
  kind: AnticKind;
  /** 진행(0 ~ 1) */ u: number;
  /** 걸리는 시간(초) */ dur: number;
  /** 어느 쪽으로(±1) */ side: number;
  /** 세기(0.75 ~ 1.15) — 같은 몸짓도 할 때마다 조금 다르다 */ gain: number;
};
export type AnticPose = {
  /** 몸 축 둘레로 구른 각(rad) */ roll: number;
  /** 머리를 든 각(rad, + 위) */ pitch: number;
  /** 길 위의 자리에서 앞 · 옆 · 위로 벗어난 거리(몸길이 배) */ fwd: number; side: number; lift: number;
  /** 옆 · 위로 벗어나는 빠르기(몸길이/초) — 머리가 그쪽을 본다 */ vSide: number; vLift: number;
  /** 꼬리 박자 · 흔드는 폭 배수(1 = 평소) */ beat: number; amp: number;
  /** 몸을 굽히는 몫(course.turn 에 더한다, rad/s) */ bend: number;
};

const TAU = Math.PI * 2;
type Rep = { rate: number; slow: number; picks: readonly (readonly [AnticKind, number])[] };
const rep = (rate: number, slow: number, ...picks: (readonly [AnticKind, number])[]): Rep => ({ rate, slow, picks });
/** 종 묶음마다 가진 몸짓과 그 무게. rate = 한 창(9 ~ 17초)에 몸짓을 할 확률, slow = 큰 몸은 천천히(걸리는 시간 배수) */
const DOLPHIN = rep(0.7, 1, ["roll", 3], ["rise", 2], ["weave", 2], ["dart", 1], ["glide", 1]);
const ORCA = rep(0.5, 1.7, ["roll", 1], ["rise", 2], ["glide", 3]);
const WHALE = rep(0.4, 2, ["glide", 3], ["rise", 1]);
const PINNIPED = rep(0.7, 1.1, ["roll", 3], ["weave", 2], ["glide", 2], ["rise", 1], ["dart", 1]);
const OTTER = rep(0.7, 1, ["roll", 4], ["weave", 2]);
const SIREN = rep(0.45, 1.9, ["roll", 1], ["glide", 3], ["rise", 2]);
const PENGUIN = rep(0.75, 0.9, ["dart", 3], ["weave", 3], ["roll", 1], ["shimmy", 1]);
const SHARK = rep(0.6, 1.3, ["glide", 4], ["bank", 3]);
const RAY = rep(0.6, 1.2, ["bank", 3], ["glide", 3], ["rise", 2]);
const TURTLE = rep(0.5, 1.4, ["glide", 3], ["rise", 2], ["bank", 1]);
const TUNA = rep(0.65, 1, ["dart", 3], ["glide", 2], ["bank", 2]);
const DRIFTER = rep(0.45, 1.5, ["rise", 2], ["glide", 2]);
const EEL = rep(0.55, 1.2, ["weave", 3], ["glide", 1]);
const FISH = rep(0.65, 1, ["dart", 3], ["shimmy", 2], ["weave", 2], ["glide", 2], ["bank", 1]);

/** 제 움직임이 따로 있거나(사람 · 이구아나 · 앵무조개 · 해마) 몸이 이런 몸짓과 안 맞는 계열 — 몸짓 없음 */
const NONE = /^(yujin|kappa|marine_iguana|nautilus|argonaut|giant_clam|garden_eel)$|seahorse|sea_dragon|pipefish|urchin|isopod|sea_pig|crab|lobster|shrimp|puffer|porcupinefish|boxfish/;
const CACHE = new Map<string, Rep | null>();
/** 이 계열이 가진 몸짓 — 없으면 null. 바닥에 붙어 사는 몸 · 해파리 · 두족류 · 굴/자리에 사는 몸 · 네발로 걷는 몸은 저마다 제 움직임이 있어 뺀다 */
export function anticRepertoire(family: string, key = family): Rep | null {
  const ck = family + "|" + key, hit = CACHE.get(ck);
  if (hit !== undefined) return hit;
  const h = habitOf(habitKey(family, key));
  let r: Rep | null;
  if (h.hug !== undefined || h.jet || h.ceph || h.den || h.seat || h.quad || h.stand || h.home || NONE.test(family)) r = null;
  else if (/dolphin|beluga|porpoise/.test(family)) r = DOLPHIN;
  else if (/orca|pilot_whale/.test(family)) r = ORCA;
  else if (/whale/.test(family)) r = WHALE;
  else if (/otter/.test(family)) r = OTTER;
  else if (/walrus|manatee|dugong/.test(family)) r = SIREN;
  else if (/seal|sea_lion/.test(family)) r = PINNIPED;
  else if (/penguin/.test(family)) r = PENGUIN;
  else if (/shark|great_white|megamouth/.test(family)) r = SHARK;
  else if (/(^|_)(ray|manta|skate)($|_)/.test(family)) r = RAY;
  else if (/turtle/.test(family)) r = TURTLE;
  else if (/tuna|bluefin|marlin|sailfish|swordfish|bonito|trevally|barracuda|wahoo|mackerel/.test(family)) r = TUNA;
  else if (/sunfish|(^|_)mola($|_)/.test(family)) r = DRIFTER;
  else if (/(^|_)eel($|_)|moray|oarfish|ribbon/.test(family)) r = EEL;
  else r = FISH;
  CACHE.set(ck, r);
  return r;
}

/** 몸짓마다 걸리는 시간(초) */
export const ANTIC_S: Record<AnticKind, number> = { roll: 1.8, bank: 2.8, dart: 2.8, glide: 4.2, weave: 4, rise: 3.6, shimmy: 1.1 };
/** 한 창의 길이(초) — 물고기마다 다르다. 가장 긴 몸짓(glide × slow 2 = 8.4초)보다 길어야 한 창 안에서 끝난다 */
const WINDOW_MIN = 9, WINDOW_SPAN = 8;

/** 두 정수를 섞은 0 ~ 1(정해진 값) */
const mix = (a: number, b: number) => {
  let h = Math.imul((a | 0) ^ Math.imul((b | 0) + 0x632be5ab, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const seedOf = (id: number) => Math.imul((id | 0) + 40503, 2654435761) | 0;

/** 지금 하는 몸짓 — 없으면 null. (id, 시각)만의 함수라 프레임 간격 · 기기와 상관없이 같다. out 을 주면 거기에 쓴다(새 객체를 안 만든다) */
export function anticAt(id: number, family: string, key: string, t: number, out?: Antic): Antic | null {
  const r = anticRepertoire(family, key);
  if (!r || !(t >= 0)) return null;
  const s = seedOf(id), P = WINDOW_MIN + WINDOW_SPAN * mix(s, 1), x = t / P + mix(s, 2), n = Math.floor(x), f = (x - n) * P;
  const sn = (s ^ Math.imul(n + 1, 0x27d4eb2d)) | 0;
  if (mix(sn, 3) >= r.rate) return null;
  let total = 0; for (const p of r.picks) total += p[1];
  let w = mix(sn, 4) * total, kind = r.picks[0][0];
  for (const p of r.picks) { if (w < p[1]) { kind = p[0]; break; } w -= p[1]; }
  // 파르르 떨기는 몸 크기와 상관없이 짧다
  const dur = ANTIC_S[kind] * (kind === "shimmy" ? 1 : r.slow), start = mix(sn, 5) * Math.max(0, P - dur), u = (f - start) / dur;
  if (u < 0 || u >= 1) return null;
  const a = out ?? { kind, u, dur, side: 1, gain: 1 };
  a.kind = kind; a.u = u; a.dur = dur; a.side = mix(sn, 6) < 0.5 ? -1 : 1; a.gain = 0.75 + 0.4 * mix(sn, 7);
  return a;
}

const c01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number) => { const x = c01(v); return x * x * (3 - 2 * x); };
/** 0 에서 올라 1 에 머물다 0 으로 — 양 끝 e 만큼을 부드럽게 */
const plateau = (u: number, e: number) => ease(u / e) * (1 - ease((u - (1 - e)) / e));
const bell = (u: number) => { const s = Math.sin(Math.PI * c01(u)); return s * s; };

/** 그 순간 길 위의 자리에서 벗어난 거리(몸길이 배) — 앞 · 옆 · 위. 시작과 끝은 0 */
function offsets(a: Antic, u: number, o: { fwd: number; side: number; lift: number }) {
  const g = a.gain, s = a.side, env = bell(u);
  o.fwd = 0; o.side = 0; o.lift = 0;
  switch (a.kind) {
    case "roll": o.side = s * 0.1 * g * Math.sin(TAU * u) * env; break; // 구르며 살짝 나선을 그린다
    case "bank": o.side = s * 0.34 * g * env; break;
    // 빨리 튀어 나가(처음 16%) 천천히 흘러 돌아온다 — 돌아오는 빠르기가 순항 빠르기보다 훨씬 느려 뒤로 가 보이지 않는다
    case "dart": o.fwd = 0.55 * g * (u < 0.16 ? ease(u / 0.16) : 1 - ease((u - 0.16) / 0.84)); break;
    case "weave": o.side = s * 0.32 * g * Math.sin(TAU * 2 * u) * env; break;
    case "rise": o.lift = s * 0.42 * g * env; break;
    // 꼬리를 멈춘 몸은 조금 가라앉으며 미끄러진다
    case "glide": o.lift = -0.14 * g * env; break;
    default: break;
  }
  return o;
}
const O0 = { fwd: 0, side: 0, lift: 0 }, O1 = { fwd: 0, side: 0, lift: 0 };

/** 몸짓의 그 순간 모습. out 에 쓴다 */
export function anticPose(a: Antic, out: AnticPose): AnticPose {
  const u = c01(a.u), g = a.gain, s = a.side, env = bell(u);
  const o = offsets(a, u, O0);
  out.fwd = o.fwd; out.side = o.side; out.lift = o.lift;
  // 머리가 가는 쪽을 보게 — 벗어나는 빠르기(가운데 차분, 0.04초 간격)
  const h = Math.min(0.02, 0.04 / a.dur), ua = Math.max(0, u - h), ub = Math.min(1, u + h), span = Math.max(1e-6, (ub - ua) * a.dur);
  const p = offsets(a, ua, O0), q = offsets(a, ub, O1);
  out.vSide = (q.side - p.side) / span; out.vLift = (q.lift - p.lift) / span;
  out.roll = 0; out.pitch = 0; out.beat = 1; out.amp = 1; out.bend = 0;
  switch (a.kind) {
    case "roll": out.roll = s * TAU * ease(u); out.beat = 1 + 0.5 * env; break;
    case "bank": out.roll = s * 0.8 * g * env; out.beat = 1 - 0.45 * env; out.amp = 1 - 0.3 * env; break;
    case "dart": { const k = bell(u / 0.45) * (u < 0.45 ? 1 : 0); out.beat = 1 + 1.5 * k; out.amp = 1 + 0.3 * k; break; }
    case "glide": { const k = plateau(u, 0.2); out.beat = 1 - 0.8 * k; out.amp = 1 - 0.55 * k; out.pitch = -0.1 * g * k; break; }
    case "weave": out.beat = 1 + 0.25 * env; break;
    case "rise": out.beat = 1 - 0.3 * env; break;
    case "shimmy": out.bend = 1.6 * g * Math.sin(TAU * 3.2 * u * a.dur) * env; out.beat = 1 + 0.9 * env; out.amp = 1 + 0.15 * env; break;
  }
  return out;
}
export const newAnticPose = (): AnticPose => ({ roll: 0, pitch: 0, fwd: 0, side: 0, lift: 0, vSide: 0, vLift: 0, beat: 1, amp: 1, bend: 0 });

/** 지금 몸짓을 해도 되는 정도(0 ~ 1) — 쉬는 중 · 모래 · 땅 위 · 먹이에 몰린 중 · 서 있는 중엔 안 한다. 길의 값들이 부드럽게 바뀌므로 이 값도 부드럽다.
 *  v = 지금 빠르기(몸길이/초). 앞 · 옆으로 벗어나는 몸짓(dart · weave · bank)은 느릴 때 안 한다(멈춘 몸이 옆으로 미끄러져 보인다) */
export function anticFree(kind: AnticKind, c: { ground: number; hover: number; feed?: number; land?: number; upright?: number; fours?: number; stand?: number; belly?: number; nose?: number; jet?: number; burst?: number }, rest: number, v: number) {
  let k = (1 - c01(c.ground)) * (1 - c01(c.hover)) * (1 - c01((c.feed ?? 0) * 2)) * (1 - c01((c.land ?? 0) * 3)) * (1 - c01((c.upright ?? 0) * 3)) * (1 - c01((c.fours ?? 0) * 3));
  k *= (1 - c01(c.stand ?? 0)) * (1 - c01((c.belly ?? 0) * 2)) * (1 - c01(c.nose ?? 0)) * (1 - c01(c.jet ?? 0)) * (1 - c01(c.burst ?? 0)) * (1 - c01(rest * 4));
  if (kind === "dart" || kind === "weave" || kind === "bank" || kind === "roll") k *= ease((v - 0.2) / 0.3);
  return k;
}

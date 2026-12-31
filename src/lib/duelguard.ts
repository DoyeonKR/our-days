/* 대결 — 튕겨 쳐내기(2026-12-29) [사용자: "막기를 좀 다르게 해보자 너무 막기가 쉬워" → "튕겨 쳐내기" · "둘에 하나쯤"]. 여기는 규칙(순수)만.
 *  전에는 0.8초 동안 아무 데나 한 번 누르면 막혔고, 헛눌러도 0.45초 뒤에 또 눌러 마구 누르면 늘 막혔다. 이제 던져 온 것은 도중에 왼쪽 · 위 · 오른쪽으로 휘고, 그쪽으로 단추를 튕겨야 한다. 기회는 한 번이다.
 *  넷이 서로 다르다: 문어 — 한 번 / 게 — 두 방향을 이어서 / 장어 — 화살표와 거꾸로 / 복어 — 금빛 때에만(이르면 안 된다)
 *  딱 맞추면(금빛) 받아서 내 것, 조금 어긋나면 물로 쳐내기만 한다. 틀리면 그대로 맞는다.
 *  방향은 대결 id · 던진 쪽 · 번호에서만 나온다 — 두 폰이 아무 말도 안 주고받고 같은 쪽으로 휘는 것을 본다. 막았나는 전처럼 **받는 사람의 폰이** 정한다 */
import type { Kind } from "./duelplay.ts";

/** 튕기는 쪽 — 받는 사람의 화면에서 본 쪽이다(상대 화면에서는 좌우가 뒤집힌다). down 은 답이 될 수 없다(화살표로만 — 장어) */
export type Dir = "left" | "up" | "right" | "down";
const WAYS: readonly Dir[] = ["left", "up", "right"];
export const BACK: Readonly<Record<Dir, Dir>> = { left: "right", right: "left", up: "down", down: "up" };
/** 던진 뒤 초 — show 휘기 시작하고 화살표가 뜨는 때 · from ~ to 쳐낼 수 있는 때 · best 금빛(받아 낸다). to 는 맞는 때(1.7초)보다 0.2초 앞 — 막았다는 소식이 상대 화면에서 맞기 전에 닿게 */
export type Timing = { show: number; from: number; best: readonly [number, number]; to: number };
/* 2026-12-31 조금 쉽게 [사용자: "대결시막는게 너무 어려워 난이도 조금만 내려줘"] — 화살표를 0.05 ~ 0.08초 먼저 띄우고(늘 더 안 막히던 게 · 장어를 더) 금빛을 0.03초, 복어의 칸을 0.05초 넓혔다. 닫히는 때는 그대로다(더 늦추면 소식이 맞은 뒤에 닿는다).
 *  이 표를 바꾸면 말의 표시(seaduel 의 f)도 올린다 — 두 사람이 다른 표로 겨루지 않게 */
export const TIMING: Readonly<Record<Kind, Timing>> = {
  ink: { show: 0.76, from: 0.92, best: [1.17, 1.4], to: 1.5 },
  crab: { show: 0.5, from: 0.8, best: [1.17, 1.4], to: 1.5 },
  eel: { show: 0.59, from: 0.81, best: [1.17, 1.4], to: 1.5 },
  puff: { show: 0.67, from: 1.25, best: [1.25, 1.46], to: 1.46 },
};
/** 이보다 먼저 튕긴 것은 못 본 척한다 — 날아오는 줄 모르고 움직이던 손가락이다 */
export const NOTICE_S = 0.35;
/** 휘기 시작한 뒤 이만큼 안에 닿지 못한 소식은 막을 틈이 없다 — 빗나간 것으로 친다(연결이 느린 사람이 억울하지 않게) */
export const LATE_S = 0.1;
export type Guard = Timing & { kind: Kind; /** 튕겨야 하는 쪽(차례대로) */ way: readonly Dir[]; /** 단추에 뜨는 화살표 — 장어만 거꾸로다 */ arrows: readonly Dir[] };
/** rnd 는 대결 id · 던진 쪽 · 번호로 만든 셈(duelplay 의 Play) */
export function guardOf(rnd: () => number, kind: Kind): Guard {
  const a = WAYS[Math.floor(rnd() * 3)];
  // 게의 둘째 쪽은 첫째와 마주 보지 않는다 — 떼지 않고 이어 튕길 때 손가락이 되돌아오는 것과 헷갈리지 않게
  const way = kind === "crab" ? [a, a === "up" ? (rnd() < 0.5 ? "left" : "right") : "up"] as const : [a];
  return { ...TIMING[kind], kind, way, arrows: kind === "eel" ? [BACK[a]] : way };
}
export type Swat = "caught" | "away" | "next" | "early" | "wrong" | "late" | "wait";
/** 튕김 하나를 가린다 — step 은 게의 몇 번째인가 · age 는 던진 뒤 초 */
export function judge(g: Guard, step: number, dir: Dir, age: number): Swat {
  if (age < NOTICE_S) return "wait"; if (age < g.show) return "early"; if (dir !== g.way[step]) return "wrong"; if (age > g.to) return "late";
  if (step < g.way.length - 1) return "next"; if (age < g.from) return "early"; return age >= g.best[0] && age <= g.best[1] ? "caught" : "away";
}
/** 휘는 모양 — 곧은 길에서 벗어난 만큼(반쪽의 몫: 왼쪽이 -x · 위가 +v). 끝에서는 0 이라 닿는 자리는 그대로다. 게는 두 쪽으로 차례로, 장어는 화살표 쪽으로 가는 척하다 뒤집힌다 */
export function bendAt(g: Guard, age: number, arrive: number): [number, number] {
  const u = (age - g.show) / (arrive - g.show); if (!(u > 0 && u < 1)) return [0, 0];
  const two = g.kind === "crab" ? g.way : g.kind === "eel" ? [g.arrows[0], g.way[0]] : null, cut = g.kind === "eel" ? 0.36 : 0.5;
  const dir = two ? two[u < cut ? 0 : 1] : g.way[0], k = Math.sin(Math.PI * (two ? (u < cut ? u / cut : (u - cut) / (1 - cut)) : u)) * (two && u < cut ? 0.7 : 1);
  return [dir === "left" ? -0.34 * k : dir === "right" ? 0.2 * k : 0, dir === "up" ? 0.2 * k : dir === "down" ? -0.12 * k : 0];
}

/** 이만큼(px)을 이 시간(ms) 안에 움직이면 튕긴 것 — 얹어 둔 손가락이 천천히 밀린 것은 아니다 */
export const FLICK_PX = 26, FLICK_MS = 170;
type Finger = { trail: { x: number; y: number; t: number }[]; last: Dir | null };
/** 손가락의 튕김 — 떼지 않고 이어서 두 번 튕겨도 알아본다 */
export class Flicks {
  private on = new Map<number, Finger>();
  down(id: number, x: number, y: number, t: number) { this.on.set(id, { trail: [{ x, y, t }], last: null }); }
  has(id: number): boolean { return this.on.has(id); }
  up(id: number) { this.on.delete(id); }
  move(id: number, x: number, y: number, t: number): Dir | null {
    const f = this.on.get(id); if (!f) return null; f.trail.push({ x, y, t }); while (f.trail.length > 2 && t - f.trail[0].t > FLICK_MS) f.trail.shift();
    const o = f.trail[0]; if (t - o.t > FLICK_MS) { f.trail.shift(); return null; }
    const dx = x - o.x, dy = y - o.y, ax = Math.abs(dx), ay = Math.abs(dy), far = Math.hypot(dx, dy); if (far < FLICK_PX) return null;
    if (Math.max(ax, ay) < Math.min(ax, ay) * 1.2 && far < FLICK_PX * 1.6) return null; // 비스듬하면 조금 더 보고 정한다
    const d: Dir = ax > ay ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down"; f.trail = [{ x, y, t }];
    // 한 번 튕긴 손가락이 그대로 더 가거나 · 되돌아오거나 · 아래로 처지는 것은 새 튕김이 아니다
    if (f.last && (d === f.last || d === BACK[f.last] || d === "down")) return null;
    f.last = d; return d;
  }
}

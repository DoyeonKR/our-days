/* 부서지는 배(2026-12-30) — [사용자: "배 부딪치면 진짜로 어디 뿌셔졌으면 좋겠어 … hp 따라서 뿌셔지는 것도 … 체력은 꼭 그 가게 중앙 가야 차는걸로"]. 순수 규칙만(그리기는 voyage3d/wreck).
 *  · 상처는 맞은 자리에 남는다. 배를 위에서 보고 15도씩 나눈 칸(a ~ x, a 가 뱃머리)을 맞은 차례대로 적은 짧은 글자열이다.
 *    맞은 사람이 정해 위치 소식(d)에 체력(q)과 나란히 싣는다 — 모든 화면의 그 배가 같은 자리에 구멍이 난다. 옛 화면은 d 를 안 보낸다(기울기 · 연기만).
 *  · 구멍 크기 · 기울기 · 가라앉은 깊이는 남은 체력 하나로 정해진다.
 *  · 부딪힘은 배를 부수지만 가라앉히지는 않는다(체력 5%는 남는다) — 낚시하는 사람을 들이받아 쫓아내는 길이 되지 않게. 가라앉히는 것은 대포와 큰 파도뿐이다.
 *  · 체력은 시간이 지나도 차지 않는다. 우리 항구(지도 한가운데, 낚시 가게가 있는 곳)에 배를 대면 고쳐진다. */
import type { Hull } from "./seacannon.ts";
import { ramPower } from "./seabump.ts";

export const WOUND_MAX = 5, WOUND_SECTORS = 24, STEP = (Math.PI * 2) / WOUND_SECTORS;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const at = (w: string, i: number) => w.charCodeAt(i) - 97;
/** 뱃머리에서 잰 각(rad, +z 쪽이 +) → 칸 */
export const sectorOf = (a: number): number => ((Math.round(a / STEP) % WOUND_SECTORS) + WOUND_SECTORS) % WOUND_SECTORS;
export const woundAngle = (w: string, i: number): number => at(w, i) * STEP;
/** 상처를 더한다 — 바로 옆 칸이 이미 부서졌으면 그대로(그 구멍이 체력만큼 커진다). 한 번에 많이 깎였으면(share 그 배 체력의 몫) 곁도 같이 터진다 */
export function addWound(w: string, a: number, share = 0): string {
  let out = w; const c = sectorOf(a), n = 1 + (share >= 0.3 ? 1 : 0) + (share >= 0.55 ? 1 : 0);
  for (const off of [0, 3, -3].slice(0, n)) {
    const s = (c + off + WOUND_SECTORS) % WOUND_SECTORS; if (out.length >= WOUND_MAX) break;
    let near = false; for (let i = 0; i < out.length; i++) { const d = Math.abs(at(out, i) - s); if (Math.min(d, WOUND_SECTORS - d) <= 1) near = true; }
    if (!near) out += String.fromCharCode(97 + s);
  }
  return out;
}
/** 받은 d — 모양이 다르면 모르는 것으로 */
export const readWounds = (v: unknown): string | null => (typeof v === "string" && v.length <= WOUND_MAX && /^[a-x]*$/.test(v) ? v : null);

/** 0 멀쩡 ~ 1 가라앉기 직전 */
export const hurtOf = (pct: number | undefined): number => (typeof pct === "number" ? Math.max(0, Math.min(1, 1 - pct / 100)) : 0);
/** i 번째 구멍의 크기(배 크기에 곱한다) — 체력이 낮을수록 모두 벌어진다 */
export const woundSize = (w: string, i: number, pct: number): number => (pct >= 100 ? 0 : 0.7 + 0.65 * hurtOf(pct) + 0.05 * ((at(w, i) * 7) % 5));
/** 배가 기운 각(rad) — 체력이 절반쯤부터 많이 부서진 쪽으로. + 는 +z 쪽이 내려간다 */
export function listOf(w: string, pct: number | undefined): number { let side = 0; for (let i = 0; i < w.length; i++) side += Math.sin(woundAngle(w, i)); return 0.19 * sm(0.35, 0.95, hurtOf(pct)) * (side < -1e-6 ? -1 : 1); }
/** 물을 먹어 내려앉은 깊이(m) */
export const sagOf = (pct: number | undefined, len: number): number => sm(0.25, 0.95, hurtOf(pct)) * (0.07 + 0.012 * len);

/** 이보다 세게 닿으면 부서진다(m/s) — 가장 느린 뗏목(9)도 제 속도로 받으면 널이 나간다. 나란히 비비는 것은 아니다 */
export const BREAK_MIN = 4.5;
/** 배끼리 · 여객선과 부딪혀 잃는 체력. share 는 내가 받는 몫(작은 배일수록 크다). 같은 크기끼리 전속력이면 15%, 뗏목이 크루즈에 받히면 29% */
export const ramLoss = (max: number, into: number, share: number): number => (into <= BREAK_MIN ? 0 : Math.max(1, Math.round(max * (0.06 + 0.24 * ramPower(into)) * Math.max(0, Math.min(1, share)))));
/** 섬 · 바위에 박아 잃는 체력 — tough 는 배의 '파도' 능력치(0 ~ 1) */
export const crashLoss = (max: number, speed: number, tough: number): number => (speed <= BREAK_MIN ? 0 : Math.max(1, Math.round(max * (0.05 + 0.17 * ramPower(speed)) * (1.1 - 0.6 * tough))));
/** 부딪힘으로 깎기 — 5% 아래로는 안 내려간다(이미 그 아래면 그대로) */
export const hullBump = (h: Hull, now: number, loss: number): Hull => { const hp = Math.max(Math.min(h.hp, Math.max(1, Math.ceil(h.max * 0.05))), h.hp - loss); return hp === h.hp ? h : { ...h, hp, at: now }; };

/** 가게에서 고치는 한 번의 몫 · 그 사이(초) — 가득 차기까지 세 번, 2초 남짓 */
export const FIX_STEP_S = 0.7;
export const hullFix = (h: Hull, now: number): Hull => (h.hp >= h.max || h.hp <= 0 ? h : { ...h, hp: Math.min(h.max, h.hp + Math.ceil(h.max / 3)), at: now });
/** 고치는 만큼 오래된 구멍부터 막는다 */
export const mendWounds = (w: string, pct: number): string => (pct >= 100 ? "" : w.slice(Math.min(w.length, Math.ceil(w.length / 2))));

/** 이 기기에 남기는 모양 — 앱을 껐다 켜거나 장면을 새로 지어도 저절로 고쳐지지 않게 */
export const packWreck = (pct: number, w: string): string => `${Math.max(0, Math.min(100, Math.round(pct)))}:${w}`;
export function readWreck(v: unknown): { pct: number; w: string } | null {
  if (typeof v !== "string") return null; const m = /^(\d{1,3}):([a-x]*)$/.exec(v); if (!m) return null;
  const pct = +m[1], w = readWounds(m[2]); return pct > 0 && pct < 100 && w !== null ? { pct, w } : null;
}
/** 남겨 둔 백분율로 배를 되살린다 */
export const hullFrom = (h: Hull, pct: number): Hull => ({ ...h, hp: Math.max(1, Math.min(h.max, Math.round((h.max * pct) / 100))) });

const WHERE = "우리 항구 가게에서 고쳐요";
export const wreckHint = (pct: number): string => (pct <= 50 ? ` · ${WHERE}` : "");
/** 부딪혀 부서졌을 때 — who 가 있으면 그 사람이 들이받은 것 */
export const wreckLine = (who: string | null, hp: number, max: number): string => `${who ? `쿵! ${who}님의 배가 들이받았어요` : "쿵! 배가 부서졌어요"} · 체력 ${hp}/${max}${wreckHint((hp / max) * 100)}`;
export const FIX_LINE = "우리 항구 가게에서 배를 다 고쳤어요";

// 바다 소식과 그림 규칙 — 지금 물고기 떼가 뜬 낚시터 · 싸움 중 뛰어오르기 · 등급 축하.
// 떼는 시계로 정해진다(voyage.schoolAt · 10분 칸) — 모두에게 같은 때 같은 곳에 뜬다. 지금까지는 그 낚시터에 가 있어야만 알 수 있었다.
// 여기서는 '어디에 떴는지'만 고른다. 떼의 효과(입질 기다림 x0.7)는 건드리지 않는다.
import { PLACES, SCHOOL_MS, schoolAt, zoneOf, type Place } from "./voyage.ts";

export type SchoolNews = { key: string; name: string; /** 내 배에서 그 낚시터 어귀까지(m) */ dist: number; /** 떼가 흩어지기까지(ms) */ left: number };

/** 떼가 바뀌는 칸 번호 — 칸이 바뀔 때 한 번만 알리려고 쓴다 */
export const schoolSlot = (now: number) => Math.floor(now / SCHOOL_MS);

/** 지금 떼가 떠 있는 낚시터, 가까운 순. `open` 으로 낚을 수 있는 곳만 고른다(레벨이 모자란 곳을 알려 봐야 헛걸음이다) */
export function schoolsNow(now: number, at: { x: number; z: number }, open: (p: Place) => boolean = () => true): SchoolNews[] {
  const left = (schoolSlot(now) + 1) * SCHOOL_MS - now, out: SchoolNews[] = [];
  for (const p of PLACES) { if (!open(p) || !schoolAt(p, now)) continue; const c = zoneOf(p); out.push({ key: p.key, name: p.name, dist: Math.hypot(c.x - at.x, c.z - at.z), left }); }
  return out.sort((a, b) => a.dist - b.dist);
}

const far = (m: number) => (m > 950 ? `${(m / 1000).toFixed(1)}km` : `${Math.max(10, Math.round(m / 10) * 10)}m`);
const mins = (ms: number) => `${Math.max(1, Math.ceil(ms / 60_000))}분`;

/** 알림 한 줄 — 내가 이미 있는 낚시터(here)는 뺀다. 알릴 곳이 없으면 null. 폭이 좁아 두 줄이 되면 거리부터 다음 줄로 간다(\u00a0 — 가운뎃점이 줄 맨 앞에 오지 않게) */
export function schoolLine(list: readonly SchoolNews[], here: string | null): string | null {
  const s = list.find((x) => x.key !== here); if (!s) return null;
  const more = list.filter((x) => x.key !== here).length - 1;
  return `${s.name}에 물고기 떼가 떴어요\u00a0· ${far(s.dist)}\u00a0·\u00a0${mins(s.left)}\u00a0남음${more > 0 ? ` (그 밖에 ${more}곳)` : ""}`;
}

/** 지도 아래 한 줄 */
export function schoolNote(list: readonly SchoolNews[]): string | null {
  if (!list.length) return null;
  return `지금 물고기 떼: ${list.slice(0, 3).map((s) => s.name).join(" · ")}${list.length > 3 ? ` 밖에 ${list.length - 3}곳` : ""} — 입질이 빨라요(${mins(list[0].left)} 남음)`;
}

// ── 그림 규칙(장면이 쓴다 · 판 규칙은 모른다) ──
/** 잠수가 시작될 때 물고기가 물 위로 뛰어오를 확률 · 낚아 올릴 때 배 위에 불꽃이 터지기 시작하는 등급(GRADES 의 번호 — 3 = 희귀) */
export const LEAP_ODDS = 0.72, GLORY_FROM = 3;
/** 낚아 올린 등급에 따라 터지는 불꽃 수 — 희귀 2 · 영웅 4 · 전설 6 · 그 위는 8 */
export const gloryBursts = (grade: number) => (grade < GLORY_FROM ? 0 : Math.min(8, (grade - GLORY_FROM + 1) * 2));
/** 큰 글자로 등급을 띄우기 시작하는 등급(4 = 영웅) — 자랑(seaphrases.BRAG_FROM)과 같은 선 */
export const GLORY_TEXT_FROM = 4;
/** 뛰어오르는 물고기를 얼마나 키워 그리나 — 찌가 멀수록 크게(10m 까지는 그대로, 24m 부터는 2.4배에서 멈춘다). 18m 밖의 작은 물고기는 점 몇 개였다.
 *  키운 길이는 LEAP_LEN_MAX(m)를 넘지 않는다 — 이미 큰 물고기(모델 길이 2.6m 까지)는 키우지 않는다. 안 그러면 6m 짜리가 뛴다 */
export const LEAP_LEN_MAX = 1.7;
export const leapScale = (camDist: number, len: number) => Math.max(1, Math.min(2.4, camDist / 10, LEAP_LEN_MAX / Math.max(0.1, len)));

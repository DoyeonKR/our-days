/* 바다에서 만나기 2 · 3단계(2026-12-18) — 정해진 말 · 자랑. 채널엔 글을 싣지 않고 번호 · 물고기 key 만 싣는다(남이 만든 글이 남의 화면에 뜨지 않게).
 *  · 받는 쪽이 번호로 글을 찾고, 물고기 key 는 우리 표에 있는 것만 이름으로 바꾼다. 모르는 값은 버린다.
 *  · 효과는 화면뿐이다 — 하트 · 점수를 주지 않는다(남이 보낸 값을 믿을 수 없다). */
import { GRADES, familyOf, fishArtKey, fishName, speciesOf } from "./aquarium.ts";
import type { EmoteFish } from "./seaemotes.ts";
import { BOSSES, bossOf, cmRange, fmtCm } from "./fishingworld.ts";

/** 정해진 말 — 순서를 바꾸지 말고 끝에만 붙인다(번호로 주고받는다) */
export const PHRASES = ["안녕하세요!", "많이 잡으세요", "대박!", "같이 가요", "고마워요", "잘 가요", "여기 잘 물려요", "주인 나왔어요!", "축하해요!", "조심히 가요", "멋진 배네요", "또 만나요"] as const;
export const CHEER = PHRASES.indexOf("축하해요!");
export { CLAP, EMOTES, EMOTE_S, FISH_EMOTE, emoteOf, type EmoteFish, type EmoteKey, type EmoteSend } from "./seaemotes.ts";
/** 자랑을 받고 '축하해요' 를 보낼 수 있는 시간 */
export const CHEER_MS = 7000;
/** 보내는 간격 · 같은 사람 말을 다시 받기까지 */
export const SAY_EVERY_MS = 3000, HEAR_EVERY_MS = 1200, BUBBLE_MS = 3500;
/** 자랑할 만한 등급(영웅부터) */
export const BRAG_FROM = GRADES.indexOf("영웅");

export type SaySend = { k: "s"; i: number };
/** 자랑 — 큰 자랑(영웅 이상 · 주인), 크기 기록(계열 · 단계 · 종 · cm), 퍼펙트 바나나킥(p). 옛 앱은 뒤의 둘을 등급이 없는 값으로 보고 버린다 */
export type BigBrag = { k: "b"; f: string; g?: number; s?: string; b?: string };
export type BragSend = BigBrag | { k: "b"; f: string; st: 0 | 1 | 2; s?: string; c: number } | { k: "b"; p: 1 };
/** 자주 나올 수 있는 자랑(크기 기록 · 바나나킥)을 다시 보내기까지 — 받는 쪽엔 하나마다 알림 · 축포 · 축하 단추가 뜬다 */
export const SMALL_BRAG_MS = 30_000;
export const KICK_BRAG: BragSend = { k: "b", p: 1 };
export const isSmallBrag = (b: BragSend) => "p" in b || "c" in b;
/* 직접 쓴 한마디(2026-12-23) [사용자: "배에서 채팅도 칠 수 있게 해"] — 정해진 말(PHRASES)과 달리 글자를 그대로 보낸다.
   보내는 쪽 · 받는 쪽이 같은 규칙으로 다듬는다: 줄바꿈 · 제어 문자 · 방향을 뒤집는 글자는 빈칸으로, 빈칸은 하나로, CHAT_MAX 글자까지.
   받은 글은 화면에 글자로만 쓴다(React 글 · 캔버스 글) — 꾸밈 글(HTML)로 읽는 곳이 없다 */
export const CHAT_MAX = 40;
export function cleanChat(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = [...v.replace(/[\p{Cc}\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, CHAT_MAX).join("").trim();
  return s || null;
}
/** 말풍선에 쓸 짧은 글 — 말풍선은 좁아서 긴 글을 넣으면 글자가 눌린다. 전체 글은 화면 알림과 채팅 창에 */
export const chatShort = (s: string): string => { const a = [...s]; return a.length > 14 ? `${a.slice(0, 13).join("")}…` : s; };
export const phraseOf = (i: unknown): string | null => (Number.isInteger(i) && (i as number) >= 0 && (i as number) < PHRASES.length ? PHRASES[i as number] : null);

/** 끌어올린 것 → 보낼 자랑(자랑할 게 아니면 null) */
export function bragOf(c: { family: string; stage: number; species?: string; grade: string; boss?: string; junk?: string; special?: unknown } | null | undefined): BigBrag | null {
  if (!c || c.junk || c.special) return null;
  if (c.boss) return BOSSES.some((b) => b.key === c.boss) ? { k: "b", f: c.family, b: c.boss } : null;
  const g = GRADES.indexOf(c.grade as (typeof GRADES)[number]);
  if (g < BRAG_FROM || !familyOf(c.family)) return null;
  return c.stage === 2 && c.species ? { k: "b", f: c.family, g, s: c.species } : { k: "b", f: c.family, g };
}
/** 저장한 물고기가 크기 기록이면 보낼 자랑 — 영웅 이상은 끌어올릴 때 이미 자랑했으니 한 마리로 두 번 보내지 않는다 */
export function recordBragOf(c: Parameters<typeof bragOf>[0] & { cm?: number } | null | undefined, note: unknown): BragSend | null {
  if (!c || !note || !c.cm || c.junk || c.special || c.boss || bragOf(c)) return null;
  const e = emoteFish(c); return e ? { k: "b", ...e, c: c.cm } : null;
}
/** 끌어올린 것 → 물고기 들기에 실을 값(쓰레기 · 보물 · 주인은 null — 들 그림이 물고기 그림 표에 없다) */
export function emoteFish(c: { family: string; stage: number; species?: string; boss?: string; junk?: string; special?: unknown } | null | undefined): EmoteFish | null {
  if (!c || c.junk || c.special || c.boss || !familyOf(c.family) || ![0, 1, 2].includes(c.stage)) return null;
  return c.stage === 2 && c.species ? { f: c.family, st: 2, s: c.species } : { f: c.family, st: c.stage === 2 ? 1 : c.stage };
}
/** 받은 물고기 들기 → 그림 열쇠(/aqua/fish/<열쇠>.webp). 우리 표에 없는 계열 · 그 계열에 없는 종 · 이상한 단계는 null */
export function emoteArtOf(v: unknown): string | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { f?: unknown; st?: unknown; s?: unknown };
  if (typeof o.f !== "string" || !Number.isInteger(o.st) || (o.st as number) < 0 || (o.st as number) > 2) return null;
  const fam = familyOf(o.f); if (!fam) return null;
  if (o.st === 2) { if (typeof o.s !== "string" || !fam.finals.some((x) => x.key === o.s)) return null; return fishArtKey({ family: fam.key, stage: 2, species: o.s }); }
  return fishArtKey({ family: fam.key, stage: o.st as 0 | 1, species: undefined });
}
/** 받은 자랑 → 보여 줄 글(우리 표에 없는 값이면 null) */
export function bragText(v: unknown): { short: string; line: string } | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { f?: unknown; g?: unknown; s?: unknown; b?: unknown; p?: unknown; c?: unknown; st?: unknown };
  if (o.p !== undefined) return o.p === 1 ? { short: "퍼펙트 바나나킥!", line: "퍼펙트 바나나킥을 찼어요" } : null;
  if (o.c !== undefined) {
    // 크기 기록 — 계열 · 단계 · 종은 물고기 들기와 같은 검사, 길이는 그 물고기가 나올 수 있는 크기 안일 때만
    if (typeof o.c !== "number" || !Number.isFinite(o.c) || !emoteArtOf(o)) return null;
    const st = o.st as 0 | 1 | 2, f = o.f as string, [lo, hi] = cmRange(f, st); if (o.c < lo || o.c > hi) return null;
    const name = fishName({ family: f, stage: st, species: st === 2 ? (o.s as string) : undefined }), cm = fmtCm(o.c);
    return { short: `${name} ${cm}!`, line: `${name} ${cm} 새 기록` };
  }
  if (typeof o.b === "string") { const b = BOSSES.find((x) => x.key === o.b); return b ? { short: `${b.name} 토벌!`, line: `${b.name} 토벌했어요` } : null; }
  if (typeof o.f !== "string") return null;
  const fam = familyOf(o.f); if (!fam) return null;
  const sp = typeof o.s === "string" ? speciesOf(o.s) : undefined;
  if (typeof o.s === "string" && (!sp || !fam.finals.some((x) => x.key === sp.key))) return null;
  // 등급은 보낸 값을 쓰되, 그 계열이 가질 수 있는 가장 높은 등급을 넘으면 버린다
  const top = Math.max(...fam.finals.map((x) => GRADES.indexOf(x.grade))), g = o.g;
  if (!Number.isInteger(g) || (g as number) < BRAG_FROM || (g as number) > top) return null;
  const grade = GRADES[g as number];
  const name = fishName({ family: fam.key, stage: sp ? 2 : 1, species: sp?.key });
  return { short: `${grade} ${name}!`, line: `${grade} ${name} 낚았어요` };
}
/** 대결에서 받은 물고기 — 우리 표에 있는 계열 · 그 계열의 종일 때만(lib/seaduel.readDuel 이 쓴다) */
export function duelFishKnown(family: string, species?: string): boolean {
  const fam = familyOf(family); if (!fam) return false;
  if (species === undefined) return true;
  const sp = speciesOf(species); return !!sp && fam.finals.some((x) => x.key === sp.key);
}
/** 대결 물고기의 이름(우리 표에서 찾는다) */
export const duelFishName = (family: string, species?: string) => fishName({ family, stage: species ? 2 : 1, species });
/** 이 낚시터에서 주인과 싸우는 중인 사람 수(나는 빼고) — presence 의 w(주인 key)로 센다. 주인은 섬마다 따로라 같은 주인을 나눠 깎는 것은 아니다.
 *  presence 에서 빠진 사람(lost — 잠깐 남겨 두는 동안)은 세지 않는다 */
export function raidersAt(list: readonly { meta: { w?: string }; lost?: number }[], place: string | null | undefined): number {
  return place ? list.filter((p) => !p.lost && p.meta.w !== undefined && bossOf(p.meta.w)?.spot === place).length : 0;
}

/* 바다에서 만나기 2 · 3단계(2026-12-18) — 정해진 말 · 자랑. 채널엔 글을 싣지 않고 번호 · 물고기 key 만 싣는다(남이 만든 글이 남의 화면에 뜨지 않게).
 *  · 받는 쪽이 번호로 글을 찾고, 물고기 key 는 우리 표에 있는 것만 이름으로 바꾼다. 모르는 값은 버린다.
 *  · 효과는 화면뿐이다 — 하트 · 점수를 주지 않는다(남이 보낸 값을 믿을 수 없다). */
import { GRADES, familyOf, fishArtKey, fishName, speciesOf } from "./aquarium.ts";
import type { EmoteFish } from "./seaemotes.ts";
import { BOSSES } from "./fishingworld.ts";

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
export type BragSend = { k: "b"; f: string; g?: number; s?: string; b?: string };
export const phraseOf = (i: unknown): string | null => (Number.isInteger(i) && (i as number) >= 0 && (i as number) < PHRASES.length ? PHRASES[i as number] : null);

/** 끌어올린 것 → 보낼 자랑(자랑할 게 아니면 null) */
export function bragOf(c: { family: string; stage: number; species?: string; grade: string; boss?: string; junk?: string; special?: unknown } | null | undefined): BragSend | null {
  if (!c || c.junk || c.special) return null;
  if (c.boss) return BOSSES.some((b) => b.key === c.boss) ? { k: "b", f: c.family, b: c.boss } : null;
  const g = GRADES.indexOf(c.grade as (typeof GRADES)[number]);
  if (g < BRAG_FROM || !familyOf(c.family)) return null;
  return c.stage === 2 && c.species ? { k: "b", f: c.family, g, s: c.species } : { k: "b", f: c.family, g };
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
  const o = v as { f?: unknown; g?: unknown; s?: unknown; b?: unknown };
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

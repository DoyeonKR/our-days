/* 바다에서 만나기 몸짓(2026-12-18) — 사람 그리기(voyage3d/hero.ts)도 읽어서 물고기 표가 없는 작은 파일로 둔다. 채널엔 번호만 싣는다(물고기 들기만 계열 · 단계 · 종 key 를 더) */
/** 몸짓 — 순서를 바꾸지 말고 끝에만 붙인다(번호로 주고받는다). key 는 사람 그리기(hero.ts)가 쓰는 이름.
 *  물고기 들기는 마지막으로 낚은 물고기 그림을 머리 위로 든다 — 그 물고기는 계열 · 단계 · 종 key 로만 싣고 받는 쪽이 우리 표로 확인한다(seaphrases.emoteArtOf) */
export const EMOTES = [
  { key: "wave", name: "손 흔들기" }, { key: "clap", name: "박수" }, { key: "thumb", name: "엄지 척" }, { key: "heart", name: "하트" }, { key: "dance", name: "춤" }, { key: "fish", name: "물고기 들기" },
] as const;
export type EmoteKey = (typeof EMOTES)[number]["key"];
/** f 계열 · st 단계(0 치어 · 1 어린 · 2 다 큰) · s 종 — 물고기 들기에만 */
export type EmoteFish = { f: string; st: number; s?: string };
export type EmoteSend = { k: "e"; i: number } & Partial<EmoteFish>;
/** 몸짓 한 번 길이(초) — 받는 쪽도 같은 길이로 한다 */
export const EMOTE_S = 2.6;
export const emoteOf = (i: unknown): EmoteKey | null => (Number.isInteger(i) && (i as number) >= 0 && (i as number) < EMOTES.length ? EMOTES[i as number].key : null);
export const CLAP = EMOTES.findIndex((e) => e.key === "clap"), FISH_EMOTE = EMOTES.findIndex((e) => e.key === "fish");

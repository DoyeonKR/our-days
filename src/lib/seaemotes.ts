/* 바다에서 만나기 몸짓(2026-12-18) — 사람 그리기(voyage3d/hero.ts)도 읽어서 물고기 표가 없는 작은 파일로 둔다. 채널엔 번호만 싣는다 */
/** 몸짓 — 순서를 바꾸지 말고 끝에만 붙인다(번호로 주고받는다). key 는 사람 그리기(hero.ts)가 쓰는 이름. 물고기 들기는 끌어올릴 때 이미 한다 */
export const EMOTES = [
  { key: "wave", name: "손 흔들기" }, { key: "clap", name: "박수" }, { key: "thumb", name: "엄지 척" }, { key: "heart", name: "하트" }, { key: "dance", name: "춤" },
] as const;
export type EmoteKey = (typeof EMOTES)[number]["key"];
export type EmoteSend = { k: "e"; i: number };
/** 몸짓 한 번 길이(초) — 받는 쪽도 같은 길이로 한다 */
export const EMOTE_S = 2.6;
export const emoteOf = (i: unknown): EmoteKey | null => (Number.isInteger(i) && (i as number) >= 0 && (i as number) < EMOTES.length ? EMOTES[i as number].key : null);
export const CLAP = EMOTES.findIndex((e) => e.key === "clap");

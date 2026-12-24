/** 첫 낚시 선물(2026-12-24) [사용자: 지정한 계정 하나가 "낚시 시도 1번 하면 그때 100% 확률로 갓파가 잡히고 수조까지 넣을 수 있게 … 최초 1번만"]
 *  · 누구에게: FIRST_GIFT_ACCOUNTS — 로그인 이메일(앞뒤 공백 없이 · 소문자)의 SHA-256. 공개 저장소라 주소를 그대로 적지 않는다(값만 견준다)
 *  · 무엇을: 다음 던지기에 어느 낚시터에서든 다 큰 갓파가 문다. 싸움은 흔한 다 큰 물고기 수준(FIRST_GIFT.difficulty)이라 새 계정 · 맨손 장비로도 끌어올린다 —
 *    신화 등급 그대로면 능력치를 안 찍은 계정은 줄이 끊긴다(voyageround 의 BOAT_* 머리말). 등급은 신화 그대로라 수조 단계와 무관하게 담긴다(aquarium.storeReason)
 *  · 담기: 화면이 확률을 1 로 놓는다(수조가 차 있으면 대기 그물 · 한 마리 보내고 담기도 같은 1)
 *  · 한 번만: 담거나 · 그물에 두거나 · 판 순간 같은 저장에 표시한다(settleFirstGift). 던지는 순간이 아니라 정하는 순간인 까닭 — 그 사이 미끼 저장 실패 ·
 *    이른/늦은 챔질 · 줄 끊김으로 놓칠 수 있고, 그러면 '100%'가 아니게 된다. 놓치면 다음 던지기에 다시 온다
 *  · 수조에 이미 갓파가 있어도 온다(이벤트 주사위 · eventDone 과 따로다). lib/fishing 의 rollCatch 는 건드리지 않는다 — 걸린 한 번만 화면이 바꿔 낀다
 *  저장: 섬 맨 위 칸 firstGift[who] = 받은 시각 — 섬은 커플이 같이 쓰므로 사람마다 따로. s.fishing 안이 아닌 까닭은 raidMark 와 같다(옛 앱이 다시 지어 버린다) */
import { fixedCatch, type FishCatch } from "./fishing.ts";
import type { IslandState } from "./island.ts";

export const FIRST_GIFT = { family: "kappa", difficulty: 1 } as const;
export const FIRST_GIFT_ACCOUNTS: readonly string[] = ["b4da66f25586ffc7a0691f1af44b5050d9b03b0488c1b3dd15bfa8cc9f330500"];

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
/** 이메일 지문 — 견주는 데만 쓴다. Web Crypto 가 없는 환경(보안 맥락이 아닌 페이지)이면 null */
export async function emailDigest(email: string): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  try { return hex(await subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()))); } catch { return null; }
}
/** 선물을 받는 계정인가 — 이메일이 없거나(가입 전 · 로컬 모드) 지문이 다르면 아니다 */
export async function isGiftAccount(email: string | null | undefined, accounts: readonly string[] = FIRST_GIFT_ACCOUNTS): Promise<boolean> {
  if (!email) return false;
  const d = await emailDigest(email);
  return !!d && accounts.includes(d);
}

/** 이 사람이 이미 받았나(저장값은 믿지 않고 모양을 본다) */
export function firstGiftDone(st: Pick<IslandState, "firstGift">, who: string): boolean {
  const v = (st.firstGift as Record<string, unknown> | undefined)?.[who];
  return typeof v === "number" && Number.isFinite(v);
}
/** 선물 한 마리 — 다 큰 갓파(종까지 정해야 도감 · 그림이 그 모습을 쓴다). 길이는 다른 낚시와 같은 식 */
export function firstGiftCatch(spot: string, luck: number, cast: number, seed: number): FishCatch | null {
  const c = fixedCatch(FIRST_GIFT.family, 2, spot, luck, cast, seed);
  return c ? { ...c, difficulty: FIRST_GIFT.difficulty, push: 0 } : null;
}
/** 받았다고 표시한다 — 담기 · 그물 · 팔기와 같은 저장에 싣는다. 이미 받았으면 그대로 */
export function settleFirstGift(st: IslandState, who: string, now: number): IslandState {
  if (firstGiftDone(st, who)) return st;
  return { ...st, firstGift: { ...((st.firstGift as Record<string, unknown> | undefined) ?? {}), [who]: Math.floor(now) } };
}

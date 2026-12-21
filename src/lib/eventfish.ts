/** 이벤트 물고기(2026-11-26) [사용자: "갓파는 이벤트 뱃지 달아주고 무조건 확률 1% 설정해놓고 가장 인기없는 낚시터에 배치하자" →
 *  "한번 수조에 넣은 기록이 있으면 그만 낚이게 설정해줘 수조에 넣는게 성공했을 경우에만이야"]
 *  · 그 낚시터에서 던질 때마다 정확히 chance(미끼 · 행운 · 방식 · 시간 · 날씨 무관 — lib/fishing 의 rollCatch 가 따로 뽑는다)
 *  · 수조에 있는 동안은 안 온다(fishing.eventDone). 보내 주면 다시 온다(2026-12-18 [사용자: "수조에 두고 수조에서 버린다면 다시 낚을 수 있도록"]).
 *    예전 기록 칸 `eventKept`(섬 맨 위)는 더 쓰지 않고, 보내 줄 때 지운다(옛 앱이 그 칸으로 막으므로)
 *  · 도감 · 수조 · 낚시 결과에 '이벤트' 뱃지
 *  값만 둔다(다른 모듈을 부르지 않는다) — aquarium · fishing 둘 다 부르므로 순환 import 를 피한다.
 *  "가장 인기 없는 낚시터"는 서버 기록에 낚시터 칸이 없어 데이터로 못 골라 사용자가 봉화 계곡으로 정했다. */
/** sale — 팔 때 값(하트, 없으면 등급 값). 유진(2026-12-21 [사용자 선택: "파는 값만 낮추기"]) — 담기 전까지 청계천(Lv.1)에서 던질 때마다 5% 로 계속 와서,
 *  팔면 403~644 하트라 Lv.12 쯤부터는 청계천만 도는 게 가장 많이 벌었다 → 청계천 물고기 수준 30. 낚일 확률 5% · 담기 0.5% 는 그대로 */
export type EventFish = { species: string; spot: string; chance: number; sale?: number };
// 유진(2026-11-27 [사용자: "유진이 낚시 잡힐 확률 5%로 올리고 수조에 넣을 확률을 0.5% 낮춰"]) — 청계천(brook, Lv.1)에서 던질 때마다 5%
export const EVENT_FISH: readonly EventFish[] = [{ species: "kappa", spot: "bonghwa", chance: 0.01 }, { species: "yujin", spot: "brook", chance: 0.05, sale: 30 }];
export const EVENT_SEED = 0x6b617070; // 'kapp' — 다른 뽑기와 겹치지 않는 주사위
export const isEventFamily = (family: string | undefined): boolean => !!family && EVENT_FISH.some((e) => e.species === family);
export const eventOf = (family: string | undefined): EventFish | undefined => EVENT_FISH.find((e) => e.species === family);

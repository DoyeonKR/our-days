/** 이무기의 못 개체(2026-12-08) [사용자: "새로운 낚시터 … 특별한 물고기들이 잡히게 하지만 수조에 등록될 확률은 매우낮게 … 특별한 개체들이 서식하는 곳"]
 *  표만 둔다(import 없음 — aquarium · fishing · habits 가 펼쳐 넣는다, 순환 없이). 규칙은 lib/imugi.ts, 그림 프롬프트는 design/IMUGI-ART.md.
 *  `IMUGI_ON` 이 false 인 동안은 어디에도 안 들어간다 — 수조는 승인된 3D 모델이 있는 물고기만 그리고 도감 · 결과는 그림을 쓴다(그림 없이 켜면 빈 칸).
 *  2026-12-09 켰다[사용자: "지금 켜기"] — 백련 잉어 · 금비늘 쏘가리는 비단잉어 · 쏘가리 모델을 복사한 임시 모델(README §10.44). 시트가 오면 아래 1 · 2 로 같은 key 를 덮는다.
 *
 *  ── 켜는 순서(그림이 들어온 뒤 Claude 세션) ──
 *  1. design/IMUGI-ART.md 의 '받은 뒤' — 시트 8장 V4 빌드 · 검수 · promote(그림 24장 · GLB 24개), 배경 `public/fishing/spot_yongyeon.webp` · 부적 `charm_imugi.webp`.
 *  2. 그림 · 모델 목록: `aquaimages.ts`(FISH_IMAGE_KEYS — 어린 · 치어 포함), `aqua3d/glb.ts`(FISH_GLB), `aqua3d/prepared.ts`, `fishingimages.ts`(spot_yongyeon · charm_imugi).
 *  3. 여기 `IMUGI_ON = true` — 계열 표 · 몸길이 · 민물 · 습성 · 고정 담기 확률 · 못 입구가 함께 켜진다(imugi.test 가 켠 뒤의 모양을 미리 잰다).
 *  4. 서버: 새 migration(레포의 가장 큰 번호 다음)으로 `private.fish_family_ok` 목록에 여덟 key 를 더한다(serverguard.test 가 FAMILIES 와 견준다).
 *  5. 숫자 잠금(계열 · 폼 수) · README 갱신.
 */

/** 켜는 스위치(README §10.44) — 2026-12-09 켬 */
export const IMUGI_ON = true;

export type ImugiFamily = {
  key: string; name: string; grade: "영웅" | "전설" | "신화" | "태초";
  /** 계열 표 값(aquarium.ts 의 AquaFamily) */
  price: number; hours: number; minTank: number; size: number;
  /** 다 큰 몸길이(cm) */
  cm: number;
  /** 못에서 무는 무게(부적 솜씨로 귀한 쪽이 커진다 — imugi.ts 의 imugiWeights) */
  weight: number;
  /** 헤엄 습성을 빌릴 진짜 물고기(aqua3d/habits.ts 의 FISH_HABITS key) — 몸이 그 물고기를 바탕으로 지어졌다 */
  like: string;
  /** 바닥에 붙어 지내나(fishing.ts BOTTOM_FAMILIES) */
  bottom?: true;
};

export const IMUGI_FAMILIES: readonly ImugiFamily[] = [
  { key: "dokkaebi_ricefish", name: "도깨비불 송사리", grade: "영웅", price: 30500, hours: 232.5, minTank: 4, size: 14, cm: 6, weight: 30, like: "ricefish" },
  { key: "angae_catfish", name: "안개 메기", grade: "영웅", price: 31500, hours: 238, minTank: 4, size: 28, cm: 70, weight: 30, like: "catfish", bottom: true },
  { key: "yeouiju_goldfish", name: "여의주 금붕어", grade: "전설", price: 46700, hours: 295, minTank: 5, size: 22, cm: 28, weight: 12, like: "goldfish" },
  { key: "baengnyeon_koi", name: "백련 잉어", grade: "전설", price: 49000, hours: 304, minTank: 5, size: 30, cm: 80, weight: 12, like: "koi" },
  { key: "geumbi_mandarin", name: "금비늘 쏘가리", grade: "전설", price: 50800, hours: 309.8, minTank: 5, size: 28, cm: 60, weight: 12, like: "mandarin_fish", bottom: true },
  { key: "unmu_trout", name: "운무 산천어", grade: "신화", price: 58400, hours: 331.5, minTank: 5, size: 28, cm: 45, weight: 5, like: "masu_salmon" },
  { key: "sansin_sturgeon", name: "산신령 철갑상어", grade: "신화", price: 59750, hours: 335.2, minTank: 5, size: 36, cm: 220, weight: 5, like: "sturgeon", bottom: true },
  { key: "water_imugi", name: "이무기", grade: "태초", price: 140000, hours: 560, minTank: 6, size: 46, cm: 600, weight: 1.5, like: "eel", bottom: true },
];

/** 켜졌을 때만 — 다른 표가 펼쳐 넣는다 */
export const ACTIVE_IMUGI: readonly ImugiFamily[] = IMUGI_ON ? IMUGI_FAMILIES : [];
/** 못의 개체 — 알을 낳지 않고(2% 를 알로 건너뛰지 못하게) 잡아먹히지 않는다(어렵게 담은 것이 사라지지 않게). 켜기 전에도 같은 규칙(그때는 수조에 없다) */
export const IMUGI_KEYS: ReadonlySet<string> = new Set(IMUGI_FAMILIES.map((f) => f.key));
export const isImugiFamily = (family: string | undefined): boolean => !!family && IMUGI_KEYS.has(family);

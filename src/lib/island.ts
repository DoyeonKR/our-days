// "우리 섬" — 커플이 함께 키우는 지속형 공유 세계. 깊은 룰 엔진.
// ⚠ 순수 함수만: 상태→새 상태(입력 불변). 시간은 now(epoch ms) 주입 → 결정적·테스트가능·서버 JSONB 정합.
// 지연 시뮬레이션(lazy): 백그라운드 없음. 액션마다 tick(경과시간 감쇠/성장/가공/질병/스트릭)을 먼저 적용.
// 결정적 RNG: mulberry32(seed ^ rngCounter) — 두 사람이 같은 품질·질병·퀘스트 롤을 본다.
// 설계 근거: 타마고치 진화분기 · 스타듀/헤이데이 품질·계절·가공 · 동물의숲/네코아츠메 수집 · 유대 레이어.

import { type Season, kstDate, seasonOf } from "./kst.ts";
import { CARE_NAME, LINEAGES, LINEAGE_OF_FORM, type LineageWhy, lineageLabel, pickLineage } from "./lineages.ts";
import { UPPERS, mythicBeastOf } from "./uppers.ts";
import type { MergeRecord } from "./merge.ts";
import type { AquaState } from "./aquarium.ts";
import type { FishingState } from "./fishing.ts";
import { seasonAdd } from "./season.ts";

export const DAY_MS = 86_400_000;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const HOUR = 3_600_000;

// ── 단일 튜닝 소스 ──────────────────────────────────────────────
export const TUNING = {
  startCoins: 150,
  pet: {
    decay: { hunger: 35, happy: 20, energy: 25, clean: 30 }, // 하루당 감소
    action: {
      feed: { hunger: 30, xp: 8, cdH: 4, cost: 12 },
      play: { happy: 25, energy: -15, xp: 12, cdH: 3 },
      clean: { clean: 35, xp: 6, cdH: 6 },
      hug: { happy: 15, xp: 5, cdH: 2 },
      rest: { energy: 40, xp: 3, cdH: 8, sleepH: 2 }, // 재우면 sleepH 시간 동안 실제로 잠(공유 상태)
      medicine: { health: 50, xp: 10, cost: 50 },
    },
    // 직접 키운 작물로 밥주기 — 코인 먹이보다 포만/행복이 크고 무료(작물의 존재 이유). ★ 높을수록 보너스.
    // ★ 높을수록 '특별식' — careXp 가 별에 비례하고, ★cqStar 이상은 배부를 때도 '정성'으로 친다.
    // 농사(★5) → 펫 진화로 흐르는 유일한 통로라, 별을 올릴 이유가 코인 말고도 생긴다.
    /* ⚠ **작물 종류가 식에 들어가야 한다.** [사용자 리포트 2026-09-01 "지금 농작물의 차이가 없어"]
       1차판은 careXp = xp + xpBonus + xpPerStar×★ 였다 — 작물 키가 어디에도 안 쓰여서
       씨앗 10짜리 딸기와 씨앗 30·2.5일짜리 호박이 ★만 같으면 **완전히 같은 밥**이었다.
       판매가가 곧 등급이므로 거기서 '영양'을 파생한다(새 작물을 넣어도 표를 안 고쳐도 된다).
       상·하한으로 자르는 이유: 전설(판매가 360~420)은 자기 축(legendXp 등)이 따로 있어서,
       코인 축까지 먹으면 다른 전설이 죽는다(장비 퍽 축 규칙과 같은 이유). */
    cropFeed: {
      hunger: 42, happyBase: 5, happyPerStar: 2, xpBonus: 4, xpPerStar: 6, cqStar: 4,
      sellPerNutrition: 20, nutritionMin: 0.7, nutritionMax: 3.0,
    },
    // 쓰다듬기 보상 — 캐릭터를 터치(게이지 충전)하면 애정+소액 코인. 하루 캡으로 경제 보호.
    petting: { capDay: 10, coins: 5, happy: 4, xp: 3, bond: 2 },
    // 함께 놀기 — base 보상 + 플레이 세션(하트 탭) 합산 점수 보너스.
    // scoreForMax: 두 사람 점수 합이 이 값이면 보너스 만점(1인 세션 실측 상한 ~15 → 합 24면 충분히 도전적)
    coop: { happy: 40, xp: 12, bondXp: 15, cdH: 6, bonusHappyMax: 10, bonusBondMax: 10, scoreForMax: 24 },
    /** 개명 비용(하트) · 이름 길이 상한. 값이 붙어야 이름이 가벼워지지 않는다(renamePet 주석). */
    renameCost: 2000,
    nameMax: 12,
    sickChancePerDay: 0.15,
    // pristine: 모든 스탯이 이 값 이상이면 '완벽 관리'로 쳐서 정성(CQ perfect) + careXp 보너스.
    // 스탯이 만점이면 회복 여지가 0이라 케어가 '쿨다운만 태우는 행동'이 되던 막다른 길을 연다.
    cq: { start: 50, keep: 0.9, perfect: 10, routine: 6, neglect: 15, pristine: 90, pristineXp: 6 },
    evoLevel: { 1: 5, 2: 15, 3: 30, 4: 50, 5: 70, 6: 85, 7: 100, 8: 120 }, // 스테이지 진입 레벨
    // 케어XP 앵커(누적) → 레벨 파생(구간 선형)
    // 50→70 은 6,700 XP — 30→50(5,000)보다 길다. 신화는 최종형 컬렉션을 다 돌고도
    // 남는 사람의 여정이지, 지나가는 정거장이 아니다.
    lvlAnchors: [
      [1, 0],
      [5, 200],
      [15, 1050],
      [30, 3300],
      [50, 8300],
      [70, 15000],
      /* 70 위 세 구간(8,500 / 10,000 / 12,500)은 하루 170 careXp 기준 50·59·74일이다.
         ⚠ 앵커를 늘리면 Lv.70 에서 상한에 걸린 채 쌓이던 careXp 가 **소급 반영**된다
           (petLevel 은 마지막 앵커에서 고정되는데 careXp 는 상한이 없다). 신화형을 넣을 때도
           같은 일이 있었고 그때처럼 의도된 선물이다 — 진화 자체는 한 칸씩만 오른다.
         ⚠ 이 사다리에서 제일 만만한 조절 나사가 여기다. 짧게 하고 싶으면 이 세 줄만 낮춘다. */
      [85, 23500],
      [100, 33500],
      [120, 46000],
    ] as [number, number][],
    branch: {
      stage2Sunny: 70, stage2Cozy: 40, s3SunnyHi: 75, s3Hi: 60, s3MoodyHi: 55,
      s4Hi: 80, s4MaxNeglect: 2,
      // 신화 분기 — s5Hi 는 s4Hi 보다 높다(마지막 관문이 제일 좁아야 한다).
      // s5LionBond 8 = 함께 액션·선물·출석을 꾸준히 쌓아야 닿는 유대.
      s5Hi: 88, s5Mid: 55, s5LionBond: 8,
      /* 성장기(케어 스타일) — 1등이 2등보다 이 배수 이상 많아야 '손버릇'으로 인정한다.
         그보다 비슷하면 비슷하게 해 준 것들 중에서 생마다 돌린다(careStyle 참조).
         1.6 = 자주 여는 사람이 전부 눌렀을 때 안기(2h)가 놀기(3h)를 앞서는 비율(1.5)보다 크다. */
      styleMargin: 1.6,
      /* 중간형(stage 3) — 가장 많이 한 돌봄의 몫이 이 이상이면 '한 가지에 집중' 갈래.
         다섯 액션을 고루 하면 0.2 라 그 두 배. 정성(CQ)이 아니라 **방식**으로 가른다 —
         CQ 로 가르면 잘 키운 사람은 영원히 한쪽 종만 본다(고양이 쏠림의 거울상). */
      focusHi: 0.4,
      /* 사신(stage 6) — 축별 '이 축을 팠다' 기준. **값이 아니라 이 값으로 나눈 비율**을
         비교한다(divineDirection 참조). 넷이 비슷한 무게가 되도록 고른 값이다:
         농사 18 은 무등산수박 게이트(14)보다 높고 상한(20) 바로 아래, 사냥 60 은 후반,
         장비 12 는 15종 중 슬롯마다 네 번째 단계까지 모은 셈, 평점 900 은 분위기 만점(1200)의 75%.
         (백호 축은 원래 보글보글 최고 스테이지(20)였다 — 2026-09-24 게임을 빼면서 金(쇠붙이 = 무장)에
          맞는 히어로 장비로 옮겼다. 다 모으면 15/12 = 1.25 라 농사를 끝까지 판 계정(20/18)도 넘을 수 있다.) */
      s6Full: { farm: 18, hunt: 60, gear: 12, rating: 900, bond: 20, streak: 60, dex: 40, level: 50 },
      /** 어느 축도 이 비율에 못 미치면 '그 외' = 현무. 분기를 닫는 바닥값. */
      s6MinRatio: 0.5,
      /** 천수(stage 7) — 박물관에 모은 서로 다른 폼 수. 봉황은 다시 태어나는 새다. */
      s7PhoenixMuseum: 8,
      /** 천수 새 갈래 — 유대 레벨(삼족오) · 출석 연속일(천록). 봉황(박물관)이 먼저다. */
      s7Bond: 14, s7Streak: 60,
      /** 황룡(8) — 박물관에 이만큼 모으면 홍룡. */
      s8Museum: 12,
    },
  },
  farm: {
    // 2026-11-11 경제 리뷰: ★5 7.0 → 4.2 · ★4 4.0 → 3.2(단조 유지). 파종기가 다시 심어 ★5 밭이 손 없이 돌아
    // 정원 수입이 플레이 시간과 거의 무관했다(대충 하는 커플도 수확만 하루 약 6,700). ★1~3 은 그대로.
    // ★5 를 4.0 이 아니라 4.2 로 둔 것: 이 배수가 전설 작물 먹이기(legendXp × ★배수)에도 걸려, 4.0 이면
    // 무등산수박이 '그냥 매일 케어'보다 느려진다(food.test · watermelon.test — 전설의 값어치 잠금).
    starMult: { 1: 1.0, 2: 1.6, 3: 2.5, 4: 3.2, 5: 4.2 } as Record<number, number>,
    starCut: [45, 70, 90, 110], // ★2/3/4/5 임계
    quality: {
      base: 20, perSkill: 3, watered: 25, inSeason: 15,
      fertGold: 40,
      fertStep: [18, 12, 8], // 비료 누적 1/2/3개째 품질 기여(체감보상 감소)
      rainbow: 12, // 무지개 날씨 수확 보너스
      rngMax: 12, // 운의 폭(20→12) — 플레이어 결정(비료)이 별을 지배하게
    },
    fertStackMax: 3, // 밭당 일반 비료 누적 한도
    companionCap: 16, // 밭 궁합 품질 가산 상한(한 칸이 여러 이웃과 맞아도 여기까지)
    fertSpeedPerStack: 0.08, // 비료 1단계당 성장 가속(막대가 눈앞에서 전진)
    goldSpeed: 0.2, // 골드비료 성장 가속
    speedCap: 0.36, // 성장 가속 상한
    // 한 번에 여러 칸을 수확하면 붙는 콤보 배수(2칸째부터). "모두 수확"의 손맛.
    harvestCombo: { perPlot: 0.08, max: 0.6 },
    // 풍년 — 수확 시 확률로 수확량 2배(결정적 rng, 순수 상방)
    bumperChance: 0.12,
    luckyChance: 0.08, // 행운의 두둑(심기 시 슬롯머신)
    luckyScore: 18, // 행운의 두둑 품질 보너스
    // 가공품 수령 3택 — 팔기(코인) / 펫 간식(진화) / 선물(유대). 전부 ★에 비례.
    // 공방이 '코인 자판기'에서 '무엇에 쓸까'를 고르는 곳이 된다.
    /* ⚠ **요리는 재료를 그냥 먹이는 것보다 반드시 강해야 한다.**
       [사용자 리포트 2026-09-01 "음식도 만들면 더욱 엄청난 능력치를 갖고"]
       1차판은 간식 careXp 가 `20 + 12×★` 고정이라 **제품 종류와 무관**했다. 결과가 거꾸로였다:
       와인(포도 4개 + 3일) 간식 = 80 인데, 그 포도 4개를 그냥 먹이면 168 이다.
       요리할수록 88 을 잃고 3일을 더 쓴다 → 공방이 코인 전용 창구가 됐다.
       이제 보상은 **레시피에서 파생**한다(recipeRawXp × cookMult). 재료가 비쌀수록 요리도 세다.
       cookMult 1.5 = 요리의 값어치. 1.0 이하로 내리면 위 버그가 그대로 돌아온다 —
       food.test.ts 가 '요리 > 재료 합'을 전 제품에 대해 잠근다. */
    craftUse: {
      cookMult: 1.5, giftMult: 0.4, treatHappy: 26, treatHunger: 34,
    },
    waterSpeed: 1.5,
    offSeasonSpeed: 0.5,
    offSeasonYield: 0.6,
    skillMax: 20,
    star5MinSkill: 12,
    // 확장 비용(각 +2칸, 4→24). 2026-08-07 ×2 — 사냥 수입이 붙어 예전 값은 하루면 다 찼다.
    plotBatches: [400, 900, 1800, 3200, 6000, 10000, 16000, 24000, 36000, 52000],
    startPlots: 4,
    // 스프링클러 3단계 — 촉촉한 밭의 성장 가속(기본 waterSpeed 1.5 대신)
    waterSpeedMax: 1.75,
    fertilizer: 60,
    goldFertilizer: 320,
  },
  island: {
    maxLevel: 40,
    ratingTiers: { bronze: 0, silver: 200, gold: 500, diamond: 1000, royal: 2000 },
    // 섬 분위기(꾸밀수록 상승) — 펫 행복 감쇠를 최대 ambienceMaxPerk 만큼 완화. 꾸미기의 실질 보상.
    ambienceRatingFull: 1200,
    ambienceMaxPerk: 0.35,
    decorJoy: 4, // 새 장식을 놓으면 펫이 좋아함(즉시 행복 +)
    // 오늘의 위시 장식 — 펫이 매일 다른 장식을 갖고 싶어함(꾸미기에 '오늘의 이유'를 만드는 장치)
    wish: { coins: 30, happy: 10, xp: 8 },
    // 이웃 조합 — 처음 발견할 때만 보상(재조립 파밍 방지). 평점 가산은 성립 중인 동안 계속.
    combo: { firstCoins: 45, happy: 6, xp: 12 },
    // 손님 — 발견한 조합 소문을 듣고 하루 한 명. 평점이 높을수록 선물이 커진다.
    guest: { coins: 40, per: 20, bonusMax: 80, happy: 12, xp: 10, bondXp: 6 },
  },
  bond: {
    maxLevel: 20,
    xp: { coop: 15, gift: 10, bothLogin: 20, note: 8, dday: 100 },
    giftCapDay: 3,
  },
  streak: { graceH: 48, cycle: [20, 30, 40, 50, 80, 100, 150] },
  visit: { daily: 25, together: 60 },
  dday: { per100: 50 },
};
export const xpForIslandLevel = (n: number): number => Math.round(100 * n ** 1.6);
export const xpForBondLevel = (n: number): number => Math.round(150 * n ** 1.4);
export const skillXpFor = (n: number): number => Math.round(100 * n ** 1.5);

// ── 계절 ────────────────────────────────────────────────────────
export type { Season };
export { seasonOf }; // 단일 소스(lib/kst) 재수출 — 기존 import 경로 유지
export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];
export const SEASON_LABEL: Record<Season, string> = {
  spring: "봄 🌸",
  summer: "여름 🎆",
  autumn: "가을 🍂",
  winter: "겨울 ❄️",
};

// ── 작물 ────────────────────────────────────────────────────────
export type CropKey =
  | "strawberry" | "carrot" | "tomato" | "corn"
  | "pumpkin" | "grape" | "cabbage" | "mushroom" | "watermelon"
  | "heavenpeach" | "yeongji"
  // 2026-09-23 확장 16종(계절마다 넷)
  | "potato" | "pea" | "lettuce" | "tea"
  | "pepper" | "cucumber" | "eggplant" | "blueberry"
  | "rice" | "sweetpotato" | "apple" | "chestnut"
  | "radish" | "spinach" | "tangerine" | "wheat";
export type Crop = {
  key: CropKey; name: string; emoji: string;
  growDays: number; seed: number; sell: number; season: Season;
  /** 심으려면 필요한 **농사 스킬**. 없으면 0(누구나). 최고 난도 작물을 표현하는 유일한 게이트. */
  minSkill?: number;
  /** **한 번에 한 칸만** 기를 수 있다(귀한 품종). 밭을 늘려도 물량으로 밀 수 없게 만든다. */
  unique?: boolean;
  /** 먹였을 때 얹히는 **히어로 경험치**(★배수 적용). 전설 작물만 갖는다.
   *  [사용자 요청 2026-08-05 "전설급인데 효과가 미미함 … 히어로 경험치로"]
   *  판매가만 높으면 결국 코인이라 다른 작물과 같은 축이다. 이 값이 있어야
   *  "팔까(코인) vs 먹일까(진화)" 라는 **다른 축의 선택**이 생긴다. */
  legendXp?: number;
  /** 먹였을 때 얹히는 **유대 XP**(★배수 적용) — 천도복숭아. 전설마다 축이 달라야
   *  '어느 전설을 기를까'가 선택이 된다(같은 축이면 최고 하나만 남는다). */
  legendBond?: number;
  /** 먹이면 **완치 + 스탯 대회복 + 정성(CQ) 보정** — 불로초. 숫자 축이 아니라 상태 축. */
  legendHeal?: boolean;
  /** **다시 열리는 작물**(과일나무·차·고추) — 첫 수확 뒤 뽑지 않고 times 번 더 딴다.
   *  재수확 한 번은 days 일. 씨앗이 비싼 대신 다시 심는 손이 줄어든다(돈이 아니라 편의).
   *  ⚠ 하루 수익은 일반 작물과 같은 대역(판매가/성장일 ≈ 18~24)에 맞췄다 — 재수확을 돈으로
   *    갚으면 다른 작물이 전부 죽는다. */
  regrow?: { times: number; days: number };
  /** 씨앗 가게 분류. 없으면 채소. */
  cat?: CropCat;
};
export type CropCat = "veg" | "fruit" | "grain" | "herb";
export const CROP_CAT_LABEL: Record<CropCat, string> = { veg: "채소", fruit: "과일", grain: "곡식", herb: "잎·차" };
export const CROPS: Crop[] = [
  { key: "strawberry", name: "딸기", emoji: "🍓", growDays: 1.0, seed: 10, sell: 18, season: "spring" },
  { key: "carrot", name: "당근", emoji: "🥕", growDays: 0.75, seed: 8, sell: 14, season: "spring" },
  { key: "tomato", name: "토마토", emoji: "🍅", growDays: 1.5, seed: 15, sell: 28, season: "summer" },
  { key: "corn", name: "옥수수", emoji: "🌽", growDays: 2.0, seed: 20, sell: 38, season: "summer" },
  { key: "pumpkin", name: "호박", emoji: "🎃", growDays: 2.5, seed: 30, sell: 60, season: "autumn" },
  { key: "grape", name: "포도", emoji: "🍇", growDays: 2.0, seed: 25, sell: 45, season: "autumn" },
  { key: "cabbage", name: "양배추", emoji: "🥬", growDays: 1.5, seed: 18, sell: 32, season: "winter" },
  { key: "mushroom", name: "버섯", emoji: "🍄", growDays: 1.0, seed: 12, sell: 22, season: "winter" },
  /* 무등산수박 — 이 게임의 **전설 작물**. [사용자 요청 2026-08-05 "전설급인데 효과가 미미함.
     더욱 비싸고 더욱 만들기 힘들게 … 그만큼의 효과를 히어로 경험치로"]
     난도를 네 방향에서 건다(숫자만 올리면 '비싼 호박'이지 전설이 아니다):
      · 농사 스킬 **14** 이상 — 작물 중 유일한 스킬 게이트. ★5 요건(12)보다도 높다
      · 성장 **6일** — 그다음으로 긴 호박(2.5일)의 2.4배
      · 씨앗 **400** — 그다음(호박 30)의 13배. 실패하면 손해가 크다
      · **한 번에 한 칸만**(unique) — 밭을 24칸까지 늘려도 물량으로 밀 수 없다
     보상도 두 축으로 갈린다:
      · 팔면 420(★5 면 2,940) — 여전히 최고 수입
      · **먹이면 히어로 경험치 90×★배수**(★5 면 630). 일반 작물 먹이기가 42 인 것과 비교하면 15배.
        진화 레벨 50 까지가 누적 8,300 이니, 전설 수박 ★5 는 그 **7.6%** 를 한 번에 준다.
     둘 다는 못 갖는다 — 그게 이 작물의 핵심이다. */
  {
    key: "watermelon", name: "무등산수박", emoji: "🍉",
    growDays: 6.0, seed: 400, sell: 420, season: "summer",
    /* legendXp 90 → 220 [사용자 리포트 2026-09-01 "전설급 농작물이면 훨씬 좋은 값어치를"].
       90 이면 ★5 가 672 careXp 인데 성장 6일 + unique(한 칸)이라 **하루 112** 다.
       그냥 매일 케어만 해도 대략 170/day 이 나온다 — 전설이 일상보다 느렸다.
       220 이면 ★5 = 1,666(=하루 278)로 확실히 앞선다. 진화 한 관문(8,500)의 20% 다. */
    minSkill: 14, unique: true, legendXp: 220,
  },
  /* 전설 작물 확장 [사용자 요청 2026-08-11 "전설속 식물이나 과일찾아서 전설 등급 더"].
     수박의 4중 난도 문법(스킬 게이트·긴 성장·비싼 씨앗·unique)을 따르되,
     **보상 축이 서로 다르다** — 수박=히어로XP / 복숭아=유대 / 불로초=치유·정성.
     같은 축이면 최고 하나만 남고 나머지는 죽는다(장비 퍽 축 규칙과 동일).

     · 천도복숭아 — 서왕모의 반도(蟠桃). 동방삭이 훔쳐 먹고 삼천갑자를 살았다는
       그 복숭아다. 하늘의 과일이라 **둘의 유대**로 돌아온다(나눠 먹는 복숭아).
     · 불로초 — 진시황이 서복을 보내 찾던 영지(靈芝). 약재의 왕이라
       **완치 + 대회복 + 정성(CQ) 보정** — 신화 진화(CQ 게이트)를 앞둔 펫의 영약. */
  {
    key: "heavenpeach", name: "천도복숭아", emoji: "🍑",
    growDays: 3.5, seed: 280, sell: 360, season: "spring",
    minSkill: 13, unique: true, legendBond: 34, // 14 → 34 (수박과 같은 비율로 상향)
  },
  {
    key: "yeongji", name: "불로초", emoji: "🌰",
    growDays: 4.0, seed: 320, sell: 390, season: "autumn",
    minSkill: 13, unique: true, legendHeal: true,
  },
  /* ── 2026-09-23 확장 16종 [사용자 요청 "더 많은 농작물, 요리들 그걸로 할 수 있는것들이 더 많아져야해"]
     계절마다 넷. 숫자만 다른 작물을 늘리는 게 아니라 **쓰임새**가 갈리게 골랐다 —
     밀→밀가루→빵, 벼→떡·김밥, 고추→김치·고추장, 차→녹차·라떼처럼 공방의 단계 요리 재료다.
     ⚠ 스킬 게이트를 달지 않는다 — 게이트는 전설의 표식이다(watermelon.test 계약).
     ⚠ 하루 수익(판매가 ÷ 성장일)은 기존 8종과 같은 18~24 대역. 새 작물이 더 벌면 옛 작물이 죽는다. */
  // 봄
  { key: "potato", name: "감자", emoji: "🥔", growDays: 0.75, seed: 9, sell: 15, season: "spring" },
  { key: "pea", name: "완두콩", emoji: "🫛", growDays: 1.0, seed: 12, sell: 20, season: "spring" },
  { key: "lettuce", name: "상추", emoji: "🥬", growDays: 0.5, seed: 6, sell: 10, season: "spring", cat: "herb" },
  { key: "tea", name: "녹차", emoji: "🍵", growDays: 1.5, seed: 30, sell: 22, season: "spring", cat: "herb", regrow: { times: 3, days: 1.0 } },
  // 여름
  { key: "pepper", name: "고추", emoji: "🌶️", growDays: 1.25, seed: 18, sell: 24, season: "summer", regrow: { times: 2, days: 1.25 } },
  { key: "cucumber", name: "오이", emoji: "🥒", growDays: 1.0, seed: 12, sell: 20, season: "summer" },
  { key: "eggplant", name: "가지", emoji: "🍆", growDays: 1.5, seed: 18, sell: 30, season: "summer" },
  { key: "blueberry", name: "블루베리", emoji: "🫐", growDays: 2.0, seed: 36, sell: 28, season: "summer", cat: "fruit", regrow: { times: 3, days: 1.25 } },
  // 가을
  { key: "rice", name: "벼", emoji: "🍚", growDays: 2.0, seed: 20, sell: 36, season: "autumn", cat: "grain" },
  { key: "sweetpotato", name: "고구마", emoji: "🍠", growDays: 1.5, seed: 16, sell: 28, season: "autumn" },
  { key: "apple", name: "사과", emoji: "🍎", growDays: 3.0, seed: 60, sell: 40, season: "autumn", cat: "fruit", regrow: { times: 3, days: 1.5 } },
  { key: "chestnut", name: "밤", emoji: "🌰", growDays: 2.5, seed: 30, sell: 50, season: "autumn", cat: "fruit" },
  // 겨울
  { key: "radish", name: "무", emoji: "⚪", growDays: 1.25, seed: 14, sell: 24, season: "winter" },
  { key: "spinach", name: "시금치", emoji: "🌿", growDays: 0.75, seed: 10, sell: 16, season: "winter", cat: "herb" },
  { key: "tangerine", name: "귤", emoji: "🍊", growDays: 2.5, seed: 48, sell: 34, season: "winter", cat: "fruit", regrow: { times: 3, days: 1.5 } },
  { key: "wheat", name: "밀", emoji: "🌾", growDays: 2.0, seed: 18, sell: 34, season: "winter", cat: "grain" },
];
/** 작물 분류 — 표에 없으면 채소, 기존 과일은 여기서 붙인다(표를 안 고치고 분류만 얹는다). */
const FRUIT_KEYS = new Set<CropKey>(["strawberry", "grape", "watermelon", "heavenpeach"]);
export const cropCat = (c: Crop): CropCat => c.cat ?? (FRUIT_KEYS.has(c.key) ? "fruit" : c.key === "corn" ? "grain" : "veg");
export const cropOf = (k: CropKey): Crop => CROPS.find((c) => c.key === k)!;

// ── 가공품(워크숍) ──────────────────────────────────────────────
// 게이트는 **농사 스킬**(minSkill) — 섬 레벨은 꾸미기/펫에서 오르므로 농부의 노력이 공방을 연다.
// (구: minLevel 6~10 이 섬 Lv.3·농사 Lv.5 플레이어를 잠긴 빈 화면에 가뒀던 원인)
export type ProductKey =
  | "jam" | "juice" | "pie" | "pickles" | "wine" | "popcorn" | "soup" | "salad"
  | "melonpunch" | "peachwine" | "elixir"
  // 2026-09-23 확장 — 중간 재료 3 + 요리 20
  | "flour" | "ricecake" | "gochujang"
  | "kimchi" | "bibimbap" | "gimbap" | "tteokbokki" | "hobakjuk" | "gamjajeon" | "muguk" | "ssambap"
  | "sikhye" | "makgeolli" | "gunbam" | "goguma"
  | "bread" | "applepie" | "citrustea" | "berryjam" | "greentea" | "applejuice" | "ratatouille" | "peasoup"
  // 2026-09-23 생산 재료(꿀·달걀·우유) 요리 9
  | "cheese" | "pancake" | "cake" | "pudding" | "latte" | "mattang" | "yakbap" | "omurice" | "pizza";
/* ── 생산 재료(2026-09-23) ──────────────────────────────────────
 * 벌통·닭장·젖소(꾸미기 생산 장식)가 시간마다 만드는 재료. 작물처럼 **창고(barn)** 에 쌓이고
 * 공방 레시피의 재료가 된다(팬케이크·케이크·라떼…). 꾸미기가 '놓으면 평점'에서 끝나지 않고
 * **공방으로 이어지게** 하는 다리다. */
export type GoodsKey = "honey" | "egg" | "milk";
export type Goods = { key: GoodsKey; name: string; emoji: string; sell: number; producer: string };
export const GOODS: Goods[] = [
  { key: "honey", name: "꿀", emoji: "🍯", sell: 40, producer: "beehive" },
  { key: "egg", name: "달걀", emoji: "🥚", sell: 20, producer: "henhouse" },
  { key: "milk", name: "우유", emoji: "🥛", sell: 25, producer: "cowshed" },
];
export const isGoodsKey = (k: string): k is GoodsKey => GOODS.some((g) => g.key === k);
export const goodsOf = (k: GoodsKey): Goods => GOODS.find((g) => g.key === k)!;
/** 레시피 분류(레시피북 칩). */
export type DishCat = "basic" | "korean" | "bakery" | "dessert" | "drink" | "ingredient" | "legend";
export const DISH_CAT_LABEL: Record<DishCat, string> = {
  basic: "기본", korean: "한식", bakery: "베이커리", dessert: "디저트", drink: "음료", ingredient: "재료", legend: "전설",
};
/* ── 요리 효과(버프) ─────────────────────────────────────────────
 * [2026-09-23] 요리를 먹이면(간식) 섬에 **효과**가 붙는다. 예전 공방의 결과물은 팔기·성장·유대 셋뿐이라
 * 무엇을 만들든 결국 같은 숫자 셋 중 하나였다 — "그걸로 할 수 있는 것"이 없었다.
 * 지금은 요리마다 쓰임이 갈린다: 녹차는 농사 품질, 김밥은 낚시, 빵은 장사, 막걸리는 잔치(유대).
 *
 * ⚠ 효과는 **지속형**(until 까지 켜짐)과 **즉시형**(먹는 순간 한 번) 둘뿐이다. 지속형은 **적용 시점에
 *   켜져 있는지만** 본다(수확 품질·풍년·판매·성장·유대 — 전부 '그 순간'의 행동이다). 예외는 사냥 —
 * ⚠ 같은 효과를 다시 먹으면 **쌓이지 않고 갱신**된다(더 긴 쪽·더 센 쪽). 쌓이면 요리 몇 개로 끝없이 민다. */
export type BuffKind = "quality" | "bumper" | "sell" | "care" | "bond" | "hunt";
export type DishEffect =
  | { kind: BuffKind; amount: number; hours: number }
  | { kind: "rush"; hours: number } // 자라는 밭 전부를 hours 만큼 앞당긴다
  | { kind: "restore"; amount: number }; // 펫 기력·청결·건강·행복 +amount
export const BUFF_LABEL: Record<BuffKind | "rush" | "restore", { name: string; emoji: string; unit: string }> = {
  quality: { name: "맑은 정신", emoji: "🍵", unit: "수확 품질 +" },
  bumper: { name: "풍년 기운", emoji: "🌾", unit: "풍년 확률 +" },
  sell: { name: "장사 수완", emoji: "💰", unit: "판매 수익 +" },
  care: { name: "든든함", emoji: "🍚", unit: "성장 경험치 +" },
  bond: { name: "잔치", emoji: "🎉", unit: "유대 경험치 +" },
  hunt: { name: "도시락 힘", emoji: "⚔️", unit: "낚시 힘 +" },
  rush: { name: "성장 촉진", emoji: "⏩", unit: "자라는 밭 " },
  restore: { name: "보양", emoji: "💪", unit: "기력·청결·건강 +" },
};
/** 효과 한 줄 설명 — 레시피북·창고·수령 버튼이 **같은 문장**을 쓴다(★ 반영 전 기본값). */
export function effectText(e: DishEffect): string {
  const l = BUFF_LABEL[e.kind];
  if (e.kind === "rush") return `${l.emoji} ${l.unit}${e.hours}시간 앞당김`;
  if (e.kind === "restore") return `${l.emoji} ${l.unit}${e.amount}`;
  const pct = e.kind === "quality" ? `${e.amount}` : `${e.amount}%`;
  return `${l.emoji} ${l.unit}${pct} · ${e.hours}시간`;
}
export type Product = {
  key: ProductKey; name: string; emoji: string;
  /** 재료 — 작물 키 **또는 다른 제품 키**(단계 요리: 밀→밀가루→빵). 작물·재료는 창고, 제품은 찬장에서 꺼낸다. */
  recipe: Partial<Record<string, number>>; days: number; sell: number; minSkill: number;
  cat?: DishCat;
  /** 먹였을 때(간식) 붙는 효과. 재료(밀가루 등)·전설 요리는 없다 — 전설은 자기 축이 있다. */
  effect?: DishEffect;
};
export const PRODUCTS: Product[] = [
  { key: "soup", name: "야채수프", emoji: "🍲", recipe: { carrot: 2, mushroom: 1 }, days: 0.25, sell: 70, minSkill: 2, cat: "basic", effect: { kind: "restore", amount: 20 } },
  { key: "jam", name: "딸기잼", emoji: "🍯", recipe: { strawberry: 2 }, days: 0.5, sell: 90, minSkill: 2, cat: "dessert", effect: { kind: "sell", amount: 15, hours: 6 } },
  { key: "popcorn", name: "팝콘", emoji: "🍿", recipe: { corn: 2 }, days: 0.25, sell: 100, minSkill: 2, cat: "dessert", effect: { kind: "hunt", amount: 30, hours: 6 } },
  { key: "salad", name: "샐러드", emoji: "🥗", recipe: { tomato: 2, cabbage: 1, carrot: 1 }, days: 0.5, sell: 120, minSkill: 3, cat: "basic", effect: { kind: "care", amount: 20, hours: 6 } },
  // sell 110 → 190 (2026-09-23): 포도 3개(135)보다 싸서 **만들수록 손해**였다(workshop2.test 가 잡았다)
  { key: "juice", name: "포도주스", emoji: "🧃", recipe: { grape: 3 }, days: 0.5, sell: 190, minSkill: 4, cat: "drink", effect: { kind: "rush", hours: 2 } },
  { key: "pickles", name: "피클", emoji: "🥫", recipe: { cabbage: 2 }, days: 0.75, sell: 130, minSkill: 4, cat: "basic", effect: { kind: "bumper", amount: 10, hours: 6 } },
  { key: "pie", name: "호박파이", emoji: "🥧", recipe: { pumpkin: 2 }, days: 1, sell: 220, minSkill: 6, cat: "bakery", effect: { kind: "sell", amount: 20, hours: 6 } },
  { key: "wine", name: "와인", emoji: "🍷", recipe: { grape: 4 }, days: 3, sell: 600, minSkill: 9, cat: "drink", effect: { kind: "bond", amount: 40, hours: 12 } },
  /* 전설 요리 [사용자 요청 2026-09-01 "음식도 만들면 더욱 엄청난 능력치를"].
     전설 작물의 두 번째 쓸모다 — 팔까 / 먹일까 였던 선택에 **요리할까**가 붙는다.
     축은 새로 만들지 않는다. recipeLegend 가 재료의 전설 축(수박=히어로XP · 복숭아=유대 ·
     불로초=치유)을 그대로 물려받아 cookMult 만큼 증폭한다 — 표를 둘로 나누면 어긋난다.
     ⚠ 그래서 재료는 **전설 작물 1개**다. 2개를 요구하면 unique(한 칸) 때문에 12일이 걸린다. */
  { key: "melonpunch", name: "수박화채", emoji: "🍧", recipe: { watermelon: 1 }, days: 1, sell: 1800, minSkill: 14, cat: "legend" },
  { key: "peachwine", name: "천도주", emoji: "🍶", recipe: { heavenpeach: 1 }, days: 1.5, sell: 1500, minSkill: 13, cat: "legend" },
  { key: "elixir", name: "불로장생탕", emoji: "🍵", recipe: { yeongji: 1 }, days: 2, sell: 1600, minSkill: 13, cat: "legend" },
  /* ── 2026-09-23 확장 [사용자 요청 "더 많은 요리들 그걸로 할 수 있는것들이 더 많아져야해"] ──
     · **중간 재료**(밀가루·떡·고추장) — 그 자체로는 약하지만 다른 요리의 재료가 된다(단계 요리).
       재료는 효과가 없다. 먹여도 되지만 그러라고 만든 게 아니다.
     · 판매가는 **재료 판매가 합의 1.4~1.8배** + 시간 값. 요리가 재료보다 덜 벌면 공방이 죽는다.
     · 효과는 요리의 성격을 따라 갈랐다 — 차=맑은 정신(품질) · 도시락=낚시 · 빵=장사 · 술=잔치 · 국=보양. */
  // 중간 재료
  { key: "flour", name: "밀가루", emoji: "🥣", recipe: { wheat: 2 }, days: 0.25, sell: 95, minSkill: 2, cat: "ingredient" },
  { key: "ricecake", name: "가래떡", emoji: "🍡", recipe: { rice: 2 }, days: 0.5, sell: 100, minSkill: 3, cat: "ingredient" },
  { key: "gochujang", name: "고추장", emoji: "🫙", recipe: { pepper: 2, rice: 1 }, days: 1, sell: 130, minSkill: 4, cat: "ingredient" },
  // 한식
  { key: "kimchi", name: "김치", emoji: "🥬", recipe: { cabbage: 1, radish: 1, pepper: 1 }, days: 1, sell: 140, minSkill: 3, cat: "korean", effect: { kind: "bumper", amount: 15, hours: 6 } },
  { key: "bibimbap", name: "비빔밥", emoji: "🍲", recipe: { rice: 1, spinach: 1, carrot: 1, eggplant: 1 }, days: 0.5, sell: 160, minSkill: 4, cat: "korean", effect: { kind: "care", amount: 30, hours: 6 } },
  { key: "gimbap", name: "김밥", emoji: "🍙", recipe: { rice: 1, spinach: 1, carrot: 1, cucumber: 1 }, days: 0.5, sell: 150, minSkill: 4, cat: "korean", effect: { kind: "hunt", amount: 40, hours: 6 } },
  { key: "tteokbokki", name: "떡볶이", emoji: "🍢", recipe: { ricecake: 1, gochujang: 1, cabbage: 1 }, days: 0.5, sell: 330, minSkill: 6, cat: "korean", effect: { kind: "hunt", amount: 60, hours: 6 } },
  { key: "hobakjuk", name: "호박죽", emoji: "🥣", recipe: { pumpkin: 1, rice: 1 }, days: 0.5, sell: 150, minSkill: 3, cat: "korean", effect: { kind: "restore", amount: 35 } },
  { key: "gamjajeon", name: "감자전", emoji: "🥞", recipe: { potato: 3 }, days: 0.25, sell: 80, minSkill: 2, cat: "korean", effect: { kind: "restore", amount: 25 } },
  { key: "muguk", name: "뭇국", emoji: "🍜", recipe: { radish: 1, mushroom: 1 }, days: 0.25, sell: 80, minSkill: 2, cat: "korean", effect: { kind: "restore", amount: 30 } },
  { key: "ssambap", name: "쌈밥", emoji: "🥬", recipe: { lettuce: 2, rice: 1, pepper: 1 }, days: 0.25, sell: 130, minSkill: 3, cat: "korean", effect: { kind: "care", amount: 25, hours: 6 } },
  { key: "sikhye", name: "식혜", emoji: "🥤", recipe: { rice: 2 }, days: 1, sell: 130, minSkill: 3, cat: "drink", effect: { kind: "bond", amount: 25, hours: 12 } },
  { key: "makgeolli", name: "막걸리", emoji: "🍶", recipe: { rice: 3 }, days: 2, sell: 260, minSkill: 8, cat: "drink", effect: { kind: "bond", amount: 50, hours: 12 } },
  { key: "gunbam", name: "군밤", emoji: "🌰", recipe: { chestnut: 2 }, days: 0.25, sell: 140, minSkill: 3, cat: "dessert", effect: { kind: "hunt", amount: 25, hours: 6 } },
  { key: "goguma", name: "군고구마", emoji: "🍠", recipe: { sweetpotato: 2 }, days: 0.25, sell: 90, minSkill: 2, cat: "dessert", effect: { kind: "care", amount: 15, hours: 6 } },
  // 베이커리
  { key: "bread", name: "식빵", emoji: "🍞", recipe: { flour: 2 }, days: 0.5, sell: 260, minSkill: 5, cat: "bakery", effect: { kind: "sell", amount: 20, hours: 6 } },
  { key: "applepie", name: "사과파이", emoji: "🥧", recipe: { flour: 1, apple: 2 }, days: 1, sell: 280, minSkill: 6, cat: "bakery", effect: { kind: "sell", amount: 30, hours: 6 } },
  // 디저트·음료
  { key: "citrustea", name: "귤청", emoji: "🍊", recipe: { tangerine: 3 }, days: 1, sell: 170, minSkill: 4, cat: "drink", effect: { kind: "rush", hours: 3 } },
  { key: "berryjam", name: "블루베리잼", emoji: "🫐", recipe: { blueberry: 2 }, days: 0.5, sell: 100, minSkill: 3, cat: "dessert", effect: { kind: "quality", amount: 8, hours: 6 } },
  { key: "greentea", name: "녹차", emoji: "🍵", recipe: { tea: 2 }, days: 0.25, sell: 80, minSkill: 2, cat: "drink", effect: { kind: "quality", amount: 10, hours: 6 } },
  { key: "applejuice", name: "사과주스", emoji: "🧃", recipe: { apple: 2 }, days: 0.25, sell: 120, minSkill: 3, cat: "drink", effect: { kind: "rush", hours: 2 } },
  // 기본
  { key: "ratatouille", name: "라따뚜이", emoji: "🍛", recipe: { eggplant: 1, tomato: 1, pumpkin: 1 }, days: 0.5, sell: 190, minSkill: 5, cat: "basic", effect: { kind: "quality", amount: 12, hours: 6 } },
  { key: "peasoup", name: "완두콩수프", emoji: "🥣", recipe: { pea: 2, potato: 1 }, days: 0.25, sell: 95, minSkill: 2, cat: "basic", effect: { kind: "restore", amount: 25 } },
  /* 생산 재료(꿀·달걀·우유)가 들어가는 요리 — 꾸미기의 벌통·닭장·젖소가 있어야 만든다.
     ⚠ 주문 게시판은 생산 장식이 없으면 이 요리들을 주문하지 않는다(recipeFeasible). */
  { key: "cheese", name: "치즈", emoji: "🧀", recipe: { milk: 2 }, days: 1, sell: 90, minSkill: 3, cat: "ingredient" },
  { key: "pancake", name: "팬케이크", emoji: "🥞", recipe: { flour: 1, egg: 1, milk: 1, honey: 1 }, days: 0.5, sell: 260, minSkill: 5, cat: "bakery", effect: { kind: "care", amount: 35, hours: 6 } },
  { key: "cake", name: "딸기케이크", emoji: "🍰", recipe: { flour: 1, strawberry: 2, egg: 1, milk: 1 }, days: 1, sell: 320, minSkill: 7, cat: "bakery", effect: { kind: "bond", amount: 60, hours: 12 } },
  { key: "pudding", name: "푸딩", emoji: "🍮", recipe: { egg: 2, milk: 1, honey: 1 }, days: 0.5, sell: 170, minSkill: 4, cat: "dessert", effect: { kind: "quality", amount: 14, hours: 6 } },
  { key: "latte", name: "녹차라떼", emoji: "🍵", recipe: { tea: 1, milk: 1, honey: 1 }, days: 0.25, sell: 130, minSkill: 3, cat: "drink", effect: { kind: "rush", hours: 3 } },
  { key: "mattang", name: "고구마맛탕", emoji: "🍠", recipe: { sweetpotato: 2, honey: 1 }, days: 0.25, sell: 130, minSkill: 3, cat: "dessert", effect: { kind: "hunt", amount: 45, hours: 6 } },
  { key: "yakbap", name: "약밥", emoji: "🍙", recipe: { rice: 1, chestnut: 1, honey: 1 }, days: 1, sell: 190, minSkill: 5, cat: "korean", effect: { kind: "bumper", amount: 20, hours: 6 } },
  { key: "omurice", name: "오므라이스", emoji: "🍳", recipe: { rice: 1, egg: 1, tomato: 1 }, days: 0.25, sell: 130, minSkill: 3, cat: "basic", effect: { kind: "care", amount: 25, hours: 6 } },
  { key: "pizza", name: "피자", emoji: "🍕", recipe: { flour: 1, tomato: 1, cheese: 1, pepper: 1 }, days: 0.5, sell: 360, minSkill: 7, cat: "bakery", effect: { kind: "sell", amount: 35, hours: 6 } },
];
/** 재료 키 판별 — 레시피 한 칸이 작물(창고)인지 제품(찬장)인지. */
export const isCropKey = (k: string): k is CropKey => CROPS.some((c) => c.key === k);
export const isProductKey = (k: string): k is ProductKey => PRODUCTS.some((p) => p.key === k);
/** 제품 분류 — 표에 없으면 기본. */
export const dishCat = (p: Product): DishCat => p.cat ?? "basic";
/** 전설 요리 — 재료에 전설 작물이 실린 제품. 도감·UI 가 '화려하게' 그릴 대상. */
export const isLegendProduct = (p: Product): boolean =>
  Object.keys(p.recipe).some((k) => {
    if (isGoodsKey(k)) return false;
    if (!isCropKey(k)) return isLegendProduct(productOf(k as ProductKey));
    const c = cropOf(k);
    return Boolean(c.legendXp || c.legendBond || c.legendHeal);
  });
export const productOf = (k: ProductKey): Product => PRODUCTS.find((p) => p.key === k)!;

/** 작물의 **영양**(먹였을 때 careXp 배수). 판매가가 곧 등급이라 거기서 파생한다.
 *  당근 0.7 · 딸기 0.9 · 버섯 1.1 · 토마토 1.4 · 양배추 1.6 · 옥수수 1.9 · 포도 2.25 · 호박 3.0
 *  (전설은 상한 3.0 에서 잘린다 — 코인 축이 아니라 자기 축으로 갚는다) */
export function cropNutrition(c: Pick<Crop, "sell">): number {
  const f = TUNING.pet.cropFeed;
  return clamp(c.sell / f.sellPerNutrition, f.nutritionMin, f.nutritionMax);
}

/** 작물 하나를 **그냥 먹였을 때**의 careXp. 밥과 요리가 같은 자를 쓰도록 여기 한 곳에 둔다 —
 *  요리 보상(recipeRawXp)이 이 값을 재료 수만큼 합산하므로, 둘이 어긋나면
 *  '요리가 재료보다 약한' 예전 버그가 조용히 되살아난다. */
export function rawFeedXp(c: Pick<Crop, "sell">, star: number): number {
  const a = TUNING.pet.action.feed;
  const f = TUNING.pet.cropFeed;
  const s = clamp(star, 1, 5);
  return Math.round((a.xp + f.xpBonus + f.xpPerStar * s) * cropNutrition(c));
}

/** 창고 한 칸의 정체 — 작물 또는 생산 재료(꿀·달걀·우유). 없는 키면 null.
 *  ⚠ 창고를 훑는 곳은 `cropOf` 로 바로 가지 말고 이걸 쓴다. 생산 재료가 창고에 들어오면서
 *    달걀 한 알이 `cropOf` → undefined → 먹이기 화면·추천 힌트를 통째로 죽이는 길이 생겼다. */
export function barnItem(k: string): { key: string; name: string; emoji: string; sell: number; goods: boolean } | null {
  if (isCropKey(k)) {
    const c = cropOf(k);
    return { key: k, name: c.name, emoji: c.emoji, sell: c.sell, goods: false };
  }
  if (isGoodsKey(k)) {
    const g = goodsOf(k);
    return { key: k, name: g.name, emoji: g.emoji, sell: g.sell, goods: true };
  }
  return null;
}
/** 레시피의 재료를 **그냥 먹였을 때**의 careXp 합 = 요리 보상의 바닥값.
 *  ⚠ 요리는 반드시 이 값보다 커야 한다(cookMult > 1). food.test.ts 가 전 제품에 대해 잠근다. */
export function recipeRawXp(p: Product, star: number): number {
  let sum = 0;
  for (const [ck, n] of Object.entries(p.recipe)) {
    // 제품 재료(밀가루 등)는 **그 제품을 간식으로 먹였을 때의 값**으로 센다 — 단계를 거칠수록
    // cookMult 가 한 번 더 붙어 '더 오래 만든 요리가 더 세다'가 자연히 성립한다.
    const each = isCropKey(ck)
      ? rawFeedXp(cropOf(ck), star)
      : isGoodsKey(ck)
        ? rawFeedXp(goodsOf(ck), star) // 생산 재료도 작물과 같은 자(판매가 → 영양)
        : Math.round(recipeRawXp(productOf(ck as ProductKey), star) * TUNING.farm.craftUse.cookMult);
    sum += (n ?? 0) * each;
  }
  return sum;
}

/** 레시피에 실린 **전설의 축**을 요리로 넘긴다 — 전설 작물로 만든 요리는 그 전설이 증폭된다.
 *  제품에 축을 또 적지 않는 이유: 표가 둘이면 한쪽만 고쳐 조용히 어긋난다. */
export function recipeLegend(p: Product, star: number): { xp: number; bond: number; heal: boolean } {
  const mult = TUNING.farm.starMult[clamp(star, 1, 5)] ?? 1;
  const cook = TUNING.farm.craftUse.cookMult;
  let xp = 0, bond = 0, heal = false;
  for (const [ck, n] of Object.entries(p.recipe)) {
    if (!isCropKey(ck)) continue; // 전설은 작물에만 있다(전설 요리는 전설 작물 1개로 만든다)
    const c = cropOf(ck);
    const qty = n ?? 0;
    if (c.legendXp) xp += Math.round(c.legendXp * mult * cook) * qty;
    if (c.legendBond) bond += Math.round(c.legendBond * mult * cook) * qty;
    if (c.legendHeal) heal = true;
  }
  return { xp, bond, heal };
}

// ── 펫 진화 트리 ────────────────────────────────────────────────
export type PetForm = {
  key: string; stage: number; emoji: string; name: string;
  /** 계보 폼이면 계보 키(lineages.ts). 도트 전용 — 일러스트(SVG) 원화가 없다. */
  lineage?: string;
  /** 옛 성장기·중간형·최종형 — 새 생에선 안 나오고, 이미 키우는 펫과 박물관·도감 기록으로만 남는다
   *  (2026-10-04 계보 개편 — docs/PET-LINEAGES.md). 옛 switch 는 그 생이 끝날 때까지 쓰이므로 지우지 않는다. */
  legacy?: boolean;
  /** 상위 단계 확장 폼(uppers.ts) — 도트 전용 · 임시 그림. 일러스트(SVG) 원화·고유 장식 문장이 없다(2026-10-17). */
  extra?: boolean;
};
// 최종 12형 + 중간형. key 로 참조.
export const PET_FORMS: Record<string, PetForm> = {
  egg: { key: "egg", stage: 0, emoji: "🥚", name: "알" },
  hatchling: { key: "hatchling", stage: 1, emoji: "🐣", name: "아기" },
  sunny: { key: "sunny", stage: 2, emoji: "🐥", name: "햇살이" },
  cozy: { key: "cozy", stage: 2, emoji: "🐤", name: "포근이" },
  moody: { key: "moody", stage: 2, emoji: "🐦‍⬛", name: "그늘이" },
  sprout: { key: "sprout", stage: 2, emoji: "🌱", name: "새싹이" },
  dewy: { key: "dewy", stage: 2, emoji: "💧", name: "이슬이" },
  fox: { key: "fox", stage: 3, emoji: "🦊", name: "여우" },
  cat: { key: "cat", stage: 3, emoji: "🐱", name: "고양이" },
  bear: { key: "bear", stage: 3, emoji: "🐻", name: "곰" },
  panda: { key: "panda", stage: 3, emoji: "🐼", name: "판다" },
  owl: { key: "owl", stage: 3, emoji: "🦉", name: "부엉이" },
  wolf: { key: "wolf", stage: 3, emoji: "🐺", name: "늑대" },
  rabbit: { key: "rabbit", stage: 3, emoji: "🐰", name: "토끼" },
  deer: { key: "deer", stage: 3, emoji: "🦌", name: "사슴" },
  squirrel: { key: "squirrel", stage: 3, emoji: "🐿️", name: "다람쥐" },
  otter: { key: "otter", stage: 3, emoji: "🦦", name: "수달" },
  // Stage 4 최종형(각 stage3 → 하이/일반 2갈래 = 12)
  celestial_fox: { key: "celestial_fox", stage: 4, emoji: "🌟", name: "천상여우" },
  starlight_fox: { key: "starlight_fox", stage: 4, emoji: "✨", name: "별빛여우" },
  royal_cat: { key: "royal_cat", stage: 4, emoji: "👑", name: "왕고양이" },
  lucky_cat: { key: "lucky_cat", stage: 4, emoji: "🍀", name: "행운고양이" },
  guardian_bear: { key: "guardian_bear", stage: 4, emoji: "🛡️", name: "수호곰" },
  honey_bear: { key: "honey_bear", stage: 4, emoji: "🍯", name: "꿀곰" },
  zen_panda: { key: "zen_panda", stage: 4, emoji: "☯️", name: "선판다" },
  dream_panda: { key: "dream_panda", stage: 4, emoji: "💤", name: "꿈판다" },
  arcane_owl: { key: "arcane_owl", stage: 4, emoji: "🔮", name: "마도부엉이" },
  sage_owl: { key: "sage_owl", stage: 4, emoji: "📜", name: "현자부엉이" },
  lunar_wolf: { key: "lunar_wolf", stage: 4, emoji: "🌙", name: "달늑대" },
  spirit_wolf: { key: "spirit_wolf", stage: 4, emoji: "👻", name: "영혼늑대" },
  moon_rabbit: { key: "moon_rabbit", stage: 4, emoji: "🌕", name: "달토끼" },
  blossom_rabbit: { key: "blossom_rabbit", stage: 4, emoji: "🌸", name: "꽃토끼" },
  forest_deer: { key: "forest_deer", stage: 4, emoji: "🌲", name: "숲사슴" },
  crystal_deer: { key: "crystal_deer", stage: 4, emoji: "💎", name: "수정사슴" },
  ember_squirrel: { key: "ember_squirrel", stage: 4, emoji: "🔥", name: "불꽃다람쥐" },
  acorn_squirrel: { key: "acorn_squirrel", stage: 4, emoji: "🌰", name: "도토리다람쥐" },
  pearl_otter: { key: "pearl_otter", stage: 4, emoji: "🫧", name: "진주수달" },
  river_otter: { key: "river_otter", stage: 4, emoji: "🌊", name: "강수달" },
  /* stage 5 — 신화형 [사용자 요청 2026-08-11 "레벨 50 위 단계 — 호랑이·무등산호랑이·
     뱅갈호랑이·사자·기린 이런형태"]. 종을 초월한 영물이라 **어느 계보에서든** 갈 수 있다
     (계보×2 를 또 늘리면 12형이 24형이 되어 아트가 두 배로 늘고 컬렉션이 영영 안 끝난다).
     어떤 영물이 되는지는 키운 방식이 정한다 — nextEvolution 의 stage 5 분기 참조. */
  tiger: { key: "tiger", stage: 5, emoji: "🐯", name: "호랑이" },
  bengal_tiger: { key: "bengal_tiger", stage: 5, emoji: "🐅", name: "뱅갈호랑이" },
  lion: { key: "lion", stage: 5, emoji: "🦁", name: "사자" },
  giraffe: { key: "giraffe", stage: 5, emoji: "🦒", name: "기린" },
  mudeung_tiger: { key: "mudeung_tiger", stage: 5, emoji: "🍉", name: "무등산호랑이" },
  /* stage 6~8 — 영물 위의 세 층 [사용자 요청 2026-08-31 "신화형 다음 진화 단계도 만들어줘,
     그 윗단계까지 3단계를 더" · 2026-09-23 "신화 등급 윗 등급도 만들어 이미지까지"].
     앱이 이미 무등산수박·서왕모의 반도·불로초로 서 있는 동아시아 신화 안에 원래 있던
     계단을 그대로 쓴다 — 영물(靈物) → 사신(四神) → 천수(天獸) → 황룡.

     ⚠ 갈래는 **위로 갈수록 좁아진다**(20 → 5 → 4 → 2 → 1). 신화형 주석이 적어 둔
       "12형→24형이면 컬렉션이 영영 안 끝난다"의 반대 방향이다. 정점에 갈래가 없어야
       '못 받은 폼'이 영구히 남지 않는다. ascend.test.ts 가 이 단조성을 잠근다. */
  // ⚠ 이모지는 **기존 폼과 안 겹치게** 골랐다(🐅 는 뱅갈, 🔥 는 불꽃다람쥐가 쓴다 — 주작은 남방·여름이라 ☀️). 박물관·도감 목록에서
  //   이모지가 같으면 이름을 읽기 전엔 같은 폼으로 보인다. 🐦‍🔥 같은 최신 조합 이모지는
  //   구형 기기에서 두 글자로 쪼개져 나와서 안 쓴다.
  // stage 6 — 사신. 방위의 수호신. 섬의 어느 축을 가장 깊이 팠는지가 방위를 정한다.
  azure_dragon: { key: "azure_dragon", stage: 6, emoji: "🐉", name: "청룡" },
  vermilion_bird: { key: "vermilion_bird", stage: 6, emoji: "☀️", name: "주작" },
  white_tiger: { key: "white_tiger", stage: 6, emoji: "⚔️", name: "백호" },
  black_tortoise: { key: "black_tortoise", stage: 6, emoji: "🐢", name: "현무" },
  // stage 7 — 천수. 여러 생을 거쳤나(봉황=다시 태어나는 새) 한 생을 곧게 살았나(해태).
  phoenix: { key: "phoenix", stage: 7, emoji: "🦚", name: "봉황" },
  haetae: { key: "haetae", stage: 7, emoji: "⚖️", name: "해태" },
  // stage 8 — 황룡. 사신 넷의 한가운데이고 갈래가 없다.
  yellow_dragon: { key: "yellow_dragon", stage: 8, emoji: "🐲", name: "황룡" },
};
/* ── 계보 폼 + 옛 폼 표시 [2026-10-04 펫 개편] ─────────────────────────────
 * 계보 10개 × 3단계(성장기 2 · 중간형 3 · 최종형 4)를 표(lineages.ts)에서 **파생**한다 — 폼을 손으로
 * 두 군데 적다가 어긋나는 일을 막는다. 위층(신화 · 사신 · 천수 · 황룡)은 계보와 무관해 그대로다.
 * 옛 2~4단계는 legacy 로 표시만 한다(규칙 · 아트 · 저장값은 그대로). */
for (const f of Object.values(PET_FORMS)) if (f.stage >= 2 && f.stage <= 4) f.legacy = true;
for (const l of LINEAGES) {
  l.forms.forEach((fm, i) => {
    PET_FORMS[fm.key] = { key: fm.key, stage: 2 + i, emoji: fm.emoji, name: fm.name, lineage: l.key };
  });
}
// 상위 단계 확장(신화 +5 · 사신 +4 · 천수 +2 · 황룡 +1) — 표(uppers.ts)에서 파생한다.
for (const u of UPPERS) PET_FORMS[u.key] = { key: u.key, stage: u.stage, emoji: u.emoji, name: u.name, extra: true };
export const petForm = (k: string): PetForm => PET_FORMS[k] ?? PET_FORMS.egg;

/* ── 케어 스타일 ────────────────────────────────────────────────
 * [사용자 리포트 2026-09-22 "항상 알에서 고양이로만 진화해"]
 *
 * 원인이 둘이었다.
 *  1) 성장기 분기가 **CQ 하나**였다. CQ 는 '잘 키웠나' 한 축이라 단조롭다 —
 *     잘 키우면 누구나 햇살이, 대충이면 누구나 그늘이. 키우는 **방식**이 안 남는다.
 *  2) 햇살이→여우 조건에만 `bondLv >= 5` 가 붙어 있었다. 유대 5 는 함께 액션·선물·
 *     출석을 한참 쌓아야 닿는데, 못 닿으면 **전부 고양이로 떨어진다.**
 *     같은 층의 다른 갈래(곰·판다·부엉이·늑대)엔 유대 조건이 없어서 이 갈래만 막혔다.
 *
 * 그래서 성장기는 CQ 가 아니라 **가장 많이 해 준 케어**로 가른다. 밥을 많이 준 아이와
 * 많이 놀아 준 아이가 다른 모습으로 자란다 — 커플마다 손버릇이 다르니 결과도 갈린다.
 * 유대는 신화 분기(사자)에 그대로 남는다. 한 층에서 두 번 조이지 않는다. */
export type CareAct = "feed" | "play" | "clean" | "hug" | "rest";
/** 동점일 때의 우선순위이기도 하다 — 앞선 것이 이긴다(결정적). */
export const CARE_ACTS: readonly CareAct[] = ["play", "hug", "feed", "clean", "rest"];

/** 가장 많이 해 준 케어. 기록이 하나도 없으면 null(구버전 저장분).
 *
 * ⚠ 횟수만 세면 **버튼을 다 누르는 사람**이 한 갈래로 쏠린다(2026-09-23 발견).
 *   · 가끔 열어서 다 누르면 다섯이 동점 → 순서상 첫째(놀기) → **항상 햇살이**
 *   · 자주 열면 쿨다운이 짧은 안기(2h)가 제일 많이 쌓인다 → 항상 포근이
 *   둘 다 '손버릇'이 아니라 쿨다운과 접속 주기가 만든 숫자다 — '항상 고양이'의 재발이다.
 * 그래서 1등이 2등보다 **확실히(styleMargin 배)** 많을 때만 스타일로 인정하고, 아니면
 * 비슷하게 해 준 것들(후보) 중에서 **생마다 돌린다**(rotate = 섬 시드 + 생 번호).
 * ⚠ 후보는 실제로 해 준 것만이다 — 한 번도 안 씻긴 아이가 이슬이가 되면 안 된다.
 * ⚠ 돌림은 결정적이어야 한다(두 클라가 같은 답). RNG 금지. */
export function careStyle(care: Partial<Record<CareAct, number>> | undefined, rotate = 0): CareAct | null {
  return careStyleInfo(care, rotate)?.act ?? null;
}

/** careStyle 의 속사정 — 가족(act) · 비슷하게 해 준 돌봄 수(k) · 뚜렷한가(clear = k 가 하나) ·
 *  한 바퀴 돈 횟수(cycle = ⌊돌림 ÷ k⌋) · **자주 해 준 돌봄 묶음**(near — CARE_ACTS 순서).
 *
 *  계보는 near 로 정한다(2026-10-17 돌봄 묶음 개편): near 안에 묶음이 들어가는 계보가 후보다(lineages.ts pickLineage).
 *  act · clear · cycle 은 계보가 안 켜진 옛 길(성장기 병아리 5색)과 옛 테스트가 쓴다.
 *  ⚠ 쓰다듬기처럼 care 를 안 올리는 행동은 여기 안 들어온다(bumpCare 만 센다). */
export type CareStyleInfo = { act: CareAct; k: number; clear: boolean; cycle: number; near: CareAct[] };
export function careStyleInfo(care: Partial<Record<CareAct, number>> | undefined, rotate = 0): CareStyleInfo | null {
  const margin = TUNING.pet.branch.styleMargin;
  let top = 0;
  for (const a of CARE_ACTS) top = Math.max(top, care?.[a] ?? 0);
  if (top <= 0) return null;
  const near = CARE_ACTS.filter((a) => {
    const n = care?.[a] ?? 0;
    return n > 0 && n * margin >= top;
  });
  const k = near.length;
  const rot = Math.floor(rotate);
  const i = ((rot % k) + k) % k;
  return { act: near[i], k, clear: k === 1, cycle: Math.floor(rot / k), near };
}

/** 한 가지에 집중했나 — 가장 많이 한 돌봄이 전체에서 차지하는 몫(0~1). 기록 없으면 null. */
export function careFocus(care: Partial<Record<CareAct, number>> | undefined): number | null {
  let top = 0;
  let total = 0;
  for (const a of CARE_ACTS) {
    const n = care?.[a] ?? 0;
    top = Math.max(top, n);
    total += n;
  }
  return total > 0 ? top / total : null;
}

/** 케어 스타일 → 성장기 모습. 다섯 액션이 각자 다른 아이로 자란다. */
export const STAGE2_BY_STYLE: Record<CareAct, string> = {
  play: "sunny",   // 많이 놀아 준 아이 — 밝고 활발
  hug: "cozy",     // 자주 안아 준 아이 — 포근
  feed: "sprout",  // 잘 먹인 아이 — 쑥쑥 자란
  clean: "dewy",   // 자주 씻긴 아이 — 말끔
  rest: "moody",   // 많이 재운 아이 — 조용
};

/** 사다리의 마지막 스테이지 — **표에서 파생**한다.
 *  ⚠ 화면이 "스테이지 {n}/4" 를 하드코딩하고 있었다. 신화형(5)이 붙은 뒤로 거기 닿은
 *    사람에게는 **"스테이지 5/4"** 가 떴다(사용자 화면에서 확인, 2026-09-01).
 *    분모를 손으로 적으면 층을 늘릴 때마다 조용히 어긋난다. */
export const MAX_PET_STAGE = Object.values(PET_FORMS).reduce((m, f) => Math.max(m, f.stage), 0);

/** 그 스테이지에 들어가는 데 필요한 레벨. 없는 스테이지는 null.
 *  ⚠ 예전엔 `stage < 5` 와 `evoLevel[(stage + 1) as 1|2|3|4|5]` 가 두 곳에 하드코딩돼 있었다.
 *    폼과 앵커만 늘리고 그걸 놓치면 pendingEvolve 가 영영 안 서고 **에러도 안 난다**
 *    (진화 버튼만 조용히 안 뜬다). 끝은 MAX_PET_STAGE 가 PET_FORMS 에서 계산한다. */
const evoLevelFor = (stage: number): number | null =>
  (TUNING.pet.evoLevel as Record<number, number>)[stage] ?? null;

/** 진화 분기 중 **펫이 아니라 섬**에 쌓인 재료.
 *  전부 옵셔널 — 안 넘겨도 기본 갈래로 떨어져야 한다(구버전 호출부·옛 저장분·테스트). */
export type EvoContext = {
  farmSkill?: number;
  huntBest?: number;
  /** 모은 히어로 장비 수(백호). 표에 없는 키는 안 센다. */
  gearOwned?: number;
  rating?: number;
  /** 박물관에 전시한 **서로 다른** 폼 수 — 봉황 분기(여러 생을 거친 수집가). */
  museum?: number;
  /** 새 사신 축 + 천수/황룡 갈래 재료(2026-10-17): 유대 레벨 · 출석 연속일 · 도감에 본 펫 폼 수 · 섬 레벨. */
  bond?: number;
  streak?: number;
  dex?: number;
  level?: number;
  /** 몇 번째 생인가(은퇴 횟수) — 성장기 동점을 생마다 다르게 돌린다. */
  lives?: number;
  /** 섬 고유 시드 — 같은 생 번호라도 커플마다 돌림 순서가 달라진다. */
  seed?: number;
  /** 이미 만난 계보 키(도감 · 박물관 · 지금 펫) — 아기 → 성장기에서 못 만난 계보를 먼저 고른다. */
  seenLineages?: ReadonlySet<string>;
  /** 이미 만난 폼 키(도감 · 박물관 · 지금 펫) — 갈림길(계보 ↔ 히어로)에서 못 만난 쪽으로 자란다. 없으면 갈림길이 안 열린다(한 길). */
  seenForms?: ReadonlySet<string>;
  /** 후보로 쓸 계보 키(기본 표 전부). 테스트가 '계보가 꺼진' 옛 길을 재려고 덮어쓴다 — 앱 코드는 안 넘긴다. */
  liveLineages?: ReadonlySet<string>;
};

/** 섬 상태에서 위 재료를 뽑는다. */
export function evoContextOf(s: IslandState): EvoContext {
  return {
    farmSkill: farmSkill(s.farm.skillXp),
    // 주작 축 — 사냥이 없어져 낚시 레벨로 잇는다(Lv.30 이 예전 스테이지 60). 옛 사냥 기록은 그대로 인정한다
    huntBest: Math.max(s.hunt?.best ?? 0, s.fishing ? (s.fishing.level ?? 1) * 2 : 0),
    gearOwned: heroOf(s).owned.filter((k) => gearDef(k)).length,
    rating: islandRating(s),
    museum: s.museum.length,
    bond: s.bond.level,
    streak: s.streak.count,
    dex: s.catalog.filter((k) => !!PET_FORMS[k]).length,
    level: s.level,
    // 구버전 저장분엔 lives 가 없다 — 박물관 수로 근사한다(적어도 그만큼은 은퇴했다).
    lives: s.lives ?? s.museum.length,
    seed: s.seed,
    seenLineages: seenLineagesOf(s),
    seenForms: new Set<string>([...s.catalog, ...s.museum, s.pet.form]),
  };
}

/** 이미 만난 계보 — 폼 하나라도 도감(catalog)이나 박물관에 있거나 지금 키우는 중이면 만난 것이다. */
export function seenLineagesOf(s: IslandState): Set<string> {
  const out = new Set<string>();
  for (const k of [...s.catalog, ...s.museum, s.pet.form]) {
    const hit = LINEAGE_OF_FORM[k];
    if (hit) out.add(hit.lineage.key);
  }
  return out;
}

/** 사신 방위 — 섬의 네 축을 각자의 기준으로 나눈 **비율**이 가장 높은 축이 이긴다.
 *
 * ⚠ **고정 우선순위(먼저 맞는 것)로 짜면 안 된다.** 이 분기의 재료는 펫이 아니라 섬에
 *   붙어 있어서 은퇴해도 안 줄어든다 — 특히 농사 스킬. "농사 18 이상이면 청룡"으로 두면
 *   한 번 넘긴 계정은 **영원히 청룡만** 나오고 나머지 세 방위가 죽는다(도감이 안 채워진다).
 *   비율 비교면 다음 생에 사냥을 밀어 주작으로 갈아탈 수 있다.
 * ⚠ 동점은 아래 배열 순서(청룡>주작>백호>현무)로 가른다 — RNG 를 쓰면 두 클라가 갈린다.
 * ⚠ 어느 축도 바닥값에 못 미치면 현무다. '그 외'가 있어야 분기가 닫힌다. */
export function divineDirection(a: EvoContext): string {
  const { s6Full: f, s6MinRatio } = TUNING.pet.branch;
  const axes: [string, number][] = [
    ["azure_dragon", (a.farmSkill ?? 0) / f.farm], // 동방·봄 = 농사
    ["vermilion_bird", (a.huntBest ?? 0) / f.hunt], // 남방·여름 = 낚시(옛 사냥)
    ["white_tiger", (a.gearOwned ?? 0) / f.gear], // 서방·가을(金 = 쇠붙이, 무장) = 히어로 장비
    ["black_tortoise", (a.rating ?? 0) / f.rating], // 북방·겨울(지킴) = 섬 꾸미기
    // 새 네 축(2026-10-17) — 동점이면 위의 옛 넷이 먼저다(기존 저장분의 답이 안 바뀐다).
    ["bii_jo", (a.bond ?? 0) / f.bond], // 비익조 = 둘의 유대
    ["eungryong", (a.streak ?? 0) / f.streak], // 응룡 = 꾸준한 출석
    ["baektaek", (a.dex ?? 0) / f.dex], // 백택 = 도감을 채운 폭
    ["geumseom", (a.level ?? 0) / f.level], // 금두꺼비 = 섬을 키운 깊이
  ];
  let best = axes[0];
  for (const cur of axes) if (cur[1] > best[1]) best = cur; // 엄격 비교 = 동점이면 앞이 이긴다
  return best[1] >= s6MinRatio ? best[0] : "black_tortoise";
}

/* ── 갈림길: 계보 ↔ 옛 히어로 [사용자 2026-10-17 "히어로랑 그 포켓몬이랑 진화 연계되도록" · "어떤걸로 시작했어도 다 분기를 탔으면"] ──
 * 계보 폼(성장기·중간형)도, 옛 히어로 폼(중간형 여우·고양이 …)도 **다음 단계에서 두 갈래**다 — 자기 줄의 다음 폼(same)과
 * 다른 줄의 같은 단계 폼(other). 계보 펫의 other 는 돌봄에서 정한 히어로(성장기 병아리 → 중간형 → 최종형, 옛 규칙 그대로),
 * 히어로 펫의 other 는 돌봄 묶음으로 고른 계보(pickLineage)의 같은 단계 폼이다.
 * 고르기(결정적): 못 만난 쪽(도감 · 박물관) → 둘 다 같은 처지면 번갈아((돌림 + 단계) 홀짝).
 * ⚠ 돌봄 기록이나 seenForms 가 없으면(옛 저장분 · 옛 호출부 · 테스트) 갈림길이 안 열린다 — 자기 줄 그대로(무마이그레이션). */
const HERO_LINE: Record<CareAct, { hi: "s3SunnyHi" | "s3Hi" | "s3MoodyHi"; focused: string; balanced: string }> = {
  play: { hi: "s3SunnyHi", focused: "fox", balanced: "cat" },
  hug: { hi: "s3Hi", focused: "bear", balanced: "panda" },
  rest: { hi: "s3MoodyHi", focused: "owl", balanced: "wolf" },
  feed: { hi: "s3Hi", focused: "deer", balanced: "rabbit" },
  clean: { hi: "s3MoodyHi", focused: "otter", balanced: "squirrel" },
};
/** 돌봄 act 가 이끄는 히어로 줄의 stage(3 중간형 · 4 최종형) 폼 — 옛 규칙(집중도 · 정성)을 그대로 쓴다. */
function heroFormAt(toStage: number, act: CareAct, cq: number, neglect: number, care: Partial<Record<CareAct, number>> | undefined): string {
  const b = TUNING.pet.branch;
  const line = HERO_LINE[act];
  const focus = careFocus(care);
  const mid = focus == null ? (cq >= b[line.hi] ? line.focused : line.balanced) : focus >= b.focusHi ? line.focused : line.balanced;
  if (toStage <= 3) return mid;
  const fin = FINALS_OF[mid];
  return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? fin[0] : fin[1];
}
/** 갈림길의 두 후보. 열리지 않으면 null. same = 자기 줄의 다음 폼. */
export function forkOptions(
  from: string,
  same: string,
  toStage: number,
  cq: number,
  neglect: number,
  care: Partial<Record<CareAct, number>> | undefined,
  ctx: EvoContext,
): { same: string; other: string } | null {
  const rot = (ctx.seed ?? 0) + (ctx.lives ?? 0);
  const info = careStyleInfo(care, rot);
  if (!info || !ctx.seenForms) return null;
  let other: string | null;
  if (LINEAGE_OF_FORM[from]) other = heroFormAt(toStage, info.act, cq, neglect, care);
  else {
    const pk = pickLineage(info.near, rot, (k) => ctx.seenLineages?.has(k) ?? false, ctx.liveLineages);
    other = pk ? pk.lineage.forms[toStage - 2].key : null;
  }
  return other && other !== same ? { same, other } : null;
}
function crossFork(
  from: string,
  same: string,
  toStage: number,
  cq: number,
  neglect: number,
  care: Partial<Record<CareAct, number>> | undefined,
  ctx: EvoContext,
): string {
  const f = forkOptions(from, same, toStage, cq, neglect, care, ctx);
  if (!f) return same;
  const seenSame = ctx.seenForms!.has(f.same);
  const seenOther = ctx.seenForms!.has(f.other);
  if (seenSame !== seenOther) return seenOther ? f.same : f.other; // 못 만난 쪽
  return ((Math.floor((ctx.seed ?? 0) + (ctx.lives ?? 0)) + toStage) & 1) === 0 ? f.same : f.other; // 같은 처지면 번갈아
}

/** 진화 대상 — **화면·엔진이 모두 이것 하나만** 부른다.
 *
 * ⚠ 예전엔 nextEvolution(...) 을 세 곳(evolve · evolutionPreview · 진화 연출)이 각자 인자를
 *   늘어놓고 불렀다. 인자가 하나 늘 때마다 어딘가 빠졌다 —
 *   · legendFed 를 연출에서 빠뜨려 무등산호랑이 자격 펫의 연출이 뱅갈로 나왔고
 *   · 2026-09-22 케어 기록(care)을 연출에서 빠뜨려 **연출은 햇살이, 실제론 새싹이**가 됐다.
 *   상태 하나를 받는 입구로 모아 다시는 어긋날 수 없게 한다. */
export function nextEvolutionOf(s: IslandState, oneLane = false): string | null {
  const ctx = evoContextOf(s);
  // oneLane: 갈림길을 닫고 자기 줄의 다음 폼만(미리보기가 '같은 줄 후보'를 알려 줄 때)
  return nextEvolution(
    s.pet.form, s.pet.cq, s.bond.level, s.pet.neglect, s.pet.legendFed ?? 0, s.pet.care,
    oneLane ? { ...ctx, seenForms: undefined } : ctx,
  );
}

/** 다음 진화형 결정 — 현재 form + CQ + bondLv + neglect(+무등산수박 흔적)로 분기.
 *  null = 더 갈 곳 없음(신화형). */
export function nextEvolution(
  form: string,
  cq: number,
  bondLv: number,
  neglect: number,
  legendFed = 0, // 무등산수박을 먹인 횟수(pet.legendFed) — 구버전 저장분은 0
  care?: Partial<Record<CareAct, number>>, // 케어 액션 횟수 — 성장기·중간형 분기(구버전은 undefined)
  /* 펫이 아니라 섬에 쌓인 재료(사신 방위·봉황·성장기 돌림). 기존 호출부·테스트가 안 넘겨도
     돌아야 해서 **뒤에 덧붙인다**. 화면·엔진은 이 함수 대신 nextEvolutionOf(s) 를 부른다. */
  ctx: EvoContext = {},
): string | null {
  const b = TUNING.pet.branch;
  /* stage 5 → 6 (사신): 섬의 어느 축을 가장 깊이 팠는지가 방위를 정한다.
     stage 6 → 7 (천수): 여러 생을 거쳤나(봉황) 한 생을 곧게 살았나(해태).
     stage 7 → 8 (황룡): 갈래 없음 — 끝까지 간 사람은 모두 같은 곳에 닿는다.
     ⚠ 아래 switch 보다 **먼저** 봐야 한다. 위층 폼들은 switch 에 case 가 없어서
       default(= null, 더 갈 곳 없음)로 떨어진다 — 진화 버튼만 조용히 안 뜬다. */
  if (petStage(form) === 5) return divineDirection(ctx);
  if (petStage(form) === 6) {
    if ((ctx.museum ?? 0) >= b.s7PhoenixMuseum) return "phoenix";
    if ((ctx.bond ?? 0) >= b.s7Bond) return "samjoko";
    if ((ctx.streak ?? 0) >= b.s7Streak) return "cheonrok";
    return "haetae";
  }
  if (petStage(form) === 7) return (ctx.museum ?? 0) >= b.s8Museum ? "hong_dragon" : "yellow_dragon";
  if (petStage(form) >= MAX_PET_STAGE) return null;
  /* stage 4 → 5(신화형): 키운 **방식**이 영물을 정한다. 분기 우선순위가 곧 서열이다.
     · 무등산호랑이 — 무등산수박을 먹여 키운 정성(legendFed)+최고 CQ. 이 앱의 전설 축
       (무등산수박·수박검)과 같은 줄. 돈으로도 시간으로도 못 사고 **농사 Lv14 를 뚫고
       6일 키운 수박을 펫에게 양보**해야 한다.
     · 뱅갈호랑이 — 수박 없이 CQ 최고 + 방치 없음(정성의 정점)
     · 사자 — 유대 레벨(둘이 함께 키움)이 길을 가른다
     · 호랑이 — 준수한 CQ / 기린 — 느긋하게 자란 키다리(그 외 전부)
     ⚠ 순서를 바꾸면 안 된다 — 사자 조건을 먼저 보면 수박 먹인 펫이 사자로 빠진다. */
  if (petStage(form) === 4) {
    if (legendFed >= 1 && cq >= b.s5Hi) return "mudeung_tiger";
    if (cq >= b.s5Hi && neglect <= b.s4MaxNeglect) return "bengal_tiger";
    if (bondLv >= b.s5LionBond) return "lion";
    // 계보 폼(2026-10-17): 정성이 받쳐 주면 그 계보의 영물 — 첫 돌봄이 영물을 정하고, 만능은 호랑이(uppers.ts).
    const ln5 = LINEAGE_OF_FORM[form];
    if (ln5 && cq >= b.s5Mid) return mythicBeastOf(ln5.lineage.acts);
    if (cq >= b.s5Mid) {
      // 옛 히어로 최종형도 같은 길 — 돌봄 묶음으로 고른 계보의 영물(기록이 없으면 호랑이)
      const rot5 = (ctx.seed ?? 0) + (ctx.lives ?? 0);
      const info5 = careStyleInfo(care, rot5);
      const pk5 = info5 ? pickLineage(info5.near, rot5, () => false, ctx.liveLineages) : null;
      return pk5 ? mythicBeastOf(pk5.lineage.acts) : "tiger";
    }
    return "giraffe";
  }
  /* 계보 폼(성장기 2 → 중간형 3 → 최종형 4)은 표대로 **일직선**이다 — 분기는 아기 → 성장기 한 곳뿐.
     ⚠ 켜진 가족이 아니어도(스위치를 꺼도) 이미 계보에 들어선 펫은 끝까지 이 길로 간다. */
  const ln = LINEAGE_OF_FORM[form];
  if (ln) {
    if (ln.stage >= 4) return null;
    return crossFork(form, ln.lineage.forms[ln.stage - 1].key, ln.stage + 1, cq, neglect, care, ctx);
  }
  const focus = careFocus(care);
  /** 집중 갈래 / 고루 갈래. 기록이 없으면 예전 CQ 문턱으로. */
  const split = (cqHi: number, focused: string, balanced: string): string =>
    focus == null ? (cq >= cqHi ? focused : balanced) : focus >= b.focusHi ? focused : balanced;
  const legacyNext = (): string | null => {
  switch (form) {
    case "egg":
      return "hatchling";
    case "hatchling": {
      /* **자주 해 준 돌봄 묶음**(near)이 계보 후보를 정한다 [2026-10-17 돌봄 묶음 개편 — docs/PET-LINEAGES.md §3].
         · 묶음이 near 안에 들어가는 계보가 후보 · 딱 맞는 계보가 아직 안 만난 거면 그것 · 아니면 못 만난 후보를 생마다 번갈아.
         · 후보가 없으면(계보가 꺼졌을 때) 옛 성장기 병아리 5색으로 간다.
         기록이 없는 구버전 저장분만 예전 CQ 규칙으로.
         ⚠ 폴백을 지우지 마라 — 지우면 이미 키우던 펫이 전부 '그늘이'로 떨어진다. */
      const rot = (ctx.seed ?? 0) + (ctx.lives ?? 0);
      const info = careStyleInfo(care, rot);
      if (info) {
        const pick = pickLineage(info.near, rot, (k) => ctx.seenLineages?.has(k) ?? false, ctx.liveLineages);
        if (pick) return pick.lineage.forms[0].key;
        return STAGE2_BY_STYLE[info.act];
      }
      return cq >= b.stage2Sunny ? "sunny" : cq >= b.stage2Cozy ? "cozy" : "moody";
    }
    /* 중간형 = 성장기 × **집중도**(한 가지 돌봄에 몰았나, 고루 했나).
       ⚠ 정성(CQ)으로 가르지 않는다. CQ 로 가르면 잘 키우는 사람은 영원히 한쪽 종만 보고
         고양이·판다·늑대·토끼·다람쥐는 '대충 키워야 나오는 종'이 된다 — 종이 품질 판정이 돼 버린다.
         정성은 최종형(3→4)과 신화 서열(4→5)이 이미 따로 본다.
       ⚠ 유대 조건도 달지 않는다. 예전엔 여우에만 `bondLv >= 5` 가 있어서 유대가 안 닿는
         커플은 **전부 고양이**가 됐다(사용자 리포트의 원인). 유대는 신화 분기(사자)에 남는다.
       기록이 없는 구버전 저장분만 예전 CQ 규칙으로 간다. */
    case "sunny":
      return split(b.s3SunnyHi, "fox", "cat");
    case "cozy":
      return split(b.s3Hi, "bear", "panda");
    case "moody":
      return split(b.s3MoodyHi, "owl", "wolf");
    case "sprout":
      return split(b.s3Hi, "deer", "rabbit");
    case "dewy":
      return split(b.s3MoodyHi, "otter", "squirrel");
    case "fox":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "celestial_fox" : "starlight_fox";
    case "cat":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "royal_cat" : "lucky_cat";
    case "bear":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "guardian_bear" : "honey_bear";
    case "panda":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "zen_panda" : "dream_panda";
    case "owl":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "arcane_owl" : "sage_owl";
    case "wolf":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "lunar_wolf" : "spirit_wolf";
    case "rabbit":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "moon_rabbit" : "blossom_rabbit";
    case "deer":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "crystal_deer" : "forest_deer";
    case "squirrel":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "ember_squirrel" : "acorn_squirrel";
    case "otter":
      return cq >= b.s4Hi && neglect <= b.s4MaxNeglect ? "pearl_otter" : "river_otter";
    default:
      return null; // 신화형 — 여기가 끝이다
  }
  };
  const nextLegacy = legacyNext();
  // 옛 히어로 성장기·중간형도 다음 단계에서 갈림길을 탄다(계보 폼과 같은 문법)
  const st = petStage(form);
  return nextLegacy && (st === 2 || st === 3) ? crossFork(form, nextLegacy, st + 1, cq, neglect, care, ctx) : nextLegacy;
}

// ── 데코 & 세트 ─────────────────────────────────────────────────
export type Rarity = "common" | "rare" | "epic" | "legendary";
export const RARITY_RATING: Record<Rarity, number> = { common: 5, rare: 15, epic: 40, legendary: 100 };
/* 등급가 ×3 (2026-08-07) — 사냥이 붙어 시간이 곧 코인이 되면서 예전 값은 너무 싸졌다.
   수입을 깎는 대신 **살 것의 값**을 올린다(방치형에서 수입을 깎으면 기다림이 무의미해진다). */
export const RARITY_PRICE: Record<Rarity, number> = { common: 120, rare: 450, epic: 1500, legendary: 4500 };
export type DecorDef = {
  key: string; emoji: string; name: string; set: string; rarity: Rarity; minLevel: number;
  /** 등급가를 무시하는 **개별 가격**. 대형 랜드마크처럼 '이건 진짜 비싸다'를 표현할 때만.
   *  [사용자 요청 2026-08-05 "살 수 있는 아이템들이 좀 많았으면, 비싼것들도"] */
  price?: number;
  /** **생산 장식**(2026-09-23) — hours 마다 goods 하나. boostBy 중 하나가 4방향 이웃이면 두 배 빠르다
   *  (벌통 옆 꽃 · 닭장 옆 건초 · 젖소 옆 건초·풍차). 배치가 곧 생산량이다(이웃 조합과 같은 문법). */
  produce?: { goods: GoodsKey; hours: number; boostBy: string[] };
};
/** 장식 가격 — 개별가가 있으면 그걸, 없으면 등급가. 구매·환불이 **같은 소스**를 봐야 한다. */
export const decorPrice = (d: DecorDef): number => d.price ?? RARITY_PRICE[d.rarity];
export const DECORS: DecorDef[] = [
  // 봄 정원
  { key: "tulip", emoji: "🌷", name: "튤립", set: "spring", rarity: "common", minLevel: 1 },
  { key: "rose", emoji: "🌹", name: "장미", set: "spring", rarity: "common", minLevel: 1 },
  { key: "sunflower", emoji: "🌻", name: "해바라기", set: "spring", rarity: "rare", minLevel: 2 },
  { key: "blossom", emoji: "🌼", name: "들꽃", set: "spring", rarity: "common", minLevel: 1 },
  { key: "butterfly", emoji: "🦋", name: "나비", set: "spring", rarity: "rare", minLevel: 3 },
  // 아늑한 집
  { key: "sofa", emoji: "🛋️", name: "소파", set: "cozy", rarity: "common", minLevel: 2 },
  { key: "chair", emoji: "🪑", name: "의자", set: "cozy", rarity: "common", minLevel: 2 },
  { key: "candle", emoji: "🕯️", name: "촛불", set: "cozy", rarity: "rare", minLevel: 3 },
  { key: "frame", emoji: "🖼️", name: "액자", set: "cozy", rarity: "rare", minLevel: 3 },
  { key: "books", emoji: "📚", name: "책장", set: "cozy", rarity: "common", minLevel: 2 },
  // 바다
  { key: "umbrella", emoji: "⛱️", name: "파라솔", set: "beach", rarity: "common", minLevel: 4 },
  { key: "shell", emoji: "🐚", name: "조개", set: "beach", rarity: "rare", minLevel: 4 },
  { key: "crab", emoji: "🦀", name: "게", set: "beach", rarity: "rare", minLevel: 5 },
  { key: "wave", emoji: "🌊", name: "파도", set: "beach", rarity: "epic", minLevel: 8 },
  // 커플 코너(유대 해금)
  { key: "hearts", emoji: "💕", name: "하트", set: "couple", rarity: "rare", minLevel: 3 },
  { key: "cheers", emoji: "🥂", name: "건배", set: "couple", rarity: "epic", minLevel: 5 },
  { key: "ferris", emoji: "🎡", name: "관람차", set: "couple", rarity: "epic", minLevel: 6 },
  { key: "ring", emoji: "💍", name: "반지", set: "couple", rarity: "legendary", minLevel: 8 },
  // 천상(레전드)
  { key: "moon", emoji: "🌙", name: "달", set: "celestial", rarity: "epic", minLevel: 10 },
  { key: "stars", emoji: "⭐", name: "별", set: "celestial", rarity: "rare", minLevel: 10 },
  { key: "comet", emoji: "🌠", name: "혜성", set: "celestial", rarity: "epic", minLevel: 12 },
  { key: "planet", emoji: "🪐", name: "행성", set: "celestial", rarity: "legendary", minLevel: 15 },
  // 숲속(2026-08-05) — 초중반 저가 라인. 개수를 늘려 '살 게 없다'를 없앤다.
  { key: "pine", emoji: "🌲", name: "소나무", set: "forest", rarity: "common", minLevel: 2 },
  { key: "stump", emoji: "🪵", name: "그루터기", set: "forest", rarity: "common", minLevel: 2 },
  { key: "mushhouse", emoji: "🍄", name: "버섯집", set: "forest", rarity: "rare", minLevel: 4 },
  { key: "campfire", emoji: "🔥", name: "모닥불", set: "forest", rarity: "rare", minLevel: 5 },
  { key: "deer", emoji: "🦌", name: "사슴", set: "forest", rarity: "epic", minLevel: 9 },
  /* 랜드마크(2026-08-05) — **개별 가격**으로 등급가를 넘긴다. 다섯을 다 모으면 40,000💗 로
     후반 코인이 갈 곳이 생긴다(장비 17,050 + 밭 확장 26,000 과 함께 3대 싱크). */
  { key: "fountain", emoji: "⛲", name: "분수대", set: "landmark", rarity: "epic", minLevel: 12, price: 7500 },
  { key: "lighthouse", emoji: "🗼", name: "등대", set: "landmark", rarity: "epic", minLevel: 14, price: 12500 },
  { key: "hotspring", emoji: "♨️", name: "온천", set: "landmark", rarity: "legendary", minLevel: 16, price: 17500 },
  { key: "bridge", emoji: "🌈", name: "무지개다리", set: "landmark", rarity: "legendary", minLevel: 18, price: 25000 },
  { key: "castle", emoji: "🏰", name: "성", set: "landmark", rarity: "legendary", minLevel: 20, price: 37500 },
  /* ── 2026-09-23 확장 다섯 세트 [사용자 요청 "꾸미기도 … 형태를 엄청 많이 추가"] ──
     농장은 **생산 장식**(벌통·닭장·젖소)이 핵심 — 놓으면 꿀·달걀·우유가 쌓여 공방 요리가 열린다.
     나머지 넷은 테마 + 이웃 조합 + 세트 퍽(실제 효과)으로 '놓는 이유'를 만든다. */
  // 농장
  { key: "haystack", emoji: "🌾", name: "건초더미", set: "farm", rarity: "common", minLevel: 2 },
  { key: "scarecrow", emoji: "🧑‍🌾", name: "허수아비", set: "farm", rarity: "common", minLevel: 2 },
  { key: "beehive", emoji: "🐝", name: "벌통", set: "farm", rarity: "rare", minLevel: 3,
    produce: { goods: "honey", hours: 8, boostBy: ["tulip", "rose", "sunflower", "blossom", "lotus"] } },
  { key: "henhouse", emoji: "🐔", name: "닭장", set: "farm", rarity: "rare", minLevel: 3,
    produce: { goods: "egg", hours: 6, boostBy: ["haystack", "scarecrow"] } },
  { key: "cowshed", emoji: "🐄", name: "젖소", set: "farm", rarity: "epic", minLevel: 6,
    produce: { goods: "milk", hours: 8, boostBy: ["haystack", "windmill"] } },
  { key: "windmill", emoji: "🌬️", name: "풍차", set: "farm", rarity: "epic", minLevel: 8 },
  // 한옥
  { key: "jangdok", emoji: "🏺", name: "장독대", set: "hanok", rarity: "common", minLevel: 4 },
  { key: "stonewall", emoji: "🧱", name: "돌담", set: "hanok", rarity: "common", minLevel: 4 },
  { key: "lantern", emoji: "🏮", name: "청사초롱", set: "hanok", rarity: "rare", minLevel: 5 },
  { key: "lotus", emoji: "🪷", name: "연못", set: "hanok", rarity: "rare", minLevel: 6 },
  { key: "pavilion", emoji: "⛩️", name: "정자", set: "hanok", rarity: "epic", minLevel: 9 },
  // 카페 거리
  { key: "plantpot", emoji: "🪴", name: "화분", set: "cafe", rarity: "common", minLevel: 3 },
  { key: "cafetable", emoji: "☕", name: "카페 테이블", set: "cafe", rarity: "common", minLevel: 3 },
  { key: "menuboard", emoji: "📋", name: "메뉴 칠판", set: "cafe", rarity: "rare", minLevel: 4 },
  { key: "stringlights", emoji: "💡", name: "전구 줄", set: "cafe", rarity: "rare", minLevel: 5 },
  { key: "coffeecart", emoji: "🛒", name: "커피 수레", set: "cafe", rarity: "epic", minLevel: 7 },
  // 겨울 마을
  { key: "snowman", emoji: "⛄", name: "눈사람", set: "winter", rarity: "common", minLevel: 2 },
  { key: "giftbox", emoji: "🎁", name: "선물 상자", set: "winter", rarity: "common", minLevel: 3 },
  { key: "sled", emoji: "🛷", name: "썰매", set: "winter", rarity: "rare", minLevel: 4 },
  { key: "xmastree", emoji: "🎄", name: "크리스마스트리", set: "winter", rarity: "epic", minLevel: 6 },
  { key: "igloo", emoji: "🧊", name: "이글루", set: "winter", rarity: "epic", minLevel: 8 },
  // 놀이공원
  { key: "balloons", emoji: "🎈", name: "풍선", set: "fun", rarity: "common", minLevel: 4 },
  { key: "cottoncandy", emoji: "🍭", name: "솜사탕 가게", set: "fun", rarity: "rare", minLevel: 6 },
  { key: "minitrain", emoji: "🚂", name: "꼬마 기차", set: "fun", rarity: "rare", minLevel: 7 },
  { key: "circustent", emoji: "🎪", name: "서커스 텐트", set: "fun", rarity: "epic", minLevel: 10 },
  { key: "carousel", emoji: "🎠", name: "회전목마", set: "fun", rarity: "legendary", minLevel: 12, price: 9000 },
];
export const decorDef = (k: string): DecorDef => DECORS.find((d) => d.key === k)!;
/** 이 장식을 지금 놓을 수 없는 이유(섬 레벨·유대 게이트) — 없으면 null.
 *  ⚠ placeDecor·위시 후보·상점 버튼이 **이 한 함수**를 본다. 화면이 따로 판정하면 버튼은 켜졌는데
 *    엔진은 조용히 거부하는 죽은 버튼이 된다(2026-08-25 성 37,500 사고와 같은 모양). */
export function decorLockReason(s: Pick<IslandState, "level" | "bond">, d: DecorDef): string | null {
  if (s.level < d.minLevel) return `섬 Lv.${d.minLevel}부터`;
  if (d.set === "couple" && s.bond.level < 3) return "유대 Lv.3부터";
  return null;
}
export type DecorSet = { id: string; name: string; emoji: string; bonusRating: number; perk: string };
export const DECOR_SETS: DecorSet[] = [
  { id: "spring", name: "봄 정원", emoji: "🌸", bonusRating: 30, perk: "작물 품질 +5%" },
  { id: "cozy", name: "아늑한 집", emoji: "🏮", bonusRating: 25, perk: "펫 에너지 감쇠 -10%" },
  { id: "beach", name: "바다", emoji: "🏖️", bonusRating: 30, perk: "펫 행복 감쇠 -10%" },
  { id: "couple", name: "커플 코너", emoji: "💑", bonusRating: 50, perk: "유대 XP +10%" },
  { id: "celestial", name: "천상", emoji: "🌌", bonusRating: 80, perk: "모든 XP +2%" },
  { id: "forest", name: "숲속", emoji: "🌲", bonusRating: 35, perk: "펫 청결 감쇠 -10%" },
  { id: "landmark", name: "랜드마크", emoji: "🏰", bonusRating: 150, perk: "쓰다듬기 코인 2배" },
  // 2026-09-23 — 퍽은 전부 실제로 계산에 들어간다(SET_PERK 참고)
  { id: "farm", name: "농장", emoji: "🌾", bonusRating: 40, perk: "생산 장식 속도 +25%" },
  { id: "hanok", name: "한옥", emoji: "🏯", bonusRating: 60, perk: "요리 효과 시간 +25%" },
  { id: "cafe", name: "카페 거리", emoji: "☕", bonusRating: 45, perk: "요리 판매 +10%" },
  { id: "winter", name: "겨울 마을", emoji: "⛄", bonusRating: 50, perk: "풍년 확률 +5%p" },
  { id: "fun", name: "놀이공원", emoji: "🎡", bonusRating: 90, perk: "손님 선물 +30%" },
];
/** 새 세트 퍽의 실제 값 — 설명문(perk)과 계산이 한 표를 보도록. */
export const SET_PERK = { farmSpeed: 0.8, hanokEffect: 1.25, cafeSell: 1.1, winterBumper: 0.05, funGuest: 1.3 } as const;
/* ── 히어로 장비 ────────────────────────────────────────────────
 * [사용자 요청 2026-08-05 "하트 재화로 할 것들 … 히어로 무기나 치장 아이템"]
 *
 * 왜 필요했나: 코인을 쓸 곳은 이미 있었지만(밭 확장 200~26,000 · 도구 · 데코 22종)
 * **캐릭터 자신에게 쓰는 곳이 없었다**. 섬은 꾸며지는데 히어로는 처음 모습 그대로였다.
 *
 * 설계 규칙
 *  · 슬롯 3개(무기·모자·망토) × 등급 3단 = 9종. 총 17,050💗 — 후반 코인 싱크로 충분하다.
 *  · 퍽은 **전부 순수 상방**. 없다고 막히는 콘텐츠가 없어야 '치장'과 '필수템'이 안 갈린다.
 *  · 슬롯마다 퍽 축이 다르다 — 무기=히어로 성장, 모자=농사 눈썰미, 망토=행복 유지.
 *    같은 축이면 최고 등급만 사면 되고 나머지는 죽은 아이템이 된다.
 *  · 게이트는 **펫 레벨**(가진 코인만으로 최고템 직행 금지). 전설 무기만 농사 스킬도 본다
 *    — 무등산수박과 같은 조건이라 '전설은 전설끼리' 묶인다.
 */
export type GearSlot = "weapon" | "hat" | "cape";
export const GEAR_SLOTS: GearSlot[] = ["weapon", "hat", "cape"];
export const GEAR_SLOT_LABEL: Record<GearSlot, string> = { weapon: "무기", hat: "모자", cape: "망토" };
export type GearDef = {
  key: string;
  slot: GearSlot;
  name: string;
  emoji: string;
  price: number;
  rarity: Rarity;
  /** 펫 레벨 요구. */
  minLevel: number;
  /** 농사 스킬 요구(전설 무기만). */
  minSkill?: number;
  /** 사람이 읽는 퍽 설명 — UI 가 그대로 쓴다. */
  perk: string;
  /** 케어 XP +% (무기). */
  careXpPct?: number;
  /** 수확 품질 점수 + (모자). */
  quality?: number;
  /** 행복 감쇠 완화 % (망토). */
  happyKeepPct?: number;
};
export const GEARS: GearDef[] = [
  /* 무기 — 히어로 성장(케어 XP) · 훈련 기술의 세기 */
  { key: "stick", slot: "weapon", name: "나무막대", emoji: "🪵", price: 360, rarity: "common", minLevel: 1, perk: "케어 경험치 +5%", careXpPct: 5 },
  { key: "wand", slot: "weapon", name: "별지팡이", emoji: "🪄", price: 2700, rarity: "rare", minLevel: 10, perk: "케어 경험치 +12%", careXpPct: 12 },
  { key: "icespear", slot: "weapon", name: "고드름창", emoji: "🧊", price: 6500, rarity: "epic", minLevel: 18, perk: "케어 경험치 +18%", careXpPct: 18 },
  { key: "melonsword", slot: "weapon", name: "무등산 수박검", emoji: "🗡️", price: 12000, rarity: "legendary", minLevel: 25, minSkill: 14, perk: "케어 경험치 +25%", careXpPct: 25 },
  { key: "galaxy", slot: "weapon", name: "은하검", emoji: "🌠", price: 26000, rarity: "legendary", minLevel: 40, minSkill: 18, perk: "케어 경험치 +34%", careXpPct: 34 },
  // 모자 — 농사 눈썰미(수확 품질)
  { key: "straw", slot: "hat", name: "밀짚모자", emoji: "👒", price: 450, rarity: "common", minLevel: 1, perk: "수확 품질 +4", quality: 4 },
  { key: "ribbon", slot: "hat", name: "리본모자", emoji: "🎀", price: 3000, rarity: "rare", minLevel: 10, perk: "수확 품질 +10", quality: 10 },
  { key: "wizard", slot: "hat", name: "마법사 모자", emoji: "🎩", price: 7000, rarity: "epic", minLevel: 18, perk: "수확 품질 +15", quality: 15 },
  { key: "crown", slot: "hat", name: "왕관", emoji: "👑", price: 13500, rarity: "legendary", minLevel: 25, perk: "수확 품질 +20", quality: 20 },
  { key: "starcrown", slot: "hat", name: "별관", emoji: "💫", price: 28000, rarity: "legendary", minLevel: 40, perk: "수확 품질 +28", quality: 28 },
  // 망토 — 편안함(행복 감쇠 완화)
  { key: "scarf", slot: "cape", name: "목도리", emoji: "🧣", price: 540, rarity: "common", minLevel: 1, perk: "행복이 5% 천천히 줄어요", happyKeepPct: 5 },
  { key: "cloak", slot: "cape", name: "별무늬 망토", emoji: "🌟", price: 3600, rarity: "rare", minLevel: 10, perk: "행복이 12% 천천히 줄어요", happyKeepPct: 12 },
  { key: "feather", slot: "cape", name: "깃털 망토", emoji: "🪶", price: 7500, rarity: "epic", minLevel: 18, perk: "행복이 18% 천천히 줄어요", happyKeepPct: 18 },
  { key: "aurora", slot: "cape", name: "오로라 망토", emoji: "🌌", price: 15000, rarity: "legendary", minLevel: 25, perk: "행복이 25% 천천히 줄어요", happyKeepPct: 25 },
  { key: "galaxycape", slot: "cape", name: "은하 망토", emoji: "🌌", price: 30000, rarity: "legendary", minLevel: 40, perk: "행복이 34% 천천히 줄어요", happyKeepPct: 34 },
];
export const gearDef = (k: string): GearDef | undefined => GEARS.find((g) => g.key === k);

export type HeroGear = { owned: string[]; equip: Partial<Record<GearSlot, string | null>> };
/** 저장된 구버전 상태엔 hero 가 없다 — 읽기는 항상 이걸 통과시킨다(무마이그레이션 호환). */
export const heroOf = (s: IslandState): HeroGear => s.hero ?? { owned: [], equip: {} };
/** 지금 장착 중인 장비들. */
export function equippedGear(s: IslandState): GearDef[] {
  const h = heroOf(s);
  return GEAR_SLOTS.map((sl) => h.equip[sl]).flatMap((k) => (k ? [gearDef(k)].filter(Boolean) : [])) as GearDef[];
}
/** 장착 퍽 합계(파생 · 순수). 저장하지 않는다 — 아이템을 바꾸면 즉시 따라온다. */
export function gearPerks(s: IslandState): { careXpPct: number; quality: number; happyKeepPct: number } {
  let careXpPct = 0;
  let quality = 0;
  let happyKeepPct = 0;
  for (const g of equippedGear(s)) {
    careXpPct += g.careXpPct ?? 0;
    quality += g.quality ?? 0;
    happyKeepPct += g.happyKeepPct ?? 0;
  }
  return { careXpPct, quality, happyKeepPct };
}
/** 살 수 없는 이유(없으면 null) — UI 가 **왜 잠겼는지** 그대로 띄운다.
 *  이 저장소는 '살 수 없는데 이유를 안 알려주던' 골드비료 사고를 겪었다. */
export function gearLockReason(s: IslandState, key: string, now: number): string | null {
  const g = gearDef(key);
  if (!g) return "없는 장비예요";
  const h = heroOf(s);
  if (h.owned.includes(key)) return null;
  const lv = petNow(s, now).level;
  if (lv < g.minLevel) return `히어로 Lv.${g.minLevel} 필요 (지금 ${lv})`;
  const sk = farmSkill(s.farm.skillXp);
  if (g.minSkill && sk < g.minSkill) return `농사 Lv.${g.minSkill} 필요 (지금 ${sk})`;
  if (s.coins < g.price) return `코인이 ${g.price - s.coins}💗 모자라요`;
  return null;
}
/** 구매 — 사면 **바로 장착**한다(사놓고 안 끼는 단계를 만들지 않는다). */
export function buyGear(s0: IslandState, key: string, now: number): IslandState {
  const g = gearDef(key);
  if (!g) return s0;
  if (gearLockReason(s0, key, now)) return s0;
  const s = clone(s0);
  const h = heroOf(s);
  if (h.owned.includes(key)) return s0;
  s.coins -= g.price;
  s.hero = { ...h, owned: [...h.owned, key], equip: { ...h.equip, [g.slot]: key } };
  discover(s, `gear_${key}`);
  pushLog(s, `${g.emoji} ${g.name} 을(를) 장착했어요! ${g.perk}`);
  return s;
}
/** 장착/해제 — 같은 걸 다시 누르면 벗는다. 가진 것만 낄 수 있다. */
export function equipGear(s0: IslandState, key: string | null, slot: GearSlot): IslandState {
  const h = heroOf(s0);
  if (key !== null && !h.owned.includes(key)) return s0;
  if (key !== null && gearDef(key)?.slot !== slot) return s0;
  const next = h.equip[slot] === key ? null : key;
  if ((h.equip[slot] ?? null) === next) return s0;
  const s = clone(s0);
  s.hero = { ...h, owned: [...h.owned], equip: { ...h.equip, [slot]: next } };
  const g = next ? gearDef(next) : null;
  pushLog(s, g ? `${g.emoji} ${g.name} 장착` : `${GEAR_SLOT_LABEL[slot]} 을(를) 벗었어요`);
  return s;
}
/** 장비 등급 — 슬롯 안 순서(1~5). 표의 순서가 곧 등급이다(가격·레벨 게이트도 같은 순서라 테스트가 잠근다). */
export function gearTier(key: string): number {
  const g = gearDef(key);
  if (!g) return 0;
  return GEARS.filter((x) => x.slot === g.slot).findIndex((x) => x.key === key) + 1;
}

/* ── 히어로 기술(2026-09-24) ─────────────────────────────────────
 * [사용자: "장비는 지금 너무 활용처가 없어"] 장비는 사도 퍼센트만 올라서 **보이는 게 없었다**
 * (펫 탭의 히어로 그림은 장비를 그리지도 않는다). 슬롯마다 **직접 누르는 기술**을 하나씩 준다 —
 * 낀 장비의 등급이 곧 기술의 세기다. 안 끼면 잠기고, 잠긴 이유를 말한다.
 *   무기 → 훈련 : 낚시 힘 '기세'(효과 칸 이름은 옛 hunt 그대로) + 성장 경험치
 *   모자 → 채집 : 제철 작물을 주워 온다(★ 바닥 = 모자 등급) + 가끔 거름
 *   망토 → 모험 : 하트 + 가끔 보물(거름 · 골드비료 · 생산 재료)
 * 셋 다 **기력·포만**을 쓴다 — 기술을 계속 쓰려면 먹이고 재워야 한다(돌봄과 장비가 한 고리).
 * ⚠ 돌봄 카운터(pet.care)는 안 올린다 — 진화 분기('가장 많이 해 준 돌봄')가 기술에 휩쓸리면 안 된다.
 * ⚠ 자는 동안엔 못 쓴다 — 재우기는 상대 화면에도 보이는 공유 상태다. */
export type HeroSkill = "train" | "forage" | "venture";
export type HeroSkillDef = { key: HeroSkill; slot: GearSlot; name: string; emoji: string; cdH: number; energy: number; hunger: number; unlock: string };
export const HERO_SKILLS: HeroSkillDef[] = [
  { key: "train", slot: "weapon", name: "훈련", emoji: "⚔️", cdH: 6, energy: 20, hunger: 10, unlock: "무기를 들면 열려요" },
  { key: "forage", slot: "hat", name: "채집", emoji: "🧺", cdH: 8, energy: 15, hunger: 5, unlock: "모자를 쓰면 열려요" },
  { key: "venture", slot: "cape", name: "모험", emoji: "🧭", cdH: 12, energy: 25, hunger: 15, unlock: "망토를 두르면 열려요" },
];
export const heroSkillDef = (k: HeroSkill): HeroSkillDef => HERO_SKILLS.find((x) => x.key === k)!;
/** 기술 수치 — 등급 t(1~5)에서 파생. 화면 문구(heroSkillText)와 실행(runHeroSkill)이 **같은 표**를 본다. */
export const HERO_SKILL_TUNE = {
  train: { buffPct: (t: number) => 10 + 10 * t, hours: 6, xp: (t: number) => 6 + 4 * t },
  forage: { count: (t: number) => 1 + Math.floor(t / 2), star: (t: number) => clamp(t, 1, 5), bonusStar: 0.25, fert: (t: number) => 0.1 + 0.05 * t, xp: 4 },
  venture: { coins: (t: number) => 60 + 50 * t, spread: 40, treasure: (t: number) => 0.2 + 0.06 * t, xp: 5 },
} as const;
/** 기술의 세기 = 그 슬롯에 낀 장비의 등급(없으면 0 = 잠김). */
export function heroSkillTier(s: IslandState, k: HeroSkill): number {
  const key = heroOf(s).equip[heroSkillDef(k).slot];
  return key ? gearTier(key) : 0;
}
/** 등급 t 의 기술이 **무엇을 해 주는지** 한 줄 — 장비 상점·기술 카드가 같은 문장을 쓴다. */
export function heroSkillText(k: HeroSkill, t: number): string {
  if (t <= 0) return heroSkillDef(k).unlock;
  if (k === "train") {
    const c = HERO_SKILL_TUNE.train;
    return `낚시 힘 +${c.buffPct(t)}% · ${c.hours}시간`;
  }
  if (k === "forage") {
    const c = HERO_SKILL_TUNE.forage;
    return `제철 작물 ${c.count(t)}개 · ★${c.star(t)} 이상`;
  }
  const c = HERO_SKILL_TUNE.venture;
  return `하트 ${c.coins(t)}~${c.coins(t) + c.spread} · 보물 ${Math.round(c.treasure(t) * 100)}%`;
}
export type ActStatus = { ok: boolean; reason: string | null; cdLeftMs: number };
/** 지금 기술을 쓸 수 있나 — 렌더 안전(비변형). 버튼과 runHeroSkill 이 **같은 판정**을 본다. */
export function heroSkillStatus(s: IslandState, k: HeroSkill, now: number): ActStatus {
  const d = heroSkillDef(k);
  const cdLeftMs = Math.max(0, (s.pet.cd[k] ?? 0) + d.cdH * HOUR - now);
  if (heroSkillTier(s, k) === 0) return { ok: false, reason: d.unlock, cdLeftMs: 0 };
  if (isAsleep(s, now)) return { ok: false, reason: "자는 중이에요", cdLeftMs };
  if (cdLeftMs > 0) return { ok: false, reason: null, cdLeftMs };
  const st = petNow(s, now).stats;
  if (st.energy < d.energy) return { ok: false, reason: `기력 ${d.energy} 필요`, cdLeftMs: 0 };
  if (st.hunger < d.hunger) return { ok: false, reason: "배고파해요", cdLeftMs: 0 };
  return { ok: true, reason: null, cdLeftMs: 0 };
}
/** 기술 쓰기. ⚠ 이름이 use… 로 시작하면 훅 규칙(린트)이 엔진 함수를 훅으로 본다 — run 으로 짓는다. */
export function runHeroSkill(s0: IslandState, k: HeroSkill, now: number): IslandState {
  if (!heroSkillStatus(s0, k, now).ok) return s0;
  const s = clone(s0);
  tick(s, now);
  const d = heroSkillDef(k);
  const t = heroSkillTier(s, k);
  const st = s.pet.stats;
  st.energy = clamp(st.energy - d.energy, 0, 100);
  st.hunger = clamp(st.hunger - d.hunger, 0, 100);
  s.pet.cd[k] = now;
  const face = petForm(s.pet.form).emoji;
  if (k === "train") {
    const c = HERO_SKILL_TUNE.train;
    const amount = c.buffPct(t);
    // 요리의 도시락 힘과 같은 칸(hunt) — 쌓이지 않고 **갱신**(더 긴 쪽 · 더 센 쪽), 요리 효과와 같은 규칙
    if (!s.buffs) s.buffs = {};
    const cur = s.buffs.hunt;
    const live = cur && cur.until > now ? cur : null;
    s.buffs.hunt = { until: Math.max(now + c.hours * HOUR, live?.until ?? 0), amount: Math.max(amount, live?.amount ?? 0) };
    addCareXp(s, c.xp(t), now);
    pushLog(s, `${face} 훈련 완료! ⚔️ 낚시 힘 +${amount}% (${c.hours}시간)`);
  } else if (k === "forage") {
    const c = HERO_SKILL_TUNE.forage;
    const season = seasonOf(now);
    const pool = CROPS.filter((x) => !x.unique && !x.legendXp && !x.legendBond && !x.legendHeal && (toolLevel(s, "greenhouse") >= 1 || x.season === season));
    const got: string[] = [];
    for (let i = 0; i < c.count(t) && pool.length; i++) {
      const crop = pool[Math.floor(rngNext(s) * pool.length)];
      const star = clamp(c.star(t) + (rngNext(s) < c.bonusStar ? 1 : 0), 1, 5);
      addToBox(s.farm.barn, crop.key, star, 1);
      discover(s, crop.key);
      got.push(`${crop.emoji}${crop.name} ${"★".repeat(star)}`);
    }
    const fert = rngNext(s) < c.fert(t);
    if (fert) s.farm.fert += 1;
    addCareXp(s, c.xp, now);
    pushLog(s, `${face} 채집에서 돌아왔어요 🧺 ${got.join(" · ")}${fert ? " · 거름 1" : ""}`);
  } else {
    const c = HERO_SKILL_TUNE.venture;
    const coins = c.coins(t) + Math.floor(rngNext(s) * (c.spread + 1));
    s.coins += coins;
    let loot = "";
    if (rngNext(s) < c.treasure(t)) {
      const r = rngNext(s);
      if (r < 0.1 && t >= 3) {
        s.farm.gold += 1;
        loot = "골드비료 1 ✨";
      } else if (r < 0.4) {
        const g = GOODS[Math.floor(rngNext(s) * GOODS.length)];
        const n = 1 + Math.floor(t / 2);
        addToBox(s.farm.barn, g.key, clamp(2 + Math.floor(t / 2), 1, 5), n);
        discover(s, `goods_${g.key}`);
        loot = `${g.emoji}${g.name} ${n}`;
      } else {
        s.farm.fert += 1;
        loot = "거름 1";
      }
    }
    addCareXp(s, c.xp, now);
    pushLog(s, `${face} 모험에서 돌아왔어요 🧭 +${coins}💗${loot ? ` · 보물: ${loot}` : ""}`);
  }
  return s;
}

/* ── 돌봄 상태(2026-09-24) — 케어 데크가 '왜 못 누르는지'를 말하게 ──────────
 * 예전 버튼은 쿨다운만 보고 켜고 껐다. 놀기는 엔진이 기력 15 미만이면 조용히 무시해서
 * **눌러도 아무 일 없는 버튼**이 됐다. 판정을 여기 한 곳에 두고 화면은 이유만 읽는다.
 * ⚠ 각 액션 함수의 가드와 같아야 한다 — petcare.test 가 무작위 상태에서 둘을 맞춰 본다. */
export type CareKey = "feed" | "play" | "clean" | "hug" | "rest" | "medicine";
export function careStatus(s: IslandState, k: CareKey, now: number): ActStatus {
  const a = TUNING.pet.action;
  const cdH = k === "medicine" ? 0 : a[k].cdH;
  const cdLeftMs = cdH ? Math.max(0, (s.pet.cd[k] ?? 0) + cdH * HOUR - now) : 0;
  if (cdLeftMs > 0) return { ok: false, reason: null, cdLeftMs };
  if (k === "play" && petNow(s, now).stats.energy < 15) return { ok: false, reason: "기력 15 필요", cdLeftMs: 0 };
  if (k === "medicine") {
    if (!s.pet.sick && petNow(s, now).stats.health >= 100) return { ok: false, reason: "건강해요 ✓", cdLeftMs: 0 };
    if (s.coins < a.medicine.cost) return { ok: false, reason: `하트 ${a.medicine.cost} 필요`, cdLeftMs: 0 };
  }
  return { ok: true, reason: null, cdLeftMs: 0 };
}

export const DECOR_COLS = 6;
export const DECOR_ROWS = 4;
/* 섬 확장 [사용자 요청 2026-08-11 "밭 말고 섬을 늘릴 수 있어야해"] — 마당이 해변 쪽으로
 * **앞줄**을 얻는다(뒷줄은 수평선에 닿아 자리가 없고, 그리드 인덱스 인접 = 화면 인접이
 * 유지되어야 조합(가로·세로 맞닿음) 판정이 안 뒤틀린다). 최대 +2줄 = 24 → 36칸. */
export const DECOR_ROWS_MAX = DECOR_ROWS + 2;
/** 확장 비용·게이트 — 후반 코인 싱크(장비 총액과 같은 축). 섬 레벨이 문이다. */
export const ISLAND_EXPANSIONS: { cost: number; minLevel: number }[] = [
  { cost: 25_000, minLevel: 20 },
  { cost: 60_000, minLevel: 30 },
];
/** 지금 배치 가능한 줄 수. 저장은 `islandExp`(옵셔널 — 무마이그레이션). */
export const decorRowsOf = (s: { islandExp?: number }): number =>
  DECOR_ROWS + Math.min(ISLAND_EXPANSIONS.length, s.islandExp ?? 0);

/** 섬 확장 실행 — 코인·레벨 게이트. 밭 확장(expandPlots)과 같은 문법. */
export function expandIsland(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  const n = s.islandExp ?? 0;
  const next = ISLAND_EXPANSIONS[n];
  if (!next || s.level < next.minLevel || s.coins < next.cost) return s0;
  tick(s, now);
  s.coins -= next.cost;
  s.islandExp = n + 1;
  addIslandXp(s, 60);
  pushLog(s, `🏝️ 섬이 넓어졌어요! 마당에 한 줄(+${DECOR_COLS}칸)이 생겼어요`);
  return s;
}

/** 확장이 잠긴 이유 — 살 수 없는데 이유를 안 알려준 골드비료 사고 재발 방지. */
export function islandExpandLockReason(s: IslandState): string | null {
  const n = s.islandExp ?? 0;
  const next = ISLAND_EXPANSIONS[n];
  if (!next) return "더 넓힐 수 없어요 (최대)";
  if (s.level < next.minLevel) return `섬 Lv.${next.minLevel} 필요`;
  if (s.coins < next.cost) return `${(next.cost - s.coins).toLocaleString()}💗 부족`;
  return null;
}

/* ── 이웃 조합 ─────────────────────────────────────────────────
 * 꾸미기가 '사서 놓기'에서 끝나던 이유는 **위치가 결과에 전혀 안 걸려 있어서**였다
 * (평점 = 등급 합 + 세트, 좌표는 아무 데도 안 쓰임 → 빈 칸 아무 데나 = 정답).
 * 인접한 두 장식이 이름 있는 장면을 만들면 평점·도감·손님이 따라오게 해서,
 * '옮겨 보는 것' 자체가 플레이가 되게 한다. [2026-08-03]
 *
 * 절반은 **세트를 가로지르게** 짰다 — 세트만 모으면 되는 게 아니라 섞어 봐야 나온다. */
export type DecorCombo = {
  id: string;
  a: string;
  b: string;
  name: string;
  emoji: string;
  rating: number;
  line: string; // 발견 시 로그에 붙는 한 줄
};
export const DECOR_COMBOS: DecorCombo[] = [
  // 같은 세트 안 — 초반에 자연스럽게 걸린다
  { id: "flowerbed", a: "tulip", b: "blossom", name: "꽃밭", emoji: "🌷", rating: 12, line: "온통 꽃 향기예요" },
  { id: "garden", a: "tulip", b: "butterfly", name: "나비 정원", emoji: "🦋", rating: 18, line: "나비가 튤립에 앉았어요" },
  { id: "reading", a: "candle", b: "books", name: "한밤의 독서", emoji: "🕯️", rating: 18, line: "촛불 아래 책장 넘기는 소리" },
  { id: "gallery", a: "frame", b: "sofa", name: "우리 갤러리", emoji: "🖼️", rating: 16, line: "소파에 앉아 액자를 보네요" },
  { id: "beachday", a: "umbrella", b: "shell", name: "해변 산책", emoji: "⛱️", rating: 16, line: "조개를 주웠어요" },
  { id: "tidepool", a: "crab", b: "wave", name: "게의 웅덩이", emoji: "🦀", rating: 22, line: "게가 파도를 피해 옆걸음" },
  { id: "lovers", a: "hearts", b: "ferris", name: "관람차 데이트", emoji: "🎡", rating: 24, line: "꼭대기에서 손을 잡았어요" },
  { id: "promise", a: "ring", b: "cheers", name: "그날의 약속", emoji: "💍", rating: 30, line: "잔을 부딪치며 반지를 건넸어요" },
  { id: "wishstar", a: "stars", b: "comet", name: "별똥별 소원", emoji: "🌠", rating: 24, line: "둘이 같은 소원을 빌었어요" },
  // 세트를 가로지르는 조합 — 섞어야 나온다
  { id: "sunnyseat", a: "sunflower", b: "chair", name: "해바라기 자리", emoji: "🌻", rating: 18, line: "볕이 잘 드는 자리예요" },
  { id: "rosemoon", a: "rose", b: "moon", name: "장미빛 달밤", emoji: "🌹", rating: 26, line: "달빛에 장미가 물들었어요" },
  { id: "moonsea", a: "moon", b: "wave", name: "달빛 바다", emoji: "🌙", rating: 28, line: "물결마다 달이 부서져요" },
  { id: "stargazing", a: "planet", b: "sofa", name: "소파 별보기", emoji: "🪐", rating: 30, line: "누워서 행성을 세다 잠들었어요" },
  { id: "seasidetoast", a: "cheers", b: "umbrella", name: "바닷가 건배", emoji: "🥂", rating: 22, line: "파라솔 아래 잔을 들었어요" },
  { id: "candlelit", a: "candle", b: "hearts", name: "촛불 고백", emoji: "💕", rating: 22, line: "촛불이 하트를 비춰요" },
  { id: "petalstar", a: "blossom", b: "stars", name: "별 뿌린 들꽃", emoji: "⭐", rating: 20, line: "꽃잎에 별빛이 내려앉았어요" },
  /* 숲속·랜드마크 조합(2026-08-05) — 새 장식도 **놓는 자리**가 의미를 갖게.
     '모든 장식은 최소 하나의 조합에 쓰인다' lock 이 이걸 강제한다. */
  { id: "firewood", a: "pine", b: "stump", name: "장작 준비", emoji: "🪓", rating: 20, line: "겨울 준비 끝!" },
  { id: "bonfire", a: "campfire", b: "stump", name: "모닥불 자리", emoji: "🔥", rating: 26, line: "여기 앉아서 불멍하자" },
  { id: "forestcabin", a: "mushhouse", b: "pine", name: "숲속 오두막", emoji: "🏕️", rating: 34, line: "숲에 우리 집이 생겼어" },
  { id: "forestlord", a: "deer", b: "pine", name: "숲의 주인", emoji: "🦌", rating: 42, line: "사슴이 나무 사이로 지나가" },
  { id: "firedate", a: "campfire", b: "hearts", name: "불멍 데이트", emoji: "💗", rating: 38, line: "따뜻하고 조용한 밤" },
  { id: "proposal", a: "fountain", b: "hearts", name: "분수 앞 고백", emoji: "⛲", rating: 55, line: "물소리에 심장이 뛰어" },
  { id: "seamark", a: "lighthouse", b: "wave", name: "등대와 파도", emoji: "🌊", rating: 60, line: "멀리서도 길을 찾을 수 있게" },
  { id: "moonbath", a: "hotspring", b: "moon", name: "달빛 노천탕", emoji: "🌕", rating: 70, line: "달 보면서 몸 담그기" },
  { id: "starbridge", a: "bridge", b: "stars", name: "별 건너는 다리", emoji: "🌉", rating: 80, line: "별까지 건너갈 수 있을 것 같아" },
  { id: "vow", a: "castle", b: "ring", name: "성의 서약", emoji: "👑", rating: 100, line: "여기서 오래오래 살자" },
  /* 2026-09-23 다섯 세트 조합 — 새 장식 26종이 전부 최소 하나에 쓰인다. 절반 가까이 옛 세트와 섞인다.
     ⚠ 달·소나무는 이제 조합 차수가 4다(상한). 더 붙이지 마라(islandcombo.test). */
  { id: "honeygarden", a: "beehive", b: "sunflower", name: "꿀벌 정원", emoji: "🐝", rating: 22, line: "벌이 해바라기에서 꿀을 모아요" },
  { id: "coopyard", a: "henhouse", b: "haystack", name: "닭장 마당", emoji: "🐔", rating: 20, line: "닭이 건초 위에서 졸아요" },
  { id: "pasture", a: "cowshed", b: "windmill", name: "목장 풍경", emoji: "🐄", rating: 28, line: "풍차 아래 젖소가 풀을 뜯어요" },
  { id: "fieldguard", a: "scarecrow", b: "haystack", name: "들판 지킴이", emoji: "🌾", rating: 18, line: "허수아비가 건초를 지켜요" },
  { id: "tulipmill", a: "windmill", b: "tulip", name: "풍차와 튤립", emoji: "🌷", rating: 26, line: "튤립 너머로 풍차가 돌아요" },
  { id: "backyard", a: "jangdok", b: "stonewall", name: "장독대 뒤뜰", emoji: "🏺", rating: 22, line: "돌담 옆에서 장이 익어가요" },
  { id: "lotuspavilion", a: "pavilion", b: "lotus", name: "연꽃 정자", emoji: "🪷", rating: 34, line: "정자에 앉아 연꽃을 봐요" },
  { id: "lanternnight", a: "lantern", b: "moon", name: "청사초롱 달밤", emoji: "🏮", rating: 30, line: "초롱불 위로 보름달" },
  { id: "pinewall", a: "stonewall", b: "pine", name: "돌담길", emoji: "🌲", rating: 20, line: "소나무 그늘 돌담길 산책" },
  { id: "pondbutterfly", a: "lotus", b: "butterfly", name: "연못의 나비", emoji: "🦋", rating: 22, line: "나비가 연꽃에 앉았어요" },
  { id: "terrace", a: "cafetable", b: "coffeecart", name: "노천 카페", emoji: "☕", rating: 24, line: "커피 한 잔 하고 갈래요?" },
  { id: "todaymenu", a: "menuboard", b: "coffeecart", name: "오늘의 메뉴", emoji: "📋", rating: 20, line: "오늘은 녹차라떼 추천" },
  { id: "nightcafe", a: "stringlights", b: "cafetable", name: "밤의 카페", emoji: "✨", rating: 26, line: "전구 불빛 아래 수다" },
  { id: "readinggreen", a: "plantpot", b: "books", name: "책 읽는 창가", emoji: "🪴", rating: 18, line: "초록 잎 옆에서 책장을 넘겨요" },
  { id: "snowday", a: "snowman", b: "xmastree", name: "눈 오는 날", emoji: "⛄", rating: 26, line: "트리 옆 눈사람이 웃어요" },
  { id: "sledride", a: "sled", b: "snowman", name: "썰매 타기", emoji: "🛷", rating: 22, line: "눈사람이 썰매를 밀어 줘요" },
  { id: "warmigloo", a: "igloo", b: "campfire", name: "이글루 모닥불", emoji: "🔥", rating: 30, line: "얼음집 앞 따뜻한 불" },
  { id: "xmasmorning", a: "giftbox", b: "xmastree", name: "크리스마스 아침", emoji: "🎁", rating: 28, line: "트리 밑에 선물이 쌓였어요" },
  { id: "merrygoround", a: "carousel", b: "balloons", name: "회전목마", emoji: "🎠", rating: 34, line: "풍선 들고 목마를 타요" },
  { id: "candydate", a: "cottoncandy", b: "balloons", name: "솜사탕 데이트", emoji: "🍭", rating: 26, line: "솜사탕 하나 나눠 먹어요" },
  { id: "circusparade", a: "circustent", b: "minitrain", name: "서커스 행진", emoji: "🎪", rating: 32, line: "기차 타고 서커스 구경" },
  { id: "rainbowtrain", a: "minitrain", b: "bridge", name: "무지개 기차", emoji: "🌈", rating: 40, line: "기차가 무지개다리를 건너요" },
  { id: "funfair", a: "cottoncandy", b: "ferris", name: "놀이공원 데이트", emoji: "🎡", rating: 30, line: "관람차 꼭대기에서 솜사탕" },
];
export const comboDef = (id: string): DecorCombo | undefined => DECOR_COMBOS.find((c) => c.id === id);
/** 이 장식이 한쪽을 맡는 조합들 — 상점이 "이걸 사면 뭐가 열리나"를 보여 줄 때. */
export const combosWith = (key: string): DecorCombo[] => DECOR_COMBOS.filter((c) => c.a === key || c.b === key);

/* ── 손님 ──────────────────────────────────────────────────────
 * 발견한 조합의 '소문'을 듣고 하루 한 명이 찾아온다. 손님이 보고 싶어 하는 조합이
 * **지금 붙어 있어야** 맞이할 수 있다 → 매일 섬을 다시 들여다보고 옮기게 된다.
 * 위시(장식 하나를 사라)와 역할이 겹치지 않는다: 위시=구매, 손님=배치. */
export type Guest = { id: string; name: string; emoji: string; line: string };
export const GUESTS: Guest[] = [
  { id: "hedgehog", name: "고슴도치 우편배달부", emoji: "🦔", line: "소문 듣고 편지 돌리다 들렀어요" },
  { id: "bunny", name: "떠돌이 토끼", emoji: "🐰", line: "옆 섬에서 헤엄쳐 왔어요" },
  { id: "turtle", name: "느긋한 거북", emoji: "🐢", line: "사흘 걸려 도착했답니다" },
  { id: "bird", name: "여행하는 새", emoji: "🐦", line: "하늘에서도 보이더라고요" },
  { id: "seal", name: "물범 사진가", emoji: "🦭", line: "한 장만 찍어도 될까요?" },
  { id: "squirrel", name: "다람쥐 수집가", emoji: "🐿️", line: "도토리랑 바꿔 드릴게요" },
];

// ── 상태 타입 ───────────────────────────────────────────────────
export type PetStats = { hunger: number; happy: number; energy: number; clean: number; health: number };
export type Pet = {
  form: string;
  name: string;
  careXp: number; // 누적
  stats: PetStats;
  cq: number;
  neglect: number;
  sick: boolean;
  cd: Record<string, number>; // 액션→마지막 실행 ms
  pendingEvolve: boolean;
  sleepUntil?: number; // 재우기 후 이 시각까지 잠(공유 — 상대 폰에서도 자는 모습). 탭으로 깨움
  /** 무등산수박을 먹인 횟수 — 신화 분기(무등산호랑이)의 재료. 옵셔널 = 무마이그레이션. */
  legendFed?: number;
  /** 케어 액션별 횟수 — **성장기 분기의 재료**(careStyle). 옵셔널 = 무마이그레이션.
   *  기록이 없는 구버전 저장분은 예전대로 CQ 로 가른다(nextEvolution 참조). */
  care?: Partial<Record<CareAct, number>>;
  /** 은퇴로 막 태어난 알 — **첫 이름은 무료**. 옵셔널 = 무마이그레이션(기존 펫은 해당 없음).
   *  [2026-09-23] 새 알은 늘 "새 친구"로 태어나는데 이름을 지으려면 하트 2,000 이 들었다 —
   *  갓 태어난 아이 이름값을 받는 셈이었다. 동의 절차는 그대로 둔다(둘의 펫이다). */
  nameFree?: boolean;
};
export type Plot = {
  crop: CropKey | null;
  plantedAt: number | null;
  wateredAt: number | null; // 마지막 물준 시각(하루 유효)
  fert: number; // 품질 보너스 합산 = fertQuality(fertStack, gold)
  // ↓ 신규 필드는 전부 옵셔널 + `?? 기본값` 읽기 — 저장된 구버전 JSONB 와 무마이그레이션 호환
  fertStack?: number; // 일반 비료 누적 단계 0~fertStackMax
  gold?: boolean; // 골드비료 적용 여부(밭당 1회)
  lucky?: boolean; // 행운의 두둑(심기 시 8% 롤 — 순수 상방)
  /** 다시 열리는 작물(Crop.regrow)을 이 포기에서 몇 번 땄나. 옵셔널 = 무마이그레이션. */
  cycle?: number;
  /** 마지막으로 거둔 작물 — 밭 궁합이 '방금 거둔 이웃'도 짝으로 인정하게(COMPANION_GRACE). */
  prev?: { crop: CropKey; at: number };
};
export type CraftSlot = { product: ProductKey | null; startAt: number | null; star: number };
export type Barn = Record<string, { qty: number; star: number }>; // cropKey → 보관(수확물, 평균 star)
/** at = 생산 장식의 생산 시작(마지막으로 모은) 시각. 옵셔널 — 생산 장식만 쓴다(무마이그레이션). */
export type Placed = { id: string; key: string; x: number; y: number; at?: number };
export type DailyQuest = { id: string; label: string; goal: number; prog: number; reward: number; xp: number; claimed: boolean };
export type IslandState = {
  /** 이벤트 물고기를 수조에 한 번 넣은 적이 있는 계열(lib/eventfish) — 그 뒤로는 낚이지 않는다. 맨 위 칸이라 옛 앱 · 다른 화면이 그대로 흘린다 */
  eventKept?: string[];
  v: number;
  seed: number;
  rng: number; // 결정적 RNG 카운터
  lastTick: number;
  coins: number;
  level: number;
  xp: number;
  pet: Pet;
  farm: {
    plots: Plot[];
    barn: Barn;
    skillXp: number;
    sprinkler: boolean;
    greenhouse: boolean;
    /** 농기구 단계(0~3) — 옵셔널 = 무마이그레이션. 읽기는 toolLevel() 로만(옛 boolean 을 단계로 읽는다). */
    tools?: Partial<Record<ToolKey, number>>;
    /** 퇴비통 칸들(시작 시각 · 넣은 작물). 읽기는 compostBins() 로. */
    compost?: CompostBin[];
    /** 파종기 자동 다시 심기 — 기본 켜짐(false 일 때만 끈다). */
    autoReplant?: boolean;
    fert: number; // 일반 비료 보유
    gold: number; // 골드 비료 보유
    craft: CraftSlot[];
    rainDay?: string; // 비 오는 날 자동 급수를 하루 1회로 막는 가드(KST 날짜)
    /** 찬장 — 만든 요리를 **보관**한다(제품 키 → 수량·평균 ★). 옵셔널 = 무마이그레이션.
     *  예전엔 완성 즉시 팔기·간식·선물 중 하나를 골라야 해서 주문·단계 요리에 쓸 방법이 없었다. */
    pantry?: Barn;
  };
  decor: Placed[];
  /** 히어로 장비 — 옵셔널: 저장된 구버전 JSONB 에 없다(무마이그레이션). 읽기는 heroOf() 로. */
  hero?: HeroGear;
  /** 옛 사냥(2026-10-31 삭제)의 기록 — 주작 축이 best 만 읽는다 */
  hunt?: { best: number; [k: string]: number };
  /** 정원 합치기(밀어서 합치는 퍼즐) 기록 — 사람별 최고 점수 · 하트 하루 상한. 옵셔널 = 무마이그레이션. 읽기는 merge.ts 의 mergeOf() 로. */
  merge?: MergeRecord;
  /** 우리 수조 — 옵셔널 = 무마이그레이션. 읽기는 aquarium.ts 의 aquaOf() 로. */
  aquarium?: AquaState;
  /** 낚시 — 레벨 · 능력치 · 장비. 옵셔널 = 무마이그레이션. 읽기는 fishing.ts 의 fishingOf() 로. */
  fishing?: FishingState;
  /** 낚시 업그레이드(2026-11-12) — 편지 · 숙련도 · 보물 · 만든 미끼 · 꾸미기 …. 옵셔널 = 무마이그레이션. 읽기는 fishplus.ts 의 fishPlusOf() 로.
   *  s.fishing 안에 두면 fishingOf 가 아는 칸만 다시 만들어 지운다(옛 앱도) — 그래서 맨 위 칸이다 */
  fishPlus?: Record<string, unknown>;
  /* (bubble — 보글보글 기록. 게임은 2026-09-24 지웠다. 옛 저장분에 남은 칸은 clone 의 ...s 로
     그대로 흘러가기만 하고 아무도 안 읽는다 — 지우려고 쓰기를 따로 하지 않는다.) */
  sets: string[]; // 완성 세트 id
  catalog: string[]; // 발견한 것들(작물/데코/펫형)
  bond: { level: number; xp: number };
  quest: { date: string; list: DailyQuest[]; chest: boolean };
  streak: { count: number; lastDay: string | null; rewardIdx: number };
  ddayDate: string | null;
  ddayClaimed: number[]; // 받은 마일스톤 일수
  daily: Record<string, string>; // uid → 오늘 출석 날짜
  togetherDate: string | null;
  giftDate: string | null; // 선물 일일캡 기준 날짜
  giftCount: number;
  petDate: string | null; // 쓰다듬기 보상 일일캡 기준 날짜(KST)
  petCount: number;
  wishDay?: string | null; // 오늘의 위시 장식 보상 수령 날짜(KST) — 하루 1회 가드
  guestDay?: string | null; // 오늘 손님 맞이 날짜(KST) — 하루 1회 가드. 옛 저장분엔 없어도 됨
  guestCount?: number; // 맞이한 손님 누적(업적용)
  /** 함께 액션 대기. score=걸어둔 쪽 플레이 점수(coop) · name=제안한 이름(rename).
   *  ⚠ 둘 다 옵셔널 — 옛 저장분에는 없다(무마이그레이션). */
  pending: { type: string; by: string; at: number; score?: number; name?: string }[];
  achievements: string[];
  museum: string[]; // 은퇴한 최종 펫형(서로 다른 폼 — 같은 폼을 또 은퇴시켜도 한 칸)
  /** 은퇴 횟수(= 지나간 생). 옵셔널 = 무마이그레이션 — 없으면 박물관 수로 근사(evoContextOf).
   *  성장기 동점을 생마다 다르게 돌리는 데 쓴다. museum 은 중복을 안 세서 이 역할을 못 한다. */
  lives?: number;
  /** 섬 확장 횟수(0~2) — 옵셔널 = 구버전 저장분 무마이그레이션. 줄 수는 decorRowsOf(). */
  islandExp?: number;
  /** 켜져 있는 요리 효과(지속형). 옵셔널 = 무마이그레이션. 읽기는 buffAmount(). */
  buffs?: Partial<Record<BuffKind, { until: number; amount: number }>>;
  /** 오늘의 주문 게시판. 옵셔널 = 무마이그레이션 — 섬을 열 때(claimVisit) 그날 것이 채워진다. */
  orders?: { day: string; list: Order[] };
  /** 처리한 주문 누적(업적·보너스). */
  orderCount?: number;
  /** 누가 · 언제 한 일인지 붙인 소식(최근 30) — 화면이 '자리 비운 사이' 카드에 쓴다. 엔진은 안 읽는다.
   *  옵셔널 = 무마이그레이션. 쓰기는 lib/islandsync 의 withFeed 한 곳. */
  feed?: { at: number; by: string; msg: string }[];
  /** 저장 표식 링(최근 SAVE_MARKS) — 응답을 잃은 저장이 들어갔는지 다시 받은 상태로 가린다. 엔진은 안 읽는다.
   *  옵셔널 = 무마이그레이션. 쓰기는 couple.ts 의 saveIsland 한 곳(lib/islandsync 의 withSaveMark). */
  _saves?: string[];
  /** 시즌 미션(2026-11-13) — 이번 달 함께 센 수 · 받은 단계. 옵셔널 = 무마이그레이션. 읽기 · 쓰기는 lib/season 한 곳 */
  season?: Record<string, unknown>;
  /** 시즌 펫 칭호(2026-11-18) — { list: [{m, t, at}], on? }. 최상위에 둔 이유는 옛 앱이 aquarium 류를 다시 지어도 남게.
   *  옵셔널 = 무마이그레이션. 읽기 · 쓰기는 lib/season 한 곳(petTitlesOf · wornOf · wearTitle · markClaimed). 엔진은 안 읽는다 */
  petTitle?: Record<string, unknown>;
  /** 같이 하는 습관 하트 정산 열쇠 링(최근 60, '날짜|습관 id') — 같은 습관 · 하루를 두 번 주지 않고 하루 상한을 센다(2026-11-13 §10.27).
   *  **클라이언트가 쓰는 칸**이다(서버는 모양 · 크기만 본다). 옵셔널 = 무마이그레이션. 쓰기는 lib/habits 의 settleHabitPay 한 곳. 엔진은 안 읽는다. */
  habitPay?: string[];
  /** 주인 레이드 점수(2026-11-18) — 주인마다 이번 출현에 둘이 낸 점수 · 토벌 때 준 배율. 옵셔널 = 무마이그레이션. 읽기 · 쓰기는 lib/bossmark 한 곳.
   *  s.fishing 안이 아니라 맨 위 칸인 이유: 옛 앱이 s.fishing 을 아는 칸으로 다시 지어 모르는 칸을 버린다 */
  raidMark?: Record<string, unknown>;
  /** 보내 준 물고기가 주인을 부른 시간(2026-11-18) — 오늘 쓴 시간 · 주인마다 이번 쉬는 동안 모은 시간. 옵셔널. 읽기 · 쓰기는 lib/bosscall 한 곳 */
  bossCall?: Record<string, unknown>;
  /** 수조 조명(2026-11-18) — 산 조명 · 켠 조명. 옵셔널. 하트로 산 것이라 옛 앱이 다시 짓는 s.aquarium · s.aquaPlus 가 아니라 맨 위 칸. 읽기 · 쓰기는 lib/aqualight 한 곳 */
  aquaLight?: Record<string, unknown>;
  /** 사냥시키기(2026-12-28) — 오늘 사냥꾼마다 시킨 수. 옵셔널. 읽기는 lib/huntcall · 쓰기는 aquarium.ts 의 huntNow 한 곳 */
  aquaHunt?: Record<string, unknown>;
  /** 이무기의 못(2026-12-08) — 오늘 사람마다 던진 수 · 개체마다 놓친 인연 · 정하지 않은 개체. 옵셔널. 읽기 · 쓰기는 lib/imugi 한 곳 */
  imugi?: Record<string, unknown>;
  /** 바다에서 할 거리(2026-12-27) — 난파선 · 이벤트 도장 · 등대 · 훈장 · 기록 코스 · 사람마다 배 꾸미기. 옵셔널. 읽기 · 쓰기는 lib/sealog 한 곳.
   *  fishPlus.voyage 안이 아니라 맨 위 칸인 이유: 옛 앱이 voyage 를 아는 칸으로 다시 지어 모르는 칸을 버린다 */
  seaLog?: Record<string, unknown>;
  log: string[];
};

// ── 유틸: RNG · 로그 · 복제 ─────────────────────────────────────
function rngNext(s: IslandState): number {
  s.rng = (s.rng + 1) | 0;
  let a = (s.seed ^ (s.rng * 0x9e3779b1)) >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pushLog(s: IslandState, msg: string) {
  s.log = [msg, ...s.log].slice(0, 50);
}
function discover(s: IslandState, key: string) {
  if (!s.catalog.includes(key)) s.catalog.push(key);
}
function clone(s: IslandState): IslandState {
  return {
    ...s,
    // ⚠ care 도 얕은 복사 — 공유하면 bumpCare 가 이전 상태까지 바꿔 놓는다(엔진은 불변 전제).
    pet: { ...s.pet, stats: { ...s.pet.stats }, cd: { ...s.pet.cd }, care: { ...s.pet.care } },
    farm: {
      ...s.farm,
      plots: s.farm.plots.map((p) => ({ ...p })),
      barn: Object.fromEntries(Object.entries(s.farm.barn).map(([k, v]) => [k, { ...v }])),
      craft: s.farm.craft.map((c) => ({ ...c })),
      ...(s.farm.pantry
        ? { pantry: Object.fromEntries(Object.entries(s.farm.pantry).map(([k, v]) => [k, { ...v }])) }
        : {}),
    },
    ...(s.buffs ? { buffs: Object.fromEntries(Object.entries(s.buffs).map(([k, v]) => [k, { ...v }])) } : {}),
    ...(s.orders
      ? { orders: { ...s.orders, list: s.orders.list.map((o) => ({ ...o, items: o.items.map((it) => ({ ...it })) })) } }
      : {}),
    decor: s.decor.map((d) => ({ ...d })),
    // hero 는 옵셔널이라 있을 때만 깊은 복사(없으면 undefined 그대로 — 구버전 상태 보존)
    ...(s.hero ? { hero: { ...s.hero, owned: [...s.hero.owned], equip: { ...s.hero.equip } } } : {}),
    ...(s.hunt ? { hunt: { ...s.hunt } } : {}),
    sets: [...s.sets],
    catalog: [...s.catalog],
    bond: { ...s.bond },
    quest: { ...s.quest, list: s.quest.list.map((q) => ({ ...q })) },
    streak: { ...s.streak },
    ddayClaimed: [...s.ddayClaimed],
    daily: { ...s.daily },
    pending: s.pending.map((p) => ({ ...p })),
    achievements: [...s.achievements],
    museum: [...s.museum],
    log: [...s.log],
  };
}
export { kstDate };  // 단일 소스(lib/kst) 재수출 — 기존 import 경로 유지

// ── 파생: 펫 레벨 · 스테이지 · 기분 ─────────────────────────────
/** 누적 케어XP → 레벨(앵커 구간 선형). */
export function petLevel(careXp: number): number {
  const a = TUNING.pet.lvlAnchors;
  if (careXp <= 0) return 1;
  for (let i = 0; i < a.length - 1; i++) {
    const [l0, x0] = a[i];
    const [l1, x1] = a[i + 1];
    if (careXp < x1) return Math.floor(l0 + ((careXp - x0) / (x1 - x0)) * (l1 - l0));
  }
  return a[a.length - 1][0];
}
export const petStage = (form: string): number => petForm(form).stage;

// ── 지연 tick: 감쇠 · 성장 · 가공 · 질병 · 진화대기 ─────────────
/* ⚠ 정산은 쪼개서 = 한 번에(2026-11-06 게임 리뷰). 예전엔 경과 시간 전체를 한 번에 판정해서
   펫 상태가 '누가 얼마나 자주 눌렀나'에 따라 달랐다 — 끝에서 배고픔이 0 이면 구간 전체에 행복 −20/일,
   질병 굴림은 부를 때마다 한 번, 건강은 구간 끝 상태로만. 이제는
   · 연속 감쇠는 정확히 합쳐지는 식(직선 + 바닥) — 배고픔이 0 에 닿은 시각부터만 행복이 더 준다.
   · 질병 · 감기 · 건강은 정시 경계(절대 시각)마다 1시간 몫 — 몇 번에 나눠 정산하든 같은 경계를 같은 순서로 지난다.
   · 아주 오래(TICK_FINE_MS 넘게) 비운 앞부분은 한 번에(옛 식) — 경계를 끝없이 밟지 않게. 어차피 스탯은 바닥이다.
   island.test 의 '쪼개서 = 한 번에' 가 잠근다(수조 tickAqua 와 같은 약속). */
const TICK_FINE_MS = 14 * DAY_MS;
/** 0 근처 부동소수 찌꺼기를 0 으로 — 쪼갠 감쇠의 합이 1e-15 로 남아 '0 에 닿음'을 놓치지 않게 */
const snap0 = (v: number) => (Math.abs(v) < 1e-7 ? 0 : v);
type TickPerks = { energy: number; clean: number; happy: number };

/** 연속 감쇠 한 토막(ms). 직선 + 바닥이라 토막을 어떻게 나눠도 합이 같다. */
function decaySpan(s: IslandState, p: TickPerks, ms: number): void {
  const d = ms / DAY_MS;
  const st = s.pet.stats;
  const before = { ...st };
  const dec = TUNING.pet.decay;
  st.hunger = snap0(clamp(st.hunger - dec.hunger * d, 0, 100));
  // 배고픔이 바닥인 시간만큼만 행복 −20/일 — 바닥에 닿은 정확한 시각부터 센다
  const starve = dec.hunger > 0 ? Math.max(0, d - Math.max(0, before.hunger) / dec.hunger) : before.hunger <= 0 ? d : 0;
  st.happy = snap0(clamp(st.happy - dec.happy * p.happy * d - 20 * starve, 0, 100));
  st.energy = snap0(clamp(st.energy - dec.energy * p.energy * d, 0, 100));
  st.clean = snap0(clamp(st.clean - dec.clean * p.clean * d, 0, 100));
  // 방치 카운트: 스탯이 새로 0에 닿음(한 번만 닿으므로 쪼개도 같은 수)
  for (const k of ["hunger", "happy", "energy", "clean"] as const) {
    if (before[k] > 0 && st[k] <= 0) {
      s.pet.neglect += 1;
      s.pet.cq = clamp(s.pet.cq - TUNING.pet.cq.neglect, 0, 100);
    }
  }
}

/** 질병 · 감기 · 건강 — days 몫을 at 시각의 상태로 한 번에 판정. 정시 경계는 days = 1/24. */
function healthStep(s: IslandState, days: number, at: number, sickDays = days, coldDays = days): void {
  const st = s.pet.stats;
  // 질병 판정(청결/건강 낮으면)
  if (!s.pet.sick && (st.clean < 20 || st.health < 30 || st.hunger <= 0)) {
    if (rngNext(s) < TUNING.pet.sickChancePerDay * sickDays) {
      s.pet.sick = true;
      st.health = Math.min(st.health, 40);
      pushLog(s, `${petForm(s.pet.form).emoji} 아파요… 약이 필요해요 💊`);
    }
  }
  // 비 오는 날 감기 — 방치하지 않아도 가끔 아프다(2026-07-28, "약은 먹을 필요도 없는데" 리포트).
  // 카운터플레이: 비 오는 날 에너지를 35 이상으로(재우기) 유지하면 안 걸림.
  if (!s.pet.sick && weatherOf(s, at) === "rain" && st.energy < 35) {
    if (rngNext(s) < 0.1 * coldDays) {
      s.pet.sick = true;
      st.health = Math.min(st.health, 55);
      pushLog(s, `${petForm(s.pet.form).emoji} 비를 맞았는지 감기 기운… 약이 필요해요 🤒`);
    }
  }
  // 건강 회복/악화
  if (st.clean > 60 && st.hunger > 50 && st.happy > 50 && !s.pet.sick) st.health = clamp(st.health + 5 * days, 0, 100);
  else if (st.hunger <= 0 || st.clean <= 0) st.health = clamp(st.health - 15 * days, 0, 100);
}

/** now 까지 경과분을 상태에 적용(내부). s 는 이미 clone 된 것을 넣는다. */
function tick(s: IslandState, now: number): void {
  // 단조 증가 — 클라 시계가 뒤로 가도 감쇠 기준을 되돌리지 않음(양 기기 desync/이중감쇠 방지) [리뷰 fix]
  const from = s.lastTick;
  const nextTick = Math.max(from, now);
  s.lastTick = nextTick;

  // ── 경과시간과 무관한 유지보수(멱등) — 경과 0 이어도 적용 ──
  // 비 오는 날(결정적 날씨) — 하루 1회 전체 밭 자동 급수. 벌이 아니라 선물(상방만).
  const rainDay = kstDate(nextTick);
  if (s.farm.rainDay !== rainDay && weatherOf(s, nextTick) === "rain") {
    s.farm.rainDay = rainDay;
    let anyWatered = false;
    for (const p of s.farm.plots)
      if (p.crop) {
        p.wateredAt = nextTick;
        anyWatered = true;
      }
    if (anyWatered) pushLog(s, "🌧️ 비가 내려 밭이 촉촉해졌어요");
  }
  // 농사 스킬로 공방 조리대 증설(파생) — 저장된 배열은 절대 truncate 하지 않고 패딩만
  syncCraftSlots(s);

  if (!(nextTick > from)) return;

  // 펫 스탯 감쇠(세트 퍽 + 섬 분위기 반영)
  // 행복 감쇠 = 바다 세트 퍽 × 섬 분위기 퍽(꾸밀수록 펫이 더 오래 행복) [꾸미기 보상]
  // 망토 퍽까지 곱한다 — 감쇠 완화라 셋을 곱해도 0 아래로 안 간다(각 항이 0 초과).
  const perks: TickPerks = {
    energy: s.sets.includes("cozy") ? 0.9 : 1,
    clean: s.sets.includes("forest") ? 0.9 : 1, // 숲속 세트 퍽
    happy: (s.sets.includes("beach") ? 0.9 : 1) * ambienceHappyPerk(s) * (1 - gearPerks(s).happyKeepPct / 100),
  };
  let t = from;
  // 아주 오래 비운 앞부분 — 한 번에(옛 식: 질병 굴림 상한 3일 · 감기 2일)
  const fineFrom = nextTick - TICK_FINE_MS;
  if (t < fineFrom) {
    const days = (fineFrom - t) / DAY_MS;
    decaySpan(s, perks, fineFrom - t);
    healthStep(s, days, fineFrom, Math.min(days, 3), Math.min(days, 2));
    t = fineFrom;
  }
  // 정시 경계마다 — 경계 시각은 절대 시각이라 어느 기기 · 몇 번에 나눠도 같다
  while (t < nextTick) {
    const edge = (Math.floor(t / HOUR) + 1) * HOUR;
    const end = Math.min(edge, nextTick);
    decaySpan(s, perks, end - t);
    if (end === edge) healthStep(s, 1 / 24, edge);
    t = end;
  }

  // 작물 성장은 파생(cropStage)이라 tick 불필요. 가공 완료도 파생으로 판단.
  // 진화 대기 플래그
  refreshEvolveFlag(s);
}
/** now 까지 정산만 한 새 상태(순수) — 지연 정산이 '쪼개서 = 한 번에'인지 테스트가 직접 잰다. */
export function settleIsland(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  return s;
}
/* ── 시계가 앞선 폰이 남긴 미래 시각(2026-11-11 리뷰) ─────────────────────
 * 기기 시계가 이틀 빠른 폰이 밥을 주면 cd.feed 가 이틀 뒤로 찍혀 상대는 47시간 동안 밥을 못 줬다. 그 시각을
 * 읽을 때만 min(시각, now) 로 깎으면 안 된다 — 읽을 때마다 새 now 로 다시 깎여 쿨다운이 영영 줄지 않는다
 * (남은 시간이 그 가짜 시각이 지날 때까지 늘 cdH 다). 한 번 **상태에 써서** 거기서부터 세야 한다.
 * 그런데 엔진은 누구 시계가 틀렸는지 모른다(앞선 폰 · 늦은 폰이 똑같아 보인다). 그래서 tick 에 넣지 않고,
 * 서버 시각과 견줘 본 화면(IslandGame — islandsync.clockKnown)만 액션 줄에 이 정리를 얹는다.
 * ⚠ lastTick 은 깎지 않는다 — 앞선 폰이 그 구간의 감쇠를 이미 먹였다. 되돌리면 같은 구간을 두 번 깎는다(멈춤이 덜 나쁘다).
 * 일부러 미래인 값(재우기 sleepUntil · 요리 효과 until)도 그대로 둔다. */
export const CLOCK_SLACK_MS = 10 * 60_000;
export function futureStamps(s: IslandState, now: number): number {
  const lim = now + CLOCK_SLACK_MS;
  const over = (v: number | null | undefined) => (v != null && v > lim ? 1 : 0);
  let n = 0;
  for (const v of Object.values(s.pet.cd)) n += over(v);
  for (const p of s.farm.plots) n += over(p.plantedAt) + over(p.wateredAt) + over(p.prev?.at);
  for (const c of s.farm.craft) n += over(c.startAt);
  for (const b of s.farm.compost ?? []) n += over(b?.startAt);
  for (const d of s.decor) n += over(d.at);
  return n;
}
/** 미래 시각을 now 로(순수). 고칠 게 없으면 같은 참조 — 액션 줄에서 no-op 로 떨어진다. */
export function rebaseFuture(s0: IslandState, now: number): IslandState {
  if (!futureStamps(s0, now)) return s0;
  const s = clone(s0);
  const lim = now + CLOCK_SLACK_MS;
  const fix = <T extends number | null | undefined>(v: T): T => (v != null && v > lim ? (now as T) : v);
  for (const k of Object.keys(s.pet.cd)) s.pet.cd[k] = fix(s.pet.cd[k]);
  for (const p of s.farm.plots) {
    p.plantedAt = fix(p.plantedAt);
    p.wateredAt = fix(p.wateredAt);
    if (p.prev) p.prev = { ...p.prev, at: fix(p.prev.at) };
  }
  for (const c of s.farm.craft) c.startAt = fix(c.startAt);
  if (s.farm.compost) s.farm.compost = s.farm.compost.map((b) => (b ? { ...b, startAt: fix(b.startAt) } : b));
  for (const d of s.decor) d.at = fix(d.at);
  return s;
}
function refreshEvolveFlag(s: IslandState): void {
  const lvl = petLevel(s.pet.careXp);
  const stage = petStage(s.pet.form);
  const need = evoLevelFor(stage + 1);
  s.pet.pendingEvolve = stage < MAX_PET_STAGE && need != null && lvl >= need;
}

// ── 생성 ────────────────────────────────────────────────────────
export function createIsland(petName: string, ddayDate: string | null, now: number): IslandState {
  const s: IslandState = {
    v: 1,
    seed: (Math.floor((now % 2 ** 31) + (petName.length + 1) * 2654435761) & 0x7fffffff) || 12345,
    rng: 0,
    lastTick: now,
    coins: TUNING.startCoins,
    level: 1,
    xp: 0,
    pet: {
      form: "egg",
      name: petName || "우리 펫",
      careXp: 0,
      stats: { hunger: 70, happy: 80, energy: 80, clean: 80, health: 100 },
      cq: TUNING.pet.cq.start,
      neglect: 0,
      sick: false,
      cd: {},
      pendingEvolve: false,
    },
    farm: {
      plots: Array.from({ length: TUNING.farm.startPlots }, () => ({
        crop: null,
        plantedAt: null,
        wateredAt: null,
        fert: 0,
      })),
      barn: {},
      skillXp: 0,
      sprinkler: false,
      greenhouse: false,
      fert: 1,
      gold: 0,
      craft: [{ product: null, startAt: null, star: 0 }],
    },
    decor: [],
    sets: [],
    catalog: ["egg"],
    bond: { level: 1, xp: 0 },
    quest: { date: "", list: [], chest: false },
    streak: { count: 0, lastDay: null, rewardIdx: 0 },
    ddayDate,
    ddayClaimed: [],
    daily: {},
    togetherDate: null,
    giftDate: null,
    giftCount: 0,
    petDate: null,
    petCount: 0,
    pending: [],
    achievements: [],
    museum: [],
    log: ["우리 섬이 생겼어요! 🏝️ 알을 함께 돌봐요"],
  };
  return s;
}

// ── 현재 스탯 읽기(감쇠 반영, 비변형) ───────────────────────────
export function petNow(s: IslandState, now: number): { stats: PetStats; level: number; mood: string; stage: number } {
  const c = clone(s);
  tick(c, now);
  const level = petLevel(c.pet.careXp);
  const st = c.pet.stats;
  let mood = "😊";
  if (c.pet.sick) mood = "🤒";
  else if (st.hunger < 25) mood = "😣";
  else if (st.happy < 30) mood = "😢";
  else if (st.energy < 25) mood = "😴";
  else if (st.happy > 70) mood = "😻";
  return { stats: st, level, mood, stage: petStage(c.pet.form) };
}

// ── 내부: XP/레벨/유대/스킬 지급 ────────────────────────────────
function xpMult(s: IslandState): number {
  return s.sets.includes("celestial") ? 1.02 : 1;
}
function addIslandXp(s: IslandState, n: number): void {
  s.xp += Math.round(n * xpMult(s));
  while (s.level < TUNING.island.maxLevel && s.xp >= xpForIslandLevel(s.level + 1)) {
    s.xp -= xpForIslandLevel(s.level + 1);
    s.level += 1;
    pushLog(s, `섬 Lv.${s.level} 달성! 새로운 것이 열렸어요 ✨`);
  }
}
function addBondXp(s: IslandState, n: number): void {
  const m = (s.sets.includes("couple") ? 1.1 : 1) * (1 + buffAmount(s, "bond", s.lastTick) / 100);
  s.bond.xp += Math.round(n * m * xpMult(s));
  while (s.bond.level < TUNING.bond.maxLevel && s.bond.xp >= xpForBondLevel(s.bond.level + 1)) {
    s.bond.xp -= xpForBondLevel(s.bond.level + 1);
    s.bond.level += 1;
    pushLog(s, `💞 유대 Lv.${s.bond.level}! 커플 전용 콘텐츠가 열렸어요`);
  }
}
export const farmSkill = (skillXp: number): number => {
  let lv = 1;
  while (lv < TUNING.farm.skillMax && skillXp >= skillXpFor(lv + 1)) lv += 1;
  return lv;
};
function addCareXp(s: IslandState, base: number, now: number): void {
  const mult = s.pet.sick ? 0.5 : 1;
  // 무기 퍽 — 히어로가 든 것이 성장 속도로 돌아온다(장비의 존재 이유).
  const gearMult = 1 + gearPerks(s).careXpPct / 100;
  // 요리 효과(든든함) — tick() 이 lastTick 을 방금 now 로 맞췄으므로 그 시각으로 본다
  const buffMult = 1 + buffAmount(s, "care", s.lastTick) / 100;
  s.pet.careXp += Math.round(base * mult * gearMult * buffMult);
  addIslandXp(s, Math.round(base * 0.4));
  questProgress(s, "care", 1, now);
  refreshEvolveFlag(s);
}
function bumpCQ(s: IslandState, quality: number): void {
  s.pet.cq = clamp(s.pet.cq * TUNING.pet.cq.keep + quality, 0, 100);
}
/** 모든 스탯이 pristine 이상 = '완벽한 컨디션'. 이미 최고로 관리 중인 것도 정성이다. */
export function isPristine(s: IslandState): boolean {
  const st = s.pet.stats;
  const p = TUNING.pet.cq.pristine;
  return st.hunger >= p && st.happy >= p && st.energy >= p && st.clean >= p && st.health >= p;
}
/** 케어 1회의 정성 점수 + careXp 보너스 — 회복이 필요했거나(perfect), 완벽 유지 중이거나. */
function careQuality(pristine: boolean, needed: boolean): { cq: number; bonusXp: number } {
  const c = TUNING.pet.cq;
  if (needed) return { cq: c.perfect, bonusXp: 0 }; // 정말 필요할 때 챙김
  if (pristine) return { cq: c.perfect, bonusXp: c.pristineXp }; // 완벽 컨디션 유지
  return { cq: c.routine, bonusXp: 0 };
}
/** 케어 1회 기록 — 성장기 분기(careStyle)의 유일한 재료.
 *  ⚠ 쿨다운을 찍는 자리마다 **같이** 찍는다. 한 액션만 빠지면 그 손버릇으로는 영영
 *    그 성장기 모습이 안 나오고, 화면엔 아무 표시도 안 난다. careStyle.test 가 짝을 센다. */
function bumpCare(s: IslandState, act: CareAct): void {
  const c = (s.pet.care ??= {});
  c[act] = (c[act] ?? 0) + 1;
}
function cooldownOk(s: IslandState, key: string, cdH: number, now: number): boolean {
  return now - (s.pet.cd[key] ?? 0) >= cdH * HOUR;
}

// ── 펫 액션 ─────────────────────────────────────────────────────
export function feedPet(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.pet.action.feed;
  if (s.coins < a.cost || !cooldownOk(s, "feed", a.cdH, now)) return s0;
  const st = s.pet.stats;
  const perfect = st.hunger < 40;
  s.coins -= a.cost;
  st.hunger = clamp(st.hunger + a.hunger, 0, 100);
  s.pet.cd.feed = now;
  bumpCare(s, "feed");
  bumpCQ(s, perfect ? TUNING.pet.cq.perfect : TUNING.pet.cq.routine);
  addCareXp(s, a.xp, now);
  pushLog(s, `${petForm(s.pet.form).emoji} 밥을 줬어요 🍚`);
  return s;
}
/** 창고의 직접 키운 작물로 밥주기 — 무료, 포만/행복 크게 + ★보너스(작물의 존재 이유). feed 쿨다운 공유.
 *  생산 재료(꿀·달걀·우유)도 창고에 있으니 같은 식으로 먹는다 — 전설 효과만 작물 전용이다. */
export function feedPetWith(s0: IslandState, cropKey: string, now: number): IslandState {
  const item = barnItem(cropKey);
  if (!item) return s0;
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.pet.action.feed;
  const cf = TUNING.pet.cropFeed;
  const b = s.farm.barn[cropKey];
  if (!b || b.qty <= 0) return s0;
  if (!cooldownOk(s, "feed", a.cdH, now)) return s0;
  const st = s.pet.stats;
  const perfect = st.hunger < 40;
  const star = clamp(b.star, 1, 5);
  // 창고에서 1개 소비
  b.qty -= 1;
  if (b.qty <= 0) delete s.farm.barn[cropKey];
  else s.farm.barn[cropKey] = b;
  const nutri = cropNutrition(item);
  st.hunger = clamp(st.hunger + cf.hunger, 0, 100); // 배는 어떤 작물이든 비슷하게 찬다
  // 행복은 영양을 탄다 — 호박 ★5(+35)과 당근 ★5(+12)가 손에 다르게 잡혀야 한다
  st.happy = clamp(st.happy + cf.happyBase + cf.happyPerStar * star * nutri, 0, 100);
  s.pet.cd.feed = now;
  bumpCare(s, "feed");
  // ★cqStar 이상은 배가 불러도 '정성'으로 인정 — 스탯 만점 유지 중이면 CQ 가 못 오르던 막다른 길을
  // 연다(CQ 는 진화 분기의 핵심). 정성껏 키운 작물을 내어주는 것 자체가 케어 품질이다.
  const special = star >= cf.cqStar;
  bumpCQ(s, perfect || special ? TUNING.pet.cq.perfect : TUNING.pet.cq.routine);
  const c: Partial<Crop> = isCropKey(cropKey) ? cropOf(cropKey) : {};
  // 전설 작물(무등산수박)은 여기서 **판이 갈린다** — 판매가만 높으면 결국 코인이라 다른 작물과
  // 같은 축이다. legendXp × ★배수로 히어로 경험치를 크게 얹어, 팔지 않고 먹이는 선택에
  // 그만한 값어치를 준다. 먹이기엔 쿨다운(4h)이 있어 물량으로 밀 수도 없다.
  const legend = c.legendXp ? Math.round(c.legendXp * (TUNING.farm.starMult[star] ?? 1)) : 0;
  // 무등산수박을 먹인 흔적 — 신화 분기(무등산호랑이)의 재료. 몇 번 먹였는지가 남는다.
  if (legend) s.pet.legendFed = (s.pet.legendFed ?? 0) + 1;
  // 천도복숭아 — 하늘의 과일은 둘의 유대로 돌아온다(★배수)
  const bond = c.legendBond ? Math.round(c.legendBond * (TUNING.farm.starMult[star] ?? 1)) : 0;
  if (bond) addBondXp(s, bond);
  // 불로초 — 완치 + 대회복 + 정성(CQ) 보정. 신화 진화(CQ 게이트)를 앞둔 영약.
  // CQ 는 지수감쇠라 직접 더하는 게 강하다 — 그래서 8일·씨앗 650·unique 이 값이다.
  if (c.legendHeal) {
    s.pet.sick = false;
    for (const k of Object.keys(st) as (keyof PetStats)[]) st[k] = clamp(st[k] + 40, 0, 100);
    s.pet.cq = clamp(s.pet.cq + 20, 0, 100);
  }
  // careXp = **작물의 영양 × ★**. 종류가 식에 들어가야 '농작물의 차이'가 생긴다(rawFeedXp 주석).
  addCareXp(s, rawFeedXp(item, star) + legend, now);
  pushLog(
    s,
    legend
      ? `${petForm(s.pet.form).emoji} ${"⭐".repeat(star)} ${item.name}${item.emoji}, 전설의 맛! 히어로 경험치 +${legend} ✨`
      : bond
        ? `${petForm(s.pet.form).emoji} ${"⭐".repeat(star)} ${item.name}${item.emoji}, 하늘의 맛! 둘의 유대 +${bond} 💞`
        : c.legendHeal
          ? `${petForm(s.pet.form).emoji} ${item.name}${item.emoji}, 영약의 기운! 몸이 개운해졌어요 ✨`
          : special
            ? `${petForm(s.pet.form).emoji} ${"⭐".repeat(star)} ${item.name}${item.emoji} 특별식! 부쩍 자란 것 같아요`
            : `${petForm(s.pet.form).emoji} 직접 키운 ${item.name}${item.emoji}을(를) 맛있게 먹었어요`,
  );
  return s;
}
/** 쓰다듬기 보상 — 캐릭터 터치(게이지 충전) 시 애정 + 일일캡 코인/유대(캐릭터를 만질 이유). */
export function petPet(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const p = TUNING.pet.petting;
  const day = kstDate(now);
  if (s.petDate !== day) {
    s.petDate = day;
    s.petCount = 0;
  }
  const underCap = s.petCount < p.capDay;
  const st = s.pet.stats;
  // 캡을 넘고 행복도 이미 가득이면 완전 무의미 → 커밋 안 함(헛된 버전 증가 방지)
  if (!underCap && st.happy >= 100) return s0;
  st.happy = clamp(st.happy + p.happy, 0, 100);
  if (underCap) {
    s.petCount += 1;
    // 랜드마크 세트 퍽 — 쓰다듬기 코인 2배(40,000💗 를 쓴 값을 매일 돌려받는 자리)
    s.coins += p.coins * (s.sets.includes("landmark") ? 2 : 1);
    addCareXp(s, p.xp, now);
    addBondXp(s, p.bond);
    pushLog(s, `${petForm(s.pet.form).emoji} 쓰다듬어 줬어요, +${p.coins}💗`);
  }
  return s;
}
/** UI: 지금 쓰다듬으면 받을 코인(일일캡 소진 시 0). */
export function pettingCoinsNext(s: IslandState, now: number): number {
  const count = s.petDate === kstDate(now) ? s.petCount : 0;
  return count < TUNING.pet.petting.capDay ? TUNING.pet.petting.coins : 0;
}
export function cleanPet(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.pet.action.clean;
  if (!cooldownOk(s, "clean", a.cdH, now)) return s0;
  const pristine = isPristine(s);
  const q = careQuality(pristine, s.pet.stats.clean < 40);
  s.pet.stats.clean = clamp(s.pet.stats.clean + a.clean, 0, 100);
  s.pet.cd.clean = now;
  bumpCare(s, "clean");
  bumpCQ(s, q.cq);
  addCareXp(s, a.xp + q.bonusXp, now);
  pushLog(s, `${petForm(s.pet.form).emoji} 깨끗이 씻겼어요 🛁${pristine ? ", 완벽한 컨디션! ✨" : ""}`);
  return s;
}
export function playPet(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.pet.action.play;
  if (!cooldownOk(s, "play", a.cdH, now) || s.pet.stats.energy < 15) return s0;
  const pristine = isPristine(s);
  const q = careQuality(pristine, s.pet.stats.happy < 40);
  s.pet.stats.happy = clamp(s.pet.stats.happy + a.happy, 0, 100);
  s.pet.stats.energy = clamp(s.pet.stats.energy + a.energy, 0, 100);
  s.pet.cd.play = now;
  bumpCare(s, "play");
  bumpCQ(s, q.cq);
  addCareXp(s, a.xp + q.bonusXp, now);
  pushLog(s, `${petForm(s.pet.form).emoji} 신나게 놀았어요 🎾${pristine ? ", 완벽한 컨디션! ✨" : ""}`);
  return s;
}
export function hugPet(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.pet.action.hug;
  if (!cooldownOk(s, "hug", a.cdH, now)) return s0;
  const pristine = isPristine(s);
  const q = careQuality(pristine, s.pet.stats.happy < 40);
  s.pet.stats.happy = clamp(s.pet.stats.happy + a.happy, 0, 100);
  s.pet.cd.hug = now;
  bumpCare(s, "hug");
  bumpCQ(s, q.cq);
  addCareXp(s, a.xp + q.bonusXp, now);
  pushLog(s, `${petForm(s.pet.form).emoji} 꼭 안아줬어요 🤗${pristine ? ", 완벽한 컨디션! ✨" : ""}`);
  return s;
}
export function restPet(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.pet.action.rest;
  if (!cooldownOk(s, "rest", a.cdH, now)) return s0;
  // 판정이 스탯 변경보다 먼저 — 회복 후 기력으로 보면 지친 펫을 재워도 절박 보너스가 안 붙는다.
  const q = careQuality(isPristine(s), s.pet.stats.energy < 40);
  s.pet.stats.energy = clamp(s.pet.stats.energy + a.energy, 0, 100);
  s.pet.cd.rest = now;
  bumpCare(s, "rest");
  s.pet.sleepUntil = now + a.sleepH * HOUR; // 실제로 잠든다(상대 화면에서도 쿨쿨)
  bumpCQ(s, q.cq);
  addCareXp(s, a.xp + q.bonusXp, now);
  pushLog(s, `${petForm(s.pet.form).emoji} 쿨쿨 잠들었어요 💤`);
  return s;
}
/** 자는 중인지(파생 — sleepUntil 경과 시 자동 기상, 별도 tick 불필요). */
export const isAsleep = (s: IslandState, now: number): boolean => (s.pet.sleepUntil ?? 0) > now;
/** 자는 펫을 깨우기 — 벌 없음(놀라서 일어나는 모션은 UI 담당). */
export function wakePet(s0: IslandState, now: number): IslandState {
  if (!isAsleep(s0, now)) return s0;
  const s = clone(s0);
  tick(s, now);
  s.pet.sleepUntil = undefined; // JSON 직렬화에서 사라짐(마이그레이션 불필요)
  pushLog(s, `${petForm(s.pet.form).emoji} 화들짝! 기지개를 켜며 일어났어요 ⏰`);
  return s;
}
export function medicinePet(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.pet.action.medicine;
  if (s.coins < a.cost || (!s.pet.sick && s.pet.stats.health >= 100)) return s0;
  s.coins -= a.cost;
  s.pet.stats.health = clamp(s.pet.stats.health + a.health, 0, 100);
  s.pet.sick = false;
  bumpCQ(s, TUNING.pet.cq.perfect);
  addCareXp(s, a.xp, now);
  pushLog(s, `${petForm(s.pet.form).emoji} 약을 먹고 나았어요 💊`);
  return s;
}

/** 진화 확정(대기 상태일 때) — 축하 순간. 최종형은 박물관 은퇴+새 알(선택은 UI). */
export function evolve(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  if (!s.pet.pendingEvolve) return s0;
  const next = nextEvolutionOf(s);
  if (!next) return s0;
  const from = petForm(s.pet.form);
  s.pet.form = next;
  s.pet.pendingEvolve = false;
  discover(s, next);
  addIslandXp(s, 40);
  addBondXp(s, 10);
  const nf = petForm(next);
  pushLog(s, `${from.emoji}→${nf.emoji} ${nf.name}(으)로 진화했어요! 🎉`);
  if (nf.stage >= 4) unlockAch(s, `pet_${next}`);
  refreshEvolveFlag(s);
  // 시즌 미션 — 진화 한 번
  return seasonAdd(s, now, { evolve: 1 });
}
/** 히어로 개명 — 하트를 써서 언제든 이름을 바꾼다.
 *  [사용자 요청 2026-09-01 "히어로 이름 변경할 수 있게, 상시는 말고 하트 소비해서 2000 정도"]
 *
 *  ⚠ **값이 붙어 있어야 이름이 가벼워지지 않는다.** 공짜로 상시 개명이면 이름이 그냥
 *    입력칸이 된다. 은퇴(새 알)는 이미 공짜로 이름을 정할 수 있으니, 유료 개명은
 *    "지금 키우는 이 아이의 이름만" 바꾸는 별개의 선택지다.
 *  ⚠ 코인이 모자라거나 이름이 그대로면 **원본 참조를 그대로 돌려준다** — 커밋 경로가
 *    no-op 을 보고 헛된 버전 증가를 안 만든다(act 규약). */
export function renamePet(s0: IslandState, newName: string, now: number): IslandState {
  const name = renameCandidate(s0, newName);
  if (!name) return s0;
  const s = clone(s0);
  tick(s, now);
  const cost = renameCostOf(s);
  s.coins -= cost;
  const before = s.pet.name;
  s.pet.name = name;
  delete s.pet.nameFree; // 무료는 첫 이름 한 번뿐
  s.pending = s.pending.filter((p) => p.type !== "rename");
  pushLog(s, `${petForm(s.pet.form).emoji} ${before} → ${name} 로 이름을 바꿨어요${cost ? ` (−${cost}💗)` : " (첫 이름 무료)"}`);
  return s;
}

/** 지금 이 펫의 개명 비용. 은퇴로 막 태어난 알의 첫 이름만 무료다. 화면도 이 값을 쓴다. */
export function renameCostOf(s: IslandState): number {
  return s.pet.nameFree ? 0 : TUNING.pet.renameCost;
}

/** 개명 가능한 이름이면 다듬어 돌려주고, 아니면 null. 제안·수락·검증이 **같은 자를 쓴다**. */
function renameCandidate(s: IslandState, raw: string): string | null {
  const name = raw.trim().slice(0, TUNING.pet.nameMax);
  if (!name || name === s.pet.name) return null;
  if (s.coins < renameCostOf(s)) return null;
  return name;
}

/** 개명 제안 — **상대가 동의해야 바뀐다**.
 *  [사용자 요청 2026-09-01 "이름은 상대방도 동의하면 바꿀 수 있게"]
 *
 *  ⚠ 하트는 **바뀌는 순간에만** 빠진다(수락 시). 제안에서 먼저 빼면 상대가 답을 안 할 때
 *    2,000💗 이 공중에 뜬다 — 되돌릴 창구가 없는 손해는 만들지 않는다.
 *  ⚠ 함께 놀기와 같은 규약: 한 번에 하나, 하루 지나면 만료, 건 사람은 자기 제안에 못 답한다. */
export function renameProposeName(s0: IslandState, uid: string, raw: string, now: number): IslandState {
  const name = renameCandidate(s0, raw);
  if (!name) return s0;
  const s = clone(s0);
  s.pending = s.pending.filter((p) => now - p.at < DAY_MS);
  if (s.pending.some((p) => p.type === "rename")) return s0; // 이미 대기 중
  s.pending.push({ type: "rename", by: uid, at: now, name });
  pushLog(s, `✏️ "${name}" 로 바꾸자고 제안했어요 — 상대가 동의하면 바뀌어요`);
  return s;
}

/** 상대가 동의 → 실제로 바뀐다(여기서 하트가 빠진다). 건 사람은 못 누른다. */
export function renameAccept(s0: IslandState, uid: string, now: number): IslandState {
  const p = s0.pending.find((x) => x.type === "rename" && x.by !== uid);
  if (!p?.name) return s0;
  // 제안 이후 코인이 줄었거나 이름이 이미 그 이름이면 성립하지 않는다 — 같은 자로 다시 본다.
  const name = renameCandidate(s0, p.name);
  if (!name) return s0;
  const s = renamePet(s0, name, now); // 여기서 하트 차감 + pending 정리
  if (s === s0) return s0;
  pushLog(s, "🤝 둘 다 동의해서 이름이 바뀌었어요");
  return s;
}

/** 제안 취소·거절 — 누구든 물릴 수 있다. 답이 '예' 뿐이면 그건 동의가 아니다. */
export function renameCancel(s0: IslandState): IslandState {
  if (!s0.pending.some((p) => p.type === "rename")) return s0;
  const s = clone(s0);
  s.pending = s.pending.filter((p) => p.type !== "rename");
  pushLog(s, "✏️ 이름 바꾸기 제안을 물렀어요");
  return s;
}

/** 대기 중인 개명 제안(있으면). UI 가 배너·시트를 그릴 때 쓴다. */
export const pendingRename = (s: IslandState, now: number) =>
  s.pending.find((p) => p.type === "rename" && now - p.at < DAY_MS && p.name) ?? null;

/** 최종형·신화형 펫을 박물관에 은퇴시키고 새 알로 시작(컬렉션 반복).
 *  최종형(4)에서 은퇴할지, 더 키워 신화형(5)까지 갈지는 **선택**이다 —
 *  둘 다 막지 않아야 컬렉션 반복과 끝판 목표가 공존한다. */
export function retirePet(s0: IslandState, newName: string, now: number): IslandState {
  const s = clone(s0);
  if (petStage(s.pet.form) < 4) return s0;
  s.lives = (s.lives ?? s.museum.length) + 1; // 근사는 push 전에 — 이번 생이 두 번 세지지 않게
  if (!s.museum.includes(s.pet.form)) s.museum.push(s.pet.form);
  pushLog(s, `${petForm(s.pet.form).emoji} ${petForm(s.pet.form).name}가 박물관에 전시됐어요 🏛️`);
  s.pet = {
    form: "egg",
    name: newName || "새 친구",
    careXp: 0,
    stats: { hunger: 70, happy: 80, energy: 80, clean: 80, health: 100 },
    cq: TUNING.pet.cq.start,
    neglect: 0,
    sick: false,
    cd: {},
    pendingEvolve: false,
    nameFree: true,
  };
  s.lastTick = now;
  return s;
}

// ── 함께(coop) 액션 — 두 사람 필요 ──────────────────────────────
// [2026-07-28 업그레이드] '터치 한 번'에서 → 양쪽이 각자 플레이 세션(하트 탭)을 하고
// 점수 합으로 보너스가 스케일되는 구조. 걸어둔 쪽 점수는 pending.score 에 저장.
// ⚠ 하위호환: score 인자/필드가 없으면 0 — 옛 클라이언트·옛 저장본 그대로 동작(보상 = 기존 base).
/** coop 놀이 시작(내가 걸어두면 상대가 확인). 이미 대기 있으면 무시. score=내 플레이 점수. */
export function coopStart(s0: IslandState, uid: string, now: number, score = 0): IslandState {
  const s = clone(s0);
  s.pending = s.pending.filter((p) => now - p.at < DAY_MS); // 만료 먼저 정리(stale coop 소프트락 방지) [리뷰 fix]
  if (s.pending.some((p) => p.type === "coop")) return s0;
  const sc = clamp(Math.round(score), 0, 99);
  s.pending.push({ type: "coop", by: uid, at: now, score: sc });
  pushLog(s, sc > 0 ? `💞 함께 놀기를 걸어뒀어요, 마음 ${sc}💗 담김` : "💞 함께 놀기를 걸어뒀어요, 상대가 오면 완성돼요");
  return s;
}
/** 상대가 coop 확인 → 완성. base 보상 + 두 사람 점수 합 비례 보너스(유대/행복, 상한 캡). */
export function coopConfirm(s0: IslandState, uid: string, now: number, score = 0): IslandState {
  const s = clone(s0);
  tick(s, now);
  const idx = s.pending.findIndex((p) => p.type === "coop" && p.by !== uid);
  if (idx < 0) return s0;
  const a = TUNING.pet.coop;
  const combined = clamp(Math.round((s.pending[idx].score ?? 0) + score), 0, 198);
  const ratio = Math.min(1, combined / a.scoreForMax);
  s.pending.splice(idx, 1);
  s.pet.stats.happy = clamp(s.pet.stats.happy + a.happy + Math.round(a.bonusHappyMax * ratio), 0, 100);
  bumpCQ(s, TUNING.pet.cq.perfect);
  addCareXp(s, a.xp * 2, now);
  addBondXp(s, a.bondXp + Math.round(a.bonusBondMax * ratio));
  pushLog(
    s,
    combined > 0 ? `💞 함께 놀았어요! 둘의 호흡 ${combined}💗, 유대가 깊어졌어요` : `💞 함께 놀았어요! 유대가 깊어졌어요`,
  );
  return s;
}

// ── 정원 ────────────────────────────────────────────────────────
export const plotsUnlocked = (s: IslandState): number => s.farm.plots.length;
/** 작물 성장 상태(파생). 물/계절/온실 반영. */
/** 비료 품질 합산 — 일반 누적(체감보상 18/12/8) + 골드(+40). plot.fert 의 단일 정의. */
export const fertQuality = (stack: number, gold: boolean): number =>
  TUNING.farm.quality.fertStep.slice(0, Math.max(0, stack)).reduce((a, b) => a + b, 0) +
  (gold ? TUNING.farm.quality.fertGold : 0);

/** 조리대가 한 칸씩 늘어나는 농사 레벨 — craftSlots 와 정원의 '농사 레벨' 판(해금 목록)이 같은 표를 본다. */
export const CRAFT_SLOT_SKILLS = [8, 14] as const;
/** Extra worktops reward existing permanent progress; no new JSONB fields or currency charge. */
export const CRAFT_EXPANSIONS = [
  { slots: 4, name: "숙련 요리사의 조리대", skill: 14, recipes: 6, orders: 0 },
  { slots: 5, name: "주문 전문 조리대", skill: 18, recipes: 10, orders: 15 },
  { slots: 6, name: "마스터 셰프의 조리대", skill: 20, recipes: 18, orders: 50 },
] as const;
export const MAX_CRAFT_SLOTS = 6;
export function craftExpansionProgress(s: IslandState) {
  const known = new Set(s.catalog);
  const recipes = PRODUCTS.filter((p) => known.has(`product_${p.key}`)).length;
  return CRAFT_EXPANSIONS.map((upgrade) => {
    const checks = [
      { label: "농사 레벨", have: farmSkill(s.farm.skillXp), need: upgrade.skill },
      { label: "발견한 요리", have: recipes, need: upgrade.recipes },
      ...(upgrade.orders ? [{ label: "완료한 주문", have: s.orderCount ?? 0, need: upgrade.orders }] : []),
    ];
    return { ...upgrade, checks, unlocked: checks.every((c) => c.have >= c.need), progress: checks.reduce((sum, c) => sum + Math.min(1, Math.max(0, c.have / c.need)), 0) / checks.length };
  });
}
/** 화면이 보여 주는 조리대 순서 — 농사 레벨로 열리는 2 · 3번째부터, 그다음 확장 셋.
 *  ⚠ 확장 셋만 보여 주면 조리대가 하나뿐인 사람에게 "다음은 4번째"라고 말한다(2026-12-30). 칸 수 계산은 craftSlots 그대로다. */
export function craftSteps(s: IslandState) {
  const sk = farmSkill(s.farm.skillXp);
  const bySkill = CRAFT_SLOT_SKILLS.map((need, i) => ({
    slots: i + 2,
    name: "농사를 익히면 열리는 조리대",
    checks: [{ label: "농사 레벨", have: sk, need: need as number }],
    unlocked: sk >= need,
    progress: Math.min(1, sk / need),
  }));
  return [...bySkill, ...craftExpansionProgress(s).map(({ slots, name, checks, unlocked, progress }) => ({ slots: slots as number, name: name as string, checks, unlocked, progress }))];
}
/** Old level unlocks are preserved. Extra slots have cumulative, monotonic prerequisites. */
export const craftSlots = (s: IslandState): number => {
  const sk = farmSkill(s.farm.skillXp);
  return 1 + CRAFT_SLOT_SKILLS.filter((lv) => sk >= lv).length + craftExpansionProgress(s).filter((u) => u.unlocked).length;
};
function syncCraftSlots(s: IslandState): void {
  // Pad only. Never remove an existing slot or its in-progress meal.
  while (s.farm.craft.length < craftSlots(s)) s.farm.craft.push({ product: null, startAt: null, star: 0 });
}

/** 농사 레벨로 열리는 것들 — 정원의 '농사 레벨' 판이 "다음에 뭐가 열리나"를 보여 준다.
 *  [사용자: "조리대 농사 레벨 농사 기능이 어디있는지도 안나와 있고"] 공방·씨앗 가게·장비가 "농사 Lv.N"을
 *  요구하는데, 그 레벨이 **어디서 무엇으로 오르는지**도, 오르면 무엇이 열리는지도 어디에도 없었다.
 *  ⚠ 목록을 손으로 적지 않는다 — 조리대 · ★5 · 씨앗 · 레시피 · 장비의 표(minSkill)에서 파생한다. */
export function farmUnlocks(): { level: number; label: string }[] {
  const out: { level: number; label: string }[] = [];
  CRAFT_SLOT_SKILLS.forEach((lv, i) => out.push({ level: lv, label: `조리대 ${i + 2}칸` }));
  CRAFT_EXPANSIONS.forEach((u) => out.push({ level: u.skill, label: `조리대 ${u.slots}칸 · 요리 ${u.recipes}종${u.orders ? ` · 주문 ${u.orders}건` : ""}` }));
  out.push({ level: TUNING.farm.star5MinSkill, label: "★5 수확" });
  for (const c of CROPS) if (c.minSkill) out.push({ level: c.minSkill, label: `${c.emoji} ${c.name} 씨앗` });
  const byLv = new Map<number, Product[]>();
  for (const p of PRODUCTS) if (p.minSkill > 1) byLv.set(p.minSkill, [...(byLv.get(p.minSkill) ?? []), p]);
  for (const [lv, ps] of byLv)
    out.push({ level: lv, label: ps.length === 1 ? `${ps[0].emoji} ${ps[0].name} 레시피` : `${ps[0].emoji} ${ps[0].name} 외 레시피 ${ps.length - 1}개` });
  for (const g of GEARS) if (g.minSkill) out.push({ level: g.minSkill, label: `${g.emoji} ${g.name}` });
  // 농기구 단계(1레벨에 열리는 것은 처음부터 열려 있으니 뺀다)
  for (const t of TOOLS) t.levels.forEach((lv, i) => lv.minSkill > 1 && out.push({ level: lv.minSkill, label: `${t.emoji} ${t.name} ${i + 1}단계` }));
  return out.sort((a, b) => a.level - b.level);
}
/** 농사 레벨 진행 — 지금 레벨 · 다음 레벨까지 비율(0~1) · 남은 경험치. 최고 레벨이면 next = null. */
export function farmLevelProgress(skillXp: number): { level: number; next: number | null; pct: number; need: number } {
  const level = farmSkill(skillXp);
  if (level >= TUNING.farm.skillMax) return { level, next: null, pct: 1, need: 0 };
  const base = level <= 1 ? 0 : skillXpFor(level);
  const goal = skillXpFor(level + 1);
  return { level, next: level + 1, pct: clamp((skillXp - base) / (goal - base), 0, 1), need: Math.max(0, goal - skillXp) };
}

/* ── 날씨(결정적) ─────────────────────────────────────────────
 * seed+KST날짜 순수 해시 — 렌더에서 몇 번을 불러도, 어느 쪽이 먼저 커밋해도 같은 값.
 * ⚠ rngNext 금지: 카운터를 증가시켜 커밋 순서에 따라 양 클라가 갈린다. */
export function dayHash(seed: number, day: string): number {
  let h = seed >>> 0;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
export type Weather = "clear" | "rain" | "wind" | "rainbow";
/** 오늘의 섬 날씨 — 비 22%(전 밭 자동급수) · 바람 14%(시각) · 무지개 5%(수확 품질 +12). */
export function weatherOf(s: IslandState, now: number): Weather {
  const r = dayHash(s.seed, kstDate(now)) % 100;
  return r < 22 ? "rain" : r < 36 ? "wind" : r < 41 ? "rainbow" : "clear";
}
export const WEATHER_LABEL: Record<Weather, string | null> = {
  clear: null,
  rain: "🌧️ 오늘은 비, 물주기가 공짜예요",
  wind: "🍃 바람 부는 날, 작물이 살랑살랑",
  rainbow: "🌈 무지개 뜬 날, 오늘 수확 품질 +12",
};

/* ── 밭 궁합(2026-09-23) ─────────────────────────────────────
 * [사용자 요청 "정원·공방·꾸미기가 기능도 없고 반복적인 것만"] 정원은 칸마다 같은 일(심기·물·
 * 수확)의 반복이었고 **어디에 심는지가 결과에 전혀 안 걸려 있었다** — 꾸미기가 이웃 조합을
 * 얻기 전과 똑같은 상태다. 옆 칸끼리 궁합이 맞으면 수확 품질이 오르게 해서 '배치'를 정원의
 * 플레이로 만든다. 실제 섞어짓기(동반 식물)에서 온 짝이 많다: 옥수수·호박·콩(세 자매),
 * 토마토와 당근, 김장 배추와 무. 절반은 우리 식탁 이야기(쌈·김장·제주)로 골랐다.
 *
 * ⚠ 밭 격자는 **4열**이다(IslandGame 의 grid-cols-4 와 같은 값 — FARM_COLS 하나로 잇는다).
 *   화면과 엔진의 열 수가 어긋나면 '옆 칸'이 화면에선 떨어져 보인다. */
export const FARM_COLS = 4;
export type Companion = { id: string; a: CropKey; b: CropKey; name: string; emoji: string; bonus: number };
export const COMPANIONS: Companion[] = [
  { id: "threesisters", a: "corn", b: "pumpkin", name: "세 자매", emoji: "🌽", bonus: 10 },
  { id: "cornpea", a: "corn", b: "pea", name: "옥수수와 완두", emoji: "🫛", bonus: 8 },
  { id: "tomatocarrot", a: "tomato", b: "carrot", name: "토마토와 당근", emoji: "🍅", bonus: 8 },
  { id: "kimjang", a: "cabbage", b: "radish", name: "김장 밭", emoji: "🥬", bonus: 10 },
  { id: "berrybed", a: "strawberry", b: "spinach", name: "딸기 이불", emoji: "🍓", bonus: 8 },
  { id: "ssam", a: "lettuce", b: "pepper", name: "쌈 텃밭", emoji: "🌶️", bonus: 8 },
  { id: "fields", a: "rice", b: "wheat", name: "오곡 들판", emoji: "🌾", bonus: 10 },
  { id: "orchard", a: "apple", b: "blueberry", name: "작은 과수원", emoji: "🍎", bonus: 10 },
  { id: "jeju", a: "tangerine", b: "tea", name: "제주 밭", emoji: "🍊", bonus: 12 },
  { id: "snack", a: "sweetpotato", b: "chestnut", name: "겨울 간식", emoji: "🍠", bonus: 8 },
  { id: "banchan", a: "eggplant", b: "cucumber", name: "여름 반찬", emoji: "🍆", bonus: 8 },
  { id: "spud", a: "potato", b: "pea", name: "감자와 완두", emoji: "🥔", bonus: 8 },
  { id: "vineyard", a: "grape", b: "mushroom", name: "포도 그늘 버섯", emoji: "🍇", bonus: 8 },
];
/** 이 칸과 **4방향으로 맞닿은** 칸의 작물 중 궁합이 맞는 것(대각선 ✕ — 꾸미기 조합과 같은 규칙).
 *  이웃은 심겨 있기만 하면 된다(자라는 중이어도). 순수·비변형. */
/** 방금 거둔 이웃을 짝으로 쳐 주는 시간. ⚠ 없으면 **먼저 거둔 쪽만** 보너스를 받는다 —
 *  옥수수·호박이 둘 다 익었을 때 하나를 탭하면 남은 쪽이 짝을 잃고, '모두 수확'도 순서대로
 *  돌아서 절반이 손해를 봤다. 짝을 맞춰 심은 건 이미 한 일이다. */
export const COMPANION_GRACE = 12 * HOUR;
export function plotCompanions(s: IslandState, plotId: number, now: number): Companion[] {
  const plot = s.farm.plots[plotId];
  if (!plot?.crop) return [];
  const x = plotId % FARM_COLS;
  const y = Math.floor(plotId / FARM_COLS);
  const near = new Set<CropKey>();
  for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
    if (nx < 0 || nx >= FARM_COLS || ny < 0) continue;
    const n = s.farm.plots[ny * FARM_COLS + nx];
    const k = n?.crop ?? (n?.prev && now - n.prev.at < COMPANION_GRACE ? n.prev.crop : null);
    if (k) near.add(k);
  }
  return COMPANIONS.filter(
    (cp) => (cp.a === plot.crop && near.has(cp.b)) || (cp.b === plot.crop && near.has(cp.a)),
  );
}
/** 이 작물과 궁합이 맞는 짝들(씨앗 가게 안내용). */
export const companionsOf = (k: CropKey): Companion[] => COMPANIONS.filter((cp) => cp.a === k || cp.b === k);

/* ── 품질 점수(단일 소스) ─────────────────────────────────────
 * 미리보기(UI)와 harvest 가 **같은 함수**를 쓴다 — 구조적으로 갈라질 수 없다. */
export type ScorePart = { key: string; label: string; val: number };
export function scoreParts(s: IslandState, plot: Plot, now: number): ScorePart[] {
  if (!plot.crop) return [];
  const c = cropOf(plot.crop);
  const q = TUNING.farm.quality;
  const inSeason = plotUnderGlass(s, s.farm.plots.indexOf(plot)) || c.season === seasonOf(now);
  const watered = plotWet(s, plot, now);
  const skill = farmSkill(s.farm.skillXp);
  return [
    { key: "base", label: "기본", val: q.base },
    { key: "skill", label: `농사 Lv.${skill}`, val: skill * q.perSkill },
    { key: "water", label: "물", val: watered ? q.watered : 0 },
    { key: "season", label: "제철", val: inSeason ? q.inSeason : 0 },
    { key: "fert", label: "비료", val: plot.fert ?? 0 },
    { key: "lucky", label: "행운의 두둑", val: (plot.lucky ?? false) ? TUNING.farm.luckyScore : 0 },
    { key: "rainbow", label: "무지개", val: weatherOf(s, now) === "rainbow" ? q.rainbow : 0 },
    // 모자 퍽 — 장비가 밭에서도 값을 한다. 0 이면 미리보기에 줄이 하나 늘 뿐 계산은 그대로.
    { key: "gear", label: "장비", val: gearPerks(s).quality },
    // 요리 효과(맑은 정신) — 수확하는 순간 켜져 있으면
    { key: "buff", label: "요리 효과", val: buffAmount(s, "quality", now) },
    // 밭 궁합 — 옆 칸(4방향)에 짝이 되는 작물이 있으면. 미리보기와 수확이 같은 함수라 어긋날 수 없다.
    (() => {
      const comps = plotCompanions(s, s.farm.plots.indexOf(plot), now);
      const val = Math.min(TUNING.farm.companionCap, comps.reduce((a, cp) => a + cp.bonus, 0));
      return { key: "companion", label: comps.length ? `궁합 ${comps.map((cp) => cp.name).join("·")}` : "궁합", val };
    })(),
  ].filter((p) => p.val !== 0 || p.key === "fert"); // 비료 0 은 '여기를 채워라'로 항상 노출
}
/** 점수 → ★ 등급(임계 [45,70,90,110]). */
export function starOf(score: number): number {
  const cut = TUNING.farm.starCut;
  let st = 1;
  for (let i = 0; i < cut.length; i++) if (score >= cut[i]) st = i + 2;
  return st;
}
/** ★ 예상 밴드 — **rng 를 굴리지 않는다**(렌더 경로·양 클라 동일값 필수). null=빈 밭. */
export function qualityPreview(
  s: IslandState,
  plotId: number,
  now: number,
): {
  parts: ScorePart[];
  score: number;
  starMin: number;
  starMax: number;
  nextCut: number | null; // 다음 ★ 임계(없으면 최고 구간)
  gap: number; // 다음 임계까지 부족 점수
  fertGain: number; // 다음 비료 1개의 기여(코치 문구용)
  star5Locked: boolean; // ★5 게이트(스킬12/골드/비료3) 미충족
} | null {
  const plot = s.farm.plots[plotId];
  if (!plot || !plot.crop) return null;
  const parts = scoreParts(s, plot, now);
  const score = parts.reduce((a, p) => a + p.val, 0);
  const q = TUNING.farm.quality;
  const stack = plot.fertStack ?? 0;
  const nextCut = TUNING.farm.starCut.find((c) => c > score) ?? null;
  const skill = farmSkill(s.farm.skillXp);
  return {
    parts,
    score,
    starMin: starOf(score),
    starMax: starOf(score + q.rngMax - 1),
    nextCut,
    gap: nextCut != null ? nextCut - score : 0,
    fertGain: stack < TUNING.farm.fertStackMax ? (q.fertStep[stack] ?? 0) : 0,
    star5Locked:
      skill < TUNING.farm.star5MinSkill && !(plot.gold ?? false) && stack < TUNING.farm.fertStackMax,
  };
}

/* ── 작물 성장(2026-11-11 리뷰) — 지난 시간을 구간별로 적분한다 ─────────────────
 * 예전엔 '지금 촉촉한가' · '지금 제철인가'로 정한 속도를 심은 뒤 전체 시간에 곱했다. 그래서
 *   · 12-01 00:00(KST) 이 되면 다 익은 가을 작물이 1.00 → 0.53 으로 되돌아갔고
 *   · 물기가 마르는 순간 0.60 → 0.40 으로 떨어졌다(물을 주면 다시 0.60).
 * 이제 진행 = ∫ 속도(t) dt / 필요 시간 — 속도는 그 시각의 제철(계절 경계로 자른다)과 물기로 정한다.
 * 속도가 늘 양수라 **now 에 대해 단조**다(익은 작물은 계속 익어 있다). 저장된 상태 + now 만 보는 순수 함수라
 * 두 폰과 홈 펫이 같은 값을 본다.
 *
 * 물기 기록: 상태에 남는 건 **마지막으로 물 준 시각(wateredAt)** 하나뿐이다(그 전의 물주기는 안 남는다 — 새 칸을
 * 더해도 옛 앱의 물주기는 안 남는다). 그래서 [심은 시각, 마지막 물 + 물기 유효시간) 을 촉촉한 구간, 그 뒤를 마른
 * 구간으로 본다. 이 근사는
 *   · now 에 단조이고, 물주기 · 스프링클러 구매가 진행을 **절대 깎지 않는다**(구간이 늘기만 한다),
 *   · 물기 항은 옛 식 이상이다(지금 촉촉하면 옛 식과 같고, 말랐으면 옛 식보다 크다) — 배포 순간 되돌아가지 않는다.
 *   대가: 물주기 사이의 마른 틈은 다시 물을 주면 촉촉했던 것으로 쳐 준다(옛 식도 같았다 — 덜 너그러워지지는 않는다).
 * 스프링클러 2단계 이상(늘 촉촉) · 온실 · 농사 스킬 · 비료는 예전처럼 '지금' 값을 전체에 쓴다(사면 바로 막대가 전진). */
/** t 뒤 첫 계절 경계(KST 3 · 6 · 9 · 12월 1일 00:00). */
function nextSeasonEdge(t: number): number {
  const d = new Date(t + 9 * HOUR);
  const y = d.getUTCFullYear(), m = d.getUTCMonth();
  const nm = m < 2 ? 2 : m < 5 ? 5 : m < 8 ? 8 : m < 11 ? 11 : 14; // 14 = 다음 해 3월
  return Date.UTC(y, nm, 1) - 9 * HOUR;
}
/** [a, b) 동안의 가중 시간 — 제철 1 · 제철 아님 off. */
function seasonWeighted(a: number, b: number, season: Season, off: number): number {
  let t = a, sum = 0;
  while (t < b) {
    const e = Math.min(b, nextSeasonEdge(t));
    sum += (e - t) * (seasonOf(t) === season ? 1 : off);
    t = e;
  }
  return sum;
}
export function cropStage(
  s: IslandState,
  plot: Plot,
  now: number,
): { planted: boolean; ripe: boolean; progress: number } {
  if (!plot.crop || plot.plantedAt == null) return { planted: false, ripe: false, progress: 0 };
  const c = cropOf(plot.crop);
  const glass = plotUnderGlass(s, s.farm.plots.indexOf(plot));
  const off = glass ? 1 : TUNING.farm.offSeasonSpeed;
  const skill = farmSkill(s.farm.skillXp);
  const skillSpeed = skill >= 15 ? 0.85 : 1;
  // 다시 열리는 작물은 첫 수확 뒤부터 재수확 주기로 자란다(나무는 이미 서 있다)
  const days = (plot.cycle ?? 0) > 0 && c.regrow ? c.regrow.days : c.growDays;
  // 비료 성장 가속 — 누르는 순간 진행 막대가 눈앞에서 전진(보이는 보상)
  const boost = (plot.gold ?? false)
    ? TUNING.farm.goldSpeed
    : Math.min(TUNING.farm.speedCap, (plot.fertStack ?? 0) * TUNING.farm.fertSpeedPerStack);
  const need = days * DAY_MS * skillSpeed * (1 - Math.max(0, boost));
  const sprinkler = toolLevel(s, "sprinkler");
  const wetSpeed = sprinkler >= 3 ? TUNING.farm.waterSpeedMax : TUNING.farm.waterSpeed;
  const start = Math.min(plot.plantedAt, now);
  // 촉촉한 구간의 끝 — 늘 촉촉(2단계+)이면 now 까지. 시계가 앞선 폰이 미래에 물을 줬어도 지금보다 늦게 끝나진 않게 자른다.
  const wetEnd = sprinkler >= 2 ? now : plot.wateredAt == null ? start : Math.min(plot.wateredAt, now) + waterMs(s);
  const wetStop = clamp(wetEnd, start, now);
  const work = wetSpeed * seasonWeighted(start, wetStop, c.season, off) + seasonWeighted(wetStop, now, c.season, off);
  const progress = clamp(work / need, 0, 1);
  return { planted: true, ripe: progress >= 1, progress };
}
export function plant(s0: IslandState, plotId: number, crop: CropKey, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const plot = s.farm.plots[plotId];
  if (!plot || plot.crop) return s0;
  const c = cropOf(crop);
  // 스킬 게이트 — 최고 난도 작물(무등산수박)은 농사 스킬이 차야 심을 수 있다
  if (farmSkill(s.farm.skillXp) < (c.minSkill ?? 0)) return s0;
  // 희소 게이트 — 전설 작물은 밭에 **한 포기만**. 밭을 늘려 물량으로 미는 길을 막는다.
  if (c.unique && s.farm.plots.some((p) => p.crop === crop)) return s0;
  if (s.coins < c.seed) return s0;
  const lucky = plantInto(s, plotId, crop, now, c.seed, TUNING.farm.luckyChance);
  pushLog(s, lucky ? `${c.emoji} 행운의 두둑! 뭔가 특별한 게 자랄 것 같아요 🍀` : `${c.emoji} ${c.name} 심었어요`);
  return s;
}
/** 심기의 코어 — 코인을 내고, 행운의 두둑을 굴리고, 밭을 채운다. 손으로 심기와 파종기가 같이 쓴다.
 *  ⚠ 행운 롤은 **코인 차감 뒤**: 거부된 심기가 공유 rng 카운터를 소비하면 양 클라가 어긋난다. */
function plantInto(s: IslandState, plotId: number, crop: CropKey, now: number, price: number, luckyChance: number): boolean {
  const plot = s.farm.plots[plotId];
  s.coins -= price;
  const lucky = rngNext(s) < luckyChance;
  s.farm.plots[plotId] = {
    crop,
    plantedAt: now,
    wateredAt: now,
    // 미리 갈아둔 비료는 보존(구: fert 0 리셋 — '빈 밭 갈아두기'를 파괴하던 버그)
    fert: plot.fert ?? 0,
    fertStack: plot.fertStack ?? 0,
    gold: plot.gold ?? false,
    lucky,
  };
  discover(s, `crop_${crop}`);
  questProgress(s, "plant", 1, now);
  return lucky;
}
export function waterPlot(s0: IslandState, plotId: number, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const plot = s.farm.plots[plotId];
  if (!plot || !plot.crop) return s0;
  plot.wateredAt = now;
  questProgress(s, "water", 1, now);
  return s;
}

/** 자라는 밭 일괄 급수 — 이미 촉촉한 밭은 건너뛰어 불필요한 저장과 퀘스트 중복을 막는다. */
export function waterAllDryPlots(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  let watered = 0;
  for (const plot of s.farm.plots) {
    if (!plot.crop) continue;
    const isWet = plotWet(s, plot, now);
    if (isWet) continue;
    plot.wateredAt = now;
    watered += 1;
  }
  if (watered === 0) return s0;
  questProgress(s, "water", watered, now);
  pushLog(s, `💦 마른 밭 ${watered}칸에 한꺼번에 물을 줬어요`);
  return s;
}
/** 비료 — 누적(1~3단계, 체감보상 18/12/8) + 성장 가속. 빈 밭에도 미리 갈아둘 수 있다.
 *  골드비료는 밭당 1회(+40, 가속 20%). ★5 게이트는 harvest 에서 '비료 3단계'로도 열린다. */
export function fertilize(s0: IslandState, plotId: number, gold: boolean, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const plot = s.farm.plots[plotId];
  if (!plot) return s0;
  if (gold) {
    if (s.farm.gold <= 0 || (plot.gold ?? false)) return s0;
    s.farm.gold -= 1;
    plot.gold = true;
  } else {
    if (s.farm.fert <= 0 || (plot.fertStack ?? 0) >= TUNING.farm.fertStackMax) return s0;
    s.farm.fert -= 1;
    plot.fertStack = (plot.fertStack ?? 0) + 1;
  }
  plot.fert = fertQuality(plot.fertStack ?? 0, plot.gold ?? false);
  questProgress(s, "fert", 1, now);
  const n = plot.fertStack ?? 0;
  pushLog(
    s,
    gold
      ? `✨ 골드비료! 품질 +${TUNING.farm.quality.fertGold} · 성장 ${Math.round(TUNING.farm.goldSpeed * 100)}% 가속`
      : `💩 비료 ${n}단계 · 품질 +${plot.fert} · 성장 ${Math.round(Math.min(TUNING.farm.speedCap, n * TUNING.farm.fertSpeedPerStack) * 100)}% 가속`,
  );
  return s;
}
/** 수확 — 품질 롤(★1~5) → 창고 보관 + 코인 + 스킬/섬 XP. */
/** 수확 — 품질 롤(★1~5) + **풍년**(확률 2배) + **콤보**(연속 수확 배수).
 *  combo: 이번 연속 수확에서 몇 번째인지(0=첫 칸). '모두 수확'이 손맛을 갖게 하는 값. */
export function harvest(s0: IslandState, plotId: number, now: number, combo = 0): IslandState {
  const s = clone(s0);
  tick(s, now);
  const plot = s.farm.plots[plotId];
  if (!plot || !plot.crop || !cropStage(s, plot, now).ripe) return s0;
  const c = cropOf(plot.crop);
  const season = seasonOf(now);
  const inSeason = plotUnderGlass(s, plotId) || c.season === season;
  const skill = farmSkill(s.farm.skillXp);
  const q = TUNING.farm.quality;
  // 품질 = 단일 소스(scoreParts — 미리보기와 동일 함수) + 운(rngMax)
  const score = scoreParts(s, plot, now).reduce((a, p) => a + p.val, 0) + Math.floor(rngNext(s) * q.rngMax);
  let star = starOf(score);
  // ★5 게이트 — 스킬 12 **또는** 골드비료/비료 3단계의 정성으로도 열린다
  const star5Ok =
    skill >= TUNING.farm.star5MinSkill || (plot.gold ?? false) || (plot.fertStack ?? 0) >= TUNING.farm.fertStackMax;
  if (star >= 5 && !star5Ok) star = 4;
  const mult = TUNING.farm.starMult[star];
  // 풍년 — 순수 상방 서프라이즈. rng 는 커밋되는 액션 안이라 안전(품질 롤 다음 순서 고정).
  const bumper =
    rngNext(s) <
    TUNING.farm.bumperChance + buffAmount(s, "bumper", now) / 100 + (s.sets.includes("winter") ? SET_PERK.winterBumper : 0);
  // 콤보 — 한 번에 여러 칸을 거둘수록 배수가 붙는다(2칸째부터, 상한 있음)
  const comboMul = 1 + Math.min(TUNING.farm.harvestCombo.max, combo * TUNING.farm.harvestCombo.perPlot);
  const base = c.sell * mult * (inSeason ? 1 : TUNING.farm.offSeasonYield);
  const coins = Math.round(base * comboMul * (bumper ? 2 : 1) * (1 + buffAmount(s, "sell", now) / 100));
  s.coins += coins;
  // 창고 보관(가공용) — 평균 star. 풍년이면 2개.
  const gained = bumper ? 2 : 1;
  const b = s.farm.barn[c.key] ?? { qty: 0, star: 0 };
  b.star = Math.round((b.star * b.qty + star * gained) / (b.qty + gained));
  b.qty += gained;
  s.farm.barn[c.key] = b;
  // 밭 리셋 — 비료는 작물이 아니라 **땅에 대한 투자**: 1단계만 소모, 나머지는 잔존
  // 비료 살포기 3단계(땅심) — 수확해도 비료 단계가 줄지 않는다
  const carry = Math.max(0, (plot.fertStack ?? 0) - (toolLevel(s, "spreader") >= 3 ? 0 : 1));
  // 궁합은 수확 순간에 성립해 있던 것만 도감에 남긴다(심어 두고 뽑아 버린 이웃은 안 센다)
  for (const cp of plotCompanions(s, plotId, now)) discover(s, `comp_${cp.id}`);
  const cycle = plot.cycle ?? 0;
  const again = !!c.regrow && cycle < c.regrow.times;
  s.farm.plots[plotId] = again
    ? {
        // 다시 열리는 작물 — 뽑지 않고 그 자리에서 다음 열매를 기다린다(물기는 그대로)
        crop: c.key,
        plantedAt: now,
        wateredAt: plot.wateredAt,
        fert: fertQuality(carry, false),
        fertStack: carry,
        gold: false,
        lucky: false,
        cycle: cycle + 1,
      }
    : {
        crop: null,
        plantedAt: null,
        wateredAt: null,
        fert: fertQuality(carry, false),
        fertStack: carry,
        gold: false,
        lucky: false,
        prev: { crop: c.key, at: now },
      };
  s.farm.skillXp += c.sell * star;
  addIslandXp(s, 4 + star);
  discover(s, `star${star}_${c.key}`);
  // 파종기 — 뽑은 칸(다시 열리는 작물은 마지막 열매 뒤)에 같은 씨앗을 다시 심는다. 스킬이 오른 **뒤**에 본다
  const replanted = !again && autoReplant(s, plotId, c, now);
  const stars = "⭐".repeat(star);
  const tags = [
    bumper ? "🌾 풍년! 2배" : "",
    combo > 0 ? `콤보 x${comboMul.toFixed(2)}` : "",
  ].filter(Boolean).join(" · ");
  const regrowTag = c.regrow
    ? again
      ? ` · 🌳 또 열려요(${cycle + 1}/${c.regrow.times})`
      : " · 마지막 수확이에요"
    : "";
  pushLog(s, `${c.emoji} ${c.name} 수확! ${stars} +${coins}💗${tags ? ` — ${tags}` : ""}${regrowTag}${replanted ? " · 🌱 다시 심음" : ""}`);
  questProgress(s, "harvest", 1, now);
  if (star >= 5) unlockAch(s, "star5");
  // 시즌 미션 — 수확 한 번(모두 수확은 칸마다 이 길을 지난다)
  return seasonAdd(s, now, { harvest: 1 });
}
/** 밭 확장(+2칸). target — 누른 순간 보던 넓힌 뒤 칸 수. 이미 그만큼이면 아무 일도 안 한다(다시 놓아도 또 넓히지 않게). */
export function expandPlots(s0: IslandState, target?: number): IslandState {
  if (target != null && s0.farm.plots.length >= target) return s0;
  const s = clone(s0);
  const batch = Math.floor((s.farm.plots.length - TUNING.farm.startPlots) / 2);
  const cost = TUNING.farm.plotBatches[batch];
  if (cost == null || s.farm.plots.length >= 24 || s.coins < cost) return s0;
  s.coins -= cost;
  s.farm.plots.push({ crop: null, plantedAt: null, wateredAt: null, fert: 0 }, { crop: null, plantedAt: null, wateredAt: null, fert: 0 });
  pushLog(s, `밭을 넓혔어요 (${s.farm.plots.length}칸) 🌱`);
  return s;
}

// ── 워크숍(가공) ────────────────────────────────────────────────
export function craftReady(slot: CraftSlot, now: number): boolean {
  if (!slot.product || slot.startAt == null) return false;
  return now - slot.startAt >= productOf(slot.product).days * DAY_MS;
}
export function startCraft(s0: IslandState, slotId: number, product: ProductKey, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const slot = s.farm.craft[slotId];
  const p = productOf(product);
  // 게이트 = 농사 스킬(farmSkill) — 밭을 일군 노력이 곧 공방 자격. (collectCraft 엔 게이트 없음 유지)
  if (!slot || slot.product || farmSkill(s.farm.skillXp) < p.minSkill) return s0;
  // 재료 확인/차감 — 작물은 창고(barn), 제품(단계 요리 재료)은 찬장(pantry)
  let starSum = 0;
  let starN = 0;
  for (const [ck, need] of Object.entries(p.recipe)) {
    const b = stockBox(s, ck)[ck];
    if (!b || b.qty < (need as number)) return s0;
  }
  for (const [ck, need] of Object.entries(p.recipe)) {
    const box = stockBox(s, ck);
    const b = box[ck]!;
    b.qty -= need as number;
    starSum += b.star * (need as number);
    starN += need as number;
    if (b.qty <= 0) delete box[ck];
  }
  s.farm.craft[slotId] = { product, startAt: now, star: Math.max(1, Math.round(starSum / Math.max(1, starN))) };
  pushLog(s, `${p.emoji} ${p.name} 만들기 시작 (${p.days < 1 ? Math.round(p.days * 24) + "시간" : p.days + "일"})`);
  return s;
}
/** 가공품 수령 방식 — 만든 걸 어떻게 쓸지가 공방의 결정. 셋 다 ★(품질)에 비례해 커진다. */
export type CraftUse = "sell" | "treat" | "gift" | "store";
/** 수령 미리보기(UI 3택 버튼 라벨용) — 커밋 전 값이라 순수·결정적. */
export function craftPayout(slot: CraftSlot): {
  coins: number; careXp: number; bondXp: number; heal: boolean;
} {
  if (!slot.product) return { coins: 0, careXp: 0, bondXp: 0, heal: false };
  const p = productOf(slot.product);
  const star = clamp(slot.star, 1, 5);
  const mult = TUNING.farm.starMult[star];
  const c = TUNING.farm.craftUse;
  /* ⚠ 보상은 **레시피에서 파생**한다(고정값 금지). 예전엔 제품과 무관한 상수라
     비싼 재료로 만든 요리가 싸구려와 같은 값이었고, 그래서 요리가 재료보다 약했다. */
  const raw = recipeRawXp(p, star);
  const legend = recipeLegend(p, star);
  return {
    coins: Math.round(p.sell * (0.6 + 0.4 * mult)),
    careXp: Math.round(raw * c.cookMult) + legend.xp,
    bondXp: Math.round(raw * c.giftMult) + legend.bond,
    heal: legend.heal,
  };
}
/** 제품 한 개(★)의 값 — 조리대 수령과 찬장 사용이 **같은 계산**을 쓰도록(craftPayout 과 같은 식). */
export function dishPayout(key: ProductKey, star: number) {
  return craftPayout({ product: key, startAt: 0, star });
}
/** 가공품 수령 — 팔기(코인) / 펫 간식(진화 연료) / 선물(유대). 기본은 하위호환 'sell'. */
export function collectCraft(
  s0: IslandState,
  slotId: number,
  now: number,
  use: CraftUse = "sell",
): IslandState {
  const s = clone(s0);
  tick(s, now);
  const slot = s.farm.craft[slotId];
  if (!slot || !craftReady(slot, now)) return s0;
  const p = productOf(slot.product!);
  const pay = craftPayout(slot);
  const star = clamp(slot.star, 1, 5);
  s.farm.craft[slotId] = { product: null, startAt: null, star: 0 };
  addIslandXp(s, 8);
  discover(s, `product_${p.key}`);
  syncCraftSlots(s);
  questProgress(s, "craft", 1, now);
  if (use === "store") {
    // 찬장에 보관 — 나중에 먹이기·팔기·선물·주문·단계 요리 재료로 쓴다(보상은 그때)
    addToBox(pantryOf(s), p.key, star);
    pushLog(s, `${p.emoji} ${p.name} 완성! 찬장에 넣어 뒀어요 ${"⭐".repeat(star)}`);
    return s;
  }
  if (use === "treat") {
    // 펫 간식 — 가공품은 최고급 특별식. 쿨다운 없이(만드는 데 이미 시간을 썼다) 진화를 밀어준다.
    applyDishEffect(s, p, star, now);
    s.pet.stats.happy = clamp(s.pet.stats.happy + TUNING.farm.craftUse.treatHappy, 0, 100);
    s.pet.stats.hunger = clamp(s.pet.stats.hunger + TUNING.farm.craftUse.treatHunger, 0, 100);
    bumpCQ(s, TUNING.pet.cq.perfect);
    addCareXp(s, pay.careXp, now);
    // 불로장생탕 — 재료(불로초)의 치유 축이 요리로 넘어온다. 그릇째 먹으니 완전 회복이다.
    if (pay.heal) {
      s.pet.sick = false;
      for (const k of Object.keys(s.pet.stats) as (keyof PetStats)[]) s.pet.stats[k] = 100;
      s.pet.cq = clamp(s.pet.cq + 30, 0, 100);
    }
    // 수박화채를 먹으면 무등산의 흔적이 남는다 — 원재료를 먹인 것과 같은 계보(신화 분기 재료)
    if (recipeLegend(p, star).xp > 0) s.pet.legendFed = (s.pet.legendFed ?? 0) + 1;
    pushLog(
      s,
      pay.heal
        ? `${p.emoji} ${p.name}! 영약의 기운이 온몸에 돌아요 ✨ (+${pay.careXp} 성장)`
        : `${p.emoji} ${p.name}을(를) 간식으로! ${petForm(s.pet.form).emoji} 아주 좋아해요 (+${pay.careXp} 성장)`,
    );
  } else if (use === "gift") {
    // 선물 — 둘의 유대로. 코인 대신 관계를 택하는 선택지(일일캡 없음: 만드는 시간이 이미 제약)
    addBondXp(s, pay.bondXp);
    pushLog(s, `${p.emoji} ${p.name}을(를) 선물했어요 💞 유대 +${pay.bondXp}`);
  } else {
    const coins = Math.round(pay.coins * (1 + buffAmount(s, "sell", now) / 100) * (s.sets.includes("cafe") ? SET_PERK.cafeSell : 1));
    s.coins += coins;
    pushLog(s, `${p.emoji} ${p.name} 완성! ${"⭐".repeat(star)} +${coins}💗`);
  }
  return s;
}

/* ── 찬장 · 요리 효과 ───────────────────────────────────────────── */
/** 찬장(없으면 만들어서) — clone 된 상태에서만 부른다. */
function pantryOf(s: IslandState): Barn {
  if (!s.farm.pantry) s.farm.pantry = {};
  return s.farm.pantry;
}
/** 재료 키가 들어 있는 상자 — 작물은 창고, 제품은 찬장. */
function stockBox(s: IslandState, key: string): Barn {
  return isProductKey(key) ? pantryOf(s) : s.farm.barn;
}
/** 상자에 한 개 넣기(평균 ★ 유지 — 창고와 같은 규칙). */
function addToBox(box: Barn, key: string, star: number, n = 1): void {
  const b = box[key] ?? { qty: 0, star: 0 };
  b.star = Math.round((b.star * b.qty + star * n) / (b.qty + n));
  b.qty += n;
  box[key] = b;
}
/** 지금 가진 수량·★(창고 또는 찬장) — 렌더 안전(비변형). */
export function stockOf(s: IslandState, key: string): { qty: number; star: number } {
  const b = isProductKey(key) ? s.farm.pantry?.[key] : s.farm.barn[key];
  return b ? { qty: b.qty, star: b.star } : { qty: 0, star: 0 };
}
/** 레시피를 지금 만들 수 있나(스킬·재료). 부족한 첫 재료와 모자란 수를 돌려준다. */
export function craftCheck(s: IslandState, p: Product): { ok: boolean; skill: boolean; missing: { key: string; need: number } | null } {
  const skill = farmSkill(s.farm.skillXp) >= p.minSkill;
  for (const [k, n] of Object.entries(p.recipe)) {
    const have = stockOf(s, k).qty;
    if (have < (n ?? 0)) return { ok: false, skill, missing: { key: k, need: (n ?? 0) - have } };
  }
  return { ok: skill, skill, missing: null };
}
/** ★에 따른 효과 배율 — ★1 1배 · ★3 1.5배 · ★5 2배(지속시간·즉시량에 곱한다). */
export const effectStarMult = (star: number): number => 0.75 + 0.25 * clamp(star, 1, 5);
/** 켜져 있는 효과의 세기(꺼져 있으면 0). */
export function buffAmount(s: IslandState, kind: BuffKind, now: number): number {
  const b = s.buffs?.[kind];
  return b && b.until > now ? b.amount : 0;
}
/** 지금 켜진 효과 목록(남은 시간 포함) — 화면 표시용, 순수. */
export function activeBuffs(s: IslandState, now: number): { kind: BuffKind; amount: number; leftMs: number }[] {
  return (Object.entries(s.buffs ?? {}) as [BuffKind, { until: number; amount: number }][])
    .filter(([, b]) => b.until > now)
    .map(([kind, b]) => ({ kind, amount: b.amount, leftMs: b.until - now }))
    .sort((a, b) => b.leftMs - a.leftMs);
}
/** 요리를 먹였을 때 효과를 건다 — 지속형은 **갱신**(더 긴 쪽·더 센 쪽), 즉시형은 바로. */
function applyDishEffect(s: IslandState, p: Product, star: number, now: number): void {
  const e = p.effect;
  if (!e) return;
  const m = effectStarMult(star) * (s.sets.includes("hanok") ? SET_PERK.hanokEffect : 1);
  if (e.kind === "rush") {
    const ms = Math.round(e.hours * m * HOUR);
    let n = 0;
    for (const plot of s.farm.plots) {
      if (!plot.crop || plot.plantedAt == null || cropStage(s, plot, now).ripe) continue;
      plot.plantedAt -= ms;
      n += 1;
    }
    pushLog(s, n ? `⏩ 자라는 밭 ${n}칸이 ${Math.round((e.hours * m) * 10) / 10}시간 앞당겨졌어요` : "⏩ 자라는 밭이 없어서 효과가 그냥 지나갔어요");
    return;
  }
  if (e.kind === "restore") {
    const amt = Math.round(e.amount * m);
    const st = s.pet.stats;
    st.energy = clamp(st.energy + amt, 0, 100);
    st.clean = clamp(st.clean + amt, 0, 100);
    st.health = clamp(st.health + amt, 0, 100);
    st.happy = clamp(st.happy + Math.round(amt / 2), 0, 100);
    pushLog(s, `💪 보양! 기력·청결·건강 +${amt}`);
    return;
  }
  const until = now + Math.round(e.hours * m * HOUR);
  const cur = s.buffs?.[e.kind];
  const live = cur && cur.until > now ? cur : null;
  if (!s.buffs) s.buffs = {};
  s.buffs[e.kind] = { until: Math.max(until, live?.until ?? 0), amount: Math.max(e.amount, live?.amount ?? 0) };
  const l = BUFF_LABEL[e.kind];
  pushLog(s, `${l.emoji} '${l.name}' 효과! ${l.unit}${e.kind === "quality" ? e.amount : `${e.amount}%`} (${Math.round(e.hours * m)}시간)`);
}

/** 창고 재료 그냥 팔기(2026-11-14) [사용자: "섬에서 농작물 그냥 팔 수 있도록 적정가 측정 · 음식 값에 비례해서 더 저렴하게"] —
 *  예전엔 창고의 작물 · 꿀 · 달걀 · 우유는 먹이기 · 요리 · 주문 · 퇴비에만 쓰여, 남는 재료를 돈으로 바꿀 길이 없었다.
 *  값은 요리와 같은 식(기본값 × (0.6 + 0.4 × ★배수))에 BARN_SELL_SHARE 를 곱한다 — 작물은 거둘 때 이미 판매가를 받았고(수확 코인),
 *  창고 몫은 덤이라 0.4(★1 이면 수확 값의 40%, ★5 면 22% 를 더 받는다 — 2026-11-11 리뷰로 줄인 농사 수입을 다시 크게 늘리지 않게). 그래서 같은 재료로 만든 요리(재료 판매가 합보다 비싸다)를 파는 쪽이 늘 더 낫다(요리할 이유가 남는다).
 *  생산 재료(꿀 · 달걀 · 우유)는 모을 때 코인이 없어서 0.6. */
export const BARN_SELL_SHARE = { crop: 0.4, goods: 0.6 } as const;
export function barnSellPrice(key: string, star: number): number {
  const it = barnItem(key);
  if (!it) return 0;
  const mult = TUNING.farm.starMult[clamp(Math.round(star) || 1, 1, 5)];
  return Math.max(1, Math.round(it.sell * (0.6 + 0.4 * mult) * (it.goods ? BARN_SELL_SHARE.goods : BARN_SELL_SHARE.crop)));
}
/** 창고 재료를 qty 개 판다(가진 것보다 많으면 가진 만큼). 장사 수완 효과 · 카페 세트는 요리 팔기와 똑같이 붙는다 */
export function sellBarn(s0: IslandState, key: string, qty: number, now: number): IslandState {
  const b = s0.farm.barn[key];
  const n = Math.min(Math.floor(qty), b?.qty ?? 0);
  if (!b || n <= 0 || !barnItem(key)) return s0;
  const s = clone(s0);
  tick(s, now);
  const box = s.farm.barn[key]!;
  const each = barnSellPrice(key, box.star);
  box.qty -= n;
  if (box.qty <= 0) delete s.farm.barn[key];
  const coins = Math.round(each * n * (1 + buffAmount(s, "sell", now) / 100) * (s.sets.includes("cafe") ? SET_PERK.cafeSell : 1));
  s.coins += coins;
  const it = barnItem(key)!;
  pushLog(s, `${it.emoji} ${it.name} ${n}개를 팔았어요 +${coins}💗`);
  return s;
}

/** 찬장 요리 쓰기 — 먹이기(간식·효과) / 팔기 / 선물. 조리대 수령과 같은 값(dishPayout)을 쓴다. */
export function pantryAction(s0: IslandState, key: ProductKey, use: "sell" | "treat" | "gift", now: number): IslandState {
  const b = s0.farm.pantry?.[key];
  if (!b || b.qty <= 0) return s0;
  const s = clone(s0);
  tick(s, now);
  const box = pantryOf(s);
  const star = clamp(box[key]!.star, 1, 5);
  box[key]!.qty -= 1;
  if (box[key]!.qty <= 0) delete box[key];
  const p = productOf(key);
  const pay = dishPayout(key, star);
  if (use === "treat") {
    applyDishEffect(s, p, star, now);
    s.pet.stats.happy = clamp(s.pet.stats.happy + TUNING.farm.craftUse.treatHappy, 0, 100);
    s.pet.stats.hunger = clamp(s.pet.stats.hunger + TUNING.farm.craftUse.treatHunger, 0, 100);
    bumpCQ(s, TUNING.pet.cq.perfect);
    addCareXp(s, pay.careXp, now);
    if (pay.heal) {
      s.pet.sick = false;
      for (const k of Object.keys(s.pet.stats) as (keyof PetStats)[]) s.pet.stats[k] = 100;
      s.pet.cq = clamp(s.pet.cq + 30, 0, 100);
    }
    if (recipeLegend(p, star).xp > 0) s.pet.legendFed = (s.pet.legendFed ?? 0) + 1;
    pushLog(s, `${p.emoji} 찬장의 ${p.name}을(를) 먹였어요 (+${pay.careXp} 성장)`);
  } else if (use === "gift") {
    addBondXp(s, pay.bondXp);
    pushLog(s, `${p.emoji} ${p.name}을(를) 선물했어요 💞 유대 +${pay.bondXp}`);
  } else {
    const coins = Math.round(pay.coins * (1 + buffAmount(s, "sell", now) / 100) * (s.sets.includes("cafe") ? SET_PERK.cafeSell : 1));
    s.coins += coins;
    pushLog(s, `${p.emoji} ${p.name}을(를) 팔았어요 +${coins}💗`);
  }
  return s;
}

/* ── 주문 게시판 ─────────────────────────────────────────────────
 * [2026-09-23] 공방의 결과물이 갈 곳이 '팔기'뿐이라 무엇을 만들든 결국 코인이었다. 손님이 하루 세 건
 * **특정한 것**을 주문한다 — 팔 때보다 후하게 쳐 주고(×1.5~2.2), 세 번째는 요리+작물 큰 주문이다.
 * ⚠ 주문은 **그날 처음 섬을 열 때 한 번 정해 저장**한다(ensureOrders). 렌더에서 파생하면 농사 스킬이
 *   오르는 순간 주문이 바뀐다. 퀘스트와 같은 방식이다.
 * ⚠ 요구 품목은 **지금 만들 수 있는 것** 안에서만 고른다(제철 작물 · 스킬로 열린 레시피). 못 만드는
 *   걸 주문하면 게시판이 '문 없는 문'이 된다. */
export type OrderItem = { key: string; qty: number; star: number };
export type Order = { id: string; npc: string; items: OrderItem[]; coins: number; xp: number; bond: number; done: boolean };
export type OrderNpc = { id: string; name: string; emoji: string; likes: DishCat[]; line: string };
export const ORDER_NPCS: OrderNpc[] = [
  { id: "bear", name: "곰 식당 사장님", emoji: "🐻", likes: ["korean", "basic"], line: "오늘 단체 손님이 와요!" },
  { id: "fox", name: "여우 제과점", emoji: "🦊", likes: ["bakery", "dessert", "ingredient"], line: "빵 반죽이 모자라요" },
  { id: "penguin", name: "펭귄 카페", emoji: "🐧", likes: ["drink", "dessert"], line: "새 메뉴를 만들어 보려고요" },
  { id: "rabbit", name: "토끼 채소가게", emoji: "🐰", likes: [], line: "싱싱한 걸로 부탁해요" },
  { id: "owl", name: "부엉이 도서관장", emoji: "🦉", likes: ["drink", "korean"], line: "밤샘 독서엔 간식이죠" },
  { id: "raccoon", name: "너구리 잔칫집", emoji: "🦝", likes: ["korean", "drink"], line: "잔치를 열어요!" },
];
const ORDER_TUNE = { perDay: 3, cropMult: 1.5, dishMult: 1.7, bigMult: 2.2, xp: 14, bigBond: 8, goldEvery: 5 };
/** 주문에 넣을 수 있는 작물(제철·전설 제외) / 요리(스킬로 열림·효과 있는 것 + 재료). */
function orderPools(s: IslandState, now: number): { crops: Crop[]; dishes: Product[] } {
  const season = seasonOf(now);
  const skill = farmSkill(s.farm.skillXp);
  // 온실이 한 칸이라도 있으면 제철이 아닌 작물도 기를 수 있다
  const crops = CROPS.filter((c) => !c.unique && (toolLevel(s, "greenhouse") >= 1 || c.season === season));
  // 요리는 재료가 전부 작물·(스킬로 열린)제품인 것 — 전설은 뺀다(한 포기·6일)
  const dishes = PRODUCTS.filter((p) => p.minSkill <= skill && !isLegendProduct(p) && recipeFeasible(s, p));
  return { crops, dishes };
}
/** 이 레시피의 생산 재료(꿀·달걀·우유)를 **만들 방법**이 있나 — 생산 장식이 놓여 있거나 창고에 있거나.
 *  단계 요리는 재료 제품까지 따라 내려간다. 없으면 주문·추천에서 뺀다(문 없는 문 금지). */
export function recipeFeasible(s: IslandState, p: Product): boolean {
  return Object.keys(p.recipe).every((k) => {
    if (isGoodsKey(k)) return (s.farm.barn[k]?.qty ?? 0) > 0 || s.decor.some((d) => decorDef(d.key).produce?.goods === k);
    if (isProductKey(k)) return recipeFeasible(s, productOf(k));
    return true;
  });
}
/** 그날의 주문을 채운다(이미 오늘 것이면 그대로) — claimVisit 에서 부른다. 결정적(dayHash). */
function ensureOrders(s: IslandState, now: number): void {
  const day = kstDate(now);
  if (s.orders?.day === day) return;
  const { crops, dishes } = orderPools(s, now);
  const skill = farmSkill(s.farm.skillXp);
  const minStar = skill >= 10 ? 3 : skill >= 5 ? 2 : 1;
  const list: Order[] = [];
  for (let i = 0; i < ORDER_TUNE.perDay; i++) {
    const h = dayHash(s.seed, `${day}|order|${i}`);
    const npc = ORDER_NPCS[h % ORDER_NPCS.length];
    const likeDishes = dishes.filter((p) => npc.likes.includes(dishCat(p)));
    const dishPool = likeDishes.length ? likeDishes : dishes;
    const items: OrderItem[] = [];
    let mult = ORDER_TUNE.cropMult;
    let bond = 0;
    const crop = crops.length ? crops[(h >>> 4) % crops.length] : null;
    const dish = dishPool.length ? dishPool[(h >>> 9) % dishPool.length] : null;
    if (i === 2 && crop && dish) {
      // 큰 주문 — 요리 + 작물, 요구 ★가 한 단 높다
      items.push({ key: dish.key, qty: 1, star: Math.min(4, minStar + 1) });
      items.push({ key: crop.key, qty: 2 + ((h >>> 13) % 2), star: Math.min(4, minStar + 1) });
      mult = ORDER_TUNE.bigMult;
      bond = ORDER_TUNE.bigBond;
    } else if (i === 1 && dish) {
      items.push({ key: dish.key, qty: 1 + ((h >>> 13) % 2), star: minStar });
      mult = ORDER_TUNE.dishMult;
    } else if (crop) {
      items.push({ key: crop.key, qty: 3 + ((h >>> 13) % 3), star: minStar });
    }
    if (!items.length) continue;
    const value = items.reduce((a, it) => a + (isProductKey(it.key) ? productOf(it.key).sell : cropOf(it.key as CropKey).sell) * it.qty, 0);
    list.push({ id: `${day}-${i}`, npc: npc.id, items, coins: Math.round(value * mult), xp: ORDER_TUNE.xp * (i === 2 ? 2 : 1), bond, done: false });
  }
  s.orders = { ...s.orders, day, list }; // 모르는 칸(새 앱이 더한 것)은 그대로 둔다
}
/** 오늘 주문이 없으면 채운다(이미 있으면 원본 그대로). 방문 처리(claimVisit)는 마운트 때 한 번이라
 *  자정을 넘겨 섬을 열어 두면 새 주문이 안 생긴다 — 주문 칸을 열 때 이걸로 보충한다. */
export function refreshOrders(s0: IslandState, now: number): IslandState {
  if (s0.orders?.day === kstDate(now)) return s0;
  const s = clone(s0);
  tick(s, now);
  ensureOrders(s, now);
  return s;
}
/** 이 주문을 지금 채울 수 있나(수량·★). 렌더 안전. */
export function orderReady(s: IslandState, o: Order): boolean {
  return !o.done && o.items.every((it) => {
    const st = stockOf(s, it.key);
    return st.qty >= it.qty && st.star >= it.star;
  });
}
/** 오늘의 주문(오늘 것이 아니면 빈 목록 — 섬을 열면 채워진다). */
export const todayOrders = (s: IslandState, now: number): Order[] =>
  s.orders?.day === kstDate(now) ? s.orders.list : [];
export const orderNpc = (id: string): OrderNpc => ORDER_NPCS.find((n) => n.id === id) ?? ORDER_NPCS[0];
/** 주문 처리 — 창고·찬장에서 꺼내 건네고 보상. 다섯 건마다 골드비료 한 포대. */
export function fulfillOrder(s0: IslandState, orderId: string, now: number): IslandState {
  const o = todayOrders(s0, now).find((x) => x.id === orderId);
  if (!o || !orderReady(s0, o)) return s0;
  const s = clone(s0);
  tick(s, now);
  const mine = s.orders!.list.find((x) => x.id === orderId)!;
  for (const it of mine.items) {
    const box = stockBox(s, it.key);
    box[it.key]!.qty -= it.qty;
    if (box[it.key]!.qty <= 0) delete box[it.key];
  }
  mine.done = true;
  s.coins += mine.coins;
  addIslandXp(s, mine.xp);
  if (mine.bond) addBondXp(s, mine.bond);
  s.orderCount = (s.orderCount ?? 0) + 1;
  syncCraftSlots(s);
  const npc = orderNpc(mine.npc);
  pushLog(s, `${npc.emoji} ${npc.name} 주문 완료! +${mine.coins}💗`);
  if (s.orderCount % ORDER_TUNE.goldEvery === 0) {
    s.farm.gold += 1;
    pushLog(s, `📦 주문 ${s.orderCount}건 달성 — 골드비료 한 포대를 받았어요 ✨`);
  }
  questProgress(s, "order", 1, now);
  if (s.orderCount >= 10) unlockAch(s, "order_10");
  if (s.orderCount >= 50) unlockAch(s, "order_50");
  return s;
}

// ── 농기구 창고 (2026-09-24) ────────────────────────────────────
/* [사용자: "정원 툴 들을 좀 개선해야되지 않겠어 ? 기능도 늘리고"]
 * 예전 도구는 한 번 사면 끝인 스위치 둘(스프링클러 1,500 · 온실 6,000)이라, 산 뒤로는 목표도 선택도 없었다.
 * 이제 다섯 도구가 각각 3단계로 자라고, 새 도구 셋은 **손이 가던 일을 덜거나 남는 것을 쓰게** 한다.
 *   스프링클러 — 물 한 번이 이틀 → 늘 촉촉 → 촉촉한 밭이 더 빨리
 *   온실       — 첫 줄 → 두 줄 → 모든 밭이 제철처럼(겨울에도)
 *   비료 살포기 — 모든 밭에 비료 한 단계를 한 번에(칸마다 누르던 일) → 다섯 칸마다 하나 아낌 → 땅심(수확해도 안 줄어듦)
 *   퇴비통     — 남는 작물 3개 → 비료 2개 → 통 둘·빨라짐 → 통 셋·가끔 골드비료
 *   파종기     — 거둔 칸에 같은 씨앗을 자동으로 → 씨앗값 할인 → 행운의 두둑 두 배
 * 단계마다 농사 레벨 조건이 있다(정원 농사 레벨 판의 '다음에 열리는 것'에 뜬다 — farmUnlocks).
 * ⚠ 저장은 옵셔널(s.farm.tools · compost · autoReplant) — 무마이그레이션. 읽기는 toolLevel() 로만.
 * ⚠ 예전에 산 스프링클러(boolean)는 2단계(늘 촉촉 — 예전 효과 그대로), 온실은 3단계(모든 밭)로 읽는다.
 *   옛 앱을 쓰는 상대도 같은 걸 보도록, 그 단계에 닿으면 옛 boolean 도 켠다. */
export type ToolKey = "sprinkler" | "greenhouse" | "spreader" | "compost" | "seeder";
export type ToolLevelDef = { price: number; minSkill: number; text: string };
export type ToolDef = { key: ToolKey; name: string; emoji: string; blurb: string; levels: ToolLevelDef[] };
export const TOOLS: ToolDef[] = [
  {
    key: "sprinkler",
    name: "스프링클러",
    emoji: "💧",
    blurb: "물주기를 덜어 줘요",
    levels: [
      { price: 1500, minSkill: 1, text: "물 한 번이 이틀 가요" },
      { price: 4000, minSkill: 6, text: "모든 밭이 늘 촉촉해요" },
      { price: 9000, minSkill: 12, text: "촉촉한 밭이 1.75배 빨리 자라요" },
    ],
  },
  {
    key: "greenhouse",
    name: "온실",
    emoji: "🏡",
    blurb: "제철이 아니어도 제철처럼",
    levels: [
      { price: 2000, minSkill: 3, text: "첫 줄(4칸)이 온실이에요" },
      { price: 5000, minSkill: 8, text: "두 줄(8칸)이 온실이에요" },
      { price: 10000, minSkill: 14, text: "모든 밭이 온실이에요" },
    ],
  },
  {
    key: "spreader",
    name: "비료 살포기",
    emoji: "💩",
    blurb: "비료를 한 번에 뿌려요",
    levels: [
      { price: 1800, minSkill: 4, text: "모든 밭에 비료 한 단계를 한 번에" },
      { price: 4500, minSkill: 9, text: "뿌릴 때 다섯 칸마다 비료 하나를 아껴요" },
      { price: 9500, minSkill: 15, text: "땅심 — 수확해도 비료 단계가 줄지 않아요" },
    ],
  },
  {
    key: "compost",
    name: "퇴비통",
    emoji: "♻️",
    blurb: "남는 작물을 비료로",
    levels: [
      { price: 1200, minSkill: 2, text: "작물 3개 → 6시간 뒤 비료 2개(통 1개)" },
      { price: 3000, minSkill: 7, text: "통 2개 · 4시간" },
      { price: 7000, minSkill: 13, text: "통 3개 · 넷 중 하나는 골드비료도" },
    ],
  },
  {
    key: "seeder",
    name: "파종기",
    emoji: "🌱",
    blurb: "거둔 칸에 다시 심어 줘요",
    levels: [
      { price: 3000, minSkill: 5, text: "거둔 칸에 같은 씨앗을 자동으로 다시 심어요" },
      { price: 7000, minSkill: 10, text: "다시 심는 씨앗값 25% 할인" },
      { price: 14000, minSkill: 16, text: "다시 심은 칸의 행운의 두둑이 두 배" },
    ],
  },
];
export const toolDef = (k: ToolKey): ToolDef => TOOLS.find((t) => t.key === k)!;
/** 도구 단계(0~3). 옛 저장분의 boolean 을 단계로 읽는다 — 스프링클러 2 · 온실 3. */
export function toolLevel(s: IslandState, k: ToolKey): number {
  const saved = s.farm.tools?.[k];
  if (saved != null) return saved;
  if (k === "sprinkler") return s.farm.sprinkler ? 2 : 0;
  if (k === "greenhouse") return s.farm.greenhouse ? 3 : 0;
  return 0;
}
/** 다음 단계를 살 수 없는 이유(없으면 null) — 버튼과 구매가 같이 본다. */
export function toolLockReason(s: IslandState, k: ToolKey): string | null {
  const lv = toolLevel(s, k);
  const next = toolDef(k).levels[lv];
  if (!next) return "최고 단계예요";
  const sk = farmSkill(s.farm.skillXp);
  if (sk < next.minSkill) return `농사 Lv.${next.minSkill} 필요 (지금 ${sk})`;
  if (s.coins < next.price) return `코인이 ${(next.price - s.coins).toLocaleString()}💗 모자라요`;
  return null;
}
/** 도구 한 단계 올리기(처음이면 설치).
 *  target — 누른 순간 보던 '다음 단계'. 이미 그 단계 이상이면 아무 일도 안 한다(같은 참조).
 *  저장 응답을 잃은 뒤 같은 구매를 다시 놓아도 **그다음 단계를 또 사지 않는다**(2026-11-11 리뷰 — 1→2 를 사면 2→3 까지 샀다). */
export function buyTool(s0: IslandState, k: ToolKey, now: number, target?: number): IslandState {
  if (target != null && toolLevel(s0, k) >= target) return s0;
  const s = clone(s0);
  tick(s, now);
  if (toolLockReason(s, k)) return s0;
  const lv = toolLevel(s, k);
  const def = toolDef(k);
  s.coins -= def.levels[lv].price;
  s.farm.tools = { ...(s.farm.tools ?? {}), [k]: lv + 1 };
  // 옛 앱과 같은 화면을 보게 — 그 단계에 닿으면 옛 boolean 도 켠다
  if (k === "sprinkler" && lv + 1 >= 2) s.farm.sprinkler = true;
  if (k === "greenhouse" && lv + 1 >= 3) s.farm.greenhouse = true;
  pushLog(s, lv === 0 ? `${def.emoji} ${def.name} 설치! ${def.levels[0].text}` : `${def.emoji} ${def.name} ${lv + 1}단계 — ${def.levels[lv].text}`);
  return s;
}

/** 물기 유효 시간 — 스프링클러 1단계부터 이틀. */
const waterMs = (s: IslandState) => (toolLevel(s, "sprinkler") >= 1 ? 2 * DAY_MS : DAY_MS);
/** 이 밭이 지금 촉촉한가(스프링클러 2단계 이상은 늘 촉촉). */
export function plotWet(s: IslandState, plot: Plot, now: number): boolean {
  return toolLevel(s, "sprinkler") >= 2 || (plot.wateredAt != null && now - plot.wateredAt < waterMs(s));
}
/** 물기가 얼마나 남았나(0~1) — 젖은 흙 표현용. 늘 촉촉하면 0.5(젖어 보이되 '방금 준 물'과는 다르게). */
export function plotWetness(s: IslandState, plot: Plot, now: number): number {
  if (!plot.crop) return 0;
  if (toolLevel(s, "sprinkler") >= 2) return 0.5;
  if (plot.wateredAt == null) return 0;
  return Math.max(0, 1 - (now - plot.wateredAt) / waterMs(s));
}
/** 이 칸이 온실 안인가 — 1단계 첫 줄(4칸) · 2단계 두 줄 · 3단계 전부. */
export function plotUnderGlass(s: IslandState, plotId: number): boolean {
  const lv = toolLevel(s, "greenhouse");
  if (lv >= 3) return true;
  if (lv <= 0 || plotId < 0) return false;
  return plotId < lv * FARM_COLS;
}

/** 비료 살포기 — 모든 밭(빈 밭 포함, 최대 단계는 건너뜀)에 비료 한 단계씩. 비료가 모자라면 앞 칸부터.
 *  칸마다 시트를 열어 누르던 일(24칸이면 최대 72번)을 한 번으로. */
export function fertilizeAll(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const lv = toolLevel(s, "spreader");
  if (lv < 1) return s0;
  let used = 0;
  let spread = 0;
  for (const plot of s.farm.plots) {
    if ((plot.fertStack ?? 0) >= TUNING.farm.fertStackMax) continue;
    const free = lv >= 2 && (spread + 1) % 5 === 0; // 2단계: 다섯 칸째마다 공짜
    if (!free) {
      if (s.farm.fert <= 0) break;
      s.farm.fert -= 1;
      used += 1;
    }
    plot.fertStack = (plot.fertStack ?? 0) + 1;
    plot.fert = fertQuality(plot.fertStack, plot.gold ?? false);
    spread += 1;
  }
  if (spread === 0) return s0;
  questProgress(s, "fert", spread, now);
  pushLog(s, `💩 비료 살포기 — ${spread}칸에 한 단계씩 (비료 ${used}개${spread > used ? `, ${spread - used}개 아낌` : ""})`);
  return s;
}
/** 지금 살포하면 몇 칸에 뿌리고 비료를 몇 개 쓰는지(UI 예고용, 순수). */
export function spreadPreview(s: IslandState): { plots: number; fert: number } {
  const lv = toolLevel(s, "spreader");
  if (lv < 1) return { plots: 0, fert: 0 };
  let fert = s.farm.fert;
  let plots = 0;
  let used = 0;
  for (const plot of s.farm.plots) {
    if ((plot.fertStack ?? 0) >= TUNING.farm.fertStackMax) continue;
    const free = lv >= 2 && (plots + 1) % 5 === 0;
    if (!free) {
      if (fert <= 0) break;
      fert -= 1;
      used += 1;
    }
    plots += 1;
  }
  return { plots, fert: used };
}

/* 퇴비통 — 남는 작물(주로 싼 것)을 비료로. 작물 3개 → 비료 2개(비료 한 포대 60💗).
 * 싼 작물은 파는 것보다 퇴비가 낫고, 비싼 작물은 파는 게 낫다 — 무엇을 넣을지가 선택이 된다.
 * 전설 작물·생산 재료(달걀·꿀·우유)는 안 받는다. */
export type CompostBin = { startAt: number | null; crop?: CropKey | null };
export const COMPOST = { need: 3, out: 2, hours: [0, 6, 4, 4], goldChance: 0.25 } as const;
/** 쓸 수 있는 퇴비통들(단계 = 통 수). 저장이 모자라면 빈 통으로 채워 읽는다. */
export function compostBins(s: IslandState): CompostBin[] {
  const n = toolLevel(s, "compost");
  const saved = s.farm.compost ?? [];
  return Array.from({ length: n }, (_, i) => saved[i] ?? { startAt: null });
}
export const compostMs = (s: IslandState): number => COMPOST.hours[Math.min(3, toolLevel(s, "compost"))] * HOUR;
export function compostReady(s: IslandState, bin: CompostBin, now: number): boolean {
  return bin.startAt != null && now - bin.startAt >= compostMs(s);
}
/** 퇴비통에 넣을 수 있는 작물 — 창고에 3개 이상, 전설 아님. 싼 것부터(넣을 만한 순). */
export function compostCandidates(s: IslandState): { key: CropKey; qty: number; star: number; sell: number }[] {
  const out: { key: CropKey; qty: number; star: number; sell: number }[] = [];
  for (const [k, b] of Object.entries(s.farm.barn)) {
    const c = CROPS.find((x) => x.key === k);
    if (!c || c.unique || c.legendXp || c.legendBond || c.legendHeal) continue;
    if (b.qty < COMPOST.need) continue;
    out.push({ key: c.key, qty: b.qty, star: b.star, sell: c.sell });
  }
  return out.sort((a, b) => a.sell - b.sell || a.star - b.star);
}
export function startCompost(s0: IslandState, binIdx: number, crop: CropKey, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const bins = compostBins(s);
  if (binIdx < 0 || binIdx >= bins.length || bins[binIdx].startAt != null) return s0;
  if (!compostCandidates(s).some((c) => c.key === crop)) return s0;
  const b = s.farm.barn[crop];
  b.qty -= COMPOST.need;
  if (b.qty <= 0) delete s.farm.barn[crop];
  const next = [...bins];
  next[binIdx] = { startAt: now, crop };
  s.farm.compost = next;
  pushLog(s, `♻️ 퇴비통에 ${cropOf(crop).name} ${COMPOST.need}개를 넣었어요`);
  return s;
}
export function collectCompost(s0: IslandState, binIdx: number, now: number): IslandState {
  const s = clone(s0);
  tick(s, now);
  const bins = compostBins(s);
  const bin = bins[binIdx];
  if (!bin || !compostReady(s, bin, now)) return s0;
  s.farm.fert += COMPOST.out;
  // 3단계 — 넷 중 하나는 골드비료도(rng 는 커밋되는 액션 안이라 양 클라가 같다)
  const gold = toolLevel(s, "compost") >= 3 && rngNext(s) < COMPOST.goldChance;
  if (gold) s.farm.gold += 1;
  const next = [...bins];
  next[binIdx] = { startAt: null };
  s.farm.compost = next;
  pushLog(s, gold ? `♻️ 퇴비 완성 — 비료 ${COMPOST.out}개 + 골드비료 1개 ✨` : `♻️ 퇴비 완성 — 비료 ${COMPOST.out}개`);
  return s;
}

/* 파종기 — 거둔 칸에 같은 씨앗을 자동으로 다시 심는다. 조건이 안 맞으면 조용히 빈 칸으로 둔다:
 * 전설 작물(사람이 고른다) · 제철이 지난 작물(온실 칸이 아니면) · 스킬 모자람 · 코인 모자람. */
export const replantPrice = (s: IslandState, c: Crop): number => (toolLevel(s, "seeder") >= 2 ? Math.round(c.seed * 0.75) : c.seed);
export const autoReplantOn = (s: IslandState): boolean => toolLevel(s, "seeder") >= 1 && s.farm.autoReplant !== false;
function autoReplant(s: IslandState, plotId: number, c: Crop, now: number): boolean {
  if (!autoReplantOn(s)) return false;
  if (c.unique || c.legendXp || c.legendBond || c.legendHeal) return false;
  if (farmSkill(s.farm.skillXp) < (c.minSkill ?? 0)) return false;
  if (!(plotUnderGlass(s, plotId) || c.season === seasonOf(now))) return false; // 제철이 지나면 쉰다
  const price = replantPrice(s, c);
  if (s.coins < price) return false;
  plantInto(s, plotId, c.key, now, price, TUNING.farm.luckyChance * (toolLevel(s, "seeder") >= 3 ? 2 : 1));
  return true;
}
export function setAutoReplant(s0: IslandState, on: boolean): IslandState {
  if (toolLevel(s0, "seeder") < 1 || autoReplantOn(s0) === on) return s0;
  const s = clone(s0);
  s.farm.autoReplant = on;
  pushLog(s, on ? "🌱 파종기를 켰어요 — 거둔 칸에 다시 심어요" : "🌱 파종기를 껐어요");
  return s;
}

/** 비료 · 골드비료 사기 — count 개를 한 번에(2026-11-15 [사용자: "농장 비료 황금비료 10개씩 구매 가능하게"]). 값은 개수만큼 그대로(묶음 할인 없음), 하트가 모자라면 아무것도 안 산다 */
export function buyFertilizer(s0: IslandState, gold: boolean, count = 1): IslandState {
  const n = Math.max(1, Math.min(99, Math.floor(count)));
  const cost = (gold ? TUNING.farm.goldFertilizer : TUNING.farm.fertilizer) * n;
  if (s0.coins < cost) return s0;
  const s = clone(s0);
  s.coins -= cost;
  if (gold) s.farm.gold += n;
  else s.farm.fert += n;
  return s;
}

// ── 꾸미기 ──────────────────────────────────────────────────────
export function placeDecor(s0: IslandState, key: string, x: number, y: number, now: number): IslandState {
  const s = clone(s0);
  const d = decorDef(key);
  if (!d || decorLockReason(s, d)) return s0; // 섬 레벨 · 커플셋은 유대 게이트
  // 반드시 decorPrice — 등급가를 쓰면 개별가 장식이 싸게 사져 removeDecor 환불(개별가 절반)로 코인이 복사된다.
  const price = decorPrice(d);
  if (s.coins < price) return s0;
  if (x < 0 || x >= DECOR_COLS || y < 0 || y >= decorRowsOf(s)) return s0;
  if (s.decor.some((it) => it.x === x && it.y === y)) return s0;
  tick(s, now); // 배치 직전까지 감쇠 반영(즉시 행복 보너스가 정확한 시점에 얹히도록)
  const before = activeCombos(s).map((c) => c.id);
  const snap = produceSnapshot(s, now); // 이웃이 바뀌면 옆 생산 장식의 속도가 바뀐다 — 쌓인 몫을 먼저 잡는다
  s.coins -= price;
  s.decor.push({ id: `d${now}-${s.decor.length}`, key, x, y, ...(d.produce ? { at: now } : {}) });
  discover(s, `decor_${key}`);
  addIslandXp(s, 5);
  recomputeSets(s);
  produceRebase(s, snap, now);
  syncCombos(s, before);
  // 펫이 새 장식을 좋아해요 — 꾸미기에 즉각적인 보람 [꾸미기 재미]
  s.pet.stats.happy = clamp(s.pet.stats.happy + TUNING.island.decorJoy, 0, 100);
  pushLog(s, `${d.emoji} ${d.name} 배치 🌸 (펫이 좋아해요!)`);
  return s;
}
// ── 오늘의 위시 장식 — 펫이 매일 다른 장식을 갖고 싶어한다 [2026-07-28 꾸미기 재미] ──
// dayHash 결정적(양 클라 동일·재렌더 무관). 후보는 지금 배치 가능한 장식만(레벨/유대 게이트 통과)
// — 레벨업으로 후보가 넓어지면 그날 위시가 바뀔 수 있는데, '새 소원'으로 자연스럽다.
export function decorWishKey(s: IslandState, now: number): string {
  const pool = DECORS.filter((d) => !decorLockReason(s, d));
  if (pool.length === 0) return DECORS[0].key;
  return pool[dayHash(s.seed, `${kstDate(now)}|wish`) % pool.length].key;
}
/** 오늘 위시 보상을 받을 수 있나 — 위시 장식이 섬에 배치돼 있고 오늘 아직 안 받음. */
export function decorWishClaimable(s: IslandState, now: number): boolean {
  return s.decor.some((d) => d.key === decorWishKey(s, now)) && s.wishDay !== kstDate(now);
}
/** 위시 성취 — 코인+행복+XP(하루 1회). 배치 안 돼 있으면 no-op. */
export function claimDecorWish(s0: IslandState, now: number): IslandState {
  if (!decorWishClaimable(s0, now)) return s0;
  const s = clone(s0);
  tick(s, now);
  const a = TUNING.island.wish;
  const d = decorDef(decorWishKey(s, now));
  s.wishDay = kstDate(now);
  s.coins += a.coins;
  s.pet.stats.happy = clamp(s.pet.stats.happy + a.happy, 0, 100);
  addCareXp(s, a.xp, now);
  pushLog(s, `${d.emoji} 오늘의 위시 '${d.name}' 성취! ${petForm(s.pet.form).emoji} 가 폴짝폴짝 🎁 +${a.coins}💗`);
  return s;
}

// ── 이웃 조합 판정 ──────────────────────────────────────────────
/** 무순서 쌍 키 — "a|b" 를 사전순으로 고정해 (a,b)/(b,a) 를 같은 것으로 본다. */
const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** 지금 섬에 붙어 있는 **4방향 인접 쌍**의 집합(대각선 제외 — 원근 씬에서 대각은 붙어 보이지 않는다). */
function neighborPairs(s: IslandState): Set<string> {
  const at = new Map<string, string>();
  for (const d of s.decor) at.set(`${d.x},${d.y}`, d.key);
  const out = new Set<string>();
  for (const d of s.decor) {
    // 오른쪽·아래만 본다 — 모든 쌍을 정확히 한 번씩 훑는다
    const r = at.get(`${d.x + 1},${d.y}`);
    const b = at.get(`${d.x},${d.y + 1}`);
    if (r) out.add(pairKey(d.key, r));
    if (b) out.add(pairKey(d.key, b));
  }
  return out;
}

/** 지금 성립 중인 조합. 같은 조합이 여러 쌍이어도 **1회만** 센다(싼 쌍 도배로 평점 인플레 방지). */
export function activeCombos(s: IslandState): DecorCombo[] {
  const pairs = neighborPairs(s);
  return DECOR_COMBOS.filter((c) => pairs.has(pairKey(c.a, c.b)));
}
/** 발견한 조합 id 목록(도감). */
export const knownCombos = (s: IslandState): DecorCombo[] =>
  DECOR_COMBOS.filter((c) => s.catalog.includes(`combo_${c.id}`));

/** 배치/이동 후 새로 생긴 조합을 보상·기록한다. 보상은 **최초 발견 1회만**(재조립 파밍 차단). */
function syncCombos(s: IslandState, beforeIds: string[]): void {
  const a = TUNING.island.combo;
  for (const c of activeCombos(s)) {
    if (beforeIds.includes(c.id)) continue;
    if (s.catalog.includes(`combo_${c.id}`)) {
      pushLog(s, `${c.emoji} '${c.name}' 다시 이어졌어요 ✨`);
      continue;
    }
    discover(s, `combo_${c.id}`);
    s.coins += a.firstCoins;
    s.pet.stats.happy = clamp(s.pet.stats.happy + a.happy, 0, 100);
    addIslandXp(s, a.xp);
    pushLog(s, `${c.emoji} 새 조합 '${c.name}' 발견! ${c.line} +${a.firstCoins}💗`);
    const n = knownCombos(s).length;
    unlockAch(s, "combo_first");
    if (n >= Math.ceil(DECOR_COMBOS.length / 2)) unlockAch(s, "combo_half");
    if (n >= DECOR_COMBOS.length) unlockAch(s, "combo_all");
  }
}

/** 다음에 뭘 할지 한 가지 — 재료가 이미 섬에 있는데 안 붙은 조합이 최우선(옮기기만 하면 됨). */
export type ComboHint = { combo: DecorCombo; kind: "move" | "buy"; missing: string[] };
export function comboHint(s: IslandState, now: number): ComboHint | null {
  const active = new Set(activeCombos(s).map((c) => c.id));
  const placed = new Set(s.decor.map((d) => d.key));
  const buyable = (k: string) => {
    const d = decorDef(k);
    return s.level >= d.minLevel && !(d.set === "couple" && s.bond.level < 3);
  };
  const owned = (c: DecorCombo) => (placed.has(c.a) ? 1 : 0) + (placed.has(c.b) ? 1 : 0);
  const pool = DECOR_COMBOS.filter((c) => !active.has(c.id));
  // 1순위: 둘 다 섬에 있는데 떨어져 있다 → 오늘 당장 옮기면 발견
  const movable = pool.filter((c) => owned(c) === 2);
  // 2순위: 지금 살 수 있는 것 중 **이미 반쪽을 가진 것**만(하나만 사면 되니 문턱이 낮다).
  //         반쪽도 없으면 그때 처음부터 두 개짜리를 권한다.
  const affordable = pool.filter((c) => buyable(c.a) && buyable(c.b));
  const half = affordable.filter((c) => owned(c) === 1);
  const buyables = half.length ? half : affordable;
  // 매일 같은 것만 권하지 않도록 날짜로 회전(양 클라 동일 — rngNext 금지).
  const pick = <T>(list: T[], salt: string): T | null =>
    list.length ? list[dayHash(s.seed, `${kstDate(now)}|${salt}`) % list.length] : null;
  const m = pick(movable, "hintMove");
  if (m) return { combo: m, kind: "move", missing: [] };
  const b = pick(buyables, "hintBuy");
  if (!b) return null;
  return { combo: b, kind: "buy", missing: [b.a, b.b].filter((k) => !placed.has(k)) };
}

// ── 손님 방문 ──────────────────────────────────────────────────
export type GuestVisit = {
  guest: Guest;
  combo: DecorCombo; // 보러 온 조합
  ready: boolean; // 지금 붙어 있나
  claimed: boolean; // 오늘 이미 맞이했나
  reward: number; // 맞이하면 받을 코인
};
/** 오늘의 손님 — 발견한 조합이 하나도 없으면 아직 소문이 안 났다(null). */
export function todayGuest(s: IslandState, now: number): GuestVisit | null {
  const known = knownCombos(s);
  if (known.length === 0) return null;
  const day = kstDate(now);
  const h = dayHash(s.seed, `${day}|guest`);
  const g = TUNING.island.guest;
  const combo = known[(h >>> 8) % known.length];
  return {
    guest: GUESTS[h % GUESTS.length],
    combo,
    ready: activeCombos(s).some((c) => c.id === combo.id),
    claimed: s.guestDay === day,
    reward: Math.round(
      (g.coins + Math.min(g.bonusMax, Math.floor(islandRating(s) / g.per))) * (s.sets.includes("fun") ? SET_PERK.funGuest : 1),
    ),
  };
}
export const guestClaimable = (s: IslandState, now: number): boolean => {
  const v = todayGuest(s, now);
  return !!v && v.ready && !v.claimed;
};
/** 손님 맞이 — 코인(평점 비례)+행복+케어XP+유대XP. 하루 1회, 조합이 붙어 있어야 한다. */
export function welcomeGuest(s0: IslandState, now: number): IslandState {
  if (!guestClaimable(s0, now)) return s0;
  const s = clone(s0);
  tick(s, now);
  const v = todayGuest(s, now)!;
  const g = TUNING.island.guest;
  s.guestDay = kstDate(now);
  s.guestCount = (s.guestCount ?? 0) + 1;
  s.coins += v.reward;
  s.pet.stats.happy = clamp(s.pet.stats.happy + g.happy, 0, 100);
  addCareXp(s, g.xp, now);
  addBondXp(s, g.bondXp);
  pushLog(
    s,
    `${v.guest.emoji} ${v.guest.name} 방문, '${v.combo.name}' 을(를) 보고 갔어요 +${v.reward}💗`,
  );
  if ((s.guestCount ?? 0) >= 10) unlockAch(s, "guest_10");
  return s;
}

/** 데코 재배치 — 비용 없음(꾸미기 실험을 부담 없게). 대상 칸이 차 있으면 no-op. */
export function moveDecor(s0: IslandState, id: string, x: number, y: number, now?: number): IslandState {
  const s = clone(s0);
  const it = s.decor.find((d) => d.id === id);
  if (!it) return s0;
  if (x < 0 || x >= DECOR_COLS || y < 0 || y >= decorRowsOf(s)) return s0;
  if (it.x === x && it.y === y) return s0;
  if (s.decor.some((d) => d.x === x && d.y === y)) return s0;
  const before = activeCombos(s).map((c) => c.id);
  const snap = now != null ? produceSnapshot(s, now) : null;
  it.x = x;
  it.y = y;
  if (snap && now != null) produceRebase(s, snap, now);
  pushLog(s, `${decorDef(it.key).emoji} ${decorDef(it.key).name} 위치를 옮겼어요 ↔`);
  syncCombos(s, before); // 옮기기만 해도 새 조합이 열린다 — 이게 '배치가 곧 플레이'의 핵심
  return s;
}
/* ── 생산 장식(2026-09-23) ─────────────────────────────────────── */
/** 생산 장식 한 칸이 모아 둘 수 있는 최대 개수 — 며칠 방치해도 한 번에 쏟아지지 않게. */
export const PRODUCE_CAP = 3;
/** 지금까지 쌓인 생산 진행(개수 + 진행 중인 몫, 소수) — 배치가 바뀌기 **직전** 값을 잡는다. */
function produceUnits(s: IslandState, p: Placed, now: number): number {
  const c = produceCycleMs(s, p);
  if (!c) return 0;
  return Math.min(PRODUCE_CAP, Math.max(0, now - (p.at ?? now)) / c);
}
function produceSnapshot(s: IslandState, now: number): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of s.decor) if (decorDef(p.key).produce) m.set(p.id, produceUnits(s, p, now));
  return m;
}
/** 배치가 바뀐 **뒤** 생산 시작 시각을 다시 잡아, 쌓인 진행이 새 속도로 재계산되지 않게 한다.
 *  ⚠ 없으면 '부스트 없이 쌓아 두다가 꽃 옆으로 옮겨 개수를 불리는' 구멍이 생긴다 — 이미 흐른 시간이
 *    새(빠른) 주기로 다시 나뉘기 때문이다. 반대로 꽃을 치우면 쌓인 게 줄어드는 억울함도 같이 막는다. */
function produceRebase(s: IslandState, snap: Map<string, number>, now: number): void {
  for (const p of s.decor) {
    const u = snap.get(p.id);
    const c = produceCycleMs(s, p);
    if (u == null || !c) continue;
    p.at = now - Math.round(u * c);
  }
}
/** 4방향 이웃 중 boostBy 가 있나(조합 판정과 같은 인접 규칙 — 대각선 ✕). */
function produceBoosted(s: IslandState, p: Placed): boolean {
  const d = decorDef(p.key);
  if (!d.produce) return false;
  return s.decor.some(
    (o) => o.id !== p.id && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) === 1 && d.produce!.boostBy.includes(o.key),
  );
}
/** 한 번 생산에 걸리는 시간(ms) — 이웃 부스트 ×0.5 · 농장 세트 ×0.8. */
export function produceCycleMs(s: IslandState, p: Placed): number | null {
  const d = decorDef(p.key);
  if (!d.produce) return null;
  let h = d.produce.hours;
  if (produceBoosted(s, p)) h *= 0.5;
  if (s.sets.includes("farm")) h *= SET_PERK.farmSpeed;
  // ms 는 정수로 — 6 × 0.8 = 4.800000000000001 이라 안 자르면 첫 알이 한 틱 늦게 나온다
  return Math.round(h * HOUR);
}
export type ProduceStatus = { id: string; key: string; goods: GoodsKey; ready: number; nextMs: number; boosted: boolean };
/** 생산 장식별 현황 — 렌더 안전(비변형). */
export function produceStatus(s: IslandState, now: number): ProduceStatus[] {
  const out: ProduceStatus[] = [];
  for (const p of s.decor) {
    const d = decorDef(p.key);
    const cycle = produceCycleMs(s, p);
    if (!d.produce || !cycle) continue;
    const since = Math.max(0, now - (p.at ?? now));
    const ready = Math.min(PRODUCE_CAP, Math.floor(since / cycle));
    out.push({
      id: p.id,
      key: p.key,
      goods: d.produce.goods,
      ready,
      nextMs: ready >= PRODUCE_CAP ? 0 : cycle - (since % cycle),
      boosted: produceBoosted(s, p),
    });
  }
  return out;
}
/** 생산품 모두 모으기 — 창고로. 부스트 중이면 ★4, 아니면 ★3. 가득 찼던 칸은 지금부터 다시 센다. */
export function collectProduce(s0: IslandState, now: number): IslandState {
  const st = produceStatus(s0, now).filter((x) => x.ready > 0);
  if (!st.length) return s0;
  const s = clone(s0);
  tick(s, now);
  const got = new Map<GoodsKey, number>();
  for (const x of st) {
    const p = s.decor.find((d) => d.id === x.id)!;
    const cycle = produceCycleMs(s, p)!;
    addToBox(s.farm.barn, x.goods, x.boosted ? 4 : 3, x.ready);
    got.set(x.goods, (got.get(x.goods) ?? 0) + x.ready);
    p.at = x.ready >= PRODUCE_CAP ? now : (p.at ?? now) + x.ready * cycle;
    discover(s, `goods_${x.goods}`);
  }
  addIslandXp(s, 3 * st.length);
  pushLog(s, `🧺 ${[...got].map(([k, n]) => `${goodsOf(k).emoji} ${goodsOf(k).name} ${n}`).join(" · ")} 을(를) 모았어요`);
  return s;
}

export function removeDecor(s0: IslandState, id: string, now?: number): IslandState {
  const s = clone(s0);
  const it = s.decor.find((d) => d.id === id);
  if (!it) return s0;
  const snap = now != null ? produceSnapshot(s, now) : null;
  s.coins += Math.floor(decorPrice(decorDef(it.key)) * 0.5);
  s.decor = s.decor.filter((d) => d.id !== id);
  recomputeSets(s);
  if (snap && now != null) produceRebase(s, snap, now);
  return s;
}
function recomputeSets(s: IslandState): void {
  for (const set of DECOR_SETS) {
    const needed = DECORS.filter((d) => d.set === set.id).map((d) => d.key);
    const have = new Set(s.decor.map((d) => d.key));
    const complete = needed.every((k) => have.has(k));
    // 업적은 전환 순간이 아니라 '완성 상태'로 해금(멱등) — 업적 정의가 늦게 생긴 세트
    // (숲속·랜드마크)를 이미 완성해 둔 섬도 다음 재계산에서 소급 해금된다.
    if (complete) unlockAch(s, `set_${set.id}`);
    if (complete && !s.sets.includes(set.id)) {
      s.sets.push(set.id);
      pushLog(s, `${set.emoji} '${set.name}' 세트 완성! ${set.perk} 🎁`);
    } else if (!complete && s.sets.includes(set.id)) {
      s.sets = s.sets.filter((x) => x !== set.id);
    }
  }
}
/** 섬 평점 = 데코 rating + 세트 보너스 + 펫 스테이지 + 박물관. */
export function islandRating(s: IslandState): number {
  let r = 0;
  for (const it of s.decor) r += RARITY_RATING[decorDef(it.key).rarity];
  for (const setId of s.sets) r += DECOR_SETS.find((x) => x.id === setId)?.bonusRating ?? 0;
  // 성립 중인 이웃 조합 — 같은 장식이라도 **어떻게 배치했는지**가 평점을 바꾼다
  for (const c of activeCombos(s)) r += c.rating;
  r += petStage(s.pet.form) * 20;
  r += s.museum.length * 15;
  return r;
}
/** 섬 분위기 0~1 — 평점이 ambienceRatingFull 에 가까울수록 1. 꾸미기의 실질 효과 원천. */
export function ambience(s: IslandState): number {
  return clamp(islandRating(s) / TUNING.island.ambienceRatingFull, 0, 1);
}
/** 분위기가 좋을수록 펫 행복 감쇠를 완화하는 계수(≤1). */
function ambienceHappyPerk(s: IslandState): number {
  return 1 - ambience(s) * TUNING.island.ambienceMaxPerk;
}
/** 분위기로 줄어든 행복 감쇠 비율(%) — UI 표시용. */
export function ambienceHappyBonusPct(s: IslandState): number {
  return Math.round(ambience(s) * TUNING.island.ambienceMaxPerk * 100);
}
export function ratingTier(r: number): { key: string; label: string; emoji: string } {
  const t = TUNING.island.ratingTiers;
  if (r >= t.royal) return { key: "royal", label: "로열", emoji: "👑" };
  if (r >= t.diamond) return { key: "diamond", label: "다이아", emoji: "💎" };
  if (r >= t.gold) return { key: "gold", label: "골드", emoji: "🥇" };
  if (r >= t.silver) return { key: "silver", label: "실버", emoji: "🥈" };
  return { key: "bronze", label: "브론즈", emoji: "🥉" };
}

// ── 코인: 출석·함께·D-day·외부 ──────────────────────────────────
export function claimVisit(
  s0: IslandState,
  uid: string,
  now: number,
  ddayDate?: string | null,
): IslandState {
  let s = clone(s0);
  tick(s, now);
  // 기념일(D-day)을 라이브 커플 start_date 로 재동기화(생성 후 설정/변경 반영) [리뷰 fix]
  if (ddayDate && s.ddayDate !== ddayDate) s.ddayDate = ddayDate;
  const today = kstDate(now);
  // 출석 — 날은 앞으로만 간다(2026-11-11 2차). 두 폰의 시계가 몇 초 어긋나 빠른 폰이 자정을 먼저 넘기면, 느린 폰의 방문은
  // 하루 이른 날이다. 예전엔 그 방문이 출석을 또 주고(daily 가 어제로 돌아갔다가 다시 오늘로) 음수 간격이 스트릭 유예를 통과해 +1 했다.
  //  · 앞선 기록이 하루(시계 몇 초) — 아무것도 안 한다(곧 그날이 된다).
  //  · 이틀 넘게 앞선 기록 — 시계가 틀린 폰이 남긴 것. 오늘로 고쳐 달되 보상 · +1 은 없다(그 방문이 이미 받았다).
  const seenAhead = daysAhead(s.daily[uid], today);
  if (seenAhead >= 2) {
    s.daily[uid] = today;
    if (daysAhead(s.streak.lastDay, today) >= 2) s.streak.lastDay = today;
  } else if (seenAhead < 0) {
    s.daily[uid] = today;
    s.coins += TUNING.visit.daily;
    // 로그인 스트릭(커플 공유) — 오늘이 마지막 스트릭 날보다 뒤일 때만 센다
    const last = s.streak.lastDay;
    const lastAhead = daysAhead(last, today);
    if (lastAhead < 0) {
      if (last) {
        const gapH = (now - Date.parse(last + "T00:00:00+09:00")) / HOUR;
        s.streak.count = gapH <= TUNING.streak.graceH + 24 ? s.streak.count + 1 : 1;
      } else s.streak.count = 1;
      s.streak.lastDay = today;
      const reward = TUNING.streak.cycle[(s.streak.count - 1) % TUNING.streak.cycle.length];
      s.coins += reward;
      pushLog(s, `출석 ${s.streak.count}일차 +${TUNING.visit.daily + reward}💗 🔥`);
    } else if (lastAhead >= 2) s.streak.lastDay = today; // 틀린 시계가 남긴 날 — 고치기만
  }
  // 함께 보너스
  const both = Object.values(s.daily).filter((d) => d === today).length >= 2;
  if (both && s.togetherDate !== today) {
    s.togetherDate = today;
    s.coins += TUNING.visit.together;
    addBondXp(s, TUNING.bond.xp.bothLogin);
    pushLog(s, `오늘 둘 다 왔어요! +${TUNING.visit.together}💗 💞`);
  }
  // D-day 마일스톤
  s = applyDday(s, now);
  // 오늘 퀘스트·주문 갱신
  ensureQuests(s, now);
  ensureOrders(s, now);
  return s;
}
function applyDday(s: IslandState, now: number): IslandState {
  if (!s.ddayDate) return s;
  const days = Math.floor((now - Date.parse(s.ddayDate + "T00:00:00+09:00")) / DAY_MS) + 1;
  for (let d = 100; d <= days; d += 100) {
    if (!s.ddayClaimed.includes(d)) {
      s.ddayClaimed.push(d);
      s.coins += TUNING.dday.per100;
      addBondXp(s, TUNING.bond.xp.dday);
      pushLog(s, `💗 함께한 지 ${d}일! 기념 +${TUNING.dday.per100}💗 & 유대 보너스`);
    }
  }
  // 1주년 업적 — 위 루프는 100일 단위(100,200,300…)라 365 를 **절대 밟지 않는다**.
  // 예전엔 루프 안에서 d===365 를 검사해 이 업적이 전원 도달 불가였다(2026-08-02 확인).
  // 지금 조건으로 바꾸면 이미 1년을 넘긴 커플도 다음 방문에 소급 인정된다(unlockAch 는 멱등).
  if (days >= 365) unlockAch(s, "dday_year");
  return s;
}
export function earnCoins(s0: IslandState, amount: number, reason: string): IslandState {
  if (amount <= 0) return s0;
  const s = clone(s0);
  s.coins += amount;
  addIslandXp(s, Math.round(amount * 0.2));
  pushLog(s, `${reason} +${amount}💗`);
  return s;
}

// ── 선물(gift) — 상대에게 코인 선물, 유대 XP ────────────────────
export function giftPartner(s0: IslandState, now: number): IslandState {
  const s = clone(s0);
  const today = kstDate(now);
  if (s.giftDate !== today) {
    s.giftDate = today;
    s.giftCount = 0;
  }
  if (s.giftCount >= TUNING.bond.giftCapDay) return s0; // 하루 캡 [리뷰 fix]
  s.giftCount += 1;
  // 공유 지갑이라 코인 이동은 없고 유대 XP + 로그(마음 표현)
  addBondXp(s, TUNING.bond.xp.gift);
  discover(s, "gift");
  pushLog(s, `🎁 상대에게 마음을 전했어요 (유대 +${TUNING.bond.xp.gift})`);
  return s;
}

// ── 일일 퀘스트 ─────────────────────────────────────────────────
const QUEST_POOL: { id: string; label: string; goal: number; reward: number; xp: number }[] = [
  { id: "harvest", label: "작물 3개 수확", goal: 3, reward: 40, xp: 30 },
  { id: "plant", label: "씨앗 3개 심기", goal: 3, reward: 30, xp: 20 },
  { id: "water", label: "밭에 물 4번 주기", goal: 4, reward: 30, xp: 20 },
  { id: "care", label: "펫 돌보기 3번", goal: 3, reward: 35, xp: 25 },
  { id: "craft", label: "가공품 1개 만들기", goal: 1, reward: 50, xp: 30 },
  { id: "fert", label: "밭에 비료 2번 주기", goal: 2, reward: 35, xp: 25 }, // 숨어있던 비료를 퀘스트가 가르친다
  { id: "order", label: "손님 주문 1건 처리", goal: 1, reward: 45, xp: 30 }, // 2026-09-23 주문 게시판
];
/** 저장된 날(YYYY-MM-DD)이 오늘보다 며칠 앞서 있나 — 없거나 못 읽으면 -Infinity(앞서지 않았다). 0 = 같은 날. */
function daysAhead(stored: string | null | undefined, today: string): number {
  if (!stored) return -Infinity;
  const d = Math.round((Date.parse(stored) - Date.parse(today)) / DAY_MS);
  return Number.isFinite(d) ? d : -Infinity;
}
/** 오늘 퀘스트 — **앞으로만 넘긴다**(2026-11-11 2차). 액션마다 넘김을 보는데(questProgress), 두 폰의 시계가 몇 초 어긋나면
 *  빠른 폰이 내일 퀘스트로 넘긴 뒤 느린 폰의 행동이 '오늘'(= 저장된 날의 하루 전) 퀘스트를 새로 만들었다 — 진행 0 · 받음 표시 없음이라
 *  같은 퀘스트를 또 받았다. 저장된 날이 하루 앞서 있으면 그대로 두고(곧 그날이 된다), 이틀 넘게 앞서 있으면 시계가 틀린 폰이 남긴 것이라
 *  날짜만 오늘로 고친다(진행 · 받음 표시는 그대로 — 다시 만들지 않는다). */
function ensureQuests(s: IslandState, now: number): void {
  const today = kstDate(now);
  if (s.quest.list.length) {
    const ahead = daysAhead(s.quest.date, today);
    if (ahead === 0 || ahead === 1) return;
    if (ahead >= 2) {
      s.quest.date = today;
      return;
    }
  }
  // 날짜+seed 결정적으로 3개 선택
  const idx = (Date.parse(today) / DAY_MS + s.seed) >>> 0;
  const pool = [...QUEST_POOL];
  const pick: typeof QUEST_POOL = [];
  let r = idx;
  while (pick.length < 3 && pool.length) {
    r = (r * 1103515245 + 12345) >>> 0;
    pick.push(pool.splice(r % pool.length, 1)[0]);
  }
  s.quest = {
    date: today,
    chest: false,
    list: pick.map((q) => ({ id: q.id, label: q.label, goal: q.goal, prog: 0, reward: q.reward, xp: q.xp, claimed: false })),
  };
}
/** 퀘스트 진행 — **먼저 오늘 퀘스트로 넘긴다**(2026-11-11 리뷰). 섬을 열어 둔 채 KST 자정을 넘기면 진행이 어제 퀘스트로 가서
 *  받을 수도 없었다(claimQuest 가 오늘 것으로 갈아 끼운다). ensureQuests 는 멱등이라 같은 날이면 아무 일도 없다. */
function questProgress(s: IslandState, id: string, n: number, now: number): void {
  ensureQuests(s, now);
  for (const q of s.quest.list) if (q.id === id) q.prog = Math.min(q.goal, q.prog + n);
}
export function claimQuest(s0: IslandState, questId: string, now: number): IslandState {
  const s = clone(s0);
  ensureQuests(s, now);
  const q = s.quest.list.find((x) => x.id === questId);
  if (!q || q.claimed || q.prog < q.goal) return s0;
  q.claimed = true;
  s.coins += q.reward;
  addIslandXp(s, q.xp);
  pushLog(s, `퀘스트 완료! +${q.reward}💗`);
  if (s.quest.list.every((x) => x.claimed) && !s.quest.chest) {
    s.quest.chest = true;
    s.coins += 50;
    s.farm.fert += 1;
    pushLog(s, `오늘 퀘스트 전부 완료! 상자 +50💗 & 비료 🎁`);
    unlockAch(s, "daily_all");
  }
  return s;
}
// ── 업적 ────────────────────────────────────────────────────────
export type Achievement = { key: string; name: string; emoji: string; reward: number };
/** 진화 층별 달성 보상 — 층이 오를수록 커진다.
 *  ⚠ 위가 아래보다 싸면 올라갈 이유가 사라진다. ascend.test.ts 가 단조 증가를 잠근다. */
const ASCEND_REWARD: Record<number, number> = { 4: 200, 5: 500, 6: 900, 7: 1400, 8: 2500 };
export const ACHIEVEMENTS: Achievement[] = [
  { key: "star5", name: "★5 작물", emoji: "🌟", reward: 100 },
  { key: "daily_all", name: "하루 완주", emoji: "✅", reward: 50 },
  { key: "set_spring", name: "봄 정원 완성", emoji: "🌸", reward: 80 },
  { key: "set_cozy", name: "아늑한 집 완성", emoji: "🏮", reward: 80 },
  { key: "set_beach", name: "바다 완성", emoji: "🏖️", reward: 100 },
  { key: "set_couple", name: "커플 코너 완성", emoji: "💑", reward: 150 },
  { key: "set_celestial", name: "천상 완성", emoji: "🌌", reward: 300 },
  // 2026-08-05 세트 추가 때 업적 정의가 빠져 완성해도 무보상이었다 [리뷰 2026-08-24]
  { key: "set_forest", name: "숲속 완성", emoji: "🌲", reward: 80 },
  { key: "set_landmark", name: "랜드마크 완성", emoji: "🏰", reward: 500 },
  { key: "set_farm", name: "농장 완성", emoji: "🌾", reward: 150 },
  { key: "set_hanok", name: "한옥 완성", emoji: "🏯", reward: 200 },
  { key: "set_cafe", name: "카페 거리 완성", emoji: "☕", reward: 150 },
  { key: "set_winter", name: "겨울 마을 완성", emoji: "⛄", reward: 200 },
  { key: "set_fun", name: "놀이공원 완성", emoji: "🎡", reward: 400 },
  { key: "dday_year", name: "1주년", emoji: "💍", reward: 365 },
  { key: "combo_first", name: "첫 조합 발견", emoji: "✨", reward: 60 },
  { key: "combo_half", name: "조합 절반 수집", emoji: "🧩", reward: 150 },
  { key: "combo_all", name: "조합 도감 완성", emoji: "🏝️", reward: 400 },
  { key: "guest_10", name: "손님 10명 맞이", emoji: "🍵", reward: 200 },
  { key: "order_10", name: "단골 가게", emoji: "📦", reward: 200 },
  { key: "order_50", name: "섬 최고 요리사", emoji: "👩‍🍳", reward: 600 },
  // 최종 진화형 12종 + 신화형 5종(컬렉션). 신화는 보상도 신화답게.
  ...Object.values(PET_FORMS)
    .filter((f) => f.stage >= 4)
    .map((f) => ({
      key: `pet_${f.key}`,
      name: `${f.name} 달성`,
      emoji: f.emoji,
      reward: ASCEND_REWARD[f.stage] ?? 200,
    })),
];
function unlockAch(s: IslandState, key: string): void {
  if (s.achievements.includes(key)) return;
  const a = ACHIEVEMENTS.find((x) => x.key === key);
  if (!a) return; // 정의된 업적만 기록(도감 카운트 오염 방지) [리뷰 fix]
  s.achievements.push(key);
  s.coins += a.reward;
  pushLog(s, `🏆 업적 '${a.name}' 달성! +${a.reward}💗`);
}

/* ── 업적 보드 — '???' 벽 대신 '다음 목표'와 분류별 메달 [2026-09-24 전 영역 UI 개편] ──────────
 * 예전 모아보기의 업적 칸은 이모지 + 이름(못 딴 건 '???') 53개가 벽처럼 깔려서 **무엇을 하면 되는지**가
 * 안 보였다. 여기서 업적마다 분류 · 진행(셀 수 있는 것만) · 방법 한 줄을 파생한다(저장 안 함 — 순수).
 * ⚠ 진화(pet_*)는 비밀이다 — 도감과 같은 규칙으로, 아직 못 본 폼은 이름·방법을 가린다
 *   (무등산호랑이 조건은 일부러 안 밝힌다 — evolutionPreview 참고).
 * ⚠ 업적을 새로 만들면 achievementGroupOf 와 방법 문구도 같이 — achievements.test 가 빈 방법을 잡는다. */
export type AchievementGroup = "farm" | "daily" | "set" | "combo" | "shop" | "pet";
export const ACHIEVEMENT_GROUPS: { key: AchievementGroup; label: string }[] = [
  { key: "farm", label: "농사" },
  { key: "daily", label: "일상" },
  { key: "set", label: "꾸미기 세트" },
  { key: "combo", label: "이웃 조합" },
  { key: "shop", label: "손님 · 주문" },
  { key: "pet", label: "진화" },
];
export type AchievementView = {
  key: string;
  name: string;
  reward: number;
  group: AchievementGroup;
  done: boolean;
  /** 셀 수 있는 것만 [지금, 목표]. */
  prog: [number, number] | null;
  /** 어떻게 하면 되는지 한 줄. 진화는 비밀 → null. */
  hint: string | null;
  /** 이름을 가린다 — 아직 못 본 진화 폼. */
  secret: boolean;
};
export function achievementGroupOf(key: string): AchievementGroup {
  if (key.startsWith("pet_")) return "pet";
  if (key.startsWith("set_")) return "set";
  if (key.startsWith("combo_")) return "combo";
  if (key === "guest_10" || key.startsWith("order_")) return "shop";
  if (key === "star5") return "farm";
  return "daily"; // daily_all · dday_year
}
/** 지금 이 섬에서 **딸 수 있는** 업적인가 — 새 생에선 못 만나는 옛 최종형 업적은 영구히 '???' 로 남아
 *  못 채우는 칸이 되므로 감춘다. 이미 땄거나, 지금 옛 길(성장기·중간형) 위에 있는 펫이 있으면 보인다.
 *  [2026-10-04 계보 개편] */
export function achievementReachable(s: IslandState, key: string): boolean {
  if (!key.startsWith("pet_")) return true;
  // 옛 최종형도 다시 닿는다 — 계보 ↔ 히어로 갈림길(2026-10-17). 숨기면 못 따는 칸이 아니라 따야 하는 칸이 감춰진다.
  void s;
  return !!PET_FORMS[key.slice(4)];
}
export function achievementViews(s: IslandState, now: number): AchievementView[] {
  const known = knownCombos(s).length;
  const half = Math.ceil(DECOR_COMBOS.length / 2);
  const have = new Set(s.decor.map((d) => d.key));
  const days = s.ddayDate ? Math.floor((now - Date.parse(s.ddayDate + "T00:00:00+09:00")) / DAY_MS) + 1 : null;
  const questToday = s.quest.date === kstDate(now) ? s.quest.list : [];
  const star5 = TUNING.farm.star5MinSkill;
  return ACHIEVEMENTS.filter((a) => achievementReachable(s, a.key)).map((a) => {
    const done = s.achievements.includes(a.key);
    const group = achievementGroupOf(a.key);
    let prog: [number, number] | null = null;
    let hint: string | null = null;
    if (a.key === "star5") {
      prog = [Math.min(farmSkill(s.farm.skillXp), star5), star5];
      hint = `농사 Lv.${star5} · 골드비료 · 비료 3단계로 키워 수확하기`;
    } else if (a.key === "daily_all") {
      if (questToday.length) prog = [questToday.filter((q) => q.claimed).length, questToday.length];
      hint = "오늘의 퀘스트 보상을 전부 받기";
    } else if (a.key === "dday_year") {
      if (days != null) prog = [Math.max(0, Math.min(days, 365)), 365];
      hint = "함께한 지 365일";
    } else if (group === "set") {
      const id = a.key.slice(4);
      const need = DECORS.filter((d) => d.set === id).map((d) => d.key);
      prog = [need.filter((k) => have.has(k)).length, need.length];
      hint = `${DECOR_SETS.find((x) => x.id === id)?.name ?? "세트"} 장식 ${need.length}종을 모두 섬에 놓기`;
    } else if (group === "combo") {
      const goal = a.key === "combo_first" ? 1 : a.key === "combo_half" ? half : DECOR_COMBOS.length;
      prog = [Math.min(known, goal), goal];
      hint = "장식을 가로·세로로 맞붙여 이웃 조합 찾기";
    } else if (a.key === "guest_10") {
      prog = [Math.min(s.guestCount ?? 0, 10), 10];
      hint = "꾸미기 → 오늘의 꾸미기에서 손님 맞이하기";
    } else if (a.key.startsWith("order_")) {
      const goal = a.key === "order_10" ? 10 : 50;
      prog = [Math.min(s.orderCount ?? 0, goal), goal];
      hint = "공방 → 주문 게시판에서 주문 건네기";
    }
    const secret = group === "pet" && !done && !s.catalog.includes(a.key.slice(4));
    return { key: a.key, name: a.name, reward: a.reward, group, done, prog, hint: group === "pet" ? null : hint, secret };
  });
}
/** 다음 목표 — 아직 못 딴 것 중 **가장 가까운** n 개(진행 비율 높은 순, 같으면 보상 작은 순). 진화(비밀)는 뺀다. */
export function nextAchievements(views: AchievementView[], n = 3): AchievementView[] {
  const ratio = (v: AchievementView) => (v.prog ? v.prog[0] / Math.max(1, v.prog[1]) : 0);
  return views
    .filter((v) => !v.done && v.group !== "pet")
    .sort((a, b) => ratio(b) - ratio(a) || a.reward - b.reward)
    .slice(0, n);
}

/* ── 지금 할 일(홈 배지용) ───────────────────────────────────────
 * 홈 월드의 나룻배가 '우리 섬'이라는 글자만 들고 있어서 탭할 이유가 없었다.
 * 섬 상태는 홈이 **이미 구독 중**이므로(HomePet), 여기서 순수하게 파생만 하면
 * 네트워크 0 으로 "지금 섬에 할 일이 N개" 를 배지로 띄울 수 있다. [2026-08-04]
 *
 * ⚠ 2026-08-04 현재 **소비처 없음** — 홈 나룻배 배지가 사라지면서 읽는 곳이 없어졌다.
 * 섬 화면에 '지금 할 일' 목록을 붙일 때 그대로 쓰라고 남겨 둔다(테스트도 함께).
 *
 * 순서 = 우선순위. urgent 는 방치하면 손해가 나는 것(병/배고픔/진화/상대 대기)만.
 * '기력 낮음'은 재우면 회복되는 자연 상태라 할 일이 아니다(넣으면 배지가 상시 켜진다). */
/** 섬 탭 — 할 일·목표가 '누르면 갈 곳'. */
export type IslandTab = "pet" | "farm" | "craft" | "decor" | "more";
/** 지금 할 일 한 줄. go = 누르면 갈 탭. [2026-09-24 — 섬 머리에 '지금 할 일' 줄로 올렸다]
 *  돌봄·수확·조리대·주문·생산·손님이 펫·정원·공방·꾸미기 탭에 흩어져 있어서, 무엇이 기다리는지 보려면
 *  탭을 다 열어 봐야 했다. 순서 = 급한 것(펫) → 거둘 것 → 돌릴 것. */
export type IslandTodo = { key: string; label: string; emoji: string; urgent: boolean; go: IslandTab };
export function islandTodos(s: IslandState, now: number, myUserId?: string | null): IslandTodo[] {
  const out: IslandTodo[] = [];
  const st = petNow(s, now).stats;
  const push = (key: string, emoji: string, label: string, go: IslandTab, urgent = false) =>
    out.push({ key, emoji, label, urgent, go });

  if (s.pet.sick) push("sick", "🤒", `${s.pet.name} 이(가) 아파요`, "pet", true);
  if (s.pet.pendingEvolve) push("evolve", "✨", "진화할 수 있어요", "pet", true);
  // 상대가 걸어둔 함께 놀기 — 내가 확인해야 완성되므로 상대를 기다리게 두면 안 된다
  if (myUserId && s.pending.some((p) => p.type === "coop" && p.by !== myUserId))
    push("coop", "💞", "함께 놀기 기다리는 중", "pet", true);
  if (st.hunger < 25) push("hunger", "🍚", "배고파해요", "pet", true);
  if (st.happy < 30) push("happy", "😢", "심심해해요", "pet");
  if (st.clean < 30) push("clean", "🛁", "씻겨줄 때예요", "pet");

  const ripe = s.farm.plots.filter((p) => p.crop && cropStage(s, p, now).ripe).length;
  if (ripe > 0) push("harvest", "🌾", `수확할 작물 ${ripe}`, "farm");
  const dry = s.farm.plots.filter((p) => p.crop && !cropStage(s, p, now).ripe && !plotWet(s, p, now)).length;
  if (dry > 0) push("water", "💧", `물 줄 밭 ${dry}`, "farm");
  const compostDone = compostBins(s).filter((bin) => compostReady(s, bin, now)).length;
  if (compostDone > 0) push("compost", "♻️", `퇴비 완성 ${compostDone}`, "farm");
  const done = s.farm.craft.filter((c) => craftReady(c, now)).length;
  if (done > 0) push("craft", "🍯", `공방 완성 ${done}`, "craft");
  const readyOrders = todayOrders(s, now).filter((o) => orderReady(s, o)).length;
  if (readyOrders > 0) push("order", "📦", `주문 ${readyOrders}건 건넬 수 있어요`, "craft");

  if (guestClaimable(s, now)) push("guest", "🍵", "손님이 기다려요", "decor");
  const goodsReady = produceStatus(s, now).reduce((a, x) => a + x.ready, 0);
  if (goodsReady > 0) push("produce", "🧺", `생산품 ${goodsReady}개 모으기`, "decor");
  if (decorWishClaimable(s, now)) push("wish", "🎁", "오늘의 위시 달성", "decor");

  // 일일 퀘스트 상자 — 오늘 퀘스트가 전부 채워졌는데 아직 안 열었다
  if (s.quest.date === kstDate(now) && s.quest.list.length > 0 && !s.quest.chest) {
    if (s.quest.list.every((q) => q.prog >= q.goal)) push("chest", "🎁", "퀘스트 상자 열기", "more");
  }

  // ⚠ '놀고 있는 것'(빈 밭 · 빈 조리대 · 쓸 수 있는 기술 · 기력 낮음)은 넣지 않는다 — 안 하면 **상시 켜져서**
  //   목록이 아무 의미가 없어진다(homebadge.test). 넣는 건 '하면 사라지는 일'뿐이다.
  return out;
}

// ── 진행 요약(UI 헤더용) ────────────────────────────────────────
export function islandSummary(s: IslandState, now: number) {
  const pet = petNow(s, now);
  return {
    coins: s.coins,
    level: s.level,
    xp: s.xp,
    xpNext: xpForIslandLevel(s.level + 1),
    rating: islandRating(s),
    ratingTier: ratingTier(islandRating(s)),
    bondLevel: s.bond.level,
    season: seasonOf(now),
    pet,
    petForm: petForm(s.pet.form),
    skill: farmSkill(s.farm.skillXp),
    streak: s.streak.count,
  };
}

// ── 진화 미리보기 + 일괄 수확 (2026-07-27 UX 개선) ───────────────
/** 진화 미리보기 — "다음 진화까지 얼마나, 어떤 모습으로"를 UI 에 보여주기 위한 순수 조회.
 *  (tick 없음 — 렌더 중 호출 안전. 진화 실행은 여전히 evolve 만.)
 *  hint 는 지금 조건이 하위 분기일 때 "무엇을 올리면 상위 분기인지" 안내(이미 상위면 null). */
export type EvoLineageView = {
  key: string;
  /** 이 계보를 부르는 돌봄 묶음 · 이름("볕·물" · "그늘 뺀 만능"). */
  acts: CareAct[];
  label: string;
  /** 분위기 속성(전투 상성 없음). */
  type: string;
  /** 계보 세 폼 — 성장기(2) · 중간형(3) · 최종형(4). 일직선이라 **미리 다 알려 준다**
   *  [사용자: "계보는 미리 알려줘"]. */
  forms: { key: string; name: string; emoji: string; stage: number }[];
  /** 아기 → 성장기에서만: exact = 자주 해 준 돌봄에 딱 맞아서 · fresh = 어울리는 계보 중 아직 못 만난 것을 번갈아 · again = 다 만나서 되풀이. */
  why: LineageWhy | null;
  /** 아기 → 성장기에서만: 지금 손버릇 — 돌봄별 횟수 · 자주 해 준 묶음(near) · 어울리는 계보 수 · 그중 못 만난 수. */
  style: { counts: Record<CareAct, number>; near: CareAct[]; pool: number; fresh: number } | null;
};

export function evolutionPreview(s: IslandState): {
  stage: number;
  level: number;
  needLevel: number | null;
  pct: number; // 다음 스테이지 진입까지 레벨 진행(0~100)
  target: string | null; // 지금 조건대로면 진화할 폼
  hint: string | null;
  /** target 이 계보 폼이면 그 계보 전체. 아니면 null. */
  lineage: EvoLineageView | null;
  /** 성장기 · 중간형의 갈림길(계보 ↔ 히어로) — same = 자기 줄의 다음 폼 · other = 다른 줄 · chosen = 지금 정해진 쪽. 안 열리면 null. */
  fork: { same: string; other: string; chosen: string } | null;
} {
  const stage = petStage(s.pet.form);
  const level = petLevel(s.pet.careXp);
  const need = stage < MAX_PET_STAGE ? evoLevelFor(stage + 1) : null;
  const target = nextEvolutionOf(s);
  const targetLineage = target ? LINEAGE_OF_FORM[target] : undefined;
  /* 아기 → 성장기: 왜 이 계보인지 — 엔진(nextEvolution)과 **같은 인자**로 한 번 더 고른다(어긋나면 안내가 거짓말이다). */
  const ctxNow = stage === 1 && targetLineage ? evoContextOf(s) : null;
  const rotNow = ctxNow ? (ctxNow.seed ?? 0) + (ctxNow.lives ?? 0) : 0;
  const styleNow = ctxNow ? careStyleInfo(s.pet.care, rotNow) : null;
  const pickNow = styleNow && ctxNow
    ? pickLineage(styleNow.near, rotNow, (k) => ctxNow.seenLineages?.has(k) ?? false, ctxNow.liveLineages)
    : null;
  const lineage: EvoLineageView | null = targetLineage
    ? {
        key: targetLineage.lineage.key,
        acts: [...targetLineage.lineage.acts],
        label: lineageLabel(targetLineage.lineage),
        type: targetLineage.lineage.type,
        forms: targetLineage.lineage.forms.map((fm, i) => ({ key: fm.key, name: fm.name, emoji: fm.emoji, stage: 2 + i })),
        why: pickNow?.why ?? null,
        style: styleNow && pickNow
          ? {
              counts: Object.fromEntries(CARE_ACTS.map((a) => [a, s.pet.care?.[a] ?? 0])) as Record<CareAct, number>,
              near: styleNow.near,
              pool: pickNow.pool,
              fresh: pickNow.fresh,
            }
          : null,
      }
    : null;
  const pct = need == null ? 100 : Math.max(0, Math.min(100, (level / need) * 100));
  const b = TUNING.pet.branch;
  let fork: { same: string; other: string; chosen: string } | null = null;
  if ((stage === 2 || stage === 3) && target) {
    const ctxF = evoContextOf(s);
    const same = nextEvolutionOf(s, true);
    const f = same ? forkOptions(s.pet.form, same, stage + 1, s.pet.cq, s.pet.neglect, s.pet.care, ctxF) : null;
    if (f) fork = { ...f, chosen: target };
  }
  let hint: string | null = null;
  /* ⚠ 힌트는 **분기 규칙과 같이** 고친다. 2026-09-22 성장기를 케어 스타일로 바꾸면서 여기를
     안 고쳐, 하루 동안 "정성 70+ 면 햇살이" · "유대 5+ 면 여우"(이미 뺀 조건)를 보여줬다.
     규칙이 바뀌었는데 안내가 옛 규칙이면 사용자는 헛수고를 한다. ascend.test 가 짝을 본다. */
  const stage2Of: Record<string, string> = {
    sunny: "놀기", cozy: "안기", sprout: "밥", dewy: "씻기", moody: "재우기",
  };
  const FOCUSED: Record<string, string> = { fox: "cat", bear: "panda", owl: "wolf", deer: "rabbit", otter: "squirrel" };
  const BALANCED: Record<string, string> = Object.fromEntries(Object.entries(FOCUSED).map(([f, bl]) => [bl, f]));
  const DIVINE_AXIS: Record<string, string> = {
    azure_dragon: "농사", vermilion_bird: "사냥", white_tiger: "히어로 장비", black_tortoise: "섬 꾸미기",
    bii_jo: "유대", eungryong: "출석", baektaek: "도감", geumseom: "섬 레벨",
  };
  if (stage === 1 && lineage && lineage.style && lineage.why) {
    // 계보 — 자주 해 준 돌봄 묶음이 후보를 정한다(docs/PET-LINEAGES.md §3). 규칙을 바꾸면 이 문장도 같이.
    const named = lineage.style.near.map((a) => CARE_NAME[a]).join("·");
    const first = lineage.forms[0].name;
    hint = lineage.why === "exact"
      ? `자주 해 준 돌봄(${named}) 그대로 — ${lineage.label} 계열 ${first}`
      : lineage.why === "fresh"
        ? `자주 해 준 돌봄(${named})에 어울리는 계열 ${lineage.style.pool}개 중 못 만난 ${lineage.style.fresh}개에서 번갈아 — 이번 생은 ${first}`
        : `자주 해 준 돌봄(${named})에 어울리는 계열 ${lineage.style.pool}개를 다 만났어요 — 이번 생은 ${first}`;
  } else if (stage === 1 && target && stage2Of[target]) {
    // 기록이 없는 구버전 저장분은 지금 대상이 CQ 에서 나온 것이라 "지금은 놀기"라고 하면 거짓말이다
    hint = careStyle(s.pet.care)
      ? `가장 많이 해 준 돌봄대로 자라요 — 지금은 ${stage2Of[target]}`
      : "돌봐 주면 가장 많이 해 준 돌봄대로 자라요";
  } else if (target && FOCUSED[target]) {
    hint = `여러 돌봄을 고루 하면 ${petForm(FOCUSED[target]).name}`;
  } else if (target && BALANCED[target]) {
    hint = `한 가지 돌봄에 집중하면 ${petForm(BALANCED[target]).name}`;
  } else if (target && DIVINE_AXIS[target]) {
    hint = `가장 깊이 판 쪽이 사신을 정해요 — 지금은 ${DIVINE_AXIS[target]}`;
  } else if (target === "haetae") {
    hint = `박물관에 ${b.s7PhoenixMuseum}종이면 봉황 · 유대 ${b.s7Bond}+ 면 삼족오 · 출석 ${b.s7Streak}일이면 천록`;
  } else if (target === "yellow_dragon") {
    hint = `박물관에 ${b.s8Museum}종을 모으면 홍룡`;
  } else {
    switch (target) {
      case "starlight_fox":
      case "lucky_cat":
      case "honey_bear":
      case "dream_panda":
      case "sage_owl":
      case "spirit_wolf":
      case "blossom_rabbit":
      case "forest_deer":
      case "acorn_squirrel":
      case "river_otter":
        hint = `정성 ${b.s4Hi}+ · 자주 돌보면 특별한 모습으로`;
        break;
      // 신화 분기 힌트 — 하위 목표일 때 위를 보여준다. 무등산호랑이의 조건은 **일부러
      // 안 밝힌다**(전설은 소문으로 찾는 맛 — 무등산수박을 먹여 본 사람만 안다).
      case "giraffe": {
        const ln = LINEAGE_OF_FORM[s.pet.form];
        const beast = petForm(ln ? mythicBeastOf(ln.lineage.acts) : "tiger").name;
        hint = `정성 ${b.s5Mid}+ 면 ${beast} · 유대 ${b.s5LionBond}+ 면 사자`;
        break;
      }
      case "tiger":
      case "cheonma":
      case "baengnok":
      case "bulgasari":
      case "imugi":
      case "maek":
      case "lion":
        hint = `정성 ${b.s5Hi}+ · 방치 없이 키우면 뱅갈호랑이`;
        break;
      default:
        hint = null; // 상위 분기이거나 알·황룡
    }
  }
  if (fork) {
    const forkText = `갈림길 — ${petForm(fork.same).name} / ${petForm(fork.other).name} (아직 못 만난 쪽으로 자라고, 같으면 번갈아요)`;
    hint = hint ? `${hint} · ${forkText}` : forkText;
  }
  return { stage, level, needLevel: need, pct, target, hint, lineage, fork };
}

/** 다 자란 작물 전부 수확(한 번의 커밋) — 밭이 넓어진 후반의 편의. 없으면 원본 그대로. */
export function harvestAllReady(s0: IslandState, now: number): IslandState {
  let s = s0;
  let combo = 0; // 연속 수확 — 거둘수록 배수가 붙는다
  for (let i = 0; i < s0.farm.plots.length; i++) {
    const p = s.farm.plots[i];
    if (p.crop && cropStage(s, p, now).ripe) {
      s = harvest(s, i, now, combo);
      combo += 1;
    }
  }
  return s;
}

/** 지금 '모두 수확'하면 몇 칸이고 콤보 배수가 얼마인지(UI 예고용, 순수·비변형). */
export function harvestAllPreview(s: IslandState, now: number): { plots: number; maxCombo: number } {
  const plots = s.farm.plots.filter((p) => p.crop && cropStage(s, p, now).ripe).length;
  const last = Math.max(0, plots - 1);
  return {
    plots,
    maxCombo: 1 + Math.min(TUNING.farm.harvestCombo.max, last * TUNING.farm.harvestCombo.perPlot),
  };
}

/* ── 다음 목표 ────────────────────────────────────────────────────
 * 업적 20종·박물관·테마 세트가 "언젠가 되는 것"으로만 남아 있어서, 지금 무엇을 하면
 * 되는지가 화면에 없었다(실측: 업적 4/20 · 박물관 0 · 세트 2/5).
 * 진행 중인 것들을 한 줄 목표로 환산해 '가까운 순'으로 돌려준다. 순수·비변형(렌더 안전). */
export type IslandGoal = {
  key: string;
  label: string; // "바다 세트 3/4"
  hint: string; // "게만 놓으면 완성 — 평점 +30"
  pct: number; // 0~100
  tab: IslandTab; // 탭하면 갈 곳
};

export function nextGoals(s: IslandState, now: number, limit = 3): IslandGoal[] {
  const out: IslandGoal[] = [];

  // 1) 진화 — 이 게임의 중심
  const evo = evolutionPreview(s);
  if (evo.needLevel != null) {
    const tf = evo.target ? petForm(evo.target) : null;
    out.push({
      key: "evolve",
      label: `진화까지 Lv.${evo.level}/${evo.needLevel}`,
      hint: tf ? `지금 이대로면 ${tf.emoji} ${tf.name}, 돌볼수록 빨라져요` : "펫을 돌보면 레벨이 올라요",
      pct: evo.pct,
      tab: "pet",
    });
  } else if (petStage(s.pet.form) >= 4) {
    // 최종형(4)은 두 갈래(전시 or 신화까지), 신화형(5)은 전시가 남은 목표.
    // 최종형인데 pendingEvolve 가 아직 아니면 위 evolve 목표가 이미 Lv70 여정을 안내한다.
    out.push({
      key: "museum",
      label: "박물관에 전시하기",
      hint:
        petStage(s.pet.form) === 5
          ? `${petForm(s.pet.form).name}는 신화형, 전시하면 도감의 자랑이 돼요`
          : `${petForm(s.pet.form).name}는 최종형, 전시하고 새 알을 시작하거나, 더 키워 신화를 노려요`,
      pct: 100,
      tab: "pet",
    });
  }

  // 2) 테마 세트 — 가장 많이 모은 미완성 세트 하나
  const setProgress = DECOR_SETS.filter((set) => !s.sets.includes(set.id))
    .map((set) => {
      const items = DECORS.filter((d) => d.set === set.id);
      const have = items.filter((d) => s.decor.some((p) => p.key === d.key));
      const missing = items.filter((d) => !s.decor.some((p) => p.key === d.key));
      return { set, have: have.length, total: items.length, missing };
    })
    .filter((x) => x.have > 0)
    .sort((a, b) => b.have / b.total - a.have / a.total);
  const near = setProgress[0];
  if (near) {
    const m = near.missing[0];
    out.push({
      key: `set_${near.set.id}`,
      label: `${near.set.emoji} ${near.set.name} ${near.have}/${near.total}`,
      hint:
        near.missing.length === 1
          ? `${m.emoji} ${m.name}만 놓으면 완성, ${near.set.perk}`
          : `${near.missing.length}개 더, 완성하면 ${near.set.perk}`,
      pct: (near.have / near.total) * 100,
      tab: "decor",
    });
  }

  // 3) 창고에 ★4↑ 재고가 있으면 '특별식' 안내(농사→펫 통로를 모르는 사람에게)
  const best = Object.entries(s.farm.barn)
    .filter(([, v]) => v.qty > 0 && v.star >= TUNING.pet.cropFeed.cqStar)
    .sort((a, b) => b[1].star - a[1].star)[0];
  const bestItem = best ? barnItem(best[0]) : null;
  if (best && bestItem) {
    out.push({
      key: "special_feed",
      label: `${"⭐".repeat(best[1].star)} ${bestItem.name} 특별식`,
      hint: "★4↑ 작물을 먹이면 배불러도 정성이 오르고 진화가 빨라져요",
      pct: 100,
      tab: "pet",
    });
  }

  // 4) 수확 대기 — 지금 바로 할 일
  const ripe = s.farm.plots.filter((p) => p.crop && cropStage(s, p, now).ripe).length;
  if (ripe > 0) {
    out.push({
      key: "harvest",
      label: `수확 대기 ${ripe}칸`,
      hint: "다 자란 작물이 기다리고 있어요",
      pct: 100,
      tab: "farm",
    });
  }

  // 5) 공방 완성품
  const done = s.farm.craft.filter((c) => craftReady(c, now)).length;
  if (done > 0) {
    out.push({
      key: "craft_done",
      label: `가공품 ${done}개 완성`,
      hint: "팔기 · 간식 · 선물 · 보관 중에 골라요",
      pct: 100,
      tab: "craft",
    });
  }

  // 5a) 생산품 — 벌통·닭장·젖소에 쌓인 것
  const goodsReady = produceStatus(s, now).reduce((a, x) => a + x.ready, 0);
  if (goodsReady > 0) {
    out.push({
      key: "produce",
      label: `생산품 ${goodsReady}개`,
      hint: "꾸미기 → 생산에서 모아 공방 요리에 써요",
      pct: 100,
      tab: "decor",
    });
  }

  // 5b) 건넬 수 있는 주문 — 물건이 이미 있으면 지금 바로 할 일이다
  const orderable = todayOrders(s, now).filter((o) => orderReady(s, o)).length;
  if (orderable > 0) {
    out.push({
      key: "orders",
      label: `주문 ${orderable}건 건넬 수 있어요`,
      hint: "공방 → 주문에서 건네면 팔 때보다 후하게 받아요",
      pct: 100,
      tab: "craft",
    });
  }

  // 6) 아무것도 없으면 업적 진행률로 장기 목표 제시
  if (out.length === 0) {
    const reachable = ACHIEVEMENTS.filter((a) => achievementReachable(s, a.key)).length;
    out.push({
      key: "achievements",
      label: `업적 ${s.achievements.length}/${reachable}`,
      hint: "세트 완성·★5 작물·최종 진화형으로 채워가요",
      pct: (s.achievements.length / reachable) * 100,
      tab: "more",
    });
  }

  // '지금 할 수 있는 것'(pct 100)을 앞으로, 그다음 진행률 높은 순
  return out.sort((a, b) => (b.pct === 100 ? 1 : 0) - (a.pct === 100 ? 1 : 0) || b.pct - a.pct).slice(0, limit);
}

/* ── 진화 계보도 ──────────────────────────────────────────────────
 * 이 게임의 종착점(최종형 컬렉션)이 화면 어디에도 없었다. 박물관은 0개면 섹션 자체가
 * 안 보여서, 플레이어는 "언젠가 진화한다"만 알 뿐 **무엇을 모으는 게임인지** 몰랐다.
 * 계보를 상태와 함께 돌려줘 도감·박물관을 '채워야 할 칸'으로 보이게 만든다.
 * 순수·비변형(렌더 경로 안전). */
export type TreeStatus = "current" | "museum" | "seen" | "locked";
export type TreeNode = { key: string; name: string; emoji: string; stage: number; status: TreeStatus };
/** 계보 한 갈래(중간형 → 최종 2형). 화면에서 한 줄로 읽힌다. */
export type TreeBranch = { mid: TreeNode; finals: TreeNode[] };

/** stage3 중간형 → 최종 2형(nextEvolution 의 stage4 분기와 같은 표). */
const FINALS_OF: Record<string, [string, string]> = {
  fox: ["celestial_fox", "starlight_fox"],
  cat: ["royal_cat", "lucky_cat"],
  bear: ["guardian_bear", "honey_bear"],
  panda: ["zen_panda", "dream_panda"],
  owl: ["arcane_owl", "sage_owl"],
  wolf: ["lunar_wolf", "spirit_wolf"],
  rabbit: ["moon_rabbit", "blossom_rabbit"],
  deer: ["crystal_deer", "forest_deer"],
  squirrel: ["ember_squirrel", "acorn_squirrel"],
  otter: ["pearl_otter", "river_otter"],
};

/** 신화형(stage 5) — 계보를 초월한 다섯 영물. nextEvolution 의 stage 5 분기와 같은 표. */
export const MYTHIC_FORMS = [
  "tiger", "bengal_tiger", "lion", "giraffe", "mudeung_tiger",
  // 계보의 영물(2026-10-17) — 돌봄 하나가 영물 하나
  "cheonma", "baengnok", "bulgasari", "imugi", "maek",
] as const;

/* 신화형 위 세 줄. 계보(FINALS_OF)와 달리 전부 **한 줄**이다 — 어느 아래층에서든 갈 수
   있으니 갈래가 아니고, 위로 갈수록 짧아진다(4 → 2 → 1). */
/** stage 6 — 사신. 순서 = divineDirection 의 동점 우선순위와 같아야 한다. */
export const DIVINE_FORMS = [
  "azure_dragon", "vermilion_bird", "white_tiger", "black_tortoise",
  "bii_jo", "eungryong", "baektaek", "geumseom",
] as const;
/** stage 7 — 천수. */
export const CELESTIAL_FORMS = ["phoenix", "haetae", "samjoko", "cheonrok"] as const;
/** stage 8 — 황룡. 하나뿐이지만 도감이 세 줄을 같은 모양으로 그린다. */
export const APEX_FORMS = ["yellow_dragon", "hong_dragon"] as const;

/** 계보 한 줄 — 성장기 → 중간형 → 최종형. 일직선이라 갈래가 없다. */
export type TreeLineage = {
  key: string;
  /** 묶음 · 이름("볕·물") — 도감 묶음(한 우물·투톱·삼총사·만능)은 acts.length 로 가른다. */
  acts: CareAct[];
  label: string;
  type: string;
  nodes: TreeNode[];
};

/** 진화 계보 전체 + 각 칸의 상태(현재/박물관/발견/미발견).
 *
 *  [2026-10-04 계보 개편] 새 계보(`lineages`)는 켜진 가족의 것이 전부 보이고, 옛 갈래(`branches`)는
 *  **가진 것만** 보인다 — 새 생에선 못 만나는 옛 폼이 영구히 '???' 로 남으면 못 채우는 칸이다.
 *  예외: 지금 키우는 펫이 그 옛 중간형이면 그 최종형 둘은 아직 닿을 수 있어 '???' 로 보여 준다. */
export function evolutionTree(s: IslandState): {
  /** 옛 갈래(중간형 → 최종 2형) — 가진 것만. */
  branches: TreeBranch[];
  /** 새 계보 — 켜진 가족(+ 이미 가진 폼이 있는 계보). */
  lineages: TreeLineage[];
  /** 신화형 줄 — 계보와 분리해 한 줄로 보여준다(어느 최종형에서든 갈 수 있으니 갈래가 아니다). */
  mythics: TreeNode[];
  /** 사신(6) · 천수(7) · 황룡(8) — 같은 이유로 각각 한 줄. */
  divines: TreeNode[];
  celestials: TreeNode[];
  apex: TreeNode[];
  finalsTotal: number;
  finalsCollected: number; // 박물관에 전시한 최종형+신화형 수(= 컬렉션 진도)
} {
  const statusOf = (key: string): TreeStatus =>
    s.pet.form === key ? "current" : s.museum.includes(key) ? "museum" : s.catalog.includes(key) ? "seen" : "locked";
  const node = (key: string): TreeNode => {
    const f = petForm(key);
    return { key, name: f.name, emoji: f.emoji, stage: f.stage, status: statusOf(key) };
  };

  // 히어로 줄(옛 갈래) — 갈림길로 다시 닿는다(2026-10-17): 중간형 10 · 최종 20 전부 보인다.
  const branches: TreeBranch[] = Object.entries(FINALS_OF).map(([mid, finals]) => ({ mid: node(mid), finals: finals.map(node) }));

  // 새 계보 — 표에 있는 것 전부(표에 있다 = 켜졌다). 못 만난 칸은 '???' 로 남아 채울 목표가 된다.
  const lineages: TreeLineage[] = LINEAGES.map((l) => ({
    key: l.key,
    acts: [...l.acts],
    label: lineageLabel(l),
    type: l.type,
    nodes: l.forms.map((fm) => node(fm.key)),
  }));

  // 최종형 수집 진도 — 계보 최종형 + 히어로 최종형 20 + 위층 전부(갈림길로 전부 닿는다)
  const legacyFinals = Object.values(FINALS_OF).flat();
  const allFinals = [
    ...lineages.map((l) => l.nodes[2].key),
    ...legacyFinals,
    ...MYTHIC_FORMS, ...DIVINE_FORMS, ...CELESTIAL_FORMS, ...APEX_FORMS,
  ];
  return {
    branches,
    lineages,
    mythics: MYTHIC_FORMS.map(node),
    divines: DIVINE_FORMS.map(node),
    celestials: CELESTIAL_FORMS.map(node),
    apex: APEX_FORMS.map(node),
    finalsTotal: allFinals.length,
    finalsCollected: allFinals.filter((k) => s.museum.includes(k)).length,
  };
}

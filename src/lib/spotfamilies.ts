/** 낚시터마다 더한 113종(2026-12-28) — [사용자: "물고기 개체 각 낚시터당 10종류씩 늘려 기준이미지 + 모델링까지" → "다넣고"]
 *  표만 있다(값 import 없음) — aquarium · fishing · habits · anatomy · prepared · predation 이 이 표를 끼워 넣는다.
 *  값 · 시간은 같은 등급 계열 사이의 빈틈에 몸길이 순서로 끼웠다(값은 표의 순서일 뿐 받거나 내는 하트가 아니다).
 *  습성은 틀(모래 · 바위틈 · 무리 · 사냥꾼 …)에 종마다 다른 높이 · 빠르기 · 쉬는 몫을 덮는다. hug 는 GLB 배 높이의 78%(지느러미 끝만 모래에 닿는다) — 모델을 다시 지으면 다시 잰다.
 *  삼발이고기는 다리 끝으로 서므로 93%, 넙치류는 기존 광어와 같은 값, 코끼리코고기 · 송곳니고기는 바닥 바로 위에 떠 있는다. */
import type { FishHabit } from "./aqua3d/habits.ts";
import type { Anatomy } from "./aqua3d/anatomy.ts";

export type SpotFamily = {
  key: string; name: string; grade: "흔함" | "보통" | "고급" | "희귀" | "영웅" | "전설" | "신화";
  /** 계열 표 값(aquarium.ts 의 AquaFamily) */
  price: number; hours: number; minTank: number; size: number;
  /** 다 큰 몸길이(cm) */
  cm: number;
  /** 사는 낚시터 · 낚시터 안의 무게 */
  spot: string; weight: number;
  fresh: boolean; ornamental: boolean;
  habit: FishHabit;
  anatomy: Pick<Anatomy, "frequency"> & Partial<Pick<Anatomy, "flex">>;
  /** 좋아하는 먹이(없으면 새우) */
  food?: "plankton" | "kelp";
  /** 수조에서 작은 물고기를 사냥한다(predation.ts) */
  hunts?: true;
  /** 집어등에 모인다 */
  night?: true;
  /** 뛰어오르기 좋아하는 정도(없으면 0.3) */
  jump?: number;
};
type More = Partial<FishHabit>;
/** 모래 위에 앉았다 짧게 옮겨 간다 */
const sand = (hug: number, more: More): FishHabit => ({ lo: -5, hi: -3.5, hug, speed: 0.06, reach: 0.7, depth: 1.4, tilt: 0, rest: 0.7, hop: 0.8, pace: 0.9, lane: 0.7, ...more });
/** 돌 밑 · 바위틈의 제 자리를 지킨다 */
const den = (hug: number, more: More): FishHabit => ({ lo: -5, hi: -3.5, hug, speed: 0.08, reach: 0.25, depth: 0.6, home: true, tilt: 0, rest: 0.65, hop: 0.8, bob: 0.04, pace: 0.75, ...more });
/** 심해 바닥 가까이 천천히 */
const abyss = (hug: number, more: More): FishHabit => ({ lo: -5, hi: -3.5, hug, speed: 0.05, reach: 0.65, depth: 1.4, tilt: 0, rest: 0.6, hop: 0.8, bob: 0.08, pace: 0.5, lane: 0.7, ...more });
/** 납자루 무리 — 물풀 사이를 살랑살랑 */
const leaf = (more: More): FishHabit => ({ lo: -1.4, hi: 1, speed: 0.19, reach: 0.6, depth: 1.4, school: true, dart: 0.1, pace: 1.2, ...more });
/** 가운데 물의 작은 무리 */
const mid = (more: More): FishHabit => ({ lo: -1.2, hi: 1.4, speed: 0.24, reach: 0.75, depth: 1.6, school: true, dart: 0.2, pace: 1.25, ...more });
/** 수면 가까운 무리 */
const top = (more: More): FishHabit => ({ lo: 1, hi: 3.4, speed: 0.28, reach: 0.78, depth: 1.7, school: true, dart: 0.2, pace: 1.35, ...more });
/** 멀리 도는 무리 */
const cruise = (more: More): FishHabit => ({ lo: -0.6, hi: 2.2, speed: 0.28, reach: 1, depth: 1.9, school: true, pace: 1.2, tilt: 0.2, ...more });
/** 산호 · 바위 둘레 */
const reef = (more: More): FishHabit => ({ lo: -2.4, hi: 1, speed: 0.18, reach: 0.6, depth: 1.4, dart: 0.2, rest: 0.2, pace: 1.05, tilt: 0.25, ...more });
/** 멈춰 노리다 짧게 달려드는 사냥꾼 */
const hunt = (more: More): FishHabit => ({ lo: -1.8, hi: 1, speed: 0.16, reach: 0.8, depth: 1.7, rest: 0.35, hop: 1.2, dart: 0.2, pace: 0.85, ...more });

export const SPOT_FAMILIES: readonly SpotFamily[] = [
  // 서울 청계천
  { key: "stone_moroko", name: "참붕어", grade: "흔함", price: 407, hours: 28.2, minTank: 1, size: 15, cm: 8, spot: "brook", weight: 3.6, fresh: true, ornamental: false,
    habit: mid({ lo: -1.8, hi: 1.2, speed: 0.24 }), anatomy: { frequency: 5.4 } },
  { key: "striped_shiner", name: "돌고기", grade: "흔함", price: 525, hours: 30.5, minTank: 1, size: 15, cm: 12, spot: "brook", weight: 3.1, fresh: true, ornamental: false,
    habit: mid({ lo: -2.4, hi: 0.6, speed: 0.28, dart: 0.28 }), anatomy: { frequency: 5.2 } },
  { key: "amur_goby", name: "밀어", grade: "흔함", price: 345, hours: 24.9, minTank: 1, size: 14, cm: 7, spot: "brook", weight: 2.7, fresh: true, ornamental: false,
    habit: sand(0.1, { rest: 0.8, hop: 0.6, lane: 0.66, speed: 0.032 }), anatomy: { frequency: 4.4, flex: 0.12 } },
  { key: "short_barbel_gudgeon", name: "몰개", grade: "보통", price: 1240, hours: 54.8, minTank: 1, size: 15, cm: 10, spot: "brook", weight: 2, fresh: true, ornamental: false,
    habit: mid({ lo: -1, hi: 1.8, speed: 0.27 }), anatomy: { frequency: 5.6 } },
  { key: "river_tripletooth_goby", name: "민물검정망둑", grade: "보통", price: 1020, hours: 51.3, minTank: 1, size: 15, cm: 9, spot: "brook", weight: 1.8, fresh: true, ornamental: false,
    habit: den(0.11, { rest: 0.68, lane: 0.7 }), anatomy: { frequency: 4 } },
  { key: "longnose_barbel", name: "참마자", grade: "고급", price: 2950, hours: 83.5, minTank: 2, size: 17, cm: 18, spot: "brook", weight: 10, fresh: true, ornamental: false,
    habit: sand(0.14, { rest: 0.5, hop: 1, lane: 0.86, speed: 0.08, bob: 0.06 }), anatomy: { frequency: 4 } },
  { key: "khanka_spiny_bitterling", name: "가시납지리", grade: "고급", price: 2460, hours: 75.5, minTank: 2, size: 15, cm: 9, spot: "brook", weight: 10, fresh: true, ornamental: false,
    habit: leaf({ lo: -1.6, hi: 1, speed: 0.19 }), anatomy: { frequency: 4.4 } },
  { key: "korean_striped_bitterling", name: "줄납자루", grade: "고급", price: 2525, hours: 76.5, minTank: 2, size: 15, cm: 9, spot: "brook", weight: 10, fresh: true, ornamental: false,
    habit: leaf({ lo: -2, hi: 0.8, speed: 0.17, dart: 0.12 }), anatomy: { frequency: 4.6 } },
  // 양평 두물머리
  { key: "chinese_false_gudgeon", name: "버들매치", grade: "흔함", price: 419, hours: 28.4, minTank: 1, size: 15, cm: 9, spot: "dumulmeori", weight: 2.9, fresh: true, ornamental: false,
    habit: sand(0.13, { rest: 0.62, lane: 0.74, school: true }), anatomy: { frequency: 4.6 } },
  { key: "korean_slender_gudgeon", name: "긴몰개", grade: "흔함", price: 369, hours: 25.7, minTank: 1, size: 14, cm: 7, spot: "dumulmeori", weight: 2.6, fresh: true, ornamental: false,
    habit: top({ lo: 0.6, hi: 2.8, speed: 0.27 }), anatomy: { frequency: 6 } },
  { key: "stone_gudgeon", name: "돌마자", grade: "흔함", price: 393, hours: 27.3, minTank: 1, size: 15, cm: 8, spot: "dumulmeori", weight: 2.3, fresh: true, ornamental: false,
    habit: sand(0.13, { rest: 0.78, hop: 0.6, lane: 0.62, speed: 0.036 }), anatomy: { frequency: 4.6 } },
  { key: "eightbarbel_loach", name: "쌀미꾸리", grade: "보통", price: 700, hours: 40, minTank: 1, size: 14, cm: 6, spot: "dumulmeori", weight: 1.5, fresh: true, ornamental: false,
    habit: sand(0.12, { rest: 0.45, hop: 0.9, lane: 0.58, bob: 0.12, speed: 0.07, pace: 1.1 }), anatomy: { frequency: 5, flex: 0.18 } },
  { key: "lutheri_spined_loach", name: "점줄종개", grade: "보통", price: 850, hours: 48.8, minTank: 1, size: 15, cm: 8, spot: "dumulmeori", weight: 1.3, fresh: true, ornamental: false,
    habit: sand(0.11, { rest: 0.8, hop: 0.7, lane: 0.54, speed: 0.032 }), anatomy: { frequency: 4.8, flex: 0.18 } },
  { key: "japanese_white_crucian", name: "떡붕어", grade: "보통", price: 2130, hours: 70.5, minTank: 1, size: 22, cm: 30, spot: "dumulmeori", weight: 1.2, fresh: true, ornamental: false,
    habit: mid({ lo: -1.2, hi: 1.8, speed: 0.11, reach: 0.62, dart: 0, pace: 0.75 }), anatomy: { frequency: 3.4 }, food: "plankton" },
  { key: "barbel_steed", name: "누치", grade: "고급", price: 4880, hours: 95.7, minTank: 2, size: 23, cm: 40, spot: "dumulmeori", weight: 10, fresh: true, ornamental: false,
    habit: mid({ lo: -3.2, hi: -0.4, speed: 0.16, reach: 0.9, dart: 0, pace: 0.9 }), anatomy: { frequency: 3.4 } },
  { key: "silver_carp", name: "백연어", grade: "고급", price: 5400, hours: 99, minTank: 2, size: 28, cm: 80, spot: "dumulmeori", weight: 10, fresh: true, ornamental: false,
    habit: cruise({ lo: 0.2, hi: 2.6, speed: 0.17, pace: 0.85 }), anatomy: { frequency: 2.9 }, food: "plankton" },
  { key: "hangang_bitterling", name: "한강납줄개", grade: "희귀", price: 5750, hours: 101, minTank: 2, size: 14, cm: 6, spot: "dumulmeori", weight: 9, fresh: true, ornamental: false,
    habit: leaf({ lo: -1.2, hi: 1.2, speed: 0.2, reach: 0.5 }), anatomy: { frequency: 5 } },
  // 창녕 우포늪
  { key: "chinese_bleak", name: "왜몰개", grade: "흔함", price: 317, hours: 24.3, minTank: 1, size: 14, cm: 5, spot: "pond", weight: 2.6, fresh: true, ornamental: false,
    habit: top({ lo: 1.4, hi: 3.7, speed: 0.3, dart: 0.28 }), anatomy: { frequency: 6.4 }, food: "plankton" },
  { key: "rosy_bitterling", name: "흰줄납줄개", grade: "흔함", price: 330, hours: 24.6, minTank: 1, size: 14, cm: 6, spot: "pond", weight: 2.4, fresh: true, ornamental: false,
    habit: leaf({ lo: -1, hi: 1.4, speed: 0.21, dart: 0.16 }), anatomy: { frequency: 5 } },
  { key: "korean_gudgeon", name: "참몰개", grade: "흔함", price: 482, hours: 29.7, minTank: 1, size: 15, cm: 10, spot: "pond", weight: 2.2, fresh: true, ornamental: false,
    habit: mid({ lo: -0.6, hi: 2, speed: 0.25 }), anatomy: { frequency: 5.6 } },
  { key: "swinhoe_sleeper", name: "좀구굴치", grade: "보통", price: 680, hours: 38, minTank: 1, size: 14, cm: 5, spot: "pond", weight: 0.7, fresh: true, ornamental: false,
    habit: den(0.14, {  }), anatomy: { frequency: 4.6 } },
  { key: "roundtail_paradise_fish", name: "버들붕어", grade: "보통", price: 750, hours: 44, minTank: 1, size: 14, cm: 6, spot: "pond", weight: 0.7, fresh: true, ornamental: false,
    habit: mid({ lo: 0.6, hi: 2.8, speed: 0.09, reach: 0.34, depth: 0.9, home: true, school: undefined, dart: 0.15, pace: 0.7, breathe: 58, breathOnly: true }), anatomy: { frequency: 3.6, flex: 0.13 } },
  { key: "kanehira_bitterling", name: "납지리", grade: "보통", price: 930, hours: 50, minTank: 1, size: 15, cm: 9, spot: "pond", weight: 0.6, fresh: true, ornamental: false,
    habit: leaf({ lo: -1.8, hi: 0.6, speed: 0.18 }), anatomy: { frequency: 4.4 }, food: "kelp" },
  { key: "spotfin_bitterling", name: "떡납줄갱이", grade: "보통", price: 625, hours: 34, minTank: 1, size: 14, cm: 5, spot: "pond", weight: 0.6, fresh: true, ornamental: false,
    habit: leaf({ lo: -1.4, hi: 1.6, speed: 0.22, reach: 0.55 }), anatomy: { frequency: 5.2 } },
  // 춘천 소양호
  { key: "korean_oily_shiner", name: "참중고기", grade: "흔함", price: 432, hours: 28.7, minTank: 1, size: 15, cm: 9, spot: "soyang", weight: 5, fresh: true, ornamental: false,
    habit: mid({ lo: -1.8, hi: 0.8, speed: 0.23 }), anatomy: { frequency: 5.2 } },
  { key: "barcheek_goby", name: "갈문망둑", grade: "흔함", price: 354, hours: 25.2, minTank: 1, size: 14, cm: 7, spot: "soyang", weight: 4.3, fresh: true, ornamental: false,
    habit: sand(0.11, { rest: 0.74, hop: 0.7, lane: 0.68, speed: 0.042 }), anatomy: { frequency: 4.6 } },
  { key: "rainbow_gudgeon", name: "중고기", grade: "보통", price: 1460, hours: 59.3, minTank: 1, size: 15, cm: 12, spot: "soyang", weight: 1.7, fresh: true, ornamental: false,
    habit: mid({ lo: -2.2, hi: 0.4, speed: 0.2, reach: 0.7 }), anatomy: { frequency: 4.8 } },
  { key: "bigfin_bitterling", name: "큰납지리", grade: "보통", price: 1540, hours: 60.5, minTank: 1, size: 16, cm: 14, spot: "soyang", weight: 1.5, fresh: true, ornamental: false,
    habit: leaf({ lo: -1.4, hi: 1.2, speed: 0.16, reach: 0.7 }), anatomy: { frequency: 4 } },
  { key: "channel_catfish", name: "찬넬동자개", grade: "고급", price: 5250, hours: 98, minTank: 2, size: 25, cm: 55, spot: "soyang", weight: 10, fresh: true, ornamental: false,
    habit: sand(0.13, { rest: 0.38, hop: 1.1, lane: 0.96, speed: 0.09, bob: 0.1, pace: 0.8 }), anatomy: { frequency: 3, flex: 0.13 }, hunts: true },
  { key: "brown_trout", name: "브라운송어", grade: "희귀", price: 14650, hours: 165.8, minTank: 2, size: 25, cm: 55, spot: "soyang", weight: 9, fresh: true, ornamental: false,
    habit: hunt({ lo: -1.6, hi: 1.4, speed: 0.2 }), anatomy: { frequency: 3.8 }, hunts: true },
  // 하동 섬진강
  { key: "flathead_grey_mullet", name: "숭어", grade: "흔함", price: 588, hours: 31.8, minTank: 1, size: 24, cm: 50, spot: "seomjin", weight: 1.3, fresh: true, ornamental: false,
    habit: cruise({ lo: 0.8, hi: 3.4, speed: 0.27, pace: 1.1 }), anatomy: { frequency: 3.8 }, food: "plankton" },
  { key: "dotted_gizzard_shad", name: "전어", grade: "흔함", price: 567, hours: 31.3, minTank: 1, size: 18, cm: 22, spot: "seomjin", weight: 1.2, fresh: true, ornamental: false,
    habit: top({ lo: 0.8, hi: 3, speed: 0.28, reach: 0.95 }), anatomy: { frequency: 5 }, food: "plankton" },
  { key: "large_striped_bitterling", name: "큰줄납자루", grade: "흔함", price: 494, hours: 29.9, minTank: 1, size: 15, cm: 10, spot: "seomjin", weight: 1.1, fresh: true, ornamental: false,
    habit: leaf({ lo: -2.2, hi: 0.4, speed: 0.18, reach: 0.65 }), anatomy: { frequency: 4.6 } },
  { key: "fourline_spined_loach", name: "줄종개", grade: "보통", price: 910, hours: 49.6, minTank: 1, size: 15, cm: 9, spot: "seomjin", weight: 3.1, fresh: true, ornamental: false,
    habit: sand(0.08, { rest: 0.72, hop: 0.85, lane: 0.6, speed: 0.046 }), anatomy: { frequency: 4.8, flex: 0.18 } },
  { key: "somjin_torrent_catfish", name: "섬진자가사리", grade: "보통", price: 1080, hours: 52.2, minTank: 1, size: 15, cm: 9, spot: "seomjin", weight: 2.8, fresh: true, ornamental: false,
    habit: den(0.09, { rest: 0.64 }), anatomy: { frequency: 3.8, flex: 0.13 } },
  { key: "japanese_dace", name: "황어", grade: "고급", price: 4460, hours: 94.5, minTank: 2, size: 23, cm: 35, spot: "seomjin", weight: 10, fresh: true, ornamental: false,
    habit: mid({ lo: -0.8, hi: 2.2, speed: 0.29, reach: 0.95, pace: 1.15 }), anatomy: { frequency: 4.2 } },
  { key: "korean_sand_gudgeon", name: "모래주사", grade: "희귀", price: 6430, hours: 107.3, minTank: 2, size: 15, cm: 9, spot: "seomjin", weight: 9, fresh: true, ornamental: false,
    habit: sand(0.09, { rest: 0.86, hop: 0.55, lane: 0.64, speed: 0.023 }), anatomy: { frequency: 4.6 } },
  // 봉화
  { key: "hankuk_spined_loach", name: "기름종개", grade: "흔함", price: 457, hours: 29.2, minTank: 1, size: 15, cm: 10, spot: "bonghwa", weight: 4, fresh: true, ornamental: false,
    habit: sand(0.07, { rest: 0.7, hop: 0.75, lane: 0.57, speed: 0.049 }), anatomy: { frequency: 4.8, flex: 0.18 } },
  { key: "southern_torrent_catfish", name: "자가사리", grade: "흔함", price: 444, hours: 28.9, minTank: 1, size: 15, cm: 9, spot: "bonghwa", weight: 3.5, fresh: true, ornamental: false,
    habit: den(0.1, { rest: 0.58, hop: 1 }), anatomy: { frequency: 3.8, flex: 0.13 } },
  { key: "korean_sculpin", name: "둑중개", grade: "고급", price: 2725, hours: 80.5, minTank: 2, size: 15, cm: 12, spot: "bonghwa", weight: 10, fresh: true, ornamental: false,
    habit: den(0.1, { rest: 0.76, hop: 0.7 }), anatomy: { frequency: 3.6 } },
  { key: "naktong_barbel_gudgeon", name: "흰수마자", grade: "희귀", price: 6100, hours: 103.5, minTank: 2, size: 14, cm: 7, spot: "bonghwa", weight: 9, fresh: true, ornamental: false,
    habit: sand(0.09, { rest: 0.88, hop: 0.5, lane: 0.63, speed: 0.019 }), anatomy: { frequency: 4.8 } },
  { key: "korean_stumpy_bullhead", name: "꼬치동자개", grade: "희귀", price: 6900, hours: 109.5, minTank: 2, size: 15, cm: 9, spot: "bonghwa", weight: 9, fresh: true, ornamental: false,
    habit: den(0.17, { rest: 0.6, hop: 0.8 }), anatomy: { frequency: 3.8, flex: 0.12 } },
  { key: "naktong_nose_loach", name: "얼룩새코미꾸리", grade: "영웅", price: 18500, hours: 182.5, minTank: 3, size: 16, cm: 15, spot: "bonghwa", weight: 7, fresh: true, ornamental: false,
    habit: sand(0.08, { rest: 0.6, hop: 0.9, lane: 0.72, bob: 0.05 }), anatomy: { frequency: 4.2, flex: 0.18 } },
  // 국립생태원
  { key: "tiger_barb", name: "수마트라", grade: "흔함", price: 335, hours: 24.7, minTank: 1, size: 14, cm: 6, spot: "jungle", weight: 1.7, fresh: true, ornamental: true,
    habit: mid({ lo: -1, hi: 1.6, speed: 0.3, dart: 0.34, pace: 1.4 }), anatomy: { frequency: 5.6 } },
  { key: "harlequin_rasbora", name: "라스보라", grade: "흔함", price: 308, hours: 24.2, minTank: 1, size: 13, cm: 4, spot: "jungle", weight: 1.6, fresh: true, ornamental: true,
    habit: mid({ lo: -0.4, hi: 2, speed: 0.24, reach: 0.66, dart: 0.14 }), anatomy: { frequency: 6 } },
  { key: "swordtail", name: "소드테일", grade: "흔함", price: 515, hours: 30.3, minTank: 1, size: 15, cm: 10, spot: "jungle", weight: 1.5, fresh: true, ornamental: true,
    habit: mid({ lo: 0.4, hi: 2.4, speed: 0.23, reach: 0.7 }), anatomy: { frequency: 5 }, food: "plankton" },
  { key: "clown_loach", name: "클라운로치", grade: "보통", price: 1760, hours: 63.5, minTank: 1, size: 18, cm: 20, spot: "jungle", weight: 1.3, fresh: true, ornamental: true,
    habit: sand(0.15, { rest: 0.4, hop: 1, lane: 0.76, bob: 0.2, speed: 0.099, school: true, pace: 1.05 }), anatomy: { frequency: 4.2, flex: 0.13 } },
  { key: "glass_catfish", name: "글라스캣피시", grade: "보통", price: 830, hours: 48.4, minTank: 1, size: 15, cm: 8, spot: "jungle", weight: 1.2, fresh: true, ornamental: true,
    habit: mid({ lo: -1, hi: 1, speed: 0.08, reach: 0.4, depth: 1, dart: 0, tilt: 0.05, pace: 1.5 }), anatomy: { frequency: 5.8, flex: 0.13 } },
  { key: "banded_archerfish", name: "물총고기", grade: "고급", price: 3050, hours: 84.8, minTank: 2, size: 18, cm: 20, spot: "jungle", weight: 0.7, fresh: true, ornamental: true,
    habit: top({ lo: 1.8, hi: 3.7, speed: 0.13, reach: 0.6, school: undefined, rest: 0.4, hop: 0.9, pace: 0.9 }), anatomy: { frequency: 4 } },
  { key: "elephantnose_fish", name: "코끼리코고기", grade: "고급", price: 3175, hours: 86.6, minTank: 2, size: 18, cm: 22, spot: "jungle", weight: 0.6, fresh: true, ornamental: true,
    habit: sand(0.20, { rest: 0.42, hop: 0.9, lane: 0.7, bob: 0.16, speed: 0.07 }), anatomy: { frequency: 3.6 } },
  { key: "clown_knifefish", name: "클라운나이프피시", grade: "희귀", price: 16580, hours: 174.3, minTank: 3, size: 27, cm: 70, spot: "jungle", weight: 9, fresh: true, ornamental: true,
    habit: hunt({ lo: -2.6, hi: 0.2, speed: 0.1, rest: 0.45, pace: 0.7, tilt: 0.08 }), anatomy: { frequency: 2.8, flex: 0.13 }, hunts: true },
  { key: "ornate_bichir", name: "폴립테루스", grade: "희귀", price: 15680, hours: 170.7, minTank: 2, size: 25, cm: 55, spot: "jungle", weight: 9, fresh: true, ornamental: true,
    habit: sand(0.09, { rest: 0.66, hop: 0.9, lane: 0.84, speed: 0.05, pace: 0.7, breathe: 88, breathOnly: true }), anatomy: { frequency: 2.8, flex: 0.18 }, hunts: true },
  { key: "alligator_gar", name: "앨리게이터가", grade: "영웅", price: 43750, hours: 283.5, minTank: 4, size: 35, cm: 200, spot: "jungle", weight: 7, fresh: true, ornamental: true,
    habit: hunt({ lo: 0.4, hi: 2.6, speed: 0.08, rest: 0.5, hop: 1.3, pace: 0.6, breathe: 74, breathOnly: true, tilt: 0.12 }), anatomy: { frequency: 2.2, flex: 0.08 }, hunts: true },
  // 화천천
  { key: "siberian_stone_loach", name: "대륙종개", grade: "흔함", price: 540, hours: 30.8, minTank: 1, size: 16, cm: 14, spot: "hwacheon", weight: 8.2, fresh: true, ornamental: false,
    habit: sand(0.07, { rest: 0.68, hop: 0.8, lane: 0.67, speed: 0.052 }), anatomy: { frequency: 4.4, flex: 0.17 } },
  { key: "korean_spined_loach", name: "참종개", grade: "보통", price: 1150, hours: 53.2, minTank: 1, size: 15, cm: 10, spot: "hwacheon", weight: 1.8, fresh: true, ornamental: false,
    habit: sand(0.11, { rest: 0.76, hop: 0.7, lane: 0.59, speed: 0.039 }), anatomy: { frequency: 4.8, flex: 0.18 } },
  { key: "tachanovsky_gudgeon", name: "새미", grade: "보통", price: 1310, hours: 56.3, minTank: 1, size: 15, cm: 10, spot: "hwacheon", weight: 1.6, fresh: true, ornamental: false,
    habit: mid({ lo: -2.8, hi: -0.2, speed: 0.24, dart: 0.24 }), anatomy: { frequency: 5.2 } },
  { key: "korean_torrent_catfish", name: "퉁가리", grade: "보통", price: 1170, hours: 53.6, minTank: 1, size: 15, cm: 10, spot: "hwacheon", weight: 1.4, fresh: true, ornamental: false,
    habit: den(0.08, { rest: 0.66, hop: 0.9 }), anatomy: { frequency: 3.8, flex: 0.13 } },
  { key: "korean_piscivorous_chub", name: "끄리", grade: "고급", price: 3650, hours: 92.2, minTank: 2, size: 22, cm: 30, spot: "hwacheon", weight: 10, fresh: true, ornamental: false,
    habit: hunt({ lo: 0.4, hi: 2.8, speed: 0.28, rest: 0.2, dart: 0.3, pace: 1.2 }), anatomy: { frequency: 4.4 }, hunts: true },
  // 통영
  { key: "japanese_horse_mackerel", name: "전갱이", grade: "보통", price: 2050, hours: 69, minTank: 1, size: 21, cm: 28, spot: "harbor", weight: 1.6, fresh: false, ornamental: false,
    habit: cruise({ lo: -0.8, hi: 1.8, speed: 0.31 }), anatomy: { frequency: 5.4, flex: 0.075 }, night: true },
  { key: "japanese_whiting", name: "청보리멸", grade: "보통", price: 1850, hours: 65, minTank: 1, size: 18, cm: 20, spot: "harbor", weight: 1.5, fresh: false, ornamental: false,
    habit: mid({ lo: -3.8, hi: -1.8, speed: 0.2, reach: 0.85, dart: 0.3 }), anatomy: { frequency: 4.8 } },
  { key: "temminck_surfperch", name: "망상어", grade: "보통", price: 1980, hours: 67.5, minTank: 1, size: 18, cm: 22, spot: "harbor", weight: 1.4, fresh: false, ornamental: false,
    habit: reef({ lo: -2.2, hi: 1, speed: 0.17, school: true }), anatomy: { frequency: 4 } },
  { key: "fat_greenling", name: "쥐노래미", grade: "고급", price: 4380, hours: 94.2, minTank: 2, size: 23, cm: 35, spot: "harbor", weight: 2.9, fresh: false, ornamental: false,
    habit: den(0.11, { rest: 0.58, hop: 1.1, speed: 0.09 }), anatomy: { frequency: 3.4 }, hunts: true },
  { key: "multicolor_rainbowfish", name: "용치놀래기", grade: "고급", price: 3250, hours: 87.8, minTank: 2, size: 18, cm: 22, spot: "harbor", weight: 2.7, fresh: false, ornamental: false,
    habit: reef({ lo: -3.2, hi: -0.4, speed: 0.2, rest: 0.2, dart: 0.3 }), anatomy: { frequency: 4.6 } },
  { key: "marbled_flounder", name: "문치가자미", grade: "고급", price: 3910, hours: 92.9, minTank: 2, size: 22, cm: 30, spot: "harbor", weight: 2.6, fresh: false, ornamental: false,
    habit: sand(0.05, { rest: 0.86, hop: 0.9, lane: 0.56, speed: 0.023 }), anatomy: { frequency: 3.4 } },
  { key: "spiny_red_gurnard", name: "성대", grade: "고급", price: 4650, hours: 95, minTank: 2, size: 23, cm: 35, spot: "harbor", weight: 2.5, fresh: false, ornamental: false,
    habit: sand(0.12, { rest: 0.55, hop: 0.8, lane: 0.88, speed: 0.06, pace: 0.7 }), anatomy: { frequency: 3.2 } },
  // 남한강
  { key: "jeon_stone_gudgeon", name: "됭경모치", grade: "흔함", price: 387, hours: 26.7, minTank: 1, size: 15, cm: 8, spot: "sanriver", weight: 4.7, fresh: true, ornamental: false,
    habit: sand(0.1, { rest: 0.7, hop: 0.65, lane: 0.61, speed: 0.049 }), anatomy: { frequency: 5 } },
  { key: "common_sharpbelly", name: "살치", grade: "흔함", price: 558, hours: 31.2, minTank: 1, size: 17, cm: 18, spot: "sanriver", weight: 4.1, fresh: true, ornamental: false,
    habit: top({ lo: 1, hi: 3.4, speed: 0.32, reach: 0.92 }), anatomy: { frequency: 5.4 }, food: "plankton" },
  { key: "longfin_stone_gudgeon", name: "배가사리", grade: "보통", price: 1390, hours: 57.8, minTank: 1, size: 15, cm: 11, spot: "sanriver", weight: 1.4, fresh: true, ornamental: false,
    habit: sand(0.15, { rest: 0.6, hop: 0.75, lane: 0.71, bob: 0.08 }), anatomy: { frequency: 4.4 }, food: "kelp" },
  { key: "white_nose_loach", name: "새코미꾸리", grade: "보통", price: 1610, hours: 61.5, minTank: 1, size: 16, cm: 15, spot: "sanriver", weight: 1.3, fresh: true, ornamental: false,
    habit: sand(0.07, { rest: 0.64, hop: 0.9, lane: 0.75, speed: 0.059 }), anatomy: { frequency: 4.4, flex: 0.18 } },
  { key: "eurasian_minnow", name: "연준모치", grade: "보통", price: 780, hours: 46, minTank: 1, size: 14, cm: 7, spot: "sanriver", weight: 1.2, fresh: true, ornamental: false,
    habit: mid({ lo: -1.2, hi: 1, speed: 0.3, reach: 0.75, dart: 0.26, pace: 1.4 }), anatomy: { frequency: 6 } },
  { key: "barbel_chub", name: "눈불개", grade: "고급", price: 4180, hours: 93.7, minTank: 2, size: 23, cm: 35, spot: "sanriver", weight: 10, fresh: true, ornamental: false,
    habit: mid({ lo: -1.8, hi: 1, speed: 0.2, reach: 0.9, dart: 0.08, pace: 0.95 }), anatomy: { frequency: 3.6 } },
  { key: "shortbarbel_gudgeon", name: "돌상어", grade: "희귀", price: 7630, hours: 112.8, minTank: 2, size: 15, cm: 10, spot: "sanriver", weight: 9, fresh: true, ornamental: false,
    habit: sand(0.1, { rest: 0.84, hop: 0.7, lane: 0.65, speed: 0.026 }), anatomy: { frequency: 4.2 } },
  { key: "bighead_eightbarbel_gudgeon", name: "꾸구리", grade: "희귀", price: 7130, hours: 110.5, minTank: 2, size: 15, cm: 10, spot: "sanriver", weight: 9, fresh: true, ornamental: false,
    habit: den(0.12, { rest: 0.78, hop: 0.6 }), anatomy: { frequency: 4 } },
  { key: "korean_spotted_barbel", name: "어름치", grade: "영웅", price: 22750, hours: 202.3, minTank: 3, size: 22, cm: 30, spot: "sanriver", weight: 7, fresh: true, ornamental: false,
    habit: sand(0.09, { rest: 0.36, hop: 1.1, lane: 0.92, speed: 0.08, bob: 0.18, pace: 0.85 }), anatomy: { frequency: 3.6 } },
  // 문섬
  { key: "pearl_spot_chromis", name: "자리돔", grade: "고급", price: 2850, hours: 82.5, minTank: 2, size: 16, cm: 14, spot: "reef", weight: 4.3, fresh: false, ornamental: false,
    habit: reef({ lo: -1.2, hi: 2.2, speed: 0.22, school: true, rest: 0.12 }), anatomy: { frequency: 4.8 }, food: "plankton" },
  { key: "half_lined_cardinalfish", name: "줄도화돔", grade: "고급", price: 2650, hours: 79, minTank: 2, size: 15, cm: 10, spot: "reef", weight: 3.7, fresh: false, ornamental: false,
    habit: reef({ lo: -2.8, hi: 0.2, speed: 0.09, reach: 0.4, school: true, home: true, dart: 0.08 }), anatomy: { frequency: 4.2 }, food: "plankton" },
  { key: "neon_damselfish", name: "파랑돔", grade: "고급", price: 2250, hours: 72.7, minTank: 2, size: 14, cm: 7, spot: "reef", weight: 3.2, fresh: false, ornamental: false,
    habit: reef({ lo: -3, hi: -0.6, speed: 0.22, reach: 0.3, depth: 0.8, home: true, dart: 0.34 }), anatomy: { frequency: 5.4 } },
  { key: "sea_goldie", name: "금강바리", grade: "희귀", price: 8130, hours: 115.3, minTank: 2, size: 15, cm: 12, spot: "reef", weight: 9, fresh: false, ornamental: false,
    habit: reef({ lo: -1.8, hi: 1.6, speed: 0.19, reach: 0.5, school: true, rest: 0.1 }), anatomy: { frequency: 4.6 }, food: "plankton" },
  { key: "stripey", name: "범돔", grade: "희귀", price: 8650, hours: 117, minTank: 2, size: 16, cm: 15, spot: "reef", weight: 9, fresh: false, ornamental: false,
    habit: reef({ lo: -2.4, hi: 0.8, speed: 0.16, school: true }), anatomy: { frequency: 4 }, food: "plankton" },
  { key: "largescale_blackfish", name: "벵에돔", grade: "희귀", price: 12400, hours: 152.3, minTank: 2, size: 23, cm: 40, spot: "reef", weight: 9, fresh: false, ornamental: false,
    habit: cruise({ lo: -1.8, hi: 1.4, speed: 0.2, pace: 0.95 }), anatomy: { frequency: 3.6 }, food: "kelp" },
  { key: "bluestriped_angelfish", name: "청줄돔", grade: "영웅", price: 19500, hours: 187.5, minTank: 3, size: 18, cm: 20, spot: "reef", weight: 7, fresh: false, ornamental: false,
    habit: reef({ lo: -3, hi: -0.2, speed: 0.13, reach: 0.45, home: true, rest: 0.35 }), anatomy: { frequency: 3.6 } },
  { key: "hong_kong_grouper", name: "붉바리", grade: "영웅", price: 32400, hours: 241.3, minTank: 3, size: 23, cm: 40, spot: "reef", weight: 7, fresh: false, ornamental: false,
    habit: hunt({ lo: -3.6, hi: -1.4, speed: 0.09, reach: 0.5, home: true, rest: 0.55, pace: 0.65 }), anatomy: { frequency: 3 }, hunts: true },
  // 울릉도
  { key: "goldeye_rockfish", name: "불볼락", grade: "고급", price: 3575, hours: 91.8, minTank: 2, size: 21, cm: 28, spot: "ocean", weight: 3.2, fresh: false, ornamental: false,
    habit: reef({ lo: -3.2, hi: -1, speed: 0.08, reach: 0.45, school: true, rest: 0.4, dart: 0.06 }), anatomy: { frequency: 3.4 }, food: "plankton", night: true },
  { key: "okhotsk_atka_mackerel", name: "임연수어", grade: "고급", price: 5150, hours: 97, minTank: 2, size: 23, cm: 40, spot: "ocean", weight: 2.9, fresh: false, ornamental: false,
    habit: mid({ lo: -3.4, hi: -0.8, speed: 0.21, reach: 0.95, dart: 0.1, pace: 1 }), anatomy: { frequency: 3.8 }, hunts: true },
  { key: "japanese_flyingfish", name: "날치", grade: "희귀", price: 10350, hours: 133.4, minTank: 2, size: 22, cm: 32, spot: "ocean", weight: 9, fresh: false, ornamental: false,
    habit: cruise({ lo: 1.8, hi: 3.7, speed: 0.36, dart: 0.22, pace: 1.4 }), anatomy: { frequency: 5.8 }, food: "plankton", jump: 0.75 },
  { key: "elkhorn_sculpin", name: "빨간횟대", grade: "희귀", price: 11000, hours: 140, minTank: 2, size: 23, cm: 35, spot: "ocean", weight: 9, fresh: false, ornamental: false,
    habit: den(0.14, { rest: 0.74, hop: 0.8 }), anatomy: { frequency: 3 }, hunts: true },
  { key: "yellowtail_amberjack", name: "부시리", grade: "희귀", price: 17700, hours: 178.8, minTank: 3, size: 29, cm: 100, spot: "ocean", weight: 9, fresh: false, ornamental: false,
    habit: cruise({ lo: -0.8, hi: 2.2, speed: 0.34, pace: 1.3, dart: 0.1 }), anatomy: { frequency: 4.6, flex: 0.065 }, hunts: true },
  { key: "asian_sheepshead_wrasse", name: "혹돔", grade: "영웅", price: 41750, hours: 276.1, minTank: 4, size: 29, cm: 90, spot: "ocean", weight: 7, fresh: false, ornamental: false,
    habit: reef({ lo: -3.2, hi: -0.6, speed: 0.1, reach: 0.6, home: true, rest: 0.4, dart: 0.06, pace: 0.7 }), anatomy: { frequency: 2.6 } },
  // 용궁사
  { key: "striped_bonito", name: "줄삼치", grade: "영웅", price: 37500, hours: 261.7, minTank: 3, size: 25, cm: 60, spot: "palace", weight: 4.5, fresh: false, ornamental: false,
    habit: cruise({ lo: 0.2, hi: 2.8, speed: 0.38, pace: 1.45 }), anatomy: { frequency: 6, flex: 0.055 }, hunts: true },
  { key: "john_dory", name: "달고기", grade: "영웅", price: 34200, hours: 247.3, minTank: 3, size: 23, cm: 40, spot: "palace", weight: 3.8, fresh: false, ornamental: false,
    habit: hunt({ lo: -2.4, hi: 0.4, speed: 0.08, reach: 0.6, rest: 0.5, pace: 0.65, tilt: 0.08 }), anatomy: { frequency: 2.8 }, hunts: true },
  { key: "live_sharksucker", name: "빨판상어", grade: "영웅", price: 39000, hours: 267, minTank: 4, size: 27, cm: 70, spot: "palace", weight: 3.3, fresh: false, ornamental: false,
    habit: cruise({ lo: -1.4, hi: 1.4, speed: 0.24, school: undefined, rest: 0.2, hop: 1.1 }), anatomy: { frequency: 3.8, flex: 0.12 } },
  { key: "opah", name: "붉평치", grade: "전설", price: 73000, hours: 376, minTank: 5, size: 30, cm: 120, spot: "palace", weight: 5, fresh: false, ornamental: false,
    habit: cruise({ lo: -1, hi: 1.8, speed: 0.18, school: undefined, pace: 0.8, tilt: 0.14 }), anatomy: { frequency: 2.6, flex: 0.05 } },
  { key: "striped_jewfish", name: "돗돔", grade: "신화", price: 110000, hours: 477, minTank: 5, size: 33, cm: 180, spot: "palace", weight: 2, fresh: false, ornamental: false,
    habit: hunt({ lo: -3.8, hi: -1.4, speed: 0.09, reach: 0.75, rest: 0.45, pace: 0.55, tilt: 0.1 }), anatomy: { frequency: 2.2, flex: 0.07 }, hunts: true },
  // 세종기지
  { key: "black_rockcod", name: "검은암치", grade: "희귀", price: 11650, hours: 146.7, minTank: 2, size: 23, cm: 40, spot: "sejong", weight: 9, fresh: false, ornamental: false,
    habit: sand(0.15, { rest: 0.72, hop: 0.8, lane: 0.78, speed: 0.046 }), anatomy: { frequency: 2.8 }, hunts: true },
  { key: "emerald_rockcod", name: "에메랄드암치", grade: "희귀", price: 9630, hours: 126.3, minTank: 2, size: 19, cm: 25, spot: "sejong", weight: 9, fresh: false, ornamental: false,
    habit: sand(0.16, { rest: 0.8, hop: 0.7, lane: 0.66, speed: 0.032 }), anatomy: { frequency: 3 } },
  { key: "marbled_rockcod", name: "대리석암치", grade: "희귀", price: 13900, hours: 161.3, minTank: 2, size: 24, cm: 50, spot: "sejong", weight: 9, fresh: false, ornamental: false,
    habit: sand(0.11, { rest: 0.5, hop: 1, lane: 0.94, speed: 0.07, bob: 0.12 }), anatomy: { frequency: 2.8 }, hunts: true },
  { key: "antarctic_dragonfish", name: "남극용고기", grade: "영웅", price: 29250, hours: 226.3, minTank: 3, size: 23, cm: 40, spot: "sejong", weight: 7, fresh: false, ornamental: false,
    habit: sand(0.08, { rest: 0.78, hop: 1.1, lane: 0.82, speed: 0.036 }), anatomy: { frequency: 2.8, flex: 0.13 }, hunts: true },
  // 거진항
  { key: "smooth_lumpsucker", name: "뚝지", grade: "영웅", price: 25500, hours: 211.3, minTank: 3, size: 22, cm: 30, spot: "starsea", weight: 4.5, fresh: false, ornamental: false,
    habit: den(0.22, { rest: 0.85, hop: 0.5, speed: 0.05 }), anatomy: { frequency: 2.6, flex: 0.07 } },
  { key: "shaggy_sea_raven", name: "삼세기", grade: "영웅", price: 23750, hours: 205.3, minTank: 3, size: 22, cm: 30, spot: "starsea", weight: 3.8, fresh: false, ornamental: false,
    habit: den(0.16, { rest: 0.88, hop: 0.6, speed: 0.05 }), anatomy: { frequency: 2.6, flex: 0.08 }, hunts: true },
  { key: "okhotsk_snailfish", name: "미거지", grade: "영웅", price: 35500, hours: 252.4, minTank: 3, size: 25, cm: 60, spot: "starsea", weight: 3.4, fresh: false, ornamental: false,
    habit: abyss(0.15, { rest: 0.5, lane: 0.8, bob: 0.1 }), anatomy: { frequency: 2.4, flex: 0.14 } },
  { key: "broadbanded_thornyhead", name: "홍살치", grade: "전설", price: 54500, hours: 319.6, minTank: 4, size: 22, cm: 30, spot: "starsea", weight: 5, fresh: false, ornamental: false,
    habit: abyss(0.15, { rest: 0.75, lane: 0.62, bob: 0.04, speed: 0.041 }), anatomy: { frequency: 2.8 }, hunts: true },
  { key: "roughscale_sole", name: "줄가자미", grade: "전설", price: 67250, hours: 358.5, minTank: 5, size: 24, cm: 45, spot: "starsea", weight: 5, fresh: false, ornamental: false,
    habit: sand(0.05, { rest: 0.88, hop: 0.8, lane: 0.52, speed: 0.019, pace: 0.8 }), anatomy: { frequency: 2.8 } },
  // 울릉분지
  { key: "longsnout_prickleback", name: "가시베도라치", grade: "영웅", price: 26580, hours: 215, minTank: 3, size: 23, cm: 35, spot: "abyss", weight: 4.3, fresh: false, ornamental: false,
    habit: abyss(0.06, { rest: 0.56, lane: 0.7 }), anatomy: { frequency: 2.8, flex: 0.18 } },
  { key: "salmon_snailfish", name: "분홍꼼치", grade: "영웅", price: 27750, hours: 219, minTank: 3, size: 23, cm: 35, spot: "abyss", weight: 3.8, fresh: false, ornamental: false,
    habit: abyss(0.14, { rest: 0.4, lane: 0.88, bob: 0.14 }), anatomy: { frequency: 2.6, flex: 0.14 } },
  { key: "common_fangtooth", name: "송곳니고기", grade: "전설", price: 47250, hours: 297, minTank: 4, size: 16, cm: 15, spot: "abyss", weight: 5, fresh: false, ornamental: false,
    habit: abyss(0.33, { rest: 0.35, lane: 0.76, bob: 0.18 }), anatomy: { frequency: 2.8 }, hunts: true },
  { key: "tripod_fish", name: "삼발이고기", grade: "전설", price: 58500, hours: 331.8, minTank: 4, size: 23, cm: 35, spot: "abyss", weight: 5, fresh: false, ornamental: false,
    habit: abyss(0.31, { rest: 0.9, hop: 0.5, lane: 0.56, bob: 0, speed: 0.016 }), anatomy: { frequency: 2, flex: 0.06 } },
  // 갈라파고스
  { key: "razor_surgeonfish", name: "면도날양쥐돔", grade: "희귀", price: 13150, hours: 156.8, minTank: 2, size: 23, cm: 40, spot: "galapagos", weight: 1.2, fresh: false, ornamental: false,
    habit: reef({ lo: -1.4, hi: 2, speed: 0.24, school: true, reach: 0.9, rest: 0.12 }), anatomy: { frequency: 4 }, food: "kelp" },
  { key: "barberfish", name: "바버피시", grade: "희귀", price: 9250, hours: 122.5, minTank: 2, size: 17, cm: 18, spot: "galapagos", weight: 1.2, fresh: false, ornamental: false,
    habit: reef({ lo: -1.8, hi: 1.4, speed: 0.2, school: true }), anatomy: { frequency: 4.2 } },
  { key: "blue_and_gold_snapper", name: "청황줄퉁돔", grade: "영웅", price: 20750, hours: 193.8, minTank: 3, size: 19, cm: 25, spot: "galapagos", weight: 1.3, fresh: false, ornamental: false,
    habit: reef({ lo: -1.6, hi: 1.8, speed: 0.21, school: true, rest: 0.18 }), anatomy: { frequency: 4 } },
  { key: "hieroglyphic_hawkfish", name: "상형문자호크피시", grade: "영웅", price: 31000, hours: 235, minTank: 3, size: 23, cm: 40, spot: "galapagos", weight: 1.3, fresh: false, ornamental: false,
    habit: den(0.15, { rest: 0.8, hop: 0.9 }), anatomy: { frequency: 3.2 }, hunts: true },
  { key: "guineafowl_puffer", name: "뿔닭복", grade: "영웅", price: 21750, hours: 198.8, minTank: 3, size: 22, cm: 30, spot: "galapagos", weight: 1.2, fresh: false, ornamental: false,
    habit: reef({ lo: -2.6, hi: -0.2, speed: 0.08, reach: 0.5, rest: 0.3, dart: 0, pace: 1.2, tilt: 0.1 }), anatomy: { frequency: 4, flex: 0.06 } },
  { key: "harlequin_wrasse", name: "할리퀸놀래기", grade: "전설", price: 62500, hours: 345, minTank: 5, size: 24, cm: 45, spot: "galapagos", weight: 0.5, fresh: false, ornamental: false,
    habit: reef({ lo: -2.8, hi: 0.6, speed: 0.19, reach: 0.8, rest: 0.22 }), anatomy: { frequency: 3.6 } },
  { key: "sailfin_grouper", name: "돛지느러미바리", grade: "신화", price: 85000, hours: 412, minTank: 5, size: 29, cm: 90, spot: "galapagos", weight: 2, fresh: false, ornamental: false,
    habit: hunt({ lo: -3.2, hi: -0.6, speed: 0.12, reach: 0.8, rest: 0.42, pace: 0.7 }), anatomy: { frequency: 2.6, flex: 0.075 }, hunts: true },
];
export const SPOT_FAMILY_KEYS: readonly string[] = SPOT_FAMILIES.map((f) => f.key);
const pick = (on: (f: SpotFamily) => unknown): readonly string[] => SPOT_FAMILIES.filter(on).map((f) => f.key);
const middle = (h: FishHabit) => (h.lo + h.hi) / 2;
/** 사는 수심 — 습성에서 정한다(fishingdepth.test 와 같은 갈래) */
export const SPOT_BOTTOM = pick((f) => f.habit.hug !== undefined || middle(f.habit) <= -2.2);
export const SPOT_SURFACE = pick((f) => f.habit.hug === undefined && middle(f.habit) >= 1);
/** 큰 물고기 몸에 붙어 사는 종 — 숙주에게 안 먹힌다(predation) · 수조에서 붙어 다닌다(aqua3d/rider) */
export const SPOT_RIDERS: ReadonlySet<string> = new Set(["live_sharksucker"]);
export const SPOT_HUNTERS = pick((f) => f.hunts);
export const SPOT_NIGHT = pick((f) => f.night);
export const SPOT_PLANKTON = pick((f) => f.food === "plankton");
export const SPOT_KELP = pick((f) => f.food === "kelp");
export const SPOT_JUMPY: Readonly<Record<string, number>> = Object.fromEntries(SPOT_FAMILIES.filter((f) => f.jump).map((f) => [f.key, f.jump!]));
export const SPOT_ANATOMY: Readonly<Record<string, Partial<Anatomy>>> = Object.fromEntries(SPOT_FAMILIES.map((f) => [f.key, f.anatomy]));

/** 낚시터 pool 에 새 계열을 끼운다 — 흔한 것(isBase)은 원래 흔한 마지막 계열 바로 뒤, 귀한 것은 끝(귀한 계열의 자리는 확률과 무관 — fishing.ts BASE_SPOTS 주석) */
export function withSpotFamilies(spot: string, pool: readonly (readonly [string, number])[], isBase: (family: string) => boolean): [string, number][] {
  const mine = SPOT_FAMILIES.filter((f) => f.spot === spot).map((f) => [f.key, f.weight] as [string, number]);
  const old = pool.map(([k, w]) => [k, w] as [string, number]);
  let at = 0;
  old.forEach(([k], i) => { if (isBase(k)) at = i + 1; });
  return [...old.slice(0, at), ...mine.filter(([k]) => isBase(k)), ...old.slice(at), ...mine.filter(([k]) => !isBase(k))];
}

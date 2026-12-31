/** 폴스만 — 새 낚시터(2026-12-31) [사용자: "제일 완벽한 낚시터 하나를 만들어보자 개체도 겹치지 않는 새로운 개체로 채워두고 두족류 포유류 해변동물 등등 가장 멋진 놈들만 사는곳으로"]
 *  표만 있다(값 import 없음 — aquarium · fishing · fishingworld · voyage · aqua3d 의 표가 펼쳐 넣는다, 순환 없이). 스위치가 false 면 낚시터 · 섬 · 도감 어디에도 안 들어간다(IMUGI_ON 과 같은 방식).
 *  14종 모두 남아프리카 폴스만에 실제로 사는(또는 해마다 들르는) 종이고 다른 낚시터엔 없다. 값 · 시간은 같은 등급 계열 사이의 빈틈에 끼웠다(값은 표의 순서일 뿐이다). */
import type { FishHabit } from "./aqua3d/habits.ts";
import type { Anatomy } from "./aqua3d/anatomy.ts";

export const CAPE_ON = true as boolean;
export const CAPE_KEY = "falsebay";

export type CapeTimed = { species: string; time?: "day" | "dusk" | "night"; wx?: "clear" | "rain" | "snow"; always?: true; rare?: number };
export type CapeFamily = {
  key: string; name: string; grade: "희귀" | "영웅" | "전설" | "신화" | "태초";
  /** 계열 표 값(aquarium.ts 의 AquaFamily) */
  price: number; hours: number; minTank: number; size: number;
  /** 다 큰 몸길이(cm) — 삼천발이는 팔을 편 지름, 바닷가재는 더듬이를 뺀 길이 */
  cm: number;
  /** 낚시터 풀 무게(0 이면 때 손님으로만 온다) */
  weight: number;
  timed?: Omit<CapeTimed, "species">;
  habit: FishHabit;
  anatomy: Partial<Anatomy>;
  /** 작은 물고기를 저절로 사냥한다(predation) */
  hunts?: true;
  /** 밤 물고기(집어등) */
  night?: true;
};

const FAMILIES: readonly CapeFamily[] = [
  // 텃세를 부리며 바위 하나를 지킨다
  { key: "red_roman", name: "레드로만", grade: "희귀", price: 17550, hours: 178.2, minTank: 3, size: 20, cm: 38, weight: 4.4,
    habit: { lo: -3.6, hi: -0.2, speed: 0.15, reach: 0.7, depth: 1.5, rest: 0.4, hop: 0.7, dart: 0.25, pace: 1, tilt: 0.24, home: true }, anatomy: { frequency: 3.1, flex: 0.1 } },
  // 바닥 틈에서 쉬다가 뱀처럼 천천히 옮겨 간다
  { key: "puffadder_shyshark", name: "퍼프애더 샤이샤크", grade: "희귀", price: 17850, hours: 179.4, minTank: 3, size: 21, cm: 58, weight: 4,
    habit: { lo: -5, hi: -3.5, speed: 0.07, reach: 0.75, depth: 1.5, hug: 0.1, tilt: 0, rest: 0.62, hop: 0.7, pace: 0.8, idle: 0.2, lane: 0.6 }, anatomy: { frequency: 2.2, flex: 0.17 } },
  { key: "pyjama_shark", name: "파자마상어", grade: "희귀", price: 17025, hours: 176.1, minTank: 3, size: 27, cm: 100, weight: 3.2, night: true,
    habit: { lo: -5, hi: -3.4, speed: 0.09, reach: 0.85, depth: 1.7, hug: 0.12, tilt: 0, rest: 0.5, hop: 0.9, pace: 0.8, idle: 0.2, lane: 0.82 }, anatomy: { frequency: 2, flex: 0.15 } },
  { key: "cape_rock_lobster", name: "케이프 바위바닷가재", grade: "희귀", price: 17325, hours: 177.3, minTank: 3, size: 25, cm: 42, weight: 3, night: true,
    habit: { lo: -5, hi: -3.5, speed: 0.05, reach: 0.65, depth: 1.3, hug: 0.07, tilt: 0, rest: 0.6, hop: 0.65, dart: 0.35, pace: 1.1, idle: 0.45, lane: 0.72 }, anatomy: { frequency: 2.9, flex: 0.09 } },
  { key: "patchwork_cuttlefish", name: "조각보갑오징어", grade: "영웅", price: 36250, hours: 256.4, minTank: 4, size: 21, cm: 28, weight: 2.8,
    habit: { lo: -3.8, hi: 0, speed: 0.13, reach: 0.7, depth: 1.5, rest: 0.5, hop: 0.9, pace: 0.9, tilt: 0.08, idle: 0.5, ceph: "hover" }, anatomy: { frequency: 2.2, flex: 0.06 } },
  { key: "basket_star", name: "삼천발이", grade: "영웅", price: 38500, hours: 265.5, minTank: 4, size: 25, cm: 80, weight: 2.4, night: true,
    habit: { lo: -5, hi: -3.5, speed: 0.008, reach: 0.8, depth: 1.4, hug: 0.1, tilt: 0, pace: 0.3, lane: 0.9 }, anatomy: { frequency: 0.8, flex: 0.03 } },
  { key: "african_penguin", name: "아프리카펭귄", grade: "영웅", price: 43000, hours: 280.5, minTank: 4, size: 24, cm: 65, weight: 2.2,
    habit: { lo: -1.6, hi: 2.4, speed: 0.34, reach: 1, depth: 2, breathe: 55, breathOnly: true, pace: 1.05, tilt: 0.45, haul: true, raft: "prone", walk: true, burst: 9, dart: 0.32 }, anatomy: { frequency: 2.7, flex: 0.08 } },
  { key: "sevengill_shark", name: "칠성상어", grade: "영웅", price: 44500, hours: 286.5, minTank: 5, size: 37, cm: 230, weight: 1.6, hunts: true,
    habit: { lo: -3.8, hi: 0.2, speed: 0.19, reach: 1, depth: 1.9, pace: 0.7, tilt: 0.18 }, anatomy: { frequency: 1.7, flex: 0.1 } },
  { key: "clawless_otter", name: "아프리카 민발톱수달", grade: "전설", price: 49500, hours: 305, minTank: 5, size: 31, cm: 130, weight: 0, timed: { time: "dusk" }, hunts: true,
    habit: { lo: -3.4, hi: -0.4, speed: 0.22, reach: 0.9, depth: 1.8, haul: true, raft: "prone", walk: true, fours: true, landStand: 0.5, breathe: 42, breathOnly: true, dart: 0.08, pace: 1, tilt: 0.42, school: true, pod: true }, anatomy: { frequency: 1.9, flex: 0.11 } },
  { key: "common_dolphin", name: "참돌고래", grade: "전설", price: 53500, hours: 316.5, minTank: 5, size: 34, cm: 230, weight: 0, timed: { time: "day" },
    habit: { lo: -1.2, hi: 2.6, speed: 0.42, reach: 1, depth: 2, breathe: 38, breathOnly: true, dart: 0.3, pace: 1.15, tilt: 0.35, level: 0.5, burst: 9, school: true, pod: true }, anatomy: { frequency: 1.7, flex: 0.09 } },
  { key: "thresher_shark", name: "흰배환도상어", grade: "전설", price: 57500, hours: 328, minTank: 5, size: 45, cm: 480, weight: 0, timed: { always: true }, hunts: true,
    habit: { lo: -2, hi: 2, speed: 0.27, reach: 1, depth: 1.9, pace: 0.75, tilt: 0.2 }, anatomy: { frequency: 1.5, flex: 0.1 } },
  { key: "elephant_seal", name: "남방코끼리물범", grade: "신화", price: 77000, hours: 388, minTank: 5, size: 45, cm: 500, weight: 0, timed: { wx: "rain" }, hunts: true,
    habit: { lo: -3.4, hi: 0.2, speed: 0.12, reach: 0.95, depth: 1.8, haul: true, raft: "prone", walk: true, fours: true, landStand: 0.8, breathe: 90, pace: 0.55, tilt: 0.3, school: true, pod: true }, anatomy: { frequency: 1.1, flex: 0.1 } },
  { key: "argonaut", name: "조개낙지", grade: "신화", price: 89000, hours: 424, minTank: 5, size: 21, cm: 28, weight: 0, timed: { time: "night", rare: 0.5 },
    habit: { lo: -0.6, hi: 2.4, speed: 0.08, reach: 0.75, depth: 1.5, rest: 0.4, bob: 0.14, pace: 0.7, tilt: 0.1 }, anatomy: { frequency: 1.6, flex: 0.06 } },
  { key: "southern_right_whale", name: "남방긴수염고래", grade: "태초", price: 105000, hours: 463.5, minTank: 6, size: 49, cm: 1500, weight: 0, timed: { wx: "clear", rare: 0.4 },
    habit: { lo: -1, hi: 1.8, speed: 0.13, reach: 1, depth: 1.9, breathe: 70, breathOnly: true, pace: 0.45, tilt: 0.16, level: 0.32, school: true, pod: true }, anatomy: { frequency: 0.75, flex: 0.08 } },
];
export const CAPE_FAMILIES: readonly CapeFamily[] = CAPE_ON ? FAMILIES : [];
/** 그림 · 모델은 스위치와 상관없이 준비된 목록이다(prepared.ts) */
export const CAPE_KEYS: readonly string[] = FAMILIES.map((f) => f.key);
export const CAPE_POOL: readonly (readonly [string, number])[] = CAPE_FAMILIES.filter((f) => f.weight > 0).map((f) => [f.key, f.weight] as const);
export const CAPE_TIMED: readonly CapeTimed[] = CAPE_FAMILIES.filter((f) => f.timed).map((f) => ({ species: f.key, ...f.timed! }));
export const CAPE_HUNTERS: readonly string[] = FAMILIES.filter((f) => f.hunts).map((f) => f.key);
export const CAPE_NIGHT: readonly string[] = FAMILIES.filter((f) => f.night).map((f) => f.key);
export const CAPE_BOTTOM: readonly string[] = FAMILIES.filter((f) => f.habit.hug !== undefined).map((f) => f.key);
export const CAPE_ANATOMY: Readonly<Record<string, Partial<Anatomy>>> = Object.fromEntries(FAMILIES.map((f) => [f.key, f.anatomy]));

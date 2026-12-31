/* 바다 여행(2026-12-16) [사용자: "낚시게임 대 개편 … GTA 같이 오픈 월드 … 배를 타고 특정 장소로 이동 … 배에 따라 능력치 및 속도 … 저렙은 똇목 … 최고렙은 크루즈 … 멈춘다음 낚시"]
 * 순수 규칙 — 지도 · 배 · 항해 · 저장. 화면은 components/VoyageGame, 3D 는 lib/voyage3d.
 * · 물고기 뽑기 · 챔질 · 힘겨루기 · 보관은 lib/fishing 을 그대로 부른다(여기서 다시 만들지 않는다).
 * · 배 능력치는 이동에만 걸린다 — 물고기 값 · 행운은 그대로라 경제 모형이 바뀌지 않는다.
 * · 배가 낚시터를 막지 않는다 — 레벨로 열린 곳은 뗏목으로도 간다(오래 걸릴 뿐).
 * · 저장은 섬 맨 위 칸 fishPlus.voyage 한 칸(fishplus.ts 머리말). DB 변경 없음. */
import type { IslandState } from "./island.ts";
import { SPOTS, fishingOf, type GearResult } from "./fishing.ts";
import { CAPE_KEY, CAPE_ON } from "./capefamilies.ts";
import { capeHeight } from "./capeland.ts";
import { fishPlusOf, withFishPlus } from "./fishplus.ts";
import { dockOf, withDock } from "./seadock.ts";
import { BARE, WEAR_IDS, fitting, outfitFrom, ownedOnly, wearId, type Deeds, type Outfit } from "./voyagewear.ts";
import { laterDay } from "./fishingworld.ts";
import { gameHourOf } from "./fishingworld.ts";

/* ── 지도 ─────────────────────────────────────────── */

/** 좌표는 m 와 비슷한 단위. +x 동 · +z 남. 출발 항구가 원점 */
export const WORLD_R = 2150;
export type Biome = "home" | "river" | "willow" | "wetland" | "lake" | "valley" | "hall" | "gorge" | "harbor" | "reef" | "cliff" | "temple" | "ice" | "squid" | "abyss" | "basalt" | "cape";
/** r 섬 반지름 · face 낚시 자리가 놓인 쪽(라디안, 0 = +x) · tall 봉우리 높이 · seed 모양 */
export type Place = { key: string; name: string; x: number; z: number; r: number; face: number; tall: number; biome: Biome; seed: number; line: string };
export const HOME_KEY = "home";
const P = (key: string, x: number, z: number, r: number, face: number, tall: number, biome: Biome, seed: number, line: string): Place => ({ key, name: key === HOME_KEY ? "우리 항구" : SPOTS.find((s) => s.key === key)?.name ?? key, x, z, r, face, tall, biome, seed, line });
export const PLACES: readonly Place[] = [
  P(HOME_KEY, 0, 0, 78, 0.35, 17, "home", 3, "배를 고르고 바꾸는 곳"),
  P("brook", 205, -125, 52, 2.35, 8, "river", 11, "버들이 늘어진 얕은 물길"),
  P("dumulmeori", -235, -190, 64, 0.65, 11, "willow", 12, "큰 느티나무와 돛배"),
  P("pond", -330, 130, 70, 0.1, 5, "wetland", 13, "갈대밭 사이 잔잔한 늪"),
  P("soyang", 95, -440, 76, 1.75, 30, "lake", 14, "안개 낀 산 그림자"),
  P("seomjin", 430, 70, 62, 3.0, 14, "river", 15, "모래톱과 대숲"),
  P("bonghwa", -190, -650, 72, 1.3, 38, "valley", 16, "바위 사이로 떨어지는 물"),
  P("jungle", -640, -170, 70, 0.2, 12, "hall", 17, "유리 온실 섬"),
  P("hwacheon", 490, -560, 70, 2.3, 34, "gorge", 18, "눈 덮인 골짜기"),
  P("harbor", 330, 440, 88, -2.2, 20, "harbor", 19, "알록달록한 항구와 빨간 등대"),
  P("sanriver", -640, 390, 74, -0.55, 42, "gorge", 20, "깎아지른 석벽"),
  P("reef", -90, 780, 66, -1.45, 36, "reef", 21, "청록 여울과 주상절리"),
  P("ocean", 1010, -260, 96, 2.9, 78, "cliff", 22, "바다에서 솟은 절벽"),
  P("palace", 970, 580, 80, -2.6, 26, "temple", 23, "바위 위의 절"),
  P("sejong", -260, 1640, 140, -1.4, 46, "ice", 24, "빙벽과 떠다니는 얼음"),
  P("starsea", 760, -1150, 84, 2.2, 22, "squid", 25, "오징어배 불빛"),
  P("abyss", 1560, -720, 46, 2.7, 26, "abyss", 26, "빛나는 검은 바다"),
  P("galapagos", -1640, 330, 130, -0.2, 52, "basalt", 27, "검은 돌기둥과 초록 언덕"),
  ...(CAPE_ON ? [P(CAPE_KEY, 1400, 1130, 160, -2.46, 65, "cape", 28, "탁자산과 펭귄 바위 해변")] : []),
];
export const placeOf = (key: string) => PLACES.find((p) => p.key === key);
/** 낚시 자리 — 섬의 face 쪽 물 위. 이 안에서 멈추면 닻을 내릴 수 있다 */
export const ZONE_R = 46;
export const zoneOf = (p: Place) => ({ x: p.x + Math.cos(p.face) * (p.r + 40), z: p.z + Math.sin(p.face) * (p.r + 40), r: ZONE_R });
/** 처음 배가 놓이는 자리 — 우리 항구 앞, 바다를 보고 */
export const startPose = (key = HOME_KEY) => { const p = placeOf(key) ?? PLACES[0], z = zoneOf(p); return { x: z.x, z: z.z, heading: p.face }; };
/** 지금 있는 낚시 자리(없으면 null) */
export function placeAt(x: number, z: number): Place | null {
  for (const p of PLACES) { const c = zoneOf(p); if (Math.hypot(x - c.x, z - c.z) <= c.r) return p; }
  return null;
}

/* ── 땅 높이 ──────────────────────────────────────── */

export const hash = (x: number, y: number, s: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed), c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x: number, y: number, seed: number, oct = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f, seed + i * 17); a *= 0.5; f *= 2.03; } return s / (1 - 0.5 ** oct); };
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const DEEP = -26;
const NOISE = { fbm, noise2 };
/** 섬 한 곳의 높이(물 높이 0). 섬 밖은 바닷속 비탈로 이어진다 */
export function placeHeight(p: Place, x: number, z: number): number {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  if (d > p.r * 2.1 + 30) return DEEP;
  if (p.biome === "cape") return capeHeight(p.face, dx, dz, DEEP, NOISE, p.seed);
  const ang = Math.atan2(dz, dx), n = fbm(dx / (p.r * 0.55) + 7, dz / (p.r * 0.55) + 7, p.seed);
  let da = Math.abs(ang - p.face); if (da > Math.PI) da = 2 * Math.PI - da;
  // 낚시 자리 쪽은 안으로 패인 만 — 배에서 섬을 마주 본다
  const bay = 1 - 0.34 * Math.exp(-((da / 0.62) ** 2));
  const rim = p.r * bay * (0.78 + 0.44 * n);
  const t = d / rim; // 1 = 물가
  const cliff = p.biome === "cliff" || p.biome === "reef" || p.biome === "gorge" || p.biome === "basalt" || p.biome === "ice" || p.biome === "abyss" || p.biome === "temple";
  if (t >= 1) { // 바닷속 — 여울이 넓은 곳과 바로 깊어지는 곳
    const shelf = cliff && p.biome !== "reef" ? 0.22 : 0.5, s = sm(0, shelf, t - 1);
    return lerp(-0.9, DEEP, s ** 1.35) - 0.15;
  }
  const inn = 1 - t;
  if (p.biome === "wetland") return 0.5 + inn * 2 + (n - 0.5) * 2.6 - (noise2(dx / 9, dz / 9, 5) > 0.62 ? 1.5 : 0);
  const body = cliff ? sm(0, p.biome === "ice" ? 0.1 : 0.24, inn) : sm(0.04, 0.85, inn);
  const ridge = fbm(dx / (p.r * 0.36) - 3, dz / (p.r * 0.36) + 11, p.seed + 5);
  let h = p.tall * body * (cliff ? 0.42 + 0.85 * ridge * sm(0.02, 0.7, inn) : 0.28 + 1.05 * ridge * inn);
  if (p.biome === "basalt") { const q = 3.2; h = lerp(h, Math.round(h / q) * q, 0.75); }
  if (p.biome === "ice") h = p.tall * (0.5 * sm(0, 0.06, inn) + 0.5 * sm(0.1, 0.9, inn) * (0.4 + ridge));
  // 항구 · 절은 사람이 다듬은 평평한 턱
  if (p.biome === "home" || p.biome === "harbor" || p.biome === "squid") h = lerp(2.2, h + 1.2, sm(0.28, 0.62, inn));
  if (p.biome === "hall") h = lerp(h, 3.4, sm(0.3, 0.5, inn));
  if (p.biome === "river" || p.biome === "willow") h = Math.max(h, 0.35 + inn * 3);
  return Math.max(h, 0.25 + inn * 2.2);
}
/** 땅 높이 — 모든 섬 중 가장 높은 것 */
/** 한 칸(96m)에 닿는 섬만 추린 목록 — 바다 한가운데를 물을 때마다 섬 열여덟을 다 재던 것이 프레임마다 7~9천 번이었다(2026-12-30 측정). 값은 다 잰 것과 같다(voyagelite.test) */
const CELL = 96, NEAR = new Map<number, readonly Place[]>();
const nearPlaces = (x: number, z: number) => { const i = Math.floor(x / CELL), k = Math.floor(z / CELL), key = (i + 5000) * 10000 + k + 5000; let l = NEAR.get(key); if (!l) { const cx = (i + 0.5) * CELL, cz = (k + 0.5) * CELL; l = PLACES.filter((p) => Math.hypot(p.x - cx, p.z - cz) <= p.r * 2.1 + 30 + CELL * 0.71); if (NEAR.size > 4000) NEAR.clear(); NEAR.set(key, l); } return l; };
export function groundAt(x: number, z: number): number { let h = DEEP; for (const p of nearPlaces(x, z)) { const v = placeHeight(p, x, z); if (v > h) h = v; } return h; }

/* ── 배 ───────────────────────────────────────────── */

/** 능력치 — speed 최고 속도(m/s) · accel 가속 · turn 도는 빠르기(rad/s) · grip 미끄러짐을 잡는 힘 · hull 거친 물 · 부딪힘에 버티기(0~1) · hp 대포에 버티는 체력(2026-12-23 "비싼 배일수록 체력도 더 많아지는 구조" — 값 순서대로 오른다, 시험이 잠근다) ·
 *  boost 전력 질주 배율 · tank 전력 질주 시간(초) · radar 레이더에 보이는 거리 · sail 바람 덕(0~1) · len 배 길이 */
/** 크리스마스 배 — 배 가게 카드에 표시를 단다 */
export const NOEL_BOATS: ReadonlySet<string> = new Set(["snowman", "giftboat", "ginger", "sleigh", "treeship", "market"]);
export type Boat = { key: string; name: string; level: number; price: number; speed: number; accel: number; turn: number; grip: number; hull: number; hp: number; boost: number; tank: number; radar: number; sail: number; len: number; line: string };
export const BOATS: readonly Boat[] = [
  { key: "raft", name: "통나무 뗏목", level: 1, price: 0, speed: 9, accel: 3.2, turn: 1.05, grip: 1.1, hull: 0.12, hp: 100, boost: 1.45, tank: 3, radar: 90, sail: 0.35, len: 4.6, line: "노를 저어 나가는 첫 배" },
  { key: "duck", name: "오리배", level: 2, price: 300, speed: 10.5, accel: 3.8, turn: 1.25, grip: 1.3, hull: 0.17, hp: 108, boost: 1.5, tank: 3.2, radar: 105, sail: 0, len: 4.4, line: "발로 저어 가는 흰 오리. 바다에서도 씩씩해요" },
  { key: "rowboat", name: "나룻배", level: 4, price: 800, speed: 12, accel: 4.2, turn: 1.2, grip: 1.5, hull: 0.22, hp: 120, boost: 1.45, tank: 3.4, radar: 120, sail: 0.2, len: 5.6, line: "가볍고 잘 도는 나무배" },
  { key: "snowman", name: "눈사람 배", level: 6, price: 1700, speed: 13.6, accel: 4.4, turn: 1.18, grip: 1.55, hull: 0.3, hp: 134, boost: 1.45, tank: 3.6, radar: 140, sail: 0, len: 5.2, line: "앞자리의 눈사람이 길을 봐 줘요" },
  { key: "tongtong", name: "통통배", level: 8, price: 3000, speed: 15.5, accel: 4.8, turn: 1.05, grip: 1.7, hull: 0.38, hp: 145, boost: 1.4, tank: 4, radar: 160, sail: 0, len: 7.6, line: "통통통, 작은 엔진이 달렸어요" },
  { key: "giftboat", name: "선물 상자 배", level: 10, price: 4200, speed: 16.5, accel: 5.4, turn: 1.12, grip: 1.7, hull: 0.42, hp: 150, boost: 1.45, tank: 4.2, radar: 175, sail: 0, len: 6.4, line: "리본으로 꽁꽁 묶은 빨간 배달선" },
  { key: "rib", name: "구조 고무보트", level: 11, price: 5500, speed: 17.5, accel: 7.5, turn: 1.2, grip: 1.5, hull: 0.46, hp: 158, boost: 1.5, tank: 4.3, radar: 190, sail: 0, len: 6.2, line: "부딪혀도 통통. 작고 잽싼 주황 배" },
  { key: "fisher", name: "연안 낚싯배", level: 14, price: 9000, speed: 19, accel: 5.6, turn: 0.95, grip: 1.8, hull: 0.55, hp: 170, boost: 1.4, tank: 4.6, radar: 230, sail: 0, len: 10.5, line: "레이더가 멀리까지 보이는 진짜 낚싯배" /* 2026-12-21 — '어군탐지기'는 없는 기능이었다(지도에 물고기 떼가 안 나온다) */ },
  { key: "ginger", name: "과자집 배", level: 17, price: 14000, speed: 20.5, accel: 5.6, turn: 1, grip: 1.9, hull: 0.58, hp: 180, boost: 1.45, tank: 5, radar: 240, sail: 0, len: 9.2, line: "생강 쿠키로 구워 설탕 옷을 입혔어요" },
  { key: "yacht", name: "바람 요트", level: 20, price: 20000, speed: 22, accel: 5, turn: 0.9, grip: 2, hull: 0.6, hp: 190, boost: 1.4, tank: 5.5, radar: 250, sail: 1, len: 12.5, line: "순풍을 타면 가장 멀리 미끄러져요" },
  { key: "catamaran", name: "쌍동 요트", level: 23, price: 28000, speed: 25, accel: 6, turn: 0.82, grip: 2.2, hull: 0.68, hp: 199, boost: 1.4, tank: 6, radar: 255, sail: 1, len: 13.5, line: "두 몸으로 파도를 가르는 넓은 요트" },
  { key: "sleigh", name: "산타 썰매배", level: 25, price: 33000, speed: 28, accel: 8.4, turn: 1.12, grip: 1.7, hull: 0.69, hp: 209, boost: 1.5, tank: 5.5, radar: 258, sail: 0, len: 10, line: "순록 두 마리가 끄는 금빛 날의 썰매" },
  { key: "speed", name: "쾌속정", level: 27, price: 38000, speed: 31, accel: 11, turn: 1.25, grip: 1.25, hull: 0.5, hp: 215, boost: 1.5, tank: 5, radar: 260, sail: 0, len: 9.5, line: "파도를 박차고 날아올라요" },
  { key: "galleon", name: "세 돛 범선", level: 31, price: 50000, speed: 28, accel: 5.4, turn: 0.66, grip: 2.2, hull: 0.72, hp: 236, boost: 1.4, tank: 7, radar: 330, sail: 1, len: 24, line: "포문 열둘과 붉은 돛. 바다의 낭만이에요" },
  { key: "treeship", name: "트리 돛배", level: 33, price: 56000, speed: 28.5, accel: 5.8, turn: 0.78, grip: 2.2, hull: 0.73, hp: 246, boost: 1.4, tank: 7, radar: 340, sail: 1, len: 15.4, line: "돛대가 통째로 크리스마스 트리예요. 밤에 제일 예뻐요" },
  { key: "explorer", name: "심해 탐사선", level: 34, price: 62000, speed: 29, accel: 6.4, turn: 0.72, grip: 2.2, hull: 0.9, hp: 255, boost: 1.35, tank: 7, radar: 460, sail: 0, len: 19, line: "폭풍에도 끄떡없고 레이더가 가장 멀리 봐요" },
  { key: "turtle", name: "거북선", level: 38, price: 88000, speed: 33, accel: 6.6, turn: 0.68, grip: 2.3, hull: 0.95, hp: 280, boost: 1.4, tank: 8, radar: 480, sail: 0.3, len: 22, line: "쇠 등딱지와 용머리. 어떤 파도에도 물러서지 않아요" },
  { key: "market", name: "크리스마스 마켓 유람선", level: 40, price: 104000, speed: 35, accel: 6.7, turn: 0.64, grip: 2.3, hull: 0.97, hp: 290, boost: 1.4, tank: 8.5, radar: 500, sail: 0, len: 26, line: "가게 넷과 회전목마를 싣고 다니는 바다 위의 축제" },
  { key: "cruise", name: "크루즈", level: 42, price: 120000, speed: 37, accel: 6.8, turn: 0.6, grip: 2.4, hull: 1, hp: 300, boost: 1.35, tank: 9, radar: 520, sail: 0, len: 34, line: "바다 위의 호텔. 어디든 금방이에요" },
];
export const boatOf = (key: string | null | undefined): Boat => BOATS.find((b) => b.key === key) ?? BOATS[0];
/** 화면의 능력치 막대(0~1) */
export const boatBars = (b: Boat): readonly (readonly [string, number])[] => [["속도", b.speed / 37], ["가속", b.accel / 11], ["선회", b.turn / 1.25], ["파도", b.hull], ["체력", b.hp / 300], ["질주", b.tank * b.boost / 12.2], ["레이더", b.radar / 520]];

/* ── 바다 상태 ────────────────────────────────────── */

/** 바다 시계(2026-12-18 [사용자: "내화면과 상대방화면이 아에 똑같았으면 좋겠어"]) — 물결 · 거품 · 구름 · 오가는 배 · 고래가 장면을 연 때가 아니라
 *  서버 시각(gameNow)으로 정해져 모든 폰이 같은 바다를 본다. 셰이더(float32)가 큰 수를 못 다뤄 2시간(섬 하루)마다 0 으로 접는다 —
 *  물결은 2시간에 정수 바퀴를 돌게 빠르기를 맞춰 접히는 순간에도 이어진다(거품 무늬만 2시간에 한 번 살짝 바뀐다) */
export const SEA_LOOP_S = 7200;
export const seaClock = (now: number): number => { const P = SEA_LOOP_S * 1000; return (((now % P) + P) % P) / 1000; };
/** 물결 — [방향 x, 방향 z, 길이, 높이, 빠르기]. 3D 셰이더와 배의 뜸이 같은 표를 쓴다. 빠르기는 SEA_LOOP_S 에 정수 바퀴가 되게 다듬는다(차이 0.1% 안) */
export const WAVES: readonly (readonly [number, number, number, number, number])[] = ([
  [0.86, 0.51, 74, 0.62, 8.6], [-0.37, 0.93, 47, 0.36, 7.1], [0.98, -0.2, 29, 0.2, 5.6], [0.25, -0.97, 17, 0.1, 4.3], [-0.8, -0.6, 10.5, 0.055, 3.4],
] as const).map(([x, z, l, a, s]) => [x, z, l, a, Math.round(s * SEA_LOOP_S / l) * l / SEA_LOOP_S] as const);
/** 날씨 몫(맑음 1 · 눈 1.2 · 비 1.5) · 자리 몫(먼 바다일수록 높다) — 셰이더도 같은 식을 쓴다 */
export const swellK = (wx: "rain" | "snow" | "clear" | null) => (wx === "rain" ? 1.5 : wx === "snow" ? 1.2 : 1);
export const swellBase = (x: number, z: number) => 0.5 + 1.05 * sm(250, 1500, Math.hypot(x, z));
/** 먼 바다일수록 · 날이 궂을수록 높다. 물가에선 잔다 */
export const swellAt = (x: number, z: number, wx: "rain" | "snow" | "clear" | null) => swellBase(x, z) * swellK(wx);
export const shoreCalm = (ground: number) => sm(0.2, -9, ground) * 0.85 + 0.15;

/* ── 큰 파도 ─────────────────────────────────────────
 * 먼바다를 달리다 보면 가끔 큰 파도가 밀려온다. 뱃머리로 받으면 타 넘고(배가 뜬다), 옆구리 · 꽁무니로 받으면 작은 배는 뒤집혀 가라앉고 출발점에서 다시 나온다.
 * 튼튼한 배일수록 비스듬히 받아도 버티고, 탐사선 · 크루즈(hull 0.9 이상)는 어느 쪽으로 받아도 끄떡없다 — 배를 바꾸는 까닭 하나 */
export const SURGE = {
  /** 처음 파도까지 · 그다음 파도까지(초, 항해 중에만 센다) */
  first: [50, 85] as const, gap: [75, 140] as const,
  /** 나타나는 거리(m) · 밀려오는 빠르기(m/s) · 파도 너비(m) · 높이(m) */
  dist: 100, speed: 11, width: 150, height: 4.4,
  /** 파도는 이보다 깊은 물에서만 — 물가 · 낚시터에선 오지 않는다 */
  deep: -9,
} as const;
/** 뱃머리와 파도가 오는 쪽 사이가 이 각보다 작으면 타 넘는다 — 뗏목 약 44°, 낚싯배 약 76° */
export const surgeSafeAngle = (b: Boat) => (35 + b.hull * 75) * Math.PI / 180;
/** 파도에 닿은 순간 — heading 뱃머리 방향, from 파도가 오는 쪽(파도가 나아가는 방향의 반대) */
export function surgeVerdict(b: Boat, heading: number, from: number): "shrug" | "ride" | "sink" {
  if (b.hull >= 0.9) return "shrug";
  let d = heading - from; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d) <= surgeSafeAngle(b) ? "ride" : "sink";
}
/** 다음 파도까지(초) — r 은 0~1 난수 */
export const surgeWait = (firstTime: boolean, r: number) => { const [a, b] = firstTime ? SURGE.first : SURGE.gap; return a + (b - a) * r; };
export function waveAt(x: number, z: number, t: number, amp: number): { y: number; nx: number; nz: number } {
  let y = 0, nx = 0, nz = 0;
  for (const [dx, dz, len, a, sp] of WAVES) { const k = 2 * Math.PI / len, ph = k * (dx * x + dz * z - sp * t); y += a * Math.sin(ph); const c = a * k * Math.cos(ph); nx -= c * dx; nz -= c * dz; }
  return { y: y * amp, nx: nx * amp, nz: nz * amp };
}
/** 바람 — 방향은 섬 시간으로 천천히 돈다. power 0.4 ~ 1 */
export function windAt(now: number): { angle: number; power: number } { const h = gameHourOf(now), d = Math.floor((now + 9 * 3_600_000) / 7_200_000); return { angle: hash(d, 3, 9) * Math.PI * 2 + Math.sin(h / 24 * Math.PI * 2) * 0.9, power: 0.4 + 0.6 * noise2(h / 5, d % 97, 4) }; }

/* ── 항해 ─────────────────────────────────────────── */

export type Helm = { steer: number; gas: number; boost: boolean };
export type Sail = { x: number; z: number; y: number; vx: number; vz: number; vy: number; heading: number; yaw: number; fuel: number; air: number; boosting: boolean; combo: number; comboLeft: number; dist: number; crash: number; landed: number; bump: number;
  /** 크게 튼 시간(초) · 그걸 풀어 튀어 나가는 남은 시간 · 이번 칸에 튀어 나갔나 · 물살을 탄 정도(0~1) */
  drift: number; kick: number; kicked: boolean; flow: number };
export const startSail = (at: { x: number; z: number; heading: number }, boat: Boat): Sail => ({ x: at.x, z: at.z, y: 0, vx: 0, vz: 0, vy: 0, heading: at.heading, yaw: 0, fuel: boat.tank, air: 0, boosting: false, combo: 0, comboLeft: 0, dist: 0, crash: 0, landed: 0, bump: 0, drift: 0, kick: 0, kicked: false, flow: 0 });
export const speedOf = (s: Pick<Sail, "vx" | "vz">) => Math.hypot(s.vx, s.vz);
/** 고리를 이어 지날수록 빨라진다(12개까지) */
export const COMBO_MAX = 12, COMBO_S = 9;
export const comboBoost = (n: number) => 1 + Math.min(COMBO_MAX, n) * 0.025;
export const GRAVITY = 12;
export type Sea = { t: number; amp: number; wind: { angle: number; power: number }; ground: (x: number, z: number) => number; flow?: (x: number, z: number) => { x: number; z: number } | null };
/** 크게 튼 채 이만큼(초) 버티면 손을 풀 때 튀어 나간다 */
export const DRIFT_MIN = 0.7, DRIFT_MAX = 1.7;
/** 한 칸 몰기 — 순수. crash · landed 는 이번 칸에 부딪힌 세기 · 내려앉은 세기(없으면 0) */
export function stepSail(s: Sail, helm: Helm, boat: Boat, sea: Sea, dt: number): Sail {
  const n: Sail = { ...s, crash: 0, landed: 0, kicked: false, kick: Math.max(0, s.kick - dt), bump: Math.max(0, s.bump - dt) };
  const fx = Math.cos(s.heading), fz = Math.sin(s.heading);
  let fwd = s.vx * fx + s.vz * fz, side = -s.vx * fz + s.vz * fx;
  const flying = s.air > 0;
  n.boosting = helm.boost && s.fuel > 0.02 && helm.gas > 0 && !flying;
  n.fuel = n.boosting ? Math.max(0, s.fuel - dt) : Math.min(boat.tank, s.fuel + dt * boat.tank / 16);
  // 크게 틀며 버티기 → 풀면 튀어 나간다
  const hard = !flying && Math.abs(helm.steer) > 0.72 && fwd > boat.speed * 0.5;
  if (hard) n.drift = Math.min(DRIFT_MAX, s.drift + dt);
  else if (Math.abs(helm.steer) < 0.4 || fwd < boat.speed * 0.4) { if (s.drift >= DRIFT_MIN && fwd > boat.speed * 0.4) { n.kick = 0.45 + s.drift * 0.55; n.kicked = true; n.fuel = Math.min(boat.tank, n.fuel + boat.tank * 0.08 * s.drift); } n.drift = 0; }
  // 물살 — 같은 쪽이면 밀어 준다
  const cur = flying ? null : sea.flow?.(s.x, s.z) ?? null, along = cur ? cur.x * fx + cur.z * fz : 0;
  n.flow = Math.max(0, along); if (n.flow > 0.3) n.fuel = Math.min(boat.tank, n.fuel + dt * boat.tank * 0.07 * n.flow);
  // 거친 물 — 약한 배는 높은 물결에서 느려진다
  const rough = 1 - Math.max(0, sea.amp - 0.6) * 0.3 * (1 - boat.hull);
  const tail = Math.cos(sea.wind.angle - s.heading) * sea.wind.power * boat.sail * 0.22;
  const top = boat.speed * Math.max(0.55, rough) * (1 + tail) * comboBoost(s.combo) * (n.boosting ? boat.boost : 1) * (n.kick > 0 ? 1.32 : 1) * (1 + (along > 0 ? (n.boosting ? 0.1 : 0.42) : 0.15) * along); // 부스트 중엔 물살이 조금만 보탠다 — 다 곱하면 못 돈다
  const want = helm.gas >= 0 ? helm.gas * top : helm.gas * boat.speed * 0.35;
  if (!flying) {
    const rate = want > fwd ? boat.accel * (n.boosting ? 1.8 : 1) * (n.kick > 0 ? 3 : 1) * (1 + n.flow) : helm.gas < 0 && fwd > 0 ? boat.accel * 1.5 : boat.accel * 0.55;
    fwd += Math.sign(want - fwd) * Math.min(Math.abs(want - fwd), rate * dt);
    side *= Math.exp(-boat.grip * (hard ? 0.6 : 1) * dt);
  }
  // 멈춰 있으면 안 돈다 — 물살이 있어야 키가 먹는다(노 젓는 배는 제자리에서도 조금)
  const bite = Math.min(1, Math.abs(fwd) / (boat.speed * 0.35)) * 0.85 + 0.15, turnable = s.bump > 0 ? Math.max(bite, 0.75) : bite; // 물가에 닿은 동안은 느려도 뱃머리가 돈다(안 그러면 긴 배가 갇힌다)
  const yawWant = helm.steer * boat.turn * turnable * (fwd < -0.4 ? -1 : 1) * (flying ? 0.35 : 1) * (hard ? 1.12 : 1);
  n.yaw = s.yaw + (yawWant - s.yaw) * (1 - Math.exp(-dt * 4.2));
  n.heading = s.heading + n.yaw * dt;
  // 물살에 올라타면 뱃머리가 물살 쪽으로 슬며시 돌아간다 — 키를 세게 틀면 안 끼어든다
  if (cur && along > 0.25 && Math.abs(helm.steer) < 0.6) { const off = Math.atan2(cur.z * fx - cur.x * fz, along); n.heading += Math.max(-1, Math.min(1, off * 2)) * 0.34 * (1 - Math.abs(helm.steer) / 0.6) * dt; }
  if (n.heading > Math.PI) n.heading -= 2 * Math.PI; else if (n.heading < -Math.PI) n.heading += 2 * Math.PI;
  // 속도는 예전 앞쪽 기준 그대로 두고 뱃머리만 돈다 — 그만큼 옆으로 미끄러진다(드리프트)
  n.vx = fwd * fx - side * fz; n.vz = fwd * fz + side * fx;
  let x = s.x + (n.vx + (cur ? cur.x * 1.6 : 0)) * dt, z = s.z + (n.vz + (cur ? cur.z * 1.6 : 0)) * dt;
  const draft = -0.55 - boat.len * 0.012, reach = boat.len * 0.42;
  const hx = Math.cos(n.heading), hz = Math.sin(n.heading);
  for (const o of [reach, 0, -reach]) {
    const px = x + hx * o, pz = z + hz * o, g = sea.ground(px, pz);
    if (g <= draft) continue;
    const e = 1.5, gx = sea.ground(px + e, pz) - sea.ground(px - e, pz), gz = sea.ground(px, pz + e) - sea.ground(px, pz - e), gl = Math.hypot(gx, gz) || 1, nx = -gx / gl, nz = -gz / gl;
    const into = -(n.vx * nx + n.vz * nz);
    x += nx * Math.min(1.2, 0.25 + into * dt); z += nz * Math.min(1.2, 0.25 + into * dt);
    if (into > 0) { const back = 1.25 + 0.2 * boat.hull; n.vx += nx * into * back; n.vz += nz * into * back; const keep = 0.55 + 0.4 * boat.hull; n.vx *= keep; n.vz *= keep; if (into > 2 && s.bump <= 0) { n.crash = into; n.bump = 0.6; n.combo = 0; } }
    n.bump = Math.max(n.bump, 0.35);
    // 코를 박은 채 엔진만 돌지 않게 — 앞이 닿았으면 뱃머리가 물가를 따라 바다 쪽으로 돌아간다
    // 정면으로 박으면 좌우가 자꾸 뒤집혀 그 자리에 선다 — 한번 돌기 시작한 쪽으로 계속 돈다
    if (o === reach && helm.gas > 0) { const turn = hx * nz - hz * nx, dir = s.bump > 0 && Math.abs(s.yaw) > 0.25 ? Math.sign(s.yaw) : turn < 0 ? -1 : 1; if (hx * nx + hz * nz < 0.2) { n.yaw = dir * Math.max(0.6, Math.abs(n.yaw)); n.heading = s.heading + n.yaw * 1.6 * dt; } }
  }
  const out = Math.hypot(x, z);
  if (out > WORLD_R) { x *= WORLD_R / out; z *= WORLD_R / out; n.vx *= 0.9; n.vz *= 0.9; }
  n.dist = s.dist + Math.hypot(x - s.x, z - s.z);
  n.x = x; n.z = z;
  // 뜸 — 물마루를 빠르게 넘으면 떠오른다. 큰 배는 무거워 잘 안 뜬다
  const w = waveAt(x, z, sea.t, sea.amp).y, light = Math.max(0, 1 - boat.len / 26);
  if (flying) {
    n.vy = s.vy - GRAVITY * dt; n.y = s.y + n.vy * dt; n.air = s.air + dt;
    if (n.y <= w) { n.landed = Math.max(0.3, -n.vy); n.y = w; n.air = 0; n.vy = 0; if (s.air > 0.45) n.fuel = Math.min(boat.tank, n.fuel + boat.tank * Math.min(0.5, s.air * 0.35)); }
  } else {
    const rise = (w - s.y) / Math.max(dt, 1e-3), v = speedOf(n);
    n.vy = s.vy + (rise - s.vy) * Math.min(1, dt * 12);
    n.y = w;
    if (n.vy > 1.5 && rise < n.vy - 1.1 && v > 13 && light > 0.2) { n.air = dt; n.vy = Math.min(6.5, n.vy * (1.25 + (n.boosting ? 0.75 : 0.25)) * light + 0.8); n.y = w + 0.02; }
  }
  if (n.combo > 0) { n.comboLeft = s.comboLeft - dt; if (n.comboLeft <= 0) { n.combo = 0; n.comboLeft = 0; } }
  return n;
}
/** 고리를 지났다 — 이어짐 +1, 질주 연료 조금 */
export const passRing = (s: Sail, boat: Boat): Sail => ({ ...s, combo: s.combo + 1, comboLeft: COMBO_S, fuel: Math.min(boat.tank, s.fuel + boat.tank * 0.22) });
/** 목적지까지 물길 고리 — 굽이치며 놓고, 땅 위에는 안 놓는다. 같은 seed 면 같은 길 */
export type Ring = { x: number; z: number; a: number };
type XZ = { x: number; z: number };
type Ground = (x: number, z: number) => number;
const SHALLOW = -4;
/** 두 점 사이에서 처음 · 마지막으로 얕은 곳(0~1). 다 깊으면 null */
function shoalOn(a: XZ, b: XZ, ground: Ground): { from: number; to: number } | null {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5)); let from = -1, to = -1;
  for (let i = 0; i <= n; i++) { const t = i / n; if (ground(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) > SHALLOW) { if (from < 0) from = t; to = t; } else if (from >= 0) break; }
  return from < 0 ? null : { from, to };
}
/** 섬을 돌아가는 길 — 얕은 곳을 만나면 가까운 쪽으로 비켜난 점을 끼우고 양쪽을 다시 본다 */
export function seaRoute(from: XZ, to: XZ, ground: Ground, deep = 0): XZ[] {
  const hit = deep < 8 ? shoalOn(from, to, ground) : null; if (!hit) return [from, to];
  const t = Math.max(0.04, Math.min(0.96, (hit.from + hit.to) / 2)), x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t, d = Math.hypot(to.x - from.x, to.z - from.z) || 1, nx = -(to.z - from.z) / d, nz = (to.x - from.x) / d;
  for (let k = 1; k <= 60; k++) for (const s of [1, -1]) { const px = x + nx * k * 8 * s, pz = z + nz * k * 8 * s; if (ground(px, pz) > -8 || ground(px + nx * s * 16, pz + nz * s * 16) > -8) continue; const m = { x: px + nx * s * 10, z: pz + nz * s * 10 }; return [...seaRoute(from, m, ground, deep + 1), ...seaRoute(m, to, ground, deep + 1).slice(1)]; }
  return [from, to];
}
/** ship 을 주면 그 배에 맞춘다 — 긴 배는 물가에서 더 떨어지고, 크게 도는 배는 고리 사이를 벌린다.
 * straight 는 자동 이동의 길(seapilot.pilotWay) — 주면 굽이 없이 그 길 위에 곧게 놓는다(2026-12-31, 예전엔 자동으로 가도 굽이를 다 돌았다) */
export function ringsTo(from: XZ, to: XZ, seed: number, floor: Ground, ship?: Pick<Boat, "len" | "speed" | "turn" | "grip">, straight?: readonly XZ[]): Ring[] {
  if (Math.hypot(to.x - from.x, to.z - from.z) < 90) return [];
  const room = ship ? Math.max(0, ship.len * 0.55 - 5) + Math.max(0, ship.speed - 20) * 1.1 : 0, step = Math.max(46, ship ? ship.speed * (1 / ship.turn + 0.6 / ship.grip) * 1.5 * (1 + Math.max(0, ship.speed - 24) * 0.07) : 0);
  const ground: Ground = room < 1 ? floor : (x, z) => Math.max(floor(x, z), floor(x + room, z), floor(x - room, z), floor(x, z + room), floor(x, z - room));
  const way = straight ?? seaRoute(from, to, ground), run = [0]; for (let i = 1; i < way.length; i++) run.push(run[i - 1] + Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z));
  const all = run[run.length - 1], short = all < 60 + step * 2, n = short ? 2 : Math.min(60, Math.floor((all - 60) / step)), gap = (all - 70) / Math.max(1, n), bend = straight ? 0 : (hash(seed, 1, 2) - 0.5) * Math.min(90, all * 0.22), sway = straight ? 0 : 1, pts: XZ[] = [];
  let leg = 0, last: XZ = from;
  for (let i = 0; i < n; i++) {
    const at = short ? all * (0.3 + i * 0.26) : 46 + i * gap; while (leg < run.length - 2 && run[leg + 1] < at) leg++;
    const a = way[leg], b = way[leg + 1], L = run[leg + 1] - run[leg] || 1, u = (at - run[leg]) / L, env = Math.sin(Math.PI * Math.min(1, at / all)), w = bend * env + sway * Math.sin(i * 0.9 + seed % 7) * (ship ? Math.min(13, 260 / ship.speed) : 13) * Math.min(1, env * 2), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
    // 굽이가 얕은 곳을 지나면 굽이를 줄인다 — 다음 길목까지도 트여 있어야 한다
    for (const k of [1, 0.5, 0.2, 0]) { const p = { x: a.x + (b.x - a.x) * u + nx * w * k, z: a.z + (b.z - a.z) * u + nz * w * k }; if (k && (ground(p.x, p.z) > -5 || shoalOn(last, p, ground) || shoalOn(p, b, ground))) continue; if (ground(p.x, p.z) <= -5) { if (leg && shoalOn(last, p, ground)) pts.push(a); pts.push(p); last = p; } break; }
  }
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return { x: p.x, z: p.z, a: Math.atan2(b.z - a.z, b.x - a.x) || Math.atan2(to.z - from.z, to.x - from.x) }; });
}

/** 고리를 통과로 쳐 주는 거리 — 크고 빠른 배일수록 고리도 크다 */
export const ringReach = (b: Pick<Boat, "len" | "speed">) => 5.2 + b.len * 0.22 + Math.max(0, b.speed - 16) * 0.16 + Math.max(0, b.speed - 24) * 0.45;
/** 옆으로 비껴 지나친 고리 — 다음 고리로 넘긴다. 남겨 두면 뒤에 있는 고리를 쫓아 제자리를 돌게 된다 */
export function ringMissed(rings: readonly Ring[], i: number, at: XZ): boolean {
  const r = rings[i], next = rings[i + 1]; if (!r) return false;
  const past = (at.x - r.x) * Math.cos(r.a) + (at.z - r.z) * Math.sin(r.a); if (past < 8) return false;
  return Math.hypot(at.x - r.x, at.z - r.z) < 90 || (!!next && Math.hypot(at.x - next.x, at.z - next.z) < Math.hypot(r.x - next.x, r.z - next.z));
}

/* ── 물살 · 오가는 배 ───────────────────────────────── */

export type Lane = { pts: { x: number; z: number }[]; x: number; z: number; r: number };
export const LANE_N = 26, LANE_W = 8.5;
let lanes: Lane[] | null = null;
/** 물살 — 바다에 늘 같은 자리로 흐르는 띠. 올라타면 빨라진다 */
export function lanesOf(): readonly Lane[] {
  if (lanes) return lanes; const out: Lane[] = [];
  for (let k = 0; out.length < 30 && k < 900; k++) {
    const r = 150 + 1650 * hash(k, 1, 41) ** 1.25, a = hash(k, 2, 41) * Math.PI * 2, bend = (hash(k, 4, 41) - 0.5) * 0.09, L = LANE_N; let h = hash(k, 3, 41) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, ok = true; const pts: { x: number; z: number }[] = [];
    for (let i = 0; i < L && ok; i++) { pts.push({ x, z }); ok = groundAt(x, z) < -9 && Math.hypot(x, z) < WORLD_R - 60; const step = 7 + hash(k, 5, 41) * 4; h += bend; x += Math.cos(h) * step; z += Math.sin(h) * step; }
    if (!ok) continue; const m = pts[L >> 1], rad = Math.max(...pts.map((p) => Math.hypot(p.x - m.x, p.z - m.z))) + LANE_W; if (out.some((o) => Math.hypot(o.x - m.x, o.z - m.z) < o.r + rad - 40)) continue; out.push({ pts, x: m.x, z: m.z, r: rad });
  }
  return (lanes = out);
}
/** 놓인 물길을 따라 흐르는 물살 — 고리 셋을 잇는 띠를 몇 칸 건너 하나씩. 가만히 가도 길에서 물살을 만난다 */
export function courseLanes(rings: readonly Ring[], ground: Ground): Lane[] {
  const out: Lane[] = []; for (let i = 1; i + 3 < rings.length; i += 6) {
    const p = [rings[i - 1], rings[i], rings[i + 1], rings[i + 2], rings[i + 3], rings[Math.min(rings.length - 1, i + 4)]], pts: XZ[] = [];
    for (let k = 0; k < LANE_N; k++) { const u = k / (LANE_N - 1) * 2.999, j = Math.floor(u), t = u - j, [a, b, c, d] = [p[j], p[j + 1], p[j + 2], p[j + 3]], w = [-t * (1 - t) ** 2 / 2, (3 * t ** 3 - 5 * t * t + 2) / 2, (-3 * t ** 3 + 4 * t * t + t) / 2, (t ** 3 - t * t) / 2]; pts.push({ x: a.x * w[0] + b.x * w[1] + c.x * w[2] + d.x * w[3], z: a.z * w[0] + b.z * w[1] + c.z * w[2] + d.z * w[3] }); }
    if (pts.some((q) => ground(q.x, q.z) > -4 || ground(q.x + 12, q.z) > -2 || ground(q.x - 12, q.z) > -2 || ground(q.x, q.z + 12) > -2 || ground(q.x, q.z - 12) > -2)) continue; const m = pts[LANE_N >> 1]; out.push({ pts, x: m.x, z: m.z, r: Math.max(...pts.map((q) => Math.hypot(q.x - m.x, q.z - m.z))) + LANE_W });
  }
  return out;
}
/** 그 자리의 물살(방향 × 세기 0~1). 띠 밖이면 null. extra 는 물길을 따라 놓인 물살 */
export function flowAt(x: number, z: number, extra: readonly Lane[] = []): { x: number; z: number } | null {
  for (const l of extra.length ? [...extra, ...lanesOf()] : lanesOf()) {
    if (Math.hypot(x - l.x, z - l.z) > l.r) continue; let best = LANE_W, out: { x: number; z: number } | null = null;
    for (let i = 0; i < l.pts.length - 1; i++) { const a = l.pts[i], b = l.pts[i + 1], ux = b.x - a.x, uz = b.z - a.z, d2 = ux * ux + uz * uz, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / d2)), d = Math.hypot(x - a.x - ux * t, z - a.z - uz * t); if (d < best) { best = d; const len = Math.sqrt(d2), k = 1 - (d / LANE_W) ** 2; out = { x: ux / len * k, z: uz / len * k }; } }
    if (out) return out;
  }
  return null;
}
/** 오가는 배 — 섬 사이를 길쭉한 고리로 돈다. 시각만으로 자리가 정해져 둘이 같은 배를 본다 */
export type Ferry = { id: number; boat: string; x: number; z: number; heading: number; /** m/s */ speed: number };
const ROUTES: readonly (readonly [string, string, string])[] = [["tongtong", "home", "seomjin"], ["rowboat", "home", "dumulmeori"], ["fisher", "harbor", "reef"], ["yacht", "soyang", "hwacheon"], ["fisher", "bonghwa", "jungle"], ["tongtong", "pond", "sanriver"], ["cruise", "ocean", "palace"], ["explorer", "starsea", "abyss"], ["yacht", "reef", "sejong"], ["explorer", "sanriver", "galapagos"], ...(CAPE_ON ? [["cruise", "palace", CAPE_KEY] as const] : [])];
type Loop = { id: number; boat: string; pts: { x: number; z: number }[]; len: number[]; all: number; speed: number };
let loops: Loop[] | null = null;
export function loopsOf(): readonly Loop[] {
  if (loops) return loops; const out: Loop[] = [];
  ROUTES.forEach(([boat, ka, kb], id) => {
    const a = placeOf(ka)!, b = placeOf(kb)!, d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, r0 = a.r + 70, r1 = b.r + 70, L = (d - r0 - r1) / 2; if (L < 30) return; const cx = a.x + ux * (r0 + L), cz = a.z + uz * (r0 + L);
    for (const [w, off] of [[46, 0], [34, 60], [34, -60], [26, 120], [26, -120], [22, 190], [22, -190]]) {
      const pts = Array.from({ length: 72 }, (_, i) => { const t = i / 72 * Math.PI * 2; return { x: cx + ux * Math.cos(t) * L - uz * (Math.sin(t) * w + off), z: cz + uz * Math.cos(t) * L + ux * (Math.sin(t) * w + off) }; });
      if (pts.some((p) => groundAt(p.x, p.z) > -8)) continue; const len = [0]; for (let i = 0; i < 72; i++) { const p = pts[i], q = pts[(i + 1) % 72]; len.push(len[i] + Math.hypot(q.x - p.x, q.z - p.z)); } out.push({ id, boat, pts, len, all: len[72], speed: boatOf(boat).speed * 0.42 }); return;
    }
  });
  return (loops = out);
}
/** 고래(2026-12-18) — 예전엔 폰마다 내 뱃머리 앞에 아무 때나 띄워 상대 화면엔 없었다. 이제 바다 300m 칸마다 30초 칸에 한 번 올까 말까를
 *  서버 시각으로 정해(모두 같은 고래) 깊은 물을 15초 동안 지나간다. 가까운 칸 아홉만 본다 */
export const WHALE_GRID = 300, WHALE_SLOT_S = 30, WHALE_LIFE_S = 15, WHALE_ODDS = 0.8;
export type Whale = { id: string; x: number; z: number; a: number; v: number; at: number };
export function whalesNear(x: number, z: number, now: number): Whale[] {
  const out: Whale[] = [], ci = Math.floor(x / WHALE_GRID), cj = Math.floor(z / WHALE_GRID), k0 = Math.floor(now / 1000 / WHALE_SLOT_S);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const k of [k0 - 1, k0]) {
    const seed = (i * 7919 + j * 104729) | 0; if (hash(k, seed, 61) > WHALE_ODDS) continue;
    const at = (k * WHALE_SLOT_S + hash(k, seed, 62) * (WHALE_SLOT_S - 2)) * 1000, age = (now - at) / 1000; if (age < 0 || age > WHALE_LIFE_S) continue;
    const a = hash(k, seed, 63) * Math.PI * 2, v = 4.6 + hash(k, seed, 64) * 2, wx = (i + 0.15 + hash(k, seed, 65) * 0.7) * WHALE_GRID, wz = (j + 0.15 + hash(k, seed, 66) * 0.7) * WHALE_GRID;
    if (![0, 5, 10, 15].every((q) => { const px = wx + Math.cos(a) * v * q, pz = wz + Math.sin(a) * v * q; return groundAt(px, pz) < -16 && !placeAt(px, pz) && Math.hypot(px, pz) < WORLD_R - 40; })) continue;
    out.push({ id: `${i}:${j}:${k}`, x: wx, z: wz, a, v, at });
  }
  return out;
}

/** 폴스만 둘레인가(2026-12-31) — 여기서 솟는 고래 · 따라오는 돌고래는 그 바다의 종이다. more 만큼 밖에서 미리 받는다 */
export function inCape(x: number, z: number, more = 0): boolean { const p = placeOf(CAPE_KEY); return !!p && Math.hypot(x - p.x, z - p.z) < 700 + more; }

/** 사람 따라가기의 키(낚시터로 가는 자동 항해는 2026-12-31 부터 seapilot) — 순수: 지금 자리 · 다음 점 · 배로 정한다. 크게 꺾어야 하면 줄이고, 가까워지면 늦춰 멈춘다 */
export function autoHelm(s: Pick<Sail, "x" | "z" | "heading" | "vx" | "vz">, aim: XZ, end: boolean, boat: Pick<Boat, "speed" | "turn">, face?: number | null): Helm {
  const want = face ?? Math.atan2(aim.z - s.z, aim.x - s.x); let d = want - s.heading; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, d * 1.6)), dist = Math.hypot(aim.x - s.x, aim.z - s.z), v = speedOf(s);
  let gas = Math.abs(d) > 1.6 ? 0.35 : Math.abs(d) > 0.8 ? 0.6 : 1;
  if (end) { const stop = 12 + v * v / 6; if (dist < stop) gas = Math.min(gas, Math.max(0, (dist - 8) / stop)); }
  if (face != null) gas = Math.min(gas, 0.5);
  return { steer, gas, boost: false };
}

export function ferriesAt(now: number): Ferry[] {
  return loopsOf().map((l) => { const at = (now / 1000 * l.speed + l.id * 137) % l.all; let i = 0; while (i < 71 && l.len[i + 1] < at) i++; const u = (at - l.len[i]) / (l.len[i + 1] - l.len[i]), p = l.pts[i], q = l.pts[(i + 1) % 72], o = l.pts[(i + 2) % 72], h0 = Math.atan2(q.z - p.z, q.x - p.x); let dh = Math.atan2(o.z - q.z, o.x - q.x) - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; return { id: l.id, boat: l.boat, x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u, heading: h0 + dh * u, speed: l.speed }; });
}

/* ── 물 위의 것 ───────────────────────────────────── */

/** 떠다니는 상자 — 하루 10개까지 하트. 자리는 날마다 같다(둘이 같은 바다) */
export const CRATES_A_DAY = 10;
export const crateCoins = (level: number) => 10 + Math.floor(Math.min(50, level) / 2);
export const CRATE_N = 46;
export function cratesOf(day: string): { id: number; x: number; z: number }[] {
  const s = [...day].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261), out: { id: number; x: number; z: number }[] = [];
  for (let i = 0, k = 0; out.length < CRATE_N && k < 600; k++) { const r = 130 + 1750 * hash(k, 1, s) ** 1.5, a = hash(k, 2, s) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; if (groundAt(x, z) < -8) out.push({ id: i++, x, z }); }
  return out;
}
/** 물고기 떼 — 10분마다 자리를 옮긴다. 낚시 자리마다 하나 올까 말까(셋에 하나). 떼 위에서 낚으면 '어군' 덤(기존 규칙) */
export const SCHOOL_MS = 600_000, SCHOOL_R = 15;
export function schoolAt(p: Place, now: number): { x: number; z: number; r: number } | null {
  const k = Math.floor(now / SCHOOL_MS); if (p.key === HOME_KEY || hash(k, p.seed, 77) > 0.36) return null;
  const c = zoneOf(p), a = hash(k, p.seed, 5) * Math.PI * 2, r = 10 + hash(k, p.seed, 6) * 18; return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, r: SCHOOL_R };
}

/* ── 저장 ─────────────────────────────────────────── */

export type Voyage = { boats: string[]; boat: string; at: string; found: string[]; day: string; crates: number[]; dist: number; combo: number; /** 커플이 같이 쓰던 옛 옷장(2026-12-16 ~ 17) — 여기 있는 옷은 둘 다 가진 것으로 친다. 새로 산 옷은 사람마다(closetOf) */ closet: string[]; /** 사람마다 입은 차림 */ wear: Record<string, unknown>; /** 사람마다 타는 배 · 있던 곳 — 예전엔 커플에 하나라 상대가 갈아타면 내 배도 바뀌었다 */ rides: Record<string, { boat?: string; at?: string }> };
const strs = (v: unknown, ok: (s: string) => boolean) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && ok(x)))] : []);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
/** 읽기 — 모양이 틀린 칸은 버린다. 뗏목은 늘 있다 */
export function voyageOf(st: Pick<IslandState, "fishPlus">): Voyage {
  const v = (fishPlusOf(st).voyage ?? {}) as Record<string, unknown>;
  const boats = [...new Set(["raft", ...strs(v.boats, (k) => BOATS.some((b) => b.key === k))])];
  const boat = typeof v.boat === "string" && boats.includes(v.boat) ? v.boat : "raft";
  return { boats, boat, at: typeof v.at === "string" && placeOf(v.at) ? v.at : HOME_KEY, found: strs(v.found, (k) => !!placeOf(k)), day: typeof v.day === "string" ? v.day : "", crates: Array.isArray(v.crates) ? [...new Set(v.crates.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < CRATE_N))] : [], dist: num(v.dist), combo: num(v.combo), closet: strs(v.closet, (k) => WEAR_IDS.has(k)), wear: v.wear && typeof v.wear === "object" && !Array.isArray(v.wear) ? Object.fromEntries(Object.entries(v.wear as Record<string, unknown>).slice(-4)) : {}, rides: ridesOf(v.rides, boats) };
}
function ridesOf(v: unknown, boats: readonly string[]): Voyage["rides"] {
  const out: Voyage["rides"] = {}; if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [k, r] of Object.entries(v as Record<string, { boat?: unknown; at?: unknown } | null>).slice(-4)) { const boat = typeof r?.boat === "string" && boats.includes(r.boat) ? r.boat : undefined, at = typeof r?.at === "string" && placeOf(r.at) ? r.at : undefined; if (boat || at) out[k] = { ...(boat ? { boat } : {}), ...(at ? { at } : {}) }; }
  return out;
}
/** 이 사람이 가진 배(2026-12-23 "커플이더라도 독립적으로") — 예전에 같이 산 배(voyage.boats)는 둘 다 가진 것으로 치고, 그 뒤로 산 배는 산 사람만(seadock.ts) */
export const boatsOf = (st: Pick<IslandState, "fishPlus">, who?: string): string[] => [...new Set([...voyageOf(st).boats, ...dockOf(st, who).boats.filter((k) => BOATS.some((b) => b.key === k))])];
/** 이 사람이 보는 항해 기록 — 가진 배 · 타는 배 · 있던 곳은 제 것(없으면 예전처럼 커플의 것). 타는 배는 제 칸(dock)이 기준이다.
 *  ⚠ 읽는 값이다 — boats 에 제가 산 배가 섞여 있으니 이 값을 그대로 저장(put)하지 않는다(같이 가진 배가 된다) */
export function voyageFor(st: Pick<IslandState, "fishPlus">, who: string): Voyage { const v = voyageOf(st), r = v.rides[who], boats = boatsOf(st, who), mine = dockOf(st, who).boat; return { ...v, boats, boat: mine && boats.includes(mine) ? mine : r?.boat ?? v.boat, at: r?.at ?? v.at }; }
/** 한 사람의 자리 · 배를 적는다. 배가 비어 있던 사람은 지금 타던 배(같이 쓰는 기본 배)를 박아 둔다 —
 *  안 그러면 상대가 배를 사거나 바꿀 때(기본 배가 바뀐다) 나까지 그 배로 바뀌었다(2026-12-18 리뷰) */
const ride = (v: Voyage, who: string | undefined, r: { boat?: string; at?: string }): Voyage["rides"] => {
  if (!who) return v.rides;
  const pinned: Voyage["rides"] = {}; for (const [k, x] of Object.entries(v.rides)) pinned[k] = x.boat ? x : { ...x, boat: v.boat };
  const { [who]: had, ...rest } = pinned; return { ...rest, [who]: { boat: v.boat, ...had, ...r } };
};
const put = (st: IslandState, v: Voyage): IslandState => withFishPlus(st, { voyage: v });
/** 배를 못 사는 까닭 · 살 수 있으면 null */
export function boatBlock(st: IslandState, key: string, who?: string): string | null {
  const b = BOATS.find((x) => x.key === key); if (!b) return "없는 배예요";
  if (boatsOf(st, who).includes(key)) return "이미 가진 배예요";
  if (fishingOf(st).level < b.level) return `낚시 Lv.${b.level}부터 탈 수 있어요`;
  if (st.coins < b.price) return `하트가 ${(b.price - st.coins).toLocaleString()} 모자라요`;
  return null;
}
/** 사면 바로 탄다. 산 사람만 갖는다 — 같이 가진 배 목록 · 기본 배는 건드리지 않는다(who 가 없으면 예전처럼 같이 — 시험 · 옛 길) */
export function buyBoat(st: IslandState, key: string, who?: string): GearResult {
  const why = boatBlock(st, key, who); if (why) return { ok: false, reason: why };
  if (who) return { ok: true, state: withDock({ ...st, coins: st.coins - boatOf(key).price }, who, { boats: [...dockOf(st, who).boats, key], boat: key }) };
  const v = voyageOf(st); return { ok: true, state: put({ ...st, coins: st.coins - boatOf(key).price }, { ...v, boats: [...v.boats, key], boat: key, rides: ride(v, who, { boat: key }) }) };
}
/** 가진 배로 갈아탄다. 예전에 같이 산 배면 옛 칸에도 적는다(옛 앱도 같은 배를 본다) */
export function pickBoat(st: IslandState, key: string, who?: string): GearResult {
  const v = voyageOf(st); if (!boatsOf(st, who).includes(key)) return { ok: false, reason: "아직 없는 배예요" };
  const next = v.boats.includes(key) ? put(st, { ...v, boat: key, rides: ride(v, who, { boat: key }) }) : st;
  return { ok: true, state: who ? withDock(next, who, { boat: key }) : next };
}
/* 옷장은 사람마다(2026-12-18) [사용자: "낚시꾼은 커플 단위로 꾸미는게 아니고 사용자 단위로 꾸미는거야"]
 * 항해 칸(voyage) 안이 아니라 fishPlus.wardrobe 에 둔다 — 옛 앱은 voyage 를 아는 칸으로 다시 짓고 모르는 칸을 버려서, 하트로 산 옷이 상대의 저장 한 번에 사라진다.
 * "me" 는 로그인 전 · 기기에만 있던 섬에서 산 것 — 그 섬이 커플 섬이 된 뒤에도 잃지 않게 같이 본다 */
const rackOf = (st: Pick<IslandState, "fishPlus">): Record<string, unknown> => { const w = fishPlusOf(st).wardrobe; return w && typeof w === "object" && !Array.isArray(w) ? (w as Record<string, unknown>) : {}; };
/** 이 사람이 가진 옷 */
export const closetOf = (st: Pick<IslandState, "fishPlus">, who: string): string[] => { const r = rackOf(st), ok = (k: string) => WEAR_IDS.has(k); return [...new Set([...voyageOf(st).closet, ...strs(r[who], ok), ...strs(r.me, ok)])]; };
/** 이 사람의 차림 — 산 옷만 입고 있다. 아직 안 정했으면 맨몸 */
export const outfitOf = (st: Pick<IslandState, "fishPlus">, who: string): Outfit => ownedOnly(outfitFrom(voyageOf(st).wear[who], BARE.m), closetOf(st, who));
/** 상대의 차림 — 아직 안 고른 상대는 나와 다른 몸의 처음 차림. 커플 섬이라 나 말고 적힌 사람이 상대다(가장 나중에 적힌 사람) */
export const mateLook = (st: Pick<IslandState, "fishPlus">, who: string): Outfit => { const id = Object.keys(voyageOf(st).wear).filter((k) => k !== who).at(-1); return id ? outfitOf(st, id) : BARE[outfitOf(st, who).body === "m" ? "f" : "m"]; };
/** 남자 · 여자를 아직 안 골랐나 */
export const isNewcomer = (st: Pick<IslandState, "fishPlus">, who: string): boolean => { const w = voyageOf(st).wear[who] as { body?: unknown } | undefined; return w?.body !== "m" && w?.body !== "f"; };
export const deedsOf = (st: IslandState): Deeds => { const v = voyageOf(st); return { level: fishingOf(st).level, found: v.found.filter((k) => k !== HOME_KEY).length, combo: v.combo, km: v.dist / 1000 }; };
/** 입는다 — 안 가진 옷이 섞여 있으면 그 값을 한 번에 치르고 입는다(하트는 섬의 것, 옷은 산 사람의 것). 다시 불러도 두 번 사지 않는다 */
export function dressUp(st: IslandState, who: string, outfit: Outfit): GearResult {
  const v = voyageOf(st), o = outfitFrom(outfit, BARE.m), f = fitting(o, closetOf(st, who), deedsOf(st), st.coins); if (f.why) return { ok: false, reason: f.why };
  const { [who]: _, ...rest } = v.wear; void _; const next = put({ ...st, coins: st.coins - f.cost }, { ...v, wear: { ...rest, [who]: o } });
  if (!f.buy.length) return { ok: true, state: next }; const r = rackOf(st); return { ok: true, state: withFishPlus(next, { wardrobe: { ...r, [who]: [...strs(r[who], () => true), ...f.buy.map(wearId)] } }) };
}
/** 오늘 이미 건진 상자 */
export const cratesTaken = (v: Voyage, today: string) => (v.day === today ? v.crates : []);
export type Trip = { at: string; found: readonly string[]; crates: readonly number[]; dist: number; combo: number };
/** 항해를 적는다 — 닻을 내릴 때 · 닫을 때. 같은 상자는 두 번 안 친다 */
export function noteTrip(st: IslandState, trip: Trip, today: string, who?: string): { ok: true; state: IslandState; coins: number } {
  const v = voyageOf(st), day = laterDay(v.day || undefined, today), had = v.day === day ? v.crates : [];
  const fresh = day === today ? [...new Set(trip.crates)].filter((i) => Number.isInteger(i) && i >= 0 && i < CRATE_N && !had.includes(i)).slice(0, Math.max(0, CRATES_A_DAY - had.length)) : [];
  const coins = fresh.length * crateCoins(fishingOf(st).level);
  return { ok: true, coins, state: put({ ...st, coins: st.coins + coins }, { ...v, at: placeOf(trip.at) ? trip.at : v.at, rides: placeOf(trip.at) ? ride(v, who, { at: trip.at }) : v.rides, found: [...new Set([...v.found, ...trip.found.filter((k) => !!placeOf(k))])], day, crates: [...had, ...fresh], dist: Math.round(v.dist + Math.max(0, trip.dist)), combo: Math.max(v.combo, trip.combo) }) };
}

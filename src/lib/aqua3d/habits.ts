/** 어종별 습성 [사용자: "심해어는 무조건 바닥 · 불가사리나 광어는 바닥에 붙어 산다 · 우리가 관리하는 모든 물고기 특성을 반영"]
 *  수조 안의 움직임만 정한다(저장값 · 경제와 무관). 새 계열을 FAMILIES 에 더하면 여기에도 더한다 — habits.test 가 빠진 계열을 잡는다.
 *  물높이는 월드 y(바닥 -5.3, 수면 약 5.5).
 *  모든 계산은 (id, 시각, 몸길이, 옵션) 만으로 정해진다 — 두 사람 기기에서 같은 시각이면 같은 자리다. Math.random 을 쓰지 않는다. */
import { ACTIVE_SHRIMP } from "../shrimp.ts";
import { GALAPAGOS_FAMILIES } from "../galapagos.ts";
import { ACTIVE_IMUGI } from "../imugifamilies.ts";
import { SPOT_FAMILIES } from "../spotfamilies.ts";
import { CAPE_FAMILIES } from "../capefamilies.ts";
import type { HaulTempo } from "./haultraits.ts";
import { buildStroll, readStroll, type StrollPlan, type StrollPose } from "./landstroll.ts";
import { layoutSpots, type Avoid, type Spot, type SpotFish } from "./beachspots.ts";
export type FishHabit = {
  /** 몸 중심이 오가는 높이 */
  lo: number;
  hi: number;
  /** 초당 길을 도는 각도. 같은 어항에서 빠르기 차이가 곧 성격이다 */
  speed: number;
  /** 어항 폭을 얼마나 쓰나(0~1) */
  reach: number;
  /** 앞뒤로 움직이는 폭 */
  depth: number;
  /** 바닥에 붙어 산다 — 값은 모래에서 몸 중심까지의 높이(몸길이 배수). 있으면 lo · hi 대신 쓴다 */
  hug?: number;
  /** 바닥 위에서 들썩이는 폭 */
  bob?: number;
  /** 가만히 있는 시간의 비율 — 멈췄다 짧게 옮겨 간다 */
  rest?: number;
  /** 한 번 옮겨 갈 때 길을 얼마나 가나 */
  hop?: number;
  /** 자기 자리를 맴돈다(말미잘 · 바위틈 · 텃세) */
  home?: boolean;
  /** 같은 계열끼리 무리 짓는다 */
  school?: boolean;
  /** 포유류 가족 · 무리(2026-12-10) — 가장 큰 어른(어미)이 대장이 되고, 새끼는 어미 옆구리(echelon)에 바짝 붙어 헤엄치며,
   *  어른끼리는 겹치지 않는 V자 대형으로 나란히 돈다. 뭍 · 바위 · 수면 쉬기(haul · float · quad)도 가족 단위로 같은 시각 · 이웃 자리를 쓴다 */
  pod?: boolean;
  /** 갑자기 방향을 튼다 */
  dart?: number;
  /** 쉬는 동안에도 몸을 움직이는 정도 — 두족류 팔은 멈춰 있어도 꿈틀거린다 */
  idle?: number;
  /** 꼬리 치는 빠르기 */
  pace?: number;
  /** 오르내릴 때 몸을 얼마나 기울이나 */
  tilt?: number;
  /** 기울기 상한 — 머리가 앞으로 가는 만큼의 몇 배까지만 들거나 숙이나(tan, 큰 고래). 없으면 상한 없음 */
  level?: number;
  /** 바닥 물고기의 고리 크기(0.5~1) — 광어 · 메기가 같은 고리를 돌면 한 바퀴마다 겹쳤다. 계열마다 다른 고리를 돈다 */
  lane?: number;
  /** 숨 쉬러 수면까지 올라가는 주기(초) — 거북. 가끔 모래 위에서 쉬기도 한다 */
  breathe?: number;
  /** 해파리 — 갓을 오므리는 주기(초). 오므리면 위로 솟고 천천히 가라앉는다 */
  jet?: number;
  /** 먹이를 줘도 안 온다(해파리) */
  feeds?: false;
  /** 경기장 고리 — 값은 순항 빠르기(다 큰 몸길이/초). 몸이 수조 앞뒤 폭만큼 긴 물고기(고래상어)는 '몸이 어느 쪽을 보든 유리 안'으로 잡으면
   *  고리 앞뒤 반지름이 0.3 으로 눌려(가로 2.0) 양 끝이 바늘 굽이였다 — 빠르게 하면 끝에서 홱 돌았다(2026-11-12 측정 p99 2.3 ~ 2.7 rad/s, 0.07 ~ 0.10 L/s).
   *  곧은 길에선 몸이 가로로 누우니 앞뒤로 더 나가도 되고, 양 끝은 몸 끝이 유리에 안 닿는 가장 큰 반원으로 돈다(lapGeometry) */
  lap?: number;
  /** 숨만 쉬러 올라간다(피라루쿠 · 전기뱀장어 — 공기 호흡). breathe 와 같이 쓰고, 거북처럼 모래 위에서 쉬지는 않는다 */
  breathOnly?: boolean;
  /** 두족류의 움직임(2026-11-13) [사용자: "문어도 움직임이 다른 물고기랑 비슷해 연체동물의 움직임을 파악하고 개선해야해"] —
   *  crawl(문어 · 크라켄): 팔로 바닥을 기어 옮겨 가고(팔 쪽이 앞), 가끔 외투막을 앞세워 물을 뿜고 튀어 올라 미끄러진 뒤 팔을 펴며 내려앉는다.
   *  hover(오징어 · 대왕오징어): 지느러미로 떠 있다가(팔 쪽이 앞) 외투막을 앞세워 뒤로 쏘아 나간다.
   *  물 뿜기는 쉬었다 옮겨 가기(rest · hop)의 한 번을 '빠르게 출발해 미끄러지는' 길로 바꾸고, 몸을 180° 돌려 외투막이 앞으로(course.rev), 세기는 course.jet */
  ceph?: "crawl" | "hover";
  /** 쉬는 동안 몸을 세워 떠 있다(산갈치 — 머리를 위로 하고 꼿꼿이 서서 떠 있는 모습이 알려져 있다, 2026-11-13). rest 와 같이 쓴다 — 쉬는 동안 바닥에서 몸 반 길이 위로 떠올라 선다(course.stand) */
  stand?: boolean;
  /** 굴에 산다(곰치) — 바위 · 장식 속에 몸 뒤쪽을 넣고 머리만 내민다. 거의 안 나오고, 가끔 반쯤 튀어나왔다 곧바로 돌아간다(denCourse) */
  den?: boolean;
  /** 바닥 한자리에 박혀 산다(대왕조개 · 정원장어, 2026-12-04) — 장식 · 터널 · 돔을 피한 자리 하나를 정하고 거기서 안 움직인다(seatCourse). "colony" 면 같은 계열끼리 한 무더기로 모여 산다 */
  seat?: "alone" | "colony";
  /** 네발로 걷고 수면을 헤엄친다(북극곰, 2026-12-03) — 이 표의 높이 · 빠르기 대신 bearcourse 가 길을 통째로 정한다(수면 헤엄 · 잠수 · 뭍에서 걷기) */
  quad?: boolean;
  /** 바위 위에서 쉰다(해양 포유류, 2026-11-14) — 시간의 절반(HAUL_REST, 2026-11-15 90% → 50%)은 바위 · 장식 위에 올라가 쉬고 절반은 헤엄친다(haulBlend) */
  haul?: boolean;
  /** 쉴 때 바위 · 모래사장 대신 수면에 배를 위로 하고 누워 떠 있는다(해달, 2026-11-20) — haulBlend 의 쉼터가 수면의 한 점이 된다 */
  float?: boolean;
  /** 모래사장이 있으면 올라가 쉬고, 없으면 수면에 모로 누워 떠서 쉰다(갈라파고스 바다사자 · 물개, 2026-12-04) — 예전엔 모래사장 없는 수조에서 바닥 모래에 앉아 있었다.
   *  "prone" 이면 눕지 않고 엎드린 채 떠서 고개를 든다(펭귄 — 물속 바닥에 서 있었다) */
  raft?: boolean | "prone";
  /** 땅 위에선 두 발로 서서 걷는다(펭귄, 2026-11-26) — haulBlend 가 course.upright 와 쉼터 둘레 오가기를 준다 */
  walk?: boolean;
  /** walk 로 오가되 몸을 세우지 않는다 — 네 발로 기는 몸(바다이구아나, 2026-12-03) */
  fours?: boolean;
  /** 땅 위에서 오가다 양 끝에서 서 있는 몫(0 ~ 0.8, 유진 2026-11-27 — 서서 하트 · 손 흔들기 · 둘러보기를 할 틈). 걷는 빠르기는 그대로(한 바퀴가 길어진다) */
  landStand?: number;
  /** 바위 · 모래사장에서 쉬는 몸 두께 배율(기본 1 — 몸길이 0.12). 다리가 몸 아래로 늘어진 북극곰은 크게(모래에 묻혔다), 납작하게 엎드리는 바다코끼리는 작게(2026-11-26) */
  restThick?: number;
  /** 바닥에서 먹이 찾기(바다코끼리, 2026-11-26) [사용자: "신규 개체들 움직임과 디테일 업그레이드 해줘 충분히"] — 숨쉬기 주기의 반 바퀴 뒤마다 26초 동안 모래로 비스듬히 내려가
   *  주둥이를 박고(course.nose) 천천히 기며(길 빠르기 35%) 수염으로 조개를 찾는다 — 물을 뿜어 모래를 파헤쳐 먼지가 1.8초마다 피어오른다(course.puff). breathe 와 같이 쓴다 */
  forage?: boolean;
  /** 질주(황제펭귄, 2026-11-26) — 이 초마다 2.6초 동안 날개를 세차게 저어 빠르기가 1.7배까지 올랐다 내려온다(course.burst — 깃털 사이 공기가 거품 줄로 빠져나간다).
   *  길 시계를 앞당기는 닫힌 식이라 같은 시각 = 같은 자리 */
  burst?: number;
};

const swim = (lo: number, hi: number, speed: number, reach: number, depth: number, more: Partial<FishHabit> = {}): FishHabit => ({ lo, hi, speed, reach, depth, ...more });
/** 바닥 생활 — 높이는 hug 가 정하므로 lo · hi 는 바닥 근처 값으로 둔다 */
const floor = (hug: number, speed: number, reach: number, depth: number, more: Partial<FishHabit> = {}): FishHabit => ({ lo: -5, hi: -3.5, speed, reach, depth, hug, tilt: 0, ...more });

const SCHOOL_TOP = swim(1.2, 3.6, 0.28, 0.72, 1.7, { school: true, dart: 0.22, pace: 1.35 });
const SCHOOL_MID = swim(-0.8, 1.6, 0.26, 0.72, 1.7, { school: true, dart: 0.2, pace: 1.25 });
const POTTER = swim(-2.8, 0.2, 0.12, 0.46, 1.2, { school: true, pace: 0.8 });
const STATELY = swim(-1, 1.8, 0.09, 0.4, 1.1, { school: true, pace: 0.6 });
const CRUISER = swim(-0.6, 2.2, 0.26, 1, 2, { school: true, pace: 1.2, tilt: 0.2 });
const GLIDER = swim(0.4, 2.6, 0.3, 1, 1.8, { pace: 0.5, tilt: 0.2 });
const LOW_REEF = swim(-3, -0.6, 0.16, 0.7, 1.6, { school: true });
const HIDER = floor(0.2, 0.09, 0.2, 0.5, { home: true, rest: 0.55, hop: 0.9, bob: 0.08, pace: 0.7 });
const SITTER = floor(0.12, 0.07, 0.72, 1.6, { rest: 0.62, hop: 0.8, pace: 0.8 });
const BOTTOM_CRUISE = floor(0.2, 0.12, 0.85, 1.7, { bob: 0.22, pace: 0.8 });
const DEEP = floor(0.22, 0.06, 0.68, 1.4, { bob: 0.08, pace: 0.45 });
const DRIFT = swim(-2.5, 3.4, 0.035, 0.3, 1, { tilt: 0, pace: 0.5, jet: 2.8, feeds: false });
const AMBUSH = swim(-1.8, 1, 0.18, 0.8, 1.7, { rest: 0.35, hop: 1.2, pace: 0.9 });

const BASE_HABITS: Readonly<Record<string, FishHabit>> = {
  // 새우류 · 갈라파고스 50종
  ...Object.fromEntries(ACTIVE_SHRIMP.map((f) => [f.key, f.habit])),
  ...Object.fromEntries(GALAPAGOS_FAMILIES.map((f) => [f.key, f.habit])),
  // 낚시터마다 더한 113종(2026-12-28)
  ...Object.fromEntries(SPOT_FAMILIES.map((f) => [f.key, f.habit])),
  ...Object.fromEntries(CAPE_FAMILIES.map((f) => [f.key, f.habit])),
  // 작은 물고기는 무리 지어 위쪽을 빠르게 — 구피 · 은어는 수면 가까이, 테트라는 가운데
  guppy: SCHOOL_TOP,
  tetra: SCHOOL_MID,
  sweetfish: swim(0.4, 2.6, 0.3, 0.92, 1.9, { school: true, dart: 0.12, pace: 1.3 }),
  // 금붕어는 아래쪽을 느긋하게 뒤진다 · 베타는 위쪽 자기 자리를 지킨다(무리 안 지음)
  goldfish: POTTER,
  betta: swim(1, 3.2, 0.09, 0.22, 0.6, { home: true, pace: 0.6 }),
  // 바닥에 붙어 사는 물고기 — lane 이 서로 달라 같은 고리를 돌지 않는다(광어는 가운데 빈 모래, 메기는 바깥)
  catfish: { ...SITTER, lane: 1 },
  flounder: floor(0.05, 0.05, 0.7, 1.5, { rest: 0.85, hop: 1, pace: 1.1, lane: 0.55 }),
  rockfish: HIDER,
  nurse_shark: floor(0.12, 0.05, 0.7, 1.5, { rest: 0.7, hop: 0.7, pace: 0.6, lane: 0.8 }),
  leopard_shark: floor(0.22, 0.13, 0.9, 1.7, { bob: 0.25, pace: 0.75, lane: 1 }),
  croaker: { ...BOTTOM_CRUISE, lane: 0.9 },
  ray: floor(0.07, 0.08, 0.72, 1.6, { rest: 0.55, hop: 0.9, pace: 0.8, lane: 0.72 }),
  // 넓적한 몸은 가운데에서 품위 있게 · 흰동가리는 말미잘 곁을 떠나지 않는다
  angel: STATELY,
  discus: swim(-0.6, 1.2, 0.08, 0.35, 1, { school: true, pace: 0.5 }),
  clown: swim(-3.2, -1.2, 0.22, 0.16, 0.5, { home: true, dart: 0.2, pace: 1.4 }),
  sea_bream: LOW_REEF,
  // 농어는 멈췄다 달려드는 사냥꾼
  sea_bass: AMBUSH,
  salmon: swim(-0.4, 2.4, 0.24, 0.95, 1.9, { school: true, pace: 1.2, tilt: 0.2 }),
  koi: swim(-0.4, 2.6, 0.1, 0.7, 1.6, { school: true, pace: 0.7 }),
  // 쉬지 않고 어항 끝까지 도는 회유어 · 큰 상어
  yellowtail: CRUISER,
  striped_jack: swim(-1, 1.4, 0.28, 1, 2, { school: true, pace: 1.25, tilt: 0.2 }),
  bluefin: swim(-0.4, 2.2, 0.3, 1, 2, { school: true, pace: 1.4, tilt: 0.15 }),
  blue_shark: swim(0, 2.4, 0.17, 1, 2, { pace: 0.8, tilt: 0.2 }),
  great_white: swim(-1, 1.6, 0.35, 1, 2, { pace: 0.8, tilt: 0.2 }),
  hammerhead: swim(-1.4, 1, 0.17, 1, 2, { pace: 0.85, dart: 0.08, tilt: 0.2 }),
  // 아로와나는 수면 바로 밑을 순찰한다
  arowana: swim(2, 3.6, 0.12, 0.9, 1.4, { pace: 0.7, tilt: 0.1 }),
  // 해파리는 헤엄치지 않고 떠다니며 갓을 오므려 솟는다 · 거북은 평소 낮게 있다 숨 쉬러 수면까지 올라간다
  jellyfish: DRIFT,
  moon_jelly: swim(-0.5, 3.6, 0.035, 0.3, 1, { tilt: 0, pace: 0.5, jet: 3.2, feeds: false }),
  sea_turtle: swim(-3.2, -1.4, 0.1, 0.8, 1.6, { breathe: 72, pace: 0.5, tilt: 0.6 }),
  // 거대한 여과 섭식자는 넓게 천천히
  whale_shark: swim(0.2, 1.5, 0.25, 1, 1.6, { pace: 0.45, tilt: 0.15, lap: 0.155 }),
  manta: GLIDER,
  aurora_ray: GLIDER,
  // 심해어는 언제나 바닥 [사용자: "심해어는 무조건 바닥에만"]
  megamouth: floor(0.13, 0.12, 0.8, 1.4, { bob: 0.08, pace: 0.45, lane: 0.95 }),
  gulper_eel: { ...DEEP, lane: 0.75 },
  anglerfish: floor(0.3, 0.05, 0.5, 1.2, { rest: 0.75, hop: 0.8, pace: 0.5, lane: 0.5 }),
  oarfish: floor(0.14, 0.05, 0.75, 1.2, { bob: 0.1, pace: 0.5, lane: 0.9, rest: 0.45, hop: 0.9, stand: true }),
  coelacanth: { ...DEEP, lane: 0.85 },
  giant_squid: floor(0.25, 0.06, 0.6, 1.2, { bob: 0.1, rest: 0.5, hop: 0.9, pace: 0.5, lane: 0.7, ceph: "hover" }),
  kraken: floor(0.28, 0.04, 0.5, 1, { bob: 0.08, rest: 0.6, hop: 0.7, pace: 0.4, lane: 0.6, ceph: "crawl" }),
  // 바닥을 기어 다니는 무척추동물
  starfish: floor(0.09, 0.012, 0.85, 1.4, { pace: 0.3, lane: 0.95 }),
  // 2026-11-14 [사용자: "문어는 여전히 움직임이 자연스럽지않다"] — 70% 를 완전히 멈춰 있다가 몸길이 4분의 1 만 기고, 물을 뿜어 같은 자리로 되돌아왔다(두 자리 왕복).
  //   쉬는 몫을 줄이고(0.5) 한 번에 더 멀리 기며(hop 1.5), 물 뿜기는 드물게(jetShare — 놀라면 startle 이 따로 뿜는다)
  octopus: floor(0.28, 0.05, 0.7, 1.5, { rest: 0.5, hop: 1.5, pace: 0.7, idle: 0.5, lane: 0.65, ceph: "crawl" }),
  squid: swim(-1.6, 2, 0.2, 0.72, 1.6, { school: true, rest: 0.4, hop: 1, pace: 1.2, tilt: 0.1, idle: 0.4, ceph: "hover" }),
  // 신화의 물고기
  rising: swim(-2.5, 3.4, 0.13, 0.6, 1.4, { tilt: 0.8, pace: 0.8 }),
  astral: swim(0.2, 3.4, 0.13, 0.85, 1.8, { pace: 0.7 }),
  // 앞으로 켤 토종 · 대표 어종(옛 토종 지침서 — git 이력, 최신은 design/ART-GUIDE.md)
  crucian: POTTER,
  pale_chub: SCHOOL_TOP,
  chinese_minnow: SCHOOL_MID,
  smelt: SCHOOL_MID,
  bullhead: { ...SITTER, lane: 0.85 },
  common_carp: swim(-3, 0, 0.1, 0.7, 1.5, { school: true, pace: 0.7 }),
  masu_salmon: swim(-0.4, 2, 0.2, 0.6, 1.5, { pace: 1.1 }),
  // 가물치 · 구라미는 공기 호흡 물고기 — 가끔 수면까지 올라 숨을 쉰다(2026-11-13, 피라루쿠와 같은 길)
  snakehead: swim(2, 3.6, 0.07, 0.5, 1.2, { rest: 0.6, hop: 0.9, pace: 0.7, breathe: 60, breathOnly: true }),
  mandarin_fish: HIDER,
  perch_kkeokji: HIDER,
  eel: floor(0.1, 0.06, 0.7, 1.4, { rest: 0.5, hop: 0.9, pace: 0.9, lane: 0.78 }),
  lenok: swim(-1, 1.6, 0.14, 0.6, 1.4, { pace: 0.9 }),
  mackerel: CRUISER,
  rockfish_bollak: swim(-2.6, -0.6, 0.08, 0.4, 1, { school: true, pace: 0.6 }),
  black_seabream: LOW_REEF,
  // 갈치는 쉬는 동안 머리를 위로 꼿꼿이 서서 떠 있다(실제로 잘 알려진 자세 — 산갈치와 같은 stand, 2026-11-13)
  hairtail: swim(-1, 2, 0.05, 0.5, 1, { pace: 0.5, tilt: 0.1, rest: 0.45, hop: 1, stand: true }),
  barred_knifejaw: swim(-3, -0.8, 0.14, 0.45, 1.1, { home: true, pace: 1 }),
  cutlassfish_pollock: floor(0.24, 0.14, 0.85, 1.6, { school: true, bob: 0.3, pace: 0.9, lane: 0.95 }),
  sailfin_sandfish: floor(0.1, 0.06, 0.7, 1.5, { rest: 0.7, hop: 0.8, pace: 0.9, lane: 0.62 }),
  puffer: swim(-3, -0.6, 0.08, 0.45, 1.1, { pace: 1.2, tilt: 0.1 }),
  // 4차 54계열(2026-11-13 — 옛 4차 지침서(git 이력) — 최신은 design/ART-GUIDE.md '사는 곳 · 움직임'). 심해어는 바닥, 곰치는 굴(den)
  bitterling: swim(-1, 1.2, 0.2, 0.6, 1.4, { school: true, pace: 1.2 }),
  hatchetfish: floor(0.4, 0.1, 0.7, 1.4, { school: true, bob: 0.3, pace: 0.9, lane: 0.8 }),
  gourami: swim(1, 3, 0.1, 0.5, 1.2, { pace: 0.7, breathe: 50, breathOnly: true }),
  boxfish: swim(-2.6, -0.4, 0.06, 0.35, 0.9, { home: true, pace: 1.4, tilt: 0.05 }),
  butterflyfish: swim(-2, 0.4, 0.14, 0.45, 1.1, { home: true, pace: 1 }),
  mudskipper: floor(0.08, 0.05, 0.6, 1.3, { rest: 0.8, hop: 0.6, pace: 1.2, lane: 0.6 }),
  sleeper: HIDER,
  gudgeon: floor(0.06, 0.05, 0.7, 1.4, { rest: 0.75, hop: 0.8, pace: 0.9, lane: 0.7 }),
  scorpionfish: HIDER,
  halfbeak: swim(2.6, 3.8, 0.26, 0.9, 1.7, { school: true, pace: 1.3 }),
  pleco: floor(0.05, 0.03, 0.6, 1.3, { rest: 0.85, hop: 0.7, pace: 0.6, lane: 0.7 }),
  shiri: swim(-3.4, -1.8, 0.26, 0.8, 1.5, { dart: 0.2, pace: 1.4 }),
  blue_tang: swim(-1.8, 0.8, 0.2, 0.7, 1.5, { school: true, pace: 1.2 }),
  filefish: swim(-2.2, 0.4, 0.1, 0.5, 1.2, { pace: 0.8 }),
  oscar: swim(-1.6, 0.8, 0.12, 0.5, 1.2, { pace: 0.8 }),
  largemouth_bass: AMBUSH,
  rainbow_trout: swim(-0.6, 2, 0.24, 0.85, 1.7, { pace: 1.2 }),
  skygazer: swim(1.6, 3.6, 0.3, 0.95, 1.8, { pace: 1.3, tilt: 0.15 }),
  cod: floor(0.22, 0.1, 0.8, 1.6, { bob: 0.25, pace: 0.7, lane: 0.9 }),
  spanish_mackerel: CRUISER,
  seahorse: swim(-3, -1, 0.03, 0.25, 0.6, { home: true, rest: 0.6, pace: 1.6, tilt: 0 }),
  viperfish: floor(0.3, 0.04, 0.5, 1.1, { rest: 0.7, hop: 0.8, pace: 0.5, lane: 0.6 }),
  goosefish: floor(0.12, 0.04, 0.5, 1.2, { rest: 0.85, hop: 0.7, pace: 0.5, lane: 0.55 }),
  grouper: swim(-3, -1.2, 0.07, 0.45, 1.1, { home: true, rest: 0.5, pace: 0.6 }),
  dolphinfish: swim(0.4, 2.8, 0.32, 1, 1.9, { pace: 1.3, tilt: 0.15 }),
  redtail_catfish: floor(0.12, 0.07, 0.8, 1.5, { rest: 0.5, hop: 0.9, pace: 0.7, lane: 0.85 }),
  sturgeon: floor(0.14, 0.06, 0.85, 1.5, { bob: 0.1, pace: 0.5, lane: 0.9 }),
  ricefish: SCHOOL_TOP,
  zebra_danio: swim(1, 3.4, 0.32, 0.8, 1.6, { school: true, dart: 0.25, pace: 1.5 }),
  corydoras: floor(0.1, 0.1, 0.7, 1.4, { school: true, bob: 0.15, pace: 1.1, lane: 0.8 }),
  platy: SCHOOL_MID,
  lanternfish: floor(0.45, 0.12, 0.75, 1.5, { school: true, bob: 0.35, pace: 1, lane: 0.9 }),
  molly: SCHOOL_TOP,
  anchovy: SCHOOL_TOP,
  dark_chub: SCHOOL_MID,
  goby: { ...SITTER, lane: 0.7 },
  loach: floor(0.06, 0.05, 0.6, 1.3, { rest: 0.7, hop: 0.8, pace: 1, lane: 0.6 }),
  bluegill: swim(-2.4, 0.4, 0.16, 0.55, 1.3, { school: true, pace: 1.1 }),
  saury: swim(1.4, 3.6, 0.32, 0.95, 1.8, { school: true, dart: 0.15, pace: 1.5 }),
  blobfish: floor(0.05, 0.01, 0.4, 1.5, { rest: 0.85, hop: 0.5, pace: 0.3, lane: 0.6 }),
  lionfish: swim(-2.6, -0.4, 0.06, 0.4, 1, { rest: 0.4, hop: 0.8, pace: 0.4 }),
  piranha: swim(-1.2, 1.2, 0.2, 0.7, 1.5, { school: true, dart: 0.2, pace: 1.2 }),
  char: swim(-2.8, -0.4, 0.16, 0.7, 1.5, { pace: 0.9 }),
  parrotfish: LOW_REEF,
  moray: floor(0.1, 0.02, 0.1, 0.2, { den: true, home: true, rest: 0.95, pace: 0.6 }),
  barracuda: swim(-0.8, 1.6, 0.05, 0.6, 1.3, { rest: 0.6, hop: 1.2, dart: 0.3, pace: 0.8 }),
  grass_carp: swim(-1.6, 1.4, 0.11, 0.75, 1.6, { pace: 0.7 }),
  skate: floor(0.06, 0.07, 0.75, 1.6, { rest: 0.6, hop: 0.9, pace: 0.8, lane: 0.75 }),
  // 전기뱀장어(2026-11-25 [사용자: "수조 다른 큰 물고기들도 습성 확인해줘"]) — 바닥 가까이 살다 숨 쉬러 수면까지 오를 때 60° 로 거의 곧게 섰다. 비스듬히 오르게(상한 0.6 ≈ 31°)
  electric_eel: swim(-3.6, -2, 0.05, 0.7, 1.3, { breathe: 95, breathOnly: true, pace: 0.7, tilt: 0.3, level: 0.6 }),
  frilled_shark: floor(0.14, 0.05, 0.8, 1.3, { bob: 0.1, pace: 0.6, lane: 0.85 }),
  arapaima: swim(-1.6, 1.8, 0.08, 0.85, 1.5, { breathe: 80, breathOnly: true, pace: 0.5, tilt: 0.15 }),
  // 해양 포유류(2026-11-13) — 허파로 숨 쉬어 늘 수면에 올라간다(breathe — 거북과 같은 숨쉬기 길).
  // 2026-11-14 [사용자: "포유류는 90프로는 바위 위에서 쉬고있는다 · 10프로는 수영한다"] — 여섯 다 haul: 시간의 90% 는 바위 위에서 쉰다(haulBlend). 아래 습성은 헤엄치는 10% 의 길이다
  // 2026-11-15 [사용자: "물범이 너무 돌에만 있어 수영 반 쉼 반으로 해야해"] — 쉬는 몫을 90% → 50%(HAUL_REST, 여섯 다)
  // 점박이물범: 바닥 가까이 천천히 미끄러지다 숨 쉬러 오르고, 바닥에 내려앉아 쉰다(물범은 물속에서 잔다 — 모래 위 쉬기 그대로).
  //   2026-12-05 — 모래사장에선 배로 기고 바나나 자세로 쉰다(sealmotion), 모래사장이 없으면 코만 내밀고 선 채 떠서 잔다(raft)
  spotted_seal: swim(-3.2, 0.4, 0.16, 0.9, 1.8, { haul: true, raft: "prone", walk: true, fours: true, landStand: 0.76, breathe: 70, pace: 0.7, tilt: 0.35, school: true, pod: true }),
  // 물개 · 바다사자 · 강치: 앞지느러미로 날듯이 빠르게, 홱 방향을 튼다.
  // 2026-12-04 — 뭍에선 앞지느러미로 상체를 세워 앉고 네 발로 걷는다(sealionmotion · fours), 모래사장이 없으면 수면에 모로 누워 쉰다(raft). 예전엔 헤엄 자세 그대로 모래 위에 납작했다
  fur_seal: swim(-1.6, 2.4, 0.32, 1, 2, { haul: true, raft: true, walk: true, fours: true, landStand: 0.66, breathe: 55, breathOnly: true, dart: 0.25, pace: 0.9, tilt: 0.45, school: true, pod: true }),
  steller_sea_lion: swim(-1.8, 2, 0.24, 1, 2, { haul: true, raft: true, walk: true, fours: true, landStand: 0.78, breathe: 75, breathOnly: true, dart: 0.12, pace: 0.6, tilt: 0.35, school: true, pod: true }),
  japanese_sea_lion: swim(-1.6, 2.2, 0.26, 1, 2, { haul: true, raft: true, walk: true, fours: true, landStand: 0.72, breathe: 70, breathOnly: true, dart: 0.15, pace: 0.65, tilt: 0.4, school: true, pod: true }),
  // 해달: 수면 가까이 떠서 쉬다가 가끔 잠수한다. 수달: 바닥 바위 사이를 빠르게 누비고 자주 숨 쉬러 오른다
  // 해달은 바위가 아니라 수면에 누워 쉰다(2026-11-20 [사용자: "해달 쉬는 방식도 고쳐"] — 맞는 바위가 없는 6단계에서 수면에서 바닥 모래까지 거의 곧게 오르내렸다)
  sea_otter: swim(2.2, 4.4, 0.08, 0.7, 1.4, { haul: true, float: true, breathe: 40, breathOnly: true, rest: 0.5, hop: 0.8, pace: 0.6, tilt: 0.2, school: true, pod: true }),
  // 범고래(2026-11-25) — 가장 빠른 해양 포유류인데 백상아리보다 느렸고(0.41 대 0.59), 기울기 상한이 없어 오르내릴 때 46° 까지 섰다.
  //   빠르고 날렵하게(방향을 자주 튼다) · 기울기 상한 0.5(약 27° — 날렵한 사냥꾼이라 다른 고래보다 크게)
  orca: swim(-1, 2.6, 0.34, 1, 2, { breathe: 60, breathOnly: true, dart: 0.12, pace: 0.8, tilt: 0.3, level: 0.5, school: true, pod: true }),
  // 향유고래(2026-11-23) [사용자: "급한 기울기"] — 표에 없어 기본 습성(가운데 위아래 5칸을 오르내림 · 기울기 0.36)을 써서 작은 수조에서 머리를 45° 가까이 들거나 박은 채 헤엄쳤다.
  //   큰 몸이 수평으로 느리게 돌고(기울기 0.12 · 상한 약 15° — level) 오르내리는 폭을 좁혔다. 숨 쉬러 가끔 수면으로(그때 물을 뿜는다 — scene SPOUTERS). 고개를 드는 스파이호핑(breach.ts)은 그대로
  sperm_whale: swim(-0.8, 2, 0.22, 1, 2, { breathe: 90, breathOnly: true, pace: 0.45, tilt: 0.12, level: 0.27, school: true, pod: true }),
  // 나머지 고래(2026-11-25) [사용자: "다른 고래들도 습성 표에 넣어줘 각각 고유 습성에 따라 움직임을 가져갔으면 좋겠는데"] — 셋 다 표에 없어 기본 습성(가운데 위아래 5칸 · 기울기 0.36 · 무리)을 같이 썼다.
  //   밍크고래: 수염고래 중 가장 작고 날렵하다 — 가운데 · 위쪽을 빠르게 돌고 방향을 자주 틀며, 짧게 자주 숨 쉬러 오른다(곧잘 뛰어오른다 — breach.ts)
  minke_whale: swim(-0.6, 2.4, 0.3, 1, 2, { breathe: 50, breathOnly: true, dart: 0.08, pace: 0.8, tilt: 0.2, level: 0.36, school: true, pod: true }),
  //   귀신고래: 바닥 먹이꾼 — 아래쪽을 가장 느리게 훑으며 돈다. 숨은 길게 쉬고, 머리만 내밀어 살핀다(스파이호핑).
  //   멈췄다 옮겨 가기(rest · hop)는 뺐다 — 큰 몸이 장애물 사이로 한 번에 옮겨 가며 한 프레임에 0.5 씩 튀었다(motion.test 순간 이동 0.3)
  gray_whale: swim(-3, -0.8, 0.12, 1, 1.8, { breathe: 80, breathOnly: true, pace: 0.45, tilt: 0.14, level: 0.3, school: true, pod: true }),
  //   혹등고래: 긴 가슴지느러미로 느긋하게 가운데 위쪽을 돌며 자주 수면에 오른다(뛰어오르기 · 지느러미 치기의 고래) — 몸을 크게 기울여도 된다.
  //   높이 가운데는 1 밑(fishingdepth.test — 낚시에서 사는 수심이 중층이라 습성 가운데가 표층(1 이상)으로 가면 안 된다)
  humpback_whale: swim(-0.3, 2.2, 0.2, 1, 2, { breathe: 55, breathOnly: true, pace: 0.5, tilt: 0.22, level: 0.4, school: true, pod: true }),
  //   대왕고래: 가장 크고 느리다 — 가운데 깊이를 일정한 빠르기로 길게 순항하고(고래상어처럼 경기장 고리 — 몸이 수조 앞뒤 폭만큼 길다), 거의 기울지 않는다. 숨은 가장 길게
  blue_whale: swim(-1.2, 1.4, 0.16, 1, 2, { breathe: 110, breathOnly: true, pace: 0.32, tilt: 0.08, level: 0.18, lap: 0.04, school: true, pod: true }),
  otter: swim(-3.4, -0.4, 0.26, 0.9, 1.8, { haul: true, raft: "prone", walk: true, fours: true, landStand: 0.42, breathe: 45, breathOnly: true, dart: 0.08, pace: 1.1, tilt: 0.45, school: true, pod: true }), // 2026-12-04 — 네 발로 걷고 앉아 망본다(ottermotion), 모래사장이 없으면 수면에 엎드려 쉰다
  sunfish: swim(0.6, 3, 0.06, 0.7, 1.4, { pace: 0.4, tilt: 0.05 }),
  marlin: swim(0.4, 2.8, 0.36, 1, 2, { pace: 1.3, tilt: 0.15 }),
  swordfish: swim(0.4, 2.8, 0.36, 1, 2, { pace: 1.3, tilt: 0.15 }),
};
/** 이무기의 못 개체(lib/imugifamilies)는 몸을 지은 바탕 물고기의 습성을 빌린다 */
export const FISH_HABITS: Readonly<Record<string, FishHabit>> = {
  ...BASE_HABITS,
  ...Object.fromEntries(ACTIVE_IMUGI.filter((f) => BASE_HABITS[f.like]).map((f) => [f.key, BASE_HABITS[f.like]])),
  ...(BASE_HABITS.mandarin_fish && ACTIVE_IMUGI.some((f) => f.key === "geumbi_mandarin") ? { geumbi_mandarin: { ...BASE_HABITS.mandarin_fish, hug: 0.29, bob: 0.03 } } : {}), // 금비늘 쏘가리는 배지느러미까지 몸이 깊어 쏘가리 높이면 모래에 묻힌다(2026-12-13)
};

/** 표에 없는 물고기의 기본 — 옛 움직임과 비슷하게 가운데를 돈다 */
const DEFAULT_HABIT = swim(-2.4, 2.6, 0.2, 0.8, 1.7, { school: true });
export const habitOf = (key: string): FishHabit => FISH_HABITS[key] ?? DEFAULT_HABIT;
/** 품종이 자기 습성을 따로 가졌으면 그쪽(달빛 해파리 · 오로라 가오리는 같은 계열의 다른 품종과 몸이 다르다) */
export const habitKey = (family: string, key: string): string => (FISH_HABITS[key] ? key : family);
export const hugsFloor = (key: string): boolean => habitOf(key).hug !== undefined;

/** 장식 · 바위 — 물고기 길이 피해 간다. x · r 은 월드(넓힌 어항이면 넓힌 뒤), z 는 물고기 길 좌표(깊은 수조면 월드 z ÷ 깊이), h 는 꼭대기 높이(WORLD.floor 에서 잰 값, 길 좌표).
 *  r 은 월드 반지름이다 — 깊은 수조에서도 발자국은 월드에서 원이다(2026-11-11 — 예전엔 길 좌표에서 원으로 봐서 깊이만큼 앞뒤로 부풀었다. 돔은 앞뒤를 거의 다 막았다).
 *  kind: 없거나 "decor" 면 장식(들여다보러 간다) · "rock" 은 바닥 바위 · "hall" 은 터널 · 돔 유리 */
export type Obstacle = { x: number; z: number; r: number; h: number; kind?: "decor" | "rock" | "hall" | "beach"; /** 받침이 바닥에서 떠 있는 높이(h 와 같은 좌표) — 모래사장 위에 놓인 장식 */ base?: number; /** 모래사장 오른쪽 끝(월드 x — 바깥 해변 확장 시) */ maxX?: number };
/** 터널 · 돔 — 낮게 사는 물고기는 이 둘레를 아예 안 지나가게 고리를 옮긴다. r 은 월드 반지름, h 는 Obstacle.h 와 같은 높이(길 좌표) */
export type Hall = { kind: "tunnel" | "dome"; r: number; h: number };
/** 먹이 — t 는 course 와 같은 시계의 초, x 는 먹이를 뿌린 가로 위치(월드 좌표) */
export type Feed = { t: number; x: number };
export type CourseOptions = {
  /** 뭍에 오르는 동물의 뭍 시계(haultraits — 종 · 개체 리듬). 잠수가 쉼터를 오가는 때를 같은 시계로 피한다. 없으면 예전 기본 리듬 */
  haul?: HaulTempo;
  obstacles?: readonly Obstacle[];
  feed?: Feed | null;
  /** 다 컸을 때 몸길이 — 치어가 몸길이에 비해 너무 빨리 달리지 않게 빠르기 · 꼬리 박자를 맞춘다. 없으면 지금 몸길이를 다 큰 것으로 본다 */
  adult?: number;
  /** 무리 대장의 몸길이 — 대장과 같은 길을 따라가려면 대장 몸으로 길을 계산해야 한다 */
  leaderLength?: number;
  /** 결과를 여기에 쓴다(매 프레임 새 객체를 안 만든다) */
  out?: Course;
  /** 앞뒤 깊이 배율(tankDeep) — 엔진이 길의 z 에 곱한다. 장애물 · 유리 거리를 월드에서 재는 데 쓴다(없으면 1) */
  deep?: number;
  /** 위로 늘린 배율(tankTall) — 엔진이 길의 y 를 tallY 로 늘린다. 수면 · 몸 두께를 월드에서 맞추는 데 쓴다(없으면 1) */
  tall?: number;
  /** 터널 · 돔(10 · 11단계) */
  hall?: Hall | null;
};
export type Course = {
  x: number; y: number; z: number;
  /** 머리가 향하는 쪽(속도와 같은 단위 · 크기는 상관없다) */
  dx: number; dy: number; dz: number;
  /** 꼬리 박자 — 엔진이 phase += dt·effort 로 쌓는다. 실제 빠르기 ÷ 몸길이를 따른다 */
  effort: number;
  /** 몸 방향이 도는 빠르기(rad/s, +Y 축 기준) — 몸을 C 자로 굽히고 기울이는 데 쓴다 */
  turn: number;
  /** 꼬리를 흔드는 폭(1 = 보통) — 멈춰 떠 있을 땐 작아지고 가슴지느러미만 부친다 */
  amp: number;
  /** 해파리 갓 — 1 펴짐 · -1 오므림. 해파리가 아니면 0 */
  pulse: number;
  /** 0~1 — 엔진이 y 에 ground·(모래 높이 - WORLD.floor) 를 더한다. 바닥 물고기는 1, 모래 위에서 쉬는 거북은 그동안 1 */
  ground: number;
  /** 모래에 내려앉은 뒤 지난 초(모래 먼지 그리기용) — 없으면 -1 */
  puff: number;
  /** 0~1 — 멈춰 떠 있는 정도 */
  hover: number;
  /** 0~1 — 먹이에 몰려 있는 정도(먹이 쪽으로 섞는 무게와 같은 값). 지느러미를 펴는 데 쓴다(glb.fishMotion) */
  feed?: number;
  /** 두족류(habit.ceph) — 물 뿜기 세기(0~1, 뿜는 순간 1 에서 미끄러지며 0) · 외투막이 앞인 정도(0~1, 몸이 돌아선 몫). 없으면 0 */
  jet?: number;
  rev?: number;
  /** 0~1 — 몸을 세운 정도(habit.stand). 엔진이 머리를 위로 돌린다(1 이면 약 80°) */
  stand?: number;
  /** 0~1 — 배를 위로 돌린 정도(수면에 누워 쉬는 해달). 엔진이 몸을 그만큼(π 배) 굴린다 */
  belly?: number;
  /** 0~1 — 땅 위에 두 발로 선 정도(펭귄, 2026-11-26). 엔진(glb.fishMotion)이 몸을 그만큼 세우고 뒤뚱 걷는다 */
  upright?: number;
  /** 네 발로 딛고 있는 몫(0 ~ 1) — 모래사장 · 바위 위의 바다이구아나(habits.fours) */
  fours?: number;
  /** 0~1 — 모래사장 쉼터로 오르는 길에서 물을 나와 모래 위를 기는 몫(2026-11-26). 이 몫만큼은 물가 줄이기 · 물가 막기를 풀어 준다 */
  land?: number;
  /** 뭍에 오르내리는 줄 위에 있는 정도(0 ~ 1, 2026-12-30) — 이 동안은 물가 선(shoreSquash · 몸 자리 다시 지키기)이 몸을 물 쪽으로 밀지 않는다. 줄 자체가 모래 위 · 수면을 따라 지어졌다 */
  pass?: number;
  /** 0~1 — 주둥이를 모래에 박은 정도(habit.forage). 엔진이 머리를 아래로 돌린다(1 이면 약 29°) */
  nose?: number;
  /** 허리를 등 쪽으로 젖힌 정도(재주 loop 동안 화면이 넣는다) */
  arch?: number;
  /** 0~1 — 질주하는 정도(habit.burst). 엔진이 꼬리 쪽에 거품 줄을 남긴다 */
  burst?: number;
  /** 앞발로 하는 일(paws.ts) — 북극곰 · 수달 · 해달. 화면이 매 프레임 채운다 */
  paws?: import("./paws.ts").Paws;
  /** 뭍(수면)에서 잠든 정도 0~1(sleep.ts 의 LAND_SLEEPS) — 자세는 저마다의 움직임 파일이 만든다 */
  sleep?: number;
  /** 네발 움직임(bearcourse → bearmotion) — 앞발 · 뒷발이 땅에 닿은 정도 · 잠수 · 고개 · 냄새 · 몸 털기 */
  gait?: import("./bearcourse.ts").Gait;
  /** 이 길이 평소 내는 가장 빠른 빠르기(월드/초) — 엔진의 몸 단계(fishstep BODY)가 최고 빠르기를 여기서 정한다. 없으면 몸길이로 */
  vtop?: number;
  /** 땅 위 멈춤마다 새로 뽑는 랜덤 동작 씨앗(유진 · 갓파, 2026-12-21) — glb.fishMotion 이 매 멈춤마다 겹치지 않는 랜덤 춤 · 포즈 · 박자 · 좌우를 고른다 */
  actSeed?: number;
};

const TAU = Math.PI * 2;
/** 두 · 세 성분의 길이 — Math.hypot 은 넘침을 막느라 느리고(V8 에서 인자 배열을 만든다) 프레임마다 수천 번 불려 쓰레기를 남겼다(2026-11-12 측정: 11단계 한 프레임 약 0.47MB).
 *  수조 좌표는 수십 안쪽이라 넘칠 일이 없어 제곱근으로 충분하다 */
export const hyp2 = (a: number, b: number) => Math.sqrt(a * a + b * b);
export const hyp3 = (a: number, b: number, c: number) => Math.sqrt(a * a + b * b + c * c);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const clampN = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ease = (x: number) => { const v = clamp01(x); return v * v * (3 - 2 * v); };
const frac = (x: number) => x - Math.floor(x);
/** 0~1 고른 값 — id 와 소금(salt)만으로 정한다 */
const unit = (hash: number, salt: number) => ((Math.imul(hash ^ salt, 2246822519) >>> 0) % 10007) / 10007;
/** 물높이 — 수면은 길 좌표 5.56(엔진이 tallY 로 늘린다). 위로 늘린 수조에서 수면 · 먹이 높이는 월드에서 수면과의 거리를 지킨다 */
export const WATER_TOP = 5.56;
/** tall 배로 늘린 수조에서 '1단계의 y' 와 수면까지 월드 거리가 같은 길 좌표 — tall 1 이면 그대로 */
const nearTop = (y: number, tall: number) => WATER_TOP - (WATER_TOP - y) / tall;
/** smoothstep 의 적분(0~x) — 창 안에서 늦춰진 시간을 닫힌 식으로 구한다 */
const easeArea = (x: number) => x * x * x - (x * x * x * x) / 2;
/** 창 하나(0~1): 오르기 a · 머물기 · 내리기 b */
function bump(s: number, a: number, b: number) {
  if (s <= 0 || s >= 1) return 0;
  if (s < a) return ease(s / a);
  if (s > 1 - b) return ease((1 - s) / b);
  return 1;
}
function bumpArea(s: number, a: number, b: number) {
  const full = 1 - (a + b) / 2;
  if (s <= 0) return 0;
  if (s >= 1) return full;
  if (s < a) return a * easeArea(s / a);
  if (s <= 1 - b) return a / 2 + (s - a);
  return full - b * easeArea((1 - s) / b);
}
let winWeight = 0, winIndex = 0;
/** period 마다 한 번(every=2 면 두 번에 한 번) 오는 dur 초짜리 창 — 지금까지 쌓인 넓이(초)를 돌려준다.
 *  시간을 t - k·넓이 로 늦추면 창 동안만 천천히 가고, 적분이 닫힌 식이라 매 프레임 쌓지 않아도 같은 시각엔 같은 자리다. */
function windows(t: number, period: number, start: number, dur: number, a: number, b: number, every = 1) {
  const l = t + start, n = Math.floor(l / period), s = (l - n * period) / dur;
  const on = every === 1 || (((n % 2) + 2) % 2) === 0;
  const done = every === 1 ? n : Math.floor((n + 1) / 2);
  winWeight = on ? bump(s, a, b) : 0; winIndex = n;
  return dur * (done * (1 - (a + b) / 2) + (on ? bumpArea(s, a, b) : 0));
}

/** 벽 가까이에서 부드럽게 눌러 담는다 — knee 까지는 그대로, 그 뒤로는 lim 에 다가갈 뿐 넘지 않는다(딱 잘라 멈추면 벽에 쌓여 보였다) */
export function softClamp(v: number, knee: number, lim: number) {
  const a = Math.abs(v);
  if (a <= knee) return v;
  const room = Math.max(1e-6, lim - knee);
  return Math.sign(v) * (knee + room * (1 - Math.exp(-(a - knee) / room)));
}
/** 몸 전체가 유리 안에 있게 — 몸이 어느 쪽을 보든 반 길이만큼 안쪽(가로 유리 ±5·scale, 앞뒤 유리 ±3) */
// 2026-12-13 몸 반길이는 월드 크기다 — 예전엔 넓힌 수조에서 반길이까지 배율만큼 곱해(6단계 2.5배) 큰 물고기가 유리에서 몸길이 넘게 떨어진 가운데만 돌았다. 1단계는 그대로
export const roomX = (half: number, scale: number) => Math.max(0.2 * scale, 4.6 * scale - half);
export const roomZ = (half: number, deep = 1) => Math.max(0.12, (2.9 * deep - half) / deep);
export const glassRoom = (half: number, scale: number, deep = 1) => ({ x: roomX(half, scale), z: roomZ(half, deep) });

// 한 번 부를 때 쓰는 값들 — 매 프레임 객체를 새로 만들지 않으려고 모듈에 둔다(단일 스레드)
// cx · cz · rx · zr 은 지금 고리(천천히 떠도는 값까지), bcx · bcz · brx · bzr 은 떠돌기 전 기준 고리 — 어느 쪽으로 비킬지는 기준 고리로만 정한다(시간 따라 안 바뀐다)
const S = { cx: 0, cz: 0, rx: 0, zr: 0, bcx: 0, bcz: 0, brx: 0, bzr: 0, zs: 1, zj: 0, phase: 0, hug: -1, bob: 0, floorY: 0, length: 1, mid: 0, amp: 0, scale: 1, half: 0.5, bodyH: 0.1, yBand: 1,
  kneeX: 1, limX: 1, kneeZ: 1, limZ: 1, deep: 1, tall: 1, minBottom: 0, lane: 0, hash: 0, tx: 1, tz: 0, vf: 2,
  // 경기장 고리(lap) — 곧은 길 반길이 lapX · 양 끝 반원 반지름 lapR(둘 다 월드) · 한 바퀴 길이 lapP. lap 0 이면 타원 고리
  // 돌아다니기(2026-12-13) — 고리 중심이 수조 전체를 천천히 옮겨 다니는 폭(가로 · 앞뒤 길 좌표 · 높이)과 길 위치에 대한 빠르기 · 시작 위상. 0 이면 제자리 고리
  ax: 0, az: 0, ay: 0, rk: 0, rp: 0,
  lap: 0, lapX: 0, lapR: 0, lapP: 1, lapFree: 0 };
const Q = new Float64Array(9); // u-δ · u · u+δ 세 점의 x,y,z

/** 경기장 고리의 유리 여유(월드) */
/** 돔 둘레에 머무는 물고기가 쓰는 방의 몫(10단계 바다만큼) · 그런 물고기의 비율 */
const DOME_RING = 0.77, DOME_NEAR = 0.8;
const LAP_MARGIN = 0.15;
/** 반원(반지름 R) 위에서 몸(반길이 half)의 코끝 · 꼬리 끝이 반원 중심에서 가장 멀리 나가는 거리 — 몸은 반원의 접선으로 누워 있다(√(R² + half²)).
 *  경기장 고리를 도는 종은 옆모습 돌리기를 안 한다(sideon.SIDE_ON 0 — habits.test): 돌리면 반원 끝마다 옆이 넘어가며 몸이 0.3초에 홱 돌고,
 *  넘어가는 동안 몸이 시선(앞뒤)으로 서서 코끝이 앞유리를 뚫었다 */
const lapReach = (R: number, half: number) => Math.sqrt(R * R + half * half);
/** 경기장 고리 중심이 앞뒤로 떠도는 폭(월드) — 반원 위 몸 끝이 앞뒤 유리 안에 남는 만큼(많아야 1.5 — 깊은 수조에서 앞유리까지 쏠리지 않게) */
const lapDriftZ = (gz: number, R: number, half: number) => Math.min(1.5, 0.8 * Math.max(0, gz - Math.sqrt(R * R + half * half)));
/** 장애물 피하기가 힘을 쓰기 시작하는 폭(needOf + 0.45) — 경기장 고리는 이만큼 비켜 두고, 비켜 두면 장애물 피하기를 아예 안 거친다.
 *  피하기(avoid)는 고리 중심에서 뻗은 방향으로 미는 식이라 길쭉한 경기장 고리에선 반원 위 한 자리를 움푹 휘게 해 몸이 홱 돌았다(4 ~ 5 rad/s) */
const LAP_CLEAR = 0.45;
/** 경기장 고리(가운데 · 곧은 길 반길이 X · 반원 반지름 R, 월드)와 장애물 사이 여유(몸이 닿을 높이의 장식 · 바위만 — 터널 · 돔 유리는 낮은 물고기 몫) —
 *  떠도는 동안 줄어드는 반원(0.88 배) · 곧은 길(0.82 배)과 옆으로 떠도는 몫(0.18·X)까지 본 가장 작은 값. needOf 는 S.lap 을 본다 */
function lapGap(obstacles: readonly Obstacle[], floorY: number, R: number, X: number) {
  let g = Infinity;
  for (const o of obstacles) {
    if (o.kind === "hall" || S.minBottom - (floorY + o.h) >= S.yBand) continue;
    const need = needOf(o), oz = o.z * S.deep;
    for (let k = 0; k < 4; k++) {
      const r = k & 1 ? 0.88 * R : R, x = k & 2 ? 0.82 * X : X;
      g = Math.min(g, Math.abs(hyp2(Math.max(0, Math.abs(o.x) - x), oz) - r) - need - 0.18 * X);
    }
  }
  return g;
}
/** 장애물을 비킨 경기장 고리 — 반지름을 먼저 지킨다(양 끝에서 도는 빠르기 = 빠르기 ÷ 반지름). 반지름마다 곧은 길을 줄여 보고(구석 바위는 곧은 길을 줄이면 비켜 간다),
 *  안 되면 반지름을 줄인다(원래의 0.6 배까지). 끝내 안 되면 원래 값(free 0 — 장애물 피하기에 맡긴다). slack 은 앞뒤로 떠돌아도 되는 여유.
 *  장애물 목록 · 물고기 · 수조만으로 정해져 목록마다 한 번만 찾는다 */
const LAPS = new WeakMap<readonly Obstacle[], Map<number, Memo>>(), LAPFIT = { R: 0, X: 0, free: 0, slack: 0 };
function lapFit(obstacles: readonly Obstacle[], floorY: number, R0: number, X0: number) {
  KEY[0] = R0; KEY[1] = X0; KEY[2] = S.deep; KEY[3] = S.half; KEY[4] = S.minBottom; KEY[5] = S.yBand; KEY[6] = floorY; KEY[7] = S.scale; KEY[8] = 0; KEY[9] = obstacles.length;
  const hit = memoOf(LAPS, obstacles, KEY), memo = memoMap;
  if (hit) { LAPFIT.R = hit.v[0]; LAPFIT.X = hit.v[1]; LAPFIT.free = hit.v[2]; LAPFIT.slack = hit.v[3]; return; }
  LAPFIT.R = R0; LAPFIT.X = X0; LAPFIT.free = 0; LAPFIT.slack = Infinity;
  search: for (let R = R0; R >= Math.max(0.5, 0.6 * R0) - 1e-9; R -= 0.05) for (let X = X0; X >= Math.max(0.3, 0.3 * X0) - 1e-9; X -= 0.1) {
    const g = lapGap(obstacles, floorY, R, X);
    if (g >= LAP_CLEAR) { LAPFIT.R = R; LAPFIT.X = X; LAPFIT.free = 1; LAPFIT.slack = g - LAP_CLEAR; break search; }
  }
  memo.set(S.hash, { k: KEY.slice(), v: Float64Array.of(LAPFIT.R, LAPFIT.X, LAPFIT.free, LAPFIT.slack) });
}
/** 경기장 고리 위의 점 — u 한 바퀴(2π)가 곧은 길 → 반원 → 곧은 길 → 반원. 길이를 따라 고르게 간다(타원처럼 끝에서 몰리지 않는다) */
function lapPoint(u: number, i: number) {
  const X = S.lapX, R = S.lapR, PR = Math.PI * R, s = frac(u / TAU) * S.lapP;
  let x: number, z: number;
  if (s < X) { x = s; z = R; }
  else if (s < X + PR) { const a = (s - X) / R; x = X + R * Math.sin(a); z = R * Math.cos(a); }
  else if (s < 3 * X + PR) { x = X - (s - X - PR); z = -R; }
  else if (s < 3 * X + 2 * PR) { const a = (s - 3 * X - PR) / R; x = -X - R * Math.sin(a); z = -R * Math.cos(a); }
  else { x = -X + (s - 3 * X - 2 * PR); z = R; }
  Q[i] = S.cx + x;
  Q[i + 2] = S.cz + (S.zs * z) / S.deep;
}

/** 이쪽에서 한동안 머물다 저쪽으로 건너가는 물결(-1 ~ 1) — 고른 물결(세모)에 고리의 사인을 더하면 다시 가운데에 몰린다(재 보니 57 → 53%). 양쪽에 더 오래 있게 사인을 한 번 더 구부린다 */
const SIDE_K = 1.25, SIDE_N = Math.sin(SIDE_K);
const sway = (a: number) => Math.sin(SIDE_K * Math.sin(a)) / SIDE_N;
/** 고리 중심이 옮겨 다닌 자리 — 길 위치 u 의 함수라 접선(머리 방향)에 그대로 들어간다(옆으로 미끄러지지 않는다). 세 축의 주기가 서로 안 나눠떨어져 같은 길을 되풀이하지 않는다 */
const roamX = (u: number) => S.ax * sway(u * S.rk + S.rp), roamZ = (u: number) => S.az * sway(u * S.rk * 1.382 + S.rp * 2.3 + 1), roamY = (u: number) => S.ay * sway(u * S.rk * 0.723 + S.rp * 3.7 + 2);
/** 돌아다니는 물고기의 장애물 넘기 — 장식 · 터널 · 돔을 옆으로 밀려 돌지 않고 실제 물고기처럼 위로 비스듬히 넘어간다(옆으로 미는 식은 고리 중심이 고정일 때만 이어진다).
 *  장애물마다 올라갈 몫을 4제곱 평균으로 합쳐 여럿이 겹쳐도 길이 꺾이지 않는다 */
function liftOver(i: number, obstacles: readonly Obstacle[], floorTop: number) {
  let sum = 0; const y = Q[i + 1];
  for (let j = 0; j < nCand; j++) {
    const o = obstacles[order[j]], up = floorTop + o.h + S.bodyH + 0.2 / S.tall - y;
    if (up <= 0) continue;
    const W = 2.2 * up * S.tall + 0.8, d = hyp2(Q[i] - o.x, (Q[i + 2] - o.z) * S.deep) - needOf(o);
    if (d >= W) continue;
    const l = up * ease(1 - d / W); sum += l * l * l * l;
  }
  if (sum > 0) Q[i + 1] = Math.min(Math.max(y, nearTop(4.1, S.tall)), y + Math.sqrt(Math.sqrt(sum)));
}

/** 고리 위의 점(장애물 · 벽 처리 전) */
function ringPoint(u: number, i: number) {
  if (S.lap) lapPoint(u, i);
  else {
    Q[i] = S.cx + S.rx * Math.sin(u); Q[i + 2] = S.cz + S.zs * S.zr * Math.cos(u + S.zj);
    if (S.rk) { Q[i] += roamX(u); Q[i + 2] += roamZ(u); }
  }
  Q[i + 1] = S.hug >= 0 ? S.floorY + S.hug * S.length + S.bob * Math.sin(u * 2 + S.phase) : S.mid + S.amp * Math.sin(u * S.vf + S.phase) + (S.ay ? roamY(u) : 0);
}

/** 기준 고리 중심에서 (dx, dz) 쪽 고리 반지름 — 월드에서 잰다(축에 맞춘 타원) */
function ringRadius(dx: number, dz: number) {
  const a = Math.max(1e-3, S.brx), b = Math.max(1e-3, S.bzr * S.deep);
  return 1 / Math.sqrt((dx * dx) / (a * a) + (dz * dz) / (b * b));
}
/** 고리 중심에서 (ex, ez) 쪽으로 유리(무릎)까지의 월드 거리 */
function glassReach(cx: number, czw: number, ex: number, ez: number) {
  const kx = S.kneeX, kz = S.kneeZ * S.deep;
  const tx = ex > 1e-9 ? (kx - cx) / ex : ex < -1e-9 ? (-kx - cx) / ex : Infinity;
  const tz = ez > 1e-9 ? (kz - czw) / ez : ez < -1e-9 ? (-kz - czw) / ez : Infinity;
  return Math.max(0, Math.min(tx, tz));
}
/** 장애물에서 몸 가운데까지 띄울 거리 — 몸이 어느 쪽을 보든(반길이의 0.55 배). 경기장 고리는 몸이 늘 길을 따라 누워 있어 옆으로 몸 반폭(반길이의 0.16 배)만 —
 *  고래상어(반길이 2.6)가 뒷벽 높은 바위 곁을 지날 때 2.3 이나 띄워 곧은 길이 가운데로 휘어 들었다(2026-11-12) */
const needOf = (o: Obstacle) => o.r + S.half * (S.lap ? 0.16 : 0.55) + 0.1;

// 물고기 × 장애물마다 바깥으로 도나(1 · 고리 중심을 품은 '벽'이면 2) · 안쪽으로 지나가나(0) · 아직 안 정했나(-1) — 한 번 부를 때 처음 쓰일 때만 정한다
let decide = new Int8Array(64);
// 이 물고기 고리 근처의 장애물만(바위 · 터널 기둥까지 더해 장애물이 60 개를 넘는다)
let cand = new Int32Array(64), nCand = 0;
function resetDecide(n: number) { if (decide.length < n) decide = new Int8Array(n * 2); decide.fill(-1, 0, n); }

/** 이 물고기가 장애물 k 를 바깥으로 돌아가나 — 기준 고리 · 장애물 · 유리 · 다른 장애물 위치만으로 정한다(물고기 × 장애물마다 하나, 고리 위 점마다 바뀌지 않는다).
 *  2026-11-11 — 예전엔 '바깥으로 돌아 내려앉을 자리가 다른 장식 속인가'를 고리 위 점마다 그 점 방향으로 재서, 점마다 바깥 · 안쪽이 뒤집혀 길이 순간 이동했다(장애물 탓 순간 이동 1,167번 / 2분). */
function outsideOf(k: number, obstacles: readonly Obstacle[], floorTop: number): boolean {
  const known = decide[k];
  if (known !== -1) return known >= 1;
  const o = obstacles[k], D = S.deep, need = needOf(o), needE = need + 0.45;
  const ox = o.x - S.bcx, oz = (o.z - S.bcz) * D, od = hyp2(ox, oz);
  let out: boolean;
  // 터널 · 돔 옆 길(낮은 물고기)은 유리 쪽으로만 — 터널을 건너가는 일이 없다
  if (o.kind === "hall" && S.lane) out = false;
  // 고리 중심이 장애물 곁(안쪽으로 지나갈 틈이 없다) — 바깥으로만. 이런 장애물은 '벽'이라 다른 장애물이 안쪽으로 당겨도 그 너머로는 못 간다(2)
  else if (isWall(od, need, ox, oz)) { decide[k] = 2; return true; }
  // 고리 중심 곁이지만 벽이 아닌 장애물(유리에 붙어 너머로 돌 틈이 없다) — 안쪽(고리 중심 쪽)으로 지나간다. 고리 중심이 장애물 몸 밖이라 장식도 안 뚫는다
  else if (od < needE + 0.15) out = false;
  else {
    const dx = ox / od, dz = oz / od;
    // 장애물이 고리 안쪽에 있고, 그 뒤 유리까지 몸 하나 들어갈 틈이 있으면 바깥으로
    out = ringRadius(dx, dz) > od && glassReach(S.bcx, S.bcz * D, dx, dz) - (od + need) > S.half * 0.8;
    if (out) {
      // 바깥으로 돌아 내려앉을 자리(장애물 쪽 방향의 먼 가장자리)가 다른 장애물 속이면 안쪽으로 지나간다
      const lx = S.bcx + dx * (od + needE), lz = S.bcz * D + dz * (od + needE);
      for (let m = 0; m < obstacles.length; m++) {
        const o2 = obstacles[m];
        if (o2 !== o && S.minBottom < floorTop + o2.h && hyp2(lx - o2.x, lz - o2.z * D) < o2.r + S.half * 0.55) { out = false; break; }
      }
    } else if (ringRadius(dx, dz) > od - needE && glassReach(S.bcx, S.bcz * D, dx, dz) - (od + need) > S.half * 0.8) {
      // 고리가 닿는 장애물인데 안쪽으로 지나갈 틈이 고리 중심을 품은 장애물(벽)에 막혔으면 바깥으로 돈다(2026-11-11 — 가운데 장식 곁을 도는 바닥 물고기가 옆 장식에 고리 중심까지 당겨져 가운데 장식 속에 있었다)
      for (let m = 0; m < obstacles.length; m++) {
        const o2 = obstacles[m];
        if (o2 === o || S.minBottom >= floorTop + o2.h) continue;
        const n2 = needOf(o2) + 0.45, wx = o2.x - S.bcx, wz = (o2.z - S.bcz) * D;
        if (!isWall(hyp2(wx, wz), needOf(o2), wx, wz)) continue;
        const q2 = wx * dx + wz * dz, p2 = Math.abs(wx * dz - wz * dx);
        if (p2 < n2 && od - needE < q2 + Math.sqrt(n2 * n2 - p2 * p2) + 0.1) { out = true; break; }
      }
    }
  }
  decide[k] = out ? 1 : 0;
  return out;
}

/** 고리 중심을 품은 '벽' 장애물인가 — 고리 중심이 장애물 곁(od < need + 0.6)이라 안쪽으로 지나갈 틈이 없어 바깥으로만 돈다.
 *  2026-11-12 — 고리 중심이 장애물 몸(need) 밖이고 장애물 너머가 유리(무릎)에 닿아 돌아갈 자리가 없으면 벽이 아니다: 앞유리에 붙은 장식 곁에 사는
 *  우럭 · 쏘가리 · 꺽지가 그 장식 너머(유리 밖)로 밀렸다가 유리에 눌려 납작해진 길 위에서 가로로만 오가며 머리가 한 프레임에 180° 뒤집혔다
 *  (우럭 4분에 34° 넘게 29번). 그런 장애물은 안쪽(고리 중심 쪽)으로 지나간다 */
function isWall(od: number, need: number, ox: number, oz: number) {
  if (od >= need + 0.6) return false;
  if (od < need || od < 1e-6) return true;
  return glassReach(S.bcx, S.bcz * S.deep, ox / od, oz / od) - (od + need) > 0;
}

// 장애물을 보는 순서 — 기준 고리 중심에서 가까운 것부터(정해진 순서라 고리 위 점마다 바뀌지 않는다)
let order = new Int32Array(64), orderKey = new Float64Array(64);
function sortCandidates(obstacles: readonly Obstacle[], idx: Int32Array, count: number) {
  if (order.length < count) { order = new Int32Array(count * 2); orderKey = new Float64Array(count * 2); }
  for (let j = 0; j < count; j++) { const o = obstacles[idx[j]]; order[j] = idx[j]; orderKey[j] = hyp2(o.x - S.bcx, (o.z - S.bcz) * S.deep) - o.r; }
  // 삽입 정렬(몇십 개) — 같은 거리면 목록 순서
  for (let a = 1; a < count; a++) { const k = order[a], v = orderKey[a]; let b = a - 1; while (b >= 0 && orderKey[b] > v) { order[b + 1] = order[b]; orderKey[b + 1] = orderKey[b]; b--; } order[b + 1] = k; orderKey[b + 1] = v; }
}

/** 장애물 피하기 — 고리 중심에서 그 점으로 난 방향(월드)을 따라 반지름만 줄이거나(장애물 안쪽으로 지나감) 늘린다(바깥으로 돌아감).
 *  어느 쪽으로 돌지는 물고기 · 장애물마다 한 번 정해지고(outsideOf — 바깥으로 돌아 내려앉을 자리가 다른 장애물 속이면 안쪽으로), 장애물 가장자리에서 힘이 0 으로 줄어
 *  길이 끊기거나 순간 이동하지 않는다. 장애물보다 높이 떠 있으면 상관하지 않는다.
 *  2026-11-11 — 한 방향에 장애물이 여럿이면 예전엔 목록 순서대로 한 번씩만 처리해 마지막 것이 이겼다(가운데 장식을 피한 자리가 옆 장식 속이라 바닥 물고기가 가운데 장식 안에 25% 시간 있었다).
 *  이제 기준 고리에서 가까운 장애물부터 두 번 돈다 — 뒤 장애물이 밀어 넣은 자리를 앞 장애물이 다시 본다. 순서가 정해져 있고 하나하나가 이어지는 식이라 길이 끊기지 않는다 */
/** 부드러운 min · max(2차 다항식 섞기 — 두 값이 k 안으로 가까우면 둘을 섞고, 멀면 min · max 그대로). 결과는 늘 min 이하 · max 이상, 차이는 많아야 k/4.
 *  2026-11-12 — 장애물 피하기가 Math.max · Math.min 과 'rho < lim 이면 민다'로 잘라서, 두 한계가 바뀌는 자리마다 길이 꺾였다(모서리 — 머리가 한 프레임에
 *  34° 넘게 튀는 일이 메기 · 둑중개 · 광어에 4분에 26 · 31 · 41번, 2 · 6 · 9단계 합). 꺾이는 자리를 이것으로 바꾸니 0 · 0 · 4번 */
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
/** 피하기 한계를 섞는 폭(월드) — 0.3 은 모서리가 절반쯤 남고, 0.75 부터는 장식 속 시간이 늘었다 */
const AVOID_K = 0.6;
/** 안쪽으로 당길 때 고리 중심에서 남기는 최소 거리 — 부드러운 min 은 한계 밑으로 k/4 까지 내려가서, 고리 중심 바로 곁(방향이 흔들리는 곳)까지 끌려가
 *  큰 크라켄이 한 프레임에 2.6 을 건너뛰었다. 이 바닥도 부드럽게(폭 0.1) 지킨다 */
const AVOID_FLOOR = 0.2, AVOID_FLOOR_K = 0.1;
function avoid(i: number, obstacles: readonly Obstacle[], floorTop: number, idx: Int32Array | null, count: number) {
  const D = S.deep;
  // 벽(고리 중심을 품은 장애물)이 이 방향에서 끝나는 거리 — 안쪽으로 당길 때 이보다 안으로는 안 간다
  let wall = 0, wallCore = 0;
  {
    const px = Q[i] - S.cx, pz = (Q[i + 2] - S.cz) * D, rho = hyp2(px, pz);
    if (rho < 1e-6) return;
    const ex = px / rho, ez = pz / rho;
    for (let j = 0; j < count; j++) {
      const k = idx ? idx[j] : j, o = obstacles[k];
      if (!outsideOf(k, obstacles, floorTop) || decide[k] !== 2) continue;
      const wy = 1 - ease((Q[i + 1] - S.bodyH - (floorTop + o.h)) / S.yBand);
      if (wy <= 0) continue;
      const need = needOf(o), needE = need + 0.45, ox = o.x - S.cx, oz = (o.z - S.cz) * D;
      const q = ox * ex + oz * ez, p = Math.abs(ox * ez - oz * ex);
      if (p >= needE) continue;
      const ww = wy * ease((needE - p) / (needE - need));
      wall = Math.max(wall, (q + Math.sqrt(needE * needE - p * p)) * ww);
      wallCore = Math.max(wallCore, (q + (p < need ? Math.sqrt(need * need - p * p) : 0)) * ww);
    }
  }
  for (let pass = 0; pass < 2; pass++) for (let j = 0; j < count; j++) {
    const k = idx ? idx[j] : j, o = obstacles[k];
    const px = Q[i] - S.cx, pz = (Q[i + 2] - S.cz) * D;
    let rho = hyp2(px, pz);
    if (rho < 1e-6) return;
    // 높이로 풀리는 폭은 몸이 클수록 넓게 — 큰 거북이 장식 높이를 지나 내려앉을 때 옆으로 확 밀리지 않게
    const wy = 1 - ease((Q[i + 1] - S.bodyH - (floorTop + o.h)) / S.yBand);
    if (wy <= 0) continue;
    const need = needOf(o), needE = need + 0.45;
    const ex = px / rho, ez = pz / rho, ox = o.x - S.cx, oz = (o.z - S.cz) * D;
    const q = ox * ex + oz * ez, p = Math.abs(ox * ez - oz * ex);
    if (p >= needE) continue;
    const sE = Math.sqrt(needE * needE - p * p), w = wy * ease((needE - p) / (needE - need));
    // 바깥으로 — 한계(lim)와 지금 거리 중 큰 쪽으로 민다(부드러운 max — 한계에 막 닿는 자리에서 길이 꺾이지 않게)
    if (outsideOf(k, obstacles, floorTop)) { const lim = q + sE, nr = smax(rho, lim, AVOID_K); if (nr - rho > 1e-9) rho += (nr - rho) * w; else continue; }
    // 안쪽으로 — 장애물이 고리 중심 옆쪽으로 비껴 있을수록(q → 0) 힘을 줄인다(q 가 0 을 지날 때 끊기지 않게)
    // 벽과 이 장애물 사이에 틈이 없으면(둘 다 막힘) 두 몸(need) 사이 한가운데 — 어느 한쪽 깊숙이 들어가지 않게
    else { const sC = p < need ? Math.sqrt(need * need - p * p) : 0, K = AVOID_K, lim = smax(smax(AVOID_FLOOR, q - sE, K), smin(wall, 0.5 * (wallCore + q - sC), K), K), wq = w * ease(q / 0.4), nr = smax(smin(rho, lim, K), AVOID_FLOOR, AVOID_FLOOR_K); if (wq > 0 && rho - nr > 1e-9) rho -= (rho - nr) * wq; else continue; }
    Q[i] = S.cx + ex * rho; Q[i + 2] = S.cz + (ez * rho) / D;
  }
}

function contain(i: number) {
  Q[i] = softClamp(Q[i], S.kneeX, S.limX);
  Q[i + 2] = softClamp(Q[i + 2], S.kneeZ, S.limZ);
}

/** 먹이로 가는 길의 한 점을 장애물 옆으로 — 기준 고리 중심 → 먹이 자리(gx, gz) 방향을 길로 보고, 길 위의 장애물은 정해진 쪽(그 장애물이 길의 반대편에 있는 쪽)으로 비켜 지난다.
 *  장애물 가운데에서 바깥으로 미는 식(keepOut)은 길이 장애물 한가운데를 지날 때 미는 쪽이 뒤집혀 순간 이동했다. 터널 · 돔은 keepOut 과 같다. 결과는 P 에 */
function detour(x: number, z: number, y: number, gx: number, gz: number, obstacles: readonly Obstacle[] | undefined, floorTop: number, hall: Hall | null, fallback: number) {
  const D = S.deep, bottom = y - S.bodyH;
  let ux = gx - S.bcx, uz = (gz - S.bcz) * D;
  const ul = hyp2(ux, uz);
  if (ul > 1e-6) { ux /= ul; uz /= ul; } else { ux = 1; uz = 0; }
  const nx = -uz, nz = ux;
  let px = x, pz = z;
  if (obstacles) for (let k = 0; k < obstacles.length; k++) {
    const o = obstacles[k];
    if (o.kind === "hall") continue;
    const wy = 1 - ease((bottom - (floorTop + o.h)) / S.yBand);
    if (wy <= 0) continue;
    const want = needOf(o), rx = px - o.x, rz = (pz - o.z) * D, along = rx * ux + rz * uz, perp = rx * nx + rz * nz;
    const f = 1 - ease((Math.abs(along) - want * 0.7) / (want * 1.3));
    if (f <= 0) continue;
    // 비키는 쪽 — 장애물이 길(고리 중심 → 먹이)의 왼쪽이면 오른쪽으로(정해진 값)
    const side0 = (o.x - S.bcx) * nx + (o.z - S.bcz) * D * nz, side = side0 > 1e-6 ? -1 : side0 < -1e-6 ? 1 : (Math.cos(fallback) < 0 ? -1 : 1);
    const lack = want - side * perp;
    if (lack <= 0) continue;
    const push = lack * f * wy;
    px += nx * side * push; pz += (nz * side * push) / D;
  }
  if (hall && bottom < floorTop + hall.h) {
    const want = hall.r + S.half * 0.55 + 0.1;
    if (hall.kind === "tunnel") { if (Math.abs(px) < want) px = (S.lane || (px < 0 ? -1 : 1)) * want; }
    else { const d = hyp2(px, pz * D); if (d < want) { const ex = d > 1e-3 ? px / d : Math.cos(fallback), ez = d > 1e-3 ? (pz * D) / d : Math.sin(fallback); px = ex * want; pz = (ez * want) / D; } }
  }
  P.x = softClamp(px, S.kneeX, S.limX); P.z = softClamp(pz, S.kneeZ, S.limZ);
}
/** 한 점을 장애물 · 터널 · 돔 밖으로 — 장애물 가운데에서 바깥쪽으로(먹이 자리 · 먹이로 가는 길에 쓴다). pad 만큼 더 띄운다. 결과는 P 에.
 *  터널은 늘 이 물고기 쪽(S.lane, 없으면 x 의 부호)으로 — 가운데(x = 0)에서 좌우가 뒤집히지 않게. y 는 길 좌표 */
const P = { x: 0, z: 0 };
function keepOut(x: number, z: number, y: number, pad: number, obstacles: readonly Obstacle[] | undefined, floorTop: number, hall: Hall | null, fallback: number) {
  const D = S.deep, bottom = y - S.bodyH;
  let px = x, pz = z;
  for (let pass = 0; pass < 2; pass++) {
    if (obstacles) for (let k = 0; k < obstacles.length; k++) {
      const o = obstacles[k];
      if (o.kind === "hall" || bottom >= floorTop + o.h) continue;
      const want = needOf(o) + pad, dx = px - o.x, dz = (pz - o.z) * D, d = hyp2(dx, dz);
      if (d >= want) continue;
      const ux = d > 1e-3 ? dx / d : Math.cos(fallback), uz = d > 1e-3 ? dz / d : Math.sin(fallback);
      px = o.x + ux * want; pz = (o.z * D + uz * want) / D;
    }
    if (hall && bottom < floorTop + hall.h) {
      const want = hall.r + S.half * 0.55 + 0.1 + pad;
      if (hall.kind === "tunnel") {
        if (Math.abs(px) < want) px = (S.lane || (px < 0 ? -1 : 1)) * want;
      } else {
        const d = hyp2(px, pz * D);
        if (d < want) { const ux = d > 1e-3 ? px / d : Math.cos(fallback), uz = d > 1e-3 ? (pz * D) / d : Math.sin(fallback); px = ux * want; pz = (uz * want) / D; }
      }
    }
    px = softClamp(px, S.kneeX, S.limX); pz = softClamp(pz, S.kneeZ, S.limZ);
  }
  P.x = px; P.z = pz;
}

// 길 위치 u(시간 → 길) 계산에 쓰는 값
const U = { speed: 0, phase: 0, rest: 0, hop: 1, dart: 0, hoverP: 0, hoverO: 0, hover: false, moving: 1, hoverW: 0, hoverN: 0, c: 0, breathe: 0, hash: 0, noSand: false, jetShare: 0, bstretch: 1, mam: false, forage: false, ftall: 1, burst: 0, burstO: 0, burstW: 0 };
/** 두족류 — n 번째로 옮겨 가는 것이 물 뿜기인가(물고기마다 · 몇 번째인지로만 정해진다) */
const jetHop = (n: number) => U.jetShare > 0 && unit(U.hash, 911 + (((n % 4999) + 4999) % 4999)) < U.jetShare;
/** n 번째 옮겨 가기 전까지의 물 뿜기 수 — 물 뿜기는 길을 거꾸로 한 칸 가므로 그만큼(두 칸) 뒤에서 다음 걸음을 이어 간다. 물고기마다 앞에서부터 쌓아 둔다 */
const JETS = new Map<string, Int32Array>();
function jetsBefore(n: number) {
  if (n <= 0) return 0;
  const k = U.hash + ":" + U.jetShare;
  let a = JETS.get(k);
  if (!a || a.length <= n) {
    const b = new Int32Array(Math.max(n + 1, (a?.length ?? 0) * 2, 64));
    let start = 1;
    if (a) { b.set(a); start = a.length; }
    for (let i = start; i < b.length; i++) b[i] = b[i - 1] + (jetHop(i - 1) ? 1 : 0);
    if (JETS.size > 400) JETS.clear();
    JETS.set(k, (a = b));
  }
  return a[n];
}
function pathU(t: number) {
  if (U.rest > 0) {
    // 멈춰 있다가 짧게 옮겨 간다 — 쉬는 동안 길의 위치 u 가 그대로라 몸도 그대로다
    const c = (t * U.speed) / U.hop + U.phase;
    const go = (frac(c) - U.rest) / (1 - U.rest);
    U.moving = go > 0 ? Math.sin(Math.min(1, go) * Math.PI) : 0; U.c = c;
    U.hoverW = 0;
    // 물 뿜기는 빠르게 출발해 미끄러지며 선다(1 − (1 − g)³), 기기 · 지느러미는 고르게.
    // 두족류는 물을 뿜으면 외투막 쪽(머리 방향의 반대)으로 나간다 — 몸을 돌리지 않고 길을 거꾸로 한 칸(실제 문어 · 오징어가 그렇다)
    if (U.jetShare > 0) {
      const n = Math.floor(c), base = n - 2 * jetsBefore(n);
      if (jetHop(n)) { const g = Math.min(1, Math.max(0, go)); return (base - (1 - (1 - g) ** 3)) * U.hop; }
      return (base + ease(go)) * U.hop;
    }
    return (Math.floor(c) + ease(go)) * U.hop;
  }
  let tau = t;
  // 거북 — 숨 쉬는 동안(수면) · 모래 위에서 쉬는 동안은 길을 거의 안 간다(2026-11-12 — B.loss 를 구해 놓고 안 써서 모래 위에서도 평소의 63% 빠르기로 미끄러졌다)
  if (U.breathe > 0) { turtleAt(t, U.hash, U.breathe); tau = t - B.loss; }
  if (U.hover) {
    // 가끔 멈춰 떠 있는다 — 그동안 길을 거의 안 간다(가슴지느러미만 부친다)
    tau = t - 0.92 * windows(t, U.hoverP, U.hoverO, 7, 0.3, 0.3);
    U.hoverW = winWeight; U.hoverN = winIndex;
  } else U.hoverW = 0;
  if (U.burst > 0) tau += burstExtra(tau);
  const v = tau * U.speed + U.phase;
  U.moving = 1;
  return v + U.dart * Math.sin(v * 3.1 + U.phase);
}

/** 질주(habit.burst) — 주기마다 BURST_W 초 동안 빠르기가 1 + BURST_K·sin² 배. 늘어난 만큼 길 시계를 앞당긴다(sin² 의 적분 — 닫힌 식). U.burstW 에 지금 세기 */
const BURST_W = 2.6, BURST_K = 0.7;
function burstExtra(t: number) {
  const l = t + U.burstO, n = Math.floor(l / U.burst), r = l - n * U.burst, s = Math.min(r, BURST_W);
  U.burstW = r < BURST_W ? Math.sin((Math.PI * r) / BURST_W) ** 2 : 0;
  return BURST_K * (n * BURST_W * 0.5 + s * 0.5 - (BURST_W / (4 * Math.PI)) * Math.sin((2 * Math.PI * s) / BURST_W));
}

/** 고리 위치 u 를 다시 매긴다 — w > 0 이면 x 끝(sin u = ±1)에서 1 − w 배로 천천히 · 앞뒤 끝에서 1 + w 배로 빨리, w < 0 이면 거꾸로(앞뒤로 긴 고리) */
const RING_WARP = 0.6;
const warpU = (u: number, w: number) => (w ? u + 0.5 * w * Math.sin(2 * u) : u);

/** 거북 — 숨 쉬러 수면(약 5)까지 올라가 잠깐 머물고, 두 번에 한 번은 모래 위에서 쉰다. 무게(0~1)와 늦춘 시간을 돌려준다 */
const B = { breath: 0, sand: 0, loss: 0, forage: 0 };
function turtleAt(t: number, hash: number, period: number) {
  const start = unit(hash, 71) * period;
  // 숨 쉬러 오르내리는 창(22초 — 7초 오르고 11초 내려온다)을 수조 높이만큼 늘인다(2026-11-20 U.bstretch) — 위로 늘린 수조에서 같은 7초에 더 높이 솟아
  //   포유류가 옆으로는 거의 안 가고 곧게 떠올랐다(승강기처럼). 주기(period)도 같이 늘려 창이 겹치지 않게 한다
  const l1 = windows(t, period, start, 22 * U.bstretch, 7 / 22, 11 / 22);
  B.breath = winWeight;
  const l2 = windows(t, period, (start + period / 2) % period, 26, 6 / 26, 6 / 26, 2);
  B.sand = U.noSand ? 0 : winWeight;
  // 포유류는 모래에 거의 닿아서야 길을 멈춘다(2026-12-30) — 내려가는 6초 내내 멈추면 물에 막 들어온 물범이 옆으로는 안 가고 곧게 가라앉았다
  const l3 = U.mam && !U.noSand ? windows(t, period, ((start + period / 2) % period) - 4, 18, 2 / 18, 2 / 18, 2) : l2;
  // 숨 쉬러 오르내리는 동안 길을 멈추는 몫 — 거북은 수면에서 쉬므로 75% 멈춘다. 공기 호흡만 하는 몸(피라루쿠 · 가물치 등, breathOnly)과 포유류(haul — 모래에 쉬는 물범 포함)는
  //   2026-11-20 [사용자: "숨 쉬러 올라갈 때 가파른 것도 고쳐"] 길을 멈추면 옆으로는 안 가고 곧게 솟았다(승강기처럼) — 헤엄치며 비스듬히 오르게 멈추지 않는다
  B.loss = (U.noSand || U.mam ? 0 : 0.75) * l1 + (U.noSand ? 0 : 0.95 * l3);
  // 바닥에서 먹이 찾기(habit.forage) — 숨 쉬는 주기의 1/3 · 2/3 자리에 창 둘. 숨 창(22초 × 늘림)은 주기의 0 ~ 0.3 이라 겹치지 않는다
  //   (주기 = 숨 주기 × 늘림 ≥ 72초 × 늘림, 첫 창은 주기의 1/3 ≥ 24초 × 늘림 뒤 · 창 길이는 아래 FORAGE_RAMP 로 늘림 안에 든다)
  if (U.forage) {
    forageWin(t, period, (start + (period * 2) / 3) % period); const wa = F.w, la = F.loss;
    forageWin(t, period, (start + period / 3) % period);
    B.forage = Math.min(1, wa + F.w); B.loss += la + F.loss;
  } else B.forage = 0;
}
/** 바다코끼리 먹이 찾기 창 하나 — 내려가기(FORAGE_RAMP 초 × 수조 높이) · 모래에서 기기(FORAGE_PLATEAU 초) · 오르기(내려가기와 같은 길이).
 *  2026-11-26 — 처음엔 9초에 내려가며 그동안도 길을 65% 늦춰, 옆으로는 거의 안 가고 61 ~ 82° 로 곧게 가라앉았다(승강기 — 2026-11-20 사용자가 짚은 것과 같다).
 *  이제 길은 모래 위에서만 늦추고(65%) 내려가고 오르는 동안은 2.2배로 헤엄쳐 비스듬히(바다코끼리는 평소 몸길이 0.1배/초로 느리다), 내려가는 시간은 수조 높이만큼 늘린다(닫힌 식 — 같은 시각 = 같은 자리) */
const F = { w: 0, loss: 0 };
const FORAGE_RAMP = 14, FORAGE_PLATEAU = 10;
function forageWin(t: number, period: number, start: number) {
  const R = FORAGE_RAMP * Math.min(3, U.ftall), dur = 2 * R + FORAGE_PLATEAU;
  const outer = windows(t, period, start, dur, R / dur, R / dur); F.w = winWeight;
  const pl = FORAGE_PLATEAU + 2, inner = windows(t, period, (start - (R - 1) + period) % period, pl, 1 / pl, 1 / pl);
  F.loss = 0.65 * inner - 1.2 * Math.max(0, outer - inner);
}

/** 해파리 — 짧게 오므리며(앞 30%) 솟고, 길게 펴면서 천천히 가라앉는다. 갓 모양(1 펴짐 · -1 오므림)과 높이 변화 */
const J = { pulse: 0, rise: 0 };
function jetAt(t: number, period: number, phase: number) {
  const th = frac(t / period + phase);
  const g = th < 0.3 ? (th / 0.3) * 0.5 : 0.5 + ((th - 0.3) / 0.7) * 0.5;
  J.pulse = Math.cos(TAU * g);
  J.rise = th < 0.3 ? ease(th / 0.3) : 1 - ease((th - 0.3) / 0.7);
}

const SURFACE_Y = 5;
/** 잠수(2026-12-16) — 숨 쉬는 동물이 숨과 숨 사이에 바닥 쪽으로 내려갔다 온다(길 좌표로 내려가는 만큼, 0 이하). 예전엔 사는 높이가 중간이라 돌고래 · 범고래 · 바다사자가 아래 40% 에 0 ~ 5% 만 있었다.
 *  숨 창(turtleAt 의 첫 창)과 쉼터를 오가는 동안(haulRest)은 0 이다 — 깊은 데서 바로 숨 쉬러 오르면 곧게 솟는다. 내려가는 깊이는 숨마다 다르고(창이 시작되는 순간 = 0 일 때만 바뀐다),
 *  빠르기 상한(climb) 안에서 다녀올 수 있는 만큼만 내려간다. 시각만의 닫힌 식 */
const V = { id: 0, hash: 0, mid: 0, low: 0, climb: 1, tall: 1, haul: false, tp: undefined as HaulTempo | undefined };
function diveAt(t: number) {
  const period = U.breathe, dur = 22 * U.bstretch * 0.85, l = t + unit(V.hash, 71) * period, n = Math.floor(l / period), gap = period - dur, x = l - n * period - dur;
  if (x <= 0 || V.mid <= V.low) return 0;
  let room = gap, before = x, after = gap - x;
  if (V.haul) { const tp = V.tp; if (tp) haulClock(tp.id, t - tp.lag, tp.per, tp.rest); else haulClock(V.id, t); if (HC.before <= 0 || HC.after <= 0) return 0; room = Math.min(room, HC.span); before = Math.min(before, HC.before); after = Math.min(after, HC.after); }
  const deep = Math.min((V.mid - V.low) * (1 - 0.6 * unit(Math.imul(V.hash ^ (n * 40503), 2654435761) >>> 0, 151)), (V.climb * room * 0.4) / 1.5);
  const ramp = (1.5 * deep) / Math.max(1e-4, V.climb);
  return -deep * ease(before / ramp) * ease(after / ramp);
}
/** 거북 높이 — 숨 쉬러 올라간 몫(b)과 모래 위에서 쉬는 몫(s)을 섞는다(habitCourse 안에서 화살표 함수로 두면 부를 때마다 함수 객체가 생겼다) */
const breathMix = (y: number, b: number, s: number, breathY: number, sandY: number) => { const up = y + (breathY - y) * b; return up + (sandY - up) * s; };
const FEED_END = 16;
/** 먹이 반응 무게 — 헤엄치는 물고기는 곧장 수면으로, 바닥 물고기는 먹이가 바닥에 닿을 즈음. ta 는 다가오는 데 걸리는 초(멀수록 길다 — 2026-11-11 전엔 누구나 1.6초에 달려와 평소의 7배로 돌진했다).
 *  늦게 닿은 물고기도 16초 안에 원래 길로 돌아간다(먹이를 안 준 길과 같아진다) */
function feedWeight(tau: number, floorFish: boolean, delay: number, ta: number) {
  // 돌아가는 것도 멀수록 천천히(다가온 시간과 같은 몫, 3 ~ 6초) — 다 돌아간 뒤에야 16초
  const tb = clampN(ta, 3, 6);
  if (floorFish) { const start = 4.2 + delay, out = Math.min(FEED_END - tb - 0.05, Math.max(12, start + ta + 1.5)); return ease((tau - start) / ta) * (1 - ease((tau - out) / tb)); }
  const out = Math.min(FEED_END - tb - 0.05, Math.max(8, delay + ta + 1.5));
  return ease((tau - delay) / ta) * (1 - ease((tau - out) / tb));
}

/** 고리 근처 장애물만 후보로 — 고리에서 멀거나 늘 그 위로 떠 다니는 장애물은 볼 필요가 없다 */
/** 후보 고르기 · 터널 옆 길 맞추기는 장애물 목록 · 기준 고리만으로 정해진다 — 목록마다 · 물고기마다 한 번 계산해 둔다(무리는 대장 길을 한 프레임에 세 번 부른다).
 *  같은 입력이면 같은 값이라 결과가 바뀌지 않는다(값이 다르면 다시 계산한다) */
type Memo = { k: Float64Array; v: Int32Array | Float64Array };
const CANDS = new WeakMap<readonly Obstacle[], Map<number, Memo>>(), LANES = new WeakMap<readonly Obstacle[], Map<number, Memo>>();
const KEY = new Float64Array(10);
// 방금 memoOf 가 찾은 목록의 표 — 결과를 객체로 묶어 돌려주면 프레임마다 물고기마다 새 객체가 생겼다(2026-11-12). 다음 memoOf 전까지만 쓴다
let memoMap: Map<number, Memo> = new Map();
function memoOf(store: WeakMap<readonly Obstacle[], Map<number, Memo>>, obstacles: readonly Obstacle[], key: Float64Array): Memo | null {
  let m = store.get(obstacles);
  if (!m) { m = new Map(); store.set(obstacles, m); }
  memoMap = m;
  const e = m.get(S.hash);
  if (!e) return null;
  // 값끼리 견준다(every 와 화살표 함수는 부를 때마다 함수 객체를 만든다)
  for (let i = 0; i < key.length; i++) if (e.k[i] !== key[i]) return null;
  return e;
}
function candidatesFor(obstacles: readonly Obstacle[], floorTop: number) {
  KEY[0] = S.bcx; KEY[1] = S.bcz; KEY[2] = S.brx; KEY[3] = S.bzr; KEY[4] = S.deep; KEY[5] = S.half; KEY[6] = S.minBottom; KEY[7] = S.yBand; KEY[8] = floorTop; KEY[9] = obstacles.length;
  const e = memoOf(CANDS, obstacles, KEY), m = memoMap;
  if (e) { nCand = e.v.length; if (order.length < nCand) { order = new Int32Array(nCand * 2); orderKey = new Float64Array(nCand * 2); } order.set(e.v); return; }
  pickCandidates(obstacles, floorTop); sortCandidates(obstacles, cand, nCand);
  m.set(S.hash, { k: KEY.slice(), v: order.slice(0, nCand) });
}
function laneFor(obstacles: readonly Obstacle[], floorY: number, roomZs: number) {
  KEY[0] = S.cx; KEY[1] = S.cz; KEY[2] = S.rx; KEY[3] = S.zr; KEY[4] = S.deep; KEY[5] = S.half; KEY[6] = S.minBottom; KEY[7] = roomZs; KEY[8] = floorY; KEY[9] = obstacles.length;
  const e = memoOf(LANES, obstacles, KEY), m = memoMap;
  if (e) { S.cz = e.v[0]; S.zr = e.v[1]; return; }
  fitLane(obstacles, floorY, roomZs);
  m.set(S.hash, { k: KEY.slice(), v: Float64Array.of(S.cz, S.zr) });
}
function pickCandidates(obstacles: readonly Obstacle[], floorTop: number) {
  if (cand.length < obstacles.length) cand = new Int32Array(obstacles.length * 2);
  // 기준 고리로 고른다(떠도는 고리로 고르면 후보가 시간 따라 바뀌어 길이 튄다). 밀려난 점이 고리 밖으로 나가는 몫까지 넉넉히
  const D = S.deep, reach = S.rk ? Infinity : Math.max(S.brx, S.bzr * D) * 1.25 + S.half + 2.6;
  nCand = 0;
  for (let k = 0; k < obstacles.length; k++) {
    const o = obstacles[k];
    if (S.minBottom > floorTop + o.h + S.yBand) continue;
    if (hyp2(o.x - S.bcx, (o.z - S.bcz) * D) - o.r > reach) continue;
    cand[nCand++] = k;
  }
}

/** 0 ~ 1 → -1 ~ 1, 가운데는 드물게 — 바닥 · 제자리 물고기의 집(고리 폭이 더해져 고르게 뽑으면 가운데가 붐빈다) */
const spreadOut = (u: number) => Math.sign(u - 0.5) * Math.pow(Math.abs(2 * u - 1), 0.55);
/** 앞쪽 물에서 지내는 몫(0 ~ 1) — 길을 재는 몸길이 1.3 아래(약 15cm)는 다, 2 위(약 55cm)는 안 한다. 앞뒤가 좁은 수조(1.6배 아래)는 앞뒤 차이가 작아 안 한다 */
export const frontShare = (length: number, deep: number) => { const a = Math.max(0, Math.min(1, (2 - length) / 0.7)), b = Math.max(0, Math.min(1, deep - 1.6)); return a * a * (3 - 2 * a) * b; };
/** 습성대로 도는 길 — scale 은 넓힌 어항의 가로 배율, floorY 는 평평하다고 친 바닥(실제 모래 높이는 엔진이 ground 만큼 더한다) */
export function habitCourse(id: number, seconds: number, length: number, habit: FishHabit, scale: number, floorY: number, opts?: CourseOptions, adult?: number): Course {
  const hash = Math.imul(id, 2654435761) >>> 0;
  const phase = (hash % 6283) / 1000;
  const half = length / 2;
  const grown = Math.max(0.1, opts?.adult ?? adult ?? length);
  const hall = opts?.hall ?? null, tall = Math.max(1, opts?.tall ?? 1);
  // 돔(2026-12-30) — 11단계 바다를 넓히니 같은 마릿수가 흩어져 돔 안 · 창에서 보이는 물고기가 넷 중 하나쯤 줄었다. 열에 여덟은 10단계만 한 방으로 돔 둘레에 머물고 나머지가 넓은 바다를 다 쓴다
  //   (고리만 줄이면 남는 자리를 더 떠돌아 오히려 흩어진다). 바닥 · 제자리 · 뭍에 오르는 몸은 그대로
  const ring = hall?.kind === "dome" && habit.hug === undefined && !habit.home && !habit.haul && unit(hash, 211) < DOME_NEAR ? DOME_RING : 1;
  scale *= ring;
  const D = Math.max(1, (opts?.deep ?? 1) * ring);
  // 빠르기 — 물고기는 몸이 작을수록 몸길이에 비해 빨리 헤엄치지만 절대 속도는 몸길이의 제곱근쯤으로 준다(헤엄 속도의 상대 성장).
  // 옛 길은 치어와 어른이 같은 속도라 치어가 몸길이로 1.4~3배 빨랐다. 어른(습성표가 맞춘 크기)은 1 그대로.
  const sizeSpeed = Math.max(0.6, Math.min(1.15, Math.sqrt(length / grown)));
  // 한 마리마다 ±15% — 같은 계열도 똑같이 움직이지 않는다
  const own = 1 + 0.15 * (2 * unit(hash, 11) - 1);
  const rest = habit.rest ?? 0;
  U.speed = habit.speed * sizeSpeed * own; U.phase = phase; U.rest = rest; U.hop = habit.hop ?? 1; U.dart = habit.dart ?? 0;
  U.hover = rest === 0 && habit.hug === undefined && !habit.jet && !habit.breathe;
  U.hoverP = 55 + 40 * unit(hash, 23); U.hoverO = unit(hash, 29) * U.hoverP;
  // 거북 숨 쉬는 주기 — 길(pathU)이 쉬는 몫을 빼려면 길보다 먼저 정한다
  U.bstretch = habit.breathe ? Math.min(6, Math.max(1, tall * (habit.haul || habit.breathOnly ? 3 : 1))) : 1;
  U.breathe = habit.breathe ? habit.breathe * (0.9 + 0.25 * unit(hash, 13)) * U.bstretch : 0; U.hash = hash; U.noSand = !!habit.breathOnly; U.mam = !!habit.haul; U.jetShare = habit.ceph === "crawl" ? 0.14 : habit.ceph === "hover" ? 0.5 : 0;
  U.forage = !!habit.forage && !!habit.breathe; U.ftall = tall; U.burst = habit.burst ? habit.burst * (0.85 + 0.3 * unit(hash, 101)) : 0; U.burstO = unit(hash, 103) * U.burst; U.burstW = 0;

  // 어항 밖으로 몸이 나가지 않게 몸길이만큼 안쪽에서 돈다 — 가로 · 앞뒤 모두(옛 길은 앞뒤 폭이 몸길이를 안 봐서 고래상어가 앞 유리를 21% 뚫었다)
  const roomXs = roomX(half, scale) / scale, roomZs = roomZ(half, D);
  const floorHab = habit.hug !== undefined;
  // 바닥 물고기는 한 마리마다 고리 크기가 다르다 — 같은 계열의 고리(lane) 안에서 0.55 ~ 1 배(2026-11-11 — 예전엔 8% 만 달라 같은 계열 광어 둘이 같은 고리를 돌며 겹쳤다)
  const lane = floorHab ? (habit.lane ?? 0.9) * (1 - 0.45 * unit(hash, 5)) : 1;
  const home = !!habit.home;
  // 바닥 물고기는 저마다 사는 구역이 있다(2026-12-13) — 예전엔 모두 수조 한가운데를 중심으로 큰 고리를 돌아 가운데에 겹쳐 있었다. 고리를 줄이고 중심을 수조 전체에 흩는다.
  //   길 위치의 빠르기는 그대로 둬서 바닥 물고기는 조금 더 느긋해진다(옮겨 가는 한 번이 짧다)
  const patch = 1;
  const rx = Math.min(habit.reach * 4.6, roomXs) * lane * patch;
  const zr = Math.min(habit.depth, roomZs) * lane * patch;
  S.cx = home ? spreadOut(((hash >>> 8) % 1000) / 1000) * Math.max(0, roomXs - rx) * scale : 0;
  S.cz = home ? spreadOut(((hash >>> 18) % 1000) / 1000) * Math.max(0, roomZs - zr) : 0;
  // 바닥 물고기의 고리 중심도 조금씩 어긋난다(남는 자리 안에서만)
  if (floorHab && !home && !habit.ceph) { S.cx += spreadOut(unit(hash, 59)) * 0.97 * Math.max(0, roomXs - rx) * scale; S.cz += spreadOut(unit(hash, 61)) * 0.94 * Math.max(0, roomZs - zr); }
  // 두족류(문어)는 수조 가운데 근처 그대로 — 예전 자리로도, 넓게 흩어도 붐빌 때 떨었다(smoothmotion 35 · 29, 한도 25)
  S.rx = rx * scale; S.zr = zr;
  // 앞뒤 흔들림은 가로와 90° 어긋나게(약간만 흔든다) — 옛 식은 id 의 9% 가 가로 · 앞뒤가 같이 움직여 비스듬히 왔다 갔다 하며 180° 뒤집혔다
  S.zs = unit(hash, 3) < 0.5 ? 1 : -1; S.zj = (unit(hash, 7) - 0.5) * 0.6;
  S.phase = phase; S.hug = habit.hug ?? -1; S.bob = habit.bob ?? 0; S.floorY = floorY; S.length = length; S.scale = scale; S.half = half; S.hash = hash; S.lap = 0;
  S.deep = D; S.tall = tall;
  // 몸 두께 · 높이로 풀리는 폭은 월드 크기 — 길 좌표는 위로 늘리기 전이라 tall 로 나눈다
  S.bodyH = (length * 0.16) / tall; S.yBand = (0.5 + length * 0.5) / tall;
  // 큰 물고기는 위아래로 덜 움직인다 — 그대로 두면 고래상어가 거의 수직으로 헤엄친다
  const calm = Math.max(0.3, 1 - Math.max(0, length - 2.5) * 0.3);
  // 위로 늘린 수조에선 윗물 물고기가 늘어난 위쪽도 쓴다 — 수면까지 월드 거리를 1단계와 비슷하게(2026-11-11 — 5단계에서 위 1/3 이 비어 보였다). 1단계는 그대로
  const hi = tall > 1 && !floorHab && !habit.breathe && !habit.jet && habit.hi >= 1.5 ? nearTop(habit.hi, tall) : habit.hi;
  S.mid = (habit.lo + hi) / 2; S.amp = ((hi - habit.lo) / 2) * calm;
  // 포유류(2026-11-20) [사용자: "숨 쉬러 올라갈 때 가파른 것도 고쳐 그런 어색한것들 싹다"] — 높이는 고리 한 바퀴에 두 번 오르내리고(2u) 가로는 한 번 돌아서,
  //   고리 끝(가로 빠르기가 0 에 가까운 곳)에서 몸이 곧게 오르내렸다(실제 크기 수조에서 오르내리는 움직임의 중앙값 50°). 위아래 폭을 고리의 평균 가로 빠르기에 맞춰
  //   가장 가파른 곳이 MAMMAL_CLIMB(약 38°) 안이 되게 줄인다. 가운데 높이는 그대로
  //   2026-11-20 같은 이유로 물속을 헤엄치는 물고기(잉어 · 연어 · 참다랑어 등 — 중앙값 50 ~ 56°)도. 위아래 폭을 줄이기만 하면 수조 위 · 아래가 비어서(잉어 높이 범위 11 → 5),
  //   먼저 높이를 한 바퀴에 한 번만 오르내리게 하고(vf 1 — 기울기가 절반, 범위는 그대로) 그래도 가파른 것만 FISH_CLIMB(약 34°)로 줄인다. 바닥 물고기 · 해파리 · 경기장 고리는 그대로
  S.vf = !floorHab && !habit.jet && !habit.lap ? 1 : 2;
  S.kneeX = roomX(half, scale); S.limX = S.kneeX + 0.15 * scale; S.kneeZ = roomZ(half, D); S.limZ = S.kneeZ + 0.07;
  S.ax = S.az = S.ay = S.rk = 0;
  const minY = floorHab ? floorY + (habit.hug ?? 0) * length - S.bob : habit.breathe ? Math.min(S.mid - S.amp, floorY + length * 0.2) : S.mid - S.amp;
  S.minBottom = minY - S.bodyH;

  // 터널 · 돔(2026-11-11) — 낮게 사는 물고기가 터널 · 돔 속으로 다녔다(터널 수족관에서 바닥 물고기가 시간의 절반을 터널 안에 있었다).
  // 터널: 고리를 터널 한쪽 옆 길로 옮긴다(앞뒤로 긴 고리 — 큰 물고기는 유리 쪽 좁은 길). 돔: 고리 중심이 돔 안이면 장애물 피하기가 돔 둘레로 민다
  S.lane = 0;
  if (hall && S.minBottom < floorY + hall.h && hall.kind === "tunnel") {
    S.lane = S.cx !== 0 ? (S.cx < 0 ? -1 : 1) : unit(hash, 53) < 0.5 ? -1 : 1;
    const inner = hall.r + half * 0.55 + 0.1 + 0.45 + 0.15, outer = S.kneeX, w = Math.max(0.12, Math.min(S.rx, (outer - inner) / 2));
    S.rx = w; S.cx = S.lane * Math.max(Math.min(Math.abs(S.cx), outer - w), inner + w);
    if (inner + w > outer) S.cx = S.lane * Math.max(outer - w, 0);
  }
  const obstacles = opts?.obstacles;
  if (home && obstacles && obstacles.length) placeHome(obstacles, floorY, hall, roomXs, roomZs, rx, zr);
  // 터널 옆 길은 좁아 장식 · 바위를 옆으로 비킬 틈이 없다 — 길에서 막히지 않은 가장 긴 구간에 고리를 앉힌다(2026-11-11 — 터널 옆으로 비켜 앉힌 장식이 바로 이 길 위였다)
  else if (S.lane && obstacles && obstacles.length) laneFor(obstacles, floorY, roomZs);
  // 경기장 고리(2026-11-12) — 앞뒤 반원 반지름은 반원 위 어느 자리에서도 몸 끝이 앞뒤 유리 안인 가장 큰 값(√(R² + 반길이²) ≤ 앞뒤 유리),
  // 곧은 길은 반원 끝의 코끝이 옆 유리 안인 만큼(lapReach). 반지름이 0.5 도 안 나오면(몸이 수조 앞뒤보다 길다) 타원 고리 그대로
  let lapR0 = 0, lapX0 = 0, lapGZ = 0, lapSlack = Infinity;
  if (habit.lap && !floorHab && !home && !S.lane) {
    const gx = 5 * scale - LAP_MARGIN;
    lapGZ = 3 * D - LAP_MARGIN;
    let R = Math.min(habit.depth * D, Math.sqrt(Math.max(0, lapGZ * lapGZ - half * half)));
    // 깊은 수조(앞뒤 2.4배)에선 반원이 옆 유리에 닿아 곧은 길이 없어진다 — 곧은 길이 몸길이의 0.3 배 남을 때까지 반원을 줄인다
    while (R > 0.5 && gx - lapReach(R, half) < 0.6 * half) R -= 0.1;
    let X = Math.min(habit.reach * 4.6 * scale, gx - lapReach(R, half));
    if (R >= 0.5 && X >= 0.3) {
      S.lap = 1;
      // 반원 · 곧은 길이 닿는 높이의 장애물(뒷벽 높은 바위 등)을 반지름을 줄여 비켜 둔다 — 장애물 피하기가 곧은 길을 움푹 휘게 하면 그 자리에서 몸이 홱 돌았다
      LAPFIT.free = 1; LAPFIT.slack = Infinity;
      if (obstacles && obstacles.length) { lapFit(obstacles, floorY, R, X); R = LAPFIT.R; X = LAPFIT.X; }
      S.lapFree = LAPFIT.free; lapSlack = LAPFIT.slack; lapR0 = R; lapX0 = X; S.cx = 0; S.cz = 0; S.rx = X + R; S.zr = R / D;
      // 고리 자체가 유리를 지키므로 무릎은 고리 바깥 끝(+ 고리 중심이 떠도는 몫) — 장애물 피하기가 바깥으로 민 자리만 눌러 담는다(먹이 · 구경 때는 아래에서 옛 무릎으로 섞는다)
      S.kneeX = X + R + 0.05; S.limX = S.kneeX + 0.1; S.kneeZ = (R + Math.min(lapSlack, lapDriftZ(lapGZ, 0.88 * R, half)) + 0.05) / D; S.limZ = S.kneeZ + 0.05 / D;
      // 한 바퀴 빠르기 — 길 위치 u 는 2π 가 한 바퀴라, 순항 빠르기(월드/초)를 한 바퀴 길이로 나눠 u 의 빠르기로(떠도는 크기와 상관없이 늘 같은 값 — 같은 시각 = 같은 자리)
      S.lapX = X; S.lapR = R; S.lapP = 4 * X + TAU * R;
      U.speed = (habit.lap * grown * sizeSpeed * own * TAU) / S.lapP;
    }
  }
  // 돌아다니기(2026-12-13) [사용자: "동물 움직임들이 너무 가운데 몰려있는 현상 … 조금 더 자유롭고 실제와같은 움직임"] — 헤엄치는 종은 모두 수조 한가운데를 중심으로 한 같은 타원을 돌아
  //   바닥 넓이의 20% 인 가운데에 시간의 57% 를 있었다(6단계 전 계열). 고리를 작게 하고, 그 고리의 중심이 수조 끝에서 끝까지 천천히 옮겨 다닌다 — 한 바퀴마다 다른 자리를 지난다.
  //   실제 빠르기는 그대로(고리가 준 만큼 길 위치를 빨리), 중심이 옮겨 가는 빠르기는 고리를 도는 빠르기의 절반 안(뒤로 되감기지 않는다)
  const roams = !home && !floorHab && !S.lap && !habit.ceph; // 두족류는 물을 뿜으며 길을 거꾸로 가서 굽은 길이면 머리가 꺾였다 — 제자리 고리 그대로
  if (roams) {
    const r0 = hyp2(S.rx, S.zr * D), w = 0.3 + 0.14 * unit(hash, 83);
    if (S.lane) { S.zr = Math.min(S.zr, S.kneeZ * 0.5); S.cz = 0; }
    else { S.rx = Math.min(S.rx, Math.max(S.kneeX * w, Math.min(S.kneeX * 0.6, length * 0.7))); S.zr = Math.min(S.zr, Math.max(S.kneeZ * (w + 0.1), Math.min(S.kneeZ * 0.6, (length * 0.7) / D))); S.ax = S.kneeX - S.rx; }
    // 작은 물고기는 앞쪽 물에서(2026-12-30) — 열린 바다는 뒤가 깊어, 카메라에서 유리까지는 11칸인데 한가운데는 30칸이다(9단계). 앞뒤로 고르게 다니면 작은 몸 60% 가 폰에서 15px 도 안 돼 점으로 보였다.
    //   크기(실제 비율)는 그대로 두고 고리 중심이 다니는 앞뒤 폭만 앞으로 옮긴다. 옮긴 만큼은 무리(대장 id)마다 달라 한 장에 다 몰리지 않는다. 터널 · 돔은 사람이 안에 있어 그대로
    const near = hall || S.lane || habit.haul || habit.breathe ? 0 : frontShare(length, D) * (0.42 + 0.33 * unit(hash, 137));
    S.zr *= 1 - 0.5 * near; S.az = S.kneeZ - S.zr;
    if (near > 0) { S.cz += S.az * near; S.az *= 1 - near; }
    const r1 = Math.max(1e-3, hyp2(S.rx, S.zr * D)), q = Math.min(habit.burst ? 1.5 : 2.4, Math.max(1, r0 / r1)); U.speed *= q; U.hop *= q;
    // 중심이 옮겨 가는 빠르기(두 축을 합친 크기)는 고리를 도는 가장 느린 빠르기(타원의 짧은 반지름)의 절반 안 — 넘으면 고리 끝에서 가는 방향이 거꾸로 뒤집혔다(600마리 중 41)
    const small = Math.max(0.05, Math.min(S.rx, S.zr * D));
    S.rk = Math.min(0.17 + 0.06 * unit(hash, 89), (0.5 * small) / (SIDE_K / SIDE_N) / Math.max(1e-3, hyp2(S.ax, S.az * D * 1.382)));
    S.rp = unit(hash, 97) * TAU;
  }
  // 기준 고리 — 어느 쪽으로 비킬지는 이것으로만 정한다
  S.bcx = S.cx; S.bcz = S.cz; S.brx = S.rx; S.bzr = S.zr;
  // 오르내리는 폭 줄이기(위 vf 설명) — 터널 · 돔 · 집 자리는 원래 폭으로 정한 뒤에(줄인 폭으로 정하면 낮게 사는 물고기의 집이 돔 가운데로 갔다). 고리 크기는 정해진 값
  if (S.vf === 1) {
    const full = S.amp, slope = (Math.tan(habit.haul ? MAMMAL_CLIMB : FISH_CLIMB) * (S.rx + S.zr * D) / 2) / tall;
    S.amp = Math.min(S.amp, slope * (roams ? 0.8 : 1));
    // 가파르지 않게 줄인 높이는 천천히 오르내려 채운다 — 사는 높이의 위 · 아래 끝까지 쓴다(사는 높이보다 아래로 0.5 · 위로 0.2 는 이따금)
    if (roams) { const more = habit.breathe || S.lane ? 0 : 0.35; S.mid -= more ? 0.15 : 0; S.ay = Math.min(Math.max(0, full + more * calm - S.amp), (0.3 * slope) / (S.rk * 0.723)); if (!habit.breathe) S.minBottom = S.mid - S.amp - S.ay - S.bodyH - 0.3; }
  }
  // 순항 빠르기 상한(2026-11-20 [사용자: "수조 다른 어색한 움직임도 더 찾아서 고쳐"]) — 고리 빠르기 U.speed 는 각속도라 실제 빠르기는 고리 크기에 비례한다.
  //   수조가 단계마다 커지면서(tiers TANK_SIZE — 6단계 2.5 배) 작은 무리 물고기(제브라다니오 · 송사리 · 테트라 · 몰리)가 큰 고리를 같은 각속도로 돌아
  //   평균 몸길이 4 배/초 · 끝에서 7 배/초로 쉬지 않고 질주했다(6 · 9단계 시간의 20 ~ 27% 가 몸길이 3 배/초 넘음). 고리의 가장 먼 반지름 · 다다르기(dart)를 더한
  //   가장 빠른 순간을 몸길이 CRUISE_LPS 배/초로 묶는다 — 쉬다 옮겨 가는 물고기(rest)와 경기장 고리(lap — 이미 몸길이로 정한다)는 그대로
  if (!S.lap && rest === 0) { const farR = (hyp2(Math.max(S.brx, S.bzr * D), 1.32 * S.rk * Math.max(S.ax, S.az * D * 1.382))) * (1 + 3.1 * U.dart), cap = (CRUISE_LPS * length) / Math.max(1e-3, farR); if (U.speed > cap) U.speed = cap; }

  // 길 위치와 그 빠르기(du/dt) — 수치 미분(닫힌 식이라 같은 시각이면 같다)
  const h = 0.05;
  // 길게 늘어난 고리는 곧은 쪽에서 빨리, 양 끝(돌아서는 곳)에서 천천히 — 같은 빠르기로 돌면 끝의 굽이가 좁아 몸이 제자리에서 휙 돌았다(2026-11-12).
  // 한 바퀴 평균 빠르기는 그대로다(u 를 다시 매길 뿐 — 같은 시각 = 같은 자리). 고리가 둥글면(가로 · 앞뒤 비 1.5 아래) 그대로
  // 경기장 고리는 이미 길이를 따라 고르게 간다(양 끝 반원이 넉넉하다) — 다시 매기지 않는다
  const ringAsp = S.brx / Math.max(1e-3, S.bzr * D), warp = S.lap ? 0 : RING_WARP * (ringAsp >= 1 ? ease((ringAsp - 1.5) / 3) : -ease((1 / ringAsp - 1.5) / 3));
  const u1 = warpU(pathU(seconds + h), warp), u0 = warpU(pathU(seconds - h), warp), u = warpU(pathU(seconds), warp);
  const udot = (u1 - u0) / (2 * h);
  const moving = U.moving, hoverW = U.hoverW, hoverN = U.hoverN, cycle = U.c;
  let diveV = 0; // 깊이 나들이로 오르내리는 빠르기(머리 방향에 넣는다)
  // 같은 고리를 영원히 되풀이하지 않게 — 고리 중심 · 크기가 물고기마다 다른 긴 주기(3 ~ 6분)로 천천히 떠돈다(2026-11-11 — 고래상어는 68.5초마다 몸길이의 2% 안으로 같은 길을 돌았다).
  // 시계는 길 위치(u)로 잰다 — 쉬는 물고기는 쉬는 동안 고리도 그대로다(모래 위에서 미끄러지지 않게)
  {
    const tw = u / Math.max(1e-6, U.speed), pd = 190 + 140 * unit(hash, 67), k = home ? 0.3 : 1;
    // 떠도는 폭은 고리가 유리 안(무릎)에 남는 만큼만 — 큰 고리는 크기만 줄었다 늘었다 한다
    if (S.lap) {
      // 경기장 고리 — 곧은 길 · 반원을 줄였다 늘였다(줄이기만 해서 유리 안), 줄인 만큼만 고리 중심이 옆 · 앞뒤로 떠돈다. 한 바퀴 길이도 따라 바뀐다
      const sx = 1 - 0.18 * (0.5 + 0.5 * Math.sin((tw * TAU) / (pd * 0.83) + phase * 3)), sr = 1 - 0.12 * (0.5 + 0.5 * Math.sin((tw * TAU) / (pd * 1.19) + phase * 5));
      S.lapX = lapX0 * sx; S.lapR = lapR0 * sr; S.lapP = 4 * S.lapX + TAU * S.lapR;
      S.cx = Math.sin((tw * TAU) / pd + phase) * (lapX0 - S.lapX);
      S.cz = (Math.sin((tw * TAU) / (pd * 1.37) + phase * 2) * Math.min(lapSlack, lapDriftZ(lapGZ, S.lapR, half))) / D;
      S.rx = S.lapX + S.lapR; S.zr = S.lapR / D;
    }
    const ax = Math.min(0.35 * scale, Math.max(0, S.kneeX - Math.abs(S.cx) - S.rx)), az = Math.min(0.2, Math.max(0, S.kneeZ - Math.abs(S.cz) - S.zr));
    if (!S.lane && !S.lap && !S.rk) S.cx += Math.sin((tw * TAU) / pd + phase) * ax * k;
    if (!S.lane && !S.lap && !S.rk) S.cz += Math.sin((tw * TAU) / (pd * 1.37) + phase * 2) * az * k;
    // 헤엄치는 물고기는 사는 높이도 조금 떠돈다(고리가 유리를 꽉 채운 큰 물고기는 이것과 크기만 달라진다)
    if (!floorHab && !habit.breathe && !habit.jet) S.mid += Math.sin((tw * TAU) / (pd * 0.71) + phase * 7) * 0.3 * k;
    // 깊이 나들이(2026-12-14 · 2026-12-16 다시) [사용자: "물고기들이 움직임도 다 거의 윗부분에서만 하잖아 … 자유롭게좀"] — 처음엔 무리 짓는 작은 물고기만 내려가게 해서,
    //   포유류 · 펭귄 · 상어 · 개복치가 많은 수조(9단계 50마리)는 쉼터 + 위 40% 에 시간의 54% · 아래 40% 에 17% 그대로였다. 이제 물속을 헤엄치는 종은 모두 바닥 가까이 ~ 수면 아래를 오간다.
    //   수면에만 사는 종(사는 높이 아래 끝 2 이상 · 아로와나 · 학공치) · 바닥 · 해파리 · 두족류 · 경기장 고리 · 터널 옆 길은 그대로
    if (roams && !habit.jet && !S.lane && (habit.breathe || habit.lo < 2)) {
      const swing = (habit.stand ? 1.2 : 0.75) * (S.amp + S.ay) + S.bodyH + (half * (habit.stand ? 0.7 : 0.3)) / tall, hallTop = hall ? floorY + hall.h + 0.4 / tall + 0.25 * (S.amp + S.ay) : -Infinity; /* 지붕에서 띄우는 틈은 월드로 0.4(2026-12-30 — 길 좌표 0.4 는 높은 수조에서 1.07 이었다) */
      // 바닥에서 띄우는 거리는 월드로(1단계는 예전 나들이와 같은 2.4 — 흔한 물고기가 모래까지 내려가지 않는다). 높은 수조일수록 바닥 가까이
      const low = Math.max(floorY + Math.max(0.5, (habit.breathe ? 1.5 : 2.4) / tall), hallTop) + swing, high = nearTop(4, tall) - swing;
      const climb = (0.5 * Math.tan(habit.haul ? MAMMAL_CLIMB : FISH_CLIMB) * U.speed * (S.brx + S.bzr * D) * 0.5 * (1 - rest) * (rest ? 0.5 : 1)) / tall; // 오르내리는 빠르기 상한(길 좌표/초) — 쉬엄쉬엄 가는 몸은 멈춘 채 떠오르지 않게 더 천천히
      if (high > low) {
        S.minBottom = Math.min(S.minBottom, low - S.amp - S.ay - S.bodyH);
        if (habit.breathe) {
          V.id = id; V.hash = hash; V.mid = S.mid; V.low = low; V.climb = climb; V.tall = tall; V.haul = !!habit.haul; V.tp = opts?.haul;
          const dive = diveAt(seconds); diveV = (diveAt(seconds + h) - diveAt(seconds - h)) / (2 * h);
          S.mid += dive;
        } else {
          const base = (habit.lo + hi) / 2, lowMid = floorY + 0.3 * (WATER_TOP - floorY), highMid = floorY + 0.6 * (WATER_TOP - floorY);
          if (habit.school && tall < 2.4) {
            // 낮은 수조의 무리 물고기는 2026-12-14 나들이 그대로 — 2 ~ 3.5분에 한 번 반대쪽 물까지 갔다 온다
            const P = 120 + 90 * unit(hash, 141), want = base > highMid ? Math.max(lowMid, floorY + 2.4 + S.amp + S.ay + S.bodyH) : base < lowMid ? highMid : S.mid;
            const cap = (climb * tall * P) / (2.6 * Math.PI), D0 = Math.max(-cap, Math.min(cap, want - S.mid)) * (0.8 + 0.2 * unit(hash, 143)), at = (s: number) => ease((0.5 - 0.5 * Math.cos((s * TAU) / P + phase * 11) - 0.5) / 0.5);
            S.mid += D0 * at(seconds); diveV = (D0 * (at(seconds + h) - at(seconds - h))) / (2 * h);
          } else {
            // 윗물 종은 위에 · 아랫물 종은 아래에 조금 더 오래(skew) — 사는 높이의 순서는 남는다
            const A = (high - low) / 2, skew = 0.7 * Math.max(-1, Math.min(1, ((habit.lo + hi) / 2 - (low + high) / 2) / A)), P = Math.max(120 + 90 * unit(hash, 141), (TAU * A * 1.41 * (1 + 0.5 * Math.abs(skew))) / Math.max(1e-4, climb));
            const th = (seconds * TAU) / P + phase * 11, f2 = phase * 5, K = 0.85, f = 0.5 + (Math.sin(th) + 0.3 * Math.sin(2.3 * th + f2)) / 2.6;
            S.mid += (low + 2 * A * (f + skew * f * (1 - f)) - S.mid) * K;
            diveV = K * 2 * A * (1 + skew * (1 - 2 * f)) * ((Math.cos(th) + 0.69 * Math.cos(2.3 * th + f2)) / 2.6) * (TAU / P);
          }
        }
      }
    }
    if (!S.lane && !S.lap) S.rx *= 1 - 0.18 * k * (0.5 + 0.5 * Math.sin((tw * TAU) / (pd * 0.83) + phase * 3));
    if (!S.lap) S.zr *= 1 - 0.18 * k * (0.5 + 0.5 * Math.sin((tw * TAU) / (pd * 1.19) + phase * 5));
  }
  if (obstacles && obstacles.length) { resetDecide(obstacles.length); candidatesFor(obstacles, floorY); } else nCand = 0;

  // 세 점(u-δ, u, u+δ) — 장애물 · 벽을 거친 길의 접선과 휘는 정도까지 구한다
  const d = 0.02;
  ringPoint(u - d, 0); ringPoint(u, 3); ringPoint(u + d, 6);
  // 고리 자체의 접선(장애물 · 구경 · 먹이 전, 월드) — 무리가 대장이 멈춰 있을 때 자리를 잡는 방향
  S.tx = Q[6] - Q[0]; S.tz = (Q[8] - Q[2]) * D;
  let yT = 0, vyT = 0, ground = floorHab ? 1 : 0;
  if (habit.breathe) {
    const period = U.breathe;
    turtleAt(seconds + h, hash, period); const bp = B.breath, sp = B.sand, fp = B.forage;
    turtleAt(seconds - h, hash, period); const bm = B.breath, sm = B.sand, fm = B.forage;
    turtleAt(seconds, hash, period);
    const sandY = floorY + length * 0.2;
    // 숨 쉬는 높이는 월드의 수면에서 잰다 — 위로 늘린 수조에서 수면보다 1.3 넘게 아래에서 멈췄다(2026-11-11). 1단계는 그대로(5 - 몸길이 × 0.12)
    const breathY = nearTop(SURFACE_Y - Math.max(0, length * 0.12), tall);
    // 바닥에서 먹이 찾기 — 몸 중심을 모래 위 몸길이 0.3 으로(주둥이를 29° 숙이면 코끝이 모래에 닿고 엄니 끝만 모래를 판다)
    const forageY = floorY + length * 0.3;
    for (let i = 1; i < 9; i += 3) { const v = breathMix(Q[i], B.breath, B.sand, breathY, sandY); Q[i] = v + (forageY - v) * B.forage; }
    const mixP = breathMix(Q[4], bp, sp, breathY, sandY), mixM = breathMix(Q[4], bm, sm, breathY, sandY);
    vyT = (mixP + (forageY - mixP) * fp - (mixM + (forageY - mixM) * fm)) / (2 * h) + diveV * (1 - B.breath) * (1 - B.sand) * (1 - B.forage);
    ground = Math.max(B.sand, B.forage);
  } else if (diveV) vyT = diveV;
  else if (habit.jet) {
    const p = unit(hash, 17);
    jetAt(seconds + h, habit.jet, p); const rp = J.rise;
    jetAt(seconds - h, habit.jet, p); const rm = J.rise;
    jetAt(seconds, habit.jet, p);
    yT = J.rise * 0.22; vyT = ((rp - rm) * 0.22) / (2 * h);
    for (let i = 1; i < 9; i += 3) Q[i] += yT;
  }
  // 장애물을 비켜 둔 경기장 고리는 피하기를 안 거친다(lapFit)
  if (nCand && !(S.lap && S.lapFree)) for (let i = 0; i < 9; i += 3) if (S.rk && !S.lane) liftOver(i, obstacles!, floorY); else avoid(i, obstacles!, floorY, order, nCand);
  for (let i = 0; i < 9; i += 3) contain(i);

  let x = Q[3], y = Q[4], z = Q[5];
  // 접선(u 로 미분) · 두 번 미분 — 몸이 도는 빠르기(turn)
  const tx = (Q[6] - Q[0]) / (2 * d), ty = (Q[7] - Q[1]) / (2 * d), tz = (Q[8] - Q[2]) / (2 * d);
  const ax = (Q[6] - 2 * Q[3] + Q[0]) / (d * d), az = (Q[8] - 2 * Q[5] + Q[2]) / (d * d);
  const txz = hyp2(tx, tz);
  let turn = txz > 1e-6 ? ((tz * ax - tx * az) / (txz * txz)) * udot : 0;
  if (!Number.isFinite(turn)) turn = 0;
  turn = Math.max(-3, Math.min(3, turn));
  // 실제 빠르기(초당) — 머리 방향은 멈춰 있어도 길의 접선을 따른다
  const spXZ = txz * Math.abs(udot);
  const tilt = habit.tilt ?? 0.36;
  const vy = ty * udot + vyT;
  const ux = txz > 1e-9 ? tx / txz : 1, uz = txz > 1e-9 ? tz / txz : 0;
  const lead = Math.max(spXZ, 0.05);
  let hx = ux * lead, hz = uz * lead, hy = vy * tilt;

  // 장식 구경 — 멈춰 떠 있는 동안 가까운 장식 하나에 다가가 들여다본다(그쪽을 본다). 바위 · 터널 · 돔은 구경하지 않는다(장식은 목록 앞쪽에 있다)
  let nDecor = 0;
  if (obstacles) while (nDecor < obstacles.length && (obstacles[nDecor].kind ?? "decor") === "decor") nDecor++;
  if (nDecor && hoverW > 0) {
    const o = obstacles![(Math.imul(hash ^ (hoverN * 40503), 2654435761) >>> 0) % nDecor];
    const top = floorY + o.h;
    if (habit.lo < top + 0.8) {
      // 월드에서 잰다(깊은 수조에서 앞뒤로 늘어난 거리)
      const ox = x - o.x, oz = (z - o.z) * D, od = hyp2(ox, oz) || 1e-6;
      // 들여다보는 자리는 장식마다 하나(어항 앞 가운데 쪽) — 물고기 쪽 방향으로 잡으면 장식 위를 지날 때 방향이 뒤집혀 반대편으로 순간 이동했다.
      // 그쪽에 이미 와 있을 때만 다가간다(장식을 뚫고 가로지르지 않게)
      const vx0 = -o.x * 0.35, vz0 = (2 - o.z) * D, vl = hyp2(vx0, vz0) || 1, vx = vx0 / vl, vz = vz0 / vl;
      // 들여다보는 쪽으로 얼마나 나와 있나(거리 그대로 — 방향으로 나누면 장식 바로 위에서 값이 튄다)
      const facing = ox * vx + oz * vz;
      const stand = o.r + half + 0.25, far = od - stand;
      const gx = o.x + vx * stand, gz = o.z + (vz * stand) / D, gy = Math.max(habit.lo, Math.min(habit.hi, top * 0.5 + floorY * 0.5 + 0.3));
      // 들여다보는 자리가 다른 장애물(장식 · 바위 · 터널 · 돔) 속이면 안 간다(2026-11-11 — 가운데 돌 앞자리가 구석 장식 안이라 광어 · 메기가 그 장식에 박혀 쉬었다)
      let blocked = !!(hall && gy - S.bodyH < floorY + hall.h && (hall.kind === "tunnel" ? Math.abs(gx) < hall.r + half * 0.55 + 0.1 : hyp2(gx, gz * D) < hall.r + half * 0.55 + 0.1));
      for (let k = 0; k < obstacles!.length && !blocked; k++) {
        const o2 = obstacles![k];
        if (o2 !== o && gy - S.bodyH < floorY + o2.h && hyp2(gx - o2.x, (gz - o2.z) * D) < o2.r + half * 0.55 + 0.1) blocked = true;
      }
      const w = blocked ? 0 : hoverW * (1 - ease((far - 3) / 2)) * ease(facing / (stand * 0.8));
      if (w > 0) {
        x += (gx - x) * w; z += (gz - z) * w; y += (gy - y) * w;
        hx += (-vx * 0.3 - hx) * w; hz += ((-vz * 0.3) / D - hz) * w; hy *= 1 - w;
      }
    }
  }

  // 먹이 — 수면의 먹이 쪽으로 몰려와 이리저리 채고, 바닥 물고기는 가라앉은 먹이를 바닥에서 쫓는다. 끝나면 원래 길로 부드럽게 돌아간다
  // 평소 가장 빠른 빠르기(월드, 초당) — 먹이에 달려갈 때도 이것의 1.8배 안에서(2026-11-11)
  const vTop = Math.max(0.15, U.speed * hyp2(hyp2(Math.max(S.brx, S.bzr * D), 1.32 * S.rk * Math.max(S.ax, S.az * D * 1.382)), S.vf * S.amp * tall) * (rest > 0 ? 1.6 / Math.max(0.15, 1 - rest) : 1 + 3.1 * U.dart)) * (U.burst > 0 ? 1 + BURST_K : 1);
  // feedTurn — 머리가 먹이 쪽으로 돈 정도(아래 방향 섞기와 같은 값) — 경기장 고리의 유리 무릎을 섞는 데 쓴다
  let feedW = 0, feedTurn = 0;
  const feed = opts?.feed;
  if (feed && habit.feeds !== false && seconds >= feed.t && seconds - feed.t < FEED_END) {
    const tau = seconds - feed.t, floorFish = floorHab, delay = 0.2 + 0.9 * unit(hash, 31);
    const orbit = 0.45 + 0.25 * unit(hash, 43), fp = phase * 1.3, away = unit(hash, 47) * TAU;
    // 먹이 둘레에서 맴돌 자리 — 물고기마다 · 먹이마다 정해진 한 자리. 장식 · 바위 · 터널 · 돔 속이면 밖으로 옮긴다(2026-11-11 — 먹이를 가운데 주면 바닥 물고기가 돔 속으로 달려갔다)
    const gy0 = floorFish ? floorY + (habit.hug ?? 0) * length + 0.15 : nearTop(Math.min(3.4, 4.2 - length * 0.25), tall);
    keepOut(feed.x + (unit(hash, 37) - 0.5) * 1.6, (unit(hash, 41) - 0.5) * 1.8, gy0 - 0.15, orbit, obstacles, floorY, hall, away);
    const g0x = P.x, g0z = P.z;
    // 다가오는 시간 — 멀수록 오래 걸린다. 가까운 물고기는 예전처럼 1.6초
    const dist = hyp2(Math.hypot(g0x - S.bcx, (g0z - S.bcz) * D) + Math.max(S.brx, S.bzr * D) + Math.max(S.ax, S.az * D), floorFish ? 0 : (Math.abs(gy0 - S.mid) + S.amp) * tall);
    // 다가오는 빠르기는 평소 가장 빠른 빠르기의 1.3배까지 — 먹이 둘레를 맴도는 몫(0.4배)을 더해도 1.8배 안
    const need = (1.5 * dist) / (1.3 * vTop), ta = clampN(need, floorFish ? 2.5 : 1.6, 7);
    // 너무 멀고 느리면 먹이가 사라지기 전에 닿지 못한다 — 갈 수 있는 만큼만 다가간다(빠르기 상한을 지킨다)
    const reach = Math.min(1, 7 / need);
    feedW = feedWeight(tau, floorFish, delay, ta) * reach;
    const dw = ((feedWeight(tau + h, floorFish, delay, ta) - feedWeight(tau - h, floorFish, delay, ta)) / (2 * h)) * reach;
    if (feedW > 0 || dw !== 0) {
      // 먹이 둘레를 맴도는 빠르기도 그 물고기 빠르기에 맞춘다(느린 물고기가 먹이 둘레만 빙빙 빨리 돌지 않게)
      const om = Math.min(2.3, (0.4 * vTop) / orbit), bob = floorFish ? 0.1 : 0.25, omY = Math.min(3.7, (0.3 * vTop) / bob);
      const gx = g0x + orbit * Math.sin(tau * om + fp), gz = g0z + (orbit * Math.cos(tau * om + fp)) / D;
      const gy = gy0 + bob * Math.sin(tau * omY + fp);
      const vgx = orbit * om * Math.cos(tau * om + fp), vgz = (-orbit * om * Math.sin(tau * om + fp)) / D, vgy = bob * omY * Math.cos(tau * omY + fp);
      const hx0 = hx, hz0 = hz;
      hx = hx * (1 - feedW) + vgx * feedW + dw * (gx - x); hz = hz * (1 - feedW) + vgz * feedW + dw * (gz - z); hy = hy * (1 - feedW) + (vgy * feedW + dw * (gy - y)) * Math.max(tilt, 0.3);
      // 다 먹고 돌아설 때 거의 멈추는 순간 머리가 한 프레임에 뒤집혔다(87 rad/s) — 느려질수록 먹이 쪽 옆으로 비스듬히 돌아선다(물고기마다 정해진 쪽)
      const gdx = gx - x, gdz = (gz - z) * D, gl = hyp2(gdx, gdz), sp = hyp2(hx, hz * D), vmin = Math.max(0.05, vTop * 0.25);
      if (gl > 1e-6 && sp < vmin * 3) {
        // 먹이에 끌리는 만큼만(먹이 반응이 막 시작될 땐 0 — 멈춰 떠 있던 물고기 머리가 한 프레임에 돌지 않게)
        const k = (1 - ease(sp / (vmin * 3))) * vmin * 1.5 * ease(feedW * 3 + Math.abs(dw) * 2) * (unit(hash, 71) < 0.5 ? -1 : 1);
        hx += (-gdz / gl) * k; hz += (gdx / gl / D) * k;
      }
      // 먹이에 끌리는 정도만큼 원래 머리 방향에서 먹이 쪽 방향으로 돌린다(방향끼리 섞는다 — 벡터로 섞으면 먹이가 끝날 때 0 을 지나며 뒤집혔다)
      {
        const sF = ease(Math.min(1, feedW * 3 + Math.abs(dw) * 2)); feedTurn = sF;
        const a0 = Math.atan2(hz0 * D, hx0), a1 = Math.atan2(hz * D, hx);
        let da = a1 - a0; da -= Math.round(da / TAU) * TAU;
        const ang = a0 + da * sF, mag = hyp2(hx0, hz0 * D) + (hyp2(hx, hz * D) - hyp2(hx0, hz0 * D)) * sF;
        hx = Math.cos(ang) * mag; hz = (Math.sin(ang) * mag) / D;
      }
      if (hall && hall.kind === "dome" && S.minBottom < floorY + hall.h) {
        // 돔 둘레를 돌아서 간다 — 돔 가운데 둘레의 각도 · 거리로 섞는다(곧게 섞으면 반대편 물고기가 돔을 가로질렀다).
        // 먹이와 정반대 쪽에선 어느 쪽으로 돌지 정할 수 없어 덜 다가간다(그 자리에선 안 움직이니 뒤집혀도 튀지 않는다)
        const a0 = Math.atan2(z * D, x), a1 = Math.atan2(gz * D, gx), r0 = hyp2(x, z * D), r1 = hyp2(gx, gz * D);
        let da = a1 - a0; da -= Math.round(da / TAU) * TAU;
        const wf = feedW * (1 - ease((Math.abs(da) - 0.75 * Math.PI) / (0.25 * Math.PI))), ang = a0 + da * wf, rad = r0 + (r1 - r0) * wf;
        // 돔보다 높이 떠 있으면(수면의 먹이로 가는 물고기) 곧게 — 높이에 따라 부드럽게 섞는다
        const yNow = y + (gy - y) * feedW, wd = 1 - ease((yNow - S.bodyH - (floorY + hall.h)) / S.yBand);
        const lx = x + (gx - x) * feedW, lz = z + (gz - z) * feedW;
        x = lx + (Math.cos(ang) * rad - lx) * wd; z = lz + ((Math.sin(ang) * rad) / D - lz) * wd; y = yNow;
      } else { x += (gx - x) * feedW; y += (gy - y) * feedW; z += (gz - z) * feedW; }
      turn *= 1 - feedW;
      // 먹이로 가는 길도 장식 · 바위 · 터널 · 돔을 뚫지 않는다 — 장애물 옆으로 비켜 돌아간다(비키는 쪽은 고리 중심 · 먹이 자리로 정해져 가는 동안 안 바뀐다)
      if (feedW > 0) { detour(x, z, y, g0x, g0z, obstacles, floorY, hall, away); const k = ease(feedW * 3); x += (P.x - x) * k; z += (P.z - z) * k; }
    }
  }
  if (feedW > 0 || hoverW > 0) {
    // 경기장 고리의 무릎은 '몸이 고리를 따라 누웠을 때'만 맞다 — 먹이 · 장식 구경으로 고리를 벗어나면 고리 접선 방향의 무릎(몸 끝이 유리 안:
    // |x| + 반길이·|접선 가로 성분|, |z| + 반길이·|접선 앞뒤 성분| — 고리 위에선 고리보다 바깥이라 안 건드린다)을 머리가 먹이 쪽으로 돈 만큼(feedTurn)
    // '어느 쪽을 보든' 무릎으로 섞는다. 지금 머리 방향으로 재면 먹이 둘레를 맴돌며 머리가 빙빙 도는 동안 무릎도 같이 돌아 몸이 한 프레임에 0.3 ~ 0.5 씩 끌렸다
    let kx = S.kneeX, lx = S.kneeX + 0.15 * scale, kz = S.kneeZ, lz = S.kneeZ + 0.07;
    if (S.lap) {
      const tl = hyp2(S.tx, S.tz) || 1, ux = Math.abs(S.tx) / tl, uz = Math.abs(S.tz) / tl;
      lx = 5 * scale - LAP_MARGIN - half * (ux + (1 - ux) * feedTurn); kx = lx - 0.1;
      lz = (3 * D - LAP_MARGIN - half * (uz + (1 - uz) * feedTurn)) / D; kz = lz - 0.07 / D;
    }
    x = softClamp(x, kx, lx); z = softClamp(z, kz, lz);
  }
  y = Math.max(floorY - 0.05, Math.min(habit.breathe ? nearTop(SURFACE_Y + 0.1, tall) : nearTop(4.25, tall), y));

  // 꼬리 박자 — 실제 빠르기 ÷ 몸길이를 따른다(스트루할 수: 박자 ∝ 빠르기/몸길이). 치어는 같은 빠르기에도 더 바쁘게, 급하게 돌면 빨라진다
  const pace = habit.pace ?? 1;
  const tailSize = Math.max(0.8, Math.min(1.6, Math.sqrt(grown / Math.max(0.1, length))));
  const meanSpeed = Math.max(1e-3, Math.sqrt((S.rx * S.rx + S.zr * S.zr) / 2) * U.speed);
  const ratio = Math.min(2, spXZ / meanSpeed);
  let effort: number, amp: number;
  if (habit.jet) { effort = pace; amp = 1; }
  else if (rest > 0) { effort = pace * tailSize * ((habit.idle ?? 0.06) + moving); amp = 0.2 + 0.8 * moving; }
  else { effort = pace * tailSize * (0.4 + 0.6 * ratio) + pace * 0.3 * Math.min(2, Math.abs(turn)); amp = Math.max(0.2, Math.min(1.3, 0.25 + 0.75 * ratio)); }
  if (feedW > 0) { effort += (pace * tailSize * 1.8 - effort) * feedW; amp += (1.15 - amp) * feedW; }
  // 거북 — 모래 위에서 쉬는 동안 지느러미를 거의 안 젓고(effort · amp), 수면에서 숨 쉬는 동안은 천천히 젓는다. turtle.ts 가 amp · ground · hover 를 읽는다
  let turtleRest = 0;
  if (habit.breathe) { turtleAt(seconds, hash, U.breathe); turtleRest = Math.max(B.sand, B.breath * 0.6); effort *= 1 - 0.85 * B.sand - 0.35 * B.breath * (1 - B.sand); amp += (0.12 - amp) * B.sand; amp += (0.5 - amp) * B.breath * (1 - B.sand); }

  // 바닥 물고기가 옮겨 갔다 내려앉은 뒤 지난 시간 — 엔진이 모래 먼지를 그린다
  let puff = -1;
  if (rest > 0 && floorHab) {
    const age = frac(cycle) / Math.max(1e-6, U.speed / U.hop);
    if (age < 2.5) puff = age;
  }

  // 거의 멈췄을 때 머리 방향이 0 을 지나며 한 프레임에 뒤집히지 않게 — 아주 작아지면 고리 쪽(접선과 그 옆 사이, 물고기마다 정해진 쪽)으로 조금 기운다
  {
    const hm = hyp2(hx, hz * D), floor = 0.04;
    if (hm < floor) {
      const tl = hyp2(S.tx, S.tz) || 1, sd = unit(hash, 73) < 0.5 ? -1 : 1, bx = (S.tx - sd * S.tz) / tl, bz = (S.tz + sd * S.tx) / tl, k = (floor - hm) * 0.7;
      hx += bx * k; hz += (bz * k) / D;
    }
  }
  // 두족류 — 물 뿜기 전엔 몸을 돌려 외투막을 앞으로(쉬는 끝 12%), 뿜고 미끄러진 뒤 천천히 다시 팔 쪽으로. 문어는 뿜으며 바닥에서 떠오른다
  let jet = 0, rev = 0;
  if (habit.ceph && rest > 0) {
    const f = frac(cycle), go = (f - rest) / (1 - rest), isJet = jetHop(Math.floor(cycle));
    if (isJet) {
      rev = go <= 0 ? ease((f - (rest - 0.12)) / 0.12) : go < 0.7 ? 1 : 1 - ease((go - 0.7) / 0.3);
      if (go > 0) jet = (1 - go) ** 1.5;
      // 바닥에서 조금만 떠오른다(바닥 생활 규칙 — 몸길이의 0.25, 많아야 0.3)
      if (habit.ceph === "crawl" && go > 0) y += Math.min(length * 0.25, 0.3) * Math.sin(Math.min(1, go) * Math.PI);
      effort = (habit.pace ?? 1) * (0.6 + 3.2 * jet); amp = 0.4 + 0.6 * jet;
    } else if (habit.ceph === "crawl") {
      // 기기 — 팔이 바닥을 짚으며 몸을 부드럽게 들썩인다(예전 |sin| 은 바닥에 닿을 때마다 각지게 튀었다)
      const sw = Math.sin(Math.max(0, go) * Math.PI * 3);
      y += length * 0.035 * sw * sw * moving;
      // 쉬는 동안도 굳어 있지 않다 — 외투막 숨에 맞춰 몸이 아주 조금 오르내린다
      const still = 1 - moving;
      y += length * 0.012 * Math.sin(seconds * 2.4 + unit(hash, 31) * 6.28) * still;
    }
    // 몸은 돌리지 않는다 — 길이 거꾸로 가서(pathU) 머리(고리 접선)의 반대로 나아간다. rev 는 '외투막이 앞인 자세'의 몫으로 팔(glb)이 쓴다
  }
  // 산갈치 — 쉬는 동안(앞 4분의 1 에 걸쳐) 몸을 세우고 떠올랐다가, 끝 4분의 1 에 다시 눕는다. 세운 몸 아래 끝이 모래에 안 닿게 몸 반 길이 위로
  let stand = 0;
  if (habit.stand && rest > 0) {
    const f = frac(cycle);
    if (f < rest) stand = ease(f / (rest * 0.25)) * ease((rest - f) / (rest * 0.25));
    y += stand * (length * 0.55 + 0.05);
    amp = amp * (1 - 0.7 * stand); effort *= 1 - 0.6 * stand;
  }
  // 바다코끼리 — 모래에 주둥이를 박고 긴다: 머리를 숙이고(엔진이 nose 만큼 돌린다) 수염 주둥이를 좌우로 훑으며 조금씩 들썩인다, 1.8초마다 모래 먼지
  let nose = 0;
  if (U.forage && B.forage > 0) {
    nose = B.forage;
    y += length * 0.025 * Math.sin(seconds * 2.3 + unit(hash, 107) * TAU) * nose;
    turn += 0.5 * Math.sin(seconds * 1.1 + unit(hash, 109) * TAU) * nose;
    amp *= 1 - 0.45 * nose; effort *= 1 - 0.35 * nose;
    if (nose > 0.95 && puff < 0) puff = frac((seconds + unit(hash, 113) * 9) / 1.8) * 1.8;
  }
  // 황제펭귄 — 질주하는 동안 날개를 세차게(박자 · 폭이 오른다)
  const burst = U.burst > 0 ? U.burstW : 0;
  if (burst > 0) { effort *= 1 + 1.2 * burst; amp = Math.min(1.4, amp * (1 + 0.35 * burst)); }
  // 큰 고래(2026-11-23 향유고래) — 몸이 수조에 비해 커서 자주 돌아서는데, 도는 동안 앞으로 가는 빠르기가 0 에 가까워 작은 오르내림도 45° 넘는 기울기가 됐다.
  //   머리가 앞으로 가는 만큼의 level 배까지만 들거나 숙인다(0.27 ≈ 15°). 스파이호핑(breach.ts)은 따로 세우므로 그대로
  if (habit.level !== undefined) { const lim = hyp2(hx, hz * D) * habit.level; if (Math.abs(hy) > lim) hy = Math.sign(hy) * lim; }
  const out = opts?.out ?? ({} as Course);
  out.x = x; out.y = y; out.z = z;
  out.dx = hx || 1e-3; out.dy = hy; out.dz = hz;
  out.effort = effort; out.turn = turn; out.amp = amp; out.jet = jet; out.rev = rev;
  out.pulse = habit.jet ? J.pulse : 0; out.ground = ground; out.puff = puff; out.hover = rest > 0 ? 1 - moving : Math.max(hoverW, turtleRest);
  out.feed = feedW; out.stand = stand; out.vtop = vTop; out.nose = nose; out.burst = burst;
  return out;
}

/** 제자리 물고기(home)의 자리가 장애물 안이면 곁으로 옮긴다(바위틈 물고기는 바위 옆에 산다) — 장애물 위치만으로 정해져 늘 같다.
 *  2026-11-11 — 예전엔 유리 쪽에 자리가 없으면 어항 가운데 쪽으로 옮겼는데, 터널 · 돔 수족관에선 그 가운데가 터널 축 · 돔 한가운데였다.
 *  이제 장애물 둘레의 몇 자리(바깥 · 좌우 · 앞뒤)를 가까운 순으로 보고, 유리 안 · 터널 옆 길 · 돔 밖인 첫 자리로 간다. 거리는 월드에서 잰다 */
function placeHome(obstacles: readonly Obstacle[], floorY: number, hall: Hall | null, roomXs: number, roomZs: number, rx: number, zr: number) {
  const D = S.deep, mx = Math.max(0, roomXs - rx) * S.scale, mz = Math.max(0, roomZs - zr), ringR = Math.max(S.rx, zr * D);
  KEY[0] = S.cx; KEY[1] = S.cz; KEY[2] = S.scale; KEY[3] = D; KEY[4] = S.tall; KEY[5] = S.length; KEY[6] = S.rx; KEY[7] = zr; KEY[8] = hall ? (hall.kind === "tunnel" ? 1 : 2) : 0; KEY[9] = obstacles.length;
  const hit = memoOf(HOMES, obstacles, KEY), memo = memoMap;
  if (hit) { S.cx = hit.v[0]; S.cz = hit.v[1]; if (hit.v[2]) S.lane = hit.v[2]; return; }
  const hallLow = !!hall && S.minBottom < floorY + hall.h, bottom = S.minBottom;
  // 이 자리에 고리를 두면 장애물 · 터널 · 돔에 얼마나 걸치나(월드 거리) — 0 이면 아무 데도 안 걸친다
  const penalty = (x: number, z: number) => {
    let p = 0;
    for (let k = 0; k < obstacles.length; k++) {
      const o = obstacles[k];
      if (o.kind === "hall" || bottom >= floorY + o.h) continue;
      p += Math.max(0, o.r + ringR + S.half * 0.55 + 0.2 - hyp2(x - o.x, (z - o.z) * D));
    }
    if (hallLow) p += hall!.kind === "tunnel" ? Math.max(0, hall!.r + S.half * 0.55 + 0.1 + S.rx - Math.abs(x)) * 4 : Math.max(0, hall!.r + ringR + S.half * 0.55 + 0.2 - hyp2(x, z * D)) * 4;
    return p;
  };
  const x0 = S.cx, z0 = S.cz;
  let bx = x0, bz = z0, best = penalty(x0, z0);
  if (best > 0) {
    // 원래 자리 · 장애물마다 둘레 여덟 자리 · 터널 양옆 — 가장 덜 걸치는 곳, 같으면 원래 자리에서 가까운 곳(정해진 순서)
    const tryAt = (x: number, z: number) => {
      const nx = Math.max(-mx, Math.min(mx, x)), nz = Math.max(-mz, Math.min(mz, z));
      const p = penalty(nx, nz), cost = p + 0.02 * hyp2(nx - x0, (nz - z0) * D);
      if (cost < best + 0.02 * hyp2(bx - x0, (bz - z0) * D) - 1e-9) { best = p; bx = nx; bz = nz; }
    };
    for (let k = 0; k < obstacles.length; k++) {
      const o = obstacles[k];
      if (o.kind === "hall" || bottom >= floorY + o.h) continue;
      const want = o.r + ringR + S.half * 0.55 + 0.25;
      for (let a = 0; a < 8; a++) tryAt(o.x + Math.cos(a * Math.PI / 4) * want, o.z + (Math.sin(a * Math.PI / 4) * want) / D);
    }
    if (hallLow && hall!.kind === "tunnel") for (const sd of [-1, 1]) tryAt(sd * (hall!.r + S.half * 0.55 + 0.2 + S.rx), z0);
    for (const fx of [-1, -0.5, 0, 0.5, 1]) for (const fz of [-1, 0, 1]) tryAt(fx * mx, fz * mz);
  }
  S.cx = bx; S.cz = bz;
  if (hallLow && hall!.kind === "tunnel" && !S.lane) S.lane = S.cx < 0 ? -1 : 1;
  // 이 함수는 KEY 를 다시 쓰지 않는다 — 처음 찾을 때만 떠 둔다(찾은 자리를 다시 쓸 때마다 복사하지 않게)
  memo.set(S.hash, { k: KEY.slice(), v: Float64Array.of(S.cx, S.cz, S.lane) });
}
/** 터널 옆 길(x = S.cx ± S.rx)을 앞뒤로 따라 장애물이 막는 구간을 빼고, 가장 긴 빈 구간(같으면 가운데에 가까운 곳)에 고리를 앉힌다 — 장애물 위치만으로 정해진다 */
function fitLane(obstacles: readonly Obstacle[], floorY: number, roomZs: number) {
  const D = S.deep, lim = roomZs * D, bottom = S.minBottom, cuts: number[] = [];
  for (const o of obstacles) {
    if (o.kind === "hall" || bottom >= floorY + o.h) continue;
    const reach = o.r + S.half * 0.55 + 0.1, dx = Math.max(0, Math.abs(o.x - S.cx) - S.rx);
    if (dx >= reach) continue;
    const half = Math.sqrt(reach * reach - dx * dx), oz = o.z * D;
    cuts.push(oz - half, oz + half);
  }
  if (!cuts.length) return;
  // 막힌 구간을 합치고 빈 구간을 훑는다
  const iv: [number, number][] = [];
  for (let k = 0; k < cuts.length; k += 2) iv.push([cuts[k], cuts[k + 1]]);
  iv.sort((a, b) => a[0] - b[0]);
  let best = -1, bz0 = 0, bz1 = 0, at = -lim;
  const take = (z0: number, z1: number) => { const len = z1 - z0; if (len > best + 1e-6 || (Math.abs(len - best) <= 1e-6 && Math.abs(z0 + z1) < Math.abs(bz0 + bz1))) { best = len; bz0 = z0; bz1 = z1; } };
  for (const [a, b] of iv) { if (a > at) take(at, Math.min(a, lim)); at = Math.max(at, b); if (at >= lim) break; }
  if (at < lim) take(at, lim);
  if (best < 0.6) return;
  // 길이 넉넉하면 앞 · 뒤 반 중 하나(물고기마다 정해진 쪽) — 좁은 길에 여럿이 같은 고리를 돌면 늘 겹쳤다
  if (bz1 - bz0 > 2.5 * S.length + 1) { const mid = (bz0 + bz1) / 2; if (unit(S.hash, 79) < 0.5) bz1 = mid; else bz0 = mid; }
  // 고리 앞뒤 반지름은 빈 구간의 반(조금 안쪽) — 원래 고리보다 길어지지는 않는다
  S.cz = (bz0 + bz1) / 2 / D;
  S.zr = Math.max(0.12, Math.min(S.zr, ((bz1 - bz0) / 2 - 0.15) / D));
}
/** 집 자리는 장애물 목록 · 물고기만으로 정해진다 — 목록마다 한 번만 찾는다(같은 입력 = 같은 자리) */
const HOMES = new WeakMap<readonly Obstacle[], Map<number, Memo>>();

/** 이 물고기를 정해진 고리 중심 둘레의 점으로 보고 장애물 · 벽 · 터널 · 돔에 맞춘다 — 무리 따라가기 · 불가사리가 쓴다. 결과는 c 에 쓴다.
 *  ring 을 주면 그 고리로, 안 주면 방금 부른 habitCourse(대장 길)의 고리 값을 그대로 쓴다 */
export function settlePoint(c: { x: number; y: number; z: number }, length: number, scale: number, floorY: number, obstacles?: readonly Obstacle[], opts?: { deep?: number; tall?: number; hall?: Hall | null; ring?: { cx: number; cz: number; rx: number; zr: number; lane?: number }; leader?: { x: number; z: number } }) {
  const half = length / 2, kx = roomX(half, scale), D = Math.max(1, opts?.deep ?? 1), kz = roomZ(half, D), tall = Math.max(1, opts?.tall ?? 1), hall = opts?.hall ?? null;
  S.half = half; S.length = length; S.scale = scale; S.deep = D; S.tall = tall; S.lap = 0; S.bodyH = (length * 0.16) / tall; S.yBand = (0.5 + length * 0.5) / tall;
  S.kneeX = kx; S.limX = kx + 0.15 * scale; S.kneeZ = kz; S.limZ = kz + 0.07;
  if (opts?.ring) { const r = opts.ring; S.cx = S.bcx = r.cx; S.cz = S.bcz = r.cz; S.rx = S.brx = r.rx; S.zr = S.bzr = r.zr; S.lane = r.lane ?? 0; }
  S.minBottom = c.y - S.bodyH;
  Q[0] = c.x; Q[1] = c.y; Q[2] = c.z;
  if (obstacles && obstacles.length) {
    if (opts?.leader) towardLeader(obstacles, floorY, opts.leader);
    else { resetDecide(obstacles.length); avoid(0, obstacles, floorY, null, obstacles.length); }
  }
  Q[0] = softClamp(Q[0], kx, kx + 0.15 * scale);
  Q[2] = softClamp(Q[2], kz, kz + 0.07);
  // 터널 · 돔 속으로는 안 들어간다(터널은 고리 쪽 옆으로 — 가운데에서 좌우가 안 뒤집힌다)
  if (hall) { keepOut(Q[0], Q[2], c.y, 0, undefined, floorY, hall, S.hash * 1e-4); Q[0] = P.x; Q[2] = P.z; }
  c.x = Q[0]; c.z = Q[2];
  return c;
}
/** 방금 부른 habitCourse 의 고리 접선(월드, 크기 상관없음) — 장애물 · 구경 · 먹이로 휘기 전이라 대장이 멈춰 돌아봐도 안 튄다 */
const RT = { x: 0, z: 0 };
/** 방금 부른 habitCourse 의 떠 있기 창 — 몇 번째 창(n)인지와 그 무게(w, 0 ~ 1, 창 밖 0). 무리 따라가는 물고기가 창마다 같이 쉴지 · 둘레를 헤엄칠지 고르는 데 쓴다 */
const RW = { n: 0, w: 0 };
export const restWindow = () => { RW.n = U.hoverN; RW.w = U.hoverW; return RW; }; // 늘 같은 객체 — 다음 habitCourse 전에 읽는다
export const ringTangent = () => { RT.x = S.tx; RT.z = S.tz; return RT; }; // 늘 같은 객체 — 다음 habitCourse 전에 읽는다(프레임마다 새 객체를 안 만든다)
/** 따라가는 물고기 자리(Q[0..2])가 대장 너머 장애물 속이면 대장 쪽으로 당긴다(대장에서 자리까지 줄을 그어 장애물 앞에서 멈춘다) — 무리 자리는 고리 위가 아니라
 *  고리 중심 근처일 수도 있어서, 고리 중심에서 바깥으로 미는 식(avoid)은 자리가 고리 중심을 지날 때 미는 쪽이 뒤집혀 순간 이동했다(2026-11-11). 대장은 장애물 밖이다 */
/** 장애물 너머 자리를 대장 쪽으로 당겨도 대장에게서 몸길이의 이만큼 안으로는 안 당긴다(2026-11-12) — 끝까지 당기면 장식 많은 수조에서 무리가
 *  대장 위로 한데 포개졌다(9단계 명태 무리 서로 뚫은 시간 합 542%). 0.5 → 347% · 0.9 → 161%, 그만큼 몸이 장식에 조금 더 걸친다(9단계 13.9 → 15.4%) */
const FOLLOW_GAP = 0.9;
function towardLeader(obstacles: readonly Obstacle[], floorTop: number, lead: { x: number; z: number }) {
  const D = S.deep;
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < obstacles.length; k++) {
    const o = obstacles[k];
    if (o.kind === "hall") continue;
    const wy = 1 - ease((Q[1] - S.bodyH - (floorTop + o.h)) / S.yBand);
    if (wy <= 0) continue;
    // 대장 → 자리 방향(월드)으로 장애물 앞까지 당긴다 — 대장에서 본 장애물이 옆으로 비껴 있을수록 약하게(끊기지 않게)
    const px = Q[0] - lead.x, pz = (Q[2] - lead.z) * D, rho = hyp2(px, pz);
    if (rho < 1e-6) continue;
    const ex = px / rho, ez = pz / rho, need = needOf(o), needE = need + 0.45, ox = o.x - lead.x, oz = (o.z - lead.z) * D;
    const q = ox * ex + oz * ez, p = Math.abs(ox * ez - oz * ex);
    if (p >= needE || q <= 0) continue;
    const lim = Math.max(FOLLOW_GAP * S.length, q - Math.sqrt(needE * needE - p * p)), w = wy * ease((needE - p) / (needE - need)) * ease(q / 0.4);
    if (rho <= lim) continue;
    const r = rho - (rho - lim) * w;
    Q[0] = lead.x + ex * r; Q[2] = lead.z + (ez * r) / D;
  }
}
/** 무리 따라가는 물고기를 장애물 · 벽에 맞춘다 — 방금 부른 habitCourse(대장 길)의 고리 값을 그대로 쓴다. leader 를 주면 장애물 속 자리를 대장 쪽으로 뺀다 */
export function settleFollower(c: Course, length: number, scale: number, floorY: number, obstacles?: readonly Obstacle[], opts?: { deep?: number; tall?: number; hall?: Hall | null; leader?: { x: number; z: number } }) {
  settlePoint(c, length, scale, floorY, obstacles, opts);
  return c;
}

/** 곰치의 굴(2026-11-13) [사용자: "곰치는 무조건 어디 숨어있어야하는거 알지 ?"] — 바위 · 장식(높이가 몸 두께보다 큰 것) 하나를 물고기마다 정해 굴로 쓴다.
 *  몸 가운데를 장애물 가장자리(발자국 반지름)에 둬서 몸 뒤쪽 절반은 바위 · 장식 속(그려진 형상에 가린다)이고 머리 · 앞몸만 밖에 나온다(2026-11-13 화면으로 맞췄다 — 0.22 안쪽이면 몸 전체가 바위에 묻혀 안 보였다).
 *  머리는 앞유리 쪽(보는 사람 쪽)으로 비스듬히. 천천히 숨 쉬며 몸을 조금 내밀었다 넣고, 36 ~ 50초마다 1.3초 동안 몸길이의 0.55 만큼 튀어나왔다 돌아간다.
 *  장애물이 없으면 뒤 유리 앞 바닥에 붙는다. 시각 · id · 장애물만으로 정해진다(두 기기 같은 자리). 결과는 out 에 쓴다 */
/** 굴 후보 — 몸 두께보다 높고 몸 반지름보다 넓은 바위 · 장식(터널 · 돔 제외), x · z 순(두 기기 같은 순서) */
export function denCandidates(length: number, obstacles: readonly Obstacle[] | undefined): Obstacle[] {
  return (obstacles ?? []).filter((o) => o.kind !== "hall" && o.h > length * 0.14 && o.r > length * 0.12)
    .slice().sort((a, b) => a.x - b.x || a.z - b.z);
}
const denHash = (id: number) => Math.imul(id, 2654435761) >>> 0;
/** 굴 나누기(2026-11-13) — 곰치 둘이 같은 바위(hash % 후보 수)를 골라 한 자리에 포개져 있었다(굴 물고기는 겹침 밀기에서 빠진다).
 *  id 순으로 정한다(두 기기 같은 결과): 첫째는 예전 그대로 hash 로 고르고, 다음부터는 그 자리에서 아직 아무도 안 쓴 다음 바위로 넘어간다.
 *  바위보다 곰치가 많으면 같은 바위를 나눠 쓰고 share(그 바위의 몇째)로 입구를 돌린다. 후보가 없으면 rock null(뒤 유리 앞 바닥 — 자리는 id 마다 다르다) */
export function denAssign(fish: readonly { id: number; length: number }[], obstacles: readonly Obstacle[] | undefined): Map<number, { rock: Obstacle | null; share: number }> {
  const out = new Map<number, { rock: Obstacle | null; share: number }>();
  const used = new Map<Obstacle, number>();
  for (const f of [...fish].sort((a, b) => a.id - b.id)) {
    const cand = denCandidates(f.length, obstacles);
    if (!cand.length) { out.set(f.id, { rock: null, share: 0 }); continue; }
    const start = denHash(f.id) % cand.length;
    let rock = cand[start];
    for (let k = 0; k < cand.length; k++) {
      const o = cand[(start + k) % cand.length];
      if (!used.has(o)) { rock = o; break; }
    }
    const share = used.get(rock) ?? 0;
    used.set(rock, share + 1);
    out.set(f.id, { rock, share });
  }
  return out;
}
/** rock · share — denAssign 이 정한 굴(fishstep 이 넘긴다). 없으면 혼자 사는 곰치처럼 hash 로 고른다 */
export function denCourse(id: number, seconds: number, length: number, scale: number, floorY: number, opts: { obstacles?: readonly Obstacle[]; deep?: number; rock?: Obstacle | null; share?: number }, out: Course): Course {
  const hash = denHash(id), D = Math.max(1, opts.deep ?? 1);
  let o: Obstacle | null;
  if (opts.rock !== undefined) o = opts.rock;
  else {
    const cand = denCandidates(length, opts.obstacles);
    o = cand.length ? cand[hash % cand.length] : null;
  }
  let ox: number, oz: number, ux: number, uz: number, rim: number;
  if (o) {
    ox = o.x; oz = o.z * D;
    // 굴 입구 — 앞유리 쪽으로, 어항 가운데 쪽으로 조금 비스듬히
    const ax = (o.x > 0 ? -0.55 : 0.55) * (0.4 + 0.6 * unit(hash, 83)), az = 1;
    const m = hyp2(ax, az); ux = ax / m; uz = az / m;
    // 같은 바위를 나눠 쓰면 둘째부터 입구를 양옆으로 번갈아 0.9 rad 씩 돌린다(앞유리 쪽 반원 안)
    const sh = opts.share ?? 0;
    if (sh > 0) {
      const a = (sh % 2 ? 1 : -1) * Math.ceil(sh / 2) * 0.9, c = Math.cos(a), sn = Math.sin(a);
      const rx = ux * c - uz * sn, rz = ux * sn + uz * c;
      ux = rx; uz = Math.max(0.15, rz);
      const mm = hyp2(ux, uz); ux /= mm; uz /= mm;
    }
    rim = o.r + length * 0.02;
  } else {
    ox = (unit(hash, 89) - 0.5) * 4 * scale; oz = -roomZ(length / 2) * D; ux = 0; uz = 1; rim = 0;
  }
  // 숨쉬기(5초 주기, 몸길이 0.04) + 가끔 튀어나오기
  const per = 36 + 14 * unit(hash, 97), k = ((seconds + per * unit(hash, 101)) % per) / 1.3;
  const strike = k < 1 ? Math.sin(Math.PI * k) : 0;
  const breath = Math.sin((seconds / 5 + unit(hash, 103)) * TAU) * 0.04;
  const d = rim + length * (breath + strike * 0.55);
  out.x = ox + ux * d; out.z = (oz + uz * d) / D; out.y = floorY + length * 0.1;
  out.dx = ux; out.dy = 0; out.dz = uz / D;
  out.effort = strike > 0 ? 2.4 : 0.35; out.turn = 0; out.amp = strike > 0 ? 1.2 : 0.35; out.pulse = 0;
  out.ground = 1; out.puff = -1; out.hover = strike > 0 ? 0 : 1; out.feed = 0;
  return out;
}

/** 한자리에 박혀 사는 몸(habit.seat, 2026-12-04) — 예전 대왕조개는 바닥을 돌아다니고 정원장어는 모래 위를 헤엄쳤다. n 은 같은 계열에서 몇 번째인가(id 순 — fishstep 이 정한다).
 *  자리는 계열 · n · 장애물만으로 정해진다(두 기기 같은 결과). 앞유리 쪽 가운데 바닥에 고르게 흩어진 후보를 차례로 보며 장애물에서 몸길이 반 넘게 떨어진 첫 자리. 무리(colony)는 첫 자리를 가운데로 소용돌이 모양으로 둘러선다 */
export function seatCourse(key: string, n: number, length: number, scale: number, floorY: number, habit: FishHabit, opts: { obstacles?: readonly Obstacle[]; deep?: number }, out: Course): Course {
  const D = Math.max(1, opts.deep ?? 1), colony = habit.seat === "colony", obs = opts.obstacles ?? [], W = Math.max(0.6, 3.5 * scale - length * 0.5), start = keyHash(key) % 7; let x = 0, z = 0, bx = 0, bz = 0, best = -1e9;
  const fit = (px: number, pz: number) => { let m = 1e9; for (const o of obs) m = Math.min(m, hyp2(px - o.x, (pz - o.z) * D) - o.r); return m; };
  for (let k = 0; k < 28; k++) { const i = start + (colony ? 0 : n * 3) + k + 1; x = (((i * 0.7548777) % 1) * 2 - 1) * W; z = -0.7 + ((i * 0.5698403) % 1) * 2.2; const m = fit(x, z); if (m > best) { best = m; bx = x; bz = z; } if (m > length * 0.55 + 0.15) break; }
  if (colony && n > 0) { const r = length * 0.34 * Math.sqrt(n + 0.35), a = n * 2.39996 + start; for (let k = 0; k < 6; k++) { x = Math.max(-W - length * 0.3, Math.min(W + length * 0.3, bx + r * Math.cos(a + k * 1.05))); z = Math.max(-2.2, Math.min(2.4, bz + (r * Math.sin(a + k * 1.05)) / D)); if (fit(x, z) > length * 0.12) break; } bx = x; bz = z; }
  const yaw = colony ? 0.35 + 0.18 * Math.sin(n * 2.1) : (unit(denHash(n + start + 3), 41) - 0.5) * 1.1 + (n % 2 ? Math.PI : 0);
  out.x = bx; out.z = bz; out.y = floorY + (habit.hug ?? 0) * length; out.dx = Math.cos(yaw); out.dy = 0; out.dz = -Math.sin(yaw) / D;
  out.effort = 0.3; out.turn = 0; out.amp = 0.35; out.pulse = 0; out.ground = 1; out.puff = -1; out.hover = 1; out.feed = 0; out.jet = 0; out.rev = 0;
  return out;
}
const keyHash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

/* ── 해양 포유류의 바위 쉼터(2026-11-14) ─────────────────────────
 * [사용자: "표유류는 90프로는 바위 위에서 쉬고있는다 · 10프로는 수영한다"]
 * 물범 · 물개 · 바다사자 · 강치 · 해달 · 수달은 바위(없으면 높은 장식) 하나를 쉼터로 정해 시간의 절반은 그 위에 올라가 쉬고, 절반은 헤엄친다
 * (2026-11-15 [사용자: "물범이 너무 돌에만 있어 수영 반 쉼 반으로 해야해"] — 처음엔 90% 쉼이었다).
 * 한 바퀴(140 ~ 190초)마다 한 번 바위에서 미끄러져 내려가 헤엄치고(약 3초에 걸쳐 내려가고 · 올라온다) 돌아온다. 먹이를 주면 쉬다가도 먹으러 간다.
 * 쉼터는 곰치 굴처럼 id 순으로 나눈다(두 기기 같은 결과). 한 바위를 둘이 나눠 쓰면 바위 위에서 양옆으로 비켜 눕는다. 시각 · id · 장애물만으로 정해진다. */
/** 쉬는 몫 — 한 바퀴의 이만큼은 바위 위 */
/** 포유류 헤엄 길의 가장 가파른 오르내림(rad) — 2026-11-20 */
/** 순항 빠르기 상한 — 고리의 가장 먼 반지름에서 다다르기까지 더한 빠르기가 몸길이의 몇 배/초(고리 끝 빠르기 고르기 · 무리 따라잡기가 이 위로 조금 더한다) */
export const CRUISE_LPS = 3;
export const MAMMAL_CLIMB = 0.66, FISH_CLIMB = 0.6;
export const HAUL_REST = 0.5;
/** 수면에 누워 쉬는 높이(길 좌표 — 수면 5.56) */
export const FLOAT_Y = 5.56;
/** 바위에서 내려가고 · 올라오는 데 걸리는 몫(한 바퀴의) — 2026-11-15 [사용자: "물범 움직임이 너무 기이하게 빨라"] .02(약 3초)면 헤엄치던 자리에서 쉼터까지 몸길이의 3~4배/초로
 *  미끄러졌다(평소 헤엄은 .8배/초). .07(약 10 ~ 13초)로 천천히 오간다 */
export const HAUL_RAMP = 0.07;
export function haulCandidates(length: number, obstacles: readonly Obstacle[] | undefined, scale = 1): Obstacle[] {
  // 몸이 유리 밖으로 삐져나가지 않는 바위만(포유류는 몸이 크고 바위는 구석에 몰려 있다 — 2026-11-14 화면)
  const fits = (o: Obstacle) => Math.abs(o.x) <= 5 * scale - length * 0.42;
  const base = (obstacles ?? []).filter((o) => o.kind !== "hall" && o.h > 0.12 && o.r > length * 0.2);
  const inside = base.filter(fits), all = inside.length ? inside : base;
  // 바위를 먼저(장식 위보다 바위 위가 자연스럽다), 그중 보기 좋은 바위부터 — 넓고 낮고(뾰족한 기둥 위에 위태롭게 앉지 않게) · 가운데 · 앞쪽 · 앞을 가리는 장식이 없는 바위.
  //   2026-11-14 [사용자: "물범이 아예 보이지 않아 수초에 가려서"] — 넓고 낮은 것만 봤더니 큰 수조에서 양옆 끝 뒤쪽(수초가 가장 빽빽하고 카메라가 잘라 내는 곳) 바위만 골랐다
  const flat = (o: Obstacle) => o.r - 0.6 * o.h;
  const half = 5 * scale, decor = (obstacles ?? []).filter((d) => d.kind === "decor" && d.h > 0.15);
  const covered = (o: Obstacle) => decor.filter((d) => d.z > o.z && Math.abs(d.x - o.x) < o.r + d.r * 0.8).length;
  const score = (o: Obstacle) => flat(o) * 0.5 - 2.2 * Math.abs(o.x) / half + 0.35 * o.z - 0.8 * covered(o);
  return all.slice().sort((a, b) => (a.kind === "rock" ? 0 : 1) - (b.kind === "rock" ? 0 : 1) || score(b) - score(a) || a.x - b.x || a.z - b.z);
}
/** 쉼터 나누기 — denAssign 과 같은 방식(id 순, 아직 아무도 안 쓴 바위부터). 포유류 가족(leader)은 어미와 같은 바위를 나눠 쓴다 */
export function haulAssign(fish: readonly { id: number; length: number; leader?: number }[], obstacles: readonly Obstacle[] | undefined, scale = 1): Map<number, { rock: Obstacle | null; share: number }> {
  const out = new Map<number, { rock: Obstacle | null; share: number }>();
  const used = new Map<Obstacle, number>();
  const familyRock = new Map<number, Obstacle | null>();
  // 어미(대장)가 먼저 바위를 고르고, 가족 구성원은 같은 바위에 이웃 자리를 받는다
  const ordered = [...fish].sort((a, b) => {
    const la = a.leader ?? a.id, lb = b.leader ?? b.id;
    const isLeadA = a.id === la ? 0 : 1, isLeadB = b.id === lb ? 0 : 1;
    return isLeadA - isLeadB || a.id - b.id;
  });
  for (const f of ordered) {
    const lead = f.leader ?? f.id;
    if (f.id !== lead && familyRock.has(lead)) {
      const rock = familyRock.get(lead) ?? null;
      if (!rock) { out.set(f.id, { rock: null, share: 0 }); continue; }
      const share = used.get(rock) ?? 0;
      used.set(rock, share + 1);
      out.set(f.id, { rock, share });
      continue;
    }
    const cand = haulCandidates(f.length, obstacles, scale);
    if (!cand.length) { familyRock.set(lead, null); out.set(f.id, { rock: null, share: 0 }); continue; }
    const rocks = cand.filter((o) => o.kind === "rock"), pool = rocks.length ? rocks : cand;
    // 가장 넓고 낮은 빈 바위부터 — 다 찼으면 가장 덜 붐비는 바위를 나눠 쓴다
    const rock = pool.find((o) => !used.has(o)) ?? pool.reduce((m, o) => ((used.get(o) ?? 0) < (used.get(m) ?? 0) ? o : m), pool[0]);
    const share = used.get(rock) ?? 0;
    used.set(rock, share + 1);
    familyRock.set(lead, rock);
    out.set(f.id, { rock, share });
  }
  return out;
}
/** 쉼 한 바퀴(초) — 높은 수조에서 길게 늘여 봤지만(2026-12-16) 깊이는 그대로이고 바다사자가 뭍을 떠날 때 튀는 일만 늘어 거뒀다 */
const haulPer = (h: number) => 140 + 50 * unit(h, 113);
/** 헤엄 구간에서 쉼터를 오가는 동안을 뺀 시간(초) — 시작된 지 · 남은 · 전체 */
const HC = { before: 0, after: 0, span: 0 };
function haulClock(id: number, seconds: number, perK = 1, rest = HAUL_REST) {
  const h = denHash(id + 7), per = haulPer(h) * perK; let s = (seconds + per * unit(h, 127)) % per; if (s < 0) s += per;
  const r = Math.min(HAUL_RAMP / perK, (1 - rest) * 0.4) * per, end = (1 - rest) * per - r;
  HC.before = s - r; HC.after = end - s; HC.span = end - r;
}
/** 뭍에 오르내리는 바퀴로 짠 특기 칸(gimmicks.ts 의 GimmickPlan) — 물에 다 내려온 뒤부터 다시 떠나기 전까지에만 시작한다(가지를 찾다 말고 뭍으로 산책 가지 않게). 세 바퀴에 한 번은 쉰다(물속에서 놀기만 한다) */
export function haulPlanOf(tp: { id: number; lag: number; per: number; rest: number }, id: number) {
  const h = denHash(tp.id + 7), per = () => haulPer(h) * tp.per, off = (p: number) => p * unit(h, 127) - tp.lag;
  return {
    turn: (t: number) => { const p = per(); return Math.floor((t + off(p)) / p); },
    start: (n: number, dur: number) => { if ((((n + id) % 3) + 3) % 3 === 0) return NaN; const p = per(), from = n * p - off(p); haulClock(tp.id, from - tp.lag + 1e-6, tp.per, tp.rest); const room = HC.span - dur - 1; return room > 0 ? from - HC.before + 0.5 + unit(denHash(id * 31 + n), 91) * room : NaN; },
  };
}
/** 지금 바위 위에 있는 정도(0 헤엄 ~ 1 쉼) — 한 바퀴의 처음 절반(1 − HAUL_REST)이 헤엄(양 끝 HAUL_RAMP 는 내려가고 · 올라오는 중) */
/** perK · rest(2026-12-24 haultraits) — 종 · 개체마다 한 바퀴 길이 배수와 쉬는 몫이 다르다. 안 주면 예전 값 그대로(한 바퀴 140 ~ 190초 · 쉼 HAUL_REST).
 *  오가는 데 걸리는 초는 한 바퀴가 짧아져도 그대로다(HAUL_RAMP ÷ perK — 자주 들락날락하는 종이 더 빨리 미끄러지지 않게) */
export function haulRest(id: number, seconds: number, perK = 1, rest = HAUL_REST): number {
  const h = denHash(id + 7), per = haulPer(h) * perK; let u = ((seconds + per * unit(h, 127)) % per) / per; if (u < 0) u += 1;
  const swimSpan = 1 - rest, ramp = Math.min(HAUL_RAMP / perK, swimSpan * 0.4);
  if (u >= swimSpan) return 1;
  if (u < ramp) return 1 - ease(u / ramp);
  if (u > swimSpan - ramp) return ease((u - (swimSpan - ramp)) / ramp);
  return 0;
}
/** 모래사장 쉼터 자리(길 좌표) — haulBlend 의 모래사장 가지와 북극곰 비키기 판정이 같은 값을 쓴다. 결과는 BH(zHi = 걸어 다니는 범위의 앞쪽 끝) */
const BH = { x: 0, z: 0, zHi: 0, lim: 0, need: 0 };
function beachHome(o: Obstacle, sh: number, length: number, scale: number, deep: number, pod: boolean, podSlot: number, leadL: number) {
  // 모래사장(2026-12-02 · 2026-12-21 바깥 확장) — 오른쪽 바깥(BEACH_RIGHT_X)까지 약 2.9배 넓어진 건조 모래 평지 전체에 2D 엇갈림 격자로 분산 배치한다.
  //   포유류 가족(pod)은 같은 가족 구역(share)을 받아 어미 곁에 옹기종기 모여 쉰다
  const beachMax = o.maxX ?? (BEACH_RIGHT_X * scale);
  const lim = beachMax - length * 0.42, zlRoot = Math.max(0.3, Math.min(2.75, (roomZ(length / 2) * deep - 0.2) / deep));
  const need = length * 0.25 / scale;
  const zMax = Math.min(1.62, zlRoot, BEACH_Z0 + Math.max(0, (lim / scale - need) - BEACH_DRY_X) / BEACH_ZK);
  const zMin = -zlRoot;
  let rx: number, rz: number;
  if (sh === 0) {
    rz = Math.max(zMin, Math.min(zMax, o.z / deep));
    const xDryMin = (BEACH_DRY_X + Math.max(0, rz - BEACH_Z0) * BEACH_ZK + need) * scale;
    rx = Math.min(lim, Math.max(xDryMin, Math.max(-lim, o.x)));
  } else {
    // 황금비 기반 2D 엇갈림 분산 — share 번호가 늘어나도 끝 모서리에 몰리지 않고 zMin ~ zMax · xDryMin ~ lim 전체를 고르게 채운다
    const zSpan = Math.max(0.2, zMax - zMin);
    const fracZ = ((sh * 0.61803398875 + 0.17) % 1);
    rz = zMin + (0.06 + 0.88 * fracZ) * zSpan;
    const xDryMin = (BEACH_DRY_X + Math.max(0, rz - BEACH_Z0) * BEACH_ZK + need) * scale;
    const lane = (sh % 3) === 1 ? 0.18 : (sh % 3) === 2 ? 0.56 : 0.88;
    rx = Math.min(lim, xDryMin + Math.max(0, lim - xDryMin) * lane);
  }
  if (pod) {
    // 가족 구성원은 어미 자리(rx, rz) 옆 건조 모래 안에 겹치지 않게 둘러앉는다
    const hand = podSlot % 2 === 1 ? 1 : -1, pair = Math.ceil(podSlot / 2);
    const gap = leadL * 0.36 + length * 0.38;
    const zSpan = Math.max(0.2, zMax - zMin);
    const dzFam = (hand * pair * Math.min(gap * 0.85, zSpan * deep * 0.34)) / deep;
    const dxFam = (podSlot % 2 === 1 ? -0.25 : 0.35) * gap * (pair > 1 ? 0.7 : 1);
    rz = Math.max(zMin, Math.min(zMax, rz + dzFam));
    const xDryMinFam = (BEACH_DRY_X + Math.max(0, rz - BEACH_Z0) * BEACH_ZK + need) * scale;
    rx = Math.min(lim, Math.max(xDryMinFam, rx + dxFam));
  }
  BH.x = rx; BH.z = rz; BH.zHi = Math.max(Math.min(-zlRoot, zMax - 0.25) + 0.25, zMax); BH.lim = lim; BH.need = need;
}
/** 이 수조 해변의 자리 나누기(beachspots) — fishstep 이 구성이 바뀔 때 한 번 부른다. 마른 모래 범위와 예전 자리(황금비)는 beachHome 과 같은 값 */
export function planSpots(fish: readonly SpotFish[], o: Obstacle, scale: number, deep: number): Map<number, Spot> {
  return layoutSpots(fish, (L) => { beachHome(o, 0, L, scale, deep, false, 0, L); const { lim, need, zHi } = BH, zlRoot = Math.max(0.3, Math.min(2.75, (roomZ(L / 2) * deep - 0.2) / deep)); return { xMin: (z) => Math.min(lim, (BEACH_DRY_X + Math.max(0, z / deep - BEACH_Z0) * BEACH_ZK + need) * scale), xMax: lim, zMin: -zlRoot * deep, zMax: zHi * deep }; },
    (share, L) => { beachHome(o, share, L, scale, deep, false, 0, L); return [BH.x, BH.z * deep]; });
}
/** 걷는 길이 비켜 갈 남의 자리 — 제 둘레(물가로 가는 줄 포함)에 있는 것만. 멀리 있는 동물이 늘거나 줄어도 길이 안 바뀐다 */
const NEAR_Z = 5.5;
function spotsNear(me: { id: number; half: number; x: number; z: number }, all: ReadonlyMap<number, Spot>, human: boolean): Avoid[] {
  const out: Avoid[] = []; for (const q of all.values()) if (q.id !== me.id && (human || Math.abs(q.z - me.z) < NEAR_Z)) out.push({ x: q.x, z: q.z, stop: (q.half + me.half) * 0.95, pass: q.half + me.half * 0.4 }); return out;
}
/** 뭍에 올라와 있는 한 번 — 다 올라온 순간(a) ~ 내려가기 시작하는 순간(b)과 그동안 걷는 길. 오르내리는 동안(from ~ to)은 길의 처음 · 끝에 멈춰 있다 */
type LandStay = { sig: number[]; away: unknown; from: number; a: number; b: number; to: number; n: number; plan: StrollPlan };
const LAND_STAY = new Map<number, LandStay>(), SP: StrollPose & { n: number } = { x: 0, z: 0, a: 0, v: 0, k: 0, s: 0, n: 0 }, FULL = 0.9999;
type StrollOpts = { spot?: Spot; spots?: ReadonlyMap<number, Spot>; share: number; deep?: number; tall?: number; human?: boolean; landStand?: number; sand?: (x: number, z: number) => number; away?: (s: number) => number; tempo?: HaulTempo; podLeader?: number; podSlot?: number; walkV?: number };
const NEAR = new Map<number, { all: ReadonlyMap<number, Spot>; length: number; list: Avoid[]; sum: number }>();
function nearCached(id: number, opts: StrollOpts, length: number) {
  let e = NEAR.get(id); if (e && e.all === opts.spots && e.length === length) return e;
  const list = spotsNear(opts.spot ?? { id, half: length * 0.16, x: 0, z: 0 }, opts.spots!, !!opts.human); let sum = 0; for (const q of list) sum = (sum * 31 + q.x * 7 + q.z * 13 + q.stop) % 1e6;
  e = { all: opts.spots!, length, list, sum }; NEAR.set(id, e); return e;
}
/** 지금 걷는 길 — 창(올라온 때 ~ 내려가는 때)은 쉬는 정도(restAt — 종 · 개체 리듬 · 곰 비키기 포함)를 앞뒤로 훑어 찾는다. 시각만 보고 정하므로 언제 물어도 같은 길이다 */
function strollNow(id: number, seconds: number, length: number, scale: number, opts: StrollOpts, restAt: (s: number) => number, lim: number, safeZ: number): StrollPose & { n: number } {
  const deep = opts.deep || 1, sand = opts.sand!, tp = opts.tempo, sig = [length, scale, deep, opts.tall ?? 1, opts.share, opts.podSlot ?? 0, opts.podLeader ?? -1, BH.x, BH.z, lim, safeZ, opts.landStand ?? 0, opts.walkV ?? 0, tp?.id ?? -1, tp?.lag ?? 0, tp?.per ?? 1, tp?.rest ?? 0, tp?.lead ?? 0, tp?.late ?? 0, sand(BH.x, BH.z)];
  const near = opts.spots ? nearCached(id, opts, length) : undefined; if (near) sig.push(near.sum);
  let st = LAND_STAY.get(id);
  if (!st || st.away !== opts.away || seconds < st.from || seconds > st.to || st.sig.some((v, i) => v !== sig[i])) {
    const H = 0.4, cross = (lo: number, hi: number) => { const up = restAt(hi) >= FULL; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (restAt(m) >= FULL === up) hi = m; else lo = m; } return up ? hi : lo; };
    const R = restAt(seconds); let a = seconds, b = seconds, ok = true;
    if (R < FULL) {
      const up = restAt(seconds + 0.1) >= R; let s = seconds, i = 0; for (; i < 80 && restAt(s) < FULL; i++) s += up ? H : -H; ok = i < 80;
      if (ok) { if (up) a = b = cross(s - H, s); else a = b = cross(s, s + H); }
    }
    if (ok) {
      let s = a, i = 0; for (; i < 700 && restAt(s - H) >= FULL; i++) s -= H; if (R >= FULL || a === b) a = i || restAt(a - 0.05) >= FULL ? cross(s - H, s) : a;
      s = b; i = 0; for (; i < 700 && restAt(s + H) >= FULL; i++) s += H; b = Math.max(a, cross(s, s + H));
    }
    let from = a, to = b; for (let i = 0; i < 60; i++) { const r = restAt(from - H); if (r <= 0 || r > restAt(from) + 1e-9) { from -= H; break; } from -= H; } for (let i = 0; i < 60; i++) { const r = restAt(to + H); if (r <= 0 || r > restAt(to) + 1e-9) { to += H; break; } to += H; }
    from = Math.min(from, seconds); to = Math.max(to, seconds);
    // 몇 번째로 올라왔나 — 창 한가운데가 든 바퀴(같은 창이면 언제 물어도 같다)
    const per = haulPer(denHash((tp ? tp.id : id) + 7)) * (tp?.per ?? 1), n = Math.floor((a + b) / 2 / per + 1000), h = denHash(id * 31 + n * 977 + 5);
    const need = BH.need, dry = (z: number) => (BEACH_DRY_X + Math.max(0, z / deep - BEACH_Z0) * BEACH_ZK + need) * scale, zlRoot = Math.max(0.3, Math.min(2.75, (roomZ(length / 2) * deep - 0.2) / deep));
    const zMin = Math.max(-zlRoot, Math.min(BH.zHi, safeZ > -Infinity ? safeZ + (opts.human ? DODGE_PAD / deep : 0) : -Infinity)) * deep, zMax = Math.max(zMin, BH.zHi * deep), area = { xMin: (z: number) => Math.min(lim, dry(z)), xMax: lim, zMin, zMax };
    const water = (z: number) => { let x = Math.min(lim, dry(z)); const step = 0.04 * scale, x1 = x - 9 * scale; for (; x > x1; x -= step) if (sand(x, z / deep) < FLOAT_Y - 0.02) break; return x; };
    // 물가 앞 마른 자리 — 몸이 물에서 막 나온 데. 너무 물 쪽이면 물결이 덮고, 너무 안쪽이면 기어오르는 길이 길어져 빨리 미끄러진다
    const E = new Map<number, number>(), entry = (z: number) => { const q = Math.round(z / (0.05 * deep)); let e = E.get(q); if (e === undefined) { const zz = q * 0.05 * deep, w = water(zz); e = Math.min(lim, Math.max(w + length * 0.95, Math.min(dry(zz), w + length * 1.5))); E.set(q, e); } return e; };
    const lerpEntry = (z: number) => { const f = z / (0.05 * deep), i = Math.floor(f), u = f - i; return entry(i * 0.05 * deep) * (1 - u) + entry((i + 1) * 0.05 * deep) * u; };
    const pod = opts.podLeader !== undefined && (opts.podSlot ?? 0) > 0, seg = (k: number) => 7919 * n + k;
    st = { sig, away: opts.away, from, a, b, to, n, plan: buildStroll({ seed: h, dur: Math.max(0.1, b - a), L: length, v: opts.walkV ?? 0.35, area, entry: lerpEntry, x: BH.x, z: BH.z * deep, range: pod ? 1.7 : 2.4, avoid: near?.list, stand: Math.max(0.35, opts.landStand ?? 0),
      human: opts.human ? { goal: (k) => { const [ux, uz] = landPt(id, seg(k)), z = zMin + uz * (zMax - zMin), x0 = area.xMin(z); return [x0 + ux * (lim - x0), z]; }, stop: (k) => 6.4 + lu(landHash(id, seg(k)), 2) * 7.4, face: (k, t) => { const [x, z] = humanStopFace(landHash(id, seg(k)), t); return Math.atan2(z, x); } } : undefined }) };
    LAND_STAY.set(id, st);
  }
  readStroll(st.plan, seconds - st.a, SP); SP.n = st.n % 100000; return SP;
}
/** 헤엄 길(out — 이미 계산한 schoolCourse)을 쉼터와 섞는다. 돌려주는 값 = 쉬는 정도(0~1) */
const smooth01 = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** 해변 모래 턱(root 안 x — 넓히기 전) · 앞뒤 물러남 — habitat.ts 의 BEACH_X0 + BEACH_BANK · BEACH_Z0 · BEACH_ZK 와 같은 값(beach.test 가 맞춰 본다). three 를 안 불러오려고 따로 둔다 */
/** 땅 위 오가기 위상 — 반 바퀴(π)마다 끝(sin = ±1)에서 st 몫만큼 멈춘다. cos 가 0 인 자리라 빠르기가 이어진다(habits.landStand) */
export function standPhase(base: number, st: number): number {
  if (!st) return base;
  const k = Math.floor(base / Math.PI), x = base / Math.PI - k, a = 0.5 - st / 2, y = x < a ? 0.5 * x / a : x < 1 - a ? 0.5 : 0.5 + 0.5 * (x - (1 - a)) / a;
  return (k + y) * Math.PI;
}
export const BEACH_DRY_X = 3.2, BEACH_Z0 = 0.45, BEACH_ZK = 1.25, BEACH_RIGHT_X = 8.4;
/** 세션마다 달라지는 땅 위 랜덤 씨앗(유진 · 갓파, 2026-12-21) — 열 때마다 · 멈출 때마다 다른 위치 · 방향 · 춤 순서를 고른다 */
const LAND_SESSION_SALT = (Math.floor(Math.random() * 0x7fffffff) ^ 0x51a3c9e1) >>> 0;
const landHash = (id: number, seg: number, salt = LAND_SESSION_SALT) => {
  let x = (Math.imul((id | 0) ^ salt, 2654435761) ^ Math.imul((seg | 0) + 17, 2246822519)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 3266489917) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
};
const lu = (h: number, shift: number) => (((Math.imul(h ^ (shift * 374761393), 668265263) >>> 0) & 0xffff) / 65536);
const landPt = (id: number, k: number): [number, number] => {
  const hb = landHash(id, 0), hk = landHash(id, k);
  // 2D R2 저불일치 수열 + 스텝별 난수 지터 — k 만으로 정해져 경계 튐 0 · 매번 넓은 해변의 새 자리로 이동
  const ux = (lu(hb, 11) + k * 0.569840290998 + (lu(hk, 4) - 0.5) * 0.34 + 2) % 1;
  const uz = (lu(hb, 12) + k * 0.75487766625 + (lu(hk, 3) - 0.5) * 0.34 + 2) % 1;
  return [0.06 + 0.88 * ux, 0.07 + 0.86 * uz];
};
type LandCursor = { seg: number; t0: number; walk: number; stop: number; dur: number };
const LAND_CUR = new Map<number, LandCursor>();
function landSlice(id: number, seconds: number): { seg: number; localT: number; walk: number; stop: number; prevStop: number } {
  const s = Math.max(0, seconds);
  const segSpan = (seg: number) => {
    const hs = landHash(id, seg), [ax, az] = landPt(id, seg), [bx, bz] = landPt(id, seg + 1);
    const dNorm = hyp2(bx - ax, bz - az);
    const walk = Math.max(3.6, 2.8 + dNorm * 5.6 + lu(hs, 1) * 1.4); // 거리에 비례한 자연스러운 산책 시간(약 3.6 ~ 9.8초)
    const stop = 6.4 + lu(hs, 2) * 7.4; // 6.4 ~ 13.8초 서서 춤 · 포즈
    return { walk, stop, dur: walk + stop };
  };
  let cur = LAND_CUR.get(id);
  if (!cur || s < cur.t0) {
    const sp = segSpan(0);
    cur = { seg: 0, t0: 0, ...sp };
    LAND_CUR.set(id, cur);
  }
  let guard = 0;
  while (s >= cur.t0 + cur.dur && guard++ < 4096) {
    cur.t0 += cur.dur;
    cur.seg += 1;
    const sp = segSpan(cur.seg);
    cur.walk = sp.walk; cur.stop = sp.stop; cur.dur = sp.dur;
  }
  const prevStop = 6.4 + lu(landHash(id, cur.seg - 1), 2) * 7.4;
  return { seg: cur.seg, localT: Math.max(0, s - cur.t0), walk: cur.walk, stop: cur.stop, prevStop };
}
/** 유진 · 갓파가 멈췄을 때 바라보는 방향 — 주로 정면(카메라 쪽 +Z, 72%), 가끔 바다 쪽(16%) · 옆 해변/동료 쪽(12%)을 자연스럽게 본다 */
function humanStopFace(hSeg: number, localT: number): [number, number] {
  const mode = lu(hSeg, 6), u = lu(hSeg, 7);
  let ang: number;
  if (mode < 0.72) ang = (u - 0.54) * 0.78; // -24° ~ +20° (전체 보기 · 해변 보기 둘 다 정면!)
  else if (mode < 0.88) ang = -0.56 - u * 0.52; // -32° ~ -62° (바다 · 물가 쪽 비스듬히)
  else ang = 0.40 + u * 0.52; // +23° ~ +53° (해변 · 주변 동료 쪽)
  // 멈춘 채로도 몸이 굳지 않게 느린 자연 흔들림(±8°)
  ang += Math.sin(localT * (0.42 + lu(hSeg, 8) * 0.32) + lu(hSeg, 9) * TAU) * 0.14;
  return [Math.sin(ang), Math.cos(ang)];
}
/** 이 동물의 모래사장 쉼터가 북극곰이 걷는 줄(lane — 길 좌표 z)에 걸치는가(2026-12-24). 같은 종 무리는 한 마리라도 걸치면 함께 비킨다(fishstep 이 모아 haulBlend 의 flee 로 준다).
 *  수면에 눕는 동물 · 바위 쉼터 · 해변 전체를 걷는 사람 몸(앞으로 물러선다)은 늘 false */
/** 사람 몸(갓파 · 유진)이 곰 길 앞으로 물러설 때 더 두는 여유(월드, 2026-12-24) — 둘이 같은 줄로 물러서면 겹침 밀기 · 몸 접촉이 서로를 0.3 가까이 밀어 한쪽이 곰 길 쪽으로 되밀렸다 */
const DODGE_PAD = 0.45;
export function haulInLane(length: number, scale: number, opts: { rock: Obstacle | null; share: number; deep?: number; float?: boolean; human?: boolean; lane: number }): boolean {
  const o = opts.rock; if (opts.float || opts.human || !o || o.kind !== "beach") return false;
  const dp = opts.deep || 1; beachHome(o, opts.share, length, scale, dp, false, 0, length);
  return BH.z < opts.lane + (length * 0.5) / dp;
}
/** ease 를 거꾸로 — 오르내리는 몫 R 에서 '얼마나 지났나'(0 ~ 1, 시간에 곧다) */
const unease = (v: number) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp01(v)) / 3);
/** ease 를 0 부터 x 까지 더한 값(0 ~ 0.5) */
const easeSum = (x: number) => { const t = clamp01(x); return t * t * t - (t * t * t * t) / 2; };
/** 뭍을 오가는 데 걸리는 초(haulRest 의 비탈 하나) */
const haulRampS = (id: number, perK: number, rest: number) => Math.min(HAUL_RAMP / perK, (1 - rest) * 0.4) * haulPer(denHash(id + 7)) * perK;
/** 물가 줄(shoreLine)의 셈 자리 — 프레임마다 새로 만들지 않는다 */
const SL = { x: 0, y: 0, v: 0, slope: 0, on: 0 };
/** 물가를 드나드는 줄(2026-12-30) [사용자: "해변과 물 사이 왔다갔다 하는게 너무 어색해"] — 예전엔 길을 R(쉬는 정도)로만 나눠, 절벽 옆을 5초 동안 기어오르다 턱에서 1초에 몸길이 6 ~ 12배로 튀고
 *  모래에 닿으면 5초 동안 기듯이 느려졌다. 이제 줄은 하나다: 수면에 떠서 물가로 헤엄쳐 오고 → 배가 모래에 닿는 자리(xc)에서 걷는 빠르기로 줄어 → 그대로 걸어 올라가 1초에 걸쳐 멈춘다.
 *  자리는 지난 시간 t(초) 하나로 정해진다(빠르기를 더한 값이라 풀어 쓴 식이 있다). 나갈 땐 같은 줄을 거꾸로.
 *  half = 누운 몸 두께 · yF = 떠 있을 때 몸 높이(길 좌표). 뭍인지(on)는 시각이 아니라 배가 모래에 얹힌 높이로 정한다 */
function shoreLine(t: number, T: number, L: number, walk: number, rx: number, rz: number, floorY: number, scale: number, tall: number, thick: number, sand: (x: number, z: number) => number) {
  const half = (L * 0.12 * thick) / tall, yF = FLOAT_Y - (L * 0.1 * thick) / tall, step = 0.04 * scale, bed = (x: number) => Math.max(sand(x, rz), floorY) + half;
  let xc = rx, b0 = bed(rx); for (let i = 0; i < 320 && xc > rx - 9 * scale; i++) { const b = bed(xc - step); if (b <= yF) { xc -= b0 > b ? step * clamp01((b0 - yF) / (b0 - b)) : step; break; } xc -= step; b0 = b; }
  const w1 = 1.6, w2 = 1, land = Math.max(L * 0.2, rx - xc), tMin = T * 0.28;
  let vw = walk * 1.25 * L, t1 = T - w1 / 2 - w2 / 2 - land / vw; if (t1 < tMin) { t1 = tMin; vw = land / Math.max(0.5, T - w1 / 2 - w2 / 2 - tMin); }
  const vs = Math.max(vw, Math.min(1.15 * L, 2.4)), at = (q: number) => vw * q + (vs - vw) * (Math.min(q, t1) + w1 * (clamp01((q - t1) / w1) - easeSum((q - t1) / w1))) - vw * w2 * easeSum((q - (T - w2)) / w2);
  const x = rx - (at(T) - at(t)), k = (L * 0.05) / tall;
  const high = (q: number) => { const a = bed(q), h = clamp01(0.5 + (0.5 * (a - yF)) / k); return yF + (a - yF) * h + k * h * (1 - h); };
  SL.x = x; SL.y = high(x); SL.v = vw + (vs - vw) * (1 - ease(clamp01((t - t1) / w1))) - vw * ease(clamp01((t - (T - w2)) / w2));
  SL.slope = (high(x + L * 0.12) - high(x - L * 0.12)) / (L * 0.24); SL.on = ((bed(x) - yF) * tall) / (L * thick);
}
export function haulBlend(id: number, seconds: number, length: number, scale: number, floorY: number, opts: { rock: Obstacle | null; share: number; deep?: number; tall?: number; float?: boolean; walk?: boolean; human?: boolean; fours?: boolean; /** 나눠 받은 제자리 · 모두의 자리(beachspots) */ spot?: Spot; spots?: ReadonlyMap<number, Spot>; landStand?: number; /** 뭍에서 걷는 빠르기(그려진 몸길이 배/초 — haultraits.walk) */ walkV?: number; thick?: number; sand?: (x: number, z: number) => number; /** 북극곰이 뭍에 올 참인 정도(0 ~ 1) — 그만큼 물로 비킨다(bearcourse.bearNear) */ away?: (seconds: number) => number; /** 북극곰이 걷는 줄의 앞쪽 끝(길 좌표 z, 곰 몸 폭 포함 — 2026-12-24). 주면 쉼터가 그 줄에 걸친 동물만 물로 비키고, 걸어 다니는 동물은 그 앞으로 물러선다. 안 주면 예전처럼 모두 비킨다 */ lane?: number; /** 뭍 시계(haultraits — 종 · 개체 리듬 · 곰에 놀라는 빠르기). 안 주면 예전 기본 리듬 */ tempo?: HaulTempo; /** 포유류 가족 대장 id · 가족 안 순번 · 대장 몸길이(2026-12-10) */ podLeader?: number; podSlot?: number; podLeaderLength?: number; /** 가족 수(대장 포함) — 북극곰이 오면 가족은 함께 비키거나 함께 남는다 */ podSize?: number; /** 같은 종 무리 가운데 누가 곰 길에 걸쳤다 — 이 동물도 함께 비킨다(사람 몸 제외) */ flee?: boolean }, out: Course): number {
  const podSlot = opts.podSlot ?? 0;
  const pod = opts.podLeader !== undefined && podSlot > 0;
  const tp = opts.tempo;
  const restId = tp ? tp.id : pod ? opts.podLeader! : id;
  // 가족 구성원은 어미보다 1.35 ~ 4.2초 늦게 뭍에 오르내린다 — 어미를 따라 올라가고 뒤따라 입수하는 모습
  const stagger = tp ? tp.lag : pod ? Math.min(4.2, podSlot * 1.35) : 0;
  const perK = tp ? tp.per : 1, restK = tp ? tp.rest : HAUL_REST;
  const o = opts.rock, leadL = opts.podLeaderLength ?? length;
  const onBeach = !opts.float && !!o && o.kind === "beach";
  // 가족(pod)은 어미 자리와 가족이 둘러앉는 폭으로 함께 판정한다 — 한 마리만 물에 들어가고 나머지는 남는 일이 없게
  let famZ = Infinity;
  if (onBeach && !opts.spot && opts.away && opts.lane !== undefined && opts.podLeader !== undefined && (opts.podSize ?? 1) > 1) { beachHome(o!, opts.share, leadL, scale, opts.deep || 1, false, 0, leadL); famZ = BH.z - (Math.floor((opts.podSize! - 1) / 2) * leadL * 0.63) / (opts.deep || 1); }
  if (onBeach) beachHome(o!, opts.share, length, scale, opts.deep || 1, pod, podSlot, leadL);
  // 자리를 나눠 받았으면 그 자리다(beachspots — 몸 크기만큼 떨어진 제자리). 곰 길에 걸친 무리는 fishstep 이 flee 로 알려 준다
  if (onBeach && opts.spot) { BH.x = opts.spot.x; BH.z = opts.spot.z / (opts.deep || 1); }
  // 북극곰 비키기(2026-12-24) — 예전엔 곰이 뭍에 올 참이면 뭍의 모든 동물이 같은 값으로 물에 들어갔다가 같은 순간에 돌아왔다
  //   [사용자: "다같이 물속에 들어갔다 다같이 나오는 것 같아 … 모든 개체가 무리지어 다니는건 말이안되잖아"].
  //   이제 곰이 걷는 줄(opts.lane — 해변 뒤쪽)에 쉼터가 걸친 동물만 비키고(awayK), 비키는 · 돌아오는 때도 한 마리마다 다르다(lead 초 먼저 · late 초 늦게 — 창을 넓히기만 해서
  //   곰이 오기 전에 다 비키는 것은 그대로다). 줄 앞쪽에 자리 잡은 동물은 제 리듬대로 쉬고, 걸어 다니다 줄에 들 때만 앞으로 물러선다(dodge).
  let awayK = 0, safeZ = -Infinity, awayAt: ((s: number) => number) | undefined;
  if (opts.away && !opts.float) {
    const away = opts.away, lead = tp ? tp.lead : 0, late = tp ? tp.late : 0;
    // 창을 앞뒤로 넓힌다(먼저 비키고 늦게 돌아온다). 늦는 쪽은 25초마다 한 번씩 더 본다 — 두 점만 보면 곰이 뭍에 짧게 머문 때 사이가 비어 잠깐 돌아왔다 다시 비킨다
    const nLate = Math.max(1, Math.ceil(late / 25));
    awayAt = lead || late ? (s: number) => { let m = Math.max(away(s), away(s + lead)); for (let k = 1; k <= nLate; k++) m = Math.max(m, away(s - (late * k) / nLate)); return m; } : away;
    if (opts.lane === undefined) awayK = 1;
    else if (onBeach) {
      // 비키거나(1) 남거나(0) 둘 중 하나다 — 사이 값이면 곰이 있는 내내 물가에 반쯤 걸친 채 멈춘다. 몸 길이의 절반만큼 줄에서 떨어져 있어야 남는다
      const dp = opts.deep || 1; safeZ = opts.lane + (length * 0.5) / dp;
      awayK = opts.human ? (BH.zHi < safeZ ? 1 : 0) : opts.flee ? 1 : famZ < Infinity ? (famZ < opts.lane + (leadL * 0.5) / dp ? 1 : 0) : BH.z < safeZ ? 1 : 0;
      // 물로 비키는 동물은 곰이 올 때 뭍에 없다 — 곰이 없는 동안엔 제자리를 쓴다(예전엔 이들까지 곰 길 앞줄로 잘려 해변 앞쪽 한 줄에 포개졌다)
      if (opts.spot && awayK === 1 && !opts.human) safeZ = -Infinity;
    }
  }
  const restAt = awayK > 0 ? (s: number) => haulRest(restId, s - stagger, perK, restK) * (1 - awayK * awayAt!(s)) : (s: number) => haulRest(restId, s - stagger, perK, restK);
  let R = restAt(seconds);
  // 물가로 오는 몫(near) · 수면으로 떠오르는 몫(rise) — 뭍에 오르기(R) 전부터, 내려온 뒤까지. 오르는 때를 시계로 미리 알 수 있어 앞뒤 시각의 R 을 읽어 정한다(시각만의 함수라 두 폰이 같다).
  //   떠오르기가 먼저다: 제 길을 헤엄치며 천천히 올라온 뒤 물가로 온다 — 예전엔 절벽 옆을 곧게 기어올랐다
  const beachWalk = !!(opts.sand && onBeach), rampT = beachWalk ? haulRampS(restId, perK, restK) : 0;
  //   헤엄치는 시간이 넉넉한 종(물범 · 바다사자 · 바다코끼리 — 몸이 크고 느리다)은 그만큼 일찍부터 천천히 온다(slack 0 ~ 1)
  const slack = beachWalk ? clamp01((((1 - restK) * perK) / HAUL_RAMP - 6) / 4) : 0, n2 = rampT * (0.65 + 0.4 * slack), n3 = rampT * (0.65 + 0.8 * slack), r2 = rampT * (1.1 + 0.4 * slack), r3 = rampT * (1.6 + 0.8 * slack);
  const nearAt = (s: number) => { const r = restAt(s); return r >= 1 ? 1 : Math.max(r, (restAt(s + rampT * 0.65) + restAt(s + n2) + restAt(s + n3)) / 3, (restAt(s - rampT * 0.65) + restAt(s - n2) + restAt(s - n3)) / 3); };
  const riseAt = (s: number) => { const n = nearAt(s); return n >= 1 ? 1 : Math.max(n, (restAt(s + rampT * 0.65) + restAt(s + r2) + restAt(s + r3)) / 3, (restAt(s - rampT * 0.65) + restAt(s - r2) + restAt(s - r3)) / 3); };
  let near = beachWalk ? nearAt(seconds) : R, rise = beachWalk ? riseAt(seconds) : R;
  out.land = 0; out.pass = 0;
  out.sleep = 0;
  out.actSeed = undefined;
  // 먹이를 주면 쉬다가도 먹으러 간다
  const hungry = 1 - clamp01((out.feed ?? 0) * 1.5);
  R *= hungry; near *= hungry; rise *= hungry;
  if (rise <= 0) { out.upright = 0; out.fours = 0; return 0; }
  const h = denHash(id + 7), hLead = pod ? denHash(opts.podLeader! + 7) : h;
  // 바위 · 수면에서 쉴 때의 잠 — 다 올라와 자리 잡은 뒤(앞뒤 6초), 62초에 28초쯤. 모래사장에서 걷는 몸은 걷는 길의 표(landstroll)가 정한다
  const still = Math.min(restAt(seconds - 6), restAt(seconds + 6)), nu = (((seconds + 62 * unit(h, 149)) % 62) + 62) % 62;
  out.sleep = smooth01((still - 0.9) / 0.1) * smooth01(nu / 2) * smooth01((30 - nu) / 2);
  let rx: number, ry: number, rz: number, ground = 0;
  // 몸이 보는 쪽 — 앞유리 쪽으로 비스듬히, 20초마다 천천히 고개를 돌린다(좌우 0.35 rad)
  const a0 = (unit(h, 131) < 0.5 ? 0 : Math.PI) + (unit(h, 137) - 0.5) * 0.8 + Math.sin(seconds / 20 * TAU + unit(h, 139) * TAU) * 0.35;
  let fx = Math.cos(a0), fz = Math.abs(Math.sin(a0)) * 0.5 + 0.15;
  if (opts.float) {
    // 수면에 누워 쉰다(해달, 2026-11-20) — 쉼마다(한 바퀴마다) 다른 자리, 수조 왼쪽 반(모래사장 · 바위와 먼 물 위). 쉬는 동안 천천히 떠 가고 고개를 돌린다.
    //   포유류 가족(pod)이면 어미 옆에 나란히 떠서 함께 쉰다(해달 떼 짓기 rafting).
    //   몸 가운데는 수면 바로 아래(뛰어오르기의 누워 떠 있기와 같은 높이 — 몸길이 0.08 아래). 길 좌표 높이라 tall 로 나눈다
    const hf = hLead, deep = opts.deep || 1;
    // 자리를 바꾸는 때는 헤엄치는 한가운데다(2026-12-30) — 예전엔 쉼이 끝나는 순간 다음 자리로 바뀌어, 떠나는 첫 1초에 몸길이 6배/초로 옆으로 튀었다
    const hc = denHash(restId + 7), per = haulPer(hc) * perK, n = Math.floor(((seconds - stagger) + per * unit(hc, 127)) / per - (1 - restK) / 2), hn = Math.imul(hf ^ (n * 40503), 2654435761) >>> 0;
    const lim = 5 * scale - length * 0.6, zl = Math.max(0.2, roomZ(length / 2) * deep - 0.3);
    const drift = Math.sin(seconds / 11 + unit(hn, 7) * TAU);
    rx = Math.max(-lim, Math.min(lim, (-0.15 - 0.6 * unit(hn, 3)) * 5 * scale + drift * leadL * 0.6));
    rz = Math.max(-zl, Math.min(zl, (unit(hn, 5) - 0.35) * 2 * zl + Math.cos(seconds / 13 + unit(hn, 9) * TAU) * leadL * 0.4)) / deep;
    fx = unit(hn, 11) < 0.5 ? 1 : -1; fz = 0.3 * Math.sin(seconds / 17 + unit(hn, 13) * TAU);
    if (pod) {
      const hand = podSlot % 2 === 1 ? 1 : -1, pair = Math.ceil(podSlot / 2);
      const zOff = hand * pair * (leadL * 0.28 + length * 0.34);
      const xOff = -fx * (pair - 1) * length * 0.25 + Math.sin(seconds / 9 + id) * length * 0.08;
      rx = Math.max(-lim, Math.min(lim, rx + xOff));
      rz = Math.max(-zl, Math.min(zl, rz * deep + zOff)) / deep;
      fz = 0.3 * Math.sin(seconds / 17 + unit(h, 13) * TAU);
    }
    ry = FLOAT_Y - (length * 0.08) / (opts.tall || 1);
  } else if (o && o.kind === "beach") {
    // 모래사장 쉼터 자리 — beachHome(위에서 이미 계산했다)
    rx = BH.x; rz = BH.z;
    ry = floorY + o.h + (length * 0.12 * (opts.thick ?? 1)) / (opts.tall || 1);
    fx = -1; fz = 0.25 + (unit(h, 131) - 0.5) * 0.5;
  } else if (o) {
    // 바위 꼭대기 — 나눠 쓰면 양옆으로 비켜 눕는다. 둥근 바위라 가운데에서 멀수록 조금 낮다
    const sh = opts.share, off = sh === 0 ? 0 : (sh % 2 ? 1 : -1) * Math.ceil(sh / 2) * Math.min(o.r * 0.55, length * 0.6);
    // 바위 앞 어깨(앞유리 쪽)에 눕는다 — 꼭대기 한가운데면 큰 바위 뒤로 숨어 안 보였다(2026-11-14). 높이는 둥근 언덕의 그 자리 높이 + 몸 두께(물리 밀어내기와 같은 언덕)
    const front = o.r * 0.35, d = Math.min(0.95, Math.hypot(off, front) / Math.max(0.05, o.r));
    const lim = 5 * scale - length * 0.42;
    rx = Math.max(-lim, Math.min(lim, o.x + off)); rz = o.z + front / (opts.deep || 1); ry = floorY + o.h * Math.sqrt(1 - d * d) + (length * 0.12 * (opts.thick ?? 1)) / (opts.tall || 1); // 몸 두께는 월드 길이 — 길 좌표의 높이는 엔진이 tall 배로 늘리므로 미리 나눈다(안 나누면 6단계에서 바위 위로 붕 떴다)
  } else {
    // 바위가 없으면 뒤 유리 앞 모래 위 — 가족이면 어미 옆에 나란히
    const baseRx = (unit(hLead, 141) - 0.5) * 4 * scale;
    const lim = 5 * scale - length * 0.42;
    const famX = pod ? (podSlot % 2 === 1 ? 1 : -1) * Math.ceil(podSlot / 2) * (leadL * 0.38 + length * 0.38) : 0;
    rx = Math.max(-lim, Math.min(lim, baseRx + famX)); rz = -roomZ(length / 2) * 0.8; ry = floorY + (length * 0.15 * (opts.thick ?? 1)) / (opts.tall || 1); ground = 1; // 몸 두께 — 0.1 이면 모래에 몸길이 7 ~ 8% 박혔다(2026-11-20)
    fz = Math.abs(fz);
  }
  // 펭귄 · 유진 · 갓파 — 땅 위에선 두 발로 서서 해변 · 쉼터 둘레를 걸어 다니다 멈춘다.
  let walkUp = 0;
  // 모래사장 길(opts.sand — 아래)은 물을 나와 모래를 걷는 동안(R 0.55 ~ 1) 내내 서서 걷는다
  if (opts.walk && !opts.float) {
    walkUp = beachWalk ? 0 : smooth01((R - 0.82) / 0.18);
    const beachMax = o && o.kind === "beach" ? (o.maxX ?? BEACH_RIGHT_X * scale) : 5 * scale;
    const lim = beachMax - length * 0.42;
    if (beachWalk && near > 0) {
      // 모래사장(2026-12-28) — 뭍에 올라와 있는 한 번을 통째로 지은 길(landstroll)에서 읽는다. 늘 보는 쪽으로만 걷고, 서서 돌고, 물가에서 시작해 물가에서 끝난다
      //   아직 물속이면(R 0) 곧 오를(막 내려온) 그 한 번의 길을 읽는다 — 올라설 자리로 헤엄쳐 가야 한다
      const g = strollNow(id, R > 0 || near <= 0 ? seconds : restAt(seconds + rampT * 0.65) >= restAt(seconds - rampT * 0.65) ? seconds + rampT * 0.65 : seconds - rampT * 0.65, length, scale, opts, restAt, lim, safeZ);
      rx = g.x; rz = g.z / (opts.deep || 1); fx = Math.cos(g.a); fz = Math.sin(g.a) / (opts.deep || 1); out.sleep = g.s ?? 0; // fishstep 이 c.dz *= deep 를 곱하므로 미리 나눠 월드 각도를 맞춘다
      if (opts.human) out.actSeed = (landHash(id, 7919 * g.n + g.k + 1) & 0x7fffffff) || 1;
    } else if (beachWalk) {
      // 아직 떠오르는 중 — 올라설 자리는 물가로 올 때(near) 읽는다
    } else if (opts.human) {
      // 유진 · 갓파(2026-12-21 [사용자: "정면을 보고 춤을추던 정말 코딩되어있는 움직임이 아니고 랜덤성 있었으면"]):
      //   고정 사인파 왕복 대신, 넓은 해변 곳곳으로 매번 다른 목적지 · 걷기/멈춤 시간 · 곡선 동선으로 자유롭게 산책하고,
      //   멈출 때는 주로 정면(카메라 쪽 +Z)을 보며 가끔 바다 · 주변 동료 쪽도 자연스럽게 바라보며 랜덤 춤/포즈(out.actSeed)를 춘다.
      const deep = opts.deep || 1;
      const sl = landSlice(id, seconds), hSeg = landHash(id, sl.seg);
      out.actSeed = (landHash(id, sl.seg + 1) & 0x7fffffff) || 1;
      const [stopFx, stopFz] = humanStopFace(hSeg, Math.max(0, sl.localT - sl.walk));
      const [prevFx, prevFz] = humanStopFace(landHash(id, sl.seg - 1), sl.prevStop);
      const wrapA = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));
      const aPrev = Math.atan2(prevFx, prevFz), aStop = Math.atan2(stopFx, stopFz);
      {
        const span = Math.min(length * 0.85, o ? o.r * 0.34 : length * 0.85);
        const posOf = (k: number) => (lu(landHash(id, k), 4) * 2 - 1) * span;
        const ax = posOf(sl.seg), bx = posOf(sl.seg + 1), walking = sl.localT < sl.walk;
        let offX = bx, gx = stopFx, gz = stopFz;
        if (walking) {
          const u = sl.localT / sl.walk, s = u * u * (3 - 2 * u);
          offX = ax + (bx - ax) * s;
          const aWalk = Math.abs(bx - ax) > 0.02 ? (bx > ax ? Math.PI / 2 : -Math.PI / 2) : aStop;
          const turnStart = smooth01(u / 0.38), turnEnd = smooth01((u - 0.62) / 0.38);
          const aFin = aWalk + wrapA(aPrev - aWalk) * (1 - turnStart) + wrapA(aStop - aWalk) * turnEnd;
          gx = Math.sin(aFin); gz = Math.cos(aFin);
        }
        rx = Math.max(-lim, Math.min(lim, rx + offX * walkUp));
        fx = fx * (1 - walkUp) + gx * walkUp;
        fz = fz * (1 - walkUp) + (gz / deep) * walkUp;
      }
    } else {
      const st = Math.max(0, Math.min(0.8, opts.landStand ?? 0));
      const base = pod ? seconds * 0.16 * (1 - st) + unit(hLead, 151) * TAU - podSlot * 0.38 : seconds * 0.16 * (1 - st) + unit(h, 151) * TAU;
      // 반 바퀴(π)마다 끝(sin = ±1 — cos 가 0 이라 빠르기가 이어진다)에서 st 몫만큼 멈춰 선다
      const ph = standPhase(base, st);
      {
        const span = Math.min(length * 0.8, o ? o.r * 0.3 : length * 0.8);
        rx = Math.max(-lim, Math.min(lim, rx + Math.sin(ph) * span * walkUp));
        const mv = Math.cos(ph), w = walkUp * smooth01((Math.abs(mv) - 0.15) / 0.3);
        fx = fx * (1 - w) + Math.sign(mv) * w; fz *= 1 - w * 0.7;
      }
    }
  }
  const fl = hyp2(fx, fz); fx /= fl; fz /= fl;
  if (beachWalk) {
    // 모래사장으로 오르내리는 길 — 줄의 모양은 shoreLine 머리 주석. 여기서는 헤엄 길(out)과 그 줄을 섞는다: 높이는 rise 만큼 먼저, 가로는 near 만큼.
    //   줄 위의 자리는 '오르기 시작한 뒤 지난 초'(R 을 거꾸로 푼 값 — 곰을 피해 도로 내려가도 이어진다)로 정한다
    const deep = opts.deep || 1, tall = opts.tall || 1, u = unease(R), h = 0.1, f = 1 / (2 * h);
    shoreLine(u * rampT, rampT, length, opts.walkV ?? 0.35, rx, rz, floorY, scale, tall, opts.thick ?? 1, opts.sand!);
    const sx = out.x, sy = out.y, sz = out.z, dN = hungry * (nearAt(seconds + h) - nearAt(seconds - h)) * f, dU = hungry * (riseAt(seconds + h) - riseAt(seconds - h)) * f;
    // 오르는 중인가 — 상태가 아니라 앞뒤 시각의 값으로 본다(두 폰이 같다)
    const sg = nearAt(seconds + 0.2) + restAt(seconds + 0.2) >= near + R ? 1 : -1, yT = near > 0 ? SL.y : FLOAT_Y - (length * 0.1 * (opts.thick ?? 1)) / tall;
    if (near > 0) { out.x = sx + (SL.x - sx) * near; out.z = sz + (rz - sz) * near; }
    out.y = sy + (yT - sy) * rise;
    // 가는 쪽 = 실제 빠르기(헤엄 길의 빠르기 + 섞는 몫이 바뀌는 빠르기 + 줄 위의 빠르기). 다 올라서면 산책 길의 방향으로 넘어간다
    const dl = hyp3(out.dx, out.dy * tall, out.dz * deep) || 1, v0 = (0.55 * Math.max(out.vtop ?? 0, length * 0.8)) / dl, run = u > 0 && u < 1 ? sg * SL.v : u >= 1 ? 0 : sg * SL.v * 0.5;
    let tx = out.dx * v0 * (1 - near) + (near > 0 ? (SL.x - sx) * dN + run * near : 0), tz = out.dz * v0 * (1 - near) + (near > 0 ? (rz - sz) * dN : 0), ty = out.dy * v0 * (1 - rise) + (yT - sy) * dU + (near > 0 ? SL.slope * run * near : 0);
    const th = hyp2(tx, tz * deep), end = smooth01((u - 0.94) / 0.06), lim = 0.62 * th; if (Math.abs(ty * tall) > lim) ty = (Math.sign(ty) * lim) / tall;
    const tl = hyp3(tx, ty * tall, tz * deep);
    if (tl > 1e-6) { tx /= tl; ty /= tl; tz /= tl; } else { tx = out.dx / dl; ty = out.dy / dl; tz = out.dz / dl; }
    out.dx = tx + (fx - tx) * end; out.dy = ty * (1 - end); out.dz = tz + (fz - tz) * end;
    // 몸이 따라갈 수 있게 이 길의 가장 빠른 빠르기를 알린다(fishstep 의 몸 단계)
    out.vtop = Math.max(out.vtop ?? 0, ((1.5 / Math.max(1, rampT)) * hyp3((SL.x - sx) * (near > 0 ? 1 : 0), (yT - sy) * tall * 0.6, (rz - sz) * deep * (near > 0 ? 1 : 0)) + SL.v) * 0.9);
    out.land = smooth01((SL.on + 0.02) / 0.16) * smooth01((near - 0.6) / 0.4); out.pass = smooth01((near - 0.5) / 0.5);
    // 두 발로 서는 몸은 배가 모래에 닿은 뒤에 일어선다 — 네 발은 딛기 시작한다
    if (opts.walk) walkUp = smooth01((SL.on - 0.03) / 0.2) * out.pass;
    const go = near * (1 - end);
    out.effort = Math.max(out.effort * (1 - R) + 0.12 * R, (1.1 - 0.6 * out.land) * go); out.amp = Math.max(out.amp * (1 - R) + 0.12 * R, (0.95 - 0.55 * out.land) * go); out.turn *= 1 - near;
  } else {
    // 쉼터로 오갈 때(2026-11-20) [사용자: "포유류 움직임이 너무 이상해"] — 예전엔 헤엄 길과 쉼터를 곧장 섞었다(높이는 일찍 √R, 가로는 늦게 R²).
    //   그래서 몸은 눕힌 채 승강기처럼 곧게 떠오르거나 가라앉고(오가는 동안의 60 ~ 75%), 머리 방향은 따로 섞여 뒤로 · 옆으로 미끄러졌고(움직이는 프레임의 8 ~ 17%),
    //   꼬리 젓기는 쉬는 값으로 줄어 젓지 않고 떠갔다. 이제 쉼터 앞 물속 한 점(W — 바위면 바깥쪽 · 모래사장이면 물 쪽, 몸길이만큼 떨어지고 조금 아래)을 지나는
    //   곡선(이차 베지어 헤엄 자리 → W → 쉼터)을 머리부터 헤엄쳐 오르내리고, 머리는 가는 쪽을 보다가 끝에서 쉬는 방향으로 돈다. 오가는 동안은 힘껏 젓는다
    const deep = opts.deep || 1, tall = opts.tall || 1;
    // 다가오는 쪽 — 바위는 바위 가운데에서 쉼터 쪽(바깥), 모래사장은 물 쪽(왼쪽), 바위가 없으면(뒤 유리 앞 모래) 앞쪽
    let ax = o ? rx - o.x : 0, az = o ? (rz - o.z) * deep : 1;
    if (o?.kind === "beach") { ax = -1; az = 0; }
    // 수면에 누우러 갈 때는 지금 헤엄 자리 쪽에서 — 그 방향으로 '올라갈 높이 × 1.2' 떨어진 수면 아래 점(W)을 지나 비스듬히 떠오른다
    if (opts.float) { const sx0 = out.x - rx, sz0 = (out.z - rz) * deep, sl = hyp2(sx0, sz0); if (sl > 1e-3) { ax = sx0 / sl; az = sz0 / sl; } else { ax = -fx; az = 0; } }
    const al = hyp2(ax, az) || 1; ax /= al; az /= al;
    // 수면에 누우러 갈 때는 올라갈 높이만큼 옆으로도 — 위로 늘린 수조(9 · 11단계)에서 곧게 솟지 않게(가로 거리 = 높이 × 1.2, 유리 안)
    const reach = opts.float ? Math.max(length * 1.1, Math.abs(out.y - ry) * tall * 1.2) : length * 1.1;
    const wx = Math.max(-(5 * scale - length * 0.6), Math.min(5 * scale - length * 0.6, rx + ax * reach)), wz0 = Math.max(-(roomZ(length / 2) * deep - 0.2), Math.min(roomZ(length / 2) * deep - 0.2, rz * deep + az * reach)) / deep, wy = opts.float ? ry - (length * 0.7) / tall : o ? Math.max(floorY + (length * 0.25) / tall, ry - (length * 0.65) / tall) : ry + (length * 0.45) / tall, wz = opts.float ? wz0 : rz + (az * length * 1.1) / deep;
    const u = R, a0 = (1 - u) * (1 - u), a1 = 2 * u * (1 - u), a2 = u * u;
    const sx = out.x, sy = out.y, sz = out.z;
    out.x = a0 * sx + a1 * wx + a2 * rx; out.y = a0 * sy + a1 * wy + a2 * ry; out.z = a0 * sz + a1 * wz + a2 * rz;
    // 가는 쪽 — 곡선의 접선(올라가는 중이면 앞으로, 내려가는 중이면 뒤로). 위아래 기울기는 몸이 서지 않게 50° 안으로
    const into = restAt(seconds + 0.2) >= R, sg = into ? 1 : -1;
    let tx = sg * (2 * (1 - u) * (wx - sx) + 2 * u * (rx - wx)), ty = sg * (2 * (1 - u) * (wy - sy) + 2 * u * (ry - wy)), tz = sg * (2 * (1 - u) * (wz - sz) + 2 * u * (rz - wz));
    const th = hyp2(tx, tz * deep); if (Math.abs(ty * tall) > 1.2 * th) ty = Math.sign(ty) * 1.2 * th / tall;
    const tl = hyp3(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // 가는 쪽을 보는 몫 — 오가는 한가운데 1, 끝(쉼터 위)에선 쉬는 방향, 처음(헤엄 길)에선 헤엄 방향
    const travel = Math.min(1, u / 0.12) * (1 - smooth01((u - 0.93) / 0.07));
    const dl = hyp3(out.dx, out.dy, out.dz) || 1;
    let hx = out.dx / dl * (1 - R) + fx * R, hy = out.dy / dl * (1 - R), hz = out.dz / dl * (1 - R) + fz * R;
    hx += (tx - hx) * travel; hy += (ty - hy) * travel; hz += (tz - hz) * travel;
    out.dx = hx; out.dy = hy; out.dz = hz;
    // 오가는 동안은 힘껏 젓는다(쉬는 값으로 줄면 젓지 않고 떠간다)
    out.effort = Math.max(out.effort * (1 - R) + 0.12 * R, 1.1 * travel); out.amp = Math.max(out.amp * (1 - R) + 0.12 * R, 0.95 * travel); out.turn *= 1 - R;
  }
  // 해변 길(beachWalk)은 out.y 에 이미 모래 높이(opts.sand)가 반영되므로 모래 경사 전(R 0.3)까지 out.ground 를 0 으로 줄여 모래 높이가 두 번 더해지지 않게 한다
  out.hover = out.hover * (1 - R) + R; out.ground = beachWalk ? out.ground * (1 - smooth01(rise / 0.3)) : out.ground * (1 - R) + ground * R; out.puff = -1;
  // 쉼터에선 주둥이 박기 · 질주를 거둔다(헤엄 길이 정한 몫을 쉬는 만큼 줄인다)
  const off = beachWalk ? rise : R; if (out.nose) out.nose *= 1 - off; if (out.burst) out.burst *= 1 - off;
  // 누워 쉬는 해달 — 수면에 거의 닿은 끝(R 0.75 ~ 1)에 배를 위로 굴리고, 떠날 때 다시 엎드린다
  out.belly = opts.float ? smooth01((R - 0.75) / 0.25) : 0;
  out.upright = opts.fours ? 0 : walkUp; out.fours = opts.fours ? walkUp : 0;
  return R;
}

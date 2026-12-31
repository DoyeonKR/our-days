import { GALAPAGOS_ANATOMY } from "../galapagos.ts";
import { CAPE_ANATOMY } from "../capefamilies.ts";
import { SPOT_ANATOMY } from "../spotfamilies.ts";
export type Anatomy = {
  kind: "fish" | "ray" | "jelly" | "dragon" | "star" | "cephalopod";
  /** Body volume prior in the cropped source image; fins keep their actual source outline. */
  cx: number; cy: number; rx: number; ry: number; depth: number;
  frequency: number; flex: number; tail: number;
};
const families: Record<string, Partial<Anatomy>> = {
  moray: { frequency: 2.6, flex: .16 },
  electric_eel: { frequency: 2.5, flex: .16 },
  loach: { frequency: 3.3, flex: .14 },
  frilled_shark: { frequency: 2.4, flex: .14 },
  boxfish: { frequency: 3.0, flex: .09 },
  sunfish: { frequency: 2.2, flex: .08 },
  seahorse: { frequency: 2.6, flex: .08 },
  crucian: { cx: .64, rx: .33, ry: .31, depth: .25, frequency: 3.8 },
  pale_chub: { cx: .62, rx: .35, ry: .16, depth: .17, frequency: 5.5 },
  chinese_minnow: { cx: .62, rx: .35, ry: .17, depth: .18, frequency: 5.0 },
  smelt: { cx: .62, rx: .35, ry: .14, depth: .16, frequency: 5.5 },
  bullhead: { cx: .64, rx: .34, ry: .23, depth: .24, frequency: 3.5 },
  common_carp: { cx: .63, rx: .35, ry: .27, depth: .30, frequency: 3.5 },
  masu_salmon: { cx: .63, rx: .35, ry: .19, depth: .21, frequency: 4.8 },
  snakehead: { cx: .60, rx: .38, ry: .20, depth: .23, frequency: 3.4, flex: .14 },
  mandarin_fish: { cx: .64, rx: .34, ry: .27, depth: .27, frequency: 3.8 },
  perch_kkeokji: { cx: .63, rx: .34, ry: .25, depth: .23, frequency: 4.0 },
  eel: { cx: .51, rx: .48, ry: .13, depth: .08, frequency: 2.6, flex: .22 },
  lenok: { cx: .63, rx: .35, ry: .21, depth: .22, frequency: 4.6 },
  mackerel: { cx: .62, rx: .35, ry: .18, depth: .22, frequency: 5.8, flex: .07 },
  rockfish_bollak: { cx: .65, rx: .31, ry: .28, depth: .25, frequency: 3.5 },
  black_seabream: { cx: .64, rx: .33, ry: .31, depth: .25, frequency: 3.8 },
  hairtail: { cx: .51, rx: .48, ry: .15, depth: .035, frequency: 2.7, flex: .22 },
  barred_knifejaw: { cx: .65, rx: .32, ry: .34, depth: .27, frequency: 3.7 },
  cutlassfish_pollock: { cx: .63, rx: .35, ry: .19, depth: .22, frequency: 4.5 },
  sailfin_sandfish: { cx: .65, rx: .32, ry: .23, depth: .23, frequency: 4.1 },
  puffer: { cx: .62, rx: .35, ry: .31, depth: .34, frequency: 3.0 },
  starfish: { kind: "star", cx: .5, rx: .42, ry: .42, depth: .16, frequency: 1.0, flex: .05 },
  squid: { kind: "cephalopod", cx: .30, rx: .26, ry: .18, depth: .22, frequency: 3.4, flex: .13 },
  octopus: { kind: "cephalopod", cx: .28, rx: .24, ry: .30, depth: .32, frequency: 2.0, flex: .19 },
  giant_squid: { kind: "cephalopod", cx: .25, rx: .22, ry: .17, depth: .23, frequency: 2.4, flex: .14 },
  kraken: { kind: "cephalopod", cx: .26, rx: .23, ry: .28, depth: .36, frequency: 1.6, flex: .20 },
  gulper_eel: { cx: .73, rx: .24, ry: .25, depth: .24, frequency: 3.0, flex: .22 },
  anglerfish: { cx: .64, rx: .32, ry: .33, depth: .34, frequency: 2.8 },
  oarfish: { cx: .50, rx: .48, ry: .22, depth: .055, frequency: 2.5, flex: .20 },
  coelacanth: { cx: .63, rx: .34, ry: .25, depth: .30, frequency: 3.1 },
  nurse_shark: { cx: .62, rx: .36, ry: .20, depth: .24, frequency: 2.7, flex: .075 },
  leopard_shark: { cx: .63, rx: .35, ry: .18, depth: .23, frequency: 3.1, flex: .065 },
  blue_shark: { cx: .64, rx: .34, ry: .14, depth: .20, frequency: 3.4, flex: .055 },
  hammerhead: { cx: .60, rx: .34, ry: .19, depth: .22, frequency: 3.1, flex: .055 },
  great_white: { cx: .64, rx: .35, ry: .23, depth: .34, frequency: 3.2, flex: .045 },
  megamouth: { cx: .62, rx: .36, ry: .26, depth: .35, frequency: 2.3, flex: .065 },
  flounder: { cx: .60, rx: .35, ry: .36, depth: .065, frequency: 3.0, flex: .07 },
  rockfish: { cx: .64, rx: .32, ry: .28, depth: .27, frequency: 3.5 },
  sea_bream: { cx: .63, rx: .32, ry: .32, depth: .24, frequency: 3.8 },
  sea_bass: { cx: .63, rx: .35, ry: .20, depth: .23, frequency: 4.1 },
  salmon: { cx: .63, rx: .35, ry: .19, depth: .24, frequency: 4.8 },
  yellowtail: { cx: .63, rx: .34, ry: .22, depth: .28, frequency: 5.2, flex: .065 },
  croaker: { cx: .63, rx: .35, ry: .22, depth: .24, frequency: 3.8 },
  striped_jack: { cx: .63, rx: .33, ry: .27, depth: .24, frequency: 4.7 },
  guppy: { cx: .71, rx: .27, ry: .13, depth: .21, tail: .43, flex: .16 },
  tetra: { cx: .63, rx: .35, ry: .16, depth: .20, tail: .30, frequency: 6.5 },
  sweetfish: { cx: .61, rx: .36, ry: .17, depth: .19, tail: .27, frequency: 5.4 },
  catfish: { cx: .46, cy: .54, rx: .42, ry: .20, depth: .25, tail: .25, frequency: 3.2, flex: .14 },
  jellyfish: { kind: "jelly", cx: .50, cy: .32, rx: .40, ry: .28, depth: .40, frequency: 1.8, flex: .04 },
  goldfish: { cx: .69, rx: .27, ry: .29, depth: .35, tail: .42, frequency: 3.6 },
  betta: { cx: .77, rx: .21, ry: .16, depth: .19, tail: .54, flex: .24, frequency: 3.8 },
  angel: { cx: .70, rx: .24, ry: .23, depth: .16, tail: .43, frequency: 3.4 },
  clown: { cx: .64, rx: .34, ry: .29, depth: .29, tail: .29, frequency: 4.8 },
  discus: { cx: .64, rx: .33, ry: .43, depth: .20, tail: .29, frequency: 3.1 },
  koi: { cx: .64, rx: .34, ry: .17, depth: .27, tail: .29, frequency: 3.7 },
  arowana: { cx: .61, rx: .37, ry: .17, depth: .23, tail: .25, frequency: 3.1 },
  bluefin: { cx: .66, rx: .33, ry: .19, depth: .34, tail: .30, frequency: 7.3, flex: .055 },
  whale_shark: { cx: .65, rx: .34, ry: .19, depth: .33, tail: .29, frequency: 2.4, flex: .055 },
  // 홍어(2026-11-13) — GLB 는 민물가오리와 같은 납작한 몸 · 같은 뼈(fin_L/R 가 날개)인데 물고기로 잡혀 모래 위에서 뱀처럼 좌우로 꿈틀댔다. 가오리처럼 날개를 친다
  // 해양 포유류(2026-11-13) — 큰 짐승이라 박자가 느리다
  spotted_seal: { frequency: 2.2, flex: .1 }, fur_seal: { frequency: 1.8, flex: .1 }, steller_sea_lion: { frequency: 1.5, flex: .1 },
  japanese_sea_lion: { frequency: 1.6, flex: .1 }, sea_otter: { frequency: 2.4, flex: .12 }, otter: { frequency: 3, flex: .14 },
  orca: { frequency: 1.2, flex: .08 },
  // 고래 5종(2026-11-18) — 몸이 클수록 꼬리 박자가 느리다 · 톱상어는 가늘고 긴 몸
  minke_whale: { frequency: 1.1, flex: .08 }, gray_whale: { frequency: .9, flex: .08 }, humpback_whale: { frequency: .85, flex: .08 },
  sperm_whale: { frequency: .8, flex: .07 }, blue_whale: { frequency: .7, flex: .07 }, sawshark: { frequency: 2.6, flex: .1 }, walrus: { frequency: 1.4, flex: .1 }, beluga: { frequency: 1.15, flex: .09 }, bottlenose_dolphin: { frequency: 2.1, flex: .1 }, manatee: { frequency: .7, flex: .08 }, dugong: { frequency: .85, flex: .08 }, kappa: { frequency: 2.2, flex: .1 }, yujin: { frequency: 1.1, flex: .04 }, emperor_penguin: { frequency: 2.4, flex: .08 },
  polar_bear: { frequency: 1.1, flex: .06 },
  gentoo_penguin: { frequency: 2.8, flex: .08 }, chinstrap_penguin: { frequency: 2.8, flex: .08 }, adelie_penguin: { frequency: 2.8, flex: .08 },
  toothfish: { frequency: 2.0, flex: .1 }, icefish: { frequency: 2.4, flex: .1 }, clione: { frequency: 2.2, flex: .03 }, salp: { frequency: 1.2, flex: .12 },
  sea_pig: { frequency: .8, flex: .05 }, giant_isopod: { frequency: 1.0, flex: .03 }, antarctic_urchin: { frequency: .5, flex: .01 },
  skate: { kind: "ray", cx: .66, cy: .52, rx: .30, ry: .30, depth: .12, frequency: 2.0, flex: .12 },
  ray: { kind: "ray", cx: .69, cy: .57, rx: .30, ry: .31, depth: .20, frequency: 2.3, flex: .12 },
  manta: { kind: "ray", cx: .69, cy: .49, rx: .27, ry: .18, depth: .22, frequency: 2.1, flex: .12 },
  rising: { cx: .56, rx: .41, ry: .20, depth: .24, frequency: 2.6, flex: .14 },
  astral: { cx: .70, rx: .28, ry: .22, depth: .22, frequency: 2.5, flex: .20 },
  ...GALAPAGOS_ANATOMY,
  ...CAPE_ANATOMY,
  ...SPOT_ANATOMY,
};

export function anatomy(family: string, key: string): Anatomy {
  const a: Anatomy = { kind: "fish", cx: .66, cy: .50, rx: .31, ry: .20, depth: .25, frequency: 4.6, flex: .10, tail: .32, ...families[family] };
  if (key.startsWith("fry_") || key.startsWith("juv_")) {
    if (["guppy", "betta", "goldfish"].includes(family)) { a.cx -= .08; a.rx += .08; }
    a.flex *= .7;
  }
  if (key === "comet_gold") { a.ry = .17; a.depth = .23; }
  if (key === "fry_flounder") Object.assign(a, { cx: .63, rx: .34, ry: .14, depth: .12 });
  if (key === "ranchu_gold" || key === "oranda_gold") { a.rx = .30; a.ry = .34; a.depth = .39; }
  if (key === "ryukin_gold") { a.ry = .30; a.depth = .32; }
  if (key === "veil_betta") { a.cx = .76; a.cy = .40; }
  if (key === "moon_jelly") Object.assign(a, { kind: "jelly", cx: .50, cy: .20, rx: .35, ry: .19, depth: .43, frequency: 2.1 });
  if (key === "aurora_ray") Object.assign(a, families.manta, { cx: .70 });
  if (/imugi|dragonfish/.test(key)) Object.assign(a, { kind: "dragon", cx: .57, cy: .48, rx: .43, ry: .29, frequency: 2.5, flex: .12 });
  return a;
}

/** 헤엄치는 몸의 물결 — 마디(머리 쪽 0 → 꼬리 5)마다 흔드는 폭과 마디 사이 늦음(rad).
 *  옛 식은 모든 종이 같은 물결(폭 .02+i·.018 · 늦음 .62)이라 장어도 참치도 붕어처럼 헤엄쳤다. */
export type BendProfile = {
  kind: Anatomy["kind"];
  /** 마디 6개의 좌우 흔들림 폭(rad) */
  amp: readonly number[];
  /** 마디 사이 늦음(rad) — 1 에 가까우면 몸 전체에 물결이 한 번 지나간다(장어) */
  lag: number;
  /** 가슴 · 등 지느러미 폭(rad) */
  fin: number;
  /** 지느러미 박자(꼬리 박자 배수) — 엔젤 · 디스커스는 가슴지느러미로 노 젓듯 더 빨리 부친다 */
  finRate: number;
  /** 가슴지느러미 쓰는 법(2026-11-13) — 없으면 꼬리 박자에 맞춰 위아래로 젓는다(대부분의 경골어).
   *  stiff: 상어 · 다랑어 · 새치처럼 굳은 날개 — 젓지 않고 펴 둔 채 오르내릴 때 앞쪽을 들거나 숙이고, 돌 때 안쪽 지느러미를 내려 몸을 기울인다.
   *  fold: stiff 에 더해 빨리 갈수록 몸 옆 홈에 접어 붙인다(다랑어 · 고등어 · 방어 · 새치). alt: 좌우를 엇갈려 젓는다(실러캔스 — 네발짐승의 걸음처럼) */
  pect?: "stiff" | "fold" | "alt";
  /** 가오리 날개 폭(rad, 가오리가 아니면 0) */
  wing: number;
  /** 돌 때 몸을 C 자로 굽히는 정도(1 = 보통) */
  curl: number;
  /** 꼬리(날개 · 팔) 한 번에 나아가는 거리(몸길이) — 엔진(fishstep)이 박자 = 빠르기 ÷ 보폭으로 쓴다.
   *  실제 물고기는 몸으로 치는 종 약 0.6 · 다랑어 · 상어 약 0.8 · 장어 약 0.35(몸 전체 물결은 한 번에 덜 나간다) */
  stride: number;
};
/** 뱀장어형 — 몸 전체가 고르게 물결친다 */
const EEL = /^(eel|oarfish|hairtail|snakehead|gulper_eel|moray|electric_eel|loach|frilled_shark|garden_eel|ribbon_eel)$/;
/** 다랑어 · 백상아리형 — 몸통은 거의 안 흔들고 꼬리 두 마디로만 친다 */
const THUNNIFORM = /^(bluefin|mackerel|spanish_mackerel|yellowtail|striped_jack|dolphinfish|great_white|marlin|swordfish|barracuda|skipjack_tuna|amberjack|giant_trevally|wahoo|yellowfin_tuna|sailfish|blue_marlin)$/;
/** 상어(2026-11-13) — 예전엔 모두 다랑어형이었다. 실제로는 백상아리(악상어류)만 꼬리로 치고, 청새리 · 귀상어 · 고래상어 · 넓은주둥이는 몸 뒤쪽 절반이 같이 휘며(전갱이형),
 *  바닥 상어(수염 · 표범)는 몸 전체가 크게 물결친다(뱀장어에 가깝다). 주름상어는 이미 뱀장어형 */
const SHARK_CRUISE = /^(blue_shark|hammerhead|whale_shark|megamouth|blacktip_reef_shark|whitetip_reef_shark|silky_shark|galapagos_shark|scalloped_hammerhead|tiger_shark|sevengill_shark)$/;
const SHARK_BOTTOM = /^(nurse_shark|leopard_shark)$/;
/** 두툽상어(2026-12-31) — 샤이샤크 · 파자마상어. 가늘고 긴 몸을 머리 뒤부터 뱀처럼 굽이친다(수염상어보다 크게, 주름상어보다 작게) */
const SHARK_CAT = /^(puffadder_shyshark|pyjama_shark)$/;
/** 지느러미 막을 거의 떨지 않는 몸(2026-12-31) — 상어 지느러미는 뻣뻣하다. 가는 꼬리자루가 '막'으로 잡혀, 떨면 등마루만 움직여 자루에 계단이 졌다 */
export const STIFF_FINS = /^(puffadder_shyshark|pyjama_shark|sevengill_shark|thresher_shark)$/;
/** 상어 — 가슴지느러미가 굳은 날개다(젓지 않는다) */
export const SHARKS = /^(great_white|blue_shark|hammerhead|whale_shark|megamouth|nurse_shark|leopard_shark|frilled_shark|sawshark|blacktip_reef_shark|whitetip_reef_shark|silky_shark|galapagos_shark|scalloped_hammerhead|tiger_shark|puffadder_shyshark|pyjama_shark|sevengill_shark|thresher_shark)$/;
/** 빨리 헤엄칠 때 가슴지느러미를 몸 옆 홈에 접어 붙이는 다랑어 · 새치 */
const FOLDERS = /^(bluefin|mackerel|spanish_mackerel|yellowtail|striped_jack|marlin|swordfish|skipjack_tuna|amberjack|giant_trevally|wahoo|yellowfin_tuna|sailfish|blue_marlin)$/;
const pectOf = (family: string): BendProfile["pect"] => (FOLDERS.test(family) ? "fold" : SHARKS.test(family) || family === "barracuda" || family === "sturgeon" || family === "dolphinfish" ? "stiff" : family === "coelacanth" ? "alt" : undefined);
/** 가슴지느러미로 노 젓는 넓적한 몸(꼬리는 조금만) */
/** 2026-11-13 — 파랑비늘돔 · 블루탱 · 흰동가리도 가슴지느러미로 날듯이 젓는다(놀래기형) */
/** 몸이 단단한 종(복어목 · 해마) — 몸통은 거의 안 휘고 등 · 뒷지느러미(해마는 등지느러미)를 떨어 나아간다. 복어 · 쥐치는 2026-11-13 에 더했다(몸통을 붕어의 0.6배로 흔들었다) */
// 남극 무척추 넷(2026-11-25) — 몸이 거의 안 휜다(성게 · 등각류 · 바다돼지, 클리오네는 날개만 친다)
export const RIGID = /^(boxfish|sunfish|seahorse|puffer|filefish|antarctic_urchin|giant_isopod|sea_pig|clione|porcupinefish|picasso_triggerfish|clown_triggerfish|pygmy_seahorse|leafy_seadragon|giant_clam)$/;
const ROWER = /^(angel|discus|puffer|boxfish|sunfish|filefish|triggerfish|seahorse|lionfish|butterflyfish|parrotfish|blue_tang|clown|galapagos_damselfish|mandarinfish|moorish_idol|picasso_triggerfish|king_angelfish|spanish_hogfish|porcupinefish|clown_triggerfish|bumphead_parrotfish|napoleon_wrasse)$/;
/** 몸은 곧게 두고 긴 지느러미를 물결쳐 나간다 — 전기뱀장어(배 쪽 뒷지느러미) · 산갈치 · 갈치(등지느러미) */
/** 해양 포유류(2026-11-13) — 헤엄치는 법이 셋이다(실제 생태 그대로).
 *  물범(PHOCID): 뒷지느러미를 좌우로 휘저어 나간다 — 몸 뒤쪽이 크게 옆으로 물결, 앞지느러미는 몸에 붙인다(굳은 날개 · 젓지 않는다).
 *  물개 · 바다사자(OTARIID): 긴 앞지느러미를 날개처럼 크게 위아래로 저어 '날아간다' — 몸은 거의 곧고 뒷지느러미는 끌려온다.
 *  수달 · 해달(MUSTELID): 몸과 꼬리를 위아래로 물결친다(물고기와 달리 위아래) — verticalWave */
// 바다코끼리도 뒷지느러미를 좌우로 저어 나간다(물범과 같다). 펭귄은 날개를 위아래로 저어 날듯이 — 물개 · 바다사자와 같은 몸짓
export const PHOCID = /^(spotted_seal|walrus|elephant_seal)$/;
export const OTARIID = /^(kappa|fur_seal|steller_sea_lion|japanese_sea_lion|emperor_penguin|gentoo_penguin|chinstrap_penguin|adelie_penguin|galapagos_fur_seal|galapagos_sea_lion|galapagos_penguin)$/;
export const MUSTELID = /^(sea_otter|otter|clawless_otter)$/;
/** 북극곰(2026-11-25) — 앞발을 좌우 번갈아 앞뒤로 크게 저어(개헤엄) 나아간다. 몸은 거의 곧고 뒷다리는 키처럼 뒤로 끌린다. 머리는 수면 쪽으로 든다 */
export const URSID = /^(polar_bear)$/;
/** 땅 위에서 두 발로 서서 걷는 몸(2026-11-26) — 펭귄. 모래사장 · 바위에서 쉬는 동안(course.upright) 몸을 세우고 뒤뚱뒤뚱 걷는다(glb.fishMotion) */
export const PENGUIN_WALKERS = /^(emperor_penguin|gentoo_penguin|chinstrap_penguin|adelie_penguin|galapagos_penguin|african_penguin)$/;
/** 땅 위에서 사람처럼 두 발로 걷는 몸(2026-11-26 [사용자: "갓파 는 해변에서 이족보행 해야해 사람처럼"]) — 갓파. 몸을 곧게 세우고 고개는 앞을 보고,
 *  팔은 내려 걸음과 반대로 흔들고 다리(leg_L · leg_R 뼈)는 곧게 내려 번갈아 내딛는다(glb.fishMotion) */
export const HUMAN_WALKERS = /^(kappa|yujin)$/;
/** 물속에서 사람처럼 자유형을 하는 몸(2026-11-26 [사용자: "사람이 자유영 하느 느낌으로 수영하는 모션도 취해야해"]) — 유진. 몸 물결 대신 팔을 번갈아 크게 돌리고(물 밖으로 되돌린다) ·
 *  발을 빠르게 차고 · 젓는 쪽으로 몸이 구르고 · 두 번에 한 번 고개를 돌려 숨 쉰다(glb.fishMotion) */
export const HUMAN_SWIMMERS = /^yujin$/;
/** 고래(2026-11-14 범고래) — 꼬리자루와 꼬리지느러미를 위아래로 쳐서 나간다. 앞지느러미는 굳은 키라 젓지 않는다 */
// 매너티(바다소, 2026-11-27)도 고래처럼 주걱 꼬리를 위아래로 쳐서 나아간다 — 그래서 이 묶음에 넣었다
export const CETACEAN = /^(manatee|dugong|bottlenose_dolphin|beluga|orca|minke_whale|gray_whale|humpback_whale|sperm_whale|blue_whale|spotted_dolphin|pilot_whale|brydes_whale|southern_right_whale|common_dolphin)$/;
export const MAMMAL = /^(manatee|dugong|yujin|bottlenose_dolphin|kappa|beluga|polar_bear|walrus|emperor_penguin|gentoo_penguin|chinstrap_penguin|adelie_penguin|spotted_seal|fur_seal|steller_sea_lion|japanese_sea_lion|sea_otter|otter|orca|minke_whale|gray_whale|humpback_whale|sperm_whale|blue_whale|galapagos_penguin|galapagos_fur_seal|galapagos_sea_lion|spotted_dolphin|pilot_whale|brydes_whale|marine_iguana)$/;
/** 몸 물결이 위아래(Z 축)인 몸 — 수달 · 해달. 누운 광어와 같은 축으로 물결치지만 몸을 눕히지는 않는다 */
export const verticalWave = (family: string) => MUSTELID.test(family) || CETACEAN.test(family);
/** 몸 동역학(bodydyn.ts)에 넘기는 몸의 성질 — 무른 정도 · 치고 미끄러지는 몸인지(잉어 · 테트라 · 도미처럼 꼬리 물결이 보통인 물고기) */
export function bodyKind(family: string, key = family) { const p = bendProfile(family, key); return { curl: p.curl, coast: p.amp === CARP_AMP, soft: p.kind === "dragon" || EEL.test(family) ? 1.6 : THUNNIFORM.test(family) ? 0.6 : RIGID.test(family) ? 0.2 : 1 }; }
/** 다리로 걷는 갑각류(2026-11-18) — 게 · 바닷가재. 몸 물결 · 지느러미 대신 다리로 걷는다(GLB 는 legmotion.ts 가 발을 놓는다 — 이 표는 GLB 가 오기 전 잠깐 보이는 임시 모델 몫) */
export const CRAB_WALKERS = /^(snow_crab|king_crab|lobster)$/;
/** 한 걸음에 나아가는 몸길이 */
const CRAB_STRIDE: Readonly<Record<string, number>> = { snow_crab: 0.2, king_crab: 0.25, lobster: 0.07 };
export const RIBBON_FIN = /^(electric_eel|oarfish|hairtail)$/;
const PROFILES = new Map<string, BendProfile>();
const CARP_AMP = [0.038, 0.056, 0.074, 0.092, 0.11, 0.128];
export function bendProfile(family: string, key = family): BendProfile {
  const id = `${family}/${key}`;
  const hit = PROFILES.get(id);
  if (hit) return hit;
  const a = anatomy(family, key);
  let p: BendProfile;
  if (a.kind === "jelly") p = { kind: a.kind, amp: [0.045, 0.057, 0.069, 0.081, 0.093, 0.105], lag: 0.6, fin: a.flex, finRate: 1, wing: 0, curl: 0, stride: 0.6 };
  else if (a.kind === "ray") p = { kind: a.kind, amp: [0.008, 0.01, 0.012, 0.016, 0.022, 0.03], lag: 0.5, fin: 0, finRate: 1, wing: family === "skate" ? 0.3 : family === "ray" && key !== "aurora_ray" ? 0.34 : 0.46, curl: 0.3, stride: 1.0 };
  // 전기뱀장어 · 산갈치 · 갈치(2026-11-13) — 몸은 곧게 두고 긴 지느러미(전기뱀장어는 배 쪽, 산갈치 · 갈치는 등)를 물결쳐 나간다. 예전엔 뱀장어처럼 몸 전체를 흔들었다
  else if (RIBBON_FIN.test(family)) p = { kind: a.kind, amp: [0.006, 0.008, 0.01, 0.013, 0.018, 0.026], lag: 0.6, fin: a.flex * 0.4, finRate: 1, wing: 0, curl: 0.5, stride: 0.36 };
  else if (a.kind === "dragon" || EEL.test(family)) {
    const expansion = /^(moray|electric_eel|loach|frilled_shark)$/.test(family);
    p = { kind: a.kind, amp: expansion ? [0.035, 0.065, 0.09, 0.115, 0.135, 0.15] : [0.075, 0.08, 0.085, 0.09, 0.095, 0.1], lag: expansion ? 0.95 : 1, fin: family === "moray" ? 0 : a.flex * 0.6, finRate: 1, wing: 0, curl: 1.3, stride: 0.36 };
  }
  else if (PHOCID.test(family)) p = { kind: a.kind, amp: [0.01, 0.016, 0.03, 0.06, 0.11, 0.17], lag: 0.6, fin: 0.04, finRate: 1, wing: 0, curl: 0.9, stride: 0.75, pect: "stiff" };
  else if (OTARIID.test(family)) p = { kind: a.kind, amp: [0.006, 0.008, 0.012, 0.018, 0.028, 0.04], lag: 0.5, fin: 0.55, finRate: 1, wing: 0, curl: 0.8, stride: 0.9 };
  else if (CETACEAN.test(family)) p = { kind: a.kind, amp: [0.004, 0.006, 0.012, 0.03, 0.07, 0.13], lag: 0.55, fin: 0.03, finRate: 1, wing: 0, curl: 0.7, stride: 0.85, pect: "stiff" };
  else if (URSID.test(family)) p = { kind: a.kind, amp: [0.004, 0.006, 0.008, 0.012, 0.02, 0.03], lag: 0.5, fin: 0.62, finRate: 1, wing: 0, curl: 0.45, stride: 0.55, pect: "alt" };
  else if (MUSTELID.test(family)) p = { kind: a.kind, amp: [0.02, 0.035, 0.055, 0.08, 0.11, 0.15], lag: 0.8, fin: 0.12, finRate: 1.3, wing: 0, curl: 1.1, stride: 0.55 };
  else if (SHARK_CRUISE.test(family)) p = { kind: a.kind, amp: [0.01, 0.016, 0.026, 0.048, 0.09, 0.15], lag: 0.6, fin: a.flex, finRate: 1, wing: 0, curl: 0.8, stride: 0.7 };
  else if (SHARK_BOTTOM.test(family)) p = { kind: a.kind, amp: [0.02, 0.034, 0.052, 0.078, 0.108, 0.14], lag: 0.78, fin: a.flex, finRate: 1, wing: 0, curl: 1, stride: 0.5 };
  else if (SHARK_CAT.test(family)) p = { kind: a.kind, amp: [0.03, 0.05, 0.075, 0.1, 0.125, 0.15], lag: 0.88, fin: a.flex, finRate: 1, wing: 0, curl: 1.2, stride: 0.42 };
  // 환도상어(2026-12-31) — 몸통은 굳고, 뒤 두 마디가 긴 꼬리 윗갈래 안에 있어 채찍처럼 늦게 따라온다
  else if (family === "thresher_shark") p = { kind: a.kind, amp: [0.008, 0.012, 0.022, 0.07, 0.15, 0.2], lag: 0.85, fin: a.flex, finRate: 1, wing: 0, curl: 0.8, stride: 0.7 };
  // 실러캔스 — 몸은 거의 굳힌 채 떠다니며 가슴 · 배지느러미를 좌우 엇갈려 크게 젓는다(꼬리는 급할 때만)
  else if (family === "coelacanth") p = { kind: a.kind, amp: CARP_AMP.map((v) => v * 0.35), lag: 0.62, fin: 0.3, finRate: 0.7, wing: 0, curl: 0.6, stride: 0.45 };
  else if (THUNNIFORM.test(family)) p = { kind: a.kind, amp: [0.006, 0.008, 0.012, 0.022, 0.075, 0.15], lag: 0.45, fin: a.flex, finRate: 1, wing: 0, curl: 0.7, stride: 0.8 };
  else if (ROWER.test(family)) p = { kind: a.kind, amp: RIGID.test(family) ? [0.003, 0.004, 0.006, 0.012, 0.04, 0.065] : CARP_AMP.map((v) => v * 0.6), lag: 0.62, fin: Math.max(0.2, a.flex * 2.4), finRate: 1.6, wing: 0, curl: RIGID.test(family) ? 0.2 : 0.8, stride: 0.6 };
  // 두족류(2026-11-11) — GLB 는 spine_0 이 팔 끝(+X), spine_3~5 가 외투막(−X)이다(뼈 위치 · 가중치로 쟀다). 붕어 물결을 쓰면 외투막 끝이 꼬리처럼 흔들렸다.
  // ⚠ 두족류의 amp 는 마디마다의 '몸 기준 절대 방향'이다(fishMotion 이 차이로 바꿔 넣고 외투막 앞 마디를 제자리에 묶는다).
  // 오징어 · 대왕오징어는 팔이 앞으로 뻗어 외투막과 갈린다 → 외투막은 거의 0. 문어 · 크라켄은 팔이 외투막 밑까지 늘어져 x 로만 묶여 있다(외투막과 같은 뼈) → 외투막도 조금 흔든다
  else if (a.kind === "cephalopod") {
    const squidLike = family === "squid" || family === "giant_squid";
    p = { kind: a.kind, amp: squidLike ? [0.24, 0.16, 0.06, 0.012, 0.005, 0.003] : [0.17, 0.13, 0.08, 0.035, 0.018, 0.01], lag: 0.9, fin: a.flex, finRate: 1, wing: 0, curl: 0.35, stride: 0.9 };
  }
  // 게 · 바닷가재 — 몸통은 거의 안 휜다(임시 모델 몫)
  else if (CRAB_WALKERS.test(family)) p = { kind: a.kind, amp: [0.003, 0.004, 0.006, 0.01, 0.016, 0.022], lag: 0.6, fin: 0.04, finRate: 1, wing: 0, curl: 0.2, stride: CRAB_STRIDE[family] ?? 0.2 };
  // 누운 광어는 몸 가장자리 물결로 기어 · 헤엄쳐 한 번에 덜 나간다
  else p = { kind: a.kind, amp: CARP_AMP, lag: 0.62, fin: a.flex, finRate: 1, wing: 0, curl: 1, stride: flatBody(family, key) ? 0.5 : 0.62 };
  const pect = pectOf(family);
  if (pect) p = { ...p, pect };
  PROFILES.set(id, p);
  return p;
}
/** 한 마디씩 돌 때 굽히는 몫(합 1) — 꼬리 쪽이 더 굽는다 */
const CURL = [0.08, 0.12, 0.16, 0.19, 0.21, 0.24];
/** 엔진이 넘기는 헤엄 자세 — course 결과(turn · amp · pulse · hover)를 그대로 넘겨도 된다. 전부 선택 — 없으면 옛 움직임 그대로.
 *  feed: 먹이로 몰려드는 정도(0~1, habits 의 feedW) · speed: 실제로 움직인 빠르기 ÷ 몸길이(1/s) · dt: 이번 프레임 초 */
export type SwimPose = { turn?: number; amp?: number; pulse?: number; hover?: number; ground?: number; feed?: number; speed?: number; dt?: number;
  /** 길(course)의 effort — 있으면 엔진이 이미 빠르기에 맞춘 박자라(fishstep.beatEffort) stepSwim 이 빠르기로 또 고치지 않는다. 화면이 더한 몫(겁먹어 빨리 · 미끄러지듯 다가가기)은 그대로 들어온다 */
  effort?: number;
  /** 두족류(habits.ceph) — 물 뿜기 세기 · 외투막이 앞인 정도(course.jet · course.rev 를 그대로) */
  jet?: number; rev?: number;
  /** 앞발로 하는 일(paws.ts) — 북극곰 · 수달 · 해달 */
  paws?: import("./paws.ts").Paws;
  /** 뭍(수면)에서 잠든 정도 0~1 — sleep.ts */
  sleep?: number;
  /** 땅 위에 선 정도(펭귄 — course.upright) */
  upright?: number;
  /** 꼬리 쪽 물이 머리 쪽보다 옆(+Z, 몸 틀)으로 흐르는 몫(몸길이/초) — 지나간 물고기의 물살(flow.ts) */
  wash?: number;
  /** 몸을 말고 버티는 정도(라디안, 꼬리 쪽일수록 많이) — turn 은 도는 빠르기라 금방 풀린다. 특기(gimmicks.ts)의 '몸 말기'가 쓴다 */
  curl?: number;
  /** 허리를 등 쪽으로 젖힌 정도 0~1(벨루가 공중제비 — breach.ts 의 loop) */
  arch?: number };
/** 물속에 떠서 멈춘 정도 — 바닥에 앉아 쉬는 물고기(course.ground)는 노 젓기 · 끄덕임을 안 한다(habits 는 바닥에서 쉬어도 hover 를 준다) */
export const floating = (pose?: SwimPose) => Math.max(0, Math.min(1, pose?.hover ?? 0)) * (1 - Math.max(0, Math.min(1, pose?.ground ?? 0)));
/** 넙치처럼 옆으로 누워 사는 몸(2026-11-11) — GLB(어린 · 다 큰 광어)는 xz 평면에 누워 있다(높이 ÷ 길이 0.08). 치어는 아직 서서 헤엄친다(0.29).
 *  누운 몸은 위아래(+Z 축)로 물결친다 — 옛 식은 Y 축으로 굽혀 모래 위에서 뱀처럼 좌우로 꿈틀댔다. 도는 C 자는 그대로 Y 축(모래 평면 안). 코드 모델도 같은 판정으로 눕힌다 */
/** 2026-12-28 문치가자미 · 줄가자미도(치어는 서서 헤엄친다 — 실제로도 자라며 눕는다) */
const LYING = /^(flounder|marbled_flounder|roughscale_sole)$/;
export const flatBody = (family: string, key = family) => LYING.test(family) && !key.startsWith("fry_");
/** 몸 물결을 돌리는 축 — GLB(fishMotion) · 코드 모델(reference-model)이 같이 본다 */
export const bendAxisFor = (family: string, key = family): "y" | "z" => (flatBody(family, key) ? "z" : "y");
/** 돌 때 마디 i 를 C 자로 굽히는 몫(rad, +Y 축) — 누운 몸은 물결(Z)과 따로 돌려야 해서 나눠 둔다 */
export function turnCurl(p: BendProfile, pose: SwimPose | undefined, i: number) {
  return Math.max(-0.42, Math.min(0.42, -(pose?.turn ?? 0) * 0.28)) * p.curl * CURL[i];
}
/** 머리 반동 — 꼬리를 치면 머리가 반대쪽으로 조금 돈다(실제 물고기의 recoil). spine_0 에 −0.3 × 꼬리 마디 물결 */
export const HEAD_RECOIL = 0.3;
/** 마디 · 지느러미 각도를 out 에 채운다(새 배열을 안 만든다).
 *  out[0..5] = 머리 쪽 마디부터 꼬리까지 좌우(+Y 축) 각도 · out[6..9] = 왼 지느러미 · 왼 끝 · 오른 지느러미 · 오른 끝(X 축).
 *  돌 때(turn, +Y 축 rad/s)는 꼬리가 도는 안쪽으로 휘는 C 자가 더해진다 — 옛 몸은 통째로 돌았다.
 *  curl=false 면 C 자를 빼고 물결만(누운 몸은 C 자를 다른 축으로 따로 돌린다 — turnCurl) */
export function swimAngles(p: BendProfile, phase: number, pose: SwimPose | undefined, out: Float32Array | number[], curl = true) {
  const amp = Math.max(0, Math.min(1.4, pose?.amp ?? 1));
  for (let i = 0; i < 6; i++) out[i] = Math.sin(phase - (i + 1) * p.lag) * p.amp[i] * amp + (curl ? turnCurl(p, pose, i) : 0);
  // 머리 반동 — 물고기 · 용만(가오리는 몸통이 거의 안 흔들리고, 두족류는 마디가 몸 기준 절대 방향이다)
  // spine_0 은 사슬 뿌리라 몸 전체가 같이 돈다 — 다랑어 · 상어처럼 몸통이 굳은 종은 머리 마디 폭의 3배까지만(꼬리만 크게 치는 종에서 몸 전체가 흔들렸다)
  if (p.kind === "fish" || p.kind === "dragon") out[0] -= Math.sin(phase - 6 * p.lag) * Math.min(HEAD_RECOIL * p.amp[5], 3 * p.amp[0]) * amp;
  if (p.kind === "ray") {
    // 가오리는 꼬리 대신 날개를 친다 — 날개 끝이 조금 늦게 따라온다
    for (let s = 0; s < 2; s++) { const sign = s ? 1 : -1; out[6 + s * 2] = sign * Math.sin(phase) * p.wing; out[7 + s * 2] = sign * Math.sin(phase - 0.65) * p.wing * 0.88; }
  } else {
    const f = phase * p.finRate;
    // 굳은 가슴지느러미(상어 · 다랑어 · 새치)는 젓지 않는다 — 코드로 지은 임시 모델도 GLB(fishMotion 의 stiff)처럼 거의 멈춘 채 아주 조금만 떤다
    const stiff = p.pect === "stiff" || p.pect === "fold";
    for (let s = 0; s < 2; s++) { const sign = s && p.pect !== "alt" ? 1 : -1; out[6 + s * 2] = stiff ? sign * 0.015 * Math.sin(phase - 2.2) : sign * Math.sin(f) * p.fin; out[7 + s * 2] = stiff ? sign * 0.006 * Math.sin(phase - 2.2) : sign * Math.sin(f - 0.7) * p.fin * 1.3; }
  }
  return out;
}

/** 헤엄 시계(2026-11-11) — 한 마리가 들고 있는 박자 상태. 박자 · 지느러미 · 막 흔들림을 프레임마다 '쌓는다'.
 *  ⚠ time × (바뀌는 빠르기) 로 곱하지 않는다 — 빠르기가 바뀌는 순간 쌓인 시간 전체에 곱해져 위상이 튄다. */
export type SwimClock = {
  /** 꼬리 박자 위상(rad) — swimAngles 의 phase */ beat: number;
  /** 가슴지느러미 위상 */ fin: number;
  /** 지느러미 막 흔들림 위상 */ flutter: number;
  /** 멈춰 떠 있을 때 천천히 끄덕이는 위상 */ bob: number;
  /** 끄덕이는 빠르기 배율 — 물고기마다 조금 다르다(처음 time 으로 정한다) */ bobRate: number;
  /** 지느러미 펼침(0~1) — 급히 돌거나 먹이에 몰릴 때 잠깐 */ flare: number;
  avgSpeed: number; avgEffort: number; last: number; ready: boolean;
};
export const swimClock = (): SwimClock => ({ beat: 0, fin: 0, flutter: 0, bob: 0, bobRate: 1, flare: 0, avgSpeed: 0, avgEffort: 0, last: 0, ready: false });
/** 멈춰 떠 있을 때 가슴지느러미로 노 젓는 박자(rad/s, 약 2Hz) · 끄덕임(rad/s) · 막이 늘 조금 떨리는 박자 */
const SCULL = 13, BOB = 0.9, FLUTTER_IDLE = 2.2;
/** 실제 빠르기를 박자에 섞는 몫 — 나머지는 길(course)이 준 effort. 유리에 막혀 멈췄는데 꼬리만 바삐 치던 것을 줄인다 */
const SPEED_MIX = 0.6;
/** time: 엔진이 넘기는 쌓인 시간(phase += dt·effort) · dt: 진짜 초(모르면 0 — 그땐 옛 식과 같은 박자) */
export function stepSwim(c: SwimClock, a: Anatomy, p: BendProfile, time: number, dt: number, pose?: SwimPose) {
  if (!c.ready) {
    c.ready = true; c.last = time; c.beat = time * a.frequency; c.fin = c.beat * p.finRate; c.flutter = c.beat;
    // 끄덕임 — 예전엔 모두 0 에서 같은 빠르기로 시작해 떠 있는 물고기가 다 같이 고개를 끄덕였다(2026-11-12). 엔진은 phase 를 id·1.73 에서 시작하므로 첫 time 으로 위상 · 빠르기를 흩는다
    const u = Math.sin(time * 12.9898) * 43758.5453, r = Math.sin(time * 78.233) * 43758.5453;
    c.bob = (u - Math.floor(u)) * 2 * Math.PI; c.bobRate = 0.8 + 0.4 * (r - Math.floor(r));
    return c;
  }
  let dTime = time - c.last; c.last = time;
  if (!(dTime >= 0 && dTime < 1)) dTime = 0; // 되감기 · 오래 멈춘 뒤엔 위상을 잇기만 한다
  const live = dt > 0 && dt < 0.25, wall = live ? dt : dTime;
  let dBeat = dTime * a.frequency; // 옛 식: phase = time · frequency
  if (live && pose?.effort === undefined && pose?.speed !== undefined && Number.isFinite(pose.speed)) {
    // 실제 빠르기 — 이 물고기의 평소 빠르기 대 평소 effort 비로 박자로 바꾼다(종마다 몸길이당 빠르기가 4배까지 달라 한 상수로는 못 맞춘다)
    // 평균은 움직이는 동안만 쌓는다 — 오래 쉬는 종(광어 등)은 쉬는 시간이 평균을 끌어내려 옮겨 갈 때 박자가 0.7 배로 느려졌다.
    // 보정은 지금 effort 의 0.6~1.5 배 안 — 유리에 막혀 멈춰도 꼬리가 아예 서지 않고, 밀려 빨라져도 미친 듯 치지 않는다
    const effort = dTime / dt, speed = Math.max(0, Math.min(8, pose.speed)), k = 1 - Math.exp(-dt / 20);
    if (speed > 0.02 && effort > 0.1) {
      if (c.avgEffort <= 0) { c.avgEffort = effort; c.avgSpeed = speed; }
      c.avgEffort += (effort - c.avgEffort) * k; c.avgSpeed += (speed - c.avgSpeed) * k;
    }
    const fromSpeed = c.avgSpeed > 1e-3 ? (speed * c.avgEffort) / c.avgSpeed : effort;
    const ratio = effort > 1e-6 ? Math.max(0.6, Math.min(1.5, 1 + (fromSpeed / effort - 1) * SPEED_MIX)) : 1;
    dBeat = dt * a.frequency * effort * ratio;
  }
  const hover = floating(pose);
  c.beat += dBeat;
  c.fin += dBeat * p.finRate + wall * SCULL * hover;
  c.flutter += dBeat * 1.3 + wall * FLUTTER_IDLE;
  c.bob += wall * BOB * (c.bobRate || 1);
  // 펼침 — 빨리 올라가고 천천히 내린다
  const want = Math.max(Math.max(0, Math.min(1, Math.abs(pose?.turn ?? 0) / 1.2 - 0.25)), Math.max(0, Math.min(1, pose?.feed ?? 0)));
  if (wall > 0) c.flare += (want - c.flare) * (1 - Math.exp(-wall / (want > c.flare ? 0.12 : 0.8)));
  return c;
}
/** 가슴지느러미 폭 배율 — 떠 있으면 작게 빨리(노 젓기), 펼치면 크게 */
export const finGain = (c: SwimClock, pose?: SwimPose) => (1 - 0.35 * floating(pose)) * (1 + 0.8 * c.flare);
/** 떠 있을 때 몸을 앞뒤로 천천히 끄덕이는 각도(rad, Z 축) */
export const hoverPitch = (c: SwimClock, pose?: SwimPose) => Math.sin(c.bob) * 0.035 * floating(pose);
/** 지느러미 막 흔들림 세기(셰이더에 넘기는 값, 1 = 보통) */
export const flutterGain = (c: SwimClock, pose?: SwimPose) => (0.55 + 0.45 * Math.max(0, Math.min(1.4, pose?.amp ?? 1))) * (1 + c.flare);
/** 해파리 갓의 숨쉬기 — s 는 1(펴짐) ~ -1(오므림). axis 는 갓이 선 축: 코드 모델은 "y", GLB 는 "x"(제작 파일이 옆으로 누워 있다).
 *  펴지면 옆으로 넓어지고 키가 줄며, 오므리면 좁아지고 길어진다 — 축을 틀리면 갓이 타원으로 찌그러진다. */
export function jellyPulse(s: number, axis: "x" | "y", out: { x: number; y: number; z: number }) {
  // 2026-11-12 — 예전엔 ±5.5% 라 숨 쉬는지 안 보였다(실제 해파리는 갓 지름이 20~30% 오므라든다). 오므릴 때(s < 0)는 크게(가장자리 −15%, 키 +11%),
  // 펼 때(s > 0)는 조금만(+6% · −5%) — 갓은 늘 편 모양에 가깝고 짧게 꽉 쥔다. 박자의 빠른 오므림 · 느린 폄은 길(habits.jetAt, 30% · 70%)이 준다. 펴짐 대 오므림 지름 비 0.80
  const along = 1 - s * (s < 0 ? 0.11 : 0.05), around = 1 + s * (s < 0 ? 0.15 : 0.06);
  out.x = axis === "x" ? along : around; out.y = axis === "y" ? along : around; out.z = around;
  return out;
}
/** GLB 를 세우는 각도(Z 축) — 해파리 GLB 는 갓 꼭대기가 +X 를 본다(눕혀 만들었다). +90° 돌리면 +X 가 +Y 로 간다. 나머지는 0 */
// 해마(2026-11-13) — 모델은 머리 쪽을 +X 로 눕혀 만들었다(옛 3차 지침서 — git 이력). 같은 각으로 세우면 머리가 위 · 주둥이가 앞(+X) · 말린 꼬리가 아래
export const glbUpright = (family: string, key = family) => (anatomy(family, key).kind === "jelly" || family === "seahorse" || family === "clione" ? Math.PI / 2 : 0);
/** 몸길이를 잴 축 — 물고기는 머리에서 꼬리(x). 옛 엔진은 max(x, z, 1.25·높이)로 재서 키 큰 종(엔젤 · 디스커스 · 베타 · 문어 · 해파리 등 27종)이
 *  fishLength 의 0.71~0.90 로 작아졌다. 가오리 · 불가사리는 펼친 폭(xz), 해파리는 선 키(y · 납작한 새끼는 펼친 폭), 두족류는 팔까지 가장 긴 쪽(max). */
export function lengthAxisFor(family: string, key = family): "x" | "xz" | "y" | "max" {
  const k = anatomy(family, key).kind;
  if (k === "jelly") return key.startsWith("fry_") ? "max" : "y"; // 새끼 에피라는 납작한 별이라 펼친 폭으로 잰다(2026-12-05)
  if (k === "ray" || k === "star") return "xz";
  if (k === "cephalopod") return "max";
  return "x";
}
/** 경계 상자 크기 → 몸길이(lengthAxisFor 기준). 엔진: scale = fishLength / bodyMeasure(family, key, size) */
export function bodyMeasure(family: string, key: string, size: { x: number; y: number; z: number }) {
  switch (lengthAxisFor(family, key)) {
    case "x": return size.x;
    case "y": return size.y;
    case "xz": return Math.max(size.x, size.z);
    default: return Math.max(size.x, size.z, size.y * 1.25);
  }
}

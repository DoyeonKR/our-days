/** 종마다 다른 잠자는 모습(2026-12-29) [사용자: "개체들이 웅크려서 자는 모습도 각각 개체마다 특성있게 만들어"]
 *   · 물에서 자는 종 — 개체마다 4분쯤에 한 번, 30초쯤 잔다(SLEEPS). 언제 자는지는 물고기 시계 · 번호 · 종만의 함수라 두 폰이 같다.
 *     자는 동안 제 길의 시간을 멈추거나 늦추고(sleepLag), 깨면 그 자리에서 이어 간다. 같은 종은 몇 초 차이로 함께 잔다.
 *   · 뭍에서 쉬는 종 — 해변에 올라와 쉬는 동안 한 번 잔다(LAND_SLEEPS). 자세는 저마다의 움직임 파일(ottermotion · sealionmotion · penguinmotion …)이 course.sleep 을 보고 만든다.
 *   누르면 깬다(wake). 자는 중에 겹치는 저절로 하는 특기 · 몸짓은 하지 않는다(sleepBlocks). 실제 그 동물이 자는 모습에서 땄다 */
import type { GimmickPose } from "./gimmicks.ts";
import { habitOf, type FishHabit } from "./habits.ts";

const TAU = Math.PI * 2;
const S = (x: number) => { const v = x < 0 ? 0 : x > 1 ? 1 : x; return v * v * (3 - 2 * v); };
const mix = (a: number, b: number) => { let h = Math.imul((a | 0) ^ Math.imul((b | 0) + 0x4cf5ad43, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const hashes = new Map<string, number>();
const famHash = (f: string) => { let h = hashes.get(f); if (h === undefined) { h = 2166136261; for (let i = 0; i < f.length; i++) h = Math.imul(h ^ f.charCodeAt(i), 16777619); hashes.set(f, h); } return h; };

/** 자는 꼴의 갈래 — 화면 글과 시험이 쓴다 */
export type SleepKind = "log" | "half" | "post" | "back" | "nosedown" | "tuck" | "glide" | "lean" | "ball" | "hang" | "bed" | "bury" | "coil" | "side" | "cocoon" | "cling" | "perch" | "hover" | "cradle" | "float" | "pulse";
export type SleepStyle = {
  kind: SleepKind; /** 카드 · 도감의 한 줄 */ text: string;
  /** 수면으로(0~1) · 바닥으로(0~1) · 모래에 파묻히기(몸길이) */ top?: number; floor?: number; sink?: number;
  /** 기울기(라디안, + 머리 위) · 옆으로 눕기 · 몸 말기 */ pitch?: number; roll?: number; bend?: number;
  /** 입 벌림 · 몸 부풀림 · 자리 잡을 때 이는 모래 · 물방울 */ jaw?: number; puff?: number; sand?: number; bubble?: number;
  /** 꼬리 흔들기의 크기 · 박자 */ amp?: number; beat?: number;
  /** 물결에 흔들리기(옆으로 도는 각) · 오르내리기(몸길이) · 고개 꾸벅이기 · 제자리에서 도는 각 */ sway?: number; bob?: number; nod?: number; spin?: number;
  /** 길을 늦추는 몫(1 = 그 자리에 멈춤) */ hold?: number;
};
const st = (kind: SleepKind, text: string, o: Omit<SleepStyle, "kind" | "text"> = {}): SleepStyle => ({ kind, text, ...o });

/** 물에서 자는 종 — 여기 없는 종은 사는 모양(habits)으로 고른 바탕 꼴(BASE)에 종마다 조금씩 다른 값을 준다 */
export const SLEEPS: Readonly<Record<string, SleepStyle>> = {
  // 고래 · 돌고래 — 숨을 쉬어야 해서 뇌를 반씩 재운다
  orca: st("log", "가족이 나란히 떠서 같은 박자로 숨 쉬며 잔다", { top: 0.92, hold: 0.72, amp: 0.28, beat: 0.5, sway: 0.05 }),
  bottlenose_dolphin: st("half", "한쪽 눈은 뜨고 뇌를 반쪽씩 번갈아 재운다", { top: 0.94, hold: 0.6, roll: 0.32, amp: 0.3, beat: 0.5, sway: 0.1 }),
  spotted_dolphin: st("half", "친구와 어깨를 맞대고 느리게 헤엄치며 잔다", { top: 0.6, hold: 0.42, roll: -0.18, amp: 0.45, beat: 0.6, bob: 0.08 }),
  beluga: st("log", "하얀 등만 내놓고 얼음 조각처럼 떠서 잔다", { top: 0.96, hold: 1, roll: 0.42, amp: 0.12, beat: 0.4, sway: 0.12 }),
  pilot_whale: st("log", "낮에 떼로 떠서 통나무처럼 꼼짝 않고 잔다", { top: 1, hold: 1, amp: 0.06, beat: 0.3, sway: 0.03 }),
  sperm_whale: st("post", "머리를 위로 하고 기둥처럼 꼿꼿이 서서 잔다", { top: 0.84, pitch: 1.46, amp: 0.04, beat: 0.3, spin: 0.5 }),
  humpback_whale: st("log", "꼬리를 축 늘어뜨리고 물에 떠서 잔다", { top: 0.96, hold: 1, pitch: 0.34, amp: 0.1, beat: 0.35, sway: 0.06 }),
  gray_whale: st("log", "숨구멍만 물 위에 내놓고 코를 박듯 존다", { top: 0.95, hold: 0.9, pitch: -0.2, amp: 0.12, beat: 0.4, sway: 0.08 }),
  minke_whale: st("half", "느릿느릿 헤엄치며 반쯤만 잠든다", { top: 0.5, hold: 0.45, roll: 0.12, amp: 0.45, beat: 0.6 }),
  brydes_whale: st("half", "물 밑을 미끄러지다 숨 쉴 때만 살짝 깬다", { top: 0.35, hold: 0.5, pitch: 0.12, amp: 0.3, beat: 0.5, bob: 0.1 }),
  blue_whale: st("log", "스르르 가라앉았다 떠오르며 존다", { top: 0.8, hold: 0.8, amp: 0.16, beat: 0.35, bob: 0.06, sway: 0.04 }),
  manatee: st("back", "바닥에 등을 대고 배를 드러낸 채 잔다", { floor: 0.98, roll: 3, amp: 0.05, beat: 0.3, puff: 1.02 }),
  dugong: st("nosedown", "코끝을 바닥에 대고 꼬리를 들고 잔다", { floor: 0.96, pitch: -0.95, amp: 0.1, beat: 0.35, sway: 0.08 }),
  // 거북
  sea_turtle: st("tuck", "앞지느러미를 등딱지에 얹고 바닥에서 잔다", { floor: 0.98, amp: 0.05, beat: 0.3 }),
  loggerhead_turtle: st("tuck", "바위에 등딱지를 기대고 숨을 참고 잔다", { floor: 0.97, roll: 0.3, pitch: 0.08, amp: 0.05, beat: 0.3 }),
  hawksbill_turtle: st("tuck", "머리를 바위 밑에 콕 박고 잔다", { floor: 0.97, pitch: -0.42, amp: 0.05, beat: 0.3 }),
  leatherback_turtle: st("float", "먼바다 수면에 배처럼 둥둥 떠서 잔다", { top: 0.96, hold: 0.9, amp: 0.15, beat: 0.4, sway: 0.12 }),
  // 상어 — 물을 계속 흘려야 숨 쉬는 종은 헤엄치며, 뺨으로 물을 빠는 종은 바닥에서
  great_white: st("glide", "입을 반쯤 벌리고 물살을 타며 존다", { hold: 0.5, jaw: 0.34, amp: 0.4, beat: 0.55, pitch: 0.06, sway: 0.05 }),
  tiger_shark: st("glide", "바닥 위를 스치듯 느리게 돌며 쉰다", { floor: 0.6, hold: 0.45, amp: 0.5, beat: 0.55, sway: 0.07 }),
  hammerhead: st("glide", "몸을 옆으로 눕히고 미끄러지며 쉰다", { hold: 0.42, roll: 1.05, amp: 0.5, beat: 0.6 }),
  scalloped_hammerhead: st("glide", "낮에 떼로 모여 천천히 맴돌며 잔다", { hold: 0.5, roll: 0.35, amp: 0.4, beat: 0.5, bob: 0.1 }),
  blue_shark: st("glide", "꼬리를 멈추고 아래로 활강하며 쉰다", { hold: 0.4, pitch: -0.32, floor: 0.45, amp: 0.15, beat: 0.4 }),
  whale_shark: st("glide", "힘을 빼고 깊은 곳으로 스르르 내려간다", { hold: 0.55, pitch: -0.2, floor: 0.35, amp: 0.2, beat: 0.4 }),
  silky_shark: st("glide", "멈추면 숨을 못 쉬어 헤엄치며 잔다", { hold: 0.38, amp: 0.55, beat: 0.6, bob: 0.12, sway: 0.08 }),
  galapagos_shark: st("glide", "섬 비탈을 따라 한 줄로 느리게 돌며 잔다", { hold: 0.45, amp: 0.5, beat: 0.55, roll: 0.22, floor: 0.3 }),
  blacktip_reef_shark: st("glide", "얕은 곳을 슬금슬금 돌며 반쯤 잔다", { hold: 0.4, amp: 0.55, beat: 0.65, top: 0.35, sway: 0.06 }),
  megamouth: st("glide", "큰 입을 다물고 깊은 곳에 떠서 쉰다", { hold: 0.7, floor: 0.6, amp: 0.25, beat: 0.4, pitch: 0.12 }),
  nurse_shark: st("bed", "낮에는 바닥에 포개져 늘어지게 잔다", { floor: 1, roll: 0.26, bend: 0.5, amp: 0.02, beat: 0.3 }),
  whitetip_reef_shark: st("bed", "동굴 바닥에 나란히 누워 낮잠을 잔다", { floor: 1, bend: 0.3, amp: 0.02, beat: 0.3 }),
  leopard_shark: st("perch", "가슴지느러미로 버티고 고개를 들고 잔다", { floor: 1, pitch: 0.24, amp: 0.03, beat: 0.3, jaw: 0.06 }),
  sawshark: st("bed", "톱 주둥이를 모래에 얹고 엎드려 잔다", { floor: 1, pitch: -0.05, amp: 0.02, beat: 0.3, sand: 0.5 }),
  frilled_shark: st("coil", "뱀처럼 긴 몸을 굽혀 바닥에 말고 잔다", { floor: 0.98, bend: 2.2, amp: 0.05, beat: 0.3 }),
  // 가오리 · 넙치
  ray: st("bed", "모래를 끼얹고 눈과 숨구멍만 내놓고 잔다", { floor: 1, sink: 0.02, sand: 1, amp: 0.04, beat: 0.3 }),
  marble_ray: st("bed", "둥근 몸을 모래에 납작 붙이고 잔다", { floor: 1, sink: 0.01, sand: 0.7, amp: 0.03, beat: 0.25 }),
  skate: st("bed", "꼬리를 감고 진흙에 배를 깔고 잔다", { floor: 1, sand: 0.5, bend: 0.4, amp: 0.03, beat: 0.25 }),
  spotted_eagle_ray: st("hover", "날개를 접고 바닥 위에 낮게 떠서 쉰다", { floor: 0.86, hold: 0.8, amp: 0.2, beat: 0.4, bob: 0.03 }),
  golden_cownose_ray: st("bed", "떼로 모래에 내려앉아 날개를 접고 잔다", { floor: 0.98, amp: 0.05, beat: 0.3, sand: 0.4 }),
  manta: st("glide", "머리지느러미를 말고 느린 날갯짓으로 잔다", { hold: 0.45, amp: 0.4, beat: 0.5, sway: 0.16, bob: 0.08 }),
  mobula_ray: st("glide", "무리 지어 물살을 타고 날개만 까딱인다", { hold: 0.4, amp: 0.4, beat: 0.55, roll: 0.3, sway: 0.08 }),
  flounder: st("bury", "모래를 덮고 두 눈만 내놓고 잔다", { floor: 1, sink: 0.025, sand: 1, amp: 0.02, beat: 0.25 }),
  marbled_flounder: st("bury", "모래 무늬인 척 납작 엎드려 잔다", { floor: 1, sink: 0.012, sand: 0.6, amp: 0.02, beat: 0.25 }),
  roughscale_sole: st("bury", "낙엽처럼 모래에 붙어 꼼짝 않고 잔다", { floor: 1, sink: 0.018, sand: 0.8, amp: 0.02, beat: 0.25 }),
  // 멈추지 못하는 먼바다 물고기
  bluefin: st("glide", "멈추면 숨이 막혀 속도만 늦춰 잔다", { hold: 0.35, amp: 0.6, beat: 0.65, bob: 0.08 }),
  yellowfin_tuna: st("glide", "물속 깊이 내려가 느리게 달리며 잔다", { hold: 0.35, amp: 0.6, beat: 0.62, floor: 0.35 }),
  skipjack_tuna: st("glide", "떼로 줄을 맞춰 느릿느릿 헤엄치며 잔다", { hold: 0.32, amp: 0.6, beat: 0.7, sway: 0.06 }),
  swordfish: st("float", "수면에 등지느러미를 내놓고 볕을 쬐며 잔다", { top: 0.98, hold: 0.85, amp: 0.2, beat: 0.4, sway: 0.06 }),
  marlin: st("float", "꼬리 끝만 물 밖에 내놓고 떠서 쉰다", { top: 0.92, hold: 0.75, pitch: -0.24, amp: 0.25, beat: 0.45 }),
  blue_marlin: st("float", "꼬리 끝만 물 밖에 내놓고 떠서 쉰다", { top: 0.92, hold: 0.75, pitch: -0.28, amp: 0.25, beat: 0.45 }),
  sailfish: st("glide", "돛을 접고 물살에 몸을 맡긴다", { hold: 0.6, amp: 0.3, beat: 0.45, sway: 0.1 }),
  sunfish: st("side", "옆으로 누워 물결 따라 떠다니며 잔다", { top: 0.55, hold: 0.85, roll: 1.45, amp: 0.15, beat: 0.35, bob: 0.06, sway: 0.1 }),
  // 문어 · 오징어 · 앵무조개 · 해파리
  octopus: st("ball", "팔을 몸 밑에 말고 공처럼 웅크려 잔다", { floor: 1, sink: 0.2, puff: 1.06, amp: 0.05, beat: 0.35, nod: 0.05 }),
  blue_ringed_octopus: st("ball", "조개껍데기만 한 틈에 몸을 접어 넣고 잔다", { floor: 1, puff: 0.92, roll: 0.35, amp: 0.05, beat: 0.35 }),
  squid: st("hang", "팔을 늘어뜨리고 비스듬히 떠서 잔다", { hold: 0.9, pitch: -0.62, floor: 0.4, amp: 0.2, beat: 0.4, bob: 0.05 }),
  giant_squid: st("hang", "깊은 물에 비스듬히 매달린 듯 떠서 잔다", { hold: 0.95, pitch: 0.75, floor: 0.45, amp: 0.15, beat: 0.35, spin: 0.25 }),
  kraken: st("ball", "여덟 다리를 끌어안고 바닥에 도사려 잔다", { floor: 0.98, sink: 0.2, puff: 1.04, amp: 0.08, beat: 0.35, roll: -0.12 }),
  nautilus: st("cling", "촉수로 바위를 붙들고 매달려 잔다", { floor: 0.94, pitch: -0.4, amp: 0.1, beat: 0.4, sway: 0.1 }),
  jellyfish: st("pulse", "갓을 천천히 오므리며 가라앉아 잔다", { floor: 0.55, hold: 0.8, amp: 0.45, beat: 0.35, bob: 0.06 }),
  clione: st("hover", "날개를 접고 눈송이처럼 가라앉는다", { floor: 0.5, hold: 0.9, amp: 0.2, beat: 0.35, pitch: 0.5, spin: 0.6 }),
  // 해마 · 실고기
  seahorse: st("cling", "꼬리로 바닥을 감고 고개를 꾸벅이며 잔다", { floor: 0.9, pitch: -0.12, nod: 0.24, amp: 0.15, beat: 0.4, sway: 0.06 }),
  pygmy_seahorse: st("cling", "산호 가지를 꼭 붙들고 웅크려 존다", { floor: 0.92, pitch: -0.42, nod: 0.1, amp: 0.1, beat: 0.35 }),
  leafy_seadragon: st("hover", "해초인 척 물결에 흔들리며 잔다", { floor: 0.6, hold: 0.95, pitch: 0.22, sway: 0.24, bob: 0.05, amp: 0.2, beat: 0.4 }),
  spotted_trumpetfish: st("nosedown", "산호 가지인 척 물구나무로 잔다", { floor: 0.7, pitch: -0.5, amp: 0.08, beat: 0.35, sway: 0.08 }),
  // 복어 · 쥐치
  puffer: st("bury", "모래에 반쯤 묻혀 꼬리를 접고 잔다", { floor: 1, sink: 0.05, bend: 0.95, sand: 0.9, amp: 0.03, beat: 0.3 }),
  porcupinefish: st("perch", "바위 틈에 배를 대고 눈을 뜬 채 잔다", { floor: 0.98, bend: 0.6, puff: 1.05, amp: 0.05, beat: 0.35 }),
  guineafowl_puffer: st("lean", "산호에 배를 걸치고 꼬리를 말고 잔다", { floor: 0.93, roll: 0.45, bend: 0.8, amp: 0.05, beat: 0.35 }),
  boxfish: st("perch", "상자처럼 바닥에 콩 내려앉아 잔다", { floor: 1, amp: 0.04, beat: 0.3, bend: 0.3, nod: 0.05 }),
  filefish: st("cling", "해초 끝을 입에 물고 떠서 잔다", { floor: 0.55, hold: 1, pitch: 0.5, sway: 0.2, amp: 0.1, beat: 0.35, jaw: 0.08 }),
  picasso_triggerfish: st("side", "틈에 들어가 옆으로 누워 드르렁 잔다", { floor: 0.97, roll: 1.3, amp: 0.05, beat: 0.35 }),
  clown_triggerfish: st("lean", "가시를 세워 바위 틈에 몸을 걸고 잔다", { floor: 0.92, roll: 0.7, pitch: -0.3, amp: 0.05, beat: 0.35 }),
  // 놀래기 · 비늘돔
  parrotfish: st("cocoon", "입에서 뱉은 점액 이불을 덮고 잔다", { floor: 0.98, roll: 0.35, bubble: 0.7, amp: 0.03, beat: 0.3, jaw: 0.1 }),
  bumphead_parrotfish: st("cocoon", "떼로 얕은 굴에 모여 점액을 두르고 잔다", { floor: 0.94, roll: 0.15, bubble: 0.6, amp: 0.05, beat: 0.3 }),
  multicolor_rainbowfish: st("bury", "해가 지면 모래 속에 파고들어 잔다", { floor: 1, sink: 0.05, roll: 1.1, sand: 1, amp: 0.02, beat: 0.3 }),
  harlequin_wrasse: st("bury", "모래에 옆으로 누워 몸을 반쯤 묻는다", { floor: 1, sink: 0.03, roll: 1.25, sand: 0.9, amp: 0.02, beat: 0.3 }),
  spanish_hogfish: st("side", "산호 밑에 비스듬히 누워 잔다", { floor: 0.97, roll: 0.95, amp: 0.04, beat: 0.3 }),
  napoleon_wrasse: st("lean", "밤마다 같은 굴로 돌아와 벽에 기대 잔다", { floor: 0.9, roll: 0.5, amp: 0.06, beat: 0.3 }),
  asian_sheepshead_wrasse: st("lean", "바위 틈에 혹을 기대고 비스듬히 잔다", { floor: 0.95, roll: 0.62, pitch: 0.18, amp: 0.05, beat: 0.3 }),
  mandarinfish: st("tuck", "산호 밑에 쏙 들어가 지느러미를 접고 잔다", { floor: 1, roll: 0.2, bend: 0.5, amp: 0.05, beat: 0.35 }),
  // 산호초
  clown: st("cradle", "말미잘 품에 안긴 듯 몸을 흔들며 잔다", { floor: 0.86, roll: 0.4, sway: 0.3, amp: 0.35, beat: 0.5, bend: 0.4 }),
  blue_tang: st("side", "산호 틈에 납작하게 옆으로 끼어 잔다", { floor: 0.95, roll: 1.2, amp: 0.04, beat: 0.3 }),
  razor_surgeonfish: st("lean", "꼬리 칼을 세우고 바위에 기대 잔다", { floor: 0.88, roll: 0.55, amp: 0.06, beat: 0.35 }),
  moorish_idol: st("lean", "바닥 가까이 내려와 색을 죽이고 기대 잔다", { floor: 0.93, roll: 0.3, pitch: -0.18, amp: 0.05, beat: 0.35 }),
  butterflyfish: st("nosedown", "산호 가지 사이에 머리를 묻고 잔다", { floor: 0.85, pitch: -0.7, amp: 0.06, beat: 0.35 }),
  barberfish: st("nosedown", "바위 그늘에 주둥이를 대고 존다", { floor: 0.82, pitch: -0.5, roll: 0.2, amp: 0.08, beat: 0.35 }),
  king_angelfish: st("lean", "바위 벽에 옆구리를 기대고 잔다", { floor: 0.8, roll: 0.48, amp: 0.08, beat: 0.35 }),
  bluestriped_angelfish: st("hover", "굴 천장 아래 비스듬히 떠서 잔다", { floor: 0.72, pitch: 0.3, roll: 0.2 }),
  lionfish: st("hang", "바위에 머리를 아래로 붙이고 잔다", { floor: 0.75, pitch: -0.85, roll: 0.5, amp: 0.05, beat: 0.35 }),
  john_dory: st("side", "낙엽처럼 비스듬히 기울어 떠서 잔다", { floor: 0.75, roll: 0.85, amp: 0.06, beat: 0.35, sway: 0.12 }),
  hairtail: st("post", "은빛 칼처럼 꼿꼿이 서서 잔다", { pitch: 1.4, hold: 1, amp: 0.12, beat: 0.4, spin: 0.35, bob: 0.03 }),
  oarfish: st("post", "깊은 물에 길게 곧추서서 떠 잔다", { floor: 0.3, pitch: 1.3, hold: 1, amp: 0.1, beat: 0.35, spin: 0.3 }),
  coelacanth: st("nosedown", "용암 굴에서 물구나무로 떠서 잔다", { floor: 0.7, pitch: -0.9, amp: 0.1, beat: 0.35, sway: 0.08 }),
  opah: st("glide", "가슴지느러미만 까딱이며 떠서 쉰다", { hold: 0.6, amp: 0.3, beat: 0.45, sway: 0.1 }),
  // 뱀장어꼴
  moray: st("coil", "바위 틈에 몸을 구겨 넣고 입만 뻐끔거린다", { floor: 1, bend: 4.8, jaw: 0.16, amp: 0.05, beat: 0.35 }),
  ribbon_eel: st("coil", "리본처럼 접혀 굴속으로 쏙 들어가 잔다", { floor: 1, sink: 0.02, bend: 5.8, sand: 0.4, amp: 0.05, beat: 0.35 }),
  eel: st("coil", "진흙 바닥에 둥글게 몸을 말고 잔다", { floor: 1, bend: 5.6, amp: 0.04, beat: 0.3 }),
  gulper_eel: st("coil", "꼬리를 올가미처럼 말고 떠서 잔다", { floor: 0.55, bend: 2.6, amp: 0.08, beat: 0.35 }),
  electric_eel: st("bed", "진흙에 길게 누워 숨 쉬러 갈 때만 깬다", { floor: 1, bend: 1.1, amp: 0.04, beat: 0.3 }),
  loach: st("bury", "진흙에 파고들어 수염만 내밀고 잔다", { floor: 1, sink: 0.035, bend: 1.4, sand: 0.8, amp: 0.04, beat: 0.3 }),
  clown_loach: st("side", "옆으로 벌러덩 누워 죽은 척하고 잔다", { floor: 1, roll: 1.42, amp: 0.02, beat: 0.3 }),
  water_imugi: st("coil", "못 바닥에 똬리를 틀고 턱을 괴고 잔다", { floor: 0.97, bend: 5, amp: 0.05, beat: 0.3 }),
  rising: st("coil", "용이 되는 꿈을 꾸며 떠서 몸을 만다", { floor: 0.35, bend: 4, amp: 0.12, beat: 0.4, bob: 0.05 }),
  astral: st("hover", "별무리처럼 천천히 돌며 빛을 낮춘다", { floor: 0.3, hold: 1, spin: 1.1, amp: 0.15, beat: 0.35, bob: 0.06 }),
  // 바닥 물고기
  goosefish: st("bed", "모래를 덮고 미끼만 세운 채 잔다", { floor: 1, sink: 0.02, sand: 0.8, jaw: 0.05, amp: 0.02, beat: 0.25 }),
  anglerfish: st("hover", "초롱만 늘어뜨리고 둥실 떠서 잔다", { floor: 0.7, hold: 1, pitch: 0.18, bob: 0.04, amp: 0.12, beat: 0.35 }),
  red_lipped_batfish: st("perch", "지느러미 다리를 접고 주저앉아 잔다", { floor: 1, pitch: 0.16, amp: 0.03, beat: 0.3 }),
  smooth_lumpsucker: st("perch", "배 빨판으로 바위에 착 붙어 잔다", { floor: 1, puff: 1.05, pitch: 0.1, amp: 0.03, beat: 0.3 }),
  tripod_fish: st("perch", "세 다리로 선 채 물살을 보며 잔다", { floor: 0.9, pitch: 0.12, amp: 0.02, beat: 0.25, sway: 0.03 }),
  blobfish: st("bed", "힘을 빼고 바닥에 푹 퍼져서 잔다", { floor: 1, puff: 1.07, amp: 0.02, beat: 0.25 }),
  hieroglyphic_hawkfish: st("perch", "산호 꼭대기에 턱을 괴고 존다", { floor: 1, pitch: 0.2, bend: 0.5, amp: 0.03, beat: 0.3 }),
  mudskipper: st("perch", "앞지느러미로 턱을 받치고 젖은 데서 잔다", { floor: 1, pitch: 0.28, amp: 0.02, beat: 0.3, nod: 0.08 }),
  corydoras: st("bed", "떼로 배를 깔고 수염을 맞대고 잔다", { floor: 1, pitch: -0.06, amp: 0.03, beat: 0.3, nod: 0.05 }),
  pleco: st("perch", "유목에 빨판 입을 붙이고 매달려 잔다", { floor: 1, pitch: 0.34, bend: 0.4, amp: 0.02, beat: 0.3 }),
  catfish: st("lean", "돌 밑에 옆구리를 붙이고 수염을 늘어뜨린다", { floor: 1, roll: 0.42, bend: 0.7, amp: 0.03, beat: 0.3 }),
  angae_catfish: st("bed", "안개가 걷힐 때까지 바닥에 엎드려 잔다", { floor: 1, bend: 1, amp: 0.04, beat: 0.3 }),
  elephantnose_fish: st("side", "바닥에 옆으로 누워 코를 쭉 뻗고 잔다", { floor: 1, roll: 1.2, amp: 0.03, beat: 0.3 }),
  garden_eel: st("bury", "모래 굴로 쏙 들어가 눈만 내놓고 잔다", { sand: 0.5, amp: 0.1, beat: 0.3 }),
  sturgeon: st("bed", "긴 주둥이를 바닥에 얹고 줄지어 잔다", { floor: 1, pitch: -0.05, amp: 0.08, beat: 0.35 }),
  sansin_sturgeon: st("bed", "산신령처럼 수염을 드리우고 앉은 채 잔다", { floor: 1, pitch: 0.12, amp: 0.06, beat: 0.3, nod: 0.08 }),
  lobster: st("tuck", "굴에서 더듬이만 내놓고 웅크려 잔다", { floor: 1, pitch: 0.06, amp: 0.05, beat: 0.3 }),
  galapagos_lobster: st("tuck", "틈에 엉덩이를 밀어 넣고 잔다", { floor: 1, pitch: 0.16, amp: 0.05, beat: 0.3 }),
  king_crab: st("tuck", "긴 다리를 접어 모으고 엎드려 잔다", { floor: 1, amp: 0.03, beat: 0.25, nod: 0.03 }),
  snow_crab: st("tuck", "다리를 몸 밑에 넣고 납작 엎드려 잔다", { floor: 1, sink: 0.015, amp: 0.03, beat: 0.25 }),
  giant_isopod: st("tuck", "꼬리를 배 밑에 말고 다리를 모으고 잔다", { floor: 1, bend: 1.8, amp: 0.02, beat: 0.25 }),
  // 못 · 강
  koi: st("hover", "못 바닥 한곳에 모여 지느러미를 접고 잔다", { floor: 0.88, pitch: -0.08, amp: 0.12, beat: 0.4 }),
  baengnyeon_koi: st("hover", "연잎 그늘에 떠서 꽃잎처럼 돌며 잔다", { top: 0.6, spin: 0.7, amp: 0.12, beat: 0.4 }),
  goldfish: st("nosedown", "주둥이를 아래로 하고 바닥 위에 떠서 잔다", { floor: 0.84, pitch: -0.5, amp: 0.1, beat: 0.4, bob: 0.03 }),
  yeouiju_goldfish: st("cradle", "여의주를 품듯 몸을 말고 떠서 잔다", { floor: 0.6, bend: 1.3, spin: 0.4, amp: 0.12, beat: 0.4 }),
  common_carp: st("bed", "진흙에 배를 대고 지느러미를 접고 잔다", { floor: 0.97, pitch: -0.1, amp: 0.06, beat: 0.35 }),
  crucian: st("hover", "물풀 밑동에 모여 고개를 숙이고 잔다", { floor: 0.82, pitch: -0.26, amp: 0.1, beat: 0.4 }),
  betta: st("cradle", "잎사귀에 몸을 걸치고 지느러미를 늘어뜨린다", { top: 0.7, roll: 0.7, bend: 0.6, amp: 0.08, beat: 0.35 }),
  gourami: st("float", "수면 밑에 떠서 숨 쉴 때만 입을 내민다", { top: 0.86, pitch: 0.24, amp: 0.1, beat: 0.4, bob: 0.02 }),
  kissing_gourami: st("hover", "물풀 그늘에서 입술을 모으고 존다", { floor: 0.45, pitch: 0.16, jaw: 0.12, amp: 0.1, beat: 0.4 }),
  snakehead: st("bed", "물풀 밑에 통나무처럼 가라앉아 잔다", { floor: 1, bend: 0.7, amp: 0.05, beat: 0.35 }),
  arapaima: st("float", "수면 밑에 떠서 숨 쉬러 갈 때만 깬다", { top: 0.8, hold: 0.9, amp: 0.15, beat: 0.4, sway: 0.05 }),
  alligator_gar: st("float", "떠내려온 통나무처럼 수면에 떠서 잔다", { top: 0.95, hold: 1, amp: 0.05, beat: 0.35, sway: 0.04 }),
  arowana: st("float", "수면 밑에 비스듬히 떠서 수염만 까딱인다", { top: 0.82, hold: 0.95, pitch: 0.14, amp: 0.1, beat: 0.4 }),
  angel: st("hover", "물풀 사이에 비스듬히 기울어 떠서 잔다", { floor: 0.35, pitch: 0.42, roll: 0.16, amp: 0.08, beat: 0.4 }),
  discus: st("lean", "떼로 한쪽을 보고 기울어져 잔다", { floor: 0.55, roll: 0.42, amp: 0.08, beat: 0.4 }),
  glass_catfish: st("hover", "꼬리를 내리고 떼로 한 방향을 보며 잔다", { floor: 0.3, pitch: 0.52, amp: 0.2, beat: 0.5 }),
  tetra: st("hover", "네온빛을 끄고 물풀 사이에 떠서 잔다", { floor: 0.62, pitch: 0.12, amp: 0.12, beat: 0.45, bob: 0.05 }),
  guppy: st("hover", "꼬리를 접고 바닥 가까이 떠서 잔다", { floor: 0.85, pitch: 0.2, amp: 0.12, beat: 0.45 }),
  clown_knifefish: st("lean", "통발 속처럼 좁은 그늘에 기대 잔다", { floor: 0.88, roll: 0.75, bend: 0.4, amp: 0.08, beat: 0.4 }),
  salmon: st("hover", "여울 바닥에서 물살을 보며 멈춰 잔다", { floor: 0.9, hold: 1, amp: 0.3, beat: 0.6 }),
  masu_salmon: st("hover", "큰 돌 뒤에 숨어 물살을 피해 잔다", { floor: 0.94, hold: 1, amp: 0.2, beat: 0.5, roll: 0.1 }),
  unmu_trout: st("hover", "안개 낀 소에 떠서 구름처럼 흔들린다", { top: 0.45, hold: 0.95, sway: 0.16, amp: 0.15, beat: 0.45, bob: 0.06 }),
  lenok: st("bed", "찬 바위 밑에 배를 대고 잔다", { floor: 0.98, amp: 0.1, beat: 0.4 }),
  dokkaebi_ricefish: st("hover", "도깨비불을 줄이고 둥실둥실 존다", { top: 0.5, spin: 0.5, amp: 0.15, beat: 0.45, bob: 0.14 }),
  mandarin_fish: st("lean", "바위 틈에 얼룩무늬를 숨기고 기대 잔다", { floor: 0.95, roll: 0.36, amp: 0.05, beat: 0.35 }),
  geumbi_mandarin: st("tuck", "금비늘을 접고 바위 밑에 웅크려 잔다", { floor: 0.98, bend: 0.8, roll: 0.22, amp: 0.05, beat: 0.35 }),
  grouper: st("perch", "굴 어귀에 턱을 괴고 엎드려 잔다", { floor: 1, pitch: 0.12, jaw: 0.08, amp: 0.04, beat: 0.3 }),
  goliath_grouper: st("bed", "난파선 바닥에 바위처럼 앉아 잔다", { floor: 1, jaw: 0.12, amp: 0.02, beat: 0.25 }),
  mackerel: st("glide", "떼로 속도만 늦추고 헤엄치며 잔다", { hold: 0.35, amp: 0.55, beat: 0.65, bob: 0.1 }),
  japanese_flyingfish: st("float", "날개를 접고 수면 바로 밑에 떠서 잔다", { top: 0.92, hold: 0.8, amp: 0.2, beat: 0.45 }),
  halfbeak: st("float", "수면에 나란히 떠서 바늘처럼 멈춰 잔다", { top: 0.97, hold: 0.95, amp: 0.12, beat: 0.45 }),
  saury: st("float", "수면 밑에 떼로 떠서 은빛으로 존다", { top: 0.88, hold: 0.7, amp: 0.25, beat: 0.5, sway: 0.08 }),
  // 폴스만(2026-12-31)
  red_roman: st("lean", "바위틈에 옆구리를 기대고 잔다", { floor: 0.9, roll: 0.28, amp: 0.05, beat: 0.35 }),
  puffadder_shyshark: st("coil", "꼬리로 얼굴을 덮고 도넛처럼 말려 잔다", { floor: 1, bend: 1.7, amp: 0.02, beat: 0.3 }),
  pyjama_shark: st("bed", "낮에는 굴속에 줄무늬를 포개고 잔다", { floor: 1, roll: 0.14, bend: 0.6, amp: 0.02, beat: 0.3 }),
  cape_rock_lobster: st("tuck", "바위 처마 밑에 다닥다닥 붙어 잔다", { floor: 1, pitch: 0.1, amp: 0.05, beat: 0.3 }),
  patchwork_cuttlefish: st("bury", "모래에 배를 묻고 몸빛을 흐리며 잔다", { floor: 1, sink: 0.28, amp: 0.1, beat: 0.4 }),
  basket_star: st("ball", "낮에는 팔을 말아 실뭉치처럼 웅크린다", { floor: 1, puff: 0.86, amp: 0.05, beat: 0.3 }),
  sevengill_shark: st("glide", "바닥 가까이를 졸린 듯 느리게 돈다", { hold: 0.5, floor: 0.7, amp: 0.4, beat: 0.5, sway: 0.05 }),
  common_dolphin: st("half", "무리 가운데로 모여 한쪽 눈만 감고 잔다", { top: 0.75, hold: 0.45, roll: 0.22, amp: 0.4, beat: 0.6, bob: 0.06 }),
  thresher_shark: st("glide", "긴 꼬리를 끌며 깊은 곳을 느리게 돈다", { hold: 0.42, pitch: -0.14, floor: 0.4, amp: 0.4, beat: 0.45 }),
  argonaut: st("float", "껍데기 속으로 팔을 넣고 떠서 잔다", { hold: 0.9, top: 0.45, amp: 0.1, beat: 0.35, bob: 0.08 }),
  southern_right_whale: st("log", "통나무처럼 등을 내놓고 떠서 잔다", { top: 0.97, hold: 1, pitch: 0.05, amp: 0.08, beat: 0.3, sway: 0.05 }),
};

/** 뭍에서 자는 종(북극곰 · 물범 · 바다사자 · 펭귄 …)의 한 줄 — 자세는 각자의 움직임 파일이 만든다 */
export const LAND_SLEEPS: Readonly<Record<string, string>> = {
  polar_bear: "몸을 둥글게 말고 앞발로 코를 덮고 잔다",
  otter: "꼬리로 코를 덮고 도넛처럼 말려 잔다",
  sea_otter: "물에 누워 두 앞발을 턱 밑에 모으고 잔다",
  spotted_seal: "옆으로 누워 바나나처럼 휘어 잔다",
  fur_seal: "뒷지느러미를 말아 올려 웅크리고 잔다",
  steller_sea_lion: "배를 깔고 턱을 모래에 괴고 잔다",
  japanese_sea_lion: "옆으로 누워 앞지느러미를 배에 얹고 잔다",
  galapagos_fur_seal: "앉은 채 고개를 뒤로 젖히고 잔다",
  galapagos_sea_lion: "모래에 벌러덩 누워 배를 내놓고 잔다",
  walrus: "엄니를 모래에 괴고 엎드려 잔다",
  emperor_penguin: "선 채로 부리를 날개 밑에 묻고 잔다",
  gentoo_penguin: "배를 깔고 엎드려 부리를 앞으로 빼고 잔다",
  adelie_penguin: "모래에 엎드려 고개를 등에 묻고 잔다",
  chinstrap_penguin: "선 채로 4초씩 하루에 만 번 존다",
  galapagos_penguin: "구부정하게 서서 날개를 벌리고 존다",
  marine_iguana: "볕을 향해 팔다리를 뻗고 납작 엎드려 잔다",
  elephant_seal: "모래를 등에 끼얹고 자루처럼 퍼져 잔다", clawless_otter: "갈대 옆에 배를 깔고 턱을 손에 얹고 잔다",
  african_penguin: "모래 구덩이에 엎드려 눈만 가늘게 뜨고 잔다",
  kappa: "등딱지를 위로 하고 웅크려 엎드려 잔다",
  yujin: "선 채로 고개를 꾸벅이며 존다",
};
/** 큰 동무에 붙어 다니는 종 — 붙은 채로 잔다(자리는 rider.ts 그대로) */
const RIDING: Readonly<Record<string, string>> = { live_sharksucker: "큰 동무 배에 붙은 채 실려 가며 잔다" };
/** 자는 모습이 늘 있는 모습과 같은 것(별불가사리 · 성게 · 조개 …) */
const STILL: ReadonlySet<string> = new Set(["starfish", "antarctic_urchin", "giant_clam", "sea_pig", "salp"]);

/** 바탕 꼴 — 표에 없는 종은 사는 모양으로 고른다. */
export type SleepBase = "bottom" | "hide" | "crust" | "school" | "stream" | "cruise" | "surface" | "nook" | "side";
const BASE: Readonly<Record<SleepBase, readonly SleepStyle[]>> = {
  bottom: [st("bed", "바닥에 배를 깔고 꼼짝 않고 잔다", { floor: 1, amp: 0.04, beat: 0.3 }), st("bed", "모래에 턱을 얹고 엎드려 잔다", { floor: 1, pitch: -0.08, sand: 0.4, amp: 0.04, beat: 0.3 }), st("bury", "모래를 살짝 끼얹고 숨어 잔다", { floor: 1, sink: 0.015, sand: 0.8, amp: 0.03, beat: 0.3 })],
  hide: [st("tuck", "돌 틈에 몸을 말아 넣고 잔다", { floor: 1, bend: 0.7, amp: 0.04, beat: 0.3 }), st("lean", "돌 밑에 옆구리를 붙이고 잔다", { floor: 1, roll: 0.4, amp: 0.04, beat: 0.3 }), st("perch", "바위에 가슴지느러미를 짚고 잔다", { floor: 1, pitch: 0.18, amp: 0.03, beat: 0.3 })],
  crust: [st("tuck", "다리를 모으고 바닥에 웅크려 잔다", { floor: 1, amp: 0.04, beat: 0.3 }), st("tuck", "더듬이를 늘어뜨리고 바닥에서 존다", { floor: 1, pitch: -0.08, amp: 0.05, beat: 0.35, nod: 0.05 })],
  school: [st("hover", "물풀 높이에 떠서 떼로 깜빡 존다", { floor: 0.5, pitch: 0.12, amp: 0.14, beat: 0.45, bob: 0.04 }), st("hover", "바닥 가까이 모여 지느러미를 접고 잔다", { floor: 0.84, amp: 0.1, beat: 0.4 }), st("hover", "그늘에 떼로 떠서 고개를 숙이고 잔다", { floor: 0.7, pitch: -0.2, amp: 0.12, beat: 0.45 }), st("hover", "느슨하게 흩어져 제자리에 떠서 잔다", { floor: 0.35, roll: 0.14, amp: 0.16, beat: 0.45, sway: 0.08 })],
  stream: [st("hover", "물살을 보고 돌 뒤에 멈춰 잔다", { floor: 0.92, amp: 0.25, beat: 0.55 }), st("hover", "느린 물에 내려와 바닥 위에서 잔다", { floor: 0.88, pitch: -0.1, amp: 0.16, beat: 0.45 })],
  cruise: [st("glide", "속도를 늦춘 채 헤엄치며 잔다", { hold: 0.4, amp: 0.5, beat: 0.6, bob: 0.08 }), st("glide", "깊이 내려가 떼로 느리게 돌며 잔다", { hold: 0.45, floor: 0.45, amp: 0.45, beat: 0.55 })],
  surface: [st("float", "수면 밑에 멈춰 떠서 잔다", { top: 0.88, amp: 0.12, beat: 0.4 })],
  nook: [st("lean", "바위에 비스듬히 기대 잔다", { floor: 0.9, roll: 0.38, amp: 0.06, beat: 0.35 }), st("hover", "바위 그늘에 낮게 떠서 잔다", { floor: 0.82, pitch: 0.1, amp: 0.08, beat: 0.4 }), st("nosedown", "틈에 머리를 넣고 꼬리만 내놓고 잔다", { floor: 0.88, pitch: -0.45, amp: 0.06, beat: 0.35 })],
  side: [st("side", "바닥에 옆으로 누워 잔다", { floor: 1, roll: 1.2, amp: 0.03, beat: 0.3 })],
};
const CRUST = /shrimp|prawn|lobster|crab|isopod/, STREAM = /trout|char$|shiri|sweetfish|minnow|chub|dace|lenok|grass_carp|skygazer|steed/, CRUISE = /tuna|bonito|mackerel|amberjack|yellowtail|trevally|wahoo|barracuda|dolphinfish|jack$|shark|marlin/;
const baseOf = (family: string, h: FishHabit): SleepBase => CRUST.test(family) ? "crust" : CRUISE.test(family) ? "cruise" : STREAM.test(family) ? "stream" : /loach/.test(family) ? "bottom" : h.home ? "hide" : h.hug !== undefined ? "bottom" : h.school ? "school" : "nook";
const styles = new Map<string, SleepStyle | null>();
/** 물에서 자는 꼴 — 뭍에서 자는 종 · 늘 가만히 있는 것은 null */
export function sleepStyle(family: string): SleepStyle | null {
  let v = styles.get(family); if (v !== undefined) return v;
  if (LAND_SLEEPS[family] || RIDING[family] || STILL.has(family)) v = null;
  else if (SLEEPS[family]) v = SLEEPS[family];
  else {
    // 같은 바탕이라도 종마다 기울기 · 높이 · 눕는 정도가 조금씩 다르다
    const h = famHash(family), list = BASE[baseOf(family, habitOf(family))], b = list[Math.floor(mix(h, 1) * list.length)], j = (n: number, w: number) => (mix(h, n) * 2 - 1) * w;
    v = { ...b, pitch: (b.pitch ?? 0) + j(2, 0.07), roll: (b.roll ?? 0) * (1 + j(3, 0.25)) + (b.roll ? 0 : j(4, 0.08)), floor: b.floor && b.floor < 0.97 ? b.floor + j(5, 0.06) : b.floor, bend: (b.bend ?? 0) + mix(h, 6) * 0.35, nod: b.nod ?? mix(h, 7) * 0.04 };
  }
  styles.set(family, v); return v;
}
/** 카드 · 도감의 한 줄("" = 없음) */
export const sleepText = (family: string): string => LAND_SLEEPS[family] ?? RIDING[family] ?? sleepStyle(family)?.text ?? "";

/** 한 바퀴(초) — 종마다 다르다. 깨어 있는 동안이 여덟 배쯤 길다 */
const cycleOf = (family: string) => 215 + 60 * mix(famHash(family), 11);
export const SLEEP_S = 32;
/** 길을 멈추고 놓는 때 — 시작 a 초부터 끝 b 초까지, 양끝 r 초는 비스듬히 */
const HOLD_A = 1, HOLD_B = SLEEP_S - 0.5, HOLD_R = 3.2, HELD = HOLD_B - HOLD_A - HOLD_R;
/** 누르면 이만큼 걸려 깬다(초) */
export const WAKE_S = 0.7;
const area = (x: number, w: number, r: number) => (x <= 0 ? 0 : x < r ? (x * x) / (2 * r) : x < w - r ? x - r / 2 : x < w ? w - r - ((w - x) * (w - x)) / (2 * r) : w - r);
/** 개체 · 칸 번호의 시작한 때. 같은 종은 5초 안쪽 차이로 함께 잠든다(무리가 흩어지지 않게) */
const startOf = (id: number, family: string, n: number) => { const W = cycleOf(family); return (n + 0.35 + 0.5 * mix(famHash(family), 12)) * W + 5 * mix(id, 921); };
const turnOf = (id: number, family: string, t: number) => { const n = Math.floor(t / cycleOf(family)); return t < startOf(id, family, n) ? n - 1 : n; };
/** 깨운 때가 이 잠에 듣나 — 잠들기 35초 전에 눌렀으면 그 잠은 건너뛴다(눌러서 한 특기가 길을 되찾는 중이다) */
const wokenAt = (t0: number, wake: number | undefined) => (wake !== undefined && wake > t0 - 35 && wake < t0 + SLEEP_S - 1 ? Math.max(wake, t0) : NaN);

/** 눌렀을 때 들고 있을 깨운 때 — 먼저 깨운 몫이 아직 듣고 있으면 그대로 둔다(바꾸면 길이 튄다) */
export function wakeUp(id: number, family: string, t: number, prev?: number): number | undefined {
  if (!sleepStyle(family)) return undefined;
  const t0 = startOf(id, family, turnOf(id, family, t + 35)), a = wokenAt(t0, prev), b = wokenAt(t0, t);
  return a !== a && b === b ? t : prev;
}
/** 다음에 잠드는 때 */
export const nextSleep = (id: number, family: string, t: number) => startOf(id, family, turnOf(id, family, t) + 1);
export type SleepNow = { t0: number; /** 잠든 정도를 깎는 몫(깨는 중 1 → 0) */ fade: number };
/** 지금 자고 있나(null = 깨어 있다) — wake = 눌러서 깨운 때 */
export function sleepAt(id: number, family: string, t: number, wake?: number, out: SleepNow = { t0: 0, fade: 1 }): SleepNow | null {
  if (!sleepStyle(family)) return null;
  const t0 = startOf(id, family, turnOf(id, family, t)); if (t < t0 || t >= t0 + SLEEP_S) return null;
  const w = wokenAt(t0, wake); out.t0 = t0; out.fade = w === w && t >= w ? 1 - S((t - w) / WAKE_S) : 1;
  return (w === w && w <= t0 + 0.01) || out.fade <= 0 ? null : out;
}
/** 이 시간 사이에 잠이 겹치나 — 겹치는 저절로 하는 특기 · 몸짓은 하지 않는다. back = 그 특기가 길을 되찾는 시간 */
export function sleepBlocks(id: number, family: string, a: number, b: number, back = 0): boolean {
  if (!sleepStyle(family)) return false;
  for (let n = turnOf(id, family, a), e = turnOf(id, family, b + back); n <= e; n++) { const t0 = startOf(id, family, n); if (t0 < b + back && t0 + SLEEP_S > a) return true; }
  return false;
}
/** 자느라 길 시간을 늦춘 몫(초) — 되찾지 않고 그 자리에서 이어 간다. 한 번 자면 종마다 같은 만큼 늦으므로 무리는 어긋나지 않는다 */
export function sleepLag(id: number, family: string, t: number, wake?: number): number {
  const s = sleepStyle(family); if (!s) return 0;
  const k = s.hold ?? 1, n = turnOf(id, family, t), t0 = startOf(id, family, n), w = wokenAt(t0, wake), at = (x: number) => area(x - t0 - HOLD_A, HOLD_B - HOLD_A, HOLD_R);
  // 중간에 깨면 남은 몫은 1분 남짓 동안 천천히 늦춘다 — 그 뒤엔 깨우지 않은 폰과 같은 자리다
  const now = w === w && t > w ? at(w) + (HELD - at(w)) * S((t - w) / 75) : at(t);
  return k * (n * HELD + now);
}
/** 누운 정도 0~1 — 자세의 값과 다리 · 팔을 접는 몫(course.sleep)이 같이 쓴다 */
export const sleepDepth = (id: number, s: number, fade: number) => (s <= 0 || s >= SLEEP_S ? 0 : S((s - 1.8) / (4.4 + 1.4 * mix(id, 932))) * S((SLEEP_S - 0.6 - s) / 3.4) * fade);
/** 잠든 지 s 초의 자세 — 꼴의 값을 천천히 채우고(눕는 데 5~7초) 깰 때 푼다. 개체마다 눕는 쪽 · 정도 · 숨 박자가 다르다 */
export function sleepPose(family: string, id: number, s: number, fade: number, p: GimmickPose): GimmickPose {
  p.pitch = p.yaw = p.roll = p.fwd = p.side = p.lift = p.top = p.floor = p.bend = p.jaw = p.sand = p.bubble = p.spit = p.face = p.steer = p.prop = p.ring = p.back = p.spout = p.sink = 0; p.beat = p.amp = p.puff = 1;
  const y = sleepStyle(family); if (!y || s <= 0 || s >= SLEEP_S) return p;
  const r1 = mix(id, 931), r2 = mix(id, 932), r3 = mix(id, 933), side = r1 < 0.5 ? -1 : 1, own = 0.86 + 0.28 * r2, ph = TAU * r3;
  // 먼저 자리로 내려가고(올라가고) 그다음 눕는다
  const go = S(s / (4.6 + 1.6 * r3)) * S((SLEEP_S - s) / 4.2) * fade, lie = sleepDepth(id, s, fade);
  const breath = Math.sin(TAU * (0.2 + 0.05 * r2) * s + ph), wave = Math.sin(TAU * (0.09 + 0.03 * r1) * s + ph), nx = (s / (4.4 + r2) + r1) % 1, nod = S(nx / 0.82) * (1 - S((nx - 0.82) / 0.14));
  p.top = (y.top ?? 0) * go; p.floor = (y.floor ?? 0) * go; p.sink = (y.sink ?? 0) * lie;
  p.pitch = ((y.pitch ?? 0) * own - (y.nod ?? 0) * nod) * lie;
  p.roll = ((y.roll ?? 0) * (Math.abs(y.roll ?? 0) > 2 ? 1 : own) * side + (y.sway ?? 0) * wave) * lie;
  p.yaw = ((y.spin ?? 0) * side * wave + (r3 - 0.5) * 0.5) * lie;
  p.lift = (y.bob ?? 0) * wave * lie; p.bend = (y.bend ?? 0) * own * side * lie;
  p.jaw = (y.jaw ?? 0) * (0.75 + 0.25 * breath) * lie; p.puff = 1 + ((y.puff ?? 1) - 1 + 0.012 * breath) * lie;
  p.sand = (y.sand ?? 0) * S((s - 3.6) / 0.5) * S((6.8 - s) / 0.6) * fade; p.bubble = (y.bubble ?? 0) * S((s - 5) / 0.6) * S((8 - s) / 0.8) * fade;
  p.amp = 1 - (1 - (y.amp ?? 0.1)) * lie; p.beat = 1 - (1 - (y.beat ?? 0.4)) * lie;
  return p;
}

import { SHORE_EVERY, SHORE_SEEN, emptyNews, sameNews, shoreMid, shoreStop, type ShoreNews } from "./shorenews.ts";
import { BEAR_FLOAT, BEAR_SOLE } from "./bearcourse.ts";
import { makeClam, type Clam } from "./clam3d.ts";
import { CLAM, clamPaws, clamProps, clearPaws, huntPaws, MENACE_HITS, newPaws, STAND_HITS, STAND_S, STAND_SLAM, standUp, STRIKE_HIT, STRIKE_S, strikes } from "./paws.ts";
import { HERO_ASK_S, heroDrop, heroMove, heroPut, heroThink, newGaze, gazeThink, gazeMove, GAZE_ASK_S, newHeroLook, type HeroBody, type HeroView } from "./herolook.ts";
import { ATTACK_PITCH, PLANS, approachOf, chases, chaseSeconds, cruise, homeSeconds, legAt, legLength, blockedBy, clearShot, type Blocker, type ShotPick, huntOf, huntPass, huntPlan, huntShot, mealEndEvent, mouthReach, mealPose, mealReady, replayHunter, replayShot, tailBeat, TEMP_HUNTER_ID, tempHunterGone, type HuntStyle } from "./hunt.ts";
import { isPredator } from "../predation.ts";
import { fightNoteOf, isArmed, type FightNote } from "../brawl.ts";
import { GIRTH, REAR_TILT, createFight, fightStyleOf, forwardOf, noseOf, turnOf, type Fight, type FightBody, type FightHit } from "./fight.ts";
import { bodyGirth, fightSurface } from "./fight-surface.ts";
import { SIDE_HOLD, SIDE_HOLD_OF, SIDE_SWITCH_OF, SIDE_SWITCH_S, faceSide, landHold, limitPitch, sideOnOf, turnRate } from "./sideon.ts";
import * as T from "three";
import { decorPose, fishArtKey, fishCm, fishMorph, type AquaFish, type AquaNews, type AquaState, type PlacedDecor } from "../aquarium.ts";
import type { Morph } from "../aquamorph.ts";
import { morphMaterials } from "./morphlook.ts";
import { makeAnimal, ModelKit, type AnimalModel } from "./models.ts";
import { stepFish, type StepFish } from "./fishstep.ts";
import { makeSandPuffs } from "./sandpuff.ts";
import { familyEcho, planTrick, trickOf, trickSlow, type TrickPlan } from "./breach.ts";
import { makeSplash } from "./splash.ts";
import { bossLookOf } from "./bosslook.ts";
import { turtleGlbMotion } from "./turtle.ts";
import { startleDir, startleDuration, startleKind, startlePose, type StartleKind, type StartlePose } from "./startle.ts";
import { BACK_SLOTS, BELLY_SLOTS } from "./rider.ts";
import { forcedLag, gimmickAt, gimmickClash, gimmickDur, gimmickFree, gimmickOf, gimmickPose, newGimmickPose, lastGimmicks, pathLag, settleOf, spoutOf, trickDue, type GimmickPlan, type GimmickNow, type GimmickPose } from "./gimmicks.ts";
import { SLEEP_S, WAKE_S, nextSleep, sleepAt, sleepBlocks, sleepDepth, sleepLag, sleepStyle, sleepPose, wakeUp, type SleepNow } from "./sleep.ts";
import { findSkin, findTip, gripAlive, skinAt, skinLocal, type Grip } from "./skinstick.ts";
import { makeProps, makeRings, type Props } from "./props.ts";
import { FRESH, TRIP, lodgeSite, lodgeSticks, newTripPose, tripPose, type LodgeSite, type TripPose } from "./lodge.ts";
import { makeLodge, type Lodge } from "./lodge3d.ts";
import { isHuntCaller } from "../huntcall.ts";
import { anticAt, anticFree, anticPose, newAnticPose, type Antic, type AnticPose } from "./antics.ts";
import { calmSpecular, fishShading, makePost, repairNormals, underwaterEnvironment, type Post } from "./post.ts";
import { makeLandShadow, SHADE_LAYER, type LandShadow } from "./landshadow.ts";
import { makeGiants, type Giants } from "./giants.ts";
import { DOME_TIER, TUNNEL_R, TUNNEL_TIER, WHALE_TIER, makeTunnel, tankDeep, tunnelObstacles, tunnelSpan, type Tunnel } from "./tunnel.ts";
import { bodyShare, SEA, SEA_EXT, seaAxes } from "./tiers.ts";
import { DOME_R, domeObstacles, makeDome, type Dome } from "./dome.ts";
import { makeDecor, type DecorModel } from "./decor.ts";
import { seatDecor } from "./decor-layout.ts";
import { isFishModelApproved } from "./quality.ts";
import { MIN_FRAME_MS, RENDER_RATIO_MAX, createPacer, ratioFloor } from "./framepace.ts";
import { haulPlanOf, type Course, type Hall, type Obstacle as CourseObstacle } from "./habits.ts";
import { resolveContacts } from "./world.ts";
import { bankAngle, decorToWorld, floorShade, landShade, hallFrom, obstacleFromBox, schoolsOf, tallY, tankDisplay, tankTall, wideScale, deepScale, sinkScale, worldToDecor, WORLD, clamp,fishLength,realLength,sizeUnitFor,sizeUnit,setSizeUnit } from "./world.ts";
import { bodyMeasure, glbUpright } from "./anatomy.ts";
import { materialTweak } from "./appearance.ts";
import { makeHabitat, rockObstacles, softShadowTexture, habitatScenery, HABITAT_THEMES, type Habitat } from "./habitat.ts";
import { CROWN_RANGE, crownSeatOf, surfacePoints } from "./crownseat.ts";
import { DECOR_GLB, FISH_GLB, GlbLibrary, bodyBounds, decorMotion, fishMotion, swapBody } from "./glb.ts";
import {disposeFishFace,faceJaw,faceMouth} from './faces.ts';
import { addJaw, type Jaw } from "./mouth.ts";
import { mouthOf } from "./mouths.ts";
import {mealSurface} from './meal-surface.ts';
import {mealGrip as makeMealGrip} from './meal-grip.ts';
import { WATER_LIGHT, releaseWaterMaps, waterLitTree } from "./waterlight.ts";
import { SEA_FAR } from "./seaside.ts";
import {modelTextureQuality} from './color-quality.ts';
import { FOOD_LIFE, makeFood } from "./food.ts";
import { makeMotes, type Motes } from "./murk.ts";
import { makeTankWater } from "./tankwater.ts";
import { OCEAN } from "./ocean.ts";
import { SKIN_RELIEF } from "./biofx.ts";
import { isPlant } from "./plants.ts";
import { decorTints, makeDecorGlow, makeSurfaceFx, type DecorGlow, type SeasonLayer, type SurfaceFx } from "./seasonfx.ts";
import { bubbleStream, type BubbleStream } from "./bubbles.ts";
import { eventDef, swimPaceAt, visitWeight, visitWindow, visitorFor, VISIT_MIN_S, type AquaEventKey } from "../aquaevent.ts";
import { AQUA_LIGHT_BASE, aquaLightOf } from "../aqualight.ts";
import { captureRatio, clampPhotoCam, photoDistance, photoGrade, pinchZoom, type PhotoCam, type PhotoView } from "./photo.ts";

export type TankView = { aquarium: AquaState; editing: boolean; placing: boolean; selectedFish: number | null; selectedDecor: number | null; preview?: PlacedDecor | null;
  /** 이 기기에서 이미 본 사냥 장면의 소식 번호 — 화면이 기억해 넘긴다(장면은 저장소를 안 만진다) */ mealSeen?: number;
  /** 안에서 보기 — 10단계 터널 · 11단계 돔만. 꾸미는 동안은 밖에서 본다 */ tunnel?: boolean;
  /** 해변 보기(2026-11-18) — 모래사장 쪽으로 다가가 수면 위에서 내려다본다(밖에서 볼 때만) */ beach?: boolean;
  /** 수조 전체 보기(2026-11-21 — 기본) — 수조 가로 · 높이가 화면에 다 들어오는 거리. false 면 예전 '가까이 보기'(가로 일부 + 천천히 흘러가며 둘러보기) */ overview?: boolean;
  /** 계절 수조 행사(2026-11-13, lib/aquaevent) — 지금 열린 행사 · 한정 장식 빛깔(놓인 장식 id → 행사). 그림만 바뀐다 */
  season?: { keys: readonly AquaEventKey[]; tints: Readonly<Record<number, AquaEventKey>>;
    /** 게임 시각(ms, 서버에 맞춘 지금 — islandsync.gameNow) — 계절 헤엄 빠르기 · 손님 물고기 시간표가 본다. 없으면 기기 시계 */ clock?: () => number;
    /** 손님 물고기 시간표의 씨앗 — 두 사람이 같은 값(커플 id). 없으면 날짜 · 시각만 */ seed?: string };
  /** 자유 시점(2026-11-27) — 넓은 좌우 회전(±158°) · 상하 기울기 · 확대/축소 + 모바일 세로 드래그 허용 */
  freeCam?: boolean;
  /** 홈 화면 수조(2026-12-30) — 가만히 두면 볼만한 몸이 없을 때만 동물 쪽으로 천천히 다가간다(herolook.ts) */
  hero?: boolean;
  /** 수조 조명(2026-11-18, lib/aqualight) — 켠 조명 key. 없으면 기본 빛. 빛 색 · 세기만 바뀐다 */
  light?: string | null };
/** lost · restored · ready 가 없으면 예전처럼 error 로 알린다 */
export type TankEvents = { fish: (id: number) => void; decor: (id: number) => void; place: (x: number, y: number) => void; error: (message: string) => void;
  /** WebGL 연결이 끊겼다 — 화면이 다시 보이면 새로 열어 본다(Aquarium3D) */
  lost?: () => void; restored?: () => void;
  /** 첫 장면을 그렸다 */
  ready?: () => void;
  /** 전체 보기에서 수조가 화면에 차지하는 모양(가로 ÷ 세로, 2026-11-21) — 화면이 수조 칸 높이를 맞춰 위아래 빈 곳을 줄인다. 바뀔 때만 */
  shape?: (ratio: number) => void;
  /** 해변 보기에서 화면 밖에 누가 올라와 있나(shorenews.ts) — 바뀔 때만 */
  shore?: (news: ShoreNews) => void;
  /** 사냥 장면을 다시 그리기 시작했다 — 그 소식 번호(화면이 이 기기에 기억한다) */
  meal?: (n: number) => void;
  /** 사진 모드에서 끌기 · 집기로 카메라가 바뀌었다(2026-11-13) — 화면이 확대 막대 · 이름표를 맞춘다 */
  photoCam?: (cam: PhotoCam) => void };
/** 먹이 — 언제(수조 시계, 초) 어디(가로 x)에 줬나 */
export type FeedEvent = { t: number; x: number };
/** 물고기가 비켜 가야 할 장식 — 바닥의 원(가로 x · 깊이 z · 반지름) + 높이(낮은 장식은 넘어간다) */
export type Obstacle = CourseObstacle;
export type TankHandle = { update: (next: TankView) => void; /** 해변 보기 — 그쪽(-1 왼쪽 · 1 오른쪽)에 올라와 있는 동물에게로 옆걸음 */ shoreGo: (side: -1 | 1) => void; feed: (atX?: number) => void; replay: (n: number) => "ok" | "busy" | "missing" | "reduced" | "skipped";
  /** 다시 보기를 그만 본다 — 멈춘 것이 있으면 true(실제 사냥 장면은 안 멈춘다) */ stopReplay: () => boolean; dispose: () => void;
  /** 사진 모드(2026-11-13) — 수조 시계를 세우고(물고기 · 장면이 그 자리에 멈춘다) 끌기 · 집기가 카메라만 움직인다. 사냥 장면 중이면 busy */
  photoStart: () => "ok" | "busy" | "skipped";
  /** 사진 모드를 끝낸다 — 들어올 때의 카메라(돌린 각 · 기울기 · 옆 이동 · 돔 둘러보기)로 되돌리고 필터를 끄고 시계를 다시 돌린다 */
  photoEnd: () => void;
  /** 사진 카메라를 바꾸고(범위 안으로) 지금 값을 돌려준다. 인자 없으면 읽기만 */
  photoCamera: (next?: Partial<PhotoCam>) => PhotoCam;
  /** 사진 필터(photo.ts PHOTO_FILTERS id) */
  photoFilter: (id: string) => void;
  /** 화면에 보이는 물고기 자리(캔버스 0~1 · 가까울수록 작은 depth) — 이름표 자리를 잡는다. 임시 사냥꾼 · 유령은 뺀다 */
  photoPoints: () => { id: number; x: number; y: number; depth: number }[];
  /** 지금 장면을 캔버스의 최대 2배로 한 장 그려 2D 캔버스로 돌려준다(그리자마자 같은 일 안에서 옮긴다 — preserveDrawingBuffer 없이). 못 찍으면 null */
  photoCapture: () => HTMLCanvasElement | null;
  /** 자유 시점 카메라(회전 · 기울기 · 줌 · 이동)를 기본 정면 보기로 되돌린다 */
  resetCamera: () => void };

/** 왕관을 짓는 크기 — 실제 크기는 쓰는 몸의 머리 폭에 맞춰 placeCrown 이 키우고 줄인다 */
const CROWN_R=.3;
/** 낚시터 주인의 왕관 — 금빛 고리 + 뾰족한 다섯 개 */
/** 주인의 왕관(2026-11-10) — 금 띠 하나에 원뿔 다섯이던 것을 위아래 테 · 바깥으로 벌어진 뾰족 끝 · 끝마다 진주 · 띠에 박힌 보석으로. 재질은 넷뿐(그리기 호출이 크게 안 는다). */
function makeCrown(r:number):T.Group{const g=new T.Group();
  const gold=new T.MeshStandardMaterial({color:0xf5c542,metalness:.85,roughness:.24,emissive:0x6a4600,emissiveIntensity:.55,side:T.DoubleSide});
  const pearl=new T.MeshStandardMaterial({color:0xfff6e6,metalness:.1,roughness:.18,emissive:0x40382c});
  const gems=[0xe0245e,0x2f7fe8,0x22b07d].map(c=>new T.MeshStandardMaterial({color:c,metalness:.3,roughness:.08,emissive:c,emissiveIntensity:.35}));
  g.add(new T.Mesh(new T.CylinderGeometry(r,r*.9,r*.42,28,1,true),gold));
  for(const[y,rr]of[[-r*.21,r*.92],[r*.21,r*1.01]]as const){const rim=new T.Mesh(new T.TorusGeometry(rr,r*.065,8,36),gold);rim.rotation.x=Math.PI/2;rim.position.y=y;g.add(rim);}
  const spike=new T.ConeGeometry(r*.22,r*.78,10),ball=new T.SphereGeometry(r*.12,12,8),stone=new T.OctahedronGeometry(r*.13);
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2,arm=new T.Group();arm.rotation.y=-a;
    const t=new T.Mesh(spike,gold);t.position.set(r*.97,r*.56,0);t.rotation.z=-.2;arm.add(t);
    const p=new T.Mesh(ball,pearl);p.position.set(r*1.05,r*.98,0);arm.add(p);
    // 뾰족 끝 사이 띠에 보석 하나
    const gemArm=new T.Group();gemArm.rotation.y=-(a+Math.PI/5);const gem=new T.Mesh(stone,gems[i%3]);gem.position.set(r*.97,0,0);gem.scale.set(.55,1,1);gemArm.add(gem);g.add(gemArm);
    g.add(arm);}
  return g;}
type Swimmer = AnimalModel & { key: string; family: string; length: number; /** 그려지는 몸길이(실제 비율 — realLength). length 는 헤엄 길용(둘 중 큰 쪽) */ shown?: number; /** 고래상어가 플랑크톤을 먹는 입(feedWhaleShark) · 다음 알갱이 때 */ feedJaw?: Jaw; feedNext?: number; phase: number; scale: number;
  /** 행사 손님 물고기(2026-11-18) — 있으면 저장에 없는 잠깐 손님(fishstep.StepFish.visit) */ visit?: { w: number; dw: number };
  /** 색 변이(2026-11-13, morphlook) — 바뀌면 같은 자리에서 갈아 끼운다 */ morph?: Morph | null;
  /** 놀라 부푼 채인가(복어 — 끝나면 원래 크기로 한 번 되돌린다) */ puffed?: boolean;
  /** 쥐고 있는 GLB 의 종류(주인 모델은 boss) */ glbKind?: "fish" | "boss";
  /** 제작 모델로 갈아 끼웠나 */ glb: boolean; /** 쥐고 있는 GLB key(놓을 때 돌려준다) */ glbKey: string | null;
  /** 방금 들어왔다 — 첫 프레임은 방향을 바로 맞춘다(다른 물고기는 부드럽게 돈다) */ fresh: boolean; crown: T.Group | null;
  /** 이번 프레임 길 — 매 프레임 새 객체를 안 만들게 물고기마다 하나 들고 쓴다 */ course: Course;
  /** 자라서 갈아 끼운 몸(2026-11-12) — 새 몸(GLB)이 올 때까지 옛 몸(old)을 보이고, 그 뒤 1초에 걸쳐 옛 크기(from = 옛 길이 ÷ 새 길이)에서 키운다 */
  grow?: { old: Swimmer | null; from: number; k: number; wait: number };
  /** 제작 모델을 못 받았다(임시 모델 그대로) — 자란 물고기는 더 기다리지 않고 새 몸을 보인다 */ glbFail?: boolean;
  /** 맨몸 — 제작 모델이 오기 전이라 무늬 없는 임시 몸이다. 숨겨 두고 모델이 오면 보인다(2026-12-29) */ bare?: boolean;
 };
/** 자란 물고기의 크기 · 자리를 잇는 시간(초) · 새 몸을 기다리는 상한(초, 수조 시계) */
const GROW_S = 1, GROW_WAIT = 8, HANDOFF_S = 1;
/** 맨몸 가리기(2026-12-29) — 물 · 배경은 바로 그리고 '준비하고 있어요'는 모델이 다 올 때까지, 많아야 OPEN_WAIT_MS 띄운다. 그 뒤에 오는 물고기는 커지며 나타난다. BARE_DRESS_MS 가 지나도 안 오면 임시 몸에 피부 그림을 입혀 보이고, 그마저 안 오면 BARE_LAST_MS 에 그대로 보인다 */
const OPEN_WAIT_MS = 3000, BARE_DRESS_MS = 9000, BARE_LAST_MS = 15000, BARE_FROM = 0.55;
/** 고른 몸을 가리는 장식의 불투명도 · 모래사장 쉼터를 앞유리 쪽으로 미는 몫(앞뒤 반폭 대비) — 2026-11-17 */
export const OCCLUDE_ALPHA = 0.22, BEACH_REST_FRONT = -0.5, ABOVE_ELEV = 0.42, BEACH_OVER_EL = 0.27;
/** 해변 보기의 내려다보는 각(rad) — 넓어진 모래사장과 정면으로 춤추는 캐릭터를 편하게 본다 */
// 2026-12-30 — 위에서 내려다본 마른 모래만 화면에 가득했다(물가 · 드나드는 동물이 안 보였다). 물 쪽에 비스듬히 서서 물속 턱 · 물가 · 모래를 한 화면에 담는다
/** 바다 전체 보기의 칸을 세로로 얼마나 더 키우나 · 눈높이(2026-12-31) — 위에 하늘과 구름이 들어온다. 당겨 보면 눈높이는 예전 자리(물속 한가운데)로 내려온다 — 바닥 · 터널을 가까이 볼 수 있게. 해변이 없는 단계(하늘이 없다)는 예전 그대로 */
export const OVER_TALL = 1.24, OVER_LOOK = 1.5;
export const BEACH_VIEW_ELEV = 0.17, BEACH_VIEW_YAW = 0.52;
/** 세로로 긴 화면의 해변(2026-12-31) — 폭을 똑같이 담으려고 물러서면 모래가 화면의 1/4 로 줄고 위는 하늘, 아래는 물만 남았다. 길수록 다가가서(span) 더 내려다보고(elev) 물가를 아래로 내린다(up · back). 화면비 0.8 부터는 0 = 예전 그대로 */
export const BEACH_TALL = { span: 0.35, elev: 0.07, up: 0.3, back: 0.6 };
export const beachTall = (aspect: number): number => Math.min(1, Math.max(0, (0.8 - aspect) / 0.17));
/** 창 보기(수조 v2) — 시야각 · 한가운데 깊이에서 담는 물기둥 높이의 몫 · 내려다보는 각(모래사장이 있으면 물 위 해변이 걸리게 조금 더) · 보는 높이(수조 안 좌표) · 수조 칸 모양(가로 ÷ 세로) */
export const WIN_FOV = 50, WIN_SPAN = 0.92, WIN_EL = 0.04, WIN_EL_BEACH = 0.1, WIN_LOOK = 0.3, WIN_LOOK_BEACH = 0.9, WIN_SHAPE = 0.8;
/** 터널 · 돔이 있는 바다는 창을 조금 낮춰 바닥의 건물이 온전히 들어오게(2026-12-30) */
const HALL_LOOK = 1.9;
/** 물가에 닿았을 때 — 수면 위로 떠올라 내려다보는 각 · 보는 높이(수면 5.56 바로 아래) */
export const WIN_EL_SHORE = 0.3, WIN_LOOK_SHORE = 5.2;
/** 물속 거리 안개가 다 차는 거리의 바닥(칸) — 작은 바다는 뒤까지 맑게 */
export const SEA_HAZE_MIN = 34;
/** 지금 보이는 몸길이 — 자라는 동안은 옛 몸 · 키우는 중의 크기(그림자 · 고른 표시 · 따라가기 거리가 한 프레임에 뛰지 않게) */
const shownLength = (m: Swimmer) => { const g = m.grow, v = g?.old ?? m, L = v.shown ?? v.length; return g ? L * (v.root.scale.x / Math.max(1e-6, v.scale)) : L; };
type Decoration = DecorModel & { key: string; glb: boolean; glbKey: string | null; /** 제작 모델을 못 받았다 */ glbFail?: boolean; pose: string; /** 한정 장식 빛깔(seasonfx) */ tint: AquaEventKey | null };

/** 안에서 보기 첫 장면(2026-11-11) — 폰(세로 화면)에서 돔에 들어서면 첫 장의 아래 3분의 2 가 수조 둘레의 키 큰 수초(높이 1.5배로 늘어 6 넘게 자란다) · 바위였고
 *  물고기는 위쪽 끝에 작게 걸렸다. 10 · 11단계는 높이 1.5배라 물고기 대부분이 눈높이보다 5~8 위(올려다보는 각 40~60°)에 있다.
 *  돔: 눈 바닥 +1.7 → +1.9(더 올리면 꼭대기 뼈대가 눈앞을 굵게 가린다) · 올려다보는 각 29° → 47° · 시야 72° → 58° — 화면 아래 끝이 수평선 위 18° 라 수초 끝만 걸리고 물고기가 가운데.
 *  터널: 올려다보는 각 33° → 49°(아래 절반이 터널 바닥 · 갈비뼈였다). 실측: 375×520 · DPR 3 헤드리스 크롬 캡처로 0 · 4 · 12초 비교 */
const DOME_EYE = 3.2, DOME_UP = .82, DOME_FOV = 58, TUNNEL_UP = .58;
/** 아래로 끌기 배율 — 기본 각을 올린 만큼 아래로 더 돌게 해서, 끝까지 내리면 예전 바닥(돔 10° · 터널 15° — 터널을 따라 앞을 보는 각)에 닿는다. 위로는 그대로 3.2 */
const DOME_DOWN = 6.4, TUNNEL_DOWN = 3.2;
const ERROR_GPU = "이 기기에서 3D 그래픽을 처리하지 못했어요. 하드웨어 가속 설정을 확인한 뒤 다시 시도해 주세요.";
const ERROR_LOST = "3D 그래픽 연결이 끊어졌어요. 다시 열어 주세요.";
/** 한 마리 · 장식 하나가 못 지어져도 수조 전체를 멈추지 않는다 — 개발 중엔 콘솔에 남긴다 */
const skip = (what: string, e: unknown) => { if (process.env.NODE_ENV !== "production") console.warn(`[aqua3d] ${what} 건너뜀`, e); };

/** Three/WebGL2 is loaded only for the open tank. Local textures, no image billboards or state writes.
 *  2026-11-05 — 짓다가 던지면(모르는 장식 key 등) 붙여 둔 캔버스 · 관찰자 · 리스너 · WebGL 연결을 전부 걷고 다시 던진다.
 *  예전엔 그대로 남아 '다시 시도'를 누를 때마다 캔버스가 하나씩 쌓였다. */
export function createTank(host: HTMLDivElement, initial: TankView, events: TankEvents): TankHandle {
  // 캔버스엔 멀티샘플 · 깊이 · 스텐실을 안 받는다(2026-11-11) — 장면은 후처리 그림(post.ts)에 그리고 캔버스엔 깊이를 안 쓰는 네모 하나만 옮긴다.
  //   antialias 를 켜 두면 쓰지도 않는 4배 색 · 깊이 버퍼를 잡았다(캔버스 562×780 에서 계산 약 15.8MB → 색 1.8MB)
  const renderer = new T.WebGLRenderer({ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  const dpr = window.devicePixelRatio || 1;
  // 해상도 바닥은 기기 배율을 따른다(DPR 2 이상은 CSS 픽셀 1:1) — framepace.ts
  const pacer = createPacer(Math.min(dpr, RENDER_RATIO_MAX), ratioFloor(dpr));
  const canvas = renderer.domElement;
  let disposed = false, lost = false, frame = 0, swapFrame = 0;
  /** 닫힐 때 진행 중인 사냥 장면이 있으면 끝났다고 알린다(장면 변수가 아래 try 안에 있어 거기서 채운다) */
  let closingNotice: (() => void) | null = null;
  let observer: ResizeObserver | null = null, intersection: IntersectionObserver | null = null;
  const unbind: (() => void)[] = [];
  const mealSurfaces=new Map<T.Object3D,ReturnType<typeof mealSurface>>();
  const armGrips=new Map<T.Object3D,ReturnType<typeof makeMealGrip>>();
  /** 싸우는 몸의 상처 · 이번 프레임에 싸움이 정한 몸짓 */
  const fightSurfaces=new Map<T.Object3D,ReturnType<typeof fightSurface>>(),boutNow=new Map<Swimmer,FightBody>();const woundAt=new T.Vector3(),woundDir=new T.Vector3();
  const on = (target: HTMLElement | Document | MediaQueryList, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, fn as EventListener, opts); unbind.push(() => target.removeEventListener(type, fn as EventListener));
  };
  const scene = new T.Scene(), kit = new ModelKit(), glb = new GlbLibrary();

  function dispose(){
    for(const surface of mealSurfaces.values())surface.dispose();mealSurfaces.clear();armGrips.clear();for(const surface of fightSurfaces.values())surface.dispose();fightSurfaces.clear();boutNow.clear();
    disposeFishFace(scene);
    if(disposed)return;
    // 장면 도중에 닫힌다(탭을 옮김 · 연결이 끊겨 새로 엶) — 끝났다고 알린다(화면이 카드 · 다시 보기를 기다리며 묶이지 않게). 짓다 던져 장면 변수가 아직 없으면 넘어간다
    closingNotice?.();
    disposed=true;active=false;cancelAnimationFrame(frame);cancelAnimationFrame(swapFrame);window.clearTimeout(foodTimer);glb.dispose();
    // 물 맑기는 모든 재질이 보는 값 하나 — 미리보기(decor-preview)가 탁한 채로 남지 않게 되돌린다
    WATER_LIGHT.aquaClarity.value=1;if(observer)observer.disconnect();intersection?.disconnect();
    for(const off of unbind.splice(0))off();
    closeWater?.();post?.dispose();envMap?.dispose();landShadow?.dispose();landShadow=null;habitat?.dispose();releaseWaterMaps();WATER_LIGHT.aquaTop.value=5.56;tunnel?.dispose();dome?.dispose();giants?.dispose();
    // 나눠 쓰는 GLB 형상 · 재질은 glb 가 센다(다른 수조 · 미리보기가 곧 다시 쓴다) — 여기선 지우지 않는다
    // ⚠ 단, 이 렌더러가 그것들에 단 dispose 리스너(three 내부 — 형상 · 재질 · 텍스처마다 렌더러의 닫힌 함수)는 renderer.dispose 가 안 뗀다.
    //   캐시가 들고 있는 형상이 닫은 렌더러를 끝까지 붙잡아(수조를 오갈 때마다 하나씩) WebGL 상태 · 프로그램이 통째로 남았다(2026-11-11).
    //   dispose 이벤트만 쏴서 리스너가 스스로 떨어지게 한다 — 이벤트일 뿐 캐시의 그림 · 형상은 그대로고, 다른 살아 있는 렌더러(미리보기)는 다음에 쓸 때 다시 올린다
    scene.traverse(collectBorrowed);for(const r of borrowed)r.dispose();borrowed.clear();morphs.dispose();tintReg.dispose();
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.LineSegments||o instanceof T.Points){if(o instanceof T.SkinnedMesh)o.skeleton.dispose();if(o instanceof T.InstancedMesh)o.dispose();if(o.userData.glbShared)return;geometries.add(o.geometry);for(const mat of(Array.isArray(o.material)?o.material:[o.material])){materials.add(mat);for(const value of Object.values(mat))if(value instanceof T.Texture)textures.add(value);}}});
    geometries.add(kit.sphere);geometries.add(kit.box);geometries.add(kit.cylinder);kit.materials.forEach(m=>materials.add(m));geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>{if(![...kit.referenceTextures.values()].includes(t))t.dispose();});kit.disposeReferences();renderer.dispose();if(!lost&&renderer.extensions.has("WEBGL_lose_context"))renderer.forceContextLoss();canvas.remove();
  }

  // ── 아래는 짓는 도중 던질 수 있다 — catch 가 dispose 로 걷는다
  let post:Post|null=null,envMap:T.Texture|null=null,normalsFixed=0,postLevel=0;
  /** 이 수조가 쓴 나눠 쓰는 GLB 형상 · 재질 · 텍스처 — 닫을 때 이 렌더러의 dispose 리스너를 떼려고 모은다(dispose 참고) */
  const borrowed=new Set<T.BufferGeometry|T.Material|T.Texture>();
  /** 색 변이 재질 — (원본 재질, 변이)마다 하나를 같은 모습 · 같은 변이 물고기끼리 나눠 쓴다. 떼어 낼 때(release) 지우지 않고 닫을 때 한 번에 */
  const morphs=morphMaterials();
  /** 계절 행사 한정 장식 빛깔 — 같은 방식(재질 복제를 장식끼리 나눠 쓴다 · 닫을 때 한 번에) */
  const tintReg=decorTints();
  const collectBorrowed=(o:T.Object3D)=>{const mesh=o as T.Mesh;if(!mesh.isMesh||!o.userData.glbShared)return;borrowed.add(mesh.geometry);
    for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){borrowed.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)borrowed.add(v);}};
  let tunnel:Tunnel|null=null,inTunnel=false,deep=1,deepTier=1,giants:Giants|null=null,dome:Dome|null=null,inDome=false,houseIn=false,domeYaw=0;
  let closeWater:(()=>void)|null=null;
  let start:{x:number;y:number;angle:number;pitch:number;pan:number;yaw:number;touch?:number}|null=null;
  // 홈 화면(hero)은 세로로 미는 손가락을 페이지에 내준다(2026-12-30) — 자유 시점의 none 이 홈에도 걸려, 첫 화면 절반인 수조 위에서 밀면 홈이 전혀 안 내려갔다(300px 밀어 0px).
  //   옆으로 끌어 돌려 보기 · 두 손가락 확대는 그대로 이 캔버스가 받는다. 위아래까지 도는 자유 시점은 수조를 열어서
  const touchRule=()=>inTunnel||photoOn||(state.freeCam&&!state.hero)?"none":state.hero?"pan-y":"";
  // 두 손가락 · 휠 당기기 배율 — 0.28 배까지 가까이 다가가고 1.85 배까지 넓게 물러난다
  const ZOOM_MIN=.28,ZOOM_MAX=1.85;let userZoom=1;
  /** 홈 화면 수조의 눈길 — 몸 목록과 보는 값은 한 번 만들어 다시 쓴다 */
  const gaze=newGaze();
  const hero=newHeroLook(),heroBodies:HeroBody[]=[],heroView:HeroView={x:0,y:0,camD:1,half:.5,aspect:1,reach:0,right:0,floor:0,top:0};
  let landShadow:LandShadow|null=null;
  const XRAY_LAYER=3,XRAY_SKIP=/^(moray|octopus|squid|giant_squid|kraken|jellyfish)$/;
  let shapeSent=0, overK=1, habitat:Habitat|null=null, habitatTier=0, habitatSink=0, wide=1, wideBase=1, tierX=1, tall=1, pan=0, panReach=0, panRight=0, panPerPx=.02, lastTouch=-99, schools=new Map<number,{leader:number;slot:number}>();
  /** 먹이를 한 장면으로 그린 뒤 거두는 타이머(움직임 줄이기) · 물 속 부유물(murk.ts — 수조 크기가 바뀌면 새로) */
  let foodTimer=0,motes:Motes|null=null;
  /** 계절 수조 행사(seasonfx.ts) — 물 위 그림 한 묶음 · 여름 거품 · 명절 장식 빛. 행사 · 수조 크기가 바뀌면 새로 */
  let seasonLayer:SeasonLayer|null=null,heat:BubbleStream|null=null,heatKey="",glow:DecorGlow|null=null,glowKey="";const ICE=new T.Color(0xdff3ff);
  /** 사진 모드(2026-11-13) — 켜져 있으면 시계가 서고(schedule) 끌기가 사진 카메라를 움직인다. 들어올 때의 카메라를 기억해 끝낼 때 그대로 돌려놓는다 */
  let photoOn=false,photoZoom=1,photoSaved:{angle:number;pitch:number;pan:number;yaw:number}|null=null;
  /** 물고기 시계(2026-11-18) — 계절 헤엄 빠르기(pace)만큼 흐른다. paceDev 는 개발 확인용 덮어쓰기(0 이면 날짜대로) */
  let fishT=0,pace=1,paceAt=-1,paceDev=0;const feedShift:FeedEvent={t:0,x:0};
  let state = initial, elapsed=0, previous=0, lastRaf=0, lastFlush=0, visible=true, active=false, angle=0, pitch=0, sized=false, compiled=false, announced=false, openedAt=0;
  try {
  renderer.setPixelRatio(pacer.ratio());
  renderer.localClippingEnabled=true;
  // 톤 매핑 — ACES 는 노랑을 주황으로 · 파랑을 청록으로 밀고 어두운 쪽을 눌러 2D 원화(물고기 그림)보다 탁했다.
  // Neutral(Khronos PBR Neutral)은 0.8 아래 색을 거의 그대로 두어 그림의 색과 가장 가깝다. 중간 밝기를 ACES ×1.1 과 맞추려고 노출 1.3
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.3;
  canvas.setAttribute("aria-label", "3D 수조. 좌우로 드래그하면 시점을 돌리고, 물고기를 누르면 선택합니다."); canvas.setAttribute("role", "img"); host.appendChild(canvas);
  const camera = new T.PerspectiveCamera(44, 0.8, 0.1, 110);
  // 장면 행렬은 draw 가 한 번만 계산한다 — 렌더러가 또 계산하면 프레임마다 두 번이었다. 수조 · 장식은 놓을 때만 다시 잰다
  scene.matrixAutoUpdate = false; scene.matrixWorldAutoUpdate = false;
  scene.background = new T.Color(0x07191e); scene.fog = new T.Fog(0x063949, 18, 34);
  // 물속 환경광 — 비늘 · 바위 · 금속 · 유리에 물빛이 비친다(post.ts). 그만큼 하늘빛 조명은 줄였다
  // 반정밀 그림을 못 그리는 기기는 null(환경광 없이 조명만)
  envMap = underwaterEnvironment(renderer); scene.environment = envMap; scene.environmentIntensity = .55;
  // 개발 진단 — 그리기 호출은 장면 + 후처리를 한 프레임으로 센다(자동 초기화면 마지막 render 인 후처리 네모 1 만 남았다)
  renderer.info.autoReset = false;
  const hemi = new T.HemisphereLight(0xb7e4ed, 0x656442, 1.35); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffe3ad, 2.3); sun.position.set(-4,9,6); scene.add(sun);
  const fill = new T.PointLight(0x5ec8df, 20, 24, 2); fill.position.set(3,2,-1); scene.add(fill);
  // 수조 조명(lib/aqualight) — 세 빛의 색을 갈고 세기 배율(lightK)을 applyWater 가 곱한다. 같은 key 면 다시 안 건드린다
  // 빛만 바꾸면 물빛 그림(배경 · 환경광)에 묻혀 거의 안 보였다 — 마지막 그리기에서 장면 색에 그 조명 빛깔(tint)을 곱한다
  let lightKey:string|null|undefined, lightK:readonly [number,number,number]=[1,1,1], lightTint:readonly [number,number,number]=[1,1,1];
  function applyLight(key:string|null){
    if(key===lightKey)return;lightKey=key;const L=aquaLightOf(key);
    hemi.color.setHex(L?.sky??AQUA_LIGHT_BASE.sky);hemi.groundColor.setHex(L?.ground??AQUA_LIGHT_BASE.ground);
    sun.color.setHex(L?.sun??AQUA_LIGHT_BASE.sun);fill.color.setHex(L?.fill??AQUA_LIGHT_BASE.fill);
    lightK=L?.k??[1,1,1];lightTint=L?.tint??[1,1,1];fill.intensity=20*lightK[2];
  }
  const swimmers = new Map<number,Swimmer>(), decorations = new Map<number,Decoration>();
  // 고른 물고기를 가리는 장식 흐리게(2026-11-17 [사용자: "포유류는 물 위에서 생활하는데 너무 잘 보이지가 않아 선택을해도 주변 조형물에 가려져"]) —
  //   카메라 → 고른 몸 사이 선분이 장식의 경계 구를 지나면 그 장식만 재질을 복제해 반투명(OCCLUDE_ALPHA)으로, 비키면 천천히 되돌린 뒤 원래 재질로
  /** 해변 보기에 들어설 때 한 번 — 올라와 있는 동물들 쪽에 선다(2026-12-31, 예전엔 늘 같은 자리라 동물이 화면 밖에 있기도 했다). 가장 가까이 모인 셋의 가운데. 물가가 화면에 남는 자리(home-0.7wide ~ home+0.6wide)에서 볼 수 있으면 거기 머문다. 그 뒤로는 사용자가 끄는 대로다 */
  /* 이 몸이 화면 한가운데 오는 pan — 해변 카메라는 비스듬히 봐서(BEACH_VIEW_YAW) 앞에 선 몸일수록 오른쪽으로 더 가야 가운데다 */
  let beachFz=0;const midPan=(m:Swimmer)=>shoreMid(m.root.position.x,m.root.position.z,beachFz,BEACH_VIEW_YAW);
  const beachMeet=(home:number)=>{const xs:number[]=[],y0=tallY(5.56,tall)+.1;for(const m of swimmers.values())if(m.root.visible&&m.root.position.y>y0)xs.push(midPan(m));
    if(!xs.length)return;xs.sort((a,b)=>a-b);const n=Math.min(3,xs.length);let at=0;for(let i=1;i+n<=xs.length;i++)if(xs[i+n-1]-xs[i]<xs[at+n-1]-xs[at])at=i;const mid=(xs[at]+xs[at+n-1])/2,stay=clamp(mid,home-.7*wide,home+.6*wide);pan=Math.abs(mid-stay)<3?stay:mid;};
  /* 해변 안내(2026-12-31) — 0.4초마다 세고 바뀔 때만 알린다. 세는 칸 셋은 돌려쓴다 */
  let news=emptyNews(),tally=emptyNews(),newsAt=-9;const newsP=new T.Vector3(),sideFam=["",""];
  /* 모래사장에 오르는 몸인가 — 물 위에 누워 쉬는 해달(float)은 뺀다. 뭍에 있나는 쉬는 몫(rest)과 높이를 함께 본다(뛰어오른 몸을 세지 않게) */
  const lander=(m:Swimmer)=>{const sw=(m as unknown as StepFish).swim;return sw&&sw.haul&&!sw.float?sw:null;};
  const ashore=(m:Swimmer)=>m.root.visible&&(lander(m)?.rest??0)>.3&&m.root.position.y>tallY(5.56,tall)+.1;
  const shoreTell=(on:boolean)=>{const n=tally;n.can=n.here=n.left.n=n.right.n=n.left.id=n.right.id=0;n.left.mix=n.right.mix=false;
    if(on){let nl=-1e9,nr=1e9;for(const[id,m]of swimmers){if(id<=0||!lander(m))continue;n.can++;if(!ashore(m))continue;newsP.copy(m.root.position).project(camera);
      if(Math.abs(newsP.x)<=SHORE_SEEN){n.here++;continue;}
      const R=newsP.x>0,o=R?n.right:n.left,k=R?1:0,x=midPan(m);if(o.n&&sideFam[k]!==m.family)o.mix=true;sideFam[k]=m.family;o.n++;if(R?x<nr:x>nl){o.id=id;if(R)nr=x;else nl=x;}}}
    if(sameNews(n,news))return;tally=news;news=n;events.shore?.({can:n.can,here:n.here,left:{...n.left},right:{...n.right}});};
  let aboveK=0,beachK=0,beachPan:number|null=null; // beachPan = 해변 보기로 들어오기 전의 pan(나갈 때 돌려준다)
  let devEye:[number[],number[]]|null=null;
  const fadeSeg=new T.Vector3(),fadeTo=new T.Vector3(),fadeC=new T.Vector3(),fadeBox=new T.Box3(),fadeSphere=new T.Sphere();
  // 장식의 경계 구 — 장식은 거의 안 움직이니 자리 · 크기가 그대로면 지난 값을 쓴다(2026-11-23 — 물고기를 따라가는 동안 매 프레임 장식마다 Box3.setFromObject 를 돌았다)
  //   묶음(batch)에 들어간 부품도 같은 상자를 쓴다. 결과는 fadeSphere 에
  function decorSphere(root:T.Object3D){
    root.updateWorldMatrix(true,false);
    const ud=root.userData as {fadeSph?:T.Sphere;fadeAt?:Float32Array},e=root.matrixWorld.elements;let at=ud.fadeAt,same=!!(ud.fadeSph&&at);
    if(same)for(let i=0;i<16;i++)if(at![i]!==Math.fround(e[i])){same=false;break;}
    if(!same){fadeBox.setFromObject(root);ud.fadeSph=fadeBox.getBoundingSphere(ud.fadeSph??new T.Sphere());at=ud.fadeAt??new Float32Array(16);for(let i=0;i<16;i++)at[i]=e[i];ud.fadeAt=at;}
    fadeSphere.copy(ud.fadeSph!);
  }
  function fadeOccluders(target:Swimmer|undefined,dt:number){
    if(target){fadeTo.copy(target.root.position);fadeSeg.copy(fadeTo).sub(camera.position);}
    const len2=fadeSeg.lengthSq();
    for(const d of decorations.values()){
      let want=1;
      if(target&&len2>1e-6){decorSphere(d.root);fadeC.copy(fadeSphere.center).sub(camera.position);const t=clamp(fadeC.dot(fadeSeg)/len2,0,1);if(t>.02&&t<.98){fadeC.copy(camera.position).addScaledVector(fadeSeg,t);if(fadeC.distanceTo(fadeSphere.center)<fadeSphere.radius*.85+target.length*.3)want=OCCLUDE_ALPHA;}}
      const now=(d.root.userData.fade as number|undefined)??1;if(want===1&&now>=.999)continue;
      const next=dt>0?now+(want-now)*Math.min(1,dt*4):want;d.root.userData.fade=next;
      d.root.traverse(o=>{if(!(o instanceof T.Mesh))return;const ud=o.userData;
        if(next>=.995){if(ud.fadeOrig){(o.material as T.Material|T.Material[])=ud.fadeOrig;const c=ud.fadeMat as T.Material[]|undefined;c?.forEach(m=>m.dispose());delete ud.fadeOrig;delete ud.fadeMat;batchesDirty=true;}return;}
        if(!ud.fadeOrig){batchesDirty=true;ud.fadeOrig=o.material;const list=(Array.isArray(o.material)?o.material:[o.material]).map(m=>{const c=m.clone();c.transparent=true;c.depthWrite=false;c.onBeforeCompile=m.onBeforeCompile;const pk=m.customProgramCacheKey.bind(m);c.customProgramCacheKey=pk;return c;});ud.fadeMat=list;o.material=Array.isArray(o.material)?list:list[0];}
        for(const m of ud.fadeMat as T.Material[])m.opacity=next;});
      if(next>=.995)delete d.root.userData.fade;
    }
  }
  // 제작 모델이 피부 그림을 대신한다 — 곧 갈아 끼울 물고기엔 그림을 받지 않는다(models.ts)
  kit.skinless = FISH_GLB;
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  // Batch repeated eyes, leaves, stems and masonry without losing their original joint hierarchy.
  // Original mesh nodes remain for accurate ray picking; only the batch is drawn.
  const batches: { mesh: T.InstancedMesh; originals: T.Mesh[]; dynamic: boolean; ready: boolean }[] = [];
  let batchesDirty = true;
  let xrayLastSec = -1;
  // 물고기 몸 · 흔들리는 장식 부품 밑이 아니면 안 움직인다 — 위치를 매 프레임 GPU 로 다시 올리지 않는다.
  // ⚠ 예전엔 장식 밑이면 전부 '움직인다'로 쳐서 장식 묶음이 매 프레임 다시 올라갔다
  const moves=(o:T.Object3D)=>{for(let p:T.Object3D|null=o;p;p=p.parent)if(p.userData.type==="fish"||p.userData.moving)return true;return false;};
  function rebuildBatches(){
    for(const b of batches){for(const m of b.originals)m.visible=true;b.mesh.removeFromParent();b.mesh.dispose();}batches.length=0;
    const groups=new Map<string,T.Mesh[]>();
    // 셰이더 재질은 묶지 않는다 — instanceMatrix 를 안 읽어서 묶으면 전부 원점에 겹쳐 그려진다(2026-11-10 빛줄기가 수조 가운데 흰 네모가 됐다)
    // 보이는 것만 묶는다 — 자라는 물고기의 숨긴 새 몸(addFish 의 prev)까지 묶으면 묶음이 그 눈 · 지느러미를 그대로 그렸다
    scene.traverseVisible(o=>{if(o instanceof T.Mesh&&!(o instanceof T.InstancedMesh)&&!(o instanceof T.SkinnedMesh)&&!Array.isArray(o.material)&&!(o.material instanceof T.ShaderMaterial)&&o!==halo){
      const key=o.geometry.uuid+o.material.uuid;const list=groups.get(key)??[];list.push(o);groups.set(key,list);
    }});
    for(const originals of groups.values())if(originals.length>=3){const mesh=new T.InstancedMesh(originals[0].geometry,originals[0].material,originals.length);mesh.frustumCulled=false;mesh.raycast=()=>{};
      for(const m of originals)m.visible=false;scene.add(mesh);batches.push({mesh,originals,dynamic:originals.some(moves),ready:false});}
  }
  let focusK=0,focusLen=1;const focusGoal=new T.Vector3(0,-.1,0),focusLook=new T.Vector3(0,-.1,0),lookAt=new T.Vector3();
  const ray = new T.Raycaster(), ndc = new T.Vector2(), floorPlane = new T.Plane(new T.Vector3(0,1,0),-WORLD.floor), hitPoint = new T.Vector3(), projected = new T.Vector3();
  const basis = new T.Matrix4(), direction = new T.Vector3(), targetQuat = new T.Quaternion(), up = new T.Vector3(0,1,0), side = new T.Vector3(), vertical = new T.Vector3();
  const halo = new T.Mesh(new T.TorusGeometry(.7,.018,8,48),new T.MeshBasicMaterial({color:0xf4e2a0,transparent:true,opacity:.75})); halo.visible=false;halo.raycast=()=>{};scene.add(halo);
  // 물고기 그림자 — 바닥 돌과 같은 부드러운 원을 물고기 밑 모래 위에 하나씩(인스턴스 한 묶음). 높이 뜰수록 넓고 옅다
  const shadowMaterial = new T.MeshBasicMaterial({ map: softShadowTexture(), color: 0x000000, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  // 인스턴스 색의 초록 값을 그림자 진하기로 쓴다(검정 그림자라 색은 안 쓴다). 1 을 넘는 몫(landShade)은 뭍에 닿은 몸 — 가운데만 진한 원이면 배 밑에 다 숨어서, 가장자리까지 고르게 번지게 한다
  shadowMaterial.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n#ifdef USE_COLOR\nfloat dryK=clamp(vColor.g-1.,0.,1.);diffuseColor.a=opacity*pow(diffuseColor.a/opacity,1.-.5*dryK)*(min(vColor.g,1.)+.75*dryK);\n#endif"); };
  const shadowGeometry = new T.PlaneGeometry(1, 1); shadowGeometry.rotateX(-Math.PI / 2);
  const makeShadows = (n: number) => { const m = new T.InstancedMesh(shadowGeometry, shadowMaterial, n); m.frustumCulled = false; m.raycast = () => {}; m.name = "fish-floor-shadows"; m.count = 0; scene.add(m); return m; };
  let fishShadows = makeShadows(4);
  const shadowTint = new T.Color(), shadowDummy = new T.Object3D(), shadeAt = (x: number, z: number) => habitat?.heightAt(x, z) ?? WORLD.floor;
  // 물고기끼리 비켜 가기 · 먹이 · 장식 피하기에 쓰는 이번 프레임 값 — 할당 없이 채운다(움직임 함수가 받을 자리)
  const motion = { shore: undefined as ((y: number) => number) | undefined, beach: undefined as Obstacle | undefined, feed: null as FeedEvent | null, obstacles: [] as Obstacle[], hall: null as Hall | null, positions: new Float32Array(3), lengths: new Float32Array(1), heading: new Float32Array(3), count: 0, rolls: new Float32Array(1),
    /** 겹침 밀기 보정값(x,y,z) · 바닥에 붙어 사는 정도 · 이번 프레임 길 — 물고기 수가 바뀔 때만 다시 잡는다 */
    offsets: new Float32Array(3), pinned: new Float32Array(1), courses: [] as Course[],
    /** 쫓고 달아나기 보정(hunt.ts) · 사냥꾼 표시 — 물고기 순서와 같다 */ flee: new Float32Array(3), preds: new Uint8Array(1),
    /** 겁(먹잇감 0~1) · 살금살금(사냥꾼 0~−1) — 꼬리 치는 박자에 */ fear: new Float32Array(1),
    /** 사냥 장면의 둘(hunt.ts 의 huntPass 가 건너뛴다) */ busy: new Uint8Array(1) };
  /** 사냥 장면(2026-11-11) — 소식의 ate 를 보고 다시 그린다. 먹힌 물고기는 저장에서 이미 빠졌으므로 잠깐 '유령'으로 되살린다(id 는 음수 = 소식 번호) */
  type Bout={note:FightNote;sim:Fight|null;/** 이긴 쪽 · 진 쪽 */ph:[number,number];jaws:(Jaw|null)[];/** 끝난 뒤 진 몸이 떠도는 자리 · 방향 */px:number;py:number;pz:number;hx:number;hy:number;hz:number;roll:number;curl:number;bulk:number;/** 이빨 없는 쪽이 이기면 먹지 않는다 — 쓰러진 몸이 가라앉기 시작한 때 */fell:number;eats:boolean;/** 보통 사냥의 쫓고 쫓기기(fight.ts 의 hunt) — 첫 덮침이 닿은 순간 시작한다 */hunt:boolean;/** 문 채로 끝났다 — 그 방향(u) 그대로 먹기로 이어지고, 어긋난 만큼(g)은 0.5초에 걸쳐 입으로 모은다 */hold:{u:[number,number,number];g:[number,number,number]}|null;ang:number;dist:number;splash:number};
  type Meal={n:number;kind:"real"|"replay"|"dev";predId:number;ghostId:number;t0:number;bx:number;by:number;bz:number;bitesDone:number;mx:number;my:number;mz:number;bursts:Burst[];tint:T.Color|null;jaw:Jaw|null;wrap:boolean;style:HuntStyle;lx:number;ly:number;lz:number;ly0:number;wait:number;sucked:boolean;camPick:ShotPick|null;pov:boolean;/** 거리가 멀어 더 걸리는 초 */wind:number;/** 떠날 때 보던 쪽 */hx:number;hy:number;hz:number;via:[number,number,number]|null;splashed:boolean;homed?:boolean;/** 싸움(fight.ts) — 먹기 전에 둘이 겨룬다 */bout:Bout|null;/** 보통 사냥이 첫 덮침 뒤 이어질 대목 — 장면을 열 때 재질을 미리 지어 두고, 닿는 순간 bout 이 된다 */tussle:Bout|null;/** 진 쪽의 수조 번호(소식의 ate.id) */loserId:number};
  let meal:Meal|null=null;
  /** 사냥 장면의 시계 — 먼 거리를 쫓는 동안(wind)은 아직 붙기 전이다 */
  const mealClock=()=>meal?Math.max(0,elapsed-meal.t0-meal.wind):0;
  // 먹고 나서 제 길로 돌아가는 사냥꾼(2026-12-28) — 장면이 끝난 뒤에도 거리만큼 이어진다(hunt.ts 의 homeSeconds)
  const homing=new Map<number,{from:[number,number,number];d:[number,number,number];via:[number,number,number]|null;t0:number;R:number}>();
  /** 제 길을 벗어나 사냥터를 오가는 몸의 지난 자리 · 보는 쪽 */
  const roam=new Map<number,{x:number;y:number;z:number;hx:number;hy:number;hz:number;seen:number}>();
  const legOut:[number,number,number]=[0,0,0];
  /** 사냥 카메라(hunt.ts 의 huntShot) — 카메라 각을 장면 쪽으로 옮긴 정도 · 그 각 */
  let mealK=0,mealAng=0,mealElev=0;const mealFwd=new T.Vector3(),mealBlockers:Blocker[]=[];
  /** 고른 물고기 따라가기의 가리지 않는 자리(2026-11-12) · 그때 사용자가 끈 각 — 끌면 다시 고른다 */
  let followPick:ShotPick|null=null,followBase=0;const huntScare={x:0,y:0,z:0,r:0};
  /** 시선을 가리는 것 — 물고기(skip 은 빼고, 장면의 둘도 빼고)는 구, 장식 · 바위는 기둥. 프레임마다 같은 객체를 다시 쓴다 */
  function fillBlockers(skip:Swimmer|undefined){let n=0;const put=(x:number,y:number,z:number,r:number,top?:number)=>{const b=mealBlockers[n]??(mealBlockers[n]={x:0,y:0,z:0,r:0});b.x=x;b.y=y;b.z=z;b.r=r;b.top=top;n++;};
    let j=0;for(const m of swimmers.values()){if(j<motion.count&&m!==skip&&!motion.busy[j])put(motion.positions[j*3],motion.positions[j*3+1],motion.positions[j*3+2],Math.max(.15,motion.lengths[j]*.5));j++;}
    for(const o of motion.obstacles)if(o.kind!=="hall")put(o.x,WORLD.floor-1,o.z*deep,o.r,WORLD.floor+o.h*tall);
    mealBlockers.length=n;}
  /** 이빨을 드러낸 채 사는 황아귀 — 실제로도 다문 입 밖으로 이빨이 선다. 입을 더 가르지 않는다(그 밖의 벌어진 모델은 2026-12-29 다물렸다 — design/aqua3d-review/mouths) */
  const OPEN_MOUTH=/goosefish/;
  /** 으르렁 · 특기 · 먹이로 연 입을 먼저 되돌린다(2026-12-28) — 그 위에 사냥 입을 또 걸면 셰이더에 입이 둘 들어가 지어지지 않고, 북극곰이 그림자만 남기고 사라졌다 */
  const inMeal=(id:number)=>!!meal&&(meal.t0>=0||!!meal.bout?.sim)&&(id===meal.predId||id===meal.ghostId);
  const dropFeedJaw=(m:Swimmer)=>{if(!m.feedJaw)return;m.feedJaw.restore();m.feedJaw=undefined;gimJaws.delete(m);batchesDirty=true;};
  /** 물고 벌리는 입 — 종 · 모습마다 다른 입술 선 · 이빨 · 잇몸 · 혀(mouths.ts). 가를 수 없는 몸이면 숨 쉬는 작은 입을 그대로 쓴다 */
  const jawFor=(m:Swimmer,wide=false):Jaw=>{const cut=addJaw(m.root,mouthOf(m.family,wide,m.glbKey??m.family));return cut.count?cut:faceJaw(m.root)??cut;};
  /** 두족류(문어 · 오징어 · 크라켄)는 턱이 없다 — 팔로 감싸 몸 밑으로 끌어안고 조인다(머리에 턱을 열면 팔이 찢어진 것처럼 보였다) */
  /** 물빛 붉게(피가 퍼진 정도 0~1, 천천히 가신다) · 화면 흔들림(뜯은 때) · 남은 뼈 */
  let bloodLevel=0,shakeAt=-9;const fogBase=new T.Color(0x063949),BLOOD_FOG=new T.Color(0x4a0710);
  /** 물 맑기(2026-11-12) — 물 0 과 100 이 거의 같아 보였다(안개 색만 (60−물)/100 × .55 로 조금 탁해졌다). 보여 주는 물 값(waterShown)이 목표(waterGoal)를 따라가서
   *  물을 갈면 2~3초에 걸쳐 맑아진다(예전엔 한 프레임에 바뀌었다). 더러워지는 쪽은 바로 — 물은 몇 시간에 걸쳐 조금씩 더러워진다. murkK = 탁함 0~1(물 60 아래에서만) */
  let seaKey="";const seaDeep=new T.Color(),seaShallow=new T.Color();
  let waterGoal=-1,waterShown=-1,waterHab=-1,murkK=0;const waterTheme=new T.Color(),waterTopC=new T.Color(),ALGAE=new T.Color(0x3d4c37);
  // No instant generic skeleton: the intact replay body loses motion, settles,
  // and fades. This also avoids giving jellyfish/cephalopods fish skeletons.
  let mealSeen=initial.mealSeen??0;
  /** 다시 보기(2026-11-12) [사용자: "잡아먹힌 물고기들은 리플레이 볼 수 있게 … 먹는 고기 시점에서"] — 다음에 여는 사냥 장면을 사냥꾼 시점으로 · 시점 카메라 자리 */
  /** 다시 보기 · 개발 장면이 열 장면(update 가 안 본 소식 대신 이것을 연다) · 장면이 끝나 안 본 소식을 다시 봐야 한다 · 장면이 끝나고 카메라가 물러나길 기다리는 임시 사냥꾼 */
  let openNext:{item:AquaNews;ghostId:number;kind:"replay"|"dev"}|null=null,recheck=false;const leaving:{id:number;t:number}[]=[];
  let povNext=false,replayN=0,povOn=false,povK=0,povR=0,povBack=0,povDist=4,povTurn=0;const povBox=new T.Box3(),povSize=new T.Vector3(),povTarget=new T.Vector3(),povCam=new T.Vector3(),povLook=new T.Vector3(),povSide=new T.Vector3(),povEye=new T.Vector3(),povFwd=new T.Vector3();
  const refreshPreds=()=>{const n=Math.max(1,swimmers.size);if(motion.preds.length<n)motion.preds=new Uint8Array(n);if(motion.flee.length<n*3)motion.flee=new Float32Array(n*3);if(motion.fear.length<n)motion.fear=new Float32Array(n);let j=0;for(const m of swimmers.values())motion.preds[j++]=isPredator(m.family)&&!m.visit?1:0;};
  /** 뜯을 때 터지는 것(2026-11-11 · 2026-11-12 다시 그림) — 피: 짙은 피가 상처에서 뭉게뭉게 번지며 물에 풀리고(안개를 받는다) 천천히 가라앉는다 ·
   *  살점: 살빛 조각이 튀어 나갔다가 빙글 가라앉는다 · 빨아들임(통째로 삼키기): 입 앞의 물 알갱이가 입속으로 빨려 든다.
   *  예전 피는 안개를 안 받고 가장자리가 딱딱한 분홍 점 44개라 물빛 위에 분홍 물방울 무늬로 떠 보였다.
   *  점 묶음 하나씩 · 재질은 종류마다 하나를 장면 동안 나눠 쓴다(장면을 열 때 지어 둬서 첫 뜯기에 셰이더를 짓느라 멈추지 않는다) */
  type BurstKind="blood"|"chunk"|"suck"|"ink"|"sand"|"glint"|"mist"|"grit";
  type Burst={/** 짙기(1 = 싸움의 피) */k?:number;p:T.Points;t0:number;x:number;y:number;z:number;kind:BurstKind};
  const lingeringBursts:Burst[]=[];
  const remains=lingeringBursts; // diagnostic count: residual water effects, not instant bones
  const contact=new T.Vector3(),oralForward=new T.Vector3(),contactShift=new T.Vector3();
  let preyPhase=0;
  const burstMats=new Map<BurstKind,T.ShaderMaterial>();const burstWarm:T.Points[]=[];
  /** 피 · 먹물 · 살점은 마지막 그리기 뒤에 덧그린다(post.setMurk) — 장면에 섞으면 먼 바다를 등진 자리에서 물빛에 덮여 사라졌다(2026-12-29) */
  const murkBursts=new T.Scene();murkBursts.matrixAutoUpdate=false;const isMurk=(k:BurstKind)=>k==="blood"||k==="ink"||k==="chunk";
  function burstMat(kind:BurstKind){let m=burstMats.get(kind);if(m)return m;const over=isMurk(kind);
    // 먹물(놀란 두족류) · 모래(놀란 바닥 물고기) — 2026-11-14, 피와 같은 번짐
    const c1=kind==="blood"?new T.Color(.07,0,.004):kind==="grit"?new T.Color(.2,.145,.085):kind==="chunk"?new T.Color(.36,.02,.035):kind==="ink"?new T.Color(.01,.008,.02):kind==="sand"?new T.Color(.55,.48,.36):kind==="glint"?new T.Color(1,.72,.28):new T.Color(.5,.66,.72);
    const c2=kind==="blood"?new T.Color(.21,.007,.012):kind==="grit"?new T.Color(.56,.45,.3):kind==="chunk"?new T.Color(.74,.22,.2):kind==="ink"?new T.Color(.06,.05,.1):kind==="sand"?new T.Color(.85,.78,.62):kind==="glint"?new T.Color(1,.97,.78):new T.Color(.86,.95,1);
    m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:!over,fog:!over,defines:over?{OVER:1}:{},blending:kind==="glint"?T.AdditiveBlending:T.NormalBlending,
      uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{scale:{value:1},c1:{value:c1},c2:{value:c2},hard:{value:kind==="chunk"||kind==="grit"?1:0},tDepth:{value:null},res:{value:new T.Vector2(1,1)},zRange:{value:new T.Vector2(.1,200)},water:{value:new T.Vector2(0,0)}}]),
      vertexShader:"#include <fog_pars_vertex>\nattribute float alpha;attribute float size;attribute float tone;uniform float scale;varying float vA;varying float vT;\n#ifdef OVER\nvarying vec3 vAt;varying float vR;\n#endif\nvoid main(){vA=alpha;vT=tone;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;gl_PointSize=size*scale/max(.1,-mvPosition.z);\n#ifdef OVER\nvAt=vec3(-mvPosition.z,length(mvPosition.xyz),(modelMatrix*vec4(position,1.)).y);vR=size;\n#endif\n#include <fog_vertex>\n}",
      // 피 · 빨아들임은 가우스로 부드럽게(겹칠수록 짙어진다), 살점은 가장자리가 또렷한 조각
      fragmentShader:"#include <common>\n#include <fog_pars_fragment>\nvarying float vA;varying float vT;uniform vec3 c1;uniform vec3 c2;uniform float hard;\n#ifdef OVER\nuniform sampler2D tDepth;uniform vec2 res;uniform vec2 zRange;uniform vec2 water;varying vec3 vAt;varying float vR;\n#endif\nvoid main(){vec2 d=(gl_PointCoord-.5)*2.;d.x*=1.15;float r=length(d);if(r>1.)discard;float edge=1.-smoothstep(.35,1.,r);float wisps=.76+.24*sin(d.x*12.+sin(d.y*9.+vT*8.));float f=hard>.5?edge:exp(-r*r*4.)*edge*wisps;float seen=1.;\n#ifdef OVER\n// soft against the scene depth, then dimmed by the water between eye and cloud\nfloat sd=texture2D(tDepth,gl_FragCoord.xy/res).x;float sz=zRange.x*zRange.y/(zRange.y-(zRange.y-zRange.x)*sd);float soft=max(.02,vR*.3);seen=smoothstep(-soft*.5,soft,sz-vAt.x);\nif(water.x>0.){float wp=vAt.y;if(cameraPosition.y>water.y)wp*=clamp((water.y-vAt.z)/max(.01,cameraPosition.y-vAt.z),0.,1.);float hx=wp/water.x;seen*=.12+.88*exp(-hx*hx*3.);}\n#endif\ngl_FragColor=vec4(mix(c1,c2,f*vT*.4),vA*f*seen);\n#include <fog_fragment>\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}"});
    burstMats.set(kind,m);return m;}
  /** 장면을 열 때 — 재질 셋을 지어 두고 보이지 않는 점 하나로 셰이더를 미리 짓게 한다 */
  function warmBursts(){if(burstWarm.length)return;const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(9),3));g.setAttribute("alpha",new T.BufferAttribute(new Float32Array(3),1));g.setAttribute("size",new T.BufferAttribute(new Float32Array(3),1));g.setAttribute("tone",new T.BufferAttribute(new Float32Array(3),1));
    for(const k of["blood","chunk","suck"] as BurstKind[]){const p=new T.Points(g,burstMat(k));p.frustumCulled=false;p.raycast=()=>{};(isMurk(k)?murkBursts:scene).add(p);burstWarm.push(p);}}
  function dropBurstMats(){for(const p of burstWarm){p.removeFromParent();p.geometry.dispose();}burstWarm.length=0;for(const m of burstMats.values())m.dispose();burstMats.clear();}
  /** dir(빨아들임만) — 입이 보는 쪽, len — 사냥꾼 몸길이 */
  function makeBurst(x:number,y:number,z:number,size:number,kind:BurstKind,tint:T.Color,t0:number,dir?:{x:number;y:number;z:number},len=1):Burst{
    const N=kind==="blood"||kind==="ink"?24:kind==="sand"?20:kind==="grit"?44:kind==="chunk"?6:kind==="glint"||kind==="mist"?12:18;
    const pos=new Float32Array(N*3),alpha=new Float32Array(N),sz=new Float32Array(N),tone=new Float32Array(N),seed=new Float32Array(N*5);
    for(let i=0;i<N;i++){const h1=((i*37)%11)/11,h2=((i*53)%9)/9,h3=((i*29)%7)/7,a=i*2.399+t0*7;
      if(kind==="suck"&&dir){
        // 입 앞 원뿔 — 몸길이의 0.3~1.3배 앞, 옆으로 거리의 35% 안
        const d=(.3+h1)*len,side=(h2-.5)*.7*d,up=(h3-.5)*.5*d,px=-dir.z,pz=dir.x;
        seed.set([dir.x*d+px*side,dir.y*d+up,dir.z*d+pz*side,(.09+h3*.09)*size,h2*.55],i*5);
      }else if(kind==="grit"){
        // 뭍에서 튀는 모래 — 낱알이 포물선으로 튀어 올랐다 떨어진다(물속 모래 구름은 마른 모래 위에선 색이 같아 안 보였다). dir 이 있으면 그쪽으로 흩뿌린다
        const v=(1.1+h1*1.9)*Math.sqrt(size),back=dir?1.5*Math.sqrt(size):0;seed.set([Math.cos(a)*v*.55+(dir?.x??0)*back,(1.5+h2*2.6)*Math.sqrt(size),Math.sin(a)*v*.55+(dir?.z??0)*back,(.035+h3*.075)*size,h3*.05],i*5);
      }else if(kind==="blood"){
        // 가운데가 짙은 구름 — 고른 고리로 흩뿌리면 구슬을 꿴 것처럼 보였다(2026-12-29)
        const u=((i*.618034+t0*.37)%1)*2-1,q=Math.sqrt(1-u*u),r=((i+.5)/N)**.7*.95;seed.set([Math.cos(a)*q*r*size,u*r*size*.75,Math.sin(a)*q*r*size,(.5-.22*r+h3*.3)*size,(i%8)*.03],i*5);
      }else{const r=.35+h1*.65,el=h2-.5,sp=1.6;
        const soft=kind==="ink"||kind==="sand"||kind==="mist";
        seed.set([Math.cos(a)*r*size*sp,el*.6*size*sp+(soft?.04:.25),Math.sin(a)*r*size*.6*sp,(soft?(.22+h3*.5):(.08+h3*.09))*size,soft?(i%10)*.02:0],i*5);}
      tone[i]=.55+h1*.45;pos.set([x,y,z],i*3);}
    // Subtle reference-colour variation, without pink opaque debris.
    if(kind==="chunk")tone.fill(Math.min(.65,.25+tint.r*.15));
    const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));g.setAttribute("alpha",new T.BufferAttribute(alpha,1));g.setAttribute("size",new T.BufferAttribute(sz,1));g.setAttribute("tone",new T.BufferAttribute(tone,1));
    const pts=new T.Points(g,burstMat(kind));pts.frustumCulled=false;pts.raycast=()=>{};pts.userData={seed,N};(isMurk(kind)?murkBursts:scene).add(pts);return{p:pts,t0,x,y,z,kind};
  }
  function animateBurst(bu:Burst,now:number){
    const g=bu.p.geometry,P=g.getAttribute("position") as T.BufferAttribute,A=g.getAttribute("alpha") as T.BufferAttribute,S=g.getAttribute("size") as T.BufferAttribute,seed=bu.p.userData.seed as Float32Array,N=bu.p.userData.N as number;
    (bu.p.material as T.ShaderMaterial).uniforms.scale.value=renderer.domElement.height*.9;
    const age=now-bu.t0;
    for(let i=0;i<N;i++){const vx=seed[i*5],vy=seed[i*5+1],vz=seed[i*5+2],s0=seed[i*5+3],dl=seed[i*5+4],t=Math.max(0,age-dl);
      // 피 — 처음엔 상처에 짙게 뭉쳤다가 바깥으로 느려지며 번지고, 물살에 조금씩 말리며 아주 천천히 가라앉는다(피는 물보다 조금 무겁다)
      if(bu.kind==="ink"){const spread=1-Math.exp(-t*1.6),curl=Math.sin(t*.9+i*1.7)*.03*t;P.setXYZ(i,bu.x+vx*spread+curl,bu.y+vy*spread+t*.02,bu.z+vz*spread-curl*.6);S.setX(i,s0*(.6+spread*2.4+t*.15));A.setX(i,t<=0?0:Math.min(.8,t*5)*Math.max(0,1-t/4.5));}
      // 반짝임 — 몸 둘레에서 깜빡이며 떠오른다 · 물안개 — 느리게 부풀어 옅어진다
      else if(bu.kind==="glint"){const e=1-Math.exp(-t*1.5),tw=.55+.45*Math.sin(t*11+i*2.3);P.setXYZ(i,bu.x+vx*(.35+e*.5),bu.y+vy*(.4+e*.4)+t*.16,bu.z+vz*(.35+e*.5));S.setX(i,s0*(.35+.35*tw));A.setX(i,t<=0?0:Math.min(1,t*6)*Math.max(0,1-t/2.2)*tw);}
      else if(bu.kind==="mist"){const e=1-Math.exp(-t*1.1);P.setXYZ(i,bu.x+vx*(.3+e*.8),bu.y+vy*(.3+e*.6)+t*.05,bu.z+vz*(.3+e*.8));S.setX(i,s0*(.6+e*1.6));A.setX(i,t<=0?0:Math.min(.2,t*.5)*Math.max(0,1-t/3.6));}
      else if(bu.kind==="sand"){const spread=1-Math.exp(-t*2.2);P.setXYZ(i,bu.x+vx*spread,bu.y+Math.max(0,vy)*spread*1.4-t*t*.05,bu.z+vz*spread);S.setX(i,s0*(.5+spread*1.6));A.setX(i,t<=0?0:Math.min(.4,t*4)*Math.max(0,1-t/2.4));}
      else if(bu.kind==="blood"){const spread=1-Math.exp(-t*.8),curl=Math.sin(t*.8+i*1.7)*.025*t;P.setXYZ(i,bu.x+vx*spread+curl+t*.025,bu.y+vy*spread-t*.025,bu.z+vz*spread-curl*.6);S.setX(i,s0*(.5+spread*1.7+t*.12));A.setX(i,t<=0?0:Math.min(.3,t*2.4)*(bu.k??1)*Math.max(0,1-t/5));}
      else if(bu.kind==="grit"){const up=vy*t-4.9*t*t;P.setXYZ(i,bu.x+vx*t,bu.y+Math.max(0,up),bu.z+vz*t);S.setX(i,s0);A.setX(i,t<=0?0:up>0?.95:Math.max(0,.95-(t-vy/4.9)*3));}
      // 살점 — 튀어 나갔다가 물속에서 느려지고 천천히 가라앉는다
      else if(bu.kind==="chunk"){const spread=1-Math.exp(-t*3);P.setXYZ(i,bu.x+vx*spread,bu.y+vy*spread-t*t*.08-t*.15,bu.z+vz*spread);S.setX(i,s0);A.setX(i,t<=0?0:Math.max(0,1-t/4.2));}
      // 빨아들임 — 입 앞에서 점점 빨라지며 입속으로(0.45초), 들어가면 사라진다
      else{const k=Math.min(1,t/.45),e=k*k*k;P.setXYZ(i,bu.x+vx*(1-e),bu.y+vy*(1-e),bu.z+vz*(1-e));S.setX(i,s0*(1-.6*e)*.4);A.setX(i,t<=0||k>=1?0:Math.min(1,k*6)*.22);}}
    P.needsUpdate=true;A.needsUpdate=true;S.needsUpdate=true;
  }
  function dropBurst(bu:Burst){bu.p.removeFromParent();bu.p.geometry.dispose();}
  /** 흐르는 피(2026-12-29) — 싸우는 몸의 상처마다 가는 피 줄기가 새어 나와 헤엄친 길을 따라 남는다. 물에 풀려 천천히 옅어진다. 몸 하나에 점 묶음 하나(고리로 돌려 쓴다) */
  type Bleed={p:T.Points;i:number;acc:number;born:Float32Array;size:Float32Array};
  const BLEED_N=120,BLEED_LIFE=3.6,bleeds=new Map<T.Object3D,Bleed>(),bleedAt=new T.Vector3();
  function bleed(root:T.Object3D,rate:number,size:number,dt:number){
    const f=fightSurfaces.get(root);let b=bleeds.get(root);
    if(!b){if(!f?.count||rate<=0)return;const g=new T.BufferGeometry();for(const[k,n]of[["position",3],["alpha",1],["size",1],["tone",1]] as const)g.setAttribute(k,new T.BufferAttribute(new Float32Array(BLEED_N*n),n));
      const p=new T.Points(g,burstMat("blood"));p.frustumCulled=false;p.raycast=()=>{};murkBursts.add(p);b={p,i:0,acc:0,born:new Float32Array(BLEED_N).fill(-99),size:new Float32Array(BLEED_N)};bleeds.set(root,b);}
    const g=b.p.geometry,P=g.getAttribute("position") as T.BufferAttribute,A=g.getAttribute("alpha") as T.BufferAttribute,S=g.getAttribute("size") as T.BufferAttribute,V=g.getAttribute("tone") as T.BufferAttribute;
    if(f?.count&&rate>0){b.acc=Math.min(4,b.acc+rate*dt);while(b.acc>=1){b.acc--;const i=b.i=(b.i+1)%BLEED_N,w=i*7.13;f.at(i,bleedAt);P.setXYZ(i,bleedAt.x+Math.sin(w)*size*.25,bleedAt.y+Math.cos(w*1.7)*size*.25,bleedAt.z+Math.sin(w*2.3)*size*.25);b.born[i]=elapsed;b.size[i]=size*(.7+.6*Math.abs(Math.sin(w*3.1)));V.setX(i,.6+.4*Math.abs(Math.sin(w)));}}
    let live=false;for(let i=0;i<BLEED_N;i++){const t=(elapsed-b.born[i])/BLEED_LIFE;if(t<0||t>=1){A.setX(i,0);continue;}live=true;const e=1-Math.exp(-t*3);S.setX(i,b.size[i]*(.8+e*2.6));A.setX(i,Math.min(1,t*14)*.34*(1-t)**1.3);P.setXYZ(i,P.getX(i)+Math.sin(i*2.1)*size*.12*dt,P.getY(i)-size*.05*dt+Math.cos(i*3.3)*size*.1*dt,P.getZ(i)+Math.cos(i*1.3)*size*.12*dt);}
    P.needsUpdate=true;A.needsUpdate=true;S.needsUpdate=true;V.needsUpdate=true;
    if(!live&&(rate<=0||!f)){b.p.removeFromParent();g.dispose();bleeds.delete(root);}
  }
  /** 장면이 끝난 뒤 남은 핏줄기를 마저 옅게 한다 */
  function fadeBleeds(dt:number){for(const root of [...bleeds.keys()])if(!fightSurfaces.has(root))bleed(root,0,.2,dt);}
  /** 먹이의 빛깔 — 살점에 쓴다(그림의 평균 색이 없으면 주황빛) */
  function fleshTint(m:Swimmer){let c:T.Color|null=null;m.root.traverse(o=>{const mat=(o as T.Mesh).material as T.MeshStandardMaterial|undefined;if(!c&&mat&&(mat as T.MeshStandardMaterial).color)c=(mat as T.MeshStandardMaterial).color.clone();});return c??new T.Color(.95,.55,.35);}
  const bankQ = new T.Quaternion(), standQ = new T.Quaternion(), SIDE_AXIS = new T.Vector3(0, 0, 1), FORWARD = new T.Vector3(1, 0, 0), viewH = { x: 0, z: -1 }, viewTmp = new T.Vector3();
  const heightAt = (x: number, z: number) => habitat?.heightAt(x, z) ?? WORLD.floor;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  // 모래 먼지 — 바닥 물고기가 내려앉으면(course.puff) 점 60 알을 돌려 쓴다. 움직임 줄이기면 안 그린다
  const puffs=makeSandPuffs(heightAt);scene.add(puffs.points);
  // 만지면 놀란다(startle.ts, 2026-11-14) — 물고기마다 놀란 때 · 종류 · 꺾는 쪽 · 달아나는 방향. 이번 프레임 모습은 startleNow(그리는 고리가 C 자 · 부풀기를 쓴다)
  const startles=new Map<number,{t0:number;kind:StartleKind;side:number;dir:{x:number;y:number;z:number}}>(),startleNow=new Map<Swimmer,StartlePose>();
  const anticNow=new Map<Swimmer,AnticPose>(),anticK=new WeakMap<Swimmer,number>(),rollLatch=new WeakMap<Swimmer,number>(),anticPoses:AnticPose[]=[],ANTIC:Antic={kind:"glide",u:0,dur:1,side:1,gain:1};
  // 종마다 하나씩 가진 특기(gimmicks.ts, 2026-12-28) — 저절로도 하고 누르면 바로 한다. gimForced 는 눌러서 시작한 때(물고기 시계)들 — 길 시간(pathLag)이 다 돌아올 때까지 든다
  type GimState={p:GimmickPose;k:number;climb:number;pitch:number;yaw:number;roll:number;t:number;kind:GimmickNow["kind"]|"sleep"};
  const gimNow=new Map<Swimmer,GimState>(),gimPool:GimState[]=[],GIM:GimmickNow={kind:"sway",t0:0,dur:1},gimForced=new Map<number,number[]>(),gimK=new WeakMap<Swimmer,number>(),gimLate=new WeakSet<Swimmer>(),gimOff=new WeakMap<Swimmer,{x:number;y:number;z:number;vx:number;vy:number;vz:number}>(),gimSand=new WeakMap<Swimmer,number>(),gimBub=new WeakMap<Swimmer,number>(),gimSpit=new WeakMap<Swimmer,boolean>(),gimSpout=new WeakMap<Swimmer,boolean>(),gimJaws=new Set<Swimmer>(),trickDone=new Map<number,number>();
  /** 앞선 몸짓에서 넘어올 때 — 몸짓이 옮겨 둔 자리를 0.5초에 걸쳐 놓는다 */
  const anticOff=new WeakMap<Swimmer,{x:number;y:number;z:number}>(),gimCross=new WeakMap<Swimmer,{t:number;x:number;y:number;z:number}>();
  const wrapPi=(a:number)=>{const t=((a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return t;},UP_AXIS=new T.Vector3(0,1,0);
  /** 입을 벌릴 수 있는 몸(물고기 · 상어) — 껍데기 · 팔 · 거북 · 가오리는 앞머리가 입이 아니다 */
  // 턱뼈(faces)가 없는 몸은 셰이더 턱으로 여는데, 입을 크게 여는 기믹만 — 바닥을 헤집거나 머리를 휘두를 땐 다문 채가 낫다
  const GAPES=new Set<string>(["gape","gulp","strike","rear","spit","menace","bubblenet","lunge","trapfeed","mudroll","bubblering"]),WIDE_GAPES=new Set<string>(["gape","bubblenet","lunge","trapfeed"]);
  const JAWLESS=/crab|lobster|octopus|squid|kraken|clam|nautilus|turtle|iguana|seahorse|seadragon|salp|clione|ray$|manta|sole|flounder|imugi|goosefish/;
  /** 종마다 다른 잠(sleep.ts) — wakes 는 눌러서 깨운 때(물고기 시계) */
  const wakes=new Map<number,number>(),SLP:SleepNow={t0:0,fade:1},SLN={kind:"sleep" as const,t0:0,dur:SLEEP_S};
  const wake=(id:number,m:Swimmer)=>{const w=wakeUp(id,m.family,fishT,wakes.get(id));if(w!==undefined)wakes.set(id,w);};
  /** 뭍 · 바위에서 자다 눌려 깬 때(물고기 시계) — 41초 동안 깨어 있다가 다시 졸 수 있다. 잠은 길(haulBlend · bearCourse)이 프레임마다 새로 적으므로 여기선 곱하기만 한다 */
  const roused=new Map<number,number>();
  function stayAwake(id:number,m:Swimmer){const t0=roused.get(id);if(t0===undefined)return;const t=fishT-t0;if(t<0||t>46){roused.delete(id);return;}const q=Math.max(0,1-t*1.6,(t-41)/5),g=m.course.gait;m.course.sleep=(m.course.sleep??0)*q;if(g)g.sleep=(g.sleep??0)*q;}
  /** 눌러서 특기 시작 — 이미 하는 중이거나 할 수 없는 자리면 false(예전 놀람으로) */
  function forceGimmick(id:number,m:Swimmer):boolean{
    const row=gimmickOf(m.family);if(!row||m.visit||id<0)return false;
    if(gimNow.has(m))return true;
    const sw=(m as unknown as StepFish).swim,ap=anticNow.get(m);
    if(sw?.host||(ap&&ap.roll)||gimmickFree(m.course,sw?.haul&&!sw.float?sw.rest:0)<.8)return false;
    const list=gimForced.get(id)??[];list.push(fishT+.001);gimForced.set(id,list);wake(id,m);
    const o=ap&&anticOff.get(m);if(o)gimCross.set(m,{t:elapsed,x:o.x,y:o.y,z:o.z});
    if(!active)draw(0);return true;
  }
  // 범고래 뛰어오르기(breach.ts · splash.ts, 2026-11-15) — 누르면 잠수 → 솟구쳐 수면을 박차고 나가 → 포물선 → 다시 들어와 원래 길로. 나갈 때 · 들어올 때 물보라 · 물결 고리 · 거품
  const splash=makeSplash();scene.add(splash.points);scene.add(splash.rings);
  // 2026-11-15 — 범고래만이 아니라 포유류마다 재주 하나(breach.ts 의 planTrick): 물개류 세 번 뛰기 · 물범 머리 내밀기 · 해달 누워 조개 깨기 · 수달 빙글 돌기
  const breaches=new Map<number,{plan:TrickPlan;t0:number;fired:number;trailAt:number;holdPhase:number;last?:number[]}>();
  const waterTop=()=>tallY(5.56,tall);
  /** 카메라 눈길이 볼 몸 목록 — 그려지는 자리 그대로(물가에 올라간 몸 · 손님 · 재주 부리는 몸은 뺀다) */
  const putBodies=(dt:number)=>{let n=0;for(const[id,m]of swimmers){if(id<0||m.visit||m.bare||!m.root.visible||breaches.has(id)||(m.course.land??0)>.2)continue;const q=m.root.position;heroPut(heroBodies,n++,id,q.x,q.y,q.z,shownLength(m),dt);}return n;};
  // 고래상어 — 34초마다 7초 동안 입을 크게 벌리고 헤엄치며 플랑크톤을 걸러 먹는다(2026-11-19 [사용자: "고래상어는 입 벌리고 플랑크톤을 먹는 애니메이션 기믹"]).
  //   입은 사냥 장면과 같은 턱(addJaw — 이빨 없음, 넓게), 입 앞 원뿔에서 작은 알갱이가 입속으로 빨려 든다("suck" 알갱이를 0.7초마다). 사냥 장면 중 · 움직임 줄이기면 안 한다
  const PLANKTON_CYCLE=34,PLANKTON_OPEN=7,plankFwd=new T.Vector3(),plankTint=new T.Color(0xd8efe6);
  const plankOpen=(m:Swimmer)=>{const ph=((elapsed+m.phase*5.3)%PLANKTON_CYCLE+PLANKTON_CYCLE)%PLANKTON_CYCLE;return ph<PLANKTON_OPEN?Math.pow(Math.sin(Math.PI*ph/PLANKTON_OPEN),.6):0;};
  function feedWhaleSharks(){
    for(const[id,m]of swimmers){
      if(m.family!=="whale_shark")continue;
      const busy=!!meal&&(meal.predId===id||meal.ghostId===id),open=busy||reduced.matches||id<0?0:plankOpen(m);
      if(open<=.02){if(m.feedJaw){m.feedJaw.restore();m.feedJaw=undefined;}continue;}
      if(!m.feedJaw){m.feedJaw=jawFor(m,true);m.feedNext=elapsed;}
      m.feedJaw.set(open);
      if(open>.35&&elapsed>=(m.feedNext??0)){m.feedNext=elapsed+.7;const L=shownLength(m),p=m.root.position;plankFwd.set(1,0,0).applyQuaternion(m.root.quaternion);
        warmBursts();lingeringBursts.push(makeBurst(p.x+plankFwd.x*L*.48,p.y+plankFwd.y*L*.48-L*.03,p.z+plankFwd.z*L*.48,Math.max(.5,L*.3),"suck",plankTint,elapsed,{x:plankFwd.x,y:plankFwd.y,z:plankFwd.z},L*.55));}
    }
  }
  /** 특기의 곁 효과 — 입 벌리기 · 모래 · 거품 · 물총 · 반짝임 · 물안개. 움직임 줄이기면 특기 자체를 안 한다 */
  const gimFwd=new T.Vector3(),gimTint=new T.Color(0xffffff),gimRing=new WeakMap<Swimmer,boolean>();
  /** 거품 고리 · 입에 문 물건 — 처음 쓸 때 만든다 */
  let rings:ReturnType<typeof makeRings>|null=null,props:Props|null=null;
  const held=new Map<Swimmer,{o:T.Object3D;kind:string;grip:Grip|null}>(),mouth=new T.Vector3();
  /** 주둥이 끝 — 살갗의 한 점에 붙여 두어 고개를 흔들어도 물건이 떨어지지 않는다 */
  const mouthGrips=new WeakMap<Swimmer,Grip|null>();
  /** 물건 가운데가 주둥이 끝에서 얼마나 안쪽인가(몸길이 배) — 해면은 주둥이에 씌우고, 조약돌은 부리 끝에 집는다 */
  const BITE:Record<string,number>={sponge:.035,kelp:.085,star:.012,pebble:.004,cucumber:.022,branch:.03},biteAt=new T.Vector3();
  /** 입 자리 — in = 주둥이 끝에서 안쪽으로(몸길이 배). 고개를 들거나 숙여도 머리 뼈 → 주둥이 끝 방향을 따른다 */
  function mouthAt(m:Swimmer,out:T.Vector3,inset=0){
    m.root.updateWorldMatrix(true,true);const L=shownLength(m);let g=mouthGrips.get(m);
    if(g===undefined||(g&&!gripAlive(g,m.root))){g=findTip(m.root)??findSkin(m.root,.47,0,L);mouthGrips.set(m,g);}
    gimFwd.set(1,0,0).applyQuaternion(m.root.quaternion);
    if(!g){out.copy(m.root.position).addScaledVector(gimFwd,L*(.48-inset));return;}
    skinAt(g,out);const si=g.mesh.geometry.attributes.skinIndex,sw=g.mesh.geometry.attributes.skinWeight,bones=(g.mesh as T.SkinnedMesh).skeleton?.bones;
    if(si&&sw&&bones){let b=0;for(let k=1;k<4;k++)if(sw.getComponent(g.index,k)>sw.getComponent(g.index,b))b=k;const bone=bones[si.getComponent(g.index,b)];if(bone){biteAt.setFromMatrixPosition(bone.matrixWorld).sub(out);if(biteAt.lengthSq()>1e-8)gimFwd.copy(biteAt).normalize().negate();}}
    out.addScaledVector(gimFwd,-L*inset);
  }
  function holdProps(){
    for(const[m,h]of held){const g=gimNow.get(m);if(!g||g.p.prop*g.k<=.02||gimmickOf(m.family)?.prop!==h.kind){h.o.removeFromParent();held.delete(m);}}
    for(const[m,g]of gimNow){const row=gimmickOf(m.family);if(!row?.prop||row.prop==="clam"||g.kind==="lodge"||g.p.prop*g.k<=.02)continue;
      let h=held.get(m);if(!h){props??=makeProps();h={o:props.mesh(row.prop),kind:row.prop,grip:null};scene.add(h.o);held.set(m,h);}
      mouthAt(m,mouth,BITE[row.prop]??0);h.o.position.copy(mouth);h.o.quaternion.copy(m.root.quaternion);h.o.scale.setScalar(shownLength(m)*g.p.prop*g.k);}
  }
  // 해달의 조개(clam3d.ts, 2026-12-29) — 돌은 가슴 위에, 조개는 두 앞발 사이에. 뼈 자리를 읽어 놓으므로 몸이 물결에 흔들려도 손에서 떨어지지 않는다
  const clams=new Map<Swimmer,{v:Clam;l:T.Object3D;r:T.Object3D;c:T.Object3D;p:ReturnType<typeof clamProps>;hits:number;x:number;y:number;z:number}>();
  const clamA=new T.Vector3(),clamB=new T.Vector3(),clamC=new T.Vector3(),clamUp=new T.Vector3(),clamFwd=new T.Vector3(),clamSide=new T.Vector3(),clamM=new T.Matrix4(),clamQ=new T.Quaternion();
  function holdClams(){
    for(const[m,h]of clams){const g=gimNow.get(m);if(!g||g.kind!=="crack"||g.k<=.02){h.v.root.removeFromParent();h.v.dispose();clams.delete(m);}}
    for(const[m,g]of gimNow){if(g.kind!=="crack"||g.k<=.02||g.t<CLAM.take-.2||g.t>CLAM.roll+1)continue;
      let h=clams.get(m);if(!h){const l=m.root.getObjectByName("paw_L"),r=m.root.getObjectByName("paw_R"),c=m.root.getObjectByName("spine_1");if(!l||!r||!c)continue;
        h={v:makeClam(),l,r,c,p:{stone:0,shell:0,open:0,meat:1,fall:0,knocks:0},hits:0,x:0,y:0,z:0};scene.add(h.v.root);clams.set(m,h);}
      const L=shownLength(m),p=clamProps(g.t,h.p);m.root.updateWorldMatrix(true,true);
      clamFwd.set(1,0,0).applyQuaternion(m.root.quaternion);clamUp.set(0,-1,0).applyQuaternion(m.root.quaternion);clamSide.crossVectors(clamFwd,clamUp).normalize();
      // 돌 — 가슴 뼈에서 하늘 쪽으로 살갗까지, 배 쪽으로 조금
      h.c.getWorldPosition(clamC).addScaledVector(clamUp,L*.088).addScaledVector(clamFwd,-L*.045);
      h.v.stone.position.copy(clamC);clamM.makeBasis(clamFwd,clamUp,clamSide);h.v.stone.quaternion.setFromRotationMatrix(clamM);h.v.stone.scale.setScalar(Math.max(.001,L*p.stone*g.k));
      // 조개 — 두 앞발 가운데. 버리고 나면 놓은 자리에서 가라앉는다(껍데기 두 짝은 clam3d 가 벌린다)
      h.l.getWorldPosition(clamA);h.r.getWorldPosition(clamB);clamA.add(clamB).multiplyScalar(.5);
      if(p.fall<=0){h.x=clamA.x+clamFwd.x*L*.035;h.y=clamA.y+clamFwd.y*L*.035;h.z=clamA.z+clamFwd.z*L*.035;}
      h.v.shell.position.set(h.x,h.y,h.z).addScaledVector(clamFwd,-L*.045*p.fall);h.v.shell.quaternion.setFromRotationMatrix(clamM.makeBasis(clamFwd,clamUp,clamSide));
      h.v.shell.quaternion.multiply(clamQ.setFromAxisAngle(SIDE_AXIS,-.3-.35*(m.course.paws?.eat??0)));h.v.shell.scale.setScalar(Math.max(.001,L*p.shell*g.k));h.v.set(p);
      // 내리칠 때마다 껍데기 부스러기가 튄다
      if(p.knocks>h.hits&&g.k>.5){h.hits=p.knocks;warmBursts();lingeringBursts.push(makeBurst(h.x,h.y,h.z,clamp(L*.13,.2,.7),"grit",gimTint,elapsed));}
    }
  }
  unbind.push(()=>{for(const h of clams.values()){h.v.root.removeFromParent();h.v.dispose();}clams.clear();});
  // 수달의 나뭇가지 집(lodge.ts · lodge3d.ts, 2026-12-28) — 집은 수달이 자란 시간만큼 크고, 걸음(가지 물어 오기)은 특기 'lodge' 의 시간표를 따른다
  const lodge:{v:Lodge|null;site:LodgeSite|null;next:number;key:string;sticks:number;laid:{seed:number;t:number}[]}={v:null,site:null,next:0,key:"",sticks:0,laid:[]};
  unbind.push(()=>{props?.dispose();rings?.dispose();lodge.v?.dispose();});
  /** 바로 나설 수 없는 자리에서 눌린 수달 — 물에 들어가면 그때 가지를 찾으러 나선다(눌린 때, 90초까지) */
  const tripWant=new Map<number,number>();
  /** 집짓기는 뭍에 오르내리는 바퀴에 맞춰 나선다(habits.ts 의 haulPlanOf) — 가지를 찾다 말고 뭍으로 산책 가지 않게 */
  const planOf=new WeakMap<object,GimmickPlan>();
  const tripPlan=(id:number,m:Swimmer):GimmickPlan|undefined=>{if(gimmickOf(m.family)?.kind!=="lodge")return;const sw=(m as unknown as StepFish).swim;if(!sw?.haul)return;let p=planOf.get(sw);if(!p){p=haulPlanOf(sw.tempo,id);planOf.set(sw,p);}return p;};
  const trips=new Map<Swimmer,{id:number;seed:number;s:number;k:number;p:TripPose}>(),carrying=new Set<number>(),LS={at:new T.Vector3(),q:new T.Quaternion()},carryQ=new T.Quaternion(),carryE=new T.Euler();
  /** 이번 걸음의 번호 — 시작한 때(물고기 시계)와 수달 번호로 정해져 두 폰이 같은 가지를 본다 */
  const tripSeed=(id:number,t0:number)=>Math.abs((id*131+Math.round(t0))%9973);
  function lodgeSync(){
    if(elapsed<lodge.next&&lodge.next-elapsed<3)return;lodge.next=elapsed+1.5;
    let L=0,hours=0;for(const[id,m]of swimmers)if(id>=0&&!m.visit&&m.family==="otter")L=Math.max(L,shownLength(m));
    if(!L||!habitat){if(lodge.v){lodge.v.dispose();lodge.v=null;lodge.site=null;lodge.key="";carrying.clear();batchesDirty=true;}return;}
    for(const f of state.aquarium.fish)if(f.family==="otter")hours+=Math.max(0,f.totalH||0);
    const r=clamp(L*.95,.55,1.7),key=`${wide},${deep},${tall},${habitatTier},${r.toFixed(2)},${motion.obstacles.length}`;
    if(key!==lodge.key){lodge.key=key;lodge.site=lodgeSite({wide,deep,surface:waterTop(),beach:!!habitat.shoreX,ground:heightAt,taken:motion.obstacles.filter(o=>o.kind!=="hall"&&WORLD.floor+o.h*tall>waterTop()-r).map(o=>({x:o.x,z:o.z*deep,r:o.r}))},r);}
    if(!lodge.v){lodge.v=makeLodge();scene.add(lodge.v.root);batchesDirty=true;}
    lodge.sticks=lodgeSticks(hours);lodge.v.set(lodge.site!,lodge.sticks);
  }
  function lodgeTick(){
    for(const[id,t]of tripWant){const m=swimmers.get(id);if(!m||elapsed-t>90||elapsed<t){tripWant.delete(id);continue;}const sw=(m as unknown as StepFish).swim;if(!(sw?.haul&&sw.rest>.001)&&!breaches.has(id)&&forceGimmick(id,m))tripWant.delete(id);}
    for(const m of trips.keys())if(!gimNow.has(m))trips.delete(m);
    if(!lodge.v||!lodge.site){trips.clear();return;}
    // 갓 얹은 가지 — 최근 걸음들(저절로 한 것 + 눌러서 시킨 것) 가운데 새것 몇 개
    const laid:{seed:number;t:number}[]=lodge.laid.filter(o=>fishT-o.t<600);
    for(const[id,m]of swimmers)if(id>=0&&!m.visit&&m.family==="otter")for(const t0 of lastGimmicks(id,"otter",fishT,FRESH+1,gimForced.get(id),tripPlan(id,m)))if(fishT-t0>=TRIP.drop+1.3)laid.push({seed:tripSeed(id,t0),t:t0});
    laid.sort((a,b)=>b.t-a.t);let fresh=0;
    for(const tr of trips.values())fresh=Math.max(fresh,tr.p.laid);
    lodge.v.fresh(laid.slice(0,FRESH+1).map((o,i)=>({seed:o.seed,k:i<FRESH-1?1:i===FRESH-1?1-fresh:0})));
    const now=new Set<number>();
    for(const[m,tr]of trips){if(swimmers.get(tr.id)!==m||tr.s>=TRIP.drop+1.3||tr.k<=.02)continue;now.add(tr.seed);
      const o=lodge.v.carry(tr.seed),L=shownLength(m),p=tr.p,len=L*.8;carrying.add(tr.seed);mouthAt(m,mouth,BITE.branch);
      // 떠내려온 가지(물결에 흔들린다) → 입에 가로로 문다 → 집 지붕에 얹힌다
      o.position.set(p.bx,p.by-(1-p.rise)*L*.5+Math.sin(elapsed*1.9+tr.seed)*L*.012,p.bz);carryQ.setFromEuler(carryE.set(.06*Math.sin(elapsed*1.3),tr.seed%6.28,.05*Math.sin(elapsed*1.7)));o.quaternion.copy(carryQ);let sc=len*(.35+.65*p.rise);
      if(p.held>0){carryQ.copy(m.root.quaternion).multiply(standQ.setFromAxisAngle(UP_AXIS,1.42));o.position.lerp(mouth,p.held);o.quaternion.slerp(carryQ,p.held);}
      if(p.laid>0){const n=lodge.v.slot(tr.seed,LS);o.position.lerp(LS.at,p.laid);o.position.y+=L*.16*Math.sin(Math.PI*p.laid);o.quaternion.slerp(LS.q,p.laid);sc+=(n-sc)*p.laid;}
      o.scale.setScalar(sc*Math.min(1,tr.k*1.5));o.visible=true;}
    for(const s of carrying)if(!now.has(s)){lodge.v.drop(s);carrying.delete(s);}
  }
  /** 뭍의 북극곰이 이쪽을 보며 으르렁대는 입(0~1) — 두 번 벌린다. 눌렀을 때만(glances) */
  const growl=(id:number)=>{const t0=glances.get(id);if(t0===undefined)return 0;const t=elapsed-t0,b=(a:number,c:number)=>clamp((t-a)/.22,0,1)*clamp((c-t)/.4,0,1);return Math.max(.65*b(.7,1.7),b(2.1,3.8));};
  /** 숨구멍에서 물안개 기둥 — 물 위에 있을 때만. 모양은 종마다(gimmicks.ts 의 SPOUTS) */
  function blowhole(id:number,m:Swimmer){const sp=spoutOf(m.family);if(!sp)return;const L=shownLength(m),p=m.root.position,top=waterTop();spoutFwd.set(1,0,0).applyQuaternion(m.root.quaternion);
    if(p.y+spoutFwd.y*L*.32+L*.08<top-L*.12)return;spouted.set(id,elapsed);const v=(m as unknown as StepFish).swim?.v??0;splash.spout(p.x+spoutFwd.x*L*.32,p.z+spoutFwd.z*L*.32,top,L,elapsed,{lean:(sp.lean??0)*spoutFwd.x,twin:sp.twin,tall:sp.size,y:p.y+spoutFwd.y*L*.32+L*.07,vx:spoutFwd.x*v,vz:spoutFwd.z*v});}
  function gimmickFx(dt:number){
    for(const id of glances.keys()){const m=swimmers.get(id),j=growl(id);if(!m||j<=.02||!m.glb||gimNow.has(m)||!isHuntCaller(m.family)||inMeal(id))continue;if(!m.feedJaw){m.feedJaw=jawFor(m);gimJaws.add(m);batchesDirty=true;}m.feedJaw.set(j*.75);}
    for(const m of gimJaws){const g=gimNow.get(m);if((!g||g.p.jaw*g.k<=.02)&&growl(m.root.userData.id as number)<=.02){m.feedJaw?.restore();m.feedJaw=undefined;gimJaws.delete(m);batchesDirty=true;}}
    for(const[m,g]of gimNow){const{p,k}=g,L=shownLength(m),at=m.root.position,row=gimmickOf(m.family);gimFwd.set(1,0,0).applyQuaternion(m.root.quaternion);
      const hx=at.x+gimFwd.x*L*.46,hy=at.y+gimFwd.y*L*.46,hz=at.z+gimFwd.z*L*.46;
      if(p.jaw*k>.02&&m.glb&&!inMeal(m.root.userData.id as number)&&!JAWLESS.test(m.family)&&(m.feedJaw||GAPES.has(g.kind)||faceJaw(m.root))){
        if(!m.feedJaw){m.feedJaw=(GAPES.has(g.kind)?null:faceJaw(m.root))??jawFor(m,WIDE_GAPES.has(g.kind));gimJaws.add(m);batchesDirty=true;}
        m.feedJaw.set(p.jaw*k*(m.feedJaw.count===1?1:.75));}
      if(dt<=0)continue;
      // 모래 — 보통은 주둥이 앞, 음수면 꼬리로 파는 것(연어의 알자리)이라 꼬리 쪽
      if(Math.abs(p.sand)*k>.25&&elapsed>=(gimSand.get(m)??0)){const bx=p.sand<0?2*at.x-hx:hx,bz=p.sand<0?2*at.z-hz:hz,gy=heightAt(bx,bz);if(at.y-gy<L*1.1){gimSand.set(m,elapsed+(p.sand<0?.3:.55));warmBursts();lingeringBursts.push(makeBurst(bx,gy+.05,bz,clamp(L*.5,.25,1.4),"sand",gimTint,elapsed));}}
      const ring=p.ring*k>.5;if(ring&&!gimRing.get(m)){rings??=makeRings();if(!rings.root.parent)scene.add(rings.root);rings.puff(hx+gimFwd.x*L*.08,hy+gimFwd.y*L*.08,hz+gimFwd.z*L*.08,gimFwd.x,gimFwd.y,gimFwd.z,L,elapsed);}gimRing.set(m,ring);
      if(p.bubble*k>.25&&elapsed>=(gimBub.get(m)??0)){gimBub.set(m,elapsed+.1);for(let q=L>2.4?3:1;q>0;q--)splash.trail(hx+(q-1)*gimFwd.z*L*.05,hy,hz-(q-1)*gimFwd.x*L*.05,clamp(L*.8,.4,2.8),elapsed,waterTop());}
      const spit=p.spit*k>.5&&waterTop()-hy<L*1.1;if(spit&&!gimSpit.get(m)){const fl=Math.hypot(gimFwd.x,gimFwd.z)||1;splash.jet(hx,hz,waterTop(),gimFwd.x/fl,gimFwd.z/fl,L,elapsed);}gimSpit.set(m,spit);
      const spout=p.spout*k>.5;if(spout&&!gimSpout.get(m)&&!inTunnel&&!inDome)blowhole(m.root.userData.id as number,m);gimSpout.set(m,spout);
      if(row?.fx&&g.kind===row.kind&&elapsed>=(m.feedNext??0)&&k>.4&&g.t<gimmickDur(g.kind)-.6&&g.t>.4){m.feedNext=elapsed+(row.fx==="suck"?.7:.38);warmBursts();
        if(row.fx==="suck")lingeringBursts.push(makeBurst(hx,hy,hz,Math.max(.5,L*.3),"suck",plankTint,elapsed,{x:gimFwd.x,y:gimFwd.y,z:gimFwd.z},L*.55));
        else lingeringBursts.push(makeBurst(at.x-gimFwd.x*L*.1,at.y,at.z-gimFwd.z*L*.1,clamp(L*.8,.4,2.4),row.fx,gimTint,elapsed));}
    }
  }
  // 큰 물고기에 붙어 다니는 몸(빨판상어 — rider.ts, 2026-12-28) — 길은 fishstep 의 rideAlong 이 숙주 곁까지 데려오고, 여기서 머리 위 빨판을 숙주 살갗의 한 점(skinstick.ts)에 댄다.
  //   숙주의 몸짓 · 재주 · 물살까지 다 끝난 뒤에 붙이므로 숙주가 구르거나 뛰어올라도 함께 간다. 눌러서 놀라거나 먹이가 오면 떨어졌다가 다시 붙는다
  type Ride={k:number;host:Swimmer|null;slot:number;grip:Grip|null;disc:T.Vector3|null;top:T.Object3D|null};
  const rides=new WeakMap<Swimmer,Ride>(),rideAt=new T.Vector3(),rideDisc=new T.Vector3(),rideQ=new T.Quaternion(),rideTurn=new T.Quaternion(),rideUp=new T.Vector3(0,1,0);
  const rideK=(m:Swimmer)=>{const v=rides.get(m)?.k??0;return v*v*(3-2*v);};
  function stickRiders(dt:number){
    for(const[id,m]of swimmers){const st=(m as unknown as StepFish).swim;if(!st?.rider)continue;
      let r=rides.get(m);if(!r)rides.set(m,r={k:0,host:null,slot:-1,grip:null,disc:null,top:null});
      const host=st.host as unknown as Swimmer|null,L=shownLength(m);
      if(host&&host!==r.host){if(r.k>0&&r.host&&swimmers.get(r.host.root.userData.id as number)===r.host)r.k=0;r.host=host;r.grip=null;}
      const on=r.host;if(!on||swimmers.get(on.root.userData.id as number)!==on){r.k=0;r.host=null;r.grip=null;continue;}
      const want=host===on&&on.root.visible&&st.ride.on&&!startles.has(id),HL=shownLength(on);
      on.root.updateWorldMatrix(true,true);
      if(want&&(r.k<=0||!r.grip||!gripAlive(r.grip,on.root))){const s=(st.back?BACK_SLOTS:BELLY_SLOTS)[st.ride.slot];r.slot=st.ride.slot;r.grip=findSkin(on.root,s.x,s.a,HL);}
      const s=(st.back?BACK_SLOTS:BELLY_SLOTS)[Math.max(0,r.slot)];
      if(r.grip)skinAt(r.grip,rideAt);else rideAt.set(s.x*HL,-Math.cos(s.a)*HL*.13,Math.sin(s.a)*HL*.13).applyQuaternion(on.root.quaternion).add(on.root.position);
      // 빨판 자리 — 붙는 물고기 머리 위(몸 가운데에서 앞으로 .34)
      if(!r.disc||(r.top&&r.top.parent!==m.root)){const g=findSkin(m.root,.34,Math.PI,L);r.disc=g?skinLocal(g,m.root,L,new T.Vector3()):new T.Vector3(.34,.06,0);r.top=g&&g.top!==m.root?g.top:null;}
      // 몸을 숙주와 같은 쪽으로 두고, 빨판이 살갗을 보게 몸 축 둘레로 돌린다. 물살에 꼬리가 살짝 흔들린다
      rideQ.copy(on.root.quaternion).multiply(rideTurn.setFromAxisAngle(FORWARD,-s.a)).multiply(rideTurn.setFromAxisAngle(rideUp,Math.sin(elapsed*1.7+id)*.05)).normalize();
      rideDisc.copy(r.disc).multiplyScalar(L).applyQuaternion(rideQ);rideAt.sub(rideDisc);
      if(reduced.matches||dt<=0){if(reduced.matches)r.k=want?1:0;}
      else if(want){if(r.k>0||m.root.position.distanceTo(rideAt)<L*1.7+HL*.12)r.k=Math.min(1,r.k+dt/1.3);}
      else r.k=Math.max(0,r.k-dt/.7);
      if(r.k<=0)continue;
      const e=r.k*r.k*(3-2*r.k);m.root.position.lerp(rideAt,e);m.root.quaternion.slerp(rideQ,e);
    }
  }
  const spouted=new Map<number,number>(),spoutFwd=new T.Vector3(),burstAt=new Map<number,number>();
  const activeBreach=(id:number)=>{const br=breaches.get(id);return !!br&&elapsed>=br.t0;};
  function startBreach(id:number,m:Swimmer,delay=0,echo=true,nthIn=0,quiet=false){
    if(breaches.has(id))return true;
    const p=m.root.position,L=shownLength(m),h=motion.hall,hallTop=h?WORLD.floor+h.h*tall+.4+L*.3:-Infinity;
    const kind=trickOf(m.family);if(!kind)return false;
    // 모래사장 단계 — 재주는 물가 안쪽에서(뛰어올라 모래 경사를 뚫지 않게)
    const halfW=Math.min(5*wide-L*.55,habitat?.shoreX?habitat.shoreX(waterTop()-L*1.2,m.root.position.z)-L*.6:Infinity);
    const plan=planTrick(kind,{x:p.x,y:p.y,z:p.z,hx:m.course.dx,...(kind==="loop"?{lane:.9-nthIn*L*.46}:{})},waterTop(),Math.max(heightAt(Math.min(p.x,halfW),p.z),hallTop),halfW,L,3*deep-L*.5,trickSlow(m.family));
    breaches.set(id,{plan,t0:elapsed+delay,fired:0,trailAt:0,holdPhase:m.phase});startles.delete(id);
    // 포유류 가족 동시 재주(2026-12-11) — 종별 생태 간격(familyEcho: 돌고래 0.2초 군무 · 큰 고래 0.65초 묵직한 시간차 등)으로 물속 가족이 함께 반응
    if(echo&&(m as unknown as StepFish).swim?.pod){
      const fe=familyEcho(m.family);
      let nth=0;
      for(const[oid,om]of swimmers){
        if(oid===id||oid<0||om.family!==m.family||breaches.has(oid))continue;
        const osw=(om as unknown as StepFish).swim;
        if(osw?.haul&&!osw.float&&osw.rest>.5)continue;
        nth++;
        startBreach(oid,om,nth*fe.delay,false,nth,quiet);
        if(nth>=fe.max)break;
      }
    }
    if(!active&&!quiet)draw(0);return true;
  }
  /** 행사 손님 물고기(2026-11-18) — 지금 열린 행사(view.season.keys)의 손님이 시간표(aquaevent.visitWindow — 게임 시각 · 커플 seed)대로 잠깐 들른다.
   *  저장 · 정산 · 물고기 목록과 무관한 그림이다: 음수 id(사냥 장면 유령 −n · 임시 사냥꾼 −800000 대와 안 겹치는 −3000000)라 update 가 지우지 않고 무리에도 안 낀다.
   *  들른 시간은 수조 시계(elapsed)로 잰다 — 사진 · 꾸미기 · 숨은 탭에선 멈췄다가 이어서 나간다. 움직임 줄이기면 오지 않는다(있으면 바로 뺀다) */
  const GUEST_ID=-3_000_000,GUEST_WAIT=5;
  let guest:{key:string;t0:number;dur:number;wait:number}|null=null,guestCheck=-1,guestSlot="";
  const gameClock=()=>{const c=state.season?.clock;const t=c?c():Date.now();return Number.isFinite(t)?t:Date.now();};
  // 물고기 시계는 열 때마다 다른 시각에서 시작한다(2026-12-24 수조 v2) — 0 에서 시작하면 수조를 열 때마다 같은 자리 · 같은 몸짓이 처음부터 되풀이됐다.
  //   길 · 몸짓은 시각만의 함수라 어느 시각에서 시작해도 이어진다(두 시간 안에서 — 값이 커져 계산이 거칠어지지 않게)
  fishT=Math.floor(gameClock()/1000)%7200;
  /** 몸 크기 — 들어온 정도(w)가 아니라 실제 자리로 정한다(제 길이 왼쪽 유리 가까이면 w 가 작아도 몸은 이미 유리 안이다).
   *  몸 가운데가 왼쪽 유리(−5·폭)에서 몸길이 0.3 배 바깥이면 0, 0.6 배 안쪽이면 원래 크기 — 유리 밖에 걸친 몸이 거의 안 보인다 */
  const guestSize=(x:number,L:number)=>{const k=clamp((x+5*wide+L*.3)/(L*.9),0,1);return k*k*(3-2*k);};
  function startGuest(key:string,dur:number){
    if(guest)dropGuest();
    try{addFish({id:GUEST_ID,family:key,stage:2,species:key,growH:0,goodH:0,totalH:0} as AquaFish);}catch(e){skip(`손님 ${key}`,e);return false;}
    const m=swimmers.get(GUEST_ID);if(!m)return false;
    // 고를 수 없게 — 탭은 userData.guest 를 건너뛴다. type 은 "fish" 그대로(묶음 그리기의 moves 가 type "fish" 아래를 움직이는 몸으로 보고 정적 묶음에 안 넣는다).
    //   크기는 숨어 있는 동안 원래대로 둔다(제작 모델 갈아 끼우기가 크기 0 인 몸을 거친 적이 없다) — 보이기 시작하면 draw 가 자리로 정한다
    m.root.userData={type:"fish",id:GUEST_ID,guest:true};m.visit={w:0,dw:0};m.root.visible=false;
    guest={key,t0:-1,dur,wait:0};retopo(false);return true;
  }
  function dropGuest(){if(!guest)return;guest=null;dropSwimmer(GUEST_ID);}
  /** 프레임마다 — 들른 손님이면 들어온 정도를 적고(끝나면 뺀다), 아니면 1초마다 시간표를 본다 */
  function guestTick(dt:number){
    if(guest&&(reduced.matches||!swimmers.has(GUEST_ID))){if(swimmers.has(GUEST_ID))dropGuest();else guest=null;}
    if(guest){const m=swimmers.get(GUEST_ID)!;
      // 제작 모델(GLB)이 올 때까지(최대 GUEST_WAIT 초) 기다렸다가 들어온다 — 임시 몸으로 들어왔다 바뀌면 튄다
      if(guest.t0<0){guest.wait+=dt;if(m.glb||!m.glbKey||m.glbFail||guest.wait>GUEST_WAIT){guest.t0=elapsed;m.root.visible=true;batchesDirty=true;}}
      const u=guest.t0<0?0:elapsed-guest.t0;
      if(u>=guest.dur){dropGuest();return;}
      const v=visitWeight(u,guest.dur);m.visit!.w=v.w;m.visit!.dw=v.dw;return;}
    // 사냥 장면 중엔 새로 들이지 않는다(장면 카메라를 가로지르지 않게 — 장면이 끝나면 다음 칸까지 남은 시간이 있으면 온다)
    if(dt<=0||reduced.matches||meal||elapsed-guestCheck<1)return;guestCheck=elapsed;
    const key=visitorFor(state.season?.keys??[]);if(!key)return;
    const now=gameClock(),win=visitWindow(now,state.season?.seed??"");
    // 이미 본 칸은 다시 안 연다. 화면을 늦게 열어 남은 시간이 짧으면 건너뛴다(들어오다 바로 나가지 않게) — 남은 만큼만 머문다
    if(!win||win.slot===guestSlot)return;guestSlot=win.slot;
    const left=(win.end-now)/1000;if(left<VISIT_MIN_S*.6)return;
    startGuest(key,left);
  }
  // 북극곰(2026-12-03) — 수면을 헤엄치면 가슴 앞에 잔물결, 뭍에 올라 몸을 털면 물방울. 누르면 4초 동안 이쪽을 본다
  const glances=new Map<number,number>(),rippleAt=new Map<number,number>();
  // 앞발(paws.ts, 2026-12-29) [사용자: "북극곰은 손을 적극적으로 이용해야"] — 뭍에서 누르면 제자리에 멈춰 뒷발로 일어나 번갈아 휘두르고 땅을 찍으며 내려온다. 멈춘 만큼 길을 늦췄다가 천천히 따라잡는다
  const pawsOf=(m:Swimmer)=>(m.course.paws??=newPaws()),pawed=(m:Swimmer)=>m.family==="polar_bear"||m.family==="otter"||m.family==="clawless_otter";
  const stands=new Map<number,number>(),standLags=new Map<number,number>(),rearWas=new Map<number,number>(),pounces=new Map<number,number>(),digNext=new Map<number,number>();
  const ease01=(x:number)=>{const v=clamp(x,0,1);return v*v*(3-2*v);};
  function standLag(id:number,dt:number){const t0=stands.get(id),v=standLags.get(id)??0;if(t0===undefined&&!v)return 0;const t=t0===undefined?99:elapsed-t0;
    if(t>STAND_S+2)stands.delete(id);const n=t<STAND_S?v+dt*ease01(t/.5):Math.max(0,v-dt*.25*ease01((t-STAND_S)/1.5)*Math.min(1,v*2.5+.05));if(n<=0&&t>=STAND_S)standLags.delete(id);else standLags.set(id,n);return n;}
  /** 앞발이 닿는 앞쪽 자리에 모래 */
  const pawSand=(c:Swimmer["course"],L:number,ahead:number,size:number,back=false)=>{const x=c.x+c.dx*L*ahead,z=c.z+c.dz*L*ahead;warmBursts();lingeringBursts.push(makeBurst(x,heightAt(x,z)+.04,z,clamp(L*size,.3,1.8),"grit",gimTint,elapsed,back?{x:-c.dx,y:0,z:-c.dz}:undefined));};
  function bearPaws(id:number,m:Swimmer,g:NonNullable<Swimmer["course"]["gait"]>){
    const c=m.course,L=shownLength(m),land=Math.min(g.f,g.h),t0=stands.get(id),t=t0===undefined?-1:elapsed-t0;
    if(t>=0&&t<STAND_S&&!inMeal(id)){const up=standUp(t),w=pawsOf(m);g.rear=Math.max(g.rear*(1-ease01(t/.6)),up);g.sniff*=1-ease01(t/.6);g.look*=1-ease01(t/.6);w.l=strikes(t,STAND_HITS.l);w.r=strikes(t,STAND_HITS.r);rearWas.set(id,0);
      if(t>=STAND_SLAM+.16&&t-STAND_SLAM<.45&&!pounces.has(-1-id)){pounces.set(-1-id,elapsed);pawSand(c,L,.42,.42);}return;}
    pounces.delete(-1-id);
    // 저절로 일어섰다 내려올 때도 두 앞발로 땅을 찍는다(얼음 밑의 물범 굴을 부수는 그 동작)
    const was=rearWas.get(id)??0;rearWas.set(id,g.rear);if(land>.9&&was>.8&&g.rear<=.8&&!pounces.has(id))pounces.set(id,elapsed);
    const p0=pounces.get(id);if(p0!==undefined){const u=.34+(elapsed-p0)/STRIKE_S;if(u>=1||u<0)pounces.delete(id);else{const w=pawsOf(m);w.l=w.r=u;if(u>=STRIKE_HIT&&(digNext.get(id)??0)<elapsed){digNext.set(id,elapsed+1.2);pawSand(c,L,.42,.4);}}}
    // 냄새 맡던 자리를 앞발로 판다 — 번갈아 긁을 때마다 모래가 튄다
    else if(land>.9&&g.sniff>.8&&g.rear<.1&&elapsed>=(digNext.get(id)??0)){digNext.set(id,elapsed+.36);pawSand(c,L,.34,.16,true);}
  }
  // 물가를 드나드는 몸(2026-12-30) — 수면을 헤쳐 오면 물결이 번지고, 배가 모래에 닿는 순간 · 물로 미끄러져 드는 순간 물이 튀고, 막 올라온 몸에서는 물이 뚝뚝 떨어진다(북극곰은 bearWater)
  const shoreWas=new Map<number,number>(),dripTill=new Map<number,number>();
  function shoreWater(id:number,m:Swimmer){if(breaches.has(id))return;const c=m.course,near=c.pass??0,land=c.land??0,was=shoreWas.get(id)??land;if(near<=.01&&land<=0&&was<=0)return;shoreWas.set(id,land);
    const L=shownLength(m),p=m.root.position,top=waterTop(),v=m.course.effort??0;
    if(near>.2&&Math.abs(p.y-top)<L*.3&&land<.75&&elapsed>=(rippleAt.get(id)??0)){splash.ripple(p.x+c.dx*L*.28,p.z+c.dz*L*.28,top,L*(.34+.16*Math.min(1,v)),elapsed);rippleAt.set(id,elapsed+.62);}
    if(was<.35&&land>=.35){splash.burst(p.x+c.dx*L*.3,p.z+c.dz*L*.3,top,L*.17,elapsed,false,Math.sign(c.dx)||1,.4);dripTill.set(id,elapsed+5);}
    else if(was>=.35&&land<.35)splash.burst(p.x+c.dx*L*.3,p.z+c.dz*L*.3,top,L*.22,elapsed,true,Math.sign(c.dx)||1,.55);
    const left=(dripTill.get(id)??0)-elapsed;if(left>0&&land>.5&&elapsed>=(rippleAt.get(id)??0)){splash.shed(p.x,p.y,p.z,L*.55,elapsed,heightAt(p.x,p.z));rippleAt.set(id,elapsed+.16+.5*(1-left/5));}}
  function bearWater(id:number,m:Swimmer){const g=m.course.gait;if(!g||breaches.has(id))return;const L=shownLength(m),c=m.course,top=waterTop();if(!reduced.matches)bearPaws(id,m,g);
    if(elapsed>=(rippleAt.get(id)??0)){
      if(g.shake>.03&&g.shake<.9){splash.shed(c.x,c.y,c.z,L,elapsed,heightAt(c.x,c.z));rippleAt.set(id,elapsed+.07);}
      else if(Math.min(g.f,g.h)<.5&&Math.abs(c.y-top)<L*.34){const d=L*.3;splash.ripple(c.x+c.dx*d,c.z+c.dz*d,top,L*.42,elapsed);rippleAt.set(id,elapsed+.85);}}
    const t0=glances.get(id);if(t0!==undefined){const t=elapsed-t0;if(t>4.2||t<0)glances.delete(id);else{const a=Math.atan2(-(camera.position.z-c.z),camera.position.x-c.x)-Math.atan2(-c.dz,c.dx),r=a-Math.round(a/(2*Math.PI))*2*Math.PI,e=Math.min(1,t/.7)*Math.min(1,(4.2-t)/.8);g.look=g.look*(1-e)+clamp(r/.58,-1.75,1.75)*e;if(!stands.has(id))g.sniff=Math.max(g.sniff,.5*e);}}}
  function startleFish(id:number){
    const m=swimmers.get(id);if(!m||reduced.matches)return;
    // 행사 손님은 눌러도 반응하지 않는다(고를 수 없는 그림)
    if(m.visit)return;
    if(meal&&(id===meal.predId||id===meal.ghostId))return;
    if(breaches.has(id))return;
    // 모래사장 · 바위에서 쉬는 중이면(2026-11-18) 물속 재주 대신 땅에서 통통 튀며 몇 걸음 옮겨 간다(galumph)
    const sw=(m as unknown as StepFish).swim,onLand=!!sw?.haul&&!sw.float&&sw.rest>.5; // 수면에 누워 쉬는 해달은 물 위다(2026-11-20) — 눌러도 땅에서 튀지 않고 물속 재주(누워 조개 깨기)
    // 자는 물고기는 먼저 깬다 — 그다음 제 특기가 있으면 그것을 한다(sleep.ts)
    if(gimNow.get(m)?.kind==="sleep"){wake(id,m);if(gimmickOf(m.family)&&!gimForced.has(id))gimForced.set(id,[fishT+WAKE_S]);if(!active)draw(0);return;}
    // 뭍 · 바위에서 자던 몸은 첫 손길에 깨기만 한다(고개를 들고 둘러본다). 북극곰은 깨면서 일어서고, 해달은 깨자마자 조개를 꺼낸다
    if((m.course.sleep??0)>.2&&!roused.has(id)){roused.set(id,fishT);if(onLand&&!sw?.quad){if(!active)draw(0);return;}}
    // 버릇(gimmicks.ts)이 있는 종은 누르면 버릇부터 — 뛰는 재주는 버릇을 할 수 없는 자리일 때만
    if(!onLand&&trickOf(m.family)&&forceGimmick(id,m))return;
    // 바로 못 나서는 자리(모래사장 · 물가 · 다른 몸짓 중)면 기억해 뒀다가 갈 수 있을 때 나선다
    if(gimmickOf(m.family)?.kind==="lodge")tripWant.set(id,elapsed);
    // 버릇이 따로 있는 종은 지금 할 수 없어도 뛰지 않는다(먹이를 먹는 중 · 몸을 세운 중) — 평범하게 놀란다. 뛰는 재주가 버릇인 종만 뛴다
    if(!onLand&&!gimmickOf(m.family)&&trickOf(m.family)&&!inTunnel&&!inDome&&startBreach(id,m))return;
    // 뭍의 북극곰은 달아나지 않는다 — 고개를 돌려 이쪽을 본다(2026-12-03)
    if(sw?.quad){const g=m.course.gait;if(g&&Math.min(g.f,g.h)>.95&&!stands.has(id))stands.set(id,elapsed);glances.set(id,elapsed);if(!active)draw(0);return;}
    const kind=startleKind(m.family,m.key,onLand),side=Math.random()<.5?-1:1,p=m.root.position;
    // 평범하게 달아나는 종은 그 종의 특기를 보여 준다(2026-12-28) — 부풀기 · 먹물 · 파고들기처럼 제 놀람이 있는 종은 그대로
    if(kind==="dart"&&!onLand&&forceGimmick(id,m))return;
    if((gimNow.get(m)?.k??0)>.05)return; // 뭍에서는 특기 차례가 와도 몸이 안 움직인다(k=0) — 그때 눌러도 통통 뛴다
    const dir=kind==="galumph"?{x:0,y:0,z:side}:startleDir(kind,p.x-camera.position.x,p.z-camera.position.z,m.course.dx,m.course.dz,side);
    startles.set(id,{t0:elapsed,kind,side,dir});
    // 먹물 · 모래 — 놀란 자리에 한 번 피어오른다
    if(kind==="ink"){warmBursts();lingeringBursts.push(makeBurst(p.x,p.y,p.z,Math.max(.7,m.length*1.4),"ink",new T.Color(0,0,0),elapsed));}
    else if(kind==="burrow"||(m.course.ground>.6&&kind!=="roll")){warmBursts();lingeringBursts.push(makeBurst(p.x,heightAt(p.x,p.z)+.05,p.z,Math.max(.4,m.length*.7),"sand",new T.Color(0,0,0),elapsed));}
    if(!active)draw(0);
  }
  // 물속 후처리 — 장면을 HDR 그림에 그린 뒤 일렁임 · 빛 번짐 · 비네트 · 톤 매핑을 한 번에(post.ts)
  const postNow=makePost(renderer,{still:()=>reduced.matches});post=postNow;postNow.setOver(splash.points);postNow.setMurk(murkBursts);
  renderer.debug.onShaderError=()=>{lost=true;schedule();events.error(ERROR_GPU);};
  // 먹이 알갱이(food.ts, 2026-11-12) — 먹이를 주면 물고기가 모이는 자리에 뿌린다. 수조를 열 때 지어 두어 셰이더도 미리 짓는다(빈 동안엔 그리기 범위 0)
  // 물(2026-12-16, tankwater · flow · ocean) — 물고기가 민 물살이 남아 물풀 · 부유물 · 먹이 · 모래 먼지가 같은 물을 탄다. 움직임 줄이기 · 멈춘 그리기는 흐르지 않는다
  const water=makeTankWater(),waterAt=(x:number,y:number,z:number,out:Float32Array)=>{const f=water.flow();if(f)f.wake(x,y,z,out);else out.fill(0);},waterAll=(x:number,y:number,z:number,out:Float32Array)=>{const f=water.flow();if(f)f.sample(x,y,z,elapsed,out);else out.fill(0);};
  // 먼바다 고래는 껐다(2026-12-16 [사용자: "수조뒤에 저 고래같은 그림자는 뭐야 도대체"]) — 내 물고기가 아닌 게 지나가 헷갈렸다. 켜면 예전 뭉툭한 실루엣 대신 대왕고래 몸으로 지나간다
  const FAR_WHALE_ON=false as boolean,FAR_WHALE="blue_whale";let farWhaleHeld=false;
  const GLOW_LIGHTS:Record<string,number>={glow:1,galaxy:.8,moon:.7,aurora:.5},bodyDir=new T.Vector3(),bodyAt={id:0,at:new T.Vector3(),dir:bodyDir,length:1,loose:0},nudged=new T.Vector3(),washA=new Float32Array(3),washB=new Float32Array(3),sideV=new T.Vector3();
  closeWater=()=>water.dispose();
  const food=makeFood();scene.add(food.points);let foodFeed:FeedEvent|null=null;
  /** 먹이가 내려앉는 높이 — 모래, 터널 · 돔 자리면 그 유리 위(둥근 단면으로 어림) */
  const foodFloor=(x:number,z:number)=>{let y=heightAt(x,z);const h=motion.hall;
    if(h){const d=h.kind==="tunnel"?(z>tunnelSpan(deep).back?Math.abs(x):Infinity):Math.hypot(x,z);if(d<h.r)y=Math.max(y,WORLD.floor+h.h*tall*Math.sqrt(1-(d/h.r)**2));}return y;};
  /** 물 값 → 화면 — 안개 색(거리는 placeCamera) · 물고기 테 · 장식 · 물고기의 일렁임 · 해 · 하늘빛 · 후처리의 탁함 · 부유물 · 배경(habitat.setWater).
   *  탁함은 물 60(정성 표시선) 아래에서만 생기고 0 에서 가장 짙다. habitat.setWater 는 색을 새로 만들므로 0.5 넘게 바뀔 때만 부른다 */
  function applyWater(force:boolean){
    const w=waterShown,m=clamp((60-w)/60,0,1);murkK=m;
    fogBase.copy(waterTheme).lerp(ALGAE,m*.48);if(scene.fog instanceof T.Fog)scene.fog.color.copy(fogBase);
    WATER_LIGHT.aquaRimColor.value.copy(waterTopC).lerp(fogBase,.3+.35*m);
    WATER_LIGHT.aquaClarity.value=1-.75*m;
    sun.intensity=2.3*(1-.4*m)*lightK[1];hemi.intensity=1.35*(1-.18*m)*lightK[0];
    postNow.setWater(m,fogBase);motes?.setMurk(m);postNow.setLight(lightTint[0],lightTint[1],lightTint[2]);
    if(habitat&&(force||Math.abs(w-waterHab)>=.5)){waterHab=w;habitat.setWater(w);}
  }

  /** 섬 하나를 떼어 낸다 — 나눠 쓰는 키트 · GLB 것은 남긴다 */
  function release(root:T.Object3D){
    armGrips.delete(root);
    mealSurfaces.get(root)?.dispose();mealSurfaces.delete(root);
    fightSurfaces.get(root)?.dispose();fightSurfaces.delete(root);
    disposeFishFace(root);
    const geometry=new Set<T.BufferGeometry>(), materials=new Set<T.Material>(), textures=new Set<T.Texture>();
    const shared=new Set<T.Material>(kit.materials.values());
    root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points){const borrowed=!!o.userData.glbShared;if(!borrowed&&o.geometry!==kit.sphere&&o.geometry!==kit.box&&o.geometry!==kit.cylinder)geometry.add(o.geometry);
      for(const m of(Array.isArray(o.material)?o.material:[o.material]))if(!borrowed&&!shared.has(m)&&!m.userData.aquaMorph){materials.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)textures.add(value);}
      if(o instanceof T.SkinnedMesh)o.skeleton.dispose();if(o instanceof T.InstancedMesh)o.dispose();}});
    geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>{if(![...kit.referenceTextures.values()].includes(t))t.dispose();});root.removeFromParent();
  }
  // 자라는 중이면 들고 있던 옛 몸도 같이 놓는다
  const dropFish=(m:Swimmer):void=>{if(m.grow?.old){dropFish(m.grow.old);m.grow.old=null;}release(m.root);if(m.glbKey)glb.release(m.glbKind??"fish",m.glbKey);};
  const dropDecor=(d:Decoration)=>{release(d.root);if(d.glbKey)glb.release("decor",d.glbKey);};
  /** 아직 코드 모델로 보이는 물고기의 key — 갈아 끼운 물고기의 피부 그림은 놓는다 */
  // 자라는 중인 옛 몸도 아직 보이므로 그 피부 그림을 놓지 않는다
  const retainSkins=()=>kit.retainReferences(new Set([...swimmers.values()].flatMap(m=>m.grow?.old?[m,m.grow.old]:[m]).filter(m=>!m.glb).map(m=>m.key)));

  // 제작 모델 도착 — 받은 것을 모아 두었다가 한 프레임에 갈아 끼우고 묶음을 한 번만 다시 짓는다.
  // 예전엔 도착할 때마다(물고기 20 + 장식 32 ≈ 50번) 장면 전체를 훑고 묶음을 다시 짓고 한 장을 더 그려서 끊겼다
  const swaps:(()=>void)[]=[];
  function flushSwaps(){
    const jobs=swaps.splice(0);if(!jobs.length)return;
    for(const job of jobs){try{job();}catch(e){skip("제작 모델",e);}}
    scene.traverse(collectBorrowed);
    batchesDirty=true;retainSkins();
  }
  /** 멈춰 있을 때(꾸미기 · 움직임 줄이기)는 다음 프레임 하나에 갈아 끼우고 한 장 그린다 */
  function requestFlush(){
    if(!active&&!swapFrame&&swaps.length)swapFrame=requestAnimationFrame(()=>{swapFrame=0;if(disposed)return;flushSwaps();if(!active)draw(0);});
  }
  function queueSwap(job:()=>void){swaps.push(job);requestFlush();}
  /** 왕관은 머리 뒤 겉면에 그 폭만큼(crownseat.ts) — 몸을 갈아 끼우면 새 몸으로 다시 잰다(왕관까지 재면 제작 모델이 작고 높게 앉았다) */
  function placeCrown(m:Swimmer){
    if(!m.crown)return;const seat=crownSeatOf(surfacePoints(m.root),...(CROWN_RANGE[m.family]??[]));
    if(!seat){const box=bodyBounds(m.root);m.crown.position.set(0,box.max.y,(box.min.z+box.max.z)/2);m.crown.updateMatrix();return;}
    m.crown.scale.setScalar(seat.r/CROWN_R);m.crown.rotation.z=seat.tilt;m.crown.position.set(seat.x,seat.y+seat.r*.12,seat.z);m.crown.updateMatrix();
  }
  /** prev — 자라서 모습(key)이 바뀐 같은 물고기의 지금 몸. 같은 Map 자리에 새 몸을 넣고 자리 · 방향 · 꼬리 박자를 잇는다 */
  function addFish(f:AquaFish,prev?:Swimmer){
    // 색 변이(2026-11-13) — 지금 상태의 변이 장부에서(임시 사냥꾼 · 유령은 음수 id 라 없다)
    const key=fishArtKey(f),look=bossLookOf(f.crown,key),morph=f.id>=0?fishMorph(state.aquarium,f):null;
    const animal=makeAnimal(kit,f.family,key,look),cm=fishCm(f),drawn=realLength(cm),length=Math.max(fishLength(cm,f.family),drawn);
    waterLitTree(animal.root,false);normalsFixed+=repairNormals(animal.root);calmSpecular(animal.root);fishShading(animal.root);morphs.apply(animal.root,morph);
    // 머리~꼬리 길이로 잰다(anatomy.bodyMeasure) — 키로 재면 엔젤 · 디스커스 같은 키 큰 물고기가 잡은 cm 의 71~90% 로 보였다
    const bounds=new T.Box3().setFromObject(animal.root),size=bounds.getSize(new T.Vector3()),scale=drawn/Math.max(.001,bodyMeasure(f.family,key,size));
    animal.root.scale.setScalar(scale);animal.root.userData={type:"fish",id:f.id};scene.add(animal.root);
    const m:Swimmer={...animal,key,morph,family:f.family,length,shown:drawn,scale,phase:f.id*1.73,glb:false,glbKey:null,fresh:true,crown:null,course:{x:0,y:0,z:0,dx:1,dy:0,dz:0,effort:1,turn:0,amp:1,pulse:0,ground:0,puff:-1,hover:0}};
    if(f.crown){m.crown=makeCrown(CROWN_R);m.crown.userData.aquaKeep=true;m.root.add(m.crown);placeCrown(m);}
    swimmers.set(f.id,m);
    if(prev){
      // 자랐다(치어 → 어린 → 다 큰, 2026-11-12) — 예전엔 지우고 새로 넣어 크기가 한 프레임에 13~21% 뛰고 임시 모델이 잠깐 보였다.
      //   새 몸은 숨겨 두고 옛 몸을 그 자리에서 계속 보이다가(draw 가 옮긴다) 제작 모델이 오면 바꾸고 1초에 걸쳐 키운다.
      //   prev 가 아직 옛 몸을 들고 있으면(연달아 자랐다) 그 옛 몸이 보이는 몸이다 — prev 의 안 보이던 새 몸은 놓는다
      const shown=prev.grow?.old??prev;if(prev.grow?.old){prev.grow.old=null;dropFish(prev);}
      const shownLen=(shown.shown??shown.length)*(shown.root.scale.x/Math.max(1e-6,shown.scale));
      m.phase=prev.phase;Object.assign(m.course,prev.course);m.fresh=false;
      animal.root.position.copy(shown.root.position);animal.root.quaternion.copy(shown.root.quaternion);animal.root.visible=false;
      m.grow={old:shown,from:shownLen/Math.max(1e-6,drawn),k:0,wait:0};
    }
    // 주인 전용 모델(bosslook — 산호 여왕 · 검은 파도)이 있으면 종 모델 대신 그것을
    const gKind=look?.model?"boss" as const:"fish" as const,gKey=look?.model??key;
    if(look?.model||FISH_GLB.has(key)){m.glbKey=gKey;m.glbKind=gKind;void glb.load(gKind,gKey).then(src=>{
      if(disposed)return;
      // 못 받았다 — 임시 모델 그대로, 이제 피부 그림을 받는다
      if(!src){m.glbFail=true;if(swimmers.get(f.id)===m)kit.loadDeferred(key);dressBare(m,key);if(m.grow?.old&&!active)draw(0);return;}
      queueSwap(()=>{if(swimmers.get(f.id)!==m||m.glb)return;const inner=glb.instance(src);
        // 해파리 GLB 는 갓 축이 +X 로 누워 있다 — 세운 뒤 크기를 잰다. 재질은 종별 표(은빛 광택 · 상어 거친 피부 · 신화종 빛남) — 같은 key 끼리 공유라 같은 값을 다시 넣어도 된다
        inner.rotation.z=glbUpright(f.family,key);applyTweak(inner,f.family,key);normalsFixed+=repairNormals(inner);calmSpecular(inner);fishShading(inner);
        release(swapBody(m.root,inner,"center",s=>bodyMeasure(f.family,key,s)));
        // 주인 모델의 거북(산호 여왕)은 거북 헤엄 — 물고기 몸 물결 · 막 떨림이면 등딱지 · 산호가 휘고 떨렸다
        m.animate=look?.model&&f.family==="sea_turtle"?turtleGlbMotion(inner):fishMotion(inner,f.family,key);morphs.apply(inner,m.morph??null);m.glb=true;kit.dropDeferred(key);placeCrown(m);showBare(m,false);});
    });}
  }
  /* 맨몸 가리기(2026-12-29) [사용자: "모델이 다 옷을 안입은상태로 1초정도 보이고"] — 임시 몸은 피부 그림을 받지 않는다(models.ts 의 skinless).
     모델이 올 때까지 그 몸을 그대로 그려, 수조를 열 때마다 물고기 · 사람이 무늬 없는 덩어리로 보였다. 이제 숨겨 두고 모델이 온 그 프레임에 보인다.
     손님 · 사냥 장면 · 자라는 물고기는 부르는 쪽이 이미 기다린다 — 여기는 처음 넣는 물고기(update)만 */
  const later=(ms:number,run:()=>void)=>{window.setTimeout(()=>{if(!disposed)run();},ms);};
  function hideBare(m:Swimmer){
    if(!m.glbKey||m.glb)return;m.bare=true;m.root.visible=false;
    later(BARE_DRESS_MS,()=>{if(m.bare){kit.loadDeferred(m.key);dressBare(m,m.key);}});later(BARE_LAST_MS,()=>showBare(m));
  }
  /** paint=false — 갈아 끼우는 중(flushSwaps 뒤에 한 장 그린다) */
  function showBare(m:Swimmer,paint=true){
    if(!m.bare)return;m.bare=false;if(swimmers.get(m.root.userData.id as number)!==m)return;m.root.visible=true;batchesDirty=true;
    // 첫 장면이 열린 뒤에 온 물고기는 툭 나타나지 않고 커지며 들어온다
    if(announced&&active)m.grow={old:null,from:BARE_FROM,k:0,wait:0};if(paint&&!active)draw(0);
  }
  /** 모델을 못 받았다 — 피부 그림이 오면 그때 보인다 */
  function dressBare(m:Swimmer,key:string){if(!m.bare)return;try{kit.referenceTexture(key,()=>showBare(m));}catch{showBare(m);}}
  /** 처음 넣은 물고기 · 장식의 모델이 다 왔나 */
  const dressed=()=>{for(const m of swimmers.values())if(m.bare)return false;for(const d of decorations.values())if(d.glbKey&&!d.glb&&!d.glbFail)return false;return true;};
  function addDecor(p:PlacedDecor):Decoration{
    // 한정 장식 빛깔 — 지금 보는 화면 값(update 가 state 를 먼저 바꾼다)
    const tint=state.season?.tints?.[p.id]??null;
    const made=makeDecor(kit,p.key);waterLitTree(made.root,false);tintReg.apply(made.root,tint);
    const d:Decoration={...made,key:p.key,glb:false,glbKey:null,pose:"",tint};d.root.userData={type:"decor",id:p.id};scene.add(d.root);decorations.set(p.id,d);
    if(DECOR_GLB.has(p.key)&&!isPlant(p.key)){d.glbKey=p.key;
      // 첫 장면에서는 장식도 제작 모델이 온 뒤에 보인다(꾸미는 중에 놓은 장식은 예전처럼 바로 보인다)
      const unveil=(paint=true)=>{if(d.root.visible||decorations.get(p.id)!==d)return;d.root.visible=true;batchesDirty=true;if(paint&&!active)draw(0);};
      if(!announced){d.root.visible=false;later(BARE_DRESS_MS,unveil);}
      void glb.load("decor",p.key).then(src=>{if(disposed)return;if(!src){d.glbFail=true;unveil();return;}
      queueSwap(()=>{if(decorations.get(p.id)!==d||d.glb)return;const inner=glb.instance(src);release(swapBody(d.root,inner,"base"));
        modelTextureQuality(inner,anisotropy);
        // 거품은 몸과 따로 남아 있다(decor-details) — 효과와 부품 움직임을 같이 돌린다
        const fx=d.effects,parts=decorMotion(inner);d.animate=t=>{fx(t);parts(t);};d.glb=true;tintReg.apply(inner,d.tint);unveil(false);
        seatDecor(d.root,(x,z)=>habitat?.heightAt(x,z)??WORLD.floor,4.9*wide,2.9*deep);refreshObstacles();});
    });}
    return d;
  }
  function refreshObstacles(){
    // 물고기 길은 앞뒤 · 높이를 늘리기 전 좌표에서 계산한다(장식은 늘린 뒤 월드 좌표) — 같은 자리로 되돌려 넣는다(2026-11-11, 깊은 수조에서 장식을 뚫고 지나갔다)
    motion.obstacles=[...decorations.values()].map(d=>{const b=new T.Box3().setFromObject(d.root),o=obstacleFromBox(b.min,b.max);return deep===1&&tall===1?o:{...o,z:o.z/deep,h:o.h/tall,base:(o.base??0)/tall};});
    {const spots:{x:number;y:number;z:number;h:number;r:number}[]=[];for(const d of decorations.values())if(isPlant(d.key)){const b=new T.Box3().setFromObject(d.root);spots.push({x:d.root.position.x,y:b.min.y,z:d.root.position.z,h:b.max.y-b.min.y,r:Math.max(b.max.x-b.min.x,b.max.z-b.min.z)/2});}water.plants(spots);}
    // 터널 · 돔 유리(낮은 물고기는 옆 길 · 둘레로만 — motion.hall) · 바닥 바위(2026-11-11 — 예전엔 바위가 장애물이 아니라 흰동가리 · 우럭이 바위 속을 지났다). 장식이 목록 앞(구경은 장식만)
    const hallObs=tunnel?tunnelObstacles(deep,tall):dome?domeObstacles(tall):[];motion.hall=hallFrom(tunnel?"tunnel":"dome",hallObs[0]);
    for(const o of hallObs)motion.obstacles.push({...o,kind:"hall"});
    if(habitat)motion.obstacles.push(...rockObstacles(habitatTier,wide,deep));
  }
  function applyTweak(inner:T.Object3D,family:string,key:string){
    modelTextureQuality(inner,anisotropy);
    const t=materialTweak(family,key);
    inner.traverse(o=>{const mat=(o as T.Mesh).material;for(const x of Array.isArray(mat)?mat:mat?[mat]:[]){if(!(x instanceof T.MeshStandardMaterial))continue;
      if(o.userData.aquaGeometry!=="closed-volume-v3"){x.roughness=t.roughness;x.metalness=t.metalness;}
      if(t.emissiveIntensity>=0&&(t.emissiveIntensity>0||t.emissiveFromMap)){x.emissiveIntensity=t.emissiveIntensity;if(t.emissiveFromMap&&x.map){x.emissiveMap=x.map;x.emissive.setHex(0xffffff);}else x.emissive.setHex(t.emissive??0);}}});
  }
  /** 물고기 순서(swimmers 의 Map 순서 = motion 배열 순서)가 바뀌었다 — 겹침 밀기 · 쫓고 달아나기 · 겁 값을 id 로 옮긴다(2026-11-12).
   *  예전엔 전부 0 으로 되돌려, 한 마리가 자라거나 들어올 때마다 다른 물고기가 다 같이 0.08 ~ 0.14 L 튀었다.
   *  handoff — 지난 화면 자리를 남겨 다음 프레임부터 1초에 걸쳐 새 길로 넘어간다(자란 물고기의 길 · 대장이 자라 바뀐 무리의 길). 수조 크기가 바뀌면 안 한다 */
  let motionIds:number[]=[];
  const hand={from:new Float32Array(3),has:new Uint8Array(1),d:new Float32Array(3),left:0,armed:false};
  function relayoutMotion(handoff:boolean){
    const ids=[...swimmers.keys()],n=Math.max(1,ids.length),prev=new Map<number,number>();motionIds.forEach((id,j)=>prev.set(id,j));
    const off=new Float32Array(n*3),fl=new Float32Array(n*3),fe=new Float32Array(n),from=new Float32Array(n*3),has=new Uint8Array(n);
    for(let j=0;j<ids.length;j++){const k=prev.get(ids[j]);if(k===undefined)continue;
      for(let c=0;c<3;c++){off[j*3+c]=motion.offsets[k*3+c]??0;fl[j*3+c]=motion.flee[k*3+c]??0;}fe[j]=motion.fear[k]??0;
      if(handoff&&k<motion.count){for(let c=0;c<3;c++)from[j*3+c]=motion.positions[k*3+c];has[j]=1;}}
    motion.offsets=off;motion.flee=fl;motion.fear=fe;motionIds=ids;
    hand.from=from;hand.has=has;hand.armed=handoff;hand.left=0;if(hand.d.length<n*3)hand.d=new Float32Array(n*3);
  }
  /** 물고기가 들고 났다 — 묶음 · 그림자 칸 · 자리 배열 · 보정값(id 로 옮긴다) · 사냥꾼 표시를 다시 잡는다(update 밖에서 장면의 둘을 넣을 때도) */
  function retopo(handoff:boolean){batchesDirty=true;
      const n=Math.max(1,swimmers.size);
      const cap=fishShadows.instanceMatrix.count;if(cap<n||cap>Math.max(4,n*2)){fishShadows.removeFromParent();fishShadows.dispose();fishShadows=makeShadows(Math.max(4,n));}
      // 물고기가 바뀌면 순서가 바뀐다 — 보정값은 id 로 옮기고 지난 자리에서 1초에 걸쳐 넘어간다(relayoutMotion). 자리 배열을 다시 잡기 전에 부른다(지난 자리를 읽는다)
      relayoutMotion(handoff);
      if(motion.lengths.length<n){motion.positions=new Float32Array(n*3);motion.heading=new Float32Array(n*3);motion.lengths=new Float32Array(n);motion.pinned=new Float32Array(n);motion.rolls=new Float32Array(n);}
      refreshPreds();
  }
  /** 물고기 하나를 장면에서 뺀다(임시 사냥꾼) */
  const dropSwimmer=(id:number)=>{const s=swimmers.get(id);if(!s)return;dropFish(s);swimmers.delete(id);relayoutMotion(false);refreshPreds();batchesDirty=true;};
  /** 사냥 장면 하나를 연다 — 사냥꾼(item.id)이 수조에 있고 먹이 모델이 검수를 통과했을 때만. 열었으면 true */
  function openMeal(item:AquaNews,ghostId:number,kind:"real"|"replay"|"dev"):boolean{
    const ate=item.ate;if(!ate||!swimmers.has(item.id))return false;
    const ghost:AquaFish={id:ghostId,family:ate.family,stage:ate.stage,...(ate.species?{species:ate.species}:{}),growH:0,goodH:0,totalH:0};
    if(!isFishModelApproved(fishArtKey(ghost)))return false;
    try{addFish(ghost);}catch(e){skip("사냥 장면",e);return false;}
    const pm=swimmers.get(item.id)!,note=fightNoteOf(item);let style=huntOf(pm.family).style;
    // 싸움 끝의 먹기 — 숨어 기다리는 사냥 · 저보다 큰 몸을 통째로 삼키기는 맞지 않는다. 달려들어 물어뜯는다
    if(note&&(style==="ambush"||style==="strike"||style==="gulp"&&swimmers.get(ghostId)!.length>pm.length*.55))style="charge";
    const newBout=(n:FightNote,hunt:boolean):Bout=>({note:n,sim:null,ph:[0,0],jaws:[],px:0,py:0,pz:0,hx:1,hy:0,hz:0,roll:0,curl:0,bulk:0,fell:-1,eats:hunt||isArmed(pm.family),hunt,hold:null,ang:0,dist:0,splash:-9});
    const bout:Bout|null=note?newBout(note,false):null;
    // 임시 사냥꾼은 장면이 열릴 때(두 모델이 다 와서 t0)까지 숨긴다 — 기다리는 동안(최대 5초) 임시 몸으로 수조에 떠 있었다
    if(item.id<=TEMP_HUNTER_ID)pm.root.visible=false;
    meal={n:item.n,kind,predId:item.id,ghostId,t0:-1,bx:0,by:0,bz:0,bitesDone:0,mx:0,my:0,mz:0,bursts:[],tint:null,jaw:null,wrap:style==="wrap",style,lx:0,ly:0,lz:0,ly0:0,wait:0,sucked:false,camPick:null,pov:povNext,wind:0,hx:1,hy:0,hz:0,via:null,splashed:false,bout,tussle:note?null:newBout({by:0,p:80,s:(Math.imul(item.id|0,7919)^Math.imul(item.n|0,104729))>>>0},true),loserId:ate.id};
    // 싸움은 두 몸이 다 들어오는 바깥 시점으로만 본다(어깨 너머로는 상대가 안 보인다)
    if(bout)meal.pov=false;
    return true;
  }
  /** 아직 이 기기에서 안 본 잡아먹기 소식(hunt.ts huntPlan) — 가장 새 것 하나만 장면으로 그리고, 나머지 · 그릴 수 없는 것(사냥꾼이 떠났다 · 모델 검수 전 · 움직임 줄이기)은
   *  장면 없이 그 번호로 끝났다고 알린다(그 카드가 바로 뜬다). 물고기를 더했으면 true */
  function huntNews():boolean{
    if(meal)return false;
    // 사진 모드 동안은 시계가 서 있어 장면이 시작도 끝도 못 한다 — 끝낼 때 다시 본다(recheck)
    if(photoOn){recheck=true;return false;}
    const plan=huntPlan(state.aquarium.news??[],mealSeen),last=plan.play;if(!last)return false;
    mealSeen=last.n;events.meal?.(mealSeen);
    // 움직임 줄이기(2026-11-12) — 수조 시계가 서 있어(draw(0) 만) 장면이 시작도 끝도 안 했다: 유령이 멈춘 채 남고 카메라가 사냥 장면에 묶이고 다음 사냥도 막혔다.
    //   장면 없이 본 것으로 치고(위 events.meal) 끝났다고만 알린다 — 같은 렌더에서 화면이 듣기 시작한 뒤에 닿게 조금 늦춘다
    const opened=!reduced.matches&&openMeal(last,-last.n,"real"),done=opened?plan.skip:[...plan.skip,last.n];
    if(done.length)window.setTimeout(()=>{if(!disposed)for(const n of done)window.dispatchEvent(mealEndEvent({n,replay:false}));},250);
    return opened;
  }
  /** 장면을 끝낸다(2026-11-13 draw 밖으로 — 그만 보기 · 다시 보기 바꾸기도 같은 정리를 쓴다). quiet 면 알리지 않는다(바로 다음 다시 보기가 이어진다).
   *  끝 알림에 소식 번호 · 다시 보기인지를 싣고, 장면 동안 들어온 안 본 소식을 다음 그리기에서 다시 본다(recheck — 예전엔 다음 갱신까지 최대 1분 뒤 카드 밑에서 열렸다) */
  /** 뭍과 물 사이를 오가면 지나는 물가의 한 점(없으면 곧장). 예전엔 해변의 북극곰이 허공을 곧게 가로질렀다 */
  function shoreVia(m:Swimmer,fx:number,fy:number,fz:number,tx:number,ty:number,tz:number):[number,number,number]|null{
    if(!habitat?.shoreX)return null;void fy;void ty;
    const top=waterTop(),sx=habitat.shoreX(top,(fz+tz)/2);
    if((fx>sx)===(tx>sx))return null;
    const z=fz+(tz-fz)*clamp((fx-sx)/((fx-tx)||1),0,1),quad=!!(m as unknown as StepFish).swim?.quad;
    return[habitat.shoreX(top,z)-m.length*.35,top-m.length*(quad?BEAR_FLOAT:.2),z];}
  /** 제 길을 벗어나 사냥터를 오가는 몸을 길 위의 한 점(q)에 놓는다 — 땅 위 · 물 밖으로 안 뜨고, 가는 쪽을 보며(초당 3.6 rad 까지), 네 발 몸은 그 자리에 맞는 걸음 · 헤엄을 한다.
   *  near(0~1) 는 제 길에 가까운 정도 — 1 이면 제 길의 높이 · 몸짓 그대로 */
  function travel(m:Swimmer,pi:number,q:readonly[number,number,number],dt:number,near:number){
    const P=motion.positions,H=motion.heading,L=m.length,id=m.root.userData.id as number,quad=!!(m as unknown as StepFish).swim?.quad,top=waterTop(),k=pi*3,n=near*near*(3-2*near);
    const x=clamp(q[0],-5*wide+L*.5,Infinity),z=clamp(q[2],-3*deep+L*.4,3*deep-L*.4),stand=standAt(m,x,z,H[k],H[k+2]),float=top-L*(quad?BEAR_FLOAT:.2);
    let y=Math.max(q[1],stand);if(stand<float&&y>float)y=float+(y-float)*n;y=Math.max(y,stand);
    let r=roam.get(id);if(!r||elapsed-r.seen>.12){r={x,y,z,hx:H[k],hy:H[k+1],hz:H[k+2],seen:elapsed};roam.set(id,r);}
    // 물가 절벽에서 높이가 한 번에 떨어지지 않게(오를 땐 땅이 먼저다)
    if(dt>0&&y<r.y)y=Math.max(y,r.y-L*3.2*dt);
    if(dt>0){const dx=x-r.x,dy=y-r.y,dz=z-r.z,flat=Math.hypot(dx,dz);
      if(flat>L*.02*dt){const now=Math.atan2(r.hz,r.hx),go=Math.atan2(dz,dx),gap=Math.atan2(Math.sin(go-now),Math.cos(go-now)),yaw=now+clamp(gap*Math.min(1,dt*9),-3.6*dt,3.6*dt),was=Math.atan2(r.hy,Math.hypot(r.hx,r.hz)),pitch=was+(clamp(Math.atan2(dy,flat),-.55,.55)-was)*Math.min(1,dt*4),c=Math.cos(pitch);
        r.hx=Math.cos(yaw)*c;r.hy=Math.sin(pitch);r.hz=Math.sin(yaw)*c;m.course.turn=clamp((yaw-now)/dt,-1.2,1.2);}}
    r.x=x;r.y=y;r.z=z;r.seen=elapsed;
    P[k]=x;P[k+1]=y;P[k+2]=z;H[k]=r.hx;H[k+1]=r.hy;H[k+2]=r.hz;
    fitGait(m,y,stand,float,n);}
  /** 그 자리에 서면 몸 가운데가 놓일 높이 — 몸 앞뒤로 고르게 재서, 모래사장 끝의 턱(반 몸길이)을 한 프레임에 오르지 않고 몸 하나 길이에 걸쳐 오른다 */
  function standAt(m:Swimmer,x:number,z:number,hx:number,hz:number){const L=m.length,l=Math.hypot(hx,hz)||1,quad=!!(m as unknown as StepFish).swim?.quad;let s=0;for(let i=-2;i<=2;i++)s+=heightAt(x+hx/l*L*.25*i,z+hz/l*L*.25*i);
    return s/5+L*(quad?BEAR_SOLE:.14);}
  /** 제 길 밖에서의 걸음 · 헤엄 — 땅을 딛었으면 걷고 물이면 헤엄친다(제 길이 해변이면 물속에서도 걷고 있었다) */
  function fitGait(m:Swimmer,y:number,stand:number,float:number,n:number){const L=m.length;
    const c=m.course,ss=(v:number)=>{const t=clamp(v,0,1);return t*t*(3-2*t);},ground=ss(1-(y-stand)/(L*.12))*ss((stand-float)/(L*.1)+1);
    if((m as unknown as StepFish).swim?.quad&&c.gait){const g=c.gait;g.f+=(ground-g.f)*(1-n);g.h+=(ground-g.h)*(1-n);g.dive+=(ss((float-y)/(L*.35))-g.dive)*(1-n);g.look*=n;g.sniff*=n;g.rear*=n;g.sleep=(g.sleep??0)*n;g.shake=n>.99?g.shake:0;g.gf*=n;g.gh*=n;c.land=Math.min(g.f,g.h);c.amp=1-.6*c.land;}
    else if(c.land){const hold=Math.max(ground,n);c.land*=hold;if(c.upright)c.upright*=hold;if(c.belly)c.belly*=hold;}}
  /** 먹고 난 사냥꾼이 제 길로 돌아가는 한 걸음 */
  function homeward(id:number,m:Swimmer,pi:number,dt:number){const h=homing.get(id);if(!h)return;const u=(elapsed-h.t0)/h.R,k=pi*3,P=motion.positions,H=motion.heading;
    if(u>=1||reduced.matches){homing.delete(id);roam.delete(id);return;}
    legAt(cruise(u),h.from,h.d,[P[k],P[k+1],P[k+2]],[H[k],H[k+1],H[k+2]],h.via,m.length*2.5,legOut);travel(m,pi,legOut,dt,Math.max(0,1-(1-u)*7));}
  /** 싸울 두 몸의 턱 · 상처 · 사라짐 재질 */
  function dressBout(m:Meal,bt:Bout,pair:readonly [Swimmer,Swimmer]){warmBursts();for(const s of pair){dropFeedJaw(s);bt.jaws.push((isArmed(s.family)||s===pair[0]&&bt.hunt)&&huntOf(s.family).style!=="wrap"&&!OPEN_MOUTH.test(s.family)&&!/crab|lobster/.test(s.family)?jawFor(s):null);if(!bt.hunt)fightSurfaces.set(s.root,fightSurface(s.root));}
    mealSurfaces.set(pair[1].root,mealSurface(pair[1].root,m.style==="gulp",true));}
  /** 보통 사냥의 첫 덮침이 닿은 순간 — 한입에 끝나지 않는다. 보이는 자리 · 방향 그대로 쫓고 쫓기는 계산(fight.ts 의 hunt)으로 넘어간다 */
  function openTussle(m:Meal,pred:Swimmer,ghost:Swimmer){
    const bt=m.tussle!,P=motion.positions,H=motion.heading;let j=0;for(const id of swimmers.keys()){const s=id===m.predId?pred:id===m.ghostId?ghost:null;if(s){const q=s.root.position;boutFwd.set(1,0,0).applyQuaternion(s.root.quaternion);P[j*3]=q.x;P[j*3+1]=q.y;P[j*3+2]=q.z;H[j*3]=boutFwd.x;H[j*3+1]=boutFwd.y;H[j*3+2]=boutFwd.z;}j++;}
    bt.jaws[0]=m.jaw;m.jaw=null;m.bout=bt;m.tussle=null;m.t0=-1;m.wind=0;m.pov=false;startBout(m,pred,ghost);bt.dist=focusLen*3.4;if(m.camPick)bt.ang=clamp(m.camPick.angle,-1.2,1.2);
  }
  /** 싸움을 연다 — 두 몸의 지금 자리 · 길이 · 굵기로 계산(fight.ts)을 시작한다. 상처 · 입 · 사라짐 재질은 여기서 한꺼번에 짓는다(때리는 순간에 셰이더를 지으면 멎는다) */
  function startBout(m:Meal,pred:Swimmer,ghost:Swimmer){
    const bt=m.bout!,P=motion.positions,H=motion.heading,pair=[pred,ghost] as const,at:number[]=[];let j=0;for(const id of swimmers.keys()){if(id===m.predId)at[0]=j;if(id===m.ghostId)at[1]=j;j++;}
    homing.delete(m.predId);roam.delete(m.predId);if(!bt.hunt)dressBout(m,bt,pair);
    const top=waterTop()-.12,big=Math.max(shownLength(pred),shownLength(ghost)),zz=3*deep-.35;
    // 모래사장 · 바위가 물 위로 오르는 쪽은 싸움터에서 뺀다
    const end=(sx:number)=>{let x=sx*4.75*wide;while(Math.abs(x)>1.5&&Math.max(heightAt(x,-zz*.7),heightAt(x,0),heightAt(x,zz*.7))>top-big*.3)x-=sx*.35;return x;};
    const floor=(x:number,z:number)=>{let y=heightAt(x,z);for(const o of motion.obstacles)if(o.kind!=="beach"&&o.kind!=="hall"){const d=Math.hypot(x-o.x,z-o.z);if(d<o.r*1.15)y=Math.max(y,Math.min(top-big*.35,o.h));}return y;};
    const side=(i:0|1)=>{const s=pair[i],k=at[i]*3;return{len:shownLength(s),rad:clamp(bodyGirth(s.root)/shownLength(s),GIRTH[fightStyleOf(s.family)]*.6,GIRTH[fightStyleOf(s.family)]*1.35)*shownLength(s),family:s.family,armed:isArmed(s.family),pos:[P[k],P[k+1],P[k+2]] as [number,number,number],dir:[H[k],H[k+1],H[k+2]] as [number,number,number]};};
    bt.sim=createFight({a:side(0),b:side(1),winner:0,by:bt.note.by===m.loserId?1:0,seed:bt.note.s,odds:bt.note.p/100,...(bt.hunt?{hunt:m.style}:{}),box:{minX:end(-1)+Math.min(3,big*.2),maxX:Math.max(end(-1)+big*2.2,end(1)-big*.45),minZ:-zz,maxZ:zz,top},floor});
    bt.ph=[pred.phase,ghost.phase];bt.ang=clamp(angle,-.6,.6);m.tint=fleshTint(ghost);stepBout(m,pred,ghost,0);
  }
  /** 싸움 한 프레임 — 계산이 정한 자리 · 방향 · 몸짓을 두 몸에 싣고, 그사이 부딪힌 자리마다 피 · 상처 · 물보라를 낸다 */
  function stepBout(m:Meal,pred:Swimmer,ghost:Swimmer,dt:number){
    const bt=m.bout!,sim=bt.sim!,P=motion.positions,H=motion.heading,pair=[pred,ghost];let j=0;
    if(bt.fell<0)sim.step(dt);
    const place=(i:0|1,k:number)=>{const b=sim.bodies[i],s=pair[i],f=forwardOf(b);P[k*3]=b.p[0];P[k*3+1]=b.p[1];P[k*3+2]=b.p[2];H[k*3]=f[0];H[k*3+1]=f[1];H[k*3+2]=f[2];motion.rolls[k]=b.roll;
      bt.ph[i]+=dt*b.beat*Math.PI*2;s.phase=bt.ph[i];boutNow.set(s,b);bt.jaws[i]?.set(b.jaw);
      if((s as unknown as StepFish).swim?.quad){fitGait(s,b.p[1],standAt(s,b.p[0],b.p[2],f[0],f[2]),waterTop()-s.length*.25,0);const w=clearPaws(pawsOf(s));if(b.paw>0){if(Math.sin(b.curl*9)>=0)w.r=b.paw;else w.l=b.paw;}else if(b.jaw>.3&&b.thrash>.4)w.hold=1;}};
    if(bt.fell<0)for(const id of swimmers.keys()){if(id===m.predId)place(0,j);if(id===m.ghostId)place(1,j);j++;}
    for(const h of sim.take())boutHit(m,h,pair);
    // 물 겉에서 뒤엉키면 물이 튄다
    for(const b of sim.bodies)if(!bt.hunt&&bt.fell<0&&b.p[1]+b.rad*1.3>waterTop()-.1&&Math.abs(b.u)+Math.hypot(...b.k)>1.2&&elapsed>bt.splash){bt.splash=elapsed+.5;splash.burst(b.p[0],b.p[2],waterTop(),b.len*.45,elapsed,true,-1,1);}
    if(!sim.done)return;
    if(bt.fell<0){const w=sim.bodies[0],l=sim.bodies[1],f=forwardOf(l);bt.px=l.p[0];bt.py=l.p[1];bt.pz=l.p[2];bt.hx=f[0];bt.hy=f[1];bt.hz=f[2];bt.roll=l.roll;bt.curl=l.curl;boutNow.delete(ghost);boutNow.delete(pred);preyPhase=ghost.phase;
      if(bt.eats){m.jaw=bt.jaws[0];bt.jaws[0]=null;m.t0=elapsed;
        // 문 채로 끝났다 — 다시 다가가지 않고 물린 그대로 먹기로 넘어간다
        if(sim.held){const u=forwardOf(w),gulp=m.style==="gulp",n=noseOf(w),far=Math.max(0,(l.p[0]-n[0])*u[0]+(l.p[1]-n[1])*u[1]+(l.p[2]-n[2])*u[2]),reach=pred.length*mouthReach(pred.family);bt.bulk=gulp||m.wrap?0:Math.min(far,shownLength(ghost)*.36);
          m.bx=w.p[0]+u[0]*(reach+bt.bulk);m.by=w.p[1]+u[1]*(reach+bt.bulk);m.bz=w.p[2]+u[2]*(reach+bt.bulk);const e=gulp?ghost.length*.45:0;bt.hold={u,g:[l.p[0]-m.bx-u[0]*e,l.p[1]-m.by-u[1]*e+(m.wrap?pred.length*.22:0),l.p[2]-m.bz-u[2]*e]};m.t0=elapsed-approachOf(m.style);m.wind=0;m.via=null;}
        return;}
      // 이빨 없는 몸이 이겼다 — 먹지 않고 제 길로 돌아가고, 쓰러진 몸은 피를 흘리며 가라앉는다
      bt.fell=elapsed;let k=0;for(const id of swimmers.keys()){if(id===m.predId)break;k++;}const g=forwardOf(w),R=homeSeconds(Math.hypot(P[k*3]-w.p[0],P[k*3+2]-w.p[2])+pred.length,pred.length);homing.set(m.predId,{from:[w.p[0],w.p[1],w.p[2]],d:g,via:null,t0:elapsed,R:Math.max(2.5,R)});roam.set(m.predId,{x:w.p[0],y:w.p[1],z:w.p[2],hx:g[0],hy:g[1],hz:g[2],seen:elapsed});}
    driftBout(bt,ghost,dt);j=0;for(const id of swimmers.keys()){if(id===m.ghostId){P[j*3]=bt.px;P[j*3+1]=bt.py;P[j*3+2]=bt.pz;H[j*3]=bt.hx;H[j*3+1]=bt.hy;H[j*3+2]=bt.hz;motion.rolls[j]=bt.roll;}else if(id===m.predId&&homing.has(id))homeward(id,pred,j,dt);j++;}
  }
  /** 숨이 끊긴 몸 — 배를 위로 하고 천천히 가라앉으며 돈다 */
  function driftBout(bt:Bout,ghost:Swimmer,dt:number){if(!(dt>0))return;const L=shownLength(ghost),want=(bt.roll<0?-1:1)*Math.PI*.94;bt.roll+=(want-bt.roll)*Math.min(1,dt*1.2);bt.curl+=(.22*Math.sign(bt.curl||1)-bt.curl)*Math.min(1,dt*.8);const a=.12*dt,x=bt.hx*Math.cos(a)-bt.hz*Math.sin(a);bt.hz=bt.hx*Math.sin(a)+bt.hz*Math.cos(a);bt.hx=x;bt.hy+=(-.12-bt.hy)*Math.min(1,dt);
    bt.py=Math.max(heightAt(bt.px,bt.pz)+L*.12,bt.py-dt*(.1+.05*Math.sqrt(L)));
    /* 머리 · 꼬리가 비탈이나 절벽에 박히면 그 반대쪽으로 밀려난다 */
    for(const e of[-.42,.42]){const up=heightAt(bt.px+bt.hx*L*e,bt.pz+bt.hz*L*e)+L*.08-bt.py;if(up>0){const q=Math.min(up,L*.3)*dt*Math.sign(e);bt.px-=bt.hx*q;bt.pz-=bt.hz*q;}}}
  /** 부딪힌 순간 — 피 · 살점 · 물보라 · 상처 · 화면 흔들림 */
  const boutLog:string[]=[];
  function boutHit(m:Meal,h:FightHit,pair:Swimmer[]){
    if(process.env.NODE_ENV!=="production"){if(boutLog.length>60)boutLog.length=0;boutLog.push(`${m.bout!.sim!.t.toFixed(1)}${h.kind}${h.by}`);}
    if(m.bout!.hunt)return; /* 사냥은 몸놀림만 — 피 · 물보라 · 흔들림은 먹는 대목의 것 그대로(더 붙이지 않는다) */
    const sim=m.bout!.sim!,by=sim.bodies[h.by],foe=sim.bodies[1-h.by],L=Math.min(by.len,foe.len),size=clamp(L*.3*h.size,.35,5.5),[x,y,z]=h.at,out=(kind:BurstKind,k:number)=>lingeringBursts.push(makeBurst(x,y,z,size*k,kind,m.tint??new T.Color(.6,.1,.1),elapsed));
    if(h.kind==="ink"){out("ink",1.6);return;}if(h.kind==="miss"){out("mist",.7);return;}
    if(h.blood)out("blood",h.kind==="trail"?.8:h.kind==="tear"?1.35:1);
    if(h.kind==="trail")return;
    if(h.kind==="ram"||h.kind==="tail"||h.kind==="slam")out("mist",1.2);if(h.kind==="tear")out("chunk",.3);
    const hard=h.kind==="ram"||h.kind==="tail"||h.kind==="slam"||h.kind==="tear"||h.kind==="paw";if(hard)shakeAt=elapsed;if(h.blood)bloodLevel=Math.min(1,bloodLevel+(h.kind==="tear"?.22:.08));
    if(h.blood&&h.kind!=="ram"){woundAt.set(x,y,z);woundDir.set(h.dir[0],h.dir[1]+.35,h.dir[2]).normalize();fightSurfaces.get(pair[1-h.by].root)?.add(woundAt,clamp(Math.min(foe.rad*.75,by.len*.075)*(.6+.5*h.size),.05,.9),woundDir,h.kind==="slash"||h.kind==="paw"?.82:.35);}
  }
  const boutShot={x:0,y:0,z:0,dist:8,angle:0};
  /** 보는 자리까지의 선이 바닥 · 산호 절벽 속을 지나는 만큼(0 = 훤하다) — 절벽은 장식 목록에 없는 큰 덩어리라 가림 고르기(clearShot)가 몰랐고, 카메라가 절벽 속으로 들어가 싸움이 통째로 가렸다 */
  function landHides(x:number,y:number,z:number,dist:number,lift:number,p:{angle:number;elev:number}){const c=Math.cos(p.elev),dx=Math.sin(p.angle)*dist*c,dy=lift+Math.sin(p.elev)*dist,dz=Math.cos(p.angle)*dist*c;let n=0;
    for(let i=1;i<=12;i++){const k=i/12;if(heightAt(x+dx*k,z+dz*k)>y+dy*k-.25)n++;}return n;}
  /** 땅에 안 가리는 각 — 지금 각이 훤하면 그대로, 아니면 가장 덜 돌리는 각 */
  function openShot(x:number,y:number,z:number,dist:number,lift:number,pick:ShotPick):ShotPick{
    // 옆벽 밖으로는 안 나간다 — 멀리서 비스듬히 보면 카메라가 벽 너머로 가 검은 벽만 보였다
    const inWall=(a:number,e:number)=>{const r=dist*Math.cos(e),w=4.6*wide;return clamp(a,Math.asin(clamp((-w-x)/r,-1,0)),Math.asin(clamp((w-x)/r,0,1)));};const cap=Math.asin(clamp((waterTop()-.7-y-lift)/dist,-.35,1)); // 물속 싸움은 물속에서 본다 — 높이 올라가면 카메라가 물 밖으로 나가 물 겉만 보였다
    pick={angle:inWall(pick.angle,pick.elev),elev:Math.min(pick.elev,cap)};
    if(!landHides(x,y,z,dist,lift,pick))return pick;let best=pick,bs=1e9;
    for(const d of[0,-.25,.25,-.5,.5,-.75,.75,-1,1])for(const e0 of[pick.elev,.25,.5]){const elev=Math.min(e0,cap),p={angle:inWall(clamp(pick.angle+d,-1.2,1.2),elev),elev},v=landHides(x,y,z,dist,lift,p)*2+Math.abs(d)+Math.abs(elev-pick.elev)*.6;if(v<bs){bs=v;best=p;}}
    return best;}
  const boutFwd=new T.Vector3();
  /** 두 몸이 다 들어오는 화면 — 넓이 · 높이를 카메라 각에서 재고, 가까워질 땐 천천히 · 벗어나려 할 땐 빨리 따라간다 */
  function boutFrame(bt:Bout,viewW:number,viewH2:number,base:number,dt:number){
    const [A,B]=bt.sim!.bodies,side=(o:FightBody,m:Swimmer|undefined)=>{if(!m)return{p:o.p,len:o.len,rad:o.rad,f:forwardOf(o)};const r=m.root.position;boutFwd.set(1,0,0).applyQuaternion(m.root.quaternion);return{p:[r.x,r.y,r.z],len:o.len,rad:o.rad,f:[boutFwd.x,boutFwd.y,boutFwd.z]};},a=side(A,meal?swimmers.get(meal.predId):undefined),b=side(B,meal?swimmers.get(meal.ghostId):undefined),gone=bt.fell<0?0:.85*T.MathUtils.smoothstep(elapsed-bt.fell,0,1.4);if(gone>0){a.p=a.p.map((v,i)=>v+(b.p[i]-v)*gone);a.len+=(b.len-a.len)*gone;a.rad+=(b.rad-a.rad)*gone;} /* 이빨 없는 쪽이 이기면 제 길로 떠난다 — 그때부터는 쓰러진 쪽을 본다 */
    const fa=a.f,fb=b.f,dx=a.p[0]-b.p[0]+(fa[0]*a.len-fb[0]*b.len)*.3,dz=a.p[2]-b.p[2]+(fa[2]*a.len-fb[2]*b.len)*.3;
    // 두 몸이 옆모습으로 보이는 각(앞 유리 쪽) — 둘의 줄과 큰 몸의 방향을 섞는다
    const big=a.len>b.len?fa:fb;let px=-(dz+big[2]*a.len*.4),pz=dx+big[0]*a.len*.4;if(pz<0){px=-px;pz=-pz;}const want=clamp(Math.atan2(px,pz),-.75,.75)*.75+clamp(base,-.6,.6)*.25;
    if(dt>0)bt.ang+=clamp(want-bt.ang,-.32*dt,.32*dt);const cx=Math.cos(bt.ang),sx=-Math.sin(bt.ang);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9,near=-1e9;
    const nose=bt.hunt?.5*(1-T.MathUtils.smoothstep(b.len/a.len,.08,.34))*T.MathUtils.smoothstep(a.len,6,13):0; /* 아주 큰 사냥꾼(범고래)이 한참 작은 먹이를 쫓을 때만 머리 쪽 위주로 — 온몸을 다 넣으면 먹이가 점으로 보였다. 그보다 작은 몸(돗돔 4.5m)은 온몸을 넣는다 — 꼬리가 잘리고 너무 가까웠다 */
    for(const o of[a,b]){const f=o===a?fa:fb;for(const s of[o===a?nose-.5:-.5,.5]){const x=o.p[0]+f[0]*o.len*s,y=o.p[1]+f[1]*o.len*s,z=o.p[2]+f[2]*o.len*s,u=x*cx+z*sx,d=-x*sx+z*cx;u0=Math.min(u0,u-o.rad);u1=Math.max(u1,u+o.rad);v0=Math.min(v0,y-o.rad*1.3);v1=Math.max(v1,y+o.rad*1.3);near=Math.max(near,d);}}
    const mx=(a.p[0]+b.p[0])/2,mz=(a.p[2]+b.p[2])/2,mid=(u0+u1)/2,md=-mx*sx+mz*cx,gap=Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2])/(a.len+b.len),room=(bt.hunt?1.14:.96)+.2*clamp((gap-.3)/.35,0,1),need=Math.max((u1-u0)*room/Math.max(.05,viewW),(v1-v0)*1.4/viewH2)+Math.max(0,near-md)*.8+b.len*.3*gone;
    const dist=clamp(need,3.4,46);bt.dist=bt.dist&&dt>0?bt.dist+(dist-bt.dist)*Math.min(1,dt*(dist>bt.dist?bt.hunt?4:2.6:1.4)):dist;
    boutShot.x=mid*cx-md*sx;boutShot.y=(v0+v1)/2;boutShot.z=mid*sx+md*cx;boutShot.dist=bt.dist;boutShot.angle=bt.ang;return boutShot;
  }
  closingNotice=()=>{if(meal)window.dispatchEvent(mealEndEvent({n:meal.n,replay:meal.kind!=="real"}));};
  function finishMeal(quiet=false){
    const m=meal;if(!m)return;const pred=swimmers.get(m.predId),ghost=swimmers.get(m.ghostId);
    const dressed=m.bout??m.tussle;if(dressed){for(const s of[pred,ghost])if(s){boutNow.delete(s);const f=fightSurfaces.get(s.root);if(f&&s===ghost){mealSurfaces.get(s.root)?.dispose();mealSurfaces.delete(s.root);}f?.dispose();fightSurfaces.delete(s.root);}for(const j of dressed.jaws)j?.restore();if(pred){if(pred.course.paws)clearPaws(pred.course.paws);}}
    m.jaw?.restore();
    if(ghost){dropFish(ghost);swimmers.delete(m.ghostId);}
    // 임시 사냥꾼(다시 보기 · 개발 __aquaHunt) — 보인 적 없으면 바로, 보였으면 카메라가 물러날 때까지(최대 1.5초, tempHunterGone) 두었다가 뺀다(코앞에서 툭 사라졌다)
    if(m.predId<=TEMP_HUNTER_ID&&pred){if(pred.root.visible&&!quiet&&!reduced.matches)leaving.push({id:m.predId,t:0});else{dropFish(pred);swimmers.delete(m.predId);}}
    povOn=false;lingeringBursts.push(...m.bursts);meal=null;relayoutMotion(false);refreshPreds();batchesDirty=true;
    recheck=true;if(!quiet){window.dispatchEvent(mealEndEvent({n:m.n,replay:m.kind!=="real"}));}
  }
  function update(next:TankView){
    if(disposed)return;
    // 개발 빌드 전용 — 콘솔에서 sessionStorage['ourdays.dev.aquaTier'] = 9 로 두고 다시 열면 수조 그림만 그 단계로 보인다(저장 · 정산은 그대로). 배포 빌드엔 없다
    if(process.env.NODE_ENV!=="production"&&typeof sessionStorage!=="undefined"){const dev=Number(sessionStorage.getItem("ourdays.dev.aquaTier"));if(dev>=1&&dev<=11)next={...next,aquarium:{...next.aquarium,tank:dev}};}
    state=next;let topologyChanged=false,moved=false;const tierBefore=habitatTier,wideBefore=wide,sinkBefore=habitatSink;
    const approvedFish=next.aquarium.fish.filter(f=>isFishModelApproved(fishArtKey(f)));
    const ids=new Set(approvedFish.map(f=>f.id));
    // 수심(아래로 깊게, 2026-11-20)이 바뀌어도 수조를 새로 짓는다 — 수면 · 빛줄기 · 부유물 · 바닥 높이가 모두 tall 을 따른다
    if(habitatTier!==next.aquarium.tank||habitatSink!==(next.aquarium.sink??0)){
      if(habitat){habitat.dispose();release(habitat.root);}
      habitat=makeHabitat(next.aquarium.tank,{anisotropy,still:reduced.matches});habitatTier=next.aquarium.tank;habitatSink=next.aquarium.sink??0;
      scene.add(habitat.root);topologyChanged=true;wide=0;
      // 위로 늘린다 — 바닥(WORLD.floor)을 붙잡고 키운다(habitat.heightAt 도 같은 식)
      // 단계마다 수조 자체가 커진다(2026-11-14 tiers.ts 의 tankAxes) — 가로 tierX 배 · 위아래 · 앞뒤도 그 일부만큼
      // 열린 바다(수조 v2, 2026-12-24) — 옆 · 안쪽으로 SEA 배 더 넓다(tiers.seaAxes). 수조 · 바닥 · 물고기 길 · 장식 자리가 모두 따라간다
      const ax=seaAxes(habitatTier,tankTall(habitatTier),tankDeep(habitatTier));tierX=ax.x;
      tall=ax.tall*sinkScale(habitatSink);habitat.root.scale.y=tall;habitat.root.position.y=WORLD.floor*(1-tall);
      // 대수족관은 앞뒤로도 깊다(터널이 지나갈 자리) — 바닥 높이 · 물고기 길 · 장식 자리도 같은 배율
      deepTier=ax.deep;deep=deepTier*deepScale(next.aquarium.deepen);habitat.root.scale.z=deep;habitat.root.updateMatrix();
      if(tunnel){release(tunnel.root);tunnel.dispose();tunnel=null;}
      if(dome){release(dome.root);dome.dispose();dome=null;}
    }
    // ⚠ 넓히면 수조 틀 · LED · 유리 모서리 · 접지 그림자(안 움직이는 묶음)도 다시 올려야 한다 — 예전엔 옛 폭에 남았다
    wideBase=wideScale(next.aquarium.wide);const nextWide=wideBase*tierX;
    if(nextWide!==wide){wide=nextWide;if(habitat){habitat.root.scale.x=wide;habitat.root.updateMatrix();}topologyChanged=true;}
    // 앞뒤로 늘리기(2026-11-19) — 한 단계마다 깊이 1.5배(world.deepScale). 수조 · 바닥 높이 · 물고기 길 · 장식 자리가 모두 deep 을 따른다
    {const nd=deepTier*deepScale(next.aquarium.deepen);if(nd!==deep){deep=nd;if(habitat){habitat.root.scale.z=deep;habitat.root.updateMatrix();}if(tunnel){release(tunnel.root);tunnel.dispose();tunnel=null;}if(dome){release(dome.root);dome.dispose();dome=null;}topologyChanged=true;}}
    // 실제 크기 비율(2026-11-19) — 가장 큰 개체가 수조 폭의 절반을 넘지 않게 한 칸의 cm 를 정한다. 바뀌면 있는 몸을 모두 같은 비율로
    {const maxCm=approvedFish.reduce((mx,f)=>Math.max(mx,fishCm(f)),0),unit=sizeUnitFor(maxCm,WORLD.width*wide/SEA.x*bodyShare(habitatTier));
     if(Math.abs(unit-sizeUnit())>sizeUnit()*.005){setSizeUnit(unit);for(const f of approvedFish){const s=swimmers.get(f.id);if(!s)continue;const cm=fishCm(f),shown=realLength(cm),k=shown/Math.max(.001,s.shown??s.length);s.length=Math.max(fishLength(cm,f.family),shown);s.shown=shown;s.scale*=k;s.root.scale.setScalar(s.scale);}topologyChanged=true;}}
    schools=schoolsOf(approvedFish.map(f=>({id:f.id,family:f.family,cm:fishCm(f)})));
    for(const[id,m]of swimmers)if(id>=0&&!ids.has(id)){dropFish(m);swimmers.delete(id);topologyChanged=true;}
    for(const f of approvedFish){const key=fishArtKey(f),old=swimmers.get(f.id),morph=fishMorph(next.aquarium,f);if(old?.key===key&&(old.morph??null)===morph)continue;
      topologyChanged=true;
      // 자라서 모습이 바뀌었다 — 지우고 맨 뒤에 새로 넣지 않고 같은 자리(Map 순서)에서 갈아 끼운다(addFish 의 prev). 못 지으면 예전처럼 뺀다
      if(old){try{addFish(f,old);}catch(e){if(swimmers.get(f.id)===old){dropFish(old);swimmers.delete(f.id);}skip(`물고기 ${key}`,e);}continue;}
      try{addFish(f);const m=swimmers.get(f.id);if(m)hideBare(m);}catch(e){skip(`물고기 ${key}`,e);}
    }
    // 잡아먹기 소식 — 아직 이 기기에서 안 본 가장 새 것 하나를 다시 그린다(사냥꾼이 아직 수조에 있을 때). 다시 보기 · 개발 장면이면 그 장면을 연다(본 소식 번호는 안 건드린다)
    if(!meal){if(openNext){const o=openNext;openNext=null;if(openMeal(o.item,o.ghostId,o.kind))topologyChanged=true;}else if(huntNews())topologyChanged=true;}
    retainSkins();
    // Preview replaces a moved item or adds one temporary item. Never mutates inventory or shared saves.
    const placed=next.preview?[...next.aquarium.placed.filter(p=>p.id!==next.preview!.id),next.preview]:next.aquarium.placed;
    const placedIds=new Set(placed.map(p=>p.id));for(const[id,m]of decorations)if(!placedIds.has(id)){dropDecor(m);decorations.delete(id);topologyChanged=true;}
    const tints=next.season?.tints??{};
    for(const p of placed){let m=decorations.get(p.id);const tint=tints[p.id]??null;
      if(!m||m.key!==p.key||m.tint!==tint){topologyChanged=true;if(m){dropDecor(m);decorations.delete(p.id);}try{m=addDecor(p);}catch(e){skip(`장식 ${p.key}`,e);continue;}}
      // 놓인 자리가 그대로면 다시 앉히지 않는다(앉히기는 장식 전체를 훑는다 — 화면이 다시 그려질 때마다 돌았다)
      const pose=decorPose(p),sig=`${p.x},${p.y},${p.rotation},${pose.scale},${wide},${deep},${habitatTier}`;if(m.pose===sig)continue;m.pose=sig;moved=true;
      const pos=decorToWorld(p.x,p.y,wide);pos.z*=deep;
      // 터널 수족관 — 터널 자리(가운데 줄)에 놓인 장식은 터널 밖 옆으로 비켜 앉힌다(저장 자리는 그대로)
      //   몸 크기만큼 더 비킨다(2026-12-30 — 용궁 · 거북선 같은 큰 장식이 유리에 박혔다)
      let pad=.5;if(habitatTier>=TUNNEL_TIER){m.root.rotation.y=p.rotation===undefined?(p.id%7-3)*.12:pose.rotation*Math.PI/180;m.root.scale.setScalar(pose.scale);const b=new T.Box3().setFromObject(m.root);if(!b.isEmpty())pad=.3+Math.max(b.max.x-b.min.x,b.max.z-b.min.z)/2;}
      if(habitatTier>=TUNNEL_TIER&&habitatTier<DOME_TIER&&Math.abs(pos.x)<TUNNEL_R+pad&&pos.z>tunnelSpan(deep).back-pad)pos.x=(pos.x<0?-1:1)*(TUNNEL_R+pad);
      // 돔 자리(가운데 둥근 곳)에 놓인 장식은 돔 밖 둘레로 비켜 앉힌다
      if(habitatTier>=DOME_TIER){const rr=Math.hypot(pos.x,pos.z);if(rr<DOME_R+pad){const k=(DOME_R+pad)/Math.max(.001,rr);pos.x=rr<.001?DOME_R+pad:pos.x*k;pos.z=rr<.001?0:pos.z*k;}}m.root.position.set(pos.x,habitat?.heightAt(pos.x,pos.z)??pos.y,pos.z);m.root.rotation.y=p.rotation===undefined?(p.id%7-3)*.12:pose.rotation*Math.PI/180;m.root.scale.setScalar(pose.scale);
      seatDecor(m.root,(x,z)=>habitat?.heightAt(x,z)??WORLD.floor,4.9*(habitat?.root.scale.x??1),2.9*deep);
    }
    // 터널 — 대수족관에서만, 넓힌 폭을 따라 길이가 바뀐다
    // 단계별 볼거리 — 고래 9 · 터널 10 · 돔 11(tunnel.ts 의 기준값 한곳). 정어리 떼(8)는 2026-11-18 걷었다 [사용자: "수조안의 작은 물고기떼 형상도 없애"]
    const wantTunnel=habitatTier>=TUNNEL_TIER&&habitatTier<DOME_TIER,wantDome=habitatTier>=DOME_TIER,wantWhale=FAR_WHALE_ON&&habitatTier>=WHALE_TIER;
    if(tunnel&&(!wantTunnel||tunnel.root.userData.tall!==tall)){release(tunnel.root);tunnel.dispose();tunnel=null;topologyChanged=true;}
    if(wantTunnel&&!tunnel){tunnel=makeTunnel(deep,habitat?.heightAt);tunnel.root.userData.tall=tall;scene.add(tunnel.root);topologyChanged=true;}
    habitat?.cutTunnel(tunnel?tunnelSpan(deep).back:null);
    const domeKey=`${wide},${deep},${tall}`;
    if(dome&&(!wantDome||dome.root.userData.key!==domeKey)){release(dome.root);dome.dispose();dome=null;topologyChanged=true;}
    if(wantDome&&!dome){const th=HABITAT_THEMES[clamp(habitatTier-1,0,HABITAT_THEMES.length-1)];dome=makeDome({front:3*deep,wide,top:tallY(5.6,tall),water:th.water,high:th.top,art:9,scenery:()=>habitatScenery(habitat)});dome.root.userData.key=domeKey;scene.add(dome.root);topologyChanged=true;}
    // 빛줄기는 모든 수조에, 고래 그림자는 대수족관에만
    const giantKey=`${wide},${deep},${tall},${wantWhale}`;
    if(giants&&giants.root.userData.key!==giantKey){giants.dispose();giants=null;}
    if(!giants&&habitat){giants=makeGiants({halfX:4.6*wide,backZ:deep>1?-3*deep+1.6:-2.2,glassZ:-3*deep,top:tallY(5.4,tall),whale:wantWhale});giants.root.userData.key=giantKey;scene.add(giants.root);
      // 먼바다의 고래 — 게임의 대왕고래 몸으로(못 받으면 예전 실루엣). 수조 크기가 바뀌면 새로 지은 자리에 다시 건다
      if(wantWhale){const g=giants;void glb.load("fish",FAR_WHALE).then(src=>{if(!farWhaleHeld&&src)farWhaleHeld=true;else if(src)glb.release("fish",FAR_WHALE);if(disposed||!src||giants!==g)return;queueSwap(()=>{if(giants!==g)return;const inner=glb.instance(src),swim=fishMotion(inner,FAR_WHALE,FAR_WHALE),pose={x:0,y:0,z:0,dx:1,dy:0,dz:0,effort:1,turn:0,amp:1,pulse:0,ground:0,puff:-1,hover:0,dt:0};let at=-1;g.setBody(inner,t=>{pose.dt=at<0?0:clamp(t-at,0,.1);at=t;swim(t*.55,1,pose);});});});}}
    const nextIn=!!next.tunnel&&!!(tunnel||dome)&&!next.editing;
    if(nextIn!==inTunnel){inTunnel=nextIn;camera.fov=inTunnel?72:44;camera.updateProjectionMatrix();angle=0;pitch=0;}
    {const was=houseIn;inDome=inTunnel&&!!dome;houseIn=inTunnel;dome?.setInside(inDome);tunnel?.setInside(inTunnel);if(was!==houseIn)batchesDirty=true;} // 바깥 뼈대가 묶음으로 그려져, 숨긴 뒤 다시 묶어야 안에서 안 보인다
    // 터널 · 돔 · 자유 시점 안에선 위아래 끌기도 고개 돌리기다 — 캔버스의 pan-y(globals.css)면 브라우저가 세로 끌기를 페이지 스크롤로 가져가며 pointercancel 을 쏴서 위아래로 못 둘러봤다
    canvas.style.touchAction=touchRule();
    {const fov=inDome?DOME_FOV:inTunnel?72:44;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}}
    if(moved||topologyChanged)refreshObstacles();
    const rescaled=habitatTier!==tierBefore||wide!==wideBefore||habitatSink!==sinkBefore;
    // 물 속 부유물(murk.ts) — 수조 크기 · 단계마다 한 묶음. 터널 · 돔 안(공기)에는 두지 않는다
    const moteKey=`${wide},${deep},${tall},${habitatTier}`;
    if(habitat)water.fit(moteKey,{halfX:5*wide,halfZ:3*deep,floor:WORLD.floor,top:tallY(5.56,tall)},(x,y,z)=>y<foodFloor(x,z));
    if(motes&&motes.points.userData.key!==moteKey){motes.dispose();motes=null;}
    if(!motes&&habitat){const h=motion.hall,back=tunnelSpan(deep).back,top=h?WORLD.floor+h.h*tall+.2:0;
      motes=makeMotes({halfX:4.5*wide,halfZ:3*deep-.4,bottom:WORLD.floor+.3,top:tallY(4.8,tall)},h?(x,y,z)=>y<top&&(h.kind==="tunnel"?Math.abs(x)<h.r+.2&&z>back-.2:Math.hypot(x,z)<h.r+.2):undefined);
      motes.points.userData.key=moteKey;scene.add(motes.points);}
    const theme=HABITAT_THEMES[clamp(next.aquarium.tank-1,0,HABITAT_THEMES.length-1)];waterTheme.set(theme.water);waterTopC.set(theme.top);
    // 계절 수조 행사(seasonfx.ts) — 물 위 그림 하나(꽃잎 · 빗방울 물결 · 낙엽 · 살얼음 반짝임) · 여름 거품 · 명절 장식 빛 · 겨울 수면 얼음빛
    const evKeys=next.season?.keys??[],evFx=evKeys.map(k=>eventDef(k)?.fx);
    const surf=(["petal","rain","leaf","frost"] as SurfaceFx[]).find(k=>evFx.includes(k))??null;
    const surfKey=surf&&habitat?`${surf}|${moteKey}`:"";
    if(seasonLayer&&seasonLayer.points.userData.key!==surfKey){seasonLayer.dispose();seasonLayer=null;}
    if(!seasonLayer&&surf&&habitat){const h=motion.hall;
      // 돔은 수면 가까이 솟아 있다 — 돔 둘레 안(공기)엔 두지 않는다. 터널은 바닥 가까이라 수면과 안 겹친다
      seasonLayer=makeSurfaceFx(surf,{halfX:4.5*wide,halfZ:3*deep-.4,bottom:WORLD.floor+.3,top:tallY(4.75,tall)},h&&h.kind!=="tunnel"?(x,z)=>Math.hypot(x,z)<h.r+.3:undefined);
      seasonLayer.points.userData.key=surfKey;scene.add(seasonLayer.points);}
    const hk=evFx.includes("heat")&&habitat?moteKey:"";
    if(heat&&heatKey!==hk){heat.points.removeFromParent();heat.points.geometry.dispose();(heat.points.material as T.Material).dispose();heat=null;heatKey="";}
    if(!heat&&hk){const hall=motion.hall,hx=4.2*wide,hz=Math.max(.6,3*deep-.9);
      heat=bubbleStream({count:80,origin:i=>{let x=(((i*.618034)%1)*2-1)*hx,z=(((i*.414214+.13)%1)*2-1)*hz;
        if(hall&&hall.kind!=="tunnel"){const r=Math.hypot(x,z);if(r<hall.r+.4){const k=(hall.r+.4)/Math.max(.01,r);x*=k;z*=k;}}return[x,z] as const;},
        bottom:WORLD.floor+.25,top:tallY(4.75,tall),size:[.1,.22],speed:[.45,1.05],seed:11,opacity:.6});
      heatKey=hk;scene.add(heat.points);}
    const holiday=evKeys.map(k=>eventDef(k)).find(d=>d?.fx==="glow");
    const gk=holiday&&habitat?holiday.key:"";
    if(glow&&glowKey!==gk){glow.dispose();glow=null;glowKey="";}
    if(!glow&&gk&&holiday){glow=makeDecorGlow([holiday.decor.glow??holiday.decor.tint,holiday.decor.tint]);glowKey=gk;scene.add(glow.points);}
    if(glow){const spots:[number,number,number,number][]=[];for(const d of decorations.values()){const s=d.root.scale.x,dry=d.root.position.y>WATER_LIGHT.aquaTop.value-.05?.55:1;spots.push([d.root.position.x,d.root.position.y+.9*s,d.root.position.z,5*s*dry]);}glow.setSpots(spots);}
    // 2026-12-22 — 깊은 물빛까지 얼음빛(.16)을 섞어 겨울 내내 바다 · 단면이 회청색 판으로 보였다. 얼음빛은 수면 쪽에만 두고 깊은 물은 제 빛을 지킨다
    if(evFx.includes("frost")){waterTopC.lerp(ICE,.30);waterTheme.lerp(ICE,.05);}
    // 물을 갈았다(물 값이 오른다) — 여기선 목표만 두고 draw 가 2~3초에 걸쳐 따라간다. 처음 · 수조가 바뀜 · 더러워지는 쪽 · 움직임 줄이기 · 멈춘 그리기는 바로
    const wGoal=clamp(next.aquarium.water,0,100);
    if(waterShown<0||rescaled||reduced.matches||!active||wGoal<=waterShown)waterShown=wGoal;
    const lightBefore=lightKey;applyLight(next.light??null);
    waterGoal=wGoal;applyWater(rescaled||waterHab<0||lightBefore!==lightKey);
    if(topologyChanged)retopo(!rescaled);
    // 장식이 옮겨졌다 — 안 움직이는 묶음도 한 번 다시 올린다
    if(moved)for(const b of batches)b.ready=false;
    // 돌아가는 중엔 다음 프레임에 맡긴다 — 화면이 다시 그려질 때마다 한 장 더 그리면서 물고기 방향이 튀었다
    if(!active)draw(0);schedule();
  }
  function draw(dt:number){
    // 크기를 재기 전(300×150) · 셰이더를 다 짓기 전에는 그리지 않는다 — 첫 장에 프로그램 열 개를 메인 스레드에서 짓느라 멈췄다
    if(disposed||!sized||!compiled)return;
    // 장면이 끝났다 — 그 동안 들어온 안 본 잡아먹기 소식을 바로 연다(다시 보기 중 실제 사냥이 있었으면 끝나자마자)
    if(recheck&&!meal){recheck=false;if(huntNews())retopo(true);}
    // 장면이 끝난 임시 사냥꾼 — 카메라가 물러난 뒤에 뺀다. 시계가 서 있으면(움직임 줄이기 · 멈춘 그리기) 바로
    for(let r=leaving.length-1;r>=0;r--){const L=leaving[r];L.t+=dt;if(tempHunterGone(L.t,povK,mealK,dt===0||reduced.matches)){leaving.splice(r,1);dropSwimmer(L.id);}}
    // 자란 물고기(addFish 의 prev) — 새 몸(GLB)이 오면(못 받았거나 너무 오래면 임시 몸) 옛 몸을 놓고 새 몸을 보인다.
    //   사냥 장면 중인 둘은 장면이 끝날 때까지 기다린다(턱이 옛 몸 재질에 달려 있다)
    for(const m of swimmers.values()){const g=m.grow;if(!g?.old)continue;g.wait+=dt;const id=m.root.userData.id as number;
      if(meal&&meal.t0>=0&&(meal.predId===id||meal.ghostId===id))continue;
      if(m.glb||!m.glbKey||m.glbFail||g.wait>GROW_WAIT){dropFish(g.old);g.old=null;m.root.visible=true;batchesDirty=true;}}
    if(batchesDirty){batchesDirty=false;rebuildBatches();}
    // 물을 갈았다 — 보여 주는 물 값이 2~3초에 걸쳐 따라 맑아진다. 멈춘 그리기 · 움직임 줄이기는 바로
    if(waterGoal>=0&&waterShown!==waterGoal){waterShown=dt>0&&!reduced.matches?waterShown+(waterGoal-waterShown)*Math.min(1,dt*1.8):waterGoal;if(Math.abs(waterGoal-waterShown)<.3)waterShown=waterGoal;applyWater(waterShown===waterGoal);}
    renderer.info.reset();
    // 카메라는 물고기 자리를 다 옮긴 뒤에 놓는다(2026-11-11) — 예전엔 이 블록이 물고기보다 먼저 돌아 지난 프레임 자리를 따라가서, 따라가기 확대에서 물고기가 한 프레임씩 늦게 떨렸다.
    //   블록은 그대로 두고 함수로 감싸 아래(자리 · 방향 · 그림자 다음)에서 부른다
    // 사냥 장면 동안은 카메라가 먹이를 따라간다(멀리서 작게 지나가지 않게)
    // 모델을 기다리는 동안(t0 < 0)은 장면이 아직 아니다 — 먹이를 코앞에서 따라가지 않는다
    // 먹이가 사냥꾼의 3분의 1도 안 되면 놓은 뒤에는 돌아가는 사냥꾼을 따라간다 — 가라앉는 조각이 너무 작아 빈 물만 비췄다(범고래가 멸치를 먹은 뒤, 2026-12-28)
    const mealTiny=!!meal&&meal.t0>=0&&(swimmers.get(meal.ghostId)?.length??0)<(swimmers.get(meal.predId)?.length??0)*.34,mealLeft=mealTiny&&mealPose(mealClock(),meal!.style).back>0||!!meal&&meal.t0>=0&&meal.wind>.4&&mealClock()<=0; // 멀리서 쫓아오는 동안도 사냥꾼을 따라간다(먹이 쪽만 비추면 2초 넘게 빈 물이었다)
    const sel=state.editing?undefined:(meal?.bout?.sim&&meal.t0<0?swimmers.get(meal.predId):meal&&meal.t0>=0?swimmers.get((meal.style==="gulp"&&meal.bitesDone>0)||mealLeft?meal.predId:meal.ghostId):undefined)??swimmers.get(state.selectedFish??-1);
    const placeCamera=()=>{
    // 사진 모드의 확대 — 터널 · 돔 안은 시야각으로(걷는 자리 · 고개는 그대로). 밖은 아래에서 거리로(밖의 거리는 시야각에서 다시 재므로 시야각을 바꾸면 상쇄된다)
    // 창 보기(수조 v2, 2026-12-24) [사용자: "진짜 바다를 … 투명하게 보는듯한 느낌"] — 기본 보기는 바다 전체가 아니라 물속 창 하나다. 앞면 바로 밖에서 물기둥 한 폭만 담고(가까운 몸은 크게 · 먼 몸은 작고 물빛에 묻힌다),
    //   옆으로 끌어 둘러본다. '바다 전체 보기'(메뉴 · 꾸미기 중)는 예전 전체 보기 그대로(가로를 다 담고 위에서 내려다본다)
    const over=state.overview!==false;
    const whole=!over||!!state.editing,win=!whole&&!inTunnel&&!inDome;
    {const base=inDome?DOME_FOV:inTunnel?72:win?WIN_FOV:44,fov=photoOn&&inTunnel?base*photoZoom:base;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}}
    // 어항 폭이 화면에 다 들어오는 거리 — 늘린 어항 · 세로 전체 보기에서도 양옆이 잘리지 않는다. 안개도 같이 물러난다
    // 2026-11-14 — 단계마다 수조가 커져(가로 최대 2.9배 × 넓히기 1.5배) 다 담으면 세로 화면에서 물고기가 점이 된다. 카메라는 가로를 크기의 0.4제곱만큼만 담고(6단계 1.44배 — 물러난 만큼 넓어진 게 보인다)
    //   나머지는 옆으로 끌어 둘러본다(panReach). 가만히 두면 천천히 한쪽 끝에서 다른 끝까지 흘러간다. 높이는 다 담는다(세로 끌기는 페이지 스크롤이라)
    // 수조 전체 보기(2026-11-21 [사용자: "수조 전체뷰를 만들어줘 전체적으로 넓게 볼 수 있는 뷰 그게 메인이어야해"]) — 가로를 다(5·wide) 담는다. 앞유리 앞 3·깊이도 더해 앞모서리가 안 잘리게
    const half=Math.tan(camera.fov*Math.PI/360),fitW=(5*wide*1.04)/(half*camera.aspect)+3*deep,fitH=(5.9*tall*1.04)/half+3*deep;
    // 창 거리 — 한가운데(z = 0) 깊이에서 물기둥 높이의 WIN_SPAN 이 담기는 거리. 앞면(3·깊이) 밖 5칸보다 가깝지 않고, 넓은 화면에서도 바다 폭을 넘겨 담지 않는다
    const winD=Math.max(3*deep+5,Math.min(WIN_SPAN*5.9*tall/half,5*wide/(half*camera.aspect)));
    // 자유롭게 보기(2026-11-14) — 두 손가락 · 휠로 당기고 민다(userZoom). 다가간 만큼 옆으로 더 끌 수 있다(panReach 가 camD 로 다시 잰다)
    // 앞유리(z = 3·깊이) 밖에서 본다 — 앞뒤로 늘린 수조에서 카메라가 물속에 들어가지 않게(2026-11-19)
    const camD=Math.max(3*deep+3,(win?winD:clamp(Math.max(fitW,fitH),19,400))*userZoom);
    // 가까이 보기 거리(전체 보기가 아닐 때의 camD) — 해변 가까이 보기는 이 거리로 다가간다(2026-11-23 — 전체 보기에서 camD 가 400 까지 늘어 해변이 멀리 보였다)
    const closeD=Math.max(3*deep+3,clamp(Math.max(5*wideBase*tierX**.4/(half*camera.aspect)+3,5.9*tall/half+3)/tankDisplay(habitatTier,wideBase),19,80)*userZoom);
    // 멀리 물러나도 수조 뒤까지 그린다(예전 끝면 110 은 큰 수조 전체 보기에서 뒷벽을 잘랐다)
    // 전체 보기의 내려다보기 — 가로로 긴 수조는 세로 화면에서 가는 띠가 되고 위아래가 빈다. 그만큼 위에서 비스듬히 내려다봐 바닥(앞뒤 깊이)까지 보이게(디오라마처럼).
    //   수조가 화면보다 가로로 길수록 더 높이(0.08 ~ 0.55 rad). 작은 수조는 거의 정면 그대로. 터널 · 돔 안 · 가까이 보기는 안 함
    // 물가로 다가가면 물 위로 올라온다 — 창 보기는 물속이라 모래사장 위에서 쉬는 몸(펭귄 · 물범 · 곰)이 안 보인다. 옆으로 끌어(또는 저절로 흘러) 물가에 닿으면 카메라가 수면 위로 떠올라 해변을 내려다본다
    let idleRight=1e9; // 저절로 흘러가는 끝 — 물가로 떠오르기 시작하는 자리 앞까지만
    const shoreK=win&&habitat?.beachRest?(()=>{const hw=camD*half*camera.aspect,sxW=habitat.shoreX?habitat.shoreX(tallY(5.56,tall),0):3.2*wide,t=clamp((pan-(sxW-hw*1.5))/(hw*1.2),0,1);idleRight=sxW-hw*1.5;return t*t*(3-2*t);})():0;
    const overEl=win?(habitat?.beachRest?WIN_EL_BEACH+(WIN_EL_SHORE-WIN_EL_BEACH)*shoreK:WIN_EL):!inTunnel&&!inDome?clamp(.5*(1-camera.aspect*(11.8*tall)/(10*wide)),habitat?.beachRest?BEACH_OVER_EL:.08,.55):0; // 모래사장이 있으면 해변 윗면(물 위)이 보이게 조금 더 내려다본다 — 수평에 가까우면 앞 절벽이 쉬는 펭귄 · 물범을 가린다
    overK=dt>0?overK+(1-overK)*Math.min(1,dt*2):1;
    // 수조 칸의 모양 — 화면 비율과 상관없이 정한다(화면이 이 값으로 칸을 바꾸면 위의 내려다보기 각이 바뀌니 둘이 서로를 흔들지 않게). 0.3 rad 내려다볼 때의 앞모습 + 여유
    if(!inTunnel&&!inDome){const r=win?WIN_SHAPE:(10*wide*1.04)/((11.8*tall*Math.cos(.3)+6*deep*Math.sin(.3))*1.08*(habitat?.beachRest?OVER_TALL:1));if(Math.abs(r-shapeSent)>.02){shapeSent=r;events.shape?.(r);}}
    {const far=Math.max(habitat?.sea.shore?SEA_FAR:110,camD+(4+SEA_EXT.z)*deep+40);if(Math.abs(camera.far-far)>1){camera.far=far;camera.updateProjectionMatrix();}}
    {const beachRightW=(habitat?.beachRest?.right??5)*wide;panReach=Math.max(0,5*wide+.3-camD*half*camera.aspect*.96);panRight=Math.max(panReach,beachRightW+.6-camD*half*camera.aspect*.96);panPerPx=2*camD*half*camera.aspect/Math.max(1,canvas.clientWidth);}
    // 해변 보기(2026-12-30) — 끌면 해변을 따라 옆으로 걷는다(pan 이 곧 보는 자리의 x). 들어올 때 물가 앞에 서고, 나가면 보던 바다로 돌아간다
    const beachNow=!!state.beach&&!state.editing&&!inTunnel&&!inDome&&!!habitat?.beachRest,beachT=beachTall(camera.aspect),beachD=clamp((1.35-BEACH_TALL.span*beachT)*wide/(half*Math.min(1.15,camera.aspect))*userZoom,8,90);let beachZ=0;
    if(beachNow&&habitat?.beachRest){beachZ=3*deep*BEACH_REST_FRONT*.27;beachFz=beachZ-BEACH_TALL.back*beachT;const sx=habitat.shoreX?habitat.shoreX(tallY(5.56,tall),beachZ):3.2*wide,rx=(habitat.beachRest.right??habitat.beachRest.x)*wide,home=Math.min(sx+1.2*wide,(sx+rx)*.5);
      panReach=-(home-1.8*wide);panRight=Math.max(home,rx-.8*wide);panPerPx=2*beachD*half*camera.aspect/Math.max(1,canvas.clientWidth);const enter=beachPan===null;if(beachPan===null){beachPan=pan;pan=home;}if(enter){beachMeet(home);pan=clamp(pan,-panReach,panRight);}}
    else if(beachPan!==null){pan=beachPan;beachPan=null;}
    if(events.shore&&Math.abs(elapsed-newsAt)>SHORE_EVERY){newsAt=elapsed;shoreTell(beachNow&&!sel&&!photoOn);}
    // 홈 화면 수조 — 물속에 볼만한 몸이 안 보일 때만 다가간다(herolook.ts). 손을 대면 그 자리에 멈추고 8초 뒤 이어 간다
    const heroCan=!!state.hero&&win&&!state.beach&&!photoOn&&!reduced.matches,heroLive=heroCan&&dt>0&&!start&&!sel&&!meal&&elapsed-lastTouch>8,panWas=pan;
    if(!heroCan){if(hero.on||hero.k>0){heroDrop(hero);if(dt>0)heroMove(hero,heroView,dt);else hero.k=0;}}
    else if(userZoom!==1)heroDrop(hero); // 사용자가 정한 배율이 이긴다 — 보던 거리 · 높이는 그대로 두고 더는 다가가거나 물러나지 않는다(처음 화면으로 돌리면 다시 켜진다)
    else if(heroLive){
      heroView.x=pan;heroView.y=tallY((habitat?.beachRest?WIN_LOOK_BEACH:WIN_LOOK)-(tunnel||dome?HALL_LOOK:0),tall);heroView.camD=camD;heroView.half=half;heroView.aspect=camera.aspect;heroView.reach=5*wide+.3;heroView.right=idleRight;heroView.floor=WORLD.floor;heroView.top=tallY(4.4,tall);
      hero.x=pan;hero.ask+=dt;
      if(hero.ask>=HERO_ASK_S&&(elapsed>12||(announced&&dressed()))){const n=putBodies(hero.ask);
        heroThink(hero,heroBodies,n,heroView,hero.ask);hero.ask=0;}
      heroMove(hero,heroView,dt);if(hero.on)pan=hero.x;
    }
    {const more=(1-hero.r)*hero.k*camD*half*camera.aspect*.96;panReach+=more;panRight+=more;panPerPx*=1-(1-hero.r)*hero.k;}
    if(dt>0&&!start&&!sel&&!beachNow&&!reduced.matches&&!hero.on&&(panReach>0||panRight>0)&&elapsed-lastTouch>8){
      // 저절로 흘러가는 건 물속에서만(2026-12-24 수조 v2) — 넓어진 바다에선 흐름의 가운데가 물가 쪽이라, 수조를 열고 20초 뒤부터 2분 가까이 물 위 해변만 보였다.
      //   해변은 끌어서 · 메뉴로 간다. 끌어서 물가에 가 있으면(pan 이 그 끝을 넘었으면) 끌어당기지 않고 그대로 둔다
      const R=Math.min(panRight,Math.max(-panReach,idleRight)),mid=(R-panReach)*.5,span=(R+panReach)*.5;
      if(pan<=R+.05){
        // 수조 화면은 물고기가 있는 쪽으로(herolook 의 gaze) — 홈 화면은 예전 왕복 그대로(다가가기가 따로 있다)
        if(!state.hero&&win){if(Math.abs(gaze.x-pan)>.05){gaze.x=pan;gaze.vx=0;gaze.on=false;gaze.ask=GAZE_ASK_S;}
          gaze.ask+=dt;heroView.x=pan;heroView.y=tallY((habitat?.beachRest?WIN_LOOK_BEACH:WIN_LOOK)-(tunnel||dome?HALL_LOOK:0),tall);heroView.camD=camD;heroView.half=half;heroView.aspect=camera.aspect;heroView.reach=5*wide+.3;heroView.right=idleRight;heroView.floor=WORLD.floor;heroView.top=tallY(4.9,tall);
          if(gaze.ask>=GAZE_ASK_S){const n=putBodies(gaze.ask);gazeThink(gaze,heroBodies,n,heroView,-panReach,R,gaze.ask);gaze.ask=0;}
          gazeMove(gaze,heroView,dt);pan=clamp(gaze.x,-panReach,R);gaze.x=pan;}
        else pan+=(mid+span*.85*Math.sin(elapsed*.03)-pan)*Math.min(1,dt*.35);}
      if(hero.used)pan=clamp(pan,panWas-.5*dt,panWas+.5*dt);} // 다가갔다 물러난 뒤엔 흐름으로 돌아가는 것도 천천히
    pan=clamp(pan,-panReach,panRight);const camX=pan;
    // 깊이 안개 — 수조는 camD±3 에 있다. 예전 camD+1 ~ +19 는 뒤쪽에도 11% 밖에 안 걸려 깊이가 안 보였다
    // 고른 물고기 따라가기(2026-11-10) — 물고기를 누르면 카메라가 천천히 다가가 따라간다. 수조 전체에선 구피가 몇 픽셀이라 무엇을 골랐는지 안 보였다.
    // 멈춘 그리기(draw(0) — 움직임 줄이기 · 숨김)에선 바로 그 자리로
    // 해변 보기(2026-11-18 [사용자: "해변을 사용자가 더 편하게 볼 수 있게"]) — 물고기를 고르지 않았으면 모래사장 물가로 다가가 수면 위에서 내려다본다
    const beachOn=!sel&&beachNow;
    const goal=sel||beachOn?1:0;
    // 깊은 수조(10 · 11단계 깊이 2.4배)는 물고기가 앞뒤 ±6.6 까지 간다 — ±2.4 로 자르면 뒤쪽 물고기 대신 빈 물을 따라갔다. 수조 앞뒤 끝(3·깊이)에서 조금 안쪽까지
    const zReach=3*deep-.6;
    focusK=dt>0?focusK+(goal-focusK)*Math.min(1,dt*2.2):goal;habitat?.setNear(focusK);
    const selBreach=sel?breaches.get(sel.root.userData.id):undefined;
    // 2026-11-17 — 바위 · 모래사장(수면 위)에서 쉬는 포유류를 고르면 예전엔 4.6 까지만 봐서 그 아래 물속을 봤다
    // 2026-12-04 — 바닥의 작은 몸(게 · 박쥐물고기)은 보는 높이가 모래 위 0.8 에서 막혀 화면 아래 끝에 걸렸다. 몸이 작을수록 낮게 본다
    if(sel){focusGoal.copy(sel.root.position);const standUp=(sel.course.upright??0)*shownLength(sel)*.38;focusGoal.x=clamp(focusGoal.x,-4.7*wide,habitat?.beachRest?.right?habitat.beachRest.right*wide:4.7*wide);focusGoal.y=clamp(focusGoal.y+standUp,WORLD.floor+.42+.38*Math.min(1,shownLength(sel)/2.5),selBreach?(selBreach.plan.surface+selBreach.plan.peak)/2:Math.max(tallY(4.6,tall),Math.min(sel.root.position.y+.15+standUp,tallY(5.56,tall)+1.6*tall)));focusGoal.z=clamp(focusGoal.z,-zReach,zReach);focusLen=shownLength(sel);}
    if(beachOn){focusGoal.set(pan,tallY(5.56,tall)-.6+BEACH_TALL.up*beachT,beachZ-BEACH_TALL.back*beachT);focusLen=closeD*.55/3.4;}
    beachK=dt>0?beachK+((beachOn?1:0)-beachK)*Math.min(1,dt*1.8):beachOn?1:0;
    {const up=(sel&&!state.editing&&sel.root.position.y>tallY(4.4,tall))||beachOn?1:0;aboveK=dt>0?aboveK+(up-aboveK)*Math.min(1,dt*1.8):up;}
    // 사냥 장면 — 먹이 한 마리가 아니라 사냥꾼의 입과 먹이의 가운데를, 둘이 다 들어오는 거리에서, 둘을 잇는 선의 옆에서(hunt.ts 의 huntShot)
    let shotAng:number|null=null,shotElev=0;
    if(meal&&meal.t0>=0&&!meal.bout?.sim&&!mealLeft&&mealPredS&&mealGhost&&!state.editing){const Pp=mealPredS.root.position,G=mealGhost.root.position,r=mealPredS.length*mouthReach(mealPredS.family);mealFwd.set(1,0,0).applyQuaternion(mealPredS.root.quaternion);
      const sh=huntShot(Pp.x+mealFwd.x*r,Pp.y+mealFwd.y*r,Pp.z+mealFwd.z*r,G.x,G.y,G.z,mealPredS.length,mealGhost.length,angle,2*half*camera.aspect);
      focusGoal.set(clamp(sh.x,-4.2*wide,4.2*wide),clamp(sh.y,WORLD.floor+.8,tallY(4.6,tall)),clamp(sh.z,-zReach,zReach));focusLen=sh.dist/3.4;
      // 가리는 것 비키기 — 장면 둘이 아닌 물고기(구)와 장식 · 바위(기둥) 사이로 시선이 지나는 각을 고른다(예전엔 곁의 대문어 · 난파선이 화면을 통째로 막기도 했다)
      fillBlockers(undefined);
      // 물고 나면 자리를 굳힌다 — 곁을 지나는 물고기 하나에 뜯는 도중 카메라가 반대편으로 넘어갔다
      meal.camPick=meal.bitesDone>0&&meal.camPick?meal.camPick:clearShot(focusGoal.x,focusGoal.y,focusGoal.z,sh.dist,sh.dist*(.07+1/Math.max(1,camD)),sh.angle,meal.camPick,mealBlockers);shotAng=meal.camPick.angle;shotElev=meal.camPick.elev;}
    // 싸움 — 두 몸의 머리 끝 · 꼬리 끝이 다 들어오는 거리에서. 돌며 싸우는 둘을 따라 카메라까지 돌면 어지럽다 — 천천히만 돈다
    else if(meal?.bout?.sim&&!mealLeft&&mealPredS&&mealGhost&&!state.editing){const bt=meal.bout,f=boutFrame(bt,2*half*camera.aspect,2*half,angle,dt);
      focusGoal.set(clamp(f.x,-4.4*wide,4.4*wide),clamp(f.y,WORLD.floor+.8,tallY(4.8,tall)),clamp(f.z,-zReach,zReach));focusLen=f.dist/3.4;
      fillBlockers(undefined);meal.camPick=clearShot(focusGoal.x,focusGoal.y,focusGoal.z,f.dist,f.dist*(.05+1/Math.max(1,camD)),f.angle,meal.camPick,mealBlockers);const o=openShot(focusGoal.x,focusGoal.y,focusGoal.z,f.dist,f.dist*(.05+1/Math.max(1,camD)),meal.camPick);meal.camPick=o;shotAng=o.angle;shotElev=o.elev;}
    // 고른 물고기 따라가기도 가리는 것을 비킨다(2026-11-12) — 광어 · 가오리 같은 바닥 물고기는 앞의 대문어 · 바닥 장식에 가려 통째로 안 보였다.
    //   기준은 사용자가 끈 각(angle) — 끌면 그 각에서 다시 고른다(예전 자리를 붙들면 끌어도 안 돌았다). 터널 · 돔은 보는 곳이 정해져 있어 안 한다
    else if(sel&&!state.editing&&!inTunnel&&!inDome){
      const nd=Math.min(camD*.65,Math.max(3.6,focusLen*3.4))*(selBreach?1.55:1);if(Math.abs(angle-followBase)>.02){followPick=null;followBase=angle;}
      fillBlockers(sel);followPick=clearShot(focusGoal.x,focusGoal.y,focusGoal.z,nd,(1+pitch*10)*nd/camD,angle,followPick,mealBlockers);shotAng=followPick.angle;shotElev=followPick.elev;}
    else followPick=null;
    // 초점은 여기서 따라간다(2026-12-29) — 위의 '둘의 가운데'를 정하기 전에 따라가서, 사냥 장면이 늘 먹이 한 마리만 따라다니고 사냥꾼이 화면 밖으로 잘렸다
    focusLook.lerp(focusGoal,dt>0?Math.min(1,dt*3.5):1);
    mealK=dt>0?mealK+((shotAng!==null?1:0)-mealK)*Math.min(1,dt*1.6):shotAng!==null?1:0;
    if(shotAng!==null){mealAng=dt>0?mealAng+(shotAng-mealAng)*Math.min(1,dt*2):shotAng;mealElev=dt>0?mealElev+(shotElev-mealElev)*Math.min(1,dt*2):shotElev;}
    // 자유롭게 보기 — 넓은 좌우 회전(자유 시점일 땐 ±2.75 rad ≈ ±158°까지 자유롭게, 기본 모드도 ±1.45 rad까지 넉넉히)
    if(!inTunnel&&!inDome){const lim=state.freeCam?2.75:Math.min(1.45,Math.atan((5*wide)/(3*deep))*1.18,Math.acos(clamp((3*deep+1.2)/Math.max(1,camD),-1,1)));angle=clamp(angle,-lim,lim);}
    const seen=state.freeCam?angle:angle*(1-beachK),camA=seen+(mealAng-seen)*mealK-beachK*BEACH_VIEW_YAW; // 해변 보기에서 끌기는 옆 이동이라 몸을 돌리지 않는다('자유롭게 보기'면 돈다)
    const near0=Math.min(camD*(shotAng!==null&&meal&&!mealLeft?(meal.bout?1.5:.9):.65),Math.max(3.6,focusLen*3.4)),near=near0+(beachD-near0)*beachK*(1-mealK);let dist=camD+(near-camD)*focusK;const heroK=hero.k*(1-focusK);if(heroK>0){const q=1-(1-hero.r)*heroK,lim=Math.min(dist,Math.max(3*deep+3,winD)*q*.6);dist=Math.max(lim,dist-camD*(1-q));} // 다가간 채 손으로 확대하면 그 거리의 0.6배까지만 — 동물이 화면을 덮지 않게
    // 사진 모드 확대(밖) — 앞유리 안으로는 못 들어간다(photo.ts photoDistance). 안개도 이 거리를 따라간다
    if(photoOn&&!inTunnel)dist=photoDistance({dist,zoom:photoZoom,angle:camA,deep,following:focusK>.5});
    lookAt.set(camX,tallY(win?(habitat?.beachRest?WIN_LOOK_BEACH+(WIN_LOOK_SHORE-WIN_LOOK_BEACH)*shoreK:WIN_LOOK)-(tunnel||dome?HALL_LOOK*(1-shoreK):0):habitat?.beachRest?-.1+(OVER_LOOK+.1)*clamp((userZoom-.45)/.55,0,1):-.1,tall),0).lerp(focusLook,focusK);
    if(heroK>0){lookAt.y+=(hero.y-lookAt.y)*heroK;lookAt.z+=(hero.z-lookAt.z)*heroK;}
    // 안개 끝은 늘린 깊이만큼 뒤로(2026-11-23) — 앞뒤로 늘린 수조는 뒤쪽 최대 37% 가 안개 색에 묻혀 그쪽 물고기가 사라졌다. 깊이 1 이면 예전 그대로
    if(scene.fog instanceof T.Fog){scene.fog.near=dist-2;scene.fog.far=dist+9+3*Math.max(0,deep-1);}
    const scale=dist/camD;
    if(inDome){
      // 돔 안 — 가운데에 서서 천천히 한 바퀴 둘러보고(1바퀴 약 5분), 끌면 그쪽으로 돈다. 물고기를 고르면 그쪽을 본다
      const eye=WORLD.floor+DOME_EYE,yaw=domeYaw+elapsed*.021,up=DOME_UP+pitch*(pitch<0?DOME_DOWN:3.2);
      camera.position.set(0,eye,0);
      lookAt.set(Math.sin(yaw)*10,eye+Math.tan(up)*10,-Math.cos(yaw)*10).lerp(focusLook,focusK*.85);
      if(scene.fog instanceof T.Fog){scene.fog.near=3;scene.fog.far=12+6*deep;}
    }else if(inTunnel){
      // 터널 안 — 천천히 오가며 걷고, 끌면 고개를 돌린다(좌우 · 위아래). 물고기를 고르면 그쪽을 올려다본다
      const span=tunnelSpan(deep),eye=WORLD.floor+1.8,len=span.front-span.back-3.2;
      const walkZ=span.front-1.2-(.5-.5*Math.cos(elapsed*.028))*len;
      const yaw=angle*2.6,up=TUNNEL_UP+pitch*(pitch<0?TUNNEL_DOWN:3.2);
      camera.position.set(0,eye,walkZ);
      lookAt.set(Math.sin(yaw)*10,eye+Math.tan(up)*10,walkZ-Math.cos(yaw)*10).lerp(focusLook,focusK*.85);
      if(scene.fog instanceof T.Fog){scene.fog.near=3;scene.fog.far=12+6*deep;}
    }else{const el=mealK*mealElev+aboveK*ABOVE_ELEV+beachK*(BEACH_VIEW_ELEV+BEACH_TALL.elev*beachT-ABOVE_ELEV)+overK*overEl*(1-focusK)*(1-beachK)*(1-mealK),ce=Math.cos(el);camera.position.set(lookAt.x+Math.sin(camA)*camD*scale*ce, lookAt.y+(1+pitch*10)*scale+(meal&&meal.t0>=0?mealK*dist*.07:0)+Math.sin(el)*dist,lookAt.z+Math.cos(camA)*camD*scale*ce);
      // 두 몸을 보는 장면은 앞유리 아래(바닥 밖의 검은 곳)가 화면에 안 들어오게 카메라와 보는 곳을 같이 올린다
      if(meal&&mealK>.01){const out=camera.position.z-3*deep;if(out>0){const c=camera.position,L=Math.max(.01,c.distanceTo(lookAt)),fx=(lookAt.x-c.x)/L,fy=(lookAt.y-c.y)/L,fz=(lookAt.z-c.z)/L,h=Math.max(.01,Math.hypot(fx,fz));let up=0;
        // 화면 아래 가운데와 두 모서리의 시선이 앞유리를 지나는 높이 — 비스듬히 볼 때는 모서리가 먼저 바닥 밖으로 나간다
        for(const k of[-1,0,1]){const dy=fy-h*half,dz=fz+fy*fz/h*half+k*half*camera.aspect*fx/h;if(dz<-.12)up=Math.max(up,WORLD.floor+.15-(c.y+out/-dz*dy));}
        up=Math.min(up,L*.45);if(up>0){lookAt.y+=up*mealK;camera.position.y+=up*mealK;}}
        if(meal.bout?.sim){const over=camera.position.y-(waterTop()-.45);if(over>0)camera.position.y-=over*mealK;}}
      } // 사냥 장면은 조금 위에서 — 바닥 장식 너머로
    // 사냥꾼 시점(다시 보기) — 사냥꾼 눈 자리(머리 옆)에서 먹이를 본다. 사냥꾼의 주둥이 · 벌어지는 턱이 화면 한쪽에 걸린다
    // 시점으로 들어가고 나올 때 부드럽게(povK) — 예전엔 장면이 끝나는 순간 카메라가 밖으로 툭 튀었다
    // 사냥꾼이 제 길로 돌아가기 시작하면(back) 시점에서 빠진다 — 돌아가는 길이 빨라(초당 10 칸 남짓) 카메라가 못 따라가 빈 물만 보였다
    const povGoal=meal&&meal.pov&&meal.t0>=0&&mealPredS&&!state.editing&&povBack<.05?1:0;
    povK=dt>0?povK+(povGoal-povK)*Math.min(1,dt*2.5):povGoal;
    if(povGoal&&mealPredS){const P=mealPredS.root.position,L=mealPredS.length;povFwd.set(1,0,0).applyQuaternion(mealPredS.root.quaternion);povFwd.y*=.5;povFwd.normalize();
      // 옆 눈 자리 — 머리 옆(아가미 높이)에서 앞을 본다. 위에서 보면 먹이가 주둥이 밑에 가렸다. 옆은 장면을 연 때 카메라가 있던 쪽으로 굳힌다
      if(!povOn){povSide.set(-povFwd.z,0,povFwd.x);if(povSide.lengthSq()<1e-6)povSide.set(1,0,0);if(povSide.dot(camera.position.clone().sub(P))<0)povSide.negate();}
      else{const hl=Math.hypot(povFwd.x,povFwd.z);
        // 거의 곧게 위아래를 보면(수면의 먹이를 덮칠 때) 옆 방향이 0 에 가까워 카메라가 몸속으로 들어갔다 — 그땐 옆 방향을 그대로 둔다
        if(hl>.35){const sd=Math.sign(povSide.x*-povFwd.z+povSide.z*povFwd.x)||1;povSide.set(-povFwd.z*sd/hl,0,povFwd.x*sd/hl);}}
      povSide.normalize();
      // 몸 굵기를 한 번 잰다 — 몸길이로만 띄우면 넓적한 메기 · 문어는 카메라가 몸속에 들어가 아무것도 안 보였다
      if(!povOn){povBox.setFromObject(mealPredS.root);povBox.getSize(povSize);povR=Math.max(povSize.y,Math.min(povSize.x,povSize.z))*.5;}
      // 어깨 너머로 넓게(2026-11-13) — 사냥꾼 몸 · 먹이가 다 들어오는 거리만큼 뒤 · 옆 · 조금 위로 물러난다(hunt.ts replayShot)
      const swallowed=meal!.style==="gulp"&&meal!.bitesDone>0;
      const shotAt=(turn:number)=>{const c=Math.cos(turn),s=Math.sin(turn);return replayShot({p:P,fwd:povFwd,side:{x:povSide.x*c-povSide.z*s,y:0,z:povSide.x*s+povSide.z*c},len:L,r:povR,prey:mealGhost&&!swallowed?mealGhost.root.position:null,fov:camera.fov,aspect:camera.aspect,halfW:5*wide-.35,top:tallY(4.3,tall),floor:WORLD.floor+.6,back:-3*deep+.5,front:inDome?3*deep-.3:undefined});}; // 돔 안 — 앞 바다 그림 벽(3·깊이+0.08) 너머로 나가면 그 판만 보였다
      // 멀리 물러나니 카메라와 장면 사이를 지나는 다른 물고기 · 장식이 화면을 막았다(디스커스가 상어를 통째로 가렸다) — 옆에서 ±30° · ±57° 돌린 자리 중 덜 가린 곳.
      // 물고 나면 자리를 굳히고, 지금 자리보다 한참(0.6) 나을 때만 옮긴다(곁을 지나는 물고기 하나에 넘어가지 않게 — 평소 사냥 카메라 clearShot 과 같은 문턱)
      if(!povOn)povTurn=0;
      if(!(meal!.bitesDone>0)){let best=povTurn,bs=Infinity,cur=Infinity;for(const d of [0,-.5,.5,-1,1]){const t=shotAt(d),sc=blockedBy(t.eye.x,t.eye.y,t.eye.z,t.target.x,t.target.y,t.target.z,mealBlockers)+Math.abs(d)*.15;if(d===povTurn)cur=sc;if(sc<bs-1e-9){bs=sc;best=d;}}if(cur>bs+.6)povTurn=best;}
      const shot=shotAt(povTurn);
      povDist=shot.dist;povEye.set(shot.eye.x,shot.eye.y,shot.eye.z);povTarget.set(shot.target.x,shot.target.y,shot.target.z);
      // 너무 올려다보지 않는다(30° 까지) — 수면 · 뚜껑 유리를 보던 프레임이 있었다
      {const hd=Math.hypot(povTarget.x-povEye.x,povTarget.z-povEye.z);povTarget.y=Math.min(povTarget.y,povEye.y+hd*.58);}
      if(!povOn||dt===0){povCam.copy(povEye);povLook.copy(povTarget);povOn=true;}
      else{povCam.lerp(povEye,Math.min(1,dt*7));povLook.lerp(povTarget,Math.min(1,dt*6));}}
    // 빠져나오는 동안엔 돌아가는 사냥꾼을 눈으로 따라간다 — 멈춘 곳을 계속 보면 빈 물만 지나갔다
    if(!povGoal&&povK>.002&&dt>0&&mealPredS)povLook.lerp(mealPredS.root.position,Math.min(1,dt*5));
    if(povK>.002){camera.position.lerp(povCam,povK);lookAt.lerp(povLook,povK);
      if(scene.fog instanceof T.Fog){scene.fog.near+=(povDist*.35-scene.fog.near)*povK;scene.fog.far+=(povDist+9+4*deep-scene.fog.far)*povK;}} // 안개도 물러난 거리만큼 — 예전 값(0.6 ~ 11)이면 넓게 본 장면 끝이 물빛에 묻혔다
    // 탁한 물 — 안개가 더 가까이서 시작해 더 빨리 짙어진다(멀리 있는 물고기 · 장식이 물빛에 묻힌다). 위 세 갈래(밖 · 돔 · 터널)가 정한 거리를 줄인다
    if(murkK>.001&&scene.fog instanceof T.Fog){const f=scene.fog,span=f.far-f.near;f.near=Math.max(.5,f.near-1.5*murkK);f.far=f.near+span*(1-.45*murkK);}
    // 뜯는 순간 화면이 흔들린다(0.3초) — 움직임 줄이기면 없음
    {const k=Math.max(0,1-(elapsed-shakeAt)/.3);if(k>0&&!reduced.matches){camera.position.x+=Math.sin(elapsed*90)*.09*k;camera.position.y+=Math.cos(elapsed*77)*.07*k;}}
    // 개발 전용 — 같은 자리에서 전후를 견준다(host.__aquaEye([눈 x,y,z],[보는 곳 x,y,z]) · 인자 없이 부르면 풀린다)
    if(devEye){camera.position.fromArray(devEye[0]);lookAt.fromArray(devEye[1]);if(scene.fog instanceof T.Fog){const d=camera.position.distanceTo(lookAt);scene.fog.near=d-2;scene.fog.far=d+12+4*deep;}}
    // 물속 거리 안개는 후처리가 건다(post 의 seaHaze — 물속을 지난 거리만큼, 그 높이의 물빛으로). 재질 안개까지 걸면 두 번 묻힌다 — 터널 · 돔 안에서만 재질 안개를 쓴다
    if(!inTunnel&&!inDome&&scene.fog instanceof T.Fog){scene.fog.near=camera.far*4;scene.fog.far=camera.far*8;}
    camera.lookAt(lookAt);camera.updateMatrixWorld();
    // 피가 퍼진 물 — 물빛(안개)이 붉게 물들었다가 천천히 가신다
    bloodLevel=Math.max(0,bloodLevel-dt*.12);
    if(scene.fog instanceof T.Fog)scene.fog.color.copy(fogBase).lerp(BLOOD_FOG,bloodLevel*.045);
    };
    WATER_LIGHT.aquaTime.value=elapsed;
    // 물이 찬 상자(2026-12-05) — 후처리가 깊이로 물속 거리 · 수면을 그리고, 재질은 깊이로 빛 그물을 흐린다. 수조를 늘리면 따라간다
    if(habitat){const sk=`${wide},${deep},${tall},${murkK.toFixed(3)},${waterTheme.getHexString()},${waterTopC.getHexString()},${inTunnel},${inDome}`;
      if(sk!==seaKey){seaKey=sk;const top=tallY(habitat.sea.top,tall);WATER_LIGHT.aquaTop.value=top;WATER_LIGHT.aquaFloorY.value=WORLD.floor;
        seaDeep.copy(waterTheme).multiplyScalar(.55).lerp(ALGAE,murkK*.5);seaShallow.copy(waterTopC).lerp(ALGAE,murkK*.4);habitat.setSeaColors(seaDeep,seaShallow);
        postNow.setSea({halfX:5*wide,halfZ:3*deep,floor:WORLD.floor-.4,top,deep:seaDeep,shallow:seaShallow,loss:habitat.sea.loss,shore:habitat.sea.shore,air:inDome?DOME_R+.4:inTunnel?TUNNEL_R+.3:0,haze:inDome||inTunnel?0:Math.max((6+SEA_EXT.z)*deep,SEA_HAZE_MIN),ext:[SEA_EXT.x*wide,(habitat.sea.shore?10:SEA_EXT.x)*wide,SEA_EXT.z*deep]});}}
    // 1) 이번 프레임 길 → 늘리기 → 겹침 밀기 → 모래에 앉히기(fishstep.ts — 테스트와 같은 식)
    motion.feed=motion.feed&&elapsed-motion.feed.t<40?motion.feed:null;
    // 계절 헤엄 빠르기(2026-11-18, aquaevent.swimPaceAt) — 물고기 길은 수조 시계(elapsed)가 아니라 물고기 시계(fishT)로 계산한다.
    //   fishT 는 dt × 빠르기를 쌓아 가므로 빠르기가 바뀌어도 자리가 이어진다(elapsed × 빠르기는 바뀌는 순간 길이 통째로 다른 시각으로 뛴다).
    //   사냥 장면 · 놀람 · 뛰어오르기 · 먹이 알갱이는 elapsed 그대로 — 이번 프레임 길이 낸 자리(motion.positions)를 받아 쓰므로 어느 시계든 맞물린다.
    //   빠르기는 30초마다 다시 읽는다(하루에 0.6% 안쪽으로만 바뀐다). 멈춘 그리기(dt 0 — 움직임 줄이기 · 꾸미기 · 사진)는 시계가 서 있다
    if(dt>0){if(paceAt<0||elapsed-paceAt>=30){paceAt=elapsed;pace=paceDev>0?paceDev:swimPaceAt(gameClock());}fishT+=dt*pace;}
    // 먹이는 실제 초로 — 알갱이(food.ts)가 실제 초로 가라앉고 사라지므로, 길 함수가 보는 먹이 시각을 '지금 물고기 시계 − 먹이 준 뒤 실제 초'로 옮긴다(길의 tau = 실제 초)
    const fishFeed=motion.feed?(feedShift.t=fishT-(elapsed-motion.feed.t),feedShift.x=motion.feed.x,feedShift):null;
    guestTick(dt);
    // 모래사장(8단계부터) — 물고기는 물가 안쪽, 포유류는 모래사장에서 쉰다(fishstep 이 buffers 에서 읽는다)
    motion.shore=habitat?.shoreX;motion.beach=habitat?.beachRest?{x:habitat.beachRest.x*wide,z:3*deep*BEACH_REST_FRONT,r:2,h:habitat.beachRest.top-WORLD.floor,kind:"beach",maxX:(habitat.beachRest.right??5)*wide}:undefined;
    // 특기로 머무는 물고기는 제 길의 시간을 늦췄다가 따라잡는다(gimmicks.ts 의 pathLag)
    for(const[id,m]of swimmers){const f=m as unknown as StepFish,own=!m.visit&&id>=0,fc=gimForced.get(id),plan=tripPlan(id,m);f.lag=own?pathLag(id,m.family,fishT,fc,plan)+sleepLag(id,m.family,fishT,wakes.get(id))+standLag(id,dt):0;f.haulLag=own&&plan?forcedLag(m.family,fishT,fc):0;}
    stepFish(swimmers,schools,id=>swimmers.get(id)?.length,fishT,dt,{wide,tall,deep,heightAt,obstacles:motion.obstacles,feed:fishFeed,hall:motion.hall},motion);
    // 순서가 바뀐 뒤 첫 프레임 — 지난 화면 자리와 새 길의 차이를 남기고 1초에 걸쳐 줄인다(relayoutMotion). 멈춘 그리기 · 움직임 줄이기는 바로 새 자리
    if(hand.armed){hand.armed=false;hand.left=0;if(dt>0&&!reduced.matches){const n=Math.min(motion.count,hand.has.length);for(let j=0;j<n;j++)for(let c=0;c<3;c++)hand.d[j*3+c]=hand.has[j]?hand.from[j*3+c]-motion.positions[j*3+c]:0;hand.left=1;}}
    if(hand.left>0){hand.left=dt>0?Math.max(0,hand.left-dt/HANDOFF_S):0;const w=hand.left*hand.left*(3-2*hand.left),n=Math.min(motion.count,hand.has.length)*3;for(let j=0;j<n;j++)motion.positions[j]+=hand.d[j]*w;}
    // 사냥꾼 곁의 작은 물고기는 달아나고 사냥꾼은 다가간다(hunt.ts — 길 위의 보정만)
    // 사냥 장면의 둘은 빼고(busy) — 다른 사냥꾼이 장면 속 먹이에 몰려들지 않게
    if(motion.busy.length<motion.count)motion.busy=new Uint8Array(Math.max(1,motion.count));motion.busy.fill(0);
    if(breaches.size){let j=0;for(const id of swimmers.keys()){if(activeBreach(id)&&j<motion.count)motion.busy[j]=1;j++;}}
    if(meal&&meal.t0>=0||homing.size){let j=0;for(const id of swimmers.keys()){if(meal&&meal.t0>=0&&(id===meal.predId||id===meal.ghostId)||homing.has(id))motion.busy[j]=1;j++;}}
    // 행사 손님은 쫓지도 쫓기지도 않는다(huntPass 가 busy 를 건너뛴다 — 사냥꾼이 다가가지 않고, 손님 곁 물고기도 달아나지 않는다)
    if(guest){let j=0;for(const id of swimmers.keys()){if(id===GUEST_ID)motion.busy[j]=1;j++;}}
    // 해변 · 바위 위에 올라와 있는 개체는 물속 사냥꾼/먹잇감 회피(huntPass)로 허공에 뜨지 않게 건너뛴다
    {let j=0;for(const m of swimmers.values()){const sw=(m as unknown as StepFish).swim;if((sw?.quad||sw?.haul&&!sw.float&&(sw.rest>.35||(m.course.land??0)>.3||(m.course.pass??0)>.6))&&j<motion.count)motion.busy[j]=1;j++;}}
    // 장면이 벌어지는 자리 둘레의 다른 물고기는 비켜난다(물기 전엔 먹이 자리, 문 뒤엔 입 자리 — 지난 프레임 값)
    let scare:{x:number;y:number;z:number;r:number}|undefined;
    if(meal&&meal.t0>=0){const pr=swimmers.get(meal.predId),bit=meal.bitesDone>0;if(pr){huntScare.x=bit?meal.mx:meal.bx;huntScare.y=bit?meal.my:meal.by;huntScare.z=bit?meal.mz:meal.bz;huntScare.r=pr.length*1.2+1.5;scare=huntScare;}}
    if(motion.count>1&&motion.preds.length>=motion.count){
      huntPass(motion.positions,motion.lengths,motion.preds,motion.flee,motion.count,dt,motion.pinned,motion.fear,motion.busy,scare);
      // 사냥/도주 보정(huntPass)이 물고기를 해변 경사 뒤로 밀지 않게 물가(shoreX)와 바닥 위로 지킨다(2026-12-02)
      if(habitat?.shoreX){let j=0;for(const m of swimmers.values()){if(j>=motion.count)break;const sw=(m as unknown as StepFish).swim;if(!sw?.quad&&!(sw?.haul&&!sw.float&&(sw.rest>.01||(m.course.land??0)>.01||(m.course.pass??0)>.01))){const k=j*3,L=motion.lengths[j],mx=5*wide-.1-L/2,mz=3*deep-.1-L/2;const x0=motion.positions[k],y0=motion.positions[k+1],z0=clamp(motion.positions[k+2],-mz,mz);const lim=Math.min(mx,habitat.shoreX(y0-L*.2,z0)-L*.45);const x1=clamp(x0,-mx,lim),y1=Math.max(y0,heightAt(x1,z0)+L*.06);if(x1!==x0){motion.flee[k]+=x1-x0;motion.positions[k]=x1;}if(y1!==y0){motion.flee[k+1]+=y1-y0;motion.positions[k+1]=y1;}if(z0!==motion.positions[k+2]){motion.flee[k+2]+=z0-motion.positions[k+2];motion.positions[k+2]=z0;}}j++;}}
    }
    // 겁에 질린 먹잇감은 꼬리를 빨리 치고, 먹잇감에 다가가는 사냥꾼은 꼬리를 거의 안 흔들고 미끄러진다
    if(motion.fear.length>=motion.count&&dt>0&&!reduced.matches){let j=0;for(const m of swimmers.values()){const f=motion.fear[j++];if(f)m.phase+=dt*m.course.effort*(tailBeat(f)-1);}}
    // 만지면 놀란다 — 길 위의 자리에 달아난 만큼을 더하고(유리 · 모래 · 수면 안), 머리를 달아나는 쪽으로, 꼬리를 세게
    startleNow.clear();
    if(startles.size){let j=0;for(const[id,m]of swimmers){const st=startles.get(id);if(st&&j<motion.count){const t=elapsed-st.t0;
      if(t>=startleDuration(st.kind)||reduced.matches||(meal&&(id===meal.predId||id===meal.ghostId)))startles.delete(id);
      else{const pose=startlePose(st.kind,t,st.side),L=motion.lengths[j],P=motion.positions,H=motion.heading,k=j*3;
        const x0=P[k],z0=P[k+2];let x=x0+st.dir.x*pose.dash*L,y=P[k+1]+st.dir.y*pose.dash*L,z=z0+st.dir.z*pose.dash*L;
        // 이미 그 밖에 있던 몸은 제자리까지 — 모래사장은 물이 찬 상자보다 오른쪽에 있다(2026-12-29: 누르면 물가로 한 번에 끌려왔다)
        const mx=5*wide-L*.5,mz=3*deep-L*.4;x=clamp(x,Math.min(-mx,x0),Math.max(mx,x0));z=clamp(z,Math.min(-mz,z0),Math.max(mz,z0));
        // 땅에서 — 쉬던 높이(땅에서 뜬 만큼)를 지키며 모래 위를 따라가고 통통 튄다. 물가 밖(뭍)에 남는다
        if(st.kind==="galumph"){const lift=P[k+1]-heightAt(P[k],P[k+2]);if(habitat?.shoreX){const sh=habitat.shoreX(waterTop(),z)+L*.5;x=Math.max(x,sh-Math.max(0,habitat.shoreX(waterTop(),z0)+L*.5-x0));}y=heightAt(x,z)+Math.max(0,lift)+pose.hop*L;}
        else{if(habitat?.shoreX)x=Math.min(x,habitat.shoreX(y-L*.2,z)-L*.45);y=clamp(y,heightAt(x,z)+L*.06,tallY(4.6,tall));}
        P[k]=x;P[k+1]=y;P[k+2]=z;
        if(st.kind!=="ink"&&st.kind!=="pulse"&&pose.rush>0){const w=pose.rush*.85;H[k]=H[k]*(1-w)+st.dir.x*w;H[k+1]=H[k+1]*(1-w)+st.dir.y*w*.5;H[k+2]=H[k+2]*(1-w)+st.dir.z*w;}
        if(dt>0)m.phase+=dt*Math.max(.6,m.course.effort)*(pose.beat-1);
        if(pose.roll)motion.rolls[j]=(motion.rolls[j]??0)+pose.roll;
        startleNow.set(m,pose);}}j++;}
      // 놀라 튀어 나간 몸도 다른 물고기와 닿지 않게(사냥 장면의 둘은 빼고)
      resolveContacts(motion.positions,motion.lengths,motion.count,{heading:motion.heading,pinned:motion.pinned,skip:motion.busy,scale:wide,deep,top:tallY(4.7,tall),iters:2,rocks:motion.obstacles,tall,ground:heightAt});
      if(habitat?.shoreX){let j=0;for(const m of swimmers.values()){if(j>=motion.count)break;const sw=(m as unknown as StepFish).swim;if(!sw?.quad&&!(sw?.haul&&!sw.float&&(sw.rest>.01||(m.course.land??0)>.01||(m.course.pass??0)>.01))){const k=j*3,L=motion.lengths[j],lim=habitat.shoreX(motion.positions[k+1]-L*.2,motion.positions[k+2])-L*.45;if(motion.positions[k]>lim)motion.positions[k]=lim;}j++;}}}
    // 종의 특기(gimmicks.ts) — 놀람 · 재주보다 뒤, 흔한 몸짓보다 앞. 길 위의 자리에 더하고 몸을 기울인다
    for(const m of swimmers.values())if(m.course.paws)clearPaws(m.course.paws);
    gimNow.clear();lodgeSync();
    if(!reduced.matches&&motion.count){let j=0;const surf=waterTop();for(const[id,m]of swimmers){if(j>=motion.count)break;
      const sw=(m as unknown as StepFish).swim,fc=gimForced.get(id);
      if(fc&&fishT-fc[0]>Math.max(62,settleOf(m.family)+2)){fc.shift();if(!fc.length)gimForced.delete(id);}
      const off=m.visit||id<0||sw?.host||startles.has(id)||breaches.has(id)||(meal&&(id===meal.predId||id===meal.ghostId)),gk=off?null:gimmickAt(id,m.family,fishT,GIM,fc,tripPlan(id,m)),nap=off||gk?null:sleepAt(id,m.family,fishT,wakes.get(id),SLP);if(nap)SLN.t0=nap.t0;if(!nap&&m.course.sleep&&sleepStyle(m.family))m.course.sleep=0;if(roused.size)stayAwake(id,m);
      const gn=gk??(nap?SLN:null);
      if(gn){const c=m.course,free=gimmickFree(c,sw?.haul&&!sw.float?sw.rest:0)*(1-clamp(((motion.fear[j]??0)-.6)*4,0,1)),had=gimK.get(m),was=had??(fishT-gn.t0<.3?free:0);if(had===undefined&&fishT-gn.t0>=.3)gimLate.add(m); // 점프 · 놀람이 끝난 뒤 중간부터 끼어들면 2초에 걸쳐(0.4초면 바닥에서 수면까지 끌려간다)
        const k=dt>0?was+clamp(free-was,-dt*2.5,dt*(gimLate.has(m)?.5:2.5)):was;gimK.set(m,k);if(k>=.999)gimLate.delete(m);
        const g=gimPool[j]??={p:newGimmickPose(),k:0,climb:0,pitch:0,yaw:0,roll:0,t:0,kind:gn.kind},p=gn.kind==="sleep"?sleepPose(m.family,id,fishT-gn.t0,SLP.fade,g.p):gimmickPose(gn.kind,fishT-gn.t0,g.p);
        g.k=k;g.t=fishT-gn.t0;g.kind=gn.kind;g.pitch=wrapPi(p.pitch)*k;g.yaw=wrapPi(p.yaw)*k;g.roll=wrapPi(p.roll)*k;
        const L=shownLength(m),P=motion.positions,H=motion.heading,q=j*3,hl=Math.hypot(H[q],H[q+2])||1,fx=H[q]/hl,fz=H[q+2]/hl,sx=-fz,sz=fx,x0=P[q],y0=P[q+1],z0=P[q+2];
        let po=motion.hall?0:k,ground=heightAt(x0,z0);
        if(po>0)for(const o of motion.obstacles){if(o.kind==="hall")continue;const d=Math.hypot(x0-o.x,z0-o.z*deep)-o.r-L*.5,topY=WORLD.floor+o.h*tall;
          if(d<L*.4)ground=Math.max(ground,ground+(topY-ground)*(d<=0?1:1-d/(L*.4))); // 바위 · 장식 위에선 그 꼭대기가 바닥이다
          if(y0-L*.3<=topY&&d<L*.6)po*=d<=0?0:(d/(L*.6))**2*(3-2*d/(L*.6));}
        // 집짓기 — 제 길을 떠나 가지 · 집 · 제자리로(lodge.ts). 그 밖의 자리 보정은 필요 없다
        if(gn.kind==="lodge"){if(lodge.site){let tr=trips.get(m);if(!tr)trips.set(m,tr={id,seed:0,s:0,k:0,p:newTripPose()});tr.id=id;tr.seed=tripSeed(id,gn.t0);tr.s=g.t;tr.k=k;
            tripPose(g.t,{x:x0,y:y0,z:z0},lodge.site,{wide,deep},tr.seed,L,tr.p);const w=k*p.steer,mag=Math.hypot(H[q],H[q+1],H[q+2])||1;
            P[q]=x0+(tr.p.x-x0)*k;P[q+1]=y0+(tr.p.y-y0)*k;P[q+2]=z0+(tr.p.z-z0)*k;
            const ax=H[q]/mag*(1-w)+tr.p.dx*w,ay=H[q+1]/mag*(1-w)+tr.p.dy*w,az=H[q+2]/mag*(1-w)+tr.p.dz*w,al=Math.hypot(ax,ay,az)||1;H[q]=ax/al*mag;H[q+1]=ay/al*mag;H[q+2]=az/al*mag;}
          g.climb=0;if(dt>0)m.phase+=dt*Math.max(.6,c.effort)*(p.beat-1)*k;gimNow.set(m,g);j++;continue;}
        let x=x0+(fx*p.fwd+sx*p.side)*L*po,z=z0+(fz*p.fwd+sz*p.side)*L*po,y=y0+p.lift*L*po;
        if(p.top)y+=(surf-L*(.1-.065*p.back-(gn.kind==="blow"?.055:0)+.5*Math.max(0,Math.sin(p.pitch)))-y)*p.top*(motion.hall?0:k);
        if(p.floor){const thin=.16+(clamp((y0-ground)/L,.02,.16)-.16)*Math.min(1,c.ground);y+=(ground+L*(thin*Math.abs(Math.cos(p.roll))+.07*Math.abs(Math.sin(p.roll))+.42*Math.max(0,-Math.sin(p.pitch))-p.sink)-y)*p.floor*(motion.hall?0:k);
          if(gn.kind==="sleep")c.ground=Math.max(c.ground??0,clamp((p.floor-.7)/.28,0,1)*k);} // 바닥에 닿은 몸은 바닥에서 쉬는 자세로(거북이 지느러미를 접는다)
        if(gn.kind==="sleep")c.sleep=sleepDepth(id,fishT-gn.t0,SLP.fade)*k;
        const mx=5*wide-L*.5,mz=3*deep-L*.4;x=clamp(x,Math.min(-mx,x0),Math.max(mx,x0));z=clamp(z,Math.min(-mz,z0),Math.max(mz,z0));
        if(habitat?.shoreX)x=Math.min(x,Math.max(x0,habitat.shoreX(y-L*.2,z)-L*.45));
        if(!p.floor)y=Math.max(y,Math.min(y0,ground+L*.12));if(!p.top)y=Math.min(y,Math.max(y0,tallY(4.6,tall)));
        const cr=gimCross.get(m);if(cr){const e=(elapsed-cr.t)/.5;if(e>=1||e<0)gimCross.delete(m);else{const w=1-e*e*(3-2*e);x+=cr.x*w;y+=cr.y*w;z+=cr.z*w;}}
        // 머리는 실제로 가는 쪽 — 옮기는 빠르기를 재서 옆은 방향에, 위아래는 몸 기울기에 더한다(제 자세가 큰 특기 · 옆으로 누운 몸은 덜)
        let of=gimOff.get(m);if(!of){of={x:x-x0,y:y-y0,z:z-z0,vx:0,vy:0,vz:0};gimOff.set(m,of);}
        else if(dt>0){const a=1-Math.exp(-dt/.15);of.vx+=((x-x0-of.x)/dt-of.vx)*a;of.vy+=((y-y0-of.y)/dt-of.vy)*a;of.vz+=((z-z0-of.z)/dt-of.vz)*a;of.x=x-x0;of.y=y-y0;of.z=z-z0;}
        const v=Math.max(L*.3,sw?.v??0),mag=Math.hypot(H[q],H[q+1],H[q+2])||1,vs=Math.tanh((of.vx*sx+of.vz*sz)/(v*.9))*v*.6*(1-p.steer*k),nx=fx*v+sx*vs,nz=fz*v+sz*vs,ny=H[q+1]/hl*v,nl=Math.hypot(nx,ny,nz)||1;
        H[q]=nx/nl*mag;H[q+1]=ny/nl*mag;H[q+2]=nz/nl*mag;
        g.climb=Math.atan2(of.vy,v+Math.hypot(of.vx,of.vz)*.5)*Math.max(0,1-Math.abs(g.pitch)*1.2)*Math.max(0,1-Math.abs(g.roll)*(gn.kind==="ascend"?0:1))*(1-p.steer*k);if(g.climb<0)g.climb=Math.max(g.climb,-Math.asin(clamp((y-ground-L*.16)/(L*.5),0,1))); // 바닥에 닿기 전엔 머리를 든다(모래에 박지 않게)
        // 보는 사람 쪽으로 돌아선다(으름장) — 정면이 아니라 조금 비껴, 이빨과 옆얼굴이 같이 보이게
        if(p.face){const a=Math.atan2(-(camera.position.z-z),camera.position.x-x)-Math.atan2(-fz,fx),t=wrapPi(a);g.yaw+=(t-Math.sign(t)*.42*Math.min(1,Math.abs(t)))*p.face*k;}
        P[q]=x;P[q+1]=y;P[q+2]=z;
        if(dt>0)m.phase+=dt*Math.max(.6,c.effort)*(p.beat-1)*k;
        if(g.roll)motion.rolls[j]=(motion.rolls[j]??0)+g.roll;
        // 배를 위로 — 이미 누워 떠 있던 몸이면 모자란 만큼만 더 돈다. 앞발은 조개를 다룬다(paws.ts)
        if(p.back){const was=c.belly??0,now=Math.max(was,p.back*k);motion.rolls[j]=(motion.rolls[j]??0)+(now-was)*Math.PI;c.belly=now;}
        if(gn.kind==="crack"&&k>.3)clamPaws(g.t,pawsOf(m));
        // 물속의 북극곰은 으르렁댈 때마다 앞발로 물을 후려친다(paws.ts)
        if(gn.kind==="menace"&&sw?.quad&&k>.5){const w=pawsOf(m);w.l=strikes(g.t,MENACE_HITS.l);w.r=strikes(g.t,MENACE_HITS.r);const hit=dt>0&&Math.abs(surf-y)<L*.4&&[...MENACE_HITS.l,...MENACE_HITS.r].some(t=>g.t>=t&&g.t-dt<t);if(hit)splash.burst(x+fx*L*.44,z+fz*L*.44,surf,L*.42,elapsed,true,-1,.55);}
        gimNow.set(m,g);}
      else{gimK.delete(m);gimLate.delete(m);gimOff.delete(m);gimCross.delete(m);trips.delete(m);}
      j++;}}
    // 물 밖 재주도 저절로 — 개체마다 1분쯤에 한 번(trickDue). 한꺼번에 둘까지만, 쉬거나 뭍이거나 먹는 중이면 이번 차례는 넘긴다
    if(dt>0&&!reduced.matches&&!inTunnel&&!inDome)for(const[id,m]of swimmers){if(id<0||!trickOf(m.family))continue;const own=!!gimmickOf(m.family),n=trickDue(id,fishT,own);if(n<0||trickDone.get(id)===n)continue;if(gimNow.has(m))continue; // 자는 중이거나 제 버릇이 따로 있는 종은 드물게, 버릇을 끊지 않고
      trickDone.set(id,n);
      const sw=(m as unknown as StepFish).swim,c=m.course;if(m.visit||sw?.quad||breaches.size>1||startles.has(id)||(c.feed??0)>.05||(c.land??0)>.01||(sw?.haul&&sw.rest>.05)||(meal&&(id===meal.predId||id===meal.ghostId)))continue;
      startBreach(id,m,0,/dolphin$/.test(m.family),0,true);}
    // 혼자 하는 몸짓(2026-12-24 수조 v2, antics.ts) — 길 위의 자리에 종다운 몸짓(횡전 · 급가속 · 활공 · 갈지자 · 파르르)을 얹는다.
    //   언제 · 무엇을 하는지는 물고기 시계(fishT)와 id 만으로 정해진다(프레임 간격과 무관). 쉬는 중 · 땅 위 · 먹이 · 놀람 · 재주 · 사냥 장면 · 손님은 안 한다
    anticNow.clear();
    if(!reduced.matches&&motion.count){let j=0;for(const[id,m]of swimmers){if(j>=motion.count)break;
      const an=(m as unknown as StepFish).swim?.host||gimNow.has(m)||m.visit||startles.has(id)||breaches.has(id)||(meal&&(id===meal.predId||id===meal.ghostId))?null:anticAt(id,m.family,m.key,fishT,ANTIC);
      if(an&&!gimmickClash(id,m.family,fishT-an.u*an.dur,fishT+(1-an.u)*an.dur,gimForced.get(id),tripPlan(id,m))&&!sleepBlocks(id,m.family,fishT-an.u*an.dur,fishT+(1-an.u)*an.dur)){const sw=(m as unknown as StepFish).swim,c=m.course,kf=anticFree(an.kind,c,sw?.haul?sw.rest:0,sw?.v??0)*(1-Math.min(1,Math.abs(motion.fear[j]??0)*3));
        // 구르기는 시작할 때 정한다 — 헤엄치던 중에 시작했으면 끝까지 한 바퀴를 돌고(중간에 멈추면 뒤집힌 채 남거나 툭 되돌아온다), 아니면 이번엔 안 구른다
        let rollOn=false;if(an.kind==="roll"){const t0=fishT-an.u*an.dur,lt=rollLatch.get(m);rollOn=lt!==undefined&&Math.abs(lt-t0)<.5;if(!rollOn&&an.u<.12&&kf>.85){rollLatch.set(m,t0);rollOn=true;}}
        if(kf>.02||rollOn){const p=anticPose(an,anticPoses[j]??=newAnticPose()),L=motion.lengths[j],P=motion.positions,H=motion.heading,k=j*3;
          const hl=Math.hypot(H[k],H[k+2])||1,fx=H[k]/hl,fz=H[k+2]/hl,sx=-fz,sz=fx,x0=P[k],y0=P[k+1],z0=P[k+2];
          // 자리 옮기기는 장식 · 바위 가까이와 터널 · 돔 단계에선 줄인다(길이 비켜 둔 틈으로 몸이 들어가지 않게) — 구르기 · 꼬리 박자는 그대로
          let po=motion.hall?0:kf;
          if(po>0)for(const o of motion.obstacles){if(o.kind==="hall"||y0-L*.3>WORLD.floor+o.h*tall)continue;const d=Math.hypot(x0-o.x,z0-o.z*deep)-o.r-L*.5;if(d<L*.6)po*=d<=0?0:(d/(L*.6))**2*(3-2*d/(L*.6));if(po<=0)break;}
          if(po>0){let x=x0+(fx*p.fwd+sx*p.side)*L*po,y=y0+p.lift*L*po,z=z0+(fz*p.fwd+sz*p.side)*L*po;
            const mx=5*wide-L*.5,mz=3*deep-L*.4;x=clamp(x,Math.min(-mx,x0),Math.max(mx,x0));z=clamp(z,Math.min(-mz,z0),Math.max(mz,z0));
            if(habitat?.shoreX)x=Math.min(x,Math.max(x0,habitat.shoreX(y-L*.2,z)-L*.45));
            if(p.lift)y=clamp(y,Math.min(y0,heightAt(x,z)+L*.2),Math.max(y0,tallY(4.6,tall)));
            let ao=anticOff.get(m);if(!ao)anticOff.set(m,ao={x:0,y:0,z:0});ao.x=x-x0;ao.y=y-y0;ao.z=z-z0;P[k]=x;P[k+1]=y;P[k+2]=z;}
          // 머리는 실제로 가는 쪽 — 길의 빠르기에 벗어나는 빠르기를 더한다
          const v=Math.max(.35,sw?.v??0),mag=Math.hypot(H[k],H[k+1],H[k+2])||1,hy=H[k+1]/hl;
          //   벗어나는 빠르기는 길 빠르기의 .7(옆) · .6(위)배에서 부드럽게 눕힌다 — 느린 몸이 큰 몸짓을 하면 머리가 60° 넘게 꺾였다(수조 v2 다듬기)
          const vS=Math.tanh(p.vSide*po/(v*.7))*v*.7,vL=Math.tanh(p.vLift*po/(v*.6))*v*.6;
          const nx=fx*v+sx*vS,nz=fz*v+sz*vS,ny=hy*v+vL+p.pitch*kf*v,nl=Math.hypot(nx,ny,nz)||1;
          H[k]=nx/nl*mag;H[k+1]=ny/nl*mag;H[k+2]=nz/nl*mag;
          if(dt>0)m.phase+=dt*Math.max(.6,c.effort)*(p.beat-1)*kf;
          if(an.kind==="roll"){if(!rollOn)p.roll=0;}else p.roll*=kf;
          if(p.roll)motion.rolls[j]=(motion.rolls[j]??0)+p.roll;
          anticNow.set(m,p);anticK.set(m,kf);}}
      j++;}}
    // 범고래 뛰어오르기 — 길 위의 자리와 섞는다(처음 0.25초 · 끝 1.4초), 공중에선 꼬리를 멈추고 몸을 비튼다
    if(breaches.size){let j=0;for(const[id,m]of swimmers){const br=breaches.get(id);if(br&&j<motion.count){const t=elapsed-br.t0,pl=br.plan;if(t<0){j++;continue;}
      // 원래 길로 돌아가기(2026-11-20) — 재주 동안에도 길은 계속 갔다(쉼터로 오르는 중일 수도 있다). 예전엔 정해진 시간(약 2초)에 섞어 멀리 간 길로 미끄러져 날아갔다.
      //   이제 마지막 재주 자리에서 길 쪽으로 몸길이 1.3배/초 안의 빠르기로 머리부터 헤엄쳐 가고, 닿으면 끝낸다(멀면 시간을 더 쓴다)
      const P0=motion.positions,k0=j*3,Lb=motion.lengths[j],near=br.last?Math.hypot(P0[k0]-br.last[0],P0[k0+1]-br.last[1],P0[k0+2]-br.last[2]):0;
      if(reduced.matches||(meal&&(id===meal.predId||id===meal.ghostId))||(t>=pl.total&&near<Lb*.05)||t>=pl.total+20){breaches.delete(id);m.course.arch=0;}
      else if(br.last&&(t>=pl.total||pl.at(t).phase==="back")){const P=P0,H=motion.heading,k=k0,last=br.last;
        const dx=P[k]-last[0],dy=P[k+1]-last[1],dz=P[k+2]-last[2],d=Math.hypot(dx,dy,dz),step=Lb*1.3*Math.max(0,dt),f=d>step&&d>1e-6?step/d:1;
        const nx=last[0]+dx*f,ny=last[1]+dy*f,nz=last[2]+dz*f,close=clamp(1-d/(Lb*.6),0,1);
        if(d>1e-6){const hx=dx/d,hy=dy/d*.5,hz=dz/d;H[k]=H[k]*close+hx*(1-close);H[k+1]=H[k+1]*close+hy*(1-close);H[k+2]=H[k+2]*close+hz*(1-close);}
        m.course.arch=pl.at(t).arch??0;P[k]=nx;P[k+1]=ny;P[k+2]=nz;last[0]=nx;last[1]=ny;last[2]=nz;if(dt>0)m.phase+=dt*Math.max(.6,m.course.effort)*.4;}
      else{const b=pl.at(t),P=motion.positions,H=motion.heading,k=j*3,w=b.w,L=motion.lengths[j];
        P[k]=P[k]*(1-w)+b.x*w;P[k+1]=P[k+1]*(1-w)+b.y*w;P[k+2]=P[k+2]*(1-w)+b.z*w;
        H[k]=H[k]*(1-w)+b.hx*w;H[k+1]=H[k+1]*(1-w)+b.hy*w;H[k+2]=H[k+2]*(1-w)+b.hz*w;
        br.last=[P[k],P[k+1],P[k+2]];m.course.arch=b.arch??0;
        if(b.air){m.phase=br.holdPhase;}else{if(dt>0)m.phase+=dt*Math.max(.6,m.course.effort)*(b.beat-1);br.holdPhase=m.phase;}
        if(b.roll)motion.rolls[j]=(motion.rolls[j]??0)+b.roll;
        // 물보라 — 계획의 때마다 한 번씩(나갈 때 · 들어올 때 · 해달의 톡톡)
        while(br.fired<pl.splashes.length&&t>=pl.splashes[br.fired].t){const sp=pl.splashes[br.fired++];splash.burst(sp.x,sp.z,pl.surface,L*sp.scale,elapsed,sp.enter,Math.sign(b.hx)||1,sp.amount);}
        // 솟구칠 때 · 들어온 뒤 · 빙글 돌 때 꼬리에서 거품 줄
        if(b.trail&&elapsed>=br.trailAt){br.trailAt=elapsed+.05;splash.trail(P[k]-b.hx*L*.45,P[k+1]-b.hy*L*.45,P[k+2],L,elapsed,pl.surface);}}}j++;}}
    // 고래 숨(2026-11-18 [사용자: "고래들 움직임 특성을 줘야해"]) — 숨 쉬러 수면에 머리가 닿으면 숨구멍에서 물안개 기둥이 솟는다. 고래마다 10초에 한 번까지.
    //   혹등 · 귀신고래는 두 갈래(V 자), 향유고래는 앞 왼쪽으로 비스듬히, 나머지는 곧게. 움직임 줄이기 · 터널 · 돔 안에선 안 한다
    feedWhaleSharks();gimmickFx(dt);
    if(dt>0&&!reduced.matches&&!inTunnel&&!inDome){const top=waterTop();for(const[id,m]of swimmers){if(!spoutOf(m.family)||gimNow.get(m)?.kind==="blow"||elapsed-(spouted.get(id)??-99)<=10)continue;const L=shownLength(m),p=m.root.position;spoutFwd.set(1,0,0).applyQuaternion(m.root.quaternion);
      const hy=p.y+spoutFwd.y*L*.32+L*.08;if(hy>top-L*.12&&hy<top+L*.6)blowhole(id,m);}}
    // 펭귄 질주(2026-11-26 habits 의 burst) — 날개를 세차게 저어 내달리는 동안 깃털 사이 공기가 꼬리 쪽으로 거품 줄을 남긴다. 움직임 줄이기면 안 한다
    if(dt>0&&!reduced.matches){let top=0;for(const[id,m]of swimmers){if((m.course.burst??0)<.4||elapsed<(burstAt.get(id)??0))continue;if(!top)top=waterTop();burstAt.set(id,elapsed+.06);const L=shownLength(m),p=m.root.position;spoutFwd.set(1,0,0).applyQuaternion(m.root.quaternion);splash.trail(p.x-spoutFwd.x*L*.42,p.y-spoutFwd.y*L*.42,p.z-spoutFwd.z*L*.42,L*1.1,elapsed,top);}}
    if(splash.active)splash.step(elapsed,renderer.domElement.height*.9);rings?.step(elapsed,waterTop());
    // 먹이 알갱이 — 새 먹이면 물고기가 모이는 자리에 뿌리고, 먹이 쪽으로 온 물고기 입에 닿은 알은 먹힌다(food.ts). 움직임 줄이기면 한 장면
    if(motion.feed&&motion.feed!==foodFeed){foodFeed=motion.feed;food.drop(motion.feed.t,motion.feed.x,{top:tallY(4.75,tall),deep,floorAt:foodFloor});}
    food.step(elapsed,dt,motion,reduced.matches,waterAt);
    if(homing.size){let j=0;for(const[id,m]of swimmers){if(homing.has(id))homeward(id,m,j,dt);j++;}for(const id of homing.keys())if(!swimmers.has(id))homing.delete(id);}
    // 쫓기 → 실제 입 접촉 → 점차 힘을 잃음 → 가라앉으며 소멸. 전신 축소 없음.
    let mealGhost:Swimmer|null=null,mealPredS:Swimmer|null=null,mealLock=false,mealGone=0,mealGrip=0,mealSwallow=0,mealVitality=1;
    if(meal){const pred=swimmers.get(meal.predId),ghost=swimmers.get(meal.ghostId);
      // 움직임 줄이기로 바뀌면 장면을 바로 끝낸다 — 시계가 서서 영영 안 끝났다
      if(!pred||!ghost||reduced.matches)finishMeal();
      else{
        // 두 모델(GLB)이 다 온 뒤에 연다 — 임시 모델에 턱을 달면 갈아 끼울 때 턱이 사라지고 첫 1초를 임시 몸으로 놀았다(최대 MEAL_WAIT_MAX 초 기다린다)
        if(meal.t0>=0&&meal.tussle&&dt>0&&mealPose(mealClock(),meal.style).held)openTussle(meal,pred,ghost);
        if(meal.t0<0){meal.wait+=dt;if(meal.bout?.sim)stepBout(meal,pred,ghost,dt);else if(meal.bout&&mealReady(!pred.glbKey||pred.glb,!ghost.glbKey||ghost.glb,meal.wait)){startBout(meal,pred,ghost);if((meal.predId<=TEMP_HUNTER_ID||pred.bare)&&!pred.root.visible){pred.bare=false;pred.root.visible=true;batchesDirty=true;}}else if(!meal.bout&&mealReady(!pred.glbKey||pred.glb,!ghost.glbKey||ghost.glb,meal.wait)){meal.t0=elapsed;preyPhase=ghost.phase;dressBout(meal,meal.tussle!,[pred,ghost]);meal.jaw=meal.tussle!.jaws[0];meal.tussle!.jaws[0]=null;if((meal.predId<=TEMP_HUNTER_ID||pred.bare)&&!pred.root.visible){pred.bare=false;pred.root.visible=true;batchesDirty=true;}}}
        if(meal&&meal.t0<0&&meal.bout?.sim){mealGhost=ghost;mealPredS=pred;mealLock=true;mealVitality=1;if(meal.bout.fell>=0){const f=clamp((elapsed-meal.bout.fell-1.6)/2.2,0,1);mealGone=f;if(f>=1){finishMeal();mealGhost=mealPredS=null;}}}
        if(meal&&meal.t0>=0){const pose=mealPose(mealClock(),meal.style);let pi=-1,gi=-1,j=0;for(const id of swimmers.keys()){if(id===meal.predId)pi=j;if(id===meal.ghostId)gi=j;j++;}
        if(pi>=0&&gi>=0){const P=motion.positions,H=motion.heading,calm=reduced.matches;
          // 싸움에서 이어진 먹기 — 이긴 쪽은 싸움이 끝난 자리에서 떠나고, 진 몸은 축 늘어진 채 그 자리에 떠 있다
          const bt=meal.bout;if(bt){if(elapsed===meal.t0&&!bt.hold){const w=bt.sim!.bodies[0],f=forwardOf(w);for(let i=0;i<3;i++){P[pi*3+i]=w.p[i];H[pi*3+i]=f[i];}}if(!(bt.hunt&&meal.style==="gulp"))driftBout(bt,ghost,dt);P[gi*3]=bt.px;P[gi*3+1]=bt.py;P[gi*3+2]=bt.pz;H[gi*3]=bt.hx;H[gi*3+1]=bt.hy;H[gi*3+2]=bt.hz;motion.rolls[gi]=bt.roll;}
          // 쫓기 — 먹이는 제 길(달아나는 중)을 가고 사냥꾼이 따라붙는다
          // 숨어 기다리기(가물치 · 쏘가리 · 아귀) · 튕기기(뱀장어 · 갈치) — 사냥꾼은 그 자리에 멈춰 떠 있고, 먹이가 모르고 그 앞으로 흘러든다
          let lying=(meal.style==="ambush"||meal.style==="strike")&&!meal.via; // 뭍에서 나선 사냥꾼(모래사장의 수달)은 기다리지 않고 물로 뛰어든다 — 기다리면 먹이가 모래 위로 끌려왔다(2026-12-29)
          // 숨은 자리가 모래 위(장식 · 바위 틈)면 덮치기 전에 몸을 일으켜 떠오른다 — 그대로 두면 어느 쪽에서 봐도 장식에 가려 장면이 안 보였다(뱀장어 · 쏘가리)
          if(elapsed===meal.t0){meal.lx=P[pi*3];meal.ly0=P[pi*3+1];meal.lz=P[pi*3+2];meal.ly=Math.max(meal.ly0,heightAt(meal.lx,meal.lz)+1.3+pred.length*.1);
            homing.delete(meal.predId);meal.hx=H[pi*3];meal.hy=H[pi*3+1];meal.hz=H[pi*3+2];
            meal.via=shoreVia(pred,meal.lx,meal.ly0,meal.lz,P[gi*3],P[gi*3+1],P[gi*3+2]);if(meal.via)lying=false;
            if(chases(meal.style)||meal.via){
              const gx=P[gi*3],gy=P[gi*3+1],gz=P[gi*3+2],gl=Math.hypot(gx-meal.lx,gz-meal.lz)||1,near=approachOf(meal.style),far=legLength([meal.lx,meal.ly0,meal.lz],[meal.hx,meal.hy,meal.hz],[gx,gy,gz],[(gx-meal.lx)/gl,0,(gz-meal.lz)/gl],meal.via,pred.length*2.5);
              meal.wind=chaseSeconds(far-pred.length*.5,pred.length,near)-near;}}
          if(lying&&!pose.bit){
            const k=Math.min(1,(elapsed-meal.t0)/1.3),e=k*k*(3-2*k),ly=meal.ly0+(meal.ly-meal.ly0)*e,fx=P[gi*3]-meal.lx,fy=P[gi*3+1]-ly,fz=P[gi*3+2]-meal.lz,fl=Math.hypot(fx,fy,fz)||1,want=pred.length*1.15;
            // 먹이는 화면 옆쪽에서 흘러든다 — 제 방향 그대로 오면 카메라 쪽으로 와서 덮치는 순간이 정면(머리만)으로 보였다. 지난 프레임 시선(viewH)의 옆, 먹이가 이미 있는 쪽으로
            const rx=-viewH.z,rz=viewH.x,sd=fx*rx+fz*rz<0?-1:1,ddx=rx*sd*.92+fx/fl*.3,ddz=rz*sd*.92+fz/fl*.3,dd=Math.hypot(ddx,ddz)||1;
            const tx=meal.lx+ddx/dd*want,ty=ly+fy/fl*want*.5,tz=meal.lz+ddz/dd*want;
            P[gi*3]+=(tx-P[gi*3])*e;P[gi*3+1]+=(ty-P[gi*3+1])*e;P[gi*3+2]+=(tz-P[gi*3+2])*e;
            P[pi*3]=meal.lx;P[pi*3+1]=ly;P[pi*3+2]=meal.lz;
            if(!calm&&pose.chase===0)pred.phase-=dt*pred.course.effort*.85;}
          if(!pose.bit){meal.bx=P[gi*3];meal.by=P[gi*3+1];meal.bz=P[gi*3+2];if(!calm)ghost.phase+=dt*16*(lying?.3:meal.via?Math.max(.4,pose.chase):pose.chase);preyPhase=ghost.phase;}
          const sx=meal.bx,sy=meal.by,sz=meal.bz,px=P[pi*3],py=P[pi*3+1],pz=P[pi*3+2];
          // 덮치는 방향은 위아래 ATTACK_PITCH(약 20°)까지 — 위에서 곧게 내리꽂으면 옆에서 보는 카메라엔 정수리만 보이고 먹이가 머리 밑에 가렸다(모래 위 광어를 위에서 덮칠 때).
          //   먹이가 바로 밑이라 수평 방향이 없으면 사냥꾼이 보던 쪽으로. 두족류는 위에서 덮는다
          let fdx=sx-px,fdz=sz-pz,fl2=Math.hypot(fdx,fdz);if(fl2<1e-3){fdx=H[pi*3]||1;fdz=H[pi*3+2];fl2=Math.hypot(fdx,fdz)||1;}
          const dl3=Math.hypot(sx-px,sy-py,sz-pz)||1,pa=clamp(Math.atan2(sy-py,fl2),-ATTACK_PITCH,ATTACK_PITCH),cp=Math.cos(pa);
          let ux=meal.wrap?(sx-px)/dl3:fdx/fl2*cp,uy=meal.wrap?(sy-py)/dl3:Math.sin(pa),uz=meal.wrap?(sz-pz)/dl3:fdz/fl2*cp;if(bt?.hold){[ux,uy,uz]=bt.hold.u;} // 물고 있던 방향 그대로
          // 큰 몸을 물 땐 한가운데가 아니라 겉(옆구리)을 문다
          if(bt&&!pose.bit&&!meal.wrap&&meal.style!=="gulp"){const L=shownLength(ghost),c=Math.min(1,Math.abs(ux*bt.hx+uz*bt.hz)),r=bt.sim!.bodies[1].rad;bt.bulk=Math.hypot(r*.8*Math.sqrt(1-c*c),L*.36*c);}
          const reach=pred.length*mouthReach(pred.family)+(bt?bt.bulk:0);
          // 숨어 있는 동안도 머리는 먹이를 본다 · 튕기기 전엔 몸을 뒤로 당긴다
          const hold=pose.bit?1-pose.back:pose.chase,aim=lying&&!pose.bit?1:hold;
          // 사냥꾼 — 먹이 앞에 붙어(입 = 몸길이 0.46 배 앞) 머리를 좌우로 세차게 흔든다(물 방향을 수평으로 돌린다)
          // 흔들기 — 좌우(yaw)만 흔들면 옆에서 보는 카메라엔 머리가 앞뒤로 들락거릴 뿐이라, 위아래로 치켜 흔들기(toss)를 같이 섞는다(몸 전체가 가운데를 축으로 돌아서 .5 면 꼬리가 반대로 시소처럼 튀었다 — .28)
          const yaw=calm?0:pose.shake*(meal.wrap?.15:.38),toss=calm||meal.wrap?0:pose.shake*.28,cy=Math.cos(yaw),syw=Math.sin(yaw),hy=uy+toss;
          const hx=ux*cy-uz*syw,hz=ux*syw+uz*cy;
          const ax=sx-ux*reach,ay=sy-uy*reach,az=sz-uz*reach;
          
          if(pose.held){P[pi*3]=ax;P[pi*3+1]=Math.max(ay,heightAt(ax,az)+pred.length*.14);P[pi*3+2]=az;fitGait(pred,P[pi*3+1],standAt(pred,ax,az,ux,uz),waterTop()-pred.length*.25,0);}
          else if(!pose.bit&&lying){P[pi*3]=meal.lx+(ax-meal.lx)*pose.chase;P[pi*3+1]=Math.max(meal.ly+(ay-meal.ly)*pose.chase,heightAt(P[pi*3],P[pi*3+2])+pred.length*.14);P[pi*3+2]=meal.lz+(az-meal.lz)*pose.chase;}
          else if(!pose.bit){
            // 쫓아가는 길 — 거리만큼 시간을 쓰고, 뭍에 있었으면 물가를 거쳐 뛰어든다
            legAt(cruise((elapsed-meal.t0)/(approachOf(meal.style)+meal.wind)),[meal.lx,meal.ly0,meal.lz],[meal.hx,meal.hy,meal.hz],[ax,ay,az],[ux,uy,uz],meal.via,pred.length*2.5,legOut);
            {const e=(elapsed-meal.t0)/(approachOf(meal.style)+meal.wind);travel(pred,pi,legOut,dt,Math.max(0,1-e*8));}
            if(meal.via&&!meal.splashed&&!calm&&P[pi*3]<meal.via[0]){meal.splashed=true;splash.burst(P[pi*3],P[pi*3+2],waterTop(),pred.length*.8,elapsed,true,-1,1);}}
          // 놓았으면 제 길로 — 거리만큼 시간을 써서(아래 homing). 장면이 끝난 뒤에도 이어진다
          else if(!homing.has(meal.predId)&&!meal.homed){meal.homed=true;const V=shoreVia(pred,px,py,pz,ax,ay,az),far=legLength([ax,ay,az],[ux,uy,uz],[px,py,pz],[H[pi*3],H[pi*3+1],H[pi*3+2]],V,pred.length*2.5);
            homing.set(meal.predId,{from:[ax,Math.max(ay,heightAt(ax,az)+pred.length*.14),az],d:[ux,uy,uz],via:V,t0:elapsed,R:homeSeconds(far,pred.length)});roam.set(meal.predId,{x:ax,y:Math.max(ay,heightAt(ax,az)+pred.length*.14),z:az,hx:ux,hy:uy,hz:uz,seen:elapsed});homeward(meal.predId,pred,pi,dt);}
          if(pose.crouch>0&&!calm){const c=pose.crouch*pred.length*.28;P[pi*3]-=ux*c;P[pi*3+2]-=uz*c;}
          if(aim>.05&&(pose.held||lying&&!pose.bit)){H[pi*3]=H[pi*3]*(1-aim)+hx*aim;H[pi*3+1]=H[pi*3+1]*(1-aim)+hy*aim;H[pi*3+2]=H[pi*3+2]*(1-aim)+hz*aim;}
          if(pawed(pred)&&!meal.wrap)huntPaws(mealClock()-PLANS[meal.style].approach,PLANS[meal.style].maul,PLANS[meal.style].bites,meal.style,pawsOf(pred)); // 북극곰 · 수달은 앞발로 붙잡는다
          if(pose.held&&!calm)pred.phase+=dt*(meal.style==="gulp"?3:14); // 사냥꾼 꼬리도 세차게(삼키는 쪽은 느긋하게)
          // 비틀어 돌기(뱀장어 · 갈치 · 아로와나) — 물고 몸째 돈다
          if(pose.roll&&!calm)motion.rolls[pi]=pose.roll;
          // 입 자리 — 흔드는 머리 끝
          const mx=P[pi*3]+hx*reach,my=P[pi*3+1]+hy*reach-(meal.wrap?pred.length*.22:0),mz=P[pi*3+2]+hz*reach;
          // 통째로 삼키기 — 입이 활짝 열리는 순간 입 앞의 물이 알갱이째 입속으로 빨려 든다(예전엔 먹이만 작아져 무엇이 일어나는지 안 보였다)
          if(meal.style==="gulp"&&!meal.sucked&&!calm&&pose.jaw>.6){meal.sucked=true;meal.bursts.push(makeBurst(mx,my,mz,Math.max(.6,pred.length*.5),"suck",fogBase,elapsed,{x:hx,y:uy,z:hz},Math.max(ghost.length*2,pred.length*.6)));}
          if(pose.held){
            // 입에 물린 먹이 — 머리 흔들기의 반대로 휘둘리고, 몸은 입에 가로로 물려 꼬리를 미친 듯이 퍼덕인다
            const sw=calm?0:-pose.shake*ghost.length*(meal.wrap?.1:.35),nx=-hz,nz=hx;
            if(meal.style==="gulp"){
              // 원래 크기 그대로 머리부터 입의 절단 평면 안으로 이동한다.
              const sk=ghost.length*(.45-pose.swallow*1.1);
              P[gi*3]=mx+hx*sk;P[gi*3+1]=my+uy*sk;P[gi*3+2]=mz+hz*sk;H[gi*3]=H[gi*3]*(1-pose.grip)-hx*pose.grip;H[gi*3+1]=H[gi*3+1]*(1-pose.grip)-uy*pose.grip;H[gi*3+2]=H[gi*3+2]*(1-pose.grip)-hz*pose.grip;
              // A sideways arc prevents an opposing heading blend crossing
              // through a zero vector (instant 180-degree flip at half grip).
              const arc=Math.sin(pose.grip*Math.PI)*.35;H[gi*3]-=hz*arc;H[gi*3+2]+=hx*arc;
              motion.rolls[gi]=calm?0:Math.sin(elapsed*14)*.16*pose.vitality;
            }else{
            // 머리를 입에 박힌 채 몸이 아래로 늘어져 퍼덕인다 — 예전엔 입에 가로로 물려(nx, nz) 옆에서 보는 카메라 쪽을 향해 머리만 보였다.
            //   몸은 머리 흔들기의 반대로 휘둘리고(sw), 꼬리 쪽이 앞뒤로 버둥댄다(flail — 늘 0.24~0.66 이라 몸 방향이 곧게 위로 서지 않는다)
            const hang=ghost.length*.12*pose.grip,flail=calm?0:Math.sin(elapsed*13)*.22*pose.vitality;void nx;void nz;
            P[gi*3]=mx+hx*sw*.4;P[gi*3+2]=mz+hz*sw*.4;P[gi*3+1]=Math.max(my-hang+(calm?0:Math.sin(elapsed*31)*.03),heightAt(P[gi*3],P[gi*3+2])+ghost.length*.1);
            H[gi*3]=hx*(.8+flail);H[gi*3+1]=.25*pose.grip;H[gi*3+2]=hz*(.8+flail);
            motion.rolls[gi]=calm?0:pose.roll+Math.sin(elapsed*13)*.28*pose.vitality;
            // 싸움에 진 몸은 이미 늘어져 있다 — 제 방향 그대로, 물어뜯는 머리에 끌려 흔들리기만 한다
            if(bt){const a=-pose.shake*.3;H[gi*3]=bt.hx*Math.cos(a)-bt.hz*Math.sin(a);H[gi*3+1]=bt.hy;H[gi*3+2]=bt.hx*Math.sin(a)+bt.hz*Math.cos(a);motion.rolls[gi]=bt.roll+pose.shake*.35;bt.px=P[gi*3];bt.py=P[gi*3+1];bt.pz=P[gi*3+2];}}
            if(bt?.hold){const e=Math.max(0,1-(elapsed-meal.t0-approachOf(meal.style))/.5)**2,g=bt.hold.g;P[gi*3]+=g[0]*e;P[gi*3+1]+=g[1]*e;P[gi*3+2]+=g[2]*e;}
            if(!calm)preyPhase+=dt*18*pose.vitality;
            ghost.phase=preyPhase;
            meal.mx=P[gi*3];meal.my=P[gi*3+1];meal.mz=P[gi*3+2];
            // 뜯을 때마다 — 피가 터지고 살점이 흩어진다
            while(meal.bitesDone<pose.bites){meal.bitesDone++;if(!meal.tint)meal.tint=fleshTint(ghost);
              const size=Math.max(.35,.8*ghost.length**.7);
              // 삼키는 쪽은 입가에 피 조금 · 살점 없음(통째로 넘어간다)
              if(meal.style==="gulp"){bloodLevel=Math.min(1,bloodLevel+.12);meal.bursts.push({...makeBurst(mx,my,mz,size*.45,"blood",meal.tint,elapsed),k:.62});continue;}
              shakeAt=elapsed;bloodLevel=Math.min(1,bloodLevel+.4);
              meal.bursts.push({...makeBurst(mx,my,mz,size*(meal.bitesDone===1?1:.8),"blood",meal.tint,elapsed),k:.62},makeBurst(mx,my,mz,size*.22,"chunk",meal.tint,elapsed));}
          }else if(pose.bit&&meal.style!=="gulp"){
            // 놓았다 — 갈가리 찢긴 먹이가 뒤집혀 피 꼬리를 남기며 가라앉는다
            ghost.phase=preyPhase;
            P[gi*3]=meal.mx+pose.sink*.16;P[gi*3+2]=meal.mz+Math.sin(pose.sink*Math.PI)*.06;
            P[gi*3+1]=Math.max(heightAt(P[gi*3],P[gi*3+2])+ghost.length*.12,meal.my-pose.sink*1.6);
            H[gi*3]=hx;H[gi*3+1]=.25*(1-pose.sink);H[gi*3+2]=hz;
            motion.rolls[gi]=Math.PI*.9*pose.sink;
            if(bt){H[gi*3]=bt.hx;H[gi*3+1]=bt.hy;H[gi*3+2]=bt.hz;motion.rolls[gi]=bt.roll;}
            if(pose.sink<.6&&Math.floor(pose.sink*10)>Math.floor((pose.sink-dt/2.6)*10)&&meal.tint)meal.bursts.push({...makeBurst(P[gi*3],P[gi*3+1],P[gi*3+2],Math.max(.2,.4*ghost.length**.7),"blood",meal.tint,elapsed),k:.3});
          }
          meal.jaw?.set(calm?Math.min(.4,pose.jaw):pose.jaw);
          mealGhost=ghost;mealPredS=pred;mealLock=pose.held&&!calm;povBack=pose.back;mealGone=meal.style==="gulp"?pose.swallow:pose.fade;mealGrip=pose.held?pose.grip:0;mealSwallow=pose.swallow;mealVitality=bt&&!(bt.hunt&&meal.style==="gulp")?Math.min(.1,pose.vitality):pose.vitality;
          for(const bu of meal.bursts)animateBurst(bu,elapsed);}
        if(pose.done)finishMeal();}}}
    for(let r=lingeringBursts.length-1;r>=0;r--){const b=lingeringBursts[r];if(elapsed-b.t0>5.3||reduced.matches){dropBurst(b);lingeringBursts.splice(r,1);}else animateBurst(b,elapsed);}
    fadeBleeds(dt);if(!meal&&!lingeringBursts.length&&!bleeds.size)dropBurstMats();
    // 2) 자리 · 방향 · 그림자
    let i=0;
    // 수평 시선 — 몸을 카메라 쪽으로 덜 돌려 옆모습을 보인다(sideon.ts)
    camera.getWorldDirection(viewTmp);{const l=Math.hypot(viewTmp.x,viewTmp.z)||1;viewH.x=viewTmp.x/l;viewH.z=viewTmp.z/l;}
    if(dt>0&&!reduced.matches)for(const[id,m]of swimmers)if((m as unknown as StepFish).swim?.quad)bearWater(id,m);else if((m as unknown as StepFish).swim?.haul&&!(m as unknown as StepFish).swim?.float)shoreWater(id,m);
    for(const m of swimmers.values()){const x=motion.positions[i*3],y=motion.positions[i*3+1],z=motion.positions[i*3+2];m.root.position.set(x,y,z);
      direction.set(motion.heading[i*3],motion.heading[i*3+1],motion.heading[i*3+2]).normalize();{const inMeal=m===mealGhost||m===mealPredS,so=inMeal?0:sideOnOf(m.family)*(breaches.has(m.root.userData.id)?0:1)*(1-landHold(m.course.land));if(so>0){faceSide(direction,viewH,so,m,dt,SIDE_HOLD_OF[m.family]??SIDE_HOLD,SIDE_SWITCH_OF[m.family]??SIDE_SWITCH_S);limitPitch(direction,viewH);}}side.crossVectors(direction,up).normalize();vertical.crossVectors(side,direction).normalize();basis.makeBasis(direction,vertical,side);targetQuat.setFromRotationMatrix(basis);
      // 새로 들어온 물고기만 바로 맞춘다 — 다른 물고기까지 맞추면 모양이 바뀔 때마다 전부 방향이 튀었다
      // 돌 때 안쪽으로 살짝 기운다(최대 10°) · 바닥 물고기는 비탈만큼 옆으로
      // 산갈치가 쉬는 동안 몸을 세운다(habits 의 stand — 머리가 위, 약 80°)
      if(m.course.stand)targetQuat.multiply(standQ.setFromAxisAngle(SIDE_AXIS,m.course.stand*1.4));
      // 바다코끼리가 모래에서 먹이를 찾는 동안 주둥이를 박는다(habits 의 nose — 머리가 아래로, 약 29°)
      if(m.course.nose)targetQuat.multiply(standQ.setFromAxisAngle(SIDE_AXIS,-m.course.nose*.5));
      // 특기의 몸 방향(gimmicks.ts) — 왼쪽으로 돌기 · 머리 들기(+)
      const gp=gimNow.get(m);if(gp){if(gp.yaw)targetQuat.multiply(standQ.setFromAxisAngle(UP_AXIS,gp.yaw));const tip=gp.pitch+gp.climb;if(tip)targetQuat.multiply(standQ.setFromAxisAngle(SIDE_AXIS,tip));}
      const fb=boutNow.get(m);
      // 싸우며 몸을 일으킨다(곰 · 물범 · 게) — 앞이 들리고 꼬리 쪽이 남는다
      if(fb&&fb.rear>.01)targetQuat.multiply(standQ.setFromAxisAngle(SIDE_AXIS,fb.rear*REAR_TILT));
      targetQuat.multiply(bankQ.setFromAxisAngle(FORWARD,fb?bankAngle(clamp(fb.w/turnOf(fb.len),-1.2,1.2))+fb.roll:bankAngle(m.course.turn)*(1-landHold(m.course.land))+(motion.rolls[i]??0)));
      // 사냥 장면의 둘은 계산한 몸 방향 그대로 — 옆모습 돌리기(sideon)와 느린 따라 돌기(초당 2.8)가 머리 흔들기를 10% 로 죽이고 입 자리를 옮겨, 먹이가 입 옆에 떠 있었다
      const qk=m===mealGhost||m===mealPredS?(mealLock?1:dt*10):dt*turnRate(m.course.land,!!(m as unknown as StepFish).swim?.quad); // 땅을 딛는 몸은 길 방향 그대로(늦게 돌면 발이 옆으로 미끄러진다 — sideon.turnRate)
      if(dt===0||m.fresh||qk>=1){m.root.quaternion.copy(targetQuat);m.fresh=false;}else m.root.quaternion.slerp(targetQuat,Math.min(1,qk));
      // 뛰어오르는 범고래는 몸이 가는 쪽을 빨리 따른다(솟구침 · 포물선)
      if(dt>0&&breaches.has(m.root.userData.id))m.root.quaternion.slerp(targetQuat,Math.min(1,dt*7));
      const sp=startleNow.get(m),ap=anticNow.get(m);
      // 구르는 몸짓은 몸이 바로 따라 돈다(느린 따라 돌기로는 반 바퀴쯤 늦는다)
      if(dt>0&&(ap&&ap.roll||gp))m.root.quaternion.slerp(targetQuat,Math.min(1,dt*(gp?8:6)));
      if(fb)m.animate(m.phase,1,{...m.course,dt,turn:clamp(fb.w/turnOf(fb.len),-1.3,1.3)*(1-fb.limp),curl:fb.curl,amp:fb.amp,effort:.4+fb.beat*.4,speed:1-fb.limp*.95,hover:0,ground:0,feed:0,upright:0,sleep:0,arch:0,jet:fb.style==="arm"?Math.min(1,Math.abs(fb.u)/fb.len):0});
      else if(m!==mealGhost){if(sp&&sp.bend)m.animate(m.phase,1,{...m.course,turn:m.course.turn+sp.bend});else if(gp)m.animate(m.phase,1,{...m.course,turn:m.course.turn+(gp.kind==="coil"||gp.kind==="sleep"?0:gp.p.bend*gp.k),curl:gp.p.bend*gp.k*(gp.kind==="coil"||gp.kind==="sleep"?1:.35),amp:m.course.amp*(1+(gp.p.amp-1)*gp.k)});else if(ap&&(ap.bend||ap.amp!==1)){const ak=anticK.get(m)??1;m.animate(m.phase,1,{...m.course,turn:m.course.turn+ap.bend*ak,amp:m.course.amp*(1+(ap.amp-1)*ak)});}else m.animate(m.phase,1,m.course);}
      else if(mealVitality>0)m.animate(m.phase,1,{...m.course,dt:dt*mealVitality,turn:0,speed:mealVitality,effort:mealVitality,amp:mealVitality,hover:0,...(meal?.bout?{curl:meal.bout.curl,ground:0,upright:0}:{})});
      // 자란 물고기 — 새 몸을 기다리는 동안은 옛 몸이 그 자리 · 방향으로 헤엄치고, 바꾼 뒤엔 옛 크기에서 1초에 걸쳐 새 크기로(멈춘 그리기는 바로)
      if(m.grow){const g=m.grow;
        if(g.old){g.old.root.position.copy(m.root.position);g.old.root.quaternion.copy(m.root.quaternion);g.old.animate(m.phase,1,m.course);}
        else{g.k=dt>0?Math.min(1,g.k+dt/GROW_S):1;const e=g.k*g.k*(3-2*g.k);m.root.scale.setScalar(m.scale*(g.from+(1-g.from)*e));if(g.k>=1){m.root.scale.setScalar(m.scale);m.grow=undefined;}}}
      // 놀란 복어는 부푼다(startle.ts — 끝나면 원래 크기)
      else if(sp&&sp.puff!==1){m.root.scale.setScalar(m.scale*sp.puff);m.puffed=true;}
      else if(gp&&gp.p.puff!==1){m.root.scale.setScalar(m.scale*(1+(gp.p.puff-1)*gp.k));m.puffed=true;}
      else if(m.puffed){m.root.scale.setScalar(m.scale);m.puffed=false;}
      // 원래 크기를 유지한다. 소멸은 복제 재질에서만 처리한다.
      if(m===mealGhost)m.root.scale.setScalar(m.scale);
      // 행사 손님 — 유리 밖에서 들어오는 동안 몸이 자란다(w 0.35 까지) · 나갈 땐 거꾸로. 유리 밖에 걸친 몸이 거의 안 보인다
      if(m.visit&&m.root.visible)m.root.scale.setScalar(m.scale*guestSize(x,m.length));
      if(i<fishShadows.instanceMatrix.count){const floorY=habitat?.heightAt(x,z)??WORLD.floor,h=Math.max(0,y-floorY),dry=landShade(m.course.land??0,h,shownLength(m)),s=shownLength(m)*(.75+h*.06)*(1+.5*dry);
        const visibility=m.bare?0:m===mealGhost?1-mealGone:meal&&meal.t0<0&&meal.predId<=TEMP_HUNTER_ID&&m.root.userData.id===meal.predId?0:1;const gv=m.visit?(m.root.visible?guestSize(x,m.length):0):1-rideK(m); // 숙주 몸에 붙어 있으면 그림자는 숙주 것 하나다
        floorShade(shadeAt,x,z,direction.x,direction.z,s*visibility*gv,(m.course.upright??0)*(m.course.land??0),shadowDummy.matrix.elements);fishShadows.setMatrixAt(i,shadowDummy.matrix);
        fishShadows.setColorAt(i,shadowTint.setRGB(0,clamp(1-h*.1,.15,1)*(1+dry),0));}
      i++;
    }
    // Resolve contact AFTER body pose/bones/scale, not from a guessed body length.
    if(meal?.bout?.sim){for(const s of[mealPredS as Swimmer|null,mealGhost as Swimmer|null])if(s){fightSurfaces.get(s.root)?.update(dt);const b=meal.bout.sim.bodies[s===mealPredS?0:1];if(!reduced.matches)bleed(s.root,8+22*b.hurt,clamp(Math.min(b.rad*.55,s.length*.045),.05,.8),dt);}
      const bt=meal.bout;if(meal.t0<0&&mealPredS&&mealGhost){const pair=[mealPredS as Swimmer,mealGhost as Swimmer];
        for(let i=0;i<2;i++){const g=bt.sim!.bodies[i].grip;if(g<=.01||huntOf(pair[i].family).style!=="wrap")continue;let grip=armGrips.get(pair[i].root);if(!grip){grip=makeMealGrip(pair[i].root);armGrips.set(pair[i].root,grip);}grip(pair[1-i].root.position,bt.sim!.bodies[1-i].rad*3,g);}
        if(bt.fell>=0)mealSurfaces.get(pair[1].root)?.update(pair[1].root.position,oralForward,mealGone);}}
    if(meal&&mealPredS&&mealGhost&&meal.t0>=0){
      const pred=mealPredS,ghost=mealGhost;pred.root.updateWorldMatrix(true,true);
      oralForward.set(1,0,0).applyQuaternion(pred.root.quaternion).normalize();
      if(!faceMouth(pred.root,contact))contact.set(pred.length*mouthReach(pred.family)/pred.scale,meal.wrap?-pred.length*.22/pred.scale:0,0).applyMatrix4(pred.root.matrixWorld);
      if(mealGrip>0){
        contactShift.copy(contact).sub(ghost.root.position);
        if(meal.style==="gulp")contactShift.addScaledVector(oralForward,ghost.length*(.45-mealSwallow*1.1));
        else if(meal.bout)contactShift.addScaledVector(oralForward,meal.bout.bulk);
        else contactShift.y-=ghost.length*.12;
        ghost.root.position.addScaledVector(contactShift,mealGrip);
        meal.mx=ghost.root.position.x;meal.my=ghost.root.position.y;meal.mz=ghost.root.position.z;
      }
      mealSurfaces.get(ghost.root)?.update(contact,oralForward,meal.style==="gulp"?(mealSwallow>=1?1:0):mealGone,meal.bitesDone>0?1:0,ghost.length*.16,mealGrip>0);
      for(const burst of meal.bursts)if(burst.t0===elapsed){const origin=mealLock||burst.kind==="suck"?contact:ghost.root.position;burst.x=origin.x;burst.y=origin.y;burst.z=origin.z;animateBurst(burst,elapsed);}
      if(meal.wrap){let grip=armGrips.get(pred.root);if(!grip){grip=makeMealGrip(pred.root);armGrips.set(pred.root,grip);}grip(ghost.root.position,ghost.length,mealGrip);}
    }
    puffs.update(motion.courses,motion.positions,motion.lengths,motion.count,reduced.matches,waterAll);
    // 물 — 이번 프레임에 그려지는 몸이 물을 민다. 밀린 물은 물풀 · 부유물 · 먹이 · 작은 물고기에게 돌아온다(그리는 자리만 — 길은 그대로)
    {const wdt=reduced.matches?0:dt;water.begin();let j=0;for(const[id,m]of swimmers){const busy=motion.busy[j++];if(!m.root.visible)continue;bodyDir.set(1,0,0).applyQuaternion(m.root.quaternion);bodyAt.id=id;bodyAt.at.copy(m.root.position);bodyAt.length=shownLength(m);
        bodyAt.loose=busy||m.visit||(m.course.land??0)>.05||m.course.ground>.5||m.course.upright?0:m.family==="jellyfish"||m.family==="moon_jelly"||m.family==="salp"||m.family==="clione"?1:.35;water.body(bodyAt);}
      const w0=process.env.NODE_ENV!=="production"?performance.now():0;water.tick(wdt,elapsed);if(process.env.NODE_ENV!=="production"&&wdt>0){const w=((host as HTMLElement&{__aquaWaterMs?:number[]}).__aquaWaterMs??=[]);w.push(performance.now()-w0);if(w.length>600)w.shift();}
      // 꼬리 쪽 물이 머리 쪽보다 옆으로 흐르는 몫 — 다음 프레임의 몸 휨(bodydyn)이 쓴다. 제 몸이 끄는 물은 머리 · 꼬리가 거의 같아 빼면 사라진다
      if(wdt>0)for(const m of swimmers.values()){if(!m.root.visible)continue;bodyDir.set(1,0,0).applyQuaternion(m.root.quaternion);const L=shownLength(m),p=m.root.position,k=.42*L;waterAt(p.x+bodyDir.x*k,p.y+bodyDir.y*k,p.z+bodyDir.z*k,washA);waterAt(p.x-bodyDir.x*k,p.y-bodyDir.y*k,p.z-bodyDir.z*k,washB);sideV.set(0,0,1).applyQuaternion(m.root.quaternion);
        (m.course as {wash?:number}).wash=((washB[0]-washA[0])*sideV.x+(washB[1]-washA[1])*sideV.y+(washB[2]-washA[2])*sideV.z)/Math.max(.3,L);}
      for(const[id,m]of swimmers){water.nudge(id,nudged);m.root.position.add(nudged);}
      stickRiders(dt);holdProps();holdClams();lodgeTick();
      motes?.stir(waterAt,wdt,elapsed,GLOW_LIGHTS[lightKey??""]??0);}
    // 계절 행사 — 거품은 시계로, 빗방울 물결은 움직임 줄이기면 숨긴다(멈춘 물결 고리는 얼룩으로 보인다)
    heat?.update(elapsed);if(seasonLayer)seasonLayer.points.visible=!(seasonLayer.kind==="rain"&&reduced.matches);
    fishShadows.count=Math.min(i,fishShadows.instanceMatrix.count);fishShadows.instanceMatrix.needsUpdate=true;if(fishShadows.instanceColor)fishShadows.instanceColor.needsUpdate=true;
    placeCamera();
    fadeOccluders(sel&&!state.editing&&!photoOn?sel:undefined,dt);
    for(const d of decorations.values())d.animate(elapsed);
    habitat?.animate(elapsed);tunnel?.animate(elapsed);dome?.animate(elapsed);giants?.setBeams(inDome||inTunnel);giants?.animate(elapsed);
    const selected=state.editing?decorations.get(state.preview?.id??state.selectedDecor??-1):swimmers.get(state.selectedFish??-1);
    halo.visible=!!selected&&state.editing&&!photoOn; // 물고기를 고르면 둥근 테두리를 안 그린다(2026-11-13 사용자: "물고기 선택했을때 라운드 테두리 없애") — 꾸미기의 장식 표시는 그대로
    if(selected){halo.position.copy(selected.root.position);if(state.editing){halo.position.y=(habitat?.heightAt(halo.position.x,halo.position.z)??WORLD.floor)+.025;halo.rotation.set(-Math.PI/2,0,0);halo.scale.setScalar(1.1);}else{halo.quaternion.copy(camera.quaternion);halo.scale.setScalar(shownLength(selected as Swimmer)*.65);}}
    scene.updateMatrixWorld();
    for(const b of batches){if(!b.dynamic&&b.ready)continue;b.ready=true;for(let k=0;k<b.originals.length;k++)b.mesh.setMatrixAt(k,b.originals[k].matrixWorld);b.mesh.instanceMatrix.needsUpdate=true;
      // 움직이지 않는 묶음은 올릴 때 경계 구를 다시 재고 화면 밖이면 안 그린다(형상의 경계 구엔 물풀 흔들림 몫이 이미 들어 있다 — glb.ts) · 움직이는 묶음은 그대로 늘 그린다
      if(!b.dynamic){b.mesh.computeBoundingSphere();b.mesh.frustumCulled=true;}}
    // 초점 — 따라가면 그 물고기(배경이 흐려진다). 따라가지 않을 땐 흐림을 끈다(세기가 작으면 섞이는 양은 몇 % 인데 픽셀마다 12쌍을 읽었다)
    // 초점은 자른 자리(focusLook)가 아니라 물고기 몸까지 — 자른 자리와 물고기가 어긋나면 고른 물고기가 흐렸다. 고르기를 풀어 물러나는 동안은 마지막 자리
    const focusDist=focusK>.05?camera.position.distanceTo(mealK>.5?focusLook:sel?sel.root.position:focusLook):inTunnel?10:camera.position.distanceTo(lookAt);
    // 가려진 물고기 윤곽(2026-11-14) [사용자: "물범이 아예 보이지 않아 수초에 가려서 · 이런 문제들은 해결해야해"] — 물고기 몸(뼈 있는 GLB)만 XRAY 레이어에 두면
    //   후처리가 그 깊이를 따로 그려, 수초 · 바위 · 장식 뒤에 있으면 그 자리에 옅은 윤곽을 비춘다. 굴에 숨은 곰치(일부러 숨는다) · 두족류(팔이 셰이더로 움직여 윤곽이 어긋난다)는 뺀다
    // 바뀐 몸만 다시 훑는다(2026-11-23 — 매 프레임 물고기마다 몸 전체를 훑고 정규식 둘을 돌렸다). 켤지 · 자식 수(모델이 갈아 끼워짐)가 그대로면 건너뛴다
    //   1초에 한 번은 모두 다시 훑는다 — 모델이 깊은 곳에서 바뀌어도(자식 수 그대로) 1초 안에 따라온다
    const xraySec=Math.floor(elapsed),xrayAll=xraySec!==xrayLastSec;xrayLastSec=xraySec;
    for(const m of swimmers.values()){const ud=m.root.userData as {xrayOk?:boolean;xrayOn?:boolean;xrayN?:number};if(ud.xrayOk===undefined)ud.xrayOk=!XRAY_SKIP.test(m.family)&&!/jelly/.test(m.key);
      const on=m.root.visible&&ud.xrayOk,n=m.root.children.length;if(!xrayAll&&ud.xrayOn===on&&ud.xrayN===n)continue;ud.xrayOn=on;ud.xrayN=n;
      m.root.traverse(o=>{if((o as T.Mesh).isMesh){if(on)o.layers.enable(XRAY_LAYER);else o.layers.disable(XRAY_LAYER);}});}
    // 해변의 그림자(2026-12-31, landshadow.ts) — 카메라가 물 위에 있고 뭍에 누가 있을 때만. 뭍에 오른 만큼(land) 있는 몸만 레이어에 둔다
    if(habitat?.beachRest){let ashore=0;const seen=camera.position.y>tallY(5.56,tall)&&!inTunnel&&!inDome;
      for(const m of swimmers.values()){const ud=m.root.userData as {shadeOn?:boolean;shadeN?:number},on=seen&&m.root.visible&&(m.course.land??0)>.3&&m.root.position.y>tallY(5.56,tall)-.2,n=m.root.children.length;if(on)ashore++;if(ud.shadeOn===on&&ud.shadeN===n&&!(on&&xrayAll))continue;ud.shadeOn=on;ud.shadeN=n;
        m.root.traverse(o=>{if((o as T.Mesh).isMesh){if(on)o.layers.enable(SHADE_LAYER);else o.layers.disable(SHADE_LAYER);}});}
      if(ashore){landShadow??=makeLandShadow(renderer);landShadow.draw(scene,lookAt,Math.min(26,Math.max(9,camera.position.distanceTo(lookAt)*.62)),habitat.landShade,1);}else habitat.landShade.on.value=0;}
    postNow.setBeachLook(beachK);
    postNow.render(scene,camera,elapsed,{distance:focusDist,strength:focusK>.02?focusK*(inTunnel?.45:.8):0},inTunnel||inDome?undefined:XRAY_LAYER);
    // 첫 장면 알리기 — 모델이 다 온 장을 그린 뒤에(그 전에 알리면 무늬 없는 임시 몸이 보인다). 연결이 느리면 OPEN_WAIT_MS 까지만 기다린다
    if(!announced){if(!openedAt){openedAt=performance.now();later(OPEN_WAIT_MS+30,()=>{if(!announced&&!active)draw(0);});}
      if(dressed()||performance.now()-openedAt>OPEN_WAIT_MS){announced=true;events.ready?.();}}
    if(process.env.NODE_ENV!=="production"){
      host.dataset.drawCalls=String(renderer.info.render.calls);host.dataset.triangles=String(renderer.info.render.triangles);host.dataset.fish=String(swimmers.size);host.dataset.decor=String(decorations.size);
      host.dataset.postBytes=String(postNow.bytes());host.dataset.postLevel=String(postLevel);host.dataset.programs=String(renderer.info.programs?.length??0);
      host.dataset.time=elapsed.toFixed(2);host.dataset.season=[seasonLayer?.kind??"",heat?"heat":"",glow?`glow:${glow.points.geometry.drawRange.count}`:""].filter(Boolean).join(",");host.dataset.geometries=String(renderer.info.memory.geometries);host.dataset.normalsFixed=String(normalsFixed);host.dataset.meal=meal?`${meal.predId}>${meal.ghostId}:${meal.bitesDone}${meal.t0<0?":wait":""}`:"";host.dataset.mealSeen=String(mealSeen);host.dataset.pace=pace.toFixed(3);host.dataset.guest=guest?`${guest.key}:${guest.t0<0?"wait":(elapsed-guest.t0).toFixed(1)}/${guest.dur.toFixed(0)}`:"";host.dataset.follow=followPick?JSON.stringify(followPick)+" cam "+camera.position.toArray().map(n=>n.toFixed(1)).join(",")+" look "+focusLook.toArray().map(n=>n.toFixed(1)).join(",")+" nb"+mealBlockers.length:"";host.dataset.shot=meal&&mealPredS&&mealGhost?[mealPredS.root.position,mealGhost.root.position,camera.position].map(v=>v.toArray().map(n=>n.toFixed(2)).join(",")).join(" | ")+" pick "+JSON.stringify(meal.camPick)+" n"+mealBlockers.length:"";host.dataset.jaw=meal?.jaw?String(meal.jaw.count):"-";host.dataset.remains=String(remains.length);host.dataset.textures=String(renderer.info.memory.textures);
    }
  }
  // 개발 전용: 창이 숨겨져 rAF 가 멈춰도 시간을 흘려 움직임을 확인한다(host.__aquaStep(초)) — 배포 빌드엔 없다
  if(process.env.NODE_ENV!=="production"){const dev=new Map<Swimmer,Jaw>();(host as HTMLElement&{__aquaJaw?:(v:number)=>void}).__aquaJaw=(v:number)=>{for(const m of swimmers.values()){if(!isPredator(m.family)||huntOf(m.family).style==="wrap"||OPEN_MOUTH.test(m.family))continue;let j=dev.get(m);if(!j){j=jawFor(m);dev.set(m,j);}if(v<=0){j.restore();dev.delete(m);}else j.set(v);}};}
  // 개발 전용: 사냥 장면을 바로 다시 본다(host.__aquaHunt("great_white","goldfish"[, true])) — 임시 사냥꾼(id 900000+)을 넣고 가짜 소식으로 장면을 연다. 셋째 값 true 면 다시 보기 카메라(어깨 너머).
  //   이 기기의 '본 소식 번호'는 안 건드린다. 임시 사냥꾼은 음수 id 라 수조 갱신에 안 지워지고 장면이 끝나면 빠진다. 배포 빌드엔 없다
  if(process.env.NODE_ENV!=="production"){let devN=0;(host as HTMLElement&{__aquaHunt?:(pred:string,prey:string,pov?:boolean)=>string}).__aquaHunt=(pred:string,prey:string,pov=false)=>{
    if(meal)return "busy";devN++;const pid=TEMP_HUNTER_ID-100000-devN,a=state.aquarium;
    const fish=[...a.fish,{id:pid,family:pred,stage:2,growH:0,goodH:0,totalH:0} as AquaFish];
    povNext=pov;povBack=0;povOn=false;openNext={item:{n:1e6+devN,id:pid,family:pred,stage:2,ate:{id:-1,family:prey,stage:1}},ghostId:-(1e6+devN),kind:"dev"};
    try{update({...state,aquarium:{...a,fish}});}finally{openNext=null;state={...state,aquarium:a};povNext=false;}
    if(!meal){dropSwimmer(pid);if(!active)draw(0);}
    return meal?huntOf(pred).style:"skipped";};}
  // 개발 전용: 싸움을 바로 본다 — host.__aquaFight("orca","great_white"[, seed, 0 이긴 쪽이 건다 | 1 진 쪽이 건다, 승산 %])
  if(process.env.NODE_ENV!=="production"){let devN=0;const h=host as HTMLElement&{__aquaFight?:(winner:string,loser:string,seed?:number,by?:0|1,p?:number)=>string;__aquaBout?:()=>unknown};
    h.__aquaFight=(winner,loser,seed=7,by=0,p=55)=>{if(meal)return "busy";devN++;const pid=TEMP_HUNTER_ID-200000-devN,a=state.aquarium,crowd=[...a.fish,{id:pid,family:winner,stage:2,growH:0,goodH:0,totalH:0} as AquaFish];
      povNext=false;openNext={item:{n:2e6+devN,id:pid,family:winner,stage:2,ate:{id:-1,family:loser,stage:2},fight:{by:by?-1:pid,p,s:seed}},ghostId:-(3e6+devN),kind:"dev"};
      try{update({...state,aquarium:{...a,fish:crowd}});}finally{openNext=null;state={...state,aquarium:a};}if(!meal){dropSwimmer(pid);if(!active)draw(0);}return meal?"ok":"skipped";};
    h.__aquaBout=()=>{const s=meal?.bout?.sim;return s?{t:+s.t.toFixed(2),phase:s.phase,done:s.done,hits:boutLog.splice(0),eating:meal!.t0>=0,fell:meal!.bout!.fell,bodies:s.bodies.map(b=>({p:b.p.map(v=>+v.toFixed(2)),len:+b.len.toFixed(2),rad:+b.rad.toFixed(2),roll:+b.roll.toFixed(2),curl:+b.curl.toFixed(2),limp:+b.limp.toFixed(2),jaw:+b.jaw.toFixed(2)}))}:meal?{phase:meal.t0>=0?"meal":"wait"}:null;};}
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaAntics?:(sec?:number,all?:boolean)=>unknown}).__aquaAntics=(sec=0,all=false)=>[...swimmers].map(([id,m])=>{const a=anticAt(id,m.family,m.key,fishT+sec);return all?{id,family:m.family,L:m.length,kind:a?.kind??"",on:anticNow.has(m),p:m.root.position.toArray(),q:m.root.quaternion.toArray()}:a?{id,family:m.family,kind:a.kind,u:+a.u.toFixed(2),on:anticNow.has(m),k:+(anticK.get(m)??0).toFixed(2),upY:+new T.Vector3(0,1,0).applyQuaternion(m.root.quaternion).y.toFixed(2),pos:[+m.root.position.x.toFixed(1),+m.root.position.y.toFixed(1),+m.root.position.z.toFixed(1)]}:null;}).filter(Boolean);
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaTime?:()=>number;__aquaCourse?:()=>unknown}).__aquaTime=()=>elapsed;(host as HTMLElement&{__aquaCourse?:()=>unknown}).__aquaCourse=()=>[...swimmers.values()].map((m)=>({family:m.family,jet:m.course.jet??0,rev:m.course.rev??0,amp:m.course.amp,stand:m.course.stand??0,nose:+(m.course.nose??0).toFixed(2),burst:+(m.course.burst??0).toFixed(2),puff:+(m.course.puff??-1).toFixed(2),pos:m.root.position.toArray().map(v=>+v.toFixed(2)),len:+m.length.toFixed(2)}));if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaRocks?:()=>unknown}).__aquaRocks=()=>motion.obstacles.map(o=>({...o})); // 개발 전용: 지금 수조 시각(장면을 정해진 순간으로 넘겨 찍을 때)
  // 개발 전용: 그 종이 막 잠드는 때로 시계를 옮긴다 — host.__aquaSleep("koi") · 누구나 잠든 정도는 host.__aquaSleep()
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaSleep?:(family?:string,skip?:number)=>unknown}).__aquaSleep=(family?:string,skip=0)=>{if(family){let t=Infinity;for(const[id,m]of swimmers)if(m.family===family&&id>=0&&!m.visit)t=Math.min(t,nextSleep(id,family,fishT));fishT=t<Infinity?t+skip:fishT+skip;}return[...swimmers].map(([id,m])=>({id,family:m.family,on:gimNow.get(m)?.kind==="sleep",t:gimNow.get(m)?.t??0,k:gimNow.get(m)?.k??0,land:m.course.sleep??0}));};
  // 개발 전용: 범고래(등 뛰어오르는 물고기)를 누른 것처럼 — host.__aquaBreach() 는 뛰어오른 물고기 id, 없으면 -1
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaGimmick?:(family?:string)=>unknown}).__aquaGimmick=(family?:string)=>[...swimmers].filter(([,m])=>!family||m.family===family).map(([id,m])=>{const ok=family?forceGimmick(id,m):gimNow.has(m),g=gimNow.get(m);return{id,family:m.family,ok,kind:g?.kind??"",t:g?.t??0,k:g?.k??0,lag:(m as unknown as StepFish).lag??0,rest:(m as unknown as StepFish).swim?.rest??0,land:m.course.land??0,p:m.root.position.toArray().map(v=>+v.toFixed(2)),h:new T.Vector3(1,0,0).applyQuaternion(m.root.quaternion).toArray().map(v=>+v.toFixed(3)),len:+shownLength(m).toFixed(2),jaw:!!m.feedJaw,hold:+(m.course.paws?.hold??0).toFixed(2)};});
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaBreach?:(family?:string)=>number}).__aquaBreach=(family?:string)=>{for(const[id,m]of swimmers)if(family?m.family===family:trickOf(m.family)){startleFish(id);events.fish(id);return id;}return -1;};(host as HTMLElement&{__aquaBreachPlan?:()=>unknown}).__aquaBreachPlan=()=>({tall,wide,deep,plans:[...breaches.values()].map(b=>b.plan)});
  // 개발 빌드 — 그 계열 첫 물고기를 누른 것처럼 놀라게 한다(땅에서 쉬는 중이면 통통 걷기). 돌려주는 값은 놀란 몸짓 종류
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaStartle?:(family:string)=>string}).__aquaStartle=(family:string)=>{for(const[id,m]of swimmers)if(m.family===family){startleFish(id);return startles.get(id)?.kind??(breaches.has(id)?"trick":"none");}return "missing";};
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaLodge?:()=>unknown}).__aquaLodge=()=>({root:()=>lodge.v?.root,site:lodge.site,sticks:lodge.sticks,trips:[...trips.values()].map(t=>({id:t.id,seed:t.seed,s:+t.s.toFixed(2),k:t.k}))});
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaCam?:()=>unknown}).__aquaCam=()=>({look:lookAt.toArray(),cam:camera.position.toArray(),hero:{...hero},focusK,beachK,goal:focusGoal.toArray(),tall,wide,deep,fish:[...swimmers.values()].map(m=>[m.family,m.root.position.toArray().map(v=>+v.toFixed(2)),m.root.visible])});
  // 개발 전용: 행사 손님을 바로 부른다(host.__aquaGuest(key?, 초?)) — key 를 안 주면 지금 행사의 손님. 지금 손님 key(없으면 "none") · 빠르기 확인(host.__aquaPace(배율?) — 0 이면 날짜대로)
  if(process.env.NODE_ENV!=="production"){(host as HTMLElement&{__aquaGuest?:(key?:string,sec?:number)=>string}).__aquaGuest=(key?:string,sec=30)=>{const k=key??visitorFor(state.season?.keys??[]);if(!k||reduced.matches)return "none";if(!startGuest(k,Math.max(4,sec)))return "none";if(!active)draw(0);return k;};
    (host as HTMLElement&{__aquaPace?:(k?:number)=>unknown}).__aquaPace=(k?:number)=>{if(k!==undefined){paceDev=Math.max(0,k);paceAt=-1;}return{pace,fishT,elapsed,dated:swimPaceAt(gameClock()),guest:guest?{key:guest.key,t:guest.t0<0?-1:+(elapsed-guest.t0).toFixed(2),dur:+guest.dur.toFixed(1),w:+(swimmers.get(GUEST_ID)?.visit?.w??0).toFixed(3),pos:swimmers.get(GUEST_ID)?.root.position.toArray().map(v=>+v.toFixed(2)),visible:!!swimmers.get(GUEST_ID)?.root.visible}:null};};}
  // 개발 전용 — 물의 상태: 가장 센 물살 · 그 자리의 물살 · 헤치는 몸 수 · 계산 시간(ms 가운데값 · 상위 5%)
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaWater?:(x?:number,y?:number,z?:number)=>unknown}).__aquaWater=(x=0,y=0,z=0)=>{const f=water.flow();if(!f)return null;let m=0;for(let q=0;q<f.u.length;q++)m=Math.max(m,Math.hypot(f.u[q],f.v[q],f.w[q]));const o=[0,0,0];f.wake(x,y,z,o);const ms=[...((host as HTMLElement&{__aquaWaterMs?:number[]}).__aquaWaterMs??[])].sort((a,b)=>a-b);return{max:m,wake:[...o],push:OCEAN.aquaPushA.value.filter(v=>v.w>0).map(v=>v.toArray().map(n=>+n.toFixed(2))),ms:[ms[ms.length>>1],ms[Math.floor(ms.length*.95)]]};};
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaRelief?:(v:number)=>void}).__aquaRelief=v=>{SKIN_RELIEF.value=v;};
  // 개발 전용: 장면 · 그리기 수를 들여다본다(host.__aquaScene()) — 어떤 덩어리가 무엇을 그리는지 끄고 켜서 가린다. 배포 빌드엔 없다
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaScene?:()=>unknown}).__aquaScene=()=>({scene,camera,renderer});
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaEye?:(eye?:number[],look?:number[])=>void}).__aquaEye=(eye,look)=>{devEye=eye&&look?[eye,look]:null;};
  if(process.env.NODE_ENV!=="production")(host as HTMLElement&{__aquaStep?:(s:number)=>void}).__aquaStep=(sec:number)=>{if(swaps.length)flushSwaps();for(let t=0;t<sec;t+=1/30){elapsed+=1/30;draw(1/30);}};
  /** 점 입자(거품) 크기 — 그리는 버퍼 높이의 절반 */
  // 점은 장면 그림에 찍힌다 — 계단 3(장면 그림 0.75배)이면 그만큼 작게
  const syncPointScale=()=>{WATER_LIGHT.aquaPointScale.value=Math.max(1,canvas.height*postNow.scale()/2);};
  const tick=(time:number)=>{if(!active||disposed)return;
    const raw=lastRaf?time-lastRaf:0;lastRaf=time;const gap=previous?time-previous:0;
    if(!previous||gap>=MIN_FRAME_MS){
      if(swaps.length&&time-lastFlush>=150){lastFlush=time;flushSwaps();}
      const dt=Math.min(gap/1000,.08);previous=time;elapsed+=dt;draw(dt);const ratio=pacer.feed(gap,raw);if(ratio!==null){renderer.setPixelRatio(ratio);syncPointScale();}
      // 해상도 바닥 아래의 후처리 계단(framepace POST_LEVELS) — 바뀐 다음 프레임부터
      if(pacer.level()!==postLevel){postLevel=pacer.level();postNow.setLevel(postLevel);syncPointScale();}
    }else pacer.observe(raw);
    frame=requestAnimationFrame(tick);};
  // 셰이더는 그리기 전에 모아서 짓는다(되는 기기는 백그라운드에서) — 첫 장이 메인 스레드를 붙잡지 않게.
  // ⚠ 실제로 그릴 그림(후처리의 장면 그림 · 반 크기 그림 · 화면)을 묶고 짓는다(post.compile) — 예전엔 아무것도 안 묶은 채 지어 화면용 프로그램이 나왔고, 첫 장에서 전부 다시 지었다.
  //   묶음(인스턴스) 재질도 다른 프로그램이라 먼저 짓는다
  function precompile(){
    if(disposed)return;
    if(batchesDirty){batchesDirty=false;rebuildBatches();}
    void postNow.compile(scene,camera).catch(()=>{}).then(()=>{if(disposed||lost)return;compiled=true;schedule();if(!active)draw(0);});
  }
  function schedule(){const run=!disposed&&!lost&&sized&&compiled&&visible&&!document.hidden&&!reduced.matches&&!state.editing&&!photoOn;
    host.dataset.paused=String(!run);if(active===run)return;active=run;cancelAnimationFrame(frame);previous=0;lastRaf=0;if(run)frame=requestAnimationFrame(tick);
    else requestFlush();
  }
  // 크기만 바뀌면(주소창이 나타났다 사라질 때 · 전체 보기) 돌아가는 중엔 크기만 고친다 — 한 장 더 그리면 모든 물고기 방향이 튀었다
  const resize=()=>{const r=host.getBoundingClientRect();if(!r.width||!r.height)return;camera.aspect=r.width/r.height;camera.updateProjectionMatrix();renderer.setSize(r.width,r.height,false);syncPointScale();
    const first=!sized;sized=true;if(first)schedule();if(!active)draw(0);};
  observer=new ResizeObserver(resize);observer.observe(host);
  intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;schedule();});intersection.observe(host);
  on(document,"visibilitychange",schedule);on(reduced,"change",schedule);
  // 움직임 줄이기로 바뀌면 한 장 그린다 — 진행 중인 사냥 장면을 끝내고(draw 의 finishMeal) 먹이 · 물을 멈춘 모습으로
  on(reduced,"change",()=>{if(!active)draw(0);});
  // 연결이 끊기면 멈추고 알린다. 브라우저가 되돌려 주면(restored) three 가 자원을 다시 올린다 — 이어서 돈다
  on(canvas,"webglcontextlost",(e:Event)=>{e.preventDefault();lost=true;schedule();if(events.lost)events.lost();else events.error(ERROR_LOST);});
  // 되돌려 받으면 three 가 형상 · 텍스처 · 그림(렌더 타깃 · 깊이 그림)은 다음에 쓸 때 다시 올린다. 직접 다시 지어야 하는 건 둘이다(2026-11-11):
  //   ① 환경광 — PMREM 은 GPU 에서만 구운 그림이라 다시 올릴 원본이 없어 물고기 · 바위에 비치는 빛이 까맣게 됐다 → 다시 굽는다.
  //      옛 텍스처는 dispose 하지 않는다 — 끊기기 전 연결의 three 내부가 들고 있던 것이라 지우면 '다른 연결의 객체' 경고만 나고, 참조를 놓으면 같이 사라진다
  //   ② 셰이더 — 프로그램도 다 사라졌다. 바로 그리면 첫 장에서 전부 메인 스레드로 다시 지어 멈춘다 → 처음 열 때처럼 모아 지은 뒤 돈다
  on(canvas,"webglcontextrestored",()=>{lost=false;batchesDirty=true;
    envMap=underwaterEnvironment(renderer);scene.environment=envMap;
    compiled=false;schedule();precompile();events.restored?.();});
  // 사진 모드 — 한 손가락은 돌리기 · 기울이기(돔은 둘러보기), 두 손가락은 집어 확대. 물고기를 눌러도 고르지 않는다
  const fingers=new Map<number,{x:number;y:number}>();let photoPinch:{gap:number;zoom:number}|null=null;
  const gapOf=()=>{const [a,b]=[...fingers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  const photoView=():PhotoView=>inDome?"dome":inTunnel?"tunnel":"outside";
  const photoNow=():PhotoCam=>({angle,pitch,zoom:photoZoom,yaw:domeYaw});
  function setPhotoCam(next:Partial<PhotoCam>,tell=false):PhotoCam{
    const c=clampPhotoCam({...photoNow(),...next},photoView());angle=c.angle;pitch=c.pitch;photoZoom=c.zoom;domeYaw=c.yaw;
    if(!active)draw(0);if(tell)events.photoCam?.(c);return c;}
  const photoDown=(e:PointerEvent)=>{fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId);}catch{/* 이미 놓은 손가락 */}
    if(fingers.size===2){start=null;photoPinch={gap:gapOf(),zoom:photoZoom};}else if(fingers.size===1)start={x:e.clientX,y:e.clientY,angle,pitch,pan,yaw:domeYaw};};
  const photoMove=(e:PointerEvent)=>{if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(photoPinch&&fingers.size>=2){setPhotoCam({zoom:pinchZoom(photoPinch.zoom,photoPinch.gap,gapOf())},true);return;}
    if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(inDome)setPhotoCam({yaw:start.yaw+dx*.006,pitch:start.pitch+dy*.001},true);
    else{const pr=Math.max((wide-1)*3,((habitat?.beachRest?.right??5)-2)*wide);pan=clamp(start.pan-dx*.02,-(wide-1)*3,pr);setPhotoCam({angle:start.angle+dx*.003,pitch:start.pitch+dy*.001},true);}};
  const photoUp=(e:PointerEvent)=>{fingers.delete(e.pointerId);if(fingers.size<2)photoPinch=null;
    // 두 손가락에서 하나를 떼면 남은 손가락으로 이어서 돌린다(튀지 않게 지금 자리에서 새로 잰다)
    const rest=[...fingers.values()][0];start=rest?{x:rest.x,y:rest.y,angle,pitch,pan,yaw:domeYaw}:null;};
  // 보통 보기(main 2026-11-14 자유롭게 보기) — 사진 모드면 위의 사진 손잡이가 받는다
  // start 는 draw(placeCamera)에서도 본다(끌고 있는 동안은 저절로 흘러가지 않는다) — 그래서 함수 위에서 미리 선언한 것을 쓴다
  // 자유롭게 보기(2026-11-14) [사용자: "수조에서 자유롭게 볼 수 있도록"] — 예전엔 좌우 ±0.4 rad · 위아래 조금만 돌았다. 이제 밖에서 볼 땐 좌우 ±1.1 rad(옆유리 쪽까지)
  //   · 위아래 더 크게(전체 보기에선 세로로 끌어도 페이지가 안 움직인다 — CSS touch-action) · 두 손가락으로 벌리면 다가가고 모으면 물러난다 · 휠도 같다. 터널 · 돔은 예전 범위
  const pts=new Map<number,{x:number;y:number}>();let pinch:{d:number;z:number}|null=null;
  const pinchD=()=>{const v=[...pts.values()];return v.length<2?0:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y);};
  const down=(e:PointerEvent)=>{if(photoOn){photoDown(e);return;}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===2&&!inTunnel){pinch={d:Math.max(1,pinchD()),z:userZoom};start=null;try{canvas.setPointerCapture(e.pointerId);}catch{}return;}
    if(!e.isPrimary)return;start={x:e.clientX,y:e.clientY,angle,pitch,pan,yaw:domeYaw,touch:lastTouch};lastTouch=elapsed;try{canvas.setPointerCapture(e.pointerId);}catch{/* 이미 끝난 손가락 */}};
  const move=(e:PointerEvent)=>{if(photoOn){photoMove(e);return;}if(pts.has(e.pointerId))pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&pts.size>=2){userZoom=clamp(pinch.z*pinch.d/Math.max(1,pinchD()),ZOOM_MIN,ZOOM_MAX);lastTouch=elapsed;if(!active)draw(0);return;}
    if(!start)return;const free=!inTunnel&&!inDome;if(inDome)domeYaw=start.yaw+(e.clientX-start.x)*.006;const maxA=free?(state.freeCam?2.75:1.45):.4;if(beachPan===null||state.selectedFish!=null||state.freeCam)angle=clamp(start.angle+(e.clientX-start.x)*(free?.0055:.003),-maxA,maxA);pan=clamp(start.pan-(e.clientX-start.x)*panPerPx,-panReach,panRight);lastTouch=elapsed;pitch=clamp(start.pitch+(e.clientY-start.y)*(free?.0024:.001),free?-.38:-.10,free?.66:.13);if(!active)draw(0);};
  const drop=(e:PointerEvent)=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;};
  const cancel=(e:PointerEvent)=>{if(photoOn){photoUp(e);return;}drop(e);
    // 홈에서 페이지가 손가락을 가져갔다 — 가져가기 전 몇 px 만큼 기운 시점을 되돌리고, 만진 것으로 치지 않는다(다가가는 눈이 8초 쉬지 않게)
    if(start&&state.hero&&!inTunnel){angle=start.angle;pitch=start.pitch;pan=start.pan;lastTouch=start.touch??lastTouch;}start=null;};
  const wheel=(e:WheelEvent)=>{if(photoOn||inTunnel||!(e.ctrlKey||(state.freeCam&&!state.hero)||canvas.closest(".is-full")))return; /* 전체 보기 · 자유 시점 · 트랙패드 집기(ctrlKey)에서 휠 확대/축소 — 홈에선 휠이 페이지를 내린다 */e.preventDefault();userZoom=clamp(userZoom*Math.exp(e.deltaY*.0012),ZOOM_MIN,ZOOM_MAX);lastTouch=elapsed;if(!active)draw(0);};
  const end=(e:PointerEvent)=>{if(photoOn){photoUp(e);return;}drop(e);if(!start)return;const moved=Math.hypot(e.clientX-start.x,e.clientY-start.y);start=null;if(moved>8)return;
    const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);
    if(state.editing&&state.placing){const floorHit=habitat?ray.intersectObject(habitat.floor)[0]:null;const point=floorHit?.point??ray.ray.intersectPlane(floorPlane,hitPoint);if(point){const p=worldToDecor(point.x,point.z/deep,wide);events.place(p.x,p.y);}return;}
    const owner=(o:T.Object3D|null)=>{while(o&&!o.userData.type)o=o.parent;return o;};
    if(state.editing){const hit=ray.intersectObjects([...decorations.values()].map(m=>m.root),true)[0],o=hit?owner(hit.object):null;if(o?.userData.type==="decor"){events.decor(o.userData.id);return;}
      // 넓어진 바다(2026-12-24 수조 v2)에선 장식이 화면에서 10px 안팎이다 — 빗나가면 28px 안의 가장 가까운 장식을 고른다(물고기 탭과 같은 규칙)
      let best=-1,bd=28;for(const[id,m]of decorations){hitPoint.copy(m.root.position).project(camera);if(hitPoint.z>1)continue;const d=Math.hypot((hitPoint.x-ndc.x)*r.width*.5,(hitPoint.y-ndc.y)*r.height*.5);if(d<bd){bd=d;best=id;}}
      if(best>=0)events.decor(best);return;}
    // 보기 모드는 물고기만 — 장식이 앞에 있으면 장식이 탭을 가로챘다. 치어는 10~14px 이라, 빗나가면 24px 안의 가장 가까운 물고기를 고른다
    // 고를 수 있는 몸만(2026-11-23) — Raycaster 는 숨긴 몸도 맞혀서, 다시 보기를 기다리며 숨긴 사냥꾼 · 사냥 장면의 유령(음수 id) · 숨어 기다리는 손님이
    //   탭을 가로챘다(고른 물고기가 말없이 풀리고 카메라가 안 보이는 사냥꾼을 따라갔다). 사진 고르기(photoPoints)와 같은 거름
    const pickable=(id:number,m:Swimmer)=>id>0&&!m.visit&&!m.root.userData.guest&&m.root.visible;
    const hit=ray.intersectObjects([...swimmers].filter(([id,m])=>pickable(id,m)).map(([,m])=>m.root),true)[0],o=hit?owner(hit.object):null;
    if(o?.userData.guest)return; // 행사 손님 — 고를 수 없다(물고기 목록 · 카드에 없다)
    if(o?.userData.type==="fish"){startleFish(o.userData.id);events.fish(o.userData.id);return;}
    const px=e.clientX-r.left,py=e.clientY-r.top;let best=-1,bestD=24;
    for(const[id,m]of swimmers){if(!pickable(id,m))continue;projected.copy(m.root.position).project(camera);if(projected.z>1)continue;const d=Math.hypot((projected.x+1)/2*r.width-px,(1-projected.y)/2*r.height-py);if(d<bestD){bestD=d;best=id;}}
    if(best>=0){startleFish(best);events.fish(best);}
    else if(state.selectedFish!=null){events.fish(-1);}
  };
  on(canvas,"pointerdown",down);on(canvas,"pointermove",move);on(canvas,"pointerup",end);on(canvas,"pointercancel",cancel);on(canvas,"wheel",wheel,{passive:false});
  update(initial);
  // 크기는 바로 한 번 잰다 — ResizeObserver 는 화면이 그려질 때만 와서, 뒤에 숨은 탭에선 첫 크기를 못 받았다(그리기는 셰이더를 다 지은 뒤)
  resize();
  precompile();
  return {
    update,
    /** 잡아먹기 소식 n 을 사냥꾼 시점으로 다시 본다. 사냥꾼이 수조를 떠났으면 잠깐 불러온다(장면이 끝나면 빠진다). 저장 · 본 소식 번호는 안 건드린다 */
    replay(n:number):"ok"|"busy"|"missing"|"reduced"|"skipped"{
      if(disposed)return "skipped";if(photoOn)return "busy";if(meal&&meal.kind==="real")return "busy";if(reduced.matches)return "reduced";
      const a=state.aquarium,item=(a.news??[]).find(x=>x.n===n&&x.ate);if(!item||!item.ate)return "missing";
      // 내 다시 보기가 나오는 중이면 조용히 끝내고 새로 연다(끝 알림을 쏘면 화면이 다시 보기가 끝난 줄 알고 카드 줄을 연다)
      if(meal)finishMeal(true);
      // 사냥꾼은 소식에 적힌 그때 모습으로(hunt.ts replayHunter) — 수조의 그 물고기가 자랐거나 떠났으면 그때 모습으로 잠깐 불러온다
      replayN++;const pick=replayHunter(item,a.fish,TEMP_HUNTER_ID-replayN,fishArtKey);
      const fish=pick.temp?[...a.fish,{...pick.temp,growH:0,goodH:0,totalH:0} as AquaFish]:a.fish;
      povNext=true;povBack=0;povOn=false;openNext={item:{...item,id:pick.id},ghostId:-(2e6+replayN),kind:"replay"};
      try{update({...state,aquarium:{...a,fish}});}finally{openNext=null;state={...state,aquarium:a};povNext=false;}
      if(meal)return "ok";
      // 장면을 못 열었다(먹이 · 사냥꾼 모델 검수 전 · 짓다 던짐) — 불러온 임시 사냥꾼을 남기지 않는다(음수 id 라 상태 갱신이 안 지운다)
      if(pick.temp)dropSwimmer(pick.id);if(!active)draw(0);
      return "missing";},
    /** 다시 보기를 그만 본다(그만 보기 버튼, 2026-11-13) — 끝까지 본 것과 같은 정리(finishMeal) · 끝 알림. 실제 사냥 장면은 멈추지 않는다 */
    stopReplay():boolean{if(disposed||!meal||meal.kind==="real")return false;finishMeal();if(!active)draw(0);return true;},
    /** 먹이를 줬다 — 물고기 길 함수가 받는 자리(motion.feed)에 남긴다. atX 는 수조 가로(-4.5 ~ 4.5, 넓힌 만큼) */
    feed(atX){if(disposed)return;motion.feed={t:elapsed,x:clamp(atX??0,-4.5*wide,4.5*wide)};
      // 멈춰 있으면(움직임 줄이기 · 숨김) 먹이를 한 장면으로 그리고, 먹이 창이 지나면 한 번 더 그려 거둔다(food.ts 가 벽시계로 잰다)
      if(!active){draw(0);window.clearTimeout(foodTimer);foodTimer=window.setTimeout(()=>{if(!disposed&&!active)draw(0);},FOOD_LIFE*1000+60);}},
    photoStart(){
      if(disposed||lost||!compiled)return "skipped";if(photoOn)return "ok";if(meal)return "busy";
      photoSaved={angle,pitch,pan,yaw:domeYaw};photoOn=true;photoZoom=1;start=null;fingers.clear();pinch=null;
      canvas.style.touchAction="none";schedule();draw(0);return "ok";},
    photoEnd(){
      if(!photoOn)return;photoOn=false;fingers.clear();pinch=null;start=null;
      if(photoSaved){angle=photoSaved.angle;pitch=photoSaved.pitch;pan=photoSaved.pan;domeYaw=photoSaved.yaw;}photoSaved=null;photoZoom=1;
      postNow.setGrade(null);canvas.style.touchAction=touchRule();
      // 시계를 다시 돌린다 — previous 를 0 으로 두고 시작해(schedule) 멈춘 동안의 시간이 한 프레임에 몰리지 않는다
      if(!disposed){schedule();if(!active)draw(0);}},
    photoCamera(next){return next&&photoOn?setPhotoCam(next):photoNow();},
    photoFilter(id){if(disposed)return;postNow.setGrade(photoOn?photoGrade(id):null);if(!active)draw(0);},
    photoPoints(){
      const out:{id:number;x:number;y:number;depth:number}[]=[];if(disposed||!photoOn)return out;
      for(const[id,m]of swimmers){if(id<=0||!m.root.visible)continue;
        projected.copy(m.root.position);projected.y+=shownLength(m)*.12;projected.project(camera);
        if(projected.z>1||projected.z<-1)continue;const x=(projected.x+1)/2,y=(1-projected.y)/2;if(x<0||x>1||y<0||y>1)continue;
        out.push({id,x,y,depth:camera.position.distanceTo(m.root.position)});}
      return out;},
    photoCapture(){
      if(!photoOn||disposed||lost||!sized||!compiled)return null;
      const gl=renderer.getContext();if(gl.isContextLost())return null;
      const r=host.getBoundingClientRect(),cur=renderer.getPixelRatio();
      const dims=gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array|null;
      const maxSize=Math.min(renderer.capabilities.maxTextureSize,Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))||4096,dims?Math.min(dims[0],dims[1]):4096);
      const want=captureRatio({cssW:r.width,cssH:r.height,ratio:cur,maxSize});
      // 한 일 안에서: 배율 올리기 → 그리기 → 2D 캔버스로 옮기기. 기다리면(await) 브라우저가 그림판을 비워 빈 사진이 된다
      const shoot=(ratio:number):HTMLCanvasElement|null=>{
        renderer.setPixelRatio(ratio);syncPointScale();draw(0);
        if(gl.isContextLost())return null;
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;if(!w||!h)return null;
        const out=document.createElement("canvas");out.width=w;out.height=h;const ctx=out.getContext("2d");if(!ctx)return null;
        ctx.drawImage(canvas,0,0,w,h);return out;};
      try{
        let shot:HTMLCanvasElement|null=null;
        try{shot=shoot(want);}catch{shot=null;}
        // 큰 그림이 안 되면(메모리 · 드라이버) 지금 배율로 한 번 더
        if(!shot&&want>cur){try{shot=shoot(cur);}catch{shot=null;}}
        return shot;
      // 배율은 늘 되돌린다 — 찍는 도중 연결이 끊겨도 브라우저가 되돌려 준 뒤 2배로 계속 돌지 않게. 다시 그리기만 살아 있을 때
      }finally{if(!disposed){renderer.setPixelRatio(cur);syncPointScale();if(!gl.isContextLost())draw(0);}}},
    shoreGo(side){if(disposed||beachPan===null)return;const xs:number[]=[];for(const[id,m]of swimmers){if(id<=0||!ashore(m))continue;newsP.copy(m.root.position).project(camera);if(newsP.x*side>SHORE_SEEN)xs.push(midPan(m));}
      const to=shoreStop(xs,side,5);if(to===null)return;pan=clamp(to,-panReach,panRight);lastTouch=elapsed;if(!active)draw(0);},
    resetCamera(){if(disposed)return;angle=0;pitch=0;pan=0;beachPan=null;userZoom=1;domeYaw=0;lastTouch=elapsed;heroDrop(hero);hero.k=0;if(!active)draw(0);},
    dispose,
  };
  } catch (e) { dispose(); throw e; }
}

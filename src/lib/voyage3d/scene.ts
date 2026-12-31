/* 바다 여행 장면 — 항해와 낚시를 한 장면에서 잇는다. 규칙은 voyage · voyageround(순수)이고 여기는 그리고 · 입력을 넘기고 · 일어난 일을 알린다.
 * three.js(수조와 같은 것) 위에 바다 · 하늘 · 섬 · 배 · 사람을 직접 짓는다. 해상도는 수조의 속도 조절기(framepace)를 같이 쓴다. */
import * as T from "three";
import { fishShape, Shoal, type ShoalView } from "./shoal";
import { asset } from "../base.ts";
import { HOIST_S, handSpot, hoistPath, poseCatch } from "./landing.ts";
import { disposeFishFace } from "../aqua3d/faces.ts";
import { FISH_GLB, GlbLibrary, fishMotion, measure } from "../aqua3d/glb.ts";
import { RENDER_RATIO_MAX, MIN_FRAME_MS, createPacer, ratioFloor, screenCadence, type PaceMemo } from "../aqua3d/framepace.ts";
import { gameHourOf, type FishWx } from "../fishingworld.ts";
import { CRATE_N, HOME_KEY, PLACES, DRIFT_MIN, inCape, SURGE, surgeVerdict, surgeWait, boatOf, courseLanes, flowAt, groundAt, passRing, ringMissed, ringReach, placeAt, placeOf, ringsTo, seaRoute, schoolAt, shoreCalm, speedOf, startPose, startSail, stepSail, swellK, swellBase, seaClock, SEA_LOOP_S, autoHelm, waveAt, windAt, zoneOf, type Boat, type Helm, type Place, type Ring, type Sail } from "../voyage.ts";
import { FLY_S, idleRound, stepRound, type Round } from "../voyageround.ts";
import { backHelm, newPilot, pilotStep, pilotWatch, startWatch, type Pilot } from "../seapilot.ts";
import { FOLLOW_GAP, FOLLOW_NEAR, FOLLOW_STUCK_S, followGap, followNext, followPoint, followStale, followStuck, roomy } from "../seafollow.ts";
import { LEAP_ODDS, gloryBursts, leapScale } from "../seanews.ts";
import { fightPose, readFight, riseOf, surfaceScale } from "../fightshow.ts";
import { Cord, cordMaterial, cordView } from "./cord.ts";
import { furlSails, hulkOf, makeBoat, SLOOP, type BoatModel } from "./boats.ts";
import { DuelStage3D, type DuelStage } from "./duelstage.ts";
import { Beams, Shots, gunNight, mountGun, type Gun } from "./cannon.ts";
import { GUN_FREE_M, boatHp, hitOdds, hullFired, hullHit, hullPct, hullSafe, hullSwap, inHarbor, newHull, pickTarget, type GunNo, type Hull } from "../seacannon.ts";
import { gunOf as gunSpec, type GunKind } from "../seaguns.ts";
import { Planks } from "./planks.ts";
import { Wreck } from "./wreck.ts";
import { FIX_STEP_S, addWound, crashLoss, hullBump, hullFix, hullFrom, listOf, mendWounds, ramLoss, sagOf } from "../seawreck.ts";
import { Bumper, Lurch, RAM_HARD, RAM_FERRY_S, RAM_SOFT, boatMass, newTouch, packRam, ramPower, ramPush, ramShare, ramSpin, touch } from "../seabump.ts";
import { Spray, Wake, makeGulls, makeProps, makeRain } from "./fx.ts";
import { besideOf, sideOf, type Ride } from "../seacrew.ts";
import { laneStep, newLane, planHaul, TOW_V, towArc, towAt, towBump, towSlip, type Haul } from "../seatow.ts";
import { seaNow } from "../searoom.ts";
import { TowRocks } from "./towrocks.ts";
import { CapeSea } from "./capesea.ts";
import { PenguinRaft, RAFT } from "./penguinraft.ts";
import { FARM_HULL, SeaFarms } from "./farms.ts";
import { quayGround, seaFloor } from "../quay.ts";
import { CAPE_KEY } from "../capefamilies.ts";
import { Crew, crewSpot, rideSpot, type CrewAct } from "./crew.ts";
import { Hero, heroSkin, type HeroState } from "./hero.ts";
import { Peg, type Shelf } from "./peg.ts";
import type { Outfit } from "../voyagewear.ts";
import { makeIslands } from "./islands.ts";
import { SeaBoss, type BossOut } from "./bossfish.ts";
import { makeBottle, makeChest } from "./flotsam.ts";
import { disposeTree } from "./kit.ts";
import { SeaLife } from "./life.ts";
import { Beacon } from "./beacon.ts";
import { Flag, SeaPlay } from "./seaplay.ts";
import { decoOf, type DecoItem } from "../sealog.ts";
import { Surge } from "./surge.ts";
import { type Mate, Others, SINK_S, otherCap, type OtherAct, type OtherSrc } from "./others.ts";
import { anticOf } from "../duelplay.ts";
import type { EmoteKey } from "../seaemotes.ts";
import { makeOcean } from "./ocean.ts";
import { Baker, foamTile, lightNetTile, leafTile, matterTile, waveTile } from "./bake.ts";
import { stage } from "./matter.ts";
import { makePhotos } from "./photo.ts";
import { Mirror } from "./mirror.ts";
import { Swap } from "./lite.ts";
import { OVERLAY, Post, seesAll, untoned } from "./post.ts";
import { CloudMap, makePalette, makeSky, setPalette } from "./sky.ts";
import { makeFarLand } from "./farland.ts";
import { waterAt } from "./waters.ts";
import { loopRate } from "./sealoop.ts";

export type Hud = { mode: "sail" | "fish"; x: number; z: number; heading: number; speed: number; top: number; fuel: number; combo: number; comboLeft: number; air: number; rush: number; drift: number; place: string | null; school: boolean; canAnchor: boolean; dest: string | null; destDist: number; destAngle: number; round: Round; aim: number; wind: { angle: number; power: number }; hour: number; crates: { x: number; z: number }[]; bottle: { x: number; z: number } | null; shoals: { x: number; z: number }[]; /** cannon (null = switched off): my hull, reload 0..1, whether I cannot be hit right now, who the gun is on */ gun: { hp: number; max: number; /** 구멍 자리(seawreck) */ holes: string; load: number; safe: boolean; to: string | null; dist: number } | null; fps: number; ratio: number; ready: boolean };
export type VoyageEvents = { hud: (h: Hud) => void; /** 끌려가는 동안 i 번째 바위를 지났다 — hit 부딪혔나(키를 잡은 화면만) */ tow?: (e: { i: number; hit: boolean }) => void; ring: (combo: number) => void; crate: (id: number) => void; /** 떠다니는 유리병을 건졌다 */ bottle: (id: string) => void; found: (key: string) => void; jump: (air: number) => void; meet: (boat: string) => void; whale: () => void; turbo: () => void; stream: () => void; crash: (hard: number) => void; /** 큰 파도 — 온다(어느 쪽에서) · 타 넘었다 · 끄떡없다 · 가라앉는다 · 출발점으로 돌아왔다 */ surge: (e: SurgeEvent) => void; /** 같은 바다 사람에게 알릴 일(큰 파도가 왔다 · 가라앉기 시작했다 — 2026-12-18 화면 맞추기) */ share?: (e: SeaShare) => boolean | void; /** cannon - fired / my shot landed / I was hit / missed / bounced off / sunk / back at the harbor */ gun?: (e: GunEvent) => void; /** 배끼리 부딪혔다(lib/seabump) — who 상대 이름표(null 이면 여객선) · mine 내가 들이받았나 · hard 세게 */ ram?: (e: { who: string | null; mine: boolean; hard: boolean; /** 부서졌으면 남은 체력 · 가득 찬 체력(seawreck) */ hp?: number; max?: number }) => void; /** 자동 항해 — 닿음 · 막힘 · 손으로 몰아 꺼짐 */ auto?: (e: "arrive" | "stuck" | "off" | "lost") => void; phase: (r: Round, was: Round["phase"]) => void; lost: () => void; restored: () => void };
export type SurgeEvent = { kind: "come"; side: "left" | "right" | "ahead" | "behind"; safe: boolean } | { kind: "ride" | "shrug" | "sink" | "back" };
/** 가라앉는 데 걸리는 시간(초) — 끝나면 출발점에서 다시 나온다 */
export { SINK_S };
export type SeaShare = { k: "g"; x: number; z: number; f: number } | { k: "k"; r: 1 | -1; /** sunk by this shooter's cannon */ b?: string } | { k: "f"; v: string | null; h: boolean; /** gun kind */ g?: string } | /** 배끼리 부딪혔다 */ ReturnType<typeof packRam>;
/** gun - the kind (lib/seaguns) that fired it */
export type GunEvent = { kind: "fired"; to: string | null; hit: boolean } | { kind: "landed"; to: string; hit: boolean; gun: string } | { kind: "hit"; by: string; hp: number; max: number; gun: string } | { kind: "miss" | "safe"; by: string; gun: string } | { kind: "sunk"; by: string; fishing: boolean; gun: string } | { kind: "back" } | { /** 우리 항구 가게에서 다 고쳤다 */ kind: "fixed"; max: number };
/** 옷장에서 어디를 보나 — [거리, 눈 높이, 보는 높이, 화각] */
export type Focus = "all" | "head" | "feet" | "back";
/** 돌고래가 뛰는 박자(바다 시계 1.7 단위) — 한 바퀴에 정수 번이라 2시간마다 모든 돌고래가 한 번 튀지 않는다(2026-12-21, 0.55 → 0.5499) */
const POD_R = loopRate(0.55, 1.7);
const DRESS: Record<Focus, readonly [number, number, number, number]> = { all: [8, 1.35, 0.98, 34], head: [2.5, 1.72, 1.62, 34], feet: [3.3, 0.86, 0.16, 34], back: [5.2, 1.45, 1.16, 34] };
/** 그래픽 연결이 끊겨 장면을 새로 지을 때 이어 갈 것 — 배 자리 · 속도 · 간 거리 · 낚시 판 · 가던 곳. 구워 둔 그림(구름 · 물결 · 결 · 둘레 빛)은 연결이 돌아와도 비어 있어서 통째로 새로 짓는다 */
export type VoyageSnap = { sail: Sail; mode: "sail" | "fish"; side: 1 | -1; aim: number; round: Round; dest: string | null; /** 자동 항해 중이었나 */ auto?: boolean; /** 가라앉던 중이면 그 진행(장면을 새로 지어도 끝까지 가라앉고 집으로 — 안 그러면 화면이 어두운 채 남았다) */ sink?: { t: number; roll: 1 | -1 } };
export type VoyageStart = { resume?: VoyageSnap | null; boat: string; at: string; look: Outfit; crates: readonly { id: number; x: number; z: number }[]; found: readonly string[]; now: () => number; wx: () => FishWx; quality?: "high" | "low"; reduced?: boolean; /** my gun kind (lib/seaguns) */ gun?: string; /** 지난번에 부서진 채로 둔 배(seawreck.readWreck) */ wreck?: { pct: number; w: string } | null; /** 후처리(빛 번짐 · 색 보정)를 켠다 — 새 화면 미리보기 */ fx?: boolean };
/** boss — 주인 전용 모델(public/aqua/models/boss) · 없으면 종 모델이나 그림 */
export type Catchable = { key: string; cm: number; family: string; boss?: string; /** GRADES index (aquarium.ts) - only drives the landing sparkle, never the round rules */ grade?: number };
/** 대결 상대 — act: 지금 몸짓 · fish: 이번에 던져 낚은 물고기(같은 물고기면 늘 같은 객체 — 바뀌면 모델을 다시 받는다). 모르면 null */
export type DuelSpec = { tag: string; act: (tag: string) => OtherAct | null; fish?: () => Catchable | null; /** 대결 놀이(뛰는 물고기 · 문어)의 지금 — 매 프레임 읽는다. 켜지지 않은 대결이면 null */ play?: () => DuelStage | null; /** 릴에 붙은 것이 이번 칸에 감은 · 푼 각도를 바꾼다(duelplay 의 turn) */ turn?: (spin: number, back: number, dt: number, r: Round) => [number, number] };
export type VoyageHandle = ReturnType<typeof createVoyage>;
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const ease = (dt: number, r: number) => 1 - Math.exp(-dt * r);
const RING_N = 60;
/** 놓친 물고기 그림자가 달아나는 길이(초) — 그림용. 낚아 올리는 길이 · 손에 드는 자리는 ./landing(대결 상대 쪽과 같이 쓴다). 판 규칙(voyageround)은 그대로 */
const FLEE_S = 1.2;
/** 잡은 장면에서 낚시하는 쪽 뱃전 난간을 뱃몸 속으로 내린다(BoatModel.rails) — 카메라가 난간 밖에 서서 난간이 주인공 허리 앞을 지났다.
 *  RAIL_S 초에 걸쳐 RAIL_DROP m. 4차의 "물러서기 + 가까운 면 자르기" 는 난간이 자리에서 0.3 m 인 탐사선 · 요트에서 난간이 남고 긴 물고기가 잘릴 수 있어 걷어냈다 */
const RAIL_S = 0.22, RAIL_DROP = 1.3;
/** 높은 갑판에서 가까이 내려다볼 때 카메라의 옆 비킴을 줄이는 몫 · 대결 반쪽 화면에서 점수판 아래로 비워 두는 알림 글 줄 높이(px) */
const TALL_IN = 0.65, DUEL_HEAD = 62;
/** 대결 화면 카메라(2026-12-27) — 주인공이 던지는 쪽 물 위에서 3/4 앞모습을 본다: 앞으로 out, 옆으로 side, 발에서 위로 up(m), 눈길은 발에서 at 위(가슴).
 *  예전엔 주인공 뒤(배 안쪽) 4.9 m 에 서서, 넓은 배는 선실 · 돛 안에 카메라가 들어가 벽만 보였고(요트 · 크루즈) 옷은 뒷모습뿐이었다.
 *  나(왼쪽 반)는 화면 오른쪽을, 상대(오른쪽 반)는 화면 왼쪽을 보게 서로 반대쪽 옆에 선다 — 가운데 나눔선을 두고 마주 본다 */
const FACE = { out: 3, side: 1.9, up: 1.9, at: 0.95 };
/** 놓친 물고기 그림자를 따라 카메라가 주인공 둘레를 도는 한도(rad) */
const FLEE_TURN = 0.9;
/** 1m 넘는 물고기를 든 장면 — 세로 화면에서 길이 1m 마다 카메라가 더 물러서는 거리(m). 더 낮춰 드는 높이는 ./landing 의 LONG_LOW */
const LONG_BACK = 2.3;
/** 잡은 물고기를 들 때 얼굴에 드는 따뜻한 빛 */
const WARM = new T.Color(0xffdcc0), BOUNCE = new T.Color(0xf2dcc0);

/* 필름 톤 — 밝은 곳이 하얗게 타지 않게 눌러 주는 AgX 에 대비와 색을 조금 되돌린다. 이 자리(CustomToneMapping)는 우리 그리기만 쓴다 */
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", "vec3 CustomToneMapping( vec3 color ) { vec3 c=pow(AgXToneMapping(color),vec3(1.3))*1.16; float l=dot(c,vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l),c,1.2),0.,1.); }");

export function createVoyage(host: HTMLElement, start: VoyageStart, on: VoyageEvents) {
  const low = start.quality === "low", renderer = new T.WebGLRenderer({ antialias: !low, powerPreference: "high-performance", alpha: false }); renderer.domElement.className = "voy-canvas"; host.appendChild(renderer.domElement); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.CustomToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = !low; renderer.shadowMap.type = T.PCFShadowMap;
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, paceKey = `ourdays:voy-pace:v2:${Math.round(dpr * 100)}:${low ? 1 : 0}`, paceMemo = ((): PaceMemo | null => { try { const v = JSON.parse(localStorage.getItem(paceKey) ?? "null") as PaceMemo | null; return v && typeof v.ratio === "number" && typeof v.level === "number" ? v : null; } catch { return null; } })(), pacer = createPacer(Math.min(RENDER_RATIO_MAX, dpr), ratioFloor(dpr), true, true, paceMemo), /* 들어갈 때마다 해상도를 다시 찾지 않게 — 자리 잡은 곳을 기기에 적어 둔다(framepace 의 memo) */ pace = { dpr, from: paceMemo ? [paceMemo.ratio, paceMemo.level] : null, low: [pacer.ratio(), pacer.level(), 0], hz: null as number | null, asked: 0, saved: paceMemo ? `${paceMemo.ratio}/${paceMemo.level}` : "" }, beat: number[] = []; renderer.setPixelRatio(pacer.ratio());
  // 해상도를 바닥까지 내려도 느린 기기는 비싼 것부터 덜어 낸다 — 1 구름 결, 2 먼 나무 · 풀, 3 해상도 0.75배. 여유가 생기면 거꾸로 되찾는다(framepace)
  let level = 0, forced = -1, dirty = false; const setLevel = (n: number) => { level = n; dirty = true; }; // 크기 바꾸기는 다음 프레임 그리기 전에 — 그린 직후 바꾸면 캔버스가 비워져 검은 화면이 한 번 비쳤다(2026-12-18 리뷰)
  const scene = new T.Scene(), camera = seesAll(new T.PerspectiveCamera(58, 1, 0.12, 4200)), pal = makePalette(), baker = new Baker(renderer), clouds = new CloudMap(baker, low), waves = waveTile(baker, low ? 256 : 512), foam = foamTile(baker, low ? 256 : 512), lightNet = lightNetTile(baker, low ? 256 : 512), sky = makeSky(pal, clouds, foam.texture), ocean = makeOcean(pal, low ? "low" : "high", { waves: waves.texture, foam: foam.texture, net: lightNet.texture, clouds }), isles = makeIslands(!low), matter = matterTile(baker, low ? 512 : 1024), leaves = leafTile(baker, low ? 512 : 1024), photos = makePhotos(baker, !low, () => peg.clear()); { const { uTop, uMid, uLow, uSun, uDir, uNight, uCover, uHaze, uFar, uTime } = ocean.uniforms; stage.uniforms = { uTop, uMid, uLow, uSun, uDir, uNight, uCover, uHaze, uFar, uTime, uMatter: { value: matter.texture }, uLeaf: { value: leaves.texture }, ...photos.uniforms }; } ocean.mesh.renderOrder = 6; const far = makeFarLand(sky.uniforms, low); scene.add(sky.mesh, ocean.mesh, isles.root, far.root); scene.fog = new T.Fog(0xffffff, 260, 1650);
  const shSize = low ? 512 : 2048, sun = new T.DirectionalLight(0xffffff, 2.5), hemi = new T.HemisphereLight(0xffffff, 0x888888, 1.5); sun.castShadow = !low; sun.shadow.mapSize.set(shSize, shSize); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = low ? 1.5 : 2.5; scene.add(sun, sun.target, hemi); const lamp = new T.PointLight(0xffc874, 0, 26, 1.6), myLamp = new T.Vector3(), foeLamp = new T.Vector3(); scene.add(lamp); /* 이름표만 그리는 단계에도 빛을 넣는다(2026-12-30) — 빠지면 three 가 프레임마다 '빛의 수가 바뀌었다'며 섬 · 배의 셰이더를 전부 다시 골랐다 */ for (const l of [sun, hemi, lamp]) l.layers.enable(OVERLAY);
  /* 등불의 빛 번짐 — 가까이 가면 화면에서 같은 크기로 남게 줄인다(고정 크기라 대결 · 든 물고기를 보는 가까운 카메라에서 뿌연 덩어리로 화면을 덮었다). 셰이더에서 재므로 나눠 그리는 두 화면이 저마다 맞는다 */
  /* 빛무리는 등 자리에 세운 납작한 원이다(2026-12-31) — 공이었을 땐 앞쪽 절반이 돛을 뚫고 나와 돛에 각진 동그라미가 찍혔다 */
  const lampHaloU = { uA: { value: 0 } }, lampHalo = new T.Mesh(new T.SphereGeometry(0.52, 10, 8), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: lampHaloU, vertexShader: `varying vec3 vN,vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); float k=clamp(length(mv.xyz)*.13,.22,1.); mv.xy+=vN.xy*.52*k; vV=vec3(0.,0.,1.); gl_Position=projectionMatrix*mv; }`, fragmentShader: `varying vec3 vN,vV; uniform float uA; void main(){ float c=max(0.,dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(1.,.72,.34,(pow(c,3.2)*.34+pow(c,14.)*.3)*uA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); lampHalo.renderOrder = 16; lampHalo.visible = false; scene.add(lampHalo);
  const shR = new T.Vector3(), shU = new T.Vector3(), shUp = new T.Vector3(0, 1, 0);
  const spray = new Spray(foam.texture), wake = new Wake(foam.texture, lightNet.texture), gulls = makeGulls(low ? 10 : 18), rain = makeRain(low ? 800 : 1500), props = makeProps(RING_N, CRATE_N); scene.add(spray.points, wake.mesh, gulls.mesh, rain.mesh, props.rings, props.crates);
  const life = new SeaLife(spray, lightNet.texture, low, { meet: (b) => { s.fuel = Math.min(boat.tank, s.fuel + boat.tank * 0.35); on.meet(b); }, whale: () => { s.fuel = boat.tank; on.whale(); } }); scene.add(life.root);
  const lib = new GlbLibrary(), rig = new T.Group(), heroSeat = new T.Group(); scene.add(rig); const heroMat = heroSkin(); let boat: Boat = boatOf(start.boat), model: BoatModel = makeBoat(boat.key), hero = new Hero(start.look, heroMat); rig.add(model.root, heroSeat); heroSeat.add(hero.root); const crew = new Crew(heroMat), crewAt = new T.Vector3(); let duo = 0; rig.add(crew.root);
  /* 같은 바다의 다른 사람들(2026-12-18) — 배는 오가는 배의 원본을 빌리고 사람은 같은 재질. 이름표는 물에 비치지 않게 따로 */
  const others = new Others(life, heroMat, (o) => life.warm?.(o)); let otherSrc: () => readonly OtherSrc[] = () => [];
  /** 낚시 대결 — 화면을 좌우로 나눠 오른쪽에 상대를 그린다(lib/seaduel) */
  let duelSpec: DuelSpec | null = null, split = false; const palmAt = new T.Vector3(), elbowAt = new T.Vector3(), faceP = new T.Vector3(), hullOf = { x: 0, z: 0, h: 0, len: 0, beam: 0 }; const cam2 = seesAll(new T.PerspectiveCamera(66, 1, 0.12, 4200)), cam2Pos = new T.Vector3(), cam2Look = new T.Vector3(), cam2Boat = new T.Vector2(); let cam2First = true, halfAspect = false;
  /** 내 몸짓 — 시작한 장면 시각(t) */
  let myEmote: { k: EmoteKey; at: number; a?: string } | null = null; const cheerAt = new T.Vector3(), gloryAt = new T.Vector3(), GLORY_HUES = [0xffd86b, 0xff7aa8, 0x7ad8ff, 0xa8ff8a]; scene.add(others.root, others.labels); const beacon = new Beacon(); scene.add(beacon.root);
  /* things to do at sea (2026-12-27, lib/sealog): lighthouses, wreck buoys, surprise events, trial gates, my flag and wake colour */
  const play = new SeaPlay(spray, low); scene.add(play.root); let flag: Flag | null = null, flagId: string | null = null, wakeDeco: DecoItem | null = null, ghostT0 = -1; const wakeCol = new T.Color(), wakeCol2 = new T.Color();
  const setFlag = (id: string | null) => { flagId = id; const d = decoOf(id); flag?.dispose(); flag = d && d.slot === "flag" ? new Flag(d, model) : null; if (flag) model.root.add(flag.root); };
  // 찌 · 줄 · 물고기
  /* 찌 — 막대찌 모양(아래 흰 몸통 · 위 색 몸통 · 검은 띠 · 긴 찌톱 · 끝 구슬). 원점이 물 높이다: 평소엔 색 몸통과 찌톱이 물 위로, 물고기가 끌고 들어가면 찌톱만 남는다. 예전엔 공 하나에 막대 하나였다(2026-12-22) */
  const bob = new T.Group(), bobTop = new T.MeshStandardMaterial({ color: 0xe6242d, roughness: 0.32, emissive: 0xe6242d, emissiveIntensity: 0.16 }); { const lathe = (pts: number[][], m: T.Material) => new T.Mesh(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 18), m), white = new T.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.4 }), dark = new T.MeshStandardMaterial({ color: 0x16181d, roughness: 0.5 }), stem = new T.MeshStandardMaterial({ color: 0xffe25a, emissive: 0xffc83a, emissiveIntensity: 0.55 }), tipM = new T.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0xff3a10, emissiveIntensity: 0.75 }); const low = lathe([[0.001, -0.24], [0.03, -0.215], [0.07, -0.15], [0.105, -0.06], [0.118, 0.02]], white), top = lathe([[0.118, 0.02], [0.11, 0.09], [0.085, 0.16], [0.05, 0.215], [0.022, 0.25], [0.014, 0.27]], bobTop), band = new T.Mesh(new T.CylinderGeometry(0.121, 0.121, 0.024, 18), dark), st = new T.Mesh(new T.CylinderGeometry(0.011, 0.014, 0.44, 6), stem), tp = new T.Mesh(new T.SphereGeometry(0.034, 10, 8), tipM), keel = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.1, 5), dark); band.position.y = 0.02; st.position.y = 0.49; tp.position.y = 0.72; keel.position.y = -0.28; bob.add(low, top, band, st, tp, keel); } bob.visible = false; scene.add(bob); const cordCol = new T.Color(0xffffff), hotCol = new T.Color(0xff3d1f);
  const LN = 26, cord = new Cord(LN, cordMaterial(0xffffff, 0.85, 1.5)), line = cord.mesh; line.visible = false; line.renderOrder = 15; scene.add(line);
  const circle = new T.RingGeometry(0.9, 1, 48); /* 가는 고리 — 0.82 는 가까이서 두꺼운 흰 굴렁쇠로 보였다 */ circle.rotateX(-Math.PI / 2); const ripples = Array.from({ length: 5 }, () => { const m = untoned(new T.Mesh(circle, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))); m.renderOrder = 11; scene.add(m); return { m, t: 9, s: 1 }; }); let rippleI = 0; const ripple = (x: number, z: number, s = 1.6) => { const r = ripples[rippleI = (rippleI + 1) % ripples.length]; r.t = 0; r.s = s; r.m.position.set(x, 0, z); };
  const shade = new T.Mesh(/* 타원 → 물고기 모양(2026-12-30) */ fishShape(), new T.MeshBasicMaterial({ color: 0x03101f, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, forceSinglePass: true })); shade.renderOrder = 9; scene.add(shade); shade.name = "fish-shade";
  const shoal = new Shoal(low, !!start.reduced, { deep: ocean.uniforms.uDeep, shoal: ocean.uniforms.uShoal }), shoalAt = new T.Vector3(), shoalView: ShoalView = { on: false, x: 0, z: 0, yaw: 0, crowd: false, alarm: null, day: 1 }, shoalRing = (x: number, z: number, k: number) => { if (round.phase === "idle") ripple(x, z, k); }; let clear = 0; scene.add(shoal.mesh);
  const aimMark = untoned(new T.Mesh(new T.RingGeometry(0.7, 0.86, 36), new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }))); aimMark.geometry.rotateX(-Math.PI / 2); aimMark.renderOrder = 12; aimMark.visible = false; scene.add(aimMark);

  let s: Sail = startSail(startPose(start.at), boat), helm: Helm = { steer: 0, gas: 0, boost: false }, mode: "sail" | "fish" = "sail", round = idleRound(), hold = false, lean = 0, aim = 0, side: 1 | -1 = 1, turnTo: number | null = null, target: Catchable | null = null, line0 = 0, show = 0;
  let auto = false, autoEnd: { x: number; z: number } | null = null, autoBoost = false, autoChk = startWatch(Infinity), pilot: Pilot | null = null;
  /* 사람 따라가기(2026-12-22) — at() 은 그 사람의 지금 자리(바다를 떠났으면 null). way 는 섬을 돌아가는 길의 점들, planned 는 길을 짤 때 그 사람이 있던 자리 */
  let chase: { at: () => { x: number; z: number } | null; way: { x: number; z: number }[]; i: number; planned: { x: number; z: number }; t: number; chk: { t: number; x: number; z: number; tries: number } } | null = null;
  let dest: Place | null = null, rings: Ring[] = [], passed = new Set<number>(), t = 0, last = 0, raf = 0, hudAt = 0, gone = false, contextLost = false, frames = 0, fps = 60, fpsAt = 0, view = { w: 1, h: 1 }, orbit = { yaw: 0, pitch: 0, idle: 9 }, shake = 0, fov = 58, first = true, furl = 0, show3 = 0, showing = false, dressing: Focus | null = null, turn = 0, turned = 9, streamAt = -99, rush = 0, look0 = 0, bobK = 1, camLift = 0, camShift = 0, camSide = 1, camTurn = 0, camReach = 7, arc = 0, arcCut = 0, lineHot = 0, hoist = false, lostWas: Round["phase"] = "idle", lostShade = false, lostU = 0, hudFloor = 0, hudCeil = 0, hudX0 = 0, hudX1 = 0, railOff = 0, chaseK = 0, splitWas = false;
  const crates = new Map(start.crates.map((c) => [c.id, c])), found = new Set(start.found), camPos = new T.Vector3(), camLook = new T.Vector3(), tmp = new T.Vector3(), tmp2 = new T.Vector3(), pj = new T.Vector3(), seatW = new T.Vector3(), bobAt = new T.Vector3(), lostAt = new T.Vector3(), fishAt = new T.Vector3(), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), col = new T.Color(), tilt = { pitch: 0, roll: 0 };
  /* 바다 시계(seaT) — 물결 · 거품 · 하늘 · 오가는 배가 서버 시각으로 정해져 모든 폰이 같은 바다를 본다(voyage.seaClock). 장면 타이머(t)와 따로 둔다 —
     t 는 'slowAt · bubbleAt' 처럼 빼기로 재는 타이머라 접히면 안 된다. wxk = 날씨 몫(물결 높이는 자리마다 swellBase × wxk) */
  let wxk = 1, seaT = seaClock(start.now()), now = start.now(), hour = gameHourOf(now), wx: FishWx = start.wx(), wind = windAt(now), slowAt = -9, place: Place | null = null;
  /* 큰 파도 — 항해 중에만 시간을 센다. sinkT 가 0 이상이면 가라앉는 중(-1 이면 아니다), sinkRoll 은 뒤집히는 쪽 */
  const surge = new Surge(low, waves.texture, foam.texture); scene.add(surge.root); let surgeIn = surgeWait(true, Math.random()), sinkT = -1, sinkRoll = 1, bubbleAt = 0;
  /* Cannon (2026-12-23) - my hull, my shots and everyone's cannonballs. A hit is rolled once by the shooter and rides in the message (lib/seacannon): this file draws it and keeps my own hull. No sound. */
  const shots = new Shots(low ? 6 : 12, !!start.reduced), beams = new Beams(low ? 3 : 6, !!start.reduced), aimRing = untoned(new T.Mesh(new T.RingGeometry(0.88, 1, 44).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false, side: T.DoubleSide, forceSinglePass: true }))); aimRing.renderOrder = 12; aimRing.visible = false; const ringAt = new T.Vector3(); scene.add(shots.root, beams.root, aimRing);
  let gunOn = false, gunGuard = false /* the shell says: owner fight, helping, the pond - neither shoot nor be hit */, hull: Hull = newHull(0, false, boatHp(boat.key)), gunAt = -99, gunPick: { t: string; dist: number; v: number } | null = null, gunPickAt = -9, sunkBy: string | null = null, myGun: Gun | null = null, gunFor: BoatModel | null = null, smokeAt = 0, hurtAt = 0, scar = Math.PI /* where the last hit came from, boat-local: the wound smokes there */, G: GunKind = gunSpec(start.gun), tryG: GunKind | null = null /* the picker shows a gun I may not own yet */; const gunV = new T.Vector3(), gunV2 = new T.Vector3();
  /* 부서진 배(2026-12-30, lib/seawreck) — wounds 구멍 자리 · wreck 그 겉모습 · list 기운 각 · sag 내려앉은 깊이. 체력은 우리 항구에서만 찬다 */
  let wounds = "", wreck: Wreck | null = null, wreckFor: BoatModel | null = null, list = 0, sag = 0, fixAt = 0, crashAt = -9, ramHurt = false; if (start.wreck) { hull = hullFrom(hull, start.wreck.pct); wounds = start.wreck.w; }
  const gunBusy = () => !gunOn || gunGuard || mode !== "sail" || sinkT >= 0 || !!dressing || showing || !!duelSpec || (!!ride && ride.drive) /* 둘이 타면 대포는 옆 사람이 쏜다 */;
  /** 겨눌 수 있는 배 — 같은 배에 탄 짝은 뺀다 */
  const foes = () => [...others.everyone().values()].filter((p) => p.t !== ride?.t);
  const gunWhy = (): GunNo | null => (gunBusy() ? "busy" : inHarbor(s.x, s.z) ? "harbor" : t - gunAt < G.reload ? "reload" : null);
  /* not hit while: owner fight / helping / pond (gunGuard), duel, wardrobe, boat picker, already sinking, just respawned, home harbor, holding a landed fish */
  const gunSafe = () => gunGuard || !!duelSpec || !!dressing || showing || sinkT >= 0 || hullSafe(hull, t) || inHarbor(s.x, s.z) || (mode === "fish" && round.phase === "landed");
  /* a hit: a white-hot flash, a fire burst, splinters thrown up, water knocked off the waterline and black smoke that hangs and rises. a miss: a water column. no sound */
  /* where a line from the middle of my boat toward boat-local angle a leaves the hull (an ellipse of its length and beam), k of the way out, just above the deck */
  const rim = (a: number, k = 0.9) => { const L = model.len * 0.5, B = model.beam * 0.5, c = Math.cos(a), n = Math.sin(a), r = k / Math.sqrt((c / L) ** 2 + (n / B) ** 2), w = s.heading + a; return { x: s.x + Math.cos(w) * r, y: s.y + 0.5 + model.len * 0.1, z: s.z + Math.sin(w) * r }; };
  const boom = (p: { x: number; y: number; z: number }, hit: boolean, near: boolean) => { if (start.reduced) return;
    if (hit) { spray.jet(p.x, p.y + 0.8, p.z, 0, 0.6, 0, 4, 1.2, 2, 2.6, 0.18, 2, 0xfff1c4); spray.puff(p.x, p.y + 0.7, p.z, low ? 4 : 6, 2.2, 1.5, 0.42, 0xff9a36, 1.2, 1); spray.puff(p.x, p.y + 0.8, p.z, 3, 1, 1, 0.3, 0xffe6a8, 0.8, 1); spray.sparkle(p.x, p.y + 0.9, p.z, low ? 5 : 8, 0xffb04a, 3.4);
      spray.burst(p.x, p.y + 0.7, p.z, low ? 12 : 20, 7.5, 0.45, 0x5a3d26); spray.burst(p.x, 0.2, p.z, 10, 4.5, 0.7); spray.puff(p.x, p.y + 1.1, p.z, low ? 6 : 10, 1.3, 1.5, 2.6, 0x26262b, 1.4, 0.95); }
    else { spray.column(p.x, p.z, 5.5, low ? 24 : 44); spray.puff(p.x, 0.5, p.z, 3, 1.3, 1.5, 1.1, 0xe8f2f8, 0.4); ripple(p.x, p.z, 3.6); }
    if (near) shake = Math.max(shake, hit ? 0.65 : 0.18);
  };
  /* what leaves the muzzle toward (ux, uz): a tongue of flame and powder smoke that drifts on; a mortar blows upward, a rocket also blows back, a rail gun only arcs */
  const muzzle = (K: GunKind, at: { x: number; y: number; z: number }, ux: number, uz: number) => { if (start.reduced) return;
    if (K.shot === "bolt") { spray.sparkle(at.x, at.y, at.z, 10, 0x8ff0ff, 2); spray.jet(at.x, at.y, at.z, ux, 0.02, uz, 8, 16, 0.25, 0.9, 0.16, 2, 0xc8f8ff); return; }
    const up = K.shot === "shell", k = up ? 0.3 : 1, dy = up ? 1 : 0.14, big = up ? 1.4 : K.shot === "rocket" ? 1.15 : K.shot === "twin" ? 0.85 : 1;
    spray.jet(at.x, at.y, at.z, ux * k, dy, uz * k, 5, 10, 0.45, 1.7 * big, 0.15, 2, K.shot === "rocket" ? 0xff9a4c : 0xffc874);
    spray.jet(at.x, at.y, at.z, ux * k, dy + 0.12, uz * k, low ? 6 : 10, 2.8, 0.9, 0.95 * big, 1.9, 1, 0xd6d6da, 0.7);
    if (K.shot === "rocket") { spray.jet(at.x - ux * 1.2, at.y, at.z - uz * 1.2, -ux, 0.1, -uz, low ? 4 : 7, 4.5, 0.8, 1, 1.1, 1, 0xdadade); spray.jet(at.x - ux * 1.2, at.y, at.z - uz * 1.2, -ux, 0.05, -uz, 4, 8, 0.4, 1.3, 0.14, 2, 0xffa44c); }
  };
  /* one shot of kind K from a muzzle to wherever its target is drawn right now; a miss lands 8 m to the side (side: 0 = no offset). gun: the model it leaves (a beam follows its muzzle, a twin uses both barrels) */
  function launch(K: GunKind, gun: Gun | null, from: T.Vector3, aim: () => { x: number; y: number; z: number; t?: string } | null, side: number, age: number, land: (at: T.Vector3) => void) {
    const a = aim(), dx = (a?.x ?? from.x) - from.x, dz = (a?.z ?? from.z) - from.z, d = Math.hypot(dx, dz) || 1, off = { x: -dz / d * 8 * side, z: dx / d * 8 * side };
    /* a hit bursts on the side of the hull that faces the gun, not in the middle of the boat (inside a cabin nobody would see it) */
    const done = side || !a ? land : (at: T.Vector3) => { const o = a.t ? others.seen.find((e) => e.t === a.t) : null; let r = 1.3; if (o) { const w = Math.atan2(-dz, -dx) - o.h, c = Math.cos(w), n = Math.sin(w); r = 0.9 / Math.sqrt((c / (o.len * 0.5)) ** 2 + (n / (o.beam * 0.5)) ** 2); } at.x -= dx / d * r; at.z -= dz / d * r; land(at); };
    if (K.shot === "beam") { /* arrives at once: the beam is only the picture */
      if (!start.reduced) spray.sparkle(from.x, from.y, from.z, 8, 0xff7aa0, 1.4);
      const fixed = from.clone(); beams.fire(gun ? (o) => gun.muzzle(o) : (o) => o.copy(fixed), aim, off);
      done(gunV2.set((a?.x ?? from.x) + off.x, side ? 0 : a?.y ?? 0, (a?.z ?? from.z) + off.z)); return;
    }
    if (K.shot === "twin") { const l = gun ? gun.muzzle(gunV2, -1) : from; muzzle(K, l, dx / d, dz / d); shots.fire(l, aim, { x: off.x + dx / d * 2.5, z: off.z + dz / d * 2.5 }, K.fly - age + 0.09, K.fly + 0.09, () => {}, "twin"); if (gun) gun.muzzle(from, 1); }
    muzzle(K, from, dx / d, dz / d);
    shots.fire(from, aim, off, K.fly - age, K.fly, done, K.shot);
  }
  /* the extra colour of the newer guns where they land */
  const zap = (K: GunKind, p: { x: number; y: number; z: number }) => { if (start.reduced) return; if (K.shot === "beam") { spray.sparkle(p.x, p.y + 0.8, p.z, 18, 0xff5a8a, 3); spray.puff(p.x, p.y + 1, p.z, 4, 0.8, 1, 1.4, 0xf0c8d4, 1.6); } else if (K.shot === "bolt") { spray.sparkle(p.x, p.y + 0.8, p.z, 18, 0x8ff0ff, 3.4); spray.jet(p.x, p.y + 0.8, p.z, 0, 0.3, 0, 8, 9, 2, 0.8, 0.2, 2, 0xd8fbff); } else if (K.shot === "shell" || K.shot === "rocket") { spray.sparkle(p.x, p.y + 1.2, p.z, 14, 0xff7a2c, 4.4); spray.puff(p.x, p.y + 1, p.z, low ? 3 : 5, 3, 2, 0.5, 0xff8a30, 1.6, 1); spray.puff(p.x, p.y + 1.6, p.z, low ? 4 : 8, 2.4, 2.1, 3, 0x322c2a, 1.8, 0.95); } };
  function fire(): { ok: true; to: string | null; hit: boolean } | { ok: false; why: GunNo } {
    const why = gunWhy(); if (why) return { ok: false, why };
    const K = G, tg = pickTarget(s, foes(), K.range), to = tg?.t ?? null; let hit = !!tg && Math.random() < hitOdds(tg.dist, tg.v, K);
    if (on.share?.({ k: "f", v: to, h: hit, g: K.key }) === false) hit = false; /* nobody heard it - only a splash here */
    gunAt = t; hull = hullFired(hull); const o = to ? others.where(to) : null, yaw = o ? Math.atan2(o.z - s.z, o.x - s.x) : s.heading, free = { x: s.x + Math.cos(s.heading) * GUN_FREE_M, y: 0, z: s.z + Math.sin(s.heading) * GUN_FREE_M };
    myGun?.aim(wrap(yaw - s.heading), true); myGun?.kick(); const from = myGun ? myGun.muzzle(gunV) : gunV.set(s.x, s.y + 1.5, s.z);
    launch(K, myGun, from, to ? () => { const p = others.where(to); return p ? { x: p.x, y: 1.1, z: p.z, t: to } : null; } : () => free, to && !hit ? 1 : 0, 0, (at) => { boom(at, hit, false); if (hit) zap(K, at); if (to) on.gun?.({ kind: "landed", to, hit, gun: K.key }); });
    if (!start.reduced) shake = Math.max(shake, 0.2); on.gun?.({ kind: "fired", to, hit }); hudAt = last; on.hud(hud()); return { ok: true, to, hit };
  }
  /* --- 배끼리 부딪치기(2026-12-30, lib/seabump) --- 남의 배는 그려진 것하고만 부딪힌다(안 보이는 벽이 없게). 저마다 제 배만 민다 */
  let ramOn = false; const bumper = new Bumper(), lurch = new Lurch(), tch = newTouch(), planks = new Planks(); scene.add(planks.mesh);
  /* (x, z) 닿은 자리 · (nx, nz) 밀리는 쪽 · into 다가오던 빠르기 · near 0 ~ 1 내 화면을 흔드는 몫. 선체 사이에서 짜여 나온 물이 이음매를 따라 양쪽으로, 세면 위로도 솟고 나뭇조각이 튄다 */
  function clash(x: number, z: number, nx: number, nz: number, into: number, len: number, beam: number, near: number) {
    if (start.reduced) return; const k = ramPower(into), y = 0.4 + Math.min(1.8, len * 0.07);
    /* 낚시 중 · 겨루는 중엔 카메라가 배 위에 있다 — 널빤지 · 큰 물방울이 화면을 가리지 않게 작은 물방울만 조금. 옆에서 남끼리 부딪힌 것도 같고, 그때는 흔들지도 않는다 */
    if ((mode !== "sail" || ramSafe()) && Math.hypot(x - s.x, z - s.z) < 30) { for (let q = -1; q < 2; q += 2) spray.jet(x, 0.2, z, -nz * q, 0.9, nx * q, 8, 3.5 + 3 * k, 0.6, 0.16, 0.7, 0, 0xffffff); if (near > 0.35) shake = Math.max(shake, near * (0.1 + 0.4 * k)); return; }
    const hard = into > RAM_HARD, g = low ? 0.55 : 1, big = Math.max(0, len - 8) * 0.4, w = beam * 0.5 + 0.4; /* 큰 배일수록 높이 · 뱃전 밖까지 — 안 그러면 제 배에 가려 아무것도 안 보인다 */
    for (let q = -1; q < 2; q += 2) spray.jet(x - nz * q * w * 0.8, 0.3, z + nx * q * w * 0.8, -nz * q, 0.7, nx * q, Math.round((hard ? 22 : 16 + 24 * k) * g), 4.5 + 9 * k, 0.75, hard ? 0.07 : 0.38, 0.8, 0, 0xffffff);
    for (let i = Math.round((hard ? 12 + 18 * k : 8) * g); i > 0; i--) { const q = Math.random() - 0.5, v = 2.5 + (3 + 5 * k) * Math.random(); spray.emit(x - nz * q * 1.6, y, z + nx * q * 1.6, (nx * (Math.random() - 0.5) - nz * q * 2) * v, 2 + v * 0.75, (nz * (Math.random() - 0.5) + nx * q * 2) * v, 0.045 + Math.random() * 0.055, 0.8 + Math.random() * 0.5, 0, i % 3 ? 0x7a4e2a : 0xc99a62); }
    if (hard) { spray.crown(x, z, -nz, nx, w, 1.8 + 4.6 * k + big * (0.4 + 0.6 * k), Math.round((12 + 14 * k + big) * g)); spray.puff(x, 0.7, z, low ? 3 : 5, 2 + 2 * k, 1.5 + k, 0.9, 0xf2f8fb, 1.1, 0.8); spray.sparkle(x, y + 0.2, z, Math.round(12 * g), 0xffd690, 3 + 3 * k); ripple(x, z, 3 + 3 * k);
      spray.jet(x, y + 0.4, z, 0, 0.5, 0, 3, 1, 2, 1.6 + 1.4 * k, 0.14, 2, 0xfff3d6); /* 부딪힌 그 순간의 번쩍 */ planks.burst(x, y + 0.3, z, nx, nz, Math.round((5 + 7 * k) * (low ? 0.7 : 1)), k, w * 0.8, Math.min(1, big / 8), model.chips); }
    shake = Math.max(shake, near * (hard ? 0.3 + 0.55 * k : 0.1)); if (hard && near >= 1) fov -= 3 + 5 * k; /* 한순간 당겨 봤다가 제 화각으로 돌아온다 */
  }
  /* 내 배가 부딪혔다 — 배를 미는 것은 몰고 있을 때뿐. 낚시 중이면 배가 기우뚱하고 물이 튈 뿐, 판 · 체력 · 손잡이는 그대로다 */
  function rammed(who: string | null, into: number, nx: number, nz: number, x: number, z: number, share: number, mine: boolean, len = boat.len, part = share) {
    const k = ramPower(into), sail = mode === "sail" && sinkT < 0, hard = into > RAM_HARD;
    clash(x, z, nx, nz, into, Math.max(boat.len, len), model.beam, sail ? 1 : 0.4); if (!start.reduced) lurch.kick(nx, nz, s.heading, sail ? k : k * 0.5, boat.len);
    if (sail) { const push = ramPush(into, share); s.vx += nx * push; s.vz += nz * push; s.yaw += ramSpin(x - s.x, z - s.z, nx, nz, push, boat.len); if (hard) s.combo = 0; }
    const broke = batter(ramLoss(hull.max, into, part), x, z); on.ram?.({ who, mine, hard, ...(broke ? { hp: hull.hp, max: hull.max } : {}) });
  }
  /* 부서진다 — (x, z) 닿은 자리. 체력이 없는 때(대포 스위치 꺼짐) · 안 맞는 때 · 우리 항구 앞바다에서는 부서지지 않는다. 가라앉히지는 않는다(hullBump) */
  function batter(loss: number, x: number, z: number): boolean {
    if (!gunOn || !ramHurt || loss <= 0 || gunSafe()) return false; scar = Math.atan2(z - s.z, x - s.x) - s.heading; hull = hullBump(hull, t, loss); wounds = addWound(wounds, scar, loss / hull.max); if (!start.reduced && mode === "sail") planks.burst(x, s.y + 0.5 + boat.len * 0.03, z, Math.cos(scar + s.heading), Math.sin(scar + s.heading), low ? 3 : 5, 0.25, model.beam * 0.25, Math.min(1, boat.len / 40), model.chips); hudAt = last; on.hud(hud()); return true;
  }
  /* 맞닿은 채로는 파고드는 빠르기만 덜어 낸다 · 겹친 만큼은 조금씩 떼어 낸다(순간 이동하지 않게). 내 몫만 내가 밀리고 나머지는 상대가 비켜난다 — 큰 배는 뗏목을 밀치고 지나가고, 닻 내린 배 · 여객선 앞에서는 다 내 몫이다 */
  function press(dt: number, into: number, share: number, who?: string) {
    const out = Math.min(tch.depth, (3 + tch.depth * 7) * dt), v = into > 0 ? into * (1 - Math.exp(-dt * 14)) : 0; s.x += tch.nx * out * share; s.z += tch.nz * out * share; s.vx += tch.nx * v * share; s.vz += tch.nz * v * share;
    if (who && share < 1) others.shove(who, -tch.nx * out * (1 - share), -tch.nz * out * (1 - share), -tch.nx * v * (1 - share), -tch.nz * v * (1 - share));
  }
  /* 대포와 같은 보호 — 주인과 겨루는 판 · 받쳐 주는 중 · 못 · 대결 · 옷 갈아입기 · 가라앉는 중엔 아무 일도 없다(항구 안은 다르다 — 부딪힘은 해가 없어서) */
  const ramSafe = () => gunGuard || !!duelSpec || !!dressing || showing || sinkT >= 0 || (mode === "fish" && round.phase === "landed");
  function bumpBoats(dt: number) {
    const ferry = life.bump(s.x, s.z, s.heading, boat.len, model.beam, tch);
    if (ferry) { const theirs = (Math.cos(ferry.heading) * tch.nx + Math.sin(ferry.heading) * tch.nz) * ferry.speed, into = theirs - (s.vx * tch.nx + s.vz * tch.nz);
      if (into > RAM_SOFT && bumper.fresh(`f${ferry.id}`, t, RAM_FERRY_S)) { if (!start.reduced) life.knock(ferry.id, -tch.nx, -tch.nz, ramPower(into) * 0.6); rammed(null, into, tch.nx, tch.nz, tch.x, tch.z, 1, theirs < into / 2, boat.len, 0.6); } else press(dt, into, 1); }
    /* 자동 항해는 섬을 돌아가는 길만 안다 — 길에 선 배에 막히지 않게 지나간다(예전 그대로) */
    if (!ramOn || auto || tow || ramSafe() || !others.root.visible) { bumper.rest(); return; }
    const mass = boatMass(boat.len, model.beam); bumper.begin();
    for (const o of others.seen) {
      const on2 = touch(s.x, s.z, s.heading, boat.len, model.beam, o.x, o.z, o.h, o.len, o.beam, tch, bumper.ghost(o.t) ? 2 : 0); if (!bumper.live(o.t, on2)) continue;
      const share = o.fish ? 1 : ramShare(mass, boatMass(o.len, o.beam)), theirs = o.fish ? 0 : (Math.cos(o.h) * tch.nx + Math.sin(o.h) * tch.nz) * o.v + o.wx * tch.nx + o.wz * tch.nz, into = theirs - (s.vx * tch.nx + s.vz * tch.nz);
      if (into > RAM_SOFT && bumper.fresh(o.t, t)) { on.share?.(packRam(o.t, into, Math.atan2(-tch.nz, -tch.nx))); if (!start.reduced) others.knock(o.t, -tch.nx, -tch.nz, ramPower(into), 0); if (!o.fish) { const p = ramPush(into, 1 - share); others.shove(o.t, 0, 0, -tch.nx * p, -tch.nz * p); } rammed(o.t, into, tch.nx, tch.nz, tch.x, tch.z, share, theirs < into / 2, o.len, ramShare(mass, boatMass(o.len, o.beam))); }
      else press(dt, into, share, o.t);
    }
    bumper.end();
  }
  /* 소식으로 온 충돌 — me 면 내가 받힌 것. a 는 받힌 배(e.to)가 밀리는 쪽 */
  function ramNews(e: { from: string; to: string; me: boolean; into: number; a: number }): boolean {
    if (!ramOn || tow || !others.root.visible) return false; const nx = Math.cos(e.a), nz = Math.sin(e.a), k = ramPower(e.into);
    if (e.me) {
      if (auto || ramSafe() || !bumper.fresh(e.from, t)) return false; const o = others.seen.find((q) => q.t === e.from), at = rim(Math.atan2(-nz, -nx) - s.heading, 1);
      if (!start.reduced) others.knock(e.from, -nx, -nz, k, 0); rammed(e.from, e.into, nx, nz, at.x, at.z, o ? ramShare(boatMass(boat.len, model.beam), boatMass(o.len, o.beam)) : 0.5, -(s.vx * nx + s.vz * nz) > e.into / 2, o?.len); return true;
    }
    if (duelSpec || !bumper.fresh(e.from < e.to ? e.from + e.to : e.to + e.from, t)) return false; const v = others.seen.find((q) => q.t === e.to); if (!v) return false;
    if (!start.reduced) { others.knock(e.to, nx, nz, k, 4.5); others.knock(e.from, -nx, -nz, k, 2.7); }
    const c = Math.cos(v.h) * nx + Math.sin(v.h) * nz, n = Math.cos(v.h) * nz - Math.sin(v.h) * nx, r = 1 / Math.sqrt((c / (v.len * 0.5)) ** 2 + (n / (v.beam * 0.5)) ** 2), far = Math.hypot(v.x - s.x, v.z - s.z);
    if (far < 400) clash(v.x - nx * r, v.z - nz * r, nx, nz, e.into, v.len, v.beam, Math.max(0, 0.35 - far / 200)); return true;
  }
  function gunHit(by: string, K: GunKind) {
    if (seated()) return; // 배는 키를 잡은 화면의 것이다 — 체력은 그 화면이 알려 준다
    if (gunSafe()) { if (!start.reduced) spray.sparkle(s.x, s.y + 2, s.z, 12, 0xbfe8ff, 2.6); on.gun?.({ kind: "safe", by, gun: K.key }); return; }
    const src = others.where(by); scar = src ? Math.atan2(src.z - s.z, src.x - s.x) - s.heading : Math.PI; const at = rim(scar, 1);
    hull = hullHit(hull, t, K.dmg); wounds = addWound(wounds, scar, K.dmg / hull.max); boom(at, true, true); zap(K, at); if (!start.reduced) planks.burst(at.x, at.y + 0.4, at.z, Math.cos(scar + s.heading), Math.sin(scar + s.heading), low ? 5 : 8, 0.5, model.beam * 0.3, Math.min(1, boat.len / 40), model.chips);
    if (hull.hp > 0) { on.gun?.({ kind: "hit", by, hp: hull.hp, max: hull.max, gun: K.key }); hudAt = last; on.hud(hud()); return; }
    const a = others.where(by), from = a ? Math.atan2(a.z - s.z, a.x - s.x) : s.heading + Math.PI, fishing = mode === "fish";
    if (fishing) { mode = "sail"; round = idleRound(); setFish(null); hold = false; turnTo = null; } /* the same steps as weigh(): the round rules are untouched, the hooked fish is simply gone */
    sinkT = 0; sinkRoll = wrap(s.heading - from) > 0 ? 1 : -1; sunkBy = by; on.share?.({ k: "k", r: sinkRoll > 0 ? 1 : -1, b: by }); autoStop("off"); helm = { steer: 0, gas: 0, boost: false };
    s = { ...s, vx: -Math.cos(from) * 4, vz: -Math.sin(from) * 4, combo: 0, comboLeft: 0, boosting: false }; on.gun?.({ kind: "sunk", by, fishing, gun: K.key }); hudAt = last; on.hud(hud());
  }
  /* someone else's shot: e.mine = aimed at me. Drawn from their boat as this screen shows it; older than the flight time lands at once */
  function shot(e: { from: string; to: string | null; mine: boolean; hit: boolean; age: number; gun?: string }): boolean {
    if (!gunOn || e.age > 6) return false; const a = others.where(e.from); if (!a) return false; const tag = e.to, K = gunSpec(e.gun), free = { x: a.x + Math.cos(a.h) * GUN_FREE_M, y: 0, z: a.z + Math.sin(a.h) * GUN_FREE_M };
    const aim = e.mine ? () => ({ x: s.x, y: s.y + 1, z: s.z }) : tag ? () => { const p = others.where(tag); return p ? { x: p.x, y: 1.1, z: p.z, t: tag } : null; } : () => free, p = aim(), g = others.gun(e.from);
    if (g && p) { g.aim(wrap(Math.atan2(p.z - a.z, p.x - a.x) - a.h), true); g.kick(); }
    const land = (at: { x: number; y: number; z: number }) => { if (e.mine && e.hit) { gunHit(e.from, K); return; } boom(at, e.hit, e.mine); if (e.hit) zap(K, at); if (e.mine) on.gun?.({ kind: "miss", by: e.from, gun: K.key }); };
    if (K.shot !== "beam" && e.age >= K.fly) { land(p ?? { x: a.x, y: 0, z: a.z }); return true; }
    launch(K, g, g ? g.muzzle(gunV) : gunV.set(a.x, 1.6, a.z), aim, (e.mine || tag) && !e.hit ? ((e.from.charCodeAt(e.from.length - 1) & 1) ? 1 : -1) : 0, e.age, land); return true;
  }
  /* 구멍 하나를 골라 그 세계 자리(연기가 나는 곳). 구멍이 없으면 null */
  const holeAt = (w: Wreck | null) => (w && w.holes ? w.world(Math.floor(Math.random() * w.holes), gunV2) : null);
  function gunStep(dt: number) {
    /* trails: one tick for every projectile in the air (the old timer let only the first one smoke). a rocket leaves a white rope and a flame, a ball a thin grey line */
    const puffNow = t - smokeAt > 0.045; if (puffNow) smokeAt = t;
    beams.update(dt); shots.update(dt, (p, look) => { if (look === "bolt" || !puffNow) return; if (look === "rocket") { spray.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 0.5, 0.25, (Math.random() - 0.5) * 0.5, 0.55, 1.3, 1, 0xdcdce0, 0.75); spray.emit(p.x, p.y, p.z, 0, 0, 0, 0.7, 0.14, 2, 0xff9a3c); } else spray.emit(p.x, p.y, p.z, 0, 0.15, 0, look === "shell" ? 0.42 : 0.26, look === "shell" ? 0.8 : 0.5, 1, 0x9a9a9e); });
    if (!gunOn) { gunPick = null; return; } 
    /* 우리 항구 — 낚시 가게 앞에 배를 댔을 때만 고쳐진다. 가만히 있어도 · 시간이 지나도 차지 않는다 */
    if (place?.key === HOME_KEY && sinkT < 0 && hull.hp < hull.max && speedOf(s) < 3.2 && t - fixAt > FIX_STEP_S) { fixAt = t; hull = hullFix(hull, t); wounds = mendWounds(wounds, hullPct(hull)); if (!start.reduced) { spray.sparkle(s.x, s.y + 1 + boat.len * 0.05, s.z, 16, 0xffe2a0, 3); spray.puff(s.x, s.y + 0.8, s.z, 3, boat.len * 0.2, 0.9, 0.7, 0xe9dcc4, 0.8, 0.5); } if (hull.hp >= hull.max) on.gun?.({ kind: "fixed", max: hull.max }); hudAt = last; on.hud(hud()); }
    /* a hull under 40 % trails smoke - mine and every boat that tells its hull (the thicker the lower) */
    if (!start.reduced && t - hurtAt > 0.28) { hurtAt = t;
      const k = hull.hp / hull.max; if (k < 0.4 && sinkT < 0) { const w = holeAt(wreck) ?? rim(scar, 0.82); spray.puff(w.x, w.y, w.z, k < 0.2 ? 3 : 2, 0.45, 1.1 + boat.len * 0.04, 2.6, k < 0.2 ? 0x222226 : 0x4c4c52, 1.7, 0.9); if (k < 0.25) for (let i = 0; i < 5; i++) spray.emit(w.x + (Math.random() - 0.5) * 0.6, w.y - 0.1, w.z + (Math.random() - 0.5) * 0.6, 0, 0.8 + Math.random() * 1.4, 0, 0.35 + Math.random() * 0.3, 0.16 + Math.random() * 0.14 + boat.len * 0.007, 2, i % 3 ? 0xff8a30 : 0xffc45a); }
      /* only boats that are drawn (others.seen: near, not sinking) and only while the others are shown at all */
      if (others.root.visible) for (const o of others.seen) if (typeof o.hp === "number" && o.hp > 0 && o.hp < 40 && Math.hypot(o.x - s.x, o.z - s.z) < 320) { const w = holeAt(others.wreckOf(o.t)); spray.puff(w ? w.x : o.x - Math.sin(o.h) * o.beam * 0.3, w ? w.y : 1.1 + o.len * 0.1, w ? w.z : o.z + Math.cos(o.h) * o.beam * 0.3, o.hp < 20 ? 3 : 2, 0.45, 1.1 + o.len * 0.04, 2.6, o.hp < 20 ? 0x222226 : 0x4c4c52, 1.7, 0.9); }
    }
    if (t - gunPickAt > 0.2) { gunPickAt = t; gunPick = gunBusy() || inHarbor(s.x, s.z) ? null : pickTarget(s, foes(), G.range); }
  }
  function gunDraw(dt: number) {
    { const want = (tryG ?? G).key; if (gunFor !== model || myGun?.kind !== want) { gunFor = model; myGun = mountGun(model.root, want); } } if (myGun) { myGun.root.visible = gunOn || !!tryG; myGun.step(dt); }
    const o = gunPick ? others.where(gunPick.t) : null; /* 배를 맞댈 만큼 가까우면 걷는다 — 고리 안에 내 배가 들어와 화면을 가로지르는 띠가 됐다 */ /* 고리는 그 배만큼만(README 10.135) - 뗏목에도 반지름 7.5m 라 화면을 가로질렀다 */ const ringR = o ? 1.6 + others.lengthOf(o.t) * 0.56 : 1; const ringK = o ? Math.max(0, Math.min(1, (Math.hypot(o.x - s.x, o.z - s.z) - ringR - 0.5 - boat.len / 2) / 8)) : 0; aimRing.visible = ringK > 0.02; aimRing.material.opacity = 0.9 * ringK; if (o) { const at = others.spot(o.t, ringAt); /* 밀려난 배를 따라간다 */ aimRing.position.set(at?.x ?? o.x, 0.5, at?.z ?? o.z); aimRing.scale.setScalar(ringR * (start.reduced ? 1 : 1 + Math.sin(t * 6) * 0.06)); }
  }
  /** 큰 파도는 깊은 물에서만 — 물가 잦아듦(groundAt)을 건너뛴 바다 높이(거품 자국 1,500점을 프레임마다 잰다) */
  const surgeSea = (x: number, z: number) => waveAt(x, z, seaT, wxk * swellBase(x, z)).y;
  const ampAt = (x: number, z: number) => wxk * swellBase(x, z) * shoreCalm(groundAt(x, z)), yAt = (x: number, z: number) => waveAt(x, z, seaT, ampAt(x, z)).y + surge.troughAt(x, z);
  // 잡은 물고기 · 돌고래
  type CatchObj = { root: T.Group; move: ((time: number, effort: number) => void) | null; len: number; key: string; kind?: "fish" | "boss" };
  let riseK = 0, thrashT = 0; const fpose = fightPose(); let fishObj: CatchObj | null = null, leap = { t: 9, x: 0, z: 0, dir: 0 }, dove = false, glory = { left: 0, next: 0, n: 0 };
  const pods: (Twin & { off: number; side: number })[] = []; let podOn = 0, podHeld = false;
  const wrapModel = (src: T.Group, family: string, key: string, len: number) => { const inner = lib.instance(src), box = new T.Box3().setFromObject(inner), size = measure(box); void size; const dx = Math.max(0.01, box.max.x - box.min.x), dy = box.max.y - box.min.y, k = len / Math.max(dx, dy * 0.8), root = new T.Group(); inner.traverse((o) => { o.castShadow = !low; o.frustumCulled = false; }); root.add(inner); const c = box.getCenter(new T.Vector3()); inner.position.sub(c); const outer = new T.Group(); root.scale.setScalar(k); outer.add(root); return { root: outer, move: fishMotion(inner, family, key) }; };
  /** 폴스만 둘레의 고래 · 돌고래는 그 바다의 종(남방긴수염고래 · 참돌고래)이다(2026-12-31) — 가까이 갔을 때만 받아 원래 몸 옆에 하나 더 두고, 어느 바다에 있느냐로 고른다(남의 화면도 같다). 못 받았으면 늘 하던 종 그대로 */
  type Twin = { root: T.Group; move: (time: number, effort: number) => void; pick: (cape: boolean) => void; add: (make: () => { root: T.Group; move: (time: number, effort: number) => void }) => void };
  const twin = (w: { root: T.Group; move: (time: number, effort: number) => void }): Twin => { const root = new T.Group(); root.add(w.root); let o: typeof w | null = null, on = false; return { root, add: (make) => { if (o) return; o = make(); o.root.visible = false; root.add(o.root); }, pick: (cape) => { on = cape && !!o; w.root.visible = !on; if (o) o.root.visible = on; }, move: (time, ef) => (on && o ? o : w).move(time, ef) }; };
  let capeHeld = false, capePod: T.Group | null = null, capeWhale: T.Group | null = null;
  const capeKin = () => { if (capePod) for (const l of [pods, ...podFree, ...[...extraPods.values()].map((e) => e.list)]) l.forEach((p, i) => p.add(() => wrapModel(capePod!, "common_dolphin", "common_dolphin", 2.3 - i * 0.2))); if (capeWhale) for (const w of life.whales) w.add?.(() => wrapModel(capeWhale!, "southern_right_whale", "southern_right_whale", 15)); };
  const loadCape = () => { if (capeHeld) return; capeHeld = true; void lib.load("fish", "common_dolphin").then((src) => { if (!src || gone) return; capePod = src; capeKin(); }); void lib.load("fish", "southern_right_whale").then((src) => { if (!src || gone) return; capeWhale = src; capeKin(); }); if (raft && !low) void lib.load("fish", "african_penguin").then((src) => { if (!src || gone) return; for (let i = 0; i < RAFT.n; i++) { const w = wrapModel(src, "african_penguin", "african_penguin", 0.8 - (i % 3) * 0.05); w.root.visible = false; scene.add(w.root); raft.birds.push(w); } }); };
  let podSrc: T.Group | null = null; const extraPods = new Map<string, { list: typeof pods; on: number; last: { x: number; z: number; h: number; len: number; beam: number } }>(), podFree: (typeof pods)[] = [];
  const podMake = (): typeof pods => { if (!podSrc) return []; const out: typeof pods = []; for (let i = 0; i < 3; i++) { const w = wrapModel(podSrc, "bottlenose_dolphin", "bottlenose_dolphin", 2.5 - i * 0.25); const d = twin(w); if (capePod) d.add(() => wrapModel(capePod!, "common_dolphin", "common_dolphin", 2.3 - i * 0.2)); d.root.visible = false; scene.add(d.root); out.push({ ...d, off: i * 0.9, side: i === 1 ? -1 : 1 }); } return out; };
  const loadPod = () => { if (podHeld) return; podHeld = true; void lib.load("fish", "bottlenose_dolphin").then((src) => { if (!src || gone) return; podSrc = src; pods.push(...podMake()); }); };
  /** 한 배의 돌고래 셋 — 그 배의 자리 · 방향, 보이는 정도(on). 뛰는 박자는 바다 시계(seaT) */
  const podRun = (list: typeof pods, b: { x: number; z: number; h: number; len: number; beam: number }, on: number, dt: number) => { for (const p of list) { if (!p.root.visible) p.pick(inCape(b.x, b.z)); p.root.visible = on > 0.05; if (!p.root.visible) continue; const u = ((seaT * POD_R + p.off) % 1.7) / 1.7, air = u < 0.62, k = u / 0.62, off = b.len * 0.35 + 2.6 + b.beam * 0.5, fwd = b.len * 0.2 + p.off * 2.4, hx = Math.cos(b.h), hz = Math.sin(b.h), x = b.x + hx * fwd - hz * p.side * off, z = b.z + hz * fwd + hx * p.side * off, y = (air ? Math.sin(k * Math.PI) * 2.1 : -1.2) - (1 - on) * 3; p.root.position.set(x, y - 0.35 + yAt(x, z) * 0.5, z); p.root.rotation.set(0, -b.h, air ? Math.cos(k * Math.PI) * 0.75 : 0, "YZX"); p.move(t, 1.3); const du = dt * POD_R / 1.7; if (air && (k < du * 1.7 || k > 1 - du * 1.7)) spray.burst(x, 0.1, z, 14, 3.6, 0.5); } };
  /* 앞바다의 주인 · 떠다니는 유리병(2026-12-17) */
  const chief = new SeaBoss({ lib, wrap: wrapModel, ready: (o) => { upload(o); return Promise.all([renderer.compileAsync(o, camera, scene), mirror?.warmAsync(renderer, scene, o)]); }, scrap: (o) => scrap(o), spray, ripple }); scene.add(chief.root);
  let floatB: { id: string; x: number; z: number; root: T.Group } | null = null; const setBottle = (b: { id: string; x: number; z: number } | null) => { if (floatB?.id === b?.id) return; if (floatB) { scene.remove(floatB.root); disposeTree(floatB.root); floatB = null; } if (b) { const root = makeBottle(); root.scale.setScalar(1.7); scene.add(root); floatB = { ...b, root }; } };
  let whaleHeld = false; const loadWhale = () => { if (whaleHeld) return; whaleHeld = true; void lib.load("fish", "humpback_whale").then((src) => { if (!src || gone) return; for (let i = 0; i < 2; i++) { const w = wrapModel(src, "humpback_whale", "humpback_whale", 17); const d = twin(w); d.root.visible = false; scene.add(d.root); life.whales.push(d); } capeKin(); }); };
  /** 물고기 한 마리 몫(뼈 그림 · 다듬은 얼굴)만 지운다 — 형상 · 재질은 같은 모델끼리 나눠 써서 lib.release 가 맡는다. 이걸 안 해서 한 마리 들 때마다 그림 1 · 형상 2 가 남았다(2026-12-28 측정) */
  const scrap = (root: T.Object3D) => { disposeFishFace(root); root.traverse((o) => { if (o instanceof T.SkinnedMesh) o.skeleton.dispose(); }); };
  const antics = new DuelStage3D({ lib, wrap: wrapModel, ready: (o) => { upload(o); return renderer.compileAsync(o, camera, scene); }, scrap: (o) => scrap(o), ripple, spray }, !!start.reduced); scene.add(antics.root);
  const dropCatch = (o: CatchObj) => { scene.remove(o.root); if (!o.move) disposeTree(o.root); else { scrap(o.root); lib.release(o.kind ?? "fish", o.key); } };
  const clearFish = () => { if (!fishObj) return; dropCatch(fishObj); fishObj = null; };
  /* 그림도 기다리는 동안 미리 올린다 — 처음 보이는 프레임에 올리면 그 프레임이 늦다 */
  const upload = (o: T.Object3D) => o.traverse((m) => { const mat = (m as T.Mesh).material; for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) for (const v of Object.values(x)) if (v instanceof T.Texture) renderer.initTexture(v); });
  /* 던지는 동안(찌가 날아가고 카메라가 움직인다) 물고기 모델을 짓고 셰이더를 짜면 그 프레임이 멈췄다 — 2026-12-18 측정: 던진 직후 한 일에 모델 짓기 · 얼굴 그리기 · 짜기가 몰렸다.
     물고기는 입질 전엔 안 보이니, 던지기가 끝나 기다리는 동안 한 프레임에 한 가지씩 한다 */
  const chores: { f: () => void; foe: boolean }[] = []; const calm = (f: () => void, foe = false) => { chores.push({ f, foe }); };
  /* 대결 상대의 물고기(foe)는 내가 던지기를 누르고 있는 동안에도 짓는다 — 누른 채 오래 있으면 그동안 상대가 낚은 것이 끝내 안 나왔다(2026-12-28). 찌가 날아가는 1초만 미룬다 */
  const choreStep = () => { if (round.phase === "fly") return; const i = round.phase === "power" ? chores.findIndex((c) => c.foe) : chores.length ? 0 : -1; if (i >= 0) chores.splice(i, 1)[0].f(); };
  /** 물고기를 쥘 손 — want: 지금 기다리는 물고기(바뀌면 짓던 것을 버린다) · has: 이미 쥔 것(둘을 쥐지 않는다) · take: 다 지으면 쥔다 */
  type Grip = { want: () => Catchable | null; has: () => CatchObj | null; take: (o: CatchObj) => void };
  const setFish = (c: Catchable | null) => { clearFish(); target = c; leap.t = 9; dove = false; glory.left = 0; if (c) bring(c, MINE); };
  /* 대결 상대가 낚은 물고기(2026-12-28) — 예전엔 상대 쪽 반은 배와 자세만 그려, 상대가 빈손을 들고 서 있었다. 짓는 길은 내 물고기와 같다(bring) */
  let foeWant: Catchable | null = null, foeObj: CatchObj | null = null, foeBig = 0, foeT = 9;
  const MINE: Grip = { want: () => target, has: () => fishObj, take: (o) => { fishObj = o; } }, FOE: Grip = { want: () => foeWant, has: () => foeObj, take: (o) => { foeObj = o; } };
  const setFoe = (c: Catchable | null) => { if (c === foeWant) return; if (foeObj) dropCatch(foeObj); foeObj = null; foeWant = c; foeT = 9; if (c) bring(c, FOE); };
  /** 물고기를 지어 그 손에 쥐여 준다 — 내 낚싯대와 대결 상대가 같이 쓴다 */
  const bring = (c: Catchable, hand: Grip) => { const junk = c.key.startsWith("junk_"), len = junk ? 0.62 : c.boss ? Math.max(1.1, Math.min(2.8, c.cm / 100 * 1.25)) : Math.max(0.42, Math.min(2.6, c.cm / 100 * 1.25)); const key = c.key;
    if (key === "special_bottle" || key === "special_treasure") { const made = key === "special_bottle" ? makeBottle() : makeChest(), g = new T.Group(); made.scale.setScalar(key === "special_bottle" ? 0.5 : 0.46); g.add(made); g.visible = false; scene.add(g); hand.take({ root: g, move: null, len: 0.9, key }); return; }
    const card = () => { /* 그림이 늦게 오면 그사이 다른 물고기로 바뀌어 지운 그림을 다시 올렸다(2026-12-21) — 아직 이 그림을 쓰는 동안만 올린다 */ const g = new T.Group(), tex = new T.TextureLoader().load(asset(junk ? `/fishing/${key}.webp` : `/aqua/fish/${key}.webp`), (x) => { if (!gone && hand.has()?.root === g) renderer.initTexture(x); }); tex.colorSpace = T.SRGBColorSpace; const m = untoned(new T.Mesh(new T.PlaneGeometry(len * 1.1, len * 1.1), new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.2, side: T.DoubleSide, forceSinglePass: true, toneMapped: false }))); g.add(m); g.visible = false; scene.add(g); hand.take({ root: g, move: null, len, key }); };
    const kind = c.boss ? ("boss" as const) : ("fish" as const), glb = c.boss ?? key; if (!c.boss && !FISH_GLB.has(key)) { card(); return; } void lib.load(kind, glb).then((src) => { if (gone || hand.want() !== c) { lib.release(kind, glb); return; } if (!src) { if (!hand.has()) card(); return; } const foe = hand === FOE; calm(() => { if (gone || hand.want() !== c) { lib.release(kind, glb); return; } const w = wrapModel(src, c.family, key, len); w.root.visible = false;
      /* 물고기마다 셰이더가 새로 짜였다(뼈 수가 달라서) — 처음 보일 때 그 자리에서 짜느라 챔질 · 끌어올림에서 한 프레임이 멈췄다.
         보이기 전에 따로 짜 두고(병렬 컴파일 확장이 있으면 기다리는 동안 안 멈춘다) 다 되면 장면에 넣는다. 그동안은 늘 몇 초 걸리는 '기다림'이다 */
      const put = () => { if (gone || hand.want() !== c || hand.has()) { scrap(w.root); lib.release(kind, glb); return; } /* 같은 물고기를 두 번 받으면(want 가 같은 객체) 앞의 것만 둔다 — 뒤의 것이 덮어 앞 모델이 장면에 남았다(2026-12-21) */ upload(w.root); scene.add(w.root); hand.take({ root: w.root, move: (time, ef) => w.move(time, ef), len, key: glb, kind }); };
      calm(() => { if (gone || hand.want() !== c) { scrap(w.root); lib.release(kind, glb); return; } Promise.all([renderer.compileAsync(w.root, camera, scene), mirror?.warmAsync(renderer, scene, w.root)]).then(put, put); }, foe); }, foe); }); };

  /* 숨겨 둔 것(뜰채 든 상대 · 찌 · 끌어올릴 때만 보이는 것)은 compile 이 건너뛴다 — 보이는 것만 짜기 때문이다. 그래서 처음 낚아 올린 순간
     그 자리에서 셰이더를 짜느라 화면이 멈췄다(2026-12-18 측정: 끌어올림 첫 프레임에 4개). 닻을 내리고 배가 멈춘 뒤(1.5초 — 닻 내리는 탭이 무거워지지 않게) 한 번, 잠깐 켜고 짜 둔다. 고르는 일은 부르는 동안 끝나므로 바로 되돌린다 */
  let warmed = false; const warmHidden = () => { if (warmed || gone) return; warmed = true; const off: T.Object3D[] = []; scene.traverse((o) => { if (!o.visible) { o.visible = true; off.push(o); } });
    try { void renderer.compileAsync(scene, camera).catch(() => {}); if (mirror) for (const o of [isles.root, rig, life.root, others.root, bob]) void mirror.warmAsync(renderer, scene, o).catch(() => {}); } finally { for (const o of off) o.visible = false; } };
  const seat = (p: T.Vector3, yaw: number) => { heroSeat.position.copy(p); heroSeat.rotation.set(0, yaw, 0); };
  const course = (key: string | null) => { dest = key ? placeOf(key) ?? null : null; passed = new Set(); rings = dest ? ringsTo(s, zoneOf(dest), Math.floor(now / 600_000) + (dest.seed * 13), seaFloor, boat).slice(0, RING_N) : []; life.course = courseLanes(rings, seaFloor); if (dest) pilot = null; };
  function setBoat(key: string) { const b = boatOf(key); if (b.key === boat.key) return; pilot = null; flag?.dispose(); flag = null; rig.remove(model.root); wreck?.free(); wreck = wreckFor = null; disposeTree(model.root); boat = b; hull = hullSwap(hull, boatHp(b.key)); /* a new boat keeps the share of hull left: no healing by swapping */ model = makeBoat(key); rig.add(model.root); setFlag(flagId); s = { ...s, fuel: boat.tank, vx: 0, vz: 0 }; spray.burst(s.x, 0.3, s.z, 40, 6, 0.9); spray.sparkle(s.x, 2, s.z, 26, 0xffe07a, 5); wake.clear(); first = true; if (dest) course(dest.key); }
  /** force — 대결을 신청하거나 받을 때: 빨라도 그 자리에 바로 멈춰 닻을 내린다(낚시터 안이어야 한다) */
  function anchor(force = false): boolean { if (mode !== "sail" || (!force && speedOf(s) > 3.2)) return false; const p = placeAt(s.x, s.z); if (!p) return false; if (force) s = { ...s, vx: 0, vz: 0, boosting: false }; place = p; mode = "fish"; if (auto) autoStop("off"); /* 닻을 내리면 따라가기 · 자동 이동은 끝난다 — 낚시를 마치고 닻을 올렸을 때 혼자 떠나지 않게 */ setTimeout(() => calm(warmHidden), 1500); round = idleRound(); aim = 0; helm = { steer: 0, gas: 0, boost: false }; const want = Math.atan2(p.z - s.z, p.x - s.x), a = wrap(want - Math.PI / 2), b = wrap(want + Math.PI / 2); side = Math.abs(wrap(a - s.heading)) < Math.abs(wrap(b - s.heading)) ? 1 : -1; turnTo = side > 0 ? a : b; spray.burst(s.x + Math.cos(s.heading) * model.bow * 0.8, 0.1, s.z + Math.sin(s.heading) * model.bow * 0.8, 24, 5, 0.6); orbit = { yaw: 0, pitch: 0, idle: 9 }; hudAt = last; on.hud(hud()); return true; }
  function weigh() { mode = "sail"; round = idleRound(); setFish(null); hold = false; turnTo = null; hudAt = last; on.hud(hud()); }
  if (start.resume) { const r = start.resume; s = { ...r.sail, fuel: Math.min(boat.tank, r.sail.fuel) }; mode = r.mode; side = r.side; aim = r.aim; round = r.round; place = placeAt(s.x, s.z); bobAt.set(s.x, 0, s.z); if (r.dest) course(r.dest); if (r.auto && r.dest) { auto = true; autoChk = startWatch(Infinity); } if (r.sink && r.mode === "sail") { sinkT = r.sink.t; sinkRoll = r.sink.roll; } }
  const castYaw = () => s.heading + side * Math.PI / 2 * (1 - 0.5 * towK) /* 뱃머리까지 다 돌면 카메라가 조타실 뒤에 갇힌다 — 반만 */ + aim * (1 - towK) + (tow ? tow.h.d * 6 / tow.h.r * towK : 0), castDist = () => 7 + 17 * round.score;

  function step(dt: number) {
    t += dt; now = start.now(); seaStep(dt);
    gunStep(dt);
    if (t - slowAt > 0.5) { slowAt = t; hour = dressing ? 9.6 : gameHourOf(now); wx = dressing ? null : start.wx(); wind = windAt(now); if (first) wxk = swellK(wx); setPalette(pal, hour, wx); isles.cull(camera.position.x, camera.position.z, level > 1 ? 0.5 : 1); }
    const water = { t: seaT, amp: ampAt(s.x, s.z), wind, ground: hullGround, flow: (x: number, z: number) => flowAt(x, z, life.course) }; if (t > 6 && !whaleHeld && Math.hypot(s.x, s.z) > 180) loadWhale(); if (t > 6 && !capeHeld && inCape(s.x, s.z, 300)) loadCape();
    if (seated()) rideStep(dt);
    else if (mode === "sail" && sinkT >= 0) sinkStep(dt);
    else if (mode === "sail" && tow?.steer) towStep(tow.h, dt);
    else if (mode === "sail") {
      if (auto && sinkT < 0) autoStep(dt);
      if (seaJump) { seaJump = false; if (s.air <= 0) s = { ...s, y: yAt(s.x, s.z), vy: 0 }; }
      const was = s; s = stepSail(s, helm, boat, water, dt);
      if (was.air > 0 && s.air === 0) { if (was.air > 0.42) on.jump(was.air); shake = Math.max(shake, Math.min(0.5, s.landed * 0.08)); const n = Math.min(46, 8 + s.landed * 7); for (const o of [0.35, 0, -0.35]) spray.burst(s.x + Math.cos(s.heading) * boat.len * o, s.y, s.z + Math.sin(s.heading) * boat.len * o, n / 3, 2.5 + s.landed * 0.8, 0.9); }
      if (s.crash > 0) { on.crash(s.crash); shake = Math.min(0.9, 0.2 + s.crash * 0.04); const ch = Math.cos(s.heading), sh = Math.sin(s.heading), bx = s.x + ch * model.bow, bz = s.z + sh * model.bow; if (start.reduced) spray.burst(bx, 0.4, bz, 34, 6, 0.8); else { clash(bx, bz, -ch, -sh, s.crash, boat.len, model.beam, 1); lurch.kick(-ch, -sh, s.heading, ramPower(s.crash), boat.len); } if (!auto && t - crashAt > 1.2) { crashAt = t; if (batter(crashLoss(hull.max, s.crash, boat.hull), bx, bz)) on.ram?.({ who: null, mine: true, hard: true, hp: hull.hp, max: hull.max }); } } /* 섬 · 바위에 박아도 배끼리와 같은 효과(README 10.135) */
      bumpBoats(dt);
      if (s.kicked) { on.turbo(); shake = Math.max(shake, 0.16); spray.sparkle(s.x + Math.cos(s.heading) * model.stern, 0.8, s.z + Math.sin(s.heading) * model.stern, 26, 0xffc35a, 5); spray.burst(s.x + Math.cos(s.heading) * model.stern, 0.2, s.z + Math.sin(s.heading) * model.stern, 26, 6, 0.6); }
      if (s.flow > 0.45 && t - streamAt > 25) { streamAt = t; on.stream(); } else if (s.flow > 0.2) streamAt = Math.max(streamAt, t - 20);
      const reach = ringReach(boat); rings.forEach((r, i) => { if (passed.has(i) || Math.hypot(r.x - s.x, r.z - s.z) > reach) return; for (let j = 0; j <= i; j++) passed.add(j); s = passRing(s, boat); spray.sparkle(r.x, 2.4, r.z, 18, 0xfff0a0, 4); on.ring(s.combo); }); for (let i = 0; i < rings.length; i++) { if (passed.has(i)) continue; if (!ringMissed(rings, i, s)) break; passed.add(i); }
      for (const c of crates.values()) if (Math.hypot(c.x - s.x, c.z - s.z) < 3 + boat.len * 0.34) { crates.delete(c.id); spray.sparkle(c.x, 1, c.z, 22, 0xffd36b, 3.2); spray.burst(c.x, 0.2, c.z, 14, 4, 0.5); on.crate(c.id); break; }
      if (floatB && Math.hypot(floatB.x - s.x, floatB.z - s.z) < 4 + boat.len * 0.36) { const b = floatB; spray.sparkle(b.x, 1, b.z, 26, 0xffb6d5, 3.4); spray.burst(b.x, 0.2, b.z, 14, 4, 0.5); setBottle(null); on.bottle(b.id); }
      const p = placeAt(s.x, s.z); if (p && p !== place && !found.has(p.key)) { found.add(p.key); on.found(p.key); } place = p; if (dest && p === dest) { if (auto) autoEnd = zoneOf(dest); course(null); }
      surgeTick(dt);
    } else {
      s = { ...s, vx: s.vx * Math.exp(-dt * 2.5), vz: s.vz * Math.exp(-dt * 2.5), y: yAt(s.x, s.z), vy: 0, air: 0, yaw: 0, boosting: false, fuel: Math.min(boat.tank, s.fuel + dt), combo: 0 }; s.x += s.vx * dt; s.z += s.vz * dt; if (turnTo !== null) s.heading += wrap(turnTo - s.heading) * ease(dt, 1.7);
    }
    if (mode === "fish") {
      const was = round.phase, kS = reelSpin * reelK(dt), kB = reelBack * reelK(dt), [inS, inB] = duelSpec?.turn?.(kS, kB, dt, round) ?? [kS, kB]; round = stepRound(round, dt, { hold, lean, catch: target ? pending : null, line: line0, spin: inS, back: inB }); { const k = reelK(dt); reelSpin -= reelSpin * k; reelBack -= reelBack * k; reelSpan = Math.max(0, reelSpan - dt); } if (round.phase !== was) changed(was);
      surge.fade();
    }
    const hit = surge.step(dt, s.x, s.z, camera.position.x, camera.position.z, (x, y, z, big) => spray.burst(x, y, z, big ? 16 : 6, big ? 6 : 3.5, big ? 1.3 : 0.9));
    if (hit && mode === "sail" && sinkT < 0 && !seated()) {
      const v = surgeVerdict(boat, s.heading, hit.from), dx = -Math.cos(hit.from), dz = -Math.sin(hit.from); shake = Math.max(shake, v === "ride" ? 0.4 : 0.7);
      for (const o of [0.4, 0, -0.4]) spray.burst(s.x + Math.cos(s.heading) * boat.len * o, s.y + 0.6, s.z + Math.sin(s.heading) * boat.len * o, 22, 7, 1.1);
      if (v === "ride") { s = { ...s, air: 1 / 60, vy: 4.5 + SURGE.height * 0.5, y: s.y + 0.05, vx: s.vx + dx * 2, vz: s.vz + dz * 2 }; on.surge({ kind: "ride" }); }
      else if (v === "shrug") { s = { ...s, vx: s.vx + dx * 3, vz: s.vz + dz * 3 }; on.surge({ kind: "shrug" }); }
      else { sinkT = 0; sinkRoll = wrap(s.heading - hit.from) > 0 ? 1 : -1; on.share?.({ k: "k", r: sinkRoll > 0 ? 1 : -1 }); autoStop("off"); helm = { steer: 0, gas: 0, boost: false }; s = { ...s, vx: dx * 5, vz: dz * 5, combo: 0, comboLeft: 0, boosting: false }; on.surge({ kind: "sink" }); }
    }
  }
  /* 자동 항해 — 지도에서 고른 곳까지 가장 짧은 길로 간다(seapilot). 고리 · 물살은 그 길 위에 곧게 다시 놓여 가는 길에 저절로 지난다 — 예전엔 놀이로 굽이치게 놓은
     고리를 하나씩 쫓아 직선의 1.4 ~ 1.8배까지 돌았다(2026-12-31). 손으로 키 · 가속을 잡으면 꺼진다. 큰 파도가 오면 뱃머리를 파도 쪽으로 돌린다.
     몇 초 동안 나아가지 못하거나 길에서 크게 밀려나면 지금 자리에서 길을 다시 짜고, 그래도 막히면 끈다 */
  function autoPlan(z: { x: number; z: number }) {
    pilot = newPilot(s, z, seaFloor, boat); autoChk = startWatch(pilot.all, autoChk.tries); if (!dest) return pilot;
    passed = new Set(); rings = ringsTo(s, z, 0, seaFloor, boat, pilot.way).slice(0, RING_N); life.course = courseLanes(rings, seaFloor); return pilot;
  }
  function autoStop(why: "arrive" | "stuck" | "off" | "lost") { if (!auto) return; auto = false; autoEnd = null; chase = null; pilot = null; helm = { steer: 0, gas: 0, boost: false }; on.auto?.(why); }
  /* 따라가기 — 상대 배 앞(FOLLOW_GAP)까지 섬을 돌아 간다. 상대가 길을 짤 때의 자리에서 멀어지면 다시 짜고, 다 오면 멈춰서 기다린다(상대가 다시 떠나면 다시 간다).
     막힘은 내 배가 움직였는지로 본다 — 다가간 거리로 보면 달아나는 상대를 막힌 것으로 잘못 본다. 손으로 키를 잡거나 닻을 내리면 꺼진다(자동 항해와 같다) */
  const chasePlan = (p: { x: number; z: number }) => { if (!chase) return; chase.way = seaRoute(s, followPoint(s, p, followGap(boat.len)), roomy(seaFloor, Math.max(8, boat.len * 0.55))).slice(1); chase.i = 0; chase.planned = { x: p.x, z: p.z }; chase.t = 0; };
  function chaseStep(dt: number) {
    const c = chase; if (!c) return; const p = c.at(); if (!p) { autoStop("lost"); return; } const gap = followGap(boat.len), near = gap + (FOLLOW_NEAR - FOLLOW_GAP);
    c.t += dt; const left = Math.hypot(p.x - s.x, p.z - s.z), face = surge.standing ? surge.from : null;
    if (followStale(c.planned, p, left, c.t)) chasePlan(p);
    c.i = followNext(c.way, c.i, s);
    if (left <= near && face == null) helm = { steer: 0, gas: 0, boost: false };
    else helm = { ...autoHelm(s, c.way[c.i] ?? followPoint(s, p, gap), c.i >= c.way.length - 1, boat, face), boost: autoBoost && left > 140 };
    c.chk.t += dt; if (c.chk.t < FOLLOW_STUCK_S) return; const moved = Math.hypot(s.x - c.chk.x, s.z - c.chk.z); c.chk = { ...c.chk, t: 0, x: s.x, z: s.z };
    if (!followStuck(left, moved, face != null)) { c.chk.tries = 0; return; }
    if (c.chk.tries++ < 1) { chasePlan(p); return; } autoStop("stuck");
  }
  function autoStep(dt: number) {
    if (dressing || showing) { helm = { steer: 0, gas: 0, boost: false }; return; } if (mode !== "sail") { autoStop("off"); return; }
    if (chase) { chaseStep(dt); return; }
    const z = dest ? zoneOf(dest) : autoEnd; if (!z) { autoStop("off"); return; }
    const face = surge.standing ? surge.from : null, go = pilotStep(pilot ?? autoPlan(z), s, boat, face); helm = autoChk.back > 0 ? backHelm(go.helm) : { ...go.helm, boost: autoBoost && go.left > 60 };
    const d = Math.hypot(z.x - s.x, z.z - s.z), v = speedOf(s);
    if (!dest && autoEnd && d < 16 && v < 3) { autoStop("arrive"); return; }
    const state = pilotWatch(autoChk, dt, go, face != null); if (state === "plan") autoPlan(z); else if (state === "stuck") autoStop("stuck");
  }
  /** 바다 시계 — 서버 시각을 따라간다. 조금 어긋나면(시계 보정이 막 들어옴) 천천히 맞추고, 1.5초 넘게 어긋나면 그 자리로 옮긴다(그땐 배를 물 위에 다시 얹는다) */
  let seaJump = false;
  function seaStep(dt: number) {
    const want = seaClock(now); let d = want - (seaT + dt); d -= Math.round(d / SEA_LOOP_S) * SEA_LOOP_S;
    if (Math.abs(d) > 1.5) { seaT = want; seaJump = true; } else if (Math.abs(d) < 0.1) seaT = want; else seaT += dt + d * Math.min(1, dt * 2); // 평소엔 서버 시각 그대로(두 화면이 ms 까지 같다), 0.1 ~ 1.5초 어긋나면 천천히
    if (seaT >= SEA_LOOP_S) seaT -= SEA_LOOP_S; else if (seaT < 0) seaT += SEA_LOOP_S;
    wxk += (swellK(wx) - wxk) * (1 - Math.exp(-dt / 4));
  }
  /** 다음 큰 파도 — 깊은 물을 달리는 동안만 센다. 옆이나 비스듬히 앞에서 온다(뱃머리를 돌려 받으라고) */
  function surgeTick(dt: number) {
    if (surge.active) { if (groundAt(s.x, s.z) > -3) surge.fade(); return; }
    if (dressing || showing) return; surgeIn -= dt; if (surgeIn > 0) return;
    const from = s.heading + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.95), ax = s.x + Math.cos(from) * SURGE.dist * 0.55, az = s.z + Math.sin(from) * SURGE.dist * 0.55;
    if (place || groundAt(s.x, s.z) > SURGE.deep || groundAt(ax, az) > SURGE.deep || s.air > 0) { surgeIn = 6; return; }
    surgeAt(from); surgeIn = surgeWait(false, Math.random());
  }
  function surgeAt(from: number) { surge.spawn(s.x, s.z, from); on.share?.({ k: "g", x: s.x, z: s.z, f: from }); const rel = wrap(from - s.heading); on.surge({ kind: "come", side: Math.abs(rel) < 0.45 ? "ahead" : Math.abs(rel) > 2.6 ? "behind" : rel > 0 ? "right" : "left", safe: boat.hull >= 0.9 }); }
  /** 가라앉는 중 — 키는 듣지 않는다. 끝나면 출발점(집 앞바다)에서 같은 배로 다시 나온다. 간 거리는 이어 간다 */
  function sinkStep(dt: number) {
    sinkT += dt; s = { ...s, vx: s.vx * Math.exp(-dt * 0.9), vz: s.vz * Math.exp(-dt * 0.9), boosting: false, yaw: 0, air: 0, vy: 0 }; s.x += s.vx * dt; s.z += s.vz * dt;
    if (sinkT > 0.7 && t - bubbleAt > 0.16) { bubbleAt = t; spray.burst(s.x + (Math.random() - 0.5) * boat.len * 0.6, 0.15, s.z + (Math.random() - 0.5) * boat.len * 0.6, 7, 2.4, 0.45); }
    if (sinkT < SINK_S) return;
    s = { ...startSail(startPose(HOME_KEY), boat), dist: s.dist }; place = placeOf(HOME_KEY) ?? null; wake.clear(); first = true; slowAt = -9; sinkT = -1; tilt.pitch = 0; tilt.roll = 0; surge.fade(); surgeIn = surgeWait(false, Math.random()); if (dest) course(dest.key);
    hull = newHull(t, true, boatHp(boat.key)); wounds = ""; if (sunkBy) { sunkBy = null; spray.sparkle(s.x, 1.2, s.z, 24, 0xbfe8ff, 4); on.gun?.({ kind: "back" }); return; } /* sunk by a cannon: its own notice */
    spray.sparkle(s.x, 1.2, s.z, 24, 0xbfe8ff, 4); on.surge({ kind: "back" });
  }
  let pending: Parameters<typeof stepRound>[2]["catch"] = null, paused = false;
  /** 같이 타기(lib/seacrew) — 한 배에 탄 사람. 배는 키를 잡은 화면만 움직이고, 탄 사람 화면은 그 배의 자리 · 닻 · 체력을 그대로 따른다.
   *  mine — 남의 배에 타 있는 동안 치워 둔 내 배(배 · 체력 · 구멍). 내리면 그대로 돌아온다 */
  let ride: Ride | null = null, mine: { boat: string; hull: typeof hull; wounds: string } | null = null, rideAt = -9;
  const mateCap: Mate = { t: "", root: rig, model, drives: false, side: 1, h: 0, v: 0, gone: false }, seated = () => !!ride && !ride.drive;
  const mateNow = () => { if (!ride) return null; mateCap.t = ride.t; mateCap.model = model; mateCap.drives = !ride.drive; mateCap.side = side; mateCap.h = s.heading; mateCap.v = speedOf(s); mateCap.gone = sinkT > 0.9; return mateCap; };
  function setRide(r: Ride | null) {
    const was = ride; if (r && was && was.t === r.t && was.drive === r.drive && was.own === r.own && was.boat === r.boat) { ride = r; return; }
    helm = { steer: 0, gas: 0, boost: false };
    if (r) {
      if (!was) { rideAt = t; if (!r.own) mine = { boat: boat.key, hull, wounds }; }
      if (!r.drive) { autoStop("off"); course(null); turnTo = null; }
      const p = r.drive ? null : others.where(r.t); if (!was && p) { s = { ...s, x: p.x, z: p.z, heading: p.h, vx: 0, vz: 0, vy: 0, air: 0, boosting: false }; wake.clear(); first = true; }
      ride = r; if (boat.key !== r.boat) setBoat(r.boat); hudAt = last; on.hud(hud()); return;
    }
    if (!was) return; ride = null; if (sinkT >= 0 && !was.drive) sinkT = -1;
    if (!was.own && mine) {
      const own = boatOf(mine.boat), len = boat.len, fish = mode === "fish", at = besideOf({ x: s.x, z: s.z, h: s.heading }, (len + own.len) * (fish ? 0.55 : 0.4) + 1.5, (x, z) => seaFloor(x, z) < -1.2, fish);
      s = { ...s, x: at.x, z: at.z, vx: 0, vz: 0, vy: 0, air: 0, boosting: false }; setBoat(mine.boat); hull = mine.hull; wounds = mine.wounds; mine = null; wake.clear(); first = true; rideAt = t;
    }
    hudAt = last; on.hud(hud());
  }
  /* 끌려가는 대물(2026-12-31) — 키를 잡은 화면은 정해진 길을 따라가며 옆으로만 비킨다. 낚는 화면은 배를 따라가고(rideStep) 줄이 뱃머리 쪽으로 돈다. 규칙은 lib/seatow */
  const capeAt = placeOf(CAPE_KEY), capeSea = capeAt ? new CapeSea(capeAt) : null; if (capeSea) scene.add(capeSea.root);
  /** 내 배가 닿는 땅 — 항구에서는 돌 부두 벽까지 */
  const hullGround = (x: number, z: number) => Math.max(groundAt(x, z), quayGround(x, z, Math.cos(s.heading), Math.sin(s.heading), boat.len, model.beam));
  /* 양식장 부표 밭 — 내 배와 가까운 배 셋이 지나가면 부표가 옆으로 밀린다 */
  const farms = new SeaFarms((x, z) => spray.burst(x, 0.1, z, 5, 1.7, 0.26)), farmHulls = new Float32Array(FARM_HULL * 4), surgeRide = (x: number, z: number) => surge.rideAt(x, z); scene.add(farms.root);
  const raft = capeAt ? new PenguinRaft(capeAt, (x, z) => spray.burst(x, 0.08, z, 7, 2.1, 0.3)) : null;
  let tow: { h: Haul; steer: boolean } | null = null, towK = 0, lane = newLane(), towRocks: TowRocks | null = null, towSplash = 0; const towP = { x: 0, z: 0, h: 0 }, towF = { x: 0, z: 0 };
  function setTow(h: Haul | null, steer: boolean) {
    if (!h) { const was = tow; tow = null; if (was?.steer && sinkT < 0) { s = { ...s, vx: s.vx * 0.3, vz: s.vz * 0.3 }; if (!anchor(true)) { hudAt = last; on.hud(hud()); } } return; }
    if (tow) return; if (steer) { if (mode === "fish") weigh(); if (auto) autoStop("off"); helm = { steer: 0, gas: 0, boost: false }; }
    lane = newLane(); tow = { h, steer }; if (!towRocks) { towRocks = new TowRocks(); scene.add(towRocks.root); } hudAt = last; on.hud(hud());
  }
  /** 지금 자리에서 끌려갈 길 — 닻을 내린 채 손이 비었을 때만 */
  function towPlan(seed: number, dev = false): Haul | null { const p = placeAt(s.x, s.z); return !p || sinkT >= 0 || (!dev && (mode !== "fish" || round.phase !== "idle" || seated() || duelSpec)) ? null : planHaul({ x: s.x, z: s.z, h: s.heading }, zoneOf(p), { len: boat.len, wide: model.beam }, (x, z) => seaFloor(x, z, 3) < -1.4, seed, seaNow()); }
  function towStep(h: Haul, dt: number) {
    const arc = towArc(h, seaNow()), L = laneStep(h, lane, arc, helm.steer, dt); lane = L.lane; towAt(h, arc, lane.u, towP);
    const out = h.o + (h.d * arc) / h.r, v = TOW_V * Math.min(1, arc / 6 + 0.05), vx = Math.cos(towP.h) * v + Math.cos(out) * lane.v, vz = Math.sin(towP.h) * v + Math.sin(out) * lane.v;
    s = { ...s, x: towP.x, z: towP.z, vx, vz, heading: s.heading + wrap(Math.atan2(vz, vx) - s.heading) * ease(dt, arc < 0.05 ? 0 : 4), y: yAt(towP.x, towP.z), vy: 0, air: 0, yaw: 0, boosting: false, combo: 0 }; const p = placeAt(s.x, s.z); if (p) place = p;
    if (!L.passed) return; const bx = s.x + Math.cos(s.heading) * model.bow * 0.7, bz = s.z + Math.sin(s.heading) * model.bow * 0.7;
    if (L.hit) { spray.pop(bx, bz, 3.4, 18); ripple(bx, bz, 4.4); shake = Math.max(shake, start.reduced ? 0.1 : 0.5); if (!start.reduced) { const a = out + (lane.v < 0 ? Math.PI : 0); lurch.kick(Math.cos(a), Math.sin(a), s.heading, 1, boat.len); } } else spray.pop(bx, bz, 1.4, 7);
    on.tow?.({ i: L.passed, hit: !!L.hit });
  }
  /** 낚는 화면 — 짝이 바위를 지났다는 소식: 부딪히면 줄이 튕기고, 피하면 물고기가 지친다 */
  function towNews(hit: boolean) {
    if (!tow || tow.steer) return; round = hit ? towBump(round) : towSlip(round); if (!hit) return;
    const a = s.heading, bx = s.x + Math.cos(a) * model.bow * 0.7, bz = s.z + Math.sin(a) * model.bow * 0.7; spray.pop(bx, bz, 3.4, 18); ripple(bx, bz, 4.4); shake = Math.max(shake, start.reduced ? 0.1 : 0.4); if (!start.reduced) lurch.kick(-Math.sin(a), Math.cos(a), a, 1, boat.len);
  }
  /** 두 화면 다 — 바위 · 앞에서 끌고 가는 물고기의 물보라 */
  function towDraw(dt: number) {
    towK += ((tow ? 1 : 0) - towK) * ease(dt, 1.8); if (towK < 0.002) towK = 0; towRocks?.step(tow?.h ?? null, seaNow(), dt, t, yAt, (x, z, r) => { spray.pop(x, z, 1.6 + r * 0.6, 9); ripple(x, z, 3); });
    others.pull = tow?.steer && ride ? towF : null; if (!tow) { towRocks?.fish(null, 0, dt, t, yAt); return; }
    const fd = model.bow + 10 + Math.sin(t * 0.7) * 1.5, fa = s.heading + tow.h.d * (fd / 2) / tow.h.r + Math.sin(t * 1.3) * 0.1; if (tow.steer) { towF.x = s.x + Math.cos(fa) * fd; towF.z = s.z + Math.sin(fa) * fd; } else { towF.x = bobAt.x; towF.z = bobAt.z; }
    towRocks?.fish(towF, s.heading + (tow.h.d * fd) / tow.h.r + Math.sin(t * 1.3 + 0.8) * 0.22, dt, t, yAt); if (towArc(tow.h, seaNow()) < 0.5) return; towSplash -= dt; if (towSplash > 0) return; towSplash = 0.17; spray.pop(towF.x, towF.z, 1.5 + Math.random(), 6); if (Math.random() < 0.4) ripple(towF.x, towF.z, 3.4);
  }
  /** 탄 사람의 한 칸 — 키를 잡은 화면이 보낸 배의 자리 · 닻 · 체력 · 가라앉음을 따라 한다 */
  function rideStep(dt: number) {
    const p = ride && others.where(ride.t); if (!ride || !p) return;
    s = { ...s, x: p.x, z: p.z, heading: p.h, vx: Math.cos(p.h) * p.v, vz: Math.sin(p.h) * p.v, y: yAt(p.x, p.z), vy: 0, air: 0, yaw: 0, boosting: false, fuel: boat.tank, combo: 0 };
    const pl = placeAt(s.x, s.z); if (pl && pl !== place && !found.has(pl.key)) { found.add(pl.key); on.found(pl.key); } place = pl;
    if (typeof p.hp === "number" && p.hp !== Math.round(hullPct(hull))) hull = hullFrom(hull, p.hp); if (p.wd !== undefined && p.wd !== wounds) wounds = p.wd;
    if (p.sk && !p.sk.gone && sinkT < 0) { if (mode === "fish") weigh(); sinkT = 0; sinkRoll = p.sk.roll > 0 ? 1 : -1; }
    if (sinkT >= 0) { sinkT = Math.min(SINK_S, sinkT + dt); if (sinkT >= SINK_S && !p.sk) { sinkT = -1; tilt.pitch = 0; tilt.roll = 0; wake.clear(); first = true; spray.sparkle(s.x, 1.2, s.z, 24, 0xbfe8ff, 4); } return; }
    if (ride.anchored && mode === "sail" && place) { mode = "fish"; setTimeout(() => calm(warmHidden), 1500); round = idleRound(); aim = 0; turnTo = null; side = sideOf(place, { x: s.x, z: s.z, h: s.heading }); orbit = { yaw: 0, pitch: 0, idle: 9 }; hudAt = last; on.hud(hud()); }
    else if (!ride.anchored && mode === "fish" && round.phase === "idle") weigh();
  }
  /** 이번 칸에 릴을 감은 · 푼 각도(라디안) — 화면의 다이얼이 넣고 다음 칸이 쓴다 */
  let reelSpin = 0, reelBack = 0, reelSpan = 0;
  /** 한 프레임에 모인 각도를 그 프레임의 잘게 나눈 칸(1/60초)들에 고르게 나눈다 — 첫 칸에 몰면 빠르기가 부풀어 줄이 끊어졌다. 프레임이 0.1초 넘게 밀리면 각도도 같은 비율로 줄인다 */
  const reelK = (dt: number) => (reelSpan > 1e-4 ? Math.min(1, dt / reelSpan) : 1);
  function changed(was: Round["phase"]) {
    // 힘겨루기가 끝나면 릴 손을 뗀다 — 다이얼을 누른 채 판이 끝나면 다이얼이 사라져 손 뗌이 오지 않았고, 다음 판 캐릭터가 혼자 릴을 감았다(2026-12-21)
    if (was === "fight" && round.phase !== "fight") hold = false;
    if (round.phase === "wait") { spray.pop(bobAt.x, bobAt.z, 0.7, 7); ripple(bobAt.x, bobAt.z, 2.6); }
    if (round.phase === "bite") { spray.pop(bobAt.x, bobAt.z, 1.2, 10); ripple(bobAt.x, bobAt.z, 3.4); shake = Math.max(shake, 0.12); }
    if (round.phase === "fight") { spray.pop(bobAt.x, bobAt.z, 1.5, 11); }
    /* 낚아 올리는 순간(2026-12-22) — 줄다리기를 이겨 건질 때만 물을 가르고 튀어 오른다(hoist). 레이드에서 바로 온 '잡았다'는 찌 자리가 옛 판의 것이라, 배 옆 물로 옮겨 조용히 건넨다 */
    if (round.phase === "landed") { hoist = was === "fight"; if (hoist) { spray.pop(bobAt.x, bobAt.z, 2.4, 15); ripple(bobAt.x, bobAt.z, 3.8); const n = start.reduced || duelSpec ? 0 : gloryBursts(target?.grade ?? 0); glory = { left: n, next: HOIST_S * 0.7, n }; if (!start.reduced) shake = Math.max(shake, 0.1 + Math.min(0.12, n * 0.02)); } else { const o = heroSeat.getWorldPosition(fishAt), a = castYaw(); bobAt.set(o.x + Math.cos(a) * 2.6, 0, o.z + Math.sin(a) * 2.6); } show = 0; }
    /* 놓친 순간 — 어디서(lostAt) · 어느 단계에서(lostWas) · 그림자가 보였는지(lostShade)를 적어 둔다. 그 뒤 그림은 전부 round.t 로만 정한다(다시 던지면 저절로 끝난다) */
    if (round.phase === "lost") { lostWas = was; lostAt.copy(bobAt); lostShade = (shade.material as T.MeshBasicMaterial).opacity > 0.08; spray.pop(bobAt.x, bobAt.z, 0.8, 8); if (was === "fight") ripple(bobAt.x, bobAt.z, 2.6); }
    on.phase(round, was);
    // 입질 · 챔질 · 놓침처럼 판 단계가 바뀐 순간 HUD 를 바로 넘긴다(예전엔 66ms 마다라 '지금 눌러요!' 가 늦게 뜨고 이미 놓친 뒤에도 남아 있었다)
    hudAt = last; on.hud(hud());
  }
  const setRound = (r: Round) => { const was = round.phase; round = r; if (r.phase !== was) changed(was); };

  /* 가라앉을 때 사람은 배에 붙어 있지 않는다 — 배가 기우는 반대쪽으로 뛰어내려 물에 떠서 허우적거린다(배만 가라앉는다) */
  const sinkQ = new T.Quaternion(), sinkE = new T.Euler(), sinkP = new T.Vector3();
  function overboard() {
    const j = Math.max(0, Math.min(1, (sinkT - 0.45) / 1.1)); if (j <= 0) return;
    const e = j * j * (3 - 2 * j), hx = Math.cos(s.heading), hz = Math.sin(s.heading), off = model.beam * 0.5 + 0.7, back = boat.len * 0.3;
    // 뛰어내리기 전 자리(배 위) → 배 옆 물(기우는 쪽의 반대)
    heroSeat.getWorldPosition(sinkP); const tx = s.x - hz * off * sinkRoll - hx * back, tz = s.z + hx * off * sinkRoll - hz * back, ty = yAt(tx, tz) - 0.95 + Math.sin(t * 2.6) * 0.08;
    tmp2.set(sinkP.x + (tx - sinkP.x) * e, sinkP.y + (ty - sinkP.y) * e + Math.sin(j * Math.PI) * 1.4, sinkP.z + (tz - sinkP.z) * e);
    heroSeat.position.copy(rig.worldToLocal(tmp2));
    // 몸은 세상 기준으로 바로 — 배를 바라보며, 떨어지는 동안 앞으로 조금 숙인다
    const yaw = Math.atan2(hx * sinkRoll, hz * sinkRoll) + Math.sin(t * 1.3) * 0.25;
    sinkE.set(Math.sin(j * Math.PI) * 0.5, yaw, Math.sin(t * 3.1) * 0.1 * e, "YXZ"); sinkQ.setFromEuler(sinkE);
    rig.getWorldQuaternion(heroSeat.quaternion).invert().multiply(sinkQ);
    heroSeat.updateMatrixWorld(true);
  }
  function place3d(dt: number) {
    const y = s.y + (s.air > 0 ? 0 : surge.troughAt(s.x, s.z)), len = boat.len, hx = Math.cos(s.heading), hz = Math.sin(s.heading), fl = s.air > 0, e0 = len * 0.36, bw = model.beam * 0.42, a0 = yAt(s.x + hx * e0, s.z + hz * e0), a1 = yAt(s.x - hx * e0, s.z - hz * e0), b0 = yAt(s.x - hz * bw, s.z + hx * bw), b1 = yAt(s.x + hz * bw, s.z - hx * bw), v = speedOf(s), k = Math.min(1, v / boat.speed);
    const trim = (boat.key === "speed" ? 0.13 : boat.key === "raft" ? 0.02 : 0.045) * k * (s.boosting ? 1.5 : 1), wantP = fl ? Math.max(-0.28, Math.min(0.3, s.vy * 0.05)) : Math.atan2(a0 - a1, e0 * 2) + trim, wantR = Math.atan2(b0 - b1, bw * 2) * 0.8 + s.yaw * k * (boat.len > 15 ? -0.07 : 0.2) ; tilt.pitch += (wantP - tilt.pitch) * ease(dt, fl ? 3 : len > 15 ? 2.2 : 6); tilt.roll += (wantR - tilt.roll) * ease(dt, len > 15 ? 2 : 5);
    rig.position.set(s.x, fl ? y : (a0 + a1) / 2 * 0.6 + y * 0.4, s.z); planks.step(dt, yAt); lurch.step(dt); towDraw(dt); { const pct = gunOn && !dressing && !showing ? hullPct(hull) : 100; list += (listOf(wounds, pct) * (mode === "fish" ? 0.4 : 1) - list) * ease(dt, 1.6); sag += (sagOf(pct, boat.len) - sag) * ease(dt, 1.2); }
    rig.rotation.set(tilt.roll + lurch.r + list, -s.heading, tilt.pitch + lurch.p, "YZX"); if (!fl) rig.position.y -= sag;
    /* 가라앉기 — 처음 1.4초에 옆으로 뒤집히고, 뱃머리를 조금 들며 점점 빨리 물속으로 */
    if (sinkT >= 0) { const k = Math.min(1, sinkT / SINK_S), r = Math.min(1, sinkT / 1.4), roll = r * r * (3 - 2 * r) * 1.35 * sinkRoll; rig.position.y -= k * k * (boat.len * 0.35 + 3.5); rig.rotation.x += roll; rig.rotation.z += Math.min(1, sinkT / 2.5) * 0.45; }
    if (wreckFor !== model) { wreck = new Wreck(hulkOf(model)); wreckFor = model; } wreck!.set(wounds, gunOn && !dressing && !showing ? hullPct(hull) : 100); wreck!.place();
    for (const r of model.spin) r.rotation.y = t * (r.userData.rate ?? 2.4); model.sails.forEach((m, i) => { const base = boat.key === "raft" ? Math.PI / 2 : 0, rel = wrap(wind.angle - s.heading); m.rotation.y = base + (SLOOP.has(boat.key) ? Math.max(-0.5, Math.min(0.5, Math.sin(rel) * 0.6)) : Math.sin(t * 2.3 + i) * 0.07); m.scale.z = (SLOOP.has(boat.key) ? (Math.sin(rel) >= 0 ? 1 : -1) : 1) * (0.75 + wind.power * 0.4 + Math.sin(t * 3 + i) * 0.05);  }); furl += ((mode === "fish" ? 1 : 0) - furl) * ease(dt, 2.2); furlSails(model, furl);
    const w = t * (1.5 + Math.min(2.2, v * 0.2)) * 1.6, on2 = mode === "sail" ? Math.min(1, 0.25 + v * 0.12) : 0; model.oars.forEach((m) => { if (model.pose === "row" || m.userData.side) { const sd = (m.userData.side as number) ?? 1; m.rotation.set(sd * (0.2 + Math.cos(w) * 0.14 * on2) - (mode === "fish" ? sd * 0.5 : 0), Math.sin(w) * 0.5 * on2 * sd, 0); } else m.rotation.set(0.06, 0, Math.sin(w) * 0.26 * on2 + (mode === "fish" ? -0.9 : 0)); });
    const spot = model.spot, fishing = mode === "fish" || !!dressing; seat(fishing ? tmp.set(spot.x, spot.y, (dressing ? Math.max(0, spot.z - 0.42) : spot.z) * side) : model.helm, fishing ? -(side * Math.PI / 2 + aim) : 0);
    if (ride && !dressing) { const hop = start.reduced ? 1 : Math.min(1, (t - rideAt) / 0.55); if (!ride.drive) { if (fishing) crewSpot(boat.key, side, heroSeat.position); else { rideSpot(boat.key, heroSeat.position); heroSeat.rotation.y = start.reduced ? 0 : Math.sin(t * 0.27) * 0.35; } } heroSeat.position.y += Math.sin(hop * Math.PI) * 0.55; }
    if (dressing) { turned += dt; if (turned > 3) turn *= Math.exp(-dt * 1.2); heroSeat.rotation.y = -(side * Math.PI / 2) + turn + (dressing === "back" ? Math.PI * 0.8 : -0.32) + Math.sin(t * 0.35) * 0.14; } heroSeat.visible = true; crew.landed = round.phase === "landed"; crew.update(dt, t, mode === "fish" && !dressing && !showing && !ride ? crewSpot(boat.key, side, crewAt) : null, -(side * Math.PI / 2 + aim * 0.5), !!start.reduced); for (const o of model.oars) o.visible = !crew.root.visible; /* 세워 둔 상앗대 · 노가 상대가 설 자리를 지난다 */ rig.updateMatrixWorld();
    if (sinkT >= 0) overboard();
    // 찌
    const dir = castYaw(), cx = Math.cos(dir), cz = Math.sin(dir), origin = heroSeat.getWorldPosition(tmp2), D = castDist(), P = round.phase; let pullK = 0.5;
    if (mode === "fish" && P !== "idle" && P !== "power" && P !== "lost") {
      let r = D, off = 0, by = 0; if (P === "fly") { const u = Math.min(1, Math.max(0, round.t - 0.16) / (FLY_S - 0.16)), tip = hero.root.localToWorld(tmp.copy(hero.tip)); bob.position.set(tip.x + (origin.x + cx * D - tip.x) * u, tip.y * (1 - u) + Math.sin(u * Math.PI) * (2.4 + D * 0.16), tip.z + (origin.z + cz * D - tip.z) * u); if (round.kick || round.curve) { /* 돌려 던지면 돌린 쪽으로 휜다(castCurve) — 바나나킥이면 크게 */ const q = Math.sin(u * Math.PI) * u * (3.2 + D * 0.16) * (round.curve || side) * (round.kick ? 1 : 0.55); bob.position.x -= cz * q; bob.position.z += cx * q; if (round.kick) bob.position.y += Math.sin(u * Math.PI) * D * 0.07; if (round.kick) spray.emit(bob.position.x, bob.position.y, bob.position.z, 0, 0.2, 0, 0.34, 0.5, 2, 0xffc24a); } bobAt.copy(bob.position); }
      else { /* 갑판이 높은 배(탐험선 · 크루즈)는 배 바로 밑 물이 갑판에 가려 안 보인다 — 다 감은 찌가 서는 자리를 그만큼 바깥에 둔다(그림만 · 판의 거리 dist 는 그대로) */ const near = Math.min(2.4 + deckTall() * 5.6, Math.max(2.4, D * 0.8)); if (P === "fight" && round.fight) { r = near + (D - near) * Math.max(0, Math.min(1.2, round.fight.dist)); off = round.side * Math.min(0.7, 4.5 / Math.max(4, r)); } else if (P === "landed") r = Math.max(2.6, near); const a = dir + off, bx = origin.x + Math.cos(a) * r, bz = origin.z + Math.sin(a) * r; by = yAt(bx, bz) - round.dip * (P === "bite" ? 0.42 + Math.sin(t * 22) * 0.08 : 0.16) - (P === "fight" ? 0.25 : 0); bobAt.x += (bx - bobAt.x) * ease(dt, 9); bobAt.z += (bz - bobAt.z) * ease(dt, 9); bobAt.y = by; bob.position.copy(bobAt); bob.rotation.set(Math.sin(t * 1.9) * 0.12, 0, Math.cos(t * 1.6) * 0.12); }
      bob.visible = P !== "landed"; pullK = P === "fight" && round.fight ? 1 - Math.min(1, round.fight.tension * 1.3) * 0.96 : P === "fly" ? 0.22 : P === "bite" ? 0.3 : 0.55;
    } else if (mode === "fish" && P === "lost" && !start.reduced && lostWas !== "idle" && lostFloat(dt)) { /* 놓친 찌 — lostFloat 가 자리를 정했다 */ }
    else { bob.visible = false; lostU = 0; }
    /* 찌 크기 — 낚싯대 끝에 매달렸을 땐 작게, 물에 뜨면 카메라에서 멀수록 키운다(20m 밖에서 10px 점이라 입질이 안 보였다, 2026-12-22) */
    { const far = bob.visible && P === "lost" ? 0.5 + (Math.min(2.3, Math.max(1, camera.position.distanceTo(bob.position) / 8.5)) - 0.5) * (1 - lostU) ** 2 : bob.visible && P !== "fly" ? Math.min(2.3, Math.max(1, camera.position.distanceTo(bobAt) / 8.5)) : bob.visible ? 1 + Math.min(1, Math.max(0, round.t - 0.16) / (FLY_S - 0.16)) * 0.6 : 0.5; bobK += (far - bobK) * ease(dt, P === "lost" ? 14 : 5) /* 끌려 돌아오는 찌는 가까워지는 만큼 바로 작아진다 — 늦으면 주인공 옆에서 몸통만 하게 보였다 */; bob.scale.setScalar(bobK); }
    /* 줄 색 — 장력이 위험해지면 붉게 달아오른다(장력 막대를 안 봐도 물 위에서 보인다). 평소엔 고른 줄 색 그대로 */
    { const hot = P === "fight" && round.fight ? Math.max(0, Math.min(1, (round.fight.tension - 0.5) / 0.35)) : 0, lm = line.material; lineHot += (hot - lineHot) * ease(dt, 8); lm.color.copy(cordCol).lerp(hotCol, lineHot * 0.9); lm.opacity = 0.85 + lineHot * 0.15; }
    // 사람
    const inv = hero.root.worldToLocal(tmp.copy(bob.visible || P === "landed" ? bobAt : tmp.set(origin.x + cx * 6, origin.y - 1, origin.z + cz * 6))).sub(hero.tip).normalize(); if (P === "power" || P === "idle") inv.set(0.1, -1, 0); show = P === "landed" ? Math.min(1, Math.max(0, (round.t - 0.55) / 0.5)) : 0;
    const playing = duelSpec?.play?.() ?? null;
    const hs: HeroState = { mode: fishing || seated() ? "fish" : "helm", rider: seated() && !fishing, pose: model.pose, phase: P, t: round.t, power: round.power, tension: round.fight?.tension ?? 0, hold, lean: round.phase === "fight" ? lean : 0, surge: !!round.fight && round.fight.surgeLeft > 0 && round.fight.event === "surge", steer: helm.steer, speed: v, boost: s.boosting, show, haul: P === "landed" && hoist && !start.reduced, time: t, model: !!dressing, emote: myEmote ? { k: myEmote.k, t: t - myEmote.at, still: !!start.reduced, card: myEmote.a } : null, antic: playing && !start.reduced ? anticOf(playing.T, playing.out, playing.inn, playing.mine, playing.inn0) : null }; hero.update(hs, dt, inv); hero.root.updateMatrixWorld(true);
    // 줄
    /* haul — 낚아 올리는 0.9초는 줄이 낚싯대 끝에서 물고기 입까지 팽팽하다(예전엔 줄 없이 물고기만 날아왔다). cut — 줄이 끊기면 끊긴 끝이 낚싯대로 튕겨 돌아오고 찌는 물에 남는다. 놓친 뒤에도 줄은 낚싯대에 달려 있다(예전엔 줄 · 찌가 통째로 사라졌다) */
    const tip = hero.root.localToWorld(tmp.copy(hero.tip)), haul = P === "landed" && hoist && round.t < HOIST_S && !!fishObj && !start.reduced, cut = P === "lost" && round.why === "snapped" && lostWas === "fight" && !start.reduced, tied = bob.visible && !cut; line.visible = mode === "fish" && hero.rod.visible && (bob.visible || P === "idle" || P === "power" || P === "lost" || haul); if (line.visible) { let ex = tied ? bob.position.x : tip.x, ey = tied ? bob.position.y + 0.26 * bobK : tip.y - 0.75, ez = tied ? bob.position.z : tip.z; if (haul) { landPath(round.t, fishAt, true); ex = fishAt.x; ey = fishAt.y + 0.05; ez = fishAt.z; } else if (cut) { const u = Math.min(1, round.t / 0.5), k = u * u * (3 - 2 * u), sw = Math.sin(t * 3.1) * 0.06 * k; ex = lostAt.x + (tip.x + sw - lostAt.x) * k; ez = lostAt.z + (tip.z - lostAt.z) * k; ey = lostAt.y + 0.2 + (tip.y - 0.55 - lostAt.y - 0.2) * k + Math.sin(u * Math.PI) * 1.7; } const sag = tied ? pullK * Math.min(3, Math.hypot(ex - tip.x, ez - tip.z) * 0.16, Math.max(0, tip.y - ey) * 0.28) : 0; for (let i = 0; i < LN; i++) { const u = i / (LN - 1), x = tip.x + (ex - tip.x) * u, z = tip.z + (ez - tip.z) * u, yy = tip.y + (ey - tip.y) * u - Math.sin(u * Math.PI) * sag; cord.set(i, x, tied ? Math.max(yy, Math.min(tip.y, bob.position.y) + 0.03) : yy, z); } cord.lay(); line.material.userData.px.value = P === "fight" ? 2.1 + lineHot * 0.9 : 1.5; if (!bob.visible && !haul && !cut) { bob.position.set(ex, ey - 0.05, ez); bob.rotation.set(0, 0, Math.sin(t * 2) * 0.2); bob.visible = true; } }
    aimMark.visible = fishing && (P === "idle" || P === "power"); if (aimMark.visible) { const d = 7 + 17 * (P === "power" ? 0.4 + 0.6 * round.power ** 1.4 : 0.55), x = origin.x + cx * d, z = origin.z + cz * d; aimMark.position.set(x, yAt(x, z) + 0.12, z); const z1 = 1 + Math.sin(t * 4) * 0.06 + (P === "power" ? round.power * 0.5 : 0); aimMark.scale.set(z1, 1, z1); }
    fishShow(dt, origin, cx, cz);
    // 물보라 · 항적
    if (!fl && v > 2.5) { const n = k * (boat.len > 12 ? 5 : 3) * (s.boosting ? 2 : 1), bx = s.x + hx * model.bow * 0.82, bz = s.z + hz * model.bow * 0.82, hw = model.beam * 0.36; for (let i = 0; i < n; i++) if (Math.random() < dt * 30) { const sd = Math.random() < 0.5 ? -1 : 1, p = 1.2 + v * 0.11; spray.splash(bx - hz * sd * hw * 0.6, 0.15 + yAt(bx, bz), bz + hx * sd * hw * 0.6, hx * v * 0.45 - hz * sd * p, 0.8 + p * 0.5 * Math.random(), hz * v * 0.45 + hx * sd * p, 0.28 + Math.random() * 0.4 + boat.len * 0.014, 0.5 + Math.random() * 0.4); } if ((s.boosting || boat.key === "speed") && v > 12) for (let i = 0; i < 3; i++) if (Math.random() < dt * 14) spray.splash(s.x + hx * model.stern + (Math.random() - 0.5) * model.beam * 0.5, 0.1, s.z + hz * model.stern + (Math.random() - 0.5) * model.beam * 0.5, hx * v * 0.5 + (Math.random() - 0.5) * 2.5, 1.2 + v * 0.07 * Math.random(), hz * v * 0.5 + (Math.random() - 0.5) * 2.5, 0.34, 0.5); }
    if (s.drift > 0.15 && !fl && mode === "sail") { const ready = s.drift >= DRIFT_MIN, sd = s.yaw > 0 ? -1 : 1; for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) { const u = model.stern * (0.5 + Math.random() * 0.5), px = s.x + hx * u - hz * sd * model.beam * 0.5, pz = s.z + hz * u + hx * sd * model.beam * 0.5; if (ready && i === 0) spray.emit(px, 0.5, pz, -hz * sd * 3, 2.5, hx * sd * 3, 0.5, 0.5, 2, s.drift > 1.25 ? 0xff8a3a : 0x7fe3ff); else spray.splash(px, 0.2, pz, -hz * sd * (3 + v * 0.16), 1.6 + Math.random() * 1.8, hx * sd * (3 + v * 0.16), 0.45 + boat.len * 0.012, 0.7); } }
    if (model.puff && Math.random() < dt * (boat.key === "tongtong" ? (2 + k * 5) : 5)) { const p = model.root.localToWorld(tmp.copy(model.puff)); spray.emit(p.x, p.y, p.z, -hx * 0.6, 1.1, -hz * 0.6, boat.len > 12 ? 1.2 : 0.4, 1.5, 1, 0xd5dbe2); }
    wake.update(s.x + hx * model.stern * 0.72, s.z + hz * model.stern * 0.72, s.heading, model.beam, fl ? 0 : Math.min(1, v / 9), dt, yAt);
    const lp = model.root.localToWorld(tmp.copy(model.lamp)); lamp.position.copy(lp); lamp.intensity = pal.night * 34; lampHalo.position.copy(lp); lampHaloU.uA.value = pal.night; lampHalo.visible = pal.night > 0.05 && sinkT < 2.4; model.setNight(pal.night); gunNight(pal.night); isles.setNight(pal.night, seaT, rain.uniforms.uA.value);
  }
  function fishShow(dt: number, origin: T.Vector3, cx: number, cz: number) {
    const P = round.phase, f = round.fight; if (P === "landed" && glory.left > 0 && (glory.next -= dt) <= 0) { /* a good grade: sparkle bursts over the boat, more of them the higher the grade (draw-only) */ const o = heroSeat.getWorldPosition(gloryAt), i = glory.n - glory.left, a = i * 2.4; spray.sparkle(o.x + Math.cos(a) * 1.6, o.y + 3.4 + (i % 3) * 0.5, o.z + Math.sin(a) * 1.6, 16, GLORY_HUES[i % GLORY_HUES.length], 2.4); glory.left--; glory.next = 0.24; }
    if (P === "fight" && f) { const ev = f.surgeLeft > 0, real = !!fishObj && !target?.boss && !/^(junk_|special_)/.test(fishObj.key); /* the round only ever reports "surge" (voyageround.asFight), so the leap below never played - a dive now starts with the fish breaking the surface (draw-only: the round rules do not know about it) */ const breach = ev && !dove && real && !start.reduced && !duelSpec && Math.random() < LEAP_ODDS; dove = ev; if (ev && (f.event === "jump" || breach) && leap.t > 1.4) { leap = { t: 0, x: bobAt.x, z: bobAt.z, dir: castYaw() + (round.side >= 0 ? 1 : -1) * Math.PI / 2 }; spray.pop(bobAt.x, bobAt.z, 1.9, 13); } leap.t += dt; if (ev && f.event === "surge" && Math.random() < dt * 9) { const a = Math.random() * 6.283; spray.thrash(bobAt.x, 0.08, bobAt.z, Math.cos(a), Math.sin(a), 0.9, 0.35); } else if (Math.random() < dt * 4) spray.emit(bobAt.x, 0.05, bobAt.z, (Math.random() - 0.5) * 1.4, 1.6 + Math.random(), (Math.random() - 0.5) * 1.4, 0.07, 0.6); if (Math.random() < dt * 4.5) ripple(bobAt.x, bobAt.z, 1.8 + bobK * 0.4); }
    const sh = shade.material as T.MeshBasicMaterial, big = fishObj?.len ?? 0.8, seen = P === "fight" || P === "bite" || (P === "wait" && round.t > round.wait * 0.45); sh.opacity += ((seen ? (P === "fight" ? 0.52 : 0.42) : 0) - sh.opacity) * ease(dt, 4);
    /* 놓치면 그림자가 배에서 먼 쪽으로 쏜살같이 달아나며 옅어진다(예전엔 그 자리에서 그냥 흐려졌다) — 그림자가 보이던 판만 */
    if (P === "lost" && lostShade && !start.reduced && round.t < FLEE_S) { const u = round.t / FLEE_S, a = fleeYaw(), d = (2 + big * 1.4) * 2.2 * u * (2 - u), x = lostAt.x + Math.cos(a) * d, z = lostAt.z + Math.sin(a) * d, was = round.t - dt, far = Math.max(1, bobK * 0.8), vis = big + (Math.max(big, 1.15) - big) * Math.min(1, round.t / 0.15) /* 작은 물고기는 그림자가 점만 해서 달아나는 게 안 보였다 — 달아나는 동안만 물살 자국만큼 키운다(0.15초에 걸쳐 — 한 프레임에 커지면 튄다) */; sh.opacity = 0.6 * (1 - u) ** 1.2; shade.position.set(x, yAt(x, z) + 0.04, z); shade.rotation.y = -a; shade.scale.set(vis * 0.62 * far * (1.3 + u * 0.8), 1, vis * 0.36 * far * 1.2); if ((was < 0.12 && round.t >= 0.12) || (was < 0.34 && round.t >= 0.34) || (was < 0.62 && round.t >= 0.62)) ripple(x, z, 1.8 + big * 0.6); /* 물을 가르는 자국 — 그림자만으론 멀리서 안 보였다 */ if (u < 0.6 && Math.random() < dt * 42) spray.splash(x, 0.06, z, -Math.cos(a) * 1.2, 0.7 + Math.random() * 0.6, -Math.sin(a) * 1.2, 0.2, 0.45); }
    else if (sh.opacity > 0.01) { const wob = P === "wait" ? 2.6 * (1 - Math.min(1, round.t / Math.max(0.1, round.wait))) : 0, a = t * 1.3, x = bobAt.x + Math.cos(a) * wob, z = bobAt.z + Math.sin(a) * wob; shade.position.set(x, yAt(x, z) + 0.04, z); shade.rotation.y = P === "fight" ? -(castYaw() + round.side * 1.2) : -(a + Math.PI / 2); const far = Math.max(1, bobK * 0.8); shade.scale.set(big * 0.62 * far, 1, big * 0.36 * far); }
    if (!fishObj) return; const g = fishObj.root; fishObj.move?.(t, P === "landed" ? (hoist && round.t < HOIST_S ? 2.4 : 0.8) : 1.4); g.visible = false;
    if (P === "fight" && leap.t < 0.95) { /* far = draw the leaping fish bigger the farther the float is - at 18 m a small fish was a few pixels (draw-only) */ const away = Math.hypot(camera.position.x - leap.x, camera.position.z - leap.z), far = Math.max(leapScale(away, fishObj.len), surfaceScale(away, fishObj.len) * 0.8) /* 물에서 몸부림칠 때와 크기가 맞게 */, u = leap.t / 0.95, h = (1.3 + fishObj.len * 0.9) * (0.7 + far * 0.3), d = (u - 0.5) * (1.8 + fishObj.len) * far; g.visible = true; g.scale.setScalar(far); g.position.set(leap.x + Math.cos(leap.dir) * d, Math.sin(u * Math.PI) * h - 0.25, leap.z + Math.sin(leap.dir) * d); g.rotation.set(Math.sin(t * 20) * 0.3, -leap.dir, Math.atan2(Math.cos(u * Math.PI) * h * Math.PI, 1.8 + fishObj.len), "YZX"); if (u > 0.9 && leap.t - dt < 0.855) spray.pop(g.position.x, g.position.z, 1.9, 13); }
    /* 떠오른 물고기(2026-12-30) — 끌려올수록 수면에서 몸부림친다. 대결 중에는 안 그린다(상대 폰의 반쪽 화면이 내 물고기를 그리지 않아 두 화면이 달라진다 — 뛰어오르기와 같은 까닭) */
    if (P !== "fight" || leap.t < 0.95) riseK = 0;
    else if (f && fishObj.move && !target?.boss && !/^(junk_|special_)/.test(fishObj.key) && !start.reduced && !duelSpec) {
      riseK += (riseOf(f.dist, f.surgeLeft > 0) - riseK) * ease(dt, f.surgeLeft > 0 ? 6 : 2.2);
      if (riseK > 0.04) {
        const L = fishObj.len * surfaceScale(camera.position.distanceTo(bobAt), fishObj.len), q = readFight(fpose, t, riseK, round.side >= 0 ? 1 : -1, f.tension), yaw = castYaw() + q.yaw, hx = Math.cos(yaw), hz = Math.sin(yaw), x = bobAt.x - hx * L * 0.42, z = bobAt.z - hz * L * 0.42, sea = yAt(x, z);
        g.visible = true; g.scale.setScalar(L / fishObj.len); g.position.set(x, sea + q.y * L * 0.62, z); g.rotation.set(q.roll, -yaw, q.pitch, "YZX"); shade.position.set(x, sea + 0.04, z); shade.rotation.y = -yaw; shade.scale.set(L * 0.52, 1, L * 0.32);
        /* 꼬리가 물을 친다 — 뒤챌 때마다 한 번 크게, 버티는 동안은 잔물보라 */
        const tx = x - hx * L * 0.5, tz = z - hz * L * 0.5; thrashT -= dt; if (q.beat > 0.3 && thrashT <= 0) { thrashT = 1.2; spray.thrash(tx, sea + 0.05, tz, -hx, -hz, L, 1); ripple(x, z, 1.4 + L); }
        if (Math.random() < dt * 5 * riseK) spray.thrash(tx, sea + 0.05, tz, -hx, -hz, L * 0.6, 0.15);
      }
    }
    if (P === "landed") { /* 낚아 올리기 — 진짜 물고기 모델을 줄다리기로 건질 때(lively)는 물을 가르고 곧게 솟구치며 퍼덕이다 손으로 휘어 들어온다. 그림 한 장 · 유리병 · 보물 · 레이드 주인 · 움직임 줄이기는 예전 길 그대로 */
      const u = Math.min(1, round.t / HOIST_S), lively = hoist && !!fishObj.move && !start.reduced; g.visible = true; g.position.copy(landPath(round.t, tmp, lively));
      poseCatch(g, fishObj.len, round.t, t, castYaw(), lively); /* 크기는 프레임마다 정한다(뛰어오를 땐 1) */ if (u < 1 && Math.random() < dt * 60) spray.emit(g.position.x, g.position.y - 0.2, g.position.z, 0, -0.5, 0, 0.16, 0.5);
      if (lively) { const was = round.t - dt; if (u < 0.3 && Math.random() < dt * 45) spray.splash(bobAt.x + (Math.random() - 0.5) * 0.5, 0.15, bobAt.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.6, 3 + Math.random() * 2.6, (Math.random() - 0.5) * 1.6, 0.34, 0.7); if (was < 0.16 && round.t >= 0.16) ripple(bobAt.x, bobAt.z, 5.4); if (was < HOIST_S && round.t >= HOIST_S) { spray.burst(g.position.x, g.position.y - 0.1, g.position.z, 12, 2.2, 0.22); spray.sparkle(g.position.x, g.position.y + 0.1, g.position.z, 9, 0xfff3b8, 1.5); } }
      if (round.t > 0.95 && Math.random() < dt * 5) spray.sparkle(g.position.x, g.position.y, g.position.z, 1, 0xfff3b8, 0.8); } void origin; void cx; void cz;
  }
  /** 건지는 길 — 물(bobAt)에서 손까지 HOIST_S 초. lively 면 먼저 곧게 솟구친 뒤 손으로 휘어 들어온다. 줄 끝과 물고기가 같은 식을 쓴다(줄이 물고기를 놓치지 않게) */
  function landPath(tt: number, out: T.Vector3, lively: boolean) {
    hero.root.localToWorld(handSpot(fishObj?.len ?? 0.6, out)); return hoistPath(bobAt, out.x, out.y, out.z, tt, lively, out);
  }
  /** 대결 상대가 낚은 물고기를 그린다 — 상대의 손 자리가 정해진 뒤(others.update 다음)에 부른다. 때는 상대 몸짓의 흐른 시간(act.t)이라, 모델이 늦게 와도 손에 든 채로 나타난다. 돌려주는 값은 1m 를 넘은 길이(카메라가 그만큼 물러선다) */
  function foeCatch(dt: number): number {
    const o = foeObj, was = foeT; foeT = 9; if (!o || !duelSpec) return 0; const g = o.root, a = duelSpec.act(duelSpec.tag); g.visible = false; if (a?.phase !== "landed") return 0;
    const f = others.focus(), lively = !!o.move && !start.reduced, tt = a.t; if (!f || !others.catchAt(tt, o.len, lively, yAt, tmp)) return 0;
    foeT = tt; o.move?.(t, lively && tt < HOIST_S ? 2.4 : 0.8); g.visible = true; g.position.copy(tmp); poseCatch(g, o.len, tt, t, Math.atan2(f.dz, f.dx), lively);
    if (lively && was < HOIST_S && tt >= HOIST_S) { spray.burst(g.position.x, g.position.y - 0.1, g.position.z, 12, 2.2, 0.22); spray.sparkle(g.position.x, g.position.y + 0.1, g.position.z, 9, 0xfff3b8, 1.5); }
    /* 물방울은 내 쪽보다 잘게 — 카메라 바로 앞이라 크면 렌즈에 번진 얼룩처럼 보인다 */ if (tt < HOIST_S && Math.random() < dt * 60) spray.emit(g.position.x + (Math.random() - 0.5) * 0.3, g.position.y - 0.1 - Math.random() * 0.2, g.position.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.8, -0.3, (Math.random() - 0.5) * 0.8, 0.02 + Math.random() * 0.025, 0.45); else if (tt > 0.95 && Math.random() < dt * 5) spray.sparkle(g.position.x, g.position.y, g.position.z, 1, 0xfff3b8, 0.8);
    return Math.max(0, o.len - 1);
  }
  /** 놓친 물고기가 달아나는 쪽 — 배에서 먼 쪽으로 비스듬히(줄다리기에서 쏠리던 쪽) */
  /** 낚시 자리가 물에서 얼마나 높은가(0 = 뗏목 · 고깃배, 0.5 = 탐험선, 1 = 크루즈) */
  const deckTall = () => Math.max(0, Math.min(1, (model.spot.y - 1.3) / 2.9));
  const fleeYaw = () => castYaw() + (round.side >= 0 ? 1 : -1) * (0.45 + Math.abs(round.side) * 0.5);
  /** 놓친 찌(2026-12-22) — 줄이 끊기면(snapped) 물고기에 끌려가다 물속으로 사라지고, 그 밖엔 물 위로 톡 솟았다가 배로 끌려 돌아와 낚싯대 끝에 매달린다. 너무 일찍 챘으면(early) 바로 날아온다. 끝나면 false(그 뒤는 낚싯대 끝에 매단 그림) */
  function lostFloat(dt: number) {
    const tt = round.t, y0 = yAt(lostAt.x, lostAt.z);
    if (round.why === "snapped" && lostWas === "fight") { const u = tt / 1.1; if (u >= 1) return false; const a = fleeYaw(), d = 3.4 * u * (2 - u), x = lostAt.x + Math.cos(a) * d, z = lostAt.z + Math.sin(a) * d; bob.position.set(x, yAt(x, z) - u * u * 1.1, z); bob.rotation.set(0, 0, 0.5 + u * 0.7); bob.visible = true; lostU = 0; if (u < 0.6 && Math.random() < dt * 26) spray.emit(x, 0.1, z, 0, 0.9, 0, 0.2, 0.4); return true; }
    const early = round.why === "early", hold = early ? 0 : 0.4, u = (tt - hold) / (early ? 0.55 : 0.8); if (u >= 1) return false;
    if (u < 0) { const b = tt / hold; bob.position.set(lostAt.x, y0 + Math.sin(b * Math.PI) * 0.22, lostAt.z); bob.rotation.set(Math.sin(t * 9) * 0.25 * (1 - b), 0, Math.cos(t * 7) * 0.25 * (1 - b)); bob.visible = true; lostU = 0; return true; }
    const k = u * u * (3 - 2 * u), tip = hero.root.localToWorld(tmp.copy(hero.tip)), x = lostAt.x + (tip.x - lostAt.x) * k, z = lostAt.z + (tip.z - lostAt.z) * k, lift = Math.max(0, (u - 0.45) / 0.55), y = y0 + (tip.y - 0.8 - y0) * lift * lift + (early ? Math.sin(u * Math.PI) * 1.1 : 0);
    bob.position.set(x, Math.max(y, yAt(x, z)), z); bob.rotation.set(0, 0, Math.sin(t * 2) * 0.2 + (1 - u) * 0.5); bob.visible = true; lostU = k; if (lift <= 0 && !early && Math.random() < dt * 30) spray.emit(x, 0.08, z, 0, 0.8, 0, 0.16, 0.35); return true;
  }
  function worldLife(dt: number) {
    const c2 = props.crates; let i = 0; for (const c of crates.values()) { const far = Math.hypot(c.x - s.x, c.z - s.z); if (far > 480) continue; const w = waveAt(c.x, c.z, seaT, ampAt(c.x, c.z)); e.set(w.nz * 0.7, c.id * 2.1 + t * 0.12, -w.nx * 0.7); M.compose(tmp.set(c.x, w.y + 0.28, c.z), q.setFromEuler(e), one); c2.setMatrixAt(i++, M); } c2.count = i; c2.instanceMatrix.needsUpdate = true;
    const r2 = props.rings; let n = 0, next = -1; rings.forEach((r, j) => { if (passed.has(j)) return; if (next < 0) next = j; const d = Math.hypot(r.x - s.x, r.z - s.z); if (d > 420 || mode === "fish" || dressing) return; e.set(0, -r.a + Math.PI / 2, 0); const pulse = j === next ? 1.1 + Math.sin(t * 5) * 0.07 : 1, k = Math.max(1, ringReach(boat) / 6.6) * pulse; M.compose(tmp.set(r.x, yAt(r.x, r.z) + 2 + Math.sin(t * 1.4 + j) * 0.2, r.z), q.setFromEuler(e), tmp2.set(k, k, k)); r2.setMatrixAt(n, M); r2.setColorAt(n, j === next ? col.setRGB(1, 0.86, 0.36) : col.setRGB(0.62, 0.93, 1)); n++; }); r2.count = n; r2.instanceMatrix.needsUpdate = true; if (r2.instanceColor) r2.instanceColor.needsUpdate = true;
    chief.update(dt, seaT, s, mode === "fish" ? s.heading + side * Math.PI / 2 : null, (round.phase !== "idle" && round.phase !== "power" && round.phase !== "lost") || !!dressing, !!start.reduced, yAt);
    { const U = ocean.uniforms, H = farmHulls, m = U.uHull.value; H[0] = s.x; H[1] = s.z; H[2] = m.x; H[3] = m.y; H[4] = m.z; H[5] = m.w; for (let i = 0; i < 3; i++) { const b = U.uExtB.value[i], h = U.uExtH.value[i], o = FARM_HULL * (i + 1); H[o] = b.x; H[o + 1] = b.y; H[o + 2] = h.x; H[o + 3] = h.y; H[o + 4] = h.z; H[o + 5] = h.w; } farms.step(camera.position.x, camera.position.z, seaT, ampAt, H, surgeRide, speedOf(s), pal.night, !!start.reduced); }
    if (raft && raft.birds.length) raft.step(now, t, yAt, { x: s.x, z: s.z, r: boat.len * 0.5 });
    capeSea?.step(camera.position.x, camera.position.z, now, seaT, t, pal, yAt, { x: s.x, z: s.z, r: boat.len * 0.5 });
    if (floatB) { const b = floatB, w = waveAt(b.x, b.z, seaT, ampAt(b.x, b.z)); b.root.position.set(b.x, w.y + 0.12, b.z); b.root.rotation.set(Math.sin(t * 1.1) * 0.14, t * 0.16, Math.sin(t * 1.6) * 0.1); b.root.visible = !dressing && Math.hypot(b.x - s.x, b.z - s.z) < 480; if (b.root.visible && Math.random() < dt * 2.2) spray.sparkle(b.x, 0.9, b.z, 2, 0xffb6d5, 1.4); }
    life.near = others.seen; life.update(dt, t, now, seaT, { x: s.x, z: s.z, heading: s.heading, speed: speedOf(s), len: boat.len, sailing: mode === "sail" && !dressing }, yAt, spray.uniforms.uTint.value, pal.night);
    setFoe(duelSpec?.fish?.() ?? null);
    const foePlay = duelSpec?.play?.() ?? null;
    others.update(otherSrc(), Date.now(), dt, seaT, s, yAt, pal.night, { ...otherCap(level), hide: !!dressing, mate: mateNow(), gun: gunOn, aim: gunPick?.t ?? null, focus: duelSpec?.tag ?? null, act: (tg) => duelSpec?.act(tg) ?? null, antic: foePlay ? anticOf(foePlay.T, foePlay.inn, foePlay.out, foePlay.theirs, foePlay.out0, true) : null, holds: !!foeWant, got: !!foeObj, still: !!start.reduced, quiet: mode === "fish" && round.phase !== "idle" });
    foeBig += (foeCatch(dt) - foeBig) * ease(dt, 5);
    gunDraw(dt);
    beacon.update(dest ? zoneOf(dest) : null, s, t, mode === "fish" || !!dressing, !!start.reduced);
    play.update(dt, t, now, s, yAt, pal.night, !!start.reduced); flag?.wave(start.reduced ? 0 : t, Math.min(1, speedOf(s) / 14)); if (ghostT0 >= 0) play.ghostAt(t - ghostT0, yAt);
    const spots: { x: number; y: number; z: number; r: number }[] = [{ x: s.x + Math.cos(s.heading) * 14, y: 9 + boat.len * 0.2, z: s.z + Math.sin(s.heading) * 14, r: 16 + boat.len * 0.3 }]; for (const p of PLACES) if (Math.hypot(p.x - s.x, p.z - s.z) < 420) { const sc = schoolAt(p, now); if (sc) { spots.push({ x: sc.x, y: 5, z: sc.z, r: 9 }, { x: sc.x, y: 6, z: sc.z, r: 7 }); if (Math.random() < dt * 9) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * sc.r * 0.8; spray.burst(sc.x + Math.cos(a) * r, 0, sc.z + Math.sin(a) * r, 5, 2.6, 0.4); } } else spots.push({ x: p.x, y: 18 + p.tall * 0.5, z: p.z, r: p.r * 0.7 }); } gulls.update(t, spots); gulls.mesh.visible = pal.night < 0.8 && wx !== "rain";
    // 돌고래 — 고리를 넷 이상 이으면 옆에서 같이 뛴다
    // 돌고래 — 고리를 넷 넘게 이으면 배 옆에서 뛴다. 박자는 바다 시계라 남의 화면에서도 같은 때 뛰고, 가까운 남의 배(고리를 이은 사람) 둘에도 붙는다(2026-12-19)
    const want = mode === "sail" && s.combo >= 4 ? 1 : 0; if (want || others.seen.some((o) => o.pod)) loadPod(); podOn += (want - podOn) * ease(dt, 1.2);
    podRun(pods, { x: s.x, z: s.z, h: s.heading, len: boat.len, beam: model.beam }, podOn, dt);
    const podBoats = others.seen.filter((o) => o.pod && Math.hypot(o.x - s.x, o.z - s.z) < 260).slice(0, 2);
    for (const [k, set] of extraPods) if (!podBoats.some((o) => o.t === k)) { set.on += (0 - set.on) * ease(dt, 1.2); podRun(set.list, set.last, set.on, dt); if (set.on < 0.02) { for (const p of set.list) p.root.visible = false; podFree.push(set.list); extraPods.delete(k); } }
    for (const o of podBoats) { let set = extraPods.get(o.t); if (!set) { const list = podFree.pop() ?? podMake(); if (!list.length) continue; set = { list, on: 0, last: o }; extraPods.set(o.t, set); } set.last = o; set.on += (1 - set.on) * ease(dt, 1.2); podRun(set.list, o, set.on, dt); }
    for (const r of ripples) { r.t += dt; const m = r.m.material as T.MeshBasicMaterial, u = r.t / 1.5; m.opacity = u < 1 ? (1 - u) ** 1.4 * 0.46 : 0; r.m.visible = u < 1; const z = 0.2 + u * r.s; r.m.scale.set(z, 1, z); r.m.position.y = yAt(r.m.position.x, r.m.position.z) + 0.06; }
    const wet = wx === "rain" || wx === "snow" ? 1 : 0; rain.uniforms.uA.value += (wet - rain.uniforms.uA.value) * ease(dt, 0.8); rain.mesh.visible = rain.uniforms.uA.value > 0.02; rain.uniforms.uT.value = t; if (wet) rain.uniforms.uSnow.value = wx === "snow" ? 1 : 0; /* 그치는 동안은 내리던 그대로 — 눈이 그칠 때 송이가 잠깐 빗줄기로 바뀌었다 */ rain.uniforms.uCol.value.copy(pal.low).lerp(pal.cloud, 0.55).multiplyScalar(1.25); /* 빗줄기는 그때 하늘빛을 띤다 — 밤비가 흰 줄로 뜨지 않게 */ ocean.uniforms.uRain.value = wx === "rain" ? rain.uniforms.uA.value : 0;
  }
  function shoot(dt: number) {
    const portrait = view.h > view.w, v = speedOf(s), c = model.cam; orbit.idle += dt; if (orbit.idle > 2.2 && mode === "sail") { orbit.yaw *= Math.exp(-dt * 1.6); orbit.pitch *= Math.exp(-dt * 1.6); }
    let wantFov = portrait ? 66 : 52, rate = 4.5, liftTo = 0, railTo = 0, shiftTo = 0; rush += ((mode === "sail" && !showing && !start.reduced ? Math.min(1, (s.boosting ? 0.7 : 0) + (s.kick > 0 ? 0.6 : 0) + s.flow * 0.6) * Math.min(1, v / 8) : 0) - rush) * ease(dt, 4);
    show3 += ((showing || dressing ? 1 : 0) - show3) * ease(dt, 5);
    const near = dressing ? DRESS[dressing][0] - 0.5 : 0.12, nearer = camera.near !== near; camera.near = near; // 옷장에선 앞을 가리는 난간을 잘라 낸다
    if (dressing) { const o = heroSeat.getWorldPosition(seatW), a = s.heading + side * Math.PI / 2, [d, up, at, f] = DRESS[dressing]; tmp.set(o.x + Math.cos(a) * d, o.y + up, o.z + Math.sin(a) * d); tmp2.set(o.x, o.y + at, o.z); wantFov = f; fov = f; rate = 6; }
    else if (showing) { if (!start.reduced) look0 += dt * 0.28; /* 움직임 줄이기면 배 고르기 화면이 돌지 않는다 */ const a = s.heading + 2.5 + look0, d = portrait ? boat.len * 2.6 + 5.2 : boat.len * 2.1 + 5.5; tmp.set(s.x + Math.cos(a) * d, boat.len * 0.42 + 2.4, s.z + Math.sin(a) * d); tmp2.set(s.x, boat.len * 0.13 + 0.6, s.z); wantFov = 46; rate = 7; if (tryG && myGun) { /* gun picker: come in close on the gun, from ahead of the bow (the crew stands behind it) with a slow sway */ myGun.root.getWorldPosition(gunV2); const k = myGun.root.scale.x, d2 = 2.6 + k * 4.2, a2 = s.heading + 0.95 + Math.sin(look0 * 1.3) * 0.4; tmp.set(gunV2.x + Math.cos(a2) * d2, gunV2.y + 0.9 + k * 1.5, gunV2.z + Math.sin(a2) * d2); tmp2.set(gunV2.x, gunV2.y + k * 0.6 + d2 * 0.1, gunV2.z); /* aim a little above it: the gun sits clear of the chips at the top */ } }
    else if (mode === "sail") { /* 끌려가는 동안엔 도는 쪽을 미리 내다본다 — 길이 휘어 바위가 화면 밖에서 튀어나왔다 */ const pull = tow?.steer ? towK : 0, a = s.heading + orbit.yaw + (tow?.steer ? tow.h.d * 8.5 / tow.h.r * towK : 0), d = c.dist * (1 + pull * 0.12) * (portrait ? 0.9 : 0.92) * (1 + Math.min(0.16, v * 0.005)), h = c.high * (1 + pull * 0.3) * (portrait ? 0.86 : 0.9) * (1 + orbit.pitch), /* 2026-12-30 — 세로 화면에서 배가 화면 폭의 4할뿐이라 내 배 · 내 캐릭터가 작은 점이었다. 가까이 붙어 주인공으로 */ drift = -s.yaw * 0.12; tmp.set(s.x - Math.cos(a + drift) * d, Math.max(0.9, s.y * 0.5 + h), s.z - Math.sin(a + drift) * d); tmp2.set(s.x + Math.cos(a) * c.dist * 0.55, c.look + s.y * 0.6, s.z + Math.sin(a) * c.dist * 0.55); wantFov += start.reduced ? Math.min(2, v * 0.05) : Math.min(13, v * 0.34) + rush * 9; /* 움직임 줄이기면 빠를 때 화면이 넓어지지 않는다 */ rate = 5.5; }
    else {
      const o = heroSeat.getWorldPosition(seatW), a0 = castYaw(), a = a0 + orbit.yaw, P = round.phase;
      if (split !== splitWas) { splitWas = split; first = true; arc = 0; } /* 화면을 나누거나 합칠 땐 카메라를 한 번에 옮긴다 — 뒤 ↔ 앞을 미끄러지면 주인공을 뚫고 지나간다 */
      if (split) {
        /* 대결 — 앞모습(FACE). 찌는 카메라 뒤라 안 보인다: 입질은 머리 위 느낌표 · 진동 · 글로, 줄다리기는 다이얼로 한다 */
        const cx = Math.cos(a0), cz = Math.sin(a0), big = P === "landed" ? Math.max(0, (fishObj?.len ?? 0.6) - 1) : 0, out = FACE.out + big * 1.1;
        tmp.set(o.x + cx * out - cz * FACE.side, o.y + FACE.up, o.z + cz * out + cx * FACE.side); tmp2.set(o.x, o.y + FACE.at, o.z); rate = 9; railTo = 1; arc = 0;
        /* 줄다리기 다이얼이 왼쪽 반 아래를 덮는다 — 발이 다이얼 윗선(hudFloor) 위에 오게 화면을 올린다. 머리는 점수판 밑 알림 줄 아래까지만. 자리는 올림을 뺀 값으로 잰다 */
        if (portrait && hudFloor > 0 && (P === "fight" || P === "bite")) { const th = Math.tan(camera.fov * Math.PI / 360), Y = (y: number) => { pj.set(o.x, y, o.z).applyMatrix4(camera.matrixWorldInverse); return pj.z < -0.1 ? (1 - pj.y / (-pj.z * th)) * 0.5 * view.h : view.h; }, more = Math.min(Y(o.y) - hudFloor + 10, Y(o.y + 1.78) - (hudCeil > 0 ? hudCeil + DUEL_HEAD : view.h * 0.2), view.h * 0.3) / view.h; if (more > 0) liftTo = more; }
      } else {
      /* 카메라는 주인공 기준 배 한가운데의 반대쪽에 선다 — 한쪽 뱃전에서만 돛대 · 밧줄이 물 앞을 가렸다(2026-12-22). 옮겨 갈 땐 천천히 */
      camSide += ((model.spot.x * side > 0.3 ? -1 : 1) - camSide) * ease(dt, first ? 99 : 2.5); /* 배 기준 자리로 정한다 — 조준(aim)을 돌려도 안 뒤집힌다 */
      let sideways = (split ? 0.4 : portrait ? 0.62 : 1.15) * camSide; /* 반쪽 화면도 조금 비켜 선다 — 0 이면 찌가 주인공 머리 바로 뒤에 숨는다 */ let back = portrait ? 4.5 : 4.1, up = 2.5, look = portrait ? 7 : 8, ly = 0.75, turnTo2 = 0; liftTo = portrait && !split ? 0.05 : 0;
      /* 찌가 물에 있는 동안은 찌를 본다 — 멀리 던질수록 멀리 보고 화면을 좁혀(당겨) 찌 · 입질 · 물고기 그림자가 보이게 */
      const held = P === "lost" && round.t < 1.15 && !start.reduced && lostWas !== "idle" /* 놓친 직후엔 달아나는 자리를 잠깐 더 본다 — 바로 던지는 화면으로 돌아가면 무슨 일이 났는지 안 보인다 */, out = P === "wait" || P === "bite" || P === "fight" || P === "fly" || held, reach = out ? Math.hypot(bobAt.x - o.x, bobAt.z - o.z) : 7; camReach += (reach - camReach) * ease(dt, P === "fly" ? 3 : 5);
      /* 놓친 직후(held)엔 달아나는 그림자를 따라 더 돌린다 — 찌 자리만 ±0.26 으로 보면 세로 화면(가로 시야 반각 0.24)에선 옆으로 달아난 그림자가 화면 밖으로 나갔다(2026-12-22 5차). 카메라 자리도 같이 돈다(아래 chaseK) */
      const chase = held && lostShade && round.t < FLEE_S, atX = chase ? shade.position.x : bobAt.x, atZ = chase ? shade.position.z : bobAt.z;
      if (out && camReach > 0.5) turnTo2 = chase ? Math.max(-FLEE_TURN, Math.min(FLEE_TURN, wrap(Math.atan2(atZ - o.z, atX - o.x) - a0))) : P === "fight" || held ? Math.max(-0.26, Math.min(0.26, wrap(Math.atan2(bobAt.z - o.z, bobAt.x - o.x) - a0) * 0.6)) : wrap(Math.atan2(bobAt.z - o.z, bobAt.x - o.x) - a0) * 0.9; /* 줄다리기는 조금만 따라간다 — 물고기가 배 가까이에서 좌우를 바꿀 때 화면이 휘둘리지 않게 */
      /* 세로 줄다리기 — 옆으로 달리는 물고기를 따라 더 돈다(2026-12-30). ±0.26 까지만 돌 때는 0.56 rad 로 달아난 물고기가 돛대 뒤 화면 끝에 걸려 무엇과 싸우는지 안 보였다. 가운데 있을 땐 예전 그대로.
       *  찌가 아니라 꼬리 쪽을 본다 — 몸은 찌(입)에서 바깥으로 뻗어 있어 찌만 화면에 두면 몸이 잘렸다. 떠오른 만큼(riseK)만 */
      const chasing = P === "fight" && portrait && camReach > 0.5, tail = chasing && riseK > 0.04 && fishObj ? Math.min(1, riseK * 2) * 2 : 0, tx = tail && fishObj ? bobAt.x + (fishObj.root.position.x - bobAt.x) * tail : bobAt.x, tz = tail && fishObj ? bobAt.z + (fishObj.root.position.z - bobAt.z) * tail : bobAt.z;
      const away = chasing ? wrap(Math.atan2(tz - o.z, tx - o.x) - a0) : 0, aside = Math.min(1, Math.abs(away) / 0.45);
      if (away) { const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * 0.5, need = Math.min(0.7, Math.abs(away) - half * (1 + back / Math.max(2, Math.hypot(tx - o.x, tz - o.z)))); if (need > Math.abs(turnTo2)) turnTo2 = Math.sign(away) * need; }
      if (P === "fly" && !start.reduced) { look = Math.max(look, camReach * 0.7); ly = 0.75 + bobAt.y * 0.45; rate = 5; }
      if (P === "wait") { look = Math.max(look, Math.min(19, camReach * 0.82)); ly = 0.35; up = 2.35; wantFov = portrait ? 47 : 40; rate = 2.6; }
      if (P === "bite") { look = Math.max(look, Math.min(19, camReach * 0.82)); ly = 0.3; up = 2.35; if (start.reduced) { ly = 0.35; wantFov = portrait ? 47 : 40; rate = 2.6; } else { back -= 0.4; wantFov = portrait ? 42 : 36; rate = 7; } }
      if (P === "fight") { back += 0.5 - (round.fight?.tension ?? 0) * 0.7; up = 2.65 - (portrait && !split ? Math.max(0, Math.min(1, (640 - view.h) / 80)) * 0.25 : 0) /* 아주 낮은 세로 화면(높이 568)은 카메라를 조금 낮춰 주인공 발과 찌 사이 화면 간격을 줄인다 — 올림만으로는 발이 꼬리표 위로 못 올라왔다 */; look = Math.max(5, Math.min(15, camReach * 0.72)); ly = 0.35; wantFov = portrait ? 54 - 7 * Math.max(0, Math.min(1, (camReach - 6) / 6)) * (1 - aside) : 46 /* 세로 화면에서 멀리 싸울 땐 당겨 본다 — 물고기가 화면 위쪽의 점이었다. 옆으로 달아난 동안은 당기지 않는다(좌우가 좁아져 물고기가 화면 밖으로 나갔다) */; rate = 3.5; liftTo = portrait ? 0.13 : 0; /* 대결 반쪽 화면도 올린다 — 안 올리면 주인공이 릴 다이얼 뒤에 통째로 숨는다 */ }
      /* 높은 갑판에서 물고기가 가까이 오면 카메라가 주인공 머리 위로 올라가 난간 너머 물을 내려다본다 — 뒤에서 수평으로 보면 찌가 갑판 · 주인공 뒤에 숨었다(2026-12-22) */
      if (P === "fight") { const k = deckTall() * (1 - Math.max(0, Math.min(1, (camReach - 8) / 8))), e = k * k * (3 - 2 * k) * (portrait ? 1 : 0.5) /* 가로 화면은 위아래가 좁아 다 올리면 주인공이 아래로 잘린다 */; if (e > 0) { back -= e * 3.2; up += e * 2.2; look += (camReach - look) * e; ly -= o.y * 0.4 * e; if (portrait) sideways *= 1 - e * TALL_IN; /* 가까이 내려다볼 땐 뒤 거리가 1m 안팎이라 옆으로 0.62m 비켜 서면 주인공이 화면 왼쪽 끝에 붙는다 */ } }
      /* 줄다리기 화면 올림(2026-12-22 4차) — 다이얼 꼬리표가 주인공 허리 · 허벅지를 덮었다. 주인공 발이 꼬리표 윗선(hudFloor — 화면이 재서 알려 준다) 위에 오도록 올린다.
       *  올림은 장면 전체를 올리므로 찌 끝이 낚시터 이름 칸 밑으로 들어가거나 머리가 화면 위로 나가기 전에 멈춘다. 위 한계(hudCeil)는 세로 화면에선 맨 윗줄 칩 아랫선(이름 칸은 줄다리기 동안 숨는다 — 5차), 대결은 점수판 아랫선.
       *  자리는 올림을 뺀 값으로 잰다(올림이 든 값으로 재면 되먹임으로 떨린다) */
      if (P === "fight" && portrait && hudFloor > 0) { const th = Math.tan(camera.fov * Math.PI / 360), Y = (x: number, y: number, z: number) => { pj.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); return pj.z < -0.1 ? (1 - pj.y / (-pj.z * th)) * 0.5 * view.h : view.h; }, X = () => (1 + pj.x / (-pj.z * th * camera.aspect)) * 0.5 * (split ? Math.floor(view.w / 2) : view.w) /* 반쪽 화면은 내 카메라가 왼쪽 반만 그린다 */, feet = Y(o.x, o.y, o.z), feetX = X(), head = Y(o.x, o.y + 1.7, o.z), tip = Y(bobAt.x, bobAt.y + 0.9, bobAt.z), low = hudCeil > 0 ? hudCeil : view.h * 0.2, ceil = low;
        /* 대결 반쪽 화면은 다이얼이 왼쪽에 있다 — 주인공이 다이얼 옆으로 비켜 서 있으면(hudX0 ~ hudX1 밖) 더 올릴 까닭이 없다 */
        const off = hudX1 > 0 ? Math.max(0, Math.min(1, (Math.max(hudX0 - feetX, feetX - hudX1, 0) - 24) / 50)) : 0, under = 1 - off * off * (3 - 2 * off), more = Math.min(feet - hudFloor, tip - ceil - 6, head - (split && hudCeil > 0 ? hudCeil + DUEL_HEAD : view.h * 0.07) /* 반쪽 화면은 점수판 밑 알림 글 줄까지 머리가 올라가지 않게 */, view.h * (0.34 + deckTall() * 0.14) /* 높은 갑판은 내려다보는 화면이라 주인공이 맨 아래에 선다 — 더 올려야 다이얼 위로 나온다 */) / view.h; if (more > liftTo) liftTo += (more - liftTo) * under; }
      if (held) { look = Math.max(look, Math.min(15, camReach * 0.75)); ly = 0.4; wantFov = portrait ? 56 : 46; rate = 3; }
      camTurn += (turnTo2 - camTurn) * ease(dt, P === "fight" ? 2.2 : chase ? 8 : 4); const al = a + camTurn; chaseK += ((chase ? 1 : P === "fight" && portrait ? 0.85 : 0) - chaseK) * ease(dt, chase ? 8 : 3); /* 세로 줄다리기도 주인공을 축으로 돈다(2026-12-30) — 고개만 돌리면 물고기가 옆으로 갈 때 주인공이 화면 끝에서 반쯤 잘렸다 */ if (chase) { rate = 5; if (portrait) wantFov = 64; /* 가까이서 옆으로 달아나면 주인공과 그림자가 56도 화면에 같이 안 들어온다 — 따라가는 동안만 넓힌다 */ }
      /* 그림자를 따라갈 땐 고개만 돌리지 않고 주인공을 축으로 카메라 자리도 같이 돈다(chaseK) — 고개만 0.6 rad 돌리면 주인공이 화면 밖으로 밀려났다 */
      const ap = a + camTurn * chaseK; tmp.set(o.x - Math.cos(ap) * back - Math.sin(ap) * sideways, o.y + up + orbit.pitch * 2, o.z - Math.sin(ap) * back + Math.cos(ap) * sideways); tmp2.set(o.x + Math.cos(al) * look, o.y * 0.4 + ly, o.z + Math.sin(al) * look);
      duo += ((crew.root.visible ? 1 : 0) - duo) * ease(dt, 3); const gap = Math.abs(crewAt.x - model.spot.x); if (P === "landed") { const k = Math.min(1, Math.max(0, round.t - 0.35) / (start.reduced ? 0.9 : 1.15)), big = Math.max(0, (fishObj?.len ?? 0.6) - 1), f = a + camSide * 0.35 * (1 - duo * 0.8) + (start.reduced ? 0 : Math.sin(t * 0.3) * 0.12), d = (portrait ? 2.9 : 2.5) + big * (portrait && !split ? LONG_BACK : 1.1) /* 세로 화면은 가로 시야가 좁다(반각 0.24) — 1m 넘는 물고기는 1.1 로 물러서선 꼬리가 화면 밖으로 잘렸다 */ + duo * (portrait ? 0.95 + (gap - 0.82) * 1.5 : 0.3); if (duo > 0.01) { o.x -= Math.sin(castYaw()) * gap * 0.5 * duo; o.z += Math.cos(castYaw()) * gap * 0.5 * duo; } if (k > 0) { /* 뒤 → 옆 → 앞으로 천천히 출발해 돈다(목표 자리가 호를 따라간다) — 눈길은 먼저 주인공에게 */ const e2 = start.reduced ? 1 : k * k * (3 - 2 * k), sg = camSide < 0 ? -1 : 1, from = a + sg * (Math.PI - Math.atan2(Math.abs(sideways), back)), g2 = from + wrap(f - from) * e2, r2 = Math.hypot(back, sideways) + (d - Math.hypot(back, sideways)) * e2; tmp.set(o.x + Math.cos(g2) * r2, o.y + up + (1.45 - up) * e2, o.z + Math.sin(g2) * r2); tmp2.set(o.x, o.y + (portrait ? 0.95 : 1.12), o.z); rate = start.reduced ? 3.2 : 8; wantFov = portrait ? 56 : 44; arc = 1.3; railTo = e2 > 0.3 ? 1 : 0; /* 카메라가 옆으로 돌아 나올 때 난간을 내린다 — 앞에 왔을 땐 이미 없다 */ shiftTo = duelSpec ? 0 : e2; /* 눕힌 화면은 잡은 카드가 오른쪽 절반을 덮는다 — 주인공과 손에 든 물고기를 왼쪽으로 비켜 세운다(아래 shift). 대결은 카드가 왼쪽이라 뺀다 */ } }
      }
      const g = groundAt(tmp.x, tmp.z); if (tmp.y < g + 1) tmp.y = g + 1;
    }
    tmp.y = Math.max(tmp.y, yAt(tmp.x, tmp.z) + 0.7); if (first) { camPos.copy(tmp); camLook.copy(tmp2); first = false; }
    else if (arc > 0 && mode === "fish" && !dressing && !showing) {
      /* 잡은 장면으로 들고 날 때 — 카메라가 주인공 뒤 ↔ 앞을 곧은 줄로 오가면 주인공을 뚫고 지나가 0.8초쯤 빈 물만 비쳤다(2026-12-22 프레임마다 잼). 주인공 둘레를 돌아서 간다. 움직임 줄이기면 한 번에 바꾼다 */
      const land = round.phase === "landed"; arc = land ? arc : Math.max(0, arc - dt);
      if (start.reduced) { const want = land ? 1 : 2; if (arcCut !== want) { camPos.copy(tmp); camLook.copy(tmp2); arcCut = want; } else { camPos.lerp(tmp, ease(dt, rate)); camLook.lerp(tmp2, ease(dt, rate * 1.5)); } }
      else { const e = ease(dt, land ? rate : 3.4), f0 = castYaw() + orbit.yaw, ca = wrap(Math.atan2(camPos.z - seatW.z, camPos.x - seatW.x) - f0), ta = wrap(Math.atan2(tmp.z - seatW.z, tmp.x - seatW.x) - f0), cr = Math.hypot(camPos.x - seatW.x, camPos.z - seatW.z), na = f0 + ca + (ta - ca) * e, nr = cr + (Math.hypot(tmp.x - seatW.x, tmp.z - seatW.z) - cr) * e; camPos.set(seatW.x + Math.cos(na) * nr, camPos.y + (tmp.y - camPos.y) * e, seatW.z + Math.sin(na) * nr); if (land) camLook.lerp(tmp2, ease(dt, 10)); else { /* 나올 땐 카메라가 뒤로 거의 돌아온 뒤에야 눈길을 물 쪽으로 푼다 — 옆에서 먼 물을 보면 주인공이 화면 밖이다 */ const w = Math.max(0, Math.min(1, (Math.abs(ca) - 2.35) / 0.6)) /* 2026-12-22: 1.9 부터 풀면 옆에서 먼 물을 보는 0.4초 동안 주인공이 화면 끝(0.85)까지 밀렸다 */, w2 = w * w * (3 - 2 * w); tmp2.set(seatW.x + (tmp2.x - seatW.x) * w2, seatW.y + 1 + (tmp2.y - seatW.y - 1) * w2, seatW.z + (tmp2.z - seatW.z) * w2); camLook.lerp(tmp2, ease(dt, 7)); } }
    } else { arc = 0; arcCut = 0; /* 닻을 올리면 도는 길도 끝난다 — 남겨 두면 다음에 닻을 내릴 때 항해 카메라가 주인공 둘레를 돌며 들어온다 */
      /* 닻을 내린 직후(카메라가 제자리에서 1.2 m 넘게 떨어져 있는 동안)엔 눈길을 주인공에게 둔다 — 눈길이 자리보다 빨리 물 쪽으로 가서 주인공이 0.2초쯤 화면 밖(1.17)으로 나갔다. 다 오면 물 쪽으로 푼다 */
      if (mode === "fish" && !dressing && !showing) { const far = Math.max(0, Math.min(1, (camPos.distanceTo(tmp) - 1.2) / 2.5)); if (far > 0) tmp2.set(tmp2.x + (seatW.x - tmp2.x) * far, tmp2.y + (seatW.y + 1 - tmp2.y) * far, tmp2.z + (seatW.z - tmp2.z) * far); }
      camPos.lerp(tmp, ease(dt, rate)); camLook.lerp(tmp2, ease(dt, rate * 1.5)); }
    { const to = mode === "fish" && !dressing && !showing && (round.phase === "landed" || split) ? railTo : 0; /* 대결 화면은 늘 물 쪽에서 본다 — 낚시하는 쪽 난간을 내내 내려 둔다 */ railOff = start.reduced ? to : Math.max(0, Math.min(1, railOff + Math.sign(to - railOff) * dt / RAIL_S)); const k = railOff * railOff * (3 - 2 * railOff); model.rails.forEach((m, i) => { if (!m) return; const mine = i === (side > 0 ? 1 : 0); m.position.y = mine ? -RAIL_DROP * k : 0; m.visible = !mine || railOff < 0.999; }); }
    camera.position.copy(camPos); camera.lookAt(camLook); isles.horizon(camPos.x, camPos.z); if (shake > 0.002 && !start.reduced) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake *= Math.exp(-dt * 6); } fov += (wantFov - fov) * ease(dt, 3); camLift += (liftTo - camLift) * ease(dt, first ? 99 : 4); camShift += (shiftTo - camShift) * ease(dt, first || start.reduced ? 99 : 5); /* 낚시가 아닐 땐 0 으로 천천히 — 닻을 올리는 순간 화면이 한 번에 내려앉지 않게 */ const wide = view.w > view.h && view.h <= 480, lift = wide ? 0 : Math.round(view.h * ((dressing ? 0.235 : 0.31) * show3 + camLift * (1 - show3))), shift = wide ? Math.round(view.w * (0.29 * show3 + 0.17 * camShift * (1 - show3))) : 0, vo = camera.view?.enabled ? camera.view : null; if (nearer || Math.abs(camera.fov - fov) > 0.02 || lift !== (vo?.offsetY ?? 0) || shift !== (vo?.offsetX ?? 0)) { camera.fov = fov; if (lift > 0 || shift > 0) camera.setViewOffset(view.w, view.h, shift, lift, view.w, view.h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
  }
  // 하늘이 비추는 빛 — 하늘을 작은 그림에 담아 모든 물체의 둘레 빛으로 쓴다. 시각 · 날씨가 바뀔 때만 다시 굽는다
  const pmrem = new T.PMREMGenerator(renderer), mirror = low ? null : new Mirror(); let envKey = "", envMap: T.WebGLRenderTarget | null = null;
  /* 오가는 배는 처음 그릴 때 셰이더를 짜느라 한 프레임이 멈췄다 — 지을 때 미리 짠다(화면용 · 물에 비친 판 둘 다) */
  life.warm = (o) => { renderer.compile(o, camera, scene); mirror?.warm(renderer, scene, o); }; life.prime(now);
  for (const o of [bob, line, shade, shoal.mesh]) life.warm(o); surge.root.visible = true; life.warm(surge.root); surge.root.visible = false; farms.warm(life.warm); planks.mesh.visible = true; life.warm(planks.mesh); planks.mesh.visible = false; /* 널빤지도 — 첫 충돌에서 멈추지 않게 */ /* 큰 파도도 — 처음 솟는 순간 셰이더를 짜느라 멈추지 않게 */ /* 닻을 내릴 때 처음 나오는 찌 · 줄 · 물고기 그림자도 — 닻 내리는 프레임이 40ms 걸렸다 */
  function relight() { const k = `${Math.round(hour * 5)}|${wx}`; if (k === envKey) return; envKey = k; const m = pmrem.fromScene(sky.env, 0, 0.1, 10, { size: 64 }); scene.environment = m.texture; envMap?.dispose(); envMap = m; }
  function light() {
    for (const u of [ocean.uniforms, sky.uniforms]) { u.uNight.value = pal.night; u.uCover.value = pal.cover; } ocean.uniforms.uLi.value = pal.li; sky.uniforms.uStar.value = pal.star; clouds.step(pal, frames, level > 0 ? 3 : 1, seaT); relight(); sky.uniforms.uTime.value = seaT; ocean.uniforms.uTime.value = seaT; ocean.uniforms.uAmp.value = wxk; far.step(s.x, s.z); ocean.uniforms.uBoat.value.set(s.x, s.z, Math.min(1, speedOf(s) / 8), 0); { const gone = sinkT > 2.4 || s.air > 0.25 || showing; ocean.uniforms.uHull.value.set(Math.cos(s.heading), Math.sin(s.heading), gone ? 0 : model.len / 2, model.beam / 2); } /* 배가 물에 닿는 띠(거품 · 젖은 그늘 · V자 항적) — 내 배 + 가까운 남의 배 · 여객선 3척까지 */ { const extB = ocean.uniforms.uExtB.value, extH = ocean.uniforms.uExtH.value; const nb = [...others.seen.map((o) => ({ x: o.x, z: o.z, h: o.h, len: o.len, beam: o.beam, spd: Math.min(1, o.v / 8), d: Math.hypot(o.x - s.x, o.z - s.z) })), ...life.nearFerries(s.x, s.z, 3).map((f) => ({ ...f, d: Math.hypot(f.x - s.x, f.z - s.z) }))].sort((a, b) => a.d - b.d); for (let i = 0; i < 3; i++) { const b = nb[i]; if (b && b.d < 260) { extB[i].set(b.x, b.z, b.spd, 0); extH[i].set(Math.cos(b.h), Math.sin(b.h), b.len / 2, b.beam / 2); } else { extB[i].set(0, 0, 0, 0); extH[i].set(0, 0, 0, 0); } } } ocean.follow(camera.position.x, camera.position.z);
    const ab = placeOf("abyss")!, glow = Math.max(0, 1 - Math.hypot(s.x - ab.x, s.z - ab.z) / 420) * (0.35 + 0.65 * pal.night); ocean.uniforms.uGlow.value = glow; waterAt(s.x, s.z, pal.night, ocean.uniforms.uTint.value); wake.uniforms.uGlow.value = glow; wake.uniforms.uTime.value = seaT; const fog = scene.fog as T.Fog; fog.color.copy(pal.low).lerp(pal.mid, 0.35); gulls.tint(fog.color); if (wx === "rain") { fog.near = 120; fog.far = 1150; ocean.uniforms.uFar.value = 1050; } else { fog.near = 260; fog.far = 1650; ocean.uniforms.uFar.value = 1500; }
    sun.color.copy(pal.light); sun.intensity = pal.li; hemi.color.copy(pal.amb); hemi.groundColor.copy(pal.ground); if (show > 0.01) { hemi.color.lerp(WARM, show * 0.75); hemi.groundColor.lerp(WARM, show * 0.8); } 
    // 낮의 그늘 — 하늘빛만 받으면 흰 벽이 파래진다. 햇볕이 땅 · 물에 튀어 오른 따뜻한 빛을 조금 섞는다
    const bounce = Math.min(1, pal.li / 2.5) * (1 - show); hemi.color.lerp(BOUNCE, bounce * 0.7); hemi.groundColor.lerp(BOUNCE, bounce * 0.85);
    hemi.intensity = show * 0.9 + bounce * 0.55; scene.environmentIntensity = pal.ai * (1 + show * 0.3 - bounce * 0.2); const R = dressing ? 2.2 : mode === "fish" ? Math.max(9, boat.len * 0.85) : Math.max(11, boat.len * 0.9), cam = sun.shadow.camera; if (cam.right !== R) { cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 1; cam.far = 135; cam.updateProjectionMatrix(); } if (dressing) { heroSeat.getWorldPosition(sun.target.position); sun.target.position.y += 1; } else { const step = (2 * R) / shSize; shR.crossVectors(shUp, pal.dir); if (shR.lengthSq() < 1e-4) shR.set(1, 0, 0); else shR.normalize(); shU.crossVectors(pal.dir, shR).normalize(); const rx = Math.round((s.x * shR.x + shR.y + s.z * shR.z) / step) * step, ry = Math.round((s.x * shU.x + shU.y + s.z * shU.z) / step) * step, rz = s.x * pal.dir.x + pal.dir.y + s.z * pal.dir.z; sun.target.position.set(shR.x * rx + shU.x * ry + pal.dir.x * rz, shR.y * rx + shU.y * ry + pal.dir.y * rz, shR.z * rx + shU.z * ry + pal.dir.z * rz); } sun.position.copy(sun.target.position).addScaledVector(pal.dir, 65); const lit = pal.li * Math.max(0.1, pal.dir.y) * 0.5; col.copy(pal.light).multiplyScalar(lit); col.r += pal.mid.r * 0.4 + pal.low.r * 0.22; col.g += pal.mid.g * 0.4 + pal.low.g * 0.22; col.b += pal.mid.b * 0.4 + pal.low.b * 0.22; spray.uniforms.uTint.value.copy(col); wake.uniforms.uTint.value.copy(col); { const wt = ocean.uniforms.uWakeTint.value as T.Color; if (wakeDeco) { /* my own foam only: the ribbon and the churn around my hull take the bought pastel (kept pastel on purpose - a saturated tint read as blood in the water) */ wakeCol.set(wakeDeco.tint); if (wakeDeco.tint2 !== undefined) wakeCol.lerp(wakeCol2.set(wakeDeco.tint2), 0.5 + 0.5 * Math.sin(t * 0.9)); wt.setRGB(1, 1, 1).lerp(wakeCol, 0.85); const lum = Math.max(col.r, col.g, col.b); wake.uniforms.uTint.value.copy(wakeCol).multiplyScalar(lum); } else wt.setRGB(1, 1, 1); }
  }
  function hud(): Hud { const z = dest ? zoneOf(dest) : null, v = speedOf(s), sc = place ? schoolAt(place, now) : null, near = (x: number, z2: number) => Math.hypot(x - s.x, z2 - s.z) < boat.radar; return { mode, x: s.x, z: s.z, heading: s.heading, speed: v, top: boat.speed, fuel: s.fuel / boat.tank, combo: s.combo, comboLeft: s.comboLeft, air: s.air, rush, drift: s.drift, place: place?.key ?? null, school: !!sc && Math.hypot(sc.x - s.x, sc.z - s.z) < sc.r + 10, canAnchor: mode === "sail" && !!place && v <= 3.2, dest: dest?.key ?? null, destDist: z ? Math.hypot(z.x - s.x, z.z - s.z) : 0, destAngle: z ? wrap(Math.atan2(z.z - s.z, z.x - s.x) - s.heading) : 0, round, aim, wind, hour, crates: [...crates.values()].filter((c) => near(c.x, c.z)), bottle: floatB ? { x: floatB.x, z: floatB.z } : null, shoals: PLACES.map((p) => schoolAt(p, now)).filter((p): p is NonNullable<typeof p> => !!p && near(p.x, p.z)), gun: gunOn ? { hp: hull.hp, max: hull.max, holes: wounds, load: Math.max(0, Math.min(1, (t - gunAt) / G.reload)), safe: gunSafe(), to: gunPick?.t ?? null, dist: gunPick?.dist ?? 0 } : null, fps, ratio: pacer.ratio(), ready: true }; }
  const peg = new Peg(!low);
  /* 후처리 — 낮은 품질 · 16비트 그림판을 못 쓰는 기기는 예전처럼 화면에 바로 그린다 */
  const post = !low && start.fx ? Post.make(baker) : null, postLook = { sun: pal.dir, color: pal.light, glow: 0 };
  /** 배 앞 물속의 물고기 떼 — 그림만(규칙은 모른다). 찌에 녀석이 오면 비켜 주고, 화면을 나눈 대결에선 쉰다 */
  function shoalStep(dt: number) { clear += ((mode === "fish" ? 1 : 0) - clear) * ease(dt, 1.4); ocean.uniforms.uClear.value = clear; const P = round.phase, o = heroSeat.getWorldPosition(shoalAt), sc = mode === "fish" && place ? schoolAt(place, now) : null; shoalView.on = mode === "fish" && !split && !dressing && !showing && P !== "landed"; shoalView.x = o.x; shoalView.z = o.z; shoalView.yaw = castYaw(); shoalView.crowd = !!sc && Math.hypot(sc.x - s.x, sc.z - s.z) < sc.r; shoalView.alarm = P === "bite" || P === "fight" || (P === "wait" && round.t > round.wait * 0.45) ? bobAt : null; shoalView.day = Math.min(1, pal.li / 2.5); shoal.step(dt, shoalView, yAt, shoalRing, groundAt); }
  /* 물에 비친 배 · 사람은 가벼운 모습으로(2026-12-30) */ const swap = new Swap(), bodies = [rig, life.root, others.root];
  function draw(dt: number) { try { paint(dt); } finally { scene.matrixWorldAutoUpdate = true; } }
  function paint(dt: number) { surge.shape(t, surgeSea); ocean.uniforms.uSurgeA.value = surge.troughTo(ocean.uniforms.uSurge.value); surge.uniforms.uLit.value = Math.min(1, pal.li / 2.5); choreStep(); photos.step(dt, level < 2); place3d(dt); shoalStep(dt); worldLife(dt); spray.update(dt); shoot(dt); light(); split = !!duelSpec && !!others.focus(); antics.update(duelSpec?.play?.() ?? null, t, dt); if (!split && halfAspect) fullAspect(); const mir = !!mirror && level < 1 && !split; ocean.uniforms.uMirOn.value = mir ? 1 : 0; ocean.uniforms.uClose.value = split ? 1 : 0; /* 한 프레임에 장면을 세 번 그린다(비친 그림 · 본 그림 · 이름표) — 자리 계산은 맨 처음 한 번만. 나눈 화면은 두 칸 사이에 자리가 바뀌어 예전 그대로 */ if (!split) { scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; } if (mir) { const off = isles.thin(camera.position.x, camera.position.z, swap); swap.take(bodies); renderer.shadowMap.autoUpdate = false; ocean.uniforms.uMirror.value = mirror.render(renderer, scene, camera, [isles.root, rig, life.root, others.root, bob]); swap.back(); for (const o of off) o.visible = true; } renderer.shadowMap.autoUpdate = true; peg.step(renderer, scene.environment, heroMat, view.w, view.h); renderer.shadowMap.autoUpdate = true; const fx = post; if (!fx) { if (split) halves(dt); else renderer.render(scene, camera); return; }
    /* 후처리 — 톤을 입는 것만 그림판에 그리고, 화면으로 옮긴 뒤 톤을 안 입는 것(이름표 · 물결 고리)을 그 위에 */
    camera.layers.set(0); cam2.layers.set(0); renderer.setRenderTarget(fx.target); if (split) halves(dt); else renderer.render(scene, camera); renderer.setRenderTarget(null); fx.whole();
    postLook.glow = split ? 0 : 0.02 + Math.min(1, pal.li / 2.5) * (1 - 0.6 * pal.cover) * 0.5; fx.finish(camera, postLook, level > 0);
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; camera.layers.set(OVERLAY); cam2.layers.set(OVERLAY); if (split) halves(0, true); else renderer.render(scene, camera); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = true; for (const c of [camera, cam2]) { c.layers.set(0); c.layers.enable(OVERLAY); }
  }
  /** 나눴던 화면을 다시 한 장으로 — 상대가 사라지거나 대결이 끝나면 */
  function fullAspect() { halfAspect = false; camera.aspect = view.w / view.h; camera.updateProjectionMatrix(); }
  /** 대결 화면 — 왼쪽은 나, 오른쪽은 상대(같은 장면을 두 카메라로). 비친 그림은 끈다(두 번 그리는 값) */
  function halves(dt: number, again = false) {
    const f = others.focus(); if (!f) { fullAspect(); renderer.render(scene, camera); return; }
    /* 그림판에 그릴 땐 칸을 그림판 픽셀로 준다(three 는 그림판의 viewport 를 쓴다) */
    const toPad = !!post && renderer.getRenderTarget() === post.target, k = renderer.getPixelRatio(), port = (x: number, w: number) => { if (toPad && post) { post.part(Math.floor(x * k), 0, Math.floor(w * k), Math.floor(view.h * k)); renderer.setRenderTarget(post.target); } else { renderer.setViewport(x, 0, w, view.h); renderer.setScissor(x, 0, w, view.h); } };
    if (again) { const hw2 = Math.floor(view.w / 2); renderer.setScissorTest(true); port(0, hw2); renderer.render(scene, camera); port(hw2, view.w - hw2); renderer.render(scene, cam2); renderer.setScissorTest(false); renderer.setViewport(0, 0, view.w, view.h); return; }
    halfAspect = true;
    const hw = Math.floor(view.w / 2), a1 = hw / view.h, a2 = (view.w - hw) / view.h, fv = view.h > view.w ? 74 : 54;
    /* 반쪽 화면도 줄다리기 올림(camLift)을 쓴다 — 예전엔 여기서 올림을 지워, 주인공 다리가 왼쪽 반을 다 차지한 다이얼 뒤에 숨었다(2026-12-22 4차) */
    const up = view.h > view.w ? Math.round(view.h * camLift) : 0; camera.fov = Math.max(camera.fov, fv); if (up > 0) camera.setViewOffset(hw, view.h, 0, up, hw, view.h); else { if (camera.view?.enabled) camera.clearViewOffset(); camera.aspect = a1; } camera.updateProjectionMatrix();
    /* 상대도 앞모습(FACE) — 내 쪽과 반대쪽 옆에 서서 나눔선을 두고 마주 본다 */
    const out = FACE.out + foeBig * 1.1; /* 긴 물고기를 들면 내 쪽처럼 물러선다 */ tmp.set(f.x + f.dx * out + f.dz * FACE.side, f.y + FACE.up, f.z + f.dz * out - f.dx * FACE.side); tmp2.set(f.x, f.y + FACE.at, f.z); tmp.y = Math.max(tmp.y, yAt(tmp.x, tmp.z) + 0.7);
    if (cam2First) { cam2Pos.copy(tmp); cam2Look.copy(tmp2); cam2First = false; } else { const sx = f.x - cam2Boat.x, sz = f.z - cam2Boat.y; cam2Pos.x += sx; cam2Pos.z += sz; cam2Look.x += sx; cam2Look.z += sz; /* 상대가 옮겨 간 만큼은 바로 같이 옮긴다 — 12배로 뒤쫓기만 하면 배가 움직이는 동안 늘 한 뼘 늦어, 좁은 세로 반쪽에서 오른쪽 끝에 걸렸다(2026-12-29) */ cam2Pos.lerp(tmp, ease(dt, 12)); cam2Look.lerp(tmp2, ease(dt, 14)); } // 상대 사람을 바로 따라간다 — 늦게 따라가면 상대 배가 움직이는 동안 사람이 오른쪽 화면 왼쪽 끝으로 밀려 안 보였다(2026-12-19)
    cam2Boat.set(f.x, f.z); cam2.position.copy(cam2Pos); cam2.lookAt(cam2Look); cam2.aspect = a2; cam2.fov = camera.fov; cam2.updateProjectionMatrix();
    renderer.setScissorTest(true);
    antics.place("mine", camera, hero.palm(palmAt), hero.faceAt(faceP), Object.assign(hullOf, { x: s.x, z: s.z, h: s.heading, len: model.len, beam: model.beam }), hero.elbow(elbowAt)); port(0, hw); renderer.render(scene, camera);
    antics.place("foe", cam2, others.palm(palmAt), others.faceAt(faceP), others.seen.find((q) => q.t === duelSpec?.tag) ?? null, others.elbow(elbowAt)); renderer.shadowMap.autoUpdate = false; port(hw, view.w - hw);
    /* 등불 빛은 하나뿐이라 늘 내 배에 붙어 있었다 — 밤 대결에서 내 쪽만 노랗고 상대는 캄캄했다. 상대 쪽을 그리는 동안만 상대 배로 옮긴다(빛을 늘리지 않는다 · 2026-12-30) */
    myLamp.copy(lamp.position); const far = pal.night > 0.02 ? others.lampAt(foeLamp) : null; if (far) { lamp.position.copy(far); lampHalo.position.copy(far); }
    renderer.render(scene, cam2); if (far) { lamp.position.copy(myLamp); lampHalo.position.copy(myLamp); }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, view.w, view.h);
  }
  function frame(at: number) {
    if (gone) return; raf = requestAnimationFrame(frame); const raw = at - last;
    // 해상도를 내려 보기 전에 화면 박자를 잰다 — 그리지 않는 빈 rAF 여섯 간격(화면이 0.1 ~ 0.2초 멈춘다). 저전력 30Hz 를 느린 기기로 잘못 보지 않게(framepace asking)
    if (pacer.asking() && !contextLost && !document.hidden && !paused) { beat.push(raw); last = at; if (beat.length > 6) { const hz = screenCadence(beat.slice(1)); if (hz === null && beat.length < 14) return; beat.length = 0; pace.hz = hz; pace.asked++; pacer.answer(hz); } return; }
    beat.length = 0; pacer.observe(raw); if (raw < MIN_FRAME_MS || contextLost) return; last = at; if (document.hidden || paused) return; if (dirty) { dirty = false; resize(); } const dt = Math.min(0.05, raw / 1000); let left = Math.min(0.1, raw / 1000); { const span = raw / 1000; if (span > 0.1) { reelSpin *= 0.1 / span; reelBack *= 0.1 / span; } reelSpan = left; } while (left > 1e-4) { const d = Math.min(1 / 60, left); step(d); left -= d; }
    draw(dt); frames++; if (at - fpsAt > 1000) { fps = Math.round(frames * 1000 / (at - fpsAt)); frames = 0; fpsAt = at; } const r = pacer.feed(raw, 0); /* 박자는 위의 observe 가 이미 쟀다 — 두 번 세지 않는다 */ const want = forced < 0 ? pacer.level() : forced; if (want !== level) setLevel(want); else if (r !== null) dirty = true; if (at - hudAt > 66) { hudAt = at; on.hud(hud()); const pr = pacer.ratio(), pl = pacer.level(); if (pr < pace.low[0] || (pr === pace.low[0] && pl > pace.low[1])) pace.low = [pr, pl, Math.round(t)]; const m = pacer.settled(); if (m && `${m.ratio}/${m.level}` !== pace.saved) { pace.saved = `${m.ratio}/${m.level}`; try { localStorage.setItem(paceKey, JSON.stringify(m)); } catch { /* 저장소를 못 쓰는 브라우저 — 다음에도 처음부터 찾는다 */ } } }
  }
  let sized = ""; function resize() { const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight); cordView.value = h; const pr = pacer.ratio() * (level > 2 ? 0.75 : 1), key = `${w}x${h}@${pr}`; if (key === sized) return; sized = key; view = { w, h }; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); spray.uniforms.uPx.value = h * renderer.getPixelRatio() * 0.9; renderer.getDrawingBufferSize(ocean.uniforms.uRes.value); mirror?.size(ocean.uniforms.uRes.value); post?.size(ocean.uniforms.uRes.value.x, ocean.uniforms.uRes.value.y); }
  const ro = new ResizeObserver(() => { dirty = true; }); ro.observe(host); resize(); const onLost = (ev: Event) => { ev.preventDefault(); contextLost = true; on.lost(); }, onBack = () => { contextLost = false; on.restored(); }; renderer.domElement.addEventListener("webglcontextlost", onLost); renderer.domElement.addEventListener("webglcontextrestored", onBack);
  wxk = swellK(wx);
  raf = requestAnimationFrame((at) => { last = at; fpsAt = at; frame(at + 16.7); });
  return {
    /* 자동 항해 · 따라가기 중엔 키를 놓는 것(0, 0 — 채팅 · 지도 같은 창을 열 때 화면이 보낸다)으로는 끄지 않는다. 채팅을 켰다고 배가 서면 안 된다. 실제로 키 · 가속을 잡으면 꺼진다 */
    helm: (h: Partial<Helm>) => { if (seated()) return; if (auto) { if (h.steer || h.gas) autoStop("off"); else { autoBoost = !!h.boost; return; } } helm = { ...helm, ...h }; },
    /** 자동 항해 켜기 · 끄기 — 가는 곳(course)이 있어야 켜진다 */
    /** 사람 따라가기 — at 은 그 사람의 지금 자리를 주는 함수(null 을 주면 끈다). 항해 중일 때만 켜진다. 목적지 물길은 거둔다 */
    follow: (at: (() => { x: number; z: number } | null) | null) => { if (!at) { if (chase) autoStop("off"); return false; } const p = at(); if (!p || seated() || mode !== "sail" || sinkT >= 0) return false; if (chase) chase = null; course(null); auto = true; autoEnd = null; autoBoost = false; chase = { at, way: [], i: 0, planned: p, t: 0, chk: { t: 0, x: s.x, z: s.z, tries: 0 } }; chasePlan(p); return true; },
    following: () => !!chase,
    autoSail: (on: boolean) => { if (seated()) return false; if (!on) { autoStop("off"); return false; } if (!dest || mode !== "sail" || sinkT >= 0) return false; chase = null; auto = true; autoEnd = null; autoBoost = false; autoChk = startWatch(Infinity); autoPlan(zoneOf(dest)); return true; },
    autoOn: () => auto,
    /** 같은 바다 사람의 큰 파도 — 가까우면 같은 파도를 같이 맞는다(내 파도 차례는 미룬다) */
    joinSurge: (x: number, z: number, from: number, age: number) => { if (mode !== "sail" || tow || surge.active || sinkT >= 0 || dressing || Math.hypot(x - s.x, z - s.z) > 240) return false; surge.spawn(x, z, from); if (age > 0) surge.step(Math.min(age, 3), s.x + 9999, s.z + 9999, s.x + 9999, s.z + 9999, () => {}); surgeIn = Math.max(surgeIn, surgeWait(false, Math.random())); return true; }, look: (dx: number, dy: number) => { if (dressing) { turn += dx * 0.011; turned = 0; return; } if (mode === "fish" && (round.phase === "idle" || round.phase === "power")) { aim = Math.max(-1.15, Math.min(1.15, aim + dx * 0.0045)); return; } orbit.yaw += dx * 0.006; orbit.pitch = Math.max(-0.65, Math.min(1.6, orbit.pitch + dy * 0.005)); orbit.idle = 0; },
    /** 배 고르는 창 — 배를 화면 위쪽에 놓고 둘러 본다 */
    showcase: (v: boolean) => { if (v && !showing) look0 = 0; showing = v; first = first || v; },
    /** 옷장 — 배 위에 선 사람을 가까이서 본다. 끌면 돈다 */
    dress: (f: Focus | null) => { if (f && !dressing) { first = true; turn = 0; turned = 9; } if (!f && dressing) first = true; if (!!f !== !!dressing) slowAt = -9; dressing = f; },
    /** 옷장 칸에 걸 작은 그림 한 장 */
    snap: (o: Outfit, s: Shelf) => peg.ask(o, s), unsnap: () => peg.clear(),
    course, rings: () => rings.filter((_, i) => !passed.has(i)), setBoat: (key: string) => { if (mine) mine = { ...mine, boat: key, hull: hullSwap(mine.hull, boatHp(boatOf(key).key)) }; else { setBoat(key); if (ride) ride = { ...ride, boat: boat.key }; } }, /** 한 배에 탄다 · 키를 넘긴다 · 내린다(null) — 규칙은 lib/seacrew */ ride: setRide, riding: () => ride, /** 끌려가는 대물 — 길(null 이면 끝) · 내가 키를 잡았나 */ tow: setTow, towPlan, towNews, towing: () => !!tow, /** 개발용 — 다음 바위와 지금 자리 */ towLook: () => tow && ({ arc: towArc(tow.h, seaNow()), u: lane.u, i: lane.i, d: tow.h.d }), anchor: (force = false) => !seated() && anchor(force), weigh, setLook: (o: Outfit) => { const was = hero; hero = new Hero(o, heroMat); heroSeat.add(hero.root); heroSeat.remove(was.root); was.dispose(); },
    /** 새로 지을 때 이어 갈 것 */
    snapshot: (): VoyageSnap => ({ sail: s, mode, side, aim, round, dest: dest?.key ?? null, ...(auto ? { auto: true } : {}), ...(sinkT >= 0 ? { sink: { t: sinkT, roll: sinkRoll > 0 ? 1 : -1 } } : {}) }),
    /** 함께 끌어올리는 상대 — 차림만 주면 미리 지어 두고, 몸짓을 주면 배에 올라탄다 */
    crew: (look: Outfit | null, act: CrewAct | null) => crew.set(look, act),
    /** 확인용 */
    mate: () => crew,
    /** 나와 있는 주인들 · 떠 있는 유리병(없으면 null) */
    setBosses: (list: readonly BossOut[]) => chief.set(list), setBottle,
    /** 확인용 */
    chief: () => chief,
    /** 오늘 하트를 주는 상자를 다 건졌다 — 남은 상자를 치운다 */
    clearCrates: () => crates.clear(),
    /** 화면을 다 덮는 창(가게 · 레이드 · 못)이 열린 동안 그리기를 쉰다 */
    pause: (v: boolean) => { if (paused && !v) { reelSpin = 0; reelBack = 0; } paused = v; }, // 멈춘 동안 돌린 릴은 버린다 — 풀리자마자 한 번에 감겨 줄이 튀었다(2026-12-21)
    /** 찌 · 낚싯줄 빛깔 — 낚시 가게의 꾸미기 */
    tackle: (bobber: string, cord: string) => { bobTop.color.set(bobber); bobTop.emissive.set(bobber); cordCol.set(cord); line.material.color.set(cord); },
    hold: (h: boolean) => { hold = h; }, holding: () => hold,
    /** 줄다리기 화면에서 주인공을 세울 칸 — 아래(다이얼 꼬리표 윗선) · 위(낚시터 이름 칸 아랫선) · 그 칸의 오른쪽 끝 · (대결) 다이얼의 왼쪽 · 오른쪽 끝, 브라우저 창 기준 px. 0 이면 모른다(예전 고정 올림) */
    keep: (floor: number, ceil: number, x0 = 0, x1 = 0) => { const r = renderer.domElement.getBoundingClientRect(), k = r.height > 0 ? view.h / r.height : 1, px = (v: number, from: number) => (v > 0 ? Math.max(1, (v - from) * k) : 0); hudFloor = px(floor, r.top); hudCeil = px(ceil, r.top); hudX0 = x1 > 0 ? (x0 - r.left) * k : 0; hudX1 = px(x1, r.left); }, /** 릴 다이얼 — 감은(spin) · 푼(back) 각도(라디안)를 더한다 */ reel: (spin: number, back: number) => { reelSpin += spin; reelBack += back; }, lean: (v: number) => { lean = Math.max(-1, Math.min(1, v)); }, round: () => round, setRound, aim: () => aim,
    /** 던질 때 뽑은 물고기를 알려 준다 — 3D 모델을 미리 받는다 */
    target: (c: (Catchable & { raw: NonNullable<typeof pending> }) | null, lineStat = 0) => { pending = c?.raw ?? null; line0 = lineStat; setFish(c); },
    /** 확인용 — 지금 큰 파도를 부른다(rel: 뱃머리에서 파도가 오는 쪽까지, 오른쪽 +) */
    surgeNow: (rel = 1.3) => surgeAt(s.heading + rel),
    /** 확인용 — 이 순간의 바다 서명(정해진 자리의 물 높이 · 날씨 몫 · 구름 칸 · 보이는 고래). 두 화면이 같은 시각에 같은 값을 내야 한다 */
    sync: () => ({ at: now, lag: Math.round((seaClock(now) - seaT) * 1000), seaT: Math.round(seaT * 1000) / 1000, wave: [[0, 600], [-900, 300], [s.x, s.z]].map(([x, z]) => Math.round(waveAt(x, z, seaT, wxk * swellBase(x, z)).y * 1000) / 1000), wxk: Math.round(wxk * 1000) / 1000, cloud: Math.floor(seaT / 10), whales: life.whales.filter((w) => w.root.visible).map((w) => [Math.round(w.root.position.x), Math.round(w.root.position.z)]) }),
    sail: () => s, hud, teleport: (key: string) => { s = startSail(startPose(key), boat); place = placeOf(key) ?? null; wake.clear(); first = true; slowAt = -9; sinkT = -1; sunkBy = null; surge.fade(); },
    /** 확인용 — 화면이 숨어 있어도 시간을 넘기고 한 장 그린다 */
    tick: (sec: number) => { reelSpan = (Math.ceil(sec * 60 - 1e-9) + 1) / 60; for (let i = 0; i < sec * 60; i++) { step(1 / 60); if (i % 2) { place3d(1 / 30); worldLife(1 / 30); spray.update(1 / 30); shoot(1 / 30); } } slowAt = -9; step(1 / 60); draw(1 / 60); on.hud(hud()); },
    /** 확인용 — 무엇이 비싼지 잴 때 */
    parts: () => ({ scene, camera, renderer, sky: sky.mesh, ocean: ocean.mesh, isles: isles.root, rig, sun }),
    /** 같은 바다의 다른 사람들 — 프레임마다 부른다 */
    setOthers: (f: () => readonly OtherSrc[], tag?: string) => { otherSrc = f; if (tag) life.tag = tag; },
    /** 낚시 대결 — 상대 이름표와 그 사람의 몸짓. null 이면 한 화면으로 돌아간다 */
    setDuel: (d: DuelSpec | null) => { duelSpec = d; cam2First = true; if (!d) { split = false; fullAspect(); } },
    /** 같은 바다 사람의 말풍선 — 보이는 배가 아니면 false */
    bubble: (tag: string, text: string, ms: number, big = false) => others.bubble(tag, text, ms, big),
    /** 그 사람 머리 위 말풍선이 지금 화면에 보이나 - 보이면 같은 글을 알림으로 또 띄우지 않는다(README 10.135) */
    inView: (tag: string) => { const p = others.root.visible ? others.spot(tag, cheerAt) : null; if (!p) return false; p.y += 4; p.project(camera); return p.z < 1 && Math.abs(p.x) < 0.72 && Math.abs(p.y) < 0.9; },
    /** 내 사람이 몸짓을 한다(dry 면 할 수 있는지만 본다) — 낚싯줄을 당기는 중(던지기 · 입질 · 싸움 · 끌어올림) · 가라앉는 중이면 false */
    /** a — 물고기 들기의 그림 열쇠 */ emote: (k: EmoteKey, dry = false, a?: string) => { const P = round.phase; if ((mode === "fish" && P !== "idle" && P !== "wait" && P !== "lost") || sinkT >= 0) return false; if (!dry) myEmote = { k, at: t, a }; return true; },
    /** 남의 사람이 몸짓을 한다 — 사람을 그리지 않는 거리 · 기기면 false */
    emoteOf: (tag: string, k: EmoteKey, a?: string) => others.emote(tag, k, a),
    /** 그 사람 배 위에 작은 축포(자랑을 받았을 때) — 움직임 줄이기면 안 띄운다(말풍선만) */
    cheer: (tag: string) => { const p = others.spot(tag, cheerAt); if (!p || start.reduced) return false; for (const [i, c] of [0xffd86b, 0xff7aa8, 0x7ad8ff, 0xa8ff8a].entries()) spray.sparkle(p.x, p.y + 3.2 + i * 0.3, p.z, 14, c, 2.2); return true; },
    /** cannon - fire mine / draw someone else's / the sea switch */
    fire, shot, setCannon: (v: boolean) => { gunOn = v; if (!v) { gunPick = null; aimRing.visible = false; } }, setGunGuard: (v: boolean) => { gunGuard = v; }, hull: () => hull, /** 확인용 — 체력(백분율)과 구멍 자리를 정한다 */ wreck: (pct: number, w = "") => { hull = hullFrom(hull, pct); wounds = w; }, holes: () => wounds,
    /** 배끼리 부딪치기 — 남이 보낸 충돌 · 바다 스위치(끄면 예전처럼 남의 배를 지나간다. 여객선은 그대로 막는다) */
    ram: ramNews, setRam: (v: boolean) => { ramOn = v; bumper.rest(); },
    /** 부딪혀 부서지기(sea.json ramhurt) — 끄면 부딪혀도 체력이 안 깎인다 */ setRamHurt: (v: boolean) => { ramHurt = v; },
    /* my gun kind (lib/seaguns); tryGun shows another kind on the boat while the picker is open (null = back to mine) */
    setGun: (k: string) => { const n = gunSpec(k); if (n.key !== G.key) gunAt = Math.max(gunAt, t); /* a swapped gun starts a fresh reload: no firing a heavy gun and switching to a fast one */ G = n; }, tryGun: (k: string | null) => { tryG = k ? gunSpec(k) : null; }, gunKind: () => G.key,
    /** things to do at sea: the drawer itself, scene seconds (stops while hidden), my flag and wake colour, my best-run ghost */
    play: () => play, clock: () => t, setDeco: (f: string | null, w: string | null) => { if (f !== flagId) setFlag(f); const d = decoOf(w); wakeDeco = d && d.slot === "wake" ? d : null; }, ghostRun: (on: boolean) => { ghostT0 = on ? t : -1; if (!on) play.ghostAt(-1, yAt); },
    /** 확인용 */
    others: () => others,
    /** 확인용 */
    life: () => life,
    /** 확인용 — 느린 기기의 덜어 낸 단계를 눈으로 본다(-1 은 저절로) */
    detail: (n: number) => { forced = n; },
    info: () => ({ pace: { ...pace, now: [pacer.ratio(), pacer.level()], vsync: Math.round(pacer.vsync() * 10) / 10, fps, sec: Math.round(t) }, level, ratio: pacer.ratio(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, texs: renderer.info.memory.textures }),
    dispose: () => { gone = true; cancelAnimationFrame(raf); ro.disconnect(); renderer.domElement.removeEventListener("webglcontextlost", onLost); renderer.domElement.removeEventListener("webglcontextrestored", onBack); clearFish(); target = null; setFoe(null); far.dispose(); surge.dispose(); shoal.dispose(); chief.dispose(); antics.dispose(); lib.dispose(); hero.dispose(); crew.dispose(); others.dispose(); shots.dispose(); beams.dispose(); beacon.dispose(); flag?.dispose(); play.dispose(); heroMat.dispose(); peg.dispose(); spray.dispose(); wake.dispose(); gulls.dispose(); farms.dispose(); life.dispose(); rain.dispose(); props.dispose(); ocean.dispose(); scene.environment = null; envMap?.dispose(); pmrem.dispose(); mirror?.dispose(); post?.dispose(); clouds.dispose(); waves.dispose(); foam.dispose(); lightNet.dispose(); matter.dispose(); leaves.dispose(); photos.dispose(); baker.dispose(); disposeTree(scene); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); },
  };
}

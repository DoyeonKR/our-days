"use client";

/* 바다 여행(2026-12-16) — 배를 몰고 낚시터로 가서, 멈추고, 3인칭으로 낚는다.
 * 여기는 조작 · 글자 · 저장만. 바다 · 배 · 사람은 lib/voyage3d/scene, 항해 규칙은 lib/voyage, 낚시 규칙은 lib/fishing 그대로다(확률 · 값 · 담기를 새로 만들지 않는다).
 * 저장은 던질 때(미끼) · 건진 뒤 · 닻을 내릴 때 · 상자를 건졌을 때 · 닫을 때뿐이다. */
import "@/styles/voyage.css";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { FishArt } from "@/components/AquaArt";
import { ActionButton, CloseButton } from "@/components/AppButtons";
import { GameCoach, coachSeen } from "@/components/GameHead";
import { BaitIcon, CrownIcon, JunkIcon } from "@/components/FishingIcons";
import { SpecialPic } from "@/components/FishSpecial";
import { readFishNick } from "@/components/FishRank";
import { Coin } from "@/components/island/UiIcon";
import SeaMap, { drawMini, type MapPlay } from "@/components/voyage/SeaMap";
import Wardrobe, { BodyPick } from "@/components/voyage/Wardrobe";
import { useIslandAct } from "@/components/voyage/useIslandAct";
import { useCoop } from "@/components/voyage/useCoop";
import SeaDuel from "@/components/voyage/SeaDuel";
import SeaCrewCard, { CrewSeat, CrewSheet, TowStrip, crewLine } from "@/components/voyage/SeaCrewUi";
import SeaPlayHud from "@/components/voyage/SeaPlayHud";
import { useSeaSwitch } from "@/components/voyage/useSeaSwitch";
import { WRECKS_A_DAY, badgesReady, noteSeaTrip, seaLogOf, trialCourseOf, trialGates, wrecksOf, wrecksTaken } from "@/lib/sealog";
import { DUEL_RANGE, duelNearby, type DuelNearby, type DuelPhase } from "@/lib/seaduel";
import { duelRecord, useSeaDuel } from "@/lib/useSeaDuel";
import { useSeaCrew } from "@/lib/useSeaCrew";
import { useSeaTow } from "@/lib/useSeaTow";
import { giant, type Haul, type TowNote } from "@/lib/seatow";
import { CREW_RANGE, crewNearby, type CrewNote, type Ride } from "@/lib/seacrew";
import { useBossReel, type BossGear } from "@/components/voyage/useBossReel";
import { useRaid } from "@/components/voyage/useRaid";
import ReelDial from "@/components/voyage/ReelDial";
import FishCoopHelp from "@/components/FishCoopHelp";
import { CraftBaitIcon } from "@/components/FishCraft";
import { GRADES, NET_MAX, aquaOf, familyOf, fishName, releaseReward } from "@/lib/aquarium";
import { submitFishCatch } from "@/lib/couple";
import { BAITS, SPOTS, STREAK_MAX, baitIndex, bossCatch, bossWinTier, baitStock, buyBait, captureChance, castBlock, catchArt, catchName, currentBait, eventDone, fishingOf, formsSeen, haulJunk, junkOf, pinCapture, castBoost, castRating, reelOf, startSpin, startTrace, traceMove, traceRelease, traceTick, type CastSpin, type CastTrace, rollCatch, sellCatch, sellPrice, spendBait, storeBlock, tryNet, tryStore, tryStoreSwap, TANK_FULL, type FishCatch, type FishResult, catchValue, xpNeed } from "@/lib/fishing";
import { BOSS_TRIES, WX_NAME, bossArt, bossOf, fishTimeOf, fmtCm, gameClockText, gameHourOf, gameWxAt, lightNight, type FishWx } from "@/lib/fishingworld";
import { CRAFT_BAITS, castBlockCraft, craftAsBait, craftEffects, craftInUse, craftLeft, spendCraft } from "@/lib/fishcraft";
import { claimableGoals } from "@/lib/fishinggoals";
import { gearStats, wornLooks } from "@/lib/fishlooks";
import { withMasteryLuck } from "@/lib/fishmastery";
import { fishLogKey, noteFishLog } from "@/lib/fishlog";
import { moonMomentOf, tideEffect } from "@/lib/fishtide";
import { noteTrophy } from "@/lib/fishtrophy";
import { bossLookOf } from "@/lib/aqua3d/bosslook";
import { bossCallHours } from "@/lib/bosscall";
import { confirmDialog } from "@/lib/confirm";
import { coopChance } from "@/lib/fishcoop";
import { isEventFamily } from "@/lib/eventfish";
import { landSpecial, rollSpecial, type SpecialCard, type SpecialCtx } from "@/lib/fishplus";
import { imugiPending, imugiVisible } from "@/lib/imugi";
import { haptic } from "@/lib/haptic";
import { gameNow } from "@/lib/islandsync";
import type { IslandState } from "@/lib/island";
import { josa } from "@/lib/josa";
import { kstDate } from "@/lib/kst";
import { seasonAdd } from "@/lib/season";
import { logDebug } from "@/lib/debug";
import { useBackClose } from "@/lib/useBackClose";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { asset } from "@/lib/base";
import { BOATS, NOEL_BOATS, CRATES_A_DAY, HOME_KEY, boatBars, boatBlock, boatOf, buyBoat, crateCoins, cratesOf, cratesTaken, pickBoat, dressUp, isNewcomer, mateLook, outfitOf, placeAt, placeOf, voyageFor, voyageOf } from "@/lib/voyage";
import { IMUGI_GATE, bossLength, bossesOut, bottleSpot, floatingBottle, metBoss, openFloating } from "@/lib/voyagemeet";
import { catchNews, openedSpots } from "@/lib/voyagenews";
import { createVoyage, type Hud, type VoyageHandle, type VoyageSnap } from "@/lib/voyage3d/scene";
import { BARE, type Body, type Outfit } from "@/lib/voyagewear";
import { seaAlone, seaChip, seaNick, seaNow } from "@/lib/searoom";
import { GLORY_TEXT_FROM, schoolLine, schoolNote, schoolSlot, schoolsNow, type SchoolNews } from "@/lib/seanews";
import { BUBBLE_MS, CHAT_MAX, CHEER, CHEER_MS, CLAP, EMOTES, PHRASES, KICK_BRAG, bragOf, emoteArtOf, emoteFish, raidersAt, recordBragOf, type BragSend, type EmoteFish } from "@/lib/seaphrases";
import { seaRiders, seaTag, seaWanted, setSeaWanted, useSea, type SeaHeard, type SeaPeer } from "@/lib/useSea";
import { bearingText } from "@/lib/voyagelook";
import { BOAT_HP, GUN_BACK_LINE, GUN_NO, boatHp, gunHitLine, gunKillLine, gunSunkLine, hpPct } from "@/lib/seacannon";
import { ramLine } from "@/lib/seabump";
import { FIX_LINE, packWreck, readWreck, wreckHint, wreckLine } from "@/lib/seawreck";
import { BASE_GUN, GUNS, GUN_DMG_MAX, buyGun, gunBars, gunBlock, gunFor, gunOf, gunRackOf, pickGun } from "@/lib/seaguns";
import { UPDATE_CHECK, UPDATE_READY, markUpdateReload } from "@/lib/reloadview";
import { reelBand, AGAIN_GUARD_MS, LOST_LINE, VOY_KEY_FLICK, seaDepthM, charge, idleRound, isPerfectKick, release, sceneTapStrikes, strike, tense, type RoundPhase } from "@/lib/voyageround";

/* 덮는 창은 열 때 받는다 — 낚시만 하고 닫는 사람에게 싣지 않는다 */
const SeaLog = dynamic(() => import("@/components/voyage/SeaLog"), { ssr: false });
const Tackle = dynamic(() => import("@/components/voyage/Tackle"), { ssr: false });
const ImugiPond = dynamic(() => import("@/components/ImugiPond"), { ssr: false });
const BossSheet = dynamic(() => import("@/components/FishingPanels").then((m) => m.BossSheet), { ssr: false });
const FishListSheet = dynamic(() => import("@/components/FishingPanels").then((m) => m.FishListSheet), { ssr: false });

const LOG_SEEN_KEY = "ourdays:voy-log-seen:v1";
type Sheet = "map" | "boats" | "bait" | "wear" | "sea" | "say" | "log" | null;
type Seen = { mode: Hud["mode"]; place: string | null; school: boolean; canAnchor: boolean; dest: string | null; phase: RoundPhase; warn: string; combo: number; slow: boolean; /** 돌려 던지기의 힘이 가득 찼다 — 지금 튕기며 놓기 */ full?: boolean; /** 힘겨루기 장력이 높다 — 천천히 · 잠깐 쉬기(tense) */ hot?: boolean; /** 대포 — 내 배 체력(-1 이면 대포가 꺼져 있다) · 그 배의 가득 찬 체력 · 지금은 안 맞는다 · 겨눈 배가 있다 */ gunHp: number; gunMax: number; gunSafe: boolean; gunAim: boolean };
/** 부서진 채로 둔 배 — 사람마다(한 폰을 둘이 쓸 수 있다) */
const WRECK_KEY = "ourdays:sea:wreck:", savedWreck = (who: string) => { try { return readWreck(localStorage.getItem(WRECK_KEY + who)); } catch { return null; } };
const FIRST: Seen = { mode: "sail", place: HOME_KEY, school: false, canAnchor: false, dest: null, phase: "idle", warn: "", combo: 0, slow: true, gunHp: -1, gunMax: 100, gunSafe: false, gunAim: false };
const LEVELS: ReadonlyMap<string, number> = new Map(SPOTS.map((s) => [s.key, s.minLevel]));
const pct = (v: number) => (v > 0 && v < 0.01 ? `${+(v * 100).toFixed(1)}%` : `${Math.round(v * 100)}%`);
/** 큰 파도가 오는 쪽 — 뱃머리 기준 */
const SURGE_SIDE = { left: "왼쪽에서", right: "오른쪽에서", ahead: "앞에서", behind: "뒤에서" } as const;
const COACH = ["왼쪽 동그라미를 밀면 배가 나가요. 옆으로 기울이면 그쪽으로 돌아요", "고리와 물살을 타면 빨라져요. 크게 틀었다가 바로 펴면 튀어 나가요", "낚시터에 닿으면 속도를 줄이고 닻을 내려요. 거기서 낚시해요", "섬 앞바다에서 큰 물고기가 뛰면 그곳의 주인이에요. 닻을 내리고 '주인'을 눌러 겨뤄요", "하트로 가게에서 낚싯대와 뜰채를 바꾸고, 레벨이 오르면 능력치를 올려요. 그래야 먼 바다 물고기를 낚아요"] as const;

/** 처음 닻을 내렸을 때 한 번(2026-12-21) — 안내가 항해에만 있어 던지기 · 챔질 · 장력을 처음 보는 사람이 장력에서 줄을 끊었다 */
const FISH_COACH = ["던지기 단추를 누른 채 빙글빙글 돌리다가, 힘이 가득 차면 위로 휙 튕기며 놓아요", "찌가 쑥 잠기면 바로 눌러요. 바다를 톡 눌러도 돼요(끌면 둘러보기예요)", "걸리면 릴을 돌려 감아요. 아래 장력 막대가 노랗거나 빨개지면 천천히 돌리거나 잠깐 멈추고, 릴 위에 '멈추거나 반대로 풀기'가 뜨면 손을 떼요(물고기가 파고드는 중이에요)"] as const;
const COACH_DUO = [...COACH, "둘이 함께 바다에 나와 있으면, 물고기가 가까이 왔을 때 상대에게 도움을 청해요. 상대가 뜰채로 받치면 담길 확률이 15%p 올라가요"] as const;

/** 그래픽 연결이 끊기면(아이폰은 앱을 내렸다 올릴 때 자주) 저절로 새로 짓는 횟수 — 10분에 이만큼까지, 넘으면 단추로 */
const REBUILD_MAX = 4, REBUILD_WINDOW_MS = 600_000, REBUILD_WAIT_MS = 1500;

/** 처음 가는 곳 — 레벨 1 부터 낚을 수 있고 항구에서 가장 가깝다 */
const FIRST_STOP = "brook";
/** 그래픽 품질 — 코어 수만 보면 코어 8개인 보급형 폰도 '높음'이었다(2026-12-18 리뷰). 메모리 4GB 이하 · 이번 실행에서 그래픽 연결이 한 번이라도 끊겼으면 낮춘다 */
function voyageQuality(lost: number): "high" | "low" {
  const nav = navigator as Navigator & { deviceMemory?: number }, cores = nav.hardwareConcurrency, mem = nav.deviceMemory;
  return lost > 0 || (cores && cores <= 4) || (mem && mem <= 4) ? "low" : "high";
}
export default function VoyageGame({ coupleId, myUserId = null, myName = "", onClose, onOpenIsland, onOldFishing }: { coupleId: string | null; myUserId?: string | null; myName?: string; onClose: () => void; onOpenIsland: () => void; /** 3D 를 못 여는 기기 — 그림 낚시로 */ onOldFishing: () => void }) {
  const [toast, setToast] = useState<{ id: number; text: string; big?: boolean } | null>(null);
  /** 큰 파도에 가라앉는 중(화면이 물빛으로 어두워진다) · 출발점에서 다시 밝아지는 중 */
  const [sink, setSink] = useState<"down" | "up" | null>(null), [auto, setAuto] = useState(false);
  /* 따라가는 사람의 이름표(2026-12-22) — 배를 모는 일은 장면(g.follow)이 하고, 여기는 화면에 무엇을 띄울지만 안다. 장면이 스스로 멈추면 auto 소식으로 지운다 */
  const [follow, setFollow] = useState<string | null>(null), followRef = useRef<string | null>(null);
  const dropFollow = useCallback(() => { followRef.current = null; setFollow(null); }, []);
  /* 새 버전이 나왔는데 바다를 켜 둔 채라 못 받았다(2026-12-22) — 버전이 다르면 서로 못 만나므로 안내한다. 바다를 여는 순간엔 UpdateChip 이 바로 바꾼다 */
  const [stale, setStale] = useState(false);
  useEffect(() => { const on = () => setStale(true); window.addEventListener(UPDATE_READY, on); window.dispatchEvent(new Event(UPDATE_CHECK)); return () => window.removeEventListener(UPDATE_READY, on); }, []);
  const toastId = useRef(0);
  const say = useCallback((text: string, big = false) => setToast({ id: ++toastId.current, text, big }), []);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast((t) => (t?.id === toast.id ? null : t)), toast.big ? 2600 : 2200); return () => window.clearTimeout(id); }, [toast]);
  const { row, loaded, failed: loadFailed, retry: reload, act, fresh } = useIslandAct(coupleId, say);
  const st = row?.state ?? null, who = myUserId ?? "me", whoRef = useRef(who), wreckSaved = useRef(""), by = useMemo(() => ({ who, couple: !!coupleId }), [who, coupleId]);

  /* 위 칩이 두 줄로 꺾이면(시계 글자 · '만나기' 칩 폭에 따라) 그 아래 자리 이름 · 지도 · 옆 단추가 칩에 덮였다(2026-12-18 낚시 화면) — 칩 높이만큼 아래 것을 내린다 */
  const chipsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = chipsRef.current, sh = shell.current; if (!el || !sh || typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(() => { sh.style.setProperty("--voy-drop", `${Math.max(0, Math.round(el.getBoundingClientRect().height) - 34)}px`); }); ro.observe(el); return () => ro.disconnect(); }, []);
  const shell = useRef<HTMLDivElement>(null), coopRef = useRef<{ ask: (dist: number) => void; lost: () => void } | null>(null), duelingRef = useRef(false);
  /** 같은 바다의 다른 사람들(2026-12-18 바다에서 만나기) — 장면 · 작은 지도가 프레임마다 읽는다 */
  const seaMap = useRef(new Map<string, SeaPeer>());
  const host = useRef<HTMLDivElement>(null), game = useRef<VoyageHandle | null>(null), hud = useRef<Hud | null>(null);
  const [seen, setSeen] = useState<Seen>(FIRST), seenKey = useRef(""), seenHot = useRef(false);
  /* 릴 안내는 판마다 처음 5초만 — 줄다리기 내내 주인공 · 물고기를 가렸다(2026-12-22). 경고 뒤에 다시 뜨지 않게 판 단위로 센다 */
  const [reelTip, setReelTip] = useState(true); useEffect(() => { if (seen.phase !== "fight") return; const id = window.setTimeout(() => setReelTip(false), 5000); return () => { window.clearTimeout(id); setReelTip(true); }; }, [seen.phase]);
  const [sheet, setSheet] = useState<Sheet>(null), [mapAt, setMapAt] = useState({ x: 0, z: 0, heading: 0 });
  const [coach, setCoach] = useState(() => !coachSeen("voyage_v1")), [fishCoach, setFishCoach] = useState(() => !coachSeen("voyage_fish_v1"));
  const [bait, setBait] = useState<string | null>(null), [fish, setFish] = useState<FishCatch | null>(null), [result, setResult] = useState<FishResult | null>(null), [busy, setBusy] = useState(false), [lostWhy, setLostWhy] = useState<string | null>(null), [quality, setQuality] = useState(0), [perfect, setPerfect] = useState(false);
  const [fishList, setFishList] = useState<"now" | "all" | null>(null); // 어디서 어떤 물고기가 잡히나 — 옛 낚시와 같은 표(catchTable)
  const [bossSheet, setBossSheet] = useState(false), [pond, setPond] = useState(false), [letter, setLetter] = useState<{ card: SpecialCard | null; why?: string } | null>(null), [bossNote, setBossNote] = useState<string | null>(null), afloat = useRef<{ id: string; x: number; z: number } | null>(null), castScore = useRef(0);
  const [shop, setShop] = useState(false), [craftPick, setCraftPick] = useState<string | null>(null), [roundCraft, setRoundCraft] = useState<string | null>(null);
  const [yard, setYard] = useState<"boat" | "gun">("boat"), [tryGun, setTryGun] = useState<string | null>(null);
  const [tryBoat, setTryBoat] = useState<string | null>(null), [glDown, setGlDown] = useState<false | "wait" | "stuck">(false), [gen, setGen] = useState(0), [asking, setAsking] = useState(false), [noGl, setNoGl] = useState(false), [clock, setClock] = useState("");
  const el = useRef<Record<string, HTMLElement | null>>({}), mini = useRef<HTMLCanvasElement>(null);
  const bind = (k: string) => (n: HTMLElement | null) => { el.current[k] = n; };
  const fxRef = useRef<"on" | "off">("on"); /* 빛 효과(후처리) — 그래픽이 끊기면 이 실행 동안만 끈다. 화면은 늘 새 화면이다(2026-12-22 예전 화면 · 고르는 스위치를 없앴다) */
  const resume = useRef<VoyageSnap | null>(null), rebuilt = useRef<number[]>([]), got = useRef({ day: "", ids: new Set<number>() });
  const topAir = useRef(0), nextStop = useRef<string | null>(null);
  const sceneDay = useRef(""), trip = useRef({ crates: [] as number[], found: [] as string[], dist: 0, combo: 0, saved: 0, rings: 0 }), streak = useRef({ family: "", n: 0 }), fishRef = useRef<FishCatch | null>(null), bossLive = useRef(false), bossGear = useRef<BossGear | null>(null), spotRef = useRef<(typeof SPOTS)[number] | null>(null), lastFish = useRef<EmoteFish | null>(null), bragRef = useRef<(b: BragSend) => void>(() => {}), alive = useRef(true);

  /** 화면이 매번 다시 그려지지 않게 — 움직이는 값은 DOM 에 바로, 갈래가 바뀔 때만 state */
  const onHud = useCallback((h: Hud) => {
    hud.current = h; const e = el.current, r = h.round, set = (k: string, f: (n: HTMLElement) => void) => { const n = e[k]; if (n) f(n); };
    set("speed", (n) => { n.textContent = String(Math.round(h.speed * 3.6)); }); set("fuel", (n) => { n.style.transform = `scaleX(${h.fuel})`; }); set("combo", (n) => { n.style.transform = `scaleX(${Math.max(0, h.comboLeft / 9)})`; });
    set("arrow", (n) => { n.style.transform = `rotate(${h.destAngle}rad)`; n.classList.toggle("is-on", Math.abs(h.destAngle) < 0.2); }); set("dist", (n) => { n.textContent = h.destDist > 950 ? `${(h.destDist / 1000).toFixed(1)}km` : `${Math.round(h.destDist / 5) * 5}m`; }); set("wind", (n) => { n.style.transform = `rotate(${h.wind.angle - h.heading}rad)`; }); { const north = -h.heading - Math.PI / 2; set("rose", (n) => { n.style.transform = `rotate(${north}rad)`; }); set("roseRing", (n) => { n.style.transform = `rotate(${north}rad)`; }); set("roseN", (n) => { n.style.transform = `translateX(-50%) rotate(${-north}rad)`; }); set("bearing", (n) => { const t = bearingText(h.heading); if (n.textContent !== t) n.textContent = t; }); }
    { const g = h.gun; set("gunLoad", (n) => { n.style.transform = `scaleX(${g ? g.load : 0})`; }); set("gunAim", (n) => { const tx = g?.to ? `${seaMap.current.get(g.to)?.n ?? "상대"} · ${Math.round(g.dist / 5) * 5}m` : ""; if (n.textContent !== tx) n.textContent = tx; });
      /* 겨눈 배의 남은 체력 — 그 배가 알려 준 값(위치 소식의 q)만 그린다. 모르면(옛 화면) 막대를 숨긴다 */
      set("gunAimHp", (n) => { const hp = g?.to ? seaMap.current.get(g.to)?.hp : undefined, box = n.parentElement; if (!box) return; const on = typeof hp === "number"; if (box.hidden === on) box.hidden = !on; if (on) { n.style.transform = `scaleX(${Math.max(0.02, hp / 100)})`; n.style.background = hp > 50 ? "#6fe08a" : hp > 33 ? "#ffd27a" : "#ff6b5e"; } }); }
    set("rush", (n) => { n.style.opacity = String(h.mode === "sail" ? h.rush : 0); }); set("power", (n) => { n.style.transform = `scaleY(${r.power})`; n.dataset.hot = r.power >= 0.97 ? "1" : "0"; });
    if (r.fight) { const f = r.fight; set("tension", (n) => { n.style.transform = `scaleX(${Math.min(1, f.tension)})`; n.dataset.hot = f.tension > 0.82 ? "1" : f.tension > 0.6 ? "2" : "0"; }); set("far", (n) => { n.style.left = `${Math.max(0, Math.min(1, 1 - f.dist)) * 100}%`; }); }
    if (r.phase === "fight" && r.fight) coopRef.current?.ask(r.fight.dist);
    if (mini.current && h.mode === "sail") drawMini(mini.current, h, boatOf(h.top ? boatNow.current : "raft").radar, seaMap.current);
    const f = r.fight, ev = r.phase === "fight" && f ? (f.surgeLeft > 0 ? (f.event === "surge" ? "surge" : "jump") : f.warnLeft > 0 ? (f.event === "surge" ? "surge?" : "jump?") : "") : "";
    const hot = r.phase === "fight" && !!f && tense(!!seenHot.current, f.tension); seenHot.current = hot;
    const next: Seen = { mode: h.mode, place: h.place, school: h.school, canAnchor: h.canAnchor, dest: h.dest, phase: r.phase, warn: ev, combo: h.combo, slow: h.speed < 3.2, full: r.phase === "power" && r.power >= 0.97, hot, gunHp: h.gun ? h.gun.hp : -1, gunMax: h.gun ? h.gun.max : 100, gunSafe: !!h.gun?.safe, gunAim: !!h.gun?.to }, key = Object.values(next).join("|");
    if (key !== seenKey.current) { seenKey.current = key; setSeen(next); }
    /* 부서진 배는 이 기기에 남긴다 — 앱을 껐다 켜도 저절로 고쳐지지 않게(lib/seawreck) */
    if (h.gun && (rideRef.current?.own ?? true) /* 남의 배에 탄 동안엔 그 배의 체력이다 — 내 배 기록은 그대로 둔다 */) { const w = packWreck(hpPct(h.gun.hp, h.gun.max), h.gun.holes); if (w !== wreckSaved.current) { wreckSaved.current = w; try { localStorage.setItem(WRECK_KEY + whoRef.current, w); } catch { /* 저장 공간을 못 쓰면 이번 항해만 */ } } }
  }, []);
  const raidNow = useRef<string | null>(null) /* 싸우는 중인 주인 — 같은 바다 사람에게 알린다 */, boatNow = useRef("raft"), rideRef = useRef<Ride | null>(null) /* 같이 타는 중 */, gunNow = useRef(BASE_GUN) /* 내가 단 대포 — 같은 바다 사람에게 알린다 */, lineRef = useRef(0);

  /** 항해 적기 — 모아 둔 상자 · 간 거리를 한 번에. 저장이 끝내 안 되면 되돌려 다음에 다시 */
  const saveTrip = useCallback((quiet = false) => {
    const g = game.current, t = trip.current; if (!g) return Promise.resolve(null);
    const s = g.sail(), dist = Math.max(0, s.dist - t.saved), take = { at: hud.current?.place ?? "", found: t.found, crates: kstDate(gameNow()) === sceneDay.current ? t.crates : [] /* 자정 전에 건져 자정 뒤에 저장하면 오늘 상자로 쳤다 */, dist, combo: t.combo, rings: t.rings /* 지난 물길 고리 — 항해 일지 · 시즌 미션(lib/sealog) */ };
    if (!take.crates.length && !take.found.length && dist < 30) return Promise.resolve(null);
    trip.current = { crates: [], found: [], dist: 0, combo: t.combo, saved: s.dist, rings: 0 };
    return act((x) => noteSeaTrip(x, take, kstDate(gameNow()), whoRef.current, gameNow())).then((r) => { if (!r?.ok) { const n = trip.current; trip.current = { ...n, crates: [...take.crates, ...n.crates], found: [...take.found, ...n.found], saved: n.saved - dist, rings: n.rings + take.rings }; /* 못 넣은 거리만 되돌린다(겹친 저장이 다른 몫을 덮지 않게) */ } else if (r.coins > 0 && !quiet) say(`떠다니던 상자에서 하트 ${r.coins}`); return r; });
  }, [act, say]);
  const saveRef = useRef(saveTrip); useEffect(() => { saveRef.current = saveTrip; });

  const ready = loaded && !!st;
  /* 바다에서 만나기 — 끄면 보지도 보이지도 않는다(이 기기에만 저장). 남에게 가는 이름표는 순위판 닉네임 · 없으면 '낚시꾼 + 번호' */
  const [meet, setMeet] = useState(seaWanted);
  /* 바다에서 할 거리(2026-12-27, lib/sealog) — 도전 중인 기록 코스 · 나란히 달리기 스위치(두 폰으로 확인하지 못해 sea.json 으로 끄고 켠다) */
  const [trial, setTrial] = useState<number | null>(null), sideSwitch = useSeaSwitch("side"), endTrial = useCallback(() => setTrial(null), []);
  const mapPlay = useMemo<MapPlay | undefined>(() => { if (!st) return undefined; const day = kstDate(gameNow()), lg = seaLogOf(st), taken = wrecksTaken(lg, day); return { wrecks: taken.length >= WRECKS_A_DAY ? [] : wrecksOf(day).filter((w) => !taken.includes(w.id)), gates: trialGates(trial ?? trialCourseOf(day)), armed: trial != null, lit: new Set(lg.lit) }; }, [st, trial]);
  /* 일지 단추의 "새" 표시 — 이 기기에서 일지를 한 번도 안 열었을 때 */
  const [logNew, setLogNew] = useState(false); useEffect(() => { queueMicrotask(() => { try { setLogNew(!localStorage.getItem(LOG_SEEN_KEY)); } catch { /* 저장 공간을 못 읽으면 표시 없음 */ } }); }, []);
  const seaPeers = useCallback(() => [...seaMap.current.values()].filter((q) => !q.lost && !q.on()).map((q) => ({ x: q.track.shown.x, z: q.track.shown.z, sail: q.s === "sail" })), []), flushTrip = useCallback(() => saveRef.current(true), []);
  const seaSelf = useCallback(() => { const g = game.current, h = hud.current, isl = fresh()?.state; if (!g || !h || !isl) return null; const s = g.sail(); const r = h.mode === "fish" ? g.round() : null; return { pos: { x: s.x, z: s.z, h: s.heading, v: Math.hypot(s.vx, s.vz) }, s: h.mode, boat: rideRef.current?.boat ?? boatNow.current, rider: !!rideRef.current && !rideRef.current.drive, look: outfitOf(isl, whoRef.current), act: r ? { a: { phase: r.phase, power: r.power, tension: r.fight?.tension ?? 0, hold: g.holding(), lean: r.lean }, since: Date.now() - r.t * 1000 } : null, pod: h.mode === "sail" && s.combo >= 4, raid: raidNow.current, gun: gunNow.current, hp: h.gun ? hpPct(h.gun.hp, h.gun.max) : undefined, wd: h.gun?.holes }; }, [fresh]);
  /** 자랑을 받은 뒤 잠깐 뜨는 '축하하기' 단추 — 누르면 정해진 말 '축하해요!' 와 박수를 한 번 보낸다 */
  const [cheer, setCheer] = useState<{ t: string; n: string; id: number } | null>(null);
  useEffect(() => { if (!cheer) return; const id = cheer.id, h = window.setTimeout(() => setCheer((c) => (c?.id === id ? null : c)), CHEER_MS); return () => window.clearTimeout(h); }, [cheer]);
  /* 채팅(2026-12-23) — 직접 쓴 글과 빠른 말을 한 창에 모아 본다. 기록은 이 바다에 있는 동안만(저장하지 않는다). chatNew 는 창을 닫은 사이 온 글이 있다는 표시 */
  const [mapSchools, setMapSchools] = useState<SchoolNews[]>([]);
  const [chatLog, setChatLog] = useState<{ id: number; n: string; text: string; me?: boolean }[]>([]), [chatNew, setChatNew] = useState(false), [draft, setDraft] = useState(""), [chatNote, setChatNote] = useState(""), chatId = useRef(0), chatEnd = useRef<HTMLLIElement>(null), chatOpen = useRef(0), hiddenSea = useRef(false) /* 바다를 덮는 창이 떠 있다 — 말풍선이 안 보인다 */;
  const logChat = useCallback((n: string, text: string, me = false) => { setChatLog((l) => [...l.slice(-29), { id: ++chatId.current, n, text, me }]); if (!me) setChatNew(true); }, []);
  /** 남의 소식(자랑 · 말 · 격침)과 떠 있는 병 — 겨루는 동안엔 화면 한가운데를 가리지 않게 들고 있다가, 결과를 닫으면 하나만 알린다(떠 있는 병 먼저, 없으면 마지막 것) */
  const heldNews = useRef<{ text: string; big: boolean } | null>(null);
  const tell = useCallback((text: string, big = false) => { if (!duelingRef.current) { say(text, big); return; } if (big || !heldNews.current?.big) heldNews.current = { text, big }; }, [say]);
  const hear = useCallback((h: SeaHeard) => {
    const g = game.current, busy = duelingRef.current;
    // 직접 쓴 글 — 말풍선엔 짧게, 전체 글은 알림과 채팅 창에. 그 사람 배가 안 보여도(멀어도) 알림은 뜬다
    // 채팅 창이 열려 있으면 알림은 띄우지 않는다 — 창의 기록에 바로 보이고, 알림이 기록을 가린다
    if (h.kind === "chat") { const read = (g?.bubble(h.t, h.short, BUBBLE_MS) ?? false) && !busy && !hiddenSea.current && h.short === h.line && !!g?.inView(h.t); /* 말풍선으로 다 읽히면 같은 글을 겹쳐 띄우지 않는다 */ if (!read) { if (!chatOpen.current) tell(`${h.n}: ${h.line}`); } logChat(h.n, h.line); return; }
    // 몸짓 — 사람을 그리는 거리 · 기기면 몸으로, 아니면 말풍선으로
    if (h.kind === "emote") { const drawn = h.e ? g?.emoteOf(h.t, h.e, h.a) ?? false : false; if (!drawn) g?.bubble(h.t, h.short, BUBBLE_MS); return; }
    const shown = g?.bubble(h.t, h.short, BUBBLE_MS, h.kind === "brag") ?? false;
    if (h.kind === "say") logChat(h.n, h.line);
    if (h.kind === "brag") { tell(`${h.n}님 · ${h.line}`); g?.cheer(h.t); if (busy) logChat(h.n, h.line); /* 겨루는 동안 온 자랑은 채팅 기록에 남긴다 */ else if (!h.far) setCheer({ t: h.t, n: h.n, id: Date.now() }); /* 먼 사람의 자랑은 알림만 — 축하 말이 거기까지 안 닿는다(한 방, 2026-12-22) */ } else if (!shown) tell(`${h.n}: ${h.line}`);
  }, [tell, logChat]);
  /** 쓴 글 보내기 — 보냈을 때만 칸을 비운다(조금 뒤에 · 끊김이면 글이 남아 다시 보낼 수 있다). 창은 닫지 않는다 — 이어서 쓴다 */
  useEffect(() => { chatOpen.current = sheet === "say" ? 1 : 0; if (sheet !== "say") return; queueMicrotask(() => setChatNew(false)); chatEnd.current?.scrollIntoView({ block: "nearest" }); }, [sheet, chatLog]);
  const sendChat = () => {
    const text = draft.trim(); if (!text || !talk) return; const r = seaApi.current.chat(text); haptic(12);
    if (r === "sent") { logChat("나", text, true); setDraft(""); setChatNote(""); } else setChatNote(r === "wait" ? "조금 뒤에 다시 보낼 수 있어요(3초에 한 번)" : "지금은 말을 전할 수 없어요. 연결을 확인해 주세요");
  };
  const sendCheer = () => {
    const c = cheer; if (!c) return; haptic(12);
    // 보냈을 때만 단추를 걷고 박수를 친다 — '조금 뒤에'면 단추가 남아 다시 누를 수 있다
    const r = seaApi.current.say(CHEER);
    if (r === "sent") { setCheer(null); if (game.current?.emote("clap", true)) { game.current.emote("clap"); seaApi.current.emote(CLAP); } }
    else if (r === "off") setCheer(null);
    say(r === "sent" ? `${c.n}님에게 축하를 보냈어요` : r === "wait" ? "조금 뒤에 다시 말할 수 있어요" : "지금은 말을 전할 수 없어요. 연결을 확인해 주세요");
  };
  /** 인사 판의 몸짓 — 내 사람이 하고, 같은 바다 사람들에게 번호를 보낸다(물고기 들기는 그 물고기 계열 · 단계 · 종도) */
  const doEmote = (i: number) => {
    const e = EMOTES[i], g = game.current; haptic(12); setSheet(null);
    // 물고기 들기는 이번 항해에서 낚은 마지막 물고기(쓰레기 · 보물 · 주인 말고)를 든다
    const fish = e.key === "fish" ? lastFish.current : null, art = fish ? emoteArtOf(fish) ?? undefined : undefined;
    if (e.key === "fish" && !art) { say("이번 항해에서 물고기를 한 마리 낚으면 들어 보일 수 있어요"); return; }
    if (!g?.emote(e.key, true)) { say("낚싯줄을 당기는 동안엔 몸짓을 할 수 없어요"); return; }
    const r = seaApi.current.emote(i, fish); if (r === "wait") { say("조금 뒤에 다시 보여 줄 수 있어요"); return; }
    g.emote(e.key, false, art); if (r === "off") say("지금은 몸짓을 전할 수 없어요. 연결을 확인해 주세요");
  };
  const duelIn = useRef<(m: unknown) => void>(() => {}), crewIn = useRef<(m: unknown) => void>(() => {});
  /* 대포에 가라앉은 배 소식 — by 가 null 이면 내가 가라앉힌 것 */
  const sunkSay = useCallback((by: string | null, n: string) => { if (by === null) haptic([40, 30, 120]); tell(gunKillLine(by, n), by === null); }, [tell]);
  const myNick = readFishNick(), sea = useSea({ on: meet && ready, nick: seaNick(myNick, seaTag()), self: seaSelf, peers: seaMap, onHear: hear, onDuel: (m) => duelIn.current(m), onCrew: (m) => crewIn.current(m), onSurge: (w) => void game.current?.joinSurge(w.x, w.z, w.from, w.age), onShot: (e) => void game.current?.shot(e), onSunk: (e) => sunkSay(e.by, e.n), onRam: (e) => void game.current?.ram(e) });
  /* 대포(2026-12-23) — 바다 스위치(public/sea.json 의 cannon)가 켜졌을 때만 장면에 알린다. 소리는 없다 */
  const gunRef = useRef(false), guardRef = useRef(false), sunkRef = useRef<() => void>(() => {}); useEffect(() => { gunRef.current = sea.cannonOn; game.current?.setCannon(sea.cannonOn); }, [sea.cannonOn]);
  /* 배끼리 부딪치기(2026-12-30) — sea.json 의 ram 으로 끈다 */
  const ramSwitch = useSeaSwitch("ram"), ramNow = useRef(false), ramSaid = useRef(-1e9); useEffect(() => { ramNow.current = ramSwitch; game.current?.setRam(ramSwitch); }, [ramSwitch]);
  /* 부딪히면 부서지기 — sea.json 의 ramhurt 로 끈다 */
  const hurtSwitch = useSeaSwitch("ramhurt"), hurtNow = useRef(false); useEffect(() => { hurtNow.current = hurtSwitch; game.current?.setRamHurt(hurtSwitch); }, [hurtSwitch]);
  /* 배는 우리 항구 가게에서만 고쳐진다 — 다치면 위 칩이 길을 놓아 준다 */
  const hullLeft = hpPct(seen.gunHp, seen.gunMax), goFix = () => { if (hud.current?.place === HOME_KEY) { say("가게 앞에 멈춰 서면 고쳐져요", true); return; } game.current?.course(HOME_KEY); say("우리 항구까지 물길을 놓았어요 · 가게 앞에 대면 고쳐져요", true); };
  const fireGun = useCallback(() => { if (rideRef.current?.drive) { say("대포는 옆에 탄 사람이 쏴요"); return; } const r = game.current?.fire(); if (r && !r.ok && r.why !== "reload") say(GUN_NO[r.why]); }, [say]);
  const seaApi = sea.api; useEffect(() => { bragRef.current = (b) => { seaApi.current.brag(b); }; }, [seaApi]);
  const talk = meet && sea.state === "on" && sea.list.length > 0;
  /* 낚시 대결 — 같은 낚시터 안에서 DUEL_RANGE 안에 있으면 신청할 수 있다(항해 중이어도 — 신청하거나 받으면 그 자리에 닻을 내린다). 하트는 걸지 않는다(README §10.65) */
  // 접속이 끊긴 사람(lost — 잠깐 남겨 두는 동안)은 대결 상대로 치지 않는다(2026-12-21) — 신청이 닿지 않는다
  const duelNear = useCallback((t: string) => { if (bossLive.current) return false; if (rideRef.current) return false; /* 주인과 겨루는 판 — 신청도 받기도 안 한다(대결이 시작되면 판이 끊긴다) */ const p = seaMap.current.get(t), h = hud.current; if (!p || !seaApi.current.here(t) || !h || !fishSpotAt(h.x, h.z)) return false; if (lockedRef.current) return false; const q = p.at(); if (!fishSpotAt(q.x, q.z)) return false; return Math.hypot(q.x - h.x, q.z - h.z) <= DUEL_RANGE; }, [seaApi]);
  const duelMotion = useCallback(() => { const g = game.current, h = hud.current; if (!g || !h || h.mode !== "fish") return null; const r = g.round(); return { phase: r.phase as DuelPhase, power: r.power, tension: r.fight?.tension ?? 0, hold: g.holding(), lean: r.lean, t: r.t }; }, []); /* t — 그 단계에 들어선 뒤 흐른 초. 상대 화면이 지연만큼 앞당겨 그린다(2026-12-21 싱크) */
  const antics = useSeaSwitch("duelplay"), fourKinds = useSeaSwitch("duelkinds"), flickGuard = useSeaSwitch("duelguard"), duelSpotKey = useCallback(() => { const h = hud.current; return antics && h && fishSpotAt(h.x, h.z) ? placeAt(h.x, h.z)?.key ?? null : null; }, [antics]); /* 대결 놀이(뜰채 · 문어) — sea.json 의 duelplay 가 켜져 있고 낚시터 안일 때만 */
  const D = useSeaDuel({ on: meet && sea.duelOn && ready, tag: seaTag(), send: (m) => seaApi.current.duel(m), near: duelNear, motion: duelMotion, spot: duelSpotKey, kinds: useCallback(() => fourKinds, [fourKinds]), flicks: useCallback(() => flickGuard, [flickGuard]) });
  useEffect(() => { duelIn.current = D.onRoom; }, [D.onRoom]);
  /* 신청을 받아들이면 항해 중이어도 그 자리에 닻을 내린다(레벨이 모자라거나 낚시터를 벗어났으면 받을 수 없다고 알리고 거절) */
  const duelApi = { ...D, answer: (yes: boolean) => { if (yes && bossLive.current) { say("주인과 겨루는 중엔 대결을 받을 수 없어요"); D.answer(false); return; } if (yes && lockedRef.current) { say(spot ? `${josa(spot.name, "은/는")} 낚시 Lv.${spot.minLevel}부터 대결할 수 있어요` : "레벨이 모자라 여기서 대결할 수 없어요"); D.answer(false); return; } if (yes && !duelAnchor()) { say("낚시터를 벗어나 대결을 받을 수 없어요"); D.answer(false); return; } D.answer(yes); } };
  /* 화면 대결 단추 — 80m 안에 사람이 있으면 위 칩 줄에 '○○님과 대결'(둘 다 닻) 또는 누가 닻을 내려야 하는지 한 줄.
     자리는 프레임마다 바뀌어 0.7초마다 재고, 바뀌었을 때만 다시 그린다(시트 안 '대결' 단추도 이때 따라온다 — 2026-12-18 사용자: "대결 버튼이 왜 안뜨는거야") */
  const [nearDuel, setNearDuel] = useState<{ key: string; pick: DuelNearby | null }>({ key: "", pick: null });
  const duelWatch = meet && ready && sea.duelOn && sea.state === "on";
  useEffect(() => {
    if (!duelWatch) return;
    const tick = () => {
      const h = hud.current; if (!h) return;
      const me = { x: h.x, z: h.z, spot: fishSpotAt(h.x, h.z) && !lockedRef.current }, spots = [...seaMap.current.values()].filter((p) => seaApi.current.here(p.t)).map((p) => { const q = p.at(); return { t: p.t, n: p.n, x: q.x, z: q.z, spot: fishSpotAt(q.x, q.z) }; });
      const pick = duelNearby(me, spots), ok = spots.filter((p) => me.spot && p.spot && Math.hypot(p.x - me.x, p.z - me.z) <= DUEL_RANGE).map((p) => p.t).sort().join(",");
      const key = `${pick ? `${pick.t}|${pick.why}|${pick.n}` : ""}#${ok}`;
      setNearDuel((v) => (v.key === key ? v : { key, pick }));
    };
    const first = window.setTimeout(tick, 0), id = window.setInterval(tick, 700);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, [duelWatch, seaApi]);
  /* 같이 타기(2026-12-31) — 가까이 있는 사람의 배에 옮겨 탄다. 한 사람은 키, 한 사람은 대포와 낚시. sea.json 의 crew 로 끈다(README §10.144) */
  const towLive = useRef(false), towDo = useRef<{ hook: () => void; done: () => void; rock: (i: number, hit: boolean) => void }>({ hook: () => {}, done: () => {}, rock: () => {} });
  const crewSwitch = useSeaSwitch("crew"), crewBusy = useRef(false), [ride, setRide] = useState<Ride | null>(null), [crewOpen, setCrewOpen] = useState(false), [nearCrew, setNearCrew] = useState<{ key: string; t: string; n: string; ok: string }>({ key: "", t: "", n: "", ok: "" });
  const peerName = useCallback((t: string) => seaMap.current.get(t)?.n ?? "상대", []);
  const crewNear = useCallback((t: string) => { const q = seaMap.current.get(t), h = hud.current; if (!q || q.lost || !h || !seaApi.current.here(t)) return false; const at = q.at(); return Math.hypot(at.x - h.x, at.z - h.z) <= CREW_RANGE; }, [seaApi]);
  const crewNote = useCallback((n: CrewNote) => { haptic(n.k === "aboard" || n.k === "guest" || n.k === "helm" ? [30, 40, 60] : 20); say(crewLine(n.k, peerName(n.who)), n.k === "aboard" || n.k === "guest"); }, [say, peerName]);
  const V = useSeaCrew({ on: meet && ready && crewSwitch && sea.state === "on", tag: seaTag(), send: (m) => seaApi.current.duel(m), near: crewNear, busy: () => crewBusy.current, mine: () => ({ boat: boatNow.current, moored: hud.current?.mode === "fish" || towLive.current /* 끌려가는 동안에도 낚는 짝의 닻은 그대로 */ }), note: crewNote });
  /* 끌려가는 대물 — 낚는 쪽이 큰 물고기를 걸면 배가 통째로 끌려간다. 규칙 lib/seatow · 스위치 public/sea.json 의 tow(README §10.145) */
  const towSwitch = useSeaSwitch("tow"), towScene = useCallback((k: TowNote, h: Haul | null, steer: boolean) => {
    const g = game.current; if (!g) return;
    if (k === "start" && h) { if (steer) towLive.current = true; g.tow(h, steer); haptic([60, 40, 60, 40, 160]); say(steer ? "대물이 배를 끌어요! 바위를 피해 주세요" : "대물이 배를 끌고 가요! 릴을 놓지 마세요"); }
    else if (k === "end") { g.tow(null, false); towLive.current = false; }
    else { g.towNews(k === "bump"); haptic(k === "bump" ? [90, 30, 60] : 15); if (k === "bump") say(steer ? "바위에 부딪혔어요 · 줄이 풀려요" : "배가 바위에 부딪혔어요 · 물고기가 달아나요"); }
  }, [say]);
  const T = useSeaTow({ on: meet && ready && towSwitch && sea.state === "on", tag: seaTag(), crew: V.state.k === "crew" && ride ? { id: V.state.id, mate: V.state.mate, drive: ride.drive } : null, send: (m) => seaApi.current.duel(m), plan: (dev) => game.current?.towPlan(Math.floor(Math.random() * 100_000), dev) ?? null, fighting: () => !!seaMap.current.get(rideRef.current?.t ?? "")?.act(), scene: towScene });
  const crewRoom = V.onRoom, towRoom = T.onRoom, towHook = T.hook, towDone = T.done, towRock = T.rock;
  useEffect(() => { crewIn.current = (m) => { crewRoom(m); towRoom(m); }; towDo.current = { hook: towHook, done: towDone, rock: towRock }; }, [crewRoom, towRoom, towHook, towDone, towRock]);
  const rideOf = V.ride, crewK = V.state.k, crewRev = V.rev;
  useEffect(() => {
    const k = game.current, mate = rideRef.current?.t, next = rideOf(seaMap.current.get(mate ?? "")?.b ?? "raft");
    if (next) { rideRef.current = next; k?.ride(next); } else { k?.ride(null); rideRef.current = null; setCrewOpen(false); } /* 끝날 때는 장면이 내 배로 돌아온 뒤에 표시를 지운다 — 남의 배 체력이 내 기록에 안 적히게 */
    setRide(next);
  }, [rideOf, crewRev]);
  const crewWatch = meet && ready && crewSwitch && sea.state === "on" && crewK === "idle";
  useEffect(() => {
    if (!crewWatch) return;
    const tick = () => {
      const h = hud.current; if (!h) return; const now = seaNow(), all = [...seaMap.current.values()].filter((q) => !q.lost && seaApi.current.here(q.t)).map((q) => { const at = q.at(); return { t: q.t, n: q.n, x: at.x, z: at.z, full: seaRiders.full(q.t, now), down: !!q.sk || !!q.meta.w }; });
      const pick = crewBusy.current ? null : crewNearby({ x: h.x, z: h.z }, all), ok = all.filter((q) => !q.full && !q.down && Math.hypot(q.x - h.x, q.z - h.z) <= CREW_RANGE).map((q) => q.t).sort().join(","), key = `${pick ? `${pick.t}|${pick.n}` : ""}#${ok}`;
      setNearCrew((v) => (v.key === key ? v : { key, t: pick?.t ?? "", n: pick?.n ?? "", ok }));
    };
    const first = window.setTimeout(tick, 0), id = window.setInterval(tick, 700);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, [crewWatch, seaApi]);
  const askCrew = (t: string) => { if (crewBusy.current) { say("지금은 옮겨 탈 수 없어요"); return; } if (!crewNear(t)) { say(`${CREW_RANGE}m 안으로 가까이 가면 같이 탈 수 있어요`); return; } if (V.ask(t)) haptic(20); else say("조금 뒤에 다시 물어봐 주세요"); };
  /** 옆 사람이 줄을 드리웠나 — 그동안엔 키를 잡은 사람이 닻을 올리지 않는다 */
  const mateLine = () => { const at = rideRef.current; return !!at && !!seaMap.current.get(at.t)?.act(); };
  const fishingNow = seen.mode === "fish", duelK = D.duel.state.k, duelPeer = "peer" in D.duel.state ? D.duel.state.peer : "", dueling = duelK === "count" || duelK === "play" || duelK === "end", duelDone = duelK === "done", duelAsk = duelK === "asking" || duelK === "asked" || duelK === "linking";
  const duelRef = useRef(D); useEffect(() => { duelRef.current = D; duelingRef.current = dueling || duelDone; });
  useEffect(() => { if (duelK !== "idle" || !heldNews.current) return; const h = heldNews.current; heldNews.current = null; say(h.text, h.big); }, [duelK, say]);
  const lateSaid = useRef(""), earlySaid = useRef(""), hookAt = useRef<number | null>(null);
  const [duelScored, setDuelScored] = useState(false);
  const nameOf = useCallback((t: string) => sea.list.find((p) => p.t === t)?.n ?? "상대", [sea.list]);
  useEffect(() => {
    const node = host.current; if (!ready || !node || game.current) return;
    alive.current = true; let lostAt = 0, waiting = 0; const now = gameNow(), island = fresh()?.state; if (!island) return; const v = voyageFor(island, whoRef.current), day = kstDate(now), had = cratesTaken(v, day); sceneDay.current = day; boatNow.current = v.boat;
    let g: VoyageHandle; const back = resume.current; resume.current = null;
    /* 연결이 끊겼다 — 돌아와도 구워 둔 그림이 비어 배가 까맣고 구름 · 물결이 없다. 화면이 보이면 지금 자리 그대로 새로 짓는다(수조와 같은 방법) */
    const rebuild = () => { window.clearTimeout(waiting); if (!lostAt || document.hidden) return; waiting = window.setTimeout(() => { if (!lostAt || document.hidden) return; const t = Date.now(); rebuilt.current = rebuilt.current.filter((x) => t - x < REBUILD_WINDOW_MS); if (fxRef.current === "on" && rebuilt.current.length >= 1) { fxRef.current = "off"; say("그래픽이 끊겨서 빛 효과를 끄고 다시 열어요", true); } /* 두 번째로 끊기면 빛 효과(후처리)만 끈다 — 화면은 그대로 새 화면 */ if (rebuilt.current.length >= REBUILD_MAX) { setGlDown("stuck"); return; } rebuilt.current.push(t); setGen((n) => n + 1); }, REBUILD_WAIT_MS); };
    try {
      gunNow.current = gunFor(island, whoRef.current); g = createVoyage(node, { resume: back, boat: v.boat, at: v.at, wreck: savedWreck(whoRef.current), gun: gunNow.current, look: outfitOf(island, whoRef.current), found: v.found, crates: had.length >= CRATES_A_DAY ? [] : cratesOf(day).filter((c) => !had.includes(c.id) && !(got.current.day === day && got.current.ids.has(c.id))), now: devNow, wx: () => devWx() ?? gameWxAt(gameNow()), quality: voyageQuality(rebuilt.current.length), fx: fxRef.current === "on", reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches }, {
        hud: onHud,
        ring: (n) => { haptic(n % 4 === 0 ? [20, 30, 40] : 14); trip.current.combo = Math.max(trip.current.combo, n); trip.current.rings++; if (n === 4) say("돌고래가 따라와요!", true); else if (n === 8 || n === 12) say(`물길 ${n}번 이었어요!`, true); },
        crate: (id) => { haptic([20, 30, 60]); const d = kstDate(gameNow()); if (d !== day) { g.clearCrates(); say("어제 떠오른 상자예요 · 바다를 다시 열면 오늘 상자가 떠올라요"); return; } /* 자정을 넘겨 연 채면 장면의 상자는 어제 것이다 — 오늘 몫으로 치던 것(2026-12-21) */ if (got.current.day !== d) got.current = { day: d, ids: new Set() }; const all = new Set([...cratesTaken(voyageOf(fresh()?.state ?? island), d), ...got.current.ids]); got.current.ids.add(id); if (all.size >= CRATES_A_DAY) { g.clearCrates(); say("오늘 상자는 둘이 벌써 다 건졌어요 · 내일 또 떠올라요"); return; } trip.current.crates.push(id); all.add(id); const last = all.size >= CRATES_A_DAY; if (last) g.clearCrates(); say(last ? `오늘 상자 ${CRATES_A_DAY}개를 다 건졌어요 · 내일 또 떠올라요` : "상자를 건졌어요"); window.setTimeout(() => void saveRef.current(), 900); },
        bottle: (id) => { game.current?.helm({ steer: 0, gas: 0, boost: false }); haptic([30, 40, 30, 40, 120]); afloat.current = null; setLetter({ card: null }); void act((x) => openFloating(x, id, { who: whoRef.current, couple: !!coupleId, spot: SPOTS[0], method: "float", seed: 0, now: gameNow(), today: kstDate(gameNow()) })).then((r) => setLetter(r?.ok ? { card: r.special ?? null, why: r.special ? undefined : "편지를 읽지 못했어요" } : { card: null, why: r && !r.ok ? r.reason : "저장하지 못했어요. 다시 떠오르면 건져 주세요" })); },
        found: (k) => { const p = placeOf(k); if (!p) return; trip.current.found.push(k); haptic([30, 40, 80]); say(`${p.name} 발견!`, true); },
        jump: (air) => { haptic([30, 20, 50]); if (air > Math.max(0.75, topAir.current + 0.15)) { topAir.current = air; say(`높이 떴어요! 공중 ${air.toFixed(1)}초`); } },
        meet: (b) => { const r = game.current?.round(); if (r && r.phase !== "idle") return; /* 줄을 드리운 동안엔 말하지 않는다 — 입질 순간에 화면을 가렸고, 서 있는 배엔 질주도 쓸모없다(2026-12-30) */ haptic([30, 60, 30]); say(`${josa(boatOf(b).name, "이/가")} 뱃고동으로 인사해요 · 질주 충전`); }, whale: () => { haptic([60, 60, 120]); say("고래를 만났어요! 질주 가득", true); }, turbo: () => haptic([14, 20, 40]), stream: () => { haptic(16); say("물살을 탔어요!"); },
        crash: () => { haptic([80, 30, 40]); }, tow: (e) => towDo.current.rock(e.i, e.hit),
        share: (e) => seaApi.current.share(e),
        /* 세게 받혔을 때만 말한다 · 비비고 있을 때 말이 이어지지 않게 5초에 한 번 */
        ram: (e) => { haptic(e.hard ? [70, 25, 110] : 25); const now = performance.now(); const n = e.who ? seaMap.current.get(e.who)?.n ?? "상대" : null;
          /* 부서졌으면 내가 들이받았어도 말한다 — 남은 체력과 고치는 곳 */
          if (e.hp !== undefined && e.max !== undefined) { if (now - ramSaid.current < 1500) return; ramSaid.current = now; say(wreckLine(e.mine ? null : n, e.hp, e.max), true); return; }
          if (!e.hard || e.mine || !n || now - ramSaid.current < 5000) return; ramSaid.current = now; say(ramLine(n)); },
        gun: (e) => {
          const who = (t: string) => seaMap.current.get(t)?.n ?? "상대";
          if (e.kind === "fired") haptic(e.to ? [30, 20, 60] : 30);
          else if (e.kind === "landed") say(e.hit ? `명중! ${who(e.to)}님의 배에 맞았어요` : `${josa(gunOf(e.gun).ammo, "이/가")} 빗나갔어요`);
          else if (e.kind === "hit") { haptic([120, 40, 120]); say(gunHitLine(who(e.by), e.hp, gunOf(e.gun).ammo, e.max) + wreckHint(hpPct(e.hp, e.max)), true); }
          else if (e.kind === "miss") say(`${who(e.by)}님의 ${josa(gunOf(e.gun).ammo, "이/가")} 빗나갔어요`);
          else if (e.kind === "safe") say(`${josa(gunOf(e.gun).ammo, "이/가")} 튕겨 나갔어요 · 지금은 맞지 않아요`);
          else if (e.kind === "sunk") { haptic([140, 60, 220]); if (e.fishing) sunkRef.current(); say(gunSunkLine(who(e.by), gunOf(e.gun).ammo), true); setSink("down"); }
          else if (e.kind === "fixed") { haptic([25, 40, 25, 40, 60]); say(FIX_LINE, true); }
          else { setSink("up"); say(GUN_BACK_LINE, true); window.setTimeout(() => setSink((v) => (v === "up" ? null : v)), 1200); window.setTimeout(() => void saveRef.current(), 600); }
        },
        auto: (e) => { setAuto(false); if (followRef.current) { followRef.current = null; setFollow(null); say(e === "lost" ? "따라가던 분이 바다를 떠났어요" : e === "stuck" ? "길이 막혀 따라가기를 멈췄어요 · 직접 몰아 주세요" : "따라가기를 멈췄어요", e !== "off"); return; } if (e === "arrive") { haptic([30, 40, 60]); say("도착했어요", true); } else if (e === "stuck") say("길이 막혀 자동 항해를 멈췄어요 · 직접 몰아 주세요", true); else if (e === "off") say("자동 항해를 껐어요"); },
        surge: (e) => {
          if (e.kind === "come") { haptic([40, 50, 40, 50, 40]); say(e.safe ? "큰 파도가 와요 · 이 배는 끄떡없어요" : `큰 파도가 ${SURGE_SIDE[e.side]} 와요! 뱃머리를 파도 쪽으로`, true); }
          else if (e.kind === "ride") { haptic([30, 20, 90]); say("파도를 타 넘었어요!", true); }
          else if (e.kind === "shrug") { haptic([60, 30, 60]); say("큰 파도에도 끄떡없어요", true); }
          else if (e.kind === "sink") { haptic([140, 60, 220]); say("파도에 배가 뒤집혔어요", true); setSink("down"); }
          else { setSink("up"); say("출발점으로 돌아왔어요 · 파도는 뱃머리로 받아요", true); window.setTimeout(() => setSink((v) => (v === "up" ? null : v)), 1200); window.setTimeout(() => void saveRef.current(), 600); }
        },
        phase: (r) => {
          if (r.phase === "bite") haptic([50, 30, 90]);
          if (r.phase !== "fight") towDo.current.done(); else if (!bossLive.current && giant(fishRef.current)) towDo.current.hook(); /* 끌려가는 대물 */
          if (r.phase === "fight") { hookAt.current = seaNow(); /* 바늘에 건 때 — 대결 시작 전에 건 물고기는 세지 않는다 */ haptic([25, 20, 90]); say(bossLive.current ? "주인이 물었어요!" : r.perfect ? "완벽한 챔질!" : "걸렸다!"); }
          if (r.phase === "landed" && bossLive.current) return; /* 주인과 겨루는 판 — 다 끌어와도 저장되기 전엔 건지지 않는다(useBossReel 이 끝낸다) */
          if (r.phase === "landed") { haptic([40, 40, 40, 40, 140]); setQuality(r.quality); setPerfect(r.perfect); const c = fishRef.current, b = bragOf(c), ef = emoteFish(c); if (ef) lastFish.current = ef; /* 물고기 들기에 쓸 마지막 물고기 */ if (b) bragRef.current(b); /* 같은 바다 사람에게 자랑(화면 효과뿐) */ const counted = !!(c && !c.junk && !c.special && !c.boss && duelRef.current.caught(c, hookAt.current ?? undefined)); const hooked = hookAt.current; hookAt.current = null; setDuelScored(counted); if (c && !c.junk && !c.special && !c.boss && !counted) { const ds = duelRef.current.duel.state; if ((ds.k === "end" || (ds.k === "done" && ds.why === "time")) && lateSaid.current !== ds.id) { lateSaid.current = ds.id; say("시간이 끝난 뒤 낚아 대결엔 세지 않아요"); } /* 예전엔 말없이 빠졌다 · 대결마다 한 번(2026-12-21) */ else if (ds.k === "play" && hooked !== null && hooked < ds.from && earlySaid.current !== ds.id) { earlySaid.current = ds.id; say("대결이 시작되기 전에 문 물고기라 세지 않아요"); } } }
          if (r.phase === "lost") { coopRef.current?.lost(); hookAt.current = null; haptic(90); setLostWhy(bossLive.current ? "주인에게 줄을 내줬어요" /* 곧 useBossReel 이 깎은 체력을 적는다 */ : r.why ? LOST_LINE[r.why] : "놓쳤어요"); }
        },
        lost: () => { lostAt = Date.now(); setGlDown("wait"); rebuild(); }, restored: rebuild,
      });
    } catch {
      // 짓다가 멈췄으면 붙여 둔 캔버스와 그 그래픽 연결을 걷는다 — 안 그러면 '열 수 없어요' 밑에 살아 있는 연결이 남았다(2026-12-18 리뷰)
      for (const c of node.querySelectorAll("canvas.voy-canvas")) { try { (c as HTMLCanvasElement).getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* 이미 끊겼다 */ } c.remove(); }
      if (fxRef.current === "on") { fxRef.current = "off"; queueMicrotask(() => { setGen((n) => n + 1); say("빛 효과 없이 다시 열어요", true); }); return; } // 빛 효과를 켠 채 못 지었으면 끄고 한 번 더 짓는다
      queueMicrotask(() => setNoGl(true)); return;
    }
    if (back) { const c = fishRef.current; if (c && back.mode === "fish" && back.round.phase !== "idle") g.target(prey(c), lineRef.current); } else if (v.found.every((k) => k === HOME_KEY)) g.course(FIRST_STOP); // 처음 나온 사람에겐 첫 낚시터까지 물길을 놓아 준다
    queueMicrotask(() => setGlDown(false)); game.current = g; g.setOthers(() => [...seaMap.current.values()], seaTag()); g.setCannon(gunRef.current); g.setGunGuard(guardRef.current); g.setRam(ramNow.current); g.setRamHurt(hurtNow.current); if (rideRef.current) g.ride(rideRef.current); if (followRef.current) { followRef.current = null; queueMicrotask(() => { setFollow(null); setAuto(false); }); } /* 장면을 다시 지으면 따라가기는 꺼져 있다 — 표시도 맞춘다 */ if (process.env.NODE_ENV !== "production") (window as { __voyage?: VoyageHandle }).__voyage = g;
    const tick = () => { const n = gameNow(); setClock(`${gameClockText(n)}${gameWxAt(n) ? ` · ${WX_NAME[gameWxAt(n) as Exclude<FishWx, null>]}` : ""}`); }; tick(); const id = window.setInterval(tick, 5000), keep = window.setInterval(() => void saveRef.current(true), 90_000), hide = () => { if (document.hidden) void saveRef.current(true); else rebuild(); }; document.addEventListener("visibilitychange", hide);
    /* 해상도 조절이 이 기기에서 어떻게 움직였는지 한 번 남긴다(들어가서 45초 뒤 — 기억한 자리 · 가장 낮았던 값 · 잰 화면 박자). 모자이크 신고(2026-12-27)의 원인을 실제 폰에서 가르려고 */
    const paceLog = window.setTimeout(() => { if (alive.current && !document.hidden) void logDebug("voy_pace", g.info().pace); }, 45000);
    return () => { alive.current = false; window.clearTimeout(paceLog); resume.current = g.snapshot(); window.clearTimeout(waiting); window.clearInterval(id); window.clearInterval(keep); document.removeEventListener("visibilitychange", hide); void saveRef.current(true); game.current = null; g.dispose(); };
  }, [ready, fresh, onHud, say, gen, act, coupleId, seaApi]);
  /* 대결 상대 찌 — 장면을 새로 지으면(gen) 새 장면에도 다시 건다(2026-12-21). 장면을 짓는 효과보다 아래에 둔다 — 위에 있으면 다시 지을 때
     이 효과가 먼저 돌아 game.current 가 비어 있었다(대결 중 다시 지으면 상대 찌가 사라졌다) */
  useEffect(() => {
    const g = game.current; if (!g) return;
    /* 상대가 낚은 물고기 — 모습은 소식 줄의 이름(duelFishName)과 같은 규칙으로 고른다. 장면이 객체로 바뀐 것을 알아보므로 물고기마다 한 번만 만든다 */
    let one: { of: object; fish: { key: string; cm: number; family: string } } | null = null;
    const fish = () => { const c = D.duel.theirFish(); if (!c) return null; if (one?.of !== c) one = { of: c, fish: { key: catchArt({ family: c.family, stage: c.species ? 2 : 1, species: c.species }), cm: c.cm, family: c.family } }; return one.fish; };
    g.setDuel(dueling && duelPeer && fishingNow ? { tag: duelPeer, act: () => { const m = D.duel.theirMotion; return { ...m, t: (Date.now() - D.duel.theirMotionAt) / 1000 }; }, fish, play: () => { const p = D.duel.play; return p.on ? { T: D.duel.clock(seaNow()), list: p.list, mine: p.mine, theirs: p.theirs, out: p.out, inn: p.inn, out0: p.out0, inn0: p.inn0, kinds: p.kinds } : null; }, turn: (spin, back, dt, r) => { const p = D.duel.play; return p.on ? p.turn(D.duel.clock(seaNow()), dt, spin, back, r.phase === "fight" && r.deep ? { depth: r.deep.depth, lo: reelBand(r).lo, busy: r.deep.diveLeft > 0 || r.deep.warnLeft > 0, dive: r.deep.diveLeft > 0, stall: r.stall ?? 0 } : null) : [spin, back]; } } : null);
  }, [dueling, duelPeer, D.duel, fishingNow, ready, gen]);

  const fs = st ? fishingOf(st) : null, spot = SPOTS.find((s) => s.key === seen.place) ?? null, voyage = st ? voyageFor(st, who) : null, level = fs?.level ?? 1;
  const rack = useMemo(() => (st ? gunRackOf(st, who) : { own: [BASE_GUN], use: {} }), [st, who]), myGun = st ? gunFor(st, who) : BASE_GUN, GK = gunOf(tryGun ?? myGun), gunOwn = rack.own.includes(GK.key), gunWhy = st && !gunOwn ? gunBlock(st, GK.key, who) : null;
  /* 단 대포가 바뀌면(다른 기기에서 바꿔도) 장면과 남에게 알리는 값에 옮긴다 */
  useEffect(() => { gunNow.current = myGun; game.current?.setGun(myGun); }, [myGun, ready]);
  // 레벨이 모자란 낚시터(2026-12-21) — 예전엔 닻 내리기 · 던지기 단추가 그대로 나와, 닻을 내리고 던져야 'Lv.36부터'를 알았다. 항해 중에 미리 말하고 닻을 안 내린다
  const locked = !!spot && level < spot.minLevel, lockedRef = useRef(locked); lockedRef.current = locked;
  /* 물고기 떼 소식 — 떼는 시계로 정해져 모두에게 같은 곳에 뜨는데, 그 낚시터에 가 있어야만 알 수 있었다. 10분 칸이 바뀔 때 한 번, 항해 중일 때만 알린다(2026-12-23) */
  const levelRef = useRef(level), schoolSaid = useRef(-1); levelRef.current = level;
  useEffect(() => {
    if (!ready) return; const id = window.setInterval(() => {
      const h = hud.current; if (!h || h.mode !== "sail" || h.round.phase !== "idle") return;
      const now = gameNow(), slot = schoolSlot(now); if (schoolSaid.current === slot) return; if (document.querySelector(".voy-toast, .voy-sheet")) return; schoolSaid.current = slot;
      const line = schoolLine(schoolsNow(now, h, (p) => (LEVELS.get(p.key) ?? 1) <= levelRef.current), h.place); if (line) say(line);
    }, 6000); return () => window.clearInterval(id);
  }, [ready, say]);
  const today = kstDate(gameNow()), night = lightNight(gameNow());
  // 만든 미끼(가게의 미끼 만들기) — 골랐고 여기서 던질 수 있으면 그 단계의 산 미끼로 뽑고, 횟수 · 덤만 만든 미끼에서
  const craft = st && fs && spot ? craftInUse(st, fs, spot, "float", craftPick, today, night) : null;
  const pick = craft ? craftAsBait(craft) : fs && spot ? currentBait(fs, spot, bait, 1, today) : null, useBait = pick?.bait ?? BAITS[0], left = craft && st ? craftLeft(st, craft.key) : fs ? baitStock(fs, useBait.key, today) : 0;
  const blocked = duelK === "count" ? "시작하면 던져요" /* 셈 동안 먼저 던지면 3초를 앞서 간다(2026-12-21 싱크) */ : !fs || !spot ? "낚시터에 닿으면 낚시할 수 있어요" : level < spot.minLevel ? `${josa(spot.name, "은/는")} 낚시 Lv.${spot.minLevel}부터 낚을 수 있어요` : craft && st ? castBlockCraft(st, fs, spot, "float", craft.key, today, night) : castBlock(fs, spot, "float", useBait.key, today, night);
  /** 못 던지는 까닭이 미끼뿐인가(2026-12-30, README 10.136) — 그때는 큰 단추가 회색으로 죽는 대신 미끼 고르기가 된다 */
  const dry = !!blocked && !!fs && !!spot && duelK !== "count" && level >= spot.minLevel && left <= 0;

  /* 결과 창을 닫은 뒤에 들어간 토벌(late, 2026-12-21) — 그때 하던 낚시 판을 덮지 않게 맡겨 두었다가, 낚시 자리에서 쉬는 때 끌어올린다 */
  const lateCrown = useRef<{ b: Parameters<typeof bossCatch>[0]; note: string } | null>(null), [crownTick, setCrownTick] = useState(0);
  const caught = useCallback((b: Parameters<typeof bossCatch>[0], note: string, late = false) => {
    if (late) { lateCrown.current = { b, note }; setCrownTick((n) => n + 1); return; }
    const g = game.current, c = bossCatch(b); bossLive.current = false; setBossNote(note); fishRef.current = c; setFish(c); setResult(null); setLostWhy(null); if (!g) return; g.target(prey(c), 0); g.setRound({ ...idleRound(), phase: "landed", quality: 1 });
  }, []);
  const R = useRaid({ act, who, couple: !!coupleId, say, onCaught: caught });
  /* 주인과의 겨루기(2026-12-22) — 예전엔 옛 낚시 화면의 판(BossRaidGame)을 바다 위에 덮어 띄웠다. 이제 주인이 줄에 걸리고 물고기처럼 릴로 겨룬다(규칙 lib/bossreel · 화면 useBossReel). 정산은 useRaid 그대로 */
  const BR = useBossReel({ game, raid: R.raid, gear: bossGear, onEnd: R.end, onClose: R.close,
    begin: (c, line) => { bossLive.current = true; setBossNote(null); setLostWhy(null); setResult(null); setDuelScored(false); fishRef.current = c; setFish(c); game.current?.target(prey(c), line); },
    leave: (why, keep) => { bossLive.current = false; if (keep) return; /* 판이 이미 다른 길로 넘어갔다 — 줄 끝은 건드리지 않는다 */ fishRef.current = null; setFish(null); game.current?.target(null); if (why) setLostWhy(why); } });
  const raidKey = R.raid?.key ?? null; useEffect(() => { raidNow.current = raidKey; }, [raidKey]);
  // 함께 끌어올리기 — 상대를 돕는 창이 떠 있는 동안은 덮는 창과 똑같이 바다를 멈추고 내 조작을 막는다(대결 중엔 끼어들지 않는다)
  const masked = shop || asking || pond || bossSheet || !!fishList || R.opening || BR.landing /* 토벌을 저장하는 동안 — 겨루는 동안은 바다가 돈다 */ || !!letter, idle = seen.mode === "sail" || seen.phase === "idle" || seen.phase === "lost" || (seen.phase === "landed" && !!result);
  const C = useCoop({ coupleId, who, ready: ready && idle && !masked && !sheet && !coach && !busy && !glDown && !noGl && !dueling && !duelDone && !isNewcomer(st!, who), rootRef: shell, say }), covered = masked || C.helping;
  useEffect(() => { coopRef.current = { ask: (dist) => { if (!duelingRef.current && !bossLive.current) C.ask(dist); }, lost: C.lost }; }); /* 주인과 겨루는 판에도 받쳐 달라고 하지 않는다 — 주인은 '둘이 함께'가 체력을 나눠 깎는 것이다 */
  useEffect(() => { const k = lateCrown.current; if (!k || seen.mode !== "fish" || seen.phase !== "idle" || covered || busy || fish || !game.current) return; lateCrown.current = null; queueMicrotask(() => caught(k.b, k.note)); }, [crownTick, seen.mode, seen.phase, covered, busy, fish, caught, gen]);
  useEffect(() => { if (!C.helping) return; if (!game.current?.following()) game.current?.autoSail(false); game.current?.helm({ steer: 0, gas: 0, boost: false }); }, [C.helping]);
  /* 대포 — 주인과 겨루는 판 · 받쳐 주는 중 · 이무기의 못에서는 쏘지도 맞지도 않는다(도전 횟수 · 저장이 걸린 판을 남이 끊지 못하게) */
  const gunGuard = !!raidKey || !!T.view || C.helping || pond || R.opening || BR.landing; useEffect(() => { guardRef.current = gunGuard; game.current?.setGunGuard(gunGuard); }, [gunGuard]);
  const covers = masked || !!sheet || !!raidKey || C.helping || !!result; useEffect(() => { hiddenSea.current = covers; }, [covers]);
  const mate = st && C.partner.present ? JSON.stringify(mateLook(st, who)) : "", crewAct = C.act, calm = idle || seen.phase === "landed";
  // 상대의 몸은 쉬는 때 미리 짓는다 — 찌를 보고 있거나 힘겨루는 중에 지으면 한 프레임이 멈춘다
  useEffect(() => { if (calm || crewAct) game.current?.crew(mate ? (JSON.parse(mate) as Outfit) : null, crewAct); }, [mate, crewAct, calm, ready, gen]);

  /* 돌려 던지기(2026-12-19) — 누른 채 손가락을 빙글빙글 돌리다 휙 튕기며 놓는다. 손가락 자취(trace)는 던지기 단추가 잡고, 칸마다 돌리기 상태를 센다(lib/fishing 의 traceTick) */
  // 칸은 33ms 시계로 — 화면 그리기(rAF)가 느려져도(저전력 · 숨은 창) 돌리기 빠르기를 제대로 잰다(예전 낚시 화면과 같다)
  const trace = useRef<CastTrace | null>(null), spin = useRef<CastSpin>(startSpin()), keySpin = useRef(false), keyReel = useRef(false), castRaf = useRef(0), castAt = useRef(0);
  /** 던지기를 시작한 손가락(2026-12-21) — 다른 손가락이 단추를 눌렀다 떼도 그 손가락의 자취가 섞이거나 던지기가 먼저 풀리지 않게 */
  const castPtr = useRef(-1);
  /** 이번 판 미끼 저장(2026-12-21) — 미끼를 못 쓴 판의 물고기는 담거나 팔지 않는다(예전엔 저장이 늦게 실패하면 미끼 없이 담겼다) */
  const castPaid = useRef<{ c: FishCatch; paid: Promise<boolean> } | null>(null);
  const castStop = () => { window.clearInterval(castRaf.current); castRaf.current = 0; };
  const castTick = () => { const now = performance.now(), el = Math.max(0, (now - castAt.current) / 1000), g = game.current, r = g?.round(), tr = trace.current; castAt.current = now; if (!g || !r || r.phase !== "power" || !tr) { castStop(); return; }
    spin.current = traceTick(tr, spin.current, el, now, keySpin.current ? el * 2.6 * Math.PI * 2 : undefined); g.setRound({ ...r, power: spin.current.energy }); };
  useEffect(() => () => window.clearInterval(castRaf.current), []);
  const reelGame = useCallback(() => game.current, []);
  const press = (key = false) => {
    const g = game.current, r = g?.round(); if (!g || !r || busy || sheet || covered) return;
    if (duelRef.current.duel.state.k === "count") return;
    if (r.phase === "idle") { if (blocked) { haptic(12); return; } /* 이유는 화면 아래 안내 줄이 이미 말한다 — 알림까지 띄우면 같은 말이 두 번 떴다(2026-12-21) */ const now = performance.now(); trace.current = startTrace(now); spin.current = startSpin(); keySpin.current = key; g.setRound(charge(r)); castStop(); castAt.current = now; castRaf.current = window.setInterval(castTick, 33); return; }
    if ((r.phase === "wait" || r.phase === "bite") && fishRef.current && st) { const sp = spot ?? spotRef.current; if (sp) g.setRound(strike(r, fishRef.current, withMasteryLuck(gearStats(st, fishingOf(st), gameNow()), st, sp.key), reelOf(st))); return; }
    if (r.phase === "fight" && key) { keyReel.current = true; g.hold(true); } // 손가락은 릴 다이얼(ReelDial)이 감는다
    if (r.phase === "lost" && r.t > 0.6) again();
  };
  const lift = () => {
    const g = game.current, r = g?.round(); if (!g || !r) return; if (keyReel.current) { keyReel.current = false; g.hold(false); }
    if (r.phase !== "power" || !st || !fs || !spot) return; C.clear(); castStop();
    const thrown = traceRelease(trace.current ?? startTrace(performance.now()), spin.current, performance.now(), keySpin.current); trace.current = null; const flick = keySpin.current ? Math.min(thrown.flick, VOY_KEY_FLICK) : thrown.flick; // keySpin 은 다음 누르기가 다시 정한다
    const t = gameNow(), eff = withMasteryLuck(gearStats(st, fs, t), st, spot.key), seed = Math.floor(Math.random() * 2 ** 31), moment = { time: fishTimeOf(t), wx: gameWxAt(t), moon: moonMomentOf(t) };
    const ck = craft?.key ?? null, fx = craftEffects(ck, { spot, method: "float", when: moment }); setRoundCraft(ck);
    const next = release(r, { rod: fs.rod, power: eff.power, aim: g.aim(), seed, waitScale: tideEffect(spot.water, moment.moon).wait * (hud.current?.school ? 0.7 : 1) * fx.wait, spin: thrown.spin, flick });
    const base = rollCatch(spot, eff.luck, next.score, seed, { bait: baitIndex(useBait.key), method: "float", junk: true, depthM: seaDepthM(spot.key), when: moment, size: fx.size, avoid: streak.current.n >= STREAK_MAX ? streak.current.family : undefined, eventDone: eventDone(st) }); castScore.current = next.score;
    const c = isEventFamily(base.family) ? base : rollSpecial(st, specialCtx(seed, t, fx.special)) ?? base; // 유리병 편지 · 보물 — 물고기 뽑기와 따로 뽑는다(이벤트 물고기는 덮지 않는다)
    if (!c.junk && !c.special) streak.current = c.family === streak.current.family ? { family: c.family, n: streak.current.n + 1 } : { family: c.family, n: 1 };
    fishRef.current = c; spotRef.current = spot; setFish(c); setResult(null); setLostWhy(null); haptic(next.score > 0.92 ? [20, 30, 60] : 20); { const word = castRating(next.score, thrown.spin.turns, castBoost(thrown.spin, flick)); if (next.kick) say(`${word} ${next.meters}m`, true); else if (next.score > 0.6) say(`${word} ${next.meters}m`); }
    lineRef.current = eff.line; g.target(prey(c), eff.line); g.setRound(next);
    // 되돌리기는 지금 장면(game.current)에 — 저장이 도는 사이 장면을 새로 지었으면 잡아 둔 g 는 이미 치운 장면이었다(2026-12-21)
    const key = useBait.key, sp = spot; const paid = act((x) => kicked(ck ? spendCraft(x, sp, "float", ck, kstDate(t), next.meters, night) : spendBait(x, sp, "float", key, kstDate(t), next.meters, night), next.kick, t)).then((x) => { const h = game.current; if (!x?.ok && alive.current && fishRef.current === c && h && h.round().seed === seed) { fishRef.current = null; setFish(null); h.setRound({ ...h.round(), phase: "idle", t: 0 }); say(x && "reason" in x && x.reason ? `${x.reason} · 이번 던지기는 없던 일이 됐어요` : "미끼를 저장하지 못해 이번 던지기를 되돌렸어요. 다시 던져 주세요"); /* 예전엔 말없이 처음으로 돌아갔다(2026-12-21) */ } return !!x?.ok; }, () => false);
    castPaid.current = { c, paid };
    // 퍼펙트 바나나킥 자랑 — 미끼 저장이 들어간 던지기만(되돌린 던지기는 없던 일). 대결 중엔 상대 화면을 덮지 않게 보내지 않는다
    if (isPerfectKick(next.score, thrown.spin.turns, castBoost(thrown.spin, flick)) && !dueling) void paid.then((ok) => { if (ok && alive.current) bragRef.current(KICK_BRAG); });
  };
  const castUp = (e: RPointerEvent<HTMLButtonElement>) => { if (e.pointerId !== castPtr.current) return; castPtr.current = -1; lift(); };
  /** 손가락을 시스템이 가져갔다(아이폰 가장자리 쓸기 · 알림 끌어내리기) — 던지지 않고 처음으로. 예전엔 그 자리에서 힘이 반쯤 찬 채 던졌다(2026-12-21) */
  const castCancel = (e: RPointerEvent<HTMLButtonElement>) => { if (e.pointerId !== castPtr.current) return; castPtr.current = -1; castStop(); trace.current = null; const g = game.current, r = g?.round(); if (g && r?.phase === "power") g.setRound({ ...r, phase: "idle", power: 0, t: 0 }); };
  const againAt = useRef(0);
  useEffect(() => { sunkRef.current = () => again(); }); /* 낚시 중 대포에 가라앉으면 — 장면이 닻을 올렸고, 여기서 잡던 물고기 · 결과 창을 치운다(다시 던지기와 같은 정리) */
  const again = () => { const g = game.current; if (!g) return; againAt.current = performance.now(); C.clear(); fishRef.current = null; setFish(null); setResult(null); setLostWhy(null); setBossNote(null); setDuelScored(false); g.target(null); g.setRound({ ...g.round(), phase: "idle", t: 0, fight: null }); };
  /* 대결 셈(3 · 2 · 1)에 들어가면 대결 전 미리 던져 둔 찌 · 물고기를 비워 공정하게 시작한다 */
  useEffect(() => {
    if (duelK !== "count") return;
    castStop(); trace.current = null; castPtr.current = -1;
    const g = game.current; if (g && g.round().phase !== "idle") again();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 셈에 들어서는 순간 한 번만
  }, [duelK]);
  const settled = (r: FishResult | null, c: FishCatch, t: number, kept: boolean) => {
    if (!r?.ok || c.special) return; const name = c.junk ? junkOf(c.junk)?.name ?? "쓰레기" : catchName(c);
    noteFishLog(fishLogKey(r.state.seed, who), kstDate(t), { t, name, art: artOf(c), cm: c.junk ? undefined : c.cm, out: r.outcome === "special" ? "sold" : r.outcome, coins: r.coins + (r.sizeCoins ?? 0), grade: GRADES.indexOf(c.grade) });
    void submitFishCatch(myName.trim() || readFishNick(), name, GRADES.indexOf(c.grade), c.stage, quality, perfect, kept, !!c.junk, c.junk || c.boss ? null : c.family, c.junk || c.boss ? null : c.cm ?? null).catch(() => null);
  };
  const trophy = (r: FishResult, c: FishCatch, t: number): FishResult => { const n = noteTrophy(r, c, { who, by: myName.trim() || readFishNick(), spot: spot?.key ?? "", day: kstDate(t) }); return n.ok && !c.junk ? { ...n, state: seasonAdd(n.state, t, { landed: 1 }, { kind: c.family }) } : n; };
  const specialCtx = (seed: number, t: number, lure = 1): SpecialCtx => ({ who, couple: !!coupleId, spot: spot ?? SPOTS[0], method: "float", seed, now: t, today: kstDate(t), cast: castScore.current, lure });
  const eff = st && fs && spot ? withMasteryLuck(gearStats(st, fs, gameNow()), st, spot.key) : null, chance = fish?.boss ? 1 : fish && eff && !fish.junk && !fish.special ? pinCapture(fish.family, coopChance(captureChance(eff.catch, fish.difficulty, quality, perfect, "float", spot ? craftEffects(roundCraft, { spot, method: "float" }).capture : 0, fish.family), C.helped)) : 0, full = fish && st && !fish.junk && !fish.special ? storeBlock(st, fish) : null;
  /* 수조가 찼을 때 '한 마리 보내고 담기'(2026-12-18 사용자: "여기에서는 낚시한 뒤에 수조에 담는 플로우가 없어졌어 팔기만있고") — 낚시 화면과 같은 tryStoreSwap.
     담기에 실패하면 아무도 떠나지 않는다. 왕관(주인) 물고기는 고를 수 없다 */
  const [swapOpen, setSwapOpen] = useState(false);
  const aqNow = st ? aquaOf(st) : null, netLeft = aqNow ? Math.max(0, NET_MAX - (aqNow.net?.length ?? 0)) : 0;
  const tankFish = aqNow ? [...aqNow.fish].filter((f) => !f.crown).sort((a, b) => GRADES.indexOf(familyOf(a.family)?.finals[0].grade ?? "흔함") - GRADES.indexOf(familyOf(b.family)?.finals[0].grade ?? "흔함") || a.stage - b.stage) : [];
  useEffect(() => { if (!fish || result) setSwapOpen(false); }, [fish, result]);
  const finish = async (how: "store" | "net" | "sell" | "junk" | "open" | "swap", releaseId?: number): Promise<boolean> => {
    const c = fish; if (!c || busy || result) return false; setBusy(true);
    const bill = castPaid.current?.c === c ? castPaid.current.paid : null; if (bill && !(await bill)) { if (alive.current) { setBusy(false); again(); } return false; } // 미끼를 못 쓴 판(저장 실패는 이미 알렸다)
    const t = gameNow(), roll = Math.random(), p = chance, me = C.helped ? { ...by, helped: true } : by; C.keep(); /* 받쳐 준 몫 — 경험치 +1/4(COOP_HELP_XP) */
    const r = await act((x) => (how === "open" ? landSpecial(x, c, specialCtx(Math.floor(t) % 2147483647, t)) : how === "junk" ? haulJunk(x, c, kstDate(t)) : trophy(how === "sell" ? sellCatch(x, c, kstDate(t), me) : how === "net" ? tryNet(x, c, p, roll, t, kstDate(t), me) : how === "swap" && releaseId !== undefined ? tryStoreSwap(x, c, releaseId, p, roll, t, kstDate(t), me) : tryStore(x, c, p, roll, t, kstDate(t), me), c, t)), c); // 같은 물고기는 응답을 잃고 다시 눌러도 한 번만(lib/islandact)
    if (!alive.current) return !!r?.ok; setBusy(false); if (!r?.ok) return false; const kept = r.outcome === "stored" || r.outcome === "netted"; settled(r, c, t, kept); { const rb = recordBragOf(c, r.sizeNote), k = duelRef.current.duel.state.k; if (rb && k !== "play" && k !== "end") bragRef.current(rb); } /* 새 크기 기록 자랑(대결 중엔 보내지 않는다) */ nextStop.current = openedSpots(fishingOf(r.state).level, r.levelUp).at(-1)?.key ?? nextStop.current; haptic(kept ? [40, 40, 40, 40, 160] : 30);
    // 대결 중엔 팔기 · 담기 한 번으로 바로 다음 던지기로 돌아간다(90초 타임어택에서 '한 번 더' 클릭 손실 제거 — 편지만 예외)
    const dkNow = duelRef.current.duel.state.k;
    if ((dkNow === "play" || dkNow === "end") && !c.special) {
      say(r.outcome === "stored" ? "수조에 담았어요!" : r.outcome === "netted" ? "대기 그물에 두었어요" : r.outcome === "slipped" ? `미끄러졌어요 · 하트 ${r.coins}` : r.outcome === "sold" ? `하트 ${r.coins.toLocaleString()}에 팔았어요` : "치웠어요");
      again(); return true;
    }
    setResult(r); return true;
  };

  // ── 앞바다의 주인 · 떠다니는 유리병 · 이무기의 못(lib/voyagemeet)
  const met = st ? metBoss(st, seen.place, who, today) : null, out = useMemo(() => (st ? bossesOut(st, who, today) : []), [st, who, today]), outKey = out.map((o) => o.met.boss.key).join("|");
  useEffect(() => { game.current?.setBosses(out.map((o) => ({ place: o.place, key: o.met.boss.key, name: o.met.boss.name, family: o.met.boss.family, species: o.met.boss.species, len: bossLength(o.met.boss.cm) })));
    // 나와 있는 주인이 바뀔 때만 다시 넘긴다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outKey, ready, gen]);
  useEffect(() => {
    const look = () => { const g = game.current, s = fresh()?.state; if (!g || !s) return; const b = floatingBottle(s, whoRef.current, !!coupleId, gameNow()); if (!b) { afloat.current = null; g.setBottle(null); return; }
      if (afloat.current?.id !== b.id) { const p = bottleSpot(b.id, g.sail()); if (!p) return; afloat.current = { id: b.id, ...p }; tell("바다에 유리병이 떠 있어요 · 작은 지도의 분홍 점", true); } g.setBottle(afloat.current); };
    const first = window.setTimeout(look, 2500), id = window.setInterval(look, 60_000); return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, [ready, gen, fresh, coupleId, tell]);
  const startRaid = () => { const b = met?.boss; setBossSheet(false); if (!b || !st || !fs || met?.why || seen.phase !== "idle") return; const eff = withMasteryLuck(gearStats(st, fs, gameNow()), st, b.spot); bossGear.current = { eff, reel: reelOf(st) }; R.open(b, eff); };
  const gate = imugiVisible() && seen.place === IMUGI_GATE, hooked = !!st && !!imugiPending(st, who);

  // ── 조작: 왼쪽 동그라미(키 · 속도) · 화면 끌기(둘러보기 / 겨누기 / 낚싯대 눕히기)
  const stick = useRef<{ id: number; x: number; y: number } | null>(null), drag = useRef<{ id: number; x: number; y: number; x0: number; y0: number; at: number; struck: boolean } | null>(null);
  const steer = (x: number, y: number) => { const d = Math.hypot(x, y), k = d > 1 ? 1 / d : 1, sx = x * k, sy = y * k, n = el.current.knob; if (n) n.style.transform = `translate(${sx * 42}px, ${sy * 42}px)`; const a = Math.abs(sx) < 0.12 ? 0 : (Math.abs(sx) - 0.12) / 0.88 * Math.sign(sx); game.current?.helm({ steer: a, gas: d < 0.14 ? 0 : sy > 0.55 ? -Math.min(1, (sy - 0.55) * 2.4) : Math.min(1, 0.35 + d * 0.75) }); };
  const stickOn = { onPointerDown: (e: RPointerEvent<HTMLDivElement>) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); const b = e.currentTarget.getBoundingClientRect(); stick.current = { id: e.pointerId, x: b.left + b.width / 2, y: b.top + b.height / 2 }; steer((e.clientX - stick.current.x) / 48, (e.clientY - stick.current.y) / 48); }, onPointerMove: (e: RPointerEvent<HTMLDivElement>) => { const s = stick.current; if (s?.id === e.pointerId) steer((e.clientX - s.x) / 48, (e.clientY - s.y) / 48); }, onPointerUp: () => { stick.current = null; steer(0, 0); }, onPointerCancel: () => { stick.current = null; steer(0, 0); }, onLostPointerCapture: () => { if (stick.current) { stick.current = null; steer(0, 0); } } };
  const boostOn = { onPointerDown: (e: RPointerEvent<HTMLButtonElement>) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); game.current?.helm({ boost: true }); haptic(16); }, onPointerUp: () => game.current?.helm({ boost: false }), onPointerCancel: () => game.current?.helm({ boost: false }), onLostPointerCapture: () => game.current?.helm({ boost: false }) };
  const sceneOn = {
    onPointerDown: (e: RPointerEvent<HTMLDivElement>) => {
      const bite = seen.mode === "fish" && game.current?.round().phase === "bite"; if (bite) press();
      if (bite) { drag.current = null; return; } /* 입질은 손가락이 이미 닿아 있거나 포인터가 꼬였어도 무조건 바로 챔질 */
      if (drag.current && e.currentTarget.hasPointerCapture?.(drag.current.id)) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 합성 · 종료 포인터 */ }
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), struck: false }; /* 기다리는 동안은 손을 뗄 때 톡이었는지 본다(sceneTapStrikes) */
    },
    onPointerMove: (e: RPointerEvent<HTMLDivElement>) => { const d = drag.current; if (d?.id !== e.pointerId) return; const g = game.current; g?.look(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; },
    onPointerUp: (e: RPointerEvent<HTMLDivElement>) => {
      const d = drag.current; if (d?.id !== e.pointerId) return; drag.current = null;
      const p = game.current?.round().phase;
      if (!d.struck && seen.mode === "fish" && p === "bite") { press(); return; }
      if (!d.struck && seen.mode === "fish" && p && sceneTapStrikes(p, Math.hypot(e.clientX - d.x0, e.clientY - d.y0), performance.now() - d.at)) press();
    },
    onPointerCancel: () => { drag.current = null; },
    onLostPointerCapture: () => { drag.current = null; },
  };
  // 가게 · 레이드처럼 화면을 다 덮는 창이 열린 동안은 바다를 안 그린다(폰 발열)
  useEffect(() => { game.current?.pause(covered); }, [covered, ready, gen]);
  // 배 고르기를 연 채 장면을 새로 지었으면 둘러보기 · 고르던 배를 다시 건다(새 장면은 늘 항해 화면 · 내 배로 시작한다)
  useEffect(() => { if (sheet !== "boats" || !tryBoat) return; game.current?.showcase(true); game.current?.setBoat(tryBoat); }, [gen]); // eslint-disable-line react-hooks/exhaustive-deps -- 새로 지었을 때만
  const looks = st ? wornLooks(st, who) : null, bobber = looks?.bobber.color ?? "#e6242d", cord = looks?.line.color ?? "#ffffff"; useEffect(() => { game.current?.tackle(bobber, cord); }, [bobber, cord, ready, gen]);
  const openShop = () => { if (!game.current?.following()) game.current?.autoSail(false); /* 가게를 보는 동안 배가 혼자 떠나지 않게 — 창을 여는 것만으로는 자동 항해가 안 꺼진다 */ game.current?.helm({ steer: 0, gas: 0, boost: false }); setToast(null); setShop(true); }, todo = fs ? fs.points + claimableGoals(fs, today) : 0;
  /* 신청을 보내지도 받지도 못하는 때 — 대결 · 주인 · 줄을 드리운 동안 · 옷장과 배 고르기 */
  const crewStop = Boolean(R.raid) || (duelK !== "idle" && duelK !== "done") || C.helping || pond || sheet === "wear" || sheet === "boats" || seen.phase === "fight" || seen.phase === "fly" || seen.phase === "bite"; useEffect(() => { crewBusy.current = crewStop; }, [crewStop]);
  const seated = !!ride && !ride.drive, crewAsk = crewK === "asking" || crewK === "asked";
  const coachOn = coach && !duelAsk && !dueling && !duelDone && !crewAsk; // 대결 신청(15초)이 오면 비켜 있다가 끝나면 다시 뜬다 — 신청 칸이 설명 뒤에 깔려 못 보고 지나갔다(2026-12-30). 안 보이는 동안엔 키보드도 막지 않는다
  const fishCoachOn = fishCoach && !coach && seen.mode === "fish" && seen.phase === "idle" && !covered && !dueling && !duelDone && !duelAsk; /* 대결 · 받쳐 주는 중엔 안 띄운다(시간이 가는 판을 가린다). 결과 창도 가리지 않는다 — 닫은 뒤에 띄운다 */
  const live = useRef({ press, lift, seen, sheet, coach: coachOn || fishCoachOn, covered }); useEffect(() => { live.current = { press, lift, seen, sheet, coach: coachOn || fishCoachOn, covered }; });
  useEffect(() => {
    let space = false; // 스페이스를 누른 채 창을 떠나면(blur) keyup 이 안 온다 — 그때 뗀 것으로(2026-12-21, 예전엔 릴이 계속 감기고 장면은 잡은 채로 남았다)
    const keys = new Set<string>(), apply = () => { const g = game.current; if (!g) return; const has = (...k: string[]) => k.some((x) => keys.has(x)), x = (has("ArrowRight", "d", "ㅇ") ? 1 : 0) - (has("ArrowLeft", "a", "ㅁ") ? 1 : 0); if (live.current.seen.mode === "fish") { g.lean(x); return; } g.helm({ steer: x, gas: has("ArrowUp", "w", "ㅈ") ? 1 : has("ArrowDown", "s", "ㄴ") ? -1 : 0, boost: has("Shift") }); };
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && t.matches("input, textarea, button.voy-text");
    const down = (e: KeyboardEvent) => { const L = live.current; if (L.sheet || L.coach || L.covered || typing(e.target)) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === " ") { e.preventDefault(); if (e.repeat) return; if (L.seen.mode === "fish") { space = true; L.press(true); } else if (L.seen.canAnchor) drop(); return; } if ((k === "f" || k === "ㄹ" || e.code === "KeyF") && L.seen.mode === "sail") { if (!e.repeat) fireGun(); return; } if (/^Arrow|^[wasd]$|^[ㅈㅁㄴㅇ]$|^Shift$/.test(k)) { e.preventDefault(); keys.add(k); apply(); } };
    const up = (e: KeyboardEvent) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === " ") { space = false; if (live.current.seen.mode === "fish") live.current.lift(); return; } if (keys.delete(k)) apply(); }, blur = () => { if (keys.size) { keys.clear(); apply(); } if (space) { space = false; if (keyReel.current) { keyReel.current = false; game.current?.hold(false); } } }; // 릴만 푼다 — 모으던 던지기는 던지지 않는다(미끼가 나가지 않게)
    const dropDrag = () => { drag.current = null; };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", blur); window.addEventListener("blur", dropDrag); return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); window.removeEventListener("blur", dropDrag); };
    // drop 은 ref 만 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function drop() { const g = game.current; if (!g || lockedRef.current) return; if (g.anchor()) { haptic([30, 40, 60]); void saveTrip(); } }
  /** 대결 — 항해 중이면 그 자리에 바로 닻을 내리고(낚시터 안 · 레벨 충족) 신청 · 받기 */
  function duelAnchor(): boolean { const g = game.current, h = hud.current; if (!g || !h || lockedRef.current) return false; if (h.mode === "fish") return true; if (!fishSpotAt(h.x, h.z) || !g.anchor(true)) return false; haptic([30, 40, 60]); void saveTrip(); return true; }
  function askDuel(t: string) { if (bossLive.current) { say("주인과 겨루는 중엔 대결할 수 없어요"); return; } if (lockedRef.current && spot) { say(`${josa(spot.name, "은/는")} 낚시 Lv.${spot.minLevel}부터 대결할 수 있어요`); return; } if (!duelNear(t)) { say("같은 낚시터 안에서 대결할 수 있어요"); return; } if (!D.duel.canAsk(t, seaNow())) { const w = D.canAskLeft(t); say(w > 0 ? `${w}초 뒤에 다시 신청할 수 있어요` : "조금 뒤에 다시 신청할 수 있어요"); return; } if (!duelAnchor()) { say("같은 낚시터 안에서 대결할 수 있어요"); return; } if (D.ask(t)) haptic(14); else say("조금 뒤에 다시 신청할 수 있어요"); }
  const news = catchNews(result, level);
  // 새 낚시터가 열렸으면 닻을 올릴 때 그리로 물길을 놓는다
  const duelLive = duelK === "linking" || duelK === "count" || duelK === "play" || duelK === "end"; // 이때 닻을 올리면 대결이 무효로 끝난다
  const sailSafe = async () => { if (duelLive && !(await ask({ message: "닻을 올리면 대결이 끝나요", detail: duelK === "end" ? "시간이 끝나 지금 점수로 결과를 내요" /* 90초를 채운 뒤엔 무효가 아니다(2026-12-21) */ : "이번 대결은 무효가 돼요. 계속 낚으려면 '계속 낚기'를 눌러요", confirmText: "닻 올리기", cancelText: "계속 낚기", danger: true }))) return; sailOn(); };
  const quitDuelAsk = () => ask({ message: "대결을 그만둘까요?", detail: "이번 대결은 무효가 돼요. 계속 겨루려면 '계속 겨루기'를 눌러요", confirmText: "그만두기", cancelText: "계속 겨루기", danger: true });
  const rematchDuel = (peer: string) => { D.reset(); askDuel(peer); };
  const showFish = (v: "now" | "all") => { game.current?.helm({ steer: 0, gas: 0, boost: false }); setFishList(v); };
  /** 목록의 '이동' · '잡으러 가기' — 미끼를 갈고(있으면) 그 낚시터로 자동 항해 */
  const goSpot = (k: string, rec?: number) => {
    setFishList(null); const g = game.current; if (!g) return;
    if (rec !== undefined && fs && BAITS[rec] && baitStock(fs, BAITS[rec].key, today) > 0) { setBait(BAITS[rec].key); setCraftPick(null); }
    if (k === seen.place) return;
    if (seen.mode === "fish") { if (duelLive) { say("대결 중엔 다른 낚시터로 갈 수 없어요"); return; } sailOn(); }
    dropFollow(); g.course(k); if (g.autoSail(true)) { setAuto(true); say(`${placeOf(k)?.name ?? "그곳"}까지 자동으로 가요 · 조종하면 멈춰요`, true); }
  };
  /** 사람 따라가기 — 같은 사람을 다시 누르면 멈춘다. 닻을 내린 동안엔 못 따라간다(낚시를 끊지 않는다) */
  const followTo = (t: string) => {
    const g = game.current, p = seaMap.current.get(t); if (!g || !p) return;
    if (followRef.current === t) { g.follow(null); return; }
    if (seen.mode === "fish") { say("닻을 올리면 따라갈 수 있어요"); return; }
    /* 잠깐 끊긴 사람(lost)은 떠난 게 아니다 — 목록에서 빠질 때까지는 마지막 자리로 간다(돌아오면 그대로 이어 따라간다) */
    if (!g.follow(() => seaMap.current.get(t)?.track.shown ?? null)) { say("지금은 따라갈 수 없어요"); return; }
    followRef.current = t; setFollow(t); setAuto(true); haptic(16); setSheet(null); say(`${p.n}님을 따라가요 · 조종하면 멈춰요`, true);
  };
  const sailOn = () => { if (mateLine()) { say(`${peerName(ride?.t ?? "")}님이 줄을 드리우고 있어요 · 거두면 떠나요`); again(); return; } const dk = D.duel.state.k; if (dk !== "idle" && dk !== "done") D.quit(); else if (dk === "done") D.reset(); /* 결과 창을 닫고 떠난다 — 다음 신청이 막히지 않게 */ const to = nextStop.current; again(); game.current?.weigh(); if (to && placeOf(to)) { nextStop.current = null; game.current?.course(to); } };
  const open = (s: Exclude<Sheet, null>) => { const h = hud.current; if (h) setMapAt({ x: h.x, z: h.z, heading: h.heading }); if (s === "map") setMapSchools(h ? schoolsNow(gameNow(), h, (p) => (LEVELS.get(p.key) ?? 1) <= level) : []); game.current?.helm({ steer: 0, gas: 0, boost: false }); setTryBoat(voyage?.boat ?? "raft"); if (s === "boats") { game.current?.showcase(true); setYard("boat"); setTryGun(myGun); } if (s === "log" && logNew) { setLogNew(false); try { localStorage.setItem(LOG_SEEN_KEY, "1"); } catch { /* 다음에 다시 뜰 뿐이다 */ } } setSheet(s); };
  const shut = () => { game.current?.showcase(false); game.current?.tryGun(null); if (sheet === "boats" && voyage) { game.current?.setBoat(voyage.boat); boatNow.current = voyage.boat; /* 그리는 배와 몰고 · 알리는 배를 맞춘다 */ } setSheet(null); };
  /** 닫기 — 건진 물고기를 말없이 버리지 않는다. 판이 도는 중이면 먼저 묻는다(그동안 바다는 멈춘다). 바로 닫히면 true */
  const ask = async (o: Parameters<typeof confirmDialog>[0]) => { setAsking(true); try { return await confirmDialog(o); } finally { setAsking(false); } };
  const requestClose = (): boolean => {
    const p = game.current?.round().phase ?? "idle", c = fish; if (asking || busy || BR.landing) return false;
    if (BR.fighting) { void ask({ message: "지금 닫으면 주인과의 겨루기가 끝나요", detail: "지금까지 끌어온 만큼은 체력을 깎아요. 오늘 도전 한 번은 쓴 것으로 남아요.", confirmText: "끝내기", cancelText: "계속 겨루기" }).then((ok) => { if (ok) BR.stop(); }); return false; }
    if (seen.mode === "fish" && p === "landed" && c && !result) {
      if (c.junk || c.special) { void finish(c.junk ? "junk" : "open").then((ok) => { if (ok) onClose(); }); return false; /* 쓰레기는 묻지 않는다 — 수집함에 넣고 닫는다 */ }
      void ask({ message: c.boss ? "주인을 수조에 담지 않고 팔까요?" : "잡은 물고기를 팔고 닫을까요?", detail: c.boss ? "토벌 기록과 보상은 남아요. 수조에 담으려면 '계속 낚시'를 눌러 주세요." : "수조에 담으려면 '계속 낚시'를 눌러 주세요.", confirmText: "팔고 닫기", cancelText: "계속 낚시" }).then(async (ok) => { if (ok && (await finish("sell"))) onClose(); /* 저장이 안 됐으면 물고기를 들고 남는다 */ }); return false;
    }
    if (seen.mode === "fish" && (p === "fly" || p === "wait" || p === "bite" || p === "fight")) { void ask({ message: "지금 닫으면 이번 판은 끝나요", detail: "쓴 미끼는 돌아오지 않아요. 그동안 바다는 멈춰 있어요.", confirmText: "닫기", cancelText: "계속 낚시" }).then((ok) => { if (ok) onClose(); }); return false; }
    if (duelLive) { void ask({ message: "지금 닫으면 대결이 끝나요", detail: duelK === "end" ? "시간이 끝나 지금 점수로 결과를 내요." : "이번 대결은 무효가 돼요. 계속 겨루려면 '계속 겨루기'를 눌러 주세요.", confirmText: "닫기", cancelText: "계속 겨루기", danger: true }).then((ok) => { if (ok) onClose(); }); return false; }
    onClose(); return true;
  };
  // 뒤로 가기는 맨 위 창부터(2026-12-21) — 물고기 표 · 주인 · 편지 · 바꿔 담기 · 대결 결과를 연 채 뒤로 가면 바다 여행이 통째로 닫혔다
  useBackClose(() => { if (letter) { setLetter(null); return false; } if (fishList) { setFishList(null); return false; } if (bossSheet) { setBossSheet(false); return false; } if (swapOpen) { setSwapOpen(false); return false; } if (sheet) { shut(); return false; } if (D.duel.state.k === "done") { D.reset(); return false; } return requestClose(); });
  const sheetRef = useDialogFocus(!!sheet && !asking, shut);
  /* 커플 섬인데 내 계정을 아직 모르면 사지 않는다 — "me" 로 적히면 둘 다 가진 것이 된다(지금 부팅 순서로는 생기지 않는 경우, 안전장치) */
  const unknownMe = !!coupleId && !myUserId;
  const buy = async (key: string, own: boolean) => { if (!own && unknownMe) { say("계정을 확인하는 중이에요 · 잠시 뒤 다시 눌러 주세요"); return; } setBusy(true); const r = await act((x) => (own ? pickBoat(x, key, who) : buyBoat(x, key, who))); setBusy(false); if (r?.ok) { boatNow.current = key; game.current?.setBoat(key); game.current?.showcase(false); haptic([40, 40, 120]); say(own ? `${josa(boatOf(key).name, "으로/로")} 갈아탔어요` : `${boatOf(key).name} 진수!`, true); setSheet(null); } };
  const newcomer = !!st && isNewcomer(st, who), pickBody = async (b: Body) => { const r = await act((x) => dressUp(x, who, BARE[b])); if (r?.ok) { game.current?.setLook(BARE[b]); haptic(20); } return !!r?.ok; };
  const wear = async (o: Outfit, bought: boolean, body: boolean) => { const r = await act((x) => dressUp(x, who, o)); if (r?.ok) { haptic([30, 40, 90]); say(bought ? "내 옷장에 걸었어요!" : body ? "내 캐릭터로 정했어요!" : "새 차림이에요!", true); if (!bought && !body) setSheet(null); /* 캐릭터를 정했으면 이어서 옷을 입힌다 */ } return !!r?.ok; };
  const showBoat = (key: string) => { setTryBoat(key); game.current?.setBoat(key); haptic(12); };
  /* 대포 고르기(2026-12-23) — 배 고르기 창의 두 번째 칸. 고른 대포를 내 배에 얹어 가까이서 보여 주고, 사면 바로 단다 */
  const showYard = (y: "boat" | "gun") => { setYard(y); game.current?.tryGun(y === "gun" ? tryGun ?? myGun : null); if (y === "gun" && voyage) { setTryBoat(voyage.boat); game.current?.setBoat(voyage.boat); } haptic(12); };
  const showGun = (key: string) => { setTryGun(key); game.current?.tryGun(key); haptic(12); };
  const takeGun = async (key: string, own: boolean) => { if (!own && unknownMe) { say("계정을 확인하는 중이에요 · 잠시 뒤 다시 눌러 주세요"); return; } setBusy(true); const r = await act((x) => (own ? pickGun(x, key, who) : buyGun(x, key, who))); setBusy(false); if (r?.ok) { gunNow.current = key; game.current?.setGun(key); game.current?.tryGun(null); game.current?.showcase(false); haptic([40, 40, 120]); say(own ? `${josa(gunOf(key).name, "으로/로")} 바꿔 달았어요` : `${gunOf(key).name} 장착!`, true); setSheet(null); } };

  const stay = duelLive || seated; /* 이 화면이 닻을 올리지 않는다 */
  const nd = duelWatch && !ride && D.accept && duelK === "idle" && !sheet && !covered && !R.raid ? nearDuel.pick : null; /* '신청 받기'를 꺼 두면 화면 칩도 안 띄운다(시트 단추는 그대로) */
  const nc = crewWatch && V.accept && !sheet && !covered && !crewStop && nearCrew.t ? nearCrew : null, pair = !!nc && nd?.why === "ok" && nearCrew.ok.split(",").includes(nd.t);
  /* 같은 사람과 대결도 같이 타기도 되면 칩 하나를 둘로 나눈다 — 같은 이름의 칩을 나란히 두지 않는다 */
  const crewChip = ride && !(seated && seen.mode === "sail") ? <button type="button" className="voy-chip is-soft is-crew" aria-expanded={crewOpen} onClick={() => setCrewOpen((v) => !v)}><DuoIcon /><span className="voy-duel-n">{peerName(ride.t)}</span>님과 같이</button>
    : !nc || nd?.why === "ok" ? null : <button type="button" className="voy-chip is-duel is-crew-ask" onClick={() => askCrew(nc.t)}><span className="voy-duel-n">{nc.n}</span>님 배에 타기</button>;
  const duelChip = !nd ? null : pair ? <span className="voy-chip is-duel is-pair"><span className="voy-duel-n">{nd.n}</span><button type="button" onClick={() => askDuel(nd.t)} aria-label={`${nd.n}님에게 낚시 대결 신청`}>대결</button><button type="button" onClick={() => askCrew(nd.t)} aria-label={`${nd.n}님 배에 같이 타기`}>같이 타기</button></span> : nd.why === "ok"
    ? <button type="button" className="voy-chip is-duel" aria-label={`${nd.n}님에게 낚시 대결 신청`} onClick={() => askDuel(nd.t)}><span className="voy-duel-n">{nd.n}</span>님과 대결</button>
    : <button type="button" className="voy-chip is-soft is-duel-hint" onClick={() => open("sea")}>낚시터에서 <span className="voy-duel-n">{nd.n}</span>님과 대결</button>;
  const seaLabel = seaChip(meet, sea.state, sea.conn, sea.list.length); /* 내 자리가 방에 실린 뒤에만 사람 수를 말한다 */
  const raiders = meet && sea.state === "on" ? raidersAt(sea.list, seen.place) : 0; /* 이 낚시터에서 주인과 싸우는 다른 사람 */
  const phase = seen.phase, sailing = seen.mode === "sail", dest = seen.dest ? placeOf(seen.dest) : null, here = seen.place ? placeOf(seen.place) : null, B = boatOf(tryBoat ?? voyage?.boat), own = !!voyage?.boats.includes(B.key), why = st ? boatBlock(st, B.key, who) : null, taken = voyage ? cratesTaken(voyage, today).length : 0;
  const hint = duelK === "count" ? "" : phase === "idle" ? blocked ?? "던지기를 누른 채 빙글빙글 돌리다 휙 튕기며 놓아요" : phase === "power" ? (seen.full ? "지금 위로 휙! 놓아요" : "빙글빙글 고르게 돌려요 · 가득 차면 휙 튕기며 놓기") : phase === "fly" ? "" : phase === "wait" ? (dueling ? "입질이 오면 빨간 버튼이 떠요 · 그때 눌러요" : "찌가 쑥 잠길 때까지 기다려요") : phase === "bite" ? "지금 눌러요!" : phase === "fight" ? (seen.warn ? "" /* 파고들기 예고 · 파고들기는 다이얼 위 꼬리표가 말한다 */ : seen.hot ? "" /* 장력 경고도 다이얼 위 꼬리표가 말한다 — 여기서 또 띄우면 두 말풍선이 겹쳤다 */ : "" /* 처음 5초 안내도 다이얼 꼬리표로 옮겼다(2026-12-22) — 말풍선은 다이얼 위 40px 를 따로 차지해 주인공 다리를 덮었다 */) : "";

  /* 새 화면 — 항해 중 5초 동안 화면을 안 누르면 곁단추를 흐리게(누르면 바로 돌아온다). 낚시 중엔 하지 않는다 */
  useEffect(() => { const n = shell.current; if (!n || !sailing) return; let id = 0; const wake = () => { n.classList.remove("is-calm"); window.clearTimeout(id); id = window.setTimeout(() => n.classList.add("is-calm"), 5000); }; wake(); n.addEventListener("pointerdown", wake, true); return () => { window.clearTimeout(id); n.removeEventListener("pointerdown", wake, true); n.classList.remove("is-calm"); }; }, [sailing]);
  return (
    <div ref={shell} className={`aqua-shell voy-shell fixed inset-0 z-[90] ${C.helping ? "is-helping" : ""} ${T.view ? "is-tow" : ""} ${ride ? "is-aboard" : ""} ${dueling && !sailing ? "is-duel" : ""} is-look2 ${seen.mode === "fish" && (seen.phase === "fly" || seen.phase === "wait" || seen.phase === "bite" || seen.phase === "fight") ? "is-lineout" : ""}`}>
      <div ref={host} className="voy-stage" {...sceneOn} aria-label={sailing ? "바다 — 끌면 둘러봐요" : "낚시 — 누르면 낚싯대를 써요"} role="application" />
      <div className="voy-scrim" aria-hidden />
      <div className="voy-rush" ref={bind("rush")} aria-hidden />
      {!ready && <div className="voy-load">{loaded && loadFailed ? <><p role="status">섬을 불러오지 못했어요. 연결을 확인해 주세요</p><ActionButton main onClick={reload}>다시 불러오기</ActionButton></> /* 연결 탓을 '섬 없음'으로 말하지 않는다(2026-12-18 리뷰) */ : <><p role="status">{loaded ? "섬을 먼저 만들어 주세요. 배와 물고기는 섬의 하트를 같이 써요" : "바다로 나가는 중…"}</p>{loaded && <ActionButton main onClick={onOpenIsland}>우리 섬으로 가기</ActionButton>}</>}</div>}
      {noGl ? <div className="voy-load is-over"><p role="status">이 기기에서는 3D 바다를 열 수 없어요. 그림으로 하는 낚시는 할 수 있어요. 레벨 · 장비 · 물고기는 똑같이 이어져요</p><ActionButton main onClick={onOldFishing}>그림 낚시로 열기</ActionButton></div>
        : glDown ? <div className="voy-load is-over"><p role="status">{glDown === "stuck" ? "그래픽 연결이 자꾸 끊겨요. 지금 자리는 그대로 있어요" : "화면을 다시 그리는 중이에요…"}</p>{glDown === "stuck" && <ActionButton main onClick={() => { rebuilt.current = []; setGen((n) => n + 1); }}>다시 열기</ActionButton>}</div> : null}
      <header className="voy-top">
        <div className="voy-chips" ref={chipsRef}><span className="voy-chip"><Coin /> {(st?.coins ?? 0).toLocaleString()}</span>{clock && <span className={`voy-chip is-soft is-clock ${C.partner.present ? "is-duo" : ""}`}>{clock}{C.partner.present && <i role="img" aria-label="상대도 바다에 있어요"><DuoIcon /></i>}</span>}{ready && sheet !== "wear" && <button type="button" className={`voy-chip is-soft is-sea ${meet && sea.list.length ? "is-on" : ""}`} onClick={() => open("sea")}><DuoIcon /><span className="voy-sea-long">{seaLabel.long}</span><span className="voy-sea-short" aria-hidden>{seaLabel.short}</span></button>}{ready && meet && sheet !== "wear" && <button type="button" className={`voy-chip is-soft is-chat ${chatNew ? "is-on" : ""}`} onClick={() => open("say")} aria-label={chatNew ? "채팅 · 새 글이 있어요" : "채팅"}><SayIcon />채팅{chatNew && <i aria-hidden />}</button>}{ready && sailing && !sheet && duelK === "idle" && seen.gunHp > 0 && seen.gunHp < seen.gunMax && <button type="button" className={`voy-chip is-soft is-hurt ${hullLeft <= 40 ? "is-bad" : ""}`} style={{ "--hp": `${hullLeft}%` } as React.CSSProperties} onClick={goFix} aria-label={`배 체력 ${hullLeft}% · 눌러서 우리 항구 가게로 가는 물길 놓기`}><BoatIcon />{hullLeft}% · 수리</button>}{duelChip}{crewChip}</div>
        {sheet !== "wear" && sheet !== "boats" && duelK !== "count" && duelK !== "play" /* 겨루는 동안 나가는 문은 왼쪽 위 그만두기 하나 */ && <CloseButton onClose={requestClose} />}
      </header>

      {ready && sailing && sheet !== "wear" && sheet !== "boats" /* 배 고르기는 배만 보인다 */ && <>
        {dest && <div className="voy-nav" aria-hidden><i ref={bind("arrow")}><NavArrow /></i><b ref={bind("dist")} /></div>}
        {follow ? <button type="button" className="voy-dest is-goal is-follow" onClick={() => game.current?.follow(null)} aria-label={`${nameOf(follow)}님을 따라가는 중 · 눌러서 멈추기`}><DuoIcon /><span>{nameOf(follow)}님 따라가는 중</span><b>멈추기</b></button> : dest ? <button type="button" className="voy-dest is-goal" onClick={() => open("map")} aria-label={`${dest.name}로 가는 중${auto ? " · 자동 항해" : ""} · 지도 열기`}><MapIcon /><span>{dest.name}</span>{auto && <b>자동</b>}</button> : here ? <div className="voy-dest is-here"><span>{here.name}</span><small>{met?.here ? <><CrownIcon /> {met.boss.name} {raiders ? "" : "· 체력 "}{Math.round(met.hp * 100)}%{raiders ? ` · ${raiders}명 도전 중` : ""}</> : raiders ? <><CrownIcon /> 주인과 싸우는 중 {raiders}명</> : here.line}</small></div> : null}
        <button type="button" className="voy-mini" onClick={() => open("map")} aria-label="바다 지도 열기"><canvas ref={mini} width={216} height={216} /></button>
        <div className="voy-rose" aria-hidden><i ref={bind("roseRing")} /><b ref={bind("rose")}><em ref={bind("roseN")}>N</em></b><span ref={bind("bearing")} /></div>
        <div className="voy-side"><button type="button" onClick={() => open("map")}><MapIcon />지도</button><button type="button" onClick={() => open("log")}><LogIcon />일지{st && badgesReady(st) > 0 ? <em aria-label={`받을 훈장 ${badgesReady(st)}개`}>{badgesReady(st)}</em> : logNew && <em aria-label="새 놀거리">새</em>}</button><button type="button" onClick={() => showFish(spot ? "now" : "all")}><FishIcon />물고기</button><button type="button" onClick={() => open("boats")}><BoatIcon />배</button><button type="button" onClick={() => open("wear")}><WearIcon />캐릭터</button><button type="button" onClick={openShop}><ShopIcon />가게{todo > 0 && <em aria-label={`할 일 ${todo}개`}>{todo}</em>}</button></div>
        {seen.combo > 1 && <div className="voy-combo" key={seen.combo}><strong>{seen.combo}</strong><span>물길</span><i><b ref={bind("combo")} /></i></div>}
        <div className="voy-meter"><strong ref={bind("speed")}>0</strong><span>km/h</span><i className="voy-wind" ref={bind("wind")} aria-hidden /></div>
        {seated ? <CrewSeat name={peerName(ride.t)} own={ride.own} fishHere={!!spot && !locked} onHelm={() => V.helm()} onLeave={() => V.leave()} onWish={() => { if (V.wish()) say("닻을 내려 달라고 했어요"); }} /> : <>
        <div className="voy-stick" {...stickOn} role="slider" aria-label="키와 속도" aria-valuenow={0}><i aria-hidden /><b ref={bind("knob")} aria-hidden /></div>
        <button type="button" className="voy-boost" {...boostOn} aria-label="질주"><svg viewBox="0 0 24 24" aria-hidden><path d="M13 2 5 14h6l-1 8 9-13h-6z" /></svg>질주<i><b ref={bind("fuel")} /></i></button></>}
        {seen.gunHp >= 0 && !(ride && ride.drive) && <button type="button" className={`voy-cannon${seen.gunSafe ? " is-safe" : ""}${seen.gunAim ? " is-aim" : ""}`} onClick={fireGun} aria-label={`대포 쏘기 · 내 배 체력 ${seen.gunHp}/${seen.gunMax}${seen.gunSafe ? " · 지금은 맞지 않아요" : ""}`}><em aria-hidden><bdi ref={bind("gunAim")} /><s hidden><b ref={bind("gunAimHp")} /></s></em><svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="7.5" /><path d="M12 2v5M12 17v5M2 12h5M17 12h5" /></svg>{gunOf(myGun).tag}<i><b ref={bind("gunLoad")} /></i><span aria-hidden><u className={seen.gunHp * 3 <= seen.gunMax ? "is-low" : ""} style={{ transform: `scaleX(${Math.max(0, Math.min(1, seen.gunHp / seen.gunMax))})` }} /></span></button>}
        {here && (spot || here.key === HOME_KEY) && (here.key === HOME_KEY ? (seen.slow && <div className="voy-port"><button type="button" onClick={openShop}><ShopIcon />낚시 가게</button><button type="button" onClick={() => open("boats")}><BoatIcon />{sea.cannonOn ? "배 · 대포" : "배 고르기"}</button></div>) : locked ? <p className="voy-slow">{josa(spot!.name, "은/는")} 낚시 Lv.{spot!.minLevel}부터예요 · 지금 Lv.{level}</p> : seated || T.view ? null : seen.canAnchor ? <button type="button" className="voy-anchor" onClick={drop}><AnchorIcon />닻 내리고 낚시{seen.school ? <em>물고기 떼</em> : null}</button> : <p className="voy-slow">속도를 줄이면 닻을 내릴 수 있어요</p>)}
      </>}

      {ready && !sailing && sheet !== "wear" && <>
        <div className="voy-dest is-here"><span>{here?.name}</span><small>{seen.school ? "물고기 떼 위예요. 입질이 빨라요" : raiders ? <><CrownIcon /> 주인과 싸우는 중 {raiders}명</> : spot ? `낚시 Lv.${level}` : ""}</small></div>
        {phase === "idle" && <div className="voy-side is-fish">{met && !ride && <button type="button" className={met.here && !met.why ? "is-boss" : ""} onClick={() => setBossSheet(true)}><CrownIcon size={22} />주인</button>}{gate && <button type="button" onClick={() => setPond(true)}><PondIcon />못{hooked && <em aria-label="정하지 않은 개체">1</em>}</button>}<button type="button" onClick={() => showFish("now")}><FishIcon />물고기</button><button type="button" onClick={openShop}><ShopIcon />가게{todo > 0 && <em aria-label={`할 일 ${todo}개`}>{todo}</em>}</button><button type="button" onClick={() => open("wear")}><WearIcon />캐릭터</button></div>}
        {hint && phase !== "landed" && <p className={`voy-hint ${phase === "bite" ? "is-bite" : ""} ${phase === "fight" ? "is-reel" : ""} ${seen.warn ? `is-${seen.warn.replace("?", "-soon")}` : ""}`} aria-live={phase === "bite" ? "assertive" : "polite"} onPointerDown={phase === "bite" ? (e) => { e.stopPropagation(); press(); } : undefined}>{hint}</p>}{/* 입질은 바로 읽는다 — 아이폰은 진동이 없어 소리 · 화면 낭독이 유일한 신호다 */}
        {phase === "power" && <div className="voy-power" aria-hidden><b ref={bind("power")} /><i /></div>}
        {phase === "fight" && BR.hud && <div className="voy-boss" role="status" aria-label={`${BR.hud.name} 체력 ${Math.round(BR.hud.hp * 100)}% · ${Math.ceil(BR.hud.left)}초 남음`}><strong><CrownIcon size={16} /><span>{BR.hud.name}</span></strong><i aria-hidden><b style={{ width: `${BR.hud.hp * 100}%` }} /><u style={{ left: "33%" }} /><u style={{ left: "66%" }} />{BR.hud.floor > 0 && <em style={{ left: `${BR.hud.floor * 100}%` }} /> /* 이번 판에 다 끌어오면 여기까지 깎는다 */}</i><small>{Math.round(BR.hud.hp * 100)}% · {Math.ceil(BR.hud.left)}초</small></div>}
        {BR.landing && <div className="voy-boss is-landing" role="status">주인을 끌어올리는 중이에요…</div>}
        {phase === "fight" && <div className="voy-fight"><div className="voy-far" aria-hidden data-label="거리"><i ref={bind("far")} /></div><div className="voy-tension" aria-hidden data-label="장력"><b ref={bind("tension")} /><i /></div></div>}
        {phase === "fight" && <ReelDial game={reelGame} paused={covered} line={cord} keyReel={keyReel} tip={reelTip ? "초록으로 감고 · 빨가면 쉬어요" : ""} />}
        {(phase === "idle" || phase === "power") && <div className="voy-dock">
          <button type="button" className="voy-round is-bait" style={dry ? { visibility: "hidden" } : undefined /* 같은 일을 하는 단추를 나란히 두지 않는다 */} onClick={() => open("bait")} aria-label="미끼 고르기">{craft ? <CraftBaitIcon k={craft.key} /> : <BaitIcon k={useBait.key} />}<small>{craft?.name ?? useBait.name} {left}</small></button>
          {dry && phase === "idle" ? <button type="button" key="dry" className="voy-cast is-dry" onClick={() => open("bait")}>{craft ? <CraftBaitIcon k={craft.key} /> : <BaitIcon k={useBait.key} />}미끼 고르기</button> : <button type="button" key="cast" className={`voy-cast ${phase === "power" ? "is-down" : blocked || duelK === "count" ? "is-off" : ""}`} onPointerDown={(e) => { e.stopPropagation(); if (performance.now() - againAt.current < AGAIN_GUARD_MS) return; /* 다시 던지기를 두 번 눌렀다 */ if (castPtr.current !== -1 && e.currentTarget.hasPointerCapture(castPtr.current)) return; /* 다른 손가락이 던지는 중(그 손가락이 단추를 잡고 있다 — 단추가 다시 그려져 놓친 손가락이면 새 손가락이 이어받는다) */ castPtr.current = -1; press(); if (game.current?.round().phase !== "power") return; castPtr.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); if (trace.current) traceMove(trace.current, e.clientX, e.clientY, performance.now()); }} onPointerMove={(e) => { const tr = trace.current; if (e.pointerId === castPtr.current && tr && !keySpin.current) traceMove(tr, e.clientX, e.clientY, performance.now()); }} onPointerUp={castUp} onPointerCancel={castCancel} onLostPointerCapture={castUp} onContextMenu={(e) => e.preventDefault()}><RodIcon />던지기</button>}
          <button type="button" className="voy-round" style={seated ? { visibility: "hidden" } : undefined /* 닻은 키를 잡은 사람이 올린다 */} onClick={() => void sailSafe()}><AnchorIcon /><small>닻 올리기</small></button>
        </div>}
        {phase === "lost" && <div className="voy-card is-lost"><p>{lostWhy}</p>{stay ? <ActionButton main wide onClick={again}>다시 던지기</ActionButton> : <div className="voy-row"><ActionButton onClick={sailOn}>닻 올리기</ActionButton><ActionButton main onClick={again}>다시 던지기</ActionButton></div>}</div>}
        {phase === "landed" && fish && !fish.junk && !fish.special && !result && GRADES.indexOf(fish.grade) >= GLORY_TEXT_FROM && <div className="voy-glory" aria-hidden><b>{fish.grade}</b><span>등급을 낚았어요!</span></div> /* 카드가 같은 말을 읽어 준다 — 이건 그림 */}
        {phase === "landed" && fish && <div className={`voy-card ${swapOpen && !result ? "is-under" : ""}`} role="dialog" aria-label="잡은 것" aria-hidden={swapOpen && !result ? true : undefined}>
          {duelLive && (duelScored && fish.cm ? <span className="voy-duel-tag">+{fmtCm(fish.cm)} 반영!</span> : <span className="voy-duel-tag is-off">대결 점수 제외</span>)}
          {fish.special ? <div className="voy-catch"><span className="voy-junk"><SpecialPic kind={fish.special.kind} id={fish.special.id} /></span><div><strong>{result?.ok && result.special ? result.special.title : fish.special.title}</strong><small>{fish.special.kind === "bottle" ? "누가 띄운 걸까요?" : "바다 밑에서 올라왔어요"}</small></div></div> : fish.junk ? <><div className="voy-catch"><span className="voy-junk"><JunkIcon k={fish.junk} /></span><div><strong>{junkOf(fish.junk)?.name ?? "쓰레기"}</strong><small>{result?.ok ? `바다가 깨끗해졌어요 · 하트 ${result.coins}` : "바다에서 건졌어요"}</small></div></div></> : <div className="voy-catch"><FishArt artKey={artOf(fish)} size={dueling ? 52 : 76} /><div><span className={`aqua-grade g-${GRADES.indexOf(fish.grade)}`}>{fish.grade}</span><strong>{fish.boss ? <><CrownIcon /> {bossOf(fish.boss)?.name}</> : catchName(fish)}</strong><small>{fish.cm ? fmtCm(fish.cm) : ""}{perfect ? " · 완벽한 챔질" : ""}</small></div></div>}
          {!result && !fish.junk && !fish.special && !fish.boss && (C.helped ? <p className="voy-duo is-ok">함께 끌어올렸어요 · 담길 확률 +15%p · 경험치 +25%</p> : C.waiting ? <p className="voy-duo" aria-live="polite">{C.coop.k === "askSent" ? "상대를 기다리는 중이에요" : "상대가 뜰채로 받치는 중이에요"} · 건지면 확률이 올라가요</p> : null)}
          {bossNote && <p className="voy-done">{bossNote}</p>}{busy && !result && <small className="voy-note" role="status">저장하는 중이에요…</small> /* 단추만 잠기고 아무 말이 없어 다시 눌렀다(2026-12-21) */}
          {result?.ok && result.special ? <><Letter card={result.special} />{stay ? <ActionButton main wide onClick={again}>한 번 더</ActionButton> : <div className="voy-row"><ActionButton onClick={sailOn}>닻 올리기</ActionButton><ActionButton main onClick={again}>한 번 더</ActionButton></div>}</> : fish.special ? <ActionButton main wide disabled={busy} onClick={() => void finish("open")}>열어 보기</ActionButton> : result?.ok ? <><p className="voy-done">{result.outcome === "stored" ? C.helped ? "둘이 함께 수조에 담았어요!" : "수조에 담았어요!" : result.outcome === "netted" ? "대기 그물에 두었어요" : result.outcome === "slipped" ? `미끄러져 나갔어요. 하트 ${result.coins} 받았어요` : result.outcome === "sold" ? `하트 ${result.coins.toLocaleString()}에 팔았어요` : "치웠어요"}</p>{!fish.junk && (() => { const f = fishingOf(result.state); return <small className="voy-note voy-xp">{result.levelUp ? `낚시 Lv.${f.level}로 올랐어요!` : `낚시 Lv.${f.level} · 다음 레벨까지 경험치 ${Math.max(0, xpNeed(f.level) - f.xp).toLocaleString()}`}</small>; })() /* 결과 카드에 레벨 · 남은 경험치가 없었다(2026-12-21) */}{news.length > 0 && <ul className="voy-news">{news.map((n) => <li key={n}>{n}</li>)}</ul>}{stay ? <ActionButton main wide onClick={again}>한 번 더</ActionButton> : <div className="voy-row"><ActionButton onClick={sailOn}>닻 올리기</ActionButton><ActionButton main onClick={again}>한 번 더</ActionButton></div>}</>
            : fish.junk ? <ActionButton main wide disabled={busy} onClick={() => void finish("junk")}>치우기</ActionButton>
            : <><div className="voy-row"><ActionButton disabled={busy} onClick={() => void finish("sell")}>{full && full !== TANK_FULL ? "팔기" : "그냥 팔기"} <Coin /> {st ? sellPrice(st, fish).toLocaleString() : ""}</ActionButton>{full === TANK_FULL ? <ActionButton main disabled={busy || !tankFish.length} onClick={() => setSwapOpen(true)}>한 마리 보내고 담기 {pct(chance)}</ActionButton> : !full ? <ActionButton main disabled={busy} onClick={() => void finish("store")}>수조에 담기 {pct(chance)}</ActionButton> : null}</div>{full === TANK_FULL ? netLeft > 0 && <ActionButton wide disabled={busy} onClick={() => void finish("net")}>대기 그물에 두기 {NET_MAX - netLeft}/{NET_MAX} · 24시간 {pct(chance)}</ActionButton> : full && <small className="voy-note">{full} — 수조에 담을 수 없어요</small>}{full === TANK_FULL && <small className="voy-note voy-note-sub">수조가 가득 찼어요 · 한 마리를 바다로 보내면 그 자리에 담아요</small>}{(!full || full === TANK_FULL) && <small className="voy-note voy-note-sub">수조에 담길 확률 {pct(chance)} · 빠져나가도 하트 {Math.round(catchValue(fish) / 2).toLocaleString()}{C.partner.present && !C.helped ? " · 상대가 뜰채로 받치면 +15%p" : ""}</small> /* 퍼센트만 있던 단추에 무슨 확률인지 · 실패하면 무엇이 남는지(2026-12-21) */}</>}
        </div>}
      </>}

      {ready && <SeaCrewCard state={V.state} nameOf={peerName} answer={V.answer} leave={V.leave} compact={fishingNow && seen.phase !== "idle"} />}
      {ready && ride && crewOpen && !sheet && <CrewSheet name={peerName(ride.t)} own={ride.own} drive={ride.drive} helm={() => V.helm()} leave={V.leave} close={() => setCrewOpen(false)} />}
      {ready && <SeaDuel api={duelApi} nameOf={nameOf} say={say} busy={phase === "fly" || phase === "wait" || phase === "bite" || phase === "fight"} onAskQuit={quitDuelAsk} onRematch={rematchDuel} canRematch={duelNear} />}
      {swapOpen && phase === "landed" && fish && !result && <div className="voy-swap" role="dialog" aria-modal aria-label="보낼 물고기 고르기"><div className="voy-swap-head"><strong>어느 물고기를 보낼까요?</strong><CloseButton onClose={() => setSwapOpen(false)} label="취소" /></div><p className="voy-note">담기에 실패하면 아무도 떠나지 않아요 · 성공 확률 {pct(chance)}</p><ul>{tankFish.map((f) => <li key={f.id}><button type="button" className="tap" disabled={busy} onClick={() => void ask({ message: `${josa(fishName(f), "을/를")} 바다로 보내고 담을까요?`, detail: "담기면 이 물고기는 수조로 돌아오지 않아요. 담기에 실패하면 아무도 떠나지 않아요.", confirmText: "보내고 담기", cancelText: "다시 고르기" }).then((ok) => { if (!ok) return; setSwapOpen(false); void finish("swap", f.id); })}><span className="voy-swap-pic"><FishArt artKey={catchArt(f)} size={48} /></span><span className="voy-swap-txt"><strong>{fishName(f)}</strong>{releaseReward(f) > 0 && <small><Coin /> {releaseReward(f).toLocaleString()} 돌려받아요</small>}</span></button></li>)}</ul></div>}
      {sink && <div className={`voy-sink is-${sink}`} aria-hidden="true" />}
      {T.view && <TowStrip steer={T.view.role === "steer"} line={!sailing} hits={T.view.hits} slips={T.view.slips} />}
      {cheer && !dueling && !duelDone && <button type="button" className="voy-cheer" onClick={sendCheer}><span>{cheer.n}</span>님 축하하기</button>}
      {toast && <p key={toast.id} className={`voy-toast ${toast.big ? "is-big" : ""}`} role="status">{toast.text}</p>}

      {ready && st && <SeaPlayHud game={game} hud={hud} st={st} who={who} act={act} say={say} flush={flushTrip} show={sailing && !seated && !sheet && !glDown && !noGl} boat={voyage?.boat ?? "raft"} trial={trial} onTrialEnd={endTrial} sideOn={sideSwitch && meet && sea.state === "on"} peers={seaPeers} />}
      {sheet && st && fs && voyage && <div className={`voy-sheet is-${sheet}`} ref={sheetRef} tabIndex={-1} role="dialog" aria-modal aria-label={sheet === "map" ? "바다 지도" : sheet === "log" ? "항해 일지" : sheet === "boats" ? "배" : sheet === "wear" ? "내 캐릭터" : sheet === "sea" ? "바다에서 만나기" : sheet === "say" ? "채팅" : "미끼"}>
        {sheet !== "wear" && <div className="voy-back" onClick={shut} aria-hidden />}
        <div className="voy-panel">
          {sheet === "wear" && <Wardrobe game={game.current} st={st} who={who} couple={!!coupleId} onWear={wear} onClose={shut} />}
          {sheet !== "wear" && <div className="voy-panel-head">{sheet === "boats" && sea.cannonOn ? <span className="voy-yard" role="tablist"><button type="button" role="tab" aria-selected={yard === "boat"} className={yard === "boat" ? "is-on" : ""} onClick={() => showYard("boat")}>배</button><button type="button" role="tab" aria-selected={yard === "gun"} className={yard === "gun" ? "is-on" : ""} onClick={() => showYard("gun")}>대포</button></span> : <strong>{sheet === "map" ? "어디로 갈까요?" : sheet === "log" ? "항해 일지" : sheet === "boats" ? B.name : sheet === "sea" ? "바다에서 만나기" : sheet === "say" ? "채팅" : "미끼"}</strong>}<CloseButton onClose={shut} /></div>}
          {sheet === "map" && <><p className="voy-map-tip">섬을 누르면 배가 알아서 가요</p><SeaMap play={mapPlay} schools={new Set(mapSchools.map((x) => x.key))} at={mapAt} level={level} found={new Set(voyage.found)} crowns={new Set(out.filter((o) => !o.met.why).map((o) => o.place))} dest={seen.dest} spots={LEVELS} people={meet && sea.state === "on" ? sea.list.filter((p) => !p.lost).map((p) => { const q = p.at(); return { t: p.t, n: p.n, x: q.x, z: q.z }; }) : undefined} follow={follow} onPerson={followTo} onPick={(k) => { const g = game.current; if (seen.dest === k) { g?.autoSail(false); g?.course(null); setAuto(false); return; } dropFollow(); g?.course(k); haptic(16); if (g?.autoSail(true)) { setAuto(true); say(`${placeOf(k)?.name ?? "그곳"}까지 자동으로 가요 · 조종하면 멈춰요`, true); } const need = LEVELS.get(k) ?? 1; if (need > level) say(`가 볼 수는 있어요. 낚시는 Lv.${need}부터`); setSheet(null); }} />{seen.dest && sailing && <button type="button" className={`voy-autobtn${auto ? " is-on" : ""}`} onClick={() => { const g = game.current; if (!g) return; if (auto) { g.autoSail(false); setAuto(false); return; } if (g.autoSail(true)) { setAuto(true); setSheet(null); say(`${placeOf(seen.dest!)?.name ?? ""}까지 자동으로 가요 · 조종하면 멈춰요`, true); } }}>{auto ? "자동 항해 멈추기" : `${placeOf(seen.dest)?.name ?? ""}까지 자동으로 가기`}</button>}{schoolNote(mapSchools) && <p className="voy-note voy-school-note">{schoolNote(mapSchools)}</p>}<button type="button" className="voy-autobtn" onClick={() => { setSheet(null); showFish("all"); }}><FishIcon />어디서 어떤 물고기가 잡히나요?</button><dl className="voy-map-stat"><div><dt>찾은 곳</dt><dd>{voyage.found.length}<small>/{LEVELS.size + 1}</small></dd></div><div><dt>건진 상자</dt><dd>{taken}<small>/{CRATES_A_DAY} · 하트 {crateCoins(level)}씩</small></dd></div><div><dt>항해</dt><dd>{(voyage.dist / 1000).toFixed(1)}<small>km</small></dd></div></dl></>}
          {sheet === "log" && <SeaLog st={st} who={who} act={act} say={say} trial={trial} sideOn={sideSwitch && sea.state === "on"} onTrial={(c) => { setTrial(c); setSheet(null); say(c === null ? "기록 코스를 그만뒀어요" : "노란 빛기둥의 출발 문을 지나면 시작해요", true); }} />}
          {sheet === "say" && <div className="voy-say"><ul className="voy-chatlog" aria-live="polite" aria-label="나눈 말">{chatLog.length ? chatLog.map((c) => <li key={c.id} className={c.me ? "is-me" : undefined}><b>{c.n}</b>{c.text}</li>) : <li className="is-empty">{talk ? "아직 나눈 말이 없어요. 아래에 써 보세요" : "아직 나눈 말이 없어요"}</li>}<li ref={chatEnd} aria-hidden /></ul><form className="voy-chatbar" onSubmit={(e) => { e.preventDefault(); sendChat(); }}><input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={CHAT_MAX} placeholder="하고 싶은 말을 써 보세요" enterKeyHint="send" autoComplete="off" autoCapitalize="off" aria-label="채팅 쓰기" /><button type="submit" className="tap aqua-btn is-on" disabled={!draft.trim() || !talk}>보내기</button></form>{(!talk || chatNote) && <p className="voy-note voy-chat-note" role="status">{talk ? chatNote : sea.state === "on" ? "지금 바다에 다른 사람이 없어요. 누가 들어오면 여기서 바로 말할 수 있어요" : "지금은 바다와 연결되어 있지 않아요. 잠시 뒤 다시 열어 주세요"}</p>}<div className="voy-emotes" role="group" aria-label="몸짓">{EMOTES.map((e, i) => <button key={e.key} type="button" onClick={() => doEmote(i)}>{e.name}</button>)}</div>{PHRASES.map((t, i) => <button key={t} type="button" onClick={() => { const r = seaApi.current.say(i); haptic(12); if (r === "sent") logChat("나", t, true); say(r === "sent" ? `"${t}" 라고 했어요` : r === "wait" ? "조금 뒤에 다시 말할 수 있어요" : "지금은 말을 전할 수 없어요. 연결을 확인해 주세요"); setSheet(null); }}>{t}</button>)}<p className="voy-note">쓴 글은 바다에 있는 모든 사람에게 보여요. 빠른 말과 몸짓은 가까이(800m 안) 있는 사람에게 · 3초에 한 번 말할 수 있어요</p></div>}
          {sheet === "sea" && <div className="voy-sea">
            {stale && <div className="voy-sea-new"><p>새 버전이 나왔어요. 같은 버전이어야 서로 만날 수 있어요</p><ActionButton on onClick={() => { void saveRef.current(true); markUpdateReload(); window.setTimeout(() => location.reload(), 350); }}>새 버전 받기</ActionButton></div>}
            <div className="voy-sea-on"><div><strong>다른 사람과 만나기</strong><small>켜면 같은 바다 사람들의 배 · 캐릭터 · 닉네임이 보이고, 내 것도 그 사람들에게 보여요</small></div><ActionButton on={meet} aria-pressed={meet} onClick={() => { const v = !meet; setMeet(v); setSeaWanted(v); haptic(12); }}>{meet ? "켜짐" : "꺼짐"}</ActionButton></div>
            {meet && sea.state === "off" && <p className="voy-note">지금은 만나기를 쉬고 있어요. 잠시 뒤 다시 열어 주세요</p>}
            {meet && sea.state === "on" && (sea.list.length ? <ul className="voy-people">{sea.list.map((p) => ({ p, d: Math.hypot(p.at().x - mapAt.x, p.at().z - mapAt.z) })).sort((a, b) => a.d - b.d).map(({ p, d }) => <li key={p.t}><div><strong>{p.n}</strong><small>{boatOf(p.b).name} · {p.meta.w ? "주인과 싸우는 중" : p.s === "fish" ? "낚는 중" : "항해 중"} · {d > 950 ? `${(d / 1000).toFixed(1)}km` : `${Math.round(d / 10) * 10}m`}</small></div><span className="voy-people-acts">{crewWatch && nearCrew.ok.split(",").includes(p.t) && <ActionButton onClick={() => { setSheet(null); askCrew(p.t); }}>같이 타기</ActionButton>}{sea.duelOn && duelNear(p.t) && <ActionButton disabled={duelK !== "idle"} onClick={() => { setSheet(null); askDuel(p.t); }}>대결</ActionButton>}{(!p.lost || follow === p.t) && <ActionButton on={follow === p.t} aria-pressed={follow === p.t} disabled={dueling} onClick={() => followTo(p.t)}>{follow === p.t ? "멈추기" : "따라가기"}</ActionButton>}</span></li>)}</ul> : <p className="voy-note">{seaAlone(sea.conn)}</p>)}
            {meet && sea.state === "on" && <ActionButton wide onClick={() => open("say")}>채팅 열기</ActionButton>}
            {meet && sea.state === "on" && sea.diag && <p className="voy-note voy-sea-diag">연결 정보 · {sea.diag}</p>}
            {meet && crewSwitch && <div className="voy-sea-on"><div><strong>같이 타기 신청 받기</strong><small>{CREW_RANGE}m 안에 있으면 한 배에 같이 탈 수 있어요. 한 사람은 키를, 한 사람은 대포와 낚시를 맡아요</small></div><ActionButton on={V.accept} aria-pressed={V.accept} onClick={() => { V.setAccept(!V.accept); haptic(12); }}>{V.accept ? "받기" : "안 받기"}</ActionButton></div>}
            {meet && sea.duelOn && <div className="voy-sea-on"><div><strong>낚시 대결 신청 받기</strong><small>같은 낚시터에서 {DUEL_RANGE}m 안에 있으면 항해 중에도 바로 신청할 수 있어요(자동으로 닻을 내려요). {(() => { const r = duelRecord(); return r.w + r.l + r.d ? `지금까지 ${r.w}승 ${r.l}패${r.d ? ` ${r.d}무` : ""}` : "하트는 걸지 않아요"; })()}</small></div><ActionButton on={D.accept} aria-pressed={D.accept} onClick={() => { D.setAccept(!D.accept); haptic(12); }}>{D.accept ? "받기" : "안 받기"}</ActionButton></div>}
            <p className="voy-note">내 이름표: {seaNick(myNick, seaTag())}{myNick ? "" : " · 순위판에서 닉네임을 정하면 그 이름으로 보여요"}</p>
          </div>}
          {sheet === "boats" && yard === "gun" && <>
            <div className="voy-boat"><div><strong>{GK.name}</strong><small>{GK.note}</small></div><ul>{gunBars(GK).map(([n, v]) => <li key={n}><span>{n}</span><i><b style={{ width: `${Math.max(4, Math.min(1, v) * 100)}%` }} /></i></li>)}</ul></div>
            <p className="voy-note">피해 {GK.dmg} · 사거리 {GK.range}m · 장전 {GK.reload}초{GK.fly === 0 ? " · 쏘는 순간 닿아요" : ` · ${GK.fly}초 뒤 닿아요`}</p>
            <p className="voy-note">{`뗏목(체력 ${BOAT_HP.raft})은 ${Math.ceil(BOAT_HP.raft / GK.dmg)}방 · 크루즈(체력 ${BOAT_HP.cruise})는 ${Math.ceil(BOAT_HP.cruise / GK.dmg)}방에 가라앉아요 · 가장 센 대포의 피해는 ${GUN_DMG_MAX}`}</p>
            <p className="voy-note">대포는 산 사람만 가져요 · 하트는 둘이 같이 써요</p>
            <div className="voy-boats voy-guns">{GUNS.map((g) => <button key={g.key} type="button" className={`${g.key === GK.key ? "is-on" : ""} ${rack.own.includes(g.key) ? "is-own" : ""}`} onClick={() => showGun(g.key)}><strong>{g.key === BASE_GUN ? "나무" : g.tag}</strong><small>{myGun === g.key ? "단 대포" : rack.own.includes(g.key) ? "가짐" : level < g.level ? `Lv.${g.level}` : g.price.toLocaleString()}</small></button>)}</div>
            {myGun === GK.key ? <ActionButton wide disabled>지금 단 대포예요</ActionButton> : <ActionButton main wide disabled={busy || (!gunOwn && !!gunWhy)} onClick={() => void takeGun(GK.key, gunOwn)}>{gunOwn ? "이 대포로 바꿔 달기" : gunWhy ?? <><Coin /> {GK.price.toLocaleString()} 하트로 사기</>}</ActionButton>}
          </>}
          {sheet === "boats" && yard === "boat" && <>
            <div className="voy-boat is-ship"><div>{sea.cannonOn && <strong>{B.name}</strong>}<p>{B.line} · {B.len}m · 시속 {Math.round(B.speed * 3.6)}km</p></div><ul>{boatBars(B).map(([n, v]) => <li key={n}><span>{n}</span><i><b style={{ width: `${Math.max(4, Math.min(1, v) * 100)}%` }} /></i></li>)}</ul></div>
            {/* 배마다 진짜 3D 배를 바다 위에서 찍은 사진(design/voyage-models/boat-photos.mjs) — 이름만 적힌 칸으론 무엇을 사는지 안 보였다(2026-12-30) */}
            <div className="voy-boats is-photos">{BOATS.map((b) => { const mine = voyage.boats.includes(b.key), shut_ = !mine && level < b.level; return <button key={b.key} type="button" aria-pressed={b.key === B.key} className={`${b.key === B.key ? "is-on" : ""} ${mine ? "is-own" : ""} ${shut_ ? "is-shut" : ""}`} onClick={(e) => { showBoat(b.key); e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }}><img src={asset(`/voyage/boats/${b.key}.webp`)} alt="" width={288} height={192} decoding="async" draggable={false} />{/* eslint-disable-line @next/next/no-img-element */}{NOEL_BOATS.has(b.key) && <em>크리스마스</em>}<strong>{b.name}</strong><small>{voyage.boat === b.key ? "타는 중" : mine ? "내 배" : shut_ ? `Lv.${b.level}` : <><Coin /> {b.price.toLocaleString()}</>}</small></button>; })}</div>
            <p className="voy-note">{`체력 ${boatHp(B.key)} · 나무 대포 ${Math.ceil(boatHp(B.key) / GUNS[0].dmg)}방을 버텨요 · 산 사람만 타요`}</p>
            {voyage.boat === B.key ? <ActionButton wide disabled>지금 타는 배예요</ActionButton> : <ActionButton main wide disabled={busy || (!own && !!why)} onClick={() => void buy(B.key, own)}>{own ? "이 배로 갈아타기" : why ?? <><Coin /> {B.price.toLocaleString()} 하트로 사기</>}</ActionButton>}
          </>}
          {sheet === "bait" && <div className="voy-baits">{CRAFT_BAITS.filter((c) => craftLeft(st, c.key) > 0).map((c) => { const on = craft?.key === c.key, off = !!spot && !!castBlockCraft(st, fs, spot, "float", c.key, today, night); return <div key={c.key} className={on ? "is-on" : ""}><CraftBaitIcon k={c.key} /><div><strong>{c.name}</strong><small>{off ? "여기서는 안 물어요" : `${craftLeft(st, c.key)}번 남음 · ${c.effect}`}</small></div><ActionButton on={on} disabled={off} onClick={() => { setCraftPick(c.key); setSheet(null); }}>{on ? "쓰는 중" : "쓰기"}</ActionButton></div>; })}{BAITS.map((b) => { const n = baitStock(fs, b.key, today), no = n > 0 && spot ? castBlock(fs, spot, "float", b.key, today, night) : null, poor = n <= 0 && b.price > 0 && st.coins < b.price; /* 여기서 안 무는 미끼를 골라도 말없이 다른 미끼로 던졌다 · 하트가 모자라도 사기가 눌렸다(2026-12-21) */ return <div key={b.key} className={!craft && b.key === useBait.key ? "is-on" : ""}><BaitIcon k={b.key} /><div><strong>{b.name}</strong><small>{no ?? (poor ? `${n}번 남음 · 하트가 모자라요` : `${n}번 남음`)}</small></div>{n > 0 ? <ActionButton on={!craft && b.key === useBait.key} disabled={!!no} onClick={() => { setBait(b.key); setCraftPick(null); setSheet(null); }}>{!craft && b.key === useBait.key ? "쓰는 중" : "쓰기"}</ActionButton> : <ActionButton disabled={busy || b.price === 0 || poor} onClick={() => { if (busy) return; setBusy(true); /* 두 번 눌러 두 번 사지 않게(Tackle 의 잠금과 같은 뜻) */ void act((x) => buyBait(x, b.key, kstDate(gameNow()))).then((r) => { if (alive.current) setBusy(false); if (r?.ok) { setBait(b.key); haptic(20); } }); }}>{b.price ? <><Coin /> {b.price.toLocaleString()}</> : "내일 또"}</ActionButton>}</div>; })}</div>}
        </div>
      </div>}
      {shop && st && <Tackle st={st} who={who} coupleId={coupleId} myName={myName} act={act} note={toast?.text ?? null} onClose={() => setShop(false)} />}
      {bossSheet && met && st && fs && <div className="voy-over"><BossSheet boss={met.boss} rec={met.rec} today={today} called={bossCallHours(st, met.boss.key, met.rec)} tier={bossWinTier(st, met.boss.key, met.rec?.caught ?? 0)} who={who} why={met.why} tries={BOSS_TRIES} couple={!!coupleId} all={fs.bosses} level={level} reel onClose={() => setBossSheet(false)} onStart={startRaid} /></div>}
      {fishList && st && fs && (() => { const t = gameNow(), at = spot ?? SPOTS.find((s) => s.key === seen.dest) ?? SPOTS[0]; return <div className="voy-over"><FishListSheet spot={at} initialView={spot ? fishList : "all"} baitIdx={baitIndex(useBait.key)} method="float" luck={withMasteryLuck(gearStats(st, fs, t), st, at.key).luck} moment={{ time: fishTimeOf(t), wx: gameWxAt(t), moon: moonMomentOf(t) }} level={level} seen={formsSeen(st)} done={eventDone(st)} baits={fs.baits} note="어떤 물고기가 오는지는 낚시터 · 미끼 · 행운 · 때 · 날씨가 정해요" onGoSpot={goSpot} onClose={() => setFishList(null)} /></div>; })()}
      {pond && st && <ImugiPond st={st} who={who} couple={!!coupleId} today={today} now={gameNow} luck={eff?.luck ?? 0} busy={busy} act={act} onClose={() => setPond(false)} />}
      {letter && <div className="voy-sheet is-letter" role="dialog" aria-modal aria-label="유리병 편지"><div className="voy-back" aria-hidden /><div className="voy-card"><div className="voy-catch"><span className="voy-junk"><SpecialPic kind="bottle" /></span><div><strong>유리병 편지</strong><small>{letter.card ? "물결에 실려 왔어요" : letter.why ?? "열어 보는 중…"}</small></div></div>{letter.card && <Letter card={letter.card} />}{(letter.card || letter.why) && <ActionButton main wide onClick={() => setLetter(null)}>닫기</ActionButton>}</div></div>}
      <FishCoopHelp coop={C.coop} onAccept={C.accept} onDecline={C.decline} onFinish={C.finish} />
      {ready && newcomer && <BodyPick game={game.current} couple={!!coupleId} onPick={pickBody} onClose={onClose} />}
      {fishCoachOn && ready && !newcomer && <GameCoach id="voyage_fish_v1" title="낚시" steps={FISH_COACH} fixed onDone={() => setFishCoach(false)} />}
      {coachOn && ready && !newcomer && <GameCoach id="voyage_v1" title="바다 여행" steps={coupleId ? COACH_DUO : COACH} fixed onDone={() => setCoach(false)} />}
    </div>
  );
}
/** 그림 key — 주인은 전용 그림 */
const artOf = (c: FishCatch) => { const b = bossOf(c.boss); return b ? bossArt(b) : catchArt(c); };
/** 3D 에 넘길 낚을 거리 — 유리병 · 보물은 그림이 없어 코드로 지은 것(flotsam), 주인은 전용 모델 */
const prey = (c: FishCatch) => { const b = bossOf(c.boss); return { key: c.special ? `special_${c.special.kind}` : c.junk ?? artOf(c), cm: c.cm ?? 30, family: c.family, boss: b ? bossLookOf(b.name, b.species)?.model : undefined, grade: c.junk || c.special ? undefined : GRADES.indexOf(c.grade), raw: c }; };
/** 시즌 미션 — 바나나킥이면 미끼를 쓰는 같은 저장에 한 번 */
const kicked = <X extends { ok: boolean }>(r: X, kick: boolean, t: number): X => (r.ok && kick ? { ...r, state: seasonAdd((r as unknown as { state: IslandState }).state, t, { kick: 1 }) } : r);
const Letter = ({ card }: { card: SpecialCard }) => <div className="voy-letter"><p>{card.body}</p>{card.from && <small>{card.from}</small>}{card.note && <small>{card.note}</small>}</div>;
/** 대결할 수 있는 자리 — 낚시터 안(우리 항구는 배를 고르는 곳이라 낚시가 안 된다 — 항구에서 닻을 내리면 '낚시터에 닿으면 낚시할 수 있어요'만 떴다) */
function fishSpotAt(x: number, z: number): boolean { const p = placeAt(x, z); return !!p && SPOTS.some((s) => s.key === p.key); }
/** 개발 빌드에서만 — 콘솔에서 window.__voyHour = 12 로 게임 시각을 본다(게임 하루 = 두 시간) */
function devNow(): number { const t = gameNow(); if (process.env.NODE_ENV === "production") return t; const h = (window as { __voyHour?: number }).__voyHour; return h === undefined ? t : t + (h - gameHourOf(t)) * 300_000; }
/** 개발 빌드에서만 — 콘솔에서 window.__voyWx = "rain" 으로 날씨를 본다 */
function devWx(): FishWx | undefined { return process.env.NODE_ENV !== "production" ? (window as { __voyWx?: FishWx }).__voyWx : undefined; }
const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const DuoIcon = () => <svg {...svg}><circle cx="8" cy="8" r="3" /><circle cx="16.5" cy="9" r="2.5" /><path d="M2.5 19c.4-4 2.6-6 5.5-6s5.1 2 5.5 6M15.5 14c3.3-.6 5.6 1.4 6 5" /></svg>;
const WearIcon = () => <svg {...svg}><path d="M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0z" /></svg>;
const PondIcon = () => <svg {...svg}><path d="M3 15c3-2 6 2 9 0s6-2 9 0M3 19c3-2 6 2 9 0s6-2 9 0M8 11c0-4 3-3 4-6 1 4 4 3 4 6" /></svg>;
const ShopIcon = () => <svg {...svg}><path d="M4 9h16l-1 11H5zM8 9a4 4 0 0 1 8 0M9 13v2M15 13v2" /></svg>;
/** 길 안내 화살표 — 위가 배의 앞이다(돌리는 건 감싼 원) */
const NavArrow = () => <svg viewBox="0 0 64 64" aria-hidden><defs><linearGradient id="voy-nav-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff4b0" /><stop offset="1" stopColor="#ffa726" /></linearGradient></defs><path d="M32 3 58 31H43V60H21V31H6Z" fill="url(#voy-nav-g)" stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" /><path d="M32 3V60H21V31H6Z" fill="#7a3d00" fillOpacity=".16" /></svg>;
const LogIcon = () => <svg {...svg}><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6M9 11h4" /></svg>;
const MapIcon = () => <svg {...svg}><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" /></svg>;
const FishIcon = () => <svg {...svg}><path d="M3 12c3-4 7-5 11-3l4-3v12l-4-3c-4 2-8 1-11-3z" /><circle cx="8" cy="11" r=".6" /></svg>;
const SayIcon = () => <svg {...svg}><path d="M4 5h16v11H9l-4 4v-4H4z" /><path d="M8 10h8" /></svg>;
const BoatIcon = () => <svg {...svg}><path d="M3 15h18l-2.5 5h-13zM12 3v9M12 4l6 8H6z" /></svg>;
const AnchorIcon = () => <svg {...svg}><circle cx="12" cy="5" r="2.3" /><path d="M12 7.5V21M8 11h8M4 13c.4 5 3.6 8 8 8s7.6-3 8-8" /></svg>;
const RodIcon = () => <svg {...svg}><path d="M4 21 18 4M18 4c3 2 3 6 2 9M20 13v2a1.6 1.6 0 1 1-3 .5M7.5 14.5l2.5 2" /></svg>;

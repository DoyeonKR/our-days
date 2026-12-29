"use client";

/* 우리 수조 화면 — 규칙은 전부 lib/aquarium(순수). 여기는 그리기와 저장뿐이다.
 * 저장은 사람이 무언가 했을 때 + 정산에 저장할 변화(자람 · 알 · 그물 판매 · 오늘의 손님 · 시계 보정)가 있을 때만 한다(섬과 같은 행 · 버전 충돌이면 다시 읽어 한 번 더).
 * 매분 다시 그리는 건 저장하지 않는 미리보기다. */
import { HUNGRY_BELOW } from "@/lib/predation";
import { fightNoteOf, isArmed } from "@/lib/brawl";
import { ActionButton, CloseButton } from "@/components/AppButtons";
import { GameCoach, GameHead, coachSeen } from "@/components/GameHead";
import { SPOTS, formsSeen, releaseBossPlan, releaseSpot, releaseToSea, releaseXp } from "@/lib/fishing";
import { MASTERY_RELEASE_N } from "@/lib/fishmastery";
import { BOSSES, MOON_FISH, TIMED_FISH, fmtCm, timedLabel } from "@/lib/fishingworld";
import { eventOf, isEventFamily } from "@/lib/eventfish";
import { useBackClose } from "@/lib/useBackClose";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { getAuthInfo } from "@/lib/auth";
import { josa } from "@/lib/josa";
import { aquaLightRec, buyAquaLight, setAquaLight } from "@/lib/aqualight";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DecorArt, FishArt } from "@/components/AquaArt";
import Aquarium3D from "@/components/Aquarium3D";
import DecorPreview from "@/components/DecorPreview";
import { Coin } from "@/components/island/UiIcon";
import { confirmDialog } from "@/lib/confirm";
// 먹이를 줄 때마다 뿌리는 자리가 다르다(같은 횟수 = 같은 자리) — 늘 가운데라 터널 축 · 돔 한가운데로 몰렸다(2026-11-11)
import { gimmickText, spoutOf } from "@/lib/aqua3d/gimmicks";
import { sleepText } from "@/lib/aqua3d/sleep";
import { feedSpot } from "@/lib/aqua3d/world";
import { MEAL_END_EVENT, MEAL_LONGEST, MEAL_WAIT_MAX, TEMP_LINGER, eatenCardWaits, mealEndOf } from "@/lib/aqua3d/hunt";
import { FIGHT_LONGEST } from "@/lib/aqua3d/fight";
import { ALL_FORMS, AQUA_COMBOS, BEAUTY_GROW_CAP, DECOR, FAMILIES, FOODS, GOOD_HUNGER, GOOD_WATER, GRADES, MIN_WATER, NET_MAX, TANKS, WIDE_STEPS, DEEP_STEPS, SINK_STEPS, aquaDangers, fightNow, huntChoices, huntNow, nextFight, rivalChoices, aquaEffects, buyDecor, netKeyOf, EATEN_REPLAY_MS, eatenReplays, fishMorph, fishNick, nameFish, careHoursLeft, careToOpen, claimRequest, cleanWater, decorBeauty, decorOf, decorPose, feedFish, fishArtKey, fishCm, fishCount, fishName, fishRoom, gearOutclassed, growBlock, hoursLeft, junkCoupons, makeFood, moveDecor, netHoursLeft, netToTank, placeDecor, releaseReward, requestMet, requestText, seeNews, sellNet, speciesOf, storeDecor, syncAqua, tankGate, tankOf, unseenNews, upgradeTank, waterPrice, widenTank, deepenTank, sinkTank, type AquaFish, type AquaNews, type AquaResult, type DecorKind, type Grade, type PlacedDecor } from "@/lib/aquarium";
import { loadIsland, saveIsland, type IslandRow } from "@/lib/couple";
import { watchIslandStore } from "@/lib/islandstore";
import { revealTop } from "@/lib/revealtop";
import { aquaTodayItems, kstWhen, nextHuntAt, type AquaTodayKey } from "@/lib/aquatoday";
import { MORPH_INFO, type Morph } from "@/lib/aquamorph";
import { gameNow, hasSaveMark, newSaveMark } from "@/lib/islandsync";
import { eventDef, eventGlowCss, eventGuest, eventTintCss, eventsAt, modsAt, nextEventAfter, occurrence, type ActiveEvent } from "@/lib/aquaevent";
import { claimBlock, claimEventDecor, eventSaveOf, eventTints, hasClaimed, tintedInBag, tintName } from "@/lib/aquaeventclaim";
import { huntCallsLeft, isHuntCaller } from "@/lib/huntcall";
import { kstDate } from "@/lib/kst";
import { HuntCall, huntQuestion } from "@/components/aquarium/HuntCall";
import type { IslandState } from "@/lib/island";
import { BreedCard, EventCard, FishCard, FullCompare, LightShop, MemorialCard, Meter, MorphDexCard, MorphTag } from "@/components/aquarium/AquaCards";
import { AQUA_TRAIT_FILTERS, matchAquaTrait, matchFishQuery, type AquaTraitFilter } from "@/lib/fishfilter";

/** 도감 맨 아래 '사진 출처' — 펼칠 때만 받는다(2026-12-28) */
const PhotoCredits = dynamic(() => import("@/components/PhotoCredits"), { ssr: false, loading: () => <p className="aqua-note">불러오는 중…</p> });

type Tab = "tank" | "grow" | "decor" | "dex";
// 넓히기(2026-11-21 리뷰 ⑨) — 늘리기 네 줄 · 다음 수조 조건이 수조 칸 맨 아래를 길게 늘였다. 따로 한 칸으로 뺐다
const TABS: readonly (readonly [Tab, string])[] = [["tank", "수조"], ["grow", "넓히기"], ["decor", "악세사리"], ["dex", "도감"]];
const KIND_LABEL: Record<DecorKind, string> = { gear: "장비", plant: "수초", rock: "돌 · 나무", ornament: "장식" };
const EFFECT_LABEL = { clean: "물이 오래 깨끗해요", grow: "더 빨리 자라요", feed: "포만이 오래 가요" } as const;
type DexFilter = "all" | "seen" | "missing";
const DEX_FILTERS: readonly (readonly [DexFilter, string])[] = [["all", "전체"], ["seen", "만난 것"], ["missing", "못 만난 것"]];

function duration(h: number): string {
  if (h < 1) return "1시간 안";
  if (h < 48) return `${Math.ceil(h)}시간`;
  return `${Math.ceil(h / 24)}일`;
}
/** 개발 빌드 전용 — 콘솔에서 window.__aquaEvent = "autumn" 처럼 두면 행사 카드 · 3D 그림만 그 행사로 보인다(정산 · 받기는 진짜 날짜 그대로). 배포 빌드엔 없다 */
function devEvent(now: number): ActiveEvent | null {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return null;
  const key = (window as { __aquaEvent?: unknown }).__aquaEvent;
  const def = typeof key === "string" ? eventDef(key) : undefined;
  if (!def) return null;
  const y = Number(new Date(now + 9 * 3_600_000).toISOString().slice(0, 4));
  const o = occurrence(def.key, y) ?? { start: "2026-12-20", end: "2026-12-27" };
  return { def, id: `${def.key}:dev`, start: o.start, end: o.end, daysLeft: 7 };
}

const gradeClass = (g: Grade) => `aqua-grade g-${GRADES.indexOf(g)}`;
/** 도감 빈칸의 길잡이 — 어디서 잡히나 · 정성 얼마면 열리나 */
function dexHint(family: string, stage: 0 | 1 | 2, index: number): string {
  if (stage === 2) return index <= 0 ? "다 키우면 만나요" : `정성 ${careToOpen(index)} 넘게 키우면`;
  const spots = SPOTS.filter((s) => s.pool.some(([k]) => k === family)).map((s) => s.name);
  if (spots.length) return `${spots[0]}${spots.length > 1 ? ` 외 ${spots.length - 1}곳` : ""}에서 잡혀요`;
  // 때 손님 · 보름달 손님 · 주인 — 어느 낚시터 · 언제인지까지(2026-11-26 [사용자: "어디서 잡을 수 있어 ? 잡을 수 있는 조건이 안 보여"] — 예전엔 "때 손님 · 주인으로 와요"뿐이었다)
  // 이벤트 물고기 — 어느 낚시터 · 몇 % · 수조에 있는 동안엔 안 온다(lib/eventfish)
  const ev = eventOf(family);
  if (ev) { const sp = SPOTS.find((x) => x.key === ev.spot); return `이벤트 · ${sp?.name ?? ev.spot}(Lv.${sp?.minLevel ?? 1})에서 던질 때마다 ${Math.round(ev.chance * 100)}% · 수조에 있는 동안엔 안 오고, 보내 주면 다시 와요`; }
  const t = TIMED_FISH.find((x) => x.species === family) ?? MOON_FISH.find((x) => x.species === family);
  if (t) { const sp = SPOTS.find((x) => x.key === t.spot); return `${sp?.name ?? t.spot}(Lv.${sp?.minLevel ?? 1}) · ${t.always ? "아무 때나 드물게 오는 손님" : `${timedLabel(t)}에만 오는 손님`}${t.rare ? ` · 와도 ${Math.round(t.rare * 100)}%만 물어요` : ""}`; }
  const boss = BOSSES.find((b) => b.family === family);
  if (boss) return `${SPOTS.find((x) => x.key === boss.spot)?.name ?? boss.spot}의 주인(Lv.${boss.level})`;
  return "때 손님 · 주인으로 와요";
}

export default function AquariumGame({ coupleId, myUserId, myName = "", partnerName = "", onClose, onOpenIsland, onFish, onFeedFx }: {
  coupleId: string | null;
  /** 누가 보는가 — 소식 · 둘이 돌봄을 사람마다 센다. 빠지면 로그인 정보에서 찾는다(혼자 섬은 "me") */
  myUserId?: string | null;
  /** 수조 사진 카드에 적을 이름(2026-11-13) — 모르면 빈 값(카드엔 날짜만) */
  myName?: string; partnerName?: string;
  onClose: () => void;
  onOpenIsland: () => void;
  onFish: () => void;
  /** 먹이를 준 순간 — 바깥 화면이 따로 반응할 자리(선택). 3D 수조의 먹이 알갱이는 여기가 아니라 feedSignal → scene.feed 가 그린다(2026-11-12 — 이 콜백을 넘기는 곳이 없어 먹이가 안 보였다) */
  onFeedFx?: () => void;
}) {
  useBackClose(onClose);
  const [coach, setCoach] = useState(() => !coachSeen("aquarium"));
  /** 먹이를 준 횟수 — 3D 수조가 바뀐 걸 보고 물고기를 수면으로 모은다(scene.feed) */
  const [feedN, setFeedN] = useState(0);
  // 잡아먹힌 물고기 다시 보기(2026-11-12) — 사냥꾼 시점으로 수조에서 다시 그린다(Aquarium3D → scene.replay). k 는 누를 때마다 바뀐다.
  //   replaying — 다시 보기가 도는 동안 소식 카드 줄을 멈춘다(2026-11-13: 다음 카드가 곧바로 장면을 덮었다). mealDone — 끝 알림을 받은 실제 사냥 장면의 소식 번호
  const [replay, setReplay] = useState<{ n: number; k: number } | null>(null);
  const [replayNote, setReplayNote] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  // 사진 모드가 열린 동안(2026-11-13) — 수조 시계가 서 있어 소식 카드 · 사냥 장면을 띄우지 않는다
  const [photoOpen, setPhotoOpen] = useState(false);
  const [mealDone, setMealDone] = useState<number[]>([]);
  const replayK = useRef(0);
  const [authId, setAuthId] = useState<string | null>(null);
  const who = myUserId ?? authId ?? "me";
  const [row, setRow] = useState<IslandRow | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);
  const [tab, setTab] = useState<Tab>("tank");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // 안내 띠는 머리글 밑에 붙어 스크롤해도 보이지만, 그만큼 수조 윗부분을 가린다 — 5초 뒤 저절로 접는다('바로 놓기'가 있는 동안은 둔다)
  const [justBought, setJustBought] = useState<string | null>(null);
  const [selFish, setSelFish] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [placing, setPlacing] = useState<string | null>(null);
  const [selDecor, setSelDecor] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);
  const [draft, setDraft] = useState<PlacedDecor | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [food, setFood] = useState("flake");
  const [dexFilter, setDexFilter] = useState<DexFilter>("all");
  const [dexTrait, setDexTrait] = useState<AquaTraitFilter>("all");
  const [dexQuery, setDexQuery] = useState("");
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [tankTrait, setTankTrait] = useState<AquaTraitFilter>("all");
  const [tankQuery, setTankQuery] = useState("");
  const [localSeen, setLocalSeen] = useState(0);
  const busyRef = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);

  // 게임 탭이 사람 id 를 안 넘겨 줘도 둘이 각자 소식을 보게 — 세션에서 읽는다(혼자 섬은 사람이 하나라 필요 없다)
  useEffect(() => {
    if (myUserId !== undefined || !coupleId) return;
    let live = true;
    void getAuthInfo().then((i) => { if (live && i) setAuthId(i.id); }).catch(() => {});
    return () => { live = false; };
  }, [myUserId, coupleId]);

  /** 최신 상태를 읽어 정산 → 동작 → 저장. 충돌이면 다시 읽어 한 번 더. 안내는 다음 동작까지 남는다. */
  const act = useCallback(async (make?: (st: IslandState, t: number) => AquaResult): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      // 저장 표식(2026-11-23) — 저장은 들어갔는데 응답만 잃으면(연결 끊김 · 5xx) 예전엔 다시 읽어 같은 동작을 한 번 더 해서 장식 · 단계 · 넓히기 값이
      //   두 번 빠졌다. 첫 시도의 표식이 다시 읽은 상태에 있으면 그 저장은 들어간 것 — 다시 하지 않는다(섬 · 낚시와 같은 방식, islandsync)
      const mark = newSaveMark();
      let landed: { ok: boolean; msg: string | null } | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await loadIsland(coupleId).catch(() => null);
        if (!r) {
          setMsg("불러오지 못했어요. 잠시 후 다시 해 주세요.");
          return false;
        }
        if (attempt > 0 && landed && hasSaveMark(r.state, mark)) {
          setRow(r); setNow(gameNow()); setMsg(landed.msg);
          return landed.ok;
        }
        const t = gameNow(); // 서버 시각에 맞춘 지금 — 폰 날짜를 바꿔 손님 · 돌보기 하루를 다시 열지 못하게
        const synced = syncAqua(r.state, t);
        const res: AquaResult = make ? make(synced.state, t) : { ok: true, state: synced.state };
        if (!res.ok) {
          setMsg(res.reason);
          setRow(r);
          setNow(t);
          if (!synced.dirty) return false; // 정산에 남길 변화가 없으면 저장할 것도 없다
        }
        const sold = synced.netSold ? `대기 그물의 ${synced.netSold}마리가 하루가 지나 팔렸어요 — 하트 +${synced.netCoins.toLocaleString()}` : null;
        const okMsg = res.ok ? [res.note, sold].filter(Boolean).join(" · ") || null : sold;
        landed = { ok: res.ok, msg: okMsg };
        try {
          const saved = await saveIsland(coupleId, r.version, res.ok ? res.state : synced.state, mark);
          setRow(saved);
          setNow(t);
          if (res.ok || sold) setMsg(okMsg);
          return res.ok;
        } catch {
          /* 상대가 그 사이 섬을 바꿨다 — 다시 읽어서 한 번 더 */
        }
      }
      setMsg("저장하지 못했어요. 잠시 후 다시 해 주세요.");
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [coupleId]);

  // 공유 섬 저장소(lib/islandstore)를 본다(2026-11-21 리뷰 ⑩) — 예전엔 수조가 따로 구독하고 상대가 저장할 때마다 섬 전체를 한 번 더 받았다.
  //   저장 응답은 couple.ts 의 onIslandRow 로 저장소에 들어오므로 여기로 다시 온다. 이 화면이 가진 행이 더 새면 그대로 둔다(act 가 막 저장한 행)
  useEffect(() => watchIslandStore(coupleId, (snap) => {
    if (!snap.loaded) return;
    setRow((cur) => (cur && snap.row && snap.row.version < cur.version ? cur : snap.row ?? (snap.error ? cur : null)));
    setNow(gameNow());
    setLoaded(true);
  }), [coupleId]);
  useEffect(() => {
    const iv = setInterval(() => setNow(gameNow()), 60_000);
    return () => clearInterval(iv);
  }, []);

  const view = useMemo(() => (row && now ? syncAqua(row.state, now) : null), [row, now]);
  // 자람 · 알 · 그물 판매 · 오늘의 손님이 생겼으면 한 번 저장한다(도감 · 모습 · 손님이 두 기기에서 같아지게)
  const dirty = view?.dirty ?? false;
  useEffect(() => {
    if (dirty) void act();
  }, [dirty, act]);

  // 본 소식 — 카드는 바로 넘기고, 다 넘긴 뒤 한 번에 저장한다(카드마다 저장을 기다리지 않게)
  const news = view ? unseenNews(view.a, who).filter((n) => n.n > localSeen) : [];
  const savedSeen = view?.a.newsSeen?.[who] ?? 0;
  useEffect(() => {
    if (!busy && news.length === 0 && localSeen > savedSeen) void act((st, t) => seeNews(st, who, localSeen, t));
  }, [busy, news.length, localSeen, savedSeen, who, act]);

  /** 꾸미기 · 놓기를 시작하면 수조를 머리글 밑으로 — 고정 머리글이 수조 윗부분을 가렸다 */
  const showStage = useCallback(() => {
    setMsg(null); // 머리글 밑에 붙는 안내가 수조 윗부분을 다시 가리지 않게
    revealTop(stageRef.current); // 아이폰은 고정 창 안의 scrollIntoView 를 무시했다(2026-11-21, lib/revealtop)
  }, []);

  /** 다시 보기를 연다 — 카드는 수조 탭 밖에도 뜨므로 수조 탭으로 옮기고, 꾸미는 중이면 끝낸다(꾸미는 동안은 수조 시계가 서서 장면이 안 돈다).
   *  요청은 수조가 준비될 때까지 Aquarium3D 가 들고 있다가 틀고, 결과(onReplay)를 받으면 지운다 */
  const startReplay = (n: number) => {
    setReplayNote(null);
    replayK.current += 1;
    setReplay({ n, k: replayK.current });
    setReplaying(true);
    setTab("tank");
    setEditing(false);
    setPlacing(null);
    setMoving(false);
    setDraft(null);
    setSelDecor(null);
    setSelFish(null);
    showStage();
  };
  const onReplay = useCallback((res: string) => {
    setReplay(null); // 처리한 요청 — 수조가 다시 붙어도(탭 · 연결 복구) 또 틀지 않는다
    if (res === "ok") { setReplaying(true); return; }
    setReplaying(false);
    setReplayNote(res === "busy" ? "지금 다른 사냥 장면이 나오는 중이에요 — 끝나면 다시 눌러 주세요" : res === "reduced" ? "움직임 줄이기 설정이라 장면을 보여 줄 수 없어요" : res === "stopped" ? null : res === "error" ? "수조를 열지 못해 장면을 다시 볼 수 없어요" : "이 장면은 다시 볼 수 없어요(모델을 불러오지 못했어요)");
  }, []);
  // 수조가 쏘는 장면 끝 알림(hunt.ts mealEndOf) — 다시 보기 끝이면 카드 줄을 다시 열고, 실제 사냥이면 그 번호를 모아 둔다(카드는 붙기 전에 온 알림도 본다)
  useEffect(() => {
    const onEnd = (e: Event) => {
      const d = mealEndOf(e);
      if (!d) return;
      if (d.replay) setReplaying(false);
      else setMealDone((done) => (done.includes(d.n) ? done : [...done.slice(-19), d.n]));
    };
    window.addEventListener(MEAL_END_EVENT, onEnd);
    return () => window.removeEventListener(MEAL_END_EVENT, onEnd);
  }, []);
  // 끝 알림을 못 들으면(수조가 닫힘 등) 가장 긴 장면 + 모델 기다림 + 물러나기 뒤에 카드 줄을 다시 연다. 요청이 수조에 닿은 뒤부터 잰다
  useEffect(() => {
    if (!replaying || replay) return;
    const t = setTimeout(() => setReplaying(false), (FIGHT_LONGEST + MEAL_LONGEST + MEAL_WAIT_MAX + TEMP_LINGER) * 1000 + 3000);
    return () => clearTimeout(t);
  }, [replaying, replay]);
  // 다시 보기 안내는 수조 위에 잠깐(4초)
  useEffect(() => {
    if (!replayNote) return;
    const t = setTimeout(() => setReplayNote(null), 4000);
    return () => clearTimeout(t);
  }, [replayNote]);

  const shell = (children: ReactNode) => (
    <div className="aqua-shell fixed inset-0 z-[90] overflow-y-auto">
      <div className="mx-auto min-h-full w-full max-w-md pb-10">
        <GameHead title="우리 수조" coins={row?.state.coins} onClose={onClose} />
        {children}
      </div>
    </div>
  );

  if (!loaded) return shell(<p className="p-6 text-center text-sm">불러오는 중…</p>);
  if (!row || !view) {
    return shell(
      <div className="p-6 text-center">
        <p className="text-sm">수조는 섬 하트로 꾸며요. 먼저 섬을 시작해 주세요.</p>
        <ActionButton main className="mt-4" onClick={onOpenIsland}>우리 섬으로 가기</ActionButton>
      </div>,
    );
  }

  const a = view.a;
  const seenForms = formsSeen({ fishing: row?.state.fishing, aquarium: a });
  const coins = view.state.coins;
  // 수조 조명(2026-11-18, lib/aqualight) — 산 것 · 켠 것. 장면(Aquarium3D)과 꾸미기 탭의 가게가 같이 본다
  const lights = aquaLightRec(view.state);
  // 10 · 11단계는 하트만으론 못 산다 — 낚시 기록 조건과 진행을 버튼 위에 보인다(upgradeTank 와 같은 판정)
  const nextGate = tankGate(view.state, a, a.tank + 1);
  /** 상성이 안 맞는 짝(lib/predation) — 배가 고프면 잡아먹는다. 미리 알려 먹이로 지킬 수 있게 */
  const dangers = aquaDangers(a);
  // 잡아먹기 소식 — 24시간 안의 것만 최근 것부터 6개(2026-11-15 — 지나면 다시 보기 목록에서 저절로 빠진다, eatenReplays)
  const eaten = eatenReplays(a.news, now || gameNow());
  const tk = tankOf(a);
  // 계절 수조 행사(2026-11-13, lib/aquaevent) — 정산과 같은 배율로 남은 시간을 보인다. 카드 · 3D 그림은 개발용 덮어쓰기를 따른다
  const fx = aquaEffects(a, modsAt(a.at));
  const dev = devEvent(now);
  const events: ActiveEvent[] = dev ? [dev] : eventsAt(now);
  const nextEv = events.length ? null : nextEventAfter(now);
  const evSave = eventSaveOf(view.state);
  const tints = eventTints(evSave, a.placed);
  const guest = a.req ? eventGuest(a.req.day) : null;
  const block = a.fish.length ? growBlock(a) : null;
  const left = careHoursLeft(a);
  const sel = a.fish.find((f) => f.id === selFish) ?? null;
  const decorSel = a.placed.find((p) => p.id === selDecor) ?? null;
  const bagList = Object.entries(a.bag).filter(([, n]) => n > 0);
  const nextTank = TANKS[a.tank];
  const nextWide = WIDE_STEPS[a.wide ?? 0], nextDeep = DEEP_STEPS[a.deepen ?? 0], nextSink = SINK_STEPS[a.sink ?? 0];
  const coupons = junkCoupons(view.state, a);
  const foods = FOODS.filter((x) => x.cost === 0 || (a.food?.[x.key] ?? 0) > 0);
  const pick = foods.some((x) => x.key === food) ? food : "flake";
  const hiddenFish = a.alien?.fish.length ?? 0;
  // 오늘 할 일(2026-11-21 리뷰 ④ · ⑦, lib/aquatoday) — 급한 순서. 누르면 그 일을 하거나 그 칸으로 간다
  const today = aquaTodayItems(a);
  // 다음 사냥 시각(2026-11-21 리뷰 ③) — 사냥 기회는 정해진 시각표라 미리 알 수 있다(먹이를 안 준다고 칠 때)
  const huntAt = dangers.length ? nextHuntAt(a, now || gameNow()) : null;
  // 저절로 나는 다음 싸움(2026-12-29, lib/brawl) — 때와 짝이 정해져 있어 미리 알린다. 하루 안의 것만
  const fightAhead = nextFight(a, now || gameNow()), brawl = fightAhead && fightAhead.at - (now || gameNow()) < 86_400_000 ? fightAhead : null;
  function onToday(k: AquaTodayKey) {
    if (k === "hunter" || k === "feed") { void feed(); return; }
    if (k === "water") { void act((st, t) => cleanWater(st, t, { who })); return; }
    const id = k === "request" ? "aqua-req" : k === "net" ? "aqua-net" : "aqua-full";
    document.getElementById(id)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function onPlaceAt(x: number, y: number) {
    if (busy) return;
    if (!editing || (!placing && !(moving && selDecor))) return;
    if (moving && selDecor) {
      if (decorSel) setDraft({ ...(draft ?? decorSel), x, y });
    } else if (placing) {
      setDraft({ ...(draft ?? { id: -1, key: placing, rotation: 0, scale: 1 }), x, y });
    }
  }

  async function confirmPlacement() {
    if (!draft || busy) return;
    const p = draft, pose = decorPose(p);
    const ok = await act((st, t) => p.id === -1 ? placeDecor(st, p.key, p.x, p.y, t, pose) : moveDecor(st, p.id, p.x, p.y, t, pose));
    if (ok) { setDraft(null); setPlacing(null); setMoving(false); setSelDecor(null); }
  }

  async function release(f: AquaFish) {
    const reward = releaseReward(f), xp = releaseXp(f);
    // 보내 주면 그 낚시터 주인이 빨리 온다(2026-11-18, lib/bosscall) — 몇 시간인지 · 왜 효과가 없는지 미리 말한다(저장도 같은 계산)
    const plan = view && f.stage === 2 ? releaseBossPlan(view.state, f.id, gameNow()) : null;
    // 다 키워 보내면 잡은 낚시터 숙련도 +3(2026-11-21 리뷰 ⑥ — releaseToSea 가 같은 저장에서 더한다)
    const origin = view && f.stage === 2 ? releaseSpot(f, view.a.life) : undefined;
    const mastery = origin ? ` ${SPOTS.find((x) => x.key === origin)?.name ?? "그 낚시터"} 숙련도도 +${MASTERY_RELEASE_N} 올라요.` : "";
    // 24시간을 모아야 하루 일찍 온다 — '몇 시간 빨리'만 말하면 다시 나타나는 날이 그대로인데 거짓말이 된다(2026-11-18 화면 확인)
    const call = !plan ? "" : "total" in plan
      ? ` 바다에서 소문이 퍼져 ${plan.name}에게 ${plan.add}시간이 모여요 — 24시간마다 하루 일찍 와요(지금 ${plan.total % 24 === 0 && plan.days > 0 ? 24 : plan.total % 24}/24${plan.days > 0 ? ` · 이번에 하루 당겨져 ${plan.left}일 뒤` : ""}).`
      : ` (${plan.name}: ${plan.why})`;
    const ok = await confirmDialog(f.crown ? {
      // 주인은 며칠을 겨뤄 잡았고, 다시 나타나기까지 7일이 걸린다 — 흔한 물고기와 같은 확인창으로 보내면 안 된다
      message: `${f.crown} — 낚시터의 주인이에요. 정말 보내 줄까요?`,
      detail: `하트 ${reward.toLocaleString()}개를 받아요.${mastery} 주인은 다시 잡으려면 며칠을 다시 겨뤄야 하고, 왕관 쓴 모습은 수조에서 사라져요.${call}`,
      confirmText: "그래도 보내 주기",
      danger: true,
    } : {
      message: `${josa(fishName(f), "을/를")} 보내 줄까요?`,
      detail: `하트 ${reward.toLocaleString()}개${xp > 0 ? ` · 낚시 경험치 +${xp}` : ""}를 받아요.${f.stage !== 2 ? " 다 키워서 보내면 더 받고, 그 낚시터 주인도 빨리 와요." : ""}${call}${mastery} 도감 기록은 남아요.`,
      confirmText: "보내 주기",
    });
    if (!ok) return;
    setSelFish(null);
    void act((st, t) => {
      const r = releaseToSea(st, f.id, t);
      return r.ok ? { ok: true, state: r.state, note: r.note } : r;
    });
  }

  /** 사냥시키기(2026-12-28, lib/huntcall) — 고른 그 한 마리와만 붙는다(저장할 때 다시 견준다). 범고래 · 북극곰이 아니면 싸움 붙이기. 저장되면 소식을 보고 수조가 사냥 장면을 연다 */
  async function hunt(pred: AquaFish, prey: AquaFish, odds: number) {
    if (busy || !(await confirmDialog(huntQuestion(a, pred, prey, odds)))) return;
    const ok = await act((st, t) => (isHuntCaller(pred.family) ? huntNow : fightNow)(st, pred.id, prey.id, t));
    if (ok) document.querySelector(".aqua-stage")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  async function feed() {
    const ok = await act((st, t) => feedFish(st, t, { food: pick, who }));
    if (ok) {
      setFeedN((n) => n + 1);
      onFeedFx?.();
    }
  }

  function startPlacing(key: string) {
    setTab("tank");
    setEditing(true);
    setPlacing(key);
    setSelDecor(null);
    setMoving(false);
    setDraft(null);
    setSelFish(null);
    setJustBought(null);
    showStage();
  }

  return shell(
    <div className="px-4">
      {coach && <GameCoach fixed id="aquarium" title="우리 수조" steps={["낚시로 담은 물고기가 여기서 자라요", "먹이와 물을 챙겨 주면 오래 키워 다 큰 모습이 돼요", "장식을 사서 놓고, 수조를 넓힐 수 있어요"]} onDone={() => setCoach(false)} />}
      <div className="aqua-tabs" role="tablist" aria-label="우리 수조">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" id={`aqua-tab-${k}`} aria-controls={`aqua-panel-${k}`} aria-selected={tab === k} className={`tap ${tab === k ? "is-on" : ""}`} disabled={busy} onClick={() => { if (k !== tab) { setReplay(null); setReplaying(false); } setTab(k); setDraft(null); setPlacing(null); setMoving(false); }}>{label}</button>
        ))}
      </div>
      {msg && <MsgTimer msg={msg} hold={!!justBought && (a.bag[justBought] ?? 0) > 0} onDone={() => setMsg((m) => (m === msg ? null : m))} />}
      {msg && (
        <div className="aqua-msg" aria-live="polite">
          <p>{msg}</p>
          {justBought && (a.bag[justBought] ?? 0) > 0 && <ActionButton main disabled={busy} onClick={() => startPlacing(justBought)}>바로 놓기</ActionButton>}
          <CloseButton onClose={() => setMsg(null)} ariaLabel="안내 닫기" />
        </div>
      )}

      <div role="tabpanel" id={`aqua-panel-${tab}`} aria-labelledby={`aqua-tab-${tab}`}>
      {tab === "tank" && (
        <>
          {today.length > 0 && (
            <div className="aqua-today" role="group" aria-label="수조 오늘 할 일">
              {today.map((x) => (
                <button key={x.key} type="button" className={`tap aqua-today-chip ${x.urgent ? "is-urgent" : ""} is-${x.key}`} disabled={busy} onClick={() => onToday(x.key)}>{x.text}</button>
              ))}
            </div>
          )}
          <div ref={stageRef} className="aqua-stage">
            <Aquarium3D feedSignal={feedN} feedX={feedSpot(feedN, a.wide)} view={{ aquarium: a, editing, placing: !!placing || moving, selectedFish: selFish, selectedDecor: selDecor, preview: draft, season: { keys: events.map((e) => e.def.key), tints, clock: gameNow, seed: coupleId ?? "" }, light: lights.on }}
              onFish={id => { if (id < 0) setSelFish(null); else if (selFish !== id) setSelFish(id); }}
              onDecor={id => { if (!placing && !moving) setSelDecor(id); }} onPlace={onPlaceAt} replaySignal={replay} onReplay={onReplay} replaying={replaying} replayNote={replayNote}
              people={[myName, partnerName]} onPhoto={setPhotoOpen} />
          </div>
          {/* 고른 물고기 카드는 수조 바로 아래(2026-11-23) — 목록에서 고르면 수조로 올라가는데(revealTop) 카드가 게이지 · 버튼 아래라 보내기 · 이름 짓기를 하려면 다시 내려가야 했다 */}
          {sel && !editing && <FishCard key={sel.id} f={sel} a={a} seen={seenForms} now={now} who={who} couple={!!coupleId} busy={busy}
            hunt={isHuntCaller(sel.family) || isArmed(sel.family) ? <HuntCall f={sel} a={a} mode={isHuntCaller(sel.family) ? "hunt" : "fight"} choices={isHuntCaller(sel.family) ? huntChoices(a, sel.id) : rivalChoices(a, sel.id)} left={huntCallsLeft(view.state, sel.id, kstDate(now || gameNow()))} busy={busy} hunting={replaying || news.some((x) => x.ate)} onGo={(prey, odds) => void hunt(sel, prey, odds)} /> : undefined}
            onRelease={() => void release(sel)} onName={(name) => act((st, t) => nameFish(st, sel.id, name, t, coupleId ? who : undefined))} />}


          {a.fish.length === 0 ? (
            <section className="aqua-card aqua-empty-card">
              <header><strong>아직 물고기가 없어요</strong></header>
              <p className="aqua-note">낚시로 담아 오세요 — 끌어올린 물고기를 &lsquo;수조에 담기&rsquo; 하면 여기서 자라요.</p>
              <ActionButton main wide onClick={onFish}>낚시하러 가기</ActionButton>
            </section>
          ) : <ActionButton main wide onClick={onFish}>낚시하러 가기</ActionButton>}
          {hiddenFish > 0 && <p className="aqua-note mt-2">새 버전에서만 보이는 물고기 {hiddenFish}마리가 함께 살아요 — 앱을 새로 고치면 보여요.</p>}

          <div className="aqua-meters">
            <Meter label="포만" value={a.hunger} marks={[{ at: GOOD_HUNGER, label: "정성" }]} />
            <Meter label="물 상태" value={a.water} marks={[{ at: GOOD_WATER, label: "정성" }, { at: MIN_WATER, label: "성장 멈춤" }]} />
            {dangers.length > 0 && (
              <p className={`aqua-danger ${a.hunger < 60 ? "is-hungry" : ""}`} role="note">
                <b>상성 주의</b> {dangerLine(dangers)}
                <small>{huntAt ? `먹이를 안 주면 ${kstWhen(huntAt, now)}에 잡아먹을 수 있어요${a.hunger < HUNGRY_BELOW ? " — 배가 고파요, 지금 먹이를 주세요" : ""}` : a.hunger < HUNGRY_BELOW ? "배가 고파요 — 지금 먹이를 주지 않으면 잡아먹힐 수 있어요" : `포만이 ${HUNGRY_BELOW} 밑으로 내려가면 잡아먹어요`}</small>
              </p>
            )}
            {brawl && (
              <p className="aqua-danger" role="note">
                <b>싸움 예감</b> {josa(fishNick(a, brawl.a.id) ?? fishName(brawl.a), "과/와")} {josa(fishNick(a, brawl.b.id) ?? fishName(brawl.b), "이/가")} 서로 노려봐요
                <small>{kstWhen(brawl.at, now)}쯤 싸움이 나요 — 앱을 안 봐도 일어나고, 진 쪽은 수조에서 사라져요</small>
              </p>
            )}
            {eaten.length > 0 && (
              <details className="aqua-eaten-log" aria-label="잡아먹힌 물고기">
                <summary className="aqua-eaten-log-head"><b>잡아먹힌 물고기 {eaten.length}</b><small>눌러서 사냥꾼 시점으로 다시 보기</small></summary>
                <ul>
                  {eaten.map((g) => (
                    <li key={g.n}>
                      <span className="aqua-eaten-log-pics" aria-hidden><span><FishArt artKey={fishArtKey({ family: g.family, stage: g.stage, species: g.species })} /></span><i>▶</i><span className="is-gone"><FishArt artKey={fishArtKey(g.ate!)} /></span></span>
                      <span className="min-w-0 flex-1"><strong>{josa(fishName({ family: g.family, stage: g.stage, species: g.species }), "이/가")} {fishName(g.ate!)}</strong></span>
                      <button type="button" className="tap aqua-replay" onClick={() => startReplay(g.n)} aria-label={`${fishName(g.ate!)} 잡아먹힌 장면 다시 보기`}>▶ 다시 보기</button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
          {a.fish.length > 0 && (
            <p className="aqua-note mt-1">
              {left.feed > 0 ? `다음 먹이까지 ${duration(left.feed)}` : "지금 먹이를 주세요 — 정성이 멈췄어요"} · {left.clean > 0 ? `물 갈기까지 ${duration(left.clean)}` : "물을 갈아 주세요"} · 표시선 위에서만 정성이 쌓여요
            </p>
          )}
          {block && <p className="aqua-warn">{block}</p>}
          {foods.length > 1 && (
            <div className="aqua-food" role="radiogroup" aria-label="먹이 고르기">
              {foods.map((x) => (
                <button key={x.key} type="button" role="radio" aria-checked={pick === x.key} className={`tap ${pick === x.key ? "is-on" : ""}`} onClick={() => setFood(x.key)}>
                  {x.name}{x.cost > 0 ? ` ×${a.food?.[x.key] ?? 0}` : ""}
                </button>
              ))}
            </div>
          )}
          <div className="aqua-actions">
            <ActionButton main disabled={busy} onClick={() => void feed()}>먹이 주기</ActionButton>
            <ActionButton disabled={busy || coins < waterPrice(a.tank)} onClick={() => { void act((st, t) => cleanWater(st, t, { who })); }}>물 갈기 <span className="aqua-price"><Coin /> {waterPrice(a.tank)}</span></ActionButton>
            <ActionButton
              on={editing}
              onClick={() => {
                const on = !editing;
                setEditing(on);
                setPlacing(null);
                setSelDecor(null);
                setMoving(false);
                setDraft(null);
                setSelFish(null);
                if (on) showStage();
              }}
            >
              {editing ? "꾸미기 끝" : "꾸미기"}
            </ActionButton>
          </div>

          <EventCard events={events} next={nextEv} busy={busy} claimed={(id) => hasClaimed(view.state, id)}
            why={(k) => claimBlock(view.state, k, now)} onClaim={(k) => void act((st, t) => claimEventDecor(st, k, t))} />

          {editing && (
            <section className="aqua-card">
              <header><strong>꾸미기</strong><small>놓은 것 {a.placed.length}/{tk.decor}</small></header>
              <p className="aqua-note">장식을 고르고 수조 바닥을 눌러 미리 보세요. 두 장식을 가까이 두면 조합이 생겨요(찾은 조합 {(a.combos ?? []).length}/{AQUA_COMBOS.length}).</p>
              {fx.combos.length > 0 && <p className="aqua-note">지금 조합: {fx.combos.map((id) => AQUA_COMBOS.find((c) => c.id === id)?.name).join(" · ")} · 성장 +{Math.round(fx.comboGrow * 100)}%</p>}
              {(placing || moving) && <div className="aqua-placement-tools" aria-label="3D 장식 배치 조절">
                <strong>{decorOf(draft?.key ?? placing ?? decorSel?.key ?? "")?.name} · {draft ? "미리보기" : "바닥을 눌러 주세요"}</strong>
                {draft && <>
                  <div className="aqua-placement-buttons">
                    <ActionButton disabled={busy} aria-label="장식 왼쪽으로 30도 회전" onClick={() => setDraft(p => p && ({ ...p, rotation: decorPose(p).rotation - 30 }))}>↶ 30°</ActionButton>
                    <ActionButton disabled={busy} aria-label="장식 오른쪽으로 30도 회전" onClick={() => setDraft(p => p && ({ ...p, rotation: decorPose(p).rotation + 30 }))}>↷ 30°</ActionButton>
                    <span>{Math.round(decorPose(draft).rotation)}°</span>
                  </div>
                  <label>크기 {Math.round(decorPose(draft).scale * 100)}%
                    <input aria-label="장식 크기" type="range" min="60" max="160" step="10" disabled={busy} value={Math.round(decorPose(draft).scale * 100)} onChange={e => setDraft(p => p && ({ ...p, scale: Number(e.target.value) / 100 }))} />
                  </label>
                  <ActionButton main wide disabled={busy} onClick={() => void confirmPlacement()}>{busy ? "저장 중…" : "이 위치에 배치 확정"}</ActionButton>
                </>}
                <ActionButton disabled={busy} onClick={() => { setDraft(null); setPlacing(null); setMoving(false); }}>배치 취소</ActionButton>
              </div>}
              {a.placed.length > 0 && <div className="aqua-3d-decor-list" aria-label="놓인 장식 선택">
                {a.placed.map(p => <ActionButton key={p.id} aria-pressed={selDecor===p.id}
                  disabled={busy} onClick={() => { setSelDecor(p.id); setMoving(false); setPlacing(null); setDraft(null); }}>{(tints[p.id] && tintName(tints[p.id])) || decorOf(p.key)?.name}</ActionButton>)}
              </div>}
              {decorSel && !moving ? (
                <div className="aqua-row">
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{(tints[decorSel.id] && tintName(tints[decorSel.id])) || decorOf(decorSel.key)?.name}</span>
                  <ActionButton disabled={busy} onClick={() => { setMoving(true); setPlacing(null); setDraft({ ...decorSel, ...decorPose(decorSel) }); showStage(); }}>이동·회전·크기</ActionButton>
                  <ActionButton
                    disabled={busy} onClick={() => {
                      const id = decorSel.id;
                      setSelDecor(null);
                      setDraft(null);
                      void act((st, t) => storeDecor(st, id, t));
                    }}
                  >
                    보관함으로
                  </ActionButton>
                </div>
              ) : bagList.length === 0 ? (
                <p className="aqua-note">보관함이 비었어요. 악세사리 칸에서 사 오거나, 놓인 것을 눌러 옮겨 보세요.</p>
              ) : (
                <div className="aqua-bag">
                  {bagList.map(([k, n]) => {
                    const lim = tintedInBag(evSave, k, a.placed.filter((p) => p.key === k).length);
                    const tintHex = lim.length > 0 ? eventTintCss(lim[0]) : null;
                    const glowHex = lim.length > 0 ? eventGlowCss(lim[0]) : null;
                    const picStyle = tintHex ? ({ "--ev-tint": tintHex, ...(glowHex ? { "--ev-glow": glowHex } : {}) } as React.CSSProperties) : undefined;
                    return (
                    <button
                      key={k}
                      type="button"
                      className={`tap ${placing === k ? "is-on" : ""}`}
                      aria-label={`${decorOf(k)?.name ?? k}${n > 1 ? ` ×${n}` : ""}`}
                      aria-pressed={placing === k}
                      disabled={busy}
                      onClick={() => {
                        setPlacing(placing === k ? null : k);
                        setSelDecor(null);
                        setMoving(false);
                        setDraft(null);
                        if (placing !== k) showStage();
                      }}
                    >
                      <span className={`aqua-bag-pic ${tintHex ? "has-event-tint" : ""}`} style={picStyle}><DecorArt artKey={k} /></span>
                      <small>{decorOf(k)?.name}{n > 1 ? ` ×${n}` : ""}</small>
                      {lim.length > 0 && <small className="aqua-event-tag" style={tintHex ? { color: tintHex } : undefined}>한정 {lim.length}</small>}
                    </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {a.fish.length > 0 && (() => {
            const shownFish = a.fish.filter((f) => matchAquaTrait(f.family, tankTrait) && matchFishQuery(f.family, tankQuery, `${fishNick(a, f.id) ?? ""} ${fishName(f)}`));
            const filtering = tankTrait !== "all" || tankQuery.trim().length > 0;
            return (
            <section className="aqua-card">
              <header><strong>우리 물고기</strong><small>{filtering ? `${shownFish.length}/${a.fish.length}마리` : `${a.fish.length}마리`}</small></header>
              {(a.fish.length >= 4 || filtering) && (
                <>
                  <div className="aqua-food mt-2" role="radiogroup" aria-label="우리 물고기 거르기">
                    {AQUA_TRAIT_FILTERS.map(([k, label]) => (
                      <button key={k} type="button" role="radio" aria-checked={tankTrait === k} className={`tap ${tankTrait === k ? "is-on" : ""}`} onClick={() => setTankTrait(k)}>{label}</button>
                    ))}
                  </div>
                  <div className="mt-2">
                    <input
                      type="search"
                      value={tankQuery}
                      onChange={(e) => setTankQuery(e.target.value)}
                      placeholder="수조 물고기 이름·별명 검색…"
                      aria-label="수조 물고기 검색"
                      className="w-full rounded-xl border border-black/10 bg-white/80 px-3 py-1.5 text-sm text-inherit outline-none focus:border-sky-500/60 dark:border-white/15 dark:bg-white/10"
                    />
                  </div>
                </>
              )}
              {shownFish.length === 0 ? (
                <p className="aqua-note mt-2">조건에 맞는 물고기가 없어요.</p>
              ) : (
              <ul className="aqua-list">
                {shownFish.map((f) => {
                  const sp = speciesOf(f.species);
                  return (
                    <li key={f.id}>
                      <button type="button" className={`tap ${selFish === f.id ? "is-on" : ""}`} aria-pressed={selFish === f.id} onClick={() => { const on = selFish !== f.id; setSelFish(on ? f.id : null); /* 2026-11-14 [사용자: "하단에 물고기 선택하면 수조에 포커싱 되도록"] — 목록은 수조 아래라 골라도 카메라가 다가가는 걸 못 봤다. 고르면 수조로 올라간다 */ if (on) revealTop(stageRef.current); }}>
                        <span className="aqua-thumb"><FishArt artKey={fishArtKey(f)} morph={fishMorph(a, f)} /></span>
                        {/* 변이 표는 이름 칸 안에 — 오른쪽 등급 · 남은 시간 칸을 375px 밖으로 밀어내지 않게(넘치면 길이 글이 먼저 잘린다) */}
                        <span className="min-w-0 flex-1 truncate font-bold">{fishNick(a, f.id) ? <>{fishNick(a, f.id)} <small className="font-normal">{fishName(f)}</small></> : fishName(f)}<MorphTag morph={fishMorph(a, f)} /> <small className="font-normal">{fmtCm(fishCm(f))}{f.bred ? " · 수조에서 태어남" : ""}</small></span>
                        {f.stage === 2 ? (sp ? <span className={gradeClass(sp.grade)}>{sp.grade}</span> : <small>다 컸어요</small>) : <small>{duration(hoursLeft(a, f))} 남음</small>}
                        {isEventFamily(f.family) && <span className="aqua-grade is-event">이벤트</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              )}
            </section>
            );
          })()}
          <BreedCard a={a} />

          {a.req && (
            <section id="aqua-req" className="aqua-card aqua-req">
              <header><strong>오늘의 손님</strong><small><Coin /> {a.req.reward}</small></header>
              {guest && <p className="aqua-note aqua-event-guest">{guest.event.name} 손님 — {josa(guest.name, "이/가")} 찾아왔어요</p>}
              <p className="aqua-note">{requestText(a.req)}</p>
              {a.req.done ? <p className="aqua-note">손님이 기뻐하며 돌아갔어요. 내일 또 와요.</p> : (
                <ActionButton wide main={requestMet(a)} disabled={busy || !requestMet(a)} onClick={() => void act((st, t) => claimRequest(st, t))}>
                  {requestMet(a) ? `보여 주기 · 하트 +${a.req.reward}` : "아직 준비가 안 됐어요"}
                </ActionButton>
              )}
            </section>
          )}

          {(a.net?.length ?? 0) > 0 && (
            <section id="aqua-net" className="aqua-card">
              <header><strong>대기 그물</strong><small>{a.net!.length}/{NET_MAX} · 하루가 지나면 잡을 때 값에 팔려요</small></header>
              <ul className="aqua-net">
                {a.net!.map((n, i) => (
                  <li key={`${n.family}-${n.at}-${i}`} className="aqua-net-row">
                    <span className="aqua-thumb"><FishArt artKey={fishArtKey(n)} /></span>
                    <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{fishName(n)}</strong><small>{duration(netHoursLeft(n, now))} 남음</small></span>
                    <ActionButton main disabled={busy || fishRoom(a) <= 0} onClick={() => void act((st, t) => netToTank(st, netKeyOf(n), t))}>수조로</ActionButton>
                    <ActionButton disabled={busy} onClick={() => void act((st, t) => sellNet(st, netKeyOf(n), t))}><span className="aqua-price"><Coin /> {n.value.toLocaleString()}</span></ActionButton>
                  </li>
                ))}
              </ul>
              {fishRoom(a) <= 0 && <p className="aqua-note mt-2">수조가 가득 찼어요 — 한 마리를 보내 주면 옮길 수 있어요.</p>}
            </section>
          )}

          {fishRoom(a) <= 0 && a.fish.length > 0 && <FullCompare a={a} st={view.state} now={now} busy={busy} onRelease={(f) => void release(f)} />}
          {coupons > 0 || Object.keys(a.food ?? {}).length > 0 ? (
            <details className="aqua-card aqua-foodshop">
              <summary>먹이 만들기 · 분리수거 쿠폰 {coupons}장</summary>
              <p className="aqua-note">낚시에서 건진 쓰레기 하나가 쿠폰 한 장이에요(수집함 숫자는 그대로예요). 좋아하는 먹이를 주면 정성이 더 쌓이고 조금 더 빨리 자라요.</p>
              <ul className="aqua-shop is-flat">
                {FOODS.filter((x) => x.cost > 0).map((x) => (
                  <li key={x.key}>
                    <span className="min-w-0 flex-1"><strong>{x.name}</strong><small>{x.desc} · 남은 {a.food?.[x.key] ?? 0}번</small></span>
                    <ActionButton disabled={busy || coupons < x.cost} onClick={() => void act((st, t) => makeFood(st, x.key, t))}>쿠폰 {x.cost}장</ActionButton>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          {(a.life?.memorial.length ?? 0) > 0 && <MemorialCard a={a} />}
        </>
      )}

      {tab === "grow" && (
        <>
          <p className="aqua-note mt-3">수조를 키우면 물고기 · 장식 칸이 늘어요. 옆 · 앞뒤 · 아래로 늘리기는 단계와 따로 가요.</p>
          <section className="aqua-card">
            <header><strong>{tk.name}</strong><small>물고기 {fishCount(a)}/{tk.fish} · 악세사리 {a.placed.length}/{tk.decor}</small></header>
            <p className="aqua-note">
              아름다움 {fx.beauty}{fx.beautyGrow > 0 ? ` · 성장 +${Math.round((fx.beautyGrow + fx.comboGrow) * 100)}%` : ""} · 먹이 한 번에 {Math.round(fx.hungerHours)}시간 · 물 한 번에 {Math.round(fx.waterHours)}시간
            </p>
            {nextWide ? (
              <ActionButton wide className="aqua-btn-wrap" disabled={busy || coins < nextWide.price} onClick={() => void act((st, t) => widenTank(st, t))}>
                옆으로 늘리기 {(a.wide ?? 0) + 1}/{WIDE_STEPS.length}{(a.wide ?? 0) >= 3 ? " · 폭 1.5배" : ""} · 물고기 +{nextWide.fish} · 장식 +{nextWide.decor} <span className="aqua-price"><Coin /> {nextWide.price.toLocaleString()}</span>
              </ActionButton>
            ) : <p className="aqua-note">어항을 옆으로 끝까지 늘렸어요</p>}
            {nextDeep ? (
              <ActionButton wide className="aqua-btn-wrap" disabled={busy || coins < nextDeep.price} onClick={() => void act((st, t) => deepenTank(st, t))}>
                앞뒤로 늘리기 {(a.deepen ?? 0) + 1}/{DEEP_STEPS.length} · 깊이 1.5배 · 물고기 +{nextDeep.fish} · 장식 +{nextDeep.decor} <span className="aqua-price"><Coin /> {nextDeep.price.toLocaleString()}</span>
              </ActionButton>
            ) : <p className="aqua-note">어항을 앞뒤로 끝까지 늘렸어요</p>}
            {nextSink ? (
              <ActionButton wide className="aqua-btn-wrap" disabled={busy || coins < nextSink.price} onClick={() => void act((st, t) => sinkTank(st, t))}>
                아래로 깊게 {(a.sink ?? 0) + 1}/{SINK_STEPS.length} · 수심 1.5배 · 물고기 +{nextSink.fish} · 장식 +{nextSink.decor} <span className="aqua-price"><Coin /> {nextSink.price.toLocaleString()}</span>
              </ActionButton>
            ) : <p className="aqua-note">어항을 끝까지 깊게 했어요</p>}
            {nextTank && nextGate.items.length > 0 && (
              <div className={`aqua-gate ${nextGate.ok ? "is-ok" : ""}`}>
                <strong>{nextTank.name} — {nextGate.ok ? "조건을 다 채웠어요" : "이 기록이 있어야 열려요"}</strong>
                <ul>
                  {nextGate.items.map((x) => (
                    <li key={x.label} className={x.have >= x.need ? "is-done" : ""}>
                      <span>{x.label}</span>
                      <i aria-hidden><b style={{ width: `${Math.min(1, x.have / x.need) * 100}%` }} /></i>
                      <small>{Math.min(x.have, x.need).toLocaleString()}/{x.need.toLocaleString()}</small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nextTank ? (
              <ActionButton wide className="aqua-btn-wrap" disabled={busy || coins < nextTank.price || !nextGate.ok} onClick={() => void act((st, t) => upgradeTank(st, t))}>
                수조 넓히기 · {nextTank.name} · 물고기 {tk.fish}→{tankOf({ ...a, tank: a.tank + 1 }).fish} <span className="aqua-price"><Coin /> {nextTank.price.toLocaleString()}</span>
              </ActionButton>
            ) : <p className="aqua-note">가장 큰 수조예요.</p>}
          </section>
        </>
      )}

      {tab === "decor" && (
        <>
          <LightShop owned={lights.owned} on={lights.on} coins={coins} busy={busy}
            onBuy={(k) => void act((st) => buyAquaLight(st, k))} onSet={(k) => void act((st) => setAquaLight(st, k))} />
          {fx.beautyGrow >= BEAUTY_GROW_CAP && <p className="aqua-note mt-3">아름다움 성장 보너스가 가득 찼어요(+{Math.round(BEAUTY_GROW_CAP * 100)}%) — 장식을 더 놓으면 보기만 좋아져요. 조합은 따로 성장을 더해요.</p>}
          {(["gear", "plant", "rock", "ornament"] as const).map((kind) => (
            <section key={kind} className="aqua-card">
              <header><strong>{KIND_LABEL[kind]}</strong>{kind === "gear" && <small>종류마다 가장 좋은 하나만 들어요</small>}</header>
              {/* 짧게(2026-12-07) — 이미 더 좋은 것이 든 장비는 사도 안 들어서 줄 대신 이름만 한 줄로(보관함에 있으면 그대로 줄로 둔다) */}
              <ul className="aqua-shop is-flat">
                {DECOR.filter((x) => x.kind === kind && !(gearOutclassed(a, x.key) && !(a.bag[x.key] ?? 0))).map((x) => {
                  const better = gearOutclassed(a, x.key);
                  const combos = AQUA_COMBOS.filter((c) => c.a === x.key || c.b === x.key);
                  return (
                    <li key={x.key} className={better ? "is-locked" : ""}>
                      <button type="button" className="aqua-shop-pic aqua-preview-trigger" aria-label={`${x.name} 3D 미리보기`} onClick={() => setInspect(x.key)}><DecorArt artKey={x.key} /><small>3D 보기</small></button>
                      <span className="min-w-0 flex-1">
                        <strong>{x.name}</strong>
                        <small>
                          {x.effect ? `${EFFECT_LABEL[x.effect.type]} +${Math.round(x.effect.amount * 100)}%` : `아름다움 +${decorBeauty(x)}`}
                          {(a.bag[x.key] ?? 0) > 0 ? ` · 보관 ${a.bag[x.key]}` : ""}
                        </small>
                        {better && <small className="aqua-lock">이미 더 좋은 {josa(better, "이/가")} 있어요 — 사도 안 들어요</small>}
                        {combos.length > 0 && <small>조합: {combos.map((c) => `${c.name}(${decorOf(c.a === x.key ? c.b : c.a)?.name})${(a.combos ?? []).includes(c.id) ? " ✓" : ""}`).join(" · ")}</small>}
                      </span>
                      <ActionButton disabled={busy || coins < x.price} onClick={() => { setJustBought(x.key); void act((st, t) => buyDecor(st, x.key, t)); }}>
                        <span className="aqua-price"><Coin /> {x.price.toLocaleString()}</span>
                      </ActionButton>
                    </li>
                  );
                })}
              </ul>
              {(() => {
                const past = DECOR.filter((x) => x.kind === kind && gearOutclassed(a, x.key) && !(a.bag[x.key] ?? 0));
                return past.length > 0 && <p className="aqua-note fish-later">이미 더 좋은 장비가 있어 사도 안 드는 것: {past.map((x) => x.name).join(" · ")}</p>;
              })()}
            </section>
          ))}
        </>
      )}

      {tab === "dex" && (
        <>
          <p className="aqua-note mt-3">
            만난 물고기 {ALL_FORMS.filter((x) => seenForms.has(x.key)).length}/{ALL_FORMS.length} · 치어 · 어린 모습 · 다 큰 모습이 각각 한 칸이에요
            {Object.keys(a.released ?? {}).length > 0 && ` · 바다로 보내 준 물고기 ${Object.values(a.released ?? {}).reduce((n, v) => n + v, 0)}마리`}
            {` · 찾은 장식 조합 ${(a.combos ?? []).length}/${AQUA_COMBOS.length}`}
          </p>
          <div className="aqua-food mt-2" role="radiogroup" aria-label="도감 거르기">
            {DEX_FILTERS.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={dexFilter === k} className={`tap ${dexFilter === k ? "is-on" : ""}`} onClick={() => setDexFilter(k)}>{label}</button>)}
          </div>
          <div className="aqua-food mt-2" role="radiogroup" aria-label="도감 특성 거르기">
            {AQUA_TRAIT_FILTERS.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={dexTrait === k} className={`tap ${dexTrait === k ? "is-on" : ""}`} onClick={() => setDexTrait(k)}>{label}</button>)}
          </div>
          <div className="mt-2">
            <input
              type="search"
              value={dexQuery}
              onChange={(e) => setDexQuery(e.target.value)}
              placeholder="도감 물고기 이름 검색…"
              aria-label="도감 물고기 검색"
              className="w-full rounded-xl border border-black/10 bg-white/80 px-3 py-1.5 text-sm text-inherit outline-none focus:border-sky-500/60 dark:border-white/15 dark:bg-white/10"
            />
          </div>
          <MorphDexCard a={a} />
          {(() => {
            const filtering = dexFilter !== "all" || dexTrait !== "all" || dexQuery.trim().length > 0;
            const matchedFams = FAMILIES.filter((fam) => matchAquaTrait(fam.key, dexTrait) && matchFishQuery(fam.key, dexQuery));
            const cards = matchedFams.map((fam) => {
              const forms = ALL_FORMS.filter((x) => x.family === fam.key);
              const met = forms.filter((x) => seenForms.has(x.key)).length;
              const shown = forms.filter((x) => (dexFilter === "seen" ? seenForms.has(x.key) : dexFilter === "missing" ? !seenForms.has(x.key) : true));
              if (!shown.length) return null;
              return (
                <details key={fam.key} className="aqua-card aqua-dex-fam" open={filtering ? true : undefined}>
                  <summary><strong>{fam.name}</strong><small>{met}/{forms.length}{a.released?.[fam.key] ? ` · 보내 줌 ${a.released[fam.key]}` : ""}</small></summary>
                  {met > 0 && gimmickText(fam.key) && <p className="aqua-note aqua-gimmick"><b>특기</b> {gimmickText(fam.key)}</p>}
                  {met > 0 && spoutOf(fam.key) && <p className="aqua-note aqua-gimmick"><b>분수</b> {spoutOf(fam.key)?.text}</p>}
                  {met > 0 && sleepText(fam.key) && <p className="aqua-note aqua-gimmick"><b>잠</b> {sleepText(fam.key)}</p>}
                  <div className="aqua-dex">
                    {shown.map((form) => {
                      const seen = seenForms.has(form.key);
                      const idx = form.species ? fam.finals.findIndex((x) => x.key === form.species) : -1;
                      return (
                        <div key={form.key} className={seen ? "" : "is-hidden"}>
                          <span className="aqua-dex-pic">{seen ? <FishArt hiRes artKey={form.key} /> : <b aria-hidden>?</b>}</span>
                          <small>{seen ? fishName(form) : "???"}</small>
                          <span className={gradeClass(form.grade)}>{form.grade}</span>
                          {isEventFamily(fam.key) && <span className="aqua-grade is-event">이벤트</span>}
                          {!seen && <small className="aqua-dex-hint">{dexHint(fam.key, form.stage, idx)}</small>}
                        </div>
                      );
                    })}
                  </div>
                </details>
              );
            }).filter(Boolean);
            return cards.length === 0
              ? <p className="aqua-note mt-2">조건에 맞는 물고기가 없어요. 필터나 검색어를 바꿔 보세요.</p>
              : <div className="aqua-dex-fams">{cards}</div>;
          })()}
          <details className="aqua-card aqua-foodshop" onToggle={(e) => { if (e.currentTarget.open) setCreditsOpen(true); }}>
            <summary>물고기 사진 출처</summary>
            {creditsOpen && <PhotoCredits />}
          </details>
        </>
      )}
      </div>

      {news[0] && !replaying && !photoOpen && <GrownCard key={news[0].n} g={news[0]} waits={tab === "tank" && eatenCardWaits(news[0].n, news.filter((x) => x.ate).map((x) => x.n), mealDone)} morph={news[0].egg ? (a.morph?.by[String(news[0].id)] ?? null) : null} onNext={() => setLocalSeen(news[0].n)} onReplay={typeof news[0].at === "number" && (now || gameNow()) - news[0].at < EATEN_REPLAY_MS ? () => { setLocalSeen(news[0].n); startReplay(news[0].n); } : undefined} />}
      {inspect && <DecorPreview artKey={inspect} onClose={() => setInspect(null)} />}
    </div>,
  );
}

/** 상성 주의 한 줄 — 짝을 하나씩 늘어놓으면 '표범상어 → 베타 · 표범상어 → 디스커스 외 102' 처럼 읽을 수 없었다. 사냥꾼끼리 묶는다 */
export function dangerLine(dangers: { pred: AquaFish; prey: AquaFish }[]): string {
  const preds = new Map<number, AquaFish>(), prey = new Set<number>();
  for (const d of dangers) { preds.set(d.pred.id, d.pred); prey.add(d.prey.id); }
  const names = [...new Set([...preds.values()].map(fishName))];
  const who = names.length > 2 ? `${names.slice(0, 2).join(" · ")} 외 ${names.length - 2}종` : names.join(" · ");
  return `${josa(who, "이/가")} 작은 물고기 ${prey.size}마리를 노려요`;
}

function GrownCard({ g, morph, waits, onNext, onReplay }: { g: AquaNews; morph: Morph | null; waits: boolean; onNext: () => void; onReplay?: () => void }) {
  // 잡아먹기 소식은 수조의 사냥 장면이 끝난 뒤에 — 카드가 장면을 가리면 안 된다. waits = 수조가 그리는 장면(안 본 잡아먹기 중 가장 새 것)이고 그 번호의 끝 알림 전(hunt.ts eatenCardWaits).
  //   다른 카드(그려지지 않는 장면 · 자람 · 알)는 바로. 끝 알림을 못 들으면(장면을 못 열었다 · 옛 수조) 가장 긴 장면 + 모델을 기다리는 상한 뒤에
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waits) return;
    const t = setTimeout(() => setLate(true), ((g.fight ? FIGHT_LONGEST : 0) + MEAL_LONGEST + MEAL_WAIT_MAX) * 1000 + 300);
    return () => clearTimeout(t);
  }, [waits, g.fight]);
  if (waits && !late) return null;
  return g.ate ? <EatenCard g={g} onNext={onNext} onReplay={onReplay} /> : <GrownCardInner g={g} morph={morph} onNext={onNext} />;
}

function EatenCard({ g, onNext, onReplay }: { g: AquaNews; onNext: () => void; onReplay?: () => void }) {
  const ref = useDialogFocus(true, onNext);
  const pred = { family: g.family, stage: g.stage, species: g.species }, prey = g.ate!, note = fightNoteOf(g);
  return (
    <div className="aqua-grown is-eaten" role="dialog" aria-modal="true" aria-label={note ? "싸움이 끝났어요" : "물고기가 잡아먹혔어요"} ref={ref} tabIndex={-1}>
      <div>
        <p className="aqua-grown-kicker">{note ? "싸움이 끝났어요" : "잡아먹혔어요…"}</p>
        <span className="aqua-eaten-pics"><span className="aqua-grown-pic"><FishArt hiRes artKey={fishArtKey(pred)} /></span><i aria-hidden>▶</i><span className="aqua-grown-pic is-gone"><FishArt hiRes artKey={fishArtKey(prey)} /></span></span>
        <strong>{note ? `${josa(fishName(pred), "이/가")} 이겼어요 — 진 ${josa(fishName(prey), "은/는")} ${isArmed(g.family) ? "잡아먹혔어요" : "쓰러졌어요"}` : `${josa(fishName(pred), "이/가")} ${josa(fishName(prey), "을/를")} 잡아먹었어요`}</strong>
        <small className="aqua-note">{note ? `${note.auto ? "사나운 물고기끼리는 하루 한두 번 저절로 싸워요" : "사람이 붙인 싸움이에요"}${note.p < 100 ? ` — 이긴 쪽의 승산은 ${note.p}%였어요` : ""}` : isHuntCaller(g.family) ? "'사냥시키기'로 한 사냥이에요. 시키지 않으면 잡아먹지 않아요" : `상성이 안 맞는 물고기는 배가 고프면 사냥해요. 포만을 ${HUNGRY_BELOW} 위로 두면 안전해요`}</small>
        <ActionButton main wide data-dialog-initial onClick={onNext}>확인</ActionButton>
        {onReplay && <ActionButton wide onClick={onReplay}>▶ 사냥꾼 시점으로 다시 보기</ActionButton>}
      </div>
    </div>
  );
}

function GrownCardInner({ g, morph, onNext }: { g: AquaNews; morph: Morph | null; onNext: () => void }) {
  const ref = useDialogFocus(true, onNext);
  const look = { family: g.family, stage: g.stage, species: g.species };
  const sp = speciesOf(g.species);
  return (
    <div className="aqua-grown" role="dialog" aria-modal="true" aria-label={g.egg ? "알에서 치어가 나왔어요" : "물고기가 자랐어요"} ref={ref} tabIndex={-1}>
      <div>
        <p className="aqua-grown-kicker">{g.egg ? (morph ? `${MORPH_INFO[morph].name} 변이 치어가 나왔어요!` : "알에서 치어가 나왔어요!") : g.stage === 2 ? "최종 형태!" : "쑥쑥 자랐어요"}</p>
        <span className="aqua-grown-pic"><FishArt hiRes artKey={fishArtKey(look)} morph={morph} /></span>
        <strong>{fishName(look)}</strong>
        {morph && <small className="aqua-note">{MORPH_INFO[morph].desc} · 변이 도감에 남아요</small>}
        {sp && <span className={gradeClass(sp.grade)}>{sp.grade}</span>}
        {isEventFamily(g.family) && <span className="aqua-grade is-event">이벤트</span>}
        <ActionButton main wide data-dialog-initial onClick={onNext}>확인</ActionButton>
      </div>
    </div>
  );
}

/** 안내 띠를 5초 뒤 접는다 — 같은 글이 다시 오면 시계를 새로 잰다 */
function MsgTimer({ msg, hold, onDone }: { msg: string; hold: boolean; onDone: () => void }) {
  useEffect(() => {
    if (hold) return;
    const t = setTimeout(onDone, 5000);
    return () => clearTimeout(t);
  }, [msg, hold]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

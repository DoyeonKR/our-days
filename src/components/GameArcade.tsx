"use client";

import "@/styles/games.css"; // 게임 화면 규칙 — 이 탭과 함께 받는다(globals.css 에서 옮겼다, 렌더 차단 CSS 다이어트)

/* 게임 탭 — 낚시(메인) · 우리 섬 · 정원 합치기 · 우리 수조 허브. 같은 지갑(하트)을 쓴다.
 * 카드는 섬 상태를 읽어 보여 주기만 하고, 저장은 각 게임 화면이 한다. */

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import MergeArt from "@/components/MergeArt";
import GameWindowGuard from "@/components/GameWindowGuard";
import { asset } from "@/lib/base";
import { fishingOf, formsSeen, spotArtKey, SPOTS } from "@/lib/fishing";
import { BOSSES, bossDuo, bossHp } from "@/lib/fishingworld";
import { kstDate } from "@/lib/kst";
import { FISHING_IMAGE_KEYS } from "@/lib/fishingimages";
import { TANK_IMAGE_KEYS } from "@/lib/aquaimages";
import { aquaAlert } from "@/lib/aquatoday";
import { FishArt } from "@/components/AquaArt";
import { ALL_FORMS, aquaOf, fishArtKey, growBlock, TANK_ART_COUNT, tickAqua } from "@/lib/aquarium";
import { CHAIN, mergeOf } from "@/lib/merge";
import PetIcon from "@/components/island/PetIcon";
import { Coin, MicroIcon, TodoIcon } from "@/components/island/UiIcon";
import TabHeader from "@/components/TabHeader";
import StatePanel from "@/components/StatePanel";
import { ISLAND_CARD_ART, fishingCardArt, tankCardArt } from "@/lib/cardart";
import { islandSnapshot, refreshIsland, useIslandStore } from "@/lib/islandstore";
// 섬 화면과 같은 시각(서버 시각에 맞춘 지금) — 기기 시계면 홈은 "수확 N칸", 섬은 아직이라고 했다(2026-11-11 2차)
import { gameNow } from "@/lib/islandsync";
// 시즌 미션(2026-11-13) — 카드는 가벼운 읽기만(lib/season 은 kst 하나만 부른다). 시트 · 보상 코드는 열 때 받는다
import { TIERS, monthOf, seasonBoard } from "@/lib/season";
// 시즌 순위(2026-11-18) — 카드가 보일 때 이번 달 채운 수가 늘었으면 올린다(couple · merge 는 허브가 이미 부른다)
import { syncSeasonRank } from "@/lib/seasonrank";
import {
  islandRating,
  islandSummary,
  isAsleep,
  petForm,
  ratingTier,
  cropStage,
} from "@/lib/island";

const won = (v: number) => Math.round(v).toLocaleString();
/** 허브 칸용 — 10만부터 '181.6만'처럼 줄인다(320px 칸에 7자리 숫자 + 하트가 안 들어가 하트가 다음 줄로 떨어졌다). 정확한 값은 title 로 */
const wonShort = (v: number) => (Math.abs(v) >= 100_000 ? new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 }).format(Math.round(v)) : won(v));

/* 게임 창 넷은 열 때 받는다(2026-11-06 게임 리뷰) — 정적 import 였을 땐 섬 · 낚시 · 수조 · 합치기가 한 조각(약 613KB)으로
   묶여 허브만 봐도 다 받았다. 허브는 카드 요약만 그린다(firstload.test 가 정적 그래프를 잠근다). */
function GameOpening() {
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 text-sm font-bold text-white" role="status" aria-live="polite">
      게임을 여는 중…
    </div>
  );
}
const IslandGame = dynamic(() => import("@/components/IslandGame"), { ssr: false, loading: GameOpening });
const MergeGame = dynamic(() => import("@/components/MergeGame"), { ssr: false, loading: GameOpening });
const AquariumGame = dynamic(() => import("@/components/AquariumGame"), { ssr: false, loading: GameOpening });
const FishingGame = dynamic(() => import("@/components/FishingGame"), { ssr: false, loading: GameOpening });
const VoyageGame = dynamic(() => import("@/components/VoyageGame"), { ssr: false, loading: GameOpening });
const SeasonSheet = dynamic(() => import("@/components/SeasonSheet"), { ssr: false });

export default function GameArcade({
  coupleId,
  myUserId,
  myName = "",
  partnerName = "",
  startDate = null,
  openIslandReq,
  openMergeReq,
  openAquaReq,
  openFishReq,
}: {
  coupleId: string | null;
  myUserId: string | null;
  myName?: string;
  partnerName?: string;
  startDate?: string | null;
  /** 홈 펫 탭 등 외부에서 섬을 열라는 신호(값이 바뀌면 오버레이 오픈). */
  openIslandReq?: number;
  /** 링크(?go=merge · /game/)로 들어오면 정원 합치기를 바로 연다. */
  openMergeReq?: number;
  /** 링크(?go=aquarium)로 들어오면 우리 수조를 바로 연다. */
  openAquaReq?: number;
  /** 링크(?go=fishing)로 들어오면 낚시를 바로 연다. */
  openFishReq?: number;
}) {
  const [open, setOpen] = useState<"island" | "merge" | "aquarium" | "fishing" | "voyage" | null>(null);
  const [seasonOpen, setSeasonOpen] = useState(false);
  // 공유 섬 저장소 — 섬 · 홈 펫과 같은 구독 · 같은 캐시. 게임 창이 저장하면 그 응답이 바로 카드에 온다.
  const { row } = useIslandStore(coupleId);
  const [now, setNow] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const request = useRef(0);
  const previousOpen = useRef<typeof open>(null);
  const cancelLoad = useCallback(() => { request.current++; }, []);

  useEffect(() => {
    if (openIslandReq) setOpen("island");
  }, [openIslandReq]);
  useEffect(() => {
    if (openMergeReq) setOpen("merge");
  }, [openMergeReq]);
  useEffect(() => {
    if (openAquaReq) setOpen("aquarium");
  }, [openAquaReq]);
  useEffect(() => {
    if (openFishReq) setOpen("fishing");
  }, [openFishReq]);

  const load = useCallback(async (force = false) => {
    // 솔로(coupleId null)도 로컬 섬을 읽는다 — loadIsland 가 저장소를 가른다 [2026-08-12]
    const current = ++request.current;
    const cached = islandSnapshot(coupleId);
    if (!force && cached.loaded && !cached.error) {
      // 이미 받은 섬이 있다 — 구독이 새 변경을 따라오므로 다시 받지 않는다
      setNow(gameNow());
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      await refreshIsland(coupleId);
      if (current !== request.current) return;
      setNow(gameNow());
      setLoadError(null);
    } catch {
      if (current === request.current) setLoadError("게임 정보를 불러오지 못했어요. 저장된 섬은 그대로예요.");
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [coupleId]);

  useEffect(() => {
    void load();
    return cancelLoad;
  }, [load, cancelLoad]);
  // 카드의 수조 · 섬 요약이 살아 있게 — 30초면 충분하다(여긴 요약이지 게임 화면이 아니다)
  useEffect(() => {
    const iv = setInterval(() => setNow(gameNow()), 30_000);
    return () => clearInterval(iv);
  }, []);
  // 섬이 바뀌면(상대 · 게임 창의 저장) 요약 시계도 지금으로
  useEffect(() => {
    if (row) setNow(gameNow());
  }, [row]);
  // 오버레이를 닫고 돌아오면 — 저장 응답은 이미 저장소에 들어왔다. 받다가 실패했던 경우만 다시
  useEffect(() => {
    if (open === null && previousOpen.current !== null && islandSnapshot(coupleId).error) void load(true);
    previousOpen.current = open;
  }, [open, load, coupleId]);

  {/* 잠금 카드는 뺐다 [사용자 리포트 2026-08-12 "같이할 상대방이 없으면 즐길 수 없는 것
      같아서"] — 섬·낚시는 혼자서도 통째로 돈다(로컬 섬). 연동하면 그 섬이
      그대로 우리 섬으로 승격된다(couple.ts loadIsland). */}

  const s = row?.state ?? null;
  const sum = s && now ? islandSummary(s, now) : null;
  const tier = s ? ratingTier(islandRating(s)) : null;
  const mrec = s ? mergeOf(s) : null;
  const myKey = myUserId ?? "me";
  const myMergeBest = mrec?.best[myKey] ?? 0;
  const myMergeTop = mrec?.top[myKey] ?? 0;
  const aqua = s && now ? tickAqua(aquaOf(s, now), now).a : null;
  const fishStat = s ? fishingOf(s) : null;
  const aquaLead = aqua?.fish[aqua.fish.length - 1];
  /* 진행 중인 주인 레이드(2026-11-10) — 체력이 깎인 채 쉬지 않는 주인 중 가장 많이 깎인 것. 카드에 띄워 '같이 잡으러 가자'를 만든다 */
  const today = now ? kstDate(now) : "";
  const raid = fishStat && today
    ? BOSSES.map((b) => ({ b, r: fishStat.bosses[b.key] })).filter(({ b, r }) => r && fishStat.level >= b.level && !(r.until && r.until > today) && bossHp(r, today) < 0.999)
        .sort((x, y) => bossHp(x.r, today) - bossHp(y.r, today))[0] ?? null
    : null;
  const raidDuo = raid ? bossDuo(raid.r, myKey, today) : false;
  // 배고픈 사냥꾼 · 먹이 · 물 · 손님 중 급한 것을 먼저(2026-11-21, lib/aquatoday) — 앱을 열지 않으면 물고기를 잃는 줄 몰랐다
  const aquaWarn = aqua && aqua.fish.length ? aquaAlert(aqua) ?? growBlock(aqua) : null;
  /* 카드 배경은 그 게임의 실제 그림 — 지금 내 낚시터 · 내 수조가 그대로 보인다 */
  const openSpots = fishStat ? SPOTS.filter((x) => x.minLevel <= fishStat.level) : SPOTS.slice(0, 1);
  const spotKey = spotArtKey(openSpots[openSpots.length - 1]);
  const tankKey = `tank_${Math.min(aqua?.tank ?? 1, TANK_ART_COUNT)}`; // 배경 그림은 9장 — 10 · 11단계는 9 를 쓴다
  const partnerMergeBest = mrec ? Object.entries(mrec.best).find(([k]) => k !== myKey)?.[1] : undefined;

  /* 이번 시즌 — 이 기기에서 센 내 모험 수(아직 섬에 못 올린 몫)도 바로 보이게 겹쳐 본다 */
  const season = s && now ? seasonBoard(s, now) : null;
  // 받을 보상 — 이번 달 단계 또는 지난 달 못 받은 단계(다음 달 1~7일, 2026-11-18)
  const seasonReady = season ? season.tiers.some((t) => t.reached && !t.got) || !!season.missed?.tiers.some((t) => t.reached && !t.got) : false;
  const seasonNext = season?.tiers.find((t) => !t.reached);
  // 섬 카드의 칭호 — 고른 칭호(s.petTitle.on), 없으면 가장 최근 달. 섬 화면 이름표와 같은 값(lib/season wornOf)
  const petTitle = season?.worn ?? null;
  const seasonMonth = season?.month ?? "";
  const seasonDone = season?.done ?? 0;
  const nowMonth = now ? monthOf(now) : "";
  /* 시즌 순위에 올리기 — 수가 늘면 한 번(이 기기에서 보낸 수보다 클 때만 · 서버가 커플 중복을 거른다). 연동 없으면 아무 일도 안 한다 */
  useEffect(() => {
    if (seasonMonth && nowMonth) void syncSeasonRank(coupleId, seasonMonth, nowMonth, seasonDone);
  }, [coupleId, seasonMonth, nowMonth, seasonDone]);

  /* 지금 할 일 — '들어갈 이유'를 카드에 미리 띄운다. 없으면 배지도 없다(빈 배지는 소음).
     아이콘은 섬의 '지금 할 일' 칩과 같은 도트(TodoIcon) — 키도 같은 이름을 쓴다. */
  const todos: { key: string; label: string }[] = [];
  if (s && sum && now) {
    if (sum.pet.stats.hunger < 40) todos.push({ key: "hunger", label: "배고파요" });
    if (sum.pet.stats.happy < 40) todos.push({ key: "happy", label: "심심해요" });
    if (s.pet.sick) todos.push({ key: "sick", label: "아파요" });
    if (s.pet.pendingEvolve) todos.push({ key: "evolve", label: "진화 가능" });
    if (isAsleep(s, now)) todos.push({ key: "asleep", label: "자는 중" });
    const ready = s.farm.plots.filter((p) => p.crop && cropStage(s, p, now).ripe).length;
    if (ready > 0) todos.push({ key: "harvest", label: `수확 ${ready}칸` });
  }

  return (
    <div className="game-hub mx-auto max-w-md space-y-4 px-5 pb-28 pt-8">
      {/* 탭 머리글 — 기록·계획·함께와 같은 틀(TabHeader). 예전의 'PIXEL ARCADE' 카드 머리는 걷었다. */}
      <TabHeader emblem="game" eyebrow="오늘 뭐 할까?" title="게임" sub="낚시하고, 섬을 가꾸고, 작물을 합쳐 보세요." />
      {loadError && <StatePanel kind="error" title="게임 정보를 확인해 주세요" detail={loadError} onRetry={() => void load(true)} busy={loading} />}
      {loading && !s && !loadError && <StatePanel kind="loading" title="우리 섬을 불러오는 중" detail="히어로와 모험 기록을 확인하고 있어요." />}

      {/* 공용 요약 띠 — 두 게임이 같은 지갑·같은 히어로를 쓴다는 걸 한눈에 */}
      {s && sum && (
        <div className="game-scoreboard grid grid-cols-3">
          <Chip label="하트" title={`${won(s.coins)} 하트`} value={<>{wonShort(s.coins)}<Coin /></>} />
          <Chip label="섬 평점" value={tier ? <><MicroIcon k={`tier_${tier.key}`} size={12} className="mr-1" />{tier.label}</> : "-"} />
          <Chip label="합치기 최고" title={myMergeBest > 0 ? `${won(myMergeBest)}점` : undefined} value={myMergeBest > 0 ? wonShort(myMergeBest) : "-"} />
        </div>
      )}

      {/* 이번 시즌 — 한 달 동안 둘이 채우는 미션 12개(lib/season). 누르면 미션 · 보상 시트 */}
      {season && (
        <button type="button" onClick={() => setSeasonOpen(true)} className={`tap season-card block w-full text-left ${seasonReady ? "is-ready" : ""}`}>
          <span className="season-card-head">
            <strong>이번 시즌</strong>
            <span>{Number(season.month.slice(5, 7))}월 · {season.daysLeft > 0 ? `${season.daysLeft}일 남았어요` : "진행 중"}</span>
          </span>
          <span className="season-track" role="progressbar" aria-label="이번 시즌 미션" aria-valuemin={0} aria-valuemax={season.rows.length} aria-valuenow={season.done}>
            <b style={{ width: `${(season.done / Math.max(1, season.rows.length)) * 100}%` }} />
            {TIERS.slice(0, -1).map((n) => <i key={n} style={{ left: `${(n / TIERS[TIERS.length - 1]) * 100}%` }} aria-hidden />)}
          </span>
          <span className="season-card-foot">
            <span>미션 {season.done}/{season.rows.length}</span>
            {seasonReady ? <span className="season-ready-chip">받을 보상이 있어요</span> : seasonNext ? <span>{seasonNext.need - season.done}개 더 채우면 보상</span> : <span>이번 시즌 완주</span>}
          </span>
        </button>
      )}

      {/* 카드는 '읽는 표'가 아니라 '들어가고 싶은 그림'이다 [사용자: "너무 카드 형태가 예전스타일이야"] — 게임 그림을 깔고,
          이름 · 지금 상태 한 줄 · 할 일 버튼만 얹는다. 번호 · 영어 배지 · 점선 구분선은 걷었다. */}
      {/* ── 낚시 ── 게임 탭의 주인공. 잡은 물고기만 수조에 들어간다 [사용자: "낚시 게임을 메인으로"] */}
      <button type="button" onClick={() => setOpen("fishing")} className="tap game-mode-card game-mode-fish is-hero block w-full text-left">
        <GameBg src={FISHING_IMAGE_KEYS.has(spotKey) ? fishingCardArt(spotKey) : null} />
        <span className="game-card-art is-float">
          <FishArt artKey={aquaLead ? fishArtKey(aquaLead) : "fry_guppy"} size={118} />
        </span>
        <span className="game-card-body">
          <strong className="game-card-title">낚시</strong>
          <span className="game-card-sub">
            {fishStat && fishStat.landed > 0
              ? `Lv.${fishStat.level} · 낚시터 ${openSpots.length}/${SPOTS.length} · 지금까지 담은 ${fishStat.stored}마리`
              : "던지고, 챔질하고, 줄을 감아 수조에 담아요"}
          </span>
          {raid && (
            <span className={`game-raid ${raidDuo ? "is-duo" : ""}`}>
              <span aria-hidden>👑</span> {raid.b.name} 레이드 · 체력 {Math.round(bossHp(raid.r, today) * 100)}%{coupleId ? (raidDuo ? " · 오늘 상대가 겨뤘어요 — 협공!" : " · 같이 겨루면 협공") : ""}
              <i aria-hidden><b style={{ width: `${bossHp(raid.r, today) * 100}%` }} /></i>
            </span>
          )}
          <span className="game-mode-cta">낚시하러 가기</span>
        </span>
      </button>

      {/* ── 바다 여행 ── 배를 몰고 낚시터로 가서 낚는 3D 낚시(2026-12-16). 빼려면 이 카드와 아래 open === "voyage" 줄만 지운다 */}
      <button type="button" onClick={() => setOpen("voyage")} className="tap game-mode-card game-mode-fish is-wide block w-full text-left">
        <GameBg src={FISHING_IMAGE_KEYS.has("spot_harbor") ? fishingCardArt("spot_harbor") : null} />
        <span className="game-card-body">
          <strong className="game-card-title">바다 여행</strong>
          <span className="game-card-sub">배를 몰고 섬을 찾아가, 멈춰 서서 낚아요</span>
          <span className="game-mode-cta">배 타러 가기</span>
        </span>
      </button>

      {/* ── 우리 섬 ── */}
      <button
        type="button"
        disabled={!s && (loading || !!loadError)}
        onClick={() => setOpen("island")}
        className="tap game-mode-card game-mode-island is-wide block w-full text-left"
      >
        <GameBg src={ISLAND_CARD_ART} />
        <span className="game-card-art">
          <PetIcon form={s ? s.pet.form : "egg"} size={92} active={false} />
        </span>
        <span className="game-card-body">
          <strong className="game-card-title">우리 섬</strong>
          <span className="game-card-sub">
            {s && sum
              ? `${s.pet.name} · ${petForm(s.pet.form).name} Lv.${sum.pet.level}`
              : "펫을 키우고 정원 · 섬을 가꿔요"}
          </span>
          {petTitle && <span className="season-title-chip is-card">{petTitle.text}</span>}
          {sum && (
            <span className="game-card-bars">
              <Bar label="포만" v={sum.pet.stats.hunger} c="#fb923c" />
              <Bar label="행복" v={sum.pet.stats.happy} c="#f472b6" />
              <Bar label="기력" v={sum.pet.stats.energy} c="#fbbf24" />
              <Bar label="청결" v={sum.pet.stats.clean} c="#38bdf8" />
            </span>
          )}
          {todos.length > 0 && (
            <span className="game-card-todos">
              {todos.map((t) => (
                <span key={t.key} className="game-todo-chip">
                  <TodoIcon k={t.key} />
                  {t.label}
                </span>
              ))}
            </span>
          )}
          <span className="game-mode-cta">섬 돌보기</span>
        </span>
      </button>

      <div className="game-card-pair">
        {/* ── 정원 합치기 ── 혼자서도, 섬이 없어도 할 수 있다(점수가 하트가 되는 건 섬이 있을 때) */}
        <button type="button" onClick={() => setOpen("merge")} className="tap game-mode-card game-mode-merge is-tile block w-full text-left">
          <span className="game-card-art"><MergeArt k={CHAIN[Math.max(1, myMergeTop) - 1].key} size={84} /></span>
          <span className="game-card-body">
            <strong className="game-card-title">정원 합치기</strong>
            <span className="game-card-sub">
              {myMergeBest > 0
                ? `최고 ${won(myMergeBest)}점${partnerMergeBest !== undefined ? ` · ${partnerName || "상대"} ${won(partnerMergeBest)}점` : ` · ${CHAIN[Math.max(1, myMergeTop) - 1].name}까지`}`
                : "같은 재료를 밀어 합쳐요"}
            </span>
            <span className="game-mode-cta">한 판 하기</span>
          </span>
        </button>

        {/* ── 우리 수조 ── 낚시로 잡은 물고기를 오래 키운다 */}
        <button type="button" onClick={() => setOpen("aquarium")} className="tap game-mode-card game-mode-aqua is-tile block w-full text-left">
          <GameBg src={TANK_IMAGE_KEYS.has(tankKey) ? tankCardArt(tankKey) : null} />
          <span className="game-card-art"><FishArt artKey={aquaLead ? fishArtKey(aquaLead) : "cobra_guppy"} size={84} /></span>
          <span className="game-card-body">
            <strong className="game-card-title">우리 수조</strong>
            <span className="game-card-sub">
              {aquaWarn ?? (aqua && aqua.fish.length > 0
                ? `물고기 ${aqua.fish.length}마리 · 도감 ${s ? formsSeen(s).size : 0}/${ALL_FORMS.length}`
                : "잡은 물고기를 키워요")}
            </span>
            <span className="game-mode-cta">수조 보기</span>
          </span>
        </button>
      </div>

      {open === "island" && (
        <IslandGame
          coupleId={coupleId}
          myUserId={myUserId}
          partnerName={partnerName}
          startDate={startDate}
          onClose={() => setOpen(null)}
        />
      )}
      {open && <GameWindowGuard />}
      {open === "aquarium" && (
        <AquariumGame coupleId={coupleId} myUserId={myUserId} myName={myName} partnerName={partnerName} onClose={() => setOpen(null)} onOpenIsland={() => setOpen("island")} onFish={() => setOpen("fishing")} />
      )}
      {open === "fishing" && (
        <FishingGame coupleId={coupleId} myUserId={myUserId} myName={myName} onClose={() => setOpen(null)} onOpenIsland={() => setOpen("island")} />
      )}
      {open === "voyage" && <VoyageGame coupleId={coupleId} myUserId={myUserId} myName={myName} onClose={() => setOpen(null)} onOpenIsland={() => setOpen("island")} />}
      {seasonOpen && s && <SeasonSheet coupleId={coupleId} myUserId={myUserId} state={s} onClose={() => setSeasonOpen(false)} />}
      {open === "merge" && (
        <MergeGame coupleId={coupleId} myUserId={myUserId} myName={myName} partnerName={partnerName} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

function GameBg({ src }: { src: string | null }) {
  return src ? <i className="game-card-bg" aria-hidden style={{ backgroundImage: `url(${asset(src)})` }} /> : null;
}

function Chip({ label, value, title }: { label: string; value: ReactNode; title?: string }) {
  return (
    <div className="game-score-cell px-2 py-2.5 text-center" title={title}>
      <p className="text-xs text-muted">{label}</p>
      {/* 숫자와 그림(하트 · 등급)을 한 줄에 — 그림이 block 이라 글자 줄에서 떨어져 나갔다 */}
      <p className="mt-0.5 flex min-w-0 items-center justify-center gap-0.5 overflow-hidden whitespace-nowrap text-sm font-extrabold text-ink">{value}</p>
    </div>
  );
}

function Bar({ label, v, c }: { label: string; v: number; c: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="w-7 shrink-0">{label}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
        <span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: c }} />
      </span>
    </span>
  );
}

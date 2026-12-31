"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CloseButton } from "@/components/AppButtons";
import Icon from "@/components/Icon";
import type { TankHandle, TankView } from "@/lib/aqua3d/scene";
import { fishArtKey, fishName } from "@/lib/aquarium";
import { isFishModelApproved } from "@/lib/aqua3d/quality";
import { BEACH_VIEW_TIER, DOME_TIER, TUNNEL_TIER } from "@/lib/aqua3d/tiers";
import { emptyNews, shoreGuide, sideLabel, type ShoreNews } from "@/lib/aqua3d/shorenews";
import { useBackClose } from "@/lib/useBackClose";

/** 사진 도구는 누를 때 받는다(공유 · 카드 그리기) — 수조 화면 첫 조각을 키우지 않게 */
const AquaPhoto = dynamic(() => import("@/components/AquaPhoto"), { ssr: false });

/** 연결이 끊긴 뒤 저절로 다시 여는 횟수 — 넘으면 '다시 시도' 화면 */
const AUTO_RECOVER = 3;
/** 자동 복구 횟수를 세는 창(밀리초) — 이보다 오래 전 복구는 잊는다 */
const RECOVER_WINDOW_MS = 10 * 60 * 1000;

/** feedSignal: 먹이를 줄 때마다 바뀌는 값(횟수 · 시각). 바뀌면 수조의 feed 를 부른다(feedX = 수조 가로 위치, 없으면 가운데) */
const MEAL_SEEN_KEY = "ourdays:aqua:mealSeen";
const storedMealSeen = () => { try { return Number(localStorage.getItem(MEAL_SEEN_KEY)) || 0; } catch { return 0; } };

/** 해변 보기 양 끝의 안내 — 화면 밖에 올라와 있는 동물(shorenews.ts). 누르면 그쪽으로 옆걸음한다 */
function ShoreSides({ news, fish, onGo }: { news: ShoreNews; fish: TankView["aquarium"]["fish"]; onGo: (side: -1 | 1) => void }) {
  return <>{([-1, 1] as const).map((side) => {
    const s = side < 0 ? news.left : news.right;
    if (!s.n) return null;
    const who = fish.find((f) => f.id === s.id), label = sideLabel(s, who && fishName(who));
    return <button key={side} type="button" className="aqua-shore-go" data-side={side < 0 ? "left" : "right"} aria-label={`해변 ${side < 0 ? "왼쪽" : "오른쪽"}에 ${label}마리 · 그쪽으로 가기`} onClick={() => onGo(side)}>
      {side < 0 && <Icon name="chevronLeft" size={16} />}<span>{label}</span>{side > 0 && <Icon name="chevronRight" size={16} />}
    </button>;
  })}</>;
}

export default function Aquarium3D({ view: given, onFish, onDecor, onPlace, feedSignal, feedX, replaySignal, onReplay, replaying, replayNote, people, onPhoto, hero = false, onOpenFull }: { view: TankView;
  onFish: (id: number) => void; onDecor: (id: number) => void; onPlace: (x: number, y: number) => void;
  feedSignal?: number; feedX?: number;
  /** 다시 보기 — 누를 때마다 k 가 바뀐다. n = 잡아먹기 소식 번호. onReplay 가 결과(busy · reduced …)를 듣는다 */
  replaySignal?: { n: number; k: number } | null; onReplay?: (result: string) => void;
  /** 다시 보기가 도는 중 — '그만 보기' 버튼을 보인다 · 다시 보기 결과 안내(수조 위에 잠깐) */
  replaying?: boolean; replayNote?: string | null;
  /** 사진 카드에 적을 두 사람 이름(2026-11-13 사진 모드) · 사진 모드가 열리고 닫힐 때 — 화면이 소식 카드 줄을 멈춘다 */
  people?: readonly string[]; onPhoto?: (on: boolean) => void;
  /** 홈 메인 히어로 모드 — 자유 시점 기본 켜짐 · 전체 수조 열기 CTA */
  hero?: boolean; onOpenFull?: () => void;
}) {
  // 10단계(터널) · 11단계(돔)는 안에서 보는 것이 기본 — '밖에서 보기'로 바꿀 수 있다(꾸미는 동안은 밖). 기준값은 tunnel.ts 한곳
  const [outside, setOutside] = useState(true);
  const canTunnel = given.aquarium.tank >= TUNNEL_TIER && !given.editing;
  const inside = given.aquarium.tank >= DOME_TIER ? "돔 안으로" : "터널 안으로";
  // 이 기기에서 이미 본 사냥 장면(lib/predation · scene.ts) — 다시 열어도 같은 장면을 또 그리지 않게.
  //   수조를 지을 때마다 그때 값을 읽는다(2026-11-13): 예전엔 처음 붙을 때 한 번만 읽어, 연결이 끊겨 새로 지으면 방금 본 사냥을 또 그렸다. 저장이 막힌 기기는 ref 가 기억한다
  const mealSeenRef = useRef(0);
  // 해변 보기(2026-11-18) — 모래사장이 있는 단계(8 ~)에서 밖에서 볼 때만
  const [beachView, setBeachView] = useState(false);
  // 바다 창으로 보기가 기본(2026-12-24 수조 v2 — 바다의 한 부분을 창으로 들여다본다). close 를 켜면 '바다 전체 보기'(바다를 통째로 한 화면에 — 2026-11-21 의 기본이었다).
  //   이름은 옛 뜻(가까이 보기) 그대로 남았다 — 장면에는 overview: !close 로 넘긴다. 터널 · 돔 단계도 밖에서 먼저 본다('터널 안으로'는 메뉴)
  const [close, setClose] = useState(false);
  // 전체 보기에서 수조 칸의 높이를 수조 모양에 맞춘다 — 가로로 긴 수조는 세로 화면에서 띠가 되고 위아래가 검게 비었다(0.8 = 예전 4:5 보다 길어지지 않게, 2.4 까지 납작하게)
  const [shape, setShape] = useState<number | null>(null);
  // 해변 보기 — 화면 밖 어느 쪽에 누가 올라와 있나(2026-12-31, shorenews.ts)
  const [shore, setShore] = useState<ShoreNews>(emptyNews);
  // 전체 보기 — 아이폰 사파리엔 요소 전체 화면이 없어서 화면 위에 펼치는 방식이 기본이고, 되는 브라우저는 진짜 전체 화면까지 쓴다
  const [full, setFull] = useState(false);
  // 자유 시점(2026-11-27) — 수조 뷰를 360° 가깝게 자유롭게 회전·상하·줌. 전체 화면 · 홈 히어로에선 기본 켜짐
  const [freeCam, setFreeCam] = useState(hero);
  const canBeach = given.aquarium.tank >= BEACH_VIEW_TIER && !given.editing && !(canTunnel && !outside);
  const view = useMemo(() => ({ ...given, tunnel: canTunnel && !outside, beach: canBeach && beachView, overview: !close, freeCam: freeCam || full, hero }), [given, canTunnel, outside, canBeach, beachView, close, freeCam, full, hero]);
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef({ view, onFish, onDecor, onPlace });
  const controller = useRef<TankHandle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [menu, setMenu] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  // 끊긴 뒤 저절로 다시 연 횟수 — 수조를 새로 열면(다시 시도) 0
  const recovered = useRef(0);
  const recoveredAt = useRef(0);
  // 사진 모드(2026-11-13) — 수조 시계를 세우고 머리 단추 · 안내를 걷는다. 들어올 때의 전체 보기 · 카메라는 끝낼 때 그대로(scene.photoEnd)
  // dead — 찍은 카드를 보는 중에 수조가 다시 지어졌다(연결 끊김). 카드는 남겨 공유할 수 있고, 다시 찍기는 사진 모드를 끝낸다
  const [photo, setPhoto] = useState<{ tank: TankHandle; host: HTMLDivElement | null; dead?: boolean } | null>(null);
  const [hasShot, setHasShot] = useState(false);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const camListeners = useRef(new Set<() => void>());
  const subscribeCam = useCallback((fn: () => void) => { camListeners.current.add(fn); return () => { camListeners.current.delete(fn); }; }, []);
  const latestOnPhoto = useRef(onPhoto);
  useEffect(() => { latestOnPhoto.current = onPhoto; }, [onPhoto]);
  const exitPhoto = useCallback(() => { controller.current?.photoEnd(); setPhoto(null); setHasShot(false); latestOnPhoto.current?.(false); }, []);
  const enterPhoto = () => {
    const tank = controller.current;
    if (!tank || photo) return;
    const res = tank.photoStart();
    if (res === "ok") { setPhotoNote(null); setPhoto({ tank, host: host.current }); onPhoto?.(true); return; }
    setPhotoNote(res === "busy" ? "사냥 장면이 끝나면 찍을 수 있어요" : "수조가 아직 준비 중이에요");
  };
  useEffect(() => { if (!photoNote) return; const t = window.setTimeout(() => setPhotoNote(null), 3500); return () => window.clearTimeout(t); }, [photoNote]);
  // 수조를 다시 짓거나(연결 끊김 · 다시 시도) 꾸미기 · 다시 보기가 시작되면 사진 모드를 끝낸다 — 새 수조엔 사진 모드가 없다
  //   찍은 카드가 있으면(2배 그림을 그린 순간이 연결이 가장 잘 끊기는 때다) 카드는 남기고 사진 도구만 죽은 수조로 둔다
  useEffect(() => {
    if (!photo || photo.dead || !(error || !ready || given.editing || replaying)) return;
    if (hasShot && (error || !ready)) { photo.tank.photoEnd(); setPhoto((p) => (p && !p.dead ? { ...p, dead: true } : p)); return; }
    exitPhoto();
  }, [photo, hasShot, error, ready, given.editing, replaying, exitPhoto]);
  useEffect(() => () => { latestOnPhoto.current?.(false); }, []);
  useBackClose(exitPhoto, !!photo);
  const fishNames = useMemo(() => new Map(given.aquarium.fish.map((f) => [f.id, fishName(f)] as const)), [given.aquarium.fish]);
  useEffect(() => {
    const sync = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggleFull = () => {
    const next = !full;
    setFull(next);
    if (next) void shell.current?.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };
  useBackClose(() => { if (full) toggleFull(); }, full);
  const pendingCount = view.aquarium.fish.filter(f => !isFishModelApproved(fishArtKey(f))).length;
  useEffect(() => { latest.current = { view, onFish, onDecor, onPlace }; controller.current?.update(view); }, [view, onFish, onDecor, onPlace]);
  // 처음 붙을 때의 값은 '방금 준 먹이'가 아니다 — 탭을 오가며 다시 붙을 때마다 물고기가 수면으로 몰리지 않게 바뀐 때만 부른다
  const fedSeen = useRef(feedSignal);
  useEffect(() => {
    if (feedSignal === undefined || feedSignal === fedSeen.current) return;
    fedSeen.current = feedSignal;
    controller.current?.feed(feedX);
  }, [feedSignal, feedX]);
  // 다시 보기 요청은 수조(컨트롤러)가 준비될 때까지 들고 있다가 튼다 — 카드는 다른 탭에도 떠서 누르면 수조가 막 붙는 중이었고, 예전엔 그 요청을
  //   '못 불러왔다'로 버리거나(컨트롤러 없음) 다시 붙을 때 처음 값으로 삼켰다. 결과는 onReplay 로(화면이 요청을 지운다), 수조를 못 열었으면 "error"
  const replaySeen = useRef<number | null>(null);
  useEffect(() => {
    if (!replaySignal || replaySignal.k === replaySeen.current) return;
    if (error) { replaySeen.current = replaySignal.k; onReplay?.("error"); return; }
    const tank = controller.current;
    if (!ready || !tank) return;
    replaySeen.current = replaySignal.k;
    onReplay?.(tank.replay(replaySignal.n));
  }, [replaySignal, onReplay, ready, error]);
  useEffect(() => {
    let cancelled = false, lostAt = 0, timer = 0;
    const mount = host.current;
    if (!mount) return;
    // 연결이 끊겼다(아이폰은 앱을 내렸다 올리면 자주) — 화면이 다시 보이고 브라우저가 되돌려 주지 않으면 새로 연다
    const recover = () => {
      if (cancelled || !lostAt || document.hidden) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (cancelled || !lostAt || document.hidden) return;
        // 자동 복구 횟수는 최근 10분 안만 센다(2026-11-23) — 예전엔 한 번 연 동안 쌓이기만 해서, 아이폰에서 수조를 연 채 앱을 네 번째로 내렸다 올리면 '끊어졌어요'가 영영 남았다
        if (Date.now() - recoveredAt.current > RECOVER_WINDOW_MS) recovered.current = 0;
        if (recovered.current >= AUTO_RECOVER) { setError("3D 그래픽 연결이 끊어졌어요. 다시 열어 주세요."); return; }
        recovered.current++; recoveredAt.current = Date.now(); setReady(false); setAttempt(n => n + 1);
      }, 1500);
    };
    document.addEventListener("visibilitychange", recover);
    void import("@/lib/aqua3d/scene").then(({ createTank }) => {
      if (cancelled) return;
      try {
        controller.current = createTank(mount, { ...latest.current.view, mealSeen: Math.max(storedMealSeen(), mealSeenRef.current) }, {
          fish: id => latest.current.onFish(id), decor: id => latest.current.onDecor(id),
          place: (x,y) => latest.current.onPlace(x,y), error: msg => { if (!cancelled) setError(msg); },
          ready: () => { if (!cancelled) setReady(true); },
          shape: (r) => { if (!cancelled) setShape(r); },
          shore: (n) => { if (!cancelled) setShore(n); },
          lost: () => { lostAt = Date.now(); recover(); },
          restored: () => { lostAt = 0; window.clearTimeout(timer); },
          photoCam: () => { for (const fn of camListeners.current) fn(); },
          meal: (n) => { mealSeenRef.current = Math.max(mealSeenRef.current, n); try { localStorage.setItem(MEAL_SEEN_KEY, String(n)); } catch { /* ref 가 기억한다 */ } },
        });
      } catch {
        setError("이 기기에서 3D 수조를 열지 못했어요. WebGL 2 지원과 하드웨어 가속 설정을 확인해 주세요.");
      }
    }).catch(() => { if (!cancelled) setError("3D 그래픽을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요."); });
    return () => { cancelled = true; window.clearTimeout(timer); document.removeEventListener("visibilitychange", recover); controller.current?.dispose(); controller.current = null; };
  }, [attempt]);
  // 보기 메뉴 — 지금 쓸 수 있는 것만(예전 버튼 넷과 같은 조건 + 자유 시점 · 시점 초기화)
  const live = ready && !error;
  type ViewKey = "free" | "reset" | "full" | "photo" | "beach" | "tunnel" | "close";
  // 보는 자리(2026-12-30) [사용자: "해저수조는 더 너프된 느낌이야 해저에서밖에 못보는건가 ?"] — 터널 안 · 해변 · 전체가 '보기' 메뉴 속에 숨어 있어 있는 줄도 몰랐다.
  //   모래사장(8단계 ~)이 있는 수조는 수조 바로 위 한 줄로 꺼낸다(아래에 두면 '바다 전체'에서 칸이 짧아질 때 버튼이 손가락 밑에서 튀었다)(전체 화면 · 홈은 자리가 없어 메뉴에 남는다)
  const spots = !hero && !full && !photo && !given.editing && given.aquarium.tank >= BEACH_VIEW_TIER;
  const spot = view.tunnel ? "in" : view.beach ? "beach" : close ? "all" : "sea";
  const SPOTS: readonly (readonly ["sea" | "in" | "beach" | "all", string])[] = [["sea", "바다 창"], ...(canTunnel ? [["in", given.aquarium.tank >= DOME_TIER ? "돔 안" : "터널 안"] as const] : []), ["beach", "해변"], ["all", "바다 전체"]];
  const goShore = useCallback((side: -1 | 1) => { controller.current?.shoreGo(side); }, []);
  const goSpot = (k: "sea" | "in" | "beach" | "all") => { setMenu(false); setOutside(k !== "in"); setBeachView(k === "beach"); setClose(k === "all"); };
  const menuItems: { key: ViewKey; label: string }[] = [
    ...(live && !view.tunnel ? [{ key: "free" as const, label: freeCam ? "자유 시점 끄기" : "자유 시점 (상하·회전·줌)" }] : []),
    ...(live ? [{ key: "reset" as const, label: "시점 초기화" }] : []),
    ...(live && !spots && !view.tunnel ? [{ key: "close" as const, label: close ? "바다 창으로 보기" : "바다 전체 보기" }] : []),
    ...(!full && !hero ? [{ key: "full" as const, label: "전체 화면" }] : []),
    ...(live && !view.editing && !replaying && !hero ? [{ key: "photo" as const, label: "사진 찍기" }] : []),
    ...(live && !spots && canBeach ? [{ key: "beach" as const, label: beachView ? "바다 창으로 보기" : "해변 가까이 보기" }] : []),
    ...(live && !spots && canTunnel ? [{ key: "tunnel" as const, label: outside ? inside : "밖에서 보기" }] : []),
  ];
  // 누를 때만 부른다(렌더 중엔 안 부른다 — ref 를 읽는 함수가 섞여 있다)
  function runView(k: ViewKey) {
    setMenu(false);
    if (k === "free") setFreeCam((f) => !f);
    else if (k === "reset") controller.current?.resetCamera();
    else if (k === "full") toggleFull();
    else if (k === "photo") enterPhoto();
    else if (k === "beach") setBeachView((b) => !b);
    else if (k === "close") setClose((c) => !c);
    else setOutside((o) => !o);
  }
  const photoView = view.tunnel ? (given.aquarium.tank >= DOME_TIER ? "dome" : "tunnel") : "outside";
  const chrome = !photo;
  // 2026-12-29 — 수조 v2 때 close 의 뜻이 뒤집혔는데(켜면 '바다 전체 보기') 여기 조건만 옛 뜻으로 남아, 정작 전체 보기에서만 칸이 4:5 로 굳어 아래 4분의 1이 검게 비었다. 창 보기의 모양은 장면이 0.8 로 보낸다(WIN_SHAPE)
  const fitShape = !hero && !full && !photo && !view.tunnel && !view.editing && shape ? Math.min(2.4, Math.max(0.8, shape)) : null;
  /* 화면 가득(2026-12-31) — 수조가 화면 높이의 53% 뿐이고 위에 머리글까지 네 줄이 쌓여 있었다. 창 · 터널 · 해변은 첫 화면을 꽉 채우고 자리 줄은 그 위에 뜬다. 바다 전체는 납작해서 예전처럼 모양을 따른다 */
  const tall = !hero && !full && !photo && !view.editing && !(close && !view.tunnel && !view.beach);
  return <>
    {spots && <div className="aqua-spots" data-float={tall || undefined} role="radiogroup" aria-label="수조를 보는 자리">
      {SPOTS.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={spot === k} className={`tap ${spot === k ? "is-on" : ""}`} disabled={!live} onClick={() => goSpot(k)}>{label}</button>)}
    </div>}
    <div ref={shell} className={`aqua-tank aqua-tank-3d ${hero ? "is-hero" : ""} ${freeCam || full ? "is-free-cam" : ""} ${view.editing ? "is-editing" : ""} ${full || photo ? "is-full" : ""} ${photo ? "is-photo" : ""} ${tall ? "is-tall" : ""}`} style={fitShape && !tall ? { aspectRatio: String(Math.round(fitShape * 100) / 100) } : undefined}>
    <div ref={host} className="aqua-webgl" />
    {photo && <AquaPhoto tank={photo.tank} host={photo.host} view={photoView} fishNames={fishNames} people={people ?? []} subscribe={subscribeCam} onExit={exitPhoto} dead={!!photo.dead} onShot={setHasShot} />}
    {/* 보기 메뉴(2026-11-21 리뷰 ⑧) — 전체 보기 · 사진 · 해변 보기 · 밖에서 보기가 버튼 넷으로 수조 위에 흩어져 있었다. 하나로 모은다.
        전체 보기 중엔 닫기 버튼이 따로 남는다(나가는 길은 늘 한 번에) */}
    {chrome && full && <CloseButton onClose={toggleFull} label="닫기" ariaLabel="전체 보기 닫기" className="aqua-full-btn" />}
    {chrome && menuItems.length > 0 && <CloseButton onClose={() => setMenu((m) => !m)} label="보기" ariaLabel="수조 보는 방법 고르기" className={`aqua-view-btn ${menu ? "is-on" : ""}`} />}
    {chrome && menu && menuItems.length > 0 && (
      <div className="aqua-view-menu" role="menu" aria-label="수조 보는 방법">
        {menuItems.map((x) => <button key={x.key} type="button" role="menuitem" className="tap" onClick={() => runView(x.key)}>{x.label}</button>)}
      </div>
    )}
    {chrome && hero && live && onOpenFull && (
      <button type="button" className="tap aqua-hero-open-btn" onClick={onOpenFull}>수조 열기 →</button>
    )}
    {photoNote && <p className="aqua-replay-note" role="status">{photoNote}</p>}
    {replaying && ready && !error && <CloseButton onClose={() => { if (!controller.current?.stopReplay()) onReplay?.("stopped"); }} label="그만 보기" ariaLabel="다시 보기 그만 보기" className="aqua-replay-stop" />}
    {replayNote && <p className="aqua-replay-note" role="status">{replayNote}</p>}
    {!ready && !error && <p className="aqua-empty" role="status">입체 수조를 준비하고 있어요…</p>}
    {error && <div className="aqua-3d-error" role="alert"><p>{error}</p><button type="button" className="tap aqua-btn" onClick={() => { recovered.current = 0; setError(null); setReady(false); setAttempt(n=>n+1); }}>다시 시도</button></div>}
    {chrome && ready && !error && view.aquarium.fish.length===0 && !view.editing && <p className="aqua-empty">낚시로 만난 물고기를<br/>입체 수조에서 키워 보세요</p>}
    {chrome && ready && !error && pendingCount > 0 && !view.editing && !hero && <div className="aqua-3d-quality-note" role="status">
      <strong>물고기 {pendingCount}마리 · 3D 모델 준비 중</strong>
      <span>원본과의 유사도 검수를 통과한 모델만 표시해요.<br/>보유 물고기는 그대로이며 아래 목록에서 확인할 수 있어요.</span>
    </div>}
    {view.editing && !error && <p className="aqua-hint">{view.preview ? "미리보기 · 아래에서 회전·크기를 조절하고 확정하세요" : view.placing ? "바닥을 눌러 장식을 미리 놓아 보세요" : "장식을 눌러 선택하세요"}</p>}
    {chrome && view.beach && !view.editing && ready && !error && !replaying && <ShoreSides news={shore} fish={given.aquarium.fish} onGo={goShore} />}
    {chrome && !view.editing && ready && !error && !replaying && <span className="aqua-3d-guide" aria-hidden>{view.beach && shoreGuide(shore) ? shoreGuide(shore) : view.tunnel ? (given.aquarium.tank >= DOME_TIER ? "끌어서 한 바퀴 둘러보기 · 물고기를 누르면 그쪽을 봐요" : "끌어서 둘러보기 · 물고기를 누르면 올려다봐요") : (hero ? "옆으로 밀면 돌아봐요 · 두 손가락으로 가까이" : freeCam || full ? "드래그로 자유 회전 · 두 손가락/휠로 확대·축소" : close ? "좌우로 드래그해 둘러보기" : "물고기를 누르면 다가가요 · 끌어서 둘러보기")}</span>}
  </div>
  </>;
}

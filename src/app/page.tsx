"use client";

import { haptic } from "@/lib/haptic";
import { isIOSWebKit } from "@/components/ZoomLock";
import Sheet from "@/components/Sheet";
import { useEffect, useMemo, useRef, useState } from "react";
import { sendEventPush } from "@/lib/notify";
import { eventPushMessage } from "@/lib/eventpush";
import {
  type CoupleEvent,
  daysTogether,
  ddayLabel,
  diffDays,
  editDraftFresh,
  eventContentMatches,
  eventRecurrence,
  eventSpanDays,
  eventTimeLabel,
  MAX_EVENT_SPAN_DAYS,
  MAX_WEEKLY_SPAN_DAYS,
  normalizeEventTime,
  isAnniversary,
  nextOccurrence,
  ongoingOccurrence,
  parseDate,
  recurrenceLabel,
  toISODate,
  today,
  upcomingMilestones,
} from "@/lib/dday";
import { lunarMdOf } from "@/lib/lunar";
import LunarDatePick from "@/components/LunarDatePick";
import dynamic from "next/dynamic";
import { SkeletonList } from "@/components/Skeleton";
import { anniversaryToday } from "@/lib/occasion";
import { reminderBody } from "@/lib/reminders";

// 탭 전용 화면은 코드 스플리팅 — 홈 첫 로드 번들에서 제외(드라마틱 초기 로딩 개선)
const tabLoading = () => (
  <div className="mx-auto max-w-md px-5 pt-8">
    <SkeletonList rows={3} />
  </div>
);
const loadCalendar = () => import("@/components/Calendar");
const Calendar = dynamic(loadCalendar, {
  loading: tabLoading,
});
const loadPhotoAlbum = () => import("@/components/PhotoAlbum");
const PhotoAlbum = dynamic(loadPhotoAlbum, {
  loading: tabLoading,
});
// 설정 패널 전용 컴포넌트도 지연 로드 — 설정을 열기 전엔 첫 로드 번들에 안 실림
const loadPushSettings = () => import("@/components/PushSettings");
const PushSettings = dynamic(loadPushSettings, {
  loading: () => <SkeletonList rows={1} />,
});
const loadNotifySettings = () => import("@/components/NotifySettings");
const NotifySettings = dynamic(loadNotifySettings, {
  loading: () => <SkeletonList rows={2} />,
});
const loadDiagnostics = () => import("@/components/Diagnostics");
const Diagnostics = dynamic(loadDiagnostics);
const ThemePicker = dynamic(() => import("@/components/ThemePicker"), {
  loading: () => <SkeletonList rows={1} />,
});
// 함께 탭(쿡 채팅 · 초대 · 연결 관리)과 설정의 계정 칸 — 홈에선 안 그리는데 첫 로드에 실려 있었다 [2026-09-25]
const loadCoupleSync = () => import("@/components/CoupleSync");
const CoupleSync = dynamic(loadCoupleSync, {
  loading: () => <SkeletonList rows={3} />,
});
const loadAccountSection = () => import("@/components/AccountSection");
const AccountSection = dynamic(loadAccountSection, {
  loading: () => <SkeletonList rows={2} />,
});
// 설정 › 프로필의 펫 한 마리 — 정적으로 부르면 펫 도트 전부(히어로 · 48×48 스프라이트)가 홈 첫 로드에 실린다
const PetIcon = dynamic(() => import("@/components/island/PetIcon"));
import { isPushSubscribed, resyncPushSubscription } from "@/lib/push";
import AuthGate from "@/components/AuthGate";
import { hadGuest } from "@/lib/guest";
import { AuthOfflineError, getAuthInfo } from "@/lib/auth";
import { SESSION_LOST_MESSAGE, onSessionLost } from "@/lib/session";
import TodayTogether, { focusHomeCard } from "@/components/TodayTogether";
import MemoryTeaser from "@/components/MemoryTeaser";
import { activityRoute, focusQuery, gameRouteOf, goKindOf, joinGo, pushUrlFor, splitGo, withFocus, type AppRoute, type HomeFocus } from "@/lib/activity";
const loadDecoBook = () => import("@/components/DecoBook");
const DecoBook = dynamic(loadDecoBook, {
  loading: tabLoading,
});
const loadBucketList = () => import("@/components/BucketList");
const BucketList = dynamic(loadBucketList, {
  loading: tabLoading,
});
// 같이 하는 습관(2026-11-13 §10.27) — 계획 › 습관. 홈의 오늘 카드(HabitTodayCard)는 '오늘의 우리' 안에 있다.
const loadHabitBoard = () => import("@/components/HabitBoard");
const HabitBoard = dynamic(loadHabitBoard, {
  loading: tabLoading,
});
// 같이 정할 날(2026-11-30 §10.31) — 계획 › 일정 맨 위. 계획 탭을 열 때 받는다(홈 첫 로드에 싣지 않는다).
const DatePolls = dynamic(() => import("@/components/DatePolls"));
const loadTodayLog = () => import("@/components/TodayLog");
const TodayLog = dynamic(loadTodayLog, {
  loading: () => <SkeletonList rows={2} />,
});
const GameArcade = dynamic(() => import("@/components/GameArcade"), {
  loading: tabLoading,
});
// 홈의 살아있는 펫 — 섬 아트가 무거워 지연 로드(연동된 커플만 렌더). 로드 전 스켈레톤.
const HomePet = dynamic(() => import("@/components/island/HomePet"), {
  loading: () => <div className="h-[172px] w-full animate-pulse rounded-2xl bg-card ring-1 ring-line" />,
});
import Icon from "@/components/Icon";
import ConnectFirst from "@/components/ConnectFirst";
import SegmentedControl from "@/components/SegmentedControl";
import ConfirmHost from "@/components/ConfirmHost";
import { confirmDialog } from "@/lib/confirm";
import {
  type DiaryMark,
  type Member,
  EventConflictError,
  EventIdTakenError,
  addCoupleEvent,
  isUuid,
  deleteCoupleEvent,
  getCoupleCover,
  getCoupleStartDate,
  getMyCouple,
  isSupabaseConfigured,
  listCoupleEvents,
  getCoupleHung,
  listDiaryMarks,
  listRecentPhotos,
  photosByPaths,
  updateCoupleHung,
  updateCoupleEvent,
  signedPhotoUrl,
  subscribeCouple,
  subscribeCoupleEvents,
  subscribeMembers,
  onCoupleChanged,
  subscribeDeco,
  updateCoupleCover,
  updateCoupleStartDate,
  updateMyMemberProfile,
  syncMyTimezone,
  resignPaths,
} from "@/lib/couple";
import { asset, BASE, safeParse } from "@/lib/base";
import { useLocalDayTick } from "@/lib/useDayTick";
import { useGlobalPet } from "@/lib/petglobal";
import { nextHung } from "@/lib/hung";
import WorldSectionHead from "@/components/WorldSectionHead";
import { kstDate, kstMonthDay } from "@/lib/kst";
import { withTimeout } from "@/lib/logreview";
import { coupleLookupStatus, keepRetrying, lastKnownCoupleId, onCoupleLookup, rememberCouple } from "@/lib/couplelookup";
import { startNativePush } from "@/lib/nativepush";
import { pageScrollTo, pageScrollToTop } from "@/lib/pageScroll";
import { recapPopupAllowed, recapPopupMonth, recapPopupSeen } from "@/lib/recappopup";
import TabHeader from "@/components/TabHeader";
import HomeExperience, { HomeCommandCards, HomeMemories } from "@/components/HomeExperience";
import SharedAppearanceProvider from "@/components/SharedAppearanceProvider";
import { HomeNextPlan, HomeJournalEnd } from "@/components/HomeFollowUp";
import BottomNav from "@/components/BottomNav";
import SaveStatus, { type SaveFeedback } from "@/components/SaveStatus";
import { clearOurDaysDeviceData } from "@/lib/accountData";
import { clearDraft, draftStorageKey, loadDraft, saveDraft } from "@/lib/draft";
import { restoreNewEventDraft } from "@/lib/eventdraft";
import { showNotice } from "@/lib/notice";
import ActivityList, { useActivityInbox } from "@/components/ActivityInbox";
import { inviteCodeFromHref } from "@/lib/invite";
import { rememberView, takeUpdateReloadView } from "@/lib/reloadview";
// 기록 › 추억 — 그 칸을 열 때만 필요하다(예전엔 함께 탭에서 바로 불렀다)
const MonthlyRecapPopup = dynamic(() => import("@/components/MonthlyRecapPopup"), { ssr: false });
const MemoriesRecap = dynamic(() => import("@/components/MemoriesRecap"), {
  loading: () => <SkeletonList rows={2} />,
});
// 기록 › 추억 맨 위 — 타임캡슐 편지(2026-11-13, README §10.26). 그 칸을 열 때만 받는다
const TimeCapsules = dynamic(() => import("@/components/TimeCapsules"), { ssr: false });
// UX/UI 개편: bg-white/* 는 globals 토큰(bg-glass/glass2)로 치환됨 → 다크 자동 대응.

const LS = {
  start: "ourdays:start",
  me: "ourdays:me",
  events: "ourdays:events",
  notified: "ourdays:notified", // '오늘 이 D-DAY 알림 이미 띄웠다' 마커
  cover: "ourdays:cover", // 대표 사진(홈 상단·배경) storage 경로
} as const;

/** 오프라인 PWA 대비로 유휴 시간에 데우는 탭 · 설정 조각 — 위 dynamic() 과 같은 load… 를 쓴다(같은 조각 파일). */
const WARM_TABS = [loadTodayLog, loadCalendar, loadDecoBook, loadPhotoAlbum, loadBucketList, loadHabitBoard, loadPushSettings, loadNotifySettings, loadDiagnostics, loadCoupleSync, loadAccountSection];

// 모험 탭은 2026-11-15 걷었다(하지 않는 기능이 용량만 차지했다) — 옛 주소 · 저장된 탭 값 "adventure" 는 VIEWS 에 없어 홈으로 간다
const VIEWS = ["home", "diary", "records", "plan", "game"] as const;
type View = (typeof VIEWS)[number];
type RecordView = "log" | "diary" | "photos" | "memories";

const EMOJI = ["🎂", "🌸", "🎁", "✈️", "🍽️", "🎬", "💍", "⭐"];

type Upcoming = {
  key: string;
  label: string;
  sub: string;
  date: Date;
  dday: string;
  days: number;
  emoji: string;
  removable?: string; // event id
  event?: CoupleEvent;
  /** 주년 · 기념일로 표시한 일정 — 하늘의 '기념일 당일' 축하는 이것만 센다(일정 D-DAY 는 아니다). */
  anniversary: boolean;
  /** 여러 날 일정이 오늘 이어지는 중(시작일은 지났다). */
  ongoing?: boolean;
  /** 이 줄이 가리키는 회차의 시작일 — '이번만 건너뛰기'가 이 날을 건너뛴다. */
  occurrence?: string;
};

/** 주소의 ?go= 를 로그인 · 앱 준비가 끝날 때까지 맡아 두는 칸(이 탭 한정 — sessionStorage). */
const PENDING_GO_KEY = "ourdays:pendingGo";

/** 일정 저장이 이만큼 안 끝나면 시트에 '응답이 늦어요'를 띄우고 다시 누를 수 있게 한다(같은 id 라 다시 눌러도 한 줄).
 *  [2026-11-11] 예전엔 fetch 에 끝이 없어 '저장 중…'에 갇혔고, 저장하는 동안은 시트를 닫을 수도 없었다. */
const EVENT_SAVE_TIMEOUT_MS = 15_000;
/** 일정 저장 — isNew: 새 일정 시트(늘 추가로 간다) · sent: 이 시트가 앞서 보낸 같은 id 의 내용들 */
type EventSaveOpts = { isNew: boolean; sent?: readonly CoupleEvent[] };
const EVENT_SAVE_SLOW = "응답이 늦어요. 저장됐을 수 있어요 — 다시 눌러도 같은 일정으로 한 번만 저장돼요.";
/** 시트에 띄울 저장 오류 — 시간 초과 원문(upload-timeout)은 사람 말로. */
const eventSaveError = (reason: unknown, fallback: string) =>
  reason instanceof Error ? (reason.message === "upload-timeout" ? EVENT_SAVE_SLOW : reason.message) : fallback;

/** 새 일정 id — uuid(couple_events.id 칸 그대로). 시트를 열 때 한 번만 만들어, 응답을 잃고 다시 눌러도 같은 id 로 보낸다
 *  (2026-11-09: 예전엔 누를 때마다 새 id 였고 서버는 그 id 를 버려서, 재시도마다 같은 일정이 한 줄씩 늘었다). */
function newEventId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    // randomUUID 가 없는 옛 브라우저 — 같은 모양(v4)을 getRandomValues 로
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
}

/** localStorage 쓰기 — 할당량 초과/사파리 프라이빗 모드 예외를 삼켜 크래시 방지. */
function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** 로컬 저장 기념일 안전 읽기 — getItem throw(iOS 프라이빗)와 깨진 JSON 모두 방어. */
function loadEvents(): CoupleEvent[] {
  try {
    return safeParse<CoupleEvent[]>(localStorage.getItem(LS.events), []);
  } catch {
    return [];
  }
}

/** 오늘 이미 로컬 알림을 띄운 항목 key — 마커 'YYYY-MM-DD|k1,k2'. 옛 마커('날짜:key')도 읽는다. */
function notifiedToday(raw: string | null, dayKey: string): Set<string> {
  if (!raw) return new Set();
  if (raw.startsWith(`${dayKey}|`)) return new Set(raw.slice(dayKey.length + 1).split(",").filter(Boolean));
  if (raw.startsWith(`${dayKey}:`)) return new Set([raw.slice(dayKey.length + 1)]);
  return new Set();
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [start, setStart] = useState<string | null>(null);
  const [me, setMe] = useState("");
  const [partnerName, setPartnerName] = useState(""); // 연결된 상대 애칭(커플에서 자동)
  const [coupleMembers, setCoupleMembers] = useState<Member[]>([]);
  const [events, setEvents] = useState<CoupleEvent[]>([]);
  const [panel, setPanel] = useState<null | "add" | "settings">(null);
  const [notif, setNotif] = useState<NotificationPermission>("default");
  const [coupleId, setCoupleId] = useState<string | null>(null); // 연동된 커플 (있으면 시작일 공유)
  const [view, setView] = useState<View>("home"); // 하단 탭: 홈/캘린더/사진첩
  const [openIslandReq, setOpenIslandReq] = useState(0);
  const [openFishReq, setOpenFishReq] = useState(0); // 링크(?go=fishing) → 낚시 열기 신호
  const [openAquaReq, setOpenAquaReq] = useState(0); // 링크(?go=aquarium) → 우리 수조 열기 신호
  const [openMergeReq, setOpenMergeReq] = useState(0); // 링크(?go=merge · /game/) → 정원 합치기 열기 신호 // 홈 펫 탭 → 게임 탭의 섬 오버레이 열기 신호
  const [addDate, setAddDate] = useState<string | null>(null); // 캘린더에서 고른 추가 날짜
  // 새 일정의 기본 종류. 캘린더 날짜·홈 '일정 추가' = 일정(한 번), 홈 '다가오는 기념일 +추가' = 기념일(매년).
  // [2026-09-23 리뷰] 예전엔 무조건 기념일이라, 캘린더의 "이 날 일정 추가"가 '기념일 추가 · 매년 반복'
  // 으로 열렸다 — 치과 예약을 넣으면 해마다 반복되는 기념일이 됐다.
  const [addCategory, setAddCategory] = useState<"anniversary" | "plan">("anniversary");
  const [editingEvent, setEditingEvent] = useState<CoupleEvent | null>(null);
  const [coverPath, setCoverPath] = useState<string | null>(null); // 대표 사진 storage 경로
  const [coverUrl, setCoverUrl] = useState<string | null>(null); // 대표 사진 서명 URL
  const [authReady, setAuthReady] = useState(false);
  const [authed, setAuthed] = useState(false); // 로그인 여부(이메일 계정 · 가입 없이 혼자하기)
  const [guest, setGuest] = useState(false); // 가입 없이 쓰는 중(lib/guest) — 커플 연결 전에 가입을 받는다
  const [sessionLost, setSessionLost] = useState(false); // 쓰던 중 세션이 풀려 로그인 화면으로 돌아왔는가
  const [myUserId, setMyUserId] = useState<string | null>(null); // 내 user id (일정 작성자 색 구분)
  const [diaryMarks, setDiaryMarks] = useState<DiaryMark[]>([]); // 캘린더에 표시할 일기 마커
  const [homePhotos, setHomePhotos] = useState<{ id: string; url: string; created_at: string; thumbPath?: string }[]>([]); // 홈 빨랫줄
  const [hungPaths, setHungPaths] = useState<string[]>([]); // 커플이 고른 빨랫줄 사진(빈 배열 = 자동)
  const [hungSave, setHungSave] = useState<SaveFeedback>({ phase: "idle" });
  const hungSaveLock = useRef(false); // 빠른 연타가 같은 서버 버전에 겹쳐 쓰지 않도록 직렬화
  const hungSaveOp = useRef(0); // 커플 변경/늦은 응답이 새 화면 상태를 덮지 않게 하는 세대 번호
  const hungSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [planView, setPlanView] = useState<"cal" | "bucket" | "habit">("cal"); // 캘린더 탭: 일정 | 버킷 | 습관
  // 기록 = 지난 우리: 로그 · 일기 · 사진 · 추억(작년 오늘·월간 리캡·이 달의 기분) [2026-09-24 IA 개편]
  const [recordView, setRecordView] = useState<RecordView>("log");
  const [visitedRecords, setVisitedRecords] = useState<Set<RecordView>>(() => new Set(["log"]));
  // 🔔 우리 활동함 — 조회·구독은 앱이 한 번 들고, 홈 머리글 종에 안 읽은 개수를 단다.
  // since = 시트를 연 순간의 읽은 시각(열자마자 읽음 처리돼도 새 소식 표시가 남도록)
  const inbox = useActivityInbox(coupleId, myUserId);
  const [inboxSheet, setInboxSheet] = useState<{ since: string | null } | null>(null);
  // 활동함·알림에서 온 홈 카드 이동(기분·질문 …) — ts 로 같은 카드를 연달아 눌러도 다시 돈다
  const [homeFocus, setHomeFocus] = useState<{ id: HomeFocus; ts: number } | null>(null);
  // 계획 › 일정의 다가오는 목록에서 보이는 줄 수 — 3줄로 시작해 '더 보기'마다 10줄씩(예전엔 목록을 10개에서 잘라 그 뒤가 영영 안 보였다)
  const [upcomingShown, setUpcomingShown] = useState(3);
  const [editingOccurrence, setEditingOccurrence] = useState<string | null>(null); // 편집 시트가 가리키는 회차(건너뛰기용)
  const [editNotice, setEditNotice] = useState<string | null>(null); // 편집 충돌 뒤 다시 연 시트의 안내
  // 알림 · 활동함 → 달력의 그 일정(Calendar 가 그 회차의 달 · 날을 연다). ts 로 같은 알림을 다시 눌러도 돈다
  const [planFocus, setPlanFocus] = useState<{ id: string; ts: number } | null>(null);
  const [visitedPlan, setVisitedPlan] = useState<Set<"cal" | "bucket" | "habit">>(() => new Set(["cal"]));
  // 한 번 연 탭은 언마운트하지 않고 숨김(keep-mounted) — 탭 전환마다 전체 refetch/채널 재구독 반복 제거
  const [visited, setVisited] = useState<Set<View>>(() => new Set(["home"]));
  // 새 기기 로그인 시 서버(커플) 시작일 확인 전 온보딩을 띄우지 않기 위한 게이트
  const [serverStartChecked, setServerStartChecked] = useState(false);
  // 홈 '3초 남기기' CTA → 로그 탭 이동과 동시에 촬영 오픈 (탭만 열리고 한 번 더 눌러야 하던 마찰 제거)
  const [logCaptureReq, setLogCaptureReq] = useState(0);
  const [diaryComposeReq, setDiaryComposeReq] = useState(0); // 홈 '일기 쓰기' → 작성 창 바로 열기
  const [diaryFocus, setDiaryFocus] = useState<{ id: string; ts: number } | null>(null); // 활동함 · 알림 → 그 일기 카드
  const [photoFocus, setPhotoFocus] = useState<string | null>(null); // 활동함 · 알림 → 그 사진 보기(사진첩이 처리하면 비운다)
  const [capsuleFocus, setCapsuleFocus] = useState<{ id: string; ts: number } | null>(null); // 활동함 · 알림 → 그 타임캡슐 편지
  const clearCapsuleFocus = useMemo(() => () => setCapsuleFocus(null), []);
  // 활동함에 새 타임캡슐 줄(묻음 · 열림)이 오면 추억의 편지함이 다시 읽는다 — 상대가 묻은 봉인 편지는 본문이 안 보이는 행이라
  // 표 구독으로는 안 온다(README §10.26)
  const capsuleActivityKey = useMemo(
    () => inbox.events.find((e) => e.kind === "capsule" || e.kind === "capsule_open")?.id ?? null,
    [inbox.events],
  );
  // 알림 · 링크로 들어온 동안은 매달 팝업을 띄우지 않는다(그 자리를 덮었다) — 홈 탭을 다시 누르면 풀린다
  const [recapHold, setRecapHold] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return new URL(window.location.href).searchParams.has("go") || /\/game\/?$/.test(window.location.pathname) || !!sessionStorage.getItem(PENDING_GO_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    hungSaveOp.current += 1;
    hungSaveLock.current = false;
    if (hungSaveTimer.current) clearTimeout(hungSaveTimer.current);
    setHungSave({ phase: "idle" });
    return () => {
      if (hungSaveTimer.current) clearTimeout(hungSaveTimer.current);
    };
  }, [coupleId]);

  // 로그인 게이트: Supabase 설정 시 로그인 필수 — 이메일 계정, 또는 로그인 화면의 '혼자하기'로 사용자가 직접 연 익명 계정(2026-11-25 · lib/guest).
  // 익명 계정은 그 버튼으로만 생긴다 — 세션이 풀렸을 때 몰래 만드는 길은 여전히 없다(couple.ts ensureAnonAuth).
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthed(true);
      setAuthReady(true);
      return;
    }
    // getUser 1회로 인증 상태 + uid 동시 확보 (부팅 왕복 -1)
    // [2026-11-09] 오프라인이라 확인을 못 했으면(AuthOfflineError) 로그인 화면으로 떨어뜨리지 않고 다시 묻는다 —
    // 저장된 세션은 그대로라 연결되면 이어진다. 세 번(약 20초) 다 안 되면 그때 로그인 화면.
    let bootAlive = true;
    let bootTimer: ReturnType<typeof setTimeout> | null = null;
    let bootRetry: (() => void) | null = null;
    const boot = (attempt: number) => {
      getAuthInfo()
        .then((info) => {
          if (!bootAlive) return;
          setAuthed(!!(info && (info.isAnonymous || info.email)));
          setGuest(!!info?.isAnonymous);
          setMyUserId(info?.id ?? null);
          setAuthReady(true);
        })
        .catch((e) => {
          if (!bootAlive) return;
          if (e instanceof AuthOfflineError && attempt < 3) {
            const retry = () => {
              window.removeEventListener("online", retry);
              if (bootTimer) clearTimeout(bootTimer);
              bootRetry = null;
              if (bootAlive) boot(attempt + 1);
            };
            bootRetry = retry;
            window.addEventListener("online", retry);
            bootTimer = setTimeout(retry, 3000 * 2 ** attempt);
            return;
          }
          setAuthReady(true);
        });
    };
    boot(0);
    // 쓰던 중 세션이 풀리면 로그인 화면으로 — 예전엔 부팅 때만 봐서 익명 계정이 조용히 새로 생겼다(lib/session).
    const offLost = onSessionLost(() => {
      setAuthed(false);
      setSessionLost(true);
    });
    return () => {
      bootAlive = false;
      if (bootTimer) clearTimeout(bootTimer);
      if (bootRetry) window.removeEventListener("online", bootRetry);
      offLost();
    };
  }, []);

  // 최초 로드 (localStorage → 클라이언트 전용)
  useEffect(() => {
    // iOS 프라이빗/디스크 풀에서 getItem 이 throw 하면 부팅이 백지로 멎을 수 있어 방어(쓰기는 safeSet 로 이미 가드).
    try {
      setStart(localStorage.getItem(LS.start));
      setMe(localStorage.getItem(LS.me) ?? "");
      setCoverPath(localStorage.getItem(LS.cover));
      setEvents(loadEvents());
    } catch {
      setEvents([]);
    }
    if (typeof Notification !== "undefined") setNotif(Notification.permission);
    // SW 는 프로덕션만 — dev 에서 등록하면 cache-first 가 옛 dev 청크를 서빙해
    // 코드 수정이 반영 안 되는 지옥이 열린다 (2026-07-02 디버깅 방해 실증)
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(asset("/sw.js")).catch(() => {});
      // 푸시 구독 재동기화 — endpoint 교체(410 삭제·토큰 회전)로 '켜짐 표시인데
      // 아무 푸시도 안 오는' 무증상 단절을 부팅마다 조용히 복구한다
      void resyncPushSubscription();
    }
    setMounted(true);
  }, []);

  // QR/공유 링크로 들어오면 로그인·온보딩 뒤 곧바로 합류 화면까지 이어 준다.
  useEffect(() => {
    if (inviteCodeFromHref(window.location.href)) goHomePoke();
  }, []);

  // SW 가 pushsubscriptionchange 에서 재구독하면 저장(re-sync)을 앱에 맡긴다(sw.js 참고)
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.serviceWorker) return;
    const onMsg = (e: MessageEvent) => {
      if ((e.data as { type?: string })?.type === "pushResync") void resyncPushSubscription();
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, []);

  // 알림 권한은 앱 밖(브라우저/OS 설정)에서도 바뀐다 — 마운트 1회 샘플만 믿으면
  // 설정에서 허용하고 돌아와도 배너가 남는다. 앱으로 돌아올 때마다 다시 읽는다.
  useEffect(() => {
    if (typeof Notification === "undefined") return;
    const sync = () => setNotif(Notification.permission);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // 탭 방문 기록(keep-mounted) + 탭 전환 시 스크롤 상단 (window 스크롤은 탭 간 공유라 유지가 오히려 어색)
  const viewRestoredRef = useRef(false);
  useEffect(() => {
    setVisited((prev) => (prev.has(view) ? prev : new Set(prev).add(view)));
    pageScrollTo(0);
    // 새 버전 새로고침 뒤 이 탭으로 돌아오게(lib/reloadview). 부팅 직후의 "home" 이 적어 둔 탭을 덮지 않게 되살리기가 끝난 뒤부터 적는다.
    if (viewRestoredRef.current) rememberView(view);
  }, [view]);

  useEffect(() => {
    if (view !== "records") return;
    setVisitedRecords((previous) =>
      previous.has(recordView) ? previous : new Set(previous).add(recordView),
    );
  }, [view, recordView]);

  // 홈 카드로 이동 — 위의 '탭 전환 시 맨 위로' 다음에 돌아야 한다(effect 는 선언 순서대로 돈다).
  // 잠깐 기다리는 건 숨겨져 있던 홈이 다시 보이고 레이아웃이 잡힌 뒤에 재기 위해서다.
  // coupleId 도 기다린다 — 알림으로 막 부팅했으면 '오늘의 우리'는 커플을 불러온 뒤에야 그려진다.
  useEffect(() => {
    if (!homeFocus || view !== "home" || !mounted || !authReady || !authed || !start || (!coupleId && homeFocus.id !== "home-poke")) return;
    const target = document.getElementById(homeFocus.id);
    if (!target) return;
    // Cold links arrive before lazy cards/photos resolve. Keep the destination anchored
    // during that initial layout settling; any user interaction immediately takes over.
    let timer: ReturnType<typeof setTimeout>;
    let flashed = false;
    const align = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!flashed) { focusHomeCard(homeFocus.id); flashed = true; }
        else target.scrollIntoView({behavior:"auto",block:"start"});
      }, 120);
    };
    const observer = new ResizeObserver(align);
    observer.observe(target.parentElement ?? target);
    const stop = () => {
      clearTimeout(timer);
      observer.disconnect();
      setHomeFocus(null);
    };
    const expiry = setTimeout(stop, 5000);
    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    events.forEach((event) => window.addEventListener(event, stop, {once:true,passive:true}));
    align();
    return () => {
      clearTimeout(timer);
      clearTimeout(expiry);
      observer.disconnect();
      events.forEach((event) => window.removeEventListener(event, stop));
    };
  }, [homeFocus, view, coupleId, mounted, authReady, authed, start]);

  // 서버에 커플 시작일이 있으면 온보딩 생략 — 새 기기 로그인 직후 '며칠째일까?' 재입력 강제 제거
  useEffect(() => {
    if (!mounted || !authReady) return;
    if (!isSupabaseConfigured || !authed || start) {
      setServerStartChecked(true);
      return;
    }
    let cancelled = false;
    getMyCouple()
      .then((c) => {
        if (cancelled) return;
        const iso = c?.couple?.start_date;
        if (iso) {
          setStart(iso);
          safeSet(LS.start, iso);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setServerStartChecked(true);
      });
    return () => {
      cancelled = true;
    };
    // start 채워지면 재실행돼 checked 만 true 로 — 루프 없음
  }, [mounted, authReady, authed, start]);

  // 상위 탭으로 커플 연동 UI를 옮겨도 홈 첫 진입에서 공유 데이터가 즉시 잡혀야 한다.
  useEffect(() => {
    if (!mounted || !authReady || !authed || !isSupabaseConfigured) return;
    let cancelled = false;
    let unsubscribe = () => {};
    let subscribedCouple: string | null = null;
    let answered = false; // 이 로그인에서 한 번이라도 답을 받았나 — 받았으면 '없음'이 정답이라 기억한 id 로 되돌리지 않는다
    const refresh = async () => {
      const state = await getMyCouple();
      if (cancelled) return;
      answered = true;
      if (!state) {
        unsubscribe();
        subscribedCouple = null;
        setCoupleId(null);
        setCoupleMembers([]);
        setPartnerName("");
        return;
      }
      setCoupleId(state.couple.id);
      setCoupleMembers(state.members);
      if (myUserId) rememberCouple(state.couple, myUserId); // 오프라인으로 다시 열 때 이 계정의 공간으로만 이어 간다
      void syncMyTimezone(state.couple.id, state.members, myUserId); // 다를 때만 쓴다 — 조용시간이 받는 사람 시간대로 돈다
      if (myUserId) {
        const partner = state.members.find((member) => member.user_id !== myUserId);
        setPartnerName(partner?.nickname ?? "");
      }
      if (state.couple.start_date) {
        safeSet(LS.start, state.couple.start_date);
        setStart(state.couple.start_date);
      }
      if (subscribedCouple !== state.couple.id) {
        unsubscribe();
        subscribedCouple = state.couple.id;
        unsubscribe = subscribeMembers(state.couple.id, () => retry.kick());
      }
    };
    // [2026-11-11] 조회 실패 ≠ 커플 없음. 예전엔 한 번 묻고 실패를 삼켜(오프라인으로 열면) 연결이 돌아와도 '연결 전' 화면에 남았다.
    // 이제 실패하면 다시 묻고(2 · 4 · 8 … 60초 · 연결 복구 · 앱 복귀 — lib/couplelookup), 그동안 마지막으로 알던 공간으로 이어 간다.
    // 기억한 공간이 없으면 coupleId 는 null 이지만 빈 화면(ConnectFirst)은 '혼자 시작하기' 대신 '연결 확인 중'을 그린다.
    const retry = keepRetrying(async () => {
      try {
        await refresh();
      } catch (reason) {
        if (!cancelled && !answered) {
          const known = lastKnownCoupleId(myUserId);
          if (known) setCoupleId((cur) => cur ?? known);
        }
        throw reason;
      }
    });
    retry.kick();
    // 다른 곳(혼자 시작하기 · 시작일 확인 · CoupleSync)의 조회가 실패해도 빈 화면은 '연결 확인 중'이 된다 —
    // 그때도 이 고리가 다시 묻게 한다(이 고리가 도는 중이면 그 실패는 이 고리의 것이라 건너뛴다).
    const offLookup = onCoupleLookup(() => {
      if (coupleLookupStatus() === "failed" && !retry.failing() && !retry.running()) retry.kick();
    });
    // '혼자 시작하기'(ConnectFirst)는 공간이 없을 때 눌려서 아직 구독할 공간이 없다 — 이벤트로 다시 읽는다.
    const offChanged = onCoupleChanged(() => retry.kick());
    return () => {
      cancelled = true;
      retry.stop();
      offLookup();
      unsubscribe();
      offChanged();
    };
  }, [mounted, authReady, authed, myUserId]);

  // 오프라인 PWA 대비: 아직 안 연 탭/설정 청크를 유휴 시간에 미리 받아 SW 캐시에 적재
  // (코드 스플리팅으로 첫 로드에서 뺀 청크가, 오프라인에서 첫 진입 시 로드 실패하는 구멍 봉합)
  useEffect(() => {
    if (!mounted) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    // ⚠ 탭과 **같은 import()** 를 부른다(load…). dynamic() 안에 따로 쓴 import() 는 번들러가 다른 조각 파일로 만들어서,
    //   예전 warm 은 같은 화면을 한 벌 더 받으면서(일정 · 버킷 · 알림 설정 …) 정작 탭이 여는 조각은 데우지 못했다 —
    //   오프라인에서 처음 연 로그 · 일기 · 사진 탭이 그대로 실패했다(2026-11-11). 데이터 절약 모드면 미리 받지 않는다.
    const warm = () => {
      for (const load of WARM_TABS) void load().catch(() => {});
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 8000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 3500);
    return () => window.clearTimeout(id);
  }, [mounted]);

  // 자정을 넘기면(백그라운드 앱 재개 포함) D-day/알림이 갱신되도록 '오늘' 키를 구독.
  // 값이 바뀌면 리렌더 → today()/upcoming 재계산.
  // ⚠ D-day 는 dday.ts 가 기기 날짜(today())로 센다 — 갱신도 기기 자정이어야 숫자와 알림이 맞는다.
  // 기록(일기·로그·질문·추억)은 KST 날짜를 쓰는 useDayTick 을 각 카드가 따로 부른다.
  const dayKey = useLocalDayTick(); // 기기 날짜 키 'YYYY-MM-DD' — 기기 자정에 바뀜
  const t = today();

  const upcoming: Upcoming[] = useMemo(() => {
    if (!start) return [];
    const s = parseDate(start);
    const ms: Upcoming[] = upcomingMilestones(s, 6, t).map((m) => ({
      key: m.key,
      label: m.label,
      sub: m.kind === "year" ? "주년 기념일" : "함께한 날",
      date: m.date,
      dday: ddayLabel(m.date, t),
      days: diffDays(t, m.date),
      emoji: m.kind === "year" ? "🎉" : "💖",
      anniversary: true,
    }));
    const ev: Upcoming[] = events.map((e) => {
      // 여러 날 일정이 오늘 이어지는 중이면 그 회차를 '진행 중'으로 맨 위에(시작일이 지났다고 목록에서 빠지지 않게)
      const running = ongoingOccurrence(e, t);
      const d = running ?? nextOccurrence(e, t);
      const anniv = isAnniversary(e);
      const span = eventSpanDays(e);
      const end = span ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + span) : null;
      return {
        key: e.id,
        label: e.title,
        sub: `${anniv ? "기념일" : "일정"}${e.time ? ` · ${eventTimeLabel(e.time)}` : ""}${
          end ? ` · ~${end.getMonth() + 1}.${end.getDate()}` : ""
        }${recurrenceLabel(e) ? ` · ${recurrenceLabel(e)}` : ""}`,
        date: d,
        dday: running ? "진행 중" : ddayLabel(d, t),
        days: running ? 0 : diffDays(t, d),
        emoji: e.emoji || (anniv ? "🎉" : "📅"),
        removable: e.id,
        event: e,
        anniversary: anniv,
        ongoing: !!running,
        occurrence: toISODate(d),
      };
    });
    // 앞으로 3개월(약 92일) 이내만 — 개수로는 자르지 않는다(홈은 맨 앞 하나, 계획은 '더 보기'로 전부)
    return [...ms, ...ev]
      .filter((u) => u.days >= 0 && u.days <= 92)
      .sort((a, b) => a.days - b.days || +!!b.ongoing - +!!a.ongoing);
    // dayKey: 자정 롤오버 시 재계산. t 는 dayKey 와 동일 날짜라 의도적으로 deps 제외.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, events, dayKey]);

  // 오늘 시작하는 항목이 있으면 (권한 있을 때) 하루에 항목당 한 번만 알림.
  // 마커('오늘 날짜|key,key')에 이미 알린 항목을 적어 이벤트 추가/삭제·재렌더로 중복 발화되는 걸 막는다.
  // [2026-11-05] 예전엔 첫 항목 하나만 알리고 나머지는 버렸다 — 여럿이면 한 알림에 묶는다(서버 알림과 같은 문구 · lib/reminders).
  useEffect(() => {
    if (!mounted || notif !== "granted") return;
    if (typeof Notification === "undefined") return;
    const due = upcoming.filter((u) => u.days === 0 && !u.ongoing);
    if (!due.length) return;
    // getItem 은 try — iOS 프라이빗/디스크풀에서 throw 하면 effect 가 트리를 백지로 만든다(200행 규약)
    let done: Set<string>;
    try {
      done = notifiedToday(localStorage.getItem(LS.notified), dayKey);
    } catch {
      return;
    }
    const fresh = due.filter((u) => !done.has(u.key));
    if (!fresh.length) return;
    const marker = `${dayKey}|${[...done, ...fresh.map((u) => u.key)].join(",")}`;
    // 모바일(안드로이드 Chrome/iOS PWA)은 page-context `new Notification()` 이 Illegal
    // constructor 로 죽거나 미지원 → SW showNotification 경유가 정답. 폴백으로만 생성자 사용.
    (async () => {
      // 푸시 구독 + 커플 연동 기기는 서버 크론(daily-reminders)이 같은 기념일 푸시를 이미
      // 보낸다 — 로컬까지 쏘면 같은 날 두 번 울린다. ⚠ 커플 없음(솔로)이면 기념일이 로컬
      // 전용이라 서버가 모른다 — 그때 생략하면 알림이 0 이 된다 [리뷰 2026-08-26].
      if (coupleId && (await isPushSubscribed().catch(() => false))) {
        safeSet(LS.notified, marker); // 마커는 남겨 구독 해제 당일 재발화도 막는다
        return;
      }
      const title = fresh.some((u) => u.anniversary) ? "오늘은 특별한 날 💖" : "오늘의 일정";
      const opts = {
        body: reminderBody(fresh.map((u) => ({ label: u.label, days: 0, anniversary: u.anniversary, time: u.event?.time }))),
        icon: asset("/icon-192.png"),
      };
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) await reg.showNotification(title, opts);
        else new Notification(title, opts);
        safeSet(LS.notified, marker);
      } catch {
        /* noop */
      }
    })();
  }, [mounted, notif, upcoming, dayKey, coupleId]);

  // 타임캡슐 편지가 열리면 받는 사람 기기에 알림 한 번(2026-11-13, README §10.26).
  // 서버에는 활동함 줄을 푸시로 보내는 함수가 없다(activity-nudge 는 '오늘 남기기'만) — 함수를 고치면 다시 배포해야 해서
  // 앱이 활동함 줄(capsule_open)을 볼 때 이 기기에서 띄운다. 위 기념일 알림과 달리 푸시 구독이 있어도 띄운다(서버가 같은 알림을 안 보낸다).
  // 줄마다 한 번(마커 = 최근 알린 줄 id 40개), 하루 넘게 지난 줄은 알리지 않는다(활동함에 남아 있다).
  useEffect(() => {
    if (!mounted || notif !== "granted" || typeof Notification === "undefined") return;
    const fresh = inbox.events.filter(
      (e) => e.kind === "capsule_open" && e.actor_user !== myUserId && Date.now() - Date.parse(e.created_at) < 86400_000,
    );
    if (!fresh.length) return;
    let done: string[];
    try {
      const raw = JSON.parse(localStorage.getItem("ourdays:capsule-notified") ?? "[]");
      done = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return;
    }
    const todo = fresh.filter((e) => !done.includes(e.id));
    if (!todo.length) return;
    safeSet("ourdays:capsule-notified", JSON.stringify([...done, ...todo.map((e) => e.id)].slice(-40)));
    const e = todo[0];
    const who = coupleMembers.find((m) => m.user_id === e.actor_user)?.nickname?.trim() || "상대";
    const title = "타임캡슐 편지가 열렸어요";
    const opts = {
      body: todo.length > 1 ? `${who}님이 묻어 둔 편지 ${todo.length}통이 오늘 열렸어요` : `${who}님이 묻어 둔 편지가 오늘 열렸어요`,
      icon: asset("/icon-192.png"),
      tag: `capsule-${e.id}`,
      data: { url: `${pushUrlFor("capsule_open")}${focusQuery(e.entity_id)}` },
    };
    void (async () => {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) await reg.showNotification(title, opts);
        else new Notification(title, opts);
      } catch {
        /* noop — 활동함에 그대로 있다 */
      }
    })();
  }, [mounted, notif, inbox.events, myUserId, coupleMembers]);

  // 기념일 소스: 연동되면 커플 공유(couple_events)로 전환(로컬은 1회 이관) + 실시간 동기화.
  // 미연동이면 로컬(localStorage). → 상대가 추가한 기념일이 서로 보이게 됨.
  useEffect(() => {
    if (!mounted) return;
    if (!coupleId) {
      setEvents(loadEvents());
      return;
    }
    let cancelled = false;
    let unsub = () => {};
    (async () => {
      // 로컬에 남아있던 기념일을 커플로 이관 후 로컬 비움(중복 방지)
      const local: CoupleEvent[] = loadEvents();
      if (local.length) {
        // 이관 성공한 것만 로컬에서 제거 — 실패분은 남겨 다음 로드에 재이관(데이터 유실 방지)
        const remaining: CoupleEvent[] = [];
        for (const e of local) {
          try {
            await addCoupleEvent(coupleId, e);
          } catch {
            remaining.push(e);
          }
        }
        safeSet(LS.events, JSON.stringify(remaining));
      }
      try {
        const list = await listCoupleEvents(coupleId);
        if (!cancelled) setEvents(list);
      } catch {
        /* noop */
      }
      // 위의 await 사이에 정리(cleanup)가 이미 돌았으면 구독하지 않는다 — 예전엔 늦게 붙은 구독이 영영 안 풀렸다
      if (cancelled) return;
      unsub = subscribeCoupleEvents(coupleId, async () => {
        try {
          const next = await listCoupleEvents(coupleId);
          if (!cancelled) setEvents(next); // 커플 전환/해제 후 stale 반영 차단
        } catch {
          /* noop */
        }
      });
    })();
    return () => {
      cancelled = true;
      unsub();
    };
  }, [mounted, coupleId]);

  function saveEvents(next: CoupleEvent[]) {
    if (!safeSet(LS.events, JSON.stringify(next)))
      throw new Error("이 기기의 저장 공간이 부족해 일정을 저장하지 못했어요.");
    setEvents(next);
  }

  // 내 프로필 저장 (사귄 날 + 내 애칭). 상대 애칭은 저장 안 함 — 연결되면 상대가 넣은 값 사용.
  // iso 가 null 이면 사귄 날은 건드리지 않는다(설정에서 날짜를 안 바꿨을 때) [2026-11-09]: 예전엔 애칭만 바꿔도
  // 시트를 연 때의 날짜를 늘 다시 써서, 그 사이 상대가 바꾼 사귄 날을 옛 값으로 덮었다.
  async function saveProfile(iso: string | null, a: string) {
    // 공유 시작일을 먼저 확정한다. 실패했는데 설정 창을 닫아 로컬만 성공처럼 보이지 않게 한다.
    // 쓰기마다 성공한 즉시 로컬에 반영한다 — 날짜는 됐는데 애칭이 실패하면 화면 · 저장소가 서버와 어긋나지 않게.
    let startStored = true;
    if (iso !== null) {
      if (coupleId) await updateCoupleStartDate(coupleId, iso);
      startStored = safeSet(LS.start, iso);
      setStart(iso);
    }
    if (coupleId) {
      const member = await updateMyMemberProfile(coupleId, { nickname: a });
      if ((member.nickname ?? "") !== a.trim())
        throw new Error("서버에서 애칭 저장을 확인하지 못했어요.");
    }
    const nameStored = safeSet(LS.me, a);
    setMe(a);
    if (!startStored || !nameStored) {
      throw new Error("서버에는 반영했지만 이 기기의 저장 공간을 확인하지 못했어요.");
    }
  }

  // 커플의 공유 시작일을 로컬에 반영 (커플로 되돌려 쓰지 않음 — 루프 방지)
  function adoptStart(iso: string) {
    safeSet(LS.start, iso);
    setStart(iso);
  }

  // 일기 마커(캘린더 표시) — 연동 시 로드 + 일기 추가/삭제 실시간 반영.
  useEffect(() => {
    if (!mounted || !coupleId) {
      setDiaryMarks([]);
      return;
    }
    let cancelled = false;
    const refresh = () =>
      listDiaryMarks(coupleId)
        .then((d) => {
          if (!cancelled) setDiaryMarks(d);
        })
        .catch(() => {});
    refresh();
    const unsub = subscribeDeco(coupleId, refresh, "deco-cal"); // 일기장 탭 구독과 채널 분리
    return () => {
      cancelled = true;
      unsub();
    };
  }, [mounted, coupleId]);

  /* 홈 빨랫줄 — 커플이 고른 사진이 있으면 그것을, 없으면 최근 4장 자동.
     사진첩 실시간을 새로 구독하지 않는다(무료 티어에서 채널 하나가 곧 비용).
     선택 변경은 아래 커플 구독(subscribeCouple)이 이미 잡아 준다 — hungPaths 가 deps 다. */
  useEffect(() => {
    if (!mounted || !coupleId) {
      setHomePhotos([]);
      return;
    }
    let cancelled = false;
    const load = hungPaths.length
      ? photosByPaths(coupleId, hungPaths)
      : listRecentPhotos(coupleId, 4);
    load
      .then((p) => {
        if (!cancelled) setHomePhotos(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mounted, coupleId, hungPaths]);

  // 대표 사진 경로 → 서명 URL(홈 상단/배경). coverPath 변경 시 재해석.
  useEffect(() => {
    let cancelled = false;
    if (!coverPath) {
      setCoverUrl(null);
      return;
    }
    signedPhotoUrl(coverPath)
      .then((u) => {
        if (!cancelled) setCoverUrl(u);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [coverPath]);

  function onSetCover(path: string) {
    const p = path || null;
    const previous = coverPath;
    setCoverPath(p);
    if (coupleId) {
      /* 실패를 삼키면 가짜 성공이 된다(같은 행의 빨랫줄 persistHung 은 저장중·정본
         재확인·복원을 다 갖췄는데 이 형제 컬럼만 빠져 있었다) [리뷰 2026-08-26]. */
      showHungSave({ phase: "saving", message: "대표사진 저장 중…" });
      updateCoupleCover(coupleId, p)
        .then(() => showHungSave({ phase: "saved", message: "두 사람의 홈에 저장됐어요" }, 2600))
        .catch(async () => {
          const server = await getCoupleCover(coupleId).catch(() => previous);
          setCoverPath(server ?? null);
          showHungSave({ phase: "error", message: "대표사진을 저장하지 못했어요. 다시 시도해 주세요." });
        });
    } else if (p) {
      safeSet(LS.cover, p);
    } else {
      try {
        localStorage.removeItem(LS.cover);
      } catch {
        /* noop */
      }
    }
  }

  // 연동 시 대표사진은 커플 공유(couples.cover_path) + 실시간(상대가 바꿔도 반영).
  useEffect(() => {
    if (!mounted) return;
    if (!coupleId) {
      // 연결 해제 시 이전 커플 대표사진이 홈 배경에 계속 남지 않도록 로컬 값으로 복원
      // (getItem 은 try — iOS 프라이빗/디스크풀 throw 가 화면을 백지로 만든다, 200행 규약)
      try {
        setCoverPath(localStorage.getItem(LS.cover));
      } catch {
        setCoverPath(null);
      }
      return;
    }
    let cancelled = false;
    // 대표사진과 빨랫줄 선택은 **같은 행(couples)** 이라 한 구독으로 함께 따라온다 —
    // 상대가 사진을 걸거나 바꾸면 내 홈도 같이 바뀐다(새 채널 0).
    const refresh = () => {
      getCoupleCover(coupleId)
        .then((p) => {
          if (!cancelled) setCoverPath(p);
        })
        .catch(() => {});
      // 사귄 날도 같은 행 — 상대가 설정에서 바꾸면 열린 앱의 D-day · 주년도 따라간다(예전엔 다시 열어야 바뀌었다)
      getCoupleStartDate(coupleId)
        .then((iso) => {
          if (!cancelled && iso) {
            safeSet(LS.start, iso);
            setStart((cur) => (cur === iso ? cur : iso));
          }
        })
        .catch(() => {});
      // 내 낙관적 저장 중에는 다른 컬럼의 realtime UPDATE가 이전 hung_paths를 되씌우지 않게 한다.
      if (!hungSaveLock.current) {
        getCoupleHung(coupleId)
          .then((p) => {
            // 같은 내용이면 새 배열을 넣지 않는다 — hungPaths 는 사진 로더의 deps 라
            // 매번 새 참조를 주면 커플 행이 바뀔 때마다 서명 요청이 다시 나간다.
            if (!cancelled) setHungPaths((cur) => (cur.join("|") === p.join("|") ? cur : p));
          })
          .catch(() => {});
      }
    };
    refresh();
    const unsub = subscribeCouple(coupleId, refresh);
    return () => {
      cancelled = true;
      unsub();
    };
  }, [mounted, coupleId]);

  /** 저장 결과를 잠깐 보여 주고 다음 동작 전에 이전 타이머를 정리한다. */
  function showHungSave(feedback: SaveFeedback, clearAfter = 0) {
    if (hungSaveTimer.current) clearTimeout(hungSaveTimer.current);
    setHungSave(feedback);
    if (clearAfter > 0) {
      hungSaveTimer.current = setTimeout(
        () => setHungSave({ phase: "idle" }),
        clearAfter,
      );
    }
  }

  async function persistHung(next: string[]) {
    if (!coupleId || hungSaveLock.current) return;
    const targetCouple = coupleId;
    const previous = hungPaths;
    const op = ++hungSaveOp.current;
    hungSaveLock.current = true;
    setHungPaths(next);
    showHungSave({ phase: "saving", message: "홈 화면에 저장 중…" });
    try {
      await updateCoupleHung(targetCouple, next);
      if (op === hungSaveOp.current) {
        showHungSave({ phase: "saved", message: "두 사람의 홈에 저장됐어요" }, 2600);
      }
    } catch {
      try {
        // 응답만 유실됐을 수도 있으므로 먼저 서버 정본을 확인한다.
        const server = await getCoupleHung(targetCouple);
        if (op !== hungSaveOp.current) return;
        setHungPaths(server);
        if (server.join("|") === next.join("|")) {
          showHungSave({ phase: "saved", message: "서버에서 저장을 확인했어요" }, 2600);
        } else {
          showHungSave(
            { phase: "restored", message: "저장되지 않아 기존 선택으로 복원했어요" },
            4200,
          );
        }
      } catch {
        if (op !== hungSaveOp.current) return;
        setHungPaths(previous);
        showHungSave(
          { phase: "error", message: "저장을 확인하지 못해 이전 선택으로 돌렸어요" },
          5200,
        );
      }
    } finally {
      if (op === hungSaveOp.current) hungSaveLock.current = false;
    }
  }

  /** 홈 빨랫줄 걸기/내리기. 가득 차면 가장 오래 걸린 것이 빠진다(FIFO). */
  function toggleHung(path: string) {
    void persistHung(nextHung(hungPaths, path));
  }

  // 일정 추가/편집 — 서버 응답 뒤 정본을 다시 읽어 저장 여부까지 확인한다.
  // 편집은 시트를 연 때의 updated_at 이 그대로일 때만 덮는다 — 그사이 상대가 바꿨으면 충돌(EventConflictError):
  // 목록을 다시 읽고 시트를 서버 값으로 다시 연다(상대가 지웠으면 닫는다).
  // [2026-11-11 2차] 추가인지 편집인지는 **시트가 정한다**(opts.isNew). 예전엔 목록에 그 id 가 있는지로 갈라서, 되살린 '새 일정' 초안이
  // 이미 저장된 일정의 id 를 들고 있으면 updated_at 없이(= 조건 없이) 그 일정을 덮었다. 새 시트는 늘 추가(addCoupleEvent)로 간다.
  async function saveEvent(ev: CoupleEvent, opts: EventSaveOpts = { isNew: false }) {
    const isNew = opts.isNew;
    if (coupleId) {
      let saved: CoupleEvent | null;
      try {
        saved = isNew ? await addCoupleEvent(coupleId, ev, { sent: opts.sent }) : await updateCoupleEvent(ev);
      } catch (reason) {
        if (reason instanceof EventIdTakenError) {
          // 되살린 초안의 id 가 다른 내용의 일정에 이미 쓰였다 — 목록을 다시 읽고(시트는 새 id 로 바꾼다) 그대로 알린다
          const list = await listCoupleEvents(coupleId).catch(() => null);
          if (list) setEvents(list);
        }
        if (reason instanceof EventConflictError) {
          const list = await listCoupleEvents(coupleId).catch(() => null);
          if (list) setEvents(list);
          if (reason.fresh) {
            setEditingEvent(reason.fresh);
            setEditNotice(reason.message);
          } else {
            setPanel(null);
            setEditingEvent(null);
            showNotice(reason.message, "error");
          }
        }
        throw reason;
      }
      if (!saved) throw new Error("일정 저장 결과를 확인하지 못했어요.");
      const savedEvent = saved;
      // 저장은 됐는데 목록 다시 읽기만 실패(연결 끊김)하면 '저장 실패'가 아니다 — 예전엔 여기서 던져 사용자가 다시 눌렀고
      // 새 id 로 같은 일정이 한 줄 더 생겼다(2026-11-09). 받은 행으로 화면을 고치고 목록은 잠시 뒤 다시 읽는다.
      const authoritative = await listCoupleEvents(coupleId).catch(() => null);
      if (authoritative) {
        const readBack = authoritative.find((item) => item.id === savedEvent.id);
        if (!readBack || !eventContentMatches(readBack, ev)) {
          throw new Error("서버에서 일정 저장을 확인하지 못했어요. 다시 시도해 주세요.");
        }
        setEvents(authoritative);
      } else {
        setEvents((cur) => [...cur.filter((item) => item.id !== savedEvent.id), savedEvent]);
        const cid = coupleId;
        window.setTimeout(() => {
          listCoupleEvents(cid).then(setEvents).catch(() => {});
        }, 4000);
      }
      // 새 일정이면 상대에게 푸시(수신자 설정 '일정' · 조용시간은 서버가 거른다). 실패해도 저장 흐름은 막지 않는다.
      // 누르면 그 일정이 있는 날의 달력으로(&f=일정 id — 옛 앱은 f 를 모르고 달력만 연다)
      // 같은 id 재시도가 이미 저장된 행을 만난 경우도 보낸다 — 첫 요청은 응답을 잃어 푸시까지 못 갔다(푸시는 확인 뒤에만 나간다)
      if (isNew) void sendEventPush(coupleId, "event", "📅 새 일정", eventPushMessage(ev), "event", savedEvent.id);
    } else if (isNew) {
      // 로컬 일정 — 새 시트의 id 가 이미 목록에 있으면(되살린 초안) 덮지 않고 새 id 로 더한다
      saveEvents([...events, events.some((item) => item.id === ev.id) ? { ...ev, id: newEventId() } : ev]);
    } else {
      saveEvents(events.map((item) => (item.id === ev.id ? ev : item)));
    }
    showNotice(isNew ? "새 일정을 저장했어요." : "일정 변경을 저장했어요.", "success");
  }

  // 반복 일정의 한 회차만 건너뛴다 — 다른 회차 · 알림은 그대로. 저장은 편집과 같은 길(충돌 검사 포함).
  async function skipOccurrence(ev: CoupleEvent, iso: string) {
    const skipDates = [...new Set([...(ev.skipDates ?? []), iso])].sort();
    await saveEvent({ ...ev, skipDates });
  }

  // 기념일 삭제 — 연동 상태면 커플 공유에서, 아니면 로컬. 지웠으면 true(실패면 편집 시트를 닫지 않는다).
  async function removeEvent(id: string): Promise<boolean> {
    try {
      if (coupleId) {
        await deleteCoupleEvent(id);
        const authoritative = await listCoupleEvents(coupleId);
        if (authoritative.some((item) => item.id === id))
          throw new Error("일정 삭제를 확인하지 못했어요. 다시 시도해 주세요.");
        setEvents(authoritative);
      } else {
        saveEvents(events.filter((e) => e.id !== id));
      }
      showNotice("일정을 삭제했어요.", "success");
      return true;
    } catch (reason) {
      showNotice(reason instanceof Error ? reason.message : "일정을 삭제하지 못했어요.", "error");
      return false;
    }
  }

  /** 새 일정 시트. 날짜를 들고 오면(캘린더) 일정, 아니면 기념일이 기본 — category 로 덮을 수 있다. */
  function openAddEvent(date?: string, category?: "anniversary" | "plan") {
    setEditingEvent(null);
    setAddDate(date ?? null);
    setAddCategory(category ?? "plan");
    setPanel("add");
  }

  /** 편집 시트. occurrence = 누른 줄이 가리키는 회차의 시작일(반복 일정이면 '이번만 건너뛰기'가 그 날을 건너뛴다). */
  function openEditEvent(event: CoupleEvent, occurrence?: string) {
    setEditingEvent(event);
    setEditingOccurrence(occurrence ?? null);
    setEditNotice(null);
    setAddDate(null);
    setPanel("add");
  }

  function goRecords(next: RecordView) {
    // Legacy diary links now resolve to the dedicated top-level tab.
    if (next === "diary") { setView("diary"); return; }
    setRecordView(next);
    setView("records");
  }

  function goPlan(next: "cal" | "bucket" | "habit" = "cal") {
    setPlanView(next);
    setVisitedPlan((prev) => (prev.has(next) ? prev : new Set(prev).add(next)));
    setView("plan");
  }

  function goHomePoke() {
    setView("home");
    setHomeFocus({id:"home-poke",ts:Date.now()});
  }

  /** 경로 하나로 이동 — 활동함 행과 푸시 알림이 같은 표(lib/activity 의 activityRoute)를 쓴다. */
  function goRoute(route: AppRoute) {
    setRecapHold(true);
    if (route.view === "records") {
      goRecords(route.sub);
      if (route.sub === "photos" && route.focus) setPhotoFocus(route.focus);
      if (route.sub === "memories" && route.focus) setCapsuleFocus({ id: route.focus, ts: Date.now() });
    }
    else if (route.view === "plan") {
      goPlan(route.sub);
      // 일정 · 기념일 알림 → 그 일정의 다음 회차가 있는 달 · 날(Calendar 가 처리하면 비운다)
      if (route.sub === "cal" && route.focus) setPlanFocus({ id: route.focus, ts: Date.now() });
    }
    else if (route.view === "home") {
      setView("home");
      if (route.focus) setHomeFocus({ id: route.focus, ts: Date.now() });
    } else if (route.view === "together") goHomePoke();
    else if (route.view === "game") {
      setView("game");
      if (route.open === "island") setOpenIslandReq((n) => n + 1);
      else if (route.open === "merge") setOpenMergeReq((n) => n + 1);
      else if (route.open === "aquarium") setOpenAquaReq((n) => n + 1);
      else if (route.open === "fishing") setOpenFishReq((n) => n + 1);
    } else if (route.view === "diary") {
      setView("diary");
      // 그 일기 카드로(10편 밖이면 일기장이 '더 보기'를 펼친다) — lib/activity 의 focus 규약
      if (route.focus) setDiaryFocus({ id: route.focus, ts: Date.now() });
    }
  }

  // 기분·오늘의 질문 답은 그 카드가 있는 홈으로 — 예전엔 카드가 함께 탭에 있는데 홈으로 보내서
  // 눌러도 카드를 못 찾는 죽은 링크였다. 이제 두 카드가 홈 '오늘의 우리'에 있고, 그 카드까지 스크롤한다.
  function openActivityKind(kind: import("@/lib/couple").ActivityEvent["kind"], entityId?: string | null) {
    setInboxSheet(null);
    goRoute(activityRoute(kind, entityId));
  }

  function openInbox() {
    setInboxSheet({ since: inbox.lastRead });
    void inbox.markRead();
  }

  // 알림을 눌러 들어오면 그 기록이 있는 곳으로 [2026-09-24] — 새 창은 주소의 ?go=, 열려 있던 앱은
  // SW 의 postMessage(openRoute). 경로는 활동함과 같은 표(activityRoute)라 두 길이 어긋나지 않는다.
  // ⚠ 부팅 한 번만 읽고 주소에서 지운다 — 남겨 두면 새로고침할 때마다 같은 곳으로 끌려간다.
  const goRouteRef = useRef(goRoute);
  useEffect(() => {
    goRouteRef.current = goRoute;
  });
  // ⚠ 갈 곳은 **앱 화면이 뜬 뒤에** 간다(pendingGo). 로그인 전에 읽고 바로 가면 로그인 화면 → 로그인 후 새로고침에서
  //   ?go= 가 이미 지워져 홈으로 떨어졌다(2026-10-31 — 공유한 /game/ 링크가 게임으로 안 갔다). 그래서 주소에서 지울 때
  //   이 탭의 sessionStorage 에 맡겨 두고, 로그인 · 시작일까지 갖춰진 뒤 한 번 꺼내 쓴다.
  // raw = 'diary' 또는 'diary~<카드 id>'(joinGo — 주소의 &f= 를 같이 맡겨 둔다)
  const routeOfGo = (raw: string | null): AppRoute | null => {
    const { go, focus } = splitGo(raw);
    const kind = goKindOf(go);
    return withFocus(kind ? activityRoute(kind) : gameRouteOf(go), focus);
  };
  useEffect(() => {
    const follow = (href: string) => {
      let target: URL;
      try {
        target = new URL(href, window.location.href);
      } catch {
        return;
      }
      const route = routeOfGo(joinGo(target.searchParams.get("go"), target.searchParams.get("f")));
      if (route) goRouteRef.current(route);
    };
    const here = new URL(window.location.href);
    if (here.searchParams.has("go")) {
      try {
        sessionStorage.setItem(PENDING_GO_KEY, joinGo(here.searchParams.get("go"), here.searchParams.get("f")));
      } catch {
        follow(here.href); // 저장소를 못 쓰면 예전처럼 바로(로그인된 상태면 그대로 간다)
      }
      here.searchParams.delete("go");
      here.searchParams.delete("f");
      // ⚠ state 를 null 로 지우면 안 된다 — 이 효과는 Next 가 history 를 감싸기 전에 돌아서 라우터 표시(__NA)까지 지워지고,
      // 그 뒤로는 게임 창의 뒤로 가기 · 시트 닫기마다 페이지가 통째로 새로고침된다(알림 · 링크로 들어왔을 때만 나는 버그, 2026-11-03)
      window.history.replaceState(window.history.state, "", here.href);
    } else if (/\/game\/?$/.test(here.pathname)) {
      // 게임 주소(/game/ — app/game)로 들어왔다 — 앱이 뜨면 정원 합치기를 연다(주소는 그대로 둔다)
      try {
        sessionStorage.setItem(PENDING_GO_KEY, "merge");
      } catch {
        follow(`${here.origin}${here.pathname}?go=merge`);
      }
    }
    if (typeof navigator === "undefined" || !navigator.serviceWorker) return;
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; url?: string } | null;
      if (d?.type === "openRoute" && d.url) follow(d.url);
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, []);
  const appShown = mounted && authReady && (authed || !isSupabaseConfigured) && !!start;
  // 안드로이드 앱 — 알림 권한을 묻고 기기를 등록한다. 알림을 누르면 웹 푸시와 같은 경로 표로 간다.
  useEffect(() => {
    if (!appShown || !myUserId) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void startNativePush((href) => {
      const target = new URL(href, window.location.href);
      const route = routeOfGo(joinGo(target.searchParams.get("go"), target.searchParams.get("f")));
      if (route) goRouteRef.current(route);
    }).then((s) => {
      if (cancelled) s();
      else stop = s;
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [appShown, myUserId]);
  useEffect(() => {
    if (!appShown) return;
    let go: string | null = null;
    try {
      go = sessionStorage.getItem(PENDING_GO_KEY);
      sessionStorage.removeItem(PENDING_GO_KEY);
    } catch {
      return;
    }
    const route = routeOfGo(go);
    // 새 버전 새로고침 뒤면 보던 탭으로 한 번(lib/reloadview) — 알림 · 링크로 갈 곳이 있으면 그쪽이 이긴다(표식은 지운다)
    const restored = takeUpdateReloadView(VIEWS);
    viewRestoredRef.current = true;
    rememberView("home"); // 앱 화면이 막 뜬 참이라 지금은 홈이다 — 지난 부팅에 적힌 옛 탭을 지운다(아래에서 탭이 바뀌면 다시 적힌다)
    if (route) goRouteRef.current(route);
    else if (restored && restored !== "home") setView(restored);
  }, [appShown]);


  if (!mounted || !authReady) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-6">
        <div className="animate-floaty text-rose-deep">
          <Icon name="heart" size={54} filled />
        </div>
      </main>
    );
  }

  // 로그인 안 하면 앱 사용 불가 (Supabase 설정 시)
  if (!authed) {
    return <AuthGate notice={sessionLost ? SESSION_LOST_MESSAGE : null} guestLost={sessionLost && hadGuest()} onAuthed={() => window.location.reload()} />;
  }

  if (!start) {
    // 서버 확인 전 온보딩 노출 → 입력 직후 커플 값으로 덮이며 D-day 가 '틀렸다 맞는' 깜빡임 → 확인까지 로딩
    if (isSupabaseConfigured && authed && !serverStartChecked) {
      return (
        <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-6">
          <div className="animate-floaty text-rose-deep">
            <Icon name="heart" size={54} filled />
          </div>
        </main>
      );
    }
    return <Onboarding onDone={saveProfile} />;
  }

  const s = parseDate(start);
  const nDays = daysTogether(s, t);
  const nextMs = upcoming.find((u) => u.days >= 0);


  // 매달 지난달의 우리 — 그달 처음 여는 날 한 번(1~7일). 기기마다 한 번이다.
  const recapMonth = coupleId && typeof window !== "undefined" ? recapPopupMonth(kstDate(Date.now()), recapPopupSeen(coupleId, myUserId)) : null;
  const recapOk = recapPopupAllowed({ view, routed: recapHold, focusPending: !!(homeFocus || photoFocus || planFocus) });

  /** 탭 옮기기 — 가벼운 진동(되는 기기만). 화면 전환 API 는 쓰지 않는다: WebKit 에서 페이지가 죽는 것을 봤다(2026-11-05). */
  function selectTab(next: typeof view) {
    if (next === "home") setRecapHold(false); // 사용자가 직접 홈으로 — 미뤄 둔 매달 팝업을 이제 보여 준다
    // 지금 탭을 한 번 더 누르면 맨 위로(iOS 는 main 이 스크롤해서 상태 표시줄 누르기가 안 듣는다)
    if (next === view) { pageScrollToTop(); return; }
    try { haptic(8); } catch { /* 없는 기기 */ }
    setView(next);
  }

  return (
    <SharedAppearanceProvider coupleId={coupleId} scope={`${myUserId??"device"}:${coupleId??"solo"}`}>
      {coupleId && recapMonth && recapOk && <MonthlyRecapPopup coupleId={coupleId} myUserId={myUserId} month={recapMonth} myName={me} partnerName={partnerName} onOpenMemories={() => goRecords("memories")} />}
      {/* ⚠ overflow-x-clip — 앱 컬럼 안에서 뭐가 넘쳐도 **문서 폭을 늘리지 못하게** 가둔다.
          문서가 화면보다 넓어지면 일부 모바일 엔진(삼성 인터넷)은 fixed 요소를 문서 폭 기준으로
          눕혀서 GNB 6칸이 화면 밖까지 펼쳐지고 '게임' 탭이 잘린다(제보 스크린샷 2026-08-05).
          clip 은 스크롤 컨테이너를 안 만들어 일기장 sticky 헤더를 깨지 않는다(hidden 금지). */}
      <main className="app-scroller relative mx-auto min-h-dvh max-w-md overflow-x-clip pt-[env(safe-area-inset-top)]">
        {/* 대표 사진 — 페이지 맨 위에만 깔리고 아래로 사라진다(2026-11-05 실계정 리뷰).
            화면 전체에 고정해 뒀더니 제목 뒤에 어두운 띠가 생기고, 범례 · 안내 글자가 얼굴 위에 놓였다.
            ⚠ main 안에 둔다 — iOS 에선 main 이 스크롤하므로 밖에 두면 같이 안 올라간다. */}
        {coverUrl && (
          <div
            aria-hidden
            className="cover-wash pointer-events-none absolute inset-x-0 top-0 -z-10 bg-cover bg-center opacity-[0.35]"
            style={{ backgroundImage: `url(${coverUrl})` }}
          />
        )}
        <div hidden={view !== "home"}>
          <div className="home-feed-stack home-shell-v3 px-5 pb-28">
      {/* ── 홈 월드(풀체인지) — 헤더·D-day·내비·펫이 한 폭의 살아있는 세계 ──
          하늘은 실제 시각(새벽/낮/노을/밤)·계절·섬 날씨를 따르고, 세계 속
          오브젝트(우편함/표지판/나룻배/벤치)가 곧 내비게이션이다. */}
      <HomeExperience
        personalizationScope={`${myUserId ?? "device"}:${coupleId ?? "solo"}`}
        coupleId={coupleId}
        onOpenAquarium={() => { setView("game"); setOpenAquaReq((n) => n + 1); }}
        me={me}
        partnerName={partnerName}
        nDays={nDays}
        startLabel={start.replaceAll("-", ".")}
        coverUrl={coverUrl}
        nextDday={nextMs ? { label: nextMs.label, dday: nextMs.dday } : null}
        annivToday={anniversaryToday(upcoming)}
        active={view === "home"}
        onGoAlbum={() => goRecords("photos")}
        onOpenSettings={() => setPanel("settings")}
        onOpenInbox={coupleId ? openInbox : undefined}
        inboxUnread={inbox.unread}
      >
        {/* 미연동도 펫이 산다 [사용자 리포트 2026-08-12 "혼자서라도 할 수 있는게"] —
            HomePet 이 로컬 섬을 읽고, 섬이 없으면 알 CTA 를 스스로 띄운다.
            (예전 '커플 연동하고 알 키우기' CTA 는 연동 없인 아무것도 못 하던 시절의 문구다) */}
        <HomePet
          coupleId={coupleId}
          active={view === "home"}
          startDate={start}
          partnerName={partnerName}
          myUserId={myUserId}
          variant="hero"
          onDark
          onOpen={() => {
            setView("game");
            setOpenIslandReq((n) => n + 1);
          }}
        />
      </HomeExperience>

      {/* 빠른 실행은 목록 이동보다 바로 작성하는 동작을 우선한다.
          긴 일일 피드보다 먼저 배치하고, 연결 전에는 사용할 수 있는 동작만 표시한다. */}
      {(() => {
        const actions: { label: string; icon: "pencil" | "plus" | "send" | "heart"; onClick: () => void }[] = coupleId
          ? [
              { label: "일기 쓰기", icon: "pencil", onClick: () => { goRecords("diary"); setDiaryComposeReq((n) => n + 1); } },
              { label: "일정 추가", icon: "plus", onClick: () => openAddEvent(undefined, "plan") },
            ]
          : [
              { label: "일정 추가", icon: "plus", onClick: () => openAddEvent(undefined, "plan") },
              { label: "커플 연결", icon: "heart", onClick: goHomePoke },
            ];
        return <section className="home-command-deck" aria-label="빠른 실행">
          <HomeCommandCards actions={actions}/>
        </section>;
      })()}

      {/* 오늘의 우리 — 매일 하는 일 셋(3초 로그 · 기분 한 줄 · 오늘의 질문)을 한 묶음으로 [2026-09-24 IA 개편].
          예전엔 로그만 홈에, 기분·질문은 함께 탭에 있었고 스트릭은 '우리 현황' 카드로 따로 떠 있었다.
          머리에 "오늘 3개 중 N개"와 연속 기록을 둔다(TodayTogether).
          날씨 탭·홈 날씨 카드는 2026-09-24 지웠다 — 홈 하늘이 실시간 날씨를 이미 말해준다. */}
      {coupleId && (
        <TodayTogether
          coupleId={coupleId}
          myUserId={myUserId}
          myName={me}
          partnerName={partnerName}
          partnerId={coupleMembers.find((m) => m.user_id !== myUserId)?.user_id ?? null}
          onOpenHabits={() => goPlan("habit")}
          onOpenLog={(openCapture) => {
            goRecords("log");
            if (openCapture) setLogCaptureReq((n) => n + 1);
          }}
        />
      )}

      {/* 다음 일정 한 줄 — 목록·편집·삭제는 계획 › 일정 한 곳에서만 한다.
          예전엔 홈에도 목록(편집·삭제 버튼까지)이 있어서 같은 일정을 고치는 곳이 둘이었다. */}
      {/* 다가오는 일정이 없으면 카드째 숨긴다 — 빈 카드의 '일정 추가하기'가 바로 위 빠른 실행 '일정 추가'와 같은 일을 했다(2026-10-30 UX 점검) */}
      {nextMs && <HomeNextPlan event={nextMs || null} onOpen={() => { goPlan("cal"); if (nextMs.event) setPlanFocus({ id: nextMs.event.id, ts: Date.now() }); }} onAdd={() => openAddEvent(undefined, "plan")} />}

      {/* 최근 사진 한 줄 — 매일 하는 일 · 다음 일정 뒤(2026-12-30 홈 개편. 예전엔 수조 바로 아래에서 342px 를 차지했다) */}
      <HomeMemories
        coverUrl={coverUrl}
        photos={homePhotos.map((p) => ({
          id: p.id,
          url: p.url,
          path: p.thumbPath,
          date: kstMonthDay(p.created_at), // "08.03" — KST 날짜(UTC 문자열을 자르면 아침 9시 전 사진이 하루 이르다)
        }))}
        onPhotoExpired={async (path) => (await resignPaths([path]).catch(() => ({} as Record<string, string>)))[path] ?? null}
        onGoAlbum={() => goRecords("photos")}
      />

      {/* 작년 오늘 한 장 — 지난해들의 오늘 남긴 기록이 있는 날에만(전부는 기록 › 추억) */}
      {coupleId && <MemoryTeaser coupleId={coupleId} onOpen={() => goRecords("memories")} />}

      <section id="home-poke" aria-label="쿡 찌르기와 커플 연결" className="scroll-mt-6">
        <CoupleSync
          active={view === "home"}
          localStart={start}
          myName={me}
          notif={notif}
          onCoupleChange={(nextCoupleId) => {
            setCoupleId(nextCoupleId);
            if (!nextCoupleId) setCoupleMembers([]);
          }}
          onMembersChange={setCoupleMembers}
          onAdoptStart={adoptStart}
          onPartnerName={setPartnerName}
          onOpenAccount={() => setPanel("settings")}
          guest={guest}
        />
      </section>

      {/* 끝맺음 카드는 홈의 **맨 끝**에 — 중간에 두면 여기서 끝난 줄 알고 아래 쿡 찌르기를 못 본다(2026-10-30 UX 점검) */}
      <HomeJournalEnd onOpen={() => goRecords(coupleId ? "memories" : "photos")} />

          </div>
        </div>

        {visited.has("records") && (
          <div hidden={view !== "records"}>
            <div className="mx-auto max-w-md px-5 pt-8">
              {/* 탭 머리글은 네 탭이 같은 틀(TabHeader). 하위 화면마다 sr-only h1 이 있어 제목은 p 로 둔다. */}
              <TabHeader emblem="records" eyebrow="우리가 남긴 것" title="기록" sub="로그·사진·추억을 한곳에서 돌아봐요." titleAs="p" />
              <SegmentedControl
                value={recordView}
                onChange={setRecordView}
                ariaLabel="기록 종류"
                options={[
                  { value: "log", label: "로그", icon: "camera" },
                  { value: "photos", label: "사진", icon: "image" },
                  { value: "memories", label: "추억", icon: "sparkles" },
                ]}
              />
            </div>
            {visitedRecords.has("log") && (
              <div hidden={recordView !== "log"}>
                <section className="mx-auto max-w-md px-5 pb-28 pt-5">
                  {coupleId ? (
                    <TodayLog
                      coupleId={coupleId}
                      myUserId={myUserId}
                      myName={me}
                      partnerName={partnerName}
                      captureReq={logCaptureReq}
                      active={view === "records" && recordView === "log"}
                    />
                  ) : (
                    <>
                      {/* TodayLog 가 안 뜨는 동안에도 이 뷰의 제목은 있어야 한다(heading.test) */}
                      <h1 className="sr-only">오늘 로그</h1>
                      <ConnectFirst
                        icon="camera"
                        title="오늘을 3초로 남겨요"
                        body="하루 두 번, 3초 브이로그로 지금을 남겨요. 혼자 시작해도 되고, 커플을 연결하면 서로의 하루도 함께 봐요."
                        onConnect={goHomePoke}
                      />
                    </>
                  )}
                </section>
              </div>
            )}
            {visitedRecords.has("photos") && (
              <div hidden={recordView !== "photos"}>
                <PhotoAlbum
                  // 숨은 탭의 사진 보기는 닫는다 — 알림으로 다른 탭에 가도 전체 화면 창이 뒤에 남지 않게(2026-11-09)
                  active={view === "records" && recordView === "photos"}
                  focusPhotoId={photoFocus}
                  onFocusHandled={() => setPhotoFocus(null)}
                  coupleId={coupleId}
                  coverPath={coverPath}
                  onSetCover={onSetCover}
                  hungPaths={hungPaths}
                  onToggleHung={toggleHung}
                  onResetHung={() => void persistHung([])}
                  hungBusy={hungSave.phase === "saving"}
                  hungFeedback={hungSave}
                  onConnect={goHomePoke}
                />
              </div>
            )}
            {/* 추억 — 작년 오늘(일기·사진·로그·질문 전부) · 월간 리캡 · 이 달의 기분. 예전엔 함께 탭 맨 아래와
                일기장 안에 나뉘어 있었다. 홈엔 '작년 오늘'이 있는 날에만 한 장(MemoryTeaser)이 떠서 여기로 보낸다. */}
            {visitedRecords.has("memories") && (
              <div hidden={recordView !== "memories"}>
                <section className="mx-auto max-w-md px-5 pb-28 pt-5">
                  {coupleId ? (
                    <div className="space-y-3">
                      <TimeCapsules
                        coupleId={coupleId}
                        members={coupleMembers}
                        myUserId={myUserId}
                        startDate={start}
                        focusReq={capsuleFocus}
                        onFocusHandled={clearCapsuleFocus}
                        refreshKey={capsuleActivityKey}
                      />
                      <MemoriesRecap coupleId={coupleId} members={coupleMembers} myUserId={myUserId} onRoute={goRoute} />
                    </div>
                  ) : (
                    <>
                      <h1 className="sr-only">추억</h1>
                      <ConnectFirst
                        icon="sparkles"
                        title="기록이 쌓이면 추억이 돼요"
                        body="작년 오늘과 달마다의 기록이 여기 모여요. 혼자 시작해도 쌓여요."
                        onConnect={goHomePoke}
                      />
                    </>
                  )}
                </section>
              </div>
            )}
          </div>
        )}

        {visited.has("diary") && (
          <div hidden={view !== "diary"}>
            {/* 일기가 따로 탭이 된 뒤로 위에 세그먼트가 없다 — 다른 탭과 같은 머리글을 단다(2026-12-30) */}
            <div className="mx-auto max-w-md px-5 pt-8">
              <TabHeader emblem="records" eyebrow="우리가 쓰는 하루" title="일기" sub="오늘을 쓰고, 서로의 하루를 읽어요." titleAs="p" />
            </div>
            <div className="reading">
              <DecoBook
                coupleId={coupleId}
                myUserId={myUserId}
                myName={me}
                partnerName={partnerName}
                onConnect={goHomePoke}
                composeReq={diaryComposeReq}
                focusReq={diaryFocus}
              />
            </div>
          </div>
        )}

        {visited.has("plan") && (
          <div hidden={view !== "plan"}>
            <div className="mx-auto max-w-md px-5 pt-8">
              <TabHeader emblem="plan" eyebrow="우리가 할 것" title="계획" sub="다가오는 약속과 함께 이룰 소망을 한곳에." titleAs="p" />
              <SegmentedControl
                value={planView}
                onChange={(next) => goPlan(next)}
                ariaLabel="계획 종류"
                options={[
                  { value: "cal", label: "일정", icon: "calendar" },
                  { value: "bucket", label: "버킷리스트", icon: "target" },
                  { value: "habit", label: "습관", icon: "check" },
                ]}
              />
            </div>
            {/* 일정 ↔ 버킷리스트를 오가도 둘 다 마운트해 둔다(숨김) — 예전 삼항식은 숨긴 쪽을 지워서
                달력이 보던 달 · 고른 날을 잃고 버킷은 매번 다시 불렀다. 버킷은 처음 열 때 마운트한다. */}
            <div hidden={planView !== "cal"}>
      {/* 같이 정할 날(2026-11-30, README §10.31) — 후보 날을 올리면 둘이 되는 날을 골라 겹친 날로 일정을 만든다.
          상대가 없거나 표가 아직 없으면 칸이 저절로 숨는다. */}
      <DatePolls
        coupleId={coupleId}
        myUserId={myUserId}
        partnerId={coupleMembers.find((m) => m.user_id !== myUserId)?.user_id ?? null}
        myName={me}
        partnerName={partnerName}
        onOpenEvent={(id) => setPlanFocus({ id, ts: Date.now() })}
      />
      {/* 다가오는 기념일 — 목록·편집·삭제는 여기 한 곳에서만 한다 [2026-09-24 IA 개편].
          예전엔 홈에 있었고(편집·삭제 버튼까지) 캘린더에서도 고칠 수 있어서 같은 일정을 고치는 곳이 둘이었다.
          홈에는 '다음 일정' 한 줄만 남아 여기로 보낸다.
          제목은 '다가오는 일정·기념일' — 일정도 섞여 나오는데 '기념일'만 적혀 있었다(2026-10-30 UX 점검).
          줄을 누르면 편집, 삭제는 편집 시트 안에서 — 휴지통이 줄마다 늘 떠 있어 잘못 누르기 쉬웠다. */}
      <section className="reading mx-auto max-w-md px-5 pt-5" aria-label="다가오는 기념일">
        <WorldSectionHead
          title="다가오는 일정·기념일"
          action={
            <button
              onClick={() => openAddEvent()}
              className="tap flex min-h-10 items-center gap-1 rounded-full bg-rose/12 px-3.5 text-sm font-bold text-rose-deep"
            >
              <Icon name="plus" size={15} strokeWidth={2.25} />
              추가
            </button>
          }
        />
        {upcoming.length === 0 && (
          <div className="cosmic-feed-card border-dashed px-5 py-5 text-center">
            <p className="text-sm font-semibold text-ink">다가오는 기념일이 없어요</p>
            <p className="mt-1 text-xs text-muted">위 ＋추가로 생일·기념일을 넣으면 D-day 로 챙겨드려요</p>
          </div>
        )}
        <ul className="space-y-2">
          {upcoming.slice(0, upcomingShown).map((u) => (
            <li key={u.key}>
              <UpcomingRow onEdit={u.event ? () => openEditEvent(u.event!, u.occurrence) : undefined} label={u.label}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-glass text-base ring-1 ring-line">
                {u.emoji}
              </span>
              <span className="block min-w-0 flex-1">
                <span className="block line-clamp-2 text-sm font-bold text-ink">{u.label}</span>
                <span className="block text-xs text-muted">
                  {u.date.getFullYear()}.
                  {String(u.date.getMonth() + 1).padStart(2, "0")}.
                  {String(u.date.getDate()).padStart(2, "0")} · {u.sub}
                </span>
              </span>
              <span
                className={`cosmic-rank-chip shrink-0 px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                  u.days === 0 && !u.ongoing
                    ? "bg-neon text-white shadow-[0_0_0_2px_var(--neon-glow)]"
                    : "bg-rose/12 text-rose-deep"
                }`}
              >
                {u.dday}
              </span>
              {u.event && <Icon name="chevronRight" size={16} className="shrink-0 text-muted" />}
              </UpcomingRow>
            </li>
          ))}
        </ul>
        {upcoming.length > 3 && (
          <button
            onClick={() => setUpcomingShown((n) => (n >= upcoming.length ? 3 : n + 10))}
            aria-expanded={upcomingShown >= upcoming.length}
            className="tap cosmic-feed-action mt-3 w-full py-2.5 text-xs font-bold text-rose-deep"
          >
            {upcomingShown >= upcoming.length
              ? "접기"
              : `${Math.min(10, upcoming.length - upcomingShown)}개 더 보기 (남은 ${upcoming.length - upcomingShown}개)`}
          </button>
        )}
      </section>
              <Calendar
                start={start}
                events={events}
                diary={diaryMarks}
                myUserId={myUserId}
                myName={me}
                partnerName={partnerName}
                onAddOnDate={openAddEvent}
                onEdit={openEditEvent}
                onOpenDiary={(id) => goRoute({ view: "diary", focus: id })}
                focusEvent={planFocus}
                onFocusHandled={() => setPlanFocus(null)}
              />
            </div>
            {visitedPlan.has("bucket") && (
              <div hidden={planView !== "bucket"}>
                <BucketList coupleId={coupleId} onConnect={goHomePoke} />
              </div>
            )}
            {/* 습관도 처음 열 때 마운트하고 그 뒤엔 숨김만(일정 · 버킷과 같다) */}
            {visitedPlan.has("habit") && (
              <div hidden={planView !== "habit"}>
                <HabitBoard
                  coupleId={coupleId}
                  myUserId={myUserId}
                  partnerId={coupleMembers.find((m) => m.user_id !== myUserId)?.user_id ?? null}
                  myName={me}
                  partnerName={partnerName}
                  onConnect={goHomePoke}
                />
              </div>
            )}
          </div>
        )}

        {visited.has("game") && (
          <div hidden={view !== "game"}>
            <GameArcade
              coupleId={coupleId}
              myUserId={myUserId}
              myName={me}
              partnerName={partnerName}
              startDate={start}
              openIslandReq={openIslandReq}
              openMergeReq={openMergeReq}
              openAquaReq={openAquaReq}
              openFishReq={openFishReq}
            />
          </div>
        )}

        {panel === "add" && (
        <AddEvent
          // 충돌 뒤 서버 값으로 다시 열 때 폼을 새로 만든다(updated_at 이 바뀌면 key 가 바뀐다)
          key={editingEvent ? `${editingEvent.id}:${editingEvent.updatedAt ?? ""}` : "new"}
          initialDate={addDate ?? undefined}
          initialCategory={addCategory}
          existing={editingEvent}
          occurrence={editingOccurrence}
          notice={editNotice}
          onDelete={async (ev) => {
            // 실행취소가 없는 파괴적 액션 — 확인 경유. 지우지 못했으면 false → 시트를 그대로 둔다
            if (!(await confirmDialog({ message: `'${ev.title}' 일정을 삭제할까요?`, confirmText: "삭제", danger: true }))) return false;
            return removeEvent(ev.id);
          }}
          onSkip={async (ev, iso) => {
            if (!(await confirmDialog({ message: `${iso.slice(5).replace("-", ".")} 회차만 건너뛸까요? 다른 날은 그대로 있어요.`, confirmText: "건너뛰기" }))) return false;
            await skipOccurrence(ev, iso);
            return true;
          }}
          onClose={() => {
            setPanel(null);
            setAddDate(null);
            setEditingEvent(null);
            setEditingOccurrence(null);
            setEditNotice(null);
          }}
          onSave={saveEvent}
          known={events}
          onLateError={(message) => showNotice(`${message} 쓰던 내용은 초안으로 남아 있어요.`, "error")}
        />
      )}
      {/* 🔔 우리 활동함 — 홈 머리글에서 연다. 행을 누르면 그 기록이 있는 곳으로(activityRoute) */}
      {inboxSheet && coupleId && (
        <Sheet title="우리 활동함" onClose={() => setInboxSheet(null)}>
          <ActivityList
            inbox={inbox}
            since={inboxSheet.since}
            members={coupleMembers}
            myUserId={myUserId}
            onOpenKind={openActivityKind}
          />
        </Sheet>
      )}
      {panel === "settings" && (
        <Settings
          start={start}
          me={me}
          onClose={() => setPanel(null)}
          onSave={saveProfile}
          onReset={() => {
            clearOurDaysDeviceData();
            window.location.reload();
          }}
        />
      )}
      </main>

      {/* 하단 탭 네비 — 레이아웃 계약과 회귀 주석은 BottomNav.tsx 안에 있다 */}
      <BottomNav view={view} onSelect={selectTab} />

      <ConfirmHost />
    </SharedAppearanceProvider>
  );
}

/* ---------- 홈 한눈에 스탯 타일 ---------- */

/* ---------- 온보딩 ---------- */
function Onboarding({
  onDone,
}: {
  onDone: (iso: string, me: string) => Promise<void>;
}) {
  // 빈칸에서 시작한다 — 오늘로 미리 채워 두면 그대로 넘긴 사람의 홈에 틀린 "1일째"가 남았다(2026-10-30 UX 점검)
  const [date, setDate] = useState("");
  const [me, setMe] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!date || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onDone(date, me.trim() || "나");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "시작 정보를 저장하지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <main className="reading mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <div className="animate-floaty flex justify-center text-rose-deep">
        <Icon name="heart" size={64} filled />
      </div>
      <h1 className="mt-6 text-center text-2xl font-extrabold text-ink">
        우리, 며칠째일까?
      </h1>
      <p className="mt-2 text-center text-sm text-muted">
        사귄 날과 내 애칭을 넣어주세요. 상대 애칭은 커플 연결 시 자동으로 가져와요.
      </p>

      <div className="glass mt-8 space-y-4 rounded-[var(--radius-card)] bg-card p-6 shadow-[var(--shadow-lg)] ring-1 ring-line">
        <Field label="사귀기 시작한 날">
          <input
            type="date"
            value={date}
            max={toISODate(today())}
            onChange={(e) => setDate(e.target.value)}
            aria-describedby="onboard-date-hint"
            className="w-full rounded-xl border border-line bg-glass px-3 py-2.5 text-ink outline-none focus:border-rose"
          />
          <p id="onboard-date-hint" className="mt-1.5 text-xs text-muted">
            {date ? "설정에서 언제든 바꿀 수 있어요." : "날짜를 골라야 시작할 수 있어요. 오늘 시작했다면 오늘을 골라 주세요."}
          </p>
        </Field>
        <Field label="내 애칭">
          <input
            value={me}
            disabled={busy}
            maxLength={40}
            onChange={(e) => setMe(e.target.value)}
            placeholder="나"
            className="w-full rounded-xl border border-line bg-glass px-3 py-2.5 text-ink outline-none focus:border-rose"
          />
        </Field>
      </div>

      {error && <p role="alert" className="mt-3 text-sm leading-relaxed text-rose-deep">{error}</p>}

      <button
        disabled={!date || busy}
        aria-busy={busy}
        onClick={() => void submit()}
        className="tap mt-6 w-full rounded-2xl bg-brand py-4 text-base font-bold text-white shadow-[var(--shadow-md)] disabled:opacity-40"
      >
        {busy ? "저장 중…" : "시작하기"}
      </button>
    </main>
  );
}

/** 다가오는 목록의 한 줄 — 내가 고칠 수 있는 일정이면 줄 전체가 편집 버튼(주년처럼 자동으로 생긴 날은 그냥 줄). */
function UpcomingRow({ onEdit, label, children }: { onEdit?: () => void; label: string; children: React.ReactNode }) {
  const cls = "cosmic-feed-card flex w-full items-center gap-3 px-4 py-3 text-left";
  return onEdit ? (
    <button type="button" onClick={onEdit} aria-label={`${label} 편집`} className={`tap ${cls}`}>
      {children}
    </button>
  ) : (
    <div className={cls}>{children}</div>
  );
}

/* ---------- 기념일 추가 ---------- */
function AddEvent({
  onClose,
  onSave,
  initialDate,
  initialCategory = "anniversary",
  existing,
  onDelete,
  onSkip,
  occurrence,
  notice,
  onLateError,
  known = [],
}: {
  onClose: () => void;
  onSave: (ev: CoupleEvent, opts: EventSaveOpts) => Promise<void>;
  /** 지금 아는 일정 목록 — 되살린 '새 일정' 초안의 id 가 이미 저장된 일정의 것인지 본다(restoreNewEventDraft). */
  known?: readonly CoupleEvent[];
  /** 시트를 닫은 뒤에 저장이 실패했을 때 — 시트가 없으니 앱 알림으로 알린다. */
  onLateError?: (message: string) => void;
  /** 편집 중인 일정 삭제(확인창 포함). 지웠으면 true — 시트를 닫는다. 실패면 false — 시트를 그대로 둔다. */
  onDelete?: (ev: CoupleEvent) => Promise<boolean>;
  /** 반복 일정의 한 회차만 건너뛰기(확인창 포함). 건너뛰었으면 true. */
  onSkip?: (ev: CoupleEvent, iso: string) => Promise<boolean>;
  /** 누른 줄이 가리키는 회차의 시작일 — 반복 일정이면 '이번만 건너뛰기'가 이 날을 건너뛴다. */
  occurrence?: string | null;
  /** 시트 위에 띄울 안내(편집 충돌 뒤 서버 값으로 다시 열었을 때). */
  notice?: string | null;
  initialDate?: string;
  /** 새로 만들 때의 기본 종류(편집·복원된 초안에는 안 쓴다 — 초안은 사용자가 고른 그대로). */
  initialCategory?: "anniversary" | "plan";
  existing: CoupleEvent | null;
}) {
  type EventDraft = {
    title: string;
    date: string;
    recurrence: "none" | "weekly" | "monthly" | "yearly";
    emoji: string;
    category: "anniversary" | "plan";
    note: string;
    reminderOffsets: number[];
    /** 음력 월 · 일('MM-DD'), '' = 양력. 옛 초안엔 없다(양력). */
    lunar?: string;
    /** '' = 종일. 옛 초안엔 없다(undefined → 종일). */
    time?: string;
    /** '' = 하루짜리. 옛 초안엔 없다. */
    endDate?: string;
    skipDates?: string[];
    /** 초안을 만든 때의 서버 updated_at — 그 뒤 서버가 바뀌었으면 복원하지 않는다(editDraftFresh). */
    base?: string;
    /** 새 일정의 id(2026-11-11) — 응답을 잃고 시트를 닫았다 다시 열어 저장해도 같은 id 로 보낸다(서버가 한 줄로 본다). */
    id?: string;
  };
  const key = draftStorageKey("event", existing?.id ?? "new");
  const fallback: EventDraft = existing
    ? {
        title: existing.title,
        date: existing.date,
        recurrence: eventRecurrence(existing),
        emoji: existing.emoji ?? EMOJI[0],
        category: existing.category ?? "plan",
        note: existing.note ?? "",
        reminderOffsets: existing.reminderOffsets ?? [0, 1, 3, 7],
        time: existing.time ?? "",
        endDate: existing.endDate ?? "",
        skipDates: existing.skipDates ?? [],
        lunar: existing.lunar ?? "",
      }
    : {
        title: "",
        date: initialDate || toISODate(today()),
        recurrence: initialCategory === "plan" ? "none" : "yearly",
        // 일정의 기본 아이콘이 생일 케이크면 어색하다 — 중립적인 별로
        emoji: initialCategory === "plan" ? "⭐" : EMOJI[0],
        category: initialCategory,
        note: "",
        reminderOffsets: [0, 1, 3, 7],
        time: "",
        endDate: "",
        skipDates: [],
        lunar: "",
      };
  const loaded = typeof localStorage === "undefined" ? null : loadDraft<EventDraft>(localStorage, key);
  /* 편집 초안은 만든 뒤 서버 행이 그대로일 때만 복원한다 — 예전엔 복원한 초안이 상대가 그사이 바꾼 값을 이겼다
     (저장하면 상대의 수정이 사라졌다). 낡은 초안은 이 자리에서 지운다. */
  const stale = !!loaded && !!existing && !editDraftFresh(loaded.base, existing.updatedAt);
  if (stale && typeof localStorage !== "undefined") clearDraft(localStorage, key);
  /* [2026-11-11 2차] 되살린 '새 일정' 초안의 id 가 이미 목록에 있다 — 첫 저장은 들어갔고 응답만 잃었다.
     내용이 같으면 이미 저장된 것이라 초안을 버리고, 다르면(그 뒤에 고쳤다) 내용은 두고 새 id 로 — 그 id 로 보내면 첫 일정을 덮는다.
     ⚠ 시트를 연 순간 한 번만 정한다 — 목록이 나중에 들어와 렌더마다 다시 정하면 쓰는 중인 초안을 지운다. */
  const [takenCheck] = useState<"keep" | "saved" | "fresh">(() => {
    if (stale || !loaded || existing || !isUuid(loaded.id)) return "keep";
    const r = restoreNewEventDraft({ ...loaded, id: loaded.id, repeatYearly: loaded.recurrence === "yearly" }, known);
    if (r === "saved" && typeof localStorage !== "undefined") clearDraft(localStorage, key);
    return r;
  });
  const restored = stale || takenCheck === "saved" ? null : loaded;
  /* 캘린더에서 날짜를 탭해 들어온 경우(initialDate)는 **방금의 명시적 선택**이라 초안의
     date 보다 우선한다 — 통째로 덮으면 '날짜 탭해 추가' 흐름이 옛 초안에 가로채였다 [리뷰 2026-08-26]. */
  const initial = restored
    ? !existing && initialDate
      ? { ...restored, date: initialDate }
      : restored
    : fallback;
  const [title, setTitle] = useState(initial.title);
  const [date, setDate] = useState(initial.date);
  const [recurrence, setRecurrence] = useState<EventDraft["recurrence"]>(initial.recurrence);
  const [emoji, setEmoji] = useState(initial.emoji);
  const [category, setCategory] = useState<EventDraft["category"]>(initial.category);
  const [note, setNote] = useState(initial.note);
  const [time, setTime] = useState(initial.time ?? "");
  const [reminderOffsets, setReminderOffsets] = useState<number[]>(initial.reminderOffsets);
  const [endDate, setEndDate] = useState(initial.endDate ?? "");
  const [skipDates, setSkipDates] = useState<string[]>(initial.skipDates ?? existing?.skipDates ?? []);
  const [lunar, setLunar] = useState(initial.lunar ?? "");
  const [staleNote] = useState(stale);
  // 시트 하나 = id 하나 — 저장을 다시 눌러도 같은 id 라 서버가 같은 일정으로 본다(중복 줄 방지).
  // 새 일정은 초안에 id 를 같이 적는다 — 예전엔 시트를 닫았다 다시 열면 새 id 라, 응답만 잃은 첫 저장과 두 줄이 됐다.
  const [eventId, setEventId] = useState(() => existing?.id ?? (restored && isUuid(restored.id) && takenCheck === "keep" ? restored.id : newEventId()));
  const [takenNote] = useState<string | null>(() =>
    takenCheck === "saved" ? "지난번에 쓰던 일정은 이미 저장돼 있어요." : takenCheck === "fresh" ? "지난번 일정은 이미 저장돼 있어요. 이 내용은 새 일정으로 추가돼요." : null,
  );
  /** 이 시트가 보낸 내용들 — 응답을 잃은 뒤 고쳐 다시 누르면, 서버 행이 그중 하나 그대로일 때만 덮는다(couple.addCoupleEvent) */
  const sentRef = useRef<CoupleEvent[]>([]);
  // 시트가 닫혔나(저장 중 닫기 허용) — 늦게 끝난 저장이 그사이 연 다른 시트를 닫지 않게
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(!!restored);
  const [showRestored, setShowRestored] = useState(!!restored);

  // 초안 버리기 — 복원이 원치 않는 것일 때 빈 폼으로 시작할 유일한 길(없으면 필드를 일일이 지워야 했다)
  const discardDraft = () => {
    clearDraft(localStorage, key);
    setTitle(fallback.title);
    setDate(fallback.date);
    setRecurrence(fallback.recurrence);
    setEmoji(fallback.emoji);
    setCategory(fallback.category);
    setNote(fallback.note);
    setTime(fallback.time ?? "");
    setEndDate(fallback.endDate ?? "");
    setSkipDates(fallback.skipDates ?? []);
    setLunar(fallback.lunar ?? "");
    setReminderOffsets(fallback.reminderOffsets);
    // 버린 초안의 id 는 이미 저장됐을 수 있다 — 새로 쓰는 일정은 새 id
    if (!existing) setEventId(newEventId());
    setDraftSaved(false);
    setShowRestored(false);
  };

  // 종류 선택 시 반복 기본값도 자연스럽게 (기념일=매년, 일정=한 번). 이후 수동 토글 가능.
  const pickCategory = (c: "anniversary" | "plan") => {
    setCategory(c);
    setRecurrence(c === "anniversary" ? "yearly" : "none");
  };
  // 매주로 바꾸면 미리 알림은 6일 안의 것만(D-7 은 지난 회차 당일과 겹친다) — 기본 묶음이었으면 당일만(한 주에 세 번 울리지 않게)
  const pickRecurrence = (r: EventDraft["recurrence"]) => {
    setRecurrence(r);
    if (r === "weekly") {
      setReminderOffsets((cur) => {
        const near = cur.filter((o) => o < 7);
        return [...cur].sort((a, b) => a - b).join(",") === "0,1,3,7" || near.length === 0 ? [0] : near;
      });
    }
  };
  // 음력 칸 — 날짜를 직접 고치면 음력 월 · 일도 그 날로 따라간다
  const pickDate = (iso: string) => {
    setDate(iso);
    if (lunar && iso) setLunar(lunarMdOf(iso) ?? lunar);
  };

  const isPristineDraft =
    title === fallback.title &&
    date === fallback.date &&
    recurrence === fallback.recurrence &&
    emoji === fallback.emoji &&
    category === fallback.category &&
    note === fallback.note &&
    time === (fallback.time ?? "") &&
    endDate === (fallback.endDate ?? "") &&
    lunar === (fallback.lunar ?? "") &&
    [...skipDates].sort().join(",") === [...(fallback.skipDates ?? [])].sort().join(",") &&
    [...reminderOffsets].sort((a, b) => a - b).join(",") ===
      [...fallback.reminderOffsets].sort((a, b) => a - b).join(",");

  useEffect(() => {
    const current: EventDraft = {
      title,
      date,
      recurrence,
      emoji,
      category,
      note,
      reminderOffsets,
      time,
      endDate,
      skipDates,
      lunar,
      base: existing?.updatedAt,
      id: existing ? undefined : eventId,
    };
    if (isPristineDraft) {
      clearDraft(localStorage, key);
      setDraftSaved(false);
      return;
    }
    setDraftSaved(false);
    const timer = setTimeout(() => {
      const saved = saveDraft<EventDraft>(localStorage, key, current);
      setDraftSaved(saved);
    }, 350);
    return () => clearTimeout(timer);
  }, [key, title, date, recurrence, emoji, category, note, reminderOffsets, time, endDate, skipDates, lunar, isPristineDraft, existing?.updatedAt, existing, eventId]);

  // 끝나는 날은 시작일 다음 날부터, 최대 MAX_EVENT_SPAN_DAYS 일 — 그 밖이면 저장 버튼이 잠기고 이유가 뜬다
  const spanDays = endDate ? diffDays(parseDate(date), parseDate(endDate)) : 0;
  const endError = endDate && date
    ? spanDays < 0
      ? "끝나는 날이 시작일보다 앞이에요."
      : spanDays > MAX_EVENT_SPAN_DAYS
        ? `여러 날 일정은 ${MAX_EVENT_SPAN_DAYS}일까지예요.`
        : recurrence === "weekly" && spanDays > MAX_WEEKLY_SPAN_DAYS
          ? "매주 일정은 다음 회차 전까지(7일 안)만 이어질 수 있어요."
          : null
    : null;
  // 음력은 매년 반복일 때만 — 1900~2100년 밖의 날짜면 음력으로 못 바꾼다(저장은 막는다)
  const lunarOn = recurrence === "yearly" && !!lunar;
  const lunarError = lunarOn && !lunarMdOf(date) ? "이 날짜는 음력으로 바꿀 수 없어요." : null;
  // 건너뛰기는 저장된 반복 일정의, 실제로 있는 회차에만
  const canSkip = !!existing && !!onSkip && !!occurrence && eventRecurrence(existing) !== "none" && !(existing.skipDates ?? []).includes(occurrence);

  async function submit() {
    if (!title.trim() || !date || busy || endError || lunarError) return;
    setBusy(true);
    setError(null);
    // 시간 초과 뒤에 저장이 끝내 들어갔으면 — 초안을 지우고(남겨 두면 다시 열어 다른 일정을 써도 이 id 로 덮는다) 시트를 닫는다
    const landedLate = () => {
      const stored = existing ? null : loadDraft<EventDraft>(localStorage, key);
      if (existing || !stored || stored.id === eventId) clearDraft(localStorage, key);
      if (alive.current) onClose();
    };
    const payload: CoupleEvent = {
        id: eventId,
        title: title.trim(),
        date,
        recurrence,
        repeatYearly: recurrence === "yearly",
        emoji,
        category,
        note: note.trim() || undefined,
        reminderOffsets: [...reminderOffsets].sort((a, b) => a - b),
        time: normalizeEventTime(time),
        // 시작일과 같은 날이면 하루짜리 — 칸을 비운다
        endDate: endDate && endDate > date ? endDate : undefined,
        // 반복을 없애면 건너뛸 회차도 없다
        skipDates: recurrence === "none" ? undefined : skipDates.length ? [...skipDates].sort() : undefined,
        // 음력은 매년 반복일 때만
        lunar: lunarOn ? lunar : undefined,
        createdBy: existing?.createdBy,
        updatedAt: existing?.updatedAt,
      };
    const sentBefore = sentRef.current.filter((p) => p.id === payload.id);
    sentRef.current = [...sentBefore, payload];
    try {
      await withTimeout(onSave(payload, { isNew: !existing, sent: sentBefore }), EVENT_SAVE_TIMEOUT_MS, landedLate);
      // 닫았다 다시 연 시트가 다른 새 일정을 쓰는 중이면 그 초안은 남긴다(이 저장의 초안일 때만 지운다)
      landedLate();
    } catch (reason) {
      // 되살린 초안의 id 가 이미 다른 일정에 쓰였다 — 덮지 않았다. 새 id 로 바꿔 두면 다시 누를 때 새 일정으로 들어간다
      if (reason instanceof EventIdTakenError && !existing) {
        sentRef.current = [];
        if (alive.current) setEventId(newEventId());
      }
      const message = eventSaveError(reason, "일정을 저장하지 못했어요.");
      if (alive.current) {
        setError(message);
        setBusy(false);
      } else if (!(reason instanceof Error && reason.message === "upload-timeout")) {
        // 저장하는 동안 시트를 닫았다 — 초안은 그대로라 다시 열면 이어 쓴다
        onLateError?.(message);
      }
    }
  }

  return (
    <Sheet
      title={`${category === "anniversary" ? "기념일" : "일정"} ${existing ? "편집" : "추가"}`}
      // 저장하는 동안에도 닫을 수 있다 — 초안 · id 는 남아서 다시 열면 같은 일정으로 이어 저장된다
      onClose={onClose}
      footer={
        <>
          {/* 오류도 발판에 — 본문 맨 아래에 두면 스크롤 밖이라 눌러도 반응이 없는 것처럼 보인다 */}
          {error && (
            <p role="alert" className="reading mb-2 text-sm leading-relaxed text-rose-deep">
              {error}
            </p>
          )}
          <button
            disabled={!title.trim() || !date || busy || !!endError || !!lunarError}
            onClick={() => void submit()}
            aria-busy={busy}
            className="tap w-full rounded-2xl bg-brand py-3.5 font-bold text-white shadow-[var(--shadow-md)] disabled:opacity-40"
          >
            {busy ? "저장 중…" : existing ? "변경 저장" : "추가하기"}
          </button>
          {canSkip && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  // 건너뛰기도 저장(saveEvent)이라 같은 시간 제한 — 늦게 끝나면 그 뒤에 연 다른 시트를 닫지 않는다
                  if (await withTimeout(onSkip!(existing!, occurrence!), EVENT_SAVE_TIMEOUT_MS, (ok) => { if (ok) clearDraft(localStorage, key); })) {
                    clearDraft(localStorage, key);
                    if (alive.current) onClose();
                    return;
                  }
                } catch (reason) {
                  if (alive.current) setError(eventSaveError(reason, "건너뛰지 못했어요."));
                }
                if (alive.current) setBusy(false);
              }}
              className="tap mt-2 w-full rounded-2xl bg-glass py-2.5 text-sm font-bold text-ink ring-1 ring-line disabled:opacity-40"
            >
              이번만 건너뛰기 ({occurrence!.slice(5).replace("-", ".")})
            </button>
          )}
          {existing && onDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const gone = await onDelete(existing);
                // 지우지 못했으면(오류 안내는 위에 뜬다) 시트를 그대로 둔다 — 예전엔 실패해도 닫혀서 지워진 줄 알았다
                if (gone) clearDraft(localStorage, key);
                // 지우는 동안 시트를 닫았으면 그 뒤에 연 다른 시트를 닫지 않는다
                if (!alive.current) return;
                setBusy(false);
                if (gone) onClose();
              }}
              className="tap mt-2 w-full py-2 text-sm font-bold text-rose-deep disabled:opacity-40"
            >
              이 일정 삭제
            </button>
          )}
        </>
      }
    >
      {(notice || staleNote) && (
        <p role="status" className="rounded-lg bg-rose/10 px-3 py-2 text-xs leading-relaxed text-rose-deep ring-1 ring-rose/25">
          {notice ?? "상대가 이 일정을 바꿔서, 이전에 쓰던 초안 대신 지금 내용을 보여 드려요."}
        </p>
      )}
      {takenNote && (
        <p role="status" className="rounded-lg bg-glass2 px-3 py-2 text-xs leading-relaxed text-muted ring-1 ring-line">
          {takenNote}
        </p>
      )}
      {showRestored && (
        <p className="flex items-center justify-between gap-2 rounded-lg bg-glass2 px-3 py-2 text-xs leading-relaxed text-muted ring-1 ring-line">
          <span>이전에 작성하던 초안을 복원했어요.</span>
          <button onClick={discardDraft} className="tap shrink-0 font-bold text-rose-deep">
            초안 버리기
          </button>
        </p>
      )}
      <Field label="종류">
        <SegmentedControl
          value={category}
          onChange={pickCategory}
          ariaLabel="일정 종류"
          options={[
            { value: "anniversary", label: "기념일", icon: "sparkles" },
            { value: "plan", label: "일정", icon: "calendar" },
          ]}
        />
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
          <span
            className={`h-2 w-2 rounded-full ${
              category === "anniversary" ? "bg-anniv" : "bg-rose-deep"
            }`}
          />
          {category === "anniversary"
            ? "생일·주년처럼 해마다 돌아오는 날 · 캘린더에 노란색"
            : "한 번 있는 약속 · 캘린더에 쓴 사람 색으로"}
        </p>
      </Field>
      <Field label="이름">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          disabled={busy}
          placeholder={category === "anniversary" ? "예) 유진이 생일" : "예) 영화 데이트"}
          className="w-full rounded-xl border border-line bg-glass px-3 py-2.5 outline-none focus:border-rose"
        />
      </Field>
      <Field label="날짜">
        <input
          type="date"
          value={date}
          onChange={(e) => pickDate(e.target.value)}
          disabled={busy}
          className="w-full rounded-xl border border-line bg-glass px-3 py-2.5 outline-none focus:border-rose"
        />
      </Field>
      {/* 끝나는 날(선택) — 여행처럼 며칠 이어지는 일정. 달력엔 이어지는 날마다, 알림은 시작일 기준(2026-11-05) */}
      <Field label="끝나는 날 (선택)">
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={endDate}
            min={date || undefined}
            onChange={(e) => setEndDate(e.target.value)}
            disabled={busy}
            aria-label="끝나는 날"
            aria-invalid={!!endError}
            className="min-w-0 flex-1 rounded-xl border border-line bg-glass px-3 py-2.5 outline-none focus:border-rose"
          />
          {endDate ? (
            <button type="button" onClick={() => setEndDate("")} disabled={busy} className="tap shrink-0 rounded-full bg-glass px-3 py-2 text-xs font-bold text-muted ring-1 ring-line">
              하루만
            </button>
          ) : (
            <span className="shrink-0 text-xs text-muted">여행처럼 며칠이면</span>
          )}
        </div>
        {endError ? (
          <p role="alert" className="mt-1 text-xs text-rose-deep">{endError}</p>
        ) : spanDays > 0 ? (
          <p className="mt-1 text-xs text-muted">{spanDays + 1}일 동안 · 알림은 시작일 기준</p>
        ) : null}
      </Field>
      {/* 시간(선택) — 플래너인데 날짜만 있어 "저녁 7시 약속"을 적을 곳이 없었다(2026-10-30 UX 점검). 비우면 종일. */}
      <Field label="시간 (선택)">
        <div className="flex items-center gap-2">
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            disabled={busy}
            aria-label="시간"
            className="min-w-0 flex-1 rounded-xl border border-line bg-glass px-3 py-2.5 outline-none focus:border-rose"
          />
          {time ? (
            <button type="button" onClick={() => setTime("")} disabled={busy} className="tap shrink-0 rounded-full bg-glass px-3 py-2 text-xs font-bold text-muted ring-1 ring-line">
              종일로
            </button>
          ) : (
            <span className="shrink-0 text-xs text-muted">비우면 종일</span>
          )}
        </div>
      </Field>
      <Field label="아이콘">
        {/* 여덟 개가 한 줄 — 폭을 정해 두면 마지막 하나만 둘째 줄로 떨어졌다(2026-12-30). 좁은 폰은 네 개씩 두 줄 */}
        <div className="grid grid-cols-8 gap-1.5 max-[359px]:grid-cols-4">
          {EMOJI.map((e) => (
            <button
              key={e}
              type="button"
              aria-pressed={emoji === e}
              disabled={busy}
              onClick={() => setEmoji(e)}
              className={`grid h-11 min-w-0 place-items-center rounded-xl text-lg ring-1 ${
                emoji === e ? "bg-rose/15 ring-rose" : "bg-glass ring-line"
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </Field>
      <Field label="반복">
        <SegmentedControl
          value={recurrence}
          onChange={pickRecurrence}
          ariaLabel="일정 반복"
          options={[
            { value: "none", label: "안 함" },
            { value: "weekly", label: "매주" },
            { value: "monthly", label: "매월" },
            { value: "yearly", label: "매년" },
          ]}
        />
        {recurrence === "weekly" && date && (
          <p className="mt-1.5 text-xs text-muted">
            {recurrenceLabel({ id: "", title: "", date, repeatYearly: false, recurrence: "weekly" })}마다 — 날짜의 요일을 따라가요
          </p>
        )}
      </Field>
      {/* 음력 — 부모님 생신 · 제사처럼 음력으로 해마다 돌아오는 날(2026-12-01). 매년 반복일 때만 */}
      {recurrence === "yearly" && (
        <Field label="달력">
          <SegmentedControl
            value={lunar ? "lunar" : "solar"}
            onChange={(v) => setLunar(v === "lunar" ? lunarMdOf(date) ?? "" : "")}
            ariaLabel="양력 · 음력"
            options={[
              { value: "solar", label: "양력" },
              { value: "lunar", label: "음력" },
            ]}
          />
          {lunar && (
            <LunarDatePick
              date={date}
              lunar={lunar}
              todayIso={toISODate(today())}
              disabled={busy}
              onChange={(next) => {
                setDate(next.date);
                setLunar(next.lunar);
              }}
            />
          )}
          {lunarError && (
            <p role="alert" className="mt-1 text-xs text-rose-deep">
              {lunarError}
            </p>
          )}
        </Field>
      )}
      {recurrence !== "none" && skipDates.length > 0 && (
        <Field label="건너뛴 날">
          <div className="flex flex-wrap gap-2">
            {[...skipDates].sort().map((iso) => (
              <button
                key={iso}
                type="button"
                disabled={busy}
                onClick={() => setSkipDates((cur) => cur.filter((d) => d !== iso))}
                aria-label={`${iso} 건너뛰기 취소`}
                className="tap rounded-full bg-glass px-3 py-1.5 text-xs font-bold text-muted ring-1 ring-line"
              >
                {iso.replaceAll("-", ".")} · 되살리기
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">되살리면 &apos;변경 저장&apos; 뒤에 그 날도 다시 떠요.</p>
        </Field>
      )}
      <Field label="메모 (선택)">
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={2000}
          rows={3}
          disabled={busy}
          placeholder="장소, 준비할 것, 예약 정보 등을 적어두세요"
          className="w-full resize-y rounded-xl border border-line bg-glass px-3 py-2.5 leading-relaxed outline-none focus:border-rose"
        />
        <p className="mt-1 text-right text-xs text-muted">{note.length}/2000</p>
      </Field>
      <Field label="미리 알림">
        <div className="flex flex-wrap gap-2">
          {(recurrence === "weekly" ? [3, 1, 0] : [30, 14, 7, 3, 1, 0]).map((offset) => {
            const selected = reminderOffsets.includes(offset);
            return (
              <button
                key={offset}
                type="button"
                disabled={busy}
                aria-pressed={selected}
                onClick={() =>
                  setReminderOffsets((current) =>
                    selected ? current.filter((value) => value !== offset) : [...current, offset],
                  )
                }
                className={`tap rounded-full px-3 py-2 text-xs font-bold ring-1 ${
                  selected ? "bg-brand text-white ring-rose-deep" : "bg-glass text-muted ring-line"
                }`}
              >
                {offset === 0 ? "당일" : `D-${offset}`}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          알림 권한과 기기 푸시가 켜져 있을 때 선택한 날에 알려드려요.
        </p>
      </Field>

      <div className="flex min-h-5 items-center justify-between gap-2">
        <span className="text-xs text-muted">{draftSaved ? "이 기기에 초안 저장됨" : "초안 저장 중…"}</span>
        <span className="text-xs text-muted">이름 {title.length}/120</span>
      </div>
    </Sheet>
  );
}

/* ---------- 설정 ---------- */
type SettingsSection = "profile" | "screen" | "notifications" | "data" | "help";

const SETTINGS_SECTIONS: Array<{
  key: SettingsSection;
  label: string;
  icon: "heart" | "settings" | "bell" | "lock" | "question";
}> = [
  { key: "profile", label: "프로필", icon: "heart" },
  { key: "screen", label: "화면", icon: "settings" },
  { key: "notifications", label: "알림", icon: "bell" },
  { key: "data", label: "데이터", icon: "lock" },
  { key: "help", label: "도움말", icon: "question" },
];

function Settings({
  start,
  me,
  onClose,
  onSave,
  onReset,
}: {
  start: string;
  me: string;
  onClose: () => void;
  onSave: (iso: string | null, me: string) => Promise<void>;
  onReset: () => void;
}) {
  const [date, setDate] = useState(start);
  const [openedStart] = useState(start); // 시트를 연 때의 사귄 날 — 이것과 같으면 날짜는 보내지 않는다
  const [a, setA] = useState(me);
  const [section, setSection] = useState<SettingsSection>("profile");
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<SaveFeedback>({ phase: "idle" });
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const globalPet = useGlobalPet(); // 메인 캐릭터 — 설정에서도 함께

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  async function submit() {
    if (saving) return;
    setSaving(true);
    setSaveFeedback({ phase: "saving", message: "공유 설정 저장 중…" });
    try {
      // 날짜를 바꿨을 때만 보낸다 — 안 바꿨는데 보내면 시트를 연 사이 상대가 바꾼 날짜를 덮는다.
      // 지금 값(start)과 같으면(앞 시도에서 날짜는 이미 저장됨) 다시 보내지 않는다.
      const dateChanged = date !== openedStart && date !== start;
      await onSave(dateChanged ? date : null, a.trim());
      setSaveFeedback({ phase: "saved", message: "설정 저장 완료" });
      setSaving(false);
      closeTimer.current = setTimeout(() => setSaveFeedback({ phase: "idle" }), 2600);
    } catch (error) {
      setSaveFeedback({
        phase: "error",
        message: error instanceof Error ? error.message : "설정을 저장하지 못했어요",
      });
      setSaving(false);
    }
  }

  return (
    <Sheet title="설정" onClose={saving ? () => {} : onClose}>
      <div className="reading space-y-4">
        {/* 다섯 칸을 한 줄에 전부 — 예전엔 가로 스크롤 알약이라 375px 에서 '도움말'이 오른쪽 밖에 잘려
            있었다(있는 줄도 모른다). 아이콘 위 · 글자 아래로 세우면 320px 에서도 다 들어간다. [2026-09-24] */}
        <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="설정 영역">
          {SETTINGS_SECTIONS.map((item) => {
            const selected = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSection(item.key)}
                className={`tap flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-bold ring-1 ${
                  selected
                    ? "bg-brand text-white ring-rose-deep"
                    : "bg-glass text-muted ring-line"
                }`}
              >
                <Icon name={item.icon} size={18} />
                <span className="max-w-full truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {section === "profile" && (
          <div className="space-y-3" role="tabpanel">
            {globalPet && (
              <div className="flex items-center gap-2 rounded-2xl bg-glass px-3 py-2 ring-1 ring-line">
                <span className="animate-floaty grid h-9 w-9 shrink-0 place-items-center">
                  <PetIcon form={globalPet.form} size={36} face active={false} title={globalPet.name} />
                </span>
                <p className="text-sm font-bold text-muted">
                  {globalPet.name}{globalPet.mood} · 오늘도 둘을 응원해요!
                </p>
              </div>
            )}
            <Field label="사귀기 시작한 날">
              <input
                type="date"
                value={date}
                disabled={saving}
                max={toISODate(today())}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-line bg-glass px-3 py-2.5 outline-none focus:border-rose"
              />
            </Field>
            <Field label="내 애칭">
              <input
                value={a}
                disabled={saving}
                maxLength={40}
                onChange={(e) => setA(e.target.value)}
                placeholder="나"
                className="w-full rounded-xl border border-line bg-glass px-3 py-2.5 outline-none focus:border-rose"
              />
            </Field>
            <p className="text-xs leading-relaxed text-muted">
              상대 애칭은 커플 연결 시 상대가 저장한 이름으로 표시돼요.
            </p>
            {saveFeedback.phase !== "idle" && (
              <div className="flex justify-center" aria-live="polite">
                <SaveStatus feedback={saveFeedback} />
              </div>
            )}
            <button
              onClick={() => void submit()}
              disabled={saving || !date || !a.trim()}
              className="tap w-full rounded-2xl bg-brand py-3.5 font-bold text-white shadow-[var(--shadow-md)] disabled:cursor-wait disabled:opacity-55"
            >
              {saveFeedback.phase === "saved" ? "저장 완료" : saving ? "저장 중…" : "프로필 저장"}
            </button>
          </div>
        )}

        {section === "screen" && (
          <div className="space-y-3" role="tabpanel">
            <ThemePicker />
            <div className="rounded-2xl bg-glass p-4 ring-1 ring-line">
              <div className="flex items-start gap-3">
                <Icon name="search" size={20} className="mt-0.5 shrink-0 text-rose-deep" />
                <div>
                  <p className="font-bold text-ink">읽기 편한 화면</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {/* 아이폰은 확대를 늘 막는다(ZoomLock, 2026-11-26) — 예전 문구는 "제한하지 않아요"라 사실과 달랐다 */}
                    {isIOSWebKit()
                      ? "앱 전체가 아이폰의 기본 글꼴을 써요. 화면이 어긋나지 않게 두 손가락 확대는 막아 두었어요. 크게 보려면 아이폰 설정 › 손쉬운 사용 › 확대/축소를 켜 주세요."
                      : "앱 전체가 휴대폰의 기본 글꼴을 써요. 두 손가락으로 확대할 수 있어요. 글을 쓰는 동안과 게임 창에서는 잠시 막아요."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {section === "notifications" && (
          <div className="space-y-3" role="tabpanel">
            <PushSettings />
            <NotifySettings />
          </div>
        )}

        {section === "data" && (
          <div className="space-y-3" role="tabpanel">
            <AccountSection />
            <div className="rounded-2xl bg-glass p-4 ring-1 ring-line">
              <p className="font-bold text-ink">이 기기 데이터</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                캐시·작성 중인 초안·화면 설정만 지웁니다. 계정과 서버의 공유 기록은 그대로 유지돼요.
              </p>
              <button
                type="button"
                onClick={async () => {
                  if (
                    await confirmDialog({
                      message: "이 기기의 캐시·초안·화면 설정을 지울까요? 계정과 서버의 공유 기록은 삭제되지 않아요.",
                      confirmText: "기기 데이터 지우기",
                      danger: true,
                    })
                  ) {
                    onReset();
                  }
                }}
                disabled={saving}
                className="mt-3 w-full rounded-xl border border-line bg-card py-2.5 text-sm font-bold text-muted disabled:opacity-40"
              >
                이 기기 데이터 초기화
              </button>
            </div>
          </div>
        )}

        {section === "help" && (
          <div className="space-y-3" role="tabpanel">
            <div className="rounded-2xl bg-glass p-4 ring-1 ring-line">
              <p className="font-bold text-ink">데이터를 투명하게 관리해요</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                어떤 정보를 저장하는지, 내보내기와 탈퇴 시 무엇이 지워지는지 한곳에서 확인할 수 있어요.
              </p>
              <a
                href={`${BASE}/privacy/`}
                className="tap mt-3 flex min-h-11 items-center justify-between rounded-xl bg-card px-3 py-2.5 font-bold text-rose-deep ring-1 ring-line"
              >
                개인정보·데이터 관리 안내
                <Icon name="chevronRight" size={18} />
              </a>
            </div>
            <Diagnostics />
          </div>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- 공용 UI ---------- */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block flex-1">
      <span className="mb-1.5 block text-xs font-semibold text-muted">
        {label}
      </span>
      {children}
    </label>
  );
}

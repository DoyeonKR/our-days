// 커플 연동 + 쿡찌르기 데이터 계층 (Supabase).
// 인증: 이메일+비번 로그인 필수(AuthGate). ensureAnonAuth 는 세션의 uid 를 돌려줄 뿐 익명 로그인을 하지 않는다 —
// 세션이 없으면 던지고 로그인 화면으로 보낸다(2026-11-05, lib/session).
import type { FishStanding } from "./fishing";
import type { ContestRow as FishContestRow } from "./fishcontest";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  type UrlEntry,
  isFreshUrlEntry,
  parseStoredUrlEntries,
  persistableUrlEntries,
  ttlForPath,
} from "@/lib/urlcache";
import { humanError } from "@/lib/humanError";
import { fetchAllPages } from "@/lib/pagedfetch";
import { NETWORK_RETRY_MESSAGE, SESSION_LOST_MESSAGE, announceSessionLost } from "@/lib/session";
import type { LogVideoExt } from "@/lib/logvideo";
import type { IslandState } from "@/lib/island";
import { SOLO_EVENT, clearSoloIsland, getSoloIsland, saveSoloIsland } from "@/lib/soloisland";
import { newSaveMark, noteServerClock, withSaveMark } from "@/lib/islandsync";
import { kstDate } from "@/lib/kst";
import { markCoupleLookup } from "@/lib/couplelookup";
import { dupKeyDecision } from "@/lib/eventdraft";
import { eventContentMatches, eventRecurrence, normalizeEventTime, type CoupleEvent } from "@/lib/dday";
import { parseLunarMd } from "@/lib/lunar";
import { PHOTO_ERRORS, preparePhoto } from "@/lib/image";
import { keysetFilter, type StorageUsage } from "@/lib/photoalbum";
import { kstMonthRange, monthlyRecap, pastSameDays, recapFromStats, type MemorySnapshot, type MonthlyRecap } from "@/lib/memories";
import { normalizeSharedAppearance, parseAppearanceRecord, type SharedAppearance } from "@/lib/coupleAppearance";
import { withTimeout } from "@/lib/logreview";
import type { Habit, HabitCheckin } from "@/lib/habits";
import type { DatePoll } from "@/lib/datepoll";
import { DIARY_PHOTO_TIMEOUT_MS, DIARY_SAVE_TIMEOUT_MS, alignedPhotoUrls, diaryPhotoStem, isDefiniteRejection, isDuplicateKey, retryPhotoPlan, sameDiaryContent, samePaths } from "@/lib/diarysave";

export type Couple = {
  id: string;
  invite_code: string;
  start_date: string | null;
  created_by: string;
  created_at: string;
  invite_expires_at?: string | null;
  /** 아무도 안 남아 닫힌 공간(2026-11-05) — join_couple 이 거절한다. */
  closed_at?: string | null;
};

export type Member = {
  couple_id: string;
  user_id: string;
  nickname: string | null;
  joined_at: string;
  timezone?: string;
  city_key?: string;
  updated_at?: string;
};

export type Poke = {
  id: string;
  couple_id: string;
  from_user: string;
  kind: string;
  message: string | null;
  created_at: string;
};

export type CoupleState = { couple: Couple; members: Member[] };

/** 쿡 찌르기 프리셋. custom 은 사용자가 문구를 직접 입력. */
export const POKE_KINDS: {
  kind: string;
  emoji: string;
  label: string;
  message: string;
  /** 같은 버튼을 눌러도 매번 다른 말이 나가게 하는 예비 문구 (message 포함해서 굴린다). */
  variants: string[];
}[] = [
  // ⚠ `kind` 는 **DB(pokes.kind)에 저장된 값**이다. 지난 쿡의 이모지를 `pokeEmoji(kind)` 로
  //   되찾으므로 kind 를 바꾸면 옛 기록이 전부 💌 로 떨어진다 → 라벨·메시지만 바꾼다.
  // ⚠ 메시지에 **이름을 박지 마라.** 프리셋은 둘 다 보내는 것이라, 한쪽 이름이 들어가면
  //   상대가 보낼 때 자기가 자기 이름으로 말하는 꼴이 된다.
  // ⚠ `message` 는 **폴백 겸 대표 문구**다. 실제로 나가는 건 `pokeMessage(kind)` 가
  //   `[message, ...variants]` 에서 고른 하나 — 같은 버튼을 눌러도 매번 다른 말이 간다.
  //   ("멘트가 지겹다"는 게 원인이었다. 문구를 갈아도 하나면 며칠 뒤 또 지겨워진다.)
  {
    kind: "poke",
    emoji: "👉",
    label: "쿡 찌르기",
    message: "똑똑, 네 생각이 나서 살짝 들렀어 👉",
    variants: [
      "지금 뭐 해? 3초 안에 답장 안 하면 쳐들어간다",
      "심심함이 임계치를 넘었다. 책임져라",
      "찔렀다. 아프면 연락해라",
      "이건 그냥 쿡이 아니라 공식 소환장이다",
      "잠깐만 내 쪽 봐줘. 귀여운 관심이 도착했어",
      "오늘의 작은 알림: 나는 지금 네 편이야",
      "바쁜 하루 틈에 나 하나 끼워 넣어도 돼?",
      "답장은 천천히. 그냥 네가 생각났어",
      "네 하루에 조그만 하트 하나 놓고 갈게",
    ],
  },
  {
    kind: "miss",
    emoji: "🥺",
    label: "보고 싶어",
    message: "보고 싶어서 마음이 자꾸 네 쪽으로 가 🥺",
    variants: [
      "보고싶음 게이지 100% 충전 완료. 방전시켜줘",
      "오늘 하루 지분의 절반이 네 생각이었다",
      "물리적 거리 삭제 요청서를 제출한다",
      "보고싶다는 말로는 부족해서 새 단어를 만드는 중이다",
      "우리 다음에 만나면 조금 오래 안고 있자",
      "함께 있던 평범한 시간이 오늘따라 더 좋아",
      "네 목소리 들으면 오늘이 조금 더 좋아질 것 같아",
      "오늘의 소원은 너랑 나란히 앉아 있기",
      "내 옆자리, 오늘도 네 자리로 비워뒀어",
    ],
  },
  {
    kind: "meal",
    emoji: "🍚",
    label: "밥 챙겨",
    message: "밥은 먹었어? 오늘도 맛있는 걸로 챙겨 먹자 🍚",
    variants: [
      "굶으면 내가 화낸다. 지금 당장 뭐라도 먹어라",
      "오늘 뭐 먹었는지 보고해라. 사진 첨부 필수",
      "밥은 먹고 다니냐. 안 먹었으면 데리러 간다",
      "식사 여부 확인 요청. 무응답 시 그냥 배달 시킨다",
      "물이랑 밥 챙기기. 소중한 사람 관리 시간입니다",
      "다음에 만나면 오늘 먹고 싶었던 거 같이 먹자",
      "맛있는 거 보니까 제일 먼저 네 생각이 났어",
      "오늘 메뉴 자랑해줘. 나는 네 밥 사진도 좋아",
      "바빠도 한 끼는 느긋하게, 네가 잘 먹었으면 좋겠어",
    ],
  },
  {
    kind: "love",
    emoji: "❤️",
    label: "사랑해",
    message: "별일 없는 오늘도, 많이 사랑해 ❤️",
    variants: [
      "오늘도 사랑함. 자동 갱신 완료 ❤️",
      "좋아하는 마음이 자꾸 초과근무를 한다",
      "세상에서 제일 귀엽다는 사실을 다시 통보한다 ❤️",
      "내 하루의 기본값이 너다",
      "좋은 날에도 별로인 날에도, 내 마음은 네 쪽이야",
      "너랑 함께인 일상이 내가 제일 좋아하는 장면이야",
      "오늘도 너를 좋아할 이유가 하나 더 늘었어",
      "거창한 말 대신, 오래오래 네 편일게",
      "아무 이유 없이 보내는 사랑해. 사실 이유는 너야",
    ],
  },
  {
    kind: "kiss",
    emoji: "💋",
    label: "뽀뽀 쪽",
    message: "오늘 몫 뽀뽀, 마음으로 먼저 보낼게 💋",
    variants: [
      "뽀뽀 미납분이 쌓였다. 이자까지 계산해라 💋",
      "볼 한 짝이 비어 있다. 채워라",
      "뽀뽀 한 번이면 오늘 하루가 흑자다",
      "충전 방식은 접촉식이다 💋",
      "볼에 살짝 쪽. 오늘도 귀여운 사람한테 배달 완료",
      "우리 만나는 날 쓸 뽀뽀 적립 중이야",
      "기분 좋아지는 주문 하나. 쪽!",
      "멀리 있어도 마음은 네 볼에 도착했어",
      "입꼬리 올려줘. 거기 뽀뽀 놓고 갈게",
    ],
  },
  {
    kind: "night",
    emoji: "😏",
    label: "밤의 약속",
    message: "오늘 밤, 잠깐 우리 둘만의 시간 어때? 😏",
    variants: [
      "오늘 밤 일정 비워둬라. 이미 예약 잡았다 😏",
      "각오해라. 지금까지는 예고편이었다",
      "밤에 보자. 체력 아껴둬 😏",
      "오늘은 일찍 자면 안 되는 날이다",
      "오늘 끝에는 네 목소리로 하루를 접고 싶어",
      "밤이 되면 네가 더 보고 싶어지는 건 비밀이야",
      "불 끄기 전에 우리 오늘 얘기 조금만 나누자",
      "오늘의 마지막 웃음은 너랑 나누고 싶어",
      "저녁 약속 하나 잡자. 메뉴는 수다와 네 웃음",
    ],
  },
  {
    kind: "yaru",
    emoji: "🫡",
    label: "장난 한 스푼",
    message: "야르딱끼마쓰 ~ 🫡",
    variants: [
      "야르 준비 완료. 대기중이다 🫡",
      "오늘의 야르 보고를 올립니다 🫡",
      "야르야르 ~ 응답 바람",
      "야르 부대 출동 준비 끝 🫡",
      "귀여움 검문입니다. 오늘도 무사히 통과하셨습니다",
      "내 머릿속 입주민에게 월세 대신 웃음을 청구합니다",
      "긴급 속보: 누군가 지금 당신을 꽤 많이 좋아합니다",
      "오늘도 내 웃음 버튼은 정상 작동 중. 이름은 너",
      "이 메시지는 귀여운 사람에게만 배송됩니다",
    ],
  },
  {
    kind: "cheer", emoji: "✨", label: "힘내요",
    message: "오늘도 애쓰고 있지? 내가 제일 크게 응원할게 ✨",
    variants: [
      "천천히 가도 괜찮아. 나는 네 속도가 좋아",
      "오늘 해낸 작은 일도 나한테는 자랑할 일이야",
      "잘하고 있어. 잠깐 숨 돌리는 것도 잊지 마",
      "힘든 날엔 씩씩하지 않아도 돼. 기대도 괜찮아",
      "네가 노력하는 거, 내가 알아주고 싶었어",
      "결과랑 상관없이 오늘의 너를 응원해",
      "오늘은 내가 네 응원단 1열 맡을게",
      "조금 지쳤다면 이 메시지를 작은 쉼표로 써줘",
      "너 혼자 다 잘하려고 하지 않아도 돼. 나도 있잖아",
    ],
  },
  {
    kind: "thanks", emoji: "🌸", label: "고마워",
    message: "내 일상에 다정하게 있어줘서 고마워 🌸",
    variants: [
      "당연한 것처럼 지나친 네 다정함, 오늘은 꼭 고맙다고 할게",
      "사소한 얘기까지 들어줘서 고마워",
      "너 덕분에 오늘도 웃은 순간이 있었어",
      "함께해주는 마음을 당연하게 여기지 않을게",
      "내 편이 되어줘서 고마워. 나도 네 편이야",
      "평범한 하루를 특별하게 해주는 사람, 고마워",
      "네 작은 배려가 나한테는 꽤 큰 행복이야",
      "오늘의 감사 목록 첫 번째는 너야",
      "곁에 있다는 말이 이렇게 든든한 건 네 덕분이야",
    ],
  },
  {
    kind: "morning", emoji: "☀️", label: "좋은 아침",
    message: "좋은 아침! 오늘도 네 하루가 다정했으면 좋겠어 ☀️",
    variants: [
      "눈 뜨자마자 생각난 사람에게 보내는 아침 인사",
      "잘 잤어? 오늘의 첫 응원은 내가 할게",
      "새 하루 시작! 어깨 펴고 물 한 모금 마시자",
      "오늘도 밥 잘 먹고, 중간중간 웃는 하루 보내",
      "아침 햇살 한 줌이랑 내 마음 같이 보낼게",
      "조금 졸려도 괜찮아. 오늘은 천천히 시동 걸자",
      "출발 전에 하트 하나 챙겨가. 오늘도 안전하게",
      "오늘 좋은 일 생기면 가장 먼저 자랑해줘",
      "새로운 하루에도 우리가 함께라서 좋아",
    ],
  },
  {
    kind: "sleep", emoji: "🌙", label: "잘 자",
    message: "오늘도 수고 많았어. 마음 편히 푹 자 🌙",
    variants: [
      "오늘의 걱정은 여기 두고, 포근한 꿈만 가져가",
      "내일 얘기 또 잔뜩 하자. 오늘은 잘 자",
      "네 하루 마지막에 따뜻한 인사 하나 놓고 갈게",
      "이불 잘 덮고 자. 꿈에서도 편안했으면 좋겠어",
      "오늘 잘한 일 하나 떠올리면서 스스로 토닥여줘",
      "멀리서 보내는 잘 자 포옹, 도착했어",
      "하루를 무사히 지나온 너에게 조용히 박수 보낼게",
      "잘 자라는 말 안에 보고 싶다는 마음도 넣었어",
      "오늘도 내 하루에 있어줘서 고마워. 좋은 꿈 꿔",
    ],
  },
];

/**
 * 프리셋 하나가 실제로 보낼 문구. `[message, ...variants]` 에서 매번 새로 고른다.
 * ⚠ 결정적 RNG 를 쓰지 않는다 — 이 값은 보내는 쪽이 정해서 DB 에 **그대로 저장**되는
 *   일회성 텍스트라, 양 클라가 같은 값을 계산할 필요가 없다(섬 상태와 다르다).
 */
export function pokeMessage(kind: string): string {
  const p = POKE_KINDS.find((k) => k.kind === kind);
  if (!p) return "";
  const pool = [p.message, ...p.variants];
  return pool[Math.floor(Math.random() * pool.length)] ?? p.message;
}

export function pokeEmoji(kind: string): string {
  return POKE_KINDS.find((p) => p.kind === kind)?.emoji ?? "💌";
}

export { isSupabaseConfigured };

/** 현재 세션의 user id (미설정이면 null). 이름은 옛 그대로지만 **익명 로그인을 하지 않는다**(2026-11-05).
 *  로그인 게이트(AuthGate)가 있는 앱에서 쓰던 중 세션이 풀리면, 예전엔 여기서 익명 계정을 새로 만들어
 *  빈 공간으로 이어 갔다 — 사용자는 '기록이 다 사라졌다'고 느꼈다. 이제 던지고 로그인 화면으로 보낸다. */
export async function ensureAnonAuth(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data: sessionData, error } = await sb.auth.getSession();
  if (sessionData.session?.user) return sessionData.session.user.id;
  // [2026-11-09] 오류와 함께 세션이 없으면 대개 토큰 갱신이 네트워크로 실패한 것이다(저장된 세션은 남아 있다).
  // 그건 '로그인이 풀렸다'가 아니라 연결 문제라 로그인 화면으로 보내지 않는다. 정말 풀린 경우는 auth-js 가
  // 세션을 지우며 SIGNED_OUT 을 쏘고, onSessionLost 가 그 길로 받는다.
  if (error) throw new Error(NETWORK_RETRY_MESSAGE);
  announceSessionLost(); // page.tsx 가 받아 로그인 화면으로(lib/session)
  throw new Error(SESSION_LOST_MESSAGE);
}

/** 현재 로그인 user id (없으면 null). */
export async function currentUserId(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}

/** 진행 중인 getMyCouple 요청. **캐시가 아니라 합류 지점**이다 (아래 설명). */
let couplePending: Promise<CoupleState | null> | null = null;

/** 내가 속한 커플 + 구성원. 없으면 null.
 *  RLS(couples_select=is_couple_member)가 '내 커플'만 반환하므로 멤버 임베드로
 *  단 1쿼리 — 기존 3연쇄 쿼리 대비 부팅 왕복 -2 (체감 속도 개선).
 *
 *  ⚠ 부팅에 **같은 질의가 여러 번** 나간다. 호출부가 넷이고(page.tsx 의 시작일 확인과
 *    커플 구독, CoupleSync 의 둘) 서로를 모른 채 각자 useEffect 에서 쏜다 —
 *    배포본 실측에서 `couples?select=*,couple_members(*)&limit=1` 이 한 번에 여러 번 찍혔다.
 *    무료 티어에서 이건 공짜가 아니고, 모바일에선 왕복마다 300~400ms 다.
 *
 *  그래서 **진행 중인 요청이 있으면 그 약속에 합류**시킨다.
 *  ⚠ 결과를 들고 있지 않는다(시간 기반 캐시가 아니다). 요청이 끝나는 순간 비우므로,
 *    상대의 변경으로 실시간 구독이 다시 부르면 **항상 새 요청**이 나간다.
 *    캐시로 만들면 그 순간부터 '상대가 바꿨는데 내 화면만 옛날'이 생긴다. */
export async function getMyCouple(): Promise<CoupleState | null> {
  if (couplePending) return couplePending;
  couplePending = fetchMyCouple();
  try {
    const state = await couplePending;
    markCoupleLookup("ok"); // 답을 받았다(커플이든 없음이든)
    return state;
  } catch (e) {
    // 조회 실패 — '커플 없음'이 아니다(lib/couplelookup). 빈 화면은 '연결 확인 중'을 그린다
    markCoupleLookup("failed");
    throw e;
  } finally {
    couplePending = null;
  }
}

async function fetchMyCouple(): Promise<CoupleState | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const uid = await ensureAnonAuth();
  if (!uid) return null;

  const { data, error } = await sb
    .from("couples")
    .select("*, couple_members(*)")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(humanError(error.message));
  if (!data) return null;
  const { couple_members, ...couple } = data as Couple & {
    couple_members: Member[];
  };
  return { couple, members: couple_members ?? [] };
}

/** 커플 생성 → 초대코드 발급 (생성자 자동 합류). */
export async function createCouple(
  nickname: string,
  startDate: string | null,
): Promise<Couple> {
  const sb = getSupabase();
  if (!sb) throw new Error("커플 연동이 설정되지 않았어요.");
  await ensureAnonAuth();
  const { data, error } = await sb.rpc("create_couple", {
    p_nickname: nickname,
    p_start: startDate,
  });
  if (error) throw new Error(humanError(error.message));
  return data as Couple;
}

/* ---------- 혼자 시작하기 (1인 기록 공간) ---------- */

/** 내 공간이 생기거나 바뀌었다는 창 이벤트. '혼자 시작하기'는 기록 화면 어디서든(일기 · 사진 · 로그 · 추억 · 버킷)
 *  눌리는데, 커플 상태를 들고 있는 곳은 page.tsx 와 CoupleSync 둘이라 서로를 모른다 → 이 이벤트로 둘 다 다시 읽게 한다. */
export const COUPLE_CHANGED_EVENT = "ourdays:couple-changed";

export function notifyCoupleChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(COUPLE_CHANGED_EVENT));
}

export function onCoupleChanged(fn: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(COUPLE_CHANGED_EVENT, fn);
  return () => window.removeEventListener(COUPLE_CHANGED_EVENT, fn);
}

/** 혼자 시작하기 — 초대코드 만들기와 **같은 RPC**(create_couple)로 나 혼자인 공간을 만든다(lib/solospace 설명).
 *  새 정책 · 새 표가 없어서 옛 앱 · 상대 앱과도 그대로 맞고, 상대가 나중에 이 공간의 코드로 들어오면 기록이 둘의 것이 된다.
 *  ⚠ 이미 공간이 있으면(다른 기기에서 먼저 만들었거나 화면이 아직 못 읽었을 때) 새로 만들지 않고 그 공간을 다시 읽게 한다 —
 *    create_couple 이 막아 주지만, 오류 문구를 띄우는 대신 화면을 맞추는 게 사용자가 원한 결과다. */
export async function startSoloSpace(nickname: string, startDate: string | null): Promise<Couple> {
  try {
    const c = await createCouple(nickname, startDate);
    notifyCoupleChanged();
    return c;
  } catch (e) {
    const existing = await getMyCouple().catch(() => null);
    if (existing) {
      notifyCoupleChanged();
      return existing.couple;
    }
    throw e;
  }
}

/** 초대코드로 합류. */
export async function joinCouple(code: string, nickname: string): Promise<Couple> {
  const sb = getSupabase();
  if (!sb) throw new Error("커플 연동이 설정되지 않았어요.");
  await ensureAnonAuth();
  const { data, error } = await sb.rpc("join_couple", {
    p_code: code.trim().toUpperCase(),
    p_nickname: nickname,
  });
  if (error) throw new Error(humanError(error.message));
  // 실패는 HTTP 400 + 오류 모양 JSON 으로 온다(시도 횟수를 남기려고 예외 대신 정상 반환 — migration 20261106040000).
  // supabase-js 가 error 로 넘기지만, 혹시 성공으로 오면 id 없는 행을 커플로 믿지 않는다.
  const row = data as (Couple & { message?: string }) | null;
  if (!row?.id) throw new Error(humanError(row?.message ?? null));
  return row;
}

/** 떠난 사람의 기록이 남은 공간에 새 코드를 낼 때 — 서버가 확인을 요구한다(PT412). */
export class InviteNeedsConfirmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InviteNeedsConfirmError";
  }
}
export const DEPARTED_CONTENT_WARNING = "이전 상대가 남긴 기록이 새로 들어오는 사람에게 보여요";

/** 기존 초대코드를 즉시 폐기하고 7일짜리 새 코드를 발급한다.
 *  confirmed 없이 불렀는데 공간에 떠난 사람의 기록이 있으면 InviteNeedsConfirmError — 화면이 경고를 보이고 다시 부른다. */
export async function rotateInviteCode(coupleId: string, confirmed = false): Promise<Couple> {
  const sb = getSupabase();
  if (!sb) throw new Error("커플 연동이 설정되지 않았어요.");
  const { data, error } = await sb.rpc(
    "rotate_invite_code",
    confirmed ? { p_couple: coupleId, p_confirm: true } : { p_couple: coupleId },
  );
  if (error?.code === "PT412") throw new InviteNeedsConfirmError(error.message);
  if (error) throw new Error(humanError(error.message));
  return data as Couple;
}

/** 내 멤버 프로필만 수정하고 서버 값을 다시 받아 확인한다. */
export async function updateMyMemberProfile(
  coupleId: string,
  patch: { nickname?: string; timezone?: string },
): Promise<Member> {
  const sb = getSupabase();
  if (!sb) throw new Error("커플 연동이 설정되지 않았어요.");
  const uid = await currentUserId();
  if (!uid) throw new Error("로그인이 필요해요.");
  const values: Record<string, string | null> = {};
  if (patch.nickname !== undefined) values.nickname = patch.nickname.trim() || null;
  if (patch.timezone !== undefined) values.timezone = patch.timezone;
  const { data, error } = await sb
    .from("couple_members")
    .update(values)
    .eq("couple_id", coupleId)
    .eq("user_id", uid)
    .select("*")
    .single();
  if (error) throw new Error(humanError(error.message));
  return data as Member;
}

/** 공유 '사귄 날' 변경. */
export async function updateCoupleStartDate(
  coupleId: string,
  startDate: string,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb
    .from("couples")
    .update({ start_date: startDate })
    .eq("id", coupleId);
  if (error) throw new Error(humanError(error.message));
}

/** 공유 '사귄 날' 읽기 — 상대가 바꾼 시작일을 열린 앱이 따라가게(커플 행 구독의 재조회). */
export async function getCoupleStartDate(coupleId: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.from("couples").select("start_date").eq("id", coupleId).single();
  if (error) throw new Error(humanError(error.message));
  return (data as { start_date: string | null } | null)?.start_date ?? null;
}

const isMissingRpc = (e: { code?: string } | null) => e?.code === "PGRST202" || e?.code === "42883";

/** 커플에서 나가기. 서버(leave_couple)가 멤버십을 지우고 초대코드를 바로 막으며, 아무도 안 남으면 공간을 닫는다.
 *  wipeMine 이면 이 공간에 내가 남긴 기록도 지운다. 파일은 **멤버일 때만** 지울 수 있어서(storage 정책)
 *  경로를 먼저 받아 지우고 나서 나간다 — 지우다 실패한 파일은 고아로 남아 media-gc 가 거둔다.
 *  예전엔 멤버 행만 지워서 코드가 살아 있었고, 다음에 들어온 사람이 나간 사람의 기록을 전부 봤다. */
export async function leaveCouple(coupleId: string, wipeMine = false): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await currentUserId();
  if (!uid) return;
  if (wipeMine) {
    const { data: paths, error: pathErr } = await sb.rpc("my_couple_media_paths", { p_couple: coupleId });
    if (pathErr) throw new Error(humanError(pathErr.message));
    const list = ((paths ?? []) as string[]).filter(Boolean);
    for (let i = 0; i < list.length; i += 100) {
      await sb.storage.from(PHOTO_BUCKET).remove(list.slice(i, i + 100)).catch(() => null);
    }
    evictSignedUrls(list);
  }
  const { error } = await sb.rpc("leave_couple", { p_couple: coupleId, p_wipe_mine: wipeMine });
  if (error && isMissingRpc(error) && !wipeMine) {
    // 서버가 아직 옛 판이면 예전 방식 — 그래도 couple_members 삭제 트리거가 코드를 막는다
    const { error: delErr } = await sb.from("couple_members").delete().eq("couple_id", coupleId).eq("user_id", uid);
    if (delErr) throw new Error(humanError(delErr.message));
  } else if (error) {
    throw new Error(humanError(error.message));
  }
  // 로그아웃과 같은 이유 — 이 기기에 남은 서명 URL · 썸네일로 떠난 공간의 사진이 계속 열리지 않게.
  clearSignedUrlCache();
}

/** 이 기기의 시간대를 내 멤버 프로필에 맞춘다(다를 때만 쓴다). 조용시간 · 아침 알림이 받는 사람의 시간대로 돈다.
 *  설정 화면에 시간대를 고르는 칸이 없어서 기기 값이 곧 정답이다. 실패는 조용히(다음 부팅에 다시). */
export async function syncMyTimezone(coupleId: string, members: readonly Member[], uid: string | null): Promise<void> {
  if (!uid) return;
  const tz = deviceTimezone();
  if (!tz) return;
  const mine = members.find((m) => m.user_id === uid);
  if (!mine || mine.timezone === tz) return;
  await updateMyMemberProfile(coupleId, { timezone: tz }).catch(() => null);
}

/** 기기 시간대(IANA) — 없거나 이상하면 null. 서버 제약(3~64자)과 같은 범위만 받는다. */
export function deviceTimezone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof tz === "string" && tz.length >= 3 && tz.length <= 64 && /^[A-Za-z0-9_+\-\/]+$/.test(tz) ? tz : null;
  } catch {
    return null;
  }
}

/** 쿡찌르기 보내기. */
/** 쿡찌르기 전송 — **저장된 행을 돌려준다**.
 *
 * ⚠ 예전엔 void 였다. 그러면 화면의 낙관적 말풍선(tmp-…)을 지울 방법이 **실시간 echo 뿐**이라,
 * 실시간이 지연되거나 유실되면 메시지는 저장됐는데도 "전송 중" 이 영원히 남는다
 * (사용자 리포트: "메인 채팅이 전송중이라고 계속 뜸"). 삽입 결과를 그대로 받아 즉시 치환한다.
 */
export async function sendPoke(
  coupleId: string,
  kind: string,
  message: string,
): Promise<Poke | null> {
  const sb = getSupabase();
  if (!sb) throw new Error("커플 연동이 설정되지 않았어요.");
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const { data, error } = await sb
    .from("pokes")
    .insert({ couple_id: coupleId, from_user: uid, kind, message })
    .select()
    .single();
  if (error) throw new Error(humanError(error.message));
  return (data as Poke) ?? null;
}

/** 최근 쿡찌르기 목록 (기본 20개, 최신순). */
export async function recentPokes(coupleId: string, limit = 20): Promise<Poke[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("pokes")
    .select("*")
    .eq("couple_id", coupleId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as Poke[];
}

/**
 * 실시간 쿡찌르기 구독. 상대가 보낸 새 poke 를 즉시 콜백.
 * 반환값을 호출하면 구독 해제.
 */
export function subscribePokes(
  coupleId: string,
  onInsert: (poke: Poke) => void,
  /** 재조인 보정(resync) — 채널 교체·재접속 공백에 흘린 쿡을 재조회하라는 신호.
   *  안 받으면 resync 가 조용히 버려져, 보정이 정작 채팅(가장 눈에 띄는 realtime)에만
   *  적용되지 않는다 [리뷰 2026-08-25]. */
  onResync: () => void,
): () => void {
  // realtime 이 엣지케이스(RLS 필터 실패/경쟁)로 new 가 없을 수 있어 가드 — null poke 로 콜백 크래시 방지
  return muxOn(coupleId, "pokes", `couple_id=eq.${coupleId}`, (p) => {
    if (p.eventType === "INSERT" && p.new) onInsert(p.new as Poke);
    else if (p.eventType === "resync") onResync();
  });
}


/** realtime 채널명 — 구독 인스턴스마다 유니크 suffix.
 *  같은 이름 채널에 두 번째 .on() 을 붙이면 "cannot add postgres_changes callbacks
 *  after subscribe()" 크래시가 난다. 동시 마운트(keep-mounted 홈+로그 탭)와
 *  StrictMode 재마운트(removeChannel 은 비동기라 이름이 잠시 살아있음) 둘 다
 *  이름 재사용이 원인 → 인스턴스별 유니크 이름으로 클래스 자체를 봉인. [2026-07-02 장애]
 */
let _chanSeq = 0;
function _chanName(base: string): string {
  return `${base}:${++_chanSeq}`;
}

/* ---------- Realtime 채널 다중화 (Disk IO 절감) ----------
 * 문제: 화면마다 채널을 1개씩 열면(한때 19개) 재접속·재마운트 때마다 join 이 반복돼
 * realtime.subscription 삽입/삭제가 폭증한다(실측 66일: ins/del 각 15,069 · 오토배큠 259회)
 * → WAL 디코딩·구독별 RLS set_config(8.5억 호출)가 무료 티어 Disk IO 예산을 소진.
 * 해법: 커플당 postgres_changes 채널 **1개**에 모든 테이블 바인딩을 싣는다.
 *  - 같은 이름 채널에 subscribe() 후 .on() 추가는 크래시(2026-07-02 장애) →
 *    바인딩 구성이 바뀌면 **새 이름의 채널을 새로 만들어 통째로 교체**(디바운스 250ms).
 *  - 같은 (table,filter) 를 여러 화면이 원하면 바인딩 1개에 콜백만 팬아웃(구독 행도 절약).
 *  - 이벤트는 전부 "*" 로 듣고 콜백에서 eventType 을 거른다(pokes INSERT 등) —
 *    타입 오버로드 단순화 + 같은 테이블의 이벤트별 중복 바인딩 방지.
 *  - presence/broadcast 채널(부루마블 접속표시·테트리스 대결)은 상호작용용이라 그대로 둔다.
 */
export type MuxPayload = { eventType: string; new?: unknown; old?: unknown };
type MuxBinding = { table: string; filter: string; cbs: Set<(p: MuxPayload) => void> };
type MuxEntry = {
  coupleId: string;
  bindings: Map<string, MuxBinding>; // key = `${table}|${filter}`
  /** 이벤트를 실제로 받고 있는 구독 완료 채널. */
  active: ReturnType<NonNullable<ReturnType<typeof getSupabase>>["channel"]> | null;
  /** active 를 유지한 채 서버 SUBSCRIBED 응답을 기다리는 교체 후보. */
  pending: ReturnType<NonNullable<ReturnType<typeof getSupabase>>["channel"]> | null;
  timer: ReturnType<typeof setTimeout> | null;
  /** active 채널이 만들어질 때 실었던 바인딩 — 교체 때 '이미 받고 있던' 구독을 가린다. */
  activeBindings?: Set<MuxBinding> | null;
  /** 다음 승격에서 모두 다시 읽게 한다 — 진짜 재연결(앱 복귀 뒤 소켓을 새로 열었다). */
  fullResync?: boolean;
};
const _mux = new Map<string, MuxEntry>();

/** 채널 교체(승격) 때 resync 를 보낼 바인딩(2026-11-09).
 *  화면 하나가 새 구독을 더해 채널을 새로 만들면, 예전엔 모든 구독에 resync 를 보내 이미 실시간으로 받고 있던 화면까지
 *  전부 다시 읽었다(탭 하나 열 때마다 사진 · 일기 · 일정 · 섬 재조회). 옛 채널이 살아 있었고(joined) 진짜 재연결이 아니면
 *  옛 채널에 없던 바인딩만 보낸다. 옛 채널이 없거나 죽었거나 재연결이면 전부 — 그 사이 놓친 이벤트가 있을 수 있다. */
export function muxResyncTargets<B>(all: Iterable<B>, prev: ReadonlySet<B> | null | undefined, prevLive: boolean, full: boolean): B[] {
  const list = [...all];
  if (full || !prevLive || !prev) return list;
  return list.filter((b) => !prev.has(b));
}

function _muxRebuild(entry: MuxEntry): void {
  const sb = getSupabase();
  if (!sb) return;
  const old = entry.active;
  if (entry.bindings.size === 0) {
    entry.active = null;
    if (entry.pending) sb.removeChannel(entry.pending);
    entry.pending = null;
    if (old) sb.removeChannel(old);
    _mux.delete(entry.coupleId);
    return;
  }

  // 아직 붙지 않은 이전 후보는 이벤트를 받은 적이 없으므로 안전하게 폐기한다.
  // active 는 새 후보가 SUBSCRIBED 될 때까지 유지해 채널 0개 구간을 만들지 않는다.
  if (entry.pending) sb.removeChannel(entry.pending);
  let ch = sb.channel(_chanName(`mux:${entry.coupleId}`));
  const built = new Set(entry.bindings.values()); // 이 채널이 싣는 바인딩(교체 때 비교)
  for (const b of entry.bindings.values()) {
    ch = ch.on(
      "postgres_changes",
      { event: "*", schema: "public", table: b.table, filter: b.filter },
      (payload) => {
        // 콜백 하나가 던져도 나머지 리스너는 계속 받아야 한다
        b.cbs.forEach((cb) => {
          try {
            cb(payload as unknown as MuxPayload);
          } catch {
            /* noop */
          }
        });
      },
    );
  }
  /* 최초 조회와 최초 subscribe 사이에도 원자적이지 않은 공백이 있다. 따라서 첫 연결까지
     포함해 **모든 SUBSCRIBED** 에서 resync 한다. 이벤트 증분형(pokes)도 별도 스냅샷을 읽는다. */
  entry.pending = ch;
  ch.subscribe((status) => {
    if (status !== "SUBSCRIBED") return;
    const fanoutResync = (targets: Iterable<MuxBinding> = entry.bindings.values()) => {
      for (const b of targets)
        b.cbs.forEach((cb) => {
          try {
            cb({ eventType: "resync" });
          } catch {
            /* noop — 한 콜백이 던져도 나머지는 계속 */
          }
        });
    };

    /* ⚠ SUBSCRIBED 는 채널 수명 동안 **여러 번** 온다 — 소켓이 끊겼다 붙으면 phoenix 가
       joinPush 를 재전송하고 같은 콜백이 다시 불린다(재조인). 그래서 세 갈래다:
       · 재조인(active === ch): 채널은 그대로 두고 공백 보정(resync)만 다시 쏜다.
         예전엔 이 경우가 '교체된 후보' 분기로 떨어져 **수신 중인 활성 채널을 제거**했고,
         이후 그 커플의 모든 realtime 이 앱 재실행 전까지 침묵했다 [리뷰 2026-08-26].
       · 승격(pending === ch): 활성으로 올리고 resync, 옛 채널 제거.
       · 교체된 후보(둘 다 아님): 더 최신 rebuild 가 대체했으니 폐기. */
    if (entry.active === ch) {
      fanoutResync();
      return;
    }
    if (entry.pending !== ch) {
      sb.removeChannel(ch);
      return;
    }

    // 승격 — 옛 채널이 살아서 받고 있던 바인딩은 건너뛴다(muxResyncTargets). 재연결 뒤 다시 짓기는 전부.
    const prevBindings = entry.activeBindings;
    const prevLive = !!old && old !== ch && (old as unknown as { state?: string }).state === "joined";
    const full = !!entry.fullResync;
    entry.fullResync = false;
    entry.pending = null;
    entry.active = ch;
    entry.activeBindings = built;
    fanoutResync(muxResyncTargets(entry.bindings.values(), prevBindings, prevLive, full));

    // 새 채널이 이벤트를 받을 준비가 된 뒤에만 옛 채널을 제거한다.
    // 잠깐의 중복 수신은 각 소비처의 id 중복 제거/정본 재조회가 흡수한다.
    if (old && old !== ch) sb.removeChannel(old);
  });
}

function _muxSchedule(entry: MuxEntry): void {
  if (entry.timer) clearTimeout(entry.timer);
  // 마운트 러시(홈 진입 시 구독 6~8개)를 1회 재구성으로 합친다
  entry.timer = setTimeout(() => {
    entry.timer = null;
    _muxRebuild(entry);
  }, 250);
}

/* ---------- 앱 복귀 뒤 실시간 되살리기 (2026-11-09) ----------
 * 폰이 잠들면 웹소켓이 서버 쪽에서 끊겨도 브라우저는 열린 줄 안다(좀비 소켓). 하트비트(25초)가 두 번 놓쳐야 알아채서
 * 깬 뒤 25~50초 동안 쿡 · 일정 · 사진이 실시간으로 안 왔다. 30초 넘게 숨어 있다가 돌아오면 소켓을 새로 열고
 * 커플 채널을 새 이름으로 다시 지어(SUBSCRIBED → 전부 resync) 그 사이 놓친 행을 다시 읽는다.
 * ⚠ 소켓만 다시 열면 안 된다 — phoenix 는 끊길 때 close 이벤트를 받은 채널만 다시 join 하는데, 좀비 소켓은 그 이벤트가
 *   제때 안 와 채널이 'joined' 인 채로 남는다. 그래서 채널도 새로 짓는다. */
export const REALTIME_REVIVE_AFTER_MS = 30_000;

/** 숨은 시각(hiddenAt)부터 지금까지 오래 비웠나 — 짧게 다른 앱을 보고 온 건 소켓이 멀쩡하다. */
export function shouldReviveRealtime(hiddenAt: number | null, now: number): boolean {
  return hiddenAt !== null && now - hiddenAt >= REALTIME_REVIVE_AFTER_MS;
}

/** 되살리기 뒤에 함께 다시 지어야 하는 바깥 채널들(2026-11-12 함께 끌어올리기 — lib/couplebroadcast).
 *  브로드캐스트 · presence 채널은 두 기기가 같은 이름을 써야 해서 이 파일의 다중화 채널에 못 싣는다(채널마다 이름이 다르다).
 *  그래도 좀비 소켓 문제는 똑같다 — 소켓을 다시 연 뒤 그 채널도 새로 지어야 상대가 다시 보인다. 그래서 되살리기가 여기 등록된 것을 부른다. */
const _reviveHooks = new Set<() => void>();
/** 되살리기(앱 복귀 재연결) 뒤에 부를 함수 등록 — 반환값 호출로 해제. 등록만으로도 앱 복귀 감시를 건다. */
export function onRealtimeRevive(fn: () => void): () => void {
  _bindWake();
  _reviveHooks.add(fn);
  return () => {
    _reviveHooks.delete(fn);
  };
}

let _reviving: Promise<void> | null = null;
/** 소켓을 닫고 다시 열고, 커플 채널을 전부 새로 지어 모두 다시 읽게 한다. 겹쳐 불러도 한 번만. */
export function reviveRealtime(): Promise<void> {
  if (_reviving) return _reviving;
  _reviving = (async () => {
    const sb = getSupabase();
    // 다중화 구독이 없어도 바깥 채널(함께 끌어올리기)만 열려 있으면 되살린다
    if (!sb || (_mux.size === 0 && _reviveHooks.size === 0)) return;
    try {
      await sb.realtime.disconnect();
    } catch {
      /* 이미 끊겼다 */
    }
    try {
      sb.realtime.connect();
    } catch {
      return; // 웹소켓이 없는 환경 — 다음 복귀에
    }
    for (const entry of _mux.values()) {
      if (entry.timer) clearTimeout(entry.timer);
      entry.timer = null;
      entry.fullResync = true;
      _muxRebuild(entry);
    }
    // 바깥 채널도 새 소켓 위에 다시 짓는다 — 하나가 던져도 나머지는 계속
    for (const fn of [..._reviveHooks]) {
      try {
        fn();
      } catch {
        /* noop */
      }
    }
  })().finally(() => {
    _reviving = null;
  });
  return _reviving;
}

let _wakeBound = false;
let _hiddenAt: number | null = null;
/** 앱 복귀 감시 — 첫 구독 때 한 번만 건다(모듈 수명 동안). */
function _bindWake(): void {
  if (_wakeBound || typeof document === "undefined") return;
  _wakeBound = true;
  if (document.visibilityState === "hidden") _hiddenAt = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      _hiddenAt = Date.now();
      return;
    }
    const revive = shouldReviveRealtime(_hiddenAt, Date.now());
    _hiddenAt = null;
    if (revive) void reviveRealtime().catch(() => {});
  });
}

/** 공유 채널에 (table,filter) 리스너 등록. 반환값 호출로 해제. */
function muxOn(
  coupleId: string,
  table: string,
  filter: string,
  cb: (p: MuxPayload) => void,
): () => void {
  const sb = getSupabase();
  if (!sb) return () => {};
  _bindWake();
  let entry = _mux.get(coupleId);
  if (!entry) {
    entry = { coupleId, bindings: new Map(), active: null, pending: null, timer: null };
    _mux.set(coupleId, entry);
  }
  const key = `${table}|${filter}`;
  let b = entry.bindings.get(key);
  const isNew = !b;
  if (!b) {
    b = { table, filter, cbs: new Set() };
    entry.bindings.set(key, b);
  }
  b.cbs.add(cb);
  if (isNew) _muxSchedule(entry); // 새 (table,filter) 조합일 때만 재구성 — 콜백 추가만으론 채널 유지
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    const e = _mux.get(coupleId);
    if (!e) return;
    const bb = e.bindings.get(key);
    if (!bb) return;
    bb.cbs.delete(cb);
    if (bb.cbs.size === 0) {
      e.bindings.delete(key);
      _muxSchedule(e);
    }
  };
}

/** 구성원 변화(합류/탈퇴) 구독 — 대기 화면의 4초 폴링 대체(발행에 couple_members 추가됨). */
export function subscribeMembers(coupleId: string, onChange: () => void): () => void {
  return muxOn(coupleId, "couple_members", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 채팅 읽음 표시 (chat_reads) ---------- */

export type ChatRead = { user_id: string; last_read_at: string };

export async function getChatReads(coupleId: string): Promise<ChatRead[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb
    .from("chat_reads")
    .select("user_id,last_read_at")
    .eq("couple_id", coupleId);
  return (data ?? []) as ChatRead[];
}

/** 내가 채팅을 지금 읽었음(마지막 읽은 시각 갱신). 실패는 조용히(부가 기능).
 *  15초 게이트 — 채팅 화면에 머무는 동안 연타 업서트가 앱 최다 쓰기(실측 upd 1,616)로
 *  Disk IO 를 갉아먹던 것을 코얼레싱. 읽음 표시가 최대 15초 늦는 대신 쓰기가 1/N 로 준다. */
const _lastReadWrite = new Map<string, number>();
/** 게이트 안에 들어온 마지막 '읽음' — 게이트가 열리면 그 시각으로 한 번 더 쓴다(trailing edge).
 *  예전엔 게이트 안의 호출을 버리기만 해서, 15초 안에 온 마지막 메시지가 상대 화면에서 계속 '안 읽음'이었다.
 *  쓰는 값은 **부른 시각**이다 — 쓰는 시각으로 적으면 화면을 떠난 뒤 온 메시지까지 읽은 것이 된다. */
const _readTrail = new Map<string, { at: number; timer: ReturnType<typeof setTimeout> }>();
export async function markChatRead(coupleId: string, at = Date.now()): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const wait = 15_000 - (Date.now() - (_lastReadWrite.get(coupleId) ?? 0));
  if (wait > 0) {
    const pending = _readTrail.get(coupleId);
    if (pending) {
      pending.at = Math.max(pending.at, at);
      return;
    }
    const entry = {
      at,
      timer: setTimeout(() => {
        _readTrail.delete(coupleId);
        void markChatRead(coupleId, entry.at).catch(() => {});
      }, wait),
    };
    _readTrail.set(coupleId, entry);
    return;
  }
  const uid = await ensureAnonAuth();
  if (!uid) return;
  // 게이트는 **쓰기가 실제로 성공한 뒤**에만 닫는다 — 인증 폴백/네트워크 실패에서도
  // 먼저 닫으면 '읽음'이 15초 동안 통째로 증발한다(안 읽은 척 배지가 남는다).
  const { error } = await sb
    .from("chat_reads")
    .upsert(
      { couple_id: coupleId, user_id: uid, last_read_at: new Date(at).toISOString() },
      { onConflict: "couple_id,user_id" },
    );
  if (!error) _lastReadWrite.set(coupleId, Date.now());
}

export function subscribeChatReads(
  coupleId: string,
  onChange: () => void,
): () => void {
  return muxOn(coupleId, "chat_reads", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 쿡찌르기 이모지 반응 (poke_reactions) ---------- */

export type PokeReaction = {
  id: string;
  poke_id: string;
  emoji: string;
  created_by: string;
};

export async function listPokeReactions(coupleId: string): Promise<PokeReaction[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("poke_reactions")
    .select("id,poke_id,emoji,created_by")
    .eq("couple_id", coupleId);
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as PokeReaction[];
}

export async function addPokeReaction(
  coupleId: string,
  pokeId: string,
  emoji: string,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const { error } = await sb
    .from("poke_reactions")
    .insert({ couple_id: coupleId, poke_id: pokeId, emoji });
  if (error && !/duplicate|unique/i.test(error.message)) throw new Error(humanError(error.message));
}

export async function removePokeReaction(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("poke_reactions").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
}

export function subscribePokeReactions(
  coupleId: string,
  onChange: () => void,
): () => void {
  return muxOn(coupleId, "poke_reactions", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 브이로그 댓글 (log_comments) ---------- */

export type LogComment = {
  id: string;
  log_id: string;
  body: string;
  created_by: string;
  created_at: string;
};

/** 브이로그 댓글 — logIds 를 주면 그 로그들 것만(in()). 예전엔 커플의 댓글을 처음부터 전부 받아
 *  실시간 이벤트마다 두 화면(홈 카드 · 로그 탭)이 통째로 다시 받았다. 빈 배열이면 조회하지 않는다. */
export async function listLogComments(coupleId: string, logIds?: readonly string[]): Promise<LogComment[]> {
  const sb = getSupabase();
  if (!sb) return [];
  if (logIds && logIds.length === 0) return [];
  let q = sb
    .from("log_comments")
    .select("id,log_id,body,created_by,created_at")
    .eq("couple_id", coupleId);
  if (logIds) q = q.in("log_id", [...new Set(logIds)].slice(0, 300));
  const { data, error } = await q.order("created_at", { ascending: true });
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as LogComment[];
}

export async function addLogComment(
  coupleId: string,
  logId: string,
  body: string,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const { error } = await sb
    .from("log_comments")
    .insert({ couple_id: coupleId, log_id: logId, body });
  if (error) throw new Error(humanError(error.message));
}

export async function deleteLogComment(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("log_comments").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
}

export function subscribeLogComments(
  coupleId: string,
  onChange: () => void,
  _key = "logcomments", // (구) 채널명 충돌 방지용 — 다중화 후엔 불필요, 호출부 호환용으로만 유지
): () => void {
  void _key; // 하위호환 파라미터 소비(다중화 후 미사용)
  return muxOn(coupleId, "log_comments", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 커플 공유 기념일 (couple_events) ---------- */

type EventRow = {
  id: string;
  couple_id: string;
  title: string;
  event_date: string;
  repeat_yearly: boolean;
  recurrence: string | null;
  emoji: string | null;
  category: string | null;
  note: string | null;
  reminder_offsets: number[] | null;
  event_time?: string | null;
  end_date?: string | null;
  skip_dates?: string[] | null;
  lunar_md?: string | null;
  updated_at?: string | null;
  created_by: string;
  created_at: string;
};

function rowToEvent(r: EventRow): CoupleEvent {
  return {
    id: r.id,
    title: r.title,
    date: r.event_date,
    repeatYearly: r.repeat_yearly,
    recurrence:
      r.recurrence === "weekly" || r.recurrence === "monthly" || r.recurrence === "yearly" ? r.recurrence : "none",
    emoji: r.emoji ?? undefined,
    category: r.category === "anniversary" ? "anniversary" : "plan",
    createdBy: r.created_by,
    note: r.note ?? undefined,
    reminderOffsets: r.reminder_offsets ?? [0, 1, 3, 7],
    time: normalizeEventTime(r.event_time),
    ...(r.end_date && r.end_date > r.event_date ? { endDate: r.end_date } : {}),
    ...(r.skip_dates?.length ? { skipDates: [...r.skip_dates].sort() } : {}),
    ...(parseLunarMd(r.lunar_md) ? { lunar: r.lunar_md! } : {}),
    ...(r.updated_at ? { updatedAt: r.updated_at } : {}),
  };
}

/** 여러 날 · 건너뛰기 칸(20261106050000_home_plan.sql) · 음력 칸(20261201000000_event_weekly_lunar.sql). 앱과 migration 이 같은 push 로
 *  나가 적용까지 1분쯤 빈다 — 그 사이 '없는 칸' 오류면 이 셋을 빼고 다시 쓴다(값이 비어 있을 때만 — 값이 있으면 조용히 버리지 않는다).
 *  음력은 매년 반복일 때만 보낸다(반복을 바꾸면 비운다). */
type EventExtras = { end_date: string | null; skip_dates: string[]; lunar_md: string | null };
function eventExtras(ev: { endDate?: string; skipDates?: string[]; date: string; lunar?: string; recurrence?: string; repeatYearly?: boolean }): EventExtras {
  const yearly = (ev.recurrence ?? (ev.repeatYearly ? "yearly" : "none")) === "yearly";
  return {
    end_date: ev.endDate && ev.endDate > ev.date ? ev.endDate : null,
    skip_dates: [...new Set(ev.skipDates ?? [])].sort(),
    lunar_md: yearly && parseLunarMd(ev.lunar) ? ev.lunar! : null,
  };
}
function extrasEmpty(x: EventExtras): boolean {
  return !x.end_date && x.skip_dates.length === 0 && !x.lunar_md;
}
/** 매주 반복은 같은 migration 이 서버 CHECK(events_recurrence_valid)를 넓힌다 — 그 전 1분 동안의 거절(23514)은 '고치는 중'으로 알린다. */
function weeklyNotReady(error: { code?: string; message?: string } | null, recurrence: string): boolean {
  return !!error && recurrence === "weekly" && (error.code === "23514" || /events_recurrence_valid/.test(error.message ?? ""));
}

/** 편집 충돌 — 내가 시트를 연 뒤 상대가 같은 일정을 바꿨다(또는 지웠다). fresh = 지금 서버 행(지워졌으면 null). */
export class EventConflictError extends Error {
  fresh: CoupleEvent | null;
  constructor(fresh: CoupleEvent | null) {
    super(fresh ? "상대가 방금 이 일정을 바꿨어요. 바뀐 내용을 불러왔으니 확인하고 다시 저장해 주세요." : "상대가 방금 이 일정을 지웠어요.");
    this.name = "EventConflictError";
    this.fresh = fresh;
  }
}

/** 새 일정의 id 가 이미 다른 내용의 일정에 쓰였다(되살린 초안) — 덮지 않는다. 화면은 새 id 로 바꾼다. */
export class EventIdTakenError extends Error {
  existing: CoupleEvent;
  constructor(existing: CoupleEvent) {
    super("이 초안의 일정은 이미 저장돼 있어요. 다시 누르면 새 일정으로 추가돼요.");
    this.name = "EventIdTakenError";
    this.existing = existing;
  }
}

/** 일정 한 줄을 다시 읽는다(충돌 뒤). 없으면 null. */
export async function getCoupleEvent(id: string): Promise<CoupleEvent | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.from("couple_events").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(humanError(error.message));
  return data ? rowToEvent(data as EventRow) : null;
}

/** 커플 공유 기념일 목록 (날짜순). */
export async function listCoupleEvents(coupleId: string): Promise<CoupleEvent[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("couple_events")
    .select("*")
    .eq("couple_id", coupleId)
    .order("event_date");
  if (error) throw new Error(humanError(error.message));
  return (data ?? []).map((r) => rowToEvent(r as EventRow));
}

/** uuid 모양인가 — couple_events.id 는 uuid 칸이라 옛 로컬 id(7자 무작위 글자)는 보내면 22P02 로 거절된다. */
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/** 같은 키가 이미 있다(unique 위반) — 같은 id 로 다시 보낸 재시도가 이미 저장된 경우. */
function duplicateKey(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "23505" || /duplicate key/i.test(error.message ?? ""));
}

/** 커플 공유 기념일 추가.
 *  [2026-11-09] id 는 **화면이 시트를 열 때 한 번 만든 uuid** 다(재시도해도 같은 id). 예전엔 id 를 버리고 서버 기본값을 써서,
 *  응답을 잃고(시간 초과 · 끊김) 다시 누르면 같은 일정이 두 줄 생겼다. 같은 id 로 다시 보내면 unique 위반(23505) — 이미 저장된
 *  그 행을 읽어 성공으로 돌려준다. uuid 가 아닌 옛 로컬 id 는 안 보낸다(서버 기본값). */
export async function addCoupleEvent(
  coupleId: string,
  ev: {
    id?: string;
    title: string;
    date: string;
    repeatYearly: boolean;
    recurrence?: "none" | "weekly" | "monthly" | "yearly";
    emoji?: string;
    category?: "anniversary" | "plan";
    note?: string;
    reminderOffsets?: number[];
    time?: string;
    endDate?: string;
    skipDates?: string[];
    lunar?: string;
  },
  /** sent — 이 시트가 앞서 보낸 내용들(같은 시트에서 고쳐 다시 누른 경우만 같은 id 의 행을 덮는다). 되살린 초안은 비어 있다. */
  opts: { sent?: readonly CoupleEvent[] } = {},
): Promise<CoupleEvent | null> {
  const sb = getSupabase();
  if (!sb) return null;
  await ensureAnonAuth();
  const clientId = isUuid(ev.id) ? ev.id.toLowerCase() : null;
  const row = {
    ...(clientId ? { id: clientId } : {}),
    couple_id: coupleId,
    title: ev.title,
    event_date: ev.date,
    repeat_yearly: ev.repeatYearly,
    recurrence: ev.recurrence ?? (ev.repeatYearly ? "yearly" : "none"),
    emoji: ev.emoji ?? null,
    category: ev.category ?? "plan",
    note: ev.note?.trim() || null,
    reminder_offsets: ev.reminderOffsets ?? [0, 1, 3, 7],
    event_time: normalizeEventTime(ev.time) ?? null,
  };
  const extras = eventExtras(ev);
  // 비어 있으면 아예 안 보낸다 — 새 칸이 아직 없는 DB 에서도 일정 추가가 그대로 된다
  const insert = (body: object) => sb.from("couple_events").insert(body).select("*").single();
  const { data, error } = await insert(extrasEmpty(extras) ? row : { ...row, ...extras });
  if (error && missingColumn(error) && !extrasEmpty(extras)) throw new Error(EVENT_UPDATING);
  if (weeklyNotReady(error, row.recurrence)) throw new Error(EVENT_UPDATING);
  if (clientId && duplicateKey(error)) {
    // 재시도 — 첫 요청이 이미 저장했다. 그 행을 돌려준다(못 읽으면 저장은 된 것이라 보낸 값으로).
    const existing = await getCoupleEvent(clientId).catch(() => null);
    if (!existing) throw new Error("일정이 이미 저장된 것 같아요. 목록을 다시 불러와 확인해 주세요.");
    // [2026-11-11] 첫 요청이 들어간 뒤 시트에서 내용을 고쳐 다시 눌렀다 — 들어간 행은 옛 내용이라 그대로 돌려주면
    // 부르는 쪽의 확인(eventContentMatches)이 매번 실패한다. 같은 id 로 지금 내용을 덮어 그 결과를 돌려준다.
    // [2026-11-11 2차] 단, 그 행이 **이 시트가 앞서 보낸 내용 그대로**일 때만(updated_at 조건부). 되살린 초안이 이미 있는 일정의 id 를
    // 들고 있었다면 덮지 않는다 — 예전엔 다른 일정으로 고친 초안이 첫 일정을 덮었다. 화면이 새 id 로 바꿔 다시 받는다.
    const sent: CoupleEvent = { ...ev, id: clientId, repeatYearly: ev.repeatYearly };
    const decision = dupKeyDecision(existing, sent, opts.sent ?? []);
    if (decision === "same") return existing;
    if (decision === "taken") throw new EventIdTakenError(existing);
    return updateCoupleEvent({ ...sent, createdBy: existing.createdBy, updatedAt: existing.updatedAt });
  }
  if (error) throw new Error(humanError(error.message));
  return rowToEvent(data as EventRow);
}

const EVENT_UPDATING = "일정 기능을 새로 고치는 중이에요. 잠시 후 다시 저장해 주세요.";

/** 커플 공유 일정 편집. 작성자 id/couple id는 바꾸지 않는다.
 *  ev.updatedAt(시트를 연 때의 서버 값)이 있으면 그 값이 그대로일 때만 덮는다 — 그사이 상대가 바꿨으면
 *  0행이 되고 EventConflictError(지금 서버 행)를 던진다. 예전엔 모든 칸을 그냥 덮어 상대의 수정이 사라졌다. */
export async function updateCoupleEvent(ev: CoupleEvent): Promise<CoupleEvent | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const recurrence = eventRecurrence(ev);
  const row = {
    title: ev.title,
    event_date: ev.date,
    repeat_yearly: recurrence === "yearly",
    recurrence,
    emoji: ev.emoji ?? null,
    category: ev.category ?? "plan",
    note: ev.note?.trim() || null,
    reminder_offsets: ev.reminderOffsets ?? [0, 1, 3, 7],
    event_time: normalizeEventTime(ev.time) ?? null,
  };
  const extras = eventExtras(ev);
  const update = (body: object) => {
    let q = sb.from("couple_events").update(body).eq("id", ev.id);
    if (ev.updatedAt) q = q.eq("updated_at", ev.updatedAt);
    return q.select("*");
  };
  let { data, error } = await update({ ...row, ...extras });
  if (error && missingColumn(error)) {
    if (!extrasEmpty(extras)) throw new Error(EVENT_UPDATING);
    ({ data, error } = await update(row));
  }
  if (weeklyNotReady(error, recurrence)) throw new Error(EVENT_UPDATING);
  if (error) throw new Error(humanError(error.message));
  const rows = (data ?? []) as EventRow[];
  if (rows.length === 0) {
    const fresh = await getCoupleEvent(ev.id).catch(() => null);
    // 행이 그대로인데 0행이면 충돌이 아니라 고칠 수 없는 것(권한) — '상대가 바꿨다'고 거짓말하지 않는다
    if (fresh && fresh.updatedAt === ev.updatedAt) throw new Error("이 일정을 고칠 수 없어요. 목록을 다시 불러와 주세요.");
    // [2026-11-11] 응답을 잃은 내 저장이 이미 들어가 updated_at 만 바뀐 경우 — 서버 행이 내가 보낸 내용과 같으면 성공이다.
    // 예전엔 이것도 '상대가 방금 바꿨어요' 충돌로 보여, 다시 누르면 시트가 서버 값(= 내 값)으로 다시 열렸다.
    if (fresh && eventContentMatches(fresh, ev)) return fresh;
    throw new EventConflictError(fresh);
  }
  return rowToEvent(rows[0]);
}

/** 커플 공유 기념일 삭제. */
export async function deleteCoupleEvent(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("couple_events").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
}

/** 공유 기념일 실시간 구독 (추가/삭제 시 콜백). 반환값 호출로 해제. */
export function subscribeCoupleEvents(
  coupleId: string,
  onChange: () => void,
): () => void {
  return muxOn(coupleId, "couple_events", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 활동함 (DB 트리거가 남긴 durable activity_events) ---------- */

export type ActivityEvent = {
  id: string;
  couple_id: string;
  actor_user: string;
  kind: "poke" | "event" | "photo" | "diary" | "log" | "mood" | "answer" | "answer_reply" | "bucket" | "poll" | "capsule" | "capsule_open";
  entity_id: string | null;
  summary: string | null;
  metadata: { operation?: string };
  created_at: string;
};

export async function listActivityEvents(coupleId: string, limit = 80): Promise<ActivityEvent[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("activity_events")
    .select("id,couple_id,actor_user,kind,entity_id,summary,metadata,created_at")
    .eq("couple_id", coupleId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as ActivityEvent[];
}

export async function getMyActivityRead(coupleId: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const uid = await currentUserId();
  if (!uid) return null;
  const { data, error } = await sb
    .from("activity_reads")
    .select("last_read_at")
    .eq("couple_id", coupleId)
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw new Error(humanError(error.message));
  return (data as { last_read_at?: string } | null)?.last_read_at ?? null;
}

export async function markActivityRead(coupleId: string, at = new Date().toISOString()): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await currentUserId();
  if (!uid) throw new Error("로그인이 필요해요.");
  const { error } = await sb
    .from("activity_reads")
    .upsert({ couple_id: coupleId, user_id: uid, last_read_at: at }, { onConflict: "couple_id,user_id" });
  if (error) throw new Error(humanError(error.message));
}

export function subscribeActivityEvents(coupleId: string, onChange: () => void): () => void {
  return muxOn(coupleId, "activity_events", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 커플 공유 사진첩 (couple_photos + Storage) ---------- */
// [2026-11-06 사진첩 리뷰] 목록은 키셋 페이지(찍은 시각 내림차순 · 60장씩), 썸네일만 서명하고 원본은 보기를 열 때 서명한다.
// 예전엔 전체를 한 번에(PostgREST 행 상한 1000 에서 조용히 잘린 채) 받고 원본 · 썸네일 2N 경로를 목록 시각에 서명해서,
// 사진첩을 1시간 넘게 켜 두면 아직 안 연 원본 URL 이 모두 만료돼 보기가 깨졌다.

export type Photo = {
  id: string;
  path: string;
  thumbPath: string | null;
  /** 원본 URL — 목록에선 비어 있고 보기를 열 때 채운다(signPhotoOriginals). 썸네일이 없는 옛 사진만 처음부터 있다. */
  url: string;
  thumbUrl: string; // 썸네일(그리드) — 없으면 url 폴백
  created_by: string;
  created_at: string;
  /** EXIF 찍은 시각(없으면 null) · shotAt = 찍은 시각 ?? 올린 시각(정렬 · 묶음 · 추억 기준). */
  takenAt: string | null;
  shotAt: string;
  caption: string | null;
  deletedAt: string | null;
  deletedBy: string | null;
};

const PHOTO_BUCKET = "couple-photos";
const THUMB_CACHE = "ourdays-thumbs-v1"; // public/sw.js 와 같은 이름 — 로그아웃 때 같이 비운다

// 서명 URL 캐시: realtime 갱신마다 전량 재서명→재다운로드하던 것을 방지.
// 같은 URL 을 재사용해야 브라우저 HTTP 캐시가 적중(재다운로드 X).
// ⭐ localStorage 영속화 — 앱 재실행/새로고침에도 TTL 내 같은 URL 재사용
//   → 사진·영상이 네트워크 없이 브라우저 캐시에서 '즉시' 뜬다(체감 속도 핵심).
const _URL_CACHE_LS = "ourdays:signedurls:v1";
const _urlCache = new Map<string, UrlEntry>();
if (typeof window !== "undefined") {
  try {
    for (const [k, v] of parseStoredUrlEntries(
      localStorage.getItem(_URL_CACHE_LS),
      Date.now(),
    ))
      _urlCache.set(k, v);
  } catch {
    /* noop */
  }
}
/** 로그아웃/계정전환 시 호출 — 공용 기기에서 커플 사진·비공개 일기·브이로그 서명URL 잔존 방지.
 *  SW 의 썸네일 캐시(토큰 없이 경로로 저장)도 함께 비운다 — 다음 계정이 이 기기에서 앞 사람 썸네일을 받지 않게. */
export function clearSignedUrlCache(): void {
  _urlCache.clear();
  try {
    localStorage.removeItem(_URL_CACHE_LS);
  } catch {
    /* noop */
  }
  try {
    if (typeof caches !== "undefined") void caches.delete(THUMB_CACHE).catch(() => {});
  } catch {
    /* noop */
  }
}

/** 죽은/만료 의심 URL 무효화 — 미디어 onError 복구 경로가 캐시 히트로 무력화되는 것 방지. */
export function evictSignedUrls(paths: (string | null | undefined)[]): void {
  let changed = false;
  for (const p of paths) {
    if (p && _urlCache.delete(p)) changed = true;
  }
  if (changed) _persistUrlCache();
}

let _persistTimer: ReturnType<typeof setTimeout> | null = null;
function _persistUrlCache() {
  if (typeof window === "undefined") return;
  if (_persistTimer) clearTimeout(_persistTimer);
  _persistTimer = setTimeout(() => {
    try {
      // 만료 제거 + 최근 URL_CACHE_CAP 개만(스토리지 폭주 방지)
      const entries = persistableUrlEntries([..._urlCache.entries()], Date.now());
      localStorage.setItem(_URL_CACHE_LS, JSON.stringify(entries));
    } catch {
      /* noop */
    }
  }, 500);
}

/** 만료 의심 경로 재서명(미디어 onError 자가복구용) — evict 후 새 URL 맵.
 *  ⚠ 전체 목록 재조회 대신 '실패한 항목만' 고치는 좁은 경로다(브라우저 캐시 보존). */
export async function resignPaths(paths: string[]): Promise<Record<string, string>> {
  evictSignedUrls(paths);
  return signPaths(paths);
}

/** 여러 경로를 한 번에 서명(캐시 우선). 잔여 5분 미만이면 재서명.
 *  썸네일은 7일 · 원본/영상은 1시간(ttlForPath) — 유효 기간이 같은 것끼리 한 번씩 부른다. */
async function signPaths(paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const sb = getSupabase();
  const now = Date.now();
  // 만료 항목 정리(무한 증가 방지) — 장시간 켜둔 PWA 메모리 누수 차단.
  for (const [k, v] of _urlCache) if (v.exp <= now) _urlCache.delete(k);
  const need = new Map<number, string[]>();
  for (const p of new Set(paths)) {
    if (!p) continue;
    const c = _urlCache.get(p);
    if (isFreshUrlEntry(c, now)) out[p] = c.url;
    else {
      const ttl = ttlForPath(p);
      const list = need.get(ttl);
      if (list) list.push(p);
      else need.set(ttl, [p]);
    }
  }
  if (need.size && sb) {
    for (const [ttl, list] of need) {
      // 서명 실패는 silent 빈 셀로 이어지므로 1회 재시도 (transient 회복)
      let { data, error } = await sb.storage.from(PHOTO_BUCKET).createSignedUrls(list, ttl);
      if (error || !data) {
        ({ data, error } = await sb.storage.from(PHOTO_BUCKET).createSignedUrls(list, ttl));
      }
      (data ?? []).forEach((s) => {
        if (s.path && s.signedUrl) {
          out[s.path] = s.signedUrl;
          _urlCache.set(s.path, { url: s.signedUrl, exp: now + ttl * 1000 });
        }
      });
    }
    _persistUrlCache();
  }
  return out;
}

/** 여러 경로를 한 번에 서명(추억 카드 · 내보내기 — 경로마다 따로 부르면 N번 왕복이다). */
export async function signedPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  return signPaths(paths.filter(Boolean));
}

/** 사진 보기를 열 때 원본을 서명한다(그 사진 + 앞뒤 이웃). 결과는 경로 → URL. */
export async function signPhotoOriginals(photos: Pick<Photo, "path">[]): Promise<Record<string, string>> {
  return signPaths(photos.map((p) => p.path));
}

type PgErr = { message: string; code?: string };
type PgResult = { data: unknown; error: PgErr | null; count?: number | null };

/* 새 칸(taken_at · shot_at · deleted_at …)이 아직 없는 DB 인가 — isMissingColumn(아래 3초 로그 쪽과 같은 함수 하나) */
function isMissingFunction(e: PgErr | null): boolean {
  if (!e) return false;
  return e.code === "PGRST202" || e.code === "42883" || /could not find the function/i.test(e.message);
}

// 새 칸이 있는지 한 번 알면 그 세션 동안 기억한다(실패한 질의를 매번 두 번 보내지 않게).
let _photoV2: boolean | null = null;

/** 새 스키마로 먼저 묻고, 칸이 없다는 오류면 옛 모양으로 다시 묻는다 — 프론트 배포와 마이그레이션 사이의 틈에서도 사진첩이 열린다. */
async function photoQuery(run: (v2: boolean) => PromiseLike<PgResult>): Promise<PgResult> {
  if (_photoV2 !== false) {
    const r = await run(true);
    if (!r.error) {
      _photoV2 = true;
      return r;
    }
    if (!isMissingColumn(r.error)) throw new Error(humanError(r.error.message));
    _photoV2 = false;
  }
  const r = await run(false);
  if (r.error) throw new Error(humanError(r.error.message));
  return r;
}

const PHOTO_COLS_V2 = "id,storage_path,thumb_path,created_by,created_at,taken_at,shot_at,caption,deleted_at,deleted_by";
const PHOTO_COLS_V1 = "id,storage_path,thumb_path,created_by,created_at";

type PhotoRow = {
  id: string;
  storage_path: string;
  thumb_path: string | null;
  created_by: string;
  created_at: string;
  taken_at?: string | null;
  shot_at?: string | null;
  caption?: string | null;
  deleted_at?: string | null;
  deleted_by?: string | null;
};

/** 행 → Photo. 썸네일만 서명한다(없는 옛 사진은 원본이 그리드 이미지라 그것만). */
async function rowsToPhotos(rows: PhotoRow[]): Promise<Photo[]> {
  const urls = await signPaths(rows.map((r) => r.thumb_path || r.storage_path));
  return rows.map((r) => ({
    id: r.id,
    path: r.storage_path,
    thumbPath: r.thumb_path,
    url: r.thumb_path ? "" : urls[r.storage_path] ?? "",
    thumbUrl: urls[r.thumb_path || r.storage_path] ?? "",
    created_by: r.created_by,
    created_at: r.created_at,
    takenAt: r.taken_at ?? null,
    shotAt: r.shot_at || r.taken_at || r.created_at,
    caption: r.caption ?? null,
    deletedAt: r.deleted_at ?? null,
    deletedBy: r.deleted_by ?? null,
  }));
}

export const PHOTO_PAGE = 60;
export type PhotoCursor = { shotAt: string; id: string };

/** 사진첩 한 페이지(찍은 시각 내림차순, 휴지통 제외) + 다음 커서. 커서 없이 부르면 첫 페이지. */
export async function listPhotosPage(
  coupleId: string,
  cursor: PhotoCursor | null = null,
  limit = PHOTO_PAGE,
): Promise<{ photos: Photo[]; next: PhotoCursor | null }> {
  const sb = getSupabase();
  if (!sb) return { photos: [], next: null };
  const r = await photoQuery((v2) => {
    let q = sb
      .from("couple_photos")
      .select(v2 ? PHOTO_COLS_V2 : PHOTO_COLS_V1)
      .eq("couple_id", coupleId);
    if (v2) q = q.is("deleted_at", null);
    if (cursor) q = q.or(keysetFilter(cursor, v2 ? "shot_at" : "created_at"));
    return q
      .order(v2 ? "shot_at" : "created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit);
  });
  const rows = (r.data ?? []) as PhotoRow[];
  const photos = await rowsToPhotos(rows);
  const last = photos[photos.length - 1];
  // 옛 스키마에서는 커서가 올린 시각이다 — shotAt 도 그때는 created_at 이라 같은 값이 된다.
  return { photos, next: rows.length === limit && last ? { shotAt: last.shotAt, id: last.id } : null };
}

/** 하위호환 — 첫 페이지만(예전처럼 전부를 받지 않는다). */
export async function listPhotos(coupleId: string): Promise<Photo[]> {
  return (await listPhotosPage(coupleId)).photos;
}

/** 한 장(알림에서 들어온 사진 · 사진첩에 아직 안 불러온 사진). 휴지통 사진이면 deletedAt 이 차 있다. */
export async function getPhoto(coupleId: string, id: string): Promise<Photo | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const r = await photoQuery((v2) =>
    sb.from("couple_photos").select(v2 ? PHOTO_COLS_V2 : PHOTO_COLS_V1).eq("couple_id", coupleId).eq("id", id).limit(1),
  );
  const rows = (r.data ?? []) as PhotoRow[];
  return rows.length ? (await rowsToPhotos(rows))[0] : null;
}

/** 찍은 시각 범위의 사진(일정 앨범 · 특정 날짜) — 1000장씩 끊어 최대 3000장. */
export async function listPhotosInRange(coupleId: string, fromIso: string, toIso: string): Promise<Photo[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const PAGE = 1000;
  const rows: PhotoRow[] = [];
  for (let offset = 0; offset < 3 * PAGE; offset += PAGE) {
    const r = await photoQuery((v2) => {
      const col = v2 ? "shot_at" : "created_at";
      let q = sb.from("couple_photos").select(v2 ? PHOTO_COLS_V2 : PHOTO_COLS_V1).eq("couple_id", coupleId).gte(col, fromIso).lt(col, toIso);
      if (v2) q = q.is("deleted_at", null);
      return q.order(col, { ascending: false }).order("id", { ascending: false }).range(offset, offset + PAGE - 1);
    });
    const page = (r.data ?? []) as PhotoRow[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rowsToPhotos(rows);
}

/** 사진첩 전체의 찍은 시각만(날짜별 개수 · 일정 앨범 칩) — 한 행 수십 바이트라 수천 장도 가볍다. 1000행씩 끝까지. */
export async function listPhotoShotTimes(coupleId: string): Promise<string[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const PAGE = 1000;
  const out: string[] = [];
  for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
    const r = await photoQuery((v2) => {
      let q = sb.from("couple_photos").select(v2 ? "id,shot_at" : "id,created_at").eq("couple_id", coupleId);
      if (v2) q = q.is("deleted_at", null);
      return q.order("id", { ascending: true }).range(offset, offset + PAGE - 1);
    });
    const page = (r.data ?? []) as { shot_at?: string; created_at?: string }[];
    for (const row of page) {
      const t = row.shot_at || row.created_at;
      if (t) out.push(t);
    }
    if (page.length < PAGE) break;
  }
  return out;
}

/** 홈 빨랫줄 한 장 — thumbPath 는 이미지가 깨졌을 때 다시 서명할 경로(resignPaths). */
export type HomePhoto = { id: string; url: string; created_at: string; path: string; thumbPath?: string };

export type UploadResult = { status: "ok"; id: string | null } | { status: "duplicate" };

/** 버킷의 영어 원문을 사람 말로(예전엔 "업로드 실패: mime type image/heic is not supported" 가 그대로 떴다). */
function storageError(message: string): string {
  if (/mime|content.?type|not supported/i.test(message)) return PHOTO_ERRORS.unsupported;
  if (/size|too large|exceed/i.test(message)) return "파일이 너무 커요. 조금 줄여서 다시 시도해 주세요.";
  return humanError(message);
}

/** 사진 업로드 한 장: preparePhoto(한 번 디코드 → 1280 원본 · 480 썸네일 · EXIF 찍은 시각 · sha256) → Storage → 메타.
 *  같은 사진(sha256)이 이미 있으면 올리지 않고 duplicate. 실패는 한국어 Error 로 던진다(여러 장 올리기는 다음 장으로 넘어간다). */
export async function uploadPhoto(coupleId: string, file: File): Promise<UploadResult> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const prepared = await preparePhoto(file);
  const { full, thumb, takenAt, sha256 } = prepared;
  // 같은 사진 미리 보기 — 올리기 전에 물어 대역폭을 아낀다(최종 판정은 아래 unique 인덱스)
  if (sha256 && _photoV2 !== false) {
    const { data, error } = await sb
      .from("couple_photos")
      .select("id")
      .eq("couple_id", coupleId)
      .eq("sha256", sha256)
      .is("deleted_at", null)
      .limit(1);
    if (!error && (data ?? []).length) return { status: "duplicate" };
    if (isMissingColumn(error)) _photoV2 = false;
  }
  const extOf = (f: File) =>
    (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const stamp = `${new Date().getTime()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `${coupleId}/${stamp}.${extOf(full)}`;
  const thumbPath = `${coupleId}/${stamp}.thumb.${extOf(thumb)}`;
  const { error: upErr } = await sb.storage
    .from(PHOTO_BUCKET)
    .upload(path, full, { upsert: false, contentType: full.type || undefined });
  if (upErr) throw new Error(storageError(upErr.message));
  // 썸네일 실패는 치명적이지 않음(그리드가 1280 원본으로 폴백 — 이제 원본도 줄인 사진이다) — best-effort
  const { error: thErr } = await sb.storage
    .from(PHOTO_BUCKET)
    .upload(thumbPath, thumb, { upsert: false, contentType: thumb.type || undefined });
  const base: Record<string, string | null> = { couple_id: coupleId, storage_path: path, thumb_path: thErr ? null : thumbPath };
  const v2Row: Record<string, string | null> = { ...base, taken_at: takenAt, sha256 };
  let ins = await sb
    .from("couple_photos")
    .insert(_photoV2 === false ? base : v2Row)
    .select("id")
    .single();
  if (ins.error && isMissingColumn(ins.error)) {
    _photoV2 = false;
    ins = await sb.from("couple_photos").insert(base).select("id").single();
  }
  const metaErr = ins.error;
  if (metaErr) {
    // 메타 저장이 실패하면 방금 올린 파일은 **영구 고아**가 된다(참조하는 row 가 없어 재시도 불가)
    // → best-effort 정리. (uploadLogVideo/deleteCoupleLog 와 동일 룰)
    const stale = [path, ...(thErr ? [] : [thumbPath])];
    sb.storage.from(PHOTO_BUCKET).remove(stale).catch(() => {});
    if (metaErr.code === "23505" || /duplicate key|unique/i.test(metaErr.message)) return { status: "duplicate" };
    throw new Error("사진 저장 실패: " + humanError(metaErr.message));
  }
  return { status: "ok", id: (ins.data as { id?: string } | null)?.id ?? null };
}

/** 홈 빨랫줄용 최근 사진 N장 — **썸네일만** 서명한다(휴지통 제외 · 올린 순서 — 홈은 '방금 올린 것'을 보여 준다).
 *  서명 URL 캐시(_urlCache/localStorage)를 공유하므로 사진첩을 이미 열었다면 서명 호출 0. */
export async function listRecentPhotos(
  coupleId: string,
  limit = 3,
): Promise<HomePhoto[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const r = await photoQuery((v2) => {
    let q = sb.from("couple_photos").select("id,storage_path,thumb_path,created_at").eq("couple_id", coupleId);
    if (v2) q = q.is("deleted_at", null);
    return q.order("created_at", { ascending: false }).limit(limit);
  });
  const rows = (r.data ?? []) as {
    id: string;
    storage_path: string;
    thumb_path: string | null;
    created_at: string;
  }[];
  // 썸네일이 없는 옛 사진만 원본으로 폴백 — 그 경우에만 원본을 서명한다.
  const paths = rows.map((r) => r.thumb_path || r.storage_path);
  const urls = await signPaths(paths);
  return rows
    .map((r) => ({
      id: r.id,
      url: urls[r.thumb_path || r.storage_path] ?? "",
      created_at: r.created_at,
      path: r.storage_path,
      thumbPath: r.thumb_path || r.storage_path,
    }))
    .filter((p) => p.url);
}

/** 고른 경로들의 썸네일 URL — **넘긴 순서 그대로** 돌려준다(빨랫줄 순서 = 고른 순서).
 *  이미 지워진 · 휴지통에 있는 사진은 조용히 빠진다(고아 경로가 깨진 이미지로 남지 않게). */
export async function photosByPaths(
  coupleId: string,
  paths: string[],
): Promise<HomePhoto[]> {
  const sb = getSupabase();
  if (!sb || paths.length === 0) return [];
  const r = await photoQuery((v2) => {
    let q = sb.from("couple_photos").select("id,storage_path,thumb_path,created_at").eq("couple_id", coupleId).in("storage_path", paths);
    if (v2) q = q.is("deleted_at", null);
    return q;
  });
  const rows = (r.data ?? []) as {
    id: string;
    storage_path: string;
    thumb_path: string | null;
    created_at: string;
  }[];
  const urls = await signPaths(rows.map((r) => r.thumb_path || r.storage_path));
  const byPath = new Map(rows.map((r) => [r.storage_path, r]));
  return paths
    .map((p) => byPath.get(p))
    .filter((r): r is (typeof rows)[number] => !!r)
    .map((r) => ({
      id: r.id,
      url: urls[r.thumb_path || r.storage_path] ?? "",
      created_at: r.created_at,
      path: r.storage_path,
      thumbPath: r.thumb_path || r.storage_path,
    }))
    .filter((p) => p.url);
}

const UPDATING = "사진첩을 새로 고치는 중이에요. 잠시 후 다시 시도해 주세요.";

/** 휴지통으로(30일 뒤 정리). 파일은 그대로 두고, 대표 · 빨랫줄 자리는 같은 트랜잭션에서 비운다(photo_trash). */
export async function trashPhoto(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.rpc("photo_trash", { p_photo: id });
  if (error) throw new Error(isMissingFunction(error) ? UPDATING : humanError(error.message));
}

/** 휴지통에서 되살리기(30일 안). 같은 사진을 그사이 다시 올렸으면 PT409 문구 그대로. */
export async function restorePhoto(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.rpc("photo_restore", { p_photo: id });
  if (error) throw new Error(isMissingFunction(error) ? UPDATING : humanError(error.message));
}

/** 휴지통(지난 30일, 최근 지운 순). 옛 스키마면 빈 목록. */
export async function listTrashedPhotos(coupleId: string): Promise<Photo[]> {
  const sb = getSupabase();
  if (!sb || _photoV2 === false) return [];
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data, error } = await sb
    .from("couple_photos")
    .select(PHOTO_COLS_V2)
    .eq("couple_id", coupleId)
    .not("deleted_at", "is", null)
    .gte("deleted_at", cutoff)
    .order("deleted_at", { ascending: false })
    .limit(300);
  if (error) {
    if (isMissingColumn(error)) return [];
    throw new Error(humanError(error.message));
  }
  return rowsToPhotos((data ?? []) as PhotoRow[]);
}

/** 30일 지난 휴지통 행 정리(행만 — 파일은 media-gc 가 고아로 거둔다: 상대가 올린 파일은 이 기기가 지울 권한이 없다). best-effort. */
export async function purgeExpiredTrash(coupleId: string): Promise<void> {
  const sb = getSupabase();
  if (!sb || _photoV2 === false) return;
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
  await sb.from("couple_photos").delete().eq("couple_id", coupleId).lt("deleted_at", cutoff).then(() => {}, () => {});
}

/** 영구 삭제(휴지통에서 '지금 지우기' — 내가 올린 사진만 화면에 버튼이 있다).
 *  메타 먼저 → Storage best-effort — 부분실패가 '깨진 참조' 방향이 안 되게. */
export async function deletePhoto(
  id: string,
  path: string,
  thumbPath?: string | null,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("couple_photos").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
  const paths = [path, ...(thumbPath ? [thumbPath] : [])];
  sb.storage
    .from(PHOTO_BUCKET)
    .remove(paths)
    .then(() => paths.forEach((p) => _urlCache.delete(p)))
    .catch(() => {});
  /* 빨랫줄·대표사진 정리(best-effort) — 지운 사진 경로가 couples 행에 남으면 홈 빨랫줄
     4칸 중 하나를 유령이 영구 점유하고, 대표사진은 깨진 배경이 된다 [리뷰 2026-08-26].
     경로 앞머리가 couple_id 라 별도 인자 없이 파생한다. (휴지통을 거친 사진은 photo_trash 가 이미 비웠다) */
  const coupleId = path.split("/")[0];
  if (coupleId) {
    void (async () => {
      try {
        const { data } = await sb
          .from("couples")
          .select("cover_path,hung_paths")
          .eq("id", coupleId)
          .single();
        if (!data) return;
        const patch: { cover_path?: null; hung_paths?: string[] | null } = {};
        if (data.cover_path && paths.includes(data.cover_path)) patch.cover_path = null;
        const hung: string[] = (data.hung_paths ?? []).filter((p: string) => !paths.includes(p));
        if ((data.hung_paths ?? []).length !== hung.length)
          patch.hung_paths = hung.length ? hung : null;
        if (Object.keys(patch).length) await sb.from("couples").update(patch).eq("id", coupleId);
      } catch {
        /* 조용히 — 실패해도 다음 빨랫줄/대표 설정이 덮는다 */
      }
    })();
  }
}

/** 캡션(200자, 빈 값 = 지우기). 두 사람 다 고칠 수 있다(우리 사진첩). */
export async function setPhotoCaption(id: string, caption: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("photo_set_caption", { p_photo: id, p_caption: caption });
  if (error) throw new Error(isMissingFunction(error) ? UPDATING : humanError(error.message));
  return (data as string | null) ?? null;
}

export type PhotoComment = { id: string; photo_id: string; body: string; created_by: string; created_at: string };
export type PhotoReaction = { id: string; photo_id: string; emoji: string; created_by: string };

export type PhotoInteractions = { comments: PhotoComment[]; reactions: PhotoReaction[]; failed?: boolean };

/** 표가 아직 없다(배포와 migration 사이) — 그땐 정말로 빈 목록이다. */
const missingTableErr = (e: { code?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205");

/** 사진 한 장의 댓글 · 하트(보기를 열 때만 — 실시간 채널을 늘리지 않는다). 표가 아직 없으면 빈 목록.
 *  [2026-11-11] 예전엔 연결 오류도 빈 목록으로 돌려 보기에 '댓글 0'이 떴다(댓글이 사라진 줄 안다) —
 *  이제 실패는 failed 로 알린다(던지지 않는다: 부르는 쪽이 지난 목록을 지키고 '다시 시도'를 띄운다). */
export async function listPhotoInteractions(photoId: string): Promise<PhotoInteractions> {
  const sb = getSupabase();
  if (!sb) return { comments: [], reactions: [] };
  try {
    const [c, r] = await Promise.all([
      sb.from("photo_comments").select("id,photo_id,body,created_by,created_at").eq("photo_id", photoId).order("created_at", { ascending: true }).limit(200),
      sb.from("photo_reactions").select("id,photo_id,emoji,created_by").eq("photo_id", photoId).limit(50),
    ]);
    if ((c.error && !missingTableErr(c.error)) || (r.error && !missingTableErr(r.error))) return { comments: [], reactions: [], failed: true };
    return { comments: (c.data ?? []) as PhotoComment[], reactions: (r.data ?? []) as PhotoReaction[] };
  } catch {
    return { comments: [], reactions: [], failed: true };
  }
}

export async function addPhotoComment(coupleId: string, photoId: string, body: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const text = body.trim().slice(0, 500);
  if (!text) return;
  const { error } = await sb.from("photo_comments").insert({ couple_id: coupleId, photo_id: photoId, body: text });
  if (error) throw new Error(humanError(error.message));
}

export async function deletePhotoComment(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("photo_comments").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
}

/** 하트 누르기/빼기. mineId 가 있으면 뺀다. */
export async function togglePhotoHeart(coupleId: string, photoId: string, mineId: string | null): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  if (mineId) {
    const { error } = await sb.from("photo_reactions").delete().eq("id", mineId);
    if (error) throw new Error(humanError(error.message));
    return;
  }
  const { error } = await sb.from("photo_reactions").insert({ couple_id: coupleId, photo_id: photoId, emoji: "❤️" });
  if (error && !/duplicate|unique/i.test(error.message)) throw new Error(humanError(error.message));
}

/** 여러 사진의 하트 · 댓글 수(월간 공유 카드의 '좋은 사진' 고르기). */
export async function photoInteractionCounts(photoIds: string[]): Promise<{ hearts: Map<string, number>; comments: Map<string, number> }> {
  const sb = getSupabase();
  const hearts = new Map<string, number>();
  const comments = new Map<string, number>();
  if (!sb || photoIds.length === 0) return { hearts, comments };
  const ids = photoIds.slice(0, 300);
  const [r, c] = await Promise.all([
    sb.from("photo_reactions").select("photo_id").in("photo_id", ids).limit(1000),
    sb.from("photo_comments").select("photo_id").in("photo_id", ids).limit(1000),
  ]);
  for (const row of (r.data ?? []) as { photo_id: string }[]) hearts.set(row.photo_id, (hearts.get(row.photo_id) ?? 0) + 1);
  for (const row of (c.data ?? []) as { photo_id: string }[]) comments.set(row.photo_id, (comments.get(row.photo_id) ?? 0) + 1);
  return { hearts, comments };
}

/** 저장 공간(이 커플 폴더 · 버킷 전체 크기 합). 함수가 아직 없으면 null — 막대를 숨긴다. */
export async function getStorageUsage(coupleId: string): Promise<StorageUsage | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("couple_storage_usage", { p_couple: coupleId });
  if (error || !data) return null;
  const o = data as Record<string, unknown>;
  const n = (k: string) => Math.max(0, Number(o[k]) || 0);
  return { photos: n("photos"), diary: n("diary"), logs: n("logs"), recent30: n("recent30"), bucket_total: n("bucket_total"), bucket_recent30: n("bucket_recent30") };
}

/** 단일 경로의 서명 URL (배경/상단 이미지용, 캐시). */
export async function signedPhotoUrl(path: string): Promise<string | null> {
  if (!path) return null;
  const urls = await signPaths([path]);
  return urls[path] ?? null;
}

/** 사진첩 실시간 구독. */
export function subscribePhotos(
  coupleId: string,
  onChange: () => void,
): () => void {
  return muxOn(coupleId, "couple_photos", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 대표 사진 (커플 공유 cover_path) ---------- */

export async function getCoupleCover(coupleId: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("couples")
    .select("cover_path")
    .eq("id", coupleId)
    .single();
  if (error) throw new Error(humanError(error.message));
  return (data as { cover_path: string | null } | null)?.cover_path ?? null;
}

export async function updateCoupleCover(
  coupleId: string,
  path: string | null,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb
    .from("couples")
    .update({ cover_path: path })
    .eq("id", coupleId);
  if (error) throw new Error(humanError(error.message));
}

/* ── 홈 빨랫줄에 걸 사진(커플 공유 선택) ───────────────────────
 * 왜 커플 공유인가: 홈 히어로는 '우리 세계'라 둘이 같은 걸 봐야 한다. 로컬에 두면
 * 같은 화면을 보며 이야기할 수 없고 새 기기에서 매번 다시 골라야 한다.
 * cover_path 와 똑같은 방식(컬럼 1개 + 컬럼 단위 grant) — 선례가 이미 스키마에 있다.
 * 비어 있으면(null/빈 배열) 홈이 **최근 N장 자동**으로 폴백한다. */
import { cleanHung, HUNG_MAX } from "./hung";
export { HUNG_MAX };

export async function getCoupleHung(coupleId: string): Promise<string[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("couples")
    .select("hung_paths")
    .eq("id", coupleId)
    .single();
  if (error) throw new Error(humanError(error.message));
  const v = (data as { hung_paths: string[] | null } | null)?.hung_paths;
  return Array.isArray(v) ? v.slice(0, HUNG_MAX) : [];
}

/** 선택 저장. 빈 배열이면 null 로 지워 '자동(최근 N장)' 으로 되돌린다. */
export async function updateCoupleHung(coupleId: string, paths: string[]): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const clean = cleanHung(paths);
  const { error } = await sb
    .from("couples")
    .update({ hung_paths: clean.length ? clean : null })
    .eq("id", coupleId);
  if (error) throw new Error(humanError(error.message));
}

export type HungToggle = { paths: string[]; added: boolean; evicted: string | null };

/** 빨랫줄 걸기/내리기 — 서버가 행을 잠그고 그 순간의 배열에 넣고 뺀다(couple_hung_toggle).
 *  예전엔 화면이 계산한 배열을 통째로 덮어써서 두 사람이 동시에 누르면 한쪽 선택이 사라졌다.
 *  함수가 아직 없으면 null — 화면이 옛 길(배열 저장)로 돌아간다. */
export async function toggleCoupleHung(coupleId: string, path: string): Promise<HungToggle | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("couple_hung_toggle", { p_couple: coupleId, p_path: path });
  if (error) {
    if (isMissingFunction(error)) return null;
    throw new Error(humanError(error.message));
  }
  const o = (data ?? {}) as { paths?: unknown; added?: unknown; evicted?: unknown };
  return {
    paths: Array.isArray(o.paths) ? (o.paths as string[]).slice(0, HUNG_MAX) : [],
    added: o.added === true,
    evicted: typeof o.evicted === "string" ? o.evicted : null,
  };
}

/** 되돌리기 — 지금 배열이 expect 그대로일 때만 next 로(그사이 상대가 바꿨으면 ok:false 와 지금 값). */
export async function swapCoupleHung(coupleId: string, expect: string[], next: string[]): Promise<{ ok: boolean; paths: string[] }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, paths: expect };
  const { data, error } = await sb.rpc("couple_hung_swap", { p_couple: coupleId, p_expect: expect, p_next: cleanHung(next) });
  if (error) throw new Error(isMissingFunction(error) ? UPDATING : humanError(error.message));
  const o = (data ?? {}) as { ok?: unknown; paths?: unknown };
  return { ok: o.ok === true, paths: Array.isArray(o.paths) ? (o.paths as string[]) : [] };
}

/** couples 행 변경(대표사진 등) 실시간 구독. resync(재조인 보정)도 재조회 신호다. */
export function subscribeCouple(coupleId: string, onChange: () => void): () => void {
  return muxOn(coupleId, "couples", `id=eq.${coupleId}`, (p) => {
    if (p.eventType === "UPDATE" || p.eventType === "resync") onChange();
  });
}

/* Shared presentation: linked couples never silently fall back to local-only writes. */
export async function getCoupleAppearance(coupleId:string) {
  const sb=getSupabase();
  if(!sb)throw Error("공유 설정 서버에 연결할 수 없어요.");
  const {data,error}=await sb.from("couples").select("shared_appearance,appearance_version").eq("id",coupleId).single();
  if(error)throw Error(humanError(error.message));
  return parseAppearanceRecord(data.shared_appearance,data.appearance_version);
}
export async function saveCoupleAppearance(coupleId:string,settings:SharedAppearance,version:number) {
  const sb=getSupabase();
  if(!sb)throw Error("공유 설정 서버에 연결할 수 없어요.");
  const {data,error}=await sb.rpc("save_couple_appearance",{p_couple:coupleId,p_settings:normalizeSharedAppearance(settings),p_version:version});
  if(error){if(error.code==="PT409")throw Error("상대방이 먼저 설정을 변경했어요. 창을 닫고 최신 설정을 확인한 뒤 다시 저장해 주세요.");throw Error(humanError(error.message));}
  return parseAppearanceRecord(data?.settings,data?.version);
}

/* ---------- 오늘의 질문 ---------- */

/** id 는 반응 · 한 줄(qa_answer_replies)이 가리키는 답 — 2026-11-30 부터 같이 받는다. */
export type Answer = { id?: string; question_id: string; user_id: string; body: string; created_at: string };

/** 해당 질문의 답 목록. RLS 상 '내 답이 있어야' 상대 답이 보인다. */
export async function getAnswers(
  coupleId: string,
  questionId: string,
): Promise<Answer[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("qa_answers")
    .select("id,question_id,user_id,body,created_at")
    .eq("couple_id", coupleId)
    .eq("question_id", questionId);
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as Answer[];
}

/** 커플의 모든 답변(RLS: 내 답 + 내가 답한 질문의 상대 답). 보관함용. */
export async function listAllAnswers(coupleId: string): Promise<Answer[]> {
  const sb = getSupabase();
  if (!sb) return [];
  // 1000행 상한(2026-11-09) — 둘이 매일 답하면 1년 반에 1000행을 넘어 옛 답이 조용히 빠졌다. 쪽으로 끝까지 받는다.
  // 같은 시각 두 행이 쪽 경계에 걸려도 겹치거나 빠지지 않게 id 를 2차 순서로.
  return fetchAllPages(async (from, to) => {
    const { data, error } = await sb
      .from("qa_answers")
      .select("id,question_id,user_id,body,created_at")
      .eq("couple_id", coupleId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (error) throw new Error(humanError(error.message));
    return (data ?? []) as Answer[];
  });
}

/** 같은 질문(번호)의 모든 회차 답 — 옛 id 'q12' 와 회차 id 'q12@날짜' 만 서버에서 골라 받는다.
 *  예전엔 '지난번엔' 하나를 보려고 커플의 답 전부를 홈이 열릴 때마다 받았다. */
export async function listQuestionRounds(coupleId: string, index: number): Promise<Answer[]> {
  const sb = getSupabase();
  if (!sb) return [];
  if (!Number.isInteger(index) || index < 0) return [];
  const { data, error } = await sb
    .from("qa_answers")
    .select("id,question_id,user_id,body,created_at")
    .eq("couple_id", coupleId)
    .or(`question_id.eq.q${index},question_id.like.q${index}@*`)
    .order("created_at", { ascending: false });
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as Answer[];
}

export async function submitAnswer(
  coupleId: string,
  questionId: string,
  body: string,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  // 스키마에 unique(couple_id,question_id,user_id) 필요 — 없으면 upsert 가 insert 로 격하됨
  const { error } = await sb
    .from("qa_answers")
    .upsert(
      { couple_id: coupleId, question_id: questionId, user_id: uid, body },
      { onConflict: "couple_id,question_id,user_id" },
    );
  if (error) throw new Error(humanError(error.message));
}

export function subscribeAnswers(coupleId: string, onChange: () => void): () => void {
  return muxOn(coupleId, "qa_answers", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 오늘의 질문 — 상대 답에 반응 · 한 줄 (qa_answer_replies, 2026-11-30) ----------
 * 답 하나에 한 사람이 한 줄(이모지 하나 · 한 줄 80자). 서버가 공개 규칙을 그대로 지킨다 — 내가 그 질문에 답했어야 보이고
 * 남길 수 있으며, 반응은 상대의 답에만. 표가 아직 없으면(migration 전 · 거부) null — 화면은 반응 칸을 숨긴다. */
export type AnswerReply = {
  id: string;
  answer_id: string;
  question_id: string;
  user_id: string;
  emoji: string | null;
  body: string | null;
  updated_at: string;
};
const replyTableMissing = (e: { code?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205");
const REPLY_COLS = "id,answer_id,question_id,user_id,emoji,body,updated_at";

/** questionIds 를 주면 그 질문들의 것만(오늘 카드), 없으면 커플 전부(보관함 — 1000행을 넘어 끝까지). */
export async function listAnswerReplies(coupleId: string, questionIds?: readonly string[]): Promise<AnswerReply[] | null> {
  const sb = getSupabase();
  if (!sb) return [];
  if (questionIds && questionIds.length === 0) return [];
  let missing = false;
  const rows = await fetchAllPages(async (from, to) => {
    let q = sb.from("qa_answer_replies").select(REPLY_COLS).eq("couple_id", coupleId);
    if (questionIds) q = q.in("question_id", [...new Set(questionIds)].slice(0, 300));
    const { data, error } = await q.order("updated_at", { ascending: true }).order("id", { ascending: true }).range(from, to);
    if (replyTableMissing(error)) {
      missing = true;
      return [];
    }
    if (error) throw new Error(humanError(error.message));
    return (data ?? []) as AnswerReply[];
  });
  return missing ? null : rows;
}

/** 내 반응 저장 — 같은 답엔 한 줄이라 고쳐 쓰기도 같은 길(upsert, 재시도해도 같다). 둘 다 비면 지운다.
 *  돌려주는 값: 처음 남긴 것인가(푸시를 한 번만 보내려고). */
export async function saveAnswerReply(
  coupleId: string,
  answer: { id: string; question_id: string },
  emoji: string | null,
  body: string | null,
): Promise<{ created: boolean }> {
  const sb = getSupabase();
  if (!sb) return { created: false };
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const text = body?.trim() || null;
  if (!emoji && !text) {
    const { error } = await sb.from("qa_answer_replies").delete().eq("answer_id", answer.id).eq("user_id", uid);
    if (error) throw new Error(humanError(error.message));
    return { created: false };
  }
  const { data: before } = await sb.from("qa_answer_replies").select("id").eq("answer_id", answer.id).eq("user_id", uid).maybeSingle();
  const { error } = await sb.from("qa_answer_replies").upsert(
    { couple_id: coupleId, answer_id: answer.id, question_id: answer.question_id, user_id: uid, emoji: emoji || null, body: text },
    { onConflict: "answer_id,user_id" },
  );
  if (error) {
    if (replyTableMissing(error)) throw new Error("반응 기능을 준비하고 있어요. 잠시 후 다시 시도해 주세요.");
    throw new Error(humanError(error.message));
  }
  return { created: !before };
}

export function subscribeAnswerReplies(coupleId: string, onChange: () => void): () => void {
  return muxOn(coupleId, "qa_answer_replies", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 데이트 날짜 정하기 (date_polls · date_poll_picks, 2026-11-30 — README §10.31) ----------
 * 표가 아직 없으면 null — 화면은 칸을 숨긴다(습관과 같은 길). 정한 일정은 couple_events 에 정할 일의 id 로 만든다. */
const pollTableMissing = (e: { code?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205");
const POLL_COLS = "id,couple_id,title,note,days,at_time,created_by,chosen_day,event_id,closed_at,created_at";

/** 안 정한 것 전부 + 최근 7일 안에 정한 것, 고른 날까지. */
export async function listDatePolls(coupleId: string): Promise<DatePoll[] | null> {
  const sb = getSupabase();
  if (!sb) return [];
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data, error } = await sb
    .from("date_polls")
    .select(POLL_COLS)
    .eq("couple_id", coupleId)
    .or(`closed_at.is.null,closed_at.gte.${since}`)
    .order("created_at", { ascending: false })
    .limit(60);
  if (pollTableMissing(error)) return null;
  if (error) throw new Error(humanError(error.message));
  const polls = (data ?? []) as Omit<DatePoll, "picks">[];
  if (!polls.length) return [];
  const { data: picks, error: pe } = await sb
    .from("date_poll_picks")
    .select("poll_id,user_id,days")
    .eq("couple_id", coupleId)
    .in("poll_id", polls.map((p) => p.id));
  if (pe && !pollTableMissing(pe)) throw new Error(humanError(pe.message));
  const by = new Map<string, DatePoll["picks"]>();
  for (const r of (picks ?? []) as { poll_id: string; user_id: string; days: string[] }[]) {
    const m = by.get(r.poll_id) ?? {};
    m[r.user_id] = r.days ?? [];
    by.set(r.poll_id, m);
  }
  return polls.map((p) => ({ ...p, days: [...(p.days ?? [])].sort(), picks: by.get(p.id) ?? {} }));
}

/** 정할 일 만들기 — 만든 사람의 되는 날은 후보 전부로 같이 적는다. id 는 화면이 만든 uuid(재시도해도 한 줄). */
export async function createDatePoll(
  coupleId: string,
  poll: { id: string; title: string; note?: string | null; days: string[]; time?: string | null },
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const { error } = await sb.from("date_polls").insert({
    id: poll.id,
    couple_id: coupleId,
    title: poll.title.trim(),
    note: poll.note?.trim() || null,
    days: poll.days,
    at_time: normalizeEventTime(poll.time ?? undefined) ?? null,
    created_by: uid,
  });
  if (error && !duplicateKey(error)) {
    if (pollTableMissing(error)) throw new Error("날짜 정하기를 준비하고 있어요. 잠시 후 다시 시도해 주세요.");
    if (error.code === "PT422") throw new Error("아직 안 정한 것이 너무 많아요. 지난 것을 정하거나 지운 뒤 다시 올려 주세요.");
    throw new Error(humanError(error.message));
  }
  await saveDatePollPicks(coupleId, poll.id, poll.days);
}

/** 내 되는 날 — 사람마다 한 줄(upsert). 후보 밖의 날은 서버가 거절한다. */
export async function saveDatePollPicks(coupleId: string, pollId: string, days: string[]): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const { error } = await sb
    .from("date_poll_picks")
    .upsert({ poll_id: pollId, couple_id: coupleId, user_id: uid, days }, { onConflict: "poll_id,user_id" });
  if (error) throw new Error(humanError(error.message));
}

/** 정하기 — 아직 안 정한 것만 닫는다. 이미 정해졌으면 false(상대가 먼저 정했다). */
export async function closeDatePoll(pollId: string, day: string, eventId: string | null): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { data, error } = await sb
    .from("date_polls")
    .update({ chosen_day: day, event_id: eventId, closed_at: new Date().toISOString() })
    .eq("id", pollId)
    .is("closed_at", null)
    .select("id");
  if (error) throw new Error(humanError(error.message));
  return (data ?? []).length > 0;
}

export async function deleteDatePoll(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("date_polls").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
}

export function subscribeDatePolls(coupleId: string, onChange: () => void): () => void {
  const a = muxOn(coupleId, "date_polls", `couple_id=eq.${coupleId}`, () => onChange());
  const b = muxOn(coupleId, "date_poll_picks", `couple_id=eq.${coupleId}`, () => onChange());
  return () => {
    a();
    b();
  };
}

/* ---------- (삭제됨) 아케이드 · 순위판 · 부루마블 · 테트리스 ----------
 * 2026-08-06 사용자 요청으로 게임 탭을 **우리 섬 + 사냥** 둘만 남기고 정리했다.
 * 컴포넌트/엔진과 함께 이 데이터 계층도 지운다 — 한쪽만 지우면 아무도 안 부르는 코드가 남는다.
 * DB 표(game_*, board_*, tetris_results)는 한동안 그대로 뒀다가 2026-09-24 사용자 결정으로
 *   migrations/20260924000000_drop_old_game_tables.sql 로 내린다(되돌릴 수 없어 실행은 백업 후 사용자가).
 */
/* ---------- 우리 섬 (지속형 공유 세계) ---------- */

export type IslandRow = {
  couple_id: string;
  state: IslandState;
  version: number;
  updated_by: string | null;
};

/** 커플의 섬 상태. 없으면 null(아직 미생성). */
export async function getIsland(coupleId: string): Promise<IslandRow | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("couple_island")
    .select("couple_id, state, version, updated_by")
    .eq("couple_id", coupleId)
    .maybeSingle();
  if (error) throw new Error(humanError(error.message));
  return (data as IslandRow) ?? null;
}

/** 섬 생성(커플당 1개·멱등). 초기 state 는 클라(island.createIsland)가 구성. */
export async function createIsland(state: IslandState): Promise<IslandRow> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  await ensureAnonAuth();
  const { data, error } = await sb.rpc("island_create", { p_state: state });
  if (error) throw new Error(humanError(error.message));
  return data as IslandRow;
}

/** 액션 커밋(버전 낙관적 락). 충돌(stale · HTTP 409)은 호출부에서 재조회한다.
 *  ⚠ 서버는 충돌을 PT409 로 낸다 — 40001 이면 PostgREST 가 서버 안에서 끝없이 재시도한다(2026-09-27 장애). */
export async function commitIslandAction(
  version: number,
  state: IslandState,
): Promise<IslandRow> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  const sentAt = Date.now();
  const { data, error, status } = await sb.rpc("island_action", {
    p_expected_version: version,
    p_state: state,
  });
  // code 로 stale 판별 → 원본 유지. HTTP 상태도 붙인다 — 502 · 503(HTML 오류 페이지 · 코드 없음)을 '다시 보내기'로 가르게(islandsync.saveErrorKind)
  if (error) throw Object.assign(error, { status });
  // 서버가 저장한 시각(updated_at = now()) — 이 기기 시계의 어긋남을 잰다(시계가 틀린 폰 · islandsync.gameNow)
  noteServerClock((data as { updated_at?: unknown } | null)?.updated_at, sentAt, Date.now());
  return data as IslandRow;
}

/** 변경 알림 — 받은 행(payload)을 같이 넘긴다. 공유 섬 저장소(islandstore)가 버전을 보고 내 저장의 메아리를 거른다. */
export function subscribeIsland(coupleId: string, onChange: (p?: MuxPayload) => void): () => void {
  return muxOn(coupleId, "couple_island", `couple_id=eq.${coupleId}`, (p) => onChange(p));
}

/* 섬 행을 새로 받거나 저장할 때마다 알린다 — 공유 섬 저장소가 듣고 캐시를 갈아 끼운다.
   (낚시 · 수조 · 오늘 기록처럼 저장소를 안 쓰는 화면이 저장해도 다른 화면이 다시 받지 않게.)
   저장소가 이 파일을 부르고 이 파일은 저장소를 모른다 — 순환 import 없이 잇는 자리. */
type IslandRowListener = (coupleId: string | null, row: IslandRow) => void;
const islandRowListeners = new Set<IslandRowListener>();
export function onIslandRow(cb: IslandRowListener): () => void {
  islandRowListeners.add(cb);
  return () => islandRowListeners.delete(cb);
}
function emitIslandRow(coupleId: string | null, row: IslandRow | null): void {
  if (!row) return;
  islandRowListeners.forEach((cb) => {
    try {
      cb(coupleId, row);
    } catch {
      /* 듣는 쪽 하나가 던져도 저장은 끝난 것이다 */
    }
  });
}

/* ── 섬 저장소 라우팅 — 서버(커플) / 로컬(솔로) 단일 진입점 ──────────
 * [사용자 리포트 2026-08-12 "혼자서라도 할 수 있는게 있었으면"]
 * 화면(IslandGame/GameArcade/HomePet)은 이 셋만 부른다 —
 * coupleId 가 null 이면 localStorage 섬(soloisland)으로 간다. 저장소가 어디든
 * 엔진과 화면 코드는 같다(엔진이 순수라서 얻는 공짜). */

/** 섬 로드. 커플인데 서버 섬이 없고 **혼자 키우던 섬이 있으면 승격**한다 —
 *  연동했다고 알이 사라지면 그건 벌이다. 승격은 서버 생성이 확인된 뒤에만 로컬을 지운다. */
export async function loadIsland(coupleId: string | null): Promise<IslandRow | null> {
  const row = await loadIslandRow(coupleId);
  emitIslandRow(coupleId, row);
  return row;
}
/** ⚠ 진짜로 섬이 없을 때만 null — 네트워크 오류는 던진다. 예전엔 승격 실패 뒤 다시 읽기를 null 로 삼켜서
 *  '섬 없음'으로 보였고, 합치기는 그걸 믿고 끝난 판을 하트 없이 정산 완료로 넘겼다(2026-11-06 게임 리뷰). */
async function loadIslandRow(coupleId: string | null): Promise<IslandRow | null> {
  if (!coupleId) return getSoloIsland();
  const row = await getIsland(coupleId);
  if (row) return row;
  const solo = getSoloIsland();
  if (!solo) return null;
  try {
    const promoted = await createIsland(solo.state);
    /* ⚠ island_create 는 on conflict do nothing 뒤 SELECT 라 **경합에서도 성공**한다 —
       상대가 방금 만든 섬이 돌아올 수 있다. 그때 로컬을 지우면 승격 못 한 솔로 섬이
       사라진다. 정말 **내 insert 가 들어간 경우**에만 지운다: version 1 + updated_by 나
       + **state 가 방금 보낸 솔로 섬**(seed 대조). updated_by 만으론 같은 계정의 다른
       기기가 제 솔로 섬으로 먼저 만든 경우를 못 가른다 — 그때 지우면 이 기기의 섬이
       업로드된 적 없이 사라진다 [리뷰 2026-08-25]. */
    const uid = await ensureAnonAuth();
    if (
      promoted.version === 1 &&
      uid &&
      promoted.updated_by === uid &&
      promoted.state?.seed === solo.state.seed
    )
      clearSoloIsland();
    return promoted;
  } catch {
    // 진짜 실패(네트워크 등) — 서버를 다시 믿는다. 로컬은 보존(삭제보다 안전). 다시 읽기도 실패하면 던진다.
    return getIsland(coupleId);
  }
}

/** 섬 저장(액션 커밋). 서버는 낙관적 락(충돌 throw), 솔로는 경쟁자가 없어 그냥 저장.
 *  저장마다 새 표식을 상태 최상위 _saves 링에 넣는다(2026-11-11 리뷰) — 응답을 잃었을 때 다시 받은 상태에 그 표식이
 *  있으면 그 저장은 들어간 것이다. 확인이 필요한 쪽(섬 · 낚시)은 mark 를 먼저 만들어 넘기고, 나머지는 여기서 만든다. */
export async function saveIsland(
  coupleId: string | null,
  version: number,
  state: IslandState,
  mark: string = newSaveMark(),
): Promise<IslandRow> {
  const marked = withSaveMark(state, mark);
  const row = coupleId ? await commitIslandAction(version, marked) : saveSoloIsland(marked);
  emitIslandRow(coupleId, row);
  return row;
}

/** 섬 변경 구독 — 솔로는 저장 이벤트(같은 탭)를 듣는다. 상대는 없지만 **화면은 여럿**이라
 *  (홈 HomePet ↔ 게임 화면) 구독이 없으면 게임을 하고 돌아온 홈이 낡은 섬을 보여줬다. */
export function watchIsland(coupleId: string | null, onChange: (p?: MuxPayload) => void): () => void {
  if (!coupleId) {
    if (typeof window === "undefined") return () => {};
    const solo = () => onChange();
    window.addEventListener(SOLO_EVENT, solo);
    return () => window.removeEventListener(SOLO_EVENT, solo);
  }
  return subscribeIsland(coupleId, onChange);
}

/** 섬 생성 — 솔로는 로컬에 심는다. */
export async function createIslandFor(coupleId: string | null, state: IslandState): Promise<IslandRow> {
  const row = coupleId ? await createIsland(state) : saveSoloIsland(state);
  emitIslandRow(coupleId, row);
  return row;
}

/* ---------- 오늘의 기분 '오늘 어땠어?' (mood_checkins 복귀 — 2026-07-27) ---------- */
// 커플당 각자 1행 upsert(현재 상태). '오늘' 여부는 updated_at 로 판정(lib/moodPrompt.isTodayMood).
// 옛 무드 체크인의 재미 버전 — 테이블/RLS 는 그대로 재사용(라이브 잔존), realtime 발행 복원됨.

export type Mood = { user_id: string; emoji: string; note: string | null; updated_at: string };

export async function getMoods(coupleId: string): Promise<Mood[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("mood_checkins")
    .select("user_id,emoji,note,updated_at")
    .eq("couple_id", coupleId);
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as Mood[];
}

export async function setMyMood(coupleId: string, emoji: string, note: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  // unique(couple_id,user_id) PK — upsert 로 각자 1행 유지
  const { error } = await sb
    .from("mood_checkins")
    .upsert(
      { couple_id: coupleId, user_id: uid, emoji, note: note || null, updated_at: new Date().toISOString() },
      { onConflict: "couple_id,user_id" },
    );
  if (error) throw new Error(humanError(error.message));
}

export function subscribeMoods(coupleId: string, onChange: () => void): () => void {
  return muxOn(coupleId, "mood_checkins", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 데코북 (꾸민 일기) ---------- */

export type DecoSticker = { emoji: string };
export type DecoEntry = {
  id: string;
  entry_date: string;
  title: string | null;
  body: string | null;
  location: string | null;
  mood_emoji: string | null;
  bg: string | null;
  hashtags: string[];
  stickers: DecoSticker[];
  photo_paths: string[];
  /** 480px 썸네일(photo_paths 와 같은 순서). 2026-11-06 전 일기는 비어 있다 — 그땐 원본을 그린다. */
  thumb_paths: string[];
  /** 카드에 그릴 주소 — 썸네일이 있으면 썸네일, 없으면 원본(144px 칸에 1280px 원본을 받던 것). */
  photo_urls: string[];
  /** 2026-11-05 사용자 결정으로 일기는 전부 'shared'(둘이 함께 본다). 칸은 옛 앱 호환으로 남는다. */
  visibility: string;
  /** 마지막으로 고친 시각(트리거가 채운다) — 고친 일기 초안이 더 새 글을 덮지 않게 비교한다. */
  updated_at?: string | null;
  /** 저장할 때 붙인 오늘 날씨 한 줄(도시 단위). 옛 일기 · 캐시가 없던 날은 null. */
  weather?: string | null;
  created_by: string;
  created_at: string;
};

/** 일기 입력. ⚠ 공개 범위는 없다 — 일기는 둘이 함께 보는 것만 남았고(2026-11-05), DB 트리거가 'shared' 로 고정한다. */
export type DecoInput = {
  entry_date: string;
  title: string;
  body: string;
  location: string;
  mood_emoji: string;
  bg: string;
  hashtags: string[];
  stickers: DecoSticker[];
  weather?: string | null;
};

/** 고치려던 일기가 다른 기기에서 **지워졌을 때**(0행 + 다시 읽어도 없음) — 화면은 글을 '새 일기' 초안으로 옮긴다. */
export class DiaryGoneError extends Error {
  constructor() {
    super("다른 기기에서 이 일기를 지웠어요. 쓰던 글은 '일기 쓰기' 초안으로 옮겨 둘게요.");
    this.name = "DiaryGoneError";
  }
}

/** 고치려던 일기를 다른 기기(같은 작성자의 다른 폰 포함)가 먼저 고쳤을 때 — 덮어쓰지 않는다. latest = 지금 서버의 글. */
export class DiaryConflictError extends Error {
  latest: DecoEntry;
  constructor(latest: DecoEntry) {
    super("다른 기기에서 이 일기를 먼저 고쳤어요. 쓰던 글은 그대로 두었어요.");
    this.name = "DiaryConflictError";
    this.latest = latest;
  }
}

/** 저장을 기다리다 시간이 다 됐을 때 — 서버에 들어갔는지 모른다. 사진은 지우지 않고(행이 늦게 들어갈 수 있다),
 *  같은 id 로 다시 보내면 23505 → 내 행 확인 → 지금 글로 고친다(두 편이 되지 않는다). */
export class DiarySaveTimeoutError extends Error {
  constructor() {
    super("연결이 느려 저장이 끝났는지 확인하지 못했어요. 쓰던 글은 초안으로 남겨 뒀어요 — 다시 눌러도 두 편이 되지 않아요.");
    this.name = "DiarySaveTimeoutError";
  }
}

/** 일기 저장의 한 단계를 기다린다(withTimeout — 로그 · 사진첩과 같은 것). 시간이 다 되면 DiarySaveTimeoutError.
 *  ⚠ withTimeout 은 요청을 끊지 않는다 — 늦게 끝난 결과는 onLate 로만 받는다(늦게 올라온 사진 치우기). */
async function diaryStep<T>(p: PromiseLike<T>, ms: number = DIARY_SAVE_TIMEOUT_MS, onLate?: (v: T) => void): Promise<T> {
  try {
    return await withTimeout(Promise.resolve(p), ms, onLate);
  } catch (e) {
    if (e instanceof Error && e.message === "upload-timeout") throw new DiarySaveTimeoutError();
    throw e;
  }
}

const DECO_COLS_BASE = "id,entry_date,title,body,location,mood_emoji,bg,hashtags,stickers,photo_paths,visibility,created_by,created_at";
// 새 칸(20261106000000_diary_review.sql). 앱과 migration 이 같은 push 로 나가지만 적용에 1분쯤 걸린다 —
// 그 사이 '없는 칸' 오류가 나면 옛 칸만으로 다시 읽는다(목록이 통째로 실패하지 않게).
const DECO_COLS = `${DECO_COLS_BASE},thumb_paths,updated_at,weather`;
const missingColumn = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|Could not find the/i.test(e.message ?? ""));

type DecoRow = Omit<DecoEntry, "photo_urls" | "thumb_paths"> & { thumb_paths?: string[] | null };

/** 카드에 그릴 경로 — 썸네일이 있으면 그것, 없으면 원본(옛 일기). */
export function decoDisplayPaths(e: { photo_paths: string[]; thumb_paths?: string[] | null }): string[] {
  return e.photo_paths.map((p, i) => e.thumb_paths?.[i] || p);
}

async function hydrateDeco(rows: DecoRow[]): Promise<DecoEntry[]> {
  const norm = rows.map((r) => ({
    ...r,
    hashtags: r.hashtags ?? [],
    stickers: (r.stickers ?? []) as DecoSticker[],
    photo_paths: r.photo_paths ?? [],
    thumb_paths: r.thumb_paths ?? [],
  }));
  // 썸네일만 서명한다 — 원본은 내보내기 · 수정 미리보기 때만(서명 수가 절반, 받는 바이트는 1/7)
  const urls = await signPaths(norm.flatMap((r) => decoDisplayPaths(r))); // 서명 URL 캐시 재사용
  // 썸네일 서명이 안 되면(파일이 없다 — 정리됐거나 업로드 실패) 그 사진만 원본으로 — 빈 칸보다 무거운 사진이 낫다
  const missing = norm.flatMap((r) => r.photo_paths.filter((p, i) => r.thumb_paths[i] && !urls[r.thumb_paths[i]]));
  const orig = missing.length ? await signPaths(missing) : {};
  return norm.map((r) => ({
    ...r,
    // photo_paths 와 같은 자리(못 받은 칸은 '') — 거르는 건 그릴 때만(visiblePhotoUrls). 걸러 버리면 두 번째 사진이
    // 첫 자리로 당겨져 편집기가 다른 사진을 보여 주고, '빼기'가 살아 있는 파일을 지웠다(2026-11-11).
    photo_urls: alignedPhotoUrls(r.photo_paths, r.thumb_paths, urls, orig),
  }));
}

export async function listDecoEntries(coupleId: string): Promise<DecoEntry[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const run = (cols: string, from: number, to: number) =>
    sb
      .from("deco_entries")
      // 쓰는 컬럼만(couple_id 제외) — 본문·스티커가 커질수록 * 의 낭비가 커진다
      .select(cols)
      .eq("couple_id", coupleId)
      // 같은 일기날짜(둘이 같은 날 씀) 안에선 '작성 시각' 역순 — 2차 정렬이 없으면
      // DB 임의 순서라 늦게 쓴 글이 작성자에 따라 아래로 깔리는 문제(2026-07-02 리포트)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      // 쪽 경계에서 겹치거나 빠지지 않게 마지막 순서는 id(2026-11-09)
      .order("id", { ascending: false })
      .range(from, to);
  // 1000행 상한(2026-11-09) — 둘이 매일 쓰면 1년 반 남짓에 1000편을 넘어 옛 일기가 조용히 빠졌다. 쪽으로 끝까지 받는다.
  let cols = DECO_COLS;
  const rows = await fetchAllPages(async (from, to) => {
    let { data, error } = await run(cols, from, to);
    if (missingColumn(error) && cols !== DECO_COLS_BASE) {
      cols = DECO_COLS_BASE;
      ({ data, error } = await run(cols, from, to));
    }
    if (error) throw new Error(humanError(error.message));
    return (data ?? []) as unknown as DecoRow[];
  });
  return hydrateDeco(rows);
}

/** 일기 한 편 — 실시간으로 한 행이 바뀌었을 때 그 행만 다시 읽는다(197편 통째 재조회 대신).
 *  null = 없어졌거나 이제 볼 수 없다(목록에서 뺀다). */
export async function getDecoEntry(id: string): Promise<DecoEntry | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const run = (cols: string) => sb.from("deco_entries").select(cols).eq("id", id).maybeSingle();
  let { data, error } = await run(DECO_COLS);
  if (missingColumn(error)) ({ data, error } = await run(DECO_COLS_BASE));
  if (error) throw new Error(humanError(error.message));
  if (!data) return null;
  return (await hydrateDeco([data as unknown as DecoRow]))[0] ?? null;
}

/** 원본 사진 주소(내보내기 · 수정 미리보기용). 캐시를 비우지 않는다 — resignPaths 와 다르다. */
export async function signDecoOriginals(paths: string[]): Promise<Record<string, string>> {
  return signPaths(paths);
}

const uploadExists = (e: { message?: string; statusCode?: string | number } | null) =>
  !!e && (String(e.statusCode ?? "") === "409" || /already exists|duplicate/i.test(e.message ?? ""));

/** 사진을 치운다(best-effort — 실패하면 media-gc 가 24시간 뒤 수거). 서명 캐시도 같이 비운다. */
function dropDecoFiles(paths: string[]) {
  const sb = getSupabase();
  if (!sb || !paths.length) return;
  sb.storage
    .from(PHOTO_BUCKET)
    .remove(paths)
    .then(() => paths.forEach((p) => _urlCache.delete(p)))
    .catch(() => {});
}

/** 일기 사진 올리기 — 사진첩과 같은 preparePhoto(1280 원본 + 480px 썸네일 · 위치 정보 없음).
 *  [2026-11-11] 이름 줄기(stem)는 **시도마다 다르다**(diaryPhotoStem). 예전엔 새 일기 id 로 고정해 다시 고른 사진이
 *  '이미 있다'로 처리돼 첫 사진이 남았다. 한 장마다 시간 제한(DIARY_PHOTO_TIMEOUT_MS) — 늦게 올라온 파일은 onLate 로 치운다.
 *  이 단계의 실패는 아직 행을 쓰기 전이라 이번에 올린 것(fresh)을 지워도 안전하다.
 *  ⚠ 이름은 반드시 '<커플>/deco-' 로 시작한다 — 비밀일기 가드(deco_photo_blocked) · 미디어 GC 가 이 접두사를 본다. */
async function uploadDecoPhotos(
  coupleId: string,
  stem: string,
  files: File[],
): Promise<{ paths: string[]; thumbs: string[]; fresh: string[] }> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  const paths: string[] = [];
  const thumbs: string[] = [];
  const fresh: string[] = []; // 이번에 새로 올린 것(실패하면 이것만 치운다)
  const extOf = (f: File) => (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const lateDrop = (p: string) => (r: { error: unknown }) => {
    if (!r.error) dropDecoFiles([p]); // 시간이 지나 버린 뒤에 올라온 파일 — 아무 행도 가리키지 않는다
  };
  try {
    for (const [i, raw] of files.slice(0, 2).entries()) {
      // 사진첩과 같은 준비(preparePhoto) — 한 번만 디코드하고, 다시 그린 바이트만 올린다(위치 정보 GPS 가 남은 원본을 그대로 올리던 폴백이 없다).
      // 못 읽는 형식(HEIC 등)은 한국어 안내로 막는다.
      const prep = await preparePhoto(raw);
      const f = prep.full, th: File | null = prep.thumb;
      const p = `${coupleId}/deco-${stem}-${i}.${extOf(f)}`;
      const { error: upErr } = await diaryStep(
        sb.storage.from(PHOTO_BUCKET).upload(p, f, { upsert: false, contentType: f.type || undefined }),
        DIARY_PHOTO_TIMEOUT_MS,
        lateDrop(p),
      );
      if (upErr && !uploadExists(upErr)) throw new Error("사진 업로드 실패: " + upErr.message);
      if (!upErr) fresh.push(p);
      paths.push(p);
      // 썸네일 실패(시간 초과 포함)는 치명적이지 않다 — 그 사진만 원본을 그린다(빈 칸 대신 '' 를 두어 순서를 맞춘다)
      let t = "";
      if (th) {
        const tp = `${coupleId}/deco-${stem}-${i}.thumb.${extOf(th)}`;
        const res = await diaryStep(
          sb.storage.from(PHOTO_BUCKET).upload(tp, th, { upsert: false, contentType: th.type || undefined }),
          DIARY_PHOTO_TIMEOUT_MS,
          lateDrop(tp),
        ).catch(() => null);
        if (res && (!res.error || uploadExists(res.error))) {
          t = tp;
          if (!res.error) fresh.push(tp);
        }
      }
      thumbs.push(t);
    }
  } catch (e) {
    dropDecoFiles(fresh);
    throw e;
  }
  return { paths, thumbs, fresh };
}

/** 같은 id 의 새 일기 저장 시도 번호 — 저장 중에 닫고 다시 열어 저장하면 두 시도가 함께 돈다.
 *  늦게 끝난 옛 시도가 23505 를 받아 새 시도의 글을 옛 글로 덮지 않게, 23505 갈래에서 '지금 시도가 최신인가'를 본다. */
const decoAttempts = new Map<string, number>();

/** 새 일기. id 는 **화면이 정한 uuid**(편집기를 열 때 한 번 만들어 초안에도 남긴다). 돌려주는 값 = 실제로 저장된 id(푸시가 가리킬 곳).
 *  [2026-11-06] 응답을 잃고 다시 누르면 같은 일기가 두 편 생겼다 — 같은 id 로 다시 보내 unique 위반이면 같은 일기다.
 *  [2026-11-11] 그런데 23505 를 '이미 저장됨'으로 끝내 그 사이 고친 글이 버려졌다. 이제 23505 면 행을 읽어
 *   · 내 행이고 오늘 일기면 **지금 글로 고친다**(사진: 이번에 고른 게 있으면 바꾸고, 없으면 있던 사진을 남긴다)
 *   · 남의 행이거나 지난 날 일기(어제 초안의 id)면 새 id 로 넣는다 — 오늘 글이 어제 일기를 덮거나 사라지지 않게.
 *  오류 코드가 없는 실패(연결 끊김)는 행이 들어갔는지 먼저 본다 — 사진은 **서버가 분명히 거절했을 때만** 지운다.
 *  시간 초과(DiarySaveTimeoutError)도 사진을 지우지 않는다(행이 늦게 들어갈 수 있다). */
export async function addDecoEntry(
  coupleId: string,
  input: DecoInput,
  files: File[],
  id: string = crypto.randomUUID(),
): Promise<string> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const attempt = (decoAttempts.get(id) ?? 0) + 1;
  decoAttempts.set(id, attempt);
  const { paths, thumbs, fresh } = await uploadDecoPhotos(coupleId, diaryPhotoStem(id), files);
  // 일기는 **오늘만** — 소급 작성 금지(2026-07-28). UI 가 오늘로 고정하지만,
  // 자정을 넘긴 채 열려 있던 화면/오래된 캐시가 어제 날짜를 보내는 것까지 여기서 막는다.
  // ⚠ KST 고정(kstDate) — 기기 시간대를 따르면 여행/시간대 오설정에서 둘의 '오늘'이 갈려
  // 같은 날 쓴 일기가 다른 날짜로 갈라진다(앱의 날짜 규칙은 전부 KST).
  const todayISO = kstDate(Date.now());
  const content = {
    title: input.title || null,
    body: input.body || null,
    location: input.location || null,
    mood_emoji: input.mood_emoji || null,
    bg: input.bg || null,
    hashtags: input.hashtags,
    stickers: input.stickers,
  };
  const insertAs = async (rowId: string) => {
    const base = {
      id: rowId,
      couple_id: coupleId,
      entry_date: todayISO,
      ...content,
      photo_paths: paths,
    };
    let { error } = await diaryStep(
      sb.from("deco_entries").insert({ ...base, thumb_paths: thumbs.some(Boolean) ? thumbs : null, weather: input.weather || null }),
    );
    if (missingColumn(error)) ({ error } = await diaryStep(sb.from("deco_entries").insert(base))); // migration 적용 전 1분
    return error;
  };
  let rowId = id;
  let error = await insertAs(rowId);
  if (isDuplicateKey(error)) {
    // 응답을 잃은 첫 시도가 이미 들어갔다 — 내 오늘 일기인지 보고 지금 글로 고친다
    const cur = await diaryStep(getDecoEntry(rowId));
    if (cur && cur.created_by === uid && decoAttempts.get(id) !== attempt) {
      // 더 새 시도(다시 연 편집기)가 같은 일기를 맡았다 — 옛 글로 덮지 않고, 이번 사진만 치운다
      dropDecoFiles(fresh);
      return rowId;
    }
    if (cur && cur.created_by === uid && cur.entry_date === todayISO) {
      const plan = retryPhotoPlan(cur, { paths, thumbs });
      const patch = { ...content, photo_paths: plan.photo_paths };
      const run = (full: boolean) =>
        sb
          .from("deco_entries")
          .update(full ? { ...patch, thumb_paths: plan.thumb_paths.some(Boolean) ? plan.thumb_paths : null, weather: input.weather || null } : patch)
          .eq("id", rowId)
          .eq("created_by", uid)
          .select("id")
          .maybeSingle();
      let { data, error: upErr } = await diaryStep(run(true));
      if (missingColumn(upErr)) ({ data, error: upErr } = await diaryStep(run(false)));
      if (upErr) {
        if (isDefiniteRejection(upErr)) dropDecoFiles(fresh);
        throw new Error(humanError(upErr.message));
      }
      if (!data) {
        dropDecoFiles(fresh); // 0행 = 새 사진을 가리키는 행이 없다(그 사이 지워졌다)
        throw new DiaryGoneError();
      }
      dropDecoFiles(plan.gone); // 바꾼 뒤에만 — 첫 시도의 사진 중 더는 안 쓰는 것
      return rowId;
    }
    // 남의 행 · 지난 날 일기의 id(어제 초안) — 오늘 글은 새 id 로 따로 남긴다
    rowId = crypto.randomUUID();
    error = await insertAs(rowId);
  }
  if (error) {
    if (isDefiniteRejection(error)) {
      // 서버가 분명히 거절했다 → 이번에 올린 사진은 고아 파일 → 정리(deletePhoto 등과 동일 룰)
      dropDecoFiles(fresh);
      throw new Error(humanError(error.message));
    }
    // 연결 끊김 — 행이 들어갔을 수 있다. 들어갔으면 성공, 모르거나 없으면 사진은 남긴다(행이 늦게 들어가면 깨진 사진이 된다)
    const landed = await diaryStep(getDecoEntry(rowId)).catch(() => undefined);
    if (landed && landed.created_by === uid) return rowId;
    throw new Error(humanError(error.message));
  }
  return rowId;
}

/** 저장 뒤 버전 — updated_at 이 undefined 면 버전을 모른다(칸이 없는 옛 DB). latest 는 다시 읽은 행(응답을 잃은 내 저장이었을 때). */
export type DecoWrite = { updated_at: string | null | undefined; latest: DecoEntry | null };
/** 화면이 연 때의 버전 — updated_at 그대로(raw 문자열 · 아직 안 고친 일기는 null). */
export type DecoVersion = { updated_at?: string | null };

/** 일기 수정 — 본문/기분/배경/스티커/태그. RLS `deco_update` 가 **작성자 본인**만 허용.
 *  ⚠ entry_date 는 절대 바꾸지 않는다: 일기는 '그날의 기록'이고, 오늘만 쓰기(소급 금지) 규칙과
 *  수정을 통한 날짜 이동이 충돌하면 규칙이 무의미해진다. 사진은 updateDecoPhotos 가 따로 맡는다.
 *  [2026-11-11] 버전 확인 — 화면이 연 때의 updated_at 과 같을 때만 고친다(같은 사람의 두 기기가 서로 덮던 것).
 *  0행이면 다시 읽어 가른다: 없음 = DiaryGoneError(지워짐) · 이미 이 글 = 응답을 잃은 내 저장(성공) · 다름 = DiaryConflictError. */
export async function updateDecoEntry(
  id: string,
  patch: Omit<DecoInput, "entry_date" | "weather">,
  expect?: DecoVersion,
): Promise<DecoWrite> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  const run = (versioned: boolean) => {
    let q = sb
      .from("deco_entries")
      .update({
        title: patch.title || null,
        body: patch.body || null,
        location: patch.location || null,
        mood_emoji: patch.mood_emoji || null,
        bg: patch.bg,
        hashtags: patch.hashtags,
        stickers: patch.stickers,
      })
      .eq("id", id);
    if (versioned && expect) q = expect.updated_at ? q.eq("updated_at", expect.updated_at) : q.is("updated_at", null);
    return q.select(versioned ? "id,updated_at" : "id").maybeSingle();
  };
  let versioned = !!expect;
  let { data, error } = await diaryStep(run(versioned));
  if (versioned && missingColumn(error)) {
    versioned = false; // updated_at 칸이 아직 없는 DB — 예전처럼(버전 없이)
    ({ data, error } = await diaryStep(run(false)));
  }
  if (error) throw new Error(humanError(error.message));
  if (data) return { updated_at: versioned ? ((data as { updated_at?: string | null }).updated_at ?? null) : undefined, latest: null };
  const cur = await diaryStep(getDecoEntry(id));
  if (!cur) throw new DiaryGoneError();
  if (sameDiaryContent(cur, patch)) return { updated_at: cur.updated_at ?? null, latest: cur };
  throw new DiaryConflictError(cur);
}

/** 고친 일기의 사진 [F5] — 남길 사진(원본 경로 순서대로) + 새로 고른 파일. 합쳐 최대 2장.
 *  새 파일을 먼저 올리고 행을 바꾼 뒤, 빠진 옛 파일을 치운다(best-effort — 실패하면 media-gc 가 수거).
 *  [2026-11-11] 버전 확인(updateDecoEntry 가 돌려준 버전) · 새로 올린 파일은 **분명히 반영 안 됐을 때만** 지운다
 *  (0행 · 서버 거절). 연결이 끊기면 행을 다시 읽어 이미 들어갔으면 성공, 모르면 파일을 남긴다(media-gc). */
export async function updateDecoPhotos(
  coupleId: string,
  entry: { id: string; photo_paths: string[]; thumb_paths: string[] },
  keep: string[],
  add: File[],
  expect?: DecoVersion,
): Promise<DecoWrite> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  const kept = entry.photo_paths
    .map((p, i) => ({ p, t: entry.thumb_paths[i] ?? "" }))
    .filter((x) => keep.includes(x.p))
    .slice(0, 2);
  const room = Math.max(0, 2 - kept.length);
  // 고칠 때는 매번 다른 이름 — 같은 이름을 다시 쓰면 방금 지운 파일의 캐시된 주소가 새 사진처럼 보인다
  const up = room && add.length
    ? await uploadDecoPhotos(coupleId, diaryPhotoStem(entry.id), add.slice(0, room))
    : { paths: [], thumbs: [], fresh: [] as string[] };
  const photo_paths = [...kept.map((x) => x.p), ...up.paths];
  const thumb_paths = [...kept.map((x) => x.t), ...up.thumbs];
  const versioned = !!expect && expect.updated_at !== undefined;
  const run = () => {
    let q = sb
      .from("deco_entries")
      .update({ photo_paths, thumb_paths: thumb_paths.some(Boolean) ? thumb_paths : null })
      .eq("id", entry.id);
    if (versioned) q = expect!.updated_at ? q.eq("updated_at", expect!.updated_at) : q.is("updated_at", null);
    return q.select(versioned ? "id,updated_at" : "id").maybeSingle();
  };
  const { data, error } = await diaryStep(run());
  let version: string | null | undefined = versioned ? ((data as { updated_at?: string | null } | null)?.updated_at ?? null) : undefined;
  if (error) {
    if (isDefiniteRejection(error)) {
      dropDecoFiles(up.fresh);
      throw new Error(humanError(error.message));
    }
    const cur = await diaryStep(getDecoEntry(entry.id)).catch(() => undefined);
    if (!cur || !samePaths(cur.photo_paths, photo_paths)) throw new Error(humanError(error.message));
    version = cur.updated_at ?? null; // 응답만 잃었다 — 들어갔다
  } else if (!data) {
    dropDecoFiles(up.fresh); // 0행 = 새 파일을 가리키는 행이 없다
    const cur = await diaryStep(getDecoEntry(entry.id));
    if (!cur) throw new DiaryGoneError();
    throw new DiaryConflictError(cur);
  }
  const gone = entry.photo_paths
    .map((p, i) => [p, entry.thumb_paths[i]])
    .filter(([p]) => !keep.includes(p!))
    .flat()
    .filter((x): x is string => !!x);
  dropDecoFiles(gone);
  return { updated_at: version, latest: null };
}

export async function deleteDecoEntry(
  id: string,
  photoPaths: string[],
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  // DB-first: Storage 먼저 지우면 DB delete 실패 시 '사진 깨진 일기 row' 가 남는다.
  // (deletePhoto/deleteCoupleLog 와 동일 룰 — 고아 storage 파일이 깨진 row 보다 낫다.)
  const { error } = await sb.from("deco_entries").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
  if (photoPaths.length) {
    sb.storage
      .from(PHOTO_BUCKET)
      .remove(photoPaths)
      .then(() => photoPaths.forEach((p) => _urlCache.delete(p)))
      .catch(() => {}); // best-effort — 실패해도 row 는 이미 삭제됨
  }
}

/** 캘린더 표시용 경량 일기 마커 (사진 서명 없음 — 날짜/제목/기분/작성자만).
 *  RLS 가 비밀일기(private)를 작성자에게만 반환하므로 캘린더에도 새지 않음. */
export type DiaryMark = {
  id: string;
  entry_date: string;
  title: string | null;
  mood_emoji: string | null;
  created_by: string;
};

export async function listDiaryMarks(coupleId: string): Promise<DiaryMark[]> {
  const sb = getSupabase();
  if (!sb) return [];
  // 1000행 상한(2026-11-09) — 달력의 일기 표시가 1000편을 넘으면 최근 일기부터 빠졌다(오름차순이라 뒤가 잘린다). 쪽으로 끝까지.
  return fetchAllPages(async (from, to) => {
    const { data, error } = await sb
      .from("deco_entries")
      .select("id,entry_date,title,mood_emoji,created_by")
      .eq("couple_id", coupleId)
      .order("entry_date")
      .order("id")
      .range(from, to);
    if (error) throw new Error(humanError(error.message));
    return (data ?? []) as DiaryMark[];
  });
}

export function subscribeDeco(
  coupleId: string,
  onChange: (p: MuxPayload) => void,
  _key = "deco", // (구) 채널명 충돌 방지용 — 다중화 후엔 불필요, 호출부 호환용으로만 유지
): () => void {
  void _key; // 하위호환 파라미터 소비(다중화 후 미사용)
  // 신호(payload)를 넘긴다 — 일기장은 바뀐 그 한 편만 다시 읽는다(인자를 안 받는 옛 호출부도 그대로 돈다)
  return muxOn(coupleId, "deco_entries", `couple_id=eq.${coupleId}`, (p) => onChange(p));
}

/* ---------- 커플 버킷리스트 (couple_bucket) ---------- */

export type Bucket = {
  id: string;
  title: string;
  category: string;
  done: boolean;
  done_at: string | null;
  created_by: string;
  created_at: string;
};

/** 버킷 목록 (최신순). */
export async function listBucket(coupleId: string): Promise<Bucket[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("couple_bucket")
    .select("*")
    .eq("couple_id", coupleId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as Bucket[];
}

/** 버킷 항목 추가.
 *  [2026-11-11] id 는 화면이 만든 uuid 다(재시도해도 같은 id — addCoupleEvent 와 같은 규칙). 예전엔 서버 기본값이라
 *  응답을 잃고(끊김) 다시 누르면 같은 항목이 두 줄 생겼다. 같은 id 의 unique 위반(23505)은 첫 요청이 이미 넣은 것이라 성공. */
export async function addBucket(
  coupleId: string,
  title: string,
  category: string,
  id?: string,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("서버에 연결되지 않았어요. 연결을 확인한 뒤 다시 시도해 주세요.");
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const clientId = isUuid(id) ? id.toLowerCase() : null;
  const { data, error } = await sb
    .from("couple_bucket")
    .insert({ ...(clientId ? { id: clientId } : {}), couple_id: coupleId, title, category }).select("id").single();
  if (clientId && duplicateKey(error)) return;
  if (error) throw new Error(humanError(error.message));
  if (!data) throw new Error("추가 결과를 확인하지 못했어요. 목록을 다시 확인해 주세요.");
}

/** 완료/미완료 토글. */
export async function setBucketDone(id: string, done: boolean): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("서버에 연결되지 않았어요. 다시 시도해 주세요.");
  const { data, error } = await sb
    .from("couple_bucket")
    .update({ done, done_at: done ? new Date().toISOString() : null })
    .eq("id", id).select("id").maybeSingle();
  if (error) throw new Error(humanError(error.message));
  if (!data) throw new Error("항목이 바뀌었거나 수정할 수 없어요. 목록을 다시 불러와 주세요.");
}

/** 버킷 항목 삭제. */
export async function deleteBucket(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("서버에 연결되지 않았어요. 다시 시도해 주세요.");
  const { data, error } = await sb.from("couple_bucket").delete().eq("id", id).select("id").maybeSingle();
  if (error) throw new Error(humanError(error.message));
  if (!data) throw new Error("항목이 바뀌었거나 삭제할 수 없어요. 목록을 다시 불러와 주세요.");
}

/** 버킷 실시간 구독 (추가/완료/삭제 시 콜백). */
export function subscribeBucket(coupleId: string, onChange: () => void): () => void {
  return muxOn(coupleId, "couple_bucket", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 같이 하는 습관 (couple_habits · habit_checkins, 2026-11-13 — README §10.27) ----------
 * 화면은 lib/habitstore 하나만 본다(홈 카드 · 계획 › 습관이 같은 저장소 · 같은 재시도 줄).
 * 오류는 code 를 달고 던진다 — 저장소가 saveErrorKind 로 '길 위의 오류(다시 보낸다)'와 '서버가 거절(버린다)'을 가른다. */

/** 표가 아직 없다(migration 이 운영에 오르기 전 1분) — 화면은 습관 칸을 숨긴다. */
export const HABITS_MISSING = "habits-missing";
const habitTableMissing = (e: { code?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205");
function habitError(error: { code?: string; message: string }): Error {
  if (habitTableMissing(error)) return Object.assign(new Error(HABITS_MISSING), { code: HABITS_MISSING });
  return Object.assign(new Error(humanError(error.message)), { code: error.code ?? "" });
}
function habitClient() {
  const sb = getSupabase();
  if (!sb) throw Object.assign(new Error("서버에 연결되지 않았어요. 연결을 확인한 뒤 다시 시도해 주세요."), { code: "" });
  return sb;
}

export async function listHabits(coupleId: string): Promise<Habit[]> {
  const sb = habitClient();
  const { data, error } = await sb.from("couple_habits").select("*").eq("couple_id", coupleId)
    .order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) throw habitError(error);
  return (data ?? []) as Habit[];
}

/** 체크한 줄(done) 전부 — 연속 기록을 창으로 자르지 않으려고 끝까지 받는다(1000행 상한 → fetchAllPages, 순서 끝은 열쇠). */
export async function listHabitCheckins(coupleId: string): Promise<HabitCheckin[]> {
  const sb = habitClient();
  return fetchAllPages(async (from, to) => {
    const { data, error } = await sb.from("habit_checkins").select("habit_id,user_id,day,done")
      .eq("couple_id", coupleId).eq("done", true)
      .order("day", { ascending: true }).order("habit_id", { ascending: true }).order("user_id", { ascending: true })
      .range(from, to);
    if (error) throw habitError(error);
    return (data ?? []) as HabitCheckin[];
  }, 1000, 200);
}

/** 그 날의 체크를 서버에서 새로 — 하트는 낙관적 화면이 아니라 이 값으로만 정산한다. */
export async function habitCheckinsOn(coupleId: string, day: string): Promise<HabitCheckin[]> {
  const sb = habitClient();
  const { data, error } = await sb.from("habit_checkins").select("habit_id,user_id,day,done")
    .eq("couple_id", coupleId).eq("day", day).eq("done", true);
  if (error) throw habitError(error);
  return (data ?? []) as HabitCheckin[];
}

export type HabitInput = Pick<Habit, "name" | "icon" | "target_kind" | "target_count" | "mode">;

/** 습관 추가 — id 는 화면이 만든 uuid(응답을 잃고 다시 눌러도 같은 줄, 23505 = 이미 들어감). */
export async function addHabit(coupleId: string, input: HabitInput, id: string): Promise<void> {
  const sb = habitClient();
  const uid = await ensureAnonAuth();
  if (!uid) throw Object.assign(new Error("로그인이 필요해요."), { code: "PT401" });
  const { error } = await sb.from("couple_habits").insert({ id: id.toLowerCase(), couple_id: coupleId, created_by: uid, ...input });
  if (duplicateKey(error)) return;
  if (error) throw habitError(error);
}

export async function updateHabit(id: string, input: HabitInput): Promise<void> {
  const sb = habitClient();
  const { data, error } = await sb.from("couple_habits").update(input).eq("id", id).select("id").maybeSingle();
  if (error) throw habitError(error);
  if (!data) throw Object.assign(new Error("습관이 지워졌거나 고칠 수 없어요. 목록을 다시 불러올게요."), { code: "PGRST116" });
}

export async function deleteHabit(id: string): Promise<void> {
  const sb = habitClient();
  const { error } = await sb.from("couple_habits").delete().eq("id", id);
  if (error) throw habitError(error);
}

/** 내 체크 · 되돌리기 — 같은 열쇠(습관 · 나 · 날)에 upsert 라 몇 번을 다시 보내도 결과가 같다. */
export async function setHabitCheck(coupleId: string, habitId: string, day: string, done: boolean): Promise<void> {
  const sb = habitClient();
  const uid = await ensureAnonAuth();
  if (!uid) throw Object.assign(new Error("로그인이 필요해요."), { code: "PT401" });
  const { error } = await sb.from("habit_checkins")
    .upsert({ habit_id: habitId, couple_id: coupleId, user_id: uid, day, done }, { onConflict: "habit_id,user_id,day" });
  if (error) throw habitError(error);
}

/** 습관 · 체크 실시간 — 상대의 체크(INSERT · UPDATE)와 습관 추가 · 고침 · 지움. resync 는 둘 다에 온다. */
export function subscribeHabits(coupleId: string, onChange: (table: "couple_habits" | "habit_checkins", p: MuxPayload) => void): () => void {
  const a = muxOn(coupleId, "couple_habits", `couple_id=eq.${coupleId}`, (p) => onChange("couple_habits", p));
  const b = muxOn(coupleId, "habit_checkins", `couple_id=eq.${coupleId}`, (p) => onChange("habit_checkins", p));
  return () => {
    a();
    b();
  };
}

/* ---------- 일기 반응(이모지) + 댓글 ---------- */

export type Reaction = {
  id: string;
  entry_id: string;
  emoji: string;
  created_by: string;
};
export type Comment = {
  id: string;
  entry_id: string;
  body: string;
  created_by: string;
  created_at: string;
};

/** 커플의 모든 일기 반응 (엔트리별 그룹은 클라에서).
 *  ⚠ 1000행 상한(2026-11-13) — 한 번에 받으면 PostgREST 가 1000줄에서 아무 말 없이 잘랐다(반응 1,088개). 잘린 반응은 화면에 안 보여
 *  다시 누르면 저장은 409(이미 있음)인데 푸시는 나갔다 — "반응이 저장이 안 되고 푸시만 계속 간다". 쪽으로 끝까지 받는다. */
export async function listReactions(coupleId: string): Promise<Reaction[]> {
  const sb = getSupabase();
  if (!sb) return [];
  return fetchAllPages(async (from, to) => {
    const { data, error } = await sb
      .from("entry_reactions")
      .select("id,entry_id,emoji,created_by")
      .eq("couple_id", coupleId)
      .order("created_at")
      .order("id")
      .range(from, to);
    if (error) throw new Error(humanError(error.message));
    return (data ?? []) as Reaction[];
  });
}

/** 커플의 모든 일기 댓글 (오래된 순). */
export async function listComments(coupleId: string): Promise<Comment[]> {
  const sb = getSupabase();
  if (!sb) return [];
  // 반응과 같은 1000행 상한 — 댓글도 쪽으로 끝까지(지금 397개)
  return fetchAllPages(async (from, to) => {
    const { data, error } = await sb
      .from("entry_comments")
      .select("id,entry_id,body,created_by,created_at")
      .eq("couple_id", coupleId)
      .order("created_at", { ascending: true })
      .order("id")
      .range(from, to);
    if (error) throw new Error(humanError(error.message));
    return (data ?? []) as Comment[];
  });
}

export async function addReaction(
  coupleId: string,
  entryId: string,
  emoji: string,
): Promise<Reaction | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  // 저장된 행을 돌려받는다 — 화면이 목록 전체를 다시 받지 않고 이 한 줄로 낙관 레코드를 바꾼다.
  // 중복(이미 눌러 둠)이면 null — 부르는 쪽이 목록을 다시 받는다.
  const { data, error } = await sb
    .from("entry_reactions")
    .insert({ couple_id: coupleId, entry_id: entryId, emoji })
    .select("id,entry_id,emoji,created_by")
    .maybeSingle();
  if (error && !/duplicate|unique/i.test(error.message)) throw new Error(humanError(error.message));
  return (data as Reaction | null) ?? null;
}

export async function removeReaction(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("entry_reactions").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
}

export async function addComment(
  coupleId: string,
  entryId: string,
  body: string,
): Promise<Comment | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  // 저장된 행을 돌려받아 바로 그린다(소켓 · 전체 재조회 없이). 못 받으면 null — 부르는 쪽이 다시 받는다.
  const { data, error } = await sb
    .from("entry_comments")
    .insert({ couple_id: coupleId, entry_id: entryId, body })
    .select("id,entry_id,body,created_by,created_at")
    .maybeSingle();
  if (error) throw new Error(humanError(error.message));
  return (data as Comment | null) ?? null;
}

export async function deleteComment(id: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("entry_comments").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
}

/** 반응·댓글 실시간 구독(두 테이블). 반환값 호출로 해제. */
export function subscribeEntryInteractions(
  coupleId: string,
  onChange: (p: MuxPayload & { table: "entry_reactions" | "entry_comments" }) => void,
): () => void {
  // 어느 표의 신호인지 붙여 넘긴다 — 일기장이 그 행만 목록에 적용한다(재연결 resync 는 통째로)
  const u1 = muxOn(coupleId, "entry_reactions", `couple_id=eq.${coupleId}`, (p) => onChange({ ...p, table: "entry_reactions" }));
  const u2 = muxOn(coupleId, "entry_comments", `couple_id=eq.${coupleId}`, (p) => onChange({ ...p, table: "entry_comments" }));
  return () => {
    u1();
    u2();
  };
}

/* ---------- 오늘의 로그 (couple_logs — 오전/오후 2슬롯) ---------- */

export type CoupleLog = {
  id: string;
  log_date: string; // YYYY-MM-DD
  slot: "am" | "pm";
  body: string | null;
  emoji: string | null;
  video_path: string | null; // 3초 브이로그 (Storage)
  videoUrl: string; // 서명 URL(없으면 "")
  created_by: string;
  created_at: string;
  /** 다시 찍으면 행(id · created_at)은 그대로라 NEW 는 이 값으로 본다(앱이 저장 때마다 적는다). */
  updated_at?: string | null;
  /** 첫 장면 그림(2026-11-06 migration 뒤) — 목록 타일이 영상보다 먼저 그린다. */
  poster_path?: string | null;
  posterUrl?: string;
  /** 평생 보관(한 사람 한 달 한 편) — 90일 정리에서 빠진다. */
  keep?: boolean | null;
};

const LOG_COLS_BASE = "id,log_date,slot,body,emoji,video_path,created_by,created_at,updated_at";
const LOG_COLS_REVIEW = `${LOG_COLS_BASE},poster_path,keep`;
/** 2026-11-06 migration(poster_path · keep)이 운영에 오르기 전에 새 앱이 먼저 열려도 목록이 죽지 않게 —
 *  '없는 열' 오류(42703)면 옛 열로 한 번 더 읽고, 그 세션 동안은 옛 열만 쓴다. */
let _logReviewCols = true;
function isMissingColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  return !!error && (error.code === "42703" || error.code === "PGRST204" || /column .* does not exist|could not find the .* column/i.test(error.message ?? ""));
}

type LogRow = Omit<CoupleLog, "videoUrl" | "posterUrl">;
async function selectLogs(
  build: (cols: string) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>,
): Promise<LogRow[]> {
  if (_logReviewCols) {
    const res = await build(LOG_COLS_REVIEW);
    if (!res.error) return (res.data ?? []) as LogRow[];
    if (!isMissingColumn(res.error)) throw new Error(humanError(res.error.message));
    _logReviewCols = false;
  }
  const res = await build(LOG_COLS_BASE);
  if (res.error) throw new Error(humanError(res.error.message));
  return (res.data ?? []) as LogRow[];
}

/** 최근 로그(sinceIso ~ untilIso, 날짜 내림차순) — 영상 · 첫 장면 서명 URL 포함(캐시 재사용). */
export async function listCoupleLogs(
  coupleId: string,
  sinceIso: string,
  untilIso?: string,
): Promise<CoupleLog[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const rows = await selectLogs((cols) => {
    let q = sb.from("couple_logs").select(cols).eq("couple_id", coupleId).gte("log_date", sinceIso);
    if (untilIso) q = q.lte("log_date", untilIso);
    return q.order("log_date", { ascending: false });
  });
  const urls = await signPaths(rows.flatMap((r) => [r.video_path ?? "", r.poster_path ?? ""]));
  return rows.map((r) => ({
    ...r,
    videoUrl: (r.video_path && urls[r.video_path]) || "",
    posterUrl: (r.poster_path && urls[r.poster_path]) || "",
  }));
}

/** 보관함(달력) — sinceIso 이후 전부 + 평생 보관한 영상. 영상은 서명하지 않고 첫 장면만(타일이 수십 개라).
 *  영상 URL 이 필요하면 signLogMedia 로 고른 것만 서명한다. */
export async function listLogArchive(coupleId: string, sinceIso: string): Promise<CoupleLog[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const rows = await selectLogs((cols) => {
    const q = sb.from("couple_logs").select(cols).eq("couple_id", coupleId);
    return (cols.includes("keep") ? q.or(`log_date.gte.${sinceIso},keep.eq.true`) : q.gte("log_date", sinceIso))
      .order("log_date", { ascending: false })
      .limit(800);
  });
  const urls = await signPaths(rows.map((r) => r.poster_path ?? ""));
  return rows.map((r) => ({ ...r, videoUrl: "", posterUrl: (r.poster_path && urls[r.poster_path]) || "" }));
}

/** 고른 로그 영상만 서명(보관함 재생 · 한 달 필름 굽기). */
export async function signLogMedia(paths: readonly string[]): Promise<Record<string, string>> {
  return signPaths(paths.filter(Boolean) as string[]);
}

/** '1년 전 오늘' 같은 날짜들의 영상 로그 — 평생 보관(keep)한 것만 남아 있다(90일 정리).
 *  사진·추억 쪽이 logreview.yearsAgoDates(today) 와 같이 쓰라고 둔 길이다(이 파일의 다른 함수는 안 부른다). */
export async function listLogsOnDates(coupleId: string, dates: readonly string[]): Promise<CoupleLog[]> {
  const sb = getSupabase();
  if (!sb || dates.length === 0) return [];
  const rows = await selectLogs((cols) =>
    sb.from("couple_logs").select(cols).eq("couple_id", coupleId).in("log_date", [...dates]).not("video_path", "is", null),
  );
  const urls = await signPaths(rows.flatMap((r) => [r.video_path ?? "", r.poster_path ?? ""]));
  return rows.map((r) => ({
    ...r,
    videoUrl: (r.video_path && urls[r.video_path]) || "",
    posterUrl: (r.poster_path && urls[r.poster_path]) || "",
  }));
}

/** 연속 기록용 가벼운 조회 — 날짜와 쓴 사람만. */
export async function listLogDays(coupleId: string, sinceIso: string): Promise<{ log_date: string; created_by: string }[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("couple_logs")
    .select("log_date,created_by")
    .eq("couple_id", coupleId)
    .gte("log_date", sinceIso);
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as { log_date: string; created_by: string }[];
}

/** 월간 리캡 한 달 — 서버가 센다(memory_month_stats, 부른 사람의 RLS 그대로).
 *  예전엔 네 표를 범위 · 정렬 없이 통째로 받아 화면에서 셌다 — PostgREST 행 상한(1000)에서 아무 1000행이나 잘려
 *  로그가 1년이면 넘는 1000행 때문에 작년 오늘 · 리캡 숫자가 틀렸다. 함수가 아직 없으면 그 달 범위만 받아 센다. */
export async function getMonthRecap(coupleId: string, monthKey: string): Promise<MonthlyRecap> {
  const sb = getSupabase();
  if (!sb) return monthlyRecap({ diaries: [], photos: [], logs: [], answers: [] }, monthKey);
  const { data, error } = await sb.rpc("memory_month_stats", { p_couple: coupleId, p_month: monthKey });
  if (!error) return recapFromStats(monthKey, data);
  if (!isMissingFunction(error)) throw new Error(humanError(error.message));
  // 폴백 — 한 달 범위로 자른 조회(한 표에 한 달 1000행을 넘을 일은 없다)
  const [from, to] = kstMonthRange(monthKey);
  const [y, m] = monthKey.split("-").map(Number);
  const d0 = `${monthKey}-01`;
  const d1 = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const [diaries, logs, answers] = await Promise.all([
    sb.from("deco_entries").select("id,entry_date,title,body,mood_emoji,photo_paths,created_by").eq("couple_id", coupleId).gte("entry_date", d0).lt("entry_date", d1).limit(1000),
    sb.from("couple_logs").select("id,log_date,body,emoji,created_by,created_at").eq("couple_id", coupleId).gte("log_date", d0).lt("log_date", d1).limit(1000),
    sb.from("qa_answers").select("id,question_id,body,user_id,created_at").eq("couple_id", coupleId).gte("created_at", from).lt("created_at", to).limit(1000),
  ]);
  const photos = await photoQuery((v2) => {
    const col = v2 ? "shot_at" : "created_at";
    let q = sb.from("couple_photos").select(v2 ? "id,storage_path,thumb_path,created_by,created_at,taken_at" : PHOTO_COLS_V1).eq("couple_id", coupleId).gte(col, from).lt(col, to);
    if (v2) q = q.is("deleted_at", null);
    return q.limit(1000);
  });
  const failed = [diaries, logs, answers].find((result) => result.error);
  if (failed?.error) throw new Error(humanError(failed.error.message));
  return monthlyRecap(
    {
      diaries: (diaries.data ?? []) as MemorySnapshot["diaries"],
      photos: (photos.data ?? []) as MemorySnapshot["photos"],
      logs: (logs.data ?? []) as MemorySnapshot["logs"],
      answers: (answers.data ?? []) as MemorySnapshot["answers"],
    },
    monthKey,
  );
}

/** 그 달에 찍은 사진(공유 카드의 '좋은 사진 4장' 후보) — 최대 200장. */
export async function listMonthPhotos(coupleId: string, monthKey: string): Promise<Photo[]> {
  const [from, to] = kstMonthRange(monthKey);
  return (await listPhotosInRange(coupleId, from, to)).slice(0, 200);
}

/** 3초 영상 업로드 → storage 경로 반환.
 *  ⚠ 오류는 원문(영문) 그대로 던진다 — 부르는 쪽(LogCapture · 임시 보관함)이 humanLogError 로 '연결 문제라 보관해 둠'과
 *  나머지를 가른다. 예전엔 앞에 한국어를 붙여 던져 humanError 가 원문을 통과시켰고 "Failed to fetch" 가 그대로 떴다.
 *  파일은 고아가 될 수 있다(올린 뒤 저장 전에 앱이 꺼지면) — 24시간 지난 고아는 media-gc 가 수거한다(README §6). */
export async function uploadLogVideo(
  coupleId: string,
  blob: Blob,
  ext: LogVideoExt,
): Promise<string> {
  const sb = getSupabase();
  if (!sb) throw new Error("연동이 설정되지 않았어요.");
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  const path = `${coupleId}/log-${new Date().getTime()}-${Math.random()
    .toString(36)
    .slice(2, 7)}.${ext}`;
  // contentType 은 ';codecs=...' 를 떼고 base MIME 만 — 버킷 allowed_mime_types 매칭 안전
  const contentType = (blob.type || (ext === "mov" ? "video/quicktime" : `video/${ext}`)).split(";")[0].trim();
  const { error } = await sb.storage
    .from(PHOTO_BUCKET)
    .upload(path, blob, { contentType });
  if (error) throw new Error(error.message || "upload failed");
  return path;
}

/** 첫 장면 그림 업로드(WebP · 안 되면 JPEG). 실패해도 영상 저장은 막지 않는다(null). */
export async function uploadLogPoster(coupleId: string, blob: Blob): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${coupleId}/logp-${new Date().getTime()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: blob.type || "image/jpeg" });
  return error ? null : path;
}

/** 슬롯 로그 작성/수정 — 슬롯당 1개(unique) 라 upsert. 기존 영상 교체 시 옛 파일 정리.
 *  돌려주는 created 는 **서버에서 다시 본** 값이다 — 홈 CTA 로 목록이 오기 전에 열면 화면은 '빈 슬롯'으로 알아
 *  다시 찍기에도 "브이로그 도착" 푸시가 한 번 더 나갔다. 푸시는 created 일 때만 보낸다.
 *  posterPath: undefined 면 첫 장면 칸을 건드리지 않는다(글만 고칠 때). */
export async function upsertCoupleLog(
  coupleId: string,
  dateIso: string,
  slot: "am" | "pm",
  body: string,
  emoji: string | null,
  videoPath: string | null,
  prevVideoPath?: string | null,
  posterPath?: string | null,
): Promise<{ created: boolean }> {
  const sb = getSupabase();
  if (!sb) return { created: false };
  const uid = await ensureAnonAuth();
  if (!uid) throw new Error("로그인이 필요해요.");
  /* 이전 행은 **서버 정본으로 재확인**한다 [리뷰 2026-08-26]. 호출부가 넘기는
     prevVideoPath 는 화면의 logs 캐시에서 온 것이라, 홈 CTA 처럼 stale 상태로 진입하면
     null 이 넘어와 기존 영상이 교체 후에도 안 지워져 영구 고아 파일이 됐다. */
  const prevRow = (await selectLogs((cols) =>
    sb
      .from("couple_logs")
      .select(cols)
      .eq("couple_id", coupleId)
      .eq("created_by", uid)
      .eq("log_date", dateIso)
      .eq("slot", slot)
      .limit(1),
  ))[0] ?? null;
  if (prevVideoPath == null) prevVideoPath = prevRow?.video_path ?? null;
  const prevPoster = prevRow?.poster_path ?? null;
  const row: Record<string, unknown> = {
    couple_id: coupleId,
    created_by: uid,
    log_date: dateIso,
    slot,
    body: body || null,
    emoji,
    video_path: videoPath,
    updated_at: new Date().toISOString(),
  };
  if (posterPath !== undefined && _logReviewCols) row.poster_path = posterPath;
  // 스키마에 unique(couple_id,created_by,log_date,slot) 필요 — 없으면 upsert 가 insert 로 격하됨
  let { error } = await sb.from("couple_logs").upsert(row, { onConflict: "couple_id,created_by,log_date,slot" });
  if (error && "poster_path" in row && isMissingColumn(error)) {
    _logReviewCols = false;
    delete row.poster_path;
    ({ error } = await sb.from("couple_logs").upsert(row, { onConflict: "couple_id,created_by,log_date,slot" }));
  }
  if (error) {
    // 슬롯 시간 규칙(RLS)에 걸린 것 — humanError 는 이걸 '권한이 없어요'로 바꿔 '다시 로그인'을 권했다.
    if (error.code === "42501" || /row-level security|violates/i.test(error.message)) throw new Error("slot-closed");
    throw new Error(humanError(error.message));
  }
  // 영상 교체/제거 시 옛 파일은 best-effort 정리(용량 관리) — 실패해도 남는 건 고아 파일(media-gc 가 수거)
  const stale = [
    prevVideoPath && prevVideoPath !== videoPath ? prevVideoPath : null,
    posterPath !== undefined && prevPoster && prevPoster !== posterPath ? prevPoster : null,
  ].filter((p): p is string => !!p);
  if (stale.length) {
    sb.storage
      .from(PHOTO_BUCKET)
      .remove(stale)
      .then(() => stale.forEach((p) => _urlCache.delete(p)))
      .catch(() => {});
  }
  return { created: !prevRow };
}

export async function deleteCoupleLog(
  id: string,
  videoPath?: string | null,
  posterPath?: string | null,
): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  // DB 행 먼저(실패 시 파일 보존 — '행은 있는데 영상 깨짐' 방지). 파일은 best-effort.
  const { error } = await sb.from("couple_logs").delete().eq("id", id);
  if (error) throw new Error(humanError(error.message));
  const files = [videoPath, posterPath].filter((p): p is string => !!p);
  if (files.length) {
    sb.storage
      .from(PHOTO_BUCKET)
      .remove(files)
      .then(() => files.forEach((p) => _urlCache.delete(p)))
      .catch(() => {});
  }
}

export function subscribeCoupleLogs(
  coupleId: string,
  onChange: () => void,
  _key = "clogs", // (구) 채널명 충돌 방지용 — 다중화(muxOn 콜백 팬아웃) 후엔 불필요, 호출부 호환용
): () => void {
  void _key; // 하위호환 파라미터 소비(다중화 후 미사용)
  return muxOn(coupleId, "couple_logs", `couple_id=eq.${coupleId}`, () => onChange());
}

/* ---------- 홈 '오늘의 우리' 연속 기록(모닥불) ---------- */
// [2026-09-24 IA 개편] 예전 '우리 현황' 카드는 스트릭 + 이번 주 개수(일기·로그·사진·질문)였다.
// 개수는 기록 › 추억의 월간 리캡이 같은 말을 해서 홈엔 스트릭만 남겼고, 주간 개수 조회(사진·답변
// count 두 번)도 같이 뺐다.
/** sinceIso 이후 '함께 남긴 기록'(일기·로그)이 있었던 날짜(KST 'YYYY-MM-DD'). */
export async function activeDaysSince(coupleId: string, sinceIso: string, beforeIso?: string | null): Promise<string[]> {
  const sb = getSupabase();
  if (!sb) return [];
  // beforeIso = 이 날 '전'까지(lt) — 스트릭이 창 끝에 닿으면 더 앞 창을 이어 붙인다(streakAcrossWindows)
  let deco = sb.from("deco_entries").select("entry_date").eq("couple_id", coupleId).gte("entry_date", sinceIso);
  let logs = sb.from("couple_logs").select("log_date").eq("couple_id", coupleId).gte("log_date", sinceIso);
  if (beforeIso) {
    deco = deco.lt("entry_date", beforeIso);
    logs = logs.lt("log_date", beforeIso);
  }
  const [d, l] = await Promise.all([deco, logs]);
  // 조회 실패를 '기록 없음'으로 삼키면 모닥불이 0 으로 꺼져 보인다 — 던져서 이전 값을 지킨다
  if (d.error) throw new Error(humanError(d.error.message));
  if (l.error) throw new Error(humanError(l.error.message));
  const days = new Set<string>();
  for (const r of (d.data ?? []) as { entry_date: string }[]) days.add(r.entry_date);
  for (const r of (l.data ?? []) as { log_date: string }[]) days.add(r.log_date);
  return [...days];
}

/* ---------- 홈 '작년 오늘' 한 장 ---------- */
/** 지난해들의 '오늘과 같은 날짜' 기록만 — 홈 티저용.
 *  (예전 전체 스냅샷은 네 표를 통째로 받았다 — 2026-11-06 지웠다. 월간 리캡은 getMonthRecap 이 서버에서 센다.)
 *  날짜 칸(entry_date·log_date)은 in(), 시각 칸(created_at)은 KST 하루 범위들의 or 로 자른다. */
export async function listOnThisDaySnapshot(coupleId: string, todayIso: string, years = 12): Promise<MemorySnapshot> {
  const empty: MemorySnapshot = { diaries: [], photos: [], logs: [], answers: [] };
  const sb = getSupabase();
  if (!sb) return empty;
  const { dates, ranges } = pastSameDays(todayIso, years);
  if (dates.length === 0) return empty;
  // 값은 큰따옴표로 감싼다 — 시각의 ':' 가 PostgREST 논리 연산 구문과 부딪히지 않게
  const inRanges = ranges.map(([from, to]) => `and(created_at.gte."${from}",created_at.lt."${to}")`).join(",");
  // 일기 사진은 썸네일(480px)부터 — 홈 티저 · 추억 칸에 1280px 원본을 받던 것(2026-11-11). 칸이 없는 옛 DB 면 옛 칸만.
  const diaryRows = (cols: string) => sb.from("deco_entries").select(cols).eq("couple_id", coupleId).in("entry_date", dates);
  const diaryCols = "id,entry_date,title,body,mood_emoji,photo_paths,created_by";
  const [diaryFirst, photos, logs, answers] = await Promise.all([
    diaryRows(`${diaryCols},thumb_paths`),
    // 사진은 찍은 시각(shot_at)으로 · 휴지통 제외. 옛 스키마면 올린 시각으로(아래 폴백)
    photoQuery((v2) => {
      const col = v2 ? "shot_at" : "created_at";
      const ors = ranges.map(([from, to]) => `and(${col}.gte."${from}",${col}.lt."${to}")`).join(",");
      let q = sb.from("couple_photos").select(v2 ? "id,storage_path,thumb_path,created_by,created_at,taken_at,caption" : PHOTO_COLS_V1).eq("couple_id", coupleId).or(ors);
      if (v2) q = q.is("deleted_at", null);
      return q.limit(500);
    }),
    sb
      .from("couple_logs")
      .select("id,log_date,body,emoji,created_by,created_at")
      .eq("couple_id", coupleId)
      .in("log_date", dates),
    sb
      .from("qa_answers")
      .select("id,question_id,body,user_id,created_at")
      .eq("couple_id", coupleId)
      .or(inRanges),
  ]);
  const diaries = missingColumn(diaryFirst.error) ? await diaryRows(diaryCols) : diaryFirst;
  const failed = [diaries, logs, answers].find((result) => result.error);
  if (failed?.error) throw new Error(humanError(failed.error.message));
  return {
    diaries: (diaries.data ?? []) as unknown as MemorySnapshot["diaries"],
    photos: (photos.data ?? []) as MemorySnapshot["photos"],
    logs: (logs.data ?? []) as MemorySnapshot["logs"],
    answers: (answers.data ?? []) as MemorySnapshot["answers"],
  };
}

/* ---------- 낚시 랭킹(개인 · 커플, 2026-11-02) ---------- */
// 끌어올린 물고기 한 마리 = 한 줄. 점수 계산과 순위는 서버. migrations/20261102000000_fish_catches.sql
export type FishBoardPeriod = "month" | "all";
export type FishBoardRow = { rank: number; name: string; score: number; catches: number; best_name: string | null; best_grade: number | null; is_me: boolean };

/** 서버가 준 점수(제한에 걸리면 0)를 돌려준다. 백엔드가 없으면(로컬 모드) null. */
export async function submitFishCatch(nickname: string, name: string, grade: number, stage: number, quality: number, perfect: boolean, stored: boolean, junk: boolean, family: string | null = null, cm: number | null = null): Promise<number | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("submit_fish_catch", { p_nickname: nickname, p_name: name, p_grade: grade, p_stage: stage, p_quality: quality, p_perfect: perfect, p_stored: stored, p_junk: junk, p_family: family, p_cm: cm });
  if (error) throw new Error(humanError(error.message));
  const n = Number(data);
  return Number.isFinite(n) ? n : null;
}

export async function getFishStanding(): Promise<FishStanding | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("fish_standing");
  if (error) throw new Error(humanError(error.message));
  const r = (Array.isArray(data) ? data[0] : data) as FishStanding | undefined;
  return r ? { ...r, score: Number(r.score), gap_up: r.gap_up === null ? null : Number(r.gap_up), partner_score: Number(r.partner_score) } : null;
}

export type FishSizeRow = { rank: number; name: string; cm: number; catch_name: string; is_me: boolean };
/** 물고기 계열별 크기 순위 — 사람마다 가장 긴 한 마리 */
/** 모든 물고기의 크기 순위를 한 번에 — 계열마다 1~20등 + 내 줄(fish_size_board_all). */
export type FishSizeAllRow = FishSizeRow & { family: string };
export async function getFishSizeBoardAll(): Promise<FishSizeAllRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  // 계열마다 최대 21줄이라 계열이 48개를 넘으면 1000행 상한에 닿는다 — 계열 · 순위 순으로 끊어 끝까지 받는다(migration 없이)
  const rows = await fetchAllPages(async (from, to) => {
    const { data, error } = await sb.rpc("fish_size_board_all").order("family").order("rank").range(from, to);
    if (error) throw new Error(humanError(error.message));
    return (data ?? []) as FishSizeAllRow[];
  });
  return rows.map((r) => ({ ...r, cm: Number(r.cm) }));
}

export async function getFishSizeBoard(family: string): Promise<FishSizeRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("fish_size_board", { p_family: family });
  if (error) throw new Error(humanError(error.message));
  return ((data ?? []) as FishSizeRow[]).map((r) => ({ ...r, cm: Number(r.cm) }));
}

/** 이달의 대회 — 그 달(KST)의 대회 어종만, 사람마다 가장 긴 한 마리 · 1~20등 + 내 줄(fish_month_contest, migrations/20261107080000).
 *  null = 서버에 함수가 아직 없다(migration 적용 전 — 화면은 '대회 준비 중'). 그 밖의 오류는 던진다. */
export async function getFishMonthContest(month: string): Promise<FishContestRow[] | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("fish_month_contest", { p_month: month });
  if (error) {
    if (isMissingFunction(error)) return null;
    throw new Error(humanError(error.message));
  }
  return ((data ?? []) as FishContestRow[]).map((r) => ({ ...r, cm: Number(r.cm) }));
}

export async function getFishBoard(period: FishBoardPeriod): Promise<FishBoardRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("fish_board", { p_scope: "person", p_period: period });
  if (error) throw new Error(humanError(error.message));
  return ((data ?? []) as FishBoardRow[]).map((r) => ({ ...r, score: Number(r.score) }));
}

/* ---------- 정원 합치기 전체 순위(모든 커플 공통, 2026-10-31) ---------- */
// 판이 끝나면 자동 등록(사람마다 최고 점수 한 줄). 순위는 닉네임 · 점수만 — user_id 는 내려오지 않는다.
// migrations/20261031000000_merge_leaderboard.sql

export type MergeRank = { rank: number; nickname: string; score: number; top_lv: number; is_me: boolean };

export async function submitMergeScore(nickname: string, score: number, top: number): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.rpc("submit_merge_score", { p_nickname: nickname, p_score: Math.round(score), p_top: top });
  if (error) throw new Error(humanError(error.message));
}

export async function getMergeLeaderboard(): Promise<MergeRank[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("merge_leaderboard");
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as MergeRank[];
}

// 판마다 한 줄(2026-11-01) — 끝난 판을 넣으면 그 판의 순위를 바로 받는다. migrations/20261101000000_merge_runs.sql
export type MergeRunRank = { rank: number; nickname: string; score: number; top_lv: number; is_me: boolean; is_this: boolean };

export async function submitMergeRun(nickname: string, score: number, top: number): Promise<{ runId: number; rank: number; total: number } | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("submit_merge_run", { p_nickname: nickname, p_score: Math.round(score), p_top: top });
  // 오류 코드를 남긴다 — PT429(잠시 뒤 다시) · PT422(받을 수 없는 판 — 다시 보내지 않는다)를 화면이 가른다
  if (error) throw Object.assign(new Error(humanError(error.message)), { code: error.code });
  const row = (Array.isArray(data) ? data[0] : data) as { run_id: number; rank: number; total: number } | undefined;
  return row ? { runId: Number(row.run_id), rank: row.rank, total: row.total } : null;
}

export async function getMergeRunBoard(runId: number | null): Promise<MergeRunRank[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("merge_run_board", { p_run: runId });
  if (error) throw new Error(humanError(error.message));
  return (data ?? []) as MergeRunRank[];
}

// 합치기 주간 도전판(2026-11-13) — 커플 점수 = 그 주 두 사람 각자의 최고 도전 점수의 합. migrations/20261114050000_merge_weekly.sql
// 순위판은 닉네임 · 점수만 돌려준다. 내 최고 · 상대 최고는 우리 커플 줄에만 있다(남의 줄은 null).
export type MergeWeeklyRow = {
  week: string;
  rule: string;
  rank: number;
  names: string;
  score: number;
  is_mine: boolean;
  my_best: number | null;
  partner_best: number | null;
  couples: number;
  /** 그 주가 서버 시각으로 끝났는지 — 주간 보상은 이게 참일 때만 */
  ended: boolean;
};
export type MergeWeeklySubmit = { runId: number; myBest: number; coupleScore: number; coupleRank: number; couples: number };

export async function submitMergeWeekly(week: string, rule: string, nickname: string, score: number, top: number): Promise<MergeWeeklySubmit | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("submit_merge_weekly", { p_week: week, p_rule: rule, p_nickname: nickname, p_score: Math.round(score), p_top: top });
  // PT422(받을 수 없는 판 · 지난 주) · PT403(커플 없음)은 다시 보내지 않고, PT429 는 잠시 뒤 다시 — 화면이 코드를 가른다
  if (error) throw Object.assign(new Error(humanError(error.message)), { code: error.code });
  const row = (Array.isArray(data) ? data[0] : data) as { run_id: number; my_best: number; couple_score: number; couple_rank: number; couples: number } | undefined;
  return row ? { runId: Number(row.run_id), myBest: row.my_best ?? 0, coupleScore: row.couple_score ?? 0, coupleRank: row.couple_rank ?? 0, couples: row.couples ?? 0 } : null;
}

// 시즌 순위(2026-11-18) — 이번 달 시즌 미션을 채운 수로 커플 순위. migrations/20261114110000_season_board.sql
// 커플 점수 = 지금도 그 커플인 두 사람이 올린 수 중 가장 큰 것(섬의 시즌 진행은 둘이 같이 본다 — 합이 아니다). 같은 수면 먼저 닿은 커플.
export type SeasonRankRow = { month: string; rank: number; names: string; done: number; is_mine: boolean; couples: number; ended: boolean };
export type SeasonSubmit = { runId: number | null; coupleDone: number; coupleRank: number; couples: number };

/** month: "YYYY-MM"(서버의 KST 달이어야 한다 — 아니면 PT422). 우리 커플이 이미 그 수 이상이면 서버가 넣지 않는다(runId null) */
export async function submitSeasonDone(month: string, nickname: string, done: number): Promise<SeasonSubmit | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("submit_season", { p_month: `${month}-01`, p_nickname: nickname, p_done: Math.round(done) });
  // PT422(지난 달 · 범위 밖 · 닉네임) · PT403(커플 없음)은 다시 보내지 않고, PT429 는 잠시 뒤 — 부르는 쪽이 코드를 가른다
  if (error) throw Object.assign(new Error(humanError(error.message)), { code: error.code });
  const row = (Array.isArray(data) ? data[0] : data) as { run_id: number | null; couple_done: number; couple_rank: number; couples: number } | undefined;
  return row ? { runId: row.run_id == null ? null : Number(row.run_id), coupleDone: row.couple_done ?? 0, coupleRank: row.couple_rank ?? 0, couples: row.couples ?? 0 } : null;
}

/** month: "YYYY-MM"(null 이면 이번 달). 서버는 이번 달 · 지난 달만 답한다. 1~20위 + 우리 줄 — 닉네임 · 채운 수만 */
export async function getSeasonBoard(month: string | null): Promise<SeasonRankRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("season_board", { p_month: month ? `${month}-01` : null });
  if (error) throw Object.assign(new Error(humanError(error.message)), { code: error.code });
  return ((data ?? []) as SeasonRankRow[]).map((r) => ({ ...r, month: String(r.month).slice(0, 7) }));
}

/** week: 그 주의 월요일 'YYYY-MM-DD'(null 이면 이번 주). 서버는 이번 주 · 지난 주만 답한다(그 밖은 빈 목록). */
export async function getMergeWeeklyBoard(week: string | null): Promise<MergeWeeklyRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("merge_weekly_board", { p_week: week });
  if (error) throw new Error(humanError(error.message));
  return ((data ?? []) as MergeWeeklyRow[]).map((r) => ({ ...r, week: String(r.week).slice(0, 10) }));
}

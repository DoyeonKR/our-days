/* 데이트 날짜 정하기 — 순수 규칙 [2026-11-30, README §10.31]
 *
 * [사용자: "데이트 날짜 고르기 … 진행해"] 한 사람이 후보 날을 몇 개 올리면 둘이 되는 날을 찍고, 둘 다 된 날 하나를
 * '이 날로 정하기' 하면 계획 › 일정에 일정이 생긴다. 서버 표는 date_polls(정할 일) · date_poll_picks(사람마다 되는 날).
 * 브라우저 API 를 부르지 않는다(node --test 로 그대로 잰다). 날짜는 'YYYY-MM-DD' 글자로만 다룬다(기기 시간대와 무관). */

/** 서버 CHECK 와 같은 값 — 이름 40자 · 후보 1~14일 · 메모 200자 · 아직 안 정한 것 커플당 20개(PT422). */
export const POLL_TITLE_MAX = 40;
export const POLL_DAYS_MAX = 14;
export const POLL_NOTE_MAX = 200;
export const POLL_OPEN_MAX = 20;
/** 정한 뒤 며칠 동안 '정했어요' 카드를 남기나 — 그 뒤엔 일정에서 본다. */
export const POLL_CLOSED_SHOW_DAYS = 3;
/** 후보를 고르는 달력 — 오늘부터 몇 주. */
export const POLL_PICKER_WEEKS = 9;

export type DatePollPicks = Record<string, string[]>; // user_id → 되는 날
export type DatePoll = {
  id: string;
  couple_id: string;
  title: string;
  note: string | null;
  days: string[];
  at_time: string | null;
  created_by: string;
  chosen_day: string | null;
  event_id: string | null;
  closed_at: string | null;
  created_at: string;
  picks: DatePollPicks;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** 후보 날 정리 — 날짜 모양만 · 겹침 없이 · 오름차순 · 최대 14개. */
export function normalizePollDays(days: readonly string[]): string[] {
  return [...new Set(days.filter((d) => ISO.test(d)))].sort().slice(0, POLL_DAYS_MAX);
}

/** 후보 하나를 넣거나 빼기(달력 칸 누르기). 가득 찼으면 넣지 않는다. */
export function togglePollDay(days: readonly string[], day: string): string[] {
  if (days.includes(day)) return days.filter((d) => d !== day);
  if (days.length >= POLL_DAYS_MAX || !ISO.test(day)) return [...days];
  return normalizePollDays([...days, day]);
}

/** 만들 수 있나 — 이유 문장(못 만들면) 또는 null. */
export function pollDraftProblem(title: string, days: readonly string[], note = ""): string | null {
  const t = title.trim();
  if (!t) return "무엇을 정할지 적어 주세요";
  if ([...t].length > POLL_TITLE_MAX) return `이름은 ${POLL_TITLE_MAX}자까지예요`;
  if (!days.length) return "후보 날을 하나 이상 골라 주세요";
  if (days.length > POLL_DAYS_MAX) return `후보는 ${POLL_DAYS_MAX}일까지예요`;
  if ([...note].length > POLL_NOTE_MAX) return `메모는 ${POLL_NOTE_MAX}자까지예요`;
  return null;
}

/** 내 되는 날 바꾸기 — 후보 안에서만(서버 정책 days <@ poll.days 와 같다). */
export function togglePick(poll: Pick<DatePoll, "days">, mine: readonly string[], day: string): string[] {
  if (!poll.days.includes(day)) return mine.filter((d) => poll.days.includes(d));
  const next = mine.includes(day) ? mine.filter((d) => d !== day) : [...mine, day];
  return normalizePollDays(next.filter((d) => poll.days.includes(d)));
}

export type PollPhase = "closed" | "pick-me" | "wait-partner" | "overlap" | "no-overlap" | "past";
export type PollView = {
  phase: PollPhase;
  /** 둘 다 되는 날 중 오늘 이후(정할 수 있는 날). */
  overlap: string[];
  mine: string[];
  partner: string[];
  /** 아직 남은 후보(오늘 이후). */
  upcoming: string[];
};

/** 정할 일 하나의 지금 상태 — 카드 문구와 버튼이 이 한 곳을 본다.
 *  partnerId 를 모르면(혼자) 상대 고르기는 비어 있다. 지난 날은 정할 수 없다. */
export function pollView(poll: DatePoll, myId: string | null, partnerId: string | null, todayIso: string): PollView {
  const pick = (uid: string | null) => (uid ? (poll.picks[uid] ?? []).filter((d) => poll.days.includes(d)) : []);
  const mine = pick(myId);
  const partner = pick(partnerId);
  const upcoming = poll.days.filter((d) => d >= todayIso);
  const overlap = mine.filter((d) => partner.includes(d) && d >= todayIso).sort();
  let phase: PollPhase;
  if (poll.closed_at || poll.chosen_day) phase = "closed";
  else if (!upcoming.length) phase = "past";
  else if (overlap.length) phase = "overlap";
  else if (!myId || !poll.picks[myId]) phase = "pick-me";
  else if (!partnerId || !poll.picks[partnerId]) phase = "wait-partner";
  else phase = "no-overlap";
  return { phase, overlap, mine, partner, upcoming };
}

/** 보여 줄 정할 일 — 안 정한 것(최근 것부터) 뒤에 정한 지 POLL_CLOSED_SHOW_DAYS 일 안의 것. */
export function visiblePolls(polls: readonly DatePoll[], nowMs: number): DatePoll[] {
  const limit = nowMs - POLL_CLOSED_SHOW_DAYS * 86_400_000;
  const open = polls.filter((p) => !p.closed_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const closed = polls
    .filter((p) => p.closed_at && Date.parse(p.closed_at) >= limit)
    .sort((a, b) => (b.closed_at ?? "").localeCompare(a.closed_at ?? ""));
  return [...open, ...closed];
}

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
/** '12월 24일 (목)' */
export function pollDayLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${m}월 ${d}일 (${WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
}
/** '12월 24일 (목)으로' — 요일 글자의 받침으로 조사를 고른다(괄호 때문에 일반 josa 가 못 본다). */
export function pollDayWithRo(iso: string): string {
  const label = pollDayLabel(iso);
  const dow = label.slice(-2, -1);
  return label + (dow === "목" || dow === "금" ? "으로" : "로");
}
/** '12/24 목' — 칩용 짧은 이름 */
export function pollDayShort(iso: string): { md: string; dow: string; weekend: boolean } {
  const [y, m, d] = iso.split("-").map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { md: `${m}/${d}`, dow: WEEKDAY[w], weekend: w === 0 || w === 6 };
}

function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/** 후보를 고르는 달력 — 오늘이 든 주의 일요일부터 weeks 주. 오늘 전 칸은 past. 달이 바뀌는 칸엔 monthStart. */
export function pollPickerDays(todayIso: string, weeks = POLL_PICKER_WEEKS): { iso: string; past: boolean; monthStart: boolean }[] {
  const [y, m, d] = todayIso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const start = addDaysIso(todayIso, -dow);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const iso = addDaysIso(start, i);
    return { iso, past: iso < todayIso, monthStart: iso.endsWith("-01") };
  });
}

/** 정한 날을 일정으로 — addCoupleEvent 에 넘길 값. id 는 정할 일의 id 를 그대로(두 폰이 같이 눌러도 일정은 한 줄 — 23505). */
export function pollEventInput(poll: Pick<DatePoll, "id" | "title" | "note" | "at_time">, day: string) {
  return {
    id: poll.id,
    title: poll.title,
    date: day,
    repeatYearly: false,
    recurrence: "none" as const,
    emoji: "💞",
    category: "plan" as const,
    note: poll.note ?? undefined,
    time: poll.at_time ?? undefined,
  };
}

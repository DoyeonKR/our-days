// 같이 정할 날(2026-11-30, README §10.31) — 순수 규칙 · 서버 계약 · 화면 연결을 잠근다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  POLL_DAYS_MAX,
  type DatePoll,
  normalizePollDays,
  pollDayLabel,
  pollDayShort,
  pollDraftProblem,
  pollEventInput,
  pollPickerDays,
  pollView,
  togglePick,
  togglePollDay,
  visiblePolls,
} from "./datepoll.ts";
import { activityRoute } from "./activity.ts";

const root = join(import.meta.dirname, "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");

const poll = (over: Partial<DatePoll> = {}): DatePoll => ({
  id: "p1",
  couple_id: "c",
  title: "크리스마스 데이트",
  note: null,
  days: ["2026-12-24", "2026-12-25", "2026-12-26"],
  at_time: null,
  created_by: "me",
  chosen_day: null,
  event_id: null,
  closed_at: null,
  created_at: "2026-12-01T00:00:00Z",
  picks: {},
  ...over,
});

test("후보 날 — 모양만 · 겹침 없이 · 오름차순 · 14개까지, 가득 차면 더 안 들어간다", () => {
  assert.deepEqual(normalizePollDays(["2026-12-25", "x", "2026-12-24", "2026-12-25"]), ["2026-12-24", "2026-12-25"]);
  let days: string[] = [];
  for (let i = 1; i <= 20; i++) days = togglePollDay(days, `2026-12-${String(i).padStart(2, "0")}`);
  assert.equal(days.length, POLL_DAYS_MAX);
  assert.deepEqual(togglePollDay(days, "2026-12-01").length, POLL_DAYS_MAX - 1, "다시 누르면 빠진다");
  assert.equal(pollDraftProblem("", ["2026-12-24"]), "무엇을 정할지 적어 주세요");
  assert.equal(pollDraftProblem("데이트", []), "후보 날을 하나 이상 골라 주세요");
  assert.match(pollDraftProblem("가".repeat(41), ["2026-12-24"]) ?? "", /40자/);
  assert.equal(pollDraftProblem("데이트", ["2026-12-24"]), null);
});

test("내 되는 날 — 후보 안에서만 넣고 뺀다(서버 정책 days <@ poll.days 와 같다)", () => {
  const p = poll();
  assert.deepEqual(togglePick(p, [], "2026-12-25"), ["2026-12-25"]);
  assert.deepEqual(togglePick(p, ["2026-12-25"], "2026-12-25"), []);
  assert.deepEqual(togglePick(p, ["2026-12-25", "2027-01-01"], "2027-01-01"), ["2026-12-25"], "후보 밖 날은 늘 걸러진다");
});

test("상태 — 고르기 → 상대 기다림 → 겹친 날 · 겹침 없음 · 지난 후보 · 정함", () => {
  const today = "2026-12-01";
  assert.equal(pollView(poll(), "me", "her", today).phase, "pick-me");
  const mine = poll({ picks: { me: ["2026-12-24", "2026-12-25"] } });
  assert.equal(pollView(mine, "me", "her", today).phase, "wait-partner");
  const both = poll({ picks: { me: ["2026-12-24", "2026-12-25"], her: ["2026-12-25", "2026-12-26"] } });
  const v = pollView(both, "me", "her", today);
  assert.equal(v.phase, "overlap");
  assert.deepEqual(v.overlap, ["2026-12-25"]);
  assert.equal(pollView(poll({ picks: { me: ["2026-12-24"], her: ["2026-12-26"] } }), "me", "her", today).phase, "no-overlap");
  assert.equal(pollView(both, "me", "her", "2026-12-27").phase, "past", "후보가 다 지나면 정할 수 없다");
  assert.deepEqual(pollView(both, "me", "her", "2026-12-26").overlap, [], "지난 날은 겹쳐도 정할 수 없다");
  assert.equal(pollView({ ...both, closed_at: "2026-12-02T00:00:00Z", chosen_day: "2026-12-25" }, "me", "her", today).phase, "closed");
  // 상대가 아직 줄을 안 만들었으면 '고르는 중' — 빈 줄을 만들었으면 겹침 없음
  assert.equal(pollView(poll({ picks: { me: ["2026-12-24"], her: [] } }), "me", "her", today).phase, "no-overlap");
});

test("보이는 목록 — 안 정한 것(최근 먼저) 뒤에 정한 지 3일 안의 것", () => {
  const now = Date.parse("2026-12-10T00:00:00Z");
  const list = visiblePolls(
    [
      poll({ id: "old-open", created_at: "2026-12-01T00:00:00Z" }),
      poll({ id: "new-open", created_at: "2026-12-05T00:00:00Z" }),
      poll({ id: "closed-recent", closed_at: "2026-12-08T00:00:00Z" }),
      poll({ id: "closed-old", closed_at: "2026-12-01T00:00:00Z" }),
    ],
    now,
  );
  assert.deepEqual(list.map((p) => p.id), ["new-open", "old-open", "closed-recent"]);
});

test("날짜 이름 · 고르는 달력 — 요일은 날짜 글자로만(기기 시간대와 무관)", () => {
  assert.equal(pollDayLabel("2026-12-25"), "12월 25일 (금)");
  assert.deepEqual(pollDayShort("2026-12-26"), { md: "12/26", dow: "토", weekend: true });
  const grid = pollPickerDays("2026-12-02", 2);
  assert.equal(grid.length, 14);
  assert.equal(grid[0].iso, "2026-11-29", "오늘이 든 주의 일요일부터");
  assert.equal(grid.filter((c) => c.past).length, 3);
  assert.ok(grid.find((c) => c.iso === "2026-12-01")?.monthStart);
});

test("정한 날 → 일정 — 정할 일의 id 그대로(둘이 같이 눌러도 일정은 한 줄), 반복 없음", () => {
  const e = pollEventInput(poll({ note: "저녁 먹고 영화", at_time: "18:30" }), "2026-12-25");
  assert.equal(e.id, "p1");
  assert.equal(e.date, "2026-12-25");
  assert.equal(e.recurrence, "none");
  assert.equal(e.category, "plan");
  assert.equal(e.time, "18:30");
});

test("서버 계약 — migration 은 한 번 schema.sql 끝에 · 정책 to authenticated · 후보 밖 고르기 금지 · 20개 상한", () => {
  const mig = read("supabase/migrations/20261130010000_date_polls.sql");
  const schema = read("supabase/schema.sql");
  assert.equal(schema.split(mig).length - 1, 1);
  assert.match(mig, /days <@ \(select p\.days from public\.date_polls p where p\.id = date_poll_picks\.poll_id\)/);
  assert.match(mig, /cardinality\(days\) between 1 and 14/);
  assert.match(mig, />= 20 then\s*\n\s*raise exception 'too many open polls' using errcode = 'PT422'/);
  assert.match(mig, /event_id\s+uuid references public\.couple_events\(id\) on delete set null/);
  assert.match(mig, /capture_couple_activity\('poll', 'title'\)/);
  assert.doesNotMatch(mig, /function public.purge_account_data/, "계정 삭제는 auth.users 연쇄 — 함수를 다시 정의하지 않는다");
});

test("화면 — 계획 › 일정 맨 위 · 상대가 없거나 표가 없으면 숨김 · 정하면 그 일정으로 · 알림 경로는 계획", () => {
  const ui = read("src/components/DatePolls.tsx");
  assert.match(ui, /if \(!coupleId \|\| !partnerId \|\| !myUserId \|\| polls === null\) return null;/);
  assert.match(ui, /service\.addEvent\(coupleId, pollEventInput\(p, day\)\)/);
  assert.match(ui, /addEvent: addCoupleEvent,/, "운영 저장소는 couple.ts 의 일정 추가(23505 = 같은 일정)");
  assert.match(ui, /e instanceof EventIdTakenError/, "상대가 먼저 다른 날로 정했으면 알린다");
  assert.match(ui, /const \[id\] = useState\(\(\) => newClientId\(\)\)/, "재시도해도 같은 정할 일");
  const page = read("src/app/page.tsx");
  const cal = page.indexOf("<DatePolls");
  assert.ok(cal > 0 && cal < page.indexOf('aria-label="다가오는 기념일"'), "다가오는 일정 위에");
  assert.match(page, /const DatePolls = dynamic\(\(\) => import\("@\/components\/DatePolls"\)\)/, "홈 첫 로드에 싣지 않는다");
  assert.deepEqual(activityRoute("poll"), { view: "plan", sub: "cal" });
  const policy = read("src/lib/accountPolicy.ts");
  assert.match(policy, /"date_polls",\n\s*"date_poll_picks",/);
});

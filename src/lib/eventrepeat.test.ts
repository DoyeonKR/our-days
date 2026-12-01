// 일정 매주 반복 · 음력 반복(2026-12-01, README §10.33) — 음력 표 · 반복 계산 · 알림 · 저장 · 화면 연결을 잠근다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  LUNAR_FIRST_YEAR,
  dayNumberIso,
  isoDayNumber,
  lunarMdOf,
  lunarOccurrences,
  lunarToSolar,
  nextLunarOccurrence,
  parseLunarMd,
  solarToLunar,
} from "./lunar.ts";
import {
  type CoupleEvent,
  eventContentMatches,
  eventDaysInMonth,
  eventIsLunar,
  eventOccurrenceInMonth,
  eventSpanDays,
  nextOccurrence,
  parseDate,
  recurrenceLabel,
  toISODate,
} from "./dday.ts";
import { coupleReminders, occurrence } from "./reminders.ts";
import { LUNAR } from "./aquaevent.ts";
import { eventAlbums } from "./photoalbum.ts";
import { eventPushMessage } from "./eventpush.ts";
import { eventsHeldInYear } from "./chronicle.ts";

const root = join(import.meta.dirname, "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");

const ev = (over: Partial<CoupleEvent>): CoupleEvent => ({ id: "e1", title: "일정", date: "2026-12-01", repeatYearly: false, ...over });
const iso = (d: Date) => toISODate(d);

/* ── 음력 표 ─────────────────────────────────────────────────────── */

test("음력 표 — 1900~2100년 모든 날이 ICU 한국 음력(ca-dangi)과 같다(중국 음력 표가 아니다)", () => {
  const fmt = new Intl.DateTimeFormat("en-u-ca-dangi", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
  let bad = 0;
  for (let n = isoDayNumber("1900-01-31"); n <= isoDayNumber("2101-01-28"); n += 1) {
    const day = dayNumberIso(n);
    const parts = fmt.formatToParts(new Date(day + "T00:00:00Z"));
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const l = solarToLunar(day);
    const ok =
      !!l && l.year === Number(get("relatedYear")) && l.month === parseInt(get("month"), 10) && l.leap === /bis/.test(get("month")) && l.day === Number(get("day"));
    if (!ok) bad += 1;
  }
  assert.equal(bad, 0);
  assert.equal(solarToLunar("1900-01-30"), null, "표 앞은 null");
  assert.equal(solarToLunar("2101-02-01"), null, "표 뒤는 null");
  assert.equal(LUNAR_FIRST_YEAR, 1900);
});

test("음력 표 — 수조 행사의 설날 · 추석 표(2026~2036)와 같다 · 2028 설날은 1/27(중국은 1/26)", () => {
  for (const [y, md] of Object.entries(LUNAR.seollal)) assert.equal(lunarToSolar(Number(y), 1, 1), `${y}-${md}`, `설날 ${y}`);
  for (const [y, md] of Object.entries(LUNAR.chuseok)) assert.equal(lunarToSolar(Number(y), 8, 15), `${y}-${md}`, `추석 ${y}`);
  assert.equal(lunarToSolar(2028, 1, 1), "2028-01-27");
});

test("반복 규칙 — 윤달은 평달로, 작은달의 30일은 29일로", () => {
  assert.deepEqual(solarToLunar("2025-07-25"), { year: 2025, month: 6, day: 1, leap: true }, "2025 윤6월 1일");
  assert.equal(lunarToSolar(2025, 6, 1), "2025-06-25", "평달 6월 1일");
  assert.equal(lunarMdOf("2025-07-25"), "06-01", "윤달 날의 음력 월 · 일은 그 달 번호");
  // 30일이 없는 달 — 2026 음력 1월은 29일까지
  const days = (y: number, m: number) => isoDayNumber(lunarToSolar(y, m + 1, 1) ?? "") - isoDayNumber(lunarToSolar(y, m, 1) ?? "");
  const short = [2026, 2027, 2028, 2029, 2030].flatMap((y) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => ({ y, m }))).find(({ y, m }) => days(y, m) === 29)!;
  assert.ok(short, "작은달이 있다");
  assert.equal(lunarToSolar(short.y, short.m, 30), lunarToSolar(short.y, short.m, 29));
  assert.equal(parseLunarMd("13-01"), null);
  assert.equal(parseLunarMd("08-31"), null);
  assert.deepEqual(parseLunarMd("08-15"), { month: 8, day: 15 });
});

test("음력 회차 — 시작일이 첫 회차 · 섣달은 이듬해 양력으로 넘어가 양력 한 해에 두 번이거나 없을 수 있다", () => {
  assert.equal(nextLunarOccurrence("08-15", "1990-10-03", "2026-12-01"), "2027-09-15");
  assert.equal(nextLunarOccurrence("08-15", "2026-09-25", "2026-01-01"), "2026-09-25", "시작일 전이면 시작일");
  // 음력 12/20 — 양력 2026 엔 2025년 섣달의 것 하나(2026년 섣달은 2027-01 로 넘어간다)
  assert.deepEqual(lunarOccurrences("12-20", "2000-01-26", "2026-01-01", "2026-12-31"), ["2026-02-07"]);
  // 음력 11/30 · 12/1 처럼 양력 한 해에 두 번 오는 해가 있다(1/1 근처)
  let twice = 0;
  for (let y = 2000; y <= 2060; y += 1) if ((lunarOccurrences("11-25", "1990-01-01", `${y}-01-01`, `${y}-12-31`) ?? []).length === 2) twice += 1;
  assert.ok(twice > 0, "양력 한 해에 두 번 오는 해가 있다");
  assert.equal(lunarOccurrences("08-15", "1890-01-01", "2026-01-01", "2026-12-31"), null, "시작일이 표 밖이면 null(양력으로)");
});

/* ── 반복 계산(화면) ─────────────────────────────────────────────── */

test("매주 — 시작일의 요일마다 · 달력엔 그 달의 회차 전부 · 건너뛰기 · 여러 날은 6일까지", () => {
  const e = ev({ recurrence: "weekly", date: "2026-12-01" }); // 화요일
  assert.equal(iso(nextOccurrence(e, parseDate("2026-12-03"))), "2026-12-08");
  assert.equal(iso(nextOccurrence(e, parseDate("2026-12-08"))), "2026-12-08", "당일이면 그날");
  assert.equal(iso(nextOccurrence(e, parseDate("2026-11-20"))), "2026-12-01", "시작 전이면 시작일");
  assert.deepEqual(eventDaysInMonth(e, 2026, 11).map((d) => d.day), [1, 8, 15, 22, 29]);
  assert.deepEqual(eventDaysInMonth(e, 2027, 0).map((d) => d.day), [5, 12, 19, 26]);
  assert.deepEqual(eventDaysInMonth(e, 2026, 10), [], "시작 전 달엔 없다");
  const skipped = ev({ recurrence: "weekly", date: "2026-12-01", skipDates: ["2026-12-08"] });
  assert.equal(iso(nextOccurrence(skipped, parseDate("2026-12-02"))), "2026-12-15");
  assert.ok(!eventDaysInMonth(skipped, 2026, 11).some((d) => d.day === 8));
  // 금 ~ 일 주말 일정은 이어지는 날마다, 상한 6일
  const weekend = ev({ recurrence: "weekly", date: "2026-12-04", endDate: "2026-12-06" });
  assert.deepEqual(eventDaysInMonth(weekend, 2027, 0).slice(0, 4).map((d) => [d.day, d.first]), [[1, true], [2, false], [3, false], [8, true]]);
  assert.equal(eventSpanDays(ev({ recurrence: "weekly", date: "2026-12-01", endDate: "2026-12-20" })), 6);
  assert.equal(eventSpanDays(ev({ recurrence: "monthly", date: "2026-12-01", endDate: "2026-12-20" })), 19);
  assert.equal(eventOccurrenceInMonth(e, 2027, 1)?.getDate(), 2);
  assert.equal(recurrenceLabel(e), "매주 화요일");
});

test("음력 — 해마다 음력 그날 · 매년이 아니면 양력 · 표 밖 시작일은 양력", () => {
  const mom = ev({ recurrence: "yearly", repeatYearly: true, date: "2026-09-25", lunar: "08-15", category: "anniversary" });
  assert.ok(eventIsLunar(mom));
  assert.equal(iso(nextOccurrence(mom, parseDate("2026-12-01"))), "2027-09-15");
  assert.deepEqual(eventDaysInMonth(mom, 2027, 8).map((d) => d.day), [15]);
  assert.deepEqual(eventDaysInMonth(mom, 2028, 9).map((d) => d.day), [3], "2028 추석은 10월");
  assert.deepEqual(eventDaysInMonth(mom, 2028, 8), []);
  assert.equal(eventOccurrenceInMonth(mom, 2028, 9)?.getDate(), 3);
  assert.equal(recurrenceLabel(mom), "매년 음력 8.15");
  assert.ok(!eventIsLunar({ ...mom, recurrence: "monthly", repeatYearly: false }), "매년이 아니면 음력이 아니다");
  assert.ok(!eventIsLunar({ ...mom, lunar: "8-15" }), "모양이 틀리면 양력");
  assert.ok(!eventIsLunar({ ...mom, date: "1899-05-01" }), "표 밖 시작일은 양력");
  // 섣달 — 양력 해를 넘긴다
  const dec = ev({ recurrence: "yearly", repeatYearly: true, date: "2026-02-07", lunar: "12-20" });
  assert.equal(iso(nextOccurrence(dec, parseDate("2026-03-01"))), lunarToSolar(2026, 12, 20));
  assert.ok(lunarToSolar(2026, 12, 20)!.startsWith("2027-"));
  // 내용 비교는 음력 칸까지
  assert.ok(!eventContentMatches(mom, { ...mom, lunar: undefined }));
  assert.ok(eventContentMatches(mom, { ...mom }));
});

/* ── 알림(앱 · 알림 함수가 같은 파일) ────────────────────────────── */

test("알림 — 매주는 D-6 안만, 음력은 음력 그날 기준으로 · 화면 계산과 같은 날", () => {
  const weekly = { id: "w", title: "헬스", event_date: "2026-12-01", repeat_yearly: false, recurrence: "weekly", reminder_offsets: [0, 1, 7, 14] };
  const at = (d: string) => new Date(d + "T00:00:00Z");
  assert.equal(occurrence(weekly, at("2026-12-09")).toISOString().slice(0, 10), "2026-12-15");
  assert.deepEqual(coupleReminders(null, [weekly], at("2026-12-08")).map((r) => r.days), [0], "당일");
  assert.deepEqual(coupleReminders(null, [weekly], at("2026-12-14")).map((r) => r.days), [1], "D-1");
  assert.deepEqual(coupleReminders(null, [weekly], at("2026-12-01")).map((r) => r.days), [0], "D-7 · D-14 는 지난 회차와 겹쳐 보내지 않는다");
  const mom = { id: "m", title: "엄마 생신", event_date: "2026-09-25", repeat_yearly: true, recurrence: "yearly", category: "anniversary", lunar_md: "08-15", reminder_offsets: [0, 7] };
  assert.deepEqual(coupleReminders(null, [mom], at("2027-09-08")).map((r) => [r.label, r.days]), [["엄마 생신", 7]]);
  assert.deepEqual(coupleReminders(null, [mom], at("2027-09-25")), [], "양력 그날(9/25)엔 안 보낸다");
  // 화면(dday)과 알림(reminders)이 같은 회차를 고른다 — 아무 날 100개
  const app = ev({ recurrence: "yearly", repeatYearly: true, date: "2026-09-25", lunar: "08-15" });
  for (let i = 0; i < 100; i += 1) {
    const d = dayNumberIso(isoDayNumber("2026-01-01") + i * 37);
    assert.equal(occurrence(mom, at(d)).toISOString().slice(0, 10), iso(nextOccurrence(app, parseDate(d))), d);
  }
  const fn = read("supabase/functions/daily-reminders/index.ts");
  assert.match(fn, /const EVENT_COLS = "[^"]*,lunar_md";/, "알림 함수가 음력 칸을 읽는다");
  assert.equal(read("supabase/functions/_shared/lunar.ts"), read("src/lib/lunar.ts"));
});

/* ── 저장 · 서버 ─────────────────────────────────────────────────── */

test("저장 — 매주 · 음력 칸을 읽고 쓴다 · 음력은 매년일 때만 · migration 전 1분은 '고치는 중'", () => {
  const couple = read("src/lib/couple.ts");
  assert.match(couple, /r\.recurrence === "weekly" \|\| r\.recurrence === "monthly" \|\| r\.recurrence === "yearly"/);
  assert.match(couple, /\.\.\.\(parseLunarMd\(r\.lunar_md\) \? \{ lunar: r\.lunar_md! \} : \{\}\)/);
  assert.match(couple, /lunar_md: yearly && parseLunarMd\(ev\.lunar\) \? ev\.lunar! : null/, "매년이 아니면 비운다");
  assert.match(couple, /return !x\.end_date && x\.skip_dates\.length === 0 && !x\.lunar_md;/, "음력이 없으면 옛 DB 에도 그대로 들어간다");
  assert.ok((couple.match(/if \(weeklyNotReady\(error, /g) ?? []).length === 2, "추가 · 고치기 둘 다");
  const mig = read("supabase/migrations/20261201000000_event_weekly_lunar.sql");
  assert.equal(read("supabase/schema.sql").split(mig).length - 1, 1, "schema.sql 끝에 원문 한 번");
  assert.match(mig, /check \(recurrence in \('none', 'weekly', 'monthly', 'yearly'\)\) not valid/);
  assert.match(mig, /add column if not exists lunar_md text;/);
  assert.match(mig, /lunar_md \~ '\^\(0\[1-9\]\|1\[0-2\]\)-\(0\[1-9\]\|\[12\]\[0-9\]\|30\)\$'/, "앱의 parseLunarMd 와 같은 모양");
  assert.doesNotMatch(mig, /\bdrop\s+table\b|\btruncate\b|\bdelete\s+from\b|\bdrop\s+column\b/i);
});

/* ── 화면 ────────────────────────────────────────────────────────── */

test("화면 — 반복에 매주 · 매년이면 양력/음력 · 매주 알림은 D-3 까지 · 달력 줄과 고른 날에 음력", () => {
  const page = read("src/app/page.tsx");
  const sheet = page.slice(page.indexOf("function AddEvent("), page.indexOf("function Settings("));
  assert.match(sheet, /\{ value: "weekly", label: "매주" \}/);
  assert.match(sheet, /onChange=\{pickRecurrence\}/);
  assert.match(sheet, /\{recurrence === "yearly" && \(\s*<Field label="달력">/);
  assert.match(sheet, /<LunarDatePick/);
  assert.match(sheet, /\(recurrence === "weekly" \? \[3, 1, 0\] : \[30, 14, 7, 3, 1, 0\]\)/);
  assert.match(sheet, /lunar: lunarOn \? lunar : undefined,/);
  assert.match(sheet, /disabled=\{!title\.trim\(\) \|\| !date \|\| busy \|\| !!endError \|\| !!lunarError\}/);
  assert.match(page, /\$\{recurrenceLabel\(e\) \? ` · \$\{recurrenceLabel\(e\)\}` : ""\}/, "다가오는 일정 줄");
  const cal = read("src/components/Calendar.tsx");
  assert.match(cal, /recurrenceLabel\(it\.event\)/);
  assert.match(cal, /const selLunar = solarToLunar\(selIso\);/);
});

test("사진 앨범 · 새 일정 알림 — 매주는 앨범에서 빼고, 음력은 해마다 음력 그날 · 푸시 문구", () => {
  const counts = new Map([["2027-09-15", 3], ["2027-09-25", 2], ["2026-12-08", 4]]);
  const al = eventAlbums(
    [
      { id: "m", title: "엄마 생신", date: "2026-09-25", recurrence: "yearly", lunar: "08-15" },
      { id: "w", title: "헬스", date: "2026-12-01", recurrence: "weekly" },
    ],
    counts,
    "2027-12-01",
  );
  assert.deepEqual(al.map((a) => [a.title, a.date, a.count]), [["엄마 생신 · 2027", "2027-09-15", 3]]);
  assert.equal(eventPushMessage({ title: "헬스", date: "2026-12-01", recurrence: "weekly" }), "헬스 · 12월 1일 · 매주");
  assert.equal(eventPushMessage({ title: "엄마 생신", date: "2026-09-25", recurrence: "yearly", lunar: "08-15" }), "엄마 생신 · 9월 25일 · 매년 음력 8.15");
  // 올해의 우리 '함께한 일정' — 매주 일정은 세지 않고(한 해 52번이 숫자를 덮는다), 음력 기념일은 음력 그날 한 번
  const yearEvents = [
    ev({ id: "w", recurrence: "weekly", date: "2026-01-06" }),
    ev({ id: "m", recurrence: "yearly", repeatYearly: true, date: "2026-09-25", lunar: "08-15" }),
  ];
  assert.equal(eventsHeldInYear(yearEvents, 2026, "2026-12-31"), 1);
  assert.equal(eventsHeldInYear(yearEvents, 2027, "2027-12-31"), 1, "2027 은 9/15 한 번");
});

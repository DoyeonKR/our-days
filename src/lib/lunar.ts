// 음력(한국) ↔ 양력 — 표로 바꾸는 순수 함수 [2026-12-01, README §10.33]
// ⚠ supabase/functions/_shared/lunar.ts 는 이 파일의 글자 하나까지 같은 복사본이다(알림 함수 reminders.ts 가 같이 쓴다).
//   이 파일을 고치면 복사본도 고치고 daily-reminders 를 다시 배포한다(lunar.test 가 두 파일을 비교한다).
// ⚠ import 를 두지 않는다 — Deno · node:test · 브라우저 어디서나 그대로 돈다.
// 날짜는 'YYYY-MM-DD' 글자와 1970-01-01 부터의 일수(정수)로만 다룬다 — 기기 시간대 · Date 의 자정 해석과 무관하다.
//
// 표는 scripts/lunar-table.mjs 가 ICU 의 한국 음력(Intl "ca-dangi")에서 구웠다(중국 음력 표와 해에 따라 하루가 다르다).
// 음력 해마다 다섯 글자 hex — 앞 넷 = 그 해 달들(윤달 포함, 순서대로)의 큰달 비트(1 = 30일), 끝 하나 = 윤달이 몇 월 뒤인가(0 = 없음).

export const LUNAR_FIRST_YEAR = 1900;
export const LUNAR_LAST_YEAR = 2100;
const DAY_MS = 86_400_000;
/** 음력 1900년 1월 1일 = 양력 1900-01-31 */
const FIRST_NEW_YEAR = Date.UTC(1900, 0, 31) / DAY_MS;
const LUNAR_TABLE =
  "16d28075200ea50164a5064b00a9b015564056a00b59017522075201b2560b2500a4b0129b50aad0056a00b6920ba901b527" +
  "0d9200d2501a4d50956002b5015ad406d400da901d9220e9200d266052700a57012b650ada006d400ea9307490169370a930" +
  "052b00a5b6096d00b6a01b5440ba400b4901a9320a950152b7052d00aad0156a50db200da401d4930d4a01a9580a96005560" +
  "0ab560ad5006d200ea540ea500e4a00c9630a9b015567056a00b590175250752007250164b40a4b012ab802ad0056b00b696" +
  "0da900d9201b2540d2501a4da0a56002b6015ad606d400da901d9250e9200d2600a5630a57012b680b5a006d400ec9507490" +
  "0693015274052b00a5b0155a2036a01b5570ba400b4901a9350a950052d00a5d30aad015aa905d200da501d4950d4a00a950" +
  "152d4055600ab5015aa206d200ea560ea500e4a00c9650c9b0055a00ad530b6901752b075200b250164b60a4b004ab0055b5" +
  "056d00b6901b5220d9201d2570d2500a4d014ad502b6005b500da930dc901d9280e9200d2600a5660a57004d6006b5406d50" +
  "0ec900e92306930152b7052b00a5b0155a5056a00b550174940b4901a9380a950052d00aad60ab5005aa00ba540da500d4a0" +
  "1a9530c950152e7055600ab5015b2506d200ea501e4a4064a00c9780cab0055a00ad560b690075200ea540b250064b014973" +
  "04ab0";

type LunarMonth = { month: number; leap: boolean; len: number; start: number };

/** 음력 해마다 설날의 일수 — 처음 쓸 때 한 번 센다(LUNAR_LAST_YEAR + 1 의 설날까지). */
let newYears: number[] | null = null;
function newYearDays(): number[] {
  if (newYears) return newYears;
  const out = [FIRST_NEW_YEAR];
  for (let y = LUNAR_FIRST_YEAR; y <= LUNAR_LAST_YEAR; y += 1) {
    const months = yearMonthsRaw(y);
    out.push(out[out.length - 1] + months.reduce((sum, m) => sum + m.len, 0));
  }
  newYears = out;
  return out;
}

function yearMonthsRaw(year: number): Omit<LunarMonth, "start">[] {
  const i = (year - LUNAR_FIRST_YEAR) * 5;
  const bits = parseInt(LUNAR_TABLE.slice(i, i + 4), 16);
  const leapAfter = parseInt(LUNAR_TABLE.slice(i + 4, i + 5), 16);
  const out: Omit<LunarMonth, "start">[] = [];
  let k = 0;
  for (let m = 1; m <= 12; m += 1) {
    out.push({ month: m, leap: false, len: bits & (1 << k) ? 30 : 29 });
    k += 1;
    if (m === leapAfter) {
      out.push({ month: m, leap: true, len: bits & (1 << k) ? 30 : 29 });
      k += 1;
    }
  }
  return out;
}

/** 그 음력 해의 달들(윤달 포함, 순서대로, 각 달 1일의 일수). 표 밖이면 null. */
export function lunarYearMonths(year: number): LunarMonth[] | null {
  if (!Number.isInteger(year) || year < LUNAR_FIRST_YEAR || year > LUNAR_LAST_YEAR) return null;
  let start = newYearDays()[year - LUNAR_FIRST_YEAR];
  return yearMonthsRaw(year).map((m) => {
    const out = { ...m, start };
    start += m.len;
    return out;
  });
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
/** 'YYYY-MM-DD' → 1970-01-01 부터의 일수. 모양이 틀리면 NaN. */
export function isoDayNumber(iso: string): number {
  const m = ISO.exec(iso);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS : NaN;
}
export function dayNumberIso(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export type LunarDate = { year: number; month: number; day: number; leap: boolean };

/** 양력 → 음력. 표 밖(음력 1900년 설날 전 · 2100년 섣달 뒤)이면 null. */
export function solarToLunar(iso: string): LunarDate | null {
  const n = isoDayNumber(iso);
  if (!Number.isFinite(n)) return null;
  const starts = newYearDays();
  if (n < starts[0] || n >= starts[starts.length - 1]) return null;
  let lo = 0;
  let hi = starts.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= n) lo = mid;
    else hi = mid - 1;
  }
  const year = LUNAR_FIRST_YEAR + lo;
  const months = lunarYearMonths(year)!;
  for (let i = months.length - 1; i >= 0; i -= 1) {
    const m = months[i];
    if (m.start <= n) return { year, month: m.month, day: n - m.start + 1, leap: m.leap };
  }
  return null;
}

/** 음력 → 양력. **반복 규칙**: 윤달이 아닌 평달로, 그 달에 없는 30일은 그 달 마지막 날(29일)로. 표 밖이면 null. */
export function lunarToSolar(year: number, month: number, day: number): string | null {
  const months = lunarYearMonths(year);
  if (!months || month < 1 || month > 12 || day < 1 || day > 30) return null;
  const m = months.find((x) => x.month === month && !x.leap)!;
  return dayNumberIso(m.start + Math.min(day, m.len) - 1);
}

const MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|30)$/;
/** 저장값 'MM-DD'(음력 월 · 일) → 숫자. 모양이 틀리면 null. 서버 CHECK(events_lunar_md_valid)와 같은 모양. */
export function parseLunarMd(md: string | null | undefined): { month: number; day: number } | null {
  const m = md ? MD.exec(md) : null;
  return m ? { month: Number(m[1]), day: Number(m[2]) } : null;
}
export function formatLunarMd(month: number, day: number): string {
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
/** 그 양력 날의 음력 월 · 일('MM-DD') — 윤달이면 그 달 번호(반복은 평달로 간다). 표 밖이면 null. */
export function lunarMdOf(iso: string): string | null {
  const l = solarToLunar(iso);
  return l ? formatLunarMd(l.month, l.day) : null;
}

/** 음력으로 해마다 돌아오는 날들 중 [fromIso, toIso] 안의 것(오름차순). 시작일(baseIso)은 늘 첫 회차이고, 그보다 앞선 날은 없다.
 *  음력 해마다 한 번이라 양력 한 해에 두 번(섣달이 이듬해 1~2월로 넘어간다)이거나 한 번도 없을 수 있다.
 *  md · base 가 틀리거나 base 가 표 밖이면 null — 부르는 쪽은 양력 반복으로 돌아간다. */
export function lunarOccurrences(md: string | null | undefined, baseIso: string, fromIso: string, toIso: string): string[] | null {
  const spec = parseLunarMd(md);
  const base = solarToLunar(baseIso);
  if (!spec || !base) return null;
  const from = isoDayNumber(fromIso);
  const to = isoDayNumber(toIso);
  const baseN = isoDayNumber(baseIso);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return [];
  const out = new Set<string>();
  if (baseN >= from && baseN <= to) out.add(baseIso);
  // 양력 from 이 든 음력 해 한 해 앞부터 to 의 음력 해 뒤까지(표 밖은 끝에서 자른다)
  const fromYear = solarToLunar(dayNumberIso(Math.max(from, baseN)))?.year ?? LUNAR_LAST_YEAR + 1;
  const toYear = solarToLunar(toIso)?.year ?? LUNAR_LAST_YEAR;
  for (let y = Math.max(base.year, fromYear - 1); y <= Math.min(toYear + 1, LUNAR_LAST_YEAR); y += 1) {
    const iso = lunarToSolar(y, spec.month, spec.day);
    if (!iso) continue;
    const n = isoDayNumber(iso);
    if (n >= baseN && n >= from && n <= to) out.add(iso);
  }
  return [...out].sort();
}

/** fromIso 이후(그날 포함) 첫 회차. 표 밖으로 넘어가 없으면 null(부르는 쪽은 양력 반복으로). */
export function nextLunarOccurrence(md: string | null | undefined, baseIso: string, fromIso: string): string | null {
  const from = isoDayNumber(fromIso);
  if (!Number.isFinite(from)) return null;
  const list = lunarOccurrences(md, baseIso, fromIso, dayNumberIso(from + 400));
  return list && list.length ? list[0] : null;
}

/** '8월 15일' · '윤6월 1일' */
export function lunarDateLabel(l: Pick<LunarDate, "month" | "day" | "leap">): string {
  return `${l.leap ? "윤" : ""}${l.month}월 ${l.day}일`;
}

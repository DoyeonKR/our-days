"use client";

/* 음력 날짜 고르기 — 일정 시트의 '달력: 음력'(2026-12-01, README §10.33).
 *
 * 부모님 음력 생신 · 제사처럼 음력으로 해마다 돌아오는 날. 저장은 음력 월 · 일('MM-DD')과 첫 회차의 양력 날(일정 날짜) 둘이다.
 * 월 · 일을 고르면 지금 날짜가 든 음력 해의 그 날로 양력 날짜를 옮긴다(작은달에 30일을 고르면 그 해는 29일 — 월 · 일은 30 그대로 둔다).
 * 반복 규칙은 lib/lunar 한 곳: 윤달이 아닌 평달로, 없는 30일은 그 달 마지막 날로. */
import { formatLunarMd, lunarDateLabel, lunarToSolar, nextLunarOccurrence, parseLunarMd, solarToLunar } from "@/lib/lunar";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];

function solarLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일 (${WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
}

export default function LunarDatePick({
  date,
  lunar,
  todayIso,
  disabled,
  onChange,
}: {
  /** 일정 날짜(양력, 첫 회차) */
  date: string;
  /** 음력 월 · 일('MM-DD') */
  lunar: string;
  /** 다음 회차를 알려 줄 기준일 */
  todayIso: string;
  disabled?: boolean;
  onChange: (next: { date: string; lunar: string }) => void;
}) {
  const md = parseLunarMd(lunar);
  const here = solarToLunar(date);
  if (!md || !here) {
    return <p className="mt-2 text-xs leading-relaxed text-rose-deep">이 날짜는 음력으로 바꿀 수 없어요(1900~2100년만). 날짜를 고쳐 주세요.</p>;
  }
  const pick = (month: number, day: number) => {
    const solar = lunarToSolar(here.year, month, day);
    if (solar) onChange({ date: solar, lunar: formatLunarMd(month, day) });
  };
  const next = nextLunarOccurrence(lunar, date, todayIso > date ? todayIso : date);
  const selectCls = "min-w-0 flex-1 rounded-xl border border-line bg-glass px-3 py-2.5 outline-none focus:border-rose disabled:opacity-40";
  return (
    <div className="mt-2 rounded-2xl bg-glass2 p-3 ring-1 ring-line">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-sm font-bold text-ink">음력</span>
        <select aria-label="음력 월" value={md.month} disabled={disabled} onChange={(e) => pick(Number(e.target.value), md.day)} className={selectCls}>
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              {m}월
            </option>
          ))}
        </select>
        <select aria-label="음력 일" value={md.day} disabled={disabled} onChange={(e) => pick(md.month, Number(e.target.value))} className={selectCls}>
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {d}일
            </option>
          ))}
        </select>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        양력으로는 {solarLabel(date)}
        {here.leap ? ` · 이 날은 음력 ${lunarDateLabel(here)}이에요` : ""}
        {next && next !== date ? ` · 다음은 ${solarLabel(next)}` : ""}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        해마다 음력 {md.month}월 {md.day}일에 돌아와요. 윤달은 평달로{md.day === 30 ? ", 30일이 없는 해엔 29일로" : ""} 쳐요.
      </p>
    </div>
  );
}

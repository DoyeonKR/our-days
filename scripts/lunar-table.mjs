// 음력 표 만들기 — src/lib/lunar.ts 의 LUNAR_TABLE 을 굽는다(2026-12-01).
//
// 한국 음력은 ICU 의 dangi 달력(Intl "ca-dangi" — 한국 표준시 기준 계산)에서 읽는다. 중국 음력 표(흔히 도는 hex 표)를 쓰지
// 않는 이유: 해에 따라 하루가 다르다(2028 설날 — 중국 1/26, 한국 1/27). aquaevent 의 설날 · 추석 표도 같은 달력에서 뽑았다.
//
// 표 모양: 음력 해(LUNAR_FIRST_YEAR 부터)마다 다섯 글자 hex —
//   앞 네 글자 = 그 해 달들(윤달 포함, 순서대로)의 큰달 비트(1 = 30일, 0 = 29일, i 번째 달 = 1 << i)
//   끝 한 글자 = 윤달이 몇 월 뒤에 오나(0 = 윤달 없음)
// 설날(음력 1/1)의 양력 날짜는 첫 해의 설날에서 해마다 일수를 더해 구한다.
//
// 쓰는 법: node scripts/lunar-table.mjs  → 표 문자열과 첫 설날을 찍는다(lunar.ts 에 붙인다).
// lunar.test 가 이 표를 Intl 과 하루하루 견준다 — 표를 고치면 테스트가 말해 준다.

const FIRST = 1900;
const LAST = 2100;
const fmt = new Intl.DateTimeFormat("en-u-ca-dangi", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
const DAY = 86_400_000;

function lunarOf(ms) {
  const parts = fmt.formatToParts(new Date(ms));
  const get = (t) => parts.find((p) => p.type === t)?.value ?? "";
  const m = get("month");
  return { year: Number(get("relatedYear")), month: parseInt(m, 10), leap: /bis/.test(m), day: Number(get("day")) };
}

// 1900 설날부터 2101 설날 조금 뒤까지 하루씩 걸으며 달의 첫날을 모은다
let ms = Date.UTC(1900, 0, 1);
while (lunarOf(ms).year !== FIRST || lunarOf(ms).month !== 1 || lunarOf(ms).day !== 1 || lunarOf(ms).leap) ms += DAY;
const firstNewYear = new Date(ms).toISOString().slice(0, 10);
const years = new Map(); // year → [{month, leap, start}]
const end = Date.UTC(LAST + 1, 2, 31);
for (let t = ms; t <= end; t += DAY) {
  const l = lunarOf(t);
  if (l.day !== 1) continue;
  if (!years.has(l.year)) years.set(l.year, []);
  years.get(l.year).push({ month: l.month, leap: l.leap, start: t });
}
let table = "";
for (let y = FIRST; y <= LAST; y += 1) {
  const months = years.get(y);
  const nextStart = years.get(y + 1)[0].start;
  let bits = 0;
  let leapAfter = 0;
  months.forEach((m, i) => {
    const len = Math.round(((months[i + 1]?.start ?? nextStart) - m.start) / DAY);
    if (len !== 29 && len !== 30) throw new Error(`${y}년 ${m.month}월 길이 ${len}`);
    if (len === 30) bits |= 1 << i;
    if (m.leap) leapAfter = m.month;
  });
  if (months.length !== (leapAfter ? 13 : 12)) throw new Error(`${y}년 달 수 ${months.length}`);
  table += bits.toString(16).padStart(4, "0") + leapAfter.toString(16);
}
console.log(JSON.stringify({ first: FIRST, last: LAST, firstNewYear, length: table.length }));
console.log(table);

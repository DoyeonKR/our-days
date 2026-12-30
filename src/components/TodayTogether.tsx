"use client";

/* 홈 '오늘의 우리' — 매일 하는 일 셋(3초 로그 · 기분 한 줄 · 오늘의 질문)을 한 묶음으로. [2026-09-24 IA 개편]
 *
 * [사용자: "지금 메뉴가 너무 파편화 되어있는 것 같아 홈/기록/계획/함께 여기에서 모을 수 있는걸 다시 모으고"]
 * 예전엔 로그 카드는 홈에, 기분 한 줄과 오늘의 질문은 **함께** 탭에 있었다. 매일 하는 일인데 탭 두 개를
 * 오가야 했고, 활동함에서 기분·질문 행을 누르면 **홈**으로 가서 카드를 못 찾았다(죽은 링크).
 * 이제 셋이 한 화면에 있고, 머리에 "오늘 3개 중 N개"와 연속 기록(모닥불)을 둔다.
 *
 * ⚠ 카드의 id(today-log · today-mood · today-question)는 lib/activity 의 activityRoute(HomeFocus)가
 *   가리키는 과녁이다 — 활동함·푸시 알림이 이 id 로 스크롤한다. 바꾸면 두 곳을 같이 고쳐라(todayhub.test).
 * [2026-12-30 홈 개편] 카드 셋이 늘 다 펼쳐져 있어 이 묶음 하나가 화면 두 장 길이였다. 이제 한 카드 안의 세 줄이고,
 *   **아직 안 한 첫 줄만** 펼쳐서 시작한다. 접힌 줄도 한 줄로 지금 상태를 말한다(누가 남겼는지 · 오늘의 질문 글).
 *   접어도 카드는 그대로 살아 있다(hidden) — 쓰던 답 · 구독 · 진행 알림이 안 끊긴다.
 *
 * ⚠ 진행 여부는 각 카드가 **자기 화면과 같은 기준**으로 알려 준다(onStatus). 여기서 따로 조회하면
 *   '카드엔 했다고 나오는데 머리엔 안 했다고' 같은 어긋남이 생긴다.
 */

import { type ReactNode, useCallback, useEffect, useState } from "react";
import Icon, { type IconName } from "@/components/Icon";
import TodayLogCard from "@/components/TodayLogCard";
import MoodLine from "@/components/MoodLine";
import DailyQuestion from "@/components/DailyQuestion";
import HabitTodayCard from "@/components/HabitTodayCard";
import StreakChip from "@/components/StreakChip";
import type { HomeFocus } from "@/lib/activity";
import { nextRow, rowOpen } from "@/lib/homefold";
import { useDayTick } from "@/lib/useDayTick";

type StepKey = "log" | "mood" | "question";
const STEPS: { k: StepKey; id: HomeFocus; label: string; icon: IconName }[] = [
  { k: "log", id: "today-log", label: "3초 로그", icon: "camera" },
  { k: "mood", id: "today-mood", label: "기분 한 줄", icon: "smile" },
  { k: "question", id: "today-question", label: "오늘의 질문", icon: "question" },
];

/** 접힌 줄을 펴 달라는 신호 — 활동함·푸시로 들어왔는데 접힌 줄만 보이면 안 된다. */
const OPEN_EVENT = "ourdays:home-card";

/** 홈 카드로 스크롤 — 활동함·푸시가 같은 함수를 쓴다. 접혀 있으면 펴고, 잠깐 테두리를 밝혀 어느 카드인지 보여 준다. */
export function focusHomeCard(id: HomeFocus) {
  const el = document.getElementById(id);
  if (!el) return;
  window.dispatchEvent(new CustomEvent<HomeFocus>(OPEN_EVENT, { detail: id }));
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  el.classList.remove("focus-flash");
  void el.offsetWidth; // 같은 카드를 연달아 눌러도 반짝임이 다시 돌게 — 애니를 재시작한다
  el.classList.add("focus-flash");
}

export default function TodayTogether({
  coupleId,
  myUserId,
  myName,
  partnerName,
  partnerId = null,
  onOpenHabits,
  onOpenLog,
}: {
  coupleId: string;
  myUserId: string | null;
  myName: string;
  partnerName: string;
  /** 같이 하는 습관의 '둘 다' 판정 · 하트에 쓴다(없으면 혼자 쓰는 공간으로 본다). */
  partnerId?: string | null;
  /** 습관 카드의 '관리' — 계획 › 습관으로. 없으면 습관 카드를 안 그린다. */
  onOpenHabits?: () => void;
  onOpenLog: (openCapture?: boolean) => void;
}) {
  const [steps, setSteps] = useState<Record<StepKey, StepState>>({ log: WAIT, mood: WAIT, question: WAIT });
  const report = useCallback((k: StepKey, done: boolean, note: string, ready: boolean) => setSteps((p) =>
    // 같은 값이면 이전 객체를 그대로 돌려준다 — 카드의 effect 가 불러도 다시 그리지 않게
    p[k].done === done && p[k].note === note && p[k].ready === ready ? p : { ...p, [k]: { done, note, ready } }), []);
  const onLog = useCallback((d: boolean, note: string, ready: boolean) => report("log", d, note, ready), [report]);
  const onMood = useCallback((d: boolean, note: string, ready: boolean) => report("mood", d, note, ready), [report]);
  const onQuestion = useCallback((d: boolean, note: string, ready: boolean) => report("question", d, note, ready), [report]);
  const done = { log: steps.log.done, mood: steps.mood.done, question: steps.question.done };
  // 진행이 바뀌면(오늘 첫 로그 · 질문 답) 모닥불도 다시 센다 — 예전엔 날짜가 바뀌어야 켜졌다
  const streakKey = `${+done.log}${+done.mood}${+done.question}`;
  return <TodayTogetherFrame steps={steps} streak={<StreakChip coupleId={coupleId} refreshKey={streakKey}/>}
    log={<TodayLogCard coupleId={coupleId} myUserId={myUserId} myName={myName} partnerName={partnerName} onOpen={onOpenLog} onStatus={onLog}/>}
    mood={<MoodLine coupleId={coupleId} myUserId={myUserId} myName={myName} partnerName={partnerName} onStatus={onMood}/>}
    question={<DailyQuestion coupleId={coupleId} myUserId={myUserId} partnerName={partnerName} onStatus={onQuestion}/>}
    habits={onOpenHabits ? <HabitTodayCard coupleId={coupleId} myUserId={myUserId} partnerId={partnerId} partnerName={partnerName} onOpen={onOpenHabits}/> : null}
  />;
}

/** 카드가 알려 준 지금 상태 — ready 는 '서버에 한 번 물어봤다'(그 전엔 안 했다고 말하지 않는다). */
type StepState = { done: boolean; note: string; ready: boolean };
const WAIT: StepState = { done: false, note: "", ready: false };

/** Data-free presentation shell shared by real daily cards and isolated UI verification. */
export function TodayTogetherFrame({ steps, streak, log, mood, question, habits }: {
  steps: Record<StepKey, StepState>;
  streak: ReactNode;
  log: ReactNode;
  mood: ReactNode;
  question: ReactNode;
  /** 같이 하는 습관(2026-11-13 §10.27) — 머리의 '3개 중 N개'와 따로 센다(습관 수는 커플마다 달라서). */
  habits?: ReactNode;
}) {
  const n = STEPS.filter((st) => steps[st.k].done).length;
  const ringR = 19, ringC = 2 * Math.PI * ringR;
  const ringOff = ringC * (1 - n / STEPS.length);

  // 펼친 줄 = 내가 고른 것 > 저절로 펼친 것(아직 안 한 첫 줄). 고른 것은 그날만 기억한다.
  const day = useDayTick();
  const [mem, setMem] = useState<{ day: string; pick: Partial<Record<StepKey, boolean>>; kept: StepKey[] }>({ day, pick: {}, kept: [] });
  const { pick, kept } = mem.day === day ? mem : { pick: {} as Partial<Record<StepKey, boolean>>, kept: [] as StepKey[] };
  const next = nextRow(STEPS.map((st) => st.k), steps);
  const setOpen = useCallback((k: StepKey, open: boolean) => setMem((m) => (
    m.day === day ? { ...m, pick: { ...m.pick, [k]: open } } : { day, pick: { [k]: open }, kept: [] }
  )), [day]);
  // 손댄 줄은 다 해도 저절로 접지 않는다 — 방금 누른 자리가 발밑에서 접히면 화면이 튄다
  const keep = () => {
    if (next && !kept.includes(next)) setMem({ day, pick, kept: [...kept, next] });
  };
  useEffect(() => {
    const onAsk = (e: Event) => {
      const st = STEPS.find((x) => x.id === (e as CustomEvent<HomeFocus>).detail);
      if (st) setOpen(st.k, true);
    };
    window.addEventListener(OPEN_EVENT, onAsk);
    return () => window.removeEventListener(OPEN_EVENT, onAsk);
  }, [setOpen]);

  const row = (st: (typeof STEPS)[number], body: ReactNode) => {
    const { done, note, ready } = steps[st.k], open = rowOpen(st.k, next, pick, kept);
    return <>
      <h3 className="home-daily-head">
        <button type="button" className={`tap ${done ? "is-done" : ""}`} aria-expanded={open} aria-controls={`${st.id}-body`} onClick={() => setOpen(st.k, !open)}>
          <span className="home-daily-mark" aria-hidden="true"><Icon name={done ? "check" : st.icon} size={17} /></span>
          <span className="home-daily-text">
            <strong>{st.label}{done && <span className="sr-only"> 완료</span>}</strong>
            <small>{ready ? note : "불러오는 중"}</small>
          </span>
          <Icon name="chevronDown" size={16} className="home-daily-caret" />
        </button>
      </h3>
      <div id={`${st.id}-body`} className="home-daily-body" hidden={!open}>{body}</div>
    </>;
  };

  return (
    <section className={`home-daily-v3 home-daily-v4 ${n === STEPS.length ? "is-all-done" : ""}`} aria-label="오늘의 우리">
      <div className="home-daily-hub" onPointerDownCapture={keep} onFocusCapture={keep}>
        <header className="home-daily-heading">
          <div className="min-w-0">
            <h2>오늘의 우리</h2>
            <p className="home-daily-sub">{n === STEPS.length ? "오늘 몫을 다 남겼어요" : "오늘 남길 작은 기록 셋"}</p>
          </div>
          <div className="home-daily-count">
            {streak}
            <div className="home-daily-ring" role="progressbar" aria-label="오늘 기록 달성률" aria-valuemin={0} aria-valuemax={3} aria-valuenow={n}>
              <svg viewBox="0 0 46 46" width={46} height={46} aria-hidden="true">
                <circle cx="23" cy="23" r={ringR} className="home-ring-track" />
                <circle cx="23" cy="23" r={ringR} className="home-ring-fill" strokeDasharray={ringC} strokeDashoffset={ringOff} transform="rotate(-90 23 23)" />
              </svg>
              <strong>{n}<small> / {STEPS.length}</small></strong>
            </div>
          </div>
        </header>
        <div id="today-log" className="home-daily-row scroll-mt-[calc(env(safe-area-inset-top)+12px)]">
          {row(STEPS[0], log)}
        </div>
        <div id="today-mood" className="home-daily-row scroll-mt-[calc(env(safe-area-inset-top)+12px)]">
          {row(STEPS[1], mood)}
        </div>
        <div id="today-question" className="home-daily-row scroll-mt-[calc(env(safe-area-inset-top)+12px)]">
          {row(STEPS[2], question)}
        </div>
      </div>
      {/* 습관 카드는 자기 자리(#today-habit 감싸개)를 스스로 그린다 — 표가 없거나 숨을 땐 빈 여백도 안 남게 */}
      {habits}
    </section>
  );
}

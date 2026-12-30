"use client";

import Icon from "@/components/Icon";

export function HomeNextPlan({ event, onOpen, onAdd }: {event: {label:string; dday:string; emoji:string; days:number} | null; onOpen:()=>void; onAdd:()=>void}) {
  return <section className="home-next-plan" aria-label="다음 일정">
    {event ? <button type="button" className="tap home-plan-ticket" onClick={onOpen} aria-label={`다음 일정 ${event.label} ${event.dday} — 계획에서 보기`}>
      <span className={`home-ticket-date ${event.days === 0 ? "is-today" : ""}`}><strong>{event.dday}</strong></span>
      <span className="home-ticket-body"><small>다음 일정</small><strong><span aria-hidden="true">{event.emoji}</span> {event.label}</strong></span>
      <Icon name="chevronRight" size={16} className="home-ticket-arrow"/>
    </button> : <button type="button" className="tap home-plan-empty" onClick={onAdd}><Icon name="plus" size={22}/><span><strong>기다려지는 약속을 만들어볼까요?</strong><small>둘만의 다음 장면, 일정 추가하기</small></span></button>}
  </section>;
}

export function HomeJournalEnd({ onOpen }: {onOpen:()=>void}) {
  return <button type="button" onClick={onOpen} className="tap home-journal-end"><span aria-hidden="true">✦</span><span><small>지난 기록</small><strong>우리의 이야기는 계속 쌓이는 중</strong><span>지난 기록 펼쳐보기 →</span></span></button>;
}

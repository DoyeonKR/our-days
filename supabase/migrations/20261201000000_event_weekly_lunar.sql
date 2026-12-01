-- 일정 매주 반복 · 음력 반복 [2026-12-01, README §10.33]
--
-- [사용자: "1번 2번 진행해" — 기능 점검 목록의 1번(일정 반복에 '매주'가 없다) · 2번(음력 날짜가 없다)]
--
-- 1) 매주 — recurrence 에 'weekly'. 시작일과 같은 요일마다(계산은 앱 · 알림 함수 — 서버는 값만 받는다).
--    events_recurrence_valid 를 넓힌다. NOT VALID 그대로(옛 행은 이미 셋 중 하나라 검사할 것이 없다).
--    sync_event_recurrence 는 repeat_yearly := (recurrence = 'yearly') 라 매주는 repeat_yearly = false — 고치지 않는다.
-- 2) 음력 — lunar_md text('MM-DD' = 음력 월 · 일). 매년 반복일 때만 뜻이 있다(앱이 매년이 아니면 비워 보낸다).
--    event_date 는 그대로 양력(첫 회차)이라 옛 앱 · 옛 알림 함수는 양력으로 해마다 반복한다(틀린 날이지만 깨지지는 않는다).
--    윤달 · 작은달(29일) 규칙은 앱의 lunar.ts 한 곳: 평달로, 없는 30일은 29일로.
--    CHECK 는 새 칸의 모양만 본다 — 옛 앱은 이 칸을 안 보내므로 옛 앱의 저장이 거절될 일은 없다.
--
-- 멱등 · 한 트랜잭션 · 행을 지우거나 바꾸지 않는다. 표 단위 권한(couple_events)이라 새 grant 는 없다.
-- 실시간 등록은 표 단위라 새 칸도 그대로 실린다.

begin;

alter table public.couple_events drop constraint if exists events_recurrence_valid;
alter table public.couple_events add constraint events_recurrence_valid
  check (recurrence in ('none', 'weekly', 'monthly', 'yearly')) not valid;

alter table public.couple_events add column if not exists lunar_md text;
alter table public.couple_events drop constraint if exists events_lunar_md_valid;
alter table public.couple_events add constraint events_lunar_md_valid
  check (lunar_md is null or lunar_md ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|30)$') not valid;

notify pgrst, 'reload schema';
commit;

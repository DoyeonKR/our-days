-- 데이트 날짜 정하기(2026-11-30, README §10.31) — 한 사람이 후보 날을 올리면 둘이 되는 날을 찍고, 겹친 날을 일정으로 정한다.
--   date_polls      : 정할 일 하나(이름 40자 · 후보 날 1~14개 · 시간 선택 · 메모 200자). 커플 공유 — 버킷과 같은 규칙(둘 다 고치고 지운다).
--                     정하면 chosen_day · event_id(만든 일정) · closed_at 을 적는다. 일정을 지우면 event_id 만 비운다.
--   date_poll_picks : 사람마다 한 줄(기본키 (poll_id, user_id)) — 되는 날 목록. 후보 날 안에서만(정책이 막는다). 고쳐 쓰기는 upsert.
-- 서버가 지키는 것: 이름 · 후보 날 수 · 시간 · 메모 CHECK, 커플당 아직 안 정한 것 20개(PT422), 고르기는 내 줄 · 그 정할 일의 커플 · 후보 날 안.
-- 계정 삭제: 만든 사람(created_by) · 고른 사람(user_id) → auth.users 연쇄 — purge_account_data 를 다시 정의하지 않는다.
-- 여러 번 돌려도 같은 결과(GitHub 연동이 한 번 더 실행해도 안전). 이 파일은 기존 행을 지우지도 바꾸지도 않는다.
begin;

-- ── 1) 표 ────────────────────────────────────────────────────────────────────
create table if not exists public.date_polls (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  title       text not null,
  note        text,
  days        date[] not null,
  at_time     text,
  created_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chosen_day  date,
  event_id    uuid references public.couple_events(id) on delete set null,
  closed_at   timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint date_polls_title_len check (char_length(title) between 1 and 40 and title = btrim(title)),
  constraint date_polls_note_len check (note is null or char_length(note) <= 200),
  constraint date_polls_days check (cardinality(days) between 1 and 14),
  constraint date_polls_time check (at_time is null or at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  constraint date_polls_chosen check (chosen_day is null or chosen_day = any(days))
);
create index if not exists date_polls_couple_idx on public.date_polls (couple_id, created_at desc);
create index if not exists date_polls_created_by_idx on public.date_polls (created_by);
create index if not exists date_polls_event_idx on public.date_polls (event_id);
alter table public.date_polls enable row level security;

create table if not exists public.date_poll_picks (
  poll_id    uuid not null references public.date_polls(id) on delete cascade,
  couple_id  uuid not null references public.couples(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  days       date[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (poll_id, user_id),
  constraint date_poll_picks_days check (cardinality(days) <= 14)
);
create index if not exists date_poll_picks_couple_idx on public.date_poll_picks (couple_id);
create index if not exists date_poll_picks_user_idx on public.date_poll_picks (user_id);
alter table public.date_poll_picks enable row level security;

-- ── 2) 정책 — 집합 조회 · to authenticated(README §5 'RLS 규약') ────────────────
drop policy if exists polls_select on public.date_polls;
drop policy if exists polls_insert on public.date_polls;
drop policy if exists polls_update on public.date_polls;
drop policy if exists polls_delete on public.date_polls;
create policy polls_select on public.date_polls for select to authenticated
  using (couple_id in (select private.my_couple_ids()));
create policy polls_insert on public.date_polls for insert to authenticated
  with check (couple_id in (select private.my_couple_ids()) and created_by = (select auth.uid()));
create policy polls_update on public.date_polls for update to authenticated
  using (couple_id in (select private.my_couple_ids()))
  with check (couple_id in (select private.my_couple_ids()));
create policy polls_delete on public.date_polls for delete to authenticated
  using (couple_id in (select private.my_couple_ids()));

drop policy if exists picks_select on public.date_poll_picks;
drop policy if exists picks_insert on public.date_poll_picks;
drop policy if exists picks_update on public.date_poll_picks;
create policy picks_select on public.date_poll_picks for select to authenticated
  using (couple_id in (select private.my_couple_ids()));
create policy picks_insert on public.date_poll_picks for insert to authenticated with check (
  couple_id in (select private.my_couple_ids()) and user_id = (select auth.uid())
  and couple_id = (select p.couple_id from public.date_polls p where p.id = date_poll_picks.poll_id)
  and days <@ (select p.days from public.date_polls p where p.id = date_poll_picks.poll_id)
);
create policy picks_update on public.date_poll_picks for update to authenticated
  using (user_id = (select auth.uid()) and couple_id in (select private.my_couple_ids()))
  with check (
    couple_id in (select private.my_couple_ids()) and user_id = (select auth.uid())
    and couple_id = (select p.couple_id from public.date_polls p where p.id = date_poll_picks.poll_id)
    and days <@ (select p.days from public.date_polls p where p.id = date_poll_picks.poll_id)
  );
-- 고른 줄을 지우는 정책은 없다 — 다 빼면 빈 목록으로 고친다. 정할 일을 지우면 연쇄로 사라진다.

-- ── 3) 트리거 — 갱신 시각 · 만든 사람 고정 · 커플당 20개 · 활동함 ─────────────────
create or replace function private.polls_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.polls_touch() from public, anon, authenticated;
drop trigger if exists date_polls_touch on public.date_polls;
create trigger date_polls_touch before update on public.date_polls
  for each row execute function private.polls_touch();
drop trigger if exists date_poll_picks_touch on public.date_poll_picks;
create trigger date_poll_picks_touch before update on public.date_poll_picks
  for each row execute function private.polls_touch();

-- 만든 사람 스푸핑 막기 — 일정 · 습관과 같은 함수(서비스 롤 = 계정 삭제만 넘긴다)
drop trigger if exists polls_created_by_immutable on public.date_polls;
create trigger polls_created_by_immutable before update on public.date_polls
  for each row execute function public.forbid_created_by_change();

-- 아직 안 정한 것은 커플당 20개(앱의 POLL_OPEN_MAX 와 같은 값). 같은 커플의 동시 추가는 커플 단위 잠금으로 줄을 세운다.
create or replace function private.polls_cap()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('ourdays:polls:' || new.couple_id::text));
  if (select count(*) from public.date_polls p where p.couple_id = new.couple_id and p.closed_at is null) >= 20 then
    raise exception 'too many open polls' using errcode = 'PT422';
  end if;
  return new;
end;
$$;
revoke all on function private.polls_cap() from public, anon, authenticated;
drop trigger if exists date_polls_cap on public.date_polls;
create trigger date_polls_cap before insert on public.date_polls
  for each row execute function private.polls_cap();

drop trigger if exists activity_on_poll on public.date_polls;
create trigger activity_on_poll after insert on public.date_polls
  for each row execute function public.capture_couple_activity('poll', 'title');

-- ── 4) 실시간 ─────────────────────────────────────────────────────────────────
do $$ begin
  alter publication supabase_realtime add table public.date_polls;
exception when duplicate_object then null; when undefined_object then null; end $$; -- 재실행 멱등
do $$ begin
  alter publication supabase_realtime add table public.date_poll_picks;
exception when duplicate_object then null; when undefined_object then null; end $$;

notify pgrst, 'reload schema';
commit;

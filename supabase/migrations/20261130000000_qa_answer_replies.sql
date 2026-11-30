-- 오늘의 질문 — 상대 답에 반응 · 한 줄(2026-11-30, README §10.30).
--   qa_answer_replies : 답 하나에 한 사람이 한 줄(기본키는 id, (answer_id, user_id) 는 unique) — 이모지 하나 · 한 줄(80자) 중 하나 이상.
--   고쳐 쓰기는 같은 줄을 고친다(upsert — 재시도해도 같다). 지우면 줄이 사라진다.
-- 서버가 지키는 것: 공개 규칙 그대로 — 내가 그 질문에 답했어야 보이고(select) · 남길 수 있다(insert · update).
--   반응은 **상대의 답**에만(내 답에 내가 다는 줄은 없다), 그 답이 같은 커플 · 같은 질문이어야 한다.
--   반응이 생기는 때는 둘 다 답한 뒤라 활동함 · 푸시가 상대의 답을 미리 흘리지 않는다. 활동함엔 본문을 싣지 않는다(summary 없음).
-- 계정 삭제: user_id → auth.users 연쇄 · 답(qa_answers)이 지워지면 연쇄로 사라진다 — purge_account_data 를 다시 정의하지 않는다.
-- 여러 번 돌려도 같은 결과(GitHub 연동이 한 번 더 실행해도 안전). 이 파일은 기존 행을 지우지도 바꾸지도 않는다.
begin;

-- ── 1) 표 ────────────────────────────────────────────────────────────────────
create table if not exists public.qa_answer_replies (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  answer_id   uuid not null references public.qa_answers(id) on delete cascade,
  question_id text not null,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  emoji       text,
  body        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint qa_answer_replies_one unique (answer_id, user_id),
  constraint qa_answer_replies_emoji check (emoji is null or char_length(emoji) between 1 and 8),
  constraint qa_answer_replies_body check (body is null or (char_length(body) between 1 and 80 and body = btrim(body))),
  constraint qa_answer_replies_some check (emoji is not null or body is not null)
);
create index if not exists qa_answer_replies_couple_q_idx on public.qa_answer_replies (couple_id, question_id);
create index if not exists qa_answer_replies_user_idx on public.qa_answer_replies (user_id);
alter table public.qa_answer_replies enable row level security;

-- ── 2) 정책 — 집합 조회 · to authenticated · 공개 규칙(qa_i_answered) ─────────────
drop policy if exists qar_select on public.qa_answer_replies;
drop policy if exists qar_insert on public.qa_answer_replies;
drop policy if exists qar_update on public.qa_answer_replies;
drop policy if exists qar_delete on public.qa_answer_replies;
create policy qar_select on public.qa_answer_replies for select to authenticated
  using (couple_id in (select private.my_couple_ids()) and public.qa_i_answered(couple_id, question_id));
create policy qar_insert on public.qa_answer_replies for insert to authenticated with check (
  couple_id in (select private.my_couple_ids()) and user_id = (select auth.uid())
  and public.qa_i_answered(couple_id, question_id)
  and exists (
    select 1 from public.qa_answers a
     where a.id = qa_answer_replies.answer_id
       and a.couple_id = qa_answer_replies.couple_id
       and a.question_id = qa_answer_replies.question_id
       and a.user_id <> (select auth.uid())
  )
);
create policy qar_update on public.qa_answer_replies for update to authenticated
  using (user_id = (select auth.uid()) and couple_id in (select private.my_couple_ids()))
  with check (
    couple_id in (select private.my_couple_ids()) and user_id = (select auth.uid())
    and public.qa_i_answered(couple_id, question_id)
    and exists (
      select 1 from public.qa_answers a
       where a.id = qa_answer_replies.answer_id
         and a.couple_id = qa_answer_replies.couple_id
         and a.question_id = qa_answer_replies.question_id
         and a.user_id <> (select auth.uid())
    )
  );
create policy qar_delete on public.qa_answer_replies for delete to authenticated
  using (user_id = (select auth.uid()) and couple_id in (select private.my_couple_ids()));

-- ── 3) 트리거 — 갱신 시각 · 활동함(본문 없이) ───────────────────────────────────
create or replace function private.qa_replies_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.qa_replies_touch() from public, anon, authenticated;
drop trigger if exists qa_answer_replies_touch on public.qa_answer_replies;
create trigger qa_answer_replies_touch before update on public.qa_answer_replies
  for each row execute function private.qa_replies_touch();

drop trigger if exists activity_on_answer_reply on public.qa_answer_replies;
create trigger activity_on_answer_reply after insert on public.qa_answer_replies
  for each row execute function public.capture_couple_activity('answer_reply', '');

-- ── 4) 실시간 ─────────────────────────────────────────────────────────────────
do $$ begin
  alter publication supabase_realtime add table public.qa_answer_replies;
exception when duplicate_object then null; when undefined_object then null; end $$; -- 재실행 멱등

notify pgrst, 'reload schema';
commit;

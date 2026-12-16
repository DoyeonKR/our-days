-- 세 사람 수조의 물고기 목록(읽기 전용 — select 하나뿐이라 아무것도 바꾸지 않는다).
-- Supabase 대시보드 → SQL Editor 에 붙여 넣고 실행한 뒤 나온 줄을 세션에 붙여 넣는다.
-- 실행하기 전에 아래 '애칭1|애칭2|애칭3' 을 찾을 사람의 애칭으로 바꾼다(이 레포에는 이름을 적지 않는다).
-- 애칭은 사용자가 바꿀 수 있어 이름의 일부로 찾는다. 다른 사람이 섞여 나오면 '애칭' 칸으로 가려낸다.
with who as (
  select m.couple_id, string_agg(coalesce(m.nickname, '(없음)'), ' · ' order by m.joined_at) as names
  from public.couple_members m
  group by m.couple_id
  having bool_or(m.nickname ~ '애칭1|애칭2|애칭3')
), fish as (
  select w.names, f ->> 'family' as family, coalesce(f ->> 'species', '-') as species, coalesce(f ->> 'stage', '-') as stage, count(*) as n
  from who w
  join public.couple_island i on i.couple_id = w.couple_id
  cross join lateral jsonb_array_elements(case when jsonb_typeof(i.state -> 'aquarium' -> 'fish') = 'array' then i.state -> 'aquarium' -> 'fish' else '[]'::jsonb end) as f
  group by 1, 2, 3, 4
)
select w.names as "애칭", coalesce(string_agg(x.family || '/' || x.species || '/' || x.stage || ' x' || x.n, ', ' order by x.n desc, x.family), '(물고기 없음)') as "계열/종/단계 x마리"
from who w left join fish x on x.names = w.names
group by w.names;

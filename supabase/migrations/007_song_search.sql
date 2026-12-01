-- Dropin 7단계: 곡 검색 개선 (띄어쓰기·기호 무시, 초성, 조합 중인 글자, 한글 가수명, 오타)
-- 적용: Supabase SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 된다. (003 다음에 실행)
-- 실행한 뒤 backend에서 upload_songs.py --upload로 검색 칸을 채운다.
--
-- 칸을 더하기만 해서, 예전 앱의 검색은 그대로 동작한다.

alter table public.songs add column if not exists search_key text not null default '';
alter table public.songs add column if not exists jamo text not null default '';
alter table public.songs add column if not exists initials text not null default '';

create index if not exists songs_search_key_trgm on public.songs using gin (search_key extensions.gin_trgm_ops);
create index if not exists songs_jamo_trgm on public.songs using gin (jamo extensions.gin_trgm_ops);
create index if not exists songs_initials_trgm on public.songs using gin (initials extensions.gin_trgm_ops);

-- 맞는 곡이 없을 때(오타): 자모로 푼 글자가 가장 비슷한 곡
create or replace function public.search_songs_fuzzy(q text, how_many integer default 8)
returns setof public.songs language sql stable set search_path = '' as $$
  select * from public.songs
  where jamo <> '' and extensions.word_similarity(q, jamo) >= 0.5
  order by extensions.word_similarity(q, jamo) desc, rank
  limit least(how_many, 20)
$$;
grant usage on schema extensions to service_role;
revoke all on function public.search_songs_fuzzy(text, integer) from public, anon, authenticated;
grant execute on function public.search_songs_fuzzy(text, integer) to service_role;

select 'ok' as result;

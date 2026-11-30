-- Dropin 3단계: 곡 목록
-- 적용: Supabase > SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 된다.
-- 곡은 backend/upload_songs.py로 올린다.
--
-- 화면(브라우저)은 이 표를 직접 읽거나 쓰지 못한다. 파이썬 백엔드(Secret key)만 다룬다.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;  -- 곡명 중간 글자 검색용

create table if not exists public.songs (
  id text primary key check (id ~ '^[0-9]{1,20}$'),   -- iTunes 곡 ID
  title text not null,
  artist text not null,
  title_us text not null,
  artist_us text not null,
  korean boolean not null default false,
  artwork text not null check (artwork like 'https://%'),
  preview text not null check (preview like 'https://%'),  -- 미리듣기 없는 곡은 담지 않는다
  url text not null check (url like 'https://%'),
  carol boolean not null default false,
  rank integer not null default 100000,                -- 작을수록 검색에서 앞
  search text generated always as (lower(title || ' ' || artist || ' ' || title_us || ' ' || artist_us)) stored,
  created_at timestamptz not null default now()
);

create index if not exists songs_search_trgm on public.songs using gin (search extensions.gin_trgm_ops);

alter table public.songs enable row level security;
revoke all on public.songs from anon, authenticated;
grant select, insert, update, delete on public.songs to service_role;

-- 곡 수와 차지하는 크기 확인용
create or replace function public.song_stats()
returns json language sql stable set search_path = '' as $$
  select json_build_object(
    'songs', (select count(*) from public.songs),
    'songs_bytes', pg_catalog.pg_total_relation_size('public.songs'::regclass),
    'database_bytes', pg_catalog.pg_database_size(pg_catalog.current_database())
  )
$$;
revoke all on function public.song_stats() from public, anon, authenticated;
grant execute on function public.song_stats() to service_role;

select 'ok' as result;

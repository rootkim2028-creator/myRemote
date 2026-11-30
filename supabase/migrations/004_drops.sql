-- Dropin 4단계: 모두가 함께 보는 드랍과 반응 수
-- 적용: Supabase > SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 된다. (001, 002 다음에 실행)
--
-- 화면(브라우저)은 이 표를 직접 읽거나 쓰지 못한다. 파이썬 백엔드(Secret key)만 다룬다.
-- 계정을 지우면 profiles와 함께 그 사람의 드랍도 지워진다.

create table if not exists public.drops (
  id text primary key check (id ~ '^u-[0-9a-f]{32}$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  space_id text not null check (char_length(space_id) between 1 and 20),
  song jsonb not null,                       -- 서버가 곡 ID로 확인한 곡 정보
  moods text[] not null check (cardinality(moods) between 1 and 2
    and moods <@ array['dawn','dream','energy','excite','calm','lonely','comfort','focus']),
  memo text not null default '' check (char_length(memo) <= 40),
  -- 비어 있으면 한줄평 없음. hidden은 글을 남기지 않는다
  memo_status text check (memo_status in ('visible', 'review', 'hidden', 'unavailable')),
  crisis boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists drops_recent on public.drops (created_at desc);
create index if not exists drops_by_user on public.drops (user_id, created_at desc);

alter table public.drops enable row level security;
revoke all on public.drops from anon, authenticated;
grant select, insert, update, delete on public.drops to service_role;

-- 드랍별 반응 수 {드랍 ID: [이모지 4종의 수]}. except_user의 반응은 뺀다 (화면에서 내 것은 따로 더한다)
create or replace function public.reaction_counts(except_user uuid default null)
returns json language sql stable set search_path = '' as $$
  select coalesce(json_object_agg(drop_id, counts), '{}'::json)
  from (
    select drop_id, json_build_array(
      count(*) filter (where emoji = 0), count(*) filter (where emoji = 1),
      count(*) filter (where emoji = 2), count(*) filter (where emoji = 3)) as counts
    from public.reactions
    where except_user is null or user_id <> except_user
    group by drop_id
  ) as grouped
$$;
revoke all on function public.reaction_counts(uuid) from public, anon, authenticated;
grant execute on function public.reaction_counts(uuid) to service_role;

select 'ok' as result;

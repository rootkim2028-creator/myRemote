-- Dropin 2단계: 계정에 저장하는 곡과 반응
-- 적용: Supabase > SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 된다. (001 다음에 실행)
--
-- 화면(브라우저)은 이 표를 직접 읽거나 쓰지 못한다. 파이썬 백엔드(Secret key)만 다룬다.
-- 계정을 지우면 그 사람의 줄도 함께 지워진다.

create table if not exists public.bookmarks (
  user_id uuid not null references auth.users (id) on delete cascade,
  song_id text not null check (char_length(song_id) between 1 and 20),
  song jsonb not null,                -- 목록을 그리는 데 필요한 곡 정보 (제목, 가수, 커버, 미리듣기 주소)
  place text not null check (char_length(place) <= 40),  -- 처음 발견한 장소
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create table if not exists public.reactions (
  user_id uuid not null references auth.users (id) on delete cascade,
  drop_id text not null check (char_length(drop_id) between 1 and 80),
  emoji smallint not null check (emoji between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, drop_id, emoji) -- 같은 이모지는 1회, 서로 다른 이모지는 최대 4종
);

alter table public.bookmarks enable row level security;
alter table public.reactions enable row level security;
revoke all on public.bookmarks, public.reactions from anon, authenticated;
grant select, insert, update, delete on public.bookmarks, public.reactions to service_role;

select 'ok' as result;

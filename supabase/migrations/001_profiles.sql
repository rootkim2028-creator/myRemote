-- Dropin 1단계: 프로필 표와 프로필 사진 저장소
-- 적용: Supabase > SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 된다.
--
-- 화면(브라우저)은 이 표를 직접 읽거나 쓰지 못한다. 파이썬 백엔드(Secret key)만 다룬다.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 12),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 닉네임은 대소문자를 구분하지 않고 겹칠 수 없다
create unique index if not exists profiles_nickname_unique on public.profiles (lower(nickname));

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.profiles to service_role;

-- 프로필 사진: 누구나 볼 수 있고, 올리기와 지우기는 백엔드만 한다 (4MB, JPG·PNG·WEBP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

select 'ok' as result;

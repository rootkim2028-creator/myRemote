-- Dropin: 한 계정이 드랍 하나에 서로 다른 이모지 최대 4종을 누를 수 있게 변경
-- 적용: Supabase SQL Editor에서 실행. 여러 번 실행해도 된다. (002 다음에 실행) 기존 반응은 그대로 보존한다.

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.reactions'::regclass
      and contype = 'p'
      and pg_get_constraintdef(oid) = 'PRIMARY KEY (user_id, drop_id, emoji)'
  ) then
    alter table public.reactions drop constraint if exists reactions_pkey;
    alter table public.reactions
      add constraint reactions_pkey primary key (user_id, drop_id, emoji);
  end if;
end;
$$;

select 'ok' as result;

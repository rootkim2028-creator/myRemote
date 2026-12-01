-- Dropin 5단계: 드랍의 지도 핀 위치
-- 적용: Supabase > SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 된다. (004 다음에 실행)
--
-- 이용자가 지도에서 직접 놓은 위치만 저장한다. 비어 있으면 화면이 자리를 정한다.
-- 학교 경계 안인지는 파이썬 백엔드가 확인한다.

alter table public.drops add column if not exists lng double precision;
alter table public.drops add column if not exists lat double precision;

alter table public.drops drop constraint if exists drops_pin_check;
alter table public.drops add constraint drops_pin_check check (
  (lng is null and lat is null)
  or (lng is not null and lat is not null and lng between 124 and 132 and lat between 33 and 39)
);

select 'ok' as result;

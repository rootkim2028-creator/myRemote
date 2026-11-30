// Supabase 로그인 연결. 설정이 없으면 null이고, 앱은 로그인 없이 동작한다.
// 화면에는 Publishable key만 쓴다. 데이터 저장은 파이썬 백엔드가 한다.
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;

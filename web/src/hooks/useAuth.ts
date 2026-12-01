'use client';

// 로그인 상태와 내 프로필. 로그인은 Supabase, 프로필 저장·탈퇴는 파이썬 백엔드(/api/me).
import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export interface Profile {
  nickname: string;
  avatarUrl: string | null;
}

/** off 설정 없음 · loading 확인 중 · out 로그인 안 함 · setup 닉네임 필요 · ready 사용 중 · error 확인 실패 */
export type AuthStatus = 'off' | 'loading' | 'out' | 'setup' | 'ready' | 'error';

const MESSAGES: Record<string, string> = {
  NICKNAME_TAKEN: '이미 사용 중인 닉네임이에요.',
  NICKNAME_FORMAT: '닉네임은 2~12자의 한글, 영문, 숫자, 밑줄(_)로 지어주세요.',
  NICKNAME_NOT_ALLOWED: '욕설, 혐오, 선정적인 표현이나 운영자 사칭은 쓸 수 없어요.',
  IMAGE_TOO_LARGE: '4MB 이하의 사진만 올릴 수 있어요.',
  IMAGE_FORMAT: 'JPG, PNG, WEBP 사진만 올릴 수 있어요.',
  DB_NOT_READY: '저장소가 아직 준비되지 않았어요. (Supabase SQL 실행 필요)',
  AUTH_NOT_CONFIGURED: '서버의 로그인 설정이 필요해요.',
  LOGIN_REQUIRED: '다시 로그인해 주세요.',
  over_request_rate_limit: '요청이 많아요. 잠시 뒤 다시 해주세요.',
};

export const authMessage = (error: unknown) => {
  const code = error instanceof Error ? ((error as Error & { code?: string }).code ?? error.message) : String(error);
  return MESSAGES[code] ?? '처리하지 못했어요. 파이썬 서버가 켜져 있는지 확인하고 다시 해주세요.';
};

/** 로그인 증표를 붙여 파이썬 백엔드의 /api/me를 부른다 */
export async function accountApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = (await supabase!.auth.getSession()).data.session?.access_token;
  // 로그인하지 않았으면 증표를 보내지 않는다 (둘러보기 요청)
  const response = await fetch(path, { ...init, headers: { ...init.headers, ...(token && { Authorization: `Bearer ${token}` }) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error ?? `HTTP ${response.status}`), { code: body.error });
  return body as T;
}

const here = () => window.location.origin + window.location.pathname;

export function useAuth(onNotice: (message: string) => void) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [account, setAccount] = useState<{ id: string; profile: Profile | null; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const notice = useRef(onNotice);
  const user = session?.user;
  const userId = user?.id;

  useEffect(() => {
    notice.current = onNotice;
  }, [onNotice]);

  useEffect(() => {
    if (!supabase) return;
    // 구글 로그인에서 오류가 나서 돌아온 경우: 이유를 알려주고 주소를 정리한다
    const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
    const code = params.get('error_code') ?? params.get('error');
    if (code) {
      window.history.replaceState(null, '', window.location.pathname);
      setTimeout(() => notice.current(code === 'access_denied' ? '로그인을 취소했어요.' : authMessage(code)), 0);
    }
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    accountApi<{ profile: Profile | null }>('/api/me')
      .then(({ profile }) => alive && setAccount({ id: userId, profile }))
      .catch((error: Error & { code?: string }) => {
        if (!alive) return;
        // 지워진 계정의 증표가 남아 있으면 이 브라우저에서만 로그아웃한다
        if (error.code === 'LOGIN_REQUIRED') void supabase!.auth.signOut({ scope: 'local' });
        else setAccount({ id: userId, profile: null, error: error.code ?? error.message });
      });
    return () => {
      alive = false;
    };
  }, [userId, attempt]);

  const mine = account && account.id === userId ? account : null;
  const status: AuthStatus = !supabase ? 'off'
    : session === undefined ? 'loading'
    : !userId ? 'out'
    : !mine ? 'loading'
    : mine.error ? 'error'
    : mine.profile ? 'ready' : 'setup';

  const google = user?.identities?.find((i) => i.provider === 'google')?.identity_data;
  const googlePhoto = (google?.avatar_url ?? google?.picture ?? user?.user_metadata?.avatar_url ?? null) as string | null;

  const check = async (result: Promise<{ error: Error | null }>) => {
    const { error } = await result;
    if (error) throw error;
  };
  const signInWithGoogle = useCallback(() => check(supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here(), queryParams: { prompt: 'select_account' } } })), []);
  const signOut = useCallback(() => check(supabase!.auth.signOut({ scope: 'local' })), []);

  const saveNickname = useCallback(async (nickname: string) => {
    const { profile } = await accountApi<{ profile: Profile }>('/api/me/profile', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nickname }),
    });
    setAccount({ id: userId!, profile });
  }, [userId]);

  const uploadAvatar = useCallback(async (file: File) => {
    const { profile } = await accountApi<{ profile: Profile }>('/api/me/avatar', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
    setAccount({ id: userId!, profile });
  }, [userId]);

  const deleteAccount = useCallback(async () => {
    await accountApi('/api/me', { method: 'DELETE' });
    await supabase!.auth.signOut({ scope: 'local' });
  }, []);

  return {
    status,
    userId: userId ?? null,
    email: user?.email ?? '',
    profile: mine?.profile ?? null,
    /** 직접 올린 사진이 없으면 구글 사진 */
    photo: mine?.profile?.avatarUrl ?? googlePhoto,
    errorMessage: mine?.error ? authMessage(mine.error) : '',
    retry: () => { setAccount(null); setAttempt((n) => n + 1); },
    signInWithGoogle, signOut, saveNickname, uploadAvatar, deleteAccount,
  };
}

export type Auth = ReturnType<typeof useAuth>;

import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { sealSession, spotifyCookieOptions, SESSION_COOKIE, STATE_COOKIE, VERIFIER_COOKIE } from '@/lib/spotify/session';

// 개발 서버는 request.url의 주소를 localhost로 바꾸므로, 쿠키가 저장된 주소(Redirect URI)로 돌아간다
const appUrl = (request: Request) => process.env.SPOTIFY_REDIRECT_URI || request.url;

function backToApp(request: Request, result: string) {
  const response = NextResponse.redirect(new URL(`/?spotify=${encodeURIComponent(result)}`, appUrl(request)));
  response.cookies.set(STATE_COOKIE, '', { ...spotifyCookieOptions(request.url, 0), maxAge: 0 });
  response.cookies.set(VERIFIER_COOKIE, '', { ...spotifyCookieOptions(request.url, 0), maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state') ?? '';
  const error = url.searchParams.get('error');
  if (error) return backToApp(request, error === 'access_denied' ? 'cancelled' : 'failed');

  const expectedState = request.cookies.get(STATE_COOKIE)?.value ?? '';
  const verifier = request.cookies.get(VERIFIER_COOKIE)?.value;
  const validState = expectedState.length === state.length && expectedState.length > 0 && timingSafeEqual(Buffer.from(expectedState), Buffer.from(state));
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;
  if (!code || !verifier || !validState || !clientId || !redirectUri || !process.env.SPOTIFY_SESSION_SECRET) {
    return backToApp(request, 'failed');
  }

  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: verifier }),
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
    if (!response.ok) return backToApp(request, 'failed');
    const token = await response.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!token.access_token || !token.refresh_token || !token.expires_in) return backToApp(request, 'failed');

    const result = NextResponse.redirect(new URL('/?spotify=connected', appUrl(request)));
    result.cookies.set(SESSION_COOKIE, sealSession({
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: Date.now() + token.expires_in * 1000,
    }), spotifyCookieOptions(request.url));
    result.cookies.set(STATE_COOKIE, '', { ...spotifyCookieOptions(request.url, 0), maxAge: 0 });
    result.cookies.set(VERIFIER_COOKIE, '', { ...spotifyCookieOptions(request.url, 0), maxAge: 0 });
    return result;
  } catch {
    return backToApp(request, 'failed');
  }
}

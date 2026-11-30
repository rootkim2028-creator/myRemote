import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { spotifyCookieOptions, STATE_COOKIE, VERIFIER_COOKIE } from '@/lib/spotify/session';

const SCOPES = ['playlist-modify-private', 'playlist-modify-public'];

export async function GET(request: Request) {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;
  const secret = process.env.SPOTIFY_SESSION_SECRET;
  const requestUrl = new URL(request.url);
  if (!clientId || !redirectUri || !secret || secret.length < 32) {
    // 설정이 없으면 저장한 곡이 있는 주소(Redirect URI)로 돌려보낸다
    return NextResponse.redirect(new URL('/?spotify=setup', redirectUri || requestUrl));
  }

  const callbackOrigin = new URL(redirectUri).origin;
  const forwardedHost = request.headers.get('x-forwarded-host');
  const requestHost = (forwardedHost ?? request.headers.get('host'))?.split(',')[0].trim();
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const requestProtocol = forwardedProtocol ?? requestUrl.protocol.slice(0, -1);
  const requestOrigin = requestHost ? `${requestProtocol}://${requestHost}` : requestUrl.origin;
  if (requestOrigin !== callbackOrigin) {
    return NextResponse.redirect(new URL('/api/spotify/connect', callbackOrigin));
  }

  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(64).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const authorize = new URL('https://accounts.spotify.com/authorize');
  authorize.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    state,
    scope: SCOPES.join(' '),
    code_challenge_method: 'S256',
    code_challenge: challenge,
  }).toString();

  const response = NextResponse.redirect(authorize);
  const cookie = spotifyCookieOptions(request.url, 600);
  response.cookies.set(STATE_COOKIE, state, cookie);
  response.cookies.set(VERIFIER_COOKIE, verifier, cookie);
  return response;
}

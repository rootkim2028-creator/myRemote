import type { NextRequest } from 'next/server';
import { openSession, SESSION_COOKIE } from '@/lib/spotify/session';

export async function GET(request: NextRequest) {
  const sessionSecret = process.env.SPOTIFY_SESSION_SECRET;
  const configured = Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_REDIRECT_URI && sessionSecret && sessionSecret.length >= 32);
  const session = openSession(request.cookies.get(SESSION_COOKIE)?.value);
  return Response.json({ configured, connected: Boolean(session?.refreshToken) }, { headers: { 'Cache-Control': 'no-store' } });
}

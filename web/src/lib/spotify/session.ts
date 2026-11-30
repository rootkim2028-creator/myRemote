import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'dropin_spotify_session';
export const STATE_COOKIE = 'dropin_spotify_oauth_state';
export const VERIFIER_COOKIE = 'dropin_spotify_pkce_verifier';

export interface SpotifySession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

function encryptionKey() {
  const secret = process.env.SPOTIFY_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SPOTIFY_SESSION_SECRET must contain at least 32 characters');
  return createHash('sha256').update(secret).digest();
}

export function sealSession(session: SpotifySession) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(session), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}

export function openSession(value?: string): SpotifySession | null {
  if (!value) return null;
  try {
    const packed = Buffer.from(value, 'base64url');
    if (packed.length < 29) return null;
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), packed.subarray(0, 12));
    decipher.setAuthTag(packed.subarray(12, 28));
    const json = Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString('utf8');
    const session = JSON.parse(json) as SpotifySession;
    if (typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string' || !Number.isFinite(session.expiresAt)) return null;
    return session;
  } catch {
    return null;
  }
}

export function spotifyCookieOptions(requestUrl: string, maxAge = 60 * 60 * 24 * 30) {
  return {
    httpOnly: true,
    secure: new URL(requestUrl).protocol === 'https:',
    sameSite: 'lax' as const,
    path: '/api/spotify',
    maxAge,
  };
}

export async function refreshSession(session: SpotifySession): Promise<SpotifySession | null> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  if (!clientId) return null;
  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, grant_type: 'refresh_token', refresh_token: session.refreshToken }),
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = await response.json() as { access_token?: string; expires_in?: number; refresh_token?: string };
    if (typeof data.access_token !== 'string' || typeof data.expires_in !== 'number') return null;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? session.refreshToken,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
  } catch {
    return null;
  }
}

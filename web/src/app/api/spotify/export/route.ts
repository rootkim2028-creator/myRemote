import { NextRequest, NextResponse } from 'next/server';
import { matchTrack, type ExportSong, type SpotifyTrack } from '@/lib/spotify/matching';
import { openSession, refreshSession, SESSION_COOKIE, sealSession, spotifyCookieOptions, type SpotifySession } from '@/lib/spotify/session';

const MAX_EXPORT_SONGS = 500;
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function isExportSong(value: unknown): value is ExportSong {
  if (!value || typeof value !== 'object') return false;
  const song = value as Partial<ExportSong>;
  return typeof song.title === 'string' && song.title.trim().length > 0 && song.title.length <= 300 &&
    typeof song.artist === 'string' && song.artist.trim().length > 0 && song.artist.length <= 300 &&
    (song.titleUs === undefined || typeof song.titleUs === 'string' && song.titleUs.length <= 300) &&
    (song.artistUs === undefined || typeof song.artistUs === 'string' && song.artistUs.length <= 300) &&
    // 계정에 저장한 곡은 없는 값이 null로 온다
    (song.isrc == null || typeof song.isrc === 'string' && /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(song.isrc)) &&
    (song.durationMs == null || Number.isInteger(song.durationMs) && song.durationMs > 0 && song.durationMs < 3_600_000);
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  const requestUrl = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host');
  const requestHost = (forwardedHost ?? request.headers.get('host'))?.split(',')[0].trim();
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const requestProtocol = forwardedProtocol ?? requestUrl.protocol.slice(0, -1);
  const requestOrigin = requestHost ? `${requestProtocol}://${requestHost}` : requestUrl.origin;
  if (origin !== requestOrigin) return json({ error: 'FORBIDDEN_ORIGIN' }, 403);

  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: 'INVALID_INPUT' }, 400); }
  const input = body as { songs?: unknown; playlistName?: unknown; isPublic?: unknown } | null;
  if (!input || !Array.isArray(input.songs) || input.songs.length < 1 || input.songs.length > MAX_EXPORT_SONGS || !input.songs.every(isExportSong) ||
      typeof input.playlistName !== 'string' || !input.playlistName.trim() || input.playlistName.length > 100 || typeof input.isPublic !== 'boolean') {
    return json({ error: 'INVALID_INPUT' }, 400);
  }

  const configured = process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_SESSION_SECRET;
  if (!configured) return json({ error: 'SPOTIFY_NOT_CONFIGURED' }, 503);
  let session: SpotifySession | null = openSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return json({ error: 'NOT_CONNECTED' }, 401);
  let sessionChanged = false;
  let refreshInFlight: Promise<boolean> | null = null;

  const refresh = () => {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      if (!session) return false;
      const updated = await refreshSession(session);
      if (!updated) { session = null; sessionChanged = true; return false; }
      session = updated;
      sessionChanged = true;
      return true;
    })();
    return refreshInFlight.finally(() => { refreshInFlight = null; });
  };

  const ensureFreshToken = async () => {
    if (session && session.expiresAt > Date.now() + 30_000) return true;
    return refresh();
  };

  const spotifyFetch = async (url: string, init: RequestInit = {}) => {
    if (!await ensureFreshToken()) return new Response(null, { status: 401 });
    const send = (token: string) => fetch(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });

    const tokenUsed = session!.accessToken;
    let response = await send(tokenUsed);
    if (response.status === 401) {
      if (session?.accessToken === tokenUsed) await refresh();
      if (session) response = await send(session.accessToken);
    }
    for (let attempt = 0; response.status === 429 && attempt < 2; attempt++) {
      const seconds = Number(response.headers.get('retry-after'));
      await new Promise((resolve) => setTimeout(resolve, Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 15_000) : (attempt + 1) * 1000));
      if (!session) break;
      response = await send(session.accessToken);
    }
    return response;
  };

  const saveSession = (response: NextResponse) => {
    if (sessionChanged && session) response.cookies.set(SESSION_COOKIE, sealSession(session), spotifyCookieOptions(request.url));
    if (sessionChanged && !session) response.cookies.set(SESSION_COOKIE, '', { ...spotifyCookieOptions(request.url, 0), maxAge: 0 });
    return response;
  };

  const songs = input.songs as ExportSong[];
  const searchQueries = (song: ExportSong) => {
    const pairs = [
      { title: song.title, artist: song.artist },
      { title: song.titleUs?.trim() || song.title, artist: song.artistUs?.trim() || song.artist },
    ];
    const queries = [
      ...(song.isrc ? [`isrc:${song.isrc}`] : []),
      ...pairs.map(({ title, artist }) => `track:${title} artist:${artist}`),
      ...[song.title, song.titleUs].filter((title): title is string => Boolean(title?.trim())).map((title) => `track:${title}`),
    ];
    return [...new Set(queries.map((query) => query.trim()).filter(Boolean))];
  };
  const matchesByIndex: ({ song: ExportSong; track: SpotifyTrack } | null)[] = Array(songs.length).fill(null);
  const unmatchedByIndex: (ExportSong | null)[] = Array(songs.length).fill(null);
  let searchFailed = false;
  let searchRateLimited = false;
  let authFailed = false;
  let permissionFailed = false;
  let nextSong = 0;

  const findMatches = async () => {
    while (nextSong < songs.length) {
      const index = nextSong++;
      const song = songs[index];
      const candidates = new Map<string, SpotifyTrack>();
      let matched: SpotifyTrack | null = null;
      try {
        for (const q of searchQueries(song)) {
          const url = new URL('https://api.spotify.com/v1/search');
          url.search = new URLSearchParams({ q, type: 'track', limit: '10', market: 'KR' }).toString();
          const response = await spotifyFetch(url.toString());
          if (response.status === 429) { searchRateLimited = true; break; }
          if (response.status === 401) { authFailed = true; break; }
          if (response.status === 403) { permissionFailed = true; break; }
          if (!response.ok) { searchFailed = true; break; }
          const data = await response.json() as { tracks?: { items?: SpotifyTrack[] } };
          for (const candidate of data.tracks?.items ?? []) candidates.set(candidate.uri, candidate);
          matched = matchTrack(song, [...candidates.values()]);
          if (matched) break;
        }
        if (matched) matchesByIndex[index] = { song, track: matched };
        else unmatchedByIndex[index] = song;
      } catch { searchFailed = true; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, songs.length) }, () => findMatches()));

  const matches = matchesByIndex.filter((match): match is { song: ExportSong; track: SpotifyTrack } => Boolean(match));
  const unmatched = unmatchedByIndex.filter((song): song is ExportSong => Boolean(song));
  if (authFailed) return saveSession(json({ error: 'NOT_CONNECTED' }, 401));
  if (permissionFailed) return saveSession(json({ error: 'SPOTIFY_PERMISSION' }, 403));
  if (searchRateLimited) return saveSession(json({ error: 'RATE_LIMIT' }, 429));
  if (searchFailed) return saveSession(json({ error: 'SPOTIFY_SEARCH_FAILED' }, 502));
  if (!matches.length) {
    return saveSession(json({ playlistUrl: null, matchedCount: 0, totalCount: songs.length, unmatched }, 200));
  }

  let created: { id?: string; external_urls?: { spotify?: string } };
  try {
    const response = await spotifyFetch('https://api.spotify.com/v1/me/playlists', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: input.playlistName.trim(), public: input.isPublic, collaborative: false, description: 'Dropin에서 내보낸 저장 곡' }),
    });
    if (response.status === 429) return saveSession(json({ error: 'RATE_LIMIT' }, 429));
    if (response.status === 403) return saveSession(json({ error: 'SPOTIFY_PERMISSION' }, 403));
    if (!response.ok) return saveSession(json({ error: 'PLAYLIST_CREATE_FAILED' }, 502));
    created = await response.json();
  } catch { return saveSession(json({ error: 'SPOTIFY_UNAVAILABLE' }, 502)); }
  if (!created.id) return saveSession(json({ error: 'PLAYLIST_CREATE_FAILED' }, 502));

  const uris = [...new Set(matches.map(({ track }) => track.uri))];
  for (let offset = 0; offset < uris.length; offset += 100) {
    try {
      const response = await spotifyFetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(created.id)}/items`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uris: uris.slice(offset, offset + 100) }),
      });
      if (response.status === 429) return saveSession(json({ error: 'RATE_LIMIT', playlistUrl: created.external_urls?.spotify }, 429));
      if (response.status === 403) return saveSession(json({ error: 'SPOTIFY_PERMISSION', playlistUrl: created.external_urls?.spotify }, 403));
      if (!response.ok) return saveSession(json({ error: 'TRACKS_ADD_FAILED', playlistUrl: created.external_urls?.spotify }, 502));
    } catch { return saveSession(json({ error: 'SPOTIFY_UNAVAILABLE', playlistUrl: created.external_urls?.spotify }, 502)); }
  }

  return saveSession(json({ playlistUrl: created.external_urls?.spotify ?? null, matchedCount: uris.length, totalCount: songs.length, unmatched }, 200));
}

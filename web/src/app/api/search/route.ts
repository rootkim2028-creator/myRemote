import { RateLimitError, searchSongs } from '@/lib/music/itunes';
import type { Song } from '@/lib/types';

// 분당 약 20회 한도를 아끼기 위한 메모리 저장. 배포 후에는 DB 저장으로 바꾼다.
const cache = new Map<string, Song[]>();
const MAX_ENTRIES = 500;

export async function GET(request: Request) {
  const term = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  if (term.length < 2) return Response.json({ songs: [] });

  const key = term.toLowerCase();
  try {
    let songs = cache.get(key);
    if (!songs) {
      songs = await searchSongs(term);
      if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
      cache.set(key, songs);
    }
    return Response.json({ songs });
  } catch (error) {
    const limited = error instanceof RateLimitError;
    if (!limited) console.error(error);
    return Response.json({ error: limited ? 'RATE_LIMIT' : 'UPSTREAM' }, { status: limited ? 429 : 502 });
  }
}

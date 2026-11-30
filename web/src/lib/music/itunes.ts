// iTunes Search API (서버에서만 호출). 음악 제공처를 바꿀 때는 이 파일을 교체한다.
import type { Song } from '../types';

const BASE = 'https://itunes.apple.com';

interface ItunesTrack {
  trackId: number;
  trackName: string;
  artistName: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl: string;
  trackTimeMillis?: number;
}

export class RateLimitError extends Error {}

async function getTracks(url: string): Promise<ItunesTrack[]> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
  if (res.status === 403 || res.status === 429) throw new RateLimitError();
  if (!res.ok) throw new Error(`iTunes ${res.status}`);
  return (await res.json()).results;
}

/** 미국 스토어 검색 1번 + 한국 스토어 조회 1번. 한국에 없는 곡은 영문 그대로 둔다. */
export async function searchSongs(term: string, limit = 12): Promise<Song[]> {
  const query = new URLSearchParams({ term, country: 'US', media: 'music', entity: 'song', limit: String(limit) });
  const us = (await getTracks(`${BASE}/search?${query}`)).filter((t) => t.previewUrl);
  if (!us.length) return [];
  const kr = await getTracks(`${BASE}/lookup?id=${us.map((t) => t.trackId).join(',')}&country=KR`);
  const korea = new Map(kr.map((t) => [t.trackId, t]));

  return us.map((track) => {
    const local = korea.get(track.trackId);
    const best = local ?? track;
    return {
      id: String(track.trackId),
      title: best.trackName,
      artist: best.artistName,
      titleUs: track.trackName,
      artistUs: track.artistName,
      korean: Boolean(local),
      artwork: (best.artworkUrl100 ?? '').replace('100x100bb', '600x600bb'),
      preview: best.previewUrl ?? track.previewUrl ?? null,
      url: best.trackViewUrl,
      durationMs: track.trackTimeMillis,
    };
  });
}

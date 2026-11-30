// 앨범 카드에 돌아가며 보이는 세 곡: 지난주·이번 주·이달에 그 공간에 가장 많이 올린 곡.
// 실제 기록은 서버(backend/picks.py)가 계산하고, 그 기간에 기록이 없으면 예시 곡을 보여준다.
import type { Drop, Song, Space } from './types';

export const PERIODS = ['lastWeek', 'week', 'month'] as const;
export type Period = (typeof PERIODS)[number];

export const PICK_LABEL: Record<Period, string> = { lastWeek: '지난주의 픽', week: '이번 주의 픽', month: '이달의 픽' };

export type ServerPicks = Partial<Record<Period, { song: Song; count: number }>>;

export interface Pick {
  period: Period;
  title: string;
  artwork: string;
  /** 실제 기록이 없어 보여주는 예시 곡 */
  example: boolean;
}

/** 지도에 작게 보이므로 큰 커버 대신 작은 이미지를 받는다 */
const small = (artwork: string) => artwork.replace('600x600bb', '200x200bb');

/** 예시 곡: 공간의 대표 곡, 그다음은 예시 반응이 많은 곡. 서로 다른 곡 세 개 */
function examples(space: Space, seeds: Drop[]): string[] {
  const total = (drop: Drop) => drop.reactions.reduce((sum, n) => sum + n, 0);
  const popular = [...seeds].sort((a, b) => total(b) - total(a)).map((d) => d.songId);
  const ids = [space.representativeSongId, ...popular].filter((id): id is string => Boolean(id));
  return [...new Set(ids)].slice(0, PERIODS.length);
}

export function buildPicks(space: Space, seeds: Drop[], songs: Map<string, Song>, real?: ServerPicks): Pick[] {
  const fallback = examples(space, seeds).map((id) => songs.get(id)).filter((s): s is Song => Boolean(s));
  return PERIODS.flatMap((period, index) => {
    const found = real?.[period]?.song;
    const song = found ?? fallback[index % Math.max(1, fallback.length)];
    return song ? [{ period, title: song.title, artwork: small(song.artwork), example: !found }] : [];
  });
}

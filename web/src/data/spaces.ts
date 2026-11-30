import { centroid } from '@/lib/geo';
import type { Space } from '@/lib/types';
import boundaries from './boundaries.json';

// 경계와 중심은 boundaries.json (npm run boundaries, © OpenStreetMap contributors).
// radius는 공간 안에서 보여줄 범위를 정하는 값.
const LIST = [
  { id: 'dgu', name: '동국대학교', short: '동국대', radius: 260, word: '도서관', representativeSongId: '1229073406' },
  { id: 'hanyang', name: '한양대학교', short: '한양대', radius: 320, word: '노천', representativeSongId: '1615585008' },
  { id: 'konkuk', name: '건국대학교', short: '건국대', radius: 330, word: '일감호', representativeSongId: '184335660' },
  { id: 'korea', name: '고려대학교', short: '고려대', radius: 340, word: '응원', representativeSongId: '1499378607' },
  { id: 'yonsei', name: '연세대학교', short: '연세대', radius: 340, word: '백양로', representativeSongId: '1752214923' },
  { id: 'hongik', name: '홍익대학교', short: '홍익대', radius: 220, word: '작업', representativeSongId: '1681324047' },
  { id: 'ewha', name: '이화여자대학교', short: '이화여대', radius: 320, word: 'ECC', representativeSongId: '1639308035' },
  { id: 'khu', name: '경희대학교', short: '경희대', radius: 340, word: '통학', representativeSongId: '1569743841' },
  { id: 'sookmyung', name: '숙명여자대학교', short: '숙명여대', radius: 180, word: '과제', representativeSongId: '485353580' },
  { id: 'hufs', name: '한국외국어대학교', short: '한국외대', radius: 190, word: '공강', representativeSongId: '1799080776' },
] as const;

export const SPACES: Space[] = LIST.map((space) => {
  const place = boundaries.places[space.id];
  const boundary = place.ring as [number, number][];
  return { ...space, center: place.center as [number, number], middle: centroid(boundary), boundary };
});

/** 행정동 경계와 그 안에 있는 공간 */
export const DONGS = boundaries.dongs as { name: string; ring: [number, number][]; spaces: string[] }[];

export const BOUNDARY_ATTRIBUTION = boundaries.attribution;

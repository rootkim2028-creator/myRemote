import type { Space } from '@/lib/types';
import boundaries from './boundaries.json';

// 경계와 중심은 boundaries.json (npm run boundaries, © OpenStreetMap contributors).
// radius는 공간 안에서 보여줄 범위를 정하는 값. 교육장은 실제 위치를 몰라 임시.
const LIST = [
  { id: 'dgu', name: '동국대학교', short: '동국대', radius: 260, word: '도서관', representativeSongId: '1229073406' },
  { id: 'camp', name: '교육장', short: '교육장', radius: 150, word: '발표', representativeSongId: '1729547611' },
  { id: 'seongsu', name: '성수 카페거리', short: '성수', radius: 300, word: '카페', representativeSongId: '1512389795' },
  { id: 'hangang', name: '한강 반포공원', short: '한강', radius: 350, word: '바람', representativeSongId: '1772214981' },
  { id: 'hongdae', name: '홍대 걷고싶은거리', short: '홍대', radius: 220, word: '버스킹', representativeSongId: '1681324047' },
  { id: 'yeonnam', name: '연남 경의선숲길', short: '연남', radius: 280, word: '산책', representativeSongId: '1657231962' },
  { id: 'seoulforest', name: '서울숲', short: '서울숲', radius: 340, word: '나무', representativeSongId: '1277571225' },
  { id: 'ikseon', name: '익선동 한옥거리', short: '익선', radius: 170, word: '골목', representativeSongId: '1315576194' },
  { id: 'gwanghwamun', name: '광화문광장', short: '광화문', radius: 250, word: '퇴근', representativeSongId: '1714248019' },
  { id: 'ddp', name: '동대문디자인플라자', short: 'DDP', radius: 190, word: '야경', representativeSongId: '1559739399' },
  { id: 'seokchon', name: '석촌호수', short: '석촌', radius: 340, word: '호수', representativeSongId: '1512389795' },
] as const;

export const SPACES: Space[] = LIST.map((space) => {
  const place = boundaries.places[space.id];
  return { ...space, center: place.center as [number, number], boundary: place.ring as [number, number][] };
});

/** 행정동 경계와 그 안에 있는 공간 */
export const DONGS = boundaries.dongs as { name: string; ring: [number, number][]; spaces: string[] }[];

export const BOUNDARY_ATTRIBUTION = boundaries.attribution;

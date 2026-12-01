export type MoodId = 'dawn' | 'dream' | 'energy' | 'excite' | 'calm' | 'lonely' | 'comfort' | 'focus';

export interface Song {
  id: string;
  title: string;
  artist: string;
  titleUs: string;
  artistUs: string;
  /** 한국 스토어 조회에 성공해 한글 표기를 쓰는지 */
  korean: boolean;
  artwork: string;
  preview: string | null;
  url: string;
  /** 곡 출처가 ISRC를 제공하는 경우 Spotify 매칭에 사용 */
  isrc?: string;
  durationMs?: number;
}

export interface Space {
  id: string;
  name: string;
  short: string;
  /** [경도, 위도] */
  center: [number, number];
  /** 장소 모양의 가운데. 기본 확대에서 앨범 카드와 지도의 중심 */
  middle: [number, number];
  radius: number; // m
  /** 실제 장소 모양 (바깥 테두리, [경도, 위도]) */
  boundary: [number, number][];
  /** 시안용 DJ 문장에서 세는 메모 단어 */
  word: string;
  /** 공간을 대표해 지도에 표시할 곡 ID */
  representativeSongId?: string;
}

export interface Drop {
  id: string;
  spaceId: string;
  songId: string;
  nick: string;
  moods: MoodId[];
  memo: string;
  memoReview?: {
    status: 'pending' | 'unavailable' | 'visible' | 'hidden' | 'review';
    draft?: string;
    code?: string | null;
    crisis?: boolean;
  };
  createdAt: number;
  /** 지도에서 직접 놓은 핀 위치 [경도, 위도]. 없으면 화면이 자리를 정한다 */
  pin?: [number, number];
  /** EMOJI 순서대로의 반응 수 (내 반응 제외) */
  reactions: number[];
  mine: boolean;
}

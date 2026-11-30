import type { MoodId } from './types';

// 기획서 4장의 무드 8종. 키컬러 앰버(#FFB547)와 겹치지 않게 주황·노랑은 제외.
export const MOODS: Record<MoodId, { name: string; badge: string; color: string }> = {
  dawn: { name: '새벽', badge: '새벽 세시', color: '#5868E8' },
  lonely: { name: '쓸쓸', badge: '혼자 걷기', color: '#3FA0E0' },
  calm: { name: '차분', badge: '창가 자리', color: '#24B3A0' },
  focus: { name: '집중', badge: '몰입 모드', color: '#3DAE4F' },
  comfort: { name: '위로', badge: '토닥토닥', color: '#B3CC3A' },
  energy: { name: '에너지', badge: '풀악셀', color: '#E5484D' },
  excite: { name: '설렘', badge: '두근두근', color: '#EC5CA8' },
  dream: { name: '몽환', badge: '우주 유영', color: '#9B5DE5' },
};

export const MOOD_IDS = Object.keys(MOODS) as MoodId[];
export const NEUTRAL_COLOR = '#8E8E98';
export const EMOJI = ['🔥', '🥹', '🎧', '💜'];

/** 작은 점의 색. 믹스테이프는 1·2위 색을 반씩, 나머지는 한 색 */
export const dotColor = ({ color, color2 }: { color: string; color2: string }) =>
  color === color2 ? color : `linear-gradient(135deg, ${color} 50%, ${color2} 50%)`;

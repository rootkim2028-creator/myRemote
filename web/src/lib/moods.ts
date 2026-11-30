import type { MoodId } from './types';

// 색은 초안. 키컬러 앰버(#FFB547)와 겹치지 않게 주황·노랑은 제외.
export const MOODS: Record<MoodId, { name: string; badge: string; color: string }> = {
  dawn: { name: '새벽감성', badge: '새벽 세시', color: '#7B6CFF' },
  dream: { name: '몽환', badge: '우주 유영', color: '#D266FF' },
  energy: { name: '에너지', badge: '풀악셀', color: '#FF4D5E' },
  excite: { name: '설렘', badge: '첫눈', color: '#FF8AC4' },
  calm: { name: '차분', badge: '창가 자리', color: '#3FD0AE' },
  lonely: { name: '쓸쓸', badge: '혼자 걷기', color: '#4F8DFF' },
  comfort: { name: '위로', badge: '토닥토닥', color: '#93D95F' },
  focus: { name: '집중', badge: '몰입 모드', color: '#3CC8F0' },
};

export const MOOD_IDS = Object.keys(MOODS) as MoodId[];
export const NEUTRAL_COLOR = '#8E8E98';
export const EMOJI = ['🔥', '🥹', '🎧', '💜'];

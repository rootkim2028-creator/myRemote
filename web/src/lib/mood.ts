// 최근 24시간의 곡으로 공간의 무드 뱃지를 계산한다. 화면과 서버에서 같이 쓸 수 있는 순수 함수.
// 아직 없는 것: 뱃지 유지 규칙(35%).
import { MOODS, NEUTRAL_COLOR } from './moods';
import type { Drop, MoodId, Space } from './types';

export const WINDOW_MS = 24 * 60 * 60 * 1000;
export const MIN_SONGS = 5;
export const MIN_USERS = 3;

export interface SpaceMood {
  state: 'tuning' | 'mood' | 'mix';
  badge: string;
  label: string;
  color: string;
  color2: string;
  top?: MoodId;
  songs: number;
  users: number;
  ranking: { id: MoodId; ratio: number }[];
}

export function computeMood(drops: Drop[], now: number): SpaceMood {
  const perUser = new Map<string, number>();
  const counted = [...drops]
    .filter((d) => now - d.createdAt < WINDOW_MS)
    .sort((a, b) => b.createdAt - a.createdAt)
    .filter((d) => {
      const n = perUser.get(d.nick) ?? 0;
      perUser.set(d.nick, n + 1);
      return n < 2; // 한 사람의 곡은 최대 2곡 (최근 것부터)
    });
  const classified = counted.filter((d) => d.moods.length);
  const scores = new Map<MoodId, number>();
  for (const d of classified) {
    for (const m of d.moods) scores.set(m, (scores.get(m) ?? 0) + 1 / d.moods.length);
  }
  const ranking = [...scores]
    .map(([id, score]) => ({ id, ratio: score / classified.length }))
    .sort((a, b) => b.ratio - a.ratio);

  const base = { songs: counted.length, users: perUser.size, ranking };
  const unclassified = counted.length - classified.length;
  if (counted.length < MIN_SONGS || perUser.size < MIN_USERS || unclassified * 2 >= counted.length) {
    return { ...base, state: 'tuning', badge: '튜닝 중', label: '무드를 모으는 중', color: NEUTRAL_COLOR, color2: NEUTRAL_COLOR };
  }
  const [first, second] = ranking;
  const color = MOODS[first.id].color;
  if (first.ratio >= 0.4 && first.ratio - (second?.ratio ?? 0) >= 0.1) {
    return { ...base, state: 'mood', top: first.id, badge: MOODS[first.id].badge, label: MOODS[first.id].name, color, color2: color };
  }
  return { ...base, state: 'mix', badge: '믹스테이프', label: '골고루 섞임', color, color2: MOODS[second?.id ?? first.id].color };
}

const hasFinal = (word: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
};
const josa = (word: string, withFinal: string, without: string) => word + (hasFinal(word) ? withFinal : without);

/** AI 연결 전의 임시 문장. 실제 서비스에서는 AI가 같은 재료(집계 숫자, 메모)로 작성한다. */
export function djLine(space: Space, drops: Drop[], mood: SpaceMood): string {
  if (mood.state === 'tuning') {
    const songs = Math.max(0, MIN_SONGS - mood.songs);
    const users = Math.max(0, MIN_USERS - mood.users);
    const need = [songs && `${songs}곡`, users && `${users}명`].filter(Boolean).join(', ');
    return `${josa(space.name, '은', '는')} 아직 '튜닝 중'. ${need || '몇 곡만'} 더 모이면 무드가 정해져요.`;
  }
  if (mood.state === 'mix') {
    const [a, b] = mood.ranking.map((r) => MOODS[r.id].name);
    return `${josa(space.name, '은', '는')} '믹스테이프'. ${josa(a, '과', '와')} ${b} 곡이 비슷해서 아직 하나로 못 정했어요.`;
  }
  const hits = drops.filter((d) => mood.top && d.moods.includes(mood.top)).length;
  const words = drops.filter((d) => d.memo.includes(space.word)).length;
  const head = `${josa(space.name, '은', '는')} 지금 '${mood.badge}'. ${drops.length}곡 중 ${hits}곡이 ${mood.label} 곡`;
  return words >= 2 ? `${head}이고, 메모에 '${josa(space.word, "'이", "'가")} ${words}번 나왔어요.` : `${head}이에요.`;
}

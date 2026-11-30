// 최근 24시간의 곡으로 공간의 무드 뱃지를 계산한다. 화면과 서버에서 같이 쓸 수 있는 순수 함수.
// 규칙과 기준값은 기획서 4장. 값은 모두 시작값이라 아래 상수만 고치면 된다.
import { MOODS, NEUTRAL_COLOR } from './moods';
import type { Drop, MoodId, Space } from './types';

export const WINDOW_MS = 24 * 60 * 60 * 1000;
export const MIN_SONGS = 5;
export const MIN_USERS = 3;
export const SONGS_PER_USER = 2;
export const ENTER_RATIO = 0.4; // 새 뱃지가 붙는 1위 비율
export const ENTER_LEAD = 0.1; // 새 뱃지가 붙는 2위와의 차이
export const KEEP_RATIO = 0.35; // 붙어 있는 뱃지가 유지되는 비율
export const DAWN_BONUS = 0.25; // 새벽 시간에 남긴 '새벽' 곡의 가산점
export const DAWN_END_HOUR = 5; // 0시부터 이 시각 전까지

const EPSILON = 1e-9; // 0.5 - 0.4가 0.1보다 작게 계산되는 소수점 오차 보정
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 보는 사람의 시간대와 상관없이 한국 시각으로 판단한다 */
const isDawn = (time: number) => new Date(time + KST_OFFSET_MS).getUTCHours() < DAWN_END_HOUR;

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

/** 한 시점의 상태. held는 직전까지 붙어 있던 뱃지의 무드 */
function evaluate(drops: Drop[], now: number, held?: MoodId): SpaceMood {
  const perUser = new Map<string, number>();
  const counted = drops
    .filter((d) => d.createdAt <= now && now - d.createdAt < WINDOW_MS)
    .sort((a, b) => b.createdAt - a.createdAt)
    .filter((d) => {
      const n = perUser.get(d.nick) ?? 0;
      perUser.set(d.nick, n + 1);
      return n < SONGS_PER_USER; // 최근 것부터 센다
    });
  const scores = new Map<MoodId, number>();
  let unclassified = 0;
  for (const d of counted) {
    if (!d.moods.length) unclassified += 1;
    for (const m of d.moods) {
      const bonus = m === 'dawn' && isDawn(d.createdAt) ? DAWN_BONUS : 0;
      scores.set(m, (scores.get(m) ?? 0) + 1 / d.moods.length + bonus);
    }
  }
  const total = [...scores.values()].reduce((sum, score) => sum + score, 0);
  const ranking = [...scores]
    .map(([id, score]) => ({ id, ratio: score / total }))
    .sort((a, b) => b.ratio - a.ratio);

  const base = { songs: counted.length, users: perUser.size, ranking };
  // 곡이 부족하면 유지 규칙보다 먼저 '튜닝 중'
  if (counted.length < MIN_SONGS || perUser.size < MIN_USERS || unclassified * 2 >= counted.length) {
    return { ...base, state: 'tuning', badge: '튜닝 중', label: '무드를 모으는 중', color: NEUTRAL_COLOR, color2: NEUTRAL_COLOR };
  }
  const [first, second] = ranking;
  const badgeOf = (id: MoodId): SpaceMood => {
    const { badge, name, color } = MOODS[id];
    return { ...base, state: 'mood', top: id, badge, label: name, color, color2: color };
  };
  // 유지: 그 무드가 (공동) 1위이고 KEEP_RATIO 이상
  const kept = ranking.find((r) => r.id === held);
  if (kept && kept.ratio >= first.ratio - EPSILON && kept.ratio >= KEEP_RATIO - EPSILON) return badgeOf(kept.id);
  if (first.ratio >= ENTER_RATIO - EPSILON && first.ratio - (second?.ratio ?? 0) >= ENTER_LEAD - EPSILON) return badgeOf(first.id);
  return { ...base, state: 'mix', badge: '믹스테이프', label: '골고루 섞임', color: MOODS[first.id].color, color2: MOODS[second?.id ?? first.id].color };
}

/**
 * 지금의 상태. 뱃지 유지 규칙은 직전 뱃지가 필요하므로, 곡이 들어오고 24시간이 지나 빠진
 * 순간들을 처음부터 다시 계산한다. 따로 저장하지 않아도 같은 기록이면 같은 결과가 나온다.
 * drops에는 24시간이 지난 곡도 함께 넘겨야 한다.
 */
export function computeMood(drops: Drop[], now: number): SpaceMood {
  const changes = drops.flatMap((d) => [d.createdAt, d.createdAt + WINDOW_MS]).filter((t) => t < now);
  let held: MoodId | undefined;
  for (const time of [...new Set(changes)].sort((a, b) => a - b)) held = evaluate(drops, time, held).top;
  return evaluate(drops, now, held);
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

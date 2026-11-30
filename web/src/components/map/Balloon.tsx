import type { CSSProperties } from 'react';
import { MOODS, NEUTRAL_COLOR } from '@/lib/moods';
import type { Drop, Song } from '@/lib/types';
import { ExpandIcon } from '../Icons';

export interface BalloonProps {
  drop: Drop;
  song: Song;
  index: number;
  playing: boolean;
  fresh: boolean;
  /** 앨범이 화면 가운데로 나가 있어 자리만 남은 상태 */
  away: boolean;
  /** 풍선을 누름. 처음은 미리듣기, 재생 중에 다시 누르면 곡 카드 */
  onTap: (dropId: string, element: HTMLElement) => void;
}

export default function Balloon({ drop, song, index, playing, fresh, away, onTap }: BalloonProps) {
  const color = MOODS[drop.moods[0]]?.color ?? NEUTRAL_COLOR;
  const className = ['balloon', playing && 'playing', fresh && 'fresh', drop.mine && 'mine', away && 'away'].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      data-drop={drop.id}
      className={className}
      style={{ '--c': color, '--delay': `-${(index * 0.7) % 4}s` } as CSSProperties}
      aria-label={`${song.title}, ${song.artist}${playing ? ' (다시 누르면 크게 보기)' : ' 미리듣기'}`}
      onClick={(event) => {
        event.stopPropagation();
        onTap(drop.id, event.currentTarget.querySelector('img') ?? event.currentTarget);
      }}
    >
      <span className="balloon-body">
        {playing && <span className="waves"><i /><i /><i /></span>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={song.artwork} alt="" />
        {playing && <span className="balloon-expand" aria-hidden><ExpandIcon /></span>}
      </span>
      <span className="balloon-stem" />
      {playing && <span className="balloon-label">{song.title}</span>}
    </button>
  );
}

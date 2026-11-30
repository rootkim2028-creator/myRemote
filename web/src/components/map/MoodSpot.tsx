import type { CSSProperties } from 'react';
import type { SpaceMood } from '@/lib/mood';
import type { Space } from '@/lib/types';

interface Props {
  space: Space;
  mood: SpaceMood;
  count: number;
  onEnter: () => void;
}

/** 기본 확대에서 공간 위에 뜨는 표시. 앨범 대신 무드 색만 보여주고, 누르면 안으로 들어간다. */
export default function MoodSpot({ space, mood, count, onEnter }: Props) {
  return (
    <button
      type="button"
      className="mood-spot"
      style={{ '--c': mood.color, '--c2': mood.color2 } as CSSProperties}
      onClick={(event) => {
        event.stopPropagation();
        onEnter();
      }}
    >
      <span className="orb"><i /><i /></span>
      <span className="mood-spot-label">
        <b>{space.name}</b>
        <span>{count ? `${count}곡 들어보기` : '첫 곡을 기다려요'}</span>
      </span>
    </button>
  );
}

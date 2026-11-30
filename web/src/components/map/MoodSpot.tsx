import type { CSSProperties } from 'react';
import type { SpaceMood } from '@/lib/mood';
import type { Space } from '@/lib/types';

interface Props {
  space: Space;
  mood: SpaceMood;
  count: number;
  representativeArtwork?: string;
  onEnter: () => void;
}

/** 기본 확대에서 공간 대표 앨범을 보여주며, 누르면 공간 안으로 들어간다. */
export default function MoodSpot({ space, mood, count, representativeArtwork, onEnter }: Props) {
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
      <span className={`orb ${representativeArtwork ? 'has-artwork' : ''}`}>
        {representativeArtwork ? (
          <>
            <span className="space-album space-album-back" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={representativeArtwork} alt="" />
            </span>
            <span className="space-album space-album-middle" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={representativeArtwork} alt="" />
            </span>
            <span className="space-album space-album-front">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={representativeArtwork} alt="" />
            </span>
          </>
        ) : <><i /><i /></>}
      </span>
      <span className="mood-spot-label">
        <b>{space.name}</b>
        <span>{count ? `지도에서 ${count}곡 보기` : '첫 곡을 기다려요'}</span>
      </span>
    </button>
  );
}

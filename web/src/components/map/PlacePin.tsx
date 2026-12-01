import type { CSSProperties } from 'react';

interface Props {
  artwork: string;
  color: string;
  dragging: boolean;
  /** 놓을 때마다 커지는 수. 바뀌면 내려앉는 동작을 다시 보여준다 */
  landed: number;
}

/** 놓을 자리를 고르는 노래 핀. 들면 떠오르고 놓으면 내려앉는다 */
export default function PlacePin({ artwork, color, dragging, landed }: Props) {
  return (
    <div className={`place-pin ${dragging ? 'dragging' : ''}`} style={{ '--c': color } as CSSProperties} aria-label="노래 핀, 끌어서 옮기기">
      <span className="place-shadow" aria-hidden="true" />
      <span key={landed} className="place-ripple" aria-hidden="true" />
      <span key={`body-${landed}`} className={`place-body ${landed ? 'landed' : 'enter'}`}>
        {!landed && !dragging && <span className="place-hint">끌어서 옮기기</span>}
        <span className="place-album">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artwork} alt="" draggable={false} />
        </span>
        <span className="place-stem" />
      </span>
    </div>
  );
}

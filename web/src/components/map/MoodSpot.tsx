import { useEffect, useState, type CSSProperties } from 'react';
import type { SpaceMood } from '@/lib/mood';
import { dotColor } from '@/lib/moods';
import { PICK_LABEL, type Pick } from '@/lib/picks';
import type { Space } from '@/lib/types';

const STEP_MS = 3500; // 다음 곡으로 넘어가는 간격

interface Props {
  space: Space;
  mood: SpaceMood;
  count: number;
  /** 돌아가며 보일 곡 (지난주 → 이번 주 → 이달) */
  picks: Pick[];
  /** 지금 보고 있는 공간. 아니면 이름과 앨범만 작게 보인다 */
  focused: boolean;
  onEnter: () => void;
}

/**
 * 기본 확대의 앨범 카드. 겹친 앨범의 맨 앞 장이 옆으로 넘어가며 다음 픽이 나온다.
 * 누르면 공간 안으로 들어간다.
 */
export default function MoodSpot({ space, mood, count, picks, focused, onEnter }: Props) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!focused) return;
    const timer = setInterval(() => setTurn((n) => n + 1), STEP_MS);
    return () => clearInterval(timer);
  }, [focused]);

  const size = picks.length;
  const active = size ? turn % size : 0;
  const pick = picks[active];

  return (
    <button
      type="button"
      className={`mood-spot ${focused ? 'focused' : ''}`}
      style={{ '--c': mood.color, '--c2': mood.color2 } as CSSProperties}
      aria-label={`${space.name}, ${count}곡. 들어가기`}
      onClick={(event) => {
        event.stopPropagation();
        onEnter();
      }}
    >
      <span className="spot-name">
        <i style={{ background: dotColor(mood) }} />
        <b>{space.name}</b>
        {focused && <span className="spot-count">{count}곡</span>}
      </span>

      <span className="spot-stack" aria-hidden="true">
        {picks.map(({ period, artwork }, index) => {
          const depth = (index - active + size) % size; // 0이 맨 앞
          // 방금까지 맨 앞이던 장은 옆으로 넘어간 뒤 맨 뒤로 간다
          const leaving = turn > 0 && depth === size - 1;
          return (
            <span key={period} className={`spot-album depth-${depth} ${leaving ? 'leaving' : ''}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={artwork} alt="" />
            </span>
          );
        })}
      </span>

      {focused && pick && (
        <>
          <span className="spot-pick">
            <span className="spot-pick-text" key={pick.period}>
              <b>{pick.title}</b>
              <small>
                {PICK_LABEL[pick.period]}
                {pick.example && <em>예시</em>}
              </small>
            </span>
          </span>
          {size > 1 && (
            <span className="spot-dots" aria-hidden="true">
              {picks.map(({ period }, index) => <i key={period} className={index === active ? 'on' : ''} />)}
            </span>
          )}
        </>
      )}
    </button>
  );
}

'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { Player } from '@/hooks/usePlayer';

const clock = (seconds: number) => {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

/** active 곡의 재생 위치 표시 및 드래그 탐색 */
export default function Progress({ player, active, times }: { player: Player; active: boolean; times?: boolean }) {
  const { getTime, playing, seekTo } = player;
  const [state, setState] = useState({ time: 0, duration: 30 });

  useEffect(() => {
    if (!active) return;
    const sync = () => setState(getTime());
    sync();
    const timer = window.setInterval(sync, 120);
    return () => window.clearInterval(timer);
  }, [active, playing, getTime]);

  const time = active ? state.time : 0;
  const duration = Number.isFinite(state.duration) && state.duration > 0 ? state.duration : 30;
  const value = Math.min(time, duration);
  const percentage = Math.min(100, Math.max(0, (value / duration) * 100));
  return (
    <div className={`progress ${times ? 'has-times' : ''}`}>
      <input
        className="progress-seek"
        type="range"
        min={0}
        max={duration}
        step={0.1}
        value={value}
        disabled={!active}
        aria-label="미리듣기 재생 위치"
        aria-valuetext={`${clock(value)} / ${clock(duration)}`}
        style={{ '--seek': `${percentage}%` } as CSSProperties}
        onChange={(event) => {
          const next = Number(event.currentTarget.value);
          seekTo(next);
          setState((current) => ({ ...current, time: next }));
        }}
      />
      {times && <div className="times"><span>{clock(value)}</span><span>{clock(duration)} 미리듣기</span></div>}
    </div>
  );
}

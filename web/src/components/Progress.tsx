'use client';

import { useEffect, useState } from 'react';
import type { Player } from '@/hooks/usePlayer';

const clock = (seconds: number) => `0:${String(Math.floor(seconds)).padStart(2, '0')}`;

/** active인 곡의 재생 위치를 보여준다 */
export default function Progress({ player, active, times }: { player: Player; active: boolean; times?: boolean }) {
  const { getTime, playing } = player;
  const [state, setState] = useState({ time: 0, duration: 30 });

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const tick = () => {
      setState(getTime());
      if (playing) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, playing, getTime]);

  const time = active ? state.time : 0;
  return (
    <div className="progress">
      <div className="track"><i style={{ width: `${Math.min(100, (time / state.duration) * 100)}%` }} /></div>
      {times && <div className="times"><span>{clock(time)}</span><span>0:30 미리듣기</span></div>}
    </div>
  );
}

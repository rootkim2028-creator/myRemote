'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Player } from '@/hooks/usePlayer';
import type { Song } from '@/lib/types';
import { CloseIcon, ExpandIcon, NextIcon, PrevIcon } from './Icons';

interface Props {
  song: Song;
  color: string;
  player: Player;
  /** 화면에서 놓일 세로 위치(px) */
  center: number;
  /** 지도에서 누른 앨범의 위치. 놓일 자리 기준의 거리(px) */
  from: { dx: number; dy: number };
  /** 원래 자리로 돌아가는 중 */
  leaving: boolean;
  /** 가운데 앨범을 누르면 그 자리에서 곡 카드가 펼쳐진다 */
  onExpand: (element: HTMLElement) => void;
  onStop: () => void;
  onNavigate: (direction: -1 | 1) => void;
  canNavigate: boolean;
}

const BARS = 12;

/** 음파 막대. 앨범에 가까울수록 크게 움직인다. */
function Wave({ side }: { side: 'left' | 'right' }) {
  return (
    <span className={`wave ${side}`} aria-hidden>
      {Array.from({ length: BARS }, (_, i) => {
        const near = side === 'left' ? i / (BARS - 1) : 1 - i / (BARS - 1);
        return (
          <i key={i} style={{
            height: `${10 + near * 46 + ((i * 7) % 5) * 3}px`,
            opacity: 0.2 + near * 0.8,
            animationDelay: `-${((i * 0.37) % 1.3).toFixed(2)}s`,
            animationDuration: `${(0.7 + ((i * 3) % 5) * 0.12).toFixed(2)}s`,
          }} />
        );
      })}
    </span>
  );
}

function formatTime(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

/**
 * 지도에서 누른 앨범이 화면 가운데로 날아와 양옆에 음파가 나오는 미리듣기.
 * 앨범 둘레의 선은 재생 위치이며 아래 탐색 바로 30초 구간을 이동한다.
 */
export default function FocusPlayer({ song, color, player, center, from, leaving, onExpand, onStop, onNavigate, canNavigate }: Props) {
  const art = useRef<HTMLButtonElement>(null);
  const { getTime, seekTo, playing } = player;
  const [clock, setClock] = useState(() => getTime());
  const duration = Number.isFinite(clock.duration) && clock.duration > 0 ? clock.duration : 30;
  const time = Math.min(clock.time, duration);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const next = getTime();
      art.current?.style.setProperty('--p', `${Math.min(100, (next.time / next.duration) * 100)}%`);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const timer = window.setInterval(() => setClock(getTime()), 160);
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, [getTime]);

  return (
    <div className={`focus ${leaving ? 'leaving' : ''} ${playing ? '' : 'paused'}`}
      style={{ top: center, '--c': color, '--dx': `${from.dx}px`, '--dy': `${from.dy}px` } as CSSProperties}>
      <div className="focus-shade" />
      <div className="focus-stage">
        <Wave side="left" />
        <button type="button" className="focus-nav previous" onClick={() => onNavigate(-1)} disabled={!canNavigate} aria-label="이전 곡"><PrevIcon /></button>
        <button type="button" className="focus-art" ref={art} onClick={(e) => onExpand(e.currentTarget)} aria-label={`${song.title} 크게 보기`}>
          <span className="focus-rings" aria-hidden><i /><i /><i /></span>
          <span className="focus-progress" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={song.artwork} alt="" />
          <span className="focus-expand" aria-hidden><ExpandIcon /></span>
        </button>
        <button type="button" className="focus-nav next" onClick={() => onNavigate(1)} disabled={!canNavigate} aria-label="다음 곡"><NextIcon /></button>
        <Wave side="right" />
      </div>
      <div className="focus-title">
        <p><b>{song.title}</b><span>{song.artist}</span></p>
        <div className="focus-seek" style={{ '--seek': `${(time / duration) * 100}%` } as CSSProperties}>
          <span className="focus-time" aria-label="현재 재생 시간">{formatTime(time)}</span>
          <input
            type="range"
            min={0}
            max={duration}
            step={0.1}
            value={time}
            aria-label="미리듣기 재생 위치"
            onChange={(event) => {
              const next = Number(event.currentTarget.value);
              seekTo(next);
              setClock((current) => ({ ...current, time: next }));
            }}
          />
          <span className="focus-time" aria-label="미리듣기 전체 시간">{formatTime(duration)}</span>
        </div>
        <button type="button" onClick={onStop} aria-label="미리듣기 멈추기"><CloseIcon /></button>
      </div>
    </div>
  );
}

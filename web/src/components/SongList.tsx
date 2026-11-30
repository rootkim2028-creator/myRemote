import type { CSSProperties } from 'react';
import { MOODS, NEUTRAL_COLOR } from '@/lib/moods';
import type { Drop, Song } from '@/lib/types';
import { NextIcon } from './Icons';

interface Props {
  drops: Drop[];
  songs: Map<string, Song>;
  currentId: string | null;
  playing: boolean;
  onPlay: (dropId: string) => void;
  onOpen: (dropId: string) => void;
}

export default function SongList({ drops, songs, currentId, playing, onPlay, onOpen }: Props) {
  return (
    <ol className="songs">
      {drops.map((drop) => {
        const song = songs.get(drop.songId)!;
        const active = drop.id === currentId;
        return (
          <li key={drop.id} className={active ? 'active' : ''} style={{ '--c': MOODS[drop.moods[0]]?.color ?? NEUTRAL_COLOR } as CSSProperties}>
            <button type="button" className="song" onClick={() => onPlay(drop.id)} aria-label={`${song.title} ${active && playing ? '멈추기' : '듣기'}`}>
              <span className="song-art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={song.artwork} alt="" loading="lazy" />
                {active && playing && <span className="bars"><i /><i /><i /></span>}
              </span>
              <span className="song-text">
                <b>{song.title}</b>
                <span>{song.artist}{drop.memo && <em>“{drop.memo}”</em>}</span>
              </span>
            </button>
            <button type="button" className="icon-button muted" onClick={() => onOpen(drop.id)} aria-label={`${song.title} 곡 카드 열기`}>
              <NextIcon />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

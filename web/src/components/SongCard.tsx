import type { CSSProperties } from 'react';
import type { Player } from '@/hooks/usePlayer';
import { crisisHelp } from '@/lib/memoPolicy';
import { EMOJI, MOODS, NEUTRAL_COLOR } from '@/lib/moods';
import type { Drop, Song } from '@/lib/types';
import { BookmarkIcon, DownIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, SpotifyIcon } from './Icons';
import Progress from './Progress';

interface Props {
  drop: Drop;
  onRetry: () => void;
  onDelete: () => void;
  /** 내 곡에 보일 닉네임 */
  myName?: string;
  bookmarked: boolean;
  onBookmark: () => void;
  onSpotify: () => void;
  song: Song;
  place: string;
  now: number;
  myReaction: number | undefined;
  player: Player;
  onReact: (index: number) => void;
  onStep: (direction: 1 | -1) => void;
  onClose: () => void;
  /** 이 지점에서 원이 커지며 열린다. 없으면 아래에서 올라온다 */
  origin: { x: number; y: number } | null;
}

const ago = (from: number, now: number) => {
  const hours = Math.floor((now - from) / 3_600_000);
  return hours < 1 ? '방금' : `${hours}시간 전`;
};

export default function SongCard({ drop, onRetry, onDelete, myName, bookmarked, onBookmark, onSpotify, song, place, now, myReaction, player, onReact, onStep, onClose, origin }: Props) {
  const active = player.current === drop.id;
  const playing = active && player.playing;
  const query = encodeURIComponent(`${song.artist} ${song.title}`);

  return (
    <div className={`screen card ${origin ? 'reveal' : ''}`} role="dialog" aria-label={`${song.title} 곡 카드`}
      style={{ '--c': MOODS[drop.moods[0]]?.color ?? NEUTRAL_COLOR, '--ox': `${origin?.x ?? 0}px`, '--oy': `${origin?.y ?? 0}px` } as CSSProperties}>
      <header className="screen-head">
        <button type="button" className="icon-button" onClick={onClose} aria-label="닫기"><DownIcon /></button>
        <span>{place}</span>
        {drop.mine
          ? <button type="button" className="icon-button" aria-label="내 드랍 삭제" onClick={onDelete}>삭제</button>
          : <span className="icon-button" />}
      </header>

      <div className="card-main">
        <div className={`card-art ${playing ? 'playing' : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={song.artwork} alt={`${song.title} 앨범 커버`} />
        </div>
        <div className="card-meta">
          {drop.moods.map((m) => <span className="mood-tag" key={m} style={{ '--t': MOODS[m].color } as CSSProperties}>{MOODS[m].name}</span>)}
          <small>{drop.mine && myName ? myName : drop.nick} · {ago(drop.createdAt, now)}</small>
        </div>
        <blockquote>
          {drop.memo && <p className="card-memo">“{drop.memo}”</p>}
          {drop.memoReview?.status === 'pending' && <p role="status">한줄평 확인 중…</p>}
          {drop.memoReview?.status === 'hidden' && <p>운영 원칙에 따라 가려진 한줄평입니다.</p>}
          {drop.memoReview?.status === 'unavailable' && <p>한줄평 확인이 지연됐어요. {drop.mine && <button type="button" onClick={onRetry}>다시 확인</button>}</p>}
          {drop.mine && drop.memoReview?.crisis && <p className="memo-help">{crisisHelp}</p>}
        </blockquote>
      </div>

      <div className="card-controls">
        <div className="card-title">
          <div>
            <h2>{song.title}</h2>
            <p className="card-artist">{song.artist}</p>
          </div>
          <button type="button" className="spotify-button press" onClick={onSpotify} aria-label="Spotify로 내보내기" title="Spotify로 내보내기"><SpotifyIcon /></button>
          <button type="button" className={`song-save-button press ${bookmarked ? 'is-saved' : ''}`} onClick={onBookmark} aria-pressed={bookmarked} aria-label={bookmarked ? '저장한 곡에서 제거' : '저장한 곡에 담기'} title={bookmarked ? '저장한 곡에서 제거' : '저장한 곡에 담기'}><BookmarkIcon filled={bookmarked} /></button>
        </div>
        <Progress player={player} active={active} times />
        <div className="transport">
          <button type="button" className="icon-button" onClick={() => onStep(-1)} aria-label="이전 곡"><PrevIcon /></button>
          <button type="button" className="play-big" onClick={() => player.toggle(drop.id, song.preview)} aria-label={playing ? '멈추기' : '30초 미리듣기'}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <button type="button" className="icon-button" onClick={() => onStep(1)} aria-label="다음 곡"><NextIcon /></button>
        </div>
        <div className="reactions">
          {EMOJI.map((emoji, i) => (
            <button type="button" key={emoji} className={myReaction === i ? 'on' : ''} aria-pressed={myReaction === i} onClick={() => onReact(i)}>
              {emoji} <b>{drop.reactions[i] + (myReaction === i ? 1 : 0)}</b>
            </button>
          ))}
        </div>
        <div className="card-links">
          {/* Apple 공식 배지 이미지로 교체해야 함 (iTunes 미리듣기 사용 조건) */}
          <a href={song.url} target="_blank" rel="noopener noreferrer">Apple Music</a>
          <a href={`https://music.youtube.com/search?q=${query}`} target="_blank" rel="noopener noreferrer">유튜브 뮤직</a>
          <a href={`https://www.melon.com/search/total/index.htm?q=${query}`} target="_blank" rel="noopener noreferrer">멜론</a>
          <a href={`https://open.spotify.com/search/${query}`} target="_blank" rel="noopener noreferrer">Spotify</a>
        </div>
        <p className="courtesy">provided courtesy of iTunes</p>
      </div>
    </div>
  );
}

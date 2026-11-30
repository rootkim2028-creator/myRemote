'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { Player } from '@/hooks/usePlayer';
import { MOOD_IDS, MOODS } from '@/lib/moods';
import type { MoodId, Song } from '@/lib/types';
import { hasDirectCrisisExpression, memoRevisionHint } from '@/lib/memoPolicy';
import { CloseIcon, PauseIcon, PlayIcon, PrevIcon, SearchIcon } from './Icons';

interface Props {
  place: string;
  songs: Song[];
  player: Player;
  onSubmit: (song: Song, moods: MoodId[], memo: string) => void;
  onClose: () => void;
}

interface Result {
  term: string;
  songs: Song[];
  error?: string;
}

export default function Compose({ place, songs, player, onSubmit, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Result>({ term: '', songs: [] });
  const [picked, setPicked] = useState<Song | null>(null);
  const [memo, setMemo] = useState('');
  const [moods, setMoods] = useState<MoodId[]>([]);
  const term = query.trim();
  const blockedMemo = hasDirectCrisisExpression(memo);

  // 앱에 담긴 곡은 바로 보여주고, 입력이 멈추면 iTunes에서도 검색한다
  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setResult({ term, songs: body.songs });
      } catch (error) {
        if (controller.signal.aborted) return;
        const limited = (error as Error).message === 'RATE_LIMIT';
        setResult({ term, songs: [], error: limited ? '검색이 많아 잠시 막혔어요. 1분 뒤 다시 해주세요.' : '검색에 실패했어요. 다시 입력해주세요.' });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const needle = term.toLowerCase();
  const local = songs
    .filter((s) => !needle || `${s.title} ${s.artist} ${s.titleUs} ${s.artistUs}`.toLowerCase().includes(needle))
    .slice(0, needle ? 5 : 30);
  const current = result.term === term ? result : null;
  const remote = current?.songs.filter((s) => !local.some((l) => l.id === s.id)) ?? [];
  const status = term.length < 2 ? ''
    : !current ? '찾는 중…'
    : current.error ?? (!remote.length && !local.length ? '결과가 없어요.' : '');

  function pick(song: Song) {
    player.stop();
    setPicked(song);
  }

  return (
    <div className="screen compose" role="dialog" aria-label={`${place}에 드랍하기`}>
      <header className="screen-head">
        {picked
          ? <button type="button" className="icon-button" onClick={() => { player.stop(); setPicked(null); }} aria-label="다시 검색"><PrevIcon /></button>
          : <span className="icon-button" />}
        <span>{place}에 드랍</span>
        <button type="button" className="icon-button" onClick={onClose} aria-label="닫기"><CloseIcon /></button>
      </header>

      {!picked ? (
        <>
          <label className="search">
            <SearchIcon />
            <input type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="곡명이나 가수" aria-label="곡 검색" />
          </label>
          <ul className="songs results">
            {[...local, ...remote].map((song) => {
              const id = `preview:${song.id}`;
              const playing = player.current === id && player.playing;
              return (
                <li key={song.id}>
                  <button type="button" className="song" onClick={() => pick(song)}>
                    <span className="song-art">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={song.artwork} alt="" loading="lazy" />
                    </span>
                    <span className="song-text"><b>{song.title}</b><span>{song.artist}</span></span>
                  </button>
                  <button type="button" className="preview" onClick={() => player.toggle(id, song.preview)} aria-label={`${song.title} ${playing ? '멈추기' : '미리듣기'}`}>
                    {playing ? <PauseIcon /> : <PlayIcon />}
                  </button>
                </li>
              );
            })}
            {status && <li className="status" role="status">{status}</li>}
          </ul>
          <p className="courtesy">previews provided courtesy of iTunes</p>
        </>
      ) : (
        <form className="compose-form" onSubmit={(e) => { e.preventDefault(); if (moods.length && !blockedMemo) onSubmit(picked, moods, memo.trim()); }}>
          <div className="picked">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={picked.artwork} alt="" />
            <b>{picked.title}</b>
            <span>{picked.artist}</span>
          </div>
          <input className="memo" maxLength={20} value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="한 줄 메모 (선택, 20자)" aria-label="한 줄 메모" />
          <small role="status">{blockedMemo ? memoRevisionHint : '한줄평을 남기면 OpenAI가 곡·장소 정보와 함께 운영 원칙 위반 여부를 확인합니다.'}</small>
          <fieldset>
            {/* AI 연결 전 임시 입력. 실제 서비스에서는 AI가 무드를 정한다 */}
            <legend>무드 1~2개 (AI 연결 전까지 직접 선택)</legend>
            <div className="mood-pick">
              {MOOD_IDS.map((id) => (
                <button type="button" key={id} className={moods.includes(id) ? 'on' : ''} aria-pressed={moods.includes(id)} style={{ '--t': MOODS[id].color } as CSSProperties}
                  onClick={() => setMoods((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id].slice(-2)))}>
                  {MOODS[id].name}
                </button>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="primary" disabled={!moods.length || blockedMemo}>드랍하기</button>
        </form>
      )}
    </div>
  );
}

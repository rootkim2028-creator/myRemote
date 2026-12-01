'use client';

import { useEffect, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Player } from '@/hooks/usePlayer';
import { checkMemo, clipMemo, MEMO_LIMIT, memoUnits } from '@/lib/memo';
import { MOOD_IDS, MOODS } from '@/lib/moods';
import type { MoodId, Song } from '@/lib/types';
import { crisisHelp, hasDirectCrisisExpression, memoRevisionHint } from '@/lib/memoPolicy';
import { CloseIcon, PauseIcon, PlayIcon, PrevIcon, SearchIcon } from './Icons';

interface Props {
  place: string;
  songs: Song[];
  /** 내가 앞서 남긴 메모 (반복 검사용) */
  myMemos: { memo: string; createdAt: number }[];
  player: Player;
  onSubmit: (song: Song, moods: MoodId[], memo: string) => void;
  onClose: () => void;
}

interface Result {
  term: string;
  songs: Song[];
  error?: string;
}

export default function Compose({ place, songs, myMemos, player, onSubmit, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [result, setResult] = useState<Result>({ term: '', songs: [] });
  const [picked, setPicked] = useState<Song | null>(null);
  const [memo, setMemo] = useState('');
  const [moods, setMoods] = useState<MoodId[]>([]);
  const term = query.trim();
  const [openedAt] = useState(() => Date.now());
  const issue = checkMemo(memo, myMemos, openedAt);
  const blockedMemo = hasDirectCrisisExpression(memo);

  useEffect(() => setActiveIndex(-1), [term]);

  // 앱에 담긴 곡은 바로 보여주고, 입력이 멈추면 iTunes에서도 검색한다
  useEffect(() => {
    // 영문·숫자는 두 글자부터, 한글은 한 글자(벗, 눈)부터 찾는다
    if (term.length < (/^[\x00-\x7f]*$/.test(term) ? 2 : 1)) return;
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

  const needle = term.normalize('NFKC').toLocaleLowerCase();
  const score = (song: Song) => {
    const title = song.title.normalize('NFKC').toLocaleLowerCase();
    const artist = song.artist.normalize('NFKC').toLocaleLowerCase();
    const titleUs = song.titleUs.normalize('NFKC').toLocaleLowerCase();
    const artistUs = song.artistUs.normalize('NFKC').toLocaleLowerCase();
    if (title === needle || titleUs === needle) return 0;
    if (title.startsWith(needle) || titleUs.startsWith(needle)) return 1;
    if (artist.startsWith(needle) || artistUs.startsWith(needle)) return 2;
    return 3;
  };
  const local = songs
    .filter((s) => !needle || `${s.title} ${s.artist} ${s.titleUs} ${s.artistUs}`.normalize('NFKC').toLocaleLowerCase().includes(needle))
    .sort((a, b) => score(a) - score(b))
    .slice(0, needle ? 5 : 30);
  const current = result.term === term ? result : null;
  // 검색 결과가 오면 그 순서(맞는 곡이 앞)를 따르고, 그 전에는 앱에 담긴 곡을 보여준다
  const remote = current?.songs ?? [];
  const suggestions = [...remote, ...local.filter((l) => !remote.some((s) => s.id === l.id))];
  const activeSong = activeIndex >= 0 ? suggestions[activeIndex] : undefined;
  const status = term.length < (/^[\x00-\x7f]*$/.test(term) ? 2 : 1) ? (term.length === 1 && !suggestions.length ? '한 글자 더 입력하면 곡을 검색할 수 있어요.' : '')
    : !current ? '찾는 중…'
    : current.error ?? (!remote.length && !local.length ? '결과가 없어요.' : '');

  function pick(song: Song) {
    player.stop();
    setPicked(song);
  }

  function handleSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setQuery('');
      setActiveIndex(-1);
      return;
    }
    if (!suggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pick(suggestions[activeIndex < 0 ? 0 : activeIndex]);
    }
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
            <input type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={handleSearchKeyDown}
              placeholder="곡명이나 가수" aria-label="곡 검색" role="combobox" aria-autocomplete="list"
              aria-haspopup="listbox" aria-expanded={Boolean(suggestions.length)} aria-controls="song-search-results"
              aria-activedescendant={activeSong ? `song-option-${activeSong.id}` : undefined} />
          </label>
          <ul className="songs results" id="song-search-results" role="listbox" aria-label="곡 검색 결과">
            {suggestions.map((song, index) => {
              const id = `preview:${song.id}`;
              const playing = player.current === id && player.playing;
              return (
                <li key={song.id} role="presentation" className={activeIndex === index ? 'active' : ''}>
                  <button type="button" id={`song-option-${song.id}`} role="option" aria-selected={activeIndex === index}
                    className="song" onMouseEnter={() => setActiveIndex(index)} onClick={() => pick(song)}>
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
          </ul>
          {status && <p className="search-status" role="status">{status}</p>}
          {suggestions.length > 0 && term && <p className="search-hint" aria-hidden="true">↑↓ 이동 · Enter 선택 · Esc 지우기</p>}
          <p className="courtesy">previews provided courtesy of iTunes</p>
        </>
      ) : (
        <form className="compose-form" onSubmit={(e) => { e.preventDefault(); const text = clipMemo(memo.trim()); if (moods.length && !hasDirectCrisisExpression(text) && !checkMemo(text, myMemos)) onSubmit(picked, moods, text); }}>
          <div className="picked">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={picked.artwork} alt="" />
            <b>{picked.title}</b>
            <span>{picked.artist}</span>
          </div>
          <div className="memo-field">
            {/* 한글은 글자를 조합하는 중에 자르면 입력이 깨져, 조합이 끝난 뒤에 자른다 */}
            <input className="memo" value={memo}
              onChange={(e) => setMemo((e.nativeEvent as InputEvent).isComposing ? e.target.value : clipMemo(e.target.value))}
              onCompositionEnd={(e) => setMemo(clipMemo(e.currentTarget.value))}
              placeholder="한 줄 메모 (선택)" aria-label="한 줄 메모" aria-describedby="memo-limit" aria-invalid={Boolean(issue) || blockedMemo} />
            <small id="memo-limit">한글 20자 · 영문 40자<b>{Math.min(memoUnits(memo), MEMO_LIMIT)}/{MEMO_LIMIT}</b></small>
            {blockedMemo ? (
              <div role="alert">
                <p className="memo-help">{crisisHelp}</p>
                <p className="memo-issue">{memoRevisionHint}</p>
              </div>
            ) : issue ? (
              <p className="memo-issue" role="alert">{issue.message}</p>
            ) : (
              <p className="memo-notice">한줄평을 남기면 OpenAI가 곡·장소 정보와 함께 운영 원칙 위반 여부를 확인합니다.</p>
            )}
          </div>
          <fieldset>
            {/* 우선 사용자가 직접 고른다 (기획서 4장) */}
            <legend>무드 1~2개를 골라주세요</legend>
            <div className="mood-pick">
              {MOOD_IDS.map((id) => (
                <button type="button" key={id} className={moods.includes(id) ? 'on' : ''} aria-pressed={moods.includes(id)} style={{ '--t': MOODS[id].color } as CSSProperties}
                  onClick={() => setMoods((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id].slice(-2)))}>
                  {MOODS[id].name}
                </button>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="primary" disabled={!moods.length || blockedMemo || Boolean(issue)}>드랍하기</button>
        </form>
      )}
    </div>
  );
}

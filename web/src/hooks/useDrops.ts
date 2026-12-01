'use client';

// 드랍 저장소. 지금은 이 브라우저(localStorage)에만 저장한다.
// Supabase를 붙일 때 이 훅의 내부만 바꾸고 반환 모양은 유지한다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { currentSeedId, seedDrops } from '@/data/seed';
import songData from '@/data/songs.json';
import { SPACES } from '@/data/spaces';
import type { Drop, MoodId, Song } from '@/lib/types';
import { hasDirectCrisisExpression } from '@/lib/memoPolicy';

const KEY = 'dropin:v1';

interface Saved {
  bookmarks: { song: Song; place: string }[];
  discoveries: Record<string, string>;
  drops: Drop[];
  songs: Song[];
  reactions: Record<string, number[]>; // 드랍 ID → 내가 누른 서로 다른 이모지 순번
}

const EMPTY: Saved = { drops: [], songs: [], reactions: {}, bookmarks: [], discoveries: {} };

function load(): Saved {
  try {
    const saved: Saved = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    saved.drops = saved.drops.map(drop => hasDirectCrisisExpression(drop.memo)
      ? { ...drop, memo: '', memoReview: { status: 'hidden', code: null, crisis: true } }
      : drop);
    // 예시 드랍의 ID 형식이 바뀌기 전에 남긴 반응을 이어 준다
    saved.reactions = Object.fromEntries(Object.entries(saved.reactions).map(([id, value]) => {
      const values = Array.isArray(value) ? value : [value]; // 기존 브라우저 저장값(이모지 하나)도 이어서 사용한다
      const emojis = [...new Set(values)].filter((emoji): emoji is number => Number.isInteger(emoji) && emoji >= 0 && emoji < 4).slice(0, 4);
      return [currentSeedId(id), emojis];
    }));
    return saved;
  } catch {
    return EMPTY;
  }
}

export function useDrops() {
  const [openedAt] = useState(() => Date.now());
  const [saved, setSaved] = useState<Saved>(load);
  const seeds = useMemo(() => seedDrops(openedAt), [openedAt]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // 저장 공간을 쓸 수 없어도 화면은 동작한다
    }
  }, [saved]);

  const songs = useMemo(
    () => new Map<string, Song>([...songData, ...saved.songs].map((s) => [s.id, s])),
    [saved.songs],
  );
  // 지금 없는 공간에 남긴 드랍(장소를 바꾸기 전 기록)은 화면에서 뺀다. 저장된 기록은 지우지 않는다.
  const drops = useMemo(() => [...seeds, ...saved.drops.filter((d) => SPACES.some((s) => s.id === d.spaceId))], [seeds, saved.drops]);

  const activeReviews = useRef(new Set<string>());
  useEffect(() => {
    for (const drop of saved.drops) {
      const draft = drop.memoReview?.draft;
      if (drop.memoReview?.status !== 'pending' || !draft || activeReviews.current.has(drop.id)) continue;
      const song = songs.get(drop.songId);
      if (!song) continue;
      activeReviews.current.add(drop.id);
      async function review() {
        let result: NonNullable<Drop['memoReview']> = { status: 'unavailable', draft };
        try {
          const res = await fetch('/api/memo-review', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ spaceId: drop.spaceId, title: song!.title, artist: song!.artist, memo: draft }),
          });
          if (res.ok) {
            const data = await res.json();
            if (['hidden', 'visible', 'review'].includes(data.status)) {
              result = { status: data.status, code: data.code, crisis: data.crisis };
            }
          }
        } finally {
          const publish = result.status === 'visible' || result.status === 'review';
          setSaved(s => ({ ...s, drops: s.drops.map(d => d.id === drop.id
            ? { ...d, memo: publish ? draft! : '', memoReview: result } : d) }));
          activeReviews.current.delete(drop.id);
        }
      }
      void review().catch(() => {});
    }
  }, [saved.drops, songs]);

  const retryReview = (id: string) => setSaved(s => ({ ...s, drops: s.drops.map(d =>
    d.id === id && d.memoReview?.status === 'unavailable'
      ? { ...d, memoReview: { ...d.memoReview, status: 'pending' } } : d) }));

  const addDrop = useCallback((spaceId: string, song: Song, moods: MoodId[], memo: string) => {
    const drop: Drop = {
      id: `me-${crypto.randomUUID()}`, spaceId, songId: song.id, nick: '나', moods, memo: '',
      memoReview: memo ? { status: 'pending', draft: memo } : undefined,
      createdAt: Date.now(), reactions: [0, 0, 0, 0], mine: true,
    };
    setSaved((s) => ({
      ...s,
      drops: [...s.drops, drop],
      songs: s.songs.some((x) => x.id === song.id) ? s.songs : [...s.songs, song],
    }));
    return drop;
  }, []);

  const removeDrop = useCallback((id: string) => {
    setSaved(s => {
      const target = s.drops.find(drop => drop.id === id);
      if (!target?.mine) return s;
      const drops = s.drops.filter(drop => drop.id !== id);
      const reactions = { ...s.reactions };
      delete reactions[id];
      const songs = drops.some(drop => drop.songId === target.songId)
        ? s.songs : s.songs.filter(song => song.id !== target.songId);
      return { ...s, drops, songs, reactions };
    });
  }, []);

  const setPin = useCallback((id: string, pin: [number, number]) =>
    setSaved((s) => ({ ...s, drops: s.drops.map((d) => (d.id === id ? { ...d, pin } : d)) })), []);

  // 곡마다 같은 이모지는 한 번만 선택할 수 있다. null이면 전체 취소.
  const setReaction = useCallback((dropId: string, index: number | null, on = true) => {
    setSaved((s) => {
      const reactions = { ...s.reactions };
      if (index === null) delete reactions[dropId];
      else {
        const selected = reactions[dropId] ?? [];
        const next = on
          ? [...new Set([...selected, index])].slice(0, 4)
          : selected.filter((emoji) => emoji !== index);
        if (next.length) reactions[dropId] = next;
        else delete reactions[dropId];
      }
      return { ...s, reactions };
    });
  }, []);

  const discover = (songId: string, place: string) => setSaved(s => s.discoveries[songId] ? s : {
    ...s, discoveries: { ...s.discoveries, [songId]: place },
  });
  /** 이 곡을 처음 발견한 장소 */
  const placeOf = (songId: string, fallback: string) => saved.discoveries[songId] ?? fallback;
  const setBookmark = useCallback((song: Song, place: string, on: boolean) => setSaved(s => {
    const others = s.bookmarks.filter(b => b.song.id !== song.id);
    if (on && others.length !== s.bookmarks.length) return s; // 이미 저장한 곡
    return { ...s, bookmarks: on ? [{ song, place }, ...others] : others };
  }), []);
  /** 브라우저의 저장곡과 반응을 비운다 (계정으로 옮긴 뒤) */
  const clearLibrary = useCallback(() => setSaved(s => ({ ...s, bookmarks: [], reactions: {} })), []);
  const reset = useCallback(() => setSaved(s => ({ ...s, drops: [], songs: [], reactions: {} })), []);

  // 로그인하지 않은 환경에서 쓰는 저장곡과 반응. 로그인하면 useLibrary가 계정으로 옮긴다.
  const local = { bookmarks: saved.bookmarks, reactions: saved.reactions, setBookmark, setReaction, clear: clearLibrary };

  return { drops, songs, local, discover, placeOf, addDrop, removeDrop, reset, retryReview, setPin };
}

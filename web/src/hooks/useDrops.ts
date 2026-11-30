'use client';

// 드랍 저장소. 지금은 이 브라우저(localStorage)에만 저장한다.
// Supabase를 붙일 때 이 훅의 내부만 바꾸고 반환 모양은 유지한다.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { seedDrops } from '@/data/seed';
import songData from '@/data/songs.json';
import type { Drop, MoodId, Song } from '@/lib/types';

const KEY = 'dropin:v1';

interface Saved {
  drops: Drop[];
  songs: Song[];
  reactions: Record<string, number>; // 드랍 ID → 내가 누른 이모지 순번
}

const EMPTY: Saved = { drops: [], songs: [], reactions: {} };

function load(): Saved {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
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
  const drops = useMemo(() => [...seeds, ...saved.drops], [seeds, saved.drops]);

  const addDrop = useCallback((spaceId: string, song: Song, moods: MoodId[], memo: string) => {
    const drop: Drop = {
      id: `me-${Date.now()}`, spaceId, songId: song.id, nick: '나', moods, memo,
      createdAt: Date.now(), reactions: [0, 0, 0, 0], mine: true,
    };
    setSaved((s) => ({
      ...s,
      drops: [...s.drops, drop],
      songs: s.songs.some((x) => x.id === song.id) ? s.songs : [...s.songs, song],
    }));
    return drop;
  }, []);

  // 곡당 1인 1회. 같은 이모지를 다시 누르면 취소.
  const react = useCallback((dropId: string, index: number) => {
    setSaved((s) => {
      const reactions = { ...s.reactions };
      if (reactions[dropId] === index) delete reactions[dropId];
      else reactions[dropId] = index;
      return { ...s, reactions };
    });
  }, []);

  const reset = useCallback(() => setSaved(EMPTY), []);

  return { drops, songs, myReactions: saved.reactions, addDrop, react, reset };
}

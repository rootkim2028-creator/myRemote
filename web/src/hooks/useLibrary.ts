'use client';

// 저장한 곡과 반응. 로그인한 사람은 계정(Supabase, 파이썬 /api/me)에, 그 밖에는 이 브라우저에 둔다.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Song } from '@/lib/types';
import { accountApi } from './useAuth';

interface LibraryData {
  bookmarks: { song: Song; place: string }[];
  /** 드랍 ID → 내가 누른 서로 다른 이모지 순번 */
  reactions: Record<string, number[]>;
}

interface LocalLibrary extends LibraryData {
  setBookmark: (song: Song, place: string, on: boolean) => void;
  setReaction: (dropId: string, index: number | null, on?: boolean) => void;
  clear: () => void;
}

/** fallback: 계정 저장을 쓸 수 없어 브라우저에 저장하는 중 */
type Account = LibraryData & { userId: string; fallback?: boolean };

const LOADING = '저장 목록을 불러오는 중이에요';
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function useLibrary(userId: string | null, local: LocalLibrary, notify: (message: string) => void) {
  const [account, setAccount] = useState<Account | null>(null);
  const [attempt, setAttempt] = useState(0);
  const localRef = useRef(local);
  // 저장 요청은 누른 순서대로 보낸다
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    localRef.current = local;
  });

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    queue.current = queue.current.then(async () => {
      const { bookmarks, reactions, clear } = localRef.current;
      // 브라우저에 남아 있던 기록은 계정으로 옮기고 비운다 (다른 계정에 다시 옮겨지지 않게)
      const move = bookmarks.length > 0 || Object.keys(reactions).length > 0;
      try {
        const data = move
          ? await accountApi<LibraryData>('/api/me/library/import', json('POST', { bookmarks, reactions }))
          : await accountApi<LibraryData>('/api/me/library');
        if (!alive) return;
        if (move) clear();
        setAccount({ userId, ...data });
      } catch (error) {
        if (!alive) return;
        // DB_NOT_READY: 표를 아직 만들지 않은 환경
        if ((error as { code?: string }).code !== 'DB_NOT_READY') notify('계정의 저장 목록을 불러오지 못해, 지금은 이 브라우저에 저장해요.');
        setAccount({ userId, fallback: true, bookmarks: [], reactions: {} });
      }
    });
    return () => {
      alive = false;
    };
  }, [userId, attempt, notify]);

  const current = userId && account?.userId === userId ? account : null;
  const ready = !userId || current !== null;
  const useLocal = !userId || Boolean(current?.fallback);
  const source: LibraryData = useLocal ? local : current ?? { bookmarks: [], reactions: {} };

  const send = useCallback((path: string, init: RequestInit) => {
    queue.current = queue.current.then(() => accountApi(path, init)).catch(() => {
      notify('저장하지 못했어요. 다시 해주세요.');
      setAttempt((n) => n + 1); // 계정에 있는 상태로 되돌린다
    });
  }, [notify]);

  /** 저장했으면 true. 목록을 불러오는 중이면 false */
  const setBookmark = (song: Song, place: string, on: boolean) => {
    if (!ready) {
      notify(LOADING);
      return false;
    }
    if (useLocal) local.setBookmark(song, place, on);
    else {
      setAccount((a) => {
        if (!a) return a;
        const others = a.bookmarks.filter((b) => b.song.id !== song.id);
        if (on && others.length !== a.bookmarks.length) return a;
        return { ...a, bookmarks: on ? [{ song, place }, ...others] : others };
      });
      send(`/api/me/bookmarks/${song.id}`, on ? json('PUT', { song, place }) : { method: 'DELETE' });
    }
    return true;
  };

  const setReaction = (dropId: string, index: number | null, on = true) => {
    if (!ready) {
      notify(LOADING);
      return false;
    }
    if (useLocal) local.setReaction(dropId, index, on);
    else {
      setAccount((a) => {
        if (!a) return a;
        const reactions = { ...a.reactions };
        if (index === null) delete reactions[dropId];
        else {
          const selected = reactions[dropId] ?? [];
          const next = on
            ? [...new Set([...selected, index])].slice(0, 4)
            : selected.filter((emoji) => emoji !== index);
          if (next.length) reactions[dropId] = next;
          else delete reactions[dropId];
        }
        return { ...a, reactions };
      });
      const path = `/api/me/reactions/${dropId}`;
      send(index === null || !on ? `${path}${index === null ? '' : `?emoji=${index}`}` : path,
        index === null || !on ? { method: 'DELETE' } : json('PUT', { emoji: index }));
    }
    return true;
  };

  return { ready, bookmarks: source.bookmarks, reactions: source.reactions, setBookmark, setReaction };
}

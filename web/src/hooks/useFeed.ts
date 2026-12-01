'use client';

// 모두가 함께 보는 드랍과 다른 사람의 반응 수 (파이썬 /api/drops).
// 로그인 설정이나 DB 표가 없으면 shared=false이고, 드랍은 예전처럼 브라우저에 저장한다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ServerPicks } from '@/lib/picks';
import { supabase } from '@/lib/supabase';
import type { Drop, MoodId, Song } from '@/lib/types';
import { accountApi, type AuthStatus } from './useAuth';

const REFRESH_MS = 30_000;
const NO_COUNTS: Record<string, number[]> = {}; // 화면을 그릴 때마다 새 값이 되지 않게
const NO_PICKS: Record<string, ServerPicks> = {};

type ServerDrop = Omit<Drop, 'songId' | 'reactions' | 'memoReview' | 'pin'> & { song: Song; memoReview: Drop['memoReview'] | null; pin?: [number, number] | null };
type SharedDrop = Drop & { song: Song };

interface Loaded {
  /** 이 계정(로그인 안 했으면 null)으로 받은 결과 */
  userId: string | null;
  drops: SharedDrop[];
  /** 드랍 ID → 이모지별 다른 사람의 반응 수 */
  counts: Record<string, number[]>;
  /** 공간 ID → 앨범 카드의 실제 픽 */
  picks: Record<string, ServerPicks>;
}

const MESSAGES: Record<string, string> = {
  MEMO_NOT_ALLOWED: '한줄평에 남길 수 없는 내용이 있어요.',
  MEMO_REPEAT: '같은 한줄평은 잠시 뒤에 남길 수 있어요.',
  TOO_MANY_DROPS: '짧은 시간에 많이 남겼어요. 10분 뒤에 다시 해주세요.',
  SONG_NOT_FOUND: '이 곡은 남길 수 없어요. 다른 곡을 골라주세요.',
  PIN_OUTSIDE: '학교 안에만 핀을 놓을 수 있어요.',
  PINS_NOT_READY: '노래는 남겼지만, 핀 위치를 저장할 준비가 아직 안 됐어요.',
  LOGIN_REQUIRED: '다시 로그인해 주세요.',
};

const fromServer = ({ song, memoReview, pin, ...drop }: ServerDrop): SharedDrop =>
  ({ ...drop, song, songId: song.id, memoReview: memoReview ?? undefined, pin: pin ?? undefined, reactions: [0, 0, 0, 0] });
const code = (error: unknown) => (error as { code?: string }).code ?? '';

export function useFeed(status: AuthStatus, userId: string | null, notify: (message: string) => void) {
  const enabled = Boolean(supabase);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [unready, setUnready] = useState(false); // DB 표가 없음
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // 올리는 중인 드랍과 지운 드랍. 새로 받은 목록보다 앞선다
  const [added, setAdded] = useState<SharedDrop[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const warned = useRef(false);
  // 방금 놓은 핀. 올리는 중인 드랍은 다 올라간 뒤에 핀을 저장한다
  const [pins, setPins] = useState<Record<string, [number, number]>>({});
  const uploads = useRef(new Map<string, Promise<boolean>>());
  const waiting = status === 'loading';

  useEffect(() => {
    if (!enabled || waiting) return;
    let alive = true;
    accountApi<{ drops: ServerDrop[]; reactions: Record<string, number[]>; picks?: Record<string, ServerPicks> }>('/api/drops')
      .then(({ drops, reactions, picks }) => {
        if (!alive) return;
        setLoaded({ userId, drops: drops.map(fromServer), counts: reactions, picks: picks ?? NO_PICKS });
        setUnready(false);
        setFailed(false);
        // 서버 목록에 들어온 것은 따로 들고 있지 않는다
        setAdded((list) => list.filter((d) => !drops.some((s) => s.id === d.id)));
      })
      .catch((error) => {
        if (!alive) return;
        if (code(error) === 'DB_NOT_READY') return setUnready(true);
        setFailed(true);
        if (!warned.current) notify('다른 사람의 드랍을 불러오지 못했어요.');
        warned.current = true;
      });
    return () => {
      alive = false;
    };
  }, [enabled, waiting, userId, attempt, notify]);

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const visible = () => document.visibilityState === 'visible' && refresh();
    const timer = setInterval(visible, REFRESH_MS);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [enabled, refresh]);

  const shared = enabled && !unready;
  const drops = useMemo<SharedDrop[]>(() => {
    if (!shared) return [];
    // 계정이 바뀐 직후에는 '내 드랍' 표시를 지운다
    const server = (loaded?.drops ?? []).map((d) => (loaded!.userId === userId ? d : { ...d, mine: false }));
    return [...server.filter((d) => !added.some((a) => a.id === d.id)), ...added]
      .filter((d) => !removed.includes(d.id))
      .map((d) => (pins[d.id] ? { ...d, pin: pins[d.id] } : d));
  }, [shared, loaded, userId, added, removed, pins]);
  const songs = useMemo(() => drops.map((d) => d.song), [drops]);
  const counts = loaded && loaded.userId === userId ? loaded.counts : NO_COUNTS;
  const ready = !shared || failed || loaded?.userId === userId;
  const picks = (shared && loaded?.picks) || NO_PICKS;

  /** 화면에 바로 보이게 하고 서버에 올린다 */
  const add = (spaceId: string, song: Song, moods: MoodId[], memo: string, nick: string): Drop => {
    const drop: SharedDrop = {
      id: `u-${crypto.randomUUID().replaceAll('-', '')}`, spaceId, song, songId: song.id, nick, moods, memo: '',
      memoReview: memo ? { status: 'pending', draft: memo } : undefined,
      createdAt: Date.now(), reactions: [0, 0, 0, 0], mine: true,
    };
    setAdded((list) => [...list, drop]);
    const upload = accountApi<{ drop: ServerDrop }>('/api/drops', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: drop.id, spaceId, songId: song.id, moods, memo }),
    }).then(({ drop: saved }) => {
      setAdded((list) => list.map((d) => (d.id === saved.id ? fromServer(saved) : d)));
      refresh();
      return true;
    }).catch((error) => {
      setAdded((list) => list.filter((d) => d.id !== drop.id));
      notify(MESSAGES[code(error)] ?? '드랍을 올리지 못했어요. 다시 해주세요.');
      return false;
    });
    uploads.current.set(drop.id, upload);
    return drop;
  };

  const setPin = (id: string, pin: [number, number]) => {
    setPins((all) => ({ ...all, [id]: pin }));
    void (uploads.current.get(id) ?? Promise.resolve(true)).then(async (uploaded) => {
      if (!uploaded) return;
      try {
        await accountApi(`/api/drops/${id}/pin`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lng: pin[0], lat: pin[1] }) });
        refresh();
      } catch (error) {
        setPins((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)));
        notify(MESSAGES[code(error)] ?? '핀 위치를 저장하지 못했어요.');
      }
    });
  };

  const remove = (id: string) => {
    setRemoved((list) => [...list, id]);
    accountApi(`/api/drops/${id}`, { method: 'DELETE' }).then(refresh).catch(() => {
      setRemoved((list) => list.filter((x) => x !== id));
      notify('삭제하지 못했어요. 다시 해주세요.');
    });
  };

  const retryReview = (id: string) => {
    accountApi<{ drop: ServerDrop }>(`/api/drops/${id}/review`, { method: 'POST' })
      .then(({ drop }) => {
        setAdded((list) => list.map((d) => (d.id === id ? fromServer(drop) : d)));
        if (drop.memoReview?.status === 'unavailable') notify('아직 확인하지 못했어요. 잠시 뒤 다시 해주세요.');
        refresh();
      })
      .catch(() => notify('다시 확인하지 못했어요.'));
  };

  return { shared, ready, drops, songs, counts, picks, add, remove, retryReview, setPin };
}

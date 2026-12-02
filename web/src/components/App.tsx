'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { DONGS, SPACES } from '@/data/spaces';
import { authMessage, useAuth } from '@/hooks/useAuth';
import { useDrops } from '@/hooks/useDrops';
import { useFeed } from '@/hooks/useFeed';
import { useLibrary } from '@/hooks/useLibrary';
import { useLocation } from '@/hooks/useLocation';
import { usePlayer } from '@/hooks/usePlayer';
import { clampToRing, pointInRing } from '@/lib/geo';
import { computeMood, djLine, WINDOW_MS } from '@/lib/mood';
import { dotColor, MOODS, MOOD_IDS, NEUTRAL_COLOR } from '@/lib/moods';
import { buildPicks } from '@/lib/picks';
import { clearResume, readResume, saveResume, type Intent } from '@/lib/resume';
import type { MoodId, Song } from '@/lib/types';
import type { Level } from '@/lib/zoom';
import Avatar from './Avatar';
import Compose from './Compose';
import { BookmarkIcon, LocateIcon, OverviewIcon, PauseIcon, PlayIcon, PlusIcon, PrevIcon, TargetIcon } from './Icons';
import FocusPlayer from './FocusPlayer';
import LocationSheet from './LocationSheet';
import LoginSheet from './LoginSheet';
import MapView from './map/MapView';
import type { Camera } from './map/types';
import PlacementPanel from './PlacementPanel';
import ProfileForm from './ProfileForm';
import ProfilePage from './ProfilePage';
import Progress from './Progress';
import Sheet, { type Snap } from './Sheet';
import SpotifyExportPanel from './SpotifyExportPanel';
import SpotifySheet from './SpotifySheet';
import SongCard from './SongCard';
import SongList from './SongList';
import WeatherSwitch from './WeatherSwitch';
import WeatherEffectsLayer from './WeatherEffectsLayer';

const TOP_INSET = 176; // 로고·공간 칩·뱃지가 지도를 가리는 높이
const LOW_SHEET = 172; // 목록 없이 DJ 문장과 버튼만 보이는 높이
const LOCATION_ASKED = 'dropin:location-asked'; // 위치 안내를 한 번 보여줬는지

/** 로그인 창에 보여줄 이유 */
const LOGIN_REASON: Record<Intent['type'], string> = {
  compose: '노래를 남기려면 로그인이 필요해요.',
  profile: '내 음악을 모아보려면 로그인이 필요해요.',
  library: '저장한 곡과 내 드랍은 로그인하고 볼 수 있어요.',
  react: '반응을 남기려면 로그인이 필요해요.',
  bookmark: '곡을 저장하려면 로그인이 필요해요.',
  spotify: 'Spotify로 내보내려면 로그인이 필요해요.',
};

const subscribeResize = (callback: () => void) => {
  window.addEventListener('resize', callback);
  return () => window.removeEventListener('resize', callback);
};

export default function App() {
  const { drops: ownDrops, songs: ownSongs, local, discover, placeOf, addDrop, removeDrop, retryReview, setPin } = useDrops();
  const location = useLocation();
  /** 위치 안내 창. drop: 노래를 남기려다 열림 */
  const [locationAsk, setLocationAsk] = useState<'welcome' | 'drop' | 'locate' | null>(null);
  /** 남긴 노래의 핀 놓을 자리를 고르는 중. message는 남긴 뒤 알림 */
  const [placing, setPlacing] = useState<{ dropId: string; spaceId: string; pin: [number, number]; blocked: number; message: string } | null>(null);
  // Google 로그인을 하고 돌아온 경우: 보던 곳에서 시작한다
  const [resume] = useState(readResume);
  const [profileOpen, setProfileOpen] = useState(resume?.profileOpen ?? false);
  const [asking, setAsking] = useState<Intent | null>(null); // 로그인 창에서 기다리는 일
  const [library, setLibrary] = useState<'saved' | 'mine' | null>(null);
  const [spotifyOpen, setSpotifyOpen] = useState(false);
  const [mineMood, setMineMood] = useState<MoodId | null>(null);
  const [spaceId, setSpaceId] = useState(resume?.spaceId ?? SPACES[0].id);
  const [snap, setSnap] = useState<Snap>('half');
  const [level, setLevel] = useState<Level>(resume?.level ?? 'mood'); // 지도 확대 단계
  const [camera, setCamera] = useState<Camera>({ spaceId: resume?.spaceId ?? SPACES[0].id, level: resume?.level ?? 'mood', nonce: 0 });
  const [cardId, setCardId] = useState<string | null>(resume?.cardId ?? null);
  const [cardOrigin, setCardOrigin] = useState<{ x: number; y: number } | null>(null);
  const appRef = useRef<HTMLElement>(null);
  // 지도에서 누른 앨범을 화면 가운데에 띄운 상태 (from: 원래 있던 화면 위치)
  const [focus, setFocus] = useState<{ dropId: string; from: { x: number; y: number } | null; leaving: boolean } | null>(null);
  const [composing, setComposing] = useState(false);
  const [queue, setQueue] = useState<string[] | null>(null); // 전체듣기 중인 드랍 순서
  const [freshId, setFreshId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; dropId?: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const height = useSyncExternalStore(subscribeResize, () => window.innerHeight);
  const width = useSyncExternalStore(subscribeResize, () => Math.min(430, window.innerWidth));

  const notify = useCallback((message: string, dropId?: string) => {
    setToast({ message, dropId });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), dropId ? 8000 : 3500);
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    const spotifyResult = url.searchParams.get('spotify');
    if (!spotifyResult) return;
    if (spotifyResult === 'connected') {
      setProfileOpen(true);
      setLibrary('saved');
      notify('Spotify 계정이 연결됐어요. 저장 곡을 내보낼 수 있어요.');
    } else if (spotifyResult === 'setup') notify('Spotify 앱 설정이 필요해요. web/.env.local을 확인해주세요.');
    else if (spotifyResult === 'cancelled') notify('Spotify 연결을 취소했어요.');
    else notify('Spotify 연결에 실패했어요. 설정을 확인하고 다시 시도해주세요.');
    url.searchParams.delete('spotify');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [notify]);
  const fail = useCallback((message: string) => {
    setQueue(null);
    setFocus(null);
    notify(message);
  }, [notify]);
  const closeFocus = useCallback(() => setFocus(null), []);
  const endedRef = useRef<() => void>(() => {});
  const onEnded = useCallback(() => endedRef.current(), []);
  const player = usePlayer(fail, onEnded); // 30초가 끝나면 다음 곡(전체듣기) 또는 처음 상태로
  const auth = useAuth(notify);
  // 로그인 설정이 없는 환경에서는 예전처럼 모두 쓸 수 있다
  const member = auth.status === 'ready' || auth.status === 'off';
  const saves = useLibrary(auth.status === 'ready' ? auth.userId : null, local, notify);
  const { bookmarks, reactions: myReactions } = saves;
  const feed = useFeed(auth.status, auth.status === 'ready' ? auth.userId : null, notify);
  // 지도에 보이는 드랍 = 예시와 이 브라우저의 드랍 + 모두가 남긴 드랍. 반응 수에는 다른 사람의 반응을 더한다
  const drops = useMemo(() => [...ownDrops, ...feed.drops].map((d) => {
    const more = feed.counts[d.id];
    return more ? { ...d, reactions: d.reactions.map((n, i) => n + more[i]) } : d;
  }), [ownDrops, feed.drops, feed.counts]);
  const songs = useMemo(() => new Map([...ownSongs, ...feed.songs.map((s) => [s.id, s] as const)]), [ownSongs, feed.songs]);
  const isShared = (dropId: string) => feed.drops.some((d) => d.id === dropId);
  const mine = drops.filter(d => d.mine && (!mineMood || d.moods.includes(mineMood))).sort((a,b) => b.createdAt-a.createdAt);

  // 선택한 공간의 칩이 보이도록 칩 줄을 옮긴다
  const chips = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = chips.current;
    const chip = row?.querySelector<HTMLElement>('[aria-current="true"]');
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [spaceId]);

  // 현재 시간에 따른 공간 무드가 갱신되도록 1분마다 다시 계산한다
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const spaces = useMemo(() => SPACES.map((space) => {
    const history = drops.filter((d) => d.spaceId === space.id);
    const list = history.filter((d) => d.createdAt <= now);
    return {
      space,
      // 뱃지 유지 규칙에는 24시간이 지난 곡도 필요해 전체 기록을 넘긴다
      mood: computeMood(history, now),
      count: list.length,
      drops: list.sort((a, b) => a.createdAt - b.createdAt),
      picks: buildPicks(space, history.filter((d) => d.id.startsWith('seed-')), songs, feed.picks[space.id]),
    };
  }), [drops, now, songs, feed.picks]);
  // 동 단위 무드: 그 동에 있는 공간들의 곡을 합쳐서 계산
  const dongs = useMemo(() => DONGS.map((dong) => ({
    ...dong,
    mood: computeMood(drops.filter((d) => dong.spaces.includes(d.spaceId)), now),
  })), [drops, now]);
  const here = spaces.find((s) => s.space.id === spaceId)!;
  const newest = useMemo(() => [...here.drops].reverse(), [here.drops]);
  const { mood, space } = here;
  const busiest = spaces.reduce((a, b) => (b.count > a.count ? b : a)); // 전체 보기에서 안내할 공간

  const halfSheet = Math.round(Math.min(380, Math.max(260, height * 0.41)));
  const heights = { low: LOW_SHEET, half: halfSheet, full: height - 104 };
  const inside = level === 'inside';
  const shownSnap: Snap = inside ? snap : 'low'; // 공간 밖에서는 목록을 접는다
  const sheetInset = (shownSnap === 'low' ? LOW_SHEET : halfSheet) + 12;
  const insets = useMemo(() => ({
    far: { top: TOP_INSET, bottom: LOW_SHEET + 12 },
    // 낮은 화면에서는 앨범 카드 아래가 '전체 지도' 버튼에 닿지 않게 중심을 올린다
    mood: { top: TOP_INSET, bottom: LOW_SHEET + 12 + (height < 700 ? 48 : 0) },
    inside: { top: TOP_INSET, bottom: halfSheet + 12 },
  }), [halfSheet, height]);
  const size = useMemo(() => ({ width, height }), [width, height]);

  const current = drops.find((d) => d.id === player.current);
  const currentSong = current && songs.get(current.songId);
  const card = drops.find((d) => d.id === cardId);
  const placeName = (id: string) => SPACES.find(s => s.id === id)!.name;
  const rememberDrop = (id: string) => {
    const drop = drops.find(d => d.id === id);
    if (drop) discover(drop.songId, placeName(drop.spaceId));
  };
  const playingId = player.playing ? player.current : null;

  /** 지도를 해당 공간·단계로 옮긴다 */
  const go = (id: string, next: Level) => {
    setSpaceId(id);
    setLevel(next);
    setCamera((c) => ({ spaceId: id, level: next, nonce: c.nonce + 1 }));
    setSnap('half');
    setFreshId(null);
    setFocus(null);
    setQueue(null);
  };

  // 사용자가 지도를 직접 확대·축소한 경우
  const changeLevel = (next: Level) => {
    if (next === level) return;
    setLevel(next);
    if (next === 'inside') setSnap('half');
  };

  const look = (id: string) => {
    setSpaceId(id);
    setFreshId(null);
  };

  const resizeSheet = (next: Snap) => {
    if (inside) setSnap(next);
    else if (next !== 'low') go(spaceId, 'inside'); // 시트를 올리면 안으로 들어간다
  };

  const play = (dropId: string) => {
    const drop = drops.find((d) => d.id === dropId)!;
    player.toggle(drop.id, songs.get(drop.songId)!.preview);
  };

  /** 요소의 가운데 위치 (앱 화면 기준) */
  const pointOf = (element?: Element | null) => {
    const box = element?.getBoundingClientRect();
    const frame = appRef.current?.getBoundingClientRect();
    return box && frame ? { x: box.x + box.width / 2 - frame.x, y: box.y + box.height / 2 - frame.y } : null;
  };
  const balloonArt = (dropId: string) => appRef.current?.querySelector(`[data-drop="${dropId}"] img`);

  /** 곡 카드 열기. 누른 앨범이 있으면 그 자리에서 펼친다 */
  const openCard = (dropId: string, from?: HTMLElement) => {
    rememberDrop(dropId);
    setToast(null);
    setCardOrigin(pointOf(from));
    setCardId(dropId);
  };

  /** 앨범을 가운데로 가져와 미리듣기 */
  const listen = (dropId: string, element?: Element | null) => {
    rememberDrop(dropId);
    setSnap('low'); // 듣는 동안에는 지도와 앨범이 보이게 아래 시트를 접는다
    setFocus({ dropId, from: pointOf(element ?? balloonArt(dropId)), leaving: false });
    if (!player.isOn(dropId)) play(dropId);
  };

  /** 열린 플레이어를 유지하면서 같은 공간의 이전·다음 곡으로 이동 */
  const navigateFocus = (direction: -1 | 1) => {
    if (!focus || newest.length < 2) return;
    const index = newest.findIndex((drop) => drop.id === focus.dropId);
    if (index < 0) return;
    const next = newest[(index + direction + newest.length) % newest.length];
    setFocus({ dropId: next.id, from: pointOf(balloonArt(next.id)), leaving: false });
    play(next.id);
  };

  /** 미리듣기를 멈추고 앨범을 제자리로 */
  const stopListening = () => {
    setQueue(null);
    if (!player.current) return;
    player.stop();
    // 지도를 움직였을 수 있어 지금의 풍선 위치로 돌아간다
    setFocus((f) => f && { ...f, from: pointOf(balloonArt(f.dropId)) ?? f.from, leaving: true });
    setTimeout(() => setFocus((f) => (f?.leaving ? null : f)), 320);
  };

  // 곡 목록: 듣는 곡을 다시 누르면 멈춤
  const toggleFromList = (dropId: string) => (player.isOn(dropId) ? stopListening() : listen(dropId));

  /** 이 공간의 곡을 목록 순서대로 30초씩 이어 듣기 */
  const playAll = () => {
    const ids = newest.filter((d) => songs.get(d.songId)?.preview).map((d) => d.id);
    if (!ids.length) return notify('미리들을 수 있는 곡이 없어요');
    player.stop();
    setQueue(ids);
    listen(ids[0]);
  };

  // 재생기가 곡의 끝을 알려줄 때 할 일 (항상 최신 상태를 보도록 매번 갱신)
  useEffect(() => {
    endedRef.current = () => {
      if (!queue) {
        // 끝난 곡의 재생 막대를 치워 아래 버튼이 다시 보이게 한다
        player.stop();
        return closeFocus();
      }
      const index = queue.indexOf(player.current ?? '');
      const next = index < 0 ? undefined : queue.slice(index + 1).find((id) => drops.some((d) => d.id === id));
      if (next) {
        listen(next);
        if (cardId === player.current) setCardId(next);
        return;
      }
      setQueue(null);
      player.stop();
      setFocus(null);
      if (index >= 0) notify(`${queue.length}곡을 모두 들었어요`);
    };
  });

  const openLibrary = (which: 'saved' | 'mine') => {
    setToast(null);
    setMineMood(null);
    setProfileOpen(true); // 목록을 닫으면 마이페이지로 돌아온다
    setLibrary(which);
  };

  /** 로그인한 뒤에 할 일을 실행한다. resumed: 로그인하고 돌아와서 이어 하는 경우 */
  const run = (intent: Intent, resumed = false) => {
    switch (intent.type) {
      case 'compose':
        setQueue(null);
        // 위치를 허용해야 노래를 남길 수 있다
        if (location.status !== 'on') return setLocationAsk('drop');
        return setComposing(true);
      case 'profile':
        return setProfileOpen(true);
      case 'library':
        return openLibrary(intent.which);
      case 'spotify':
        return setSpotifyOpen(true);
      case 'react':
        if (saves.setReaction(intent.dropId, intent.index, intent.on) && resumed) notify('반응을 반영했어요');
        return;
      case 'bookmark': {
        const drop = drops.find((d) => d.id === intent.dropId);
        if (!drop) return;
        const saved = saves.setBookmark(songs.get(drop.songId)!, placeOf(drop.songId, placeName(drop.spaceId)), intent.on);
        if (saved && resumed) notify('곡을 저장했어요');
      }
    }
  };

  /** 로그인한 사람은 바로 실행하고, 아니면 로그인 창을 띄운다 */
  const requireLogin = (intent: Intent) => {
    if (member) return run(intent);
    if (auth.status === 'error') return setProfileOpen(true); // 이유와 다시 시도를 보여준다
    if (auth.status === 'loading') return notify('계정을 확인하는 중이에요');
    setAsking(intent);
  };

  const openCompose = () => requireLogin({ type: 'compose' });

  // 가입(닉네임 설정)을 마친 사람에게 한 번 위치를 안내한다
  const [welcomed, setWelcomed] = useState(() => {
    try {
      return Boolean(localStorage.getItem(LOCATION_ASKED));
    } catch {
      return false;
    }
  });
  const locationSheet = locationAsk ?? (!welcomed && auth.status === 'ready' && location.checked && location.undecided ? 'welcome' : null);

  /** 위치 안내 창을 닫는다. 위치를 켰으면 하려던 일을 이어서 한다 */
  const closeLocationAsk = () => {
    setLocationAsk(null);
    if (auth.status === 'ready') {
      setWelcomed(true);
      try {
        localStorage.setItem(LOCATION_ASKED, '1');
      } catch {}
    }
    if (location.status !== 'on' || !location.position) return;
    if (locationAsk === 'drop') setComposing(true);
    else if (locationAsk === 'locate') showMe(location.position);
  };

  /** 지도를 내 위치로. 학교 안이면 그 학교의 앨범이 보이게 들어간다 */
  function showMe(position: [number, number]) {
    const school = SPACES.find((s) => pointInRing(position, s.boundary));
    const next: Level = school ? 'inside' : 'mood';
    if (school) setSpaceId(school.id);
    setLevel(next);
    setCamera((c) => ({ spaceId: school?.id ?? spaceId, level: next, nonce: c.nonce + 1, center: position }));
    setSnap('low');
    setFocus(null);
    setQueue(null);
  }

  // 로그인하고 돌아오면 누르려던 일을 한 번 이어서 한다 (처음 가입이면 닉네임을 정한 뒤)
  const pending = useRef(resume?.intent ?? null);
  useEffect(() => clearResume(), []);
  useEffect(() => {
    const intent = pending.current;
    if (!intent || auth.status === 'loading' || auth.status === 'setup') return;
    if (auth.status === 'ready' && !(saves.ready && feed.ready)) return;
    pending.current = null;
    // 로그인을 취소했거나 실패했으면 보던 화면만 되살린다
    if (auth.status === 'ready') run(intent, true);
  });

  const saveProfile = async (nickname: string, file: File | null) => {
    if (nickname !== auth.profile?.nickname) await auth.saveNickname(nickname);
    if (!file) return;
    try {
      await auth.uploadAvatar(file);
    } catch (error) {
      // 처음 설정 중에는 닉네임 저장과 함께 창이 닫히므로 알림으로 알려준다
      if (auth.status === 'setup') notify(authMessage(error));
      else throw error;
    }
  };

  /** 처음 닉네임을 정하면 창만 닫고 지도에 머문다 */
  const finishSetup = async (nickname: string, file: File | null) => {
    setProfileOpen(false);
    await saveProfile(nickname, file);
  };

  /** 닉네임을 정하지 않고 그만두기 */
  const cancelSetup = () => {
    void auth.signOut().catch((error) => notify(authMessage(error)));
  };

  const focused = focus && inside && (focus.leaving || player.current === focus.dropId) ? focus : null;
  const focusDrop = focused && drops.find((d) => d.id === focused.dropId);
  // 지도 영역의 가운데. 곡명과 닫기 버튼이 시트에 가리지 않게 올린다
  const sheetTop = height - sheetInset + 12;
  const focusCenter = Math.round(Math.min((TOP_INSET + sheetTop) / 2 - 12, sheetTop - (height < 700 ? 170 : 215)));

  const step = (direction: 1 | -1) => {
    const list = library === 'mine' ? mine : newest;
    if (!list.length) return;
    const index = list.findIndex((d) => d.id === cardId);
    const next = list[(index + direction + list.length) % list.length];
    rememberDrop(next.id);
    setCardId(next.id);
    if (player.playing) {
      setFocus((f) => f && { dropId: next.id, from: pointOf(balloonArt(next.id)), leaving: false });
      play(next.id);
    }
  };

  const deleteCardDrop = () => {
    if (!card?.mine) return;
    const title = songs.get(card.songId)!.title;
    if (!window.confirm(`이 장소에 남긴 ‘${title}’ 드랍을 삭제할까요? 한줄평과 반응도 함께 삭제됩니다.`)) return;
    setQueue(null);
    if (player.current === card.id) player.stop();
    if (focus?.dropId === card.id) setFocus(null);
    if (freshId === card.id) setFreshId(null);
    if (myReactions[card.id] !== undefined) saves.setReaction(card.id, null);
    if (isShared(card.id)) feed.remove(card.id);
    else removeDrop(card.id);
    setCardId(null);
    notify('내 드랍을 삭제했어요');
  };

  const submit = (song: Song, moods: MoodId[], memo: string) => {
    if (location.status !== 'on') return setLocationAsk('drop'); // 작성하는 동안 위치를 끈 경우
    player.stop();
    setQueue(null);
    // 로그인했으면 모두에게 보이게 올리고, 로그인 설정이나 표가 없는 환경에서는 브라우저에 저장한다
    const drop = auth.status === 'ready' && feed.shared
      ? feed.add(space.id, song, moods, memo, auth.profile!.nickname)
      : addDrop(space.id, song, moods, memo);
    const after = computeMood([...drops.filter((d) => d.spaceId === space.id), drop], drop.createdAt);
    setNow(drop.createdAt);
    setComposing(false);
    go(space.id, 'inside');
    // 이어서 핀 놓을 자리를 고른다. 내가 이 학교 안에 있으면 내 위치에서, 아니면 학교 가운데에서 시작한다
    const mine = location.position && pointInRing(location.position, space.boundary) ? location.position : clampToRing(space.middle, space.boundary).point;
    setCamera((c) => ({ spaceId: space.id, level: 'inside', nonce: c.nonce + 1, center: mine }));
    setToast(null);
    setPlacing({ dropId: drop.id, spaceId: space.id, pin: mine, blocked: 0, message: after.badge === mood.badge ? '드랍했어요' : `이 공간이 '${after.badge}' 무드가 됐어요` });
  };

  const movePin = useCallback((pin: [number, number], outside: boolean) =>
    // blocked는 밖으로 나간 동안 1. 나갈 때 한 번만 흔들린다
    setPlacing((p) => p && { ...p, pin, blocked: outside ? 1 : 0 }), []);

  const confirmPin = () => {
    if (!placing) return;
    const pin: [number, number] = [+placing.pin[0].toFixed(6), +placing.pin[1].toFixed(6)];
    if (isShared(placing.dropId)) feed.setPin(placing.dropId, pin);
    else setPin(placing.dropId, pin);
    setPlacing(null);
    setFreshId(placing.dropId); // 놓은 자리에서 앨범이 떠오른다
    notify(placing.message, placing.dropId);
  };
  // 올리기가 거절돼 드랍이 사라지면 고르기도 끝낸다
  const placingNow = placing && drops.some((d) => d.id === placing.dropId) ? placing : null;
  const placingSpace = placingNow && SPACES.find((s) => s.id === placingNow.spaceId)!;
  const myPin = location.position ? { position: location.position, photo: auth.photo } : null;

  return (
    <main className={`app ${focusDrop ? 'listening' : ''} ${placingNow ? 'placing' : ''}`} ref={appRef} style={{ '--mood': mood.color, '--mood2': mood.color2, '--sheet': `${sheetInset}px` } as CSSProperties}>
      <div className="map-layer">
        <MapView spaces={spaces} dongs={dongs} spaceId={spaceId} level={level} camera={camera} insets={insets} size={size} drops={here.drops} songs={songs}
          playingId={playingId} freshId={freshId} awayId={focusDrop ? focusDrop.id : null} me={myPin} placing={placingNow} onPlace={movePin} onTap={placingNow ? () => {} : listen} onBlank={stopListening} onGo={go} onLevel={changeLevel} onLook={look} />
      </div>
      <WeatherEffectsLayer />
      {/* 기본 확대에서는 화면 전체에 현재 공간의 무드 색을 입힌다 */}
      <div className={`wash ${level === 'mood' ? 'on' : ''}`} />
      <div className="tint" />
      <button type="button" className="map-button" style={{ bottom: sheetInset + 6 }} onClick={() => go(spaceId, level === 'mood' ? 'far' : 'mood')}>
        {level === 'far' ? <TargetIcon /> : <OverviewIcon />}
        {level === 'inside' ? '무드 보기' : level === 'mood' ? '전체 지도' : '이 공간'}
      </button>

      <button type="button" className="map-button locate-button" style={{ bottom: sheetInset + 48 }} aria-label="내 위치 보기"
        onClick={() => {
          if (location.status === 'on' && location.position) return showMe(location.position);
          if (location.status !== 'denied') location.start();
          setLocationAsk('locate');
        }}>
        <LocateIcon />
      </button>

      <header className="top">
        <div className="brand">
          <h1>Dropin<em>.</em></h1>
          <WeatherSwitch onChange={(mode) => notify(
            mode === 'off' ? '날씨 효과를 껐어요'
              : mode === 'auto' ? '실제 날씨에 맞춰 비·눈 효과를 표시해요'
                : '발표용 눈 효과를 60초 동안 재생해요',
          )} />
          <button type="button" className="profile-button" aria-label="마이페이지" onClick={() => { setToast(null); setProfileOpen(true); }}>
            <Avatar src={auth.photo} name={auth.profile?.nickname} />
          </button>
        </div>
        <nav className="spaces" aria-label="공간 선택" ref={chips} onWheel={(e) => { e.currentTarget.scrollLeft += e.deltaY; }}>
          {spaces.map(({ space: s, mood: m }) => (
            <button type="button" key={s.id} className={s.id === spaceId ? 'on' : ''} aria-current={s.id === spaceId} onClick={() => go(s.id, 'mood')}>
              <i style={{ background: dotColor(m) }} />{s.short}
            </button>
          ))}
        </nav>
        <div className="headline">
          <h2>
            <i />{level === 'far' ? '지금 서울은' : mood.badge}
            {level !== 'far' && mood.state === 'mood' && <small>· {mood.label}</small>}
          </h2>
          <p>{level === 'far' ? `공간 ${SPACES.length}곳의 무드 · 눌러서 들어가기` : [space.name, mood.state === 'mood' ? '' : mood.label, `${here.count}곡`, `${mood.users}명`].filter(Boolean).join(' · ')}</p>
        </div>
      </header>

      {focused && focusDrop && (
        <FocusPlayer
          key={focusDrop.id}
          song={songs.get(focusDrop.songId)!}
          color={MOODS[focusDrop.moods[0]]?.color ?? NEUTRAL_COLOR}
          player={player}
          center={focusCenter}
          from={{ dx: focused.from ? focused.from.x - width / 2 : 0, dy: focused.from ? focused.from.y - focusCenter : 0 }}
          leaving={focused.leaving}
          onExpand={(element) => openCard(focusDrop.id, element)}
          onStop={stopListening}
          onNavigate={navigateFocus}
          canNavigate={newest.length > 1}
        />
      )}

      <Sheet
        heights={heights}
        snap={shownSnap}
        onSnap={resizeSheet}
        header={
          <div className="summary">
            <b>공간 DJ</b>
            <p>{level === 'far'
              ? `지금 곡이 가장 많이 모인 곳은 ${busiest.space.name}. '${busiest.mood.badge}' 무드예요.`
              : djLine(space, here.drops.filter((drop) => now - drop.createdAt < WINDOW_MS), mood)}</p>
          </div>
        }
        footer={
          current && currentSong ? (
            <div className="dock">
              <div className="mini">
                <button type="button" className="mini-open" onClick={() => openCard(current.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={currentSong.artwork} alt="" />
                  <span><b>{currentSong.title}</b><small>{queue?.includes(current.id) ? `전체듣기 ${queue.indexOf(current.id) + 1}/${queue.length}` : currentSong.artist} · courtesy of iTunes</small></span>
                </button>
                <button type="button" className="icon-button" onClick={() => play(current.id)} aria-label={player.playing ? '멈추기' : '재생'}>
                  {player.playing ? <PauseIcon /> : <PlayIcon />}
                </button>
                <Progress player={player} active />
              </div>
              <button type="button" className="fab" onClick={openCompose} aria-label="이 공간에 드랍하기"><PlusIcon /></button>
            </div>
          ) : level === 'far' ? (
            <button type="button" className="primary" onClick={() => go(busiest.space.id, 'mood')}>{busiest.space.name} 보러 가기</button>
          ) : inside && here.count ? (
            <div className="actions">
              <button type="button" className="primary" onClick={openCompose}><PlusIcon />이 공간에 드랍하기</button>
              <button type="button" className="listen-all" onClick={playAll}><PlayIcon />전체듣기</button>
            </div>
          ) : inside || !here.count ? (
            <button type="button" className="primary" onClick={openCompose}><PlusIcon />이 공간에 드랍하기</button>
          ) : (
            <div className="dock">
              <button type="button" className="primary" onClick={() => go(spaceId, 'inside')}>{space.short} 들르기</button>
              <button type="button" className="fab secondary" onClick={openCompose} aria-label="이 공간에 드랍하기"><PlusIcon /></button>
            </div>
          )
        }
      >
        {inside && <SongList drops={newest} songs={songs} currentId={player.current} playing={player.playing} onPlay={toggleFromList} onOpen={(id) => openCard(id)} />}
      </Sheet>

      {profileOpen && (
        <ProfilePage
          auth={auth}
          savedCount={bookmarks.length}
          mineCount={drops.filter((d) => d.mine).length}
          onLogin={() => requireLogin({ type: 'profile' })}
          onOpenLibrary={(which) => requireLogin({ type: 'library', which })}
          onSave={saveProfile}
          onDeleted={() => {
            try { localStorage.removeItem('dropin:v1'); } catch {}
            window.location.reload();
          }}
          onNotice={notify}
          onClose={() => setProfileOpen(false)}
        />
      )}
      {library && !card && (
        <section className="screen library" role="dialog" aria-label={library === 'saved' ? '저장한 곡' : '내 드랍'}>
          <header className="page-head">
            <button type="button" className="icon-button press" aria-label="마이페이지로 돌아가기" onClick={() => { if (player.current?.startsWith('saved:')) player.stop(); setLibrary(null); }}><PrevIcon /></button>
            <h1>{library === 'saved' ? '저장한 곡' : '내 드랍'}</h1>
          </header>
          {library === 'mine' && <div className="library-filters" role="group" aria-label="무드 선택">
            <button className="library-chip" aria-pressed={!mineMood} onClick={() => setMineMood(null)}>전체</button>
            {MOOD_IDS.map(id => <button key={id} className="library-chip" aria-pressed={id === mineMood} onClick={() => setMineMood(id)}>{MOODS[id].name}</button>)}
          </div>}
          {library === 'saved' && <SpotifyExportPanel songs={bookmarks.map(({ song }) => song)} />}
          <ul className="songs results">
            {library === 'mine' ? mine.map(d => {
              const song = songs.get(d.songId)!;
              return <li key={d.id}><button className="song" onClick={() => openCard(d.id)}>
                <span className="song-text"><b>{song.title}</b><span>{song.artist} · {placeName(d.spaceId)}</span><span>{d.moods.map(m => MOODS[m].name).join(' · ')}</span></span>
              </button></li>;
            }) : bookmarks.map(({ song, place }) => {
              const id = 'saved:' + song.id;
              const playing = player.current === id && player.playing;
              return <li key={song.id} className={player.current === id ? 'active' : ''}>
                <button className="song" aria-label={song.title + (playing ? ' 멈추기' : ' 미리듣기')} onClick={() => player.toggle(id, song.preview)}>
                  <span className="song-art">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={song.artwork} alt="" loading="lazy" />
                    {playing && <span className="bars"><i /><i /><i /></span>}
                  </span>
                  <span className="song-text"><b>{song.title}</b><span>{song.artist} · {place}</span></span>
                </button>
                <button type="button" className="icon-button saved-remove press" onClick={() => { if (player.current === id) player.stop(); saves.setBookmark(song, place, false); }} aria-label={song.title + ' 저장 해제'} title="저장 해제"><BookmarkIcon filled /></button>
              </li>;
            })}
            {library === 'mine' && !mine.length && <li className="status">{mineMood ? '이 무드로 남긴 드랍이 없어요.' : '아직 남긴 드랍이 없어요.'}</li>}
            {library === 'saved' && !bookmarks.length && <li className="saved-empty"><BookmarkIcon /><b>아직 저장한 곡이 없어요</b><span>곡 화면의 스크랩 아이콘을 누르면 여기에 모여요.</span></li>}
          </ul>
        </section>
      )}
      {card && (
        <SongCard
          drop={member ? card : { ...card, mine: false }}
          myName={auth.profile?.nickname}
          onDelete={deleteCardDrop}
          bookmarked={member && bookmarks.some(b => b.song.id === card.songId)}
          onBookmark={() => requireLogin({ type: 'bookmark', dropId: card.id, on: !(member && bookmarks.some(b => b.song.id === card.songId)) })}
          onSpotify={() => requireLogin({ type: 'spotify' })}
          onRetry={() => (isShared(card.id) ? feed.retryReview(card.id) : retryReview(card.id))}
          song={songs.get(card.songId)!}
          place={`${placeName(card.spaceId)} · ${spaces.find(s => s.space.id === card.spaceId)!.mood.badge}`}
          now={now}
          myReaction={member ? myReactions[card.id] : undefined}
          player={player}
          onReact={(i) => requireLogin({ type: 'react', dropId: card.id, index: i, on: !(member && myReactions[card.id]?.includes(i)) })}
          onStep={step}
          onClose={() => setCardId(null)}
          origin={cardOrigin}
        />
      )}
      {composing && (
        <Compose
          place={space.name}
          songs={[...songs.values()]}
          myMemos={drops.filter((d) => d.mine).map((d) => ({ memo: d.memo || d.memoReview?.draft || '', createdAt: d.createdAt }))}
          player={player}
          onSubmit={submit}
          onClose={() => { if (player.current?.startsWith('preview:')) player.stop(); setComposing(false); }}
        />
      )}
      {auth.status === 'setup' && (
        // 바깥을 눌러도 닫히지 않는다 (닫으면 가입이 취소되므로 '그만두기'로만)
        <div className="modal" role="dialog" aria-modal="true" aria-label="프로필 설정">
          <div className="modal-box">
            <h2>반가워요!</h2>
            <p className="modal-text">곡 카드에 보일 닉네임을 정해주세요.</p>
            <ProfileForm nickname="" photo={auth.photo} email={auth.email} submitLabel="시작하기" cancelLabel="그만두기" onSubmit={finishSetup} onCancel={cancelSetup} />
          </div>
        </div>
      )}
      {spotifyOpen && <SpotifySheet songs={bookmarks.map(({ song }) => song)} onClose={() => setSpotifyOpen(false)} />}
      {asking && auth.status === 'out' && (
        <LoginSheet auth={auth} reason={LOGIN_REASON[asking.type]} onClose={() => setAsking(null)}
          onStart={() => saveResume({ spaceId, level, cardId, profileOpen, intent: asking })} />
      )}
      {placingNow && placingSpace && (
        <PlacementPanel place={placingSpace.name} blocked={placingNow.blocked} onConfirm={confirmPin}
          onUseMine={location.position && pointInRing(location.position, placingSpace.boundary) ? () => {
            const mine = location.position!;
            movePin(mine, false);
            setCamera((c) => ({ spaceId: placingSpace.id, level: 'inside', nonce: c.nonce + 1, center: mine }));
          } : undefined} />
      )}
      {locationSheet && <LocationSheet location={location} forDrop={locationSheet !== 'welcome'} onClose={closeLocationAsk} />}
      {toast && <div className="toast" role="status">{toast.message}
        {toast.dropId && <button className="toast-action" onClick={() => openCard(toast.dropId!)}>내 드랍 보기</button>}
      </div>}
    </main>
  );
}

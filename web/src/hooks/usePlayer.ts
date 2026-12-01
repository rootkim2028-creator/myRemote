'use client';

// 30초 미리듣기 재생기. <audio>로 바로 재생한다(Web Audio를 거치면 브라우저에 따라 소리가 안 날 수 있음).
import { useCallback, useEffect, useRef, useState } from 'react';

const AAC = 'audio/mp4; codecs="mp4a.40.2"';
const PREVIEW_SECONDS = 30;
const UNSUPPORTED = '이 브라우저는 미리듣기 음원(AAC)을 재생할 수 없어요. Chrome이나 Safari에서 열어주세요.';

export function usePlayer(onError: (message: string) => void, onEnded?: () => void) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef<string | null>(null);
  const errorRef = useRef(onError);
  const endedRef = useRef(onEnded);
  const [current, setCurrent] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    errorRef.current = onError;
    endedRef.current = onEnded;
  }, [onError, onEnded]);

  const fail = useCallback((reason?: string) => {
    const audio = audioRef.current;
    setPlaying(false);
    // 원인을 알 수 있게 안내 문구 뒤에 오류 이름을 붙인다
    const code = reason ?? (audio?.error ? `media ${audio.error.code}` : 'unknown');
    const retry = `미리듣기를 불러오지 못했어요. 다시 눌러주세요. (${code})`;

    if (reason === 'NotAllowedError') return errorRef.current('브라우저가 재생을 막았어요. ▶를 한 번 더 눌러주세요.');
    if (audio && !audio.canPlayType(AAC)) return errorRef.current(UNSUPPORTED);
    const unplayable = reason === 'NotSupportedError' || audio?.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED;
    if (!audio || !unplayable) return errorRef.current(retry);

    // 주소는 열리는데 재생만 안 되면 브라우저가 음원 형식을 못 푸는 것
    // (VS Code 내장 브라우저는 재생할 수 있다고 답하지만 실제로는 AAC를 틀지 못한다)
    const controller = new AbortController();
    fetch(audio.src, { signal: controller.signal })
      .then((res) => {
        errorRef.current(res.ok ? UNSUPPORTED : retry);
        controller.abort();
      })
      .catch(() => errorRef.current(retry));
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;
    const sync = () => setPlaying(!audio.paused && !audio.ended);
    const broken = () => audio.getAttribute('src') && fail();
    audio.addEventListener('playing', sync);
    audio.addEventListener('pause', sync);
    const ended = () => {
      sync();
      endedRef.current?.();
    };
    audio.addEventListener('ended', ended);
    audio.addEventListener('error', broken);
    return () => {
      audio.removeEventListener('error', broken);
      audio.pause();
      audio.removeAttribute('src');
    };
  }, [fail]);

  const toggle = useCallback((id: string, url: string | null) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!url) return errorRef.current('미리듣기가 없는 곡이에요.');
    if (currentRef.current === id && !audio.paused) return audio.pause();
    // 같은 곡이어도 재생기에 주소가 없거나(화면 갱신으로 새로 만들어진 경우) 직전에 실패했으면 다시 넣는다
    if (currentRef.current !== id || audio.getAttribute('src') !== url || audio.error) {
      currentRef.current = id;
      setCurrent(id);
      setPlaying(false);
      audio.src = url;
    }
    // 클릭 처리 안에서 바로 호출해야 모바일에서도 재생된다
    audio.play().catch((error: DOMException) => {
      if (error.name !== 'AbortError') fail(error.name);
    });
  }, [fail]);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    currentRef.current = null;
    setCurrent(null);
  }, []);

  const getTime = useCallback(() => {
    const audio = audioRef.current;
    const duration = audio?.duration;
    return {
      time: audio?.currentTime ?? 0,
      duration: duration && Number.isFinite(duration) ? duration : PREVIEW_SECONDS,
    };
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    const actualDuration = audio.duration;
    const duration = actualDuration && Number.isFinite(actualDuration) ? actualDuration : PREVIEW_SECONDS;
    try {
      audio.currentTime = Math.max(0, Math.min(seconds, duration));
    } catch {
      // 오디오 메타데이터가 준비되기 전에는 브라우저가 seek를 거부할 수 있다.
    }
  }, []);

  /** 이 곡이 지금 재생(또는 불러오는) 중인지. 상태 갱신을 기다리지 않고 바로 확인한다. */
  const isOn = useCallback((id: string) => currentRef.current === id && audioRef.current?.paused === false, []);

  return { current, playing, toggle, stop, getTime, seekTo, isOn };
}

export type Player = ReturnType<typeof usePlayer>;

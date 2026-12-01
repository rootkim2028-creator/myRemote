'use client';

// 내 현재 위치. 브라우저 안에서만 쓰고 서버에 보내지 않는다.
import { useCallback, useEffect, useRef, useState } from 'react';

/** idle 아직 묻지 않음 · asking 허용 창을 기다림 · on 위치를 받음 · denied 허용 안 함 · unavailable 찾지 못함 */
export type LocationStatus = 'idle' | 'asking' | 'on' | 'denied' | 'unavailable';

export function useLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [position, setPosition] = useState<[number, number] | null>(null);
  /** 이미 허용했는지 확인이 끝났는지 (끝나기 전에는 묻는 창을 띄우지 않는다) */
  const [checked, setChecked] = useState(false);
  /** 확인했을 때 허용 여부를 아직 정하지 않았는지 (처음 온 사람) */
  const [undecided, setUndecided] = useState(false);
  const watch = useRef<number | null>(null);

  const clear = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
  }, []);

  /** 위치를 요청하고 계속 따라간다. 아직 허용하지 않았으면 브라우저의 허용 창이 뜬다 */
  const start = useCallback(() => {
    if (!navigator.geolocation) return setStatus('unavailable');
    clear();
    setStatus((s) => (s === 'on' ? s : 'asking'));
    watch.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setPosition([coords.longitude, coords.latitude]);
        setStatus('on');
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          clear();
          setPosition(null);
          setStatus('denied');
        } else {
          setStatus((s) => (s === 'on' ? s : 'unavailable')); // 잠깐 놓친 것은 마지막 위치를 유지한다
        }
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
  }, [clear]);

  useEffect(() => {
    let permission: PermissionStatus | undefined;
    let alive = true;
    const apply = () => {
      if (!alive || !permission) return;
      if (permission.state === 'granted') start(); // 이미 허용한 사람은 바로 보여준다
      else if (permission.state === 'denied') {
        clear();
        setPosition(null);
        setStatus('denied');
      }
    };
    void (navigator.permissions?.query({ name: 'geolocation' }) ?? Promise.reject(new Error('unsupported')))
      .then((result) => {
        if (!alive) return;
        permission = result;
        permission.onchange = apply; // 설정에서 바꾸면 바로 반영
        setUndecided(permission.state === 'prompt');
        apply();
      })
      .catch(() => alive && setUndecided(true)) // 확인할 방법이 없는 브라우저는 처음으로 본다
      .finally(() => alive && setChecked(true));
    return () => {
      alive = false;
      if (permission) permission.onchange = null;
      clear();
    };
  }, [start, clear]);

  return { status, position, checked, undecided, start };
}

export type MyLocation = ReturnType<typeof useLocation>;

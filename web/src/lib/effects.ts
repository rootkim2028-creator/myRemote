'use client';

import { useSyncExternalStore } from 'react';

const KEY = 'dropin:effects';
export type WeatherMode = 'off' | 'auto' | 'demo';
export type WeatherEffectsState = { enabled: boolean; demoSnow: boolean; mode: WeatherMode };
const SERVER_STATE: WeatherEffectsState = { enabled: true, demoSnow: false, mode: 'auto' };
const listeners = new Set<() => void>();

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

const initialEnabled = typeof window === 'undefined' ? true : stored();
let current: WeatherEffectsState = { enabled: initialEnabled, demoSnow: false, mode: initialEnabled ? 'auto' : 'off' };
let demoTimer: ReturnType<typeof setTimeout> | undefined;

function publish(next: WeatherEffectsState) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function cycleWeatherMode(): WeatherMode {
  if (demoTimer) clearTimeout(demoTimer);
  demoTimer = undefined;
  const mode: WeatherMode = current.mode === 'off' ? 'auto' : current.mode === 'auto' ? 'demo' : 'off';
  try {
    // 시연 모드는 저장하지 않아 새로고침하면 실제 날씨 모드로 돌아간다.
    localStorage.setItem(KEY, mode === 'off' ? 'off' : 'on');
  } catch {
    // 저장할 수 없어도 이번 화면에는 적용한다.
  }
  if (mode === 'demo') {
    publish({ enabled: true, demoSnow: true, mode });
    demoTimer = setTimeout(() => {
      demoTimer = undefined;
      publish({ enabled: true, demoSnow: false, mode: 'auto' });
    }, 60_000);
  } else {
    publish({ enabled: mode === 'auto', demoSnow: false, mode });
  }
  return mode;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useWeatherEffects = () => useSyncExternalStore(subscribe, () => current.enabled, () => true);
export const useWeatherEffectsState = () => useSyncExternalStore(subscribe, () => current, () => SERVER_STATE);

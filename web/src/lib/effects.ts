'use client';

// 날씨 효과(비·눈) 켜기/끄기. 지금은 설정만 저장한다.
// 날씨를 연결할 때: useWeatherEffects()가 true이고 대한민국에 비·눈이 오면 화면에 효과를 그린다.
import { useSyncExternalStore } from 'react';

const KEY = 'dropin:effects';
const listeners = new Set<() => void>();

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

let current = typeof window === 'undefined' ? true : stored();

export function setWeatherEffects(on: boolean) {
  current = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // 저장할 수 없어도 이번 화면에는 적용한다
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useWeatherEffects = () => useSyncExternalStore(subscribe, () => current, () => true);

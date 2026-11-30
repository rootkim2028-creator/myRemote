'use client';

// 화면 모드(다크·화이트). 색은 globals.css의 변수와 지도 스타일이 함께 바뀐다.
import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

const KEY = 'dropin:theme';
const listeners = new Set<() => void>();

function stored(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

let current: Theme = typeof window === 'undefined' ? 'dark' : stored();

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f7f7f9' : '#0b0b0d');
}
if (typeof document !== 'undefined') apply(current);

export function setTheme(theme: Theme) {
  current = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // 저장할 수 없어도 이번 화면에는 적용한다
  }
  apply(theme);
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useTheme = () => useSyncExternalStore<Theme>(subscribe, () => current, () => 'dark');

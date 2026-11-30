// Google 로그인은 화면이 새로 열리므로, 보던 곳과 하려던 일을 잠깐 적어 두고 돌아와서 이어 한다.
import { SPACES } from '@/data/spaces';
import type { Level } from './zoom';

/** 로그인이 필요한 일 */
export type Intent =
  | { type: 'compose' }
  | { type: 'profile' }
  | { type: 'library'; which: 'saved' | 'mine' }
  | { type: 'react'; dropId: string; index: number; on: boolean }
  | { type: 'bookmark'; dropId: string; on: boolean }
  | { type: 'spotify' };

export interface Resume {
  at: number;
  spaceId: string;
  level: Level;
  cardId: string | null;
  profileOpen: boolean;
  intent: Intent;
}

const KEY = 'dropin:resume'; // sessionStorage: 같은 탭에서만, 탭을 닫으면 사라진다
const VALID_MS = 10 * 60_000;

export function saveResume(resume: Omit<Resume, 'at'>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...resume, at: Date.now() }));
  } catch {
    // 저장할 수 없으면 처음 화면에서 시작한다
  }
}

/** 읽기만 한다. 지우기는 clearResume */
export function readResume(): Resume | null {
  try {
    const resume = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Resume | null;
    return resume && Date.now() - resume.at < VALID_MS && SPACES.some((s) => s.id === resume.spaceId) ? resume : null;
  } catch {
    return null;
  }
}

export function clearResume() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

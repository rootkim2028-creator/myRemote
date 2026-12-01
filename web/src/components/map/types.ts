import type { SpaceMood } from '@/lib/mood';
import type { Pick } from '@/lib/picks';
import type { Drop, Song, Space } from '@/lib/types';
import type { Level } from '@/lib/zoom';

export interface Inset {
  top: number;
  bottom: number;
}

/** 지도를 옮기라는 요청. nonce가 바뀔 때마다 이동한다. */
export interface Camera {
  spaceId: string;
  level: Level;
  nonce: number;
  /** 이 지점을 가운데로 (없으면 공간의 중심) */
  center?: [number, number];
}

export interface MapViewProps {
  spaces: { space: Space; mood: SpaceMood; count: number; picks: Pick[] }[];
  /** 멀리서 보여줄 동 단위 색 */
  dongs: { name: string; ring: [number, number][]; mood: SpaceMood }[];
  spaceId: string;
  level: Level;
  camera: Camera;
  /** 단계별로 화면 위·아래를 가리는 UI 높이(px) */
  insets: Record<Level, Inset>;
  size: { width: number; height: number };
  /** 현재 공간의 드랍 (오래된 순) */
  drops: Drop[];
  songs: Map<string, Song>;
  playingId: string | null;
  freshId: string | null;
  /** 앨범이 화면 가운데로 나가 있는 드랍 */
  awayId: string | null;
  onTap: (dropId: string, element: HTMLElement) => void;
  /** 내 현재 위치 (허용한 경우) */
  me?: { position: [number, number]; photo: string | null } | null;
  /** 핀 놓을 자리를 고르는 중인 드랍 */
  placing?: { dropId: string; spaceId: string; pin: [number, number] } | null;
  /** 핀을 옮김. outside: 학교 밖이라 경계 안으로 되돌림 */
  onPlace: (pin: [number, number], outside: boolean) => void;
  /** 지도의 빈 곳을 누름 (끌기·확대는 해당 없음) */
  onBlank: () => void;
  onGo: (spaceId: string, level: Level) => void;
  /** 사용자가 지도를 직접 확대·축소해 단계가 바뀜 */
  onLevel: (level: Level) => void;
  /** 사용자가 지도를 옮겨 다른 공간을 보고 있음 */
  onLook: (spaceId: string) => void;
}

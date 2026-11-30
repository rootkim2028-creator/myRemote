// 지도 확대 단계. 기준은 "화면 가로에 실제로 몇 m가 보이는가"라서 화면 크기가 달라도 같다.
// 값을 바꾸려면 VIEW만 고친다.
import type { Space } from './types';

export type Level = 'far' | 'mood' | 'inside';

export const VIEW = {
  closest: 150, // 최대 확대
  mood: 1000, // 기본값: 공간의 무드 톤
  insideMax: 650, // 이 이하로 보이면 '공간 안' (앨범 풍선)
  farMin: 4000, // 이보다 넓게 보이면 '전체'
  farthest: 32000, // 최소 확대 (서울 전체)
};

const EARTH = 40_075_016.686;
const TILE = 512; // Mapbox 타일 크기
const cos = (lat: number) => Math.cos((lat * Math.PI) / 180);

export const metersPerPixel = (lat: number, zoom: number) => (EARTH * cos(lat)) / (TILE * 2 ** zoom);

export const zoomForWidth = (meters: number, lat: number, pixels: number) =>
  Math.log2((EARTH * cos(lat) * pixels) / (TILE * meters));

export const levelForWidth = (meters: number): Level =>
  meters <= VIEW.insideMax ? 'inside' : meters <= VIEW.farMin ? 'mood' : 'far';

/** 공간에 들어갔을 때 보여줄 가로 거리 */
export const insideWidth = (space: Space) => Math.min(620, Math.max(380, space.radius * 1.8));

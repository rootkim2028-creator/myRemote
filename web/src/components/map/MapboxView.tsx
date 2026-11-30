'use client';

import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, Marker, Source, type MapRef } from 'react-map-gl/mapbox';
import { BOUNDARY_ATTRIBUTION, SPACES } from '@/data/spaces';
import { offset, pointInRing, spotsInBoundary } from '@/lib/geo';
import { useTheme } from '@/lib/theme';
import { cardNearness, insideWidth, levelForWidth, metersPerPixel, VIEW, zoomForWidth } from '@/lib/zoom';
import Balloon from './Balloon';
import MoodSpot from './MoodSpot';
import { dropinLightStyle, dropinStyle } from './style';
import type { MapViewProps } from './types';

const CUSTOM_STYLE = process.env.NEXT_PUBLIC_MAPBOX_STYLE;
const LAT = 37.55; // 확대 단계 계산의 기준 위도 (서울)
const BALLOON_HEIGHT = 52;
const METERS_PER_DEGREE = 111_320;
const LNG_SCALE = Math.cos((LAT * Math.PI) / 180);
// 우리 스타일에서는 색칠을 지명 아래에 깐다 (Studio 스타일에는 이 층이 없을 수 있음)
const BELOW_LABELS = CUSTOM_STYLE ? undefined : 'road-label';

const shapes = <T,>(items: T[], ring: (item: T) => [number, number][], properties: (item: T) => Record<string, unknown>) => ({
  type: 'FeatureCollection' as const,
  features: items.map((item) => ({
    type: 'Feature' as const,
    properties: properties(item),
    geometry: { type: 'Polygon' as const, coordinates: [ring(item)] },
  })),
});

/** 전체 보기: 모든 공간이 들어오는 중심과 가로 거리 */
function overview() {
  const lngs = SPACES.map((s) => s.center[0]);
  const lats = SPACES.map((s) => s.center[1]);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);
  return {
    center: [(west + east) / 2, (Math.min(...lats) + Math.max(...lats)) / 2] as [number, number],
    width: (east - west) * METERS_PER_DEGREE * LNG_SCALE * 1.95, // 양끝 글자가 잘리지 않게 여유
  };
}

export default function MapboxView(props: MapViewProps & { token: string; onFail: () => void }) {
  const { spaces, dongs, spaceId, level, camera, insets, size, drops, songs, playingId, freshId, awayId, onTap, onBlank, onGo, onLevel, onLook, token, onFail } = props;
  const mapRef = useRef<MapRef>(null);
  const light = useTheme() === 'light';
  const [ready, setReady] = useState(false);
  // 지금 학교의 앨범 카드는 가까이 볼수록 커진다. 크기는 CSS 값(--near)으로 바로 넘겨 화면을 다시 그리지 않는다
  const [close, setClose] = useState(true); // 큰 카드의 글자를 보여줄 만큼 가까운지
  const { space } = spaces.find((s) => s.space.id === spaceId)!;
  // 지도 글자도 앱 글꼴로 그린다
  const [font] = useState(() => getComputedStyle(document.body).fontFamily);

  useEffect(() => {
    if (!ready) return;
    const target = SPACES.find((s) => s.id === camera.spaceId)!;
    const all = overview();
    const meters = camera.level === 'far' ? all.width : camera.level === 'mood' ? VIEW.mood : insideWidth(target);
    mapRef.current?.flyTo({
      center: camera.level === 'far' ? all.center : camera.level === 'mood' ? target.middle : target.center,
      zoom: zoomForWidth(meters, LAT, size.width),
      padding: { ...insets[camera.level], left: 0, right: 0 },
      duration: 1100,
    });
  }, [ready, camera, insets, size.width]);

  // 가까이에서는 장소 모양대로, 멀리서는 동 단위로 무드 색을 칠한다
  const placeShapes = useMemo(() => shapes(spaces, (s) => s.space.boundary, ({ space: s, mood }) => ({ id: s.id, color: mood.color, edge: mood.color2 })), [spaces]);
  const dongShapes = useMemo(() => shapes(dongs, (d) => d.ring, (d) => ({ name: d.name, color: d.mood.color, edge: d.mood.color2 })), [dongs]);
  const pins = useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: spaces.map(({ space: s, mood, count }) => ({
      type: 'Feature' as const,
      properties: { id: s.id, color: mood.color, ring: mood.color2 === mood.color ? '#ffffff' : mood.color2, label: `${s.short}\n${mood.badge} · ${count}곡`, order: -count },
      geometry: { type: 'Point' as const, coordinates: s.center },
    })),
  }), [spaces]);

  const color = ['get', 'color'] as unknown as string;
  const edge = ['get', 'edge'] as unknown as string;
  const near = level !== 'far';
  const strong = level === 'mood';

  // 풍선 배치: 화면에 보이는 영역과 장소 경계 안에 퍼뜨린다 (표시용 위치)
  const mpp = insideWidth(space) / size.width;
  const spreadX = insideWidth(space) * 0.39;
  const visible = size.height - insets.inside.top - insets.inside.bottom - BALLOON_HEIGHT;
  const spreadY = Math.min(spreadX, Math.max(60, visible / 2) * mpp);
  const spots = useMemo(
    () => spotsInBoundary(space.center, space.boundary, spreadX, spreadY, drops.length),
    [space, spreadX, spreadY, drops.length],
  );

  return (
    <Map
      ref={mapRef}
      mapboxAccessToken={token}
      mapStyle={CUSTOM_STYLE || (light ? dropinLightStyle : dropinStyle)}
      localFontFamily={font}
      initialViewState={{
        longitude: space.middle[0],
        latitude: space.middle[1],
        zoom: zoomForWidth(VIEW.mood, LAT, size.width),
        padding: { ...insets.mood, left: 0, right: 0 },
      }}
      minZoom={zoomForWidth(VIEW.farthest, LAT, size.width)}
      maxZoom={zoomForWidth(VIEW.closest, LAT, size.width)}
      // 평면 지도: 기울이기와 회전을 끈다
      maxPitch={0}
      dragRotate={false}
      pitchWithRotate={false}
      touchPitch={false}
      projection="mercator"
      interactiveLayerIds={level === 'mood' ? ['place-fill'] : level === 'far' ? ['pin-dot', 'pin-label'] : []}
      onClick={(event) => {
        // 풍선 같은 표시를 누른 것은 지도 누르기로 치지 않는다
        if ((event.originalEvent.target as Element).closest('.mapboxgl-marker')) return;
        const feature = event.features?.[0] as { properties?: { id?: string } } | undefined;
        const id = feature?.properties?.id;
        if (id) onGo(id, level === 'far' ? 'mood' : 'inside');
        else onBlank();
      }}
      onLoad={(event) => {
        event.target.touchZoomRotate.disableRotation();
        setReady(true);
      }}
      // originalEvent가 있으면 사용자가 직접 움직인 것
      onZoom={(event) => {
        const width = metersPerPixel(LAT, event.viewState.zoom) * size.width;
        const near = cardNearness(width);
        event.target.getContainer().style.setProperty('--near', near.toFixed(3));
        setClose(near > 0);
        if (event.originalEvent) onLevel(levelForWidth(width));
      }}
      onMoveEnd={(event) => {
        if (!event.originalEvent) return;
        const { longitude, latitude, zoom } = event.viewState;
        const width = metersPerPixel(LAT, zoom) * size.width;
        if (levelForWidth(width) === 'far') return;
        // 화면 가운데가 어느 장소 안이면 그곳, 아니면 가장 가까운 곳
        const nearest = SPACES.map((s) => ({
          id: s.id,
          meters: pointInRing([longitude, latitude], s.boundary)
            ? 0
            : Math.hypot((s.center[0] - longitude) * METERS_PER_DEGREE * LNG_SCALE, (s.center[1] - latitude) * METERS_PER_DEGREE),
        })).sort((a, b) => a.meters - b.meters)[0];
        if (nearest.id !== spaceId && nearest.meters < Math.max(width, 700)) onLook(nearest.id);
      }}
      // 타일 하나의 실패는 무시하고, 토큰 오류처럼 지도를 못 여는 경우만 대체 화면으로
      onError={(event) => {
        const status = (event.error as { status?: number }).status;
        if (status === 401 || status === 403) onFail();
      }}
    >
      <Source id="dongs" type="geojson" data={dongShapes}>
        <Layer id="dong-fill" type="fill" beforeId={BELOW_LABELS} paint={{ 'fill-color': color, 'fill-opacity': near ? 0 : 0.32, 'fill-emissive-strength': 1 }} />
        <Layer id="dong-line" type="line" beforeId={BELOW_LABELS} paint={{ 'line-color': edge, 'line-opacity': near ? 0 : 0.8, 'line-width': 1, 'line-emissive-strength': 1 }} />
      </Source>

      <Source id="places" type="geojson" data={placeShapes} attribution={BOUNDARY_ATTRIBUTION}>
        <Layer id="place-fill" type="fill" beforeId={BELOW_LABELS} paint={{ 'fill-color': color, 'fill-opacity': !near ? 0 : strong ? 0.36 : 0.13, 'fill-emissive-strength': 1 }} />
        <Layer id="place-glow" type="line" beforeId={BELOW_LABELS} layout={{ 'line-join': 'round' }} paint={{ 'line-color': color, 'line-opacity': !near ? 0 : strong ? 0.7 : 0.3, 'line-width': 18, 'line-blur': 16, 'line-emissive-strength': 1 }} />
        <Layer id="place-line" type="line" beforeId={BELOW_LABELS} layout={{ 'line-join': 'round' }} paint={{ 'line-color': edge, 'line-opacity': !near ? 0 : strong ? 0.95 : 0.6, 'line-width': 1.6, 'line-emissive-strength': 1 }} />
      </Source>

      {/* 전체 보기: 점은 모두, 글자는 겹치지 않는 것만 (지도 글자 충돌 처리) */}
      <Source id="pins" type="geojson" data={pins}>
        <Layer id="pin-dot" type="circle" layout={{ visibility: near ? 'none' : 'visible' }} paint={{ 'circle-color': color, 'circle-radius': 7, 'circle-stroke-width': ['case', ['==', ['get', 'ring'], '#ffffff'], 2, 4], 'circle-stroke-color': ['get', 'ring'], 'circle-emissive-strength': 1 }} />
        <Layer id="pin-label" type="symbol" layout={{ visibility: near ? 'none' : 'visible', 'text-field': ['get', 'label'], 'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'], 'text-size': 12, 'text-line-height': 1.25, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1, 'text-justify': 'auto', 'text-padding': 4, 'symbol-sort-key': ['get', 'order'] }} paint={{ 'text-color': light ? '#17181d' : '#ffffff', 'text-halo-color': light ? '#ffffff' : '#0e0f13', 'text-halo-width': 2, 'text-emissive-strength': 1 }} />
      </Source>

      {level === 'mood' && spaces.map(({ space: s, mood, count, picks }) => (
        // 지금 보는 공간의 카드가 이웃 공간의 작은 카드 위에 놓인다
        <Marker key={s.id} longitude={s.middle[0]} latitude={s.middle[1]} style={{ zIndex: s.id === spaceId ? 2 : 1 }}>
          <MoodSpot space={s} mood={mood} count={count} picks={picks} focused={close && s.id === spaceId} onEnter={() => onGo(s.id, 'inside')} />
        </Marker>
      ))}

      {level === 'inside' && drops.map((drop, index) => {
        const { x, y } = spots[index];
        const [longitude, latitude] = offset(space.center, x, y - (BALLOON_HEIGHT / 2) * mpp);
        return (
          <Marker key={drop.id} longitude={longitude} latitude={latitude} anchor="bottom" style={{ zIndex: playingId === drop.id ? 500 : Math.round(200 - (y / spreadY) * 100) }}>
            <Balloon drop={drop} song={songs.get(drop.songId)!} index={index} playing={playingId === drop.id} fresh={freshId === drop.id} away={awayId === drop.id} onTap={onTap} />
          </Marker>
        );
      })}
    </Map>
  );
}

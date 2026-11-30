'use client';

// 네이버 지도 화면. MapboxView와 같은 입력(MapViewProps)을 받아 같은 일을 한다. (비교 실험)
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SPACES } from '@/data/spaces';
import { offset, pointInRing, spotsInBoundary } from '@/lib/geo';
import { dotColor } from '@/lib/moods';
import { insideWidth, levelForWidth, VIEW } from '@/lib/zoom';
import Balloon from './Balloon';
import MoodSpot from './MoodSpot';
import { loadNaver, lngScale, METERS_PER_DEGREE, STYLE_ID, viewWidth, zoomFor } from './naver';
import type { MapViewProps } from './types';

const BALLOON_HEIGHT = 52;
const LOGO_GAP = 12; // 지도 로고가 하단 시트 위에 보이도록 지도를 시트 위까지만 그린다

const path = (ring: [number, number][]) => ring.map(([lng, lat]) => new naver.maps.LatLng(lat, lng));

/** 지도 위 한 지점에 React 화면 조각을 올린다 */
function Pin({ map, position, anchor = 'center', zIndex = 1, onPress, children }: {
  map: naver.maps.Map;
  position: [number, number];
  anchor?: 'center' | 'bottom';
  zIndex?: number;
  onPress: () => void;
  children: ReactNode;
}) {
  const [element] = useState(() => {
    const div = document.createElement('div');
    div.className = `naver-pin ${anchor}`;
    return div;
  });
  const marker = useRef<naver.maps.Marker | null>(null);
  const press = useRef(onPress);
  const [lng, lat] = position;

  useEffect(() => {
    press.current = onPress;
  }, [onPress]);

  useEffect(() => {
    // 표시를 누른 것은 지도의 빈 곳 누르기로 치지 않는다
    const down = () => press.current();
    element.addEventListener('pointerdown', down, true);
    element.addEventListener('click', down, true);
    marker.current = new naver.maps.Marker({
      map,
      position: new naver.maps.LatLng(lat, lng),
      icon: { content: element, anchor: new naver.maps.Point(0, 0) },
    });
    return () => {
      element.removeEventListener('pointerdown', down, true);
      element.removeEventListener('click', down, true);
      marker.current?.setMap(null);
      marker.current = null;
    };
    // 위치와 순서는 아래에서 따로 갱신한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, element]);

  useEffect(() => {
    marker.current?.setPosition(new naver.maps.LatLng(lat, lng));
    marker.current?.setZIndex(zIndex);
  }, [lng, lat, zIndex]);

  return createPortal(children, element);
}

export default function NaverView(props: MapViewProps & { clientId: string; onFail: () => void }) {
  const { spaces, dongs, spaceId, level, camera, insets, size, drops, songs, playingId, freshId, awayId, onTap, onGo, clientId } = props;
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<naver.maps.Map | null>(null);
  // 공간 안으로 들어갔을 때 실제로 보이는 가로 거리 (확대 단계가 정수라 목표와 다를 수 있음)
  const [shown, setShown] = useState<{ spaceId: string; meters: number } | null>(null);
  const latest = useRef(props);
  const byUser = useRef(false);
  const pressedAt = useRef(0);
  const markPressed = () => { pressedAt.current = Date.now(); };
  const { space } = spaces.find((s) => s.space.id === spaceId)!;

  useEffect(() => {
    latest.current = props;
  });

  // 지도 만들기
  useEffect(() => {
    let alive = true;
    let created: naver.maps.Map | null = null;
    const target = container.current!;
    const userMoves = () => { byUser.current = true; };
    (window as unknown as { navermap_authFailure?: () => void }).navermap_authFailure = () => latest.current.onFail();

    loadNaver(clientId).then(() => {
      if (!alive) return;
      const first = SPACES.find((s) => s.id === latest.current.spaceId)!;
      created = new naver.maps.Map(target, {
        center: new naver.maps.LatLng(first.center[1], first.center[0]),
        zoom: 15,
        scaleControl: false,
        mapDataControl: false,
        logoControlOptions: { position: naver.maps.Position.BOTTOM_LEFT },
        ...(STYLE_ID ? { gl: true, customStyleId: STYLE_ID } : {}),
      });
      const instance = created;

      naver.maps.Event.addListener(instance, 'dragstart', userMoves);
      naver.maps.Event.addListener(instance, 'pinchstart', userMoves);
      naver.maps.Event.addListener(instance, 'click', () => {
        if (Date.now() - pressedAt.current > 500) latest.current.onBlank();
      });
      naver.maps.Event.addListener(instance, 'idle', () => {
        const now = latest.current;
        const width = viewWidth(instance);
        if (!byUser.current) {
          if (now.level === 'inside') setShown({ spaceId: now.spaceId, meters: width });
          return;
        }
        byUser.current = false;
        const next = levelForWidth(width);
        now.onLevel(next);
        if (next === 'far') return;
        // 화면 가운데가 어느 장소 안이면 그곳, 아니면 가장 가까운 곳
        const center = instance.getCenter();
        const point: [number, number] = [center.x, center.y];
        const nearest = SPACES.map((s) => ({
          id: s.id,
          meters: pointInRing(point, s.boundary) ? 0 : Math.hypot((s.center[0] - point[0]) * lngScale(point[1]), (s.center[1] - point[1]) * METERS_PER_DEGREE),
        })).sort((a, b) => a.meters - b.meters)[0];
        if (nearest.id !== now.spaceId && nearest.meters < Math.max(width, 700)) now.onLook(nearest.id);
      });
      target.addEventListener('wheel', userMoves, { passive: true });
      target.addEventListener('dblclick', userMoves);
      setMap(instance);
    }).catch(() => alive && latest.current.onFail());

    return () => {
      alive = false;
      target.removeEventListener('wheel', userMoves);
      target.removeEventListener('dblclick', userMoves);
      created?.destroy();
    };
  }, [clientId]);

  // 화면에서 요청한 곳으로 이동
  useEffect(() => {
    if (!map) return;
    const height = size.height - (insets[camera.level].bottom - LOGO_GAP);
    map.setSize(new naver.maps.Size(size.width, height));
    const place = SPACES.find((s) => s.id === camera.spaceId)!;
    let center = place.center;
    let meters = camera.level === 'mood' ? VIEW.mood : insideWidth(place);
    if (camera.level === 'far') {
      const lngs = SPACES.map((s) => s.center[0]);
      const lats = SPACES.map((s) => s.center[1]);
      center = [(Math.min(...lngs) + Math.max(...lngs)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2];
      meters = (Math.max(...lngs) - Math.min(...lngs)) * lngScale(center[1]) * 1.95;
    }
    const zoom = zoomFor(map, meters);
    const metersPerPixel = (viewWidth(map) * 2 ** (map.getZoom() - zoom)) / size.width;
    // 위쪽 글자에 가려지는 만큼 장소를 아래로 내려 보여준다
    const lat = center[1] + ((insets[camera.level].top / 2) * metersPerPixel) / METERS_PER_DEGREE;
    byUser.current = false;
    map.morph(new naver.maps.LatLng(lat, center[0]), zoom);
  }, [map, camera, insets, size.width, size.height]);

  // 시트 높이에 따라 지도 크기 갱신
  useEffect(() => {
    if (!map || !container.current) return;
    const observer = new ResizeObserver(([entry]) => {
      map.setSize(new naver.maps.Size(entry.contentRect.width, entry.contentRect.height));
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [map]);

  // 장소·동 색칠
  useEffect(() => {
    if (!map) return;
    const near = level !== 'far';
    const shapes: naver.maps.Polygon[] = [];
    const draw = (ring: [number, number][], options: Omit<naver.maps.PolygonOptions, 'paths'>) => {
      const polygon = new naver.maps.Polygon({ map, paths: [path(ring)], strokeLineJoin: 'round', ...options });
      shapes.push(polygon);
      return polygon;
    };
    if (near) {
      for (const { space: s, mood } of spaces) {
        // 번짐 옵션이 없어 굵고 옅은 선을 한 겹 더 깐다
        draw(s.boundary, { fillOpacity: 0, strokeColor: mood.color, strokeOpacity: level === 'mood' ? 0.25 : 0.12, strokeWeight: 14 });
        const area = draw(s.boundary, {
          fillColor: mood.color, fillOpacity: level === 'mood' ? 0.34 : 0.14,
          strokeColor: mood.color2, strokeOpacity: level === 'mood' ? 0.95 : 0.65, strokeWeight: 2,
          clickable: level === 'mood',
        });
        naver.maps.Event.addListener(area, 'click', () => {
          markPressed();
          latest.current.onGo(s.id, 'inside');
        });
      }
    } else {
      for (const dong of dongs) {
        draw(dong.ring, { fillColor: dong.mood.color, fillOpacity: 0.3, strokeColor: dong.mood.color2, strokeOpacity: 0.8, strokeWeight: 1 });
      }
    }
    return () => shapes.forEach((shape) => shape.setMap(null));
  }, [map, spaces, dongs, level]);

  const targetWidth = shown?.spaceId === space.id ? shown.meters : insideWidth(space);
  const mpp = targetWidth / size.width;
  const spreadX = targetWidth * 0.39;
  const visible = size.height - insets.inside.top - insets.inside.bottom - BALLOON_HEIGHT;
  const spreadY = Math.min(spreadX, Math.max(60, visible / 2) * mpp);
  const spots = level === 'inside' ? spotsInBoundary(space.center, space.boundary, spreadX, spreadY, drops.length) : [];

  return (
    <>
      <div ref={container} className="naver-map" />
      {map && level === 'far' && spaces.map(({ space: s, mood, count }) => (
        <Pin key={`far-${s.id}`} map={map} position={s.center} onPress={markPressed}>
          <button type="button" className="space-pin" onClick={() => onGo(s.id, 'mood')}>
            <i style={{ background: dotColor(mood) }} />
            <b>{s.short}</b>
            <span>{mood.badge} · {count}곡</span>
          </button>
        </Pin>
      ))}
      {map && level === 'mood' && spaces.map(({ space: s, mood, count, representativeArtwork }) => (
        <Pin key={`mood-${s.id}`} map={map} position={s.center} onPress={markPressed}>
          <MoodSpot space={s} mood={mood} count={count} representativeArtwork={representativeArtwork} onEnter={() => onGo(s.id, 'inside')} />
        </Pin>
      ))}
      {map && level === 'inside' && drops.map((drop, index) => {
        const { x, y } = spots[index];
        return (
          <Pin key={drop.id} map={map} anchor="bottom" onPress={markPressed}
            position={offset(space.center, x, y - (BALLOON_HEIGHT / 2) * mpp)}
            zIndex={playingId === drop.id ? 500 : Math.round(200 - (y / spreadY) * 100)}>
            <Balloon drop={drop} song={songs.get(drop.songId)!} index={index} playing={playingId === drop.id} fresh={freshId === drop.id} away={awayId === drop.id} onTap={onTap} />
          </Pin>
        );
      })}
    </>
  );
}

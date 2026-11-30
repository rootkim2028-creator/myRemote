// Dropin 전용 지도 스타일 (다크·화이트). Mapbox Streets v8 데이터를 필요한 것만 그린다.
// 색을 바꾸려면 DARK, LIGHT만 고치면 된다. Studio에서 만든 스타일을 쓰려면 NEXT_PUBLIC_MAPBOX_STYLE 사용.
import type { StyleSpecification } from 'mapbox-gl';

const DARK = {
  land: '#111217',
  park: '#14261f',
  campus: '#1c1c2d',
  water: '#0f2740',
  path: '#363a48',
  street: '#2d313e',
  main: '#3f4557',
  highway: '#575663',
  building: '#1f222d',
  buildingEdge: '#2f3444',
  label: '#9196a6',
  labelStrong: '#bcc0cd',
  station: '#d9b16f',
};

const LIGHT: typeof DARK = {
  land: '#eeeff3',
  park: '#d9e9dc',
  campus: '#e2e0f2',
  water: '#bfd9f2',
  path: '#c6c8d1',
  street: '#ffffff',
  main: '#ffffff',
  highway: '#f3dfb6',
  building: '#e2e3e9',
  buildingEdge: '#d2d4dd',
  label: '#656a7a',
  labelStrong: '#3b4050',
  station: '#8f5f0a',
};

const NAME = ['coalesce', ['get', 'name_ko'], ['get', 'name']];
const FONT = ['DIN Pro Regular', 'Arial Unicode MS Regular'];

const roadWidth = (at12: number, at16: number, at19: number) =>
  ['interpolate', ['exponential', 1.5], ['zoom'], 12, at12, 16, at16, 19, at19];

const road = (id: string, classes: string[], color: string, width: unknown, minzoom = 0) => ({
  id,
  type: 'line',
  source: 'streets',
  'source-layer': 'road',
  minzoom,
  filter: ['all', ['match', ['get', 'class'], classes, true, false], ['==', ['geometry-type'], 'LineString']],
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': color, 'line-width': width },
});

function makeStyle(COLORS: typeof DARK) {
  const HALO = { 'text-halo-color': COLORS.land, 'text-halo-width': 1.4 };
  return {
  version: 8,
  sources: { streets: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' } },
  glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': COLORS.land } },
    {
      id: 'landuse', type: 'fill', source: 'streets', 'source-layer': 'landuse',
      filter: ['match', ['get', 'class'], ['park', 'grass', 'wood', 'scrub', 'pitch', 'cemetery', 'school'], true, false],
      paint: { 'fill-color': ['match', ['get', 'class'], 'school', COLORS.campus, COLORS.park] },
    },
    { id: 'water', type: 'fill', source: 'streets', 'source-layer': 'water', paint: { 'fill-color': COLORS.water } },
    { id: 'waterway', type: 'line', source: 'streets', 'source-layer': 'waterway', paint: { 'line-color': COLORS.water, 'line-width': roadWidth(1, 4, 10) } },
    { ...road('road-path', ['path', 'pedestrian'], COLORS.path, roadWidth(0.3, 1, 3), 15), paint: { 'line-color': COLORS.path, 'line-width': roadWidth(0.3, 1, 3), 'line-dasharray': [1, 2] } },
    road('road-street', ['street', 'street_limited', 'service', 'track'], COLORS.street, roadWidth(0.4, 5, 18), 13),
    road('road-main', ['primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link'], COLORS.main, roadWidth(1.4, 9, 28)),
    road('road-highway', ['motorway', 'trunk', 'motorway_link', 'trunk_link'], COLORS.highway, roadWidth(1.8, 10, 30)),
    {
      id: 'buildings', type: 'fill', source: 'streets', 'source-layer': 'building', minzoom: 15,
      paint: { 'fill-color': COLORS.building, 'fill-outline-color': COLORS.buildingEdge },
    },
    {
      id: 'road-label', type: 'symbol', source: 'streets', 'source-layer': 'road', minzoom: 15,
      filter: ['match', ['get', 'class'], ['primary', 'secondary', 'tertiary', 'trunk'], true, false],
      layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT, 'text-size': 10.5, 'symbol-spacing': 350 },
      paint: { 'text-color': COLORS.label, ...HALO },
    },
    {
      id: 'poi-label', type: 'symbol', source: 'streets', 'source-layer': 'poi_label', minzoom: 14,
      filter: ['all', ['<=', ['get', 'filterrank'], 2], ['match', ['get', 'class'], ['education', 'park_like', 'landmark', 'sport_and_leisure', 'arts_and_entertainment', 'visitor_amenities'], true, false]],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 11, 'text-max-width': 8, 'text-padding': 8 },
      paint: { 'text-color': COLORS.label, ...HALO },
    },
    {
      id: 'station-label', type: 'symbol', source: 'streets', 'source-layer': 'transit_stop_label', minzoom: 13.5,
      filter: ['all', ['==', ['get', 'stop_type'], 'station'], ['match', ['get', 'mode'], ['metro_rail', 'rail', 'light_rail'], true, false]],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 11, 'text-padding': 12 },
      paint: { 'text-color': COLORS.station, ...HALO },
    },
    // 멀리서는 구 이름만, 가까이에서는 동 이름까지
    {
      id: 'place-label', type: 'symbol', source: 'streets', 'source-layer': 'place_label', maxzoom: 16,
      filter: ['match', ['get', 'class'], ['settlement'], true, false],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 13, 'text-padding': 16 },
      paint: { 'text-color': COLORS.labelStrong, ...HALO },
    },
    {
      id: 'district-label', type: 'symbol', source: 'streets', 'source-layer': 'place_label', minzoom: 13.6, maxzoom: 16,
      filter: ['match', ['get', 'class'], ['settlement_subdivision'], true, false],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 12, 'text-padding': 12 },
      paint: { 'text-color': COLORS.label, ...HALO },
    },
  ],
} as unknown as StyleSpecification;
}

export const dropinStyle = makeStyle(DARK);
export const dropinLightStyle = makeStyle(LIGHT);

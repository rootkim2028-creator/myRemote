// 공간(장소)과 동의 경계를 OpenStreetMap에서 받아 src/data/boundaries.json에 저장한다.
// 실행: npm run boundaries     데이터: © OpenStreetMap contributors (ODbL) — 화면과 문서에 출처를 남긴다.
import { writeFile } from 'node:fs/promises';

// osm: OSM에 있는 경계를 그대로 사용 / street: 경계가 없어 도로 좌우로 폭(m)을 줘서 그림 / box: 임시 사각형
const PLACES = {
  dgu: { osm: 'W268230784' },
  camp: { box: [127.0365, 37.5006], half: 90 }, // 실제 위치를 몰라 임시
  seongsu: { street: ['W235572756', 'W1038157019'], sortBy: 0, half: 110 }, // 연무장길 주변
  hangang: { osm: 'W418249072' },
  hongdae: { street: ['W404546448', 'W502270896'], sortBy: 1, half: 70 }, // 어울마당로 주변
  yeonnam: { osm: 'R8616724' }, // 경의선숲길 중 연남동 구간(가장 큰 조각)
  seoulforest: { osm: 'R17338887' },
  ikseon: { osm: 'R8063748' },
  gwanghwamun: { osm: 'R5672803' },
  ddp: { osm: 'R10647068' },
  seokchon: { osm: 'R9856886' },
};

// 행정동 후보. 위 장소의 중심이 들어 있는 동만 저장한다.
const DONGS = ['R3884099', 'R3880743', 'R3882079', 'R3882078', 'R3880664', 'R3884279', 'R3884283', 'R3882077',
  'R3883995', 'R3883985', 'R3884088', 'R3880796', 'R3880798', 'R3880795', 'R3884101', 'R3884096'];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function lookup(ids) {
  const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=${ids.join(',')}&format=json&polygon_geojson=1&accept-language=ko`;
  const res = await fetch(url, { headers: { 'User-Agent': 'boundary-fetch/1.0' } });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  await wait(1500); // 사용 정책: 초당 1회 이하
  return new Map((await res.json()).map((r) => [r.osm_type[0].toUpperCase() + r.osm_id, r]));
}

const M = 111_320;
const lngScale = (lat) => M * Math.cos((lat * Math.PI) / 180);
const round = (ring) => ring.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)]);

/** 여러 조각이면 점이 가장 많은 조각의 바깥 테두리 */
const outerRing = (g) => (g.type === 'Polygon' ? g.coordinates[0] : g.coordinates.map((p) => p[0]).sort((a, b) => b.length - a.length)[0]);

function buffer(line, half) {
  const side = (sign) => line.map(([x, y], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)];
    const [bx, by] = line[Math.min(line.length - 1, i + 1)];
    const dx = (bx - ax) * lngScale(y);
    const dy = (by - ay) * M;
    const len = Math.hypot(dx, dy) || 1;
    return [x + (sign * (-dy / len) * half) / lngScale(y), y + (sign * (dx / len) * half) / M];
  });
  const ring = [...side(1), ...side(-1).reverse()];
  return [...ring, ring[0]];
}

function inside([x, y], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** 경계에서 가장 먼 안쪽 점 (긴 모양에서도 중심 표시가 구역 안에 오도록) */
function center(ring) {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let best = { score: -1, point: ring[0] };
  for (let i = 1; i < 60; i++) {
    for (let j = 1; j < 60; j++) {
      const p = [w + ((e - w) * i) / 60, s + ((n - s) * j) / 60];
      if (!inside(p, ring)) continue;
      const edge = Math.min(...ring.slice(1).map((b, k) => {
        const a = ring[k];
        const k1 = lngScale(p[1]);
        const [ax, ay, bx, by] = [(a[0] - p[0]) * k1, (a[1] - p[1]) * M, (b[0] - p[0]) * k1, (b[1] - p[1]) * M];
        const t = Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
        return Math.hypot(ax + t * (bx - ax), ay + t * (by - ay));
      }));
      // 가장자리에서 먼 점을 고르되, 비슷하면 전체의 가운데에 가까운 점
      const off = Math.hypot((p[0] - (w + e) / 2) * lngScale(p[1]), (p[1] - (s + n) / 2) * M);
      const score = edge - off * 0.08;
      if (score > best.score) best = { score, point: p };
    }
  }
  return best.point;
}

const found = await lookup(Object.values(PLACES).flatMap((p) => (p.osm ? [p.osm] : p.street ?? [])));
const get = (map, id) => {
  const hit = map.get(id);
  if (!hit) throw new Error(`OSM에서 찾지 못함: ${id}`);
  return hit.geojson;
};

const places = {};
for (const [id, spec] of Object.entries(PLACES)) {
  let ring;
  if (spec.osm) ring = outerRing(get(found, spec.osm));
  else if (spec.street) {
    const line = spec.street.flatMap((way) => get(found, way).coordinates).sort((a, b) => a[spec.sortBy] - b[spec.sortBy]);
    ring = buffer(line, spec.half);
  } else {
    const [x, y] = spec.box;
    const [dx, dy] = [spec.half / lngScale(y), spec.half / M];
    ring = [[x - dx, y - dy], [x + dx, y - dy], [x + dx, y + dy], [x - dx, y + dy], [x - dx, y - dy]];
  }
  const [cx, cy] = center(ring);
  places[id] = { source: spec.osm ? 'osm' : spec.street ? 'drawn' : 'temporary', center: [+cx.toFixed(6), +cy.toFixed(6)], ring: round(ring) };
}

const dongMap = await lookup(DONGS);
const dongs = [...dongMap.values()]
  .map((r) => ({ name: r.name ?? r.display_name.split(',')[0], ring: round(outerRing(r.geojson)) }))
  .map((d) => ({ ...d, spaces: Object.keys(places).filter((id) => inside(places[id].center, d.ring)) }))
  .filter((d) => d.spaces.length);

await writeFile(new URL('../src/data/boundaries.json', import.meta.url),
  JSON.stringify({ attribution: '© OpenStreetMap contributors (ODbL)', places, dongs }));

for (const [id, p] of Object.entries(places)) console.log(id, p.source, p.ring.length, 'points, center', p.center.join(','));
console.log('동:', dongs.map((d) => `${d.name}[${d.spaces}]`).join(' '));
const covered = new Set(dongs.flatMap((d) => d.spaces));
console.log('동이 없는 공간:', Object.keys(places).filter((id) => !covered.has(id)).join(',') || '없음');

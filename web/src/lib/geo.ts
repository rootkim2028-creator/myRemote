const METERS_PER_DEGREE = 111_320;
const GOLDEN_ANGLE = 2.39996;

export function offset([lng, lat]: [number, number], east: number, north: number): [number, number] {
  return [lng + east / (METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180)), lat + north / METERS_PER_DEGREE];
}

/**
 * 풍선의 표시용 위치(원 안, 반경 대비 -1~1). 실제 드랍 좌표는 저장하지 않는다.
 * index가 같으면 항상 같은 자리라서 새 곡이 들어와도 기존 풍선이 움직이지 않는다.
 */
export function spot(index: number): { x: number; y: number } {
  const slots = 14;
  const ring = Math.floor(index / slots);
  const r = Math.sqrt(((index % slots) + 0.6) / slots) * 0.9;
  const angle = index * GOLDEN_ANGLE - 1.2 + ring * 0.4;
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
}

export function pointInRing([x, y]: [number, number], ring: [number, number][]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * 장소 경계 안에 풍선 자리를 고른다 (중심에서의 거리, m).
 * 가운데부터 서로 가장 먼 자리를 차례로 골라서, 곡이 늘어도 기존 풍선은 움직이지 않는다.
 * 경계가 좁아 자리가 모자라면(긴 길 등) 화면 범위 전체를 쓴다.
 */
export function spotsInBoundary(center: [number, number], ring: [number, number][], spreadX: number, spreadY: number, count: number) {
  const steps = 16;
  const all: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      all.push({ x: spreadX * ((2 * i) / steps - 1), y: spreadY * ((2 * j) / steps - 1) });
    }
  }
  const within = all.filter((p) => pointInRing(offset(center, p.x, p.y), ring));
  const candidates = within.length >= all.length * 0.35 ? within : all.filter((p) => (p.x / spreadX) ** 2 + (p.y / spreadY) ** 2 <= 1.1);

  const gap = candidates.map((p) => Math.hypot(p.x, p.y));
  const first = gap.indexOf(Math.min(...gap));
  const chosen: { x: number; y: number }[] = [];
  const nearest = candidates.map(() => Infinity);
  for (let next = first; chosen.length < count; next = nearest.indexOf(Math.max(...nearest))) {
    const p = candidates[next];
    chosen.push(p);
    candidates.forEach((q, i) => { nearest[i] = Math.min(nearest[i], Math.hypot(q.x - p.x, q.y - p.y)); });
  }
  return chosen;
}


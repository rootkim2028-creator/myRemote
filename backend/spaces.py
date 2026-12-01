"""공간 목록과 경계. 지금은 화면의 web/src/data를 함께 쓴다. DB를 붙이면 DB에서 읽는다."""
import json
import math
import re

from shared_files import shared_file

SPACES_FILE = shared_file("web/src/data/spaces.ts")
BOUNDARY_FILE = shared_file("web/src/data/boundaries.json")
METERS_PER_DEGREE = 111_320
EDGE_METERS = 25  # 경계에 붙여 놓은 핀은 계산 오차를 넘겨 안으로 본다

SPACES: dict[str, str] = dict(re.findall(r"id: '(\w+)', name: '([^']+)'", SPACES_FILE.read_text(encoding="utf-8")))
if not SPACES:
    raise RuntimeError(f"공간 목록을 읽지 못함: {SPACES_FILE}")
_places = json.loads(BOUNDARY_FILE.read_text(encoding="utf-8"))["places"]


def space_name(space_id: str) -> str | None:
    return SPACES.get(space_id)


def inside_space(space_id: str, lng: float, lat: float) -> bool:
    """좌표가 학교 경계 안(또는 경계에서 EDGE_METERS 안)인지."""
    if space_id not in _places:
        return False
    scale = METERS_PER_DEGREE * math.cos(math.radians(lat))
    # 확인할 점을 원점으로 둔 거리(m) 좌표
    ring = [((x - lng) * scale, (y - lat) * METERS_PER_DEGREE) for x, y in _places[space_id]["ring"]]
    inside = False
    for (ax, ay), (bx, by) in zip(ring, ring[-1:] + ring[:-1]):
        if (ay > 0) != (by > 0) and 0 < (bx - ax) * (0 - ay) / (by - ay) + ax:
            inside = not inside
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy or 1.0)))
        if math.hypot(ax + t * dx, ay + t * dy) <= EDGE_METERS:
            return True
    return inside

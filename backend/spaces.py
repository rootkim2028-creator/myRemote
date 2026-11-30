"""공간 목록. 지금은 화면의 web/src/data/spaces.ts를 함께 쓴다. DB를 붙이면 DB에서 읽는다."""
import re
from pathlib import Path

SPACES_FILE = Path(__file__).resolve().parent.parent / "web" / "src" / "data" / "spaces.ts"

SPACES: dict[str, str] = dict(re.findall(r"id: '(\w+)', name: '([^']+)'", SPACES_FILE.read_text(encoding="utf-8")))
if not SPACES:
    raise RuntimeError(f"공간 목록을 읽지 못함: {SPACES_FILE}")


def space_name(space_id: str) -> str | None:
    return SPACES.get(space_id)

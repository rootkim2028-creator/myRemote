"""DB의 곡 목록(songs) 검색. 표는 supabase/migrations/003_songs.sql."""
import asyncio
import logging
import re
import unicodedata

from supabase_api import ApiError, call

log = logging.getLogger("uvicorn.error")
LIMIT = 12
CANDIDATES = 100  # 인기 순으로 이만큼 받아 곡명이 잘 맞는 순서로 다시 고른다
TIMEOUT = 3  # DB가 느리거나 멈춰 있어도 검색은 계속한다
COLUMNS = "id,title,artist,titleUs:title_us,artistUs:artist_us,korean,artwork,preview,url"


def _normal(text: str) -> str:
    return unicodedata.normalize("NFKC", text).lower()


def _score(song: dict, needle: str) -> int:
    titles = [_normal(song["title"]), _normal(song["titleUs"])]
    if needle in titles:
        return 0
    if any(title.startswith(needle) for title in titles):
        return 1
    if any(_normal(song[key]).startswith(needle) for key in ("artist", "artistUs")):
        return 2
    return 3


async def search(term: str) -> list[dict]:
    """찾지 못하거나 DB를 쓸 수 없으면 빈 목록."""
    needle = _normal(term)
    # 검색어의 %, _, \ 는 글자 그대로 찾는다. *는 PostgREST에서 %로 바뀌어 뺀다
    pattern = re.sub(r"([\\%_])", r"\\\1", needle.replace("*", ""))
    if not pattern:
        return []
    try:
        response = await asyncio.wait_for(call("GET", "/rest/v1/songs", params={
            "search": f"ilike.*{pattern}*", "select": COLUMNS, "order": "rank", "limit": str(CANDIDATES)}), TIMEOUT)
    except (ApiError, TimeoutError):
        return []
    if not response.is_success:
        if response.status_code != 404:  # 404는 표를 아직 만들지 않은 환경
            log.warning("곡 목록 검색 실패: %s", response.status_code)
        return []
    return sorted(response.json(), key=lambda song: _score(song, needle))[:LIMIT]


async def get(song_id: str) -> dict | None:
    """곡 ID로 하나를 찾는다. 없거나 DB를 쓸 수 없으면 None."""
    try:
        response = await asyncio.wait_for(call("GET", "/rest/v1/songs", params={
            "id": f"eq.{song_id}", "select": COLUMNS}), TIMEOUT)
    except (ApiError, TimeoutError):
        return None
    rows = response.json() if response.is_success else []
    return rows[0] if rows else None

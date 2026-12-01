"""DB의 곡 목록(songs) 검색. 표는 supabase/migrations/003_songs.sql, 검색 칸은 007_song_search.sql.

띄어쓰기·기호는 무시하고, 여러 낱말은 순서와 상관없이 모두 들어 있으면 찾는다.
자음만 치면 초성으로, 한글은 자모로 풀어(조합 중인 글자 포함) 찾고, 맞는 곡이 없으면 비슷한 곡을 보여준다.
"""
import asyncio
import logging
import re
import unicodedata

from artist_names import aliases_for
from search_keys import has_hangul, initials, is_initials, jamo, key
from supabase_api import ApiError, call

log = logging.getLogger("uvicorn.error")
LIMIT = 30
ARTIST_LIMIT = 120  # 가수를 찾을 때는 그 가수의 곡을 모두 보여준다
CANDIDATES = 400
TIMEOUT = 3  # DB가 느리거나 멈춰 있어도 검색은 계속한다
COLUMNS = "id,title,artist,titleUs:title_us,artistUs:artist_us,korean,artwork,preview,url"


class _NoSearchColumns(Exception):
    """007을 아직 실행하지 않은 환경."""


def _names(song: dict) -> tuple[list[str], list[str]]:
    titles = [key(song["title"]), key(song["titleUs"])]
    artists = [key(name) for name in (song["artist"], song["artistUs"], *aliases_for(song["artistUs"]))]
    return titles, artists


def _score(song: dict, tokens: list[str]) -> int:
    """작을수록 앞. 곡명 일치 → 가수 일치 → 곡명 앞부분 → 가수 앞부분 → 중간 → 조합 중인 글자."""
    whole = "".join(tokens)
    titles, artists = _names(song)
    if is_initials(whole):
        titles, artists = [initials(t) for t in titles], [initials(a) for a in artists]
        whole = initials(whole)
    if whole in titles:
        return 0
    if whole in artists:
        return 1
    if any(title.startswith(whole) for title in titles):
        return 2
    if any(artist.startswith(whole) for artist in artists):
        return 3
    if any(all(token in title for token in tokens) for title in titles):
        return 4
    if all(any(token in name for name in titles + artists) for token in tokens):
        return 5
    parts = jamo(whole)
    if any(jamo(title).startswith(parts) for title in titles):
        return 6
    if any(jamo(artist).startswith(parts) for artist in artists):
        return 7
    return 8


def _sung_by(song: dict, whole: str) -> bool:
    return any(whole in artist for artist in _names(song)[1])


async def _get(filters: list[tuple[str, str]], limit: int) -> list[dict]:
    response = await call("GET", "/rest/v1/songs", params=[
        ("select", COLUMNS), ("order", "rank"), ("limit", str(limit)), *filters])
    if response.status_code == 400 and "42703" in response.text:
        raise _NoSearchColumns()
    if not response.is_success:
        if response.status_code != 404:  # 404는 표를 아직 만들지 않은 환경
            log.warning("곡 목록 검색 실패: %s", response.status_code)
        return []
    return response.json()


async def _search(tokens: list[str]) -> tuple[list[dict], list[dict]]:
    whole = "".join(tokens)
    if is_initials(whole):
        if len(whole) < 2:  # 자음 하나는 거의 모든 곡이 맞는다
            return [], []
        column, wanted = "initials", [initials(token) for token in tokens]
    elif has_hangul(whole):
        column, wanted = "jamo", [jamo(token) for token in tokens]
    else:
        column, wanted = "search_key", tokens
    exact = jamo(whole) if column == "jamo" else initials(whole) if column == "initials" else whole
    # 곡명·가수가 딱 맞는 곡은 인기 순서에서 밀려도 빠지지 않게 따로 찾는다
    starts, field, broad = await asyncio.gather(
        _get([(column, f"ilike.{exact}|*")], 40),
        _get([(column, f"ilike.*|{exact}|*")], ARTIST_LIMIT),
        _get([(column, f"ilike.*{token}*") for token in wanted], CANDIDATES))
    found = {song["id"]: (index, song) for index, song in enumerate(broad)}
    for song in starts + field:
        found.setdefault(song["id"], (len(found), song))
    ranked = sorted(((_score(song, tokens), index, song) for index, song in found.values()), key=lambda item: item[:2])
    songs = [song for _, _, song in ranked[:LIMIT]]
    top = [score for score, _, _ in ranked[:LIMIT]]
    if 1 in top[:3] or sum(score in (1, 3) for score in top) > LIMIT // 2:  # 가수를 찾는 검색
        songs += [song for score, _, song in ranked[LIMIT:] if score <= 3 or _sung_by(song, whole)][:ARTIST_LIMIT - len(songs)]
    similar: list[dict] = []
    if not songs and column != "initials" and len(whole) >= 2:
        response = await call("POST", "/rest/v1/rpc/search_songs_fuzzy", params={"select": COLUMNS}, json={"q": jamo(whole)})
        if response.is_success:
            have = {song["id"] for song in songs}
            similar = [song for song in response.json() if song["id"] not in have]
    return songs, similar


async def _search_old(term: str) -> list[dict]:
    """007 전의 검색: 적은 글자가 그대로 들어간 곡."""
    needle = unicodedata.normalize("NFKC", term).lower()
    pattern = re.sub(r"([\\%_])", r"\\\1", needle.replace("*", ""))
    return await _get([("search", f"ilike.*{pattern}*")], LIMIT) if pattern else []


async def search(term: str) -> tuple[list[dict], list[dict]]:
    """(맞는 곡, 오타로 보고 보탠 비슷한 곡). 찾지 못하거나 DB를 쓸 수 없으면 빈 목록."""
    tokens = [token for token in (key(part) for part in term.split()) if token]
    if not tokens:
        return [], []
    try:
        try:
            return await asyncio.wait_for(_search(tokens), TIMEOUT)
        except _NoSearchColumns:
            return await asyncio.wait_for(_search_old(term), TIMEOUT), []
    except (ApiError, TimeoutError, _NoSearchColumns):
        return [], []


async def get(song_id: str) -> dict | None:
    """곡 ID로 하나를 찾는다. 없거나 DB를 쓸 수 없으면 None."""
    try:
        response = await asyncio.wait_for(call("GET", "/rest/v1/songs", params={
            "id": f"eq.{song_id}", "select": COLUMNS}), TIMEOUT)
    except (ApiError, TimeoutError):
        return None
    rows = response.json() if response.is_success else []
    return rows[0] if rows else None

"""iTunes Search API. 음악 제공처를 바꿀 때는 이 파일을 교체한다."""
import httpx

BASE = "https://itunes.apple.com"
LIMIT = 50  # 가수를 찾을 때 곡이 넉넉히 나오게
MAX_CACHED = 500

# 분당 약 20회 한도를 아끼기 위한 메모리 저장. DB를 붙이면 옮긴다.
_cache: dict[str, list[dict]] = {}


class RateLimitError(Exception):
    pass


async def _get_tracks(client: httpx.AsyncClient, url: str) -> list[dict]:
    response = await client.get(url)
    if response.status_code in (403, 429):
        raise RateLimitError()
    response.raise_for_status()
    return response.json()["results"]


async def search_songs(term: str) -> list[dict]:
    """미국 스토어 검색 1번 + 한국 스토어 조회 1번. 한국에 없는 곡은 영문 그대로 둔다."""
    query = httpx.QueryParams(term=term, country="US", media="music", entity="song", limit=str(LIMIT))
    async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
        us = [t for t in await _get_tracks(client, f"{BASE}/search?{query}") if t.get("previewUrl")]
        if not us:
            return []
        ids = ",".join(str(t["trackId"]) for t in us)
        korea = {t["trackId"]: t for t in await _get_tracks(client, f"{BASE}/lookup?id={ids}&country=KR")}

    return [_song(track, korea.get(track["trackId"])) for track in us]


def _song(track: dict, local: dict | None) -> dict:
    """미국 스토어 정보에 한국 스토어 표기를 덮어쓴다."""
    best = local or track
    return {
        "id": str(track["trackId"]),
        "title": best["trackName"],
        "artist": best["artistName"],
        "titleUs": track["trackName"],
        "artistUs": track["artistName"],
        "korean": local is not None,
        "artwork": best.get("artworkUrl100", "").replace("100x100bb", "600x600bb"),
        "preview": best.get("previewUrl") or track.get("previewUrl"),
        "url": best["trackViewUrl"],
    }


async def lookup_song(song_id: str) -> dict | None:
    """곡 ID 하나를 확인한다. 미리듣기가 없거나 없는 곡이면 None."""
    async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
        found = {}
        for country in ("US", "KR"):
            tracks = await _get_tracks(client, f"{BASE}/lookup?id={song_id}&country={country}")
            found[country] = next((t for t in tracks if str(t.get("trackId")) == song_id and t.get("previewUrl")), None)
    main = found["US"] or found["KR"]
    return _song(main, found["KR"]) if main else None


async def search_cached(term: str) -> list[dict]:
    key = term.lower()
    if key not in _cache:
        songs = await search_songs(term)
        if len(_cache) >= MAX_CACHED:
            del _cache[next(iter(_cache))]
        _cache[key] = songs
    return _cache[key]

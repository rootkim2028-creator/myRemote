"""곡 파일을 DB(songs 표)에 올리고 크기를 알려준다. 다시 실행하면 같은 곡은 갱신한다.

실행: backend 폴더에서  ./.venv/bin/python upload_songs.py            (올릴 곡 수만 확인)
                        ./.venv/bin/python upload_songs.py --upload   (실제로 올리기)
먼저 Supabase에서 supabase/migrations/003_songs.sql을 실행해야 한다.
"""
import json
import os
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

from artist_names import aliases_for
from search_keys import row_keys

HERE = Path(__file__).parent
load_dotenv(HERE / ".env")

ROOT = HERE.parent
# (파일, 검색 순서의 시작 값). songs.json은 지도 예시에 쓰는 곡, catalog.json은 받아온 곡 목록
SOURCES = [(ROOT / "web/src/data/songs.json", 0), (ROOT / "supabase/data/catalog.json", 1000)]
BATCH = 500


def rows() -> list[dict]:
    found: dict[str, dict] = {}
    for file, start in SOURCES:
        for index, song in enumerate(json.loads(file.read_text(encoding="utf-8"))):
            if not song.get("preview") or not song.get("artwork"):
                continue
            found.setdefault(song["id"], {
                "id": song["id"], "title": song["title"], "artist": song["artist"],
                "title_us": song["titleUs"], "artist_us": song["artistUs"], "korean": song["korean"],
                "artwork": song["artwork"], "preview": song["preview"], "url": song["url"],
                "carol": song.get("carol", False), "rank": start + index,
                **row_keys(song["title"], song["artist"], song["titleUs"], song["artistUs"], aliases_for(song["artistUs"])),
            })
    return list(found.values())


def main() -> None:
    url, key = os.getenv("SUPABASE_URL", "").rstrip("/"), os.getenv("SUPABASE_SECRET_KEY", "")
    if not url or not key:
        sys.exit("backend/.env에 SUPABASE_URL, SUPABASE_SECRET_KEY가 필요합니다.")
    songs = rows()
    if "--upload" not in sys.argv:
        print(f"올릴 곡 {len(songs)}개. 아직 올리지 않았습니다. 올리려면 --upload를 붙여 실행하세요.")
        return
    with httpx.Client(base_url=url, headers={"apikey": key}, timeout=60) as client:
        for start in range(0, len(songs), BATCH):
            response = client.post("/rest/v1/songs", params={"on_conflict": "id"}, json=songs[start:start + BATCH],
                                   headers={"Prefer": "resolution=merge-duplicates"})
            if response.status_code == 404:
                sys.exit("songs 표가 없습니다. 003_songs.sql을 먼저 실행해 주세요.")
            if response.status_code == 400 and "PGRST204" in response.text:
                sys.exit("검색 칸이 없습니다. 007_song_search.sql을 먼저 실행해 주세요.")
            if not response.is_success:
                sys.exit(f"올리기 실패 {response.status_code}: {response.text[:200]}")
            print(f"{min(start + BATCH, len(songs))}/{len(songs)}곡 올림")
        stats = client.post("/rest/v1/rpc/song_stats", json={})
        stats.raise_for_status()
        s = stats.json()
    per_song = s["songs_bytes"] / max(s["songs"], 1)
    print(f"DB의 곡 {s['songs']}개, 곡 표 {s['songs_bytes'] / 1024 / 1024:.2f}MB (곡당 {per_song / 1024:.2f}KB), "
          f"DB 전체 {s['database_bytes'] / 1024 / 1024:.1f}MB")


if __name__ == "__main__":
    main()

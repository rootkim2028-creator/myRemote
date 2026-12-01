"""저장한 곡과 반응. 표는 supabase/migrations/002_library.sql."""
import logging
import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field, ValidationError

from supabase_api import ApiError, call, current_user

log = logging.getLogger("uvicorn.error")
router = APIRouter(prefix="/api/me", tags=["저장한 곡과 반응"])

SONG_ID = r"^[0-9]{1,20}$"
DROP_ID = r"^[A-Za-z0-9_-]{1,80}$"
WEB_ADDRESS = r"^(https://\S+)?$"  # 다른 종류의 주소(javascript: 등)는 받지 않는다
MAX_BOOKMARKS = 500  # Spotify 내보내기 한 번의 최대 곡 수와 같다
MAX_REACTIONS = 1000


class Song(BaseModel):
    id: str = Field(pattern=SONG_ID)
    title: str = Field(max_length=300)
    artist: str = Field(max_length=300)
    titleUs: str = Field(max_length=300)
    artistUs: str = Field(max_length=300)
    korean: bool
    artwork: str = Field(max_length=600, pattern=WEB_ADDRESS)
    preview: str | None = Field(default=None, max_length=600, pattern=WEB_ADDRESS)
    url: str = Field(max_length=600, pattern=WEB_ADDRESS)
    isrc: str | None = Field(default=None, max_length=12)
    durationMs: int | None = Field(default=None, ge=0, le=3_600_000)


class Bookmark(BaseModel):
    song: Song
    place: str = Field(max_length=40)


class Reaction(BaseModel):
    emoji: int = Field(ge=0, le=3)


class ImportRequest(BaseModel):
    """로그인 전에 브라우저에 있던 기록. 형식이 맞지 않는 항목은 건너뛴다."""
    bookmarks: list[dict] = Field(default_factory=list, max_length=2000)
    reactions: dict[str, list[int] | int] = Field(default_factory=dict, max_length=2000)


def _checked(response):
    if response.status_code == 404:  # 표가 아직 없음
        raise ApiError(503, "DB_NOT_READY")
    if not response.is_success:
        log.warning("Supabase 응답 %s: %s", response.status_code, response.text[:200])
        raise ApiError(503, "SUPABASE_UNAVAILABLE")
    return response


async def _rows(table: str, user_id: str, **params) -> list[dict]:
    return _checked(await call("GET", f"/rest/v1/{table}", params={"user_id": f"eq.{user_id}", **params})).json()


async def _insert(table: str, rows: list[dict], key: str, on_duplicate: str) -> None:
    if rows:
        _checked(await call("POST", f"/rest/v1/{table}", params={"on_conflict": f"user_id,{key}"}, json=rows,
                            headers={"Prefer": f"resolution={on_duplicate}-duplicates"}))


async def _library(user_id: str) -> dict:
    bookmarks = await _rows("bookmarks", user_id, select="song,place", order="created_at.desc", limit=str(MAX_BOOKMARKS))
    reaction_rows = await _rows("reactions", user_id, select="drop_id,emoji", order="updated_at.desc", limit=str(MAX_REACTIONS))
    reactions: dict[str, list[int]] = {}
    for row in reaction_rows:
        reactions.setdefault(row["drop_id"], []).append(row["emoji"])
    return {"bookmarks": bookmarks, "reactions": reactions}


@router.get("/library", summary="저장한 곡과 반응")
async def library(user: dict = Depends(current_user)):
    return await _library(user["id"])


@router.post("/library/import", summary="브라우저에 있던 기록 옮기기")
async def import_library(body: ImportRequest, user: dict = Depends(current_user)):
    """계정에 이미 있는 항목은 그대로 둔다."""
    saved = {row["song_id"] for row in await _rows("bookmarks", user["id"], select="song_id")}
    now = datetime.now(timezone.utc)
    bookmarks = []
    for index, item in enumerate(body.bookmarks):
        try:
            bookmark = Bookmark.model_validate(item)
        except ValidationError:
            continue
        if bookmark.song.id in saved or len(saved) >= MAX_BOOKMARKS:
            continue
        saved.add(bookmark.song.id)
        # 앞에 있는 곡이 최근에 저장한 곡이라 순서가 유지되게 시각을 조금씩 늦춘다
        bookmarks.append({"user_id": user["id"], "song_id": bookmark.song.id, "song": bookmark.song.model_dump(),
                          "place": bookmark.place, "created_at": (now - timedelta(seconds=index)).isoformat()})
    reactions = []
    for drop_id, selected in body.reactions.items():
        if not re.fullmatch(DROP_ID, drop_id):
            continue
        emojis = [selected] if isinstance(selected, int) else selected
        for emoji in dict.fromkeys(emojis):
            if isinstance(emoji, int) and 0 <= emoji <= 3:
                reactions.append({"user_id": user["id"], "drop_id": drop_id, "emoji": emoji})
    await _insert("bookmarks", bookmarks, "song_id", "ignore")
    await _insert("reactions", reactions[:MAX_REACTIONS], "drop_id,emoji", "ignore")
    return await _library(user["id"])


@router.put("/bookmarks/{song_id}", summary="곡 저장")
async def save_bookmark(song_id: str, body: Bookmark, user: dict = Depends(current_user)):
    if song_id != body.song.id:
        raise ApiError(400, "INVALID_INPUT")
    saved = {row["song_id"] for row in await _rows("bookmarks", user["id"], select="song_id")}
    if song_id not in saved and len(saved) >= MAX_BOOKMARKS:
        raise ApiError(409, "BOOKMARK_LIMIT")
    # 이미 저장한 곡이면 처음 저장한 시각과 장소를 그대로 둔다
    await _insert("bookmarks", [{"user_id": user["id"], "song_id": song_id, "song": body.song.model_dump(),
                                 "place": body.place}], "song_id", "ignore")
    return {"ok": True}


@router.delete("/bookmarks/{song_id}", summary="곡 저장 해제")
async def remove_bookmark(song_id: str, user: dict = Depends(current_user)):
    if not re.fullmatch(SONG_ID, song_id):
        raise ApiError(400, "INVALID_INPUT")
    _checked(await call("DELETE", "/rest/v1/bookmarks",
                        params={"user_id": f"eq.{user['id']}", "song_id": f"eq.{song_id}"}))
    return {"ok": True}


@router.put("/reactions/{drop_id}", summary="반응 남기기")
async def save_reaction(drop_id: str, body: Reaction, user: dict = Depends(current_user)):
    if not re.fullmatch(DROP_ID, drop_id):
        raise ApiError(400, "INVALID_INPUT")
    await _insert("reactions", [{"user_id": user["id"], "drop_id": drop_id, "emoji": body.emoji,
                                 "updated_at": datetime.now(timezone.utc).isoformat()}], "drop_id,emoji", "ignore")
    return {"ok": True}


@router.delete("/reactions/{drop_id}", summary="반응 취소")
async def remove_reaction(drop_id: str, emoji: int | None = Query(default=None, ge=0, le=3), user: dict = Depends(current_user)):
    if not re.fullmatch(DROP_ID, drop_id):
        raise ApiError(400, "INVALID_INPUT")
    params = {"user_id": f"eq.{user['id']}", "drop_id": f"eq.{drop_id}"}
    if emoji is not None:
        params["emoji"] = f"eq.{emoji}"
    _checked(await call("DELETE", "/rest/v1/reactions", params=params))
    return {"ok": True}

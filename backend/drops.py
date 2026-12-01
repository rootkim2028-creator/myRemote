"""모두가 함께 보는 드랍과 반응 수. 표는 supabase/migrations/004_drops.sql.

화면이 보낸 곡 정보와 검수 결과는 믿지 않는다. 곡은 ID로 서버가 확인하고, 한줄평은 여기서 검수한다.
"""
import logging
import re
import unicodedata
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header
from pydantic import BaseModel, Field

import itunes
import memo_review
import picks
import song_table
from library import SONG_ID
from memo_rules import MEMO_LIMIT, check_memo, has_direct_crisis_expression, memo_units
from spaces import inside_space, space_name
from supabase_api import ApiError, call, current_user

log = logging.getLogger("uvicorn.error")
router = APIRouter(prefix="/api/drops", tags=["드랍"])

DROP_ID = r"^u-[0-9a-f]{32}$"
MOODS = {"dawn", "dream", "energy", "excite", "calm", "lonely", "comfort", "focus"}
RECENT = 500  # 지도에 보낼 최근 드랍 수
MINE = 200
PAGE = 1000  # Supabase가 한 번에 돌려주는 최대 줄 수
MAX_PAGES = 20
WINDOW = timedelta(minutes=10)
MAX_IN_WINDOW = 10  # 한 사람이 10분에 남길 수 있는 드랍 (시작값)
MAX_SAME_MEMO = 3  # 같은 문구를 10분 안에 3번째 남기면 막는다 (운영 기준)
BASE_COLUMNS = "id,user_id,space_id,song,moods,memo,memo_status,crisis,created_at,profiles(nickname)"
COLUMNS = f"{BASE_COLUMNS},lng,lat"  # 핀 위치는 005_drop_pins.sql을 실행해야 있다


class Pin(BaseModel):
    lng: float = Field(ge=124, le=132)
    lat: float = Field(ge=33, le=39)


class NewDrop(BaseModel):
    id: str = Field(pattern=DROP_ID)  # 화면이 만든 ID. 올리는 동안에도 같은 카드로 보이게
    spaceId: str = Field(max_length=20)
    songId: str = Field(pattern=SONG_ID)
    moods: list[str] = Field(min_length=1, max_length=2)
    memo: str = Field(default="", max_length=200)


async def optional_user(authorization: str = Header(default="")) -> dict | None:
    """로그인했으면 사용자, 아니면 None. 둘러보기는 로그인 없이 된다."""
    try:
        return await current_user(authorization)
    except ApiError as error:
        if error.status == 401:
            return None
        raise


def _no_pins(response) -> bool:
    """핀 위치 칸을 아직 만들지 않아 난 오류인지."""
    return response.status_code == 400 and ("42703" in response.text or "PGRST204" in response.text)


def _checked(response):
    if _no_pins(response):
        raise ApiError(503, "PINS_NOT_READY")
    if response.status_code == 404:  # 표나 함수가 아직 없음
        raise ApiError(503, "DB_NOT_READY")
    if response.status_code == 409:
        raise ApiError(409, "PROFILE_REQUIRED" if "23503" in response.text else "DUPLICATE")
    if not response.is_success:
        log.warning("Supabase 응답 %s: %s", response.status_code, response.text[:200])
        raise ApiError(503, "SUPABASE_UNAVAILABLE")
    return response


async def _rows(**params) -> list[dict]:
    response = await call("GET", "/rest/v1/drops", params={"select": COLUMNS, **params})
    if _no_pins(response):
        response = await call("GET", "/rest/v1/drops", params={"select": BASE_COLUMNS, **params})
    return _checked(response).json()


def _public(row: dict, viewer: str | None) -> dict:
    mine = row["user_id"] == viewer
    status = row["memo_status"]
    shown = status in ("visible", "review")
    review = None
    if status:
        review = {"status": status, "crisis": mine and row["crisis"]}
        if mine and status == "unavailable":
            review["draft"] = row["memo"]
    return {
        "id": row["id"], "spaceId": row["space_id"], "song": row["song"], "moods": row["moods"],
        "nick": (row.get("profiles") or {}).get("nickname", "알 수 없음"),
        "memo": row["memo"] if shown else "",  # 확인하지 못한 글은 남에게 보내지 않는다
        "memoReview": review,
        "createdAt": int(datetime.fromisoformat(row["created_at"]).timestamp() * 1000),
        "mine": mine,
        "pin": [row["lng"], row["lat"]] if row.get("lng") is not None else None,
    }


async def _counts(except_user: str | None) -> dict:
    return _checked(await call("POST", "/rest/v1/rpc/reaction_counts", json={"except_user": except_user})).json()


async def _picks(everyone: dict | None) -> dict:
    """앨범 카드에 돌아가며 보일 곡. everyone이 없으면 반응 수를 새로 읽는다."""
    now = datetime.now(timezone.utc)
    since = min(start for start, _ in picks.periods(now).values()).isoformat()
    rows: list[dict] = []
    for page in range(MAX_PAGES):
        part = _checked(await call("GET", "/rest/v1/drops", params={
            "select": "id,space_id,song,created_at", "created_at": f"gte.{since}",
            "order": "created_at.desc", "limit": str(PAGE), "offset": str(page * PAGE)})).json()
        rows += part
        if len(part) < PAGE:
            break
    if not rows:
        return {}
    return picks.top_songs(rows, everyone if everyone is not None else await _counts(None), now)


@router.get("", summary="최근 드랍, 반응 수, 앨범 카드의 픽")
async def feed(user: dict | None = Depends(optional_user)):
    viewer = user["id"] if user else None
    rows = await _rows(order="created_at.desc", limit=str(RECENT))
    if viewer:  # 내 드랍은 오래됐어도 보여준다
        mine = await _rows(user_id=f"eq.{viewer}", order="created_at.desc", limit=str(MINE))
        seen = {row["id"] for row in rows}
        rows += [row for row in mine if row["id"] not in seen]
    counts = await _counts(viewer)
    return {"drops": [_public(row, viewer) for row in rows], "reactions": counts,
            "picks": await _picks(None if viewer else counts)}


async def _find_song(song_id: str) -> dict:
    song = await song_table.get(song_id)
    if not song:
        try:
            song = await itunes.lookup_song(song_id)
        except Exception as error:
            log.warning("곡 확인 실패: %r", error)
            raise ApiError(503, "SONG_CHECK_FAILED") from error
    if not song:
        raise ApiError(400, "SONG_NOT_FOUND")
    return song


async def _review(space_id: str, song: dict, memo: str) -> dict:
    """저장할 한줄평 값. 검수를 못 하면 글은 보관하고 남에게는 감춘다."""
    status, result = await memo_review.review(space_id, song["title"][:300], song["artist"][:300], memo)
    if status != 200:
        return {"memo": memo, "memo_status": "unavailable", "crisis": False}
    hidden = result["status"] == "hidden"
    return {"memo": "" if hidden else memo, "memo_status": result["status"], "crisis": bool(result["crisis"])}


def _same(memo: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", memo).lower())


@router.post("", summary="드랍 남기기")
async def add(body: NewDrop, user: dict = Depends(current_user)):
    memo = body.memo.strip()
    if not space_name(body.spaceId) or len(set(body.moods)) != len(body.moods) or not MOODS.issuperset(body.moods):
        raise ApiError(400, "INVALID_INPUT")
    if memo:
        if memo_units(memo) > MEMO_LIMIT:
            raise ApiError(400, "INVALID_INPUT")
        if has_direct_crisis_expression(memo) or check_memo(memo):
            raise ApiError(400, "MEMO_NOT_ALLOWED")
    since = (datetime.now(timezone.utc) - WINDOW).isoformat()
    recent = await _rows(user_id=f"eq.{user['id']}", created_at=f"gte.{since}", limit="50")
    if len(recent) >= MAX_IN_WINDOW:
        raise ApiError(429, "TOO_MANY_DROPS")
    if memo and sum(_same(row["memo"]) == _same(memo) for row in recent) >= MAX_SAME_MEMO - 1:
        raise ApiError(400, "MEMO_REPEAT")
    song = await _find_song(body.songId)
    written = await _review(body.spaceId, song, memo) if memo else {"memo": "", "memo_status": None, "crisis": False}
    _checked(await call("POST", "/rest/v1/drops", json={
        "id": body.id, "user_id": user["id"], "space_id": body.spaceId, "song": song, "moods": body.moods, **written}))
    return {"drop": _public((await _rows(id=f"eq.{body.id}"))[0], user["id"])}


async def _own(drop_id: str, user_id: str) -> dict:
    if not re.fullmatch(DROP_ID, drop_id):
        raise ApiError(400, "INVALID_INPUT")
    rows = await _rows(id=f"eq.{drop_id}", user_id=f"eq.{user_id}")
    if not rows:
        raise ApiError(404, "DROP_NOT_FOUND")
    return rows[0]


@router.put("/{drop_id}/pin", summary="내 드랍의 핀 위치 정하기")
async def move_pin(drop_id: str, pin: Pin, user: dict = Depends(current_user)):
    row = await _own(drop_id, user["id"])
    if not inside_space(row["space_id"], pin.lng, pin.lat):
        raise ApiError(400, "PIN_OUTSIDE")
    _checked(await call("PATCH", "/rest/v1/drops", params={"id": f"eq.{drop_id}", "user_id": f"eq.{user['id']}"},
                        json={"lng": round(pin.lng, 6), "lat": round(pin.lat, 6)}))
    return {"drop": _public(await _own(drop_id, user["id"]), user["id"])}


@router.post("/{drop_id}/review", summary="한줄평 다시 확인")
async def review_again(drop_id: str, user: dict = Depends(current_user)):
    row = await _own(drop_id, user["id"])
    if row["memo_status"] == "unavailable":
        written = await _review(row["space_id"], row["song"], row["memo"])
        _checked(await call("PATCH", "/rest/v1/drops", params={"id": f"eq.{drop_id}"}, json=written))
        row = await _own(drop_id, user["id"])
    return {"drop": _public(row, user["id"])}


@router.delete("/{drop_id}", summary="내 드랍 삭제")
async def remove(drop_id: str, user: dict = Depends(current_user)):
    await _own(drop_id, user["id"])  # 남의 드랍은 지울 수 없다
    _checked(await call("DELETE", "/rest/v1/drops", params={"id": f"eq.{drop_id}", "user_id": f"eq.{user['id']}"}))
    _checked(await call("DELETE", "/rest/v1/reactions", params={"drop_id": f"eq.{drop_id}"}))
    return {"ok": True}

"""내 계정: 프로필(닉네임, 사진) 조회·저장과 탈퇴. 표는 supabase/migrations/001_profiles.sql."""
import logging
import re
import time
import unicodedata

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

import memo_review
from supabase_api import ApiError, call, current_user, settings

log = logging.getLogger("uvicorn.error")
router = APIRouter(prefix="/api/me", tags=["내 계정"])

NICKNAME = re.compile(r"[가-힣A-Za-z0-9_]+(?: [가-힣A-Za-z0-9_]+)*")
RESERVED = {"나", "운영자", "관리자", "admin", "dropin", "드로핀"}
MAX_AVATAR = 4 * 1024 * 1024
# 파일 앞부분으로 실제 형식을 확인한다 (이름이나 Content-Type만 믿지 않는다)
IMAGE_TYPES = {
    "image/jpeg": ("jpg", lambda data: data.startswith(b"\xff\xd8\xff")),
    "image/png": ("png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
    "image/webp": ("webp", lambda data: data[:4] == b"RIFF" and data[8:12] == b"WEBP"),
}


class ProfileRequest(BaseModel):
    nickname: str


def _checked(response):
    if response.status_code == 404:  # 표나 저장소가 아직 없음
        raise ApiError(503, "DB_NOT_READY")
    if response.status_code == 409 and "23505" in response.text:
        raise ApiError(409, "NICKNAME_TAKEN")
    if not response.is_success:
        log.warning("Supabase 응답 %s: %s", response.status_code, response.text[:200])
        raise ApiError(503, "SUPABASE_UNAVAILABLE")
    return response


async def _find_profile(user_id: str) -> dict | None:
    rows = _checked(await call("GET", "/rest/v1/profiles",
                               params={"id": f"eq.{user_id}", "select": "nickname,avatar_url"})).json()
    return {"nickname": rows[0]["nickname"], "avatarUrl": rows[0]["avatar_url"]} if rows else None


async def _check_nickname(raw: str) -> str:
    nickname = unicodedata.normalize("NFKC", raw).strip()
    if not 2 <= len(nickname) <= 12 or not NICKNAME.fullmatch(nickname):
        raise ApiError(400, "NICKNAME_FORMAT")
    if nickname.lower() in RESERVED:
        raise ApiError(400, "NICKNAME_NOT_ALLOWED")
    # 한줄평과 같은 기준(욕설, 혐오, 사칭, 연락처 등)으로 본다. 검수를 못 하면 가입은 막지 않는다.
    status, result = await memo_review.review("dgu", "닉네임", "닉네임", nickname)
    if status == 200 and result["status"] == "hidden":
        raise ApiError(400, "NICKNAME_NOT_ALLOWED")
    return nickname


@router.get("", summary="내 정보")
async def me(user: dict = Depends(current_user)):
    return {"id": user["id"], "profile": await _find_profile(user["id"])}


@router.put("/profile", summary="닉네임 저장")
async def save_profile(body: ProfileRequest, user: dict = Depends(current_user)):
    nickname = await _check_nickname(body.nickname)
    if await _find_profile(user["id"]):
        _checked(await call("PATCH", "/rest/v1/profiles", params={"id": f"eq.{user['id']}"},
                            json={"nickname": nickname, "updated_at": "now()"}))
    else:
        _checked(await call("POST", "/rest/v1/profiles", json={"id": user["id"], "nickname": nickname}))
    return {"profile": await _find_profile(user["id"])}


async def _remove_avatars(user_id: str, keep: str | None = None) -> None:
    listed = await call("POST", "/storage/v1/object/list/avatars", json={"prefix": user_id, "limit": 100})
    if not listed.is_success:
        return
    old = [f"{user_id}/{item['name']}" for item in listed.json() if f"{user_id}/{item['name']}" != keep]
    if old:
        await call("DELETE", "/storage/v1/object/avatars", json={"prefixes": old})


@router.post("/avatar", summary="프로필 사진 저장")
async def save_avatar(request: Request, user: dict = Depends(current_user)):
    """사진 파일을 요청 본문에 그대로 담아 보낸다 (JPG, PNG, WEBP, 4MB 이하)."""
    kind = IMAGE_TYPES.get(request.headers.get("content-type", "").split(";")[0])
    if int(request.headers.get("content-length") or 0) > MAX_AVATAR:
        raise ApiError(413, "IMAGE_TOO_LARGE")
    data = await request.body()
    if len(data) > MAX_AVATAR:
        raise ApiError(413, "IMAGE_TOO_LARGE")
    if not kind or not kind[1](data):
        raise ApiError(400, "IMAGE_FORMAT")
    if not await _find_profile(user["id"]):
        raise ApiError(409, "PROFILE_REQUIRED")
    path = f"{user['id']}/{int(time.time() * 1000)}.{kind[0]}"
    _checked(await call("POST", f"/storage/v1/object/avatars/{path}", content=data,
                        headers={"Content-Type": request.headers["content-type"]}))
    public_url = f"{settings()[0]}/storage/v1/object/public/avatars/{path}"
    _checked(await call("PATCH", "/rest/v1/profiles", params={"id": f"eq.{user['id']}"},
                        json={"avatar_url": public_url, "updated_at": "now()"}))
    await _remove_avatars(user["id"], keep=path)
    return {"profile": await _find_profile(user["id"])}


@router.delete("", summary="회원 탈퇴")
async def delete_account(user: dict = Depends(current_user)):
    await _remove_avatars(user["id"])
    # 계정을 지우면 profiles의 내 줄도 함께 지워진다 (on delete cascade)
    _checked(await call("DELETE", f"/auth/v1/admin/users/{user['id']}"))
    return {"ok": True}

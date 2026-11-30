"""Supabase 연결. Secret key는 모든 데이터를 다룰 수 있어 이 서버에서만 쓴다."""
import os

import httpx
from fastapi import Header


class ApiError(Exception):
    def __init__(self, status: int, code: str):
        super().__init__(code)
        self.status = status
        self.code = code


def settings() -> tuple[str, str]:
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_SECRET_KEY", "")
    if not url or not key:
        raise ApiError(503, "AUTH_NOT_CONFIGURED")
    return url, key


async def call(method: str, path: str, *, headers: dict | None = None, **options) -> httpx.Response:
    """관리자 권한으로 Supabase를 호출한다."""
    url, key = settings()
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            return await client.request(method, url + path, headers={"apikey": key, **(headers or {})}, **options)
    except httpx.HTTPError as error:
        raise ApiError(503, "SUPABASE_UNAVAILABLE") from error


async def current_user(authorization: str = Header(default="")) -> dict:
    """요청에 담긴 로그인 증표(토큰)가 진짜인지 Supabase에 확인하고 사용자를 돌려준다."""
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise ApiError(401, "LOGIN_REQUIRED")
    response = await call("GET", "/auth/v1/user", headers={"Authorization": f"Bearer {token}"})
    if response.status_code in (401, 403, 404):
        raise ApiError(401, "LOGIN_REQUIRED")
    if not response.is_success:
        raise ApiError(503, "SUPABASE_UNAVAILABLE")
    user = response.json()
    if user.get("is_anonymous"):  # 로그인은 Google만 받는다
        raise ApiError(401, "LOGIN_REQUIRED")
    return user

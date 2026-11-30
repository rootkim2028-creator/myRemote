"""Dropin 백엔드 (FastAPI).

실행: backend 폴더에서  ./.venv/bin/uvicorn main:app --reload --port 8000
시험 페이지: http://localhost:8000/docs
"""
import asyncio
import logging
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))  # 비밀 키는 backend/.env에서 읽는다

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from pydantic import BaseModel  # noqa: E402

import drops  # noqa: E402
import itunes  # noqa: E402
import library  # noqa: E402
import memo_review  # noqa: E402
import profiles  # noqa: E402
import song_table  # noqa: E402
from supabase_api import ApiError  # noqa: E402

log = logging.getLogger("uvicorn.error")
app = FastAPI(title="Dropin API", description="노래 검색, 한줄평 검수, 내 계정, 저장한 곡과 반응, 드랍")
app.include_router(profiles.router)
app.include_router(library.router)
app.include_router(drops.router)


class MemoReviewRequest(BaseModel):
    spaceId: str
    title: str
    artist: str
    memo: str


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, error: RequestValidationError):
    return JSONResponse({"error": "INVALID_INPUT"}, status_code=400)


@app.exception_handler(ApiError)
async def api_error(request: Request, error: ApiError):
    return JSONResponse({"error": error.code}, status_code=error.status)


@app.get("/api/health", summary="서버 상태 확인")
def health():
    # 키가 있는지만 알려주고 값은 내보내지 않는다
    return {"ok": True, "openaiKey": bool(os.getenv("OPENAI_API_KEY")),
            "supabase": bool(os.getenv("SUPABASE_URL") and os.getenv("SUPABASE_SECRET_KEY"))}


@app.get("/api/search", summary="노래 검색")
async def search(q: str = ""):
    term = q.strip()[:60]
    if len(term) < 2:
        return {"songs": []}
    # DB의 곡 목록을 앞에 두고 iTunes 결과를 덧붙인다. 한쪽이 실패해도 다른 쪽 결과는 보여준다
    saved, remote = await asyncio.gather(song_table.search(term), itunes.search_cached(term), return_exceptions=True)
    if isinstance(saved, BaseException):
        log.error("곡 목록 검색 실패: %r", saved)
        saved = []
    if isinstance(remote, BaseException):
        limited = isinstance(remote, itunes.RateLimitError)
        if not limited:
            log.error("노래 검색 실패: %r", remote)
        if not saved:
            return JSONResponse({"error": "RATE_LIMIT" if limited else "UPSTREAM"}, status_code=429 if limited else 502)
        remote = []
    found = {song["id"] for song in saved}
    return {"songs": saved + [song for song in remote if song["id"] not in found]}


@app.post("/api/memo-review", summary="한줄평 검수")
async def review_memo(body: MemoReviewRequest):
    status_code, result = await memo_review.review(body.spaceId, body.title, body.artist, body.memo)
    return JSONResponse(result, status_code=status_code)

"""Dropin 백엔드 (FastAPI).

실행: backend 폴더에서  ./.venv/bin/uvicorn main:app --reload --port 8000
시험 페이지: http://localhost:8000/docs
"""
import logging
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))  # 비밀 키는 backend/.env에서 읽는다

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from pydantic import BaseModel  # noqa: E402

import itunes  # noqa: E402
import memo_review  # noqa: E402

log = logging.getLogger("uvicorn.error")
app = FastAPI(title="Dropin API", description="노래 검색과 한줄평 검수")


class MemoReviewRequest(BaseModel):
    spaceId: str
    title: str
    artist: str
    memo: str


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, error: RequestValidationError):
    return JSONResponse({"error": "INVALID_INPUT"}, status_code=400)


@app.get("/api/health", summary="서버 상태 확인")
def health():
    # 키가 있는지만 알려주고 값은 내보내지 않는다
    return {"ok": True, "openaiKey": bool(os.getenv("OPENAI_API_KEY"))}


@app.get("/api/search", summary="노래 검색")
async def search(q: str = ""):
    term = q.strip()[:60]
    if len(term) < 2:
        return {"songs": []}
    try:
        return {"songs": await itunes.search_cached(term)}
    except itunes.RateLimitError:
        return JSONResponse({"error": "RATE_LIMIT"}, status_code=429)
    except Exception:
        log.exception("노래 검색 실패")
        return JSONResponse({"error": "UPSTREAM"}, status_code=502)


@app.post("/api/memo-review", summary="한줄평 검수")
async def review_memo(body: MemoReviewRequest):
    status_code, result = await memo_review.review(body.spaceId, body.title, body.artist, body.memo)
    return JSONResponse(result, status_code=status_code)

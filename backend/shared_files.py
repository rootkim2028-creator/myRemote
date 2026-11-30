"""backend 폴더 밖에 있는 파일(학교 목록, 한줄평 원칙)의 위치.

내 컴퓨터에서는 원래 파일을 읽는다. Vercel에는 backend 폴더가 따로 올라가므로,
배포할 때 vercel.json의 buildCommand가 shared/ 폴더에 복사한 것을 읽는다.
파일을 늘리면 buildCommand에도 추가한다.
"""
from pathlib import Path

BACKEND = Path(__file__).resolve().parent


def shared_file(path: str) -> Path:
    """path는 저장소 맨 위 폴더 기준 경로"""
    original = BACKEND.parent / path
    return original if original.exists() else BACKEND / "shared" / original.name

"""AI를 부르기 전에 코드로 거르는 한줄평 규칙.

화면의 web/src/lib/memo.ts, memoPolicy.ts와 같은 규칙이다. 한쪽을 바꾸면 다른 쪽도 바꾼다.
화면의 검사는 우회할 수 있어서 서버에서 다시 검사한다.
"""
import re
import unicodedata

MEMO_LIMIT = 40  # 영문·숫자·공백·기호 1칸, 한글 등 2칸

EMAIL = re.compile(r"[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+", re.IGNORECASE)
# http, www로 시작하거나 흔한 도메인 끝자리가 붙은 주소 ([^\W_]는 글자와 숫자)
LINK = re.compile(
    r"(https?://|www\.)\S|(?:[^\W_]|-)+\.(com|net|org|kr|io|me|ly|gg|shop|link|xyz|info|app|dev|tv)(?![a-z0-9])",
    re.IGNORECASE,
)
# 휴대전화·지역번호(0으로 시작), +82, 15xx·16xx·18xx 대표번호
PHONE = re.compile(
    r"(?<![0-9])(?:(?:\+82[-.\s]*|0)[0-9]{1,2}[-.\s)]*[0-9]{3,4}[-.\s]*[0-9]{4}|1[568][0-9]{2}-[0-9]{4})(?![0-9])"
)
# 직접적인 종결 표현만 바로 검사한다. 부정문과 인용은 문맥 판정에 맡긴다.
CRISIS = re.compile(r"(?:죽고|자살하고|자해하고)싶(?:습니다|어요|네요|다|어|네)(?:[.!?…~ㅠㅜㅋㅎ]+|$)")
ONLY_DENIAL = re.compile(r"(?:나는|난|저는|전)?죽고싶지않(?:아|아요|다|습니다)[.!…]*")


def memo_units(text: str) -> int:
    return sum(1 if ord(char) < 128 else 2 for char in text)


def check_memo(text: str) -> str | None:
    """링크, 전화번호, 이메일이 있으면 운영 정책 코드, 없으면 None."""
    value = unicodedata.normalize("NFKC", text).strip()  # 전각 숫자·기호도 같게 본다
    if EMAIL.search(value) or PHONE.search(value):
        return "P04"
    if LINK.search(value):
        return "P10"
    return None


def has_direct_crisis_expression(memo: str) -> bool:
    text = re.sub(r"[\s​-‍﻿]", "", unicodedata.normalize("NFKC", memo))
    return CRISIS.search(text) is not None


def is_only_denial(memo: str) -> bool:
    return ONLY_DENIAL.fullmatch(re.sub(r"\s", "", memo)) is not None

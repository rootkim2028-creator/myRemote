"""곡 검색에 쓰는 글자 다듬기. DB에 올릴 때와 검색어에 같은 규칙을 쓴다 (upload_songs.py, song_table.py).

- key: 대소문자, 띄어쓰기, 기호를 없앤 글자 ("밤 편지"="밤편지", "What If…"="what if")
- jamo: 한글을 자모로 푼 것. 아직 조합 중인 글자("좋ㅇ")도 찾는다
- initials: 한글의 첫소리만 남긴 것. "ㅈㅇㄴ"으로 "좋은 날"을 찾는다
"""
import unicodedata

CHOSEONG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
JUNGSEONG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
JONGSEONG = ["", *"ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"]
# 자판으로 두 번에 나눠 치는 모음과 받침은 나눠 둔다
PARTS = {"ㅘ": "ㅗㅏ", "ㅙ": "ㅗㅐ", "ㅚ": "ㅗㅣ", "ㅝ": "ㅜㅓ", "ㅞ": "ㅜㅔ", "ㅟ": "ㅜㅣ", "ㅢ": "ㅡㅣ",
         "ㄳ": "ㄱㅅ", "ㄵ": "ㄴㅈ", "ㄶ": "ㄴㅎ", "ㄺ": "ㄹㄱ", "ㄻ": "ㄹㅁ", "ㄼ": "ㄹㅂ", "ㄽ": "ㄹㅅ",
         "ㄾ": "ㄹㅌ", "ㄿ": "ㄹㅍ", "ㅀ": "ㄹㅎ", "ㅄ": "ㅂㅅ"}
SYLLABLE_FIRST, SYLLABLE_LAST = 0xAC00, 0xD7A3


def _is_jamo(char: str) -> bool:
    return 0x3131 <= ord(char) <= 0x318E  # 낱자모 (ㄱ, ㅏ …)


def _is_syllable(char: str) -> bool:
    return SYLLABLE_FIRST <= ord(char) <= SYLLABLE_LAST


def key(text: str) -> str:
    # 낱자모는 NFKC를 거치면 다른 문자가 되어 그대로 둔다
    text = unicodedata.normalize("NFC", text)
    normal = "".join(char if _is_jamo(char) else unicodedata.normalize("NFKC", char) for char in text)
    return "".join(char for char in normal.lower() if char.isalnum())


def jamo(text: str) -> str:
    result = []
    for char in text:
        if _is_syllable(char):
            first, rest = divmod(ord(char) - SYLLABLE_FIRST, 588)
            middle, last = divmod(rest, 28)
            for part in (CHOSEONG[first], JUNGSEONG[middle], JONGSEONG[last]):
                result.append(PARTS.get(part, part))
        else:
            result.append(PARTS.get(char, char))
    return "".join(result)


def initials(text: str) -> str:
    return "".join(CHOSEONG[(ord(char) - SYLLABLE_FIRST) // 588] if _is_syllable(char) else PARTS.get(char, char)
                   for char in text)


def is_initials(text: str) -> bool:
    """첫소리(자음)만 친 검색어인지."""
    return bool(text) and all(0x3131 <= ord(char) <= 0x314E for char in text)


def has_hangul(text: str) -> bool:
    return any(_is_jamo(char) or _is_syllable(char) for char in text)


def row_keys(title: str, artist: str, title_us: str, artist_us: str, aliases: list[str]) -> dict:
    """songs 표의 검색 칸. 칸 사이를 |로 나눠, 곡명 끝과 가수 앞이 이어져 맞는 일을 막는다."""
    fields = [key(value) for value in (title, artist, title_us, artist_us, *aliases)]
    joined = "|".join(fields) + "|"
    return {"search_key": joined, "jamo": jamo(joined), "initials": initials(joined)}

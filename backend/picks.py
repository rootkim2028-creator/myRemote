"""앨범 카드의 픽: 공간마다 지난주·이번 주·이달에 가장 많이 올린 곡.

기간은 한국 시각. 올린 횟수가 같으면 반응이 많은 곡, 그것도 같으면 최근에 올린 곡.
"""
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))


def periods(now: datetime) -> dict[str, tuple[datetime, datetime]]:
    """{기간: (시작, 끝)}. 지난주는 월~일, 이번 주는 월요일부터, 이달은 1일부터."""
    today = now.astimezone(KST).replace(hour=0, minute=0, second=0, microsecond=0)
    monday = today - timedelta(days=today.weekday())
    end = now + timedelta(minutes=5)  # 서버 사이의 작은 시각 차이를 넘긴다
    return {
        "lastWeek": (monday - timedelta(days=7), monday),
        "week": (monday, end),
        "month": (today.replace(day=1), end),
    }


def top_songs(rows: list[dict], reactions: dict[str, list[int]], now: datetime) -> dict:
    """rows: drops 표의 id, space_id, song, created_at. 결과 {공간: {기간: {song, count}}} (기록이 있는 것만)."""
    ranges = periods(now)
    tally: dict[tuple, dict] = {}
    for row in rows:
        at = datetime.fromisoformat(row["created_at"])
        for name, (start, end) in ranges.items():
            if not start <= at < end:
                continue
            entry = tally.setdefault((row["space_id"], name, row["song"]["id"]),
                                     {"song": row["song"], "count": 0, "reactions": 0, "latest": at})
            entry["count"] += 1
            entry["reactions"] += sum(reactions.get(row["id"], ()))
            entry["latest"] = max(entry["latest"], at)
    best: dict[tuple, dict] = {}
    for (space, name, _), entry in tally.items():
        rank = (entry["count"], entry["reactions"], entry["latest"])
        if (space, name) not in best or rank > best[space, name]["rank"]:
            best[space, name] = {**entry, "rank": rank}
    result: dict[str, dict] = {}
    for (space, name), entry in best.items():
        result.setdefault(space, {})[name] = {"song": entry["song"], "count": entry["count"]}
    return result

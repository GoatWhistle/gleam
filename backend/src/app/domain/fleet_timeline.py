from datetime import date, timedelta

WEEK = timedelta(days=7)
MAX_WEEKS = 12


def week_ends(first: date, last: date) -> tuple[date, ...]:
    ends: list[date] = []
    end = last
    while end >= first and len(ends) < MAX_WEEKS:
        ends.append(end)
        end -= WEEK
    return tuple(reversed(ends))

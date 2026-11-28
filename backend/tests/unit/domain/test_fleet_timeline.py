from datetime import date

from app.domain.fleet_timeline import MAX_WEEKS, week_ends


def test_weeks_end_on_the_latest_check_and_step_back_seven_days() -> None:
    ends = week_ends(date(2026, 11, 1), date(2026, 11, 22))

    assert ends == (date(2026, 11, 1), date(2026, 11, 8), date(2026, 11, 15), date(2026, 11, 22))


def test_a_long_history_keeps_only_the_latest_weeks() -> None:
    ends = week_ends(date(2025, 1, 1), date(2026, 11, 22))

    assert len(ends) == MAX_WEEKS
    assert ends[-1] == date(2026, 11, 22)


def test_a_single_day_of_checks_is_one_week() -> None:
    assert week_ends(date(2026, 11, 22), date(2026, 11, 22)) == (date(2026, 11, 22),)

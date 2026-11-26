import pytest

from app.domain.ticket import (
    Refusal,
    Urgency,
    UrgencyReason,
    asks_for_ticket,
    decide_urgency,
    needs_acknowledgement,
    refusal,
    rising,
)
from app.domain.verdict import Outcome, Verdict, VerdictWarning

CONFIDENT = Verdict(Outcome.ANOMALY, ())
NOISY = Verdict(Outcome.ANOMALY_LOW_CONFIDENCE, (VerdictWarning.NOISY_RECORDING,))


@pytest.mark.parametrize(
    ("code", "verdict", "scores", "urgency", "reasons"),
    [
        ("F02", CONFIDENT, [0.86], Urgency.HIGH, (UrgencyReason.FAILURE_RISK,)),
        ("F04", CONFIDENT, [0.73], Urgency.MEDIUM, (UrgencyReason.ROUTINE_FAULT,)),
        (
            "F01",
            CONFIDENT,
            [0.33, 0.67, 0.9],
            Urgency.HIGH,
            (UrgencyReason.ROUTINE_FAULT, UrgencyReason.RISING_SCORE),
        ),
        (
            "F14",
            NOISY,
            [0.69],
            Urgency.MEDIUM,
            (UrgencyReason.FAILURE_RISK, UrgencyReason.NOISY_RECORDING),
        ),
        (
            "F05",
            NOISY,
            [0.58, 0.77],
            Urgency.MEDIUM,
            (
                UrgencyReason.ROUTINE_FAULT,
                UrgencyReason.RISING_SCORE,
                UrgencyReason.NOISY_RECORDING,
            ),
        ),
        (
            "F04",
            NOISY,
            [0.6],
            Urgency.LOW,
            (UrgencyReason.ROUTINE_FAULT, UrgencyReason.NOISY_RECORDING),
        ),
    ],
)
def test_urgency_and_its_reasons(
    code: str,
    verdict: Verdict,
    scores: list[float],
    urgency: Urgency,
    reasons: tuple[UrgencyReason, ...],
) -> None:
    decision = decide_urgency(code, verdict, scores)

    assert decision.urgency is urgency
    assert decision.reasons == reasons


def test_low_confidence_never_reaches_high() -> None:
    assert decide_urgency("F02", NOISY, [0.5, 0.9]).urgency is Urgency.MEDIUM


def test_rise_is_measured_over_the_last_three_checks() -> None:
    assert rising([0.9, 0.1, 0.15, 0.2])
    assert not rising([0.6, 0.65])
    assert not rising([0.8])


def test_urgency_codes_match_the_maintenance_contract() -> None:
    assert [u.code for u in Urgency] == ["low", "medium", "high"]


@pytest.mark.parametrize(
    ("verdict", "found", "operations", "references", "expected"),
    [
        (None, True, 1, 1, Refusal.NO_DIAGNOSIS),
        (Verdict(Outcome.CHECK_FAILED, ()), True, 1, 1, Refusal.CHECK_FAILED),
        (Verdict(Outcome.NORMAL, ()), True, 1, 1, Refusal.NOT_ANOMALY),
        (CONFIDENT, False, 1, 1, Refusal.NO_INSTRUCTION),
        (CONFIDENT, True, 0, 1, Refusal.NO_REFERENCES),
        (CONFIDENT, True, 1, 0, Refusal.NO_REFERENCES),
        (CONFIDENT, True, 2, 1, None),
        (NOISY, True, 1, 1, None),
        (
            Verdict(
                Outcome.ANOMALY_LOW_CONFIDENCE,
                (VerdictWarning.LOW_CONFIDENCE, VerdictWarning.RECHECK_REQUIRED),
            ),
            True,
            1,
            1,
            Refusal.LOW_CONFIDENCE,
        ),
    ],
)
def test_ticket_is_allowed_only_for_an_anomaly_with_an_instruction(
    verdict: Verdict | None, found: bool, operations: int, references: int, expected: Refusal | None
) -> None:
    assert refusal(verdict, found, operations, references) is expected


def test_recheck_warning_is_not_an_urgency_reason() -> None:
    verdict = Verdict(
        Outcome.ANOMALY_LOW_CONFIDENCE,
        (VerdictWarning.LOW_CONFIDENCE, VerdictWarning.RECHECK_REQUIRED),
    )

    assert decide_urgency("F04", verdict, [0.6]).reasons == (
        UrgencyReason.ROUTINE_FAULT,
        UrgencyReason.LOW_CONFIDENCE,
    )


def test_drafts_with_warnings_need_acknowledgement() -> None:
    assert needs_acknowledgement(["routine_fault", "noisy_recording"])
    assert needs_acknowledgement(["low_confidence"])
    assert not needs_acknowledgement(["failure_risk", "rising_score"])


@pytest.mark.parametrize(
    ("text", "asks"),
    [
        ("Создай заявку на дефектовку", True),
        ("Оформи заявку", True),
        ("нужна заявка в ТОиР", True),
        ("Можно ли своим ходом перегнать машину на базу?", False),
        ("Что такое заявка на дефектовку?", False),
        ("Сделай дефектовку", False),
    ],
)
def test_only_an_explicit_request_creates_a_ticket(text: str, asks: bool) -> None:
    assert asks_for_ticket(text) is asks

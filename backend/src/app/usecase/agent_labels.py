from collections.abc import Iterable, Mapping
from datetime import datetime

STATUS = {"normal": "норма", "anomaly": "отклонение", "check_failed": "сбой записи"}
QUALITY = {"good": "чистая запись", "warning": "запись с помехами", "bad": "запись непригодна"}
OUTCOME = {
    "normal": "норма",
    "anomaly": "отклонение",
    "anomaly_low_confidence": "отклонение с низкой достоверностью",
    "check_failed": "сбой записи",
    "fault_mismatch": "расхождение с карточкой",
}
WARNING = {
    "noisy_recording": "помехи в записи",
    "low_confidence": "низкая уверенность",
    "recheck_required": "нужна повторная проверка, заявка недоступна",
}
URGENCY = {"low": "низкий", "medium": "средний", "high": "высокий"}
NOTHING = "нет"


def label(table: Mapping[str, str], code: str) -> str:
    return table.get(code, code)


def labels(table: Mapping[str, str], codes: Iterable[str]) -> str:
    return ", ".join(label(table, code) for code in codes) or NOTHING


def decimal(value: float | None) -> str:
    return NOTHING if value is None else f"{value:g}".replace(".", ",")


def day(moment: datetime) -> str:
    return f"{moment:%d.%m}"

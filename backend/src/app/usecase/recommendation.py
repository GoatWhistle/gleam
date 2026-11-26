from datetime import datetime

from app.usecase.dto import DiagnosisRecord, VehicleRecord

QUALITY = {"good": "хорошее", "warning": "с помехами", "bad": "непригодное"}


def defect_recommendation(
    vehicle: VehicleRecord, record: DiagnosisRecord, checked_at: datetime | None
) -> str:
    model = f" {vehicle.model}" if vehicle.model else ""
    when = f" от {checked_at:%d.%m.%Y}" if checked_at is not None else ""
    fault = f"{record.anomaly_title} ({record.anomaly_type})" if record.anomaly_type else "нет"
    return (
        f"Рекомендация на дефектовку. Машина {vehicle.vehicle_id} ({vehicle.make}{model}, "
        f"гаражный номер {vehicle.garage_no}), двигатель {vehicle.engine_model}. "
        f"Акустическая проверка {record.session_id}{when}: неисправность {fault}, "
        f"оценка отклонения {_number(record.anomaly_score)}, "
        f"уверенность {_number(record.confidence)}, "
        f"качество записи {QUALITY.get(record.signal_quality, record.signal_quality)}. "
        f"В руководстве на двигатель {vehicle.engine_model} нет инструкции по этой "
        "неисправности, поэтому заявка в ТОиР не отправлена. Дефектовку оформите по порядку "
        "автопарка."
    )


def mismatch_recommendation(
    vehicle: VehicleRecord, record: DiagnosisRecord, checked_at: datetime | None
) -> str:
    when = f" от {checked_at:%d.%m.%Y}" if checked_at is not None else ""
    return (
        f"Расхождение с карточкой машины. Акустическая проверка {record.session_id}{when} "
        f"указала неисправность {record.anomaly_title} ({record.anomaly_type}), но она не "
        f"бывает у двигателя {vehicle.engine_model} ({vehicle.fuel}). Это ошибка модели "
        "диагностики, а не диагноз: нормы и процедуры по этому типу не приводятся, заявка в ТОиР "
        "не оформляется. Повторите проверку или проведите дефектовку по порядку автопарка."
    )


def _number(value: float | None) -> str:
    return "нет данных" if value is None else f"{value:.2f}".replace(".", ",")

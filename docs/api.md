# API Gleam

Бэкенд FastAPI публикует спецификацию на `/openapi.json`, интерактивная документация — `/docs`. Все
методы продукта имеют префикс `/api/v1`. Ошибки приходят в одном формате `{"code", "message"}`.

## Методы

| Метод | Что делает | Ответ |
|---|---|---|
| `GET /health` | Проверка контейнера | `{"status": "ok"}` |
| `GET /vehicles` | Гараж: 50 машин заказчика, результат последней проверки и положение в парке: `fleet_status` (`normal`, `attention`, `quarantine`) и его основание `fleet_reasons` | Список машин |
| `GET /vehicles/{vehicle_id}` | Карточка: проверки по времени, переписка, текущий черновик заявки, заявки машины с типом неисправности и приоритетом | Карточка машины |
| `POST /vehicles/{vehicle_id}/checks/{session_id}/diagnosis` | Кнопка «Получить результат диагностики»: запрос в сервис диагностики и вердикт по правилам, без языковой модели, сразу | Сообщение |
| `POST /vehicles/{vehicle_id}/checks/{session_id}/explanation` | Объяснение полученного отклонения по руководству на двигатель машины. Интерфейс вызывает его сразу после вердикта | Сообщение агента |
| `POST /vehicles/{vehicle_id}/messages` | Вопрос механика агенту. Тело `{"text", "session_id"?}` | Сообщение агента |
| `POST /vehicles/{vehicle_id}/ticket-draft` | Черновик заявки на дефектовку по проверке. Тело `{"session_id"}` | `{"kind": "draft", "draft"}` или `{"kind": "refusal", "reason"}` |
| `POST /vehicles/{vehicle_id}/tickets` | Отправка показанного черновика в ТОиР. Тело `{"draft_id", "acknowledged_warning"?, "urgency"?}`: `urgency` — приоритет, выбранный механиком вместо предложенного | `{"ticket_id", "draft_id", "session_id", "anomaly_type", "urgency", "created_at"}` |

Госномер (`vehicle_id`) пишется латиницей, регистр важен: так его задаёт заказчик.

## Сообщение

| Поле | Что это |
|---|---|
| `role` | `technician` или `gleam` |
| `diagnosis` | Результат проверки по контракту заказчика и `verdict`: `outcome` (`normal`, `anomaly`, `anomaly_low_confidence`, `check_failed`, `fault_mismatch` — тип неисправности не подходит двигателю), `warnings` (`noisy_recording`, `low_confidence`, `recheck_required`), для отклонения — `risk` (`low`, `medium`, `high`, смысл как у приоритета заявки) и его основание `risk_reasons` |
| `answer` | Ответ агента по блокам: `observations`, `hypotheses`, `checks`, `repair`, `conflicts` (противоречия между страницами руководств: обе формулировки со ссылками), `limitations`; флаги `insufficient` (данных недостаточно) и `no_instruction` (в руководстве на этот двигатель нет инструкции); `unsupported_numbers` — числа ответа, которых нет в процитированных страницах |
| `citations` | Ссылки: обозначение документа, `slug`, `pdf_page` (номер страницы PDF), цитата, признак OCR |
| `tools` | Какие инструменты вызвал агент: `get_diagnosis`, `search_manual`, `create_ticket_draft` |
| `mode` | Чем собран ответ: `deepseek`, `ollama` или `none` (без языковой модели) |
| `ticket` | Результат просьбы о заявке в чате: `draft` с `draft_id` или `refusal` с причиной |

Исходы и предупреждения приходят кодами, тексты RU и EN интерфейс берёт из своих словарей.

## Черновик заявки и отказ

Черновик содержит поля заявки ТОиР из ТЗ: `anomaly_type`, `conclusion`, `urgency` (`low`, `medium`,
`high`), `operations`, `spare_parts`, `references` (`manual`, `pdf_page`). Дополнительно — `slug`
документа в каждой ссылке, по нему интерфейс открывает страницу, и `urgency_reasons`: на чём основан
приоритет (`failure_risk`, `routine_fault`, `rising_score`, `noisy_recording`, `low_confidence`).

Причины отказа: `no_diagnosis` — результат проверки ещё не получен; `check_failed` — сбой записи;
`fault_mismatch` — тип неисправности не бывает у двигателя машины, это ошибка модели диагностики;
`not_anomaly` — отклонения нет; `no_instruction` — в руководстве на двигатель машины нет инструкции
по неисправности; `no_references` — не набралось работ или ссылок.

В ТОиР уходит ровно тот черновик, который механик видел: метод отправки принимает только `draft_id`.
Ссылки уходят в ТОиР полями из ТЗ, `manual` и `pdf_page`, без `slug`. Повторная отправка того же
черновика возвращает уже созданную заявку.

## Ошибки

| HTTP | `code` | Когда |
|---|---|---|
| 404 | `not_found` | Нет машины, проверки или черновика; проверка принадлежит другой машине |
| 422 | `validation_error`, `invalid_question` | Тело не по схеме; пустой или слишком длинный вопрос |
| 409 | `warning_not_acknowledged`, `nothing_to_explain` | Предупреждение не подтверждено; объяснять нечего |
| 502 | `invalid_diagnosis` | Сервис диагностики ответил не по контракту |
| 502 | `ticket_rejected` | ТОиР отклонила заявку |
| 503 | `diagnostics_unavailable` | Сервис диагностики недоступен |
| 503 | `maintenance_unavailable` | ТОиР недоступна |
| 503 | `index_not_ready` | Индекс руководств не собран или собран другой моделью эмбеддингов |
| 503 | `embeddings_failure` | Ollama не отвечает при явном поиске по смыслу. Поиск продукта в этом случае идёт только по словам |

Вердикт приходит отдельно от объяснения, чтобы механик видел результат сразу, даже если языковая
модель отвечает долго. Объяснение без индекса возвращает `index_not_ready`, для нормы или сбоя
записи — 409 `nothing_to_explain`. Отправка заявки с предупреждением без `acknowledged_warning: true`
возвращает 409 `warning_not_acknowledged`. Черновик заявки создаётся в чате, только если механик
прямо попросил заявку.

---

<sub>[Оглавление документации](README.md) · [README проекта](../README.md)</sub>

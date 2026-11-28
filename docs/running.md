# Запуск и проверки

> Как поднять стенд из чистого клона, какие переменные он читает и как прогнать проверки. Compose
> поднимает PostgreSQL с pgvector, миграции, Ollama, заглушки заказчика Mock ML и Mock ТОиР, сервис
> речи, бэкенд и фронтенд. Данные парка и руководств уже лежат в репозитории, платные ключи для
> основного сценария не нужны.

**Читайте, если** вы запускаете стенд · **Связано:** [архитектура](architecture.md) · [API](api.md) ·
[зависимости](dependencies.md)

---

## Как запустить через Docker?

Нужны Docker и Compose v2. Из корня репозитория:

```bash
cp .env.example .env
docker buildx bake
docker compose up -d
docker compose exec backend python -m app.cli seed-fleet
docker compose exec backend python -m app.cli build-index
```

Стенд работает уже без моделей Ollama: вердикты, заявки, ответы фрагментами руководства со страницами,
поиск по словам. Поиск по смыслу и ответы языковой модели включаются после скачивания моделей
(5,9 ГБ), перезапуск не нужен:

```bash
docker compose exec ollama ollama pull bge-m3
docker compose exec ollama ollama pull qwen2.5:7b-instruct
```

`seed-fleet` загружает 50 машин и номера проверок из файла заказчика, затем запрашивает результат
каждой проверки у Mock ML. `build-index` режет тексты руководств на фрагменты и берёт их векторы из
кэша `data/manuals/embeddings/`: сборка заняла 12,6 с и не обращается к Ollama. Без кэша векторы
считает Ollama, на CPU это заняло 34 мин 43 с для 3176 фрагментов (машина разработчика,
2026-11-26). Обе команды можно повторять: `seed-fleet` не дублирует записи, `build-index` заменяет
индекс целиком.

Интерфейс: http://localhost:8080, API: http://localhost:8000, Swagger: http://localhost:8000/docs.
Образы бэкенда, фронтенда, заглушек и сервиса речи собирает `docker-bake.hcl`. Образы PostgreSQL,
dbmate и Ollama Compose скачивает сам. Первичная сборка требует сети.

Сервис речи (`speech`, порт 8003) распознаёт продиктованный вопрос моделью GigaAM и озвучивает ответ
голосами Piper. При первом запуске он скачивает модель и голоса в том `speech-models`, поэтому
тоже нужна сеть. Пока загрузка не закончилась, его `/health` отвечает 503, а бэкенд и остальной стенд
уже работают.

Без ключа DeepSeek агент работает на локальной модели Ollama (`LANGUAGE_MODEL=ollama`). На CPU
объяснение вердикта заняло 194 с, ответы на вопросы 155 и 221 с; вердикт приходит сразу. Режим `LANGUAGE_MODEL=none` отвечает без языковой модели: вердикт по правилам
и фрагменты руководства со страницами.

## Как разрабатывать без Docker?

Нужны Node.js 22.18+ или поддерживаемая более новая версия и npm.

```bash
cd frontend
npm ci
npm run dev
```

Vite печатает адрес основного сайта, обычно [localhost:5173](http://localhost:5173/). Без API доступны навигация, переключение темы и языка и экраны ошибки с повтором загрузки.

Бэкенд без Docker, из корня:

```bash
cd backend
uv sync                      # группы dev и llm; без SDK LLM: uv sync --no-group llm
uv run uvicorn app.main:create_app --factory --reload
```

## Какие переменные читает бэкенд?

В Compose адреса сервисов уже указывают на контейнеры. Любую из них можно переопределить в `.env`.

| Переменная | По умолчанию | Что задаёт |
|---|---|---|
| `DATABASE_URL` | PostgreSQL из Compose | Хранилище |
| `MOCK_ML_URL` | `http://mock-ml:8001` | Сервис диагностики. Сюда подставляется рабочий сервис «НейроДВС» |
| `MOCK_TOIR_URL` | `http://mock-toir:8002` | Система ТОиР |
| `OLLAMA_URL` | `http://ollama:11434` | Ollama для эмбеддингов и запасной модели |
| `EMBEDDING_MODEL` | `bge-m3` | Модель эмбеддингов. После смены нужен `build-index` |
| `LANGUAGE_MODEL` | `ollama` в `.env.example`, `none` без переменной | `deepseek`, `ollama`, `claude` или `none`. Для `claude` образ собирается с `LLM=true` и нужен `ANTHROPIC_API_KEY` |
| `DEEPSEEK_API_KEY` | пусто | Ключ DeepSeek, только в `.env` |
| `DEEPSEEK_MODEL` | `deepseek-flash` | Модель DeepSeek. Имя `deepseek-chat` на странице цен DeepSeek больше не указано (проверено 2026-11-26) |
| `DEEPSEEK_TIMEOUT_S` | `90` | Сколько секунд ждать ответа DeepSeek. После тайм-аута агент один раз повторяет запрос с пятью фрагментами руководства, после второго — отвечает без модели и пишет, что модель не ответила вовремя |
| `OLLAMA_CHAT_MODEL` | `qwen2.5:7b-instruct` | Запасная модель, меняется без правки кода |
| `DEEPSEEK_CA_FILE` | пусто | Дополнительный корневой сертификат для API модели, например `certs/russian_trusted_root_ca.pem` (Минцифры) для сервера с российским сертификатом. Добавляется к стандартному списку доверия только для клиента языковой модели, проверка TLS остаётся включённой |
| `RERANK_URL`, `RERANK_API_KEY` | пусто | OpenAI-совместимый API с методом `/rerank`, например `https://api-ai.mai.ru/v1`. Пока не заданы оба, поиск работает без реранкера |
| `RERANK_MODEL` | `bge-reranker-v2-m3` | Модель реранкера |
| `RERANK_CANDIDATES` | `30` | Сколько фрагментов гибридного поиска переупорядочивает реранкер; агент получает первые 8 |
| `RERANK_TIMEOUT_S`, `RERANK_CA_FILE` | `10`, пусто | Тайм-аут и дополнительный корневой сертификат, как у `DEEPSEEK_CA_FILE`. При сбое или тайм-ауте реранкера поиск отдаёт порядок гибрида |
| `SPEECH_URL` | `http://speech:8003/v1` в Compose, пусто при запуске без Compose | Адрес сервиса речи. Пустое значение убирает микрофон из поля вопроса и озвучку ответа сервером |
| `SPEECH_MODEL` | `multilingual_v2_rnnt` | Модель GigaAM. Compose передаёт одно значение и бэкенду, и сервису речи: сервис отклоняет запрос с другим именем модели |
| `SPEECH_TIMEOUT_S` | `30` | Сколько секунд ждать распознавания или озвучки. После тайм-аута или ошибки сервиса поле просит повторить или ввести вопрос текстом |
| `SPEECH_VOICES` | `ru=ru_RU-denis-medium,kk=kk_KZ-issai-high,en=en_US-ljspeech-medium` | Читает сервис речи: какой голос Piper озвучивает ответ на каком языке. Для языка без голоса сервер не озвучивает ответ |
| `VISION_URL`, `VISION_API_KEY`, `VISION_MODEL`, `VISION_CA_FILE` | пусто, пусто, `qwen3.8-27b`, пусто | Модель для описаний рисунков. Нужна только команде `describe-figures`, стенду не нужна |
| `OLLAMA_NUM_CTX` | `12288` | Окно контекста запасной модели в токенах. При 4096 Ollama молча обрезает начало промпта с правилами |
| `PAGE_IMAGE_CACHE` | `64` | Сколько картинок страниц руководств держать в памяти бэкенда. Без PDF руководств в `data/manuals` картинка страницы отвечает `manual_pdf_unavailable` |
| `LOG_LEVEL` | `INFO` | Уровень журнала бэкенда: `DEBUG`, `INFO`, `WARNING`, `ERROR`. На `INFO` видны события `explanation_generated` и `explanation_reused` |
| `FLEET_PATH`, `FAULT_TYPES_PATH`, `MANUALS_DIR` | Папки, подключённые в Compose | Реестр парка, справочник неисправностей, тексты руководств |
| `BACKEND_PORT`, `FRONTEND_PORT`, `POSTGRES_PORT`, `OLLAMA_PORT`, `MOCK_ML_PORT`, `MOCK_TOIR_PORT`, `SPEECH_PORT` | 8000, 8080, 5432, 11434, 8001, 8002, 8003 | Порты на хосте |

Неизвестное значение останавливает запуск с ошибкой, где названа переменная и допустимые значения.
`LANGUAGE_MODEL=deepseek` без `DEEPSEEK_API_KEY` останавливает запуск с ошибкой о пропущенном ключе.

## Как проверить фронтенд и презентацию?

Из корня, каждую команду отдельно:

```bash
(cd frontend && npm run verify)
(cd presentation && npm ci && npm run build)
```

Телефонные сценарии проверяет Playwright на ширине 320 и 375 px. Без `E2E_BASE_URL` он сам поднимает
сервер разработки, с ним идёт на указанный стенд. Тест пропускает к API только запросы GET, поэтому
стенд не меняет. Нужен Chromium для Playwright (`npx playwright install chromium`):

```bash
(cd frontend && E2E_BASE_URL=http://localhost:8080 npm run e2e -- e2e/mobile.spec.ts)
```

## Как проверить бэкенд?

Нужен [uv](https://docs.astral.sh/uv/). Из корня:

```bash
cd backend
uv sync
uv run ruff check .
uv run ruff format --check .
uv run mypy .
uv run pytest tests/unit
uv run pytest tests/integration
```

`tests/unit` работает без базы и сети; `tests/integration` требует локальную инфраструктуру
(PostgreSQL, запущенный стенд). `uv run pytest` запускает обе группы. Число процессов pytest-xdist
зависит от размера набора: маленький идёт в один процесс.

Тесты адаптера Claude подменяют вызов SDK и не ходят в сеть. Реальный вызов требует
`ANTHROPIC_API_KEY` и расходует оплату.

## Как проверить сервис речи?

Из корня репозитория. Первый `uv sync` скачивает PyTorch для CPU и остальные зависимости сервиса.

```bash
cd speech
uv sync --locked
uv run ruff check .
uv run mypy
uv run pytest
```

Тесты подменяют GigaAM и Piper заглушками и не скачивают модели.

## Как начать демонстрацию с чистого листа?

Переписка, черновики и номера заявок хранятся в PostgreSQL и переживают перезапуск. Перед показом их
можно очистить; парк, результаты проверок и индекс руководств останутся:

```bash
docker compose exec postgres psql -U app -d app -c "TRUNCATE tickets, ticket_drafts, messages"
docker compose restart mock-toir
```

Перезапуск заглушки ТОиР возвращает её нумерацию к `TKT-0001`.

## Что делать, если не запускается?

| Симптом | Что проверить |
|---|---|
| Порт 8080 занят | Задайте свободный `FRONTEND_PORT` в `.env` |
| Порт 8000 занят | Задайте свободный `BACKEND_PORT` в `.env` |
| Ответ `index_not_ready` | Индекс не собран или собран другой моделью: `docker compose exec backend python -m app.cli build-index` |
| Ответ `embeddings_failure` | Ollama не запущена или модель не скачана: `docker compose exec ollama ollama pull bge-m3` |
| Пустой гараж | Не выполнен `seed-fleet` |
| Диктовка отвечает `speech_unavailable` | Сервис речи ещё скачивает модель или не может её скачать: `docker compose logs speech`, затем `docker compose ps speech` |
| Ошибка состояния API | `docker compose ps backend` и `docker compose logs backend`; затем `API_UPSTREAM` |
| `ConfigError` при старте бэкенда | Значение переменной из сообщения; допустимые перечислены там же |
| `LANGUAGE_MODEL=claude needs package` | Образ собран без SDK: пересоберите с `LLM=true` |
| `No such image` при `docker compose up` | Образы не собраны: `docker buildx bake` с теми же `COMPOSE_PROJECT_NAME` и `TAG` |
| Зависимости не скачиваются | Доступ к реестрам npm и Docker во время сборки |

---

<sub>[Оглавление документации](README.md) · [README проекта](../README.md)</sub>

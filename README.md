<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner.dark.png">
    <img src="docs/readme/banner.light.png" alt="Gleam: диагностика начинается с диалога" width="880" height="200">
  </picture>
</p>

Механик автопарка выбирает машину и проверку двигателя. Gleam показывает вердикт по акустической записи, объясняет его по руководству на этот двигатель со страницами PDF и по команде механика отправляет заявку на дефектовку в ТОиР.

<p align="center">
  <!-- readme:buttons -->
  <a href="#запуск"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/cta-run.dark.png"><img src="docs/readme/cta-run.light.png" alt="Запустить локально" width="226" height="44"></picture></a>
  <a href="docs/README.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/cta-docs.dark.png"><img src="docs/readme/cta-docs.light.png" alt="Документация" width="183" height="44"></picture></a>
  <!-- /readme:buttons -->
</p>

<p align="center">
  <!-- readme:status -->
  <a href="docs/evidence.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-status-1.dark.png"><img src="docs/readme/badge-status-1.light.png" alt="поиск по руководствам: 92,5 % в первых 8" width="315" height="28"></picture></a>
  <br>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-status-2.dark.png"><img src="docs/readme/badge-status-2.light.png" alt="без платных ключей: Ollama" width="220" height="28"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-status-3.dark.png"><img src="docs/readme/badge-status-3.light.png" alt="интерфейс: RU, EN, UZ, KK, KY" width="230" height="28"></picture>
  <!-- /readme:status -->
</p>

<p align="center">
  <!-- readme:stack -->
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-stack-1.dark.png"><img src="docs/readme/badge-stack-1.light.png" alt="фронтенд: React 19" width="163" height="28"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-stack-2.dark.png"><img src="docs/readme/badge-stack-2.light.png" alt="API: FastAPI" width="112" height="28"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-stack-3.dark.png"><img src="docs/readme/badge-stack-3.light.png" alt="хранилище: PostgreSQL + pgvector" width="265" height="28"></picture>
  <br>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-stack-4.dark.png"><img src="docs/readme/badge-stack-4.light.png" alt="модель: DeepSeek, Qwen2.5 7B" width="239" height="28"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-stack-5.dark.png"><img src="docs/readme/badge-stack-5.light.png" alt="запуск: Docker Compose" width="194" height="28"></picture>
  <!-- /readme:stack -->
</p>

<p align="center"><b>Стенд:</b> <a href="https://gleam.goatwhistle.ru">gleam.goatwhistle.ru</a>, Yandex Cloud, 28.11–03.12.2026</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero.dark.png">
  <img src="docs/images/hero.light.png" alt="Рабочее место механика: гараж слева, справа объяснение отклонения F02 по руководству ЯМЗ-236М2 с отдельным блоком гипотез и подсвеченными числами без источника" width="880">
</picture>

<sub>Локальный стенд в Compose, 26.11.2026: Урал-5557-10 T792HO98, проверка S-0043, отклонение F02. Ответ написала локальная модель Qwen2.5 7B. Числа, которых нет на процитированной странице, подсвечены.</sub>

> **Заявка уходит в ТОиР, только если механик её попросил, проверка показала отклонение, а в
> руководстве на двигатель машины есть инструкция по узлу неисправности.** Это решает код до вызова
> языковой модели (`backend/src/app/domain/ticket.py`). Без инструкции механик получает текст
> рекомендации на дефектовку, а в ТОиР ничего не уходит.

## Зачем это

Модель диагностики слышит отклонение и называет тип неисправности, но не говорит, что проверять и
какой норматив у этого двигателя. В парке заказчика 50 машин с пятью моделями двигателей из четырёх
семейств, на них шесть руководств общим объёмом 1743 страницы PDF. Норматив из руководства ЯМЗ-536
неприменим к ЗМЗ-5234.10, а запись с помехами нельзя считать диагнозом.

Gleam ищет только в руководствах на двигатель выбранной машины, ссылается на страницу PDF и
убирает из ответа числа, которых нет на найденных страницах. Как это проверено — в [доказательствах](docs/evidence.md).

## Как это работает

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#ffffff","primaryTextColor":"#0b0b0d","primaryBorderColor":"#0b0b0d","secondaryColor":"#ededf0","tertiaryColor":"#f4f4f6","lineColor":"#6b6b75","textColor":"#0b0b0d","noteBkgColor":"#ededf0","noteTextColor":"#4e4e57","actorBkg":"#ffffff","actorBorder":"#0b0b0d","fontFamily":"Geologica Variable"}}}%%
flowchart LR
  A[Механик выбирает проверку] --> B[Mock ML: результат проверки]
  B --> C{Вердикт по правилам}
  C -->|сбой записи| X[Повторить запись, без выводов]
  C -->|отклонение| D[Поиск по руководству этого двигателя]
  D --> E[Агент: ответ со страницами PDF]
  E --> F{Инструкция по узлу есть?}
  F -->|нет| R[Текст рекомендации на дефектовку]
  F -->|да, механик просит заявку| G[Черновик, подтверждение, ТОиР: TKT]
```

| Механизм | Как работает | Чем проверено |
|---|---|---|
| Поиск только по руководству двигателя | PostgreSQL: полнотекстовый поиск с русской морфологией и pgvector в одном запросе, слияние RRF, фильтр по семейству двигателя в обеих частях | 40 контрольных вопросов: ни одного фрагмента чужого двигателя |
| Проверка ответа агента | Агент ищет в руководстве до любого ответа; ссылки только на выданные фрагменты, ответ без них становится «данных недостаточно»; число, которого нет на процитированной странице, получает ссылку на другую выданную страницу с ним или убирается вместе с фразой; фразы гипотез с числами убираются | `backend/tests/unit/usecase/test_agent.py` |
| Правила вердикта и заявки в коде | Исход и предупреждения, порог уверенности 0,50, приоритет и его основание, наличие инструкции, подтверждение предупреждения | `test_verdict.py`, `test_ticket.py`, сквозной тест `tests/integration/e2e/test_jury_route.py` |
| Источник виден как в книге | Ссылка «с. N» открывает картинку страницы PDF с подсвеченной цитатой; под ответом счёт чисел, сверенных со страницами; команда в описании от модели диагностики помечена и не выполняется | Подсветка найдена у 2921 из 3175 цитат; пометка стоит ровно у трёх ловушек из 195 описаний — [доказательства](docs/evidence.md) |
| Голос и другие языки | Диктовка на русском, узбекском, казахском и киргизском, распознаёт GigaAM в контейнере стенда. Агент отвечает на языке вопроса, ищет по русскому руководству. Озвучка — Piper, голоса для русского, казахского и английского | Ручная проверка на стенде: ответы по-узбекски и по-казахски с теми же нормами, что в руководстве — [ограничения](docs/limitations.md#голос-зависит-от-сервиса-речи) |

**Как назначается приоритет заявки.** Таблицы приоритетов у заказчика нет, логика наша. Базовый
приоритет — по типу неисправности: риск отказа двигателя (F02 давление масла, F03 перегрев, F08
топливоподача дизеля, F09 турбокомпрессор, F14 цепь ГРМ) — `high`, остальные — `medium`. Рост оценки
отклонения на 0,10 и больше за три последние проверки поднимает приоритет на ступень. Запись с
помехами или уверенность ниже 0,6 опускают его не выше `medium`. Значения: `high` — дефектовка до
выпуска в рейс, `medium` — на ближайшем ТО, машина под наблюдением, `low` — узел проверяют на следующей
проверке. Механик видит предложенный приоритет и его основание и может выбрать другой: в ТОиР уходит
его выбор.

Требования ТЗ по пунктам — в [карте требований](docs/requirements-map.md).

## Результаты

Метод: 40 вопросов по шести руководствам с ожидаемой страницей PDF, план с порогами зафиксирован до
прогона ([план валидации](docs/validation-plan.md)). Модель эмбеддингов `bge-m3`, 26.11.2026.

| Метрика | Gleam | Только по словам | Только по смыслу | Порог |
|---|---|---|---|---|
| Нужная страница в первых 5 фрагментах | 90 % (36 из 40) | 72,5 % | 85 % | 80 % |
| Нужная страница в первых 8 фрагментах, столько получает агент | 92,5 % (37 из 40) | 80 % | 90 % | 90 % |
| Фрагменты чужого двигателя | 0 | — | — | 0 |

Агент целиком, те же вопросы и 10 вопросов вне базы:

| Метрика | DeepSeek-V4-Flash | Локальная qwen2.5 7B | Порог |
|---|---|---|---|
| Ответ с эталонным значением и ссылкой на эталонную страницу, 25 нормативов | 100 % (25 из 25) | 44 % (11 из 25) | 80 % |
| «Данных недостаточно» на вопрос вне базы | 10 из 10 | 10 из 10 | 10 из 10 |
| Ссылки на руководство чужого двигателя, 50 ответов | 0 | 0 | 0 |
| Медиана времени ответа | 6,8 с | 2 мин | — |

Локальная модель замерялась до правок агента 26.11, DeepSeek — после.

**Где проигрываем:** без ключа API локальная модель отвечает минутами и неточно. Вопросы составила
команда, скрытые вопросы жюри могут отличаться. Поиск промахивается на трёх вопросах о давлении масла.

<details>
<summary>Как воспроизвести</summary>

```bash
cd backend
uv run python benchmarks/rag_eval.py
LANGUAGE_MODEL=deepseek uv run python benchmarks/answer_eval.py
LANGUAGE_MODEL=ollama uv run python benchmarks/answer_eval.py
uv run python benchmarks/dialog_eval.py --report benchmarks/reports/dialogs.deepseek.v3.json --concurrency 1 --code-search
LANGUAGE_MODEL=deepseek uv run python benchmarks/language_eval.py
```

Команды пишут `backend/benchmarks/reports/retrieval.json` и `answers.json`. Опубликованные прогоны
лежат там же: `answers.deepseek.json` и `answers.run1.json` (локальная модель). Нужны запущенные
PostgreSQL и Ollama и собранный индекс, см. «Запуск»; для DeepSeek — ключ и адрес API в `.env`.
`dialog_eval.py` прогоняет 100 диалогов через HTTP API запущенного стенда (по умолчанию
`localhost:8010`, адрес меняет `GLEAM_API_URL`) и сообщает, если стенд или модель недоступны.
`language_eval.py` задаёт 10 вопросов на узбекском, казахском, киргизском и хинди и пишет
`languages.deepseek.json`. Результаты прогонов 27.11 до и после правок агента — в
[доказательствах](docs/evidence.md).

</details>

## Запуск

Нужны Docker с Compose v2 и сеть для первой сборки. Руководства заказчика в репозиторий не входят:
организаторы просили не публиковать исходные PDF и извлечённые из них тексты и индексы. Перед
запуском положите шесть PDF заказчика в `data/manuals/` и извлеките из них текст —
[как пересобрать текст](data/manuals/README.md#как-пересобрать-текст). Затем из корня репозитория:

```bash
cp .env.example .env
docker buildx bake
docker compose up -d
docker compose exec ollama ollama pull bge-m3
docker compose exec backend python -m app.cli seed-fleet
docker compose exec backend python -m app.cli build-index
```

Интерфейс: http://localhost:8080, API и Swagger: http://localhost:8000/docs.

Без локальной сборки всё можно посмотреть на публичном стенде https://gleam.goatwhistle.ru: там
руководства уже загружены, работают голос и озвучка.

`seed-fleet` загружает 50 машин заказчика и результаты их проверок из Mock ML. `build-index` режет
тексты руководств на фрагменты, векторы считает `bge-m3` в Ollama: на CPU машины разработчика это
заняло 34 мин 43 с. Если в `data/manuals/embeddings/` уже есть кэш векторов, сборка из него заняла
12,6 с. Ответы локальной языковой модели включаются после скачивания `qwen2.5:7b-instruct` (4,7 ГБ),
с ключом DeepSeek она не нужна:

```bash
docker compose exec ollama ollama pull qwen2.5:7b-instruct
```

Сервис речи при первом запуске сам скачивает модель GigaAM и три голоса Piper: 1,8 ГБ по размеру
файлов в его томе на стенде 28.11.2026. Пока загрузка идёт, диктовка отвечает ошибкой, остальной
стенд работает.

<details>
<summary>Модель, разработка и проверки</summary>

По умолчанию агент работает на локальной модели (`LANGUAGE_MODEL=ollama`), платные ключи не нужны.
С ключом DeepSeek в `.env` (`LANGUAGE_MODEL=deepseek`, `DEEPSEEK_API_KEY`) ответы быстрее. Режим
`LANGUAGE_MODEL=none` отвечает без языковой модели: вердикт по правилам и фрагменты руководства со
страницами. Все переменные — в [запуске](docs/running.md).

Проверки:

```bash
cd backend && uv run ruff check . && uv run mypy . && uv run pytest tests/unit
cd backend && uv run pytest tests/integration    # нужен PostgreSQL и dbmate
cd frontend && npm ci && npm run verify
cd speech && uv sync --locked && uv run ruff check . && uv run mypy && uv run pytest
```

Прогон 28.11.2026: `npm run verify` — 36 правил, 599 тестов и сборка без ошибок; бэкенд — ruff,
mypy и 565 модульных тестов; сервис речи — ruff, mypy и 23 теста; телефонные сценарии
`frontend/e2e/mobile.spec.ts` — 7 из 7 на стенде `localhost:8080`, команда в
[запуске](docs/running.md#как-проверить-фронтенд-и-презентацию).

</details>

## Устройство

Фронтенд на React показывает гараж, парк, рабочее место механика, источники и заявку; на экране уже
48rem вкладки «Гараж» и «Парк» стоят внизу, а 3D-модель и заявка открываются листами. Бэкенд на
FastAPI разделён на правила, сценарии, хранилище и адаптеры к Mock ML, Mock ТОиР, Ollama, DeepSeek и
сервису речи. Шаблон репозитория и дизайн-система Gleam созданы командой до спринта, состав раскрыт
в зависимостях.

| Документ | Что в нём |
|---|---|
| [Архитектура](docs/architecture.md) | Слои, сервисы стенда, путь основного сценария, поиск по руководствам |
| [API](docs/api.md) | Методы, сообщение агента, черновик и отказ, коды ошибок |
| [Стоимость](docs/cost.md) | Сценарий на DeepSeek $0,0025 в пик, парк из 50 машин $0,46 в месяц, допущения |
| [Зависимости](docs/dependencies.md) | Библиотеки, модели и данные с версиями и лицензиями, включая GPL у piper-tts; наработки, созданные до спринта |
| [Глоссарий](docs/glossary.md) | Машина, проверка, вердикт, инструкция, заявка |
| [Дизайн-система](docs/design-system.md) | Токены, компоненты и анимации интерфейса |
| [Решения](docs/adr/) | Хранилище, правила в коде, расположение материалов заказчика |

## Ограничения

- **Без ключа API ответы слабые.** На DeepSeek-V4-Flash агент верно отвечает на 25 из 25 вопросов
  с нормативами, а на локальной модели — на 11 из 25, и ответ идёт минутами. Вердикт приходит сразу,
  без модели.
- **Поиск промахивается на давлении масла.** 3 из 40 контрольных вопросов, все про давление масла.
  Вопросы составила команда, скрытые вопросы жюри могут отличаться.
- **Публичный стенд на одной машине.** [gleam.goatwhistle.ru](https://gleam.goatwhistle.ru): Yandex Cloud,
  8 vCPU и 16 ГБ без GPU, ответы пишет DeepSeek. Локально без скачанных моделей поиск идёт только по
  словам: нужная страница в первых 8 фрагментах в 80 % контрольных вопросов против 92,5 %.

Все ограничения с цифрами — в [ограничениях](docs/limitations.md).

---

<sub>Хакатон «ИИ кузница», трек «Цифровой механик», 2026.</sub>

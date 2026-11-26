<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner.dark.png">
    <img src="docs/readme/banner.light.png" alt="Gleam: диагностика начинается с диалога" width="880" height="200">
  </picture>
</p>

Gleam — интерфейс для автомеханика. Каталог показывает, как выглядят автомобиль, диагностическая переписка, показания и фото узла на телефоне и большом экране.

Дизайн-система принята командой для трека «Цифровой механик» хакатона «ИИ кузница».

Основной сайт использует принятые компоненты и правила движения. В гараже открываются разделы диагностики, а фотоосмотр позволяет выделить деталь и сохранить PNG на устройство. Диагностический API находится в разработке.

<p align="center">
  <!-- readme:buttons -->
  <a href="#запуск"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/cta-run.dark.png"><img src="docs/readme/cta-run.light.png" alt="Запустить каталог" width="210" height="44"></picture></a>
  <a href="docs/design-system.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/cta-docs.dark.png"><img src="docs/readme/cta-docs.light.png" alt="Дизайн-система" width="196" height="44"></picture></a>
  <!-- /readme:buttons -->
</p>

<p align="center">
  <!-- readme:status -->
  <a href="#дизайн-система"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-status-1.dark.png"><img src="docs/readme/badge-status-1.light.png" alt="этап: дизайн-система" width="177" height="28"></picture></a>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-status-2.dark.png"><img src="docs/readme/badge-status-2.light.png" alt="интерфейс: RU и EN" width="164" height="28"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/badge-status-3.dark.png"><img src="docs/readme/badge-status-3.light.png" alt="темы: светлая и тёмная" width="188" height="28"></picture>
  <!-- /readme:status -->
</p>

## Дизайн-система

В каталоге можно изучить компоненты в светлой и тёмной теме, переключить язык, проверить состояния OBD и пройти демонстрационный сценарий: автомобиль, сканер, коды ошибок, фото узла, черновик заявки.

Все разделы доступны обычной прокруткой. Отдельный полноэкранный просмотр мобильного сценария: http://localhost:4173/prototype.

Оригинальные логотип и знак Gleam сохранены. Фавиконки, иконки приложения и изображения для ссылок адаптированы под автодиагностику.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/design-system.dark.png">
  <img src="docs/images/design-system.light.png" alt="Каталог компонентов Gleam с примером мобильного диагностического чата" width="1200">
</picture>

## Запуск

Основной React-сайт запускается отдельно от каталога.

```sh
cd frontend
npm ci
npm run dev
```

Откройте [гараж](http://localhost:5173/), [диагностику](http://localhost:5173/diagnostics) или [фотоосмотр](http://localhost:5173/inspection). Для каталога выполните команду ниже из корня репозитория.

Из корня репозитория, Node.js 22.18 или новее:

```bash
npm run design:dev
```

Каталог откроется по адресу http://localhost:4173. Зависимости устанавливать не нужно. Изменения исходников появляются в браузере автоматически. В PowerShell используйте `npm.cmd`, если запуск `npm.ps1` запрещён политикой системы.

## Проверки

```bash
cd frontend
npm ci
npx playwright install chromium
npm run verify
```

Для проверки каталога из корня: `npm run design:check`. Для браузерного прогона с запущенным каталогом: `npm run design:review`.

Фавиконки и карточки ссылок: `cd frontend && npm run brand:assets`. Шрифты и токены для материалов: `cd frontend && npm run tokens:export -- --fonts`. Изображения README: `cd presentation && npm ci && npm run readme`.

## Ограничения

Данные в каталоге демонстрационные. Прототип не подключается к OBD, Bluetooth, камере, микрофону, ИИ-сервису или учётной системе. Примеры ответов и источников показывают формат компонентов и не являются проверенными инструкциями ремонта.

Данные и состояния каталога иллюстрируют интерфейс. Материалы заказчика и их расположение описаны в [архитектурном решении](docs/adr/0001-manuals-and-customer-mocks-layout.md).

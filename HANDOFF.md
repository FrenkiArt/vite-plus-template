# Handoff сессии — vite-plus-template

## Статус одной строкой
Формы переведены на Bootstrap 6 `form-field`, включены View Transitions между страницами, добавлены вуали и модификаторы шапки, бренд с гало, область клика `.btn-close`. Всё закоммичено и запушено; `HANDOFF.md` не отслеживается.

## Git
- Проект: `D:/sites/vite-plus-template`
- Ветка: `master`
- HEAD: `23cda60 feat: migrate forms to form-field, add page transitions and header veil`
- Remote: `origin` → `https://github.com/FrenkiArt/vite-plus-template.git`
- Не отслеживается: `HANDOFF.md`
- Сборка (npx не в PATH Git Bash): `PATH="/c/nvm/v22.9.0:$HOME/AppData/Roaming/npm:$PATH" npx vp build` → exit 0.
- Страницы в `dist`: `index.html`, `catalog.html`, `contacts.html`, `product.html`, `search.html` и т.д. (без подпапок).

## Сделано (с доказательствами)
- **Вуали.** `project-tokens.scss`: `--veil-height: max(28vh, 220px)`, `--veil-top-height: 132px`. `added-styles.scss`: `.veil-bottom` (fixed, `scaleY(-1)`, градиент от `var(--bg-body)` через `color-mix(in oklch, ...)`) и `.veil-top` (плотный сверху, растворяется вниз; пользователь правил: `background-image`, 5% на втором стопе). `base.njk`: `div.veil-top` в начале `body`, `div.veil-bottom` перед скриптом. `z-index: 20` — ниже шапки (1030) и bottom-nav (1020).
- **Шапка.** `header.scss`: фон из `.header::before` перенесён в модификатор `.header--glass::before`; пользователь добавил второй модификатор `.header--veil` (просто градиентная заливка) и повесил `header--veil` на `<header>` в `header.njk`. Гало бренда: `.header .navbar-brand { filter: drop-shadow(... var(--bg-body)) ... }`.
- **`.glass-chip`** (`added-styles.scss`): полупрозрачный фон `color-mix(in oklch, var(--bg-body) 60%, transparent)`, `--radius-5`, переход, полный `var(--bg-body)` на hover/focus/focus-visible. В `header.njk` навешен на nav-link (в цикле `menu2`) и на оба телефонных `<a>` (добавлены `px-2 py-1`).
- **`.btn-close`** (`added-styles.scss`): область клика 44×44px через `::after` c `inset: calc((2.75rem - var(--btn-close-size)) / -2)`. Иконка перенесена в `::before` (mask из `--btn-close-icon`), у самой кнопки `mask-image: none; background-color: transparent` — иначе mask обрезал псевдоэлемент до 20×20.
- **Формы.** `order-drawer.njk`, `contacts.njk`, `catalog.njk`, `product.njk`: текстовые поля/textarea/select в `.form-field` с `label.form-label` (в product добавлены подписи, `id`, `name`, `autocomplete`). Чекбоксы: `contacts` и `order-drawer` — `.form-field` + `input.check` + `.form-field-content` + `label` (в `contacts` убран `checked`, добавлен `name="consent" value="1"`). `catalog`: `form.vstack.gap-3`, категория — `.form-field` + `label` + `select`, цена — `.form-field` + `span.form-label` + row, опции — внешний `.form-field` + `span.form-label` + вложенные `.form-field` (как в доках Bootstrap 6 grouped). Сверено с `node_modules/bootstrap/scss/forms/_form-field.scss`.
- **View Transitions.** Блок `@view-transition`, `#page`, `@keyframes page-in/out`, `::view-transition-old/new(page)`, `@media (prefers-reduced-motion: reduce)` перенесён из `style.scss` в `added-styles.scss`. В `base.njk` `<main id="app">` → `<main id="page">` (ссылок на `#app` в `src` не было). `style.scss` не подключён в `main.scss` (`// @import "style";`), поэтому анимации там не работают.
- **Мелочи.** `base.njk`: фавикон `/assets/svg/vite.svg` (был без `/`). `search.njk`: сверху карточка `card` с текстом «Демо-режим: поиск ещё не подключён…» (не `alert`: `//@forward "bootstrap/scss/alert";` закомментирован).
- **Пользовательские правки в том же коммите.** `custom.scss`: `--navbar-brand-margin-end: 0rem`. `header.scss`/`header.njk`: модификатор `header--veil`.
- Проверки: `npx vp build` exit 0; по `dist` проверены `.veil-*`, `.glass-chip`, `.header--glass`, `.btn-close:before/:after`, `form-field`, фавикон, демо-текст, `@view-transition` и reduced-motion в `style.css`. В браузере изменения не смотрелись.

## Открыто
- Визуально не проверено: вуали на разных страницах/темах, `header--veil` поверх контента, `glass-chip` на меню и телефоне, гало бренда, `.btn-close` (крестик и клик вокруг), формы в Drawer/контактах/каталоге/отзыве, переходы между страницами (нужен браузер с View Transitions).
- В `base.njk` остались нерабочие мета-теги кэша (`Cache-Control`, `Pragma`, `Expires`).
- В JSON-LD `base.njk` SearchAction: `/search?q={query}`, а страница — `/search/`.
- `contacts.njk`: `method="POST"`, в `order-drawer.njk`: `method="post"` — разнобой.
- `style.scss` не подключён; в нём остались `custom-rfs` и `[data-gallery]`. Старые `@import` в `main.scss` закомментированы (`breadcrumb`, `details`, `qwiz`, `shortened`, `style` и др.).
- Старые хардкод-цвета в неактивных/частично активных файлах: `details.scss`, `shortened.scss`, `sections.scss`, `stuff.scss`, `breadcrumb.scss`, `buttons.scss`, `bottom-nav.scss`, `sticky-smart.scss`, `qwiz.scss`.
- `sec-nav.njk` на мобильных не попадает в `#drawerNavbar` (в Drawer только `menu2`).
- Живой поиск не реализован; `search.njk` — заглушка с 5 карточками.
- Формы с `action="/thank-you/"` без бэкенда.
- PurgeCSS не подключён; в доках Bootstrap 6 (Optimize) он не встроен, требует safelist (`show`, `active`, `hiding`, `dialog-open`, семейства `carousel/menu/drawer/dialog/tooltip/popover/data-vc`) и ручной проверки. Для проекта опасен из-за классов из данных (`item.class`).
- Пользовательский dev-сервер мог занимать порт `5173` — не убивать.

## Дельта памяти
- В `evolution.db` / `daily_log` / Tare ничего не записывалось.
- Handoff: `D:/sites/vite-plus-template/HANDOFF.md`.

## Следующий промпт
Продолжаем работу в `D:/sites/vite-plus-template`. Сначала прочитай `HANDOFF.md` и проверь `git status` и `git log -3`. Не откатывай пользовательские правки в `header.njk`, `header.scss`, `sec-nav.njk`, `main.scss`, `custom.scss`. `npx` в Git Bash не в PATH: сборка — `PATH="/c/nvm/v22.9.0:$HOME/AppData/Roaming/npm:$PATH" npx vp build`. Быстрые задачи из открытого: убрать мета-теги кэша, выровнять SearchAction и `/search/`, `POST`/`post`, почистить `main.scss`/`style.scss`. Без явной просьбы не коммитить и не пушить.

# Handoff сессии — vite-plus-template

## Статус одной строкой
Закрыты быстрые задачи из прошлого открытого списка: убраны мета-теги кэша, выровнены `SearchAction` и `/search/`, `POST`/`post` и `GET`/`get`, почищен `main.scss`, исправлен скролл Drawer при остановленном Lenis. Всё собрано и готово к коммиту/пушу.

## Git
- Проект: `D:/sites/vite-plus-template`
- Ветка: `master`
- HEAD до коммита этой сессии: `cf2cf66 обновление.`
- Remote: `origin` → `https://github.com/FrenkiArt/vite-plus-template.git`
- `HANDOFF.md` теперь отслеживается (добавлен в `cf2cf66`).
- Сборка (npx не в PATH Git Bash): `bash -lc 'PATH="/c/nvm/v22.9.0:$HOME/AppData/Roaming/npm:$PATH" npx vp build'` → exit 0, 69 модулей.
- Страницы в `dist`: `index.html`, `catalog.html`, `contacts.html`, `product.html`, `search.html`, `about.html`, `news.html`, `article.html`, `privacy.html`, `sitemap.html`, `thank-you.html`, `403.html`, `404.html`.

## Сделано в этой сессии (с доказательствами)
- **Кэш-мета.** `src/layouts/base.njk`: удалены нерабочие `<meta http-equiv="Cache-Control|Pragma|Expires">` вместе с комментарием «Кэширование». Проверено: в `dist/index.html` мета-тегов кэша 0.
- **SearchAction.** `src/layouts/base.njk`: `"target": "{{ site.config.base_url }}/search/?q={query}"` (было `/search?q={query}`). В `dist/index.html` — `"/search/?q={query}"`.
- **Методы форм.** `src/pages/contacts.njk`: `method="POST"` → `post`; `src/pages/search.njk`: `method="GET"` → `get` (как в `search-drawer.njk`). В `dist/contacts.html` и `dist/search.html` все формы используют нижний регистр (`post` / `get`).
- **`main.scss`.** Удалены мёртвые закомментированные `//@import 'qwiz'` и `//@import 'shortened'`. `style.scss` уже удалён в `cf2cf66`, `[data-gallery]` перенесён в `added-styles.scss`. В `src/pages/index.njk` остался демо-блок `<div class="custom-rfs">Custom-rfs</div>` без стилей — не трогал.
- **Скролл Drawer + Lenis.** Причина: `my.js` на `show.bs.drawer` вызывает `lenis.stop()`, а остановленный Lenis в `onWheel` делает `preventDefault()` для `wheel`, если в `composedPath` нет элемента с `data-lenis-prevent`. Сам `.drawer-body` скроллится (`clientHeight 525`, `scrollHeight 754`, `overflow-y: auto`), но колесо отменялось (`defaultPrevented: true`). Добавлен `data-lenis-prevent` на `<dialog>`: `#drawerOrder` (`order-drawer.njk`), `#drawerNavbar` (`header.njk`), `#drawerSearch` (`search-drawer.njk`). Проверено в браузере на `http://localhost:5173/`: у `#drawerOrder` `data-lenis-prevent` есть, `wheel.defaultPrevented: false`, класс `html` — `lenis lenis-stopped dialog-open`, `scrollTop` выставляется `0 → 120`. Сборка успешна.
- **`::selection`.** `src/assets/styles/base.scss`: фон изменён с `90%` на `22%` (`color-mix(in oklch, var(--primary-base) 22%, transparent)`).
- **Правки пользователя в рабочем дереве (вошли в коммит).** `added-styles.scss`: `.btn-close.position-absolute`, `.mt--1`, `.mt--2`, `.order-drawer { align-self: flex-start }`, `.drawer-start, .drawer-end { max-width: 78% }`. `custom.scss`: `--drawer-padding-y: var(--spacer-9)`. `header.njk`: телефон `fw-medium`. `order-drawer.njk`: новая разметка Drawer (кнопка закрытия absolute, `drawer-header pb-4`, `drawer-body pt-6`, поля с подсказками, комментарий, согласие). Удалён случайный дубль поля «Комментарий» (был второй блок с тем же `id="fieldComment"`).
- `order-drawer.njk` / `contacts.njk` / `search.njk` / `base.njk` изменены точечно; пользовательские правки не откатывались.

## Открыто
- Визуально не проверено: вуали (`veil-top`, `veil-bottom`), `header--veil`, `.glass-chip`, гало бренда, `.btn-close`, формы в Drawer/контактах/каталоге/отзыве, View Transitions между страницами.
- `order-drawer.njk`: у `#fieldComment` нет `name`, у чекбокса согласия `#fieldOverheadCheck` нет `name`; `action="/thank-you/"` без бэкенда.
- `sec-nav.njk` на мобильных не попадает в `#drawerNavbar` (в Drawer только `menu2`).
- Живой поиск не реализован; `search.njk` — заглушка с 5 карточками.
- PurgeCSS не подключён; для проекта опасен из-за классов из данных (`item.class`), нужен safelist.
- `custom-rfs` в `index.njk` без CSS после удаления `style.scss`.
- Dev-сервер пользователя может занимать порт `5173` — не убивать.

## Дельта памяти
- `HANDOFF.md` обновлён.
- В `evolution.db` / `daily_log` / Tare ничего не записывалось.

## Следующий промпт
Продолжаем работу в `D:/sites/vite-plus-template`. Сначала прочитай `HANDOFF.md` и проверь `git status` и `git log -3`. Не откатывай пользовательские правки в `header.njk`, `header.scss`, `sec-nav.njk`, `main.scss`, `custom.scss`. Сборка — `bash -lc 'PATH="/c/nvm/v22.9.0:$HOME/AppData/Roaming/npm:$PATH" npx vp build'`. Без явной просьбы не коммитить и не пушить.

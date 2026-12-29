# Проект — Текущее состояние

## CSS-адаптив (обязательно)

- Пиши **mobile-first**: базовые стили относятся к мобильным, расширение — через `@media (width >= ...)` по брейкпоинтам проекта (`576px`, `768px`, `1024px`, `1280px`, `1536px`).
- Брейкпоинт-запросы вкладывай **прямо внутрь селектора** компонента/класса (co-located), а не собирай общий `@media`-блок в конце файла:

```scss
.пример {
  padding: 1rem;

  @media (width >= 1024px) {
    padding: 2rem;
  }
}
```

- Используй range-синтаксис `@media (width >= 1024px)`, не `min-width`/`max-width`.
- Внутри вложенных Sass-селекторов (`&__element`, `&:state`) медиа-запросы вкладывай в соответствующий селектор, а не выноси в общий блок.
- Общими внизу файла можно оставлять только не-брейкпоинтовые запросы, если они относятся к нескольким правилам: `@media (prefers-reduced-motion: reduce)`, `@media (hover: hover) and (pointer: fine)`, `forced-colors`, `print`.

## Bootstrap 6

- Версия зафиксирована: **6.0.0-alpha.2**.
- Официальные skills установлены в `.agents/skills`; lockfile — `skills-lock.json`.
- Bootstrap собирается из Sass в `custom.scss` через `@forward` и token maps; проектные стили подключаются в `main.scss`.
- Responsive/state классы используют prefix: `md:col-6`, `lg:d-none`, `hover:opacity-50`.
- Цвета задаются через `.theme-*`; текстовые цвета — через `.fg-*`.
- Sass source использует unprefixed CSS tokens: `--primary-base`, `--bg-body`, `--fg-body`, а не старые `--bs-*`.
- Офлайн-справка и обновление skills: `npx skills update`.
- Swiper, LightGallery и RFS — нужные пользователю зависимости, не удалять при чистке. RFS подключён в `style.scss` и используется через `@include rfs(...)`.

## Система заголовков (`custom.scss` + `typograf.scss`)

Размеры задаются единой картой `$font-sizes` в `custom.scss`; обычные заголовки и `.prose` используют одни и те же tokens. Weight, line-height и letter-spacing задаются в `typograf.scss`, без старого RFS.

| Элемент   | Size token       | Weight | line-height | letter-spacing |
| --------- | ---------------- | ------ | ----------- | -------------- |
| `h1, .h1` | `--font-size-3xl` | 300    | 1.143       | -0.045em       |
| `h2, .h2` | `--font-size-2xl` | 500    | 1.2         | -0.035em       |
| `h3, .h3` | `--font-size-xl`  | 600    | 1.25        | -0.01em        |
| `h4, .h4` | `--font-size-lg`  | 700    | 1.333       | normal         |
| `h5, .h5` | `--font-size-md`  | 700    | 1.2         | normal         |
| `h6, .h6` | `--font-size-sm`  | 700    | 1.5         | normal         |

## Вертикальный ритм

- `$spacer: 1rem`; шкала `$spacers` выведена в `custom.scss`.
- Значения `0–5` фиксированные, `6–12` fluid через `fluid.size()`: минимум 80% на `20rem`, полный размер на `80rem`.
- Paragraph margin: `var(--spacer)`; heading margin: `var(--spacer-2)`.
- Старые RFS margins и псевдоэлементный fallback для `text-box` из активной типографики удалены.

## Списки

- Обычные `ul` без класса и `ul.tight` используют длинное тире через `::marker`; classed component lists не затрагиваются.
- Между пунктами обычных списков: `1lh`; у `.tight`: `0.66lh`.
- `initTightLists(".prose")` в `my.js` автоматически добавляет `.tight`, если все пункты однострочные; класс можно задавать и вручную.

## Кнопки и инпуты

- `$input-btn-padding-y: 0.5rem`
- `$btn-padding-y: calc($input-btn-padding-y + 0.478rem)` — компенсация text-box
- Оба компонента одной высоты (~48px)

## Prose (`Bootstrap content/prose` + `prose.scss`)

- Bootstrap отвечает за базовый article-контент, `prose.scss` — за проектный ритм и attachments.
- Технический flex gap: `--content-gap: var(--spacer)` (`1rem`); оптический ритм: `--prose-flow: 1lh` относительно следующего элемента.
- Базовые margins прямых детей сброшены с специфичностью, соответствующей Bootstrap `:not([class])`.
- Обычные соседние элементы получают `margin-block-start: calc(var(--prose-flow) - var(--content-gap))`; итог равен `gap + margin = var(--prose-flow)`.
- `.attach-next` / `.attach-prev` и особые соседние пары переопределяют margin через `calc(желаемый отступ - var(--content-gap))`.
- `text-box: trim-both ex alphabetic` подключён как progressive enhancement в `typograf.scss`; старый `@supports not` fallback не используется.
- Размеры заголовков внутри `.prose` привязаны к общей `$font-sizes`.
- Русские маркеры и `.tight` описаны в разделе «Списки».
- Селекторы списков используют `ul:not([class]:not([class=""]))` / `ol:not([class]:not([class=""]))`, чтобы пустой `class=""` из шаблонов не ломал маркеры и отступы.

## Scroll-анимации (GSAP + ScrollTrigger)

- 7 эффектов: fade, slide-up, slide-left, slide-right, zoom, blur, clip-up
- Микс через `data-scroll="slide-up zoom"` (space-separated)
- Easing: `cubic-bezier(0,0,0.5,1)`
- Blur и clip-up — через proxy-объект с `onUpdate`
- `will-change` в `animation.scss`, начальные CSS-состояния

## Smart sticky header

- `position: sticky`, `transition: transform` с `cubic-bezier(0,0,0.5,1)`
- `.sticky-hidden` (translateY(-100%)), `.sticky-shadow`
- `--header-height` на `html` для anchor offset
- `sticky-smart.js` — подписка на `lenis.on("scroll")`
- `will-change: transform` **удалён** (ломает position:fixed у дочерних drawer)

## Drawer

- Нативный `<dialog class="drawer drawer-start">` внутри header.
- Ширина: `--drawer-width: 30ch` + `max-width: 89%`; на desktop `min-width: 0` у drawer/body/nav.
- При открытии → `lenis.stop()`, при закрытии → `lenis.start()` по событиям `show.bs.drawer` / `hidden.bs.drawer`.
- Анкорные ссылки: `await drawer.hide()` → `history.replaceState()` → `lenis.scrollTo(href, { userData: { isAnchor: true } })`.
- Импорт `Drawer` из `bootstrap/js/dist/drawer`; Drawer и Lenis учитывают reduced motion.

## Меню (site.json → menu2)

- `"hidden": true` — скрыть пункт
- `"class": "lg:d-none"` — кастомный класс на `<a>`
- Текущая страница: `<span class="nav-link active" aria-current="page">` вместо ссылки

## Навигация

- `src/pages/*.njk` — `{% set pageUrl = "/..." %}` для каждой страницы
- `aria-current="page"` — только при совпадении `item.url == pageUrl`

## Импорты Bootstrap JS

- `import "bootstrap/js/dist/dialog"` (side-effect, data-api)
- `import Drawer from "bootstrap/js/dist/drawer"` (default, `Drawer.getOrCreateInstance()`)
- `import ScrollSpy from "bootstrap/js/dist/scrollspy"` (default, manual `new ScrollSpy()`)
- Bootstrap 6 — ESM-only; `window.bootstrap` не существует.
- Subpath-импорты оставляем для явного ограничения bundle: Dialog + Drawer + ScrollSpy + shared deps.

## Lenis

- `autoRaf: true`, `anchors: { userData: { isAnchor: true } }`
- `lenis.on("scroll", ScrollTrigger.update)`
- `respectReducedMotion: true` по умолчанию: Lenis отключает smoothing и делает anchors мгновенными.
- GSAP scroll-анимации не инициализируются при reduced motion; CSS снимает начальные hidden-состояния.
- Без кастомного wrapper (весь body)

## Horizontal scroll + drag scroll

- `enableHorizontalScroll('.invisible-scrollbar-friendly, .invisible-scrollbar')` — wheel + Lenis совместимость
- Проверка `scrollWidth <= clientWidth` — не блокировать page scroll если нет horizontal overflow
- `e.stopPropagation()` — Lenis не перехватывает wheel на этом элементе
- `e.preventDefault()` + `behavior: 'smooth'` — плавный скролл
- `enableDragScroll` — drag-to-scroll с классом `.dragging`
- `.dragging` в HTML не ставить — `enableDragScroll` сам управляет

## Wrap-slider-nav (WIP)

- Новый враппер `.wrap-slider-nav` вокруг `<ul>` в drawer
- `overflow-auto invisible-scrollbar` на `<ul>` — горизонтальный скролл nav-меню
- Селектор для `enableHorizontalScroll` уже поддерживает `[data-xscroll]`

## Корзина (`src/assets/js/cart/` + `cart.scss`)

- Логика — модульная: `src/assets/js/cart/{index,state,storage,render,checkout,order-data,undo,events}.js`, вход `safeInit("cart", initCart)` в `init.js`. Стили — `cart.scss` (`@use "cart"` в `main.scss`).
- Связь только через `data-*`: `[data-add-to-cart]`, `[data-cart-items]`, `[data-cart-count]`, `[data-cart-total]`, `[data-cart-clear]`, `[data-cart-undo]`, `[data-cart-undo-bar]`, `[data-cart-undo-text]`, `[data-cart-badge]`, `[data-cart-summary]`, `form[data-cart-checkout]`, `[data-cart-submit]`, `[data-cart-error]`.
- Ключ хранилища `food_delivery_cart_v1`; событие `cart:change` → `{ items, count, total }`.
- Отправка заявки: команды `beginCheckout` / `completeCheckout` / `failCheckout`. Заявка уходит либо на `data-cart-endpoint` формы, либо через событие `cart:checkout` (страница отменяет его и зовёт `detail.complete()` / `detail.fail()`). Клик по кнопке статус не меняет.
- Карточка «Заявка отправлена» — `li.cart-empty.cart-sent`, живёт `SENT_TTL` 8 с.
- Отмена удаления (Undo): снимок в памяти, `UNDO_TTL` 10 с. Кнопка «Вернуть» показывает отсчёт «Вернуть · N\u202Fс» по deadline одной текстовой строкой в `setUndoButtonLabel` — без span/inline-grid внутри кнопки, чтобы подчёркивание не рвалось и не плыла базовая линия; живой отсчёт обновляет отдельный tick-колбэк, `aria-live` не спамит. Ширину под две цифры резервирует скрытый псевдоэлемент `.cart-actions::before` в той же grid-ячейке, поэтому смена `10 → 9` не сдвигает соседей. Пауза на `mouseenter`/`mouseleave` и `focusin`/`focusout`; повторное удаление заменяет активный снимок и перезапускает окно; оба таймера чистятся при отмене, истечении и `pagehide`.
- Имя кадра `cart-item-leave` менять нельзя: `render.js` ловит `animationend` по `animationName`.
- Строка `.cart-item`: зазор между зонами `0.75rem`, внутри `main` — `0.35rem`, внутри `aside` — `0.65rem`; `--cart-item-tracking: -0.04em` (плотная разрядка, наследуется).

## Маска телефона (`utils.js`)

- `initTelMasks()` использует IMask с `lazy: true`: подсказка маски появляется при вводе.
- При вставке 11 цифр с ведущей `8` или `7` она отрезается; одиночные `8`/`7` в пустом поле не попадают в код оператора, а пишутся в `el.dataset.skippedPrefix` и чистятся на `blur`.

## Числа и суммы (`format.js`)

- Один модуль `src/assets/js/format.js`: до 4 цифр без разделителя (`2220`), от 5 цифр разряды через U+202F (`15 640`), перед `₽` тот же U+202F.
- В шаблонах — фильтры `num` и `rub` (подключены в `vite.config.ts`, используют те же функции). Пример: `{{ dish.price | num }}`.
- В `data-price` пиши сырое число: корзина читает его через `Number()`.

## Анимации (`mixins/_motion.scss` + `motion.scss`)

- Генераторы кадров с параметром-именем: `kf-enter`, `kf-fade`, `kf-leave`, `kf-pulse`.
- Миксины применения: `motion-enter`, `motion-leave`, `motion-pulse`, `motion-fade`, `motion-crossfade($hidden, $scale)`, `motion-off` (для `prefers-reduced-motion`).
- Готовые классы: `.motion-enter`, `.motion-leave`, `.motion-pulse`, `.motion-fade`.
- Тайминги: `$motion-fast: 180ms`, `$motion-base: 200ms`, `$motion-slow: 340ms`, `$motion-ease: cubic-bezier(0.22, 1, 0.36, 1)`. Литералы в новом коде не писать.

## Полезные команды

| Команда    | Описание               |
| ---------- | ---------------------- |
| `vp dev`   | Сервер разработки      |
| `vp build` | Сборка продакшена      |
| `vp lint`  | Линтинг (oxlint)       |
| `vp fmt`   | Форматирование (oxfmt) |

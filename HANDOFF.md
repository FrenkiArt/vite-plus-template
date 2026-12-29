# Handoff сессии — vite-plus-template

## Статус одной строкой
Сделана корзина на ванильном JS в боковой колонке `index.njk`: состояние в localStorage, группировка по категориям, Undo, анимированный список, отправка заявки со спиннером и карточкой «Заявка отправлена», плюс общий модуль вывода чисел и универсальные анимации. 29.12.2026 из `skandiloveka-2027` перенесены свежие улучшения: пауза Undo на наведение/фокус, живой отсчёт и TTL 10 с, финальная подпись «Вернуть» одной текстовой строкой с резервом ширины через `.cart-actions::before`, выравнивание отступа строки корзины, новая маска телефона, правки списков и якорей, `viewport-fit=cover`. Всё собирается.

## Git
- Проект: `D:/sites/vite-plus-template`, ветка `master`
- HEAD перед коммитом этой сессии: `1b9b844 feat: add cart with undo, checkout states and shared formatting`
- Remote: `origin` → `https://github.com/FrenkiArt/vite-plus-template.git`
- Коммиты этой сессии: `4052051..1b9b844` (корзина, формат чисел, анимации, документация) и следующий коммит с прозрачной дорожкой скроллбара `.aside-scroll`. Оба запушены в `origin/master`.
- Работа прошлой сессии (cookie-баннер, `bottom-nav-offset`, автофокус в drawer/dialog) уже в коммите `4052051`; её описание заменено этим файлом, детали — в `git show 4052051`.
- Что вошло в коммиты: изменены `src/assets/js/my.js`, `src/assets/styles/{main,added-styles,buttons,links,mixins/_index}.scss`, `src/pages/{index,article,catalog,product}.njk`, `vite.config.ts`; новые файлы — `src/assets/js/{cart,format,product-gallery}.js`, `src/assets/styles/{cart,motion,product-gallery}.scss`, `src/assets/styles/mixins/_motion.scss`, `src/components/card-dish.njk`.
- Сборка: `export PATH="/c/nvm/v22.9.0:$HOME/AppData/Roaming/npm:$PATH" && cd /d/sites/vite-plus-template && npx vp build` → exit 0.
- Dev-сервер пользователя на `http://localhost:5173/` — не убивать.

## Корзина (`src/assets/js/cart/`)
- Модули `index.js`, `state.js`, `storage.js`, `render.js`, `checkout.js`, `order-data.js`, `undo.js`, `events.js`; namespace-атрибуты: `[data-add-to-cart]` (`data-id/title/category/price`), `[data-cart-items]`, `[data-cart-count]`, `[data-cart-total]`, `[data-cart-clear]`, `[data-cart-undo]`, `[data-cart-undo-bar]`, `[data-cart-badge]`, `[data-cart-summary]`, `form[data-cart-checkout]`, `[data-cart-submit]`, `[data-cart-error]`.
- Вход: `safeInit("cart", initCart)` в `my.js`. Ключ хранилища `food_delivery_cart_v1`, событие `cart:change` с `detail = { items, count, total }`.
- Публичные функции: `getCartItems`, `getCartTotals`, `addItem`, `changeQty`, `removeItem`, `clearCart`, `resetCart`, `restoreUndo`, `beginCheckout`, `completeCheckout`, `failCheckout`.
- Undo: снимок только в памяти, TTL 10 с; кнопка «Вернуть» показывает живой отсчёт «Вернуть · N\u202Fс» от deadline одной текстовой строкой в `setUndoButtonLabel` — без span/inline-grid, чтобы подчёркивание не рвалось и не плыла базовая линия; подпись обновляется отдельным тиком без перерисовки корзины и без спама в `aria-live`. Ширину под две цифры резервирует скрытый псевдоэлемент `.cart-actions::before` в той же grid-ячейке, поэтому смена 10 → 9 не сдвигает соседей. Таймер встаёт на паузу при наведении курсора (`mouseenter`/`mouseleave`) или фокусе (`focusin`/`focusout`) на `[data-cart-undo]` и возобновляется с остатка после ухода; повторное удаление заменяет активный снимок и перезапускает окно. Любое ручное изменение корзины снимает снимок и оба таймера. `removeItem` уменьшает количество на 1, позиция исчезает при qty 1.
- Отрисовка: инкрементальный дифф по `data-cart-id`; уход строки — `is-leaving` + `animationend` по `animationName === "cart-item-leave"` (ловит `render.js`) и страховочный таймер 520 мс.
- Группировка по категориям: `li.cart-group` с заголовком; группа уходит анимацией, когда в ней нет живых строк.
- Пустое состояние: `li.cart-empty` со значком. Вид карточки задаёт `emptyKind` (`empty` | `sent`).

## Отправка заявки
- Статус `checkoutStatus`: `idle | sending | sent | error`. Клик по кнопке статус не меняет.
- `beginCheckout(form)` — спиннер (`is-loading`, `aria-busy`, `disabled`), очистка текста ошибки.
- `completeCheckout({form})` — сброс корзины, карточка «Заявка отправлена» (`li.cart-empty.cart-sent`), через `SENT_TTL = 8000` мс возврат к обычной заглушке. Любое изменение корзины снимает карточку сразу.
- `failCheckout({form, message})` — корзина остаётся, кнопка снова активна, текст в `[data-cart-error]`.
- Куда уходит заявка:
  1. `data-cart-endpoint="URL"` у формы — модуль сам делает `fetch` POST (FormData) и вызывает `completeCheckout` / `failCheckout`;
  2. иначе — событие `cart:checkout` (cancelable) с `detail = { form, payload, complete, fail }`. Страница отменяет событие и решает сама;
  3. если никто не отменил — заявка не отправляется, в `[data-cart-error]` текст «Отправка не настроена…», в консоль `console.warn`.
- Спиннер: `.cart-submit` + `.cart-submit__label` (`opacity: 0` при `is-loading`, ширину держит текст), кольцо `@keyframes cart-submit-spin`.

## Числа и суммы (`src/assets/js/format.js`)
- Правила: до 4 цифр без разделителя (`2220`), от 5 цифр разряды через тонкий неразрывный пробел U+202F (`15 640`), перед `₽` тот же U+202F.
- Экспорт: `THIN_SPACE`, `CURRENCY`, `formatNumber(value)`, `formatPrice(value, currency)`.
- В шаблонах Nunjucks те же правила через фильтры `num` и `rub` (подключены в `vite.config.ts`, берут функции из `format.js`). `card-dish.njk` уже на `{{ dish.price | num }}`; в `data-price` остаётся сырое число.
- Ещё не переведены на фильтр захардкоженные цены: `article.njk`, `catalog.njk`, `product.njk`.

## Анимации (универсальные)
- `src/assets/styles/mixins/_motion.scss`: переменные `$motion-fast/base/slow`, `$motion-ease`, генераторы кадров `kf-enter`, `kf-fade`, `kf-leave`, `kf-pulse` (принимают имя кадра), миксины применения `motion-enter`, `motion-leave`, `motion-pulse`, `motion-fade`, `motion-off`, `motion-crossfade($hidden, $scale)`.
- `src/assets/styles/motion.scss`: готовые кадры `motion-enter/leave/pulse/fade` и классы `.motion-enter`, `.motion-leave`, `.motion-pulse`, `.motion-fade` + отключение при `prefers-reduced-motion`.
- `cart.scss` собирает свои кадры этими миксинами. Имена (`cart-item-leave` и др.) менять нельзя: `cart.js` ловит `animationend` по `animationName`.
- Вывод: `translateX(8px)` сжимается в `translate(8px)` — результат тот же.

## Корзина: вёрстка и стили
- `cart.scss`, строка `.cart-item`: `display:flex; flex-wrap:nowrap; justify-content:space-between; gap:0.75rem` (зазор между зонами), `--cart-item-tracking: -0.04em` + `letter-spacing` (наследуется на название, количество, сумму).
- `.cart-item-main`: `flex: 1 1 auto; min-width: 0; overflow: hidden; gap: 0.35rem`. `.cart-item-title`: ellipsis. `.cart-item-qty`: `flex: 0 0 auto`.
- `.cart-item-aside`: `flex: 0 0 auto; white-space: nowrap; gap: 0.65rem`. `.cart-item-sum`: `tabular-nums`, `text-align: right`.
- Кнопки «Очистить»/«Вернуть» — одна grid-ячейка `.cart-actions`, скрытие через `visibility`/`opacity`, без `display: none`; ширину под «Вернуть · 10 с» резервирует скрытый `.cart-actions::before`.
- Строка `.cart-item` на `@media (width >= 1024px)`: `padding: 0.5em 0.5em 0em 0.25em; margin-left: -0.25em`.
- `.cart-sent__icon` — акцент `var(--primary-base)`; `[data-cart-error].is-hidden` — `display: none`.
- `.aside-scroll` (в `added-styles.scss`): `scrollbar-color` с прозрачной дорожкой + `::-webkit-scrollbar-track { background: transparent }`; ползунок остаётся цветным. Фон дорожки глобально красит `*` в `base.scss`, поэтому правило точечное.
- `buttons.scss`: `.btn-link` с полупрозрачным подчёркиванием, `.btn-text`, `.btn-hit::before { inset: -0.5em }`.
- `product-gallery.scss`: squircle `$k: 1.855`, кнопка «+» 2.25rem; разметка карточки — `src/components/card-dish.njk` (0–4 фото, метки Halal / Острое, `data-*` для корзины).
- Данные блюд — массив в `index.njk`: 14 позиций (8 суши-бургеров `sb-*`, 6 роллов `roll-*`), `halal: true` у всех, `spicy: true` у четырёх.

## Проверено в браузере (собранный `dist`, локальный http.server)
- Клик по «+»: бейдж `2`, одна строка, форма заказа видна.
- `submit` без endpoint и без обработчика: корзина цела, кнопка активна, текст «Отправка не настроена…».
- `submit` с обработчиком `cart:checkout`: во время запроса `is-loading`, `disabled`, `aria-busy="true"`; после `complete()` — карточка `kind=sent` («Заявка отправлена»), бейдж `0`, форма скрыта, телефон очищен.
- Через 8.5 с карточка сама вернулась к `kind=empty`.
- Сумма 760 × 20 = `15 200 ₽`: U+202F между разрядами и перед `₽`. Четырёхзначные без разделителя.
- Шрифт 15px, `letter-spacing` −0.6px (= −4%) на `.cart-item`, `.cart-item-title`, `.cart-item-qty`, `.cart-item-sum`.
- Окно 1280×620, 14 товаров: `.aside-scroll` прокручивается (842 при 469), ширина полосы 11px, `scrollbar-color` с прозрачной дорожкой, `trackBg = rgba(0,0,0,0)`.

## Открыто
- Реальный бэкенд не подключён: у формы нет `data-cart-endpoint`, обработчика `cart:checkout` нет. Без них кнопка «Отправить заявку» даёт текст «Отправка не настроена…».
- Анимаций и внешнего вида карточки «Заявка отправлена» и спиннера глазами не оценивал — проверены только DOM, классы, `aria-busy`, вычисленный `letter-spacing`.
- Смена карточки `empty` → `sent` и обратно идёт без cross-fade: старый узел удаляется, новый входит с `is-entering`.
- Захардкоженные цены в `article.njk`, `catalog.njk`, `product.njk` не переведены на фильтр `rub`.
- На 320/390px есть pre-existing горизонтальный overflow страницы — не чинили.
- Визуально не проверены: карточки блюд с 0–4 фото, метки Halal/Острое, toast/Undo-баннер, `product-gallery`, формы в Drawer/контактах/каталоге.
- Сборка `npx vp build` проходит, но `vp lint` / `vp fmt` в этой сессии не запускал.
- Скроллбар `.aside-scroll` глазами не смотрел: проверены вычисленные стили и факт прокрутки.

## Дельта памяти
- Обновлён `HANDOFF.md`; в `AGENTS.md` добавлены разделы про корзину, числа и анимации.
- В `evolution.db` / `daily_log` / Tare ничего не записывалось.

## Следующий промпт
Продолжаем работу в `D:/sites/vite-plus-template`. Сначала прочитай `HANDOFF.md`, проверь `git status` и `git log -5`. Не откатывай пользовательские правки (`header.njk`, `header.scss`, `sec-nav.njk`, `main.scss`, `custom.scss`, `order-drawer.njk`). Сборка — `export PATH="/c/nvm/v22.9.0:$HOME/AppData/Roaming/npm:$PATH" && cd /d/sites/vite-plus-template && npx vp build`. Dev-сервер на `5173` не убивать. Без явной просьбы не коммитить и не пушить. Следующая задача: подключить реальную отправку заявки (`data-cart-endpoint` или обработчик `cart:checkout`).

// Корзина на чистом JS: состояние в localStorage, разметка через data-атрибуты.
// Разметка связывается с логикой так:
//
//   [data-add-to-cart]            кнопка добавления товара (data-id, data-title,
//                                 data-category, data-price)
//   [data-cart-items]             контейнер списка товаров (может быть один или несколько)
//   [data-cart-count]             элемент с суммарным количеством штук
//   [data-cart-total]             элемент с суммой без знака валюты
//   [data-cart-clear]             кнопка «Очистить»
//   [data-cart-id]                строка товара внутри списка (data-cart-id="<id>")
//   [data-cart-action]            кнопки строки: inc | dec | remove (inc/dec — опционально)
//   [data-cart-undo-bar]          скрытый статус отмены для скринридеров
//   [data-cart-undo-text]         текст в баннере отмены
//   [data-cart-undo]              кнопка «Вернуть»
//   form[data-cart-checkout]      форма заказа (submit перехватывается)
//   [data-cart-submit]            кнопка отправки: спиннер на время запроса
//   [data-cart-error]             место для текста ошибки отправки
//   form[data-cart-endpoint]      URL, куда уходит POST с заявкой
//
// Отправка заявки: статус меняется только отдельными командами, не по клику.
//   beginCheckout(form)           старт: спиннер в кнопке, форма заблокирована
//   completeCheckout({form})      успех: сброс корзины и карточка «Заявка отправлена»
//                                 (живёт SENT_TTL мс, потом обычная заглушка)
//   failCheckout({form,message})  ошибка: корзина как была, форму можно отправить снова
// Без data-cart-endpoint модуль шлёт событие cart:checkout (cancelable). Страница
// отменяет его, отправляет заявку сама и потом зовёт completeCheckout/failCheckout.
//
// Отмена действия (Undo):
//   перед clearCart() и removeItem() сохраняется снимок корзины. Баннер с кнопкой
//   «Вернуть» живёт UNDO_TTL мс. Любое ручное изменение корзины (+ / − / новый товар)
//   отменяет снимок и прячет баннер: восстановление всегда заменяет текущий список
//   прежним, поэтому после ручных правок «Вернуть» не показываем, чтобы не путать.
//   Снимок хранится только в памяти и не пишется в ключ localStorage корзины.
//
// О корзине можно узнать из других скриптов:
//   document.addEventListener("cart:change", (event) => console.log(event.detail));
//   event.detail = { items, count, total }

import { CURRENCY, THIN_SPACE, formatNumber, formatPrice } from "./format.js";

const STORAGE_KEY = "food_delivery_cart_v1";
const CHANGE_EVENT = "cart:change";
const DEFAULT_CATEGORY = "Другое";

// Окно отмены и автоскрытие баннера — 6 секунд.
const UNDO_TTL = 6000;
const UNDO_MESSAGES = {
  clear: "Корзина очищена",
  remove: "Товар удалён",
};

// Сколько карточка «Заявка отправлена» держится на месте, мс.
const SENT_TTL = 8000;
const CHECKOUT_ERROR_DEFAULT = "Не удалось отправить заявку. Попробуйте ещё раз.";

// Единственный источник правды. Map хранит порядок добавления товаров.
const state = {
  items: new Map(), // id -> { id, title, category, price, qty }
};

// Последний снимок корзины для отмены: { items, reason, expiresAt } | null.
let undoSnapshot = null;
let undoTimer = null;

// Состояние отправки заявки: idle | sending | sent | error.
let checkoutStatus = "idle";
// Вид карточки в пустом списке: empty | sent.
let emptyKind = "empty";
let sentTimer = null;

// Анимации списка: id строк, которые сейчас уходят из DOM, и функции отмены
// выхода (по id). Нужны, чтобы быстрые клики не плодили дубли в DOM.
const leavingIds = new Set();
const leaveCleanups = new Map();

let initialized = false;

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// --- Хранилище -------------------------------------------------------------

// Приводит сырые данные (из localStorage или из разметки) к предсказуемому виду.
function normalizeItem(raw) {
  const id = raw?.id == null ? "" : String(raw.id).trim();
  const qty = Math.floor(Number(raw?.qty));
  if (!id || !(qty > 0)) return null;

  return {
    id,
    title: String(raw.title ?? "Без названия").trim() || "Без названия",
    category:
      String(raw.category ?? DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY,
    price: Math.max(0, Number(raw.price) || 0),
    qty,
  };
}

function loadCart() {
  state.items.clear();

  let list;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    list = JSON.parse(raw);
  } catch {
    // Битые данные или недоступный localStorage — начинаем с пустой корзины.
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // localStorage недоступен: корзина будет работать только в памяти.
    }
    return;
  }

  if (!Array.isArray(list)) return;

  for (const rawItem of list) {
    const item = normalizeItem(rawItem);
    if (item) state.items.set(item.id, item);
  }
}

function saveCart() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(Array.from(state.items.values())),
    );
  } catch {
    // localStorage недоступен или переполнен: состояние остаётся в памяти.
  }
}

// --- Состояние -------------------------------------------------------------

export function getCartItems() {
  return Array.from(state.items.values()).map((item) => ({ ...item }));
}

export function getCartTotals() {
  let count = 0;
  let total = 0;
  for (const item of state.items.values()) {
    count += item.qty;
    total += item.price * item.qty;
  }
  return { count, total };
}

export function addItem(product) {
  const id = product?.id == null ? "" : String(product.id).trim();
  if (!id) return;

  const prev = state.items.get(id);
  const next = normalizeItem({
    ...product,
    id,
    qty: (prev?.qty ?? 0) + 1,
  });
  if (!next) return;

  // Ручное изменение корзины: старый снимок отмены больше не актуален.
  cancelUndo();
  state.items.set(id, next);
  sync();
}

export function changeQty(id, delta) {
  const key = String(id);
  const item = state.items.get(key);
  if (!item) return;

  cancelUndo();

  const nextQty = item.qty + delta;
  if (nextQty <= 0) {
    state.items.delete(key);
  } else {
    item.qty = nextQty;
  }
  sync();
}

// Удаляет одну штуку товара; позиция исчезает, когда штук не осталось.
export function removeItem(id) {
  const key = String(id);
  const item = state.items.get(key);
  if (!item) return;

  const wholeItemRemoved = item.qty <= 1;
  saveUndo("remove", wholeItemRemoved ? "Товар удалён" : "Удалена одна штука");

  if (wholeItemRemoved) {
    state.items.delete(key);
  } else {
    item.qty -= 1;
  }
  sync();
}

export function clearCart() {
  // Пустая корзина: ни снимка, ни баннера «Вернуть».
  if (state.items.size === 0) return;

  saveUndo("clear");
  state.items.clear();
  sync();
}

// Полный сброс без возможности отмены: вызывать при успешной отправке заказа.
export function resetCart() {
  cancelUndo();
  state.items.clear();
  sync();
}

function dispatchChange() {
  document.dispatchEvent(
    new CustomEvent(CHANGE_EVENT, {
      detail: { items: getCartItems(), ...getCartTotals() },
    }),
  );
}

function sync() {
  // Ручное изменение корзины (или сброс) возвращает обычную заглушку.
  hideSentCard();
  saveCart();
  renderCart();
  dispatchChange();
}

// --- Отмена действия (Undo) ------------------------------------------------

// Сохраняет копию корзины перед деструктивным действием и запускает таймер окна отмены.
function saveUndo(reason, message) {
  undoSnapshot = {
    items: getCartItems(), // глубокая копия позиций, мутации state на неё не влияют
    reason,
    message: message || UNDO_MESSAGES[reason] || UNDO_MESSAGES.clear,
    expiresAt: Date.now() + UNDO_TTL,
  };

  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    undoTimer = null;
    undoSnapshot = null;
    renderCart();
  }, UNDO_TTL);
}

// Сбрасывает снимок и таймер.
function cancelUndo() {
  clearTimeout(undoTimer);
  undoTimer = null;
  undoSnapshot = null;
}

// Возвращает корзину из последнего снимка (замена текущего списка прежним).
export function restoreUndo() {
  const snapshot = undoSnapshot;

  if (
    snapshot &&
    Array.isArray(snapshot.items) &&
    Date.now() < snapshot.expiresAt
  ) {
    const restored = new Map();
    for (const rawItem of snapshot.items) {
      // Та же валидация, что при загрузке из localStorage.
      const item = normalizeItem(rawItem);
      if (item) restored.set(item.id, item);
    }

    cancelUndo();
    state.items.clear();
    for (const [id, item] of restored) {
      state.items.set(id, item);
    }
    sync();
    return;
  }

  // Снимок устарел или битый: просто убираем баннер.
  cancelUndo();
  renderCart();
}

// --- Отрисовка -------------------------------------------------------------

function createIconButton(action, pathData, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn-text theme-secondary btn-remove btn-press";
  button.dataset.cartAction = action;
  button.setAttribute("aria-label", label);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pathData);

  svg.append(path);
  button.append(svg);
  return button;
}

const ICON_PATHS = {
  remove: "M3.5 3.5l9 9M12.5 3.5l-9 9",
};

// Между «×» и числом — неразрывный пробел, между числом и «шт» — тонкий.
function getQtyText(qty) {
  //return `×\u00A0${qty}${THIN_SPACE}шт`;
  return `×${THIN_SPACE}${qty}`;
}

// Заполняет сумму строки: число + тонкий пробел + знак рубля.
function fillSum(sumEl, item) {
  sumEl.title = `Цена за штуку: ${formatPrice(item.price)}`;

  const currency = document.createElement("span");
  currency.className = "fg-4";
  currency.textContent = CURRENCY;

  sumEl.replaceChildren(
    `${formatNumber(item.price * item.qty)}${THIN_SPACE}`,
    currency,
  );
}

function createItemRow(item) {
  const row = document.createElement("div");
  row.className = "cart-item";
  row.dataset.cartId = item.id;

  // Левая зона: название обрезается многоточием, количество всегда рядом с ним.
  const main = document.createElement("div");
  main.className = "cart-item-main";

  const name = document.createElement("span");
  name.className = "cart-item-title";
  name.title = item.title;
  name.textContent = item.title;

  // Кнопки «−» и «+» в разметке не выводятся, но обработчик data-cart-action
  // (inc/dec) и changeQty() оставлены: их можно включить на другой странице.
  const qty = document.createElement("span");
  qty.className = "cart-item-qty fg-4";
  qty.textContent = getQtyText(item.qty);

  main.append(name, qty);

  // Правая зона: сумма и кнопка удаления прижаты к правому краю.
  const aside = document.createElement("div");
  aside.className = "cart-item-aside";

  const sum = document.createElement("span");
  sum.className = "cart-item-sum";
  fillSum(sum, item);

  const remove = createIconButton(
    "remove",
    ICON_PATHS.remove,
    `Удалить одну штуку: ${item.title}`,
  );

  aside.append(sum, remove);
  row.append(main, aside);
  return row;
}

// Разметка пустого состояния: статичная, без пользовательских данных.
const EMPTY_STATE_HTML = `
  <svg class="cart-empty__icon" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M6 7h12l1 13H5L6 7z"/>
    <path d="M9 7a3 3 0 0 1 6 0"/>
    <path d="M9.5 12.5c1.2.8 3.8.8 5 0"/>
  </svg>
  <div class="cart-empty__title">Корзина пока пуста</div>
  <div class="cart-empty__hint">Нажмите «+» на карточке блюда, чтобы собрать заказ</div>
`;

const SENT_STATE_HTML = `
  <svg class="cart-empty__icon cart-sent__icon" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/>
    <path d="M8 12.5l2.5 2.5L16 9.5"/>
  </svg>
  <div class="cart-empty__title">Заявка отправлена</div>
  <div class="cart-empty__hint">Скоро свяжемся по телефону, чтобы подтвердить заказ</div>
`;

// Карточка в пустом списке: обычная заглушка или подтверждение отправки.
function createEmptyCard(kind = emptyKind) {
  const li = document.createElement("li");
  li.className = kind === "sent" ? "cart-empty cart-sent" : "cart-empty";
  li.dataset.cartEmptyKind = kind;
  li.innerHTML = kind === "sent" ? SENT_STATE_HTML : EMPTY_STATE_HTML;
  return li;
}

// --- Анимированное обновление списка ---------------------------------------

// Лёгкий микро-отклик на изменение количества/суммы (перезапуск CSS-анимации).
function pulseElement(el) {
  if (prefersReducedMotion()) return;
  el.classList.remove("is-updated");
  void el.offsetWidth; // reflow, чтобы анимация запустилась заново
  el.classList.add("is-updated");
}

// Обновляет существующую строку без пересоздания узла.
function updateRow(row, item) {
  const qtyEl = row.querySelector(".cart-item-qty");
  const nextQtyText = getQtyText(item.qty);
  if (qtyEl && qtyEl.textContent !== nextQtyText) {
    qtyEl.textContent = nextQtyText;
    pulseElement(qtyEl);
  }

  const sumEl = row.querySelector(".cart-item-sum");
  const nextSumText = `${formatNumber(item.price * item.qty)}${THIN_SPACE}${CURRENCY}`;
  if (sumEl && sumEl.textContent !== nextSumText) {
    fillSum(sumEl, item);
    pulseElement(sumEl);
  }
}

function createGroup(category) {
  const groupEl = document.createElement("li");
  groupEl.className = "cart-group vstack gap-1";
  groupEl.dataset.cartGroup = category;

  const titleEl = document.createElement("h6");
  titleEl.className = "h6 mb-0 fw-bold";
  titleEl.textContent = category;
  groupEl.append(titleEl);

  return groupEl;
}

// Та же логика для элементов интерфейса: пустое состояние появляется, только
// когда в state нет товаров и в DOM не осталось уходящих строк или групп.
function syncEmptyState(container) {
  const card = container.querySelector(":scope > .cart-empty");
  const hasRows = Boolean(container.querySelector(".cart-item"));
  const hasLeavingGroup = Boolean(
    container.querySelector(":scope > .cart-group.is-leaving"),
  );

  if (state.items.size === 0 && !hasRows && !hasLeavingGroup) {
    if (!card) {
      const el = createEmptyCard();
      if (!prefersReducedMotion()) el.classList.add("is-entering");
      container.append(el);
    } else if (card.dataset.cartEmptyKind !== emptyKind) {
      // Статус сменился (пусто → «отправлено»): меняем карточку на месте.
      const next = createEmptyCard();
      if (!prefersReducedMotion()) next.classList.add("is-entering");
      card.replaceWith(next);
    }
  } else if (card && (state.items.size > 0 || hasRows)) {
    card.remove();
  }
}

// Запускает выход заголовка категории одновременно с уходящими строками.
// Схлопывание высоты делает сам заголовок, поэтому строки не обрезаются.
function startGroupLeave(groupEl) {
  if (groupEl.classList.contains("is-leaving")) return;
  if (prefersReducedMotion()) return;
  groupEl.classList.add("is-leaving");
}

// Убирает группу категории, когда в ней не осталось строк (строки к этому
// моменту уже завершили свою анимацию выхода).
function cleanupGroup(group, container) {
  if (!group || !group.isConnected) return;
  if (group.querySelector(".cart-item")) return;
  group.remove();
  syncEmptyState(container);
}

// Отменяет готовящийся выход строки (товар вернули, пока она исчезала).
function cancelLeave(id) {
  const cancel = leaveCleanups.get(id);
  if (cancel) cancel();
  leaveCleanups.delete(id);
  leavingIds.delete(id);
}

// Запускает анимацию выхода строки. Узел удаляется только после animationend
// или таймера-страховки (если вкладка ушла в фон и событие не пришло).
function startLeave(row, id, container) {
  if (leavingIds.has(id)) return;
  leavingIds.add(id);

  const group = row.closest(".cart-group");
  let finished = false;
  let timer = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    row.removeEventListener("animationend", onAnimationEnd);
    leaveCleanups.delete(id);
    leavingIds.delete(id);
    row.remove();
    cleanupGroup(group, container);
    syncEmptyState(container);
  };

  const onAnimationEnd = (event) => {
    if (event.target !== row || event.animationName !== "cart-item-leave") {
      return;
    }
    finish();
  };

  leaveCleanups.set(id, () => {
    finished = true;
    clearTimeout(timer);
    row.removeEventListener("animationend", onAnimationEnd);
  });

  if (prefersReducedMotion()) {
    finish();
    return;
  }

  row.classList.add("is-leaving");
  row.addEventListener("animationend", onAnimationEnd);
  // Страховка: анимация 340ms, таймер с запасом.
  timer = setTimeout(finish, 520);
}

// Синхронизирует DOM одного контейнера с актуальным списком items:
// существующие строки обновляются на месте, новые входят с анимацией,
// пропавшие уходят с анимацией и удаляются после её завершения.
function renderItemsInto(container, items) {
  const currentIds = new Set(items.map((item) => item.id));

  // 1. Разбираемся с уже существующими строками.
  for (const row of Array.from(container.querySelectorAll(".cart-item"))) {
    const id = row.dataset.cartId;
    if (!id) continue;

    if (currentIds.has(id)) {
      // Товар вернулся, пока строка уходила: отменяем выход и пересоздаём её.
      if (row.classList.contains("is-leaving")) {
        cancelLeave(id);
        const groupEl = row.closest(".cart-group");
        row.remove();
        if (groupEl && !groupEl.querySelector(".cart-item")) groupEl.remove();
      }
    } else if (!row.classList.contains("is-leaving")) {
      startLeave(row, id, container);
    }
  }

  // 2. Группируем товары по категориям в порядке появления.
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }

  const existingGroups = new Map();
  container.querySelectorAll(":scope > .cart-group").forEach((groupEl) => {
    if (!groupEl.classList.contains("is-leaving")) {
      existingGroups.set(groupEl.dataset.cartGroup, groupEl);
    }
  });

  // 3. Обновляем строки: новые — с enter-анимацией, старые — на месте.
  for (const [category, groupItems] of groups) {
    let groupEl = existingGroups.get(category);
    if (!groupEl) {
      groupEl = createGroup(category);
      if (!prefersReducedMotion()) groupEl.classList.add("is-entering");
      container.append(groupEl);
    }

    const rowsById = new Map();
    groupEl.querySelectorAll(".cart-item:not(.is-leaving)").forEach((row) => {
      rowsById.set(row.dataset.cartId, row);
    });

    for (const item of groupItems) {
      const row = rowsById.get(item.id);
      if (row) {
        updateRow(row, item);
      } else {
        const newRow = createItemRow(item);
        if (!prefersReducedMotion()) newRow.classList.add("is-entering");
        groupEl.append(newRow);
      }
    }
  }

  // Группы без живых строк (все строки уходят или товары убраны) начинают
  // анимацию заголовка сразу — одновременно с анимацией строк.
  container
    .querySelectorAll(":scope > .cart-group:not(.is-leaving)")
    .forEach((groupEl) => {
      if (!groupEl.querySelector(".cart-item:not(.is-leaving)")) {
        startGroupLeave(groupEl);
      }
    });

  syncEmptyState(container);
}

// Синхронизирует элементы интерфейса вокруг списка: бейдж, кнопки, итог,
// форму заказа и баннер отмены. Всё в одном месте, чтобы не было рассинхрона.
function syncCartChrome({ isEmpty, count, canUndo }) {
  // Бейдж плавно скрыт при пустой корзине; число в нём всегда актуальное.
  document.querySelectorAll("[data-cart-badge]").forEach((el) => {
    const isEmptyBadge = count === 0;
    el.classList.toggle("is-empty", isEmptyBadge);
    el.setAttribute("aria-hidden", isEmptyBadge ? "true" : "false");
  });

  document.querySelectorAll("[data-cart-count]").forEach((el) => {
    el.textContent = String(count);
  });

  // «Очистить» и «Вернуть» живут в одном месте шапки корзины: одновременно
  // показывается только одна кнопка.
  // Скрытие через класс is-hidden: в CSS он отключает display с плавным
  // переходом (transition-behavior: allow-discrete), поэтому кнопки плавно
  // исчезают и появляются.
  document.querySelectorAll("[data-cart-clear]").forEach((el) => {
    el.classList.toggle("is-hidden", isEmpty || canUndo);
  });

  document.querySelectorAll("[data-cart-undo]").forEach((el) => {
    el.classList.toggle("is-hidden", !canUndo);
  });

  // Пустая корзина: «Итого» и форма заявки плавно скрываются классом
  // is-hidden (display через allow-discrete) и так же плавно возвращаются.
  document.querySelectorAll("[data-cart-summary]").forEach((el) => {
    el.classList.toggle("is-hidden", isEmpty);
  });

  document.querySelectorAll("[data-cart-checkout]").forEach((el) => {
    el.classList.toggle("is-hidden", isEmpty);
  });

  // Текст отмены не выводится визуально: он нужен только скринридерам
  // (role="status"), поэтому при отсутствии отмены очищаем его.
  document.querySelectorAll("[data-cart-undo-bar]").forEach((bar) => {
    const textEl = bar.querySelector("[data-cart-undo-text]");
    if (!textEl) return;

    textEl.textContent = canUndo
      ? undoSnapshot.message ||
        UNDO_MESSAGES[undoSnapshot.reason] ||
        UNDO_MESSAGES.clear
      : "";
  });
}

function renderCart() {
  const items = getCartItems();
  const { count, total } = getCartTotals();
  const isEmpty = items.length === 0;

  const canUndo =
    Boolean(undoSnapshot) &&
    Array.isArray(undoSnapshot.items) &&
    Date.now() < undoSnapshot.expiresAt;

  document.querySelectorAll("[data-cart-total]").forEach((el) => {
    el.textContent = formatNumber(total);
  });

  // Сумма в кнопке заказа обновляется в том же проходе, что и «Итого».
  // Для пустой корзины — нейтральный текст без «0 ₽» (сама форма скрыта).
  const submitText = total > 0 ? `Заказать на ${formatPrice(total)}` : "Заказать";
  document.querySelectorAll("[data-cart-submit]").forEach((button) => {
    const label = button.querySelector(".cart-submit__label") || button;
    if (label.textContent !== submitText) {
      label.textContent = submitText;
    }
  });

  syncCartChrome({ isEmpty, count, canUndo });

  document.querySelectorAll("[data-cart-items]").forEach((container) => {
    renderItemsInto(container, items);
  });
}

// --- Отправка заявки -------------------------------------------------------

// Возвращает обычную заглушку и снимает таймер авто-скрытия.
function hideSentCard() {
  clearTimeout(sentTimer);
  sentTimer = null;
  if (emptyKind !== "empty") {
    emptyKind = "empty";
    renderCart();
  }
}

// Показывает карточку «Заявка отправлена» и планирует возврат к обычной.
function showSentCard() {
  hideSentCard();
  emptyKind = "sent";
  sentTimer = setTimeout(() => {
    sentTimer = null;
    emptyKind = "empty";
    renderCart();
  }, SENT_TTL);
  renderCart();
}

function getCheckoutForm(root = document) {
  return root.querySelector("form[data-cart-checkout]");
}

// Спиннер и блокировка кнопки на время запроса.
function setSubmitLoading(form, loading) {
  const button =
    form.querySelector("[data-cart-submit]") ||
    form.querySelector('[type="submit"]');
  const busy = loading ? "true" : "false";

  form.setAttribute("aria-busy", busy);
  if (!button) return;

  button.classList.toggle("is-loading", loading);
  button.setAttribute("aria-busy", busy);
  button.disabled = loading;
}

function setCheckoutError(form, message) {
  const box = form?.querySelector("[data-cart-error]");
  if (!box) return;

  const text = message || "";
  box.textContent = text;
  box.classList.toggle("is-hidden", !text);
}

// --- События ---------------------------------------------------------------

// Собирает товар из data-атрибутов кнопки «+».
function readProduct(button) {
  const id = button.dataset.id?.trim();
  if (!id) {
    console.warn("cart.js: у кнопки [data-add-to-cart] нет data-id");
    return null;
  }

  return {
    id,
    title: button.dataset.title,
    category: button.dataset.category,
    price: button.dataset.price,
  };
}

function handleDocumentClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const addButton = target.closest("[data-add-to-cart]");
  if (addButton) {
    event.preventDefault();
    const product = readProduct(addButton);
    if (product) addItem(product);
    return;
  }

  if (target.closest("[data-cart-clear]")) {
    clearCart();
    return;
  }

  if (target.closest("[data-cart-undo]")) {
    restoreUndo();
    return;
  }

  const actionButton = target.closest("[data-cart-action]");
  if (!actionButton) return;

  const row = actionButton.closest("[data-cart-id]");
  const id = row?.dataset.cartId;
  if (!id) return;

  const action = actionButton.dataset.cartAction;
  if (action === "inc") changeQty(id, 1);
  else if (action === "dec") changeQty(id, -1);
  else if (action === "remove") removeItem(id);
}

// Отправка формы: страница не перезагружается, корзина не сбрасывается по клику.
// Статус меняется только после ответа сервера.
function handleSubmit(event) {
  const form = event.target;
  if (!(form instanceof Element) || !form.matches("form[data-cart-checkout]")) {
    return;
  }

  event.preventDefault();
  if (checkoutStatus === "sending" || state.items.size === 0) return;

  const endpoint = form.dataset.cartEndpoint?.trim();

  if (endpoint) {
    beginCheckout(form);
    postCheckout(form, endpoint);
    return;
  }

  // Спиннер включаем до события: обработчик может ответить сразу, синхронно.
  beginCheckout(form);

  // Без endpoint страница может отправить сама: слушает cart:checkout,
  // отменяет событие и потом зовёт completeCheckout() или failCheckout().
  const handled = !document.dispatchEvent(
    new CustomEvent("cart:checkout", {
      cancelable: true,
      detail: {
        form,
        payload: readCheckoutPayload(form),
        complete: (options = {}) => completeCheckout({ form, ...options }),
        fail: (options = {}) => failCheckout({ form, ...options }),
      },
    }),
  );

  if (!handled) {
    console.warn(
      "cart.js: нет data-cart-endpoint и никто не отменил cart:checkout — заявка не отправлена",
    );
    failCheckout({
      form,
      message: "Отправка не настроена. Позвоните нам, и мы примем заказ.",
    });
  }
}

// Команда 1: начать отправку. Клик по «Отправить заявку» статус не меняет.
export function beginCheckout(form = getCheckoutForm()) {
  if (!form) return null;

  checkoutStatus = "sending";
  setCheckoutError(form, "");
  setSubmitLoading(form, true);
  return form;
}

// Команда 2а: сервер ответил успехом. Корзина очищается, показывается
// карточка «Заявка отправлена», через SENT_TTL возвращается обычная заглушка.
export function completeCheckout({ form = getCheckoutForm() } = {}) {
  checkoutStatus = "sent";

  if (form) {
    setSubmitLoading(form, false);
    setCheckoutError(form, "");
    form.reset();
  }

  resetCart();
  showSentCard();
  return true;
}

// Команда 2б: сервер ответил ошибкой. Корзина остаётся как была, кнопка снова
// активна, под формой появляется текст ошибки.
export function failCheckout({ form = getCheckoutForm(), message } = {}) {
  checkoutStatus = "error";

  if (form) {
    setSubmitLoading(form, false);
    setCheckoutError(form, message || CHECKOUT_ERROR_DEFAULT);
  }
  return false;
}

function readCheckoutPayload(form) {
  const data = new FormData(form);

  return {
    phone: String(data.get("phone") || "").trim(),
    comment: String(data.get("comment") || "").trim(),
    items: getCartItems(),
    ...getCartTotals(),
  };
}

async function postCheckout(form, endpoint) {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    completeCheckout({ form });
  } catch (error) {
    console.warn("cart.js: заявка не отправлена", error);
    failCheckout({ form });
  }
}

// Синхронизация между вкладками: изменили корзину в одной — обновилась в другой.
function handleStorage(event) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;

  // Корзину изменили в другой вкладке: старый снимок отмены уже неактуален.
  cancelUndo();
  loadCart();
  renderCart();
  dispatchChange();
}

// Точка входа: загружает корзину из localStorage, рисует её и вешает обработчики.
export default function initCart() {
  if (initialized) return;
  initialized = true;

  loadCart();
  renderCart();
  // Начальное состояние корзины тоже сообщаем подписчикам (кнопки карточек,
  // другие скрипты): они могли инициализироваться раньше.
  dispatchChange();

  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("submit", handleSubmit);
  window.addEventListener("storage", handleStorage);
}

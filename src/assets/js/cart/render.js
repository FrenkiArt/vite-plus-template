// Отрисовка корзины: строки, группы, пустое состояние и элементы интерфейса.
// Разметка связывается с логикой через data-атрибуты.

import { CURRENCY, THIN_SPACE, formatNumber, formatPrice } from "../format.js";
import { getCartItems, getCartTotals, hasItems } from "./state.js";
import { getUndoMessage, getUndoSeconds, isUndoActive } from "./undo.js";
import { syncCheckoutFields } from "./order-data.js";

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// Вид карточки в пустом списке: empty | sent.
let emptyKind = "empty";

export function getEmptyKind() {
  return emptyKind;
}

export function setEmptyKind(kind) {
  emptyKind = kind;
}

// Анимации списка: id строк, которые сейчас уходят из DOM, и функции отмены
// выхода (по id). Нужны, чтобы быстрые клики не плодили дубли в DOM.
const leavingIds = new Set();
const leaveCleanups = new Map();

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

function setGroupAnchor(groupEl, anchor) {
  const titleEl = groupEl.firstElementChild;
  if (!titleEl || titleEl.tagName !== "A") return;

  if (anchor) {
    titleEl.setAttribute("href", `#${anchor}`);
    groupEl.dataset.cartAnchor = anchor;
  } else {
    titleEl.removeAttribute("href");
    delete groupEl.dataset.cartAnchor;
  }
}

function createGroup(category, anchor) {
  const groupEl = document.createElement("li");
  groupEl.className = "cart-group vstack gap-1";
  groupEl.dataset.cartGroup = category;

  const titleEl = document.createElement("a");
  titleEl.className = "h6 mb-0 fw-bold";
  titleEl.textContent = category;
  groupEl.append(titleEl);
  setGroupAnchor(groupEl, anchor);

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

  if (!hasItems() && !hasRows && !hasLeavingGroup) {
    if (!card) {
      const el = createEmptyCard();
      if (!prefersReducedMotion()) el.classList.add("is-entering");
      container.append(el);
    } else if ((card.dataset.cartEmptyKind || "empty") !== emptyKind) {
      // Статус сменился (пусто → «отправлено»): меняем карточку на месте.
      // Серверная заглушка без атрибута считается обычным пустым состоянием
      // и остаётся на месте без пересоздания и анимации при загрузке.
      const next = createEmptyCard();
      if (!prefersReducedMotion()) next.classList.add("is-entering");
      card.replaceWith(next);
    }
  } else if (card && (hasItems() || hasRows)) {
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
    const anchor = groupItems.find((item) => item.anchor)?.anchor || "";
    let groupEl = existingGroups.get(category);
    if (!groupEl) {
      groupEl = createGroup(category, anchor);
      if (!prefersReducedMotion()) groupEl.classList.add("is-entering");
      container.append(groupEl);
    } else {
      // Старые позиции из localStorage могли прийти без anchor — ссылка
      // появится, как только в группе будет товар с известной секцией.
      setGroupAnchor(groupEl, anchor);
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

// Подпись — один текстовый узел: подчёркивание кнопки остаётся непрерывным,
// а цифра и «с» сидят на одной базовой линии. Ширину под две цифры резервирует
// псевдоэлемент .cart-actions в CSS, не разрывая текст кнопки.
function setUndoButtonLabel(el, seconds) {
  const value = String(Math.max(1, Number(seconds) || 0));
  const label = `Вернуть · ${value}\u202Fс`;

  if (el.textContent !== label) {
    el.textContent = label;
  }
}

// Обновляет только секунды на кнопке «Вернуть» — без перерисовки всей корзины
// и без обновления aria-live, чтобы скринридер не слышал каждый тик.
export function renderUndoCountdown() {
  if (!isUndoActive()) return;
  const seconds = getUndoSeconds();

  document.querySelectorAll("[data-cart-undo]").forEach((el) => {
    setUndoButtonLabel(el, seconds);
  });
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
    if (canUndo) setUndoButtonLabel(el, getUndoSeconds());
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
    textEl.textContent = canUndo ? getUndoMessage() : "";
  });
}

export function renderCart() {
  const items = getCartItems();
  const { count, total } = getCartTotals();
  const isEmpty = items.length === 0;
  const canUndo = isUndoActive();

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
  syncCheckoutFields();

  document.querySelectorAll("[data-cart-items]").forEach((container) => {
    renderItemsInto(container, items);
  });
}

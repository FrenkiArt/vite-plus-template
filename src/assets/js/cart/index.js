// Корзина на чистом JS: фасад состояния, хранилища, отрисовки, отмены и отправки.
// Разметка связывается с логикой так:
//
//   [data-add-to-cart]            кнопка добавления товара (data-id, data-title,
//                                 data-category, data-anchor, data-price)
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
// Отмена действия (Undo):
//   перед clearCart() и removeItem() сохраняется снимок корзины. Баннер с кнопкой
//   «Вернуть» живёт UNDO_TTL мс. Любое ручное изменение корзины (+ / − / новый товар)
//   отменяет снимок и прячет баннер: восстановление всегда заменяет текущий список
//   прежним, поэтому после ручных правок «Вернуть» не показываем, чтобы не путать.
//
// О корзине можно узнать из других скриптов:
//   document.addEventListener("cart:change", (event) => console.log(event.detail));
//   event.detail = { items, count, total }

import {
  addProduct,
  changeItemQty,
  clearItems,
  getItemQty,
  hasItems,
  removeOneItem,
} from "./state.js";
import { STORAGE_KEY, loadCart, saveCart } from "./storage.js";
import {
  saveUndo,
  cancelUndo,
  pauseUndo,
  resumeUndo,
  restoreUndoSnapshot,
  setUndoChangeHandler,
  setUndoTickHandler,
} from "./undo.js";
import { renderCart, renderUndoCountdown } from "./render.js";
import { handleSubmit, hideSentCard } from "./checkout.js";
import { dispatchChange } from "./events.js";

export { getCartItems, getCartTotals } from "./state.js";
export { beginCheckout, completeCheckout, failCheckout } from "./checkout.js";

let initialized = false;

function sync() {
  // Ручное изменение корзины (или сброс) возвращает обычную заглушку.
  hideSentCard();
  saveCart();
  renderCart();
  dispatchChange();
}

export function addItem(product) {
  if (!addProduct(product)) return;

  // Ручное изменение корзины: старый снимок отмены больше не актуален.
  cancelUndo();
  sync();
}

export function changeQty(id, delta) {
  if (!changeItemQty(id, delta)) return;

  cancelUndo();
  sync();
}

// Удаляет одну штуку товара; позиция исчезает, когда штук не осталось.
export function removeItem(id) {
  const qty = getItemQty(id);
  if (qty === null) return;

  const wholeItemRemoved = qty <= 1;
  saveUndo("remove", wholeItemRemoved ? "Товар удалён" : "Удалена одна штука");

  removeOneItem(id);
  sync();
}

export function clearCart() {
  // Пустая корзина: ни снимка, ни баннера «Вернуть».
  if (!hasItems()) return;

  saveUndo("clear");
  clearItems();
  sync();
}

// Полный сброс без возможности отмены: вызывать при успешной отправке заказа.
export function resetCart() {
  cancelUndo();
  clearItems();
  sync();
}

// Возвращает корзину из последнего снимка (замена текущего списка прежним).
export function restoreUndo() {
  if (restoreUndoSnapshot()) {
    sync();
    return;
  }

  // Снимок устарел или битый: просто убираем баннер.
  renderCart();
}

// --- События ---------------------------------------------------------------

// Собирает товар из data-атрибутов кнопки «+».
function readProduct(button) {
  const id = button.dataset.id?.trim();
  if (!id) {
    console.warn("cart: у кнопки [data-add-to-cart] нет data-id");
    return null;
  }

  const anchor =
    button.dataset.anchor?.trim() ||
    button.closest("section[id], [data-cart-section]")?.id ||
    "";

  return {
    id,
    title: button.dataset.title,
    category: button.dataset.category,
    anchor,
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

// Пауза таймера отмены, пока курсор или фокус на кнопке «Вернуть».
// mouseenter/mouseleave не всплывают, поэтому вешаем их на саму кнопку.
const boundUndoButtons = new WeakSet();

function bindUndoPauseButtons() {
  document.querySelectorAll("[data-cart-undo]").forEach((button) => {
    if (boundUndoButtons.has(button)) return;
    boundUndoButtons.add(button);
    button.addEventListener("mouseenter", () => pauseUndo("pointer"));
    button.addEventListener("mouseleave", () => resumeUndo("pointer"));
  });
}

function findUndoButton(target) {
  return target instanceof Element ? target.closest("[data-cart-undo]") : null;
}

function handleUndoFocusIn(event) {
  if (findUndoButton(event.target)) pauseUndo("focus");
}

function handleUndoFocusOut(event) {
  if (findUndoButton(event.target)) resumeUndo("focus");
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

  setUndoChangeHandler(() => {
    renderCart();
    bindUndoPauseButtons();
  });
  setUndoTickHandler(() => renderUndoCountdown());

  loadCart();
  renderCart();
  bindUndoPauseButtons();
  // Начальное состояние корзины тоже сообщаем подписчикам (кнопки карточек,
  // другие скрипты): они могли инициализироваться раньше.
  dispatchChange();

  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("submit", handleSubmit);
  document.addEventListener("focusin", handleUndoFocusIn);
  document.addEventListener("focusout", handleUndoFocusOut);
  window.addEventListener("storage", handleStorage);
  // Уход со страницы: снимаем оба таймера отката, чтобы не осталось висеть интервалов.
  window.addEventListener("pagehide", () => cancelUndo());
}

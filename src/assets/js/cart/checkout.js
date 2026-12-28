// Отправка заявки: статус меняется только отдельными командами, не по клику.
//   beginCheckout(form)           старт: спиннер в кнопке, форма заблокирована
//   completeCheckout({form})      успех: сброс корзины и карточка «Заявка отправлена»
//                                 (живёт SENT_TTL мс, потом обычная заглушка)
//   failCheckout({form,message})  ошибка: корзина как была, форму можно отправить снова
// Без data-cart-endpoint модуль шлёт событие cart:checkout (cancelable). Страница
// отменяет его, отправляет заявку сама и потом зовёт completeCheckout/failCheckout.

import { clearItems, getCartItems, getCartTotals, hasItems } from "./state.js";
import { saveCart } from "./storage.js";
import { dispatchChange } from "./events.js";
import { cancelUndo } from "./undo.js";
import { getEmptyKind, renderCart, setEmptyKind } from "./render.js";
import { syncCheckoutFields } from "./order-data.js";

// Сколько карточка «Заявка отправлена» держится на месте, мс.
const SENT_TTL = 8000;
const CHECKOUT_ERROR_DEFAULT = "Не удалось отправить заявку. Попробуйте ещё раз.";
const CHECKOUT_EVENT = "cart:checkout";

// Состояние отправки заявки: idle | sending | sent | error.
let checkoutStatus = "idle";
let sentTimer = null;

// Возвращает обычную заглушку и снимает таймер авто-скрытия.
export function hideSentCard() {
  clearTimeout(sentTimer);
  sentTimer = null;
  if (getEmptyKind() !== "empty") {
    setEmptyKind("empty");
    renderCart();
  }
}

// Показывает карточку «Заявка отправлена» и планирует возврат к обычной.
function showSentCard() {
  hideSentCard();
  setEmptyKind("sent");
  sentTimer = setTimeout(() => {
    sentTimer = null;
    setEmptyKind("empty");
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

// Отправка формы: страница не перезагружается, корзина не сбрасывается по клику.
// Статус меняется только после ответа сервера.
export function handleSubmit(event) {
  const form = event.target;
  if (!(form instanceof Element) || !form.matches("form[data-cart-checkout]")) {
    return;
  }

  event.preventDefault();
  if (checkoutStatus === "sending" || !hasItems()) return;

  // Скрытые поля собираем прямо перед отправкой: в них актуальный состав.
  syncCheckoutFields();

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
    new CustomEvent(CHECKOUT_EVENT, {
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
      "cart: нет data-cart-endpoint и никто не отменил cart:checkout — заявка не отправлена",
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

  cancelUndo();
  clearItems();
  saveCart();
  setEmptyKind("empty");
  renderCart();
  dispatchChange();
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
    items_json: String(data.get("items_json") || ""),
    order_text: String(data.get("order_text") || ""),
    items: getCartItems(),
    ...getCartTotals(),
  };
}

async function readErrorMessage(response) {
  try {
    const data = await response.json();
    if (data && typeof data.message === "string") return data.message.trim();
  } catch {
    // Тело не JSON — покажем общий текст ошибки.
  }
  return "";
}

async function postCheckout(form, endpoint) {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      body: new FormData(form),
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const message = await readErrorMessage(response);
      console.warn("cart: заявка не отправлена", response.status, message);
      failCheckout({ form, message });
      return;
    }
    completeCheckout({ form });
  } catch (error) {
    console.warn("cart: заявка не отправлена", error);
    failCheckout({ form });
  }
}

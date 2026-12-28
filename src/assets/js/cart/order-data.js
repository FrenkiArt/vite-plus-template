// Подготовка данных заказа для формы: скрытое JSON-поле (для CRM/сервера)
// и читаемый текст состава (как в корзине) для писем и мессенджеров.

import { formatPrice } from "../format.js";
import { getCartItems, getCartTotals } from "./state.js";

export function buildOrderItems(items = getCartItems()) {
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    price: item.price,
    qty: item.qty,
    sum: item.price * item.qty,
  }));
}

export function buildOrderJson(items = getCartItems(), totals = getCartTotals()) {
  return JSON.stringify({
    currency: "RUB",
    count: totals.count,
    total: totals.total,
    items: buildOrderItems(items),
  });
}

export function buildOrderText(items = getCartItems(), totals = getCartTotals()) {
  if (!items.length) return "";

  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }

  const lines = [];
  for (const [category, groupItems] of groups) {
    lines.push(category);
    for (const item of groupItems) {
      lines.push(`— ${item.title} ×${item.qty} = ${formatPrice(item.price * item.qty)}`);
    }
  }
  lines.push("");
  lines.push(`Итого: ${totals.count} шт · ${formatPrice(totals.total)}`);
  return lines.join("\n");
}

// Обновляет скрытые поля во всех формах заказа.
export function syncCheckoutFields() {
  const items = getCartItems();
  const totals = getCartTotals();
  const json = items.length ? buildOrderJson(items, totals) : "";
  const text = buildOrderText(items, totals);

  document.querySelectorAll("form[data-cart-checkout]").forEach((form) => {
    const jsonInput = form.querySelector('input[name="items_json"]');
    const textInput = form.querySelector('input[name="order_text"]');

    if (jsonInput && jsonInput.value !== json) jsonInput.value = json;
    if (textInput && textInput.value !== text) textInput.value = text;
  });
}

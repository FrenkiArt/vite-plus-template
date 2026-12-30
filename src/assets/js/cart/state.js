// Единственный источник правды по составу корзины.
// Map хранит порядок добавления товаров: id -> { id, title, category, anchor, price, qty }.

const DEFAULT_CATEGORY = "Другое";

const state = {
  items: new Map(),
};

// Приводит сырые данные (из localStorage или из разметки) к предсказуемому виду.
export function normalizeItem(raw) {
  const id = raw?.id == null ? "" : String(raw.id).trim();
  const qty = Math.floor(Number(raw?.qty));
  if (!id || !(qty > 0)) return null;

  return {
    id,
    title: String(raw.title ?? "Без названия").trim() || "Без названия",
    category:
      String(raw.category ?? DEFAULT_CATEGORY).trim() || DEFAULT_CATEGORY,
    anchor: String(raw.anchor ?? "")
      .trim()
      .replace(/^#/, ""),
    price: Math.max(0, Number(raw.price) || 0),
    qty,
  };
}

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

export function hasItems() {
  return state.items.size > 0;
}

export function getItemQty(id) {
  const item = state.items.get(String(id));
  return item ? item.qty : null;
}

// Добавляет одну штуку товара; если позиция уже есть — увеличивает количество.
export function addProduct(product) {
  const id = product?.id == null ? "" : String(product.id).trim();
  if (!id) return false;

  const prev = state.items.get(id);
  const next = normalizeItem({
    ...product,
    id,
    anchor: product?.anchor || prev?.anchor || "",
    qty: (prev?.qty ?? 0) + 1,
  });
  if (!next) return false;

  state.items.set(id, next);
  return true;
}

export function changeItemQty(id, delta) {
  const key = String(id);
  const item = state.items.get(key);
  if (!item) return false;

  const nextQty = item.qty + delta;
  if (nextQty <= 0) {
    state.items.delete(key);
  } else {
    item.qty = nextQty;
  }
  return true;
}

// Удаляет одну штуку товара; позиция исчезает, когда штук не осталось.
export function removeOneItem(id) {
  const key = String(id);
  const item = state.items.get(key);
  if (!item) return false;

  if (item.qty <= 1) {
    state.items.delete(key);
  } else {
    item.qty -= 1;
  }
  return true;
}

export function clearItems() {
  state.items.clear();
}

// Полная замена списка (загрузка из localStorage, возврат из undo).
export function replaceItems(items) {
  state.items.clear();
  for (const rawItem of items) {
    const item = normalizeItem(rawItem);
    if (item) state.items.set(item.id, item);
  }
}

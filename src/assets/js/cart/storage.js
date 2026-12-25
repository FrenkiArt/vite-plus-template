// Сохранение и загрузка корзины в localStorage.

import { clearItems, getCartItems, replaceItems } from "./state.js";

export const STORAGE_KEY = "food_delivery_cart_v1";

export function loadCart() {
  clearItems();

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
  replaceItems(list);
}

export function saveCart() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(getCartItems()));
  } catch {
    // localStorage недоступен или переполнен: состояние остаётся в памяти.
  }
}

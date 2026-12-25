// Событие изменения корзины для других скриптов и страниц.

import { getCartItems, getCartTotals } from "./state.js";

export const CHANGE_EVENT = "cart:change";

export function dispatchChange() {
  document.dispatchEvent(
    new CustomEvent(CHANGE_EVENT, {
      detail: { items: getCartItems(), ...getCartTotals() },
    }),
  );
}

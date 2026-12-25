// Отмена действий: снимок корзины перед clearCart() и removeItem().
// Снимок хранится только в памяти и не пишется в ключ localStorage корзины.

import { getCartItems, replaceItems } from "./state.js";

// Окно отмены и автоскрытие баннера — 6 секунд.
const UNDO_TTL = 6000;
const UNDO_MESSAGES = {
  clear: "Корзина очищена",
  remove: "Товар удалён",
};

// Последний снимок корзины для отмены: { items, reason, expiresAt } | null.
let undoSnapshot = null;
let undoTimer = null;
let onUndoChange = null;

// Колбэк нужен, чтобы после истечения окна перерисовать интерфейс.
export function setUndoChangeHandler(handler) {
  onUndoChange = handler;
}

// Сохраняет копию корзины перед деструктивным действием и запускает таймер окна отмены.
export function saveUndo(reason, message) {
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
    if (typeof onUndoChange === "function") onUndoChange();
  }, UNDO_TTL);
}

// Сбрасывает снимок и таймер.
export function cancelUndo() {
  clearTimeout(undoTimer);
  undoTimer = null;
  undoSnapshot = null;
}

export function isUndoActive() {
  return (
    Boolean(undoSnapshot) &&
    Array.isArray(undoSnapshot.items) &&
    Date.now() < undoSnapshot.expiresAt
  );
}

export function getUndoMessage() {
  if (!undoSnapshot) return "";
  return (
    undoSnapshot.message ||
    UNDO_MESSAGES[undoSnapshot.reason] ||
    UNDO_MESSAGES.clear
  );
}

// Возвращает корзину из последнего снимка (замена текущего списка прежним).
// Возвращает true, если снимок был актуален и применён.
export function restoreUndoSnapshot() {
  const snapshot = undoSnapshot;

  if (
    snapshot &&
    Array.isArray(snapshot.items) &&
    Date.now() < snapshot.expiresAt
  ) {
    const items = snapshot.items;
    cancelUndo();
    replaceItems(items);
    return true;
  }

  // Снимок устарел или битый: просто убираем баннер.
  cancelUndo();
  return false;
}

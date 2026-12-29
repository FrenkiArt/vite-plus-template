// Отмена действий: снимок корзины перед clearCart() и removeItem().
// Снимок хранится только в памяти и не пишется в ключ localStorage корзины.

import { getCartItems, replaceItems } from "./state.js";

// Окно отмены и автоскрытие баннера — 8 секунд.
const UNDO_TTL = 8000;
const UNDO_MESSAGES = {
  clear: "Корзина очищена",
  remove: "Товар удалён",
};

// Последний снимок корзины для отмены: { items, reason, expiresAt } | null.
let undoSnapshot = null;
let undoTimer = null;
let onUndoChange = null;
// Пауза таймера, пока курсор или фокус на кнопке «Вернуть».
let undoPaused = false;
let remainingMs = 0;
const pauseReasons = new Set();

// Колбэк нужен, чтобы после истечения окна перерисовать интерфейс.
export function setUndoChangeHandler(handler) {
  onUndoChange = handler;
}

function scheduleExpiry(delay) {
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    undoTimer = null;
    undoSnapshot = null;
    undoPaused = false;
    remainingMs = 0;
    pauseReasons.clear();
    if (typeof onUndoChange === "function") onUndoChange();
  }, delay);
}

function isSnapshotActive(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.items)) return false;
  if (undoPaused) return remainingMs > 0;
  return Date.now() < snapshot.expiresAt;
}

// Сохраняет копию корзины перед деструктивным действием и запускает таймер окна отмены.
export function saveUndo(reason, message) {
  undoSnapshot = {
    items: getCartItems(), // глубокая копия позиций, мутации state на неё не влияют
    reason,
    message: message || UNDO_MESSAGES[reason] || UNDO_MESSAGES.clear,
    expiresAt: Date.now() + UNDO_TTL,
  };
  undoPaused = false;
  remainingMs = 0;
  pauseReasons.clear();

  scheduleExpiry(UNDO_TTL);
}

// Останавливает таймер на время наведения курсора или фокуса на кнопке «Вернуть».
// Причин может быть несколько (курсор и фокус): таймер ждёт, пока уйдут все.
export function pauseUndo(reason = "default") {
  if (!undoSnapshot || !Array.isArray(undoSnapshot.items)) return;

  if (!undoPaused) {
    const remaining = undoSnapshot.expiresAt - Date.now();
    if (remaining <= 0) return;

    remainingMs = remaining;
    undoPaused = true;
    clearTimeout(undoTimer);
    undoTimer = null;
  }

  pauseReasons.add(reason);
}

// Возобновляет таймер с того же места, где он был остановлен,
// когда курсор и фокус уже не на кнопке.
export function resumeUndo(reason = "default") {
  pauseReasons.delete(reason);
  if (!undoPaused || pauseReasons.size > 0) return;

  if (!undoSnapshot || remainingMs <= 0) {
    undoPaused = false;
    remainingMs = 0;
    return;
  }

  const delay = remainingMs;
  remainingMs = 0;
  undoPaused = false;
  undoSnapshot.expiresAt = Date.now() + delay;
  scheduleExpiry(delay);
}

// Сбрасывает снимок и таймер.
export function cancelUndo() {
  clearTimeout(undoTimer);
  undoTimer = null;
  undoSnapshot = null;
  undoPaused = false;
  remainingMs = 0;
  pauseReasons.clear();
}

export function isUndoActive() {
  return isSnapshotActive(undoSnapshot);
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

  if (isSnapshotActive(snapshot)) {
    const items = snapshot.items;
    cancelUndo();
    replaceItems(items);
    return true;
  }

  // Снимок устарел или битый: просто убираем баннер.
  cancelUndo();
  return false;
}

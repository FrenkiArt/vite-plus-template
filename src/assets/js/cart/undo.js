// Отмена действий: снимок корзины перед clearCart() и removeItem().
// Снимок хранится только в памяти и не пишется в ключ localStorage корзины.

import { getCartItems, replaceItems } from "./state.js";

// Окно отмены и автоскрытие баннера — 10 секунд.
const UNDO_TTL = 10000;
const UNDO_TICK_MS = 250;
const UNDO_MESSAGES = {
  clear: "Корзина очищена",
  remove: "Товар удалён",
};

// Последний снимок корзины для отмены: { items, reason, message, expiresAt } | null.
let undoSnapshot = null;
let undoTimer = null;
let undoTickTimer = null;
let onUndoChange = null;
let onUndoTick = null;
// Пауза таймера, пока курсор или фокус на кнопке «Вернуть».
let undoPaused = false;
let remainingMs = 0;
const pauseReasons = new Set();
let lastReportedSeconds = null;

// Колбэк нужен, чтобы после истечения окна перерисовать интерфейс.
export function setUndoChangeHandler(handler) {
  onUndoChange = handler;
}

// Колбэк отсчёта: обновляет только подпись кнопки, не перерисовывает корзину.
export function setUndoTickHandler(handler) {
  onUndoTick = handler;
}

function clearUndoTimers() {
  clearTimeout(undoTimer);
  clearInterval(undoTickTimer);
  undoTimer = null;
  undoTickTimer = null;
}

function getRemainingMs() {
  if (!undoSnapshot || !Array.isArray(undoSnapshot.items)) return 0;
  if (undoPaused) return Math.max(0, remainingMs);
  return Math.max(0, undoSnapshot.expiresAt - Date.now());
}

// Секунды для кнопки: 10 → 9 → … → 1. Считаются от deadline, а не декрементом.
export function getUndoSeconds() {
  const remaining = getRemainingMs();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

function notifyUndoTick(force = false) {
  const seconds = getUndoSeconds();
  if (!force && seconds === lastReportedSeconds) return;
  lastReportedSeconds = seconds;
  if (typeof onUndoTick === "function") onUndoTick(seconds);
}

function finishUndo() {
  clearUndoTimers();
  undoSnapshot = null;
  undoPaused = false;
  remainingMs = 0;
  pauseReasons.clear();
  lastReportedSeconds = null;
  if (typeof onUndoChange === "function") onUndoChange();
}

function scheduleExpiry(delay) {
  clearUndoTimers();
  undoTimer = setTimeout(finishUndo, Math.max(0, delay));
  // Интервал только обновляет подпись; срок жизни считается по timestamp deadline.
  undoTickTimer = setInterval(() => {
    if (!undoSnapshot || undoPaused) return;
    if (undoSnapshot.expiresAt <= Date.now()) {
      finishUndo();
      return;
    }
    notifyUndoTick();
  }, UNDO_TICK_MS);
  notifyUndoTick(true);
}

function isSnapshotActive(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.items)) return false;
  if (undoPaused) return remainingMs > 0;
  return Date.now() < snapshot.expiresAt;
}

// Сохраняет копию корзины перед деструктивным действием и запускает таймер окна отмены.
// Повторное удаление заменяет активный снимок и перезапускает окно, а не плодит уведомления.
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
  lastReportedSeconds = null;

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
    clearUndoTimers();
    notifyUndoTick(true);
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
    if (undoSnapshot) finishUndo();
    return;
  }

  const delay = remainingMs;
  remainingMs = 0;
  undoPaused = false;
  undoSnapshot.expiresAt = Date.now() + delay;
  scheduleExpiry(delay);
}

// Сбрасывает снимок и все таймеры отката.
export function cancelUndo() {
  clearUndoTimers();
  undoSnapshot = null;
  undoPaused = false;
  remainingMs = 0;
  pauseReasons.clear();
  lastReportedSeconds = null;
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

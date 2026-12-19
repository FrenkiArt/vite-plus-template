// При открытии drawer/dialog переводим фокус на первое поле ввода.
// Нативный showModal() фокусирует первый focusable-элемент, которым часто
// оказывается кнопка закрытия, а не поле формы. Событие show.* приходит до
// showModal(), поэтому фокус ставим в следующем кадре, когда диалог уже открыт.

const FIELD_SELECTOR = [
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="image"]):not([type="file"]):not([disabled]):not([readonly])',
  "textarea:not([disabled]):not([readonly])",
  "select:not([disabled])",
].join(", ");

function isVisibleField(element) {
  if (element.closest("[hidden]")) return false;

  const style = window.getComputedStyle(element);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    element.getClientRects().length > 0
  );
}

function focusFirstField(overlay) {
  const field = Array.from(
    overlay.querySelectorAll(FIELD_SELECTOR),
  ).find(isVisibleField);

  if (field) field.focus({ preventScroll: true });
}

export default function initOverlayAutofocus() {
  const handleShow = (event) => {
    const overlay = event.target;
    if (!(overlay instanceof HTMLElement)) return;

    window.requestAnimationFrame(() => {
      if (!(overlay instanceof HTMLDialogElement) || !overlay.open) return;

      // Явный autofocus автора не перебиваем.
      if (overlay.querySelector("[autofocus]")) return;

      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        overlay.contains(active) &&
        active.matches(FIELD_SELECTOR)
      ) {
        return;
      }

      focusFirstField(overlay);
    });
  };

  document.addEventListener("show.bs.drawer", handleShow);
  document.addEventListener("show.bs.dialog", handleShow);
}

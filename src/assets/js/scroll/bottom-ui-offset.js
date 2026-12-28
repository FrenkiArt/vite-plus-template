// Универсальный нижний отступ для fixed/sticky элементов у нижней кромки.
// Потребители используют --bottom-ui-offset из project-tokens.scss: он
// объединяет --bottom-ui-stack с safe-area.
//
// Важно: не слушаем scroll и не обходим все дочерние узлы на каждом кадре.
// Измеряем только сами верхнеуровневые контейнеры ([data-bottom-ui]) и
// пересчитываем высоту по ResizeObserver / resize / изменению атрибутов.
export default function initBottomUiOffset() {
  const SELECTOR = "[data-bottom-ui], .bottom-float-nav .container";
  const root = document.documentElement;
  let frame = null;
  let lastOffset = null;
  let contributors = [];

  function isVisible(node) {
    if (node.closest("[hidden]")) return false;
    if (typeof node.checkVisibility === "function") {
      try {
        return node.checkVisibility({
          checkOpacity: false,
          checkVisibilityCSS: true,
        });
      } catch {
        // fallback ниже
      }
    }
    const style = window.getComputedStyle(node);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function update() {
    frame = null;

    let maxHeight = 0;
    for (const el of contributors) {
      if (!isVisible(el)) continue;

      // У .bottom-float-nav .container может быть height: 0 с детьми внутри,
      // поэтому берём максимум из его собственной высоты и scrollHeight.
      const ownHeight = el.getBoundingClientRect().height;
      const contentHeight = ownHeight > 0 ? ownHeight : el.scrollHeight;
      if (contentHeight <= 0) continue;

      const styles = window.getComputedStyle(el);
      const bottomPad = parseFloat(styles.bottom) || 0;
      const total = contentHeight + bottomPad;
      if (total > maxHeight) maxHeight = total;
    }

    const vh = document.documentElement.clientHeight;
    const rounded = Math.round(Math.max(0, Math.min(vh * 0.5, maxHeight)));
    if (rounded === lastOffset) return;
    lastOffset = rounded;
    root.style.setProperty("--bottom-ui-stack", `${rounded}px`);
  }

  function scheduleUpdate() {
    if (frame !== null) return;
    frame = window.requestAnimationFrame(update);
  }

  const resizeObserver =
    typeof ResizeObserver === "function" ? new ResizeObserver(scheduleUpdate) : null;
  const attributeObserver =
    typeof MutationObserver === "function" ? new MutationObserver(scheduleUpdate) : null;

  function collectContributors() {
    contributors = Array.from(document.querySelectorAll(SELECTOR));

    if (resizeObserver) {
      resizeObserver.disconnect();
      for (const el of contributors) {
        resizeObserver.observe(el, { box: "border-box" });
        // Если у элемента height: 0 (как .bottom-float-nav .container),
        // следим за прямыми детьми на случай переноса/смены ширины окна.
        for (const child of el.children) {
          resizeObserver.observe(child, { box: "border-box" });
        }
      }
    }

    if (attributeObserver) {
      attributeObserver.disconnect();
      for (const el of contributors) {
        attributeObserver.observe(el, {
          attributes: true,
          attributeFilter: ["class", "style", "hidden"],
        });
      }
    }
  }

  collectContributors();
  update();

  window.addEventListener("resize", scheduleUpdate, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleUpdate, { passive: true });
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleUpdate).catch(() => {});
  }
}

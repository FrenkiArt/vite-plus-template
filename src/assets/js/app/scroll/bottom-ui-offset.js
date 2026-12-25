// Универсальный нижний отступ для fixed/sticky элементов у нижней кромки.
// Любой такой элемент помечается data-bottom-ui (bottom-nav, bottom-float-nav
// и т.п.). Модуль находит самый высокий видимый из них и пишет в :root
// --bottom-ui-stack: расстояние от его верхней видимой кромки до низа экрана.
// Потребители используют --bottom-ui-offset из project-tokens.scss: он
// объединяет --bottom-ui-stack с safe-area.
export default function initBottomUiOffset() {
  const SELECTOR = "[data-bottom-ui]";
  const root = document.documentElement;
  let frame = null;

  // Верхняя видимая кромка элемента и его потомков. Обёртки нижних панелей
  // могут иметь height: 0 (например, .bottom-float-nav), поэтому берём
  // объединение видимых боксов, а не только rect самого элемента.
  function getOccupiedTop(el, vh) {
    let top = Infinity;
    const nodes = [el, ...el.querySelectorAll("*")];

    for (const node of nodes) {
      if (node.closest("[hidden]")) continue;

      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.top >= vh || rect.bottom <= vh * 0.5) continue;
      if (window.getComputedStyle(node).visibility === "hidden") continue;

      if (rect.top < top) top = rect.top;
    }

    return top;
  }

  function update() {
    frame = null;

    const vh = document.documentElement.clientHeight;
    let top = Infinity;

    for (const el of document.querySelectorAll(SELECTOR)) {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.position !== "fixed" && style.position !== "sticky") continue;

      const elTop = getOccupiedTop(el, vh);
      if (elTop < top) top = elTop;
    }

    const offset = top === Infinity ? 0 : Math.max(0, Math.min(vh, vh - top));
    root.style.setProperty("--bottom-ui-stack", `${Math.round(offset)}px`);
  }

  function scheduleUpdate() {
    if (frame !== null) return;
    frame = window.requestAnimationFrame(update);
  }

  const resizeObserver =
    typeof ResizeObserver === "function" ? new ResizeObserver(scheduleUpdate) : null;

  function observeContributors() {
    if (!resizeObserver) return;

    for (const el of document.querySelectorAll(SELECTOR)) {
      resizeObserver.observe(el);
      for (const child of el.querySelectorAll("*")) {
        resizeObserver.observe(child);
      }
    }
  }

  if (resizeObserver) {
    resizeObserver.observe(document.body);
    observeContributors();
  }

  if (typeof MutationObserver === "function") {
    new MutationObserver(() => {
      observeContributors();
      scheduleUpdate();
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden"],
    });
  }

  update();
  window.addEventListener("resize", scheduleUpdate);
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleUpdate);
  }
}

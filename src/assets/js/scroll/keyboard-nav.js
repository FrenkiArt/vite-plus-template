// Корректная навигация по клавишам PageUp/PageDown/Home/End при Lenis.
// Использует штатный scrollTo({ force: true }), чтобы перехватывать текущую
// инерцию без lenis.reset() и без потери повторных быстрых нажатий.

import { easeOutQuint } from "./easing.js";

const NAV_KEYS = new Set(["PageUp", "PageDown", "Home", "End"]);
const KEY_SCROLL_DURATION = 0.25;

export function initLenisKeyboardNav(lenis) {
  if (!lenis) return () => {};

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const previousScrollBehavior = document.documentElement.style.scrollBehavior;
  // Отключаем нативный smooth-скролл, чтобы он не конфликтовал с Lenis.
  document.documentElement.style.scrollBehavior = "auto";

  const handler = (event) => {
    if (!NAV_KEYS.has(event.key)) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }

    event.preventDefault();

    const maxScroll = Number.isFinite(lenis.limit) ? lenis.limit : 0;
    const step = 0.9 * window.innerHeight;
    // Отталкиваемся от targetScroll, чтобы быстрые повторные нажатия
    // корректно складывались, даже пока предыдущая анимация ещё идёт.
    const baseScroll = Number.isFinite(lenis.targetScroll) ? lenis.targetScroll : lenis.scroll;
    let nextScroll = baseScroll;

    switch (event.key) {
      case "Home":
        nextScroll = 0;
        break;
      case "End":
        nextScroll = maxScroll;
        break;
      case "PageDown":
        nextScroll = baseScroll + step;
        break;
      case "PageUp":
        nextScroll = baseScroll - step;
        break;
      default:
        return;
    }

    nextScroll = Math.max(0, Math.min(maxScroll, nextScroll));

    lenis.scrollTo(nextScroll, {
      force: true,
      immediate: reducedMotionQuery.matches,
      duration: reducedMotionQuery.matches ? 0 : KEY_SCROLL_DURATION,
      easing: easeOutQuint,
    });
  };

  window.addEventListener("keydown", handler, { passive: false });

  return function cleanup() {
    window.removeEventListener("keydown", handler);
    document.documentElement.style.scrollBehavior = previousScrollBehavior;
  };
}

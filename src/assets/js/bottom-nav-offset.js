// Универсальный мониторинг нижней навигации.
// Пишет в :root --bottom-nav-offset: сколько места снизу занимает видимая
// fixed/sticky навигация (0, если её нет или она скрыта).
// Потребители используют --bottom-ui-offset из project-tokens.scss —
// он объединяет этот отступ с safe-area.
export default function initBottomNavOffset() {
  const bottomNav = document.getElementById("bottom-nav");
  if (!bottomNav) return;

  const root = document.documentElement;
  let frame = null;

  function update() {
    frame = null;

    const style = window.getComputedStyle(bottomNav);
    const rect = bottomNav.getBoundingClientRect();
    const viewportBottom = document.documentElement.clientHeight;
    const isPinned =
      (style.position === "fixed" || style.position === "sticky") &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.top < viewportBottom;

    const offset = isPinned
      ? Math.max(0, Math.min(viewportBottom, viewportBottom - rect.top))
      : 0;

    root.style.setProperty("--bottom-nav-offset", `${Math.round(offset)}px`);
  }

  function scheduleUpdate() {
    if (frame !== null) return;
    frame = window.requestAnimationFrame(update);
  }

  update();
  window.addEventListener("resize", scheduleUpdate);
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleUpdate);
  }
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(scheduleUpdate).observe(bottomNav);
  }
}

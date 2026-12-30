import Drawer from "bootstrap/js/dist/drawer";

// easeOutQuint = cubic-bezier(0.22, 1, 0.36, 1) — та же кривая, что у
// --drawer-transition-timing (--transition-timing-overlay) при закрытии drawer.
const easeOutQuint = (t) => 1 - (1 - t) ** 5;

// Длительность берём из --drawer-transition-duration у панели, чтобы скролл
// и закрытие drawer шли синхронно (по умолчанию .3s).
function getDrawerTransitionDuration(drawerEl) {
  const raw = getComputedStyle(drawerEl).getPropertyValue("--drawer-transition-duration").trim();
  const value = parseFloat(raw);

  if (!Number.isFinite(value) || value <= 0) return 0.3;

  return raw.endsWith("ms") ? value / 1000 : value;
}

// Закрытие drawer при клике по анкорной ссылке (#...),
// затем скролл к цели через Lenis
export function initAnchorNavigation(lenis) {
  document.addEventListener("click", (e) => {
    const link = e.target?.closest?.(
      '.drawer a[href^="#"], dialog[class*=":drawer"] a[href^="#"]',
    );
    if (!link) return;

    // На ≥lg корзина — <dialog class="lg:drawer ...">, поэтому помимо
    // обычного .drawer матчим адаптивный вариант с префиксом «:drawer».
    const drawerEl = link.closest('.drawer, dialog[class*=":drawer"]');
    if (!drawerEl) return;

    const href = link.getAttribute("href");
    if (!href || href === "#") return;

    // Обрабатываем переход сами: не даём Lenis.anchors запустить scrollTo
    // под ещё открытым drawer (lock() не блокирует программный scrollTo).
    e.preventDefault();
    e.stopPropagation();

    try {
      const drawer = Drawer.getOrCreateInstance(drawerEl);
      const duration = getDrawerTransitionDuration(drawerEl);

      // Закрываем панель и сразу (не дожидаясь конца перехода) стартуем скролл:
      // оба движения идут одновременно и с одинаковыми duration/easing.
      drawer.hide().catch((error) => {
        console.error("anchors.js: drawer hide failed", error);
      });

      lenis.unlock();
      history.replaceState(null, "", href);
      lenis.scrollTo(href, {
        userData: { isAnchor: true },
        duration,
        easing: easeOutQuint,
      });
    } catch (error) {
      console.error("anchors.js: drawer anchor navigation failed", error);
    }
  });
}

import Drawer from "bootstrap/js/dist/drawer";

// Закрытие drawer при клике по анкорной ссылке (#...),
// затем скролл к цели через Lenis
export function initAnchorNavigation(lenis) {
  document.addEventListener("click", async (e) => {
    const link = e.target?.closest?.('.drawer a[href^="#"]');
    if (!link) return;

    const drawerEl = link.closest(".drawer");
    if (!drawerEl) return;

    const href = link.getAttribute("href");
    if (!href || href === "#") return;

    // Обрабатываем переход сами: не даём Lenis.anchors запустить scrollTo
    // под ещё открытым drawer (lock() не блокирует программный scrollTo).
    e.preventDefault();
    e.stopPropagation();

    try {
      const drawer = Drawer.getOrCreateInstance(drawerEl);
      await drawer.hide();
      lenis.unlock();
      history.replaceState(null, "", href);
      // Плавный старт и торможение: без duration/easing Lenis использует
      // экспоненциальный lerp и первый кадр резко прыгает к цели.
      lenis.scrollTo(href, {
        userData: { isAnchor: true },
        duration: 0.9,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      });
    } catch (error) {
      console.error("anchors.js: drawer anchor navigation failed", error);
    }
  });
}

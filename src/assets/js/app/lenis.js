import Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Инициализация Lenis (плавный скролл)
export function createLenis() {
  const lenis = new Lenis({
    autoRaf: true,
    // Не перехватываем колесо над вложенными скролл-контейнерами
    // (.aside-scroll и т.п.): они скроллятся нативно, пока реально прокручиваются.
    allowNestedScroll: true,
    anchors: {
      userData: { isAnchor: true },
    },
  });

  // Синхронизация Lenis + ScrollTrigger
  lenis.on("scroll", () => ScrollTrigger.update());

  return lenis;
}

import Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { easeOutQuint } from "./scroll/easing.js";

// Инициализация Lenis (плавный скролл)
export function createLenis() {
  const lenis = new Lenis({
    autoRaf: true,
    // Более отзывчивое колесо на длинном меню (дефолт Lenis — 0.1).
    lerp: 0.15,
    // Тач оставляем нативному скроллу браузера.
    syncTouch: false,
    // Не перехватываем колесо над вложенными скролл-контейнерами
    // (.aside-scroll и т.п.): они скроллятся нативно, пока реально прокручиваются.
    allowNestedScroll: true,
    anchors: {
      duration: 0.5,
      easing: easeOutQuint,
      userData: { isAnchor: true },
    },
  });

  // Синхронизация Lenis + ScrollTrigger
  lenis.on("scroll", () => ScrollTrigger.update());

  return lenis;
}

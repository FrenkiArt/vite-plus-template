import IMask from "imask";
import "bootstrap/js/dist/dialog";
import Drawer from "bootstrap/js/dist/drawer";
import ScrollSpy from "bootstrap/js/dist/scrollspy";

import Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import initSmartSticky from "./sticky-smart.js";
import initScrollAnimations from "./scroll-animations.js";
import initBottomUiOffset from "./bottom-ui-offset.js";
import initOverlayAutofocus from "./overlay-focus.js";
import initProductGalleries from "./product-gallery.js";
import initCart from "./cart/index.js";
import initFloatNav from "./float-nav.js";

// Каждая подсистема запускается отдельно: ошибка в одной не мешает остальным.
function safeInit(name, fn) {
  try {
    fn();
  } catch (error) {
    console.error(`my.js: ${name} failed`, error);
  }
}

// Инициализация Lenis (плавный скролл)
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

// Блокируем жесты Lenis при открытии drawer/dialog через lock()/unlock().
// stop() добавляет lenis-stopped с overflow: clip и скрывает скроллбар раньше,
// чем Bootstrap scroll-lock успеет измерить его ширину для padding-right.
// Перед открытием обновляем границы контейнера для боковых drawer и
// останавливаем текущий glide, чтобы страница не доскролливалась под оверлеем.
const syncOverlayLayout = () => {
  syncDrawerContainerBounds();
  lenis.reset();
  lenis.lock();
};
document.addEventListener("show.bs.drawer", syncOverlayLayout);
document.addEventListener("hidden.bs.drawer", () => lenis.unlock());
document.addEventListener("show.bs.dialog", syncOverlayLayout);
document.addEventListener("hidden.bs.dialog", () => lenis.unlock());

// Привязка боковых drawer к внутренним краям .container, а не к viewport.
// В modal-режиме top-layer остаётся шириной во весь viewport, а контейнер
// после scroll-lock сохраняет позицию за счёт padding-right у html.
function syncDrawerContainerBounds() {
  const container =
    document.querySelector(".header .container") ||
    document.querySelector(".container");
  if (!container) return;

  const style = getComputedStyle(container);
  const rect = container.getBoundingClientRect();
  const paddingLeft = parseFloat(style.paddingLeft) || 0;
  const paddingRight = parseFloat(style.paddingRight) || 0;
  const start = rect.left + paddingLeft;
  const end = window.innerWidth - (rect.right - paddingRight);

  document.documentElement.style.setProperty(
    "--drawer-container-start",
    `${Math.max(0, start)}px`,
  );
  document.documentElement.style.setProperty(
    "--drawer-container-end",
    `${Math.max(0, end)}px`,
  );
}

// Закрытие drawer при клике по анкорной ссылке (#...),
// затем скролл к цели через Lenis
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
    console.error("my.js: drawer anchor navigation failed", error);
  }
});

// Инициализация при загрузке DOM-дерева
document.addEventListener("DOMContentLoaded", () => {
  safeInit("tel masks", initTelMasks);
  safeInit("scroll animations", initScrollAnimations);
  safeInit("smart sticky", () => initSmartSticky(lenis));
  safeInit("bottom ui offset", initBottomUiOffset);
  safeInit("overlay autofocus", initOverlayAutofocus);
  safeInit("product galleries", initProductGalleries);
  safeInit("cart", initCart);
  safeInit("float nav", initFloatNav);

  syncDrawerContainerBounds();
  window.addEventListener("resize", syncDrawerContainerBounds);

  enableHorizontalScroll("[data-xscroll]");

  document.querySelectorAll("[data-btncopy]").forEach((btn) => {
    btn.addEventListener("click", btnCopyHandler);
  });

  //initDynamicDialogs();

  if (document.querySelector(".window-size")) {
    checkWindowSize();
    window.addEventListener("resize", checkWindowSize);
  }

  const dataSpyList = document.querySelectorAll('[data-bs-spy="scroll"]');
  dataSpyList.forEach((dataSpyEl) => {
    safeInit("scrollspy", () => {
      ScrollSpy.getInstance(dataSpyEl)?.dispose();
      new ScrollSpy(dataSpyEl, {
        threshold: [0.1, 0.5, 0.9],
      });
    });
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() =>
      safeInit("tight lists", () => initTightLists(".prose")),
    );
  } else {
    window.addEventListener("load", () =>
      safeInit("tight lists", () => initTightLists(".prose")),
    );
  }
});

// Функция инициализации масок телефонных номеров
function initTelMasks() {
  const telInputs = document.querySelectorAll("input[type=tel]");
  telInputs.forEach((el) => {
    IMask(el, {
      mask: "+{7} 000 000 00 00",
    });
  });
}

// Авто-определение однострочных списков
function initTightLists(container) {
  const root = container ? document.querySelector(container) : document;
  if (!root) return;
  const lists = root.querySelectorAll("ul, ol");

  for (const list of lists) {
    const items = list.querySelectorAll(":scope > li");
    let allSingleLine = true;

    for (const li of items) {
      const lh = parseFloat(getComputedStyle(li).lineHeight);
      if (li.scrollHeight > lh + 1) {
        allSingleLine = false;
        break;
      }
    }

    if (allSingleLine && items.length > 0) {
      list.classList.add("tight");
    }
  }
}

function enableHorizontalScroll(selector) {
  const elements = document.querySelectorAll(selector);

  elements.forEach((el) => {
    el.addEventListener(
      "wheel",
      (e) => {
        if (el.scrollWidth <= el.clientWidth) return;

        e.stopPropagation();
        e.preventDefault();
        el.scrollBy({ left: e.deltaY, behavior: "smooth" });
      },
      { passive: false },
    );
  });
}

function btnCopyHandler(e) {
  // Сохраняем элемент в переменную синхронно
  const targetElement = e.currentTarget;

  // Проверяем существование элемента
  if (!targetElement) {
    console.error("Элемент не найден");
    return;
  }

  // Извлекаем данные из атрибута
  const htmlContent = targetElement.getAttribute("data-btncopy");
  if (!htmlContent) return;

  // Создаем временный контейнер для преобразования HTML в текст
  const container = document.createElement("div");
  container.innerHTML = htmlContent;

  // Преобразуем HTML в чистый текст с переносами
  const formattedText = Array.from(container.childNodes)
    .map((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent.trim();
      } else if (node.nodeName === "BR") {
        return "\n";
      }
      return "";
    })
    .join("")
    .replace(/\s+/g, " ") // Убираем лишние пробелы
    .replace(/\n /g, "\n") // Чистим пробелы после переносов
    .trim();

  // Копируем в буфер обмена
  if (!navigator.clipboard) {
    console.error("Буфер обмена недоступен");
    return;
  }

  navigator.clipboard
    .writeText(formattedText)
    .then(() => {
      console.log("Данные скопированы!");

      // Визуальный фидбек с проверкой существования элемента
      if (document.body.contains(targetElement)) {
        targetElement.classList.add("copied");
        setTimeout(() => {
          if (document.body.contains(targetElement)) {
            targetElement.classList.remove("copied");
          }
        }, 2000);
      }
    })
    .catch((err) => {
      console.error("Ошибка копирования:", err);
    });
}

const checkWindowSize = () => {
  const windowSize = document.querySelector(".window-size");
  if (!windowSize) return;
  windowSize.textContent = window.innerWidth;
};

// Заполнение динамических Dialog данными кнопки-триггера
function initDynamicDialogs() {
  const dialogElements = document.querySelectorAll("[data-dialog-changeable]");

  dialogElements.forEach((dialogEl) => {
    dialogEl.addEventListener("show.bs.dialog", (event) => {
      const button = event.relatedTarget;
      if (!button) return;

      const newTitle = button.getAttribute("data-dialog-title");
      const newSubTitle = button.getAttribute("data-dialog-subtitle");
      const whomInfo = button.getAttribute("data-whom");
      const newText = button.getAttribute("data-dialog-text");
      const btnInnerText = button.getAttribute("data-dialog-btn-text");

      const dialogTitleEl = dialogEl.querySelector("[data-dialog-title]");
      const dialogSubTitleEl = dialogEl.querySelector("[data-dialog-subtitle]");
      const dialogTextEl = dialogEl.querySelector("[data-dialog-text]");
      const dialogWhomEl = dialogEl.querySelector("[data-whom]");
      const dialogBtnEl = dialogEl.querySelector("[data-dialog-btn-text]");

      if (dialogTitleEl && newTitle) {
        dialogTitleEl.textContent = newTitle;
      }
      if (dialogSubTitleEl && newSubTitle) {
        dialogSubTitleEl.textContent = newSubTitle;
      }
      if (dialogTextEl && newText) {
        dialogTextEl.textContent = newText;
      }
      if (dialogWhomEl && whomInfo) {
        dialogWhomEl.value = whomInfo;
      }
      if (btnInnerText && dialogBtnEl) {
        dialogBtnEl.textContent = btnInnerText;
      }
    });
  });
}

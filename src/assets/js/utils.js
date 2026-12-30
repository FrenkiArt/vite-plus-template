import IMask from "imask";
import ScrollSpy from "bootstrap/js/dist/scrollspy";

// Каждая подсистема запускается отдельно: ошибка в одной не мешает остальным.
export function safeInit(name, fn) {
  try {
    fn();
  } catch (error) {
    console.error(`my.js: ${name} failed`, error);
  }
}

// Функция инициализации масок телефонных номеров
export function initTelMasks() {
  const telInputs = document.querySelectorAll("input[type=tel]");

  telInputs.forEach((el) => {
    const mask = IMask(el, {
      mask: "+{7} 000 000 00 00",
      lazy: false,
      placeholderChar: " ",
      prepare(appended, masked) {
        if (masked.rawInputValue === "") {
          const digits = appended.replace(/\D/g, "");

          // Вставка полного номера 8XXXXXXXXXX или 7XXXXXXXXXX -> отрезаем ведущую 8/7
          if (digits.length === 11 && (digits.startsWith("8") || digits.startsWith("7"))) {
            return digits.slice(1);
          }

          // Одиночная 8 или 7 в начале: не даём попасть в код оператора,
          // но ставим флаг, чтобы при необходимости отличать от ввода 9XX
          if (digits === "8" || digits === "7") {
            el.dataset.skippedPrefix = digits;
            return "";
          }
        }

        return appended;
      },
    });

    // Если пользователь нажал 8/7 в пустом поле и ждёт, что маска «ожила»,
    // при потере фокуса без цифр просто чистим флаг
    el.addEventListener("blur", () => {
      if (!mask.rawInputValue) {
        delete el.dataset.skippedPrefix;
      }
    });
  });
}

// Авто-определение однострочных списков
export function initTightLists(container) {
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

export function enableHorizontalScroll(selector) {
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

export function btnCopyHandler(e) {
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

export const checkWindowSize = () => {
  const windowSize = document.querySelector(".window-size");
  if (!windowSize) return;
  windowSize.textContent = window.innerWidth;
};

export function initScrollSpy() {
  const dataSpyList = document.querySelectorAll('[data-bs-spy="scroll"]');
  dataSpyList.forEach((dataSpyEl) => {
    safeInit("scrollspy", () => {
      ScrollSpy.getInstance(dataSpyEl)?.dispose();
      new ScrollSpy(dataSpyEl, {
        threshold: [0.1, 0.5, 0.9],
      });
    });
  });
}

// Заполнение динамических Dialog данными кнопки-триггера
export function initDynamicDialogs() {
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

// Плавающая кнопка навигации (.float-nav-toggle) показывается только после
// того, как обычный блок чипсов категорий ([data-float-nav-chips]) ушёл вверх
// за пределы экрана.
//
// Используется IntersectionObserver: во время скролла нет ни одного
// scroll-обработчика и ни одного getBoundingClientRect().

const CHIPS_SELECTOR = "[data-float-nav-chips]";
const TOGGLE_SELECTOR = ".float-nav-toggle";
const START_DRAWER_SELECTOR = ".drawer-start";
const HIDDEN_CLASS = "is-float-hidden";
const SCROLL_BUFFER = 24;

function isFocusInside(elements) {
  const active = document.activeElement;
  return elements.some((element) => element === active || element.contains(active));
}

// Фокус, поставленный скриптом (Bootstrap возвращает его на кнопку после
// закрытия шторки), при клике мышью не является видимым (:focus-visible).
function blurPointerFocus(elements) {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return;
  if (!isFocusInside(elements)) return;
  let focusVisible = true;
  try {
    focusVisible = active.matches(":focus-visible");
  } catch {
    return;
  }
  if (!focusVisible) active.blur();
}

export default function initFloatNav() {
  const chips = document.querySelector(CHIPS_SELECTOR);
  const toggles = Array.from(document.querySelectorAll(TOGGLE_SELECTOR));
  if (!chips || toggles.length === 0) return;

  const openStartDrawers = new Set();
  let chipsPassed = false;

  function shouldHide() {
    return !chipsPassed && openStartDrawers.size === 0 && !isFocusInside(toggles);
  }

  function applyState(hidden) {
    for (const toggle of toggles) {
      if (toggle.classList.contains(HIDDEN_CLASS) !== hidden) {
        toggle.classList.toggle(HIDDEN_CLASS, hidden);
      }
      if (toggle.hasAttribute("inert") !== hidden) {
        toggle.toggleAttribute("inert", hidden);
      }
      if (hidden) {
        if (toggle.getAttribute("aria-hidden") !== "true") {
          toggle.setAttribute("aria-hidden", "true");
        }
      } else if (toggle.hasAttribute("aria-hidden")) {
        toggle.removeAttribute("aria-hidden");
      }
    }
  }

  function sync() {
    applyState(shouldHide());
  }

  document
    .querySelectorAll(`${START_DRAWER_SELECTOR}[open]`)
    .forEach((drawer) => openStartDrawers.add(drawer));

  // IntersectionObserver сам отслеживает, ушёл ли блок чипсов вверх за экран,
  // в том числе при смене ширины окна, переносе строк и подгрузке шрифтов.
  if (typeof IntersectionObserver === "function") {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        // Показываем кнопку, только когда блок НЕ пересекает экран и его нижняя
        // граница уже ушла выше верхней кромки viewport.
        chipsPassed = !entry.isIntersecting && entry.boundingClientRect.bottom <= 0;
        sync();
      },
      {
        root: null,
        rootMargin: `${SCROLL_BUFFER}px 0px 0px 0px`,
        threshold: 0,
      },
    );
    observer.observe(chips);
  } else {
    // Fallback для очень старых браузеров без IntersectionObserver.
    let chipsBottom = 0;
    const measure = () => {
      chipsBottom = chips.getBoundingClientRect().bottom + window.scrollY;
      chipsPassed = window.scrollY > chipsBottom + SCROLL_BUFFER;
      sync();
    };
    measure();
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener(
      "scroll",
      () => {
        const next = window.scrollY > chipsBottom + SCROLL_BUFFER;
        if (next === chipsPassed) return;
        chipsPassed = next;
        sync();
      },
      { passive: true },
    );
  }

  // Начальное состояние до первого коллбека observer.
  sync();

  // Фокус внутри кнопки (например, после закрытия шторки) — не скрываем.
  for (const toggle of toggles) {
    toggle.addEventListener("focusin", sync);
    toggle.addEventListener("focusout", () => {
      window.requestAnimationFrame(sync);
    });
  }

  document.addEventListener("show.bs.drawer", (event) => {
    if (event.defaultPrevented) return;
    const drawer = event.target;
    if (!(drawer instanceof Element)) return;
    if (!drawer.matches(START_DRAWER_SELECTOR)) return;
    openStartDrawers.add(drawer);
    sync();
  });

  document.addEventListener("hidden.bs.drawer", (event) => {
    const drawer = event.target;
    if (!(drawer instanceof Element)) return;
    if (!openStartDrawers.delete(drawer)) return;
    blurPointerFocus(toggles);
    sync();
  });
}

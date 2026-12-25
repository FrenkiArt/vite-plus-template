// Плавающая кнопка навигации (.float-nav-toggle) показывается только после
// того, как пользователь проскроллил ниже блока чипсов категорий.
//
// Нижняя граница чипсов считается относительно документа и пересчитывается
// при resize / изменении высоты блока (ResizeObserver, load, шрифты).
// Состояние обновляется в requestAnimationFrame по пассивному scroll.

const CHIPS_SELECTOR = "[data-float-nav-chips]";
const TOGGLE_SELECTOR = ".float-nav-toggle";
const START_DRAWER_SELECTOR = ".drawer-start";
const HIDDEN_CLASS = "is-float-hidden";
const SCROLL_BUFFER = 24;

function isFocusInside(elements) {
  const active = document.activeElement;
  return elements.some(
    (element) => element === active || element.contains(active),
  );
}

export default function initFloatNav() {
  const chips = document.querySelector(CHIPS_SELECTOR);
  const toggles = Array.from(document.querySelectorAll(TOGGLE_SELECTOR));
  if (!chips || toggles.length === 0) return;

  // Открытые боковые шторки: пока они открыты (или закрываются), кнопку
  // не скрываем, чтобы не сломать возврат фокуса на триггер.
  const openStartDrawers = new Set();
  let chipsBottom = 0;
  let frame = null;

  function measureChipsBottom() {
    chipsBottom = chips.getBoundingClientRect().bottom + window.scrollY;
    return chipsBottom;
  }

  function isBelowChips() {
    return window.scrollY > chipsBottom + SCROLL_BUFFER;
  }

  function shouldHide() {
    return (
      !isBelowChips() &&
      openStartDrawers.size === 0 &&
      !isFocusInside(toggles)
    );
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

  function runFrame() {
    frame = null;
    sync();
  }

  function scheduleSync() {
    if (frame !== null) return;
    frame = window.requestAnimationFrame(runFrame);
  }

  function remeasure() {
    measureChipsBottom();
    scheduleSync();
  }

  document
    .querySelectorAll(`${START_DRAWER_SELECTOR}[open]`)
    .forEach((drawer) => openStartDrawers.add(drawer));

  // Начальное состояние считаем сразу (в том числе при открытии по якорю),
  // не дожидаясь scroll/resize.
  measureChipsBottom();
  sync();

  // Пассивный scroll: только планируем пересчёт состояния в rAF.
  window.addEventListener("scroll", scheduleSync, { passive: true });
  window.addEventListener("resize", remeasure);
  window.addEventListener("load", remeasure);
  window.addEventListener("pageshow", remeasure);
  window.addEventListener("hashchange", remeasure);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", remeasure);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(remeasure).catch(() => {});
  }

  // Высота блока чипсов меняется при переносе на несколько строк —
  // пересчитываем нижнюю границу и обновляем состояние.
  if (typeof ResizeObserver === "function") {
    const resizeObserver = new ResizeObserver(remeasure);
    resizeObserver.observe(chips, { box: "border-box" });
  }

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
    sync();
  });
}

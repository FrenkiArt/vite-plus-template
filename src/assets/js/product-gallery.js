import { getCartItems } from "./cart/index.js";

const ADD_PLUS_PATH = "M12 5v14M5 12h14";
const ADD_CHECK_PATH = "M5 13l4 4L19 7";
// Сколько держится галочка, прежде чем смениться числом товара в корзине.
const ADD_CHECK_MS = 1000;

// Кнопки «+» карточек и их состояние: один слушатель cart:change на страницу.
const addButtons = new Map();
let cartListenerBound = false;

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function pulseElement(el) {
  if (prefersReducedMotion()) return;
  el.classList.remove("is-updated");
  void el.offsetWidth; // reflow, чтобы анимация запустилась заново
  el.classList.add("is-updated");
}

function getCartQtyMap() {
  const map = new Map();
  for (const item of getCartItems()) {
    map.set(String(item.id), item.qty);
  }
  return map;
}

// Рисует состояние кнопки: «+» → галочка → число товара в корзине.
function renderAddButton(button) {
  const state = addButtons.get(button);
  if (!state) return;

  const { qty, checking, iconPath, countEl, title } = state;
  const showCount = !checking && qty > 0;

  iconPath.setAttribute("d", checking ? ADD_CHECK_PATH : ADD_PLUS_PATH);
  button.dataset.cartState = checking ? "check" : showCount ? "count" : "idle";

  if (showCount) {
    const nextCount = String(qty);
    if (countEl.textContent !== nextCount) countEl.textContent = nextCount;
  }

  button.setAttribute(
    "aria-label",
    qty > 0
      ? `В корзине ${qty} шт. Добавить ещё: ${title}`
      : `Добавить в корзину: ${title}`,
  );
}

function setAddButtonQty(button, nextQty) {
  const state = addButtons.get(button);
  if (!state) return;

  const prevQty = state.qty;
  if (prevQty === nextQty) return;

  state.qty = nextQty;
  renderAddButton(button);

  // Число изменилось на другое ненулевое — короткий «толчок».
  if (!state.checking && prevQty > 0 && nextQty > 0) {
    pulseElement(state.countEl);
  }
}

function handleCartChange(event) {
  const items = Array.isArray(event?.detail?.items)
    ? event.detail.items
    : getCartItems();
  const qtyById = new Map();
  for (const item of items) {
    qtyById.set(String(item.id), Number(item.qty) || 0);
  }

  for (const button of addButtons.keys()) {
    if (!button.isConnected) {
      clearTimeout(addButtons.get(button)?.checkTimer);
      addButtons.delete(button);
      continue;
    }
    const id = button.dataset.id?.trim() ?? "";
    setAddButtonQty(button, qtyById.get(id) ?? 0);
  }
}

function initAddButton(button) {
  if (addButtons.has(button)) return;

  const iconWrap = button.querySelector(".product-gallery__add-icon");
  const iconPath = iconWrap?.querySelector("svg path");
  const countEl = button.querySelector(".product-gallery__add-count");
  if (!iconPath || !countEl) return;

  const state = {
    id: button.dataset.id?.trim() ?? "",
    title: button.dataset.title?.trim() || "товар",
    qty: 0,
    checking: false,
    checkTimer: null,
    iconWrap,
    iconPath,
    countEl,
  };
  addButtons.set(button, state);

  button.addEventListener("click", () => {
    // Модуль корзины добавит товар по этому же клику (его слушатель на document).
    state.checking = true;
    renderAddButton(button);

    if (!prefersReducedMotion()) {
      iconWrap.classList.remove("is-popping");
      void iconWrap.offsetWidth;
      iconWrap.classList.add("is-popping");
    }

    clearTimeout(state.checkTimer);
    state.checkTimer = setTimeout(() => {
      state.checkTimer = null;
      state.checking = false;
      renderAddButton(button);
    }, ADD_CHECK_MS);
  });

  renderAddButton(button);
}

function initAddButtons() {
  document.querySelectorAll(".product-gallery__add").forEach(initAddButton);

  // Если корзина уже загружена (например, кнопки добавлены позже) — сразу
  // показываем актуальные числа.
  const qtyById = getCartQtyMap();
  for (const [button, state] of addButtons) {
    setAddButtonQty(button, qtyById.get(state.id) ?? 0);
  }

  if (!cartListenerBound) {
    cartListenerBound = true;
    document.addEventListener("cart:change", handleCartChange);
  }
}

export default function initProductGalleries() {
  initAddButtons();

  document.querySelectorAll("[data-gallery]").forEach((gallery) => {
    if (gallery.dataset.galleryReady === "true") return;

    const track = gallery.querySelector(".product-gallery__track");

    gallery.dataset.galleryReady = "true";

    // Если фото не загрузилось, вместо иконки битого изображения оставляем подложку галереи
    track?.querySelectorAll("img").forEach((img) => {
      const markBroken = () => img.classList.add("is-error");
      const markLoaded = () => img.classList.remove("is-error");
      img.addEventListener("error", markBroken);
      img.addEventListener("load", markLoaded);
      if (img.complete) {
        img.naturalWidth > 0 ? markLoaded() : markBroken();
      }
    });

    // Карточка может быть без фото: кнопка «+» работает и без трека
    if (!track) return;

    const zonesEl = gallery.querySelector(".product-gallery__zones");
    const dotsEl = gallery.querySelector(".product-gallery__dots");
    const slides = [...track.children];
    slides.forEach((slide, i) =>
      slide.classList.toggle("is-active", i === 0),
    );

    if (slides.length <= 1) {
      gallery.classList.add("is-single");
      dotsEl?.remove();
      zonesEl?.remove();
      return;
    }

    const dots = slides.map((_, i) => {
      const dot = document.createElement("span");
      dot.className =
        "product-gallery__dot" + (i === 0 ? " is-active" : "");
      dotsEl?.appendChild(dot);
      return dot;
    });

    let activeIndex = 0;

    const setActive = (index) => {
      activeIndex = index;
      slides.forEach((slide, i) =>
        slide.classList.toggle("is-active", i === index),
      );
      dots.forEach((dot, i) => dot.classList.toggle("is-active", i === index));
    };

    slides.forEach((_, i) => {
      if (!zonesEl) return;
      const zone = document.createElement("div");
      zone.className = "product-gallery__zone";
      zone.addEventListener("mouseenter", () => setActive(i));
      zonesEl.appendChild(zone);
    });

    // Свайп на тач-устройствах: горизонтальный жест переключает слайд
    let swipeStart = null;
    gallery.addEventListener("pointerdown", (event) => {
      if (
        event.pointerType === "mouse" ||
        event.target.closest(".product-gallery__add")
      ) {
        return;
      }
      swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });

    gallery.addEventListener("pointerup", (event) => {
      if (!swipeStart || event.pointerId !== swipeStart.id) return;

      const dx = event.clientX - swipeStart.x;
      const dy = event.clientY - swipeStart.y;
      swipeStart = null;

      if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;

      const next = Math.max(
        0,
        Math.min(slides.length - 1, activeIndex + (dx < 0 ? 1 : -1)),
      );
      if (next !== activeIndex) setActive(next);
    });

    gallery.addEventListener("pointercancel", () => {
      swipeStart = null;
    });
  });
}

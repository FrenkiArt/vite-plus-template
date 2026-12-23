export default function initProductGalleries() {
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

    // Обратная связь на добавление в корзину: плюс → галочка на 1 секунду
    const addButton = gallery.querySelector(".product-gallery__add");
    const addIconPath = addButton?.querySelector("svg path");
    if (addButton && addIconPath) {
      const defaultPath = addIconPath.getAttribute("d") || "M12 5v14M5 12h14";
      const addedPath = "M5 13l4 4L19 7";
      let resetTimer;

      addButton.addEventListener("click", () => {
        addIconPath.setAttribute("d", addedPath);
        addButton.classList.add("is-added");

        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          addIconPath.setAttribute("d", defaultPath);
          addButton.classList.remove("is-added");
        }, 1000);
      });
    }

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

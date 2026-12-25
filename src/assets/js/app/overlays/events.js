// Привязка боковых drawer к внутренним краям .container, а не к viewport.
// В modal-режиме top-layer остаётся шириной во весь viewport, а контейнер
// после scroll-lock сохраняет позицию за счёт padding-right у html.
export function syncDrawerContainerBounds() {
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

// Блокируем жесты Lenis при открытии drawer/dialog через lock()/unlock().
// stop() добавляет lenis-stopped с overflow: clip и скрывает скроллбар раньше,
// чем Bootstrap scroll-lock успеет измерить его ширину для padding-right.
// Перед открытием обновляем границы контейнера для боковых drawer и
// останавливаем текущий glide, чтобы страница не доскролливалась под оверлеем.
export function initOverlayEvents(lenis) {
  const syncOverlayLayout = () => {
    syncDrawerContainerBounds();
    lenis.reset();
    lenis.lock();
  };

  document.addEventListener("show.bs.drawer", syncOverlayLayout);
  document.addEventListener("hidden.bs.drawer", () => lenis.unlock());
  document.addEventListener("show.bs.dialog", syncOverlayLayout);
  document.addEventListener("hidden.bs.dialog", () => lenis.unlock());
}

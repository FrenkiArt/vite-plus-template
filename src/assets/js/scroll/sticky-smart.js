export default function initSmartSticky(lenis) {
  const header = document.querySelector("[data-sticky-smart]");
  if (!header) return;

  let headerHeight = 0;
  let isHidden = false;
  let hasShadow = false;

  function updateHeight() {
    const nextHeight = header.offsetHeight;
    if (nextHeight === headerHeight) return;
    headerHeight = nextHeight;
    document.documentElement.style.setProperty("--header-height", `${headerHeight}px`);
  }

  updateHeight();

  // Обновляем кэш высоты при изменении ширины окна, переносе строк или шрифтах.
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(updateHeight);
    ro.observe(header, { box: "border-box" });
  }
  window.addEventListener("resize", updateHeight, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateHeight).catch(() => {});
  }

  lenis.on("scroll", (e) => {
    if (e.userData?.isAnchor) return;

    const scrollY = e.animatedScroll;
    let nextHidden = isHidden;

    if (scrollY > headerHeight) {
      const dir = Math.sign(e.velocity);
      if (dir > 0) nextHidden = true;
      else if (dir < 0) nextHidden = false;
    } else {
      nextHidden = false;
    }

    if (nextHidden !== isHidden) {
      isHidden = nextHidden;
      header.classList.toggle("sticky-hidden", isHidden);
    }

    const nextShadow = scrollY > 0 && !isHidden;
    if (nextShadow !== hasShadow) {
      hasShadow = nextShadow;
      header.classList.toggle("sticky-shadow", hasShadow);
    }
  });
}

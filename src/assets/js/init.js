import "bootstrap/js/dist/dialog";

import { createLenis } from "./lenis.js";
import {
  initOverlayEvents,
  syncDrawerContainerBounds,
} from "./overlays/events.js";
import { initAnchorNavigation } from "./anchors.js";
import initScrollAnimations from "./scroll/scroll-animations.js";
import initSmartSticky from "./scroll/sticky-smart.js";
import initBottomUiOffset from "./scroll/bottom-ui-offset.js";
import { initLenisKeyboardNav } from "./scroll/keyboard-nav.js";
import initOverlayAutofocus from "./overlays/focus.js";
import initFloatNav from "./scroll/float-nav.js";
import {
  safeInit,
  initTelMasks,
  initTightLists,
  enableHorizontalScroll,
  btnCopyHandler,
  checkWindowSize,
  initScrollSpy,
} from "./utils.js";
import initProductGalleries from "./product-gallery.js";
import initCart from "./cart/index.js";

const lenis = createLenis();

// Мгновенная навигация по PageUp/PageDown/Home/End (с cleanup).
const cleanupLenisKeyboardNav = initLenisKeyboardNav(lenis);
window.addEventListener("beforeunload", cleanupLenisKeyboardNav, { once: true });

initOverlayEvents(lenis);
initAnchorNavigation(lenis);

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

  initScrollSpy();

  /* if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() =>
      safeInit("tight lists", () => initTightLists(".prose")),
    );
  } else {
    window.addEventListener("load", () =>
      safeInit("tight lists", () => initTightLists(".prose")),
    );
  } */
});

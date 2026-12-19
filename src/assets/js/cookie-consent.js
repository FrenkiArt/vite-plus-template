// Cookie-баннер: выбор категорий cookie хранится в localStorage.
// Счётчики подключаются в cookie-integrations.js и запускаются только
// после согласия на соответствующую категорию (analytics / marketing).
// В консоли браузера: cookieConsent.reset() — сбросить выбор и вернуть баннер.

import {
  loadAnalyticsIntegrations,
  loadMarketingIntegrations,
} from "./cookie-integrations.js";

const STORAGE_KEY = "cookie-consent";
const LEGACY_STORAGE_KEY = "cookie-consent-v1";
const CONSENT_VERSION = 1;
const TRANSITION_FALLBACK_MS = 400;

function readConsent() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const data = JSON.parse(raw);
    if (
      !data ||
      data.version !== CONSENT_VERSION ||
      typeof data.analytics !== "boolean" ||
      typeof data.marketing !== "boolean"
    ) {
      return null;
    }

    return {
      version: CONSENT_VERSION,
      necessary: true,
      analytics: data.analytics,
      marketing: data.marketing,
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
    };
  } catch {
    return null;
  }
}

function writeConsent(categories) {
  const consent = {
    version: CONSENT_VERSION,
    necessary: true,
    analytics: Boolean(categories.analytics),
    marketing: Boolean(categories.marketing),
    updatedAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
  } catch {
    // Без localStorage выбор действует до перезагрузки страницы.
  }

  return consent;
}

function consentState(consent) {
  if (consent.analytics && consent.marketing) return "all";
  if (!consent.analytics && !consent.marketing) return "necessary";
  return "custom";
}

function applyConsent(consent, isUpdate) {
  document.documentElement.dataset.cookieConsent = consentState(consent);
  if (consent.analytics) loadAnalyticsIntegrations();
  if (consent.marketing) loadMarketingIntegrations();
  document.dispatchEvent(
    new CustomEvent("cookie-consent:change", {
      detail: { ...consent, isUpdate },
    }),
  );
}

function removeStoredConsent() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Без localStorage сбрасываем только состояние на странице.
  }
}

function initCookieBanner() {
  const banner = document.getElementById("cookieBanner");
  if (!banner) {
    // Баннера нет на странице: API остаётся доступным, вызовы не падают.
    window.cookieConsent = Object.freeze({
      get: readConsent,
      openSettings: () => {},
      reset: () => {
        removeStoredConsent();
        delete document.documentElement.dataset.cookieConsent;
      },
    });
    return;
  }

  const title = document.getElementById("cookieBannerTitle");
  const settingsPanel = document.getElementById("cookieBannerSettings");
  const analyticsInput = banner.querySelector('[data-cookie-category="analytics"]');
  const marketingInput = banner.querySelector('[data-cookie-category="marketing"]');
  const acceptAllButton = banner.querySelector('[data-cookie-action="accept-all"]');
  const settingsButton = banner.querySelector('[data-cookie-action="settings"]');
  const saveButton = banner.querySelector('[data-cookie-action="save"]');

  let savedConsent = readConsent();
  let hideTimer = null;
  let lastFocused = null;
  let restoreFocusOnClose = false;

  function fillInputs(consent) {
    if (analyticsInput) analyticsInput.checked = Boolean(consent && consent.analytics);
    if (marketingInput) marketingInput.checked = Boolean(consent && consent.marketing);
  }

  function setSettingsMode(enabled) {
    banner.classList.toggle("is-settings", enabled);
    if (settingsPanel) settingsPanel.hidden = !enabled;
    if (acceptAllButton) acceptAllButton.hidden = enabled;
    if (saveButton) saveButton.hidden = !enabled;
    if (settingsButton) {
      settingsButton.setAttribute("aria-expanded", String(enabled));
      settingsButton.textContent = enabled ? "Свернуть" : "Настроить";
    }
  }

  function showBanner() {
    window.clearTimeout(hideTimer);
    const wasHidden = banner.hidden;
    banner.hidden = false;

    if (wasHidden) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => banner.classList.add("is-visible"));
      });
    } else {
      banner.classList.add("is-visible");
    }
  }

  function hideBanner() {
    banner.classList.remove("is-visible");
    window.clearTimeout(hideTimer);

    const focusTarget = restoreFocusOnClose ? lastFocused : null;
    if (banner.contains(document.activeElement)) {
      document.activeElement.blur();
    }

    hideTimer = window.setTimeout(() => {
      banner.hidden = true;
      setSettingsMode(false);

      if (focusTarget && document.contains(focusTarget)) {
        focusTarget.focus({ preventScroll: true });
      }
    }, TRANSITION_FALLBACK_MS);

    lastFocused = null;
    restoreFocusOnClose = false;
  }

  function openSettings(trigger) {
    fillInputs(savedConsent);
    setSettingsMode(true);
    lastFocused = trigger || null;
    restoreFocusOnClose = Boolean(trigger);
    showBanner();

    // Фокус переносим после кадра, в котором баннер получил .is-visible:
    // у скрытого (visibility: hidden) элемента фокус не ставится.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        title?.focus({ preventScroll: true });
      });
    });
  }

  function saveAndClose(categories) {
    savedConsent = writeConsent(categories);
    applyConsent(savedConsent, true);
    hideBanner();
  }

  function resetConsent() {
    window.clearTimeout(hideTimer);
    removeStoredConsent();

    savedConsent = null;
    lastFocused = null;
    restoreFocusOnClose = false;
    delete document.documentElement.dataset.cookieConsent;
    fillInputs(null);
    setSettingsMode(false);
    showBanner();
  }

  banner.addEventListener("click", (event) => {
    const action = event.target?.closest?.("[data-cookie-action]");
    if (!action) return;

    switch (action.dataset.cookieAction) {
      case "accept-all":
        saveAndClose({ analytics: true, marketing: Boolean(marketingInput) });
        break;
      case "necessary":
        saveAndClose({ analytics: false, marketing: false });
        break;
      case "save":
        saveAndClose({
          analytics: Boolean(analyticsInput && analyticsInput.checked),
          marketing: Boolean(marketingInput && marketingInput.checked),
        });
        break;
      case "settings":
        setSettingsMode(!banner.classList.contains("is-settings"));
        break;
    }
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target?.closest?.("[data-cookie-settings]");
    if (!trigger) return;

    event.preventDefault();
    openSettings(trigger);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!banner.hidden && banner.classList.contains("is-settings")) {
      setSettingsMode(false);
      settingsButton?.focus({ preventScroll: true });
    }
  });

  fillInputs(savedConsent);
  setSettingsMode(false);

  if (savedConsent) {
    applyConsent(savedConsent, false);
  } else {
    showBanner();
  }

  window.cookieConsent = Object.freeze({
    get: readConsent,
    openSettings: () => openSettings(null),
    reset: resetConsent,
  });
}

function startCookieBanner() {
  try {
    initCookieBanner();
  } catch (error) {
    console.error("cookie-consent: init failed", error);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startCookieBanner, { once: true });
} else {
  startCookieBanner();
}

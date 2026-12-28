// Шаблоны подключения счётчиков к cookie-баннеру.
// Пока ID не заполнены, ничего не загружается.
// После вставки ID счётчик запускается автоматически, когда пользователь
// даёт согласие на соответствующую категорию (analytics / marketing).

// --- Аналитика -------------------------------------------------------------

// Яндекс.Метрика: номер счётчика берётся из meta-тега, который выводит MODX
// (значение из ClientConfig — company_yandex_metrika_id).
const YANDEX_METRIKA_ID =
  document.querySelector('meta[name="yandex-metrika-id"]')?.content?.trim() || "";

// Google Analytics 4: measurement ID, например "G-XXXXXXXXXX".
const GA_MEASUREMENT_ID = "";

// --- Маркетинг -------------------------------------------------------------

// VK Pixel: ID пикселя, например "1234567".
const VK_PIXEL_ID = "";

const loaded = {
  yandexMetrika: false,
  googleAnalytics: false,
  vkPixel: false,
};

function loadScript(src, id) {
  if (id && document.getElementById(id)) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  if (id) script.id = id;
  document.head.append(script);
}

function initYandexMetrika() {
  if (!YANDEX_METRIKA_ID || loaded.yandexMetrika) return;
  loaded.yandexMetrika = true;

  window.ym =
    window.ym ||
    function () {
      (window.ym.a = window.ym.a || []).push(arguments);
    };
  window.ym.l = Date.now();

  loadScript(
    "https://mc.yandex.ru/metrika/tag.js",
    "cookie-integration-yandex-metrika",
  );
  window.ym(Number(YANDEX_METRIKA_ID), "init", {
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
  });
}

function initGoogleAnalytics() {
  if (!GA_MEASUREMENT_ID || loaded.googleAnalytics) return;
  loaded.googleAnalytics = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function () {
      window.dataLayer.push(arguments);
    };
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, { anonymize_ip: true });

  loadScript(
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`,
    "cookie-integration-ga4",
  );
}

function initVkPixel() {
  if (!VK_PIXEL_ID || loaded.vkPixel) return;
  loaded.vkPixel = true;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://vk.com/js/api/openapi.js?169";
  script.onload = () => {
    if (!window.VK?.Retargeting) return;
    window.VK.Retargeting.Init(VK_PIXEL_ID);
    window.VK.Retargeting.Hit();
  };
  document.head.append(script);
}

export function loadAnalyticsIntegrations() {
  initYandexMetrika();
  initGoogleAnalytics();
}

export function loadMarketingIntegrations() {
  initVkPixel();
}

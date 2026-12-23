// Единые правила вывода чисел и сумм на сайте.
//
// 1. Числа до 4 цифр пишутся слитно: 2220 -> "2220".
// 2. От 5 цифр разряды делятся тонким неразрывным пробелом U+202F:
//    15640 -> "15 640".
// 3. Перед знаком валюты — тот же тонкий пробел: 2220 -> "2220 ₽".
//
// Используется в двух местах: импорт в JS-модулях и фильтры num / rub
// в шаблонах Nunjucks (подключены в vite.config.ts).

// Тонкий неразрывный пробел (U+202F).
export const THIN_SPACE = "\u202F";
export const CURRENCY = "₽";

// Число в русском формате с разрядами только от 5 цифр.
export function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "";

  return new Intl.NumberFormat("ru-RU", {
    useGrouping: Math.abs(number) >= 10000,
  })
    .format(number)
    .replace(/[\u00A0\u202F]/g, THIN_SPACE);
}

// Строка с валютой: 2220 -> "2220 ₽", 15640 -> "15 640 ₽".
export function formatPrice(value, currency = CURRENCY) {
  const number = formatNumber(value);
  if (!number) return "";

  return `${number}${THIN_SPACE}${currency}`;
}

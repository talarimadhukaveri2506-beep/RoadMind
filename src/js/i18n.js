/**
 * Internationalization (i18n) module for RoamMind.
 * Supports English ('en') and Telugu ('te') with instant DOM updates,
 * parameter interpolation, and locale-aware INR / Date formatting.
 */

const LANG_STORAGE_KEY = 'roammind_language';
const dictionaries = { en: null, te: null };
let currentLang = localStorage.getItem(LANG_STORAGE_KEY) || 'en';
if (currentLang !== 'en' && currentLang !== 'te') currentLang = 'en';

/**
 * Load both en.json and te.json dictionaries once at startup.
 */
export async function initI18n() {
  const [enRes, teRes] = await Promise.all([
    fetch('./data/i18n/en.json'),
    fetch('./data/i18n/te.json')
  ]);
  dictionaries.en = await enRes.json();
  dictionaries.te = await teRes.json();
  document.documentElement.lang = currentLang;
}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  if (lang !== 'en' && lang !== 'te') return;
  currentLang = lang;
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  applyTranslations();
}

/**
 * Lookup nested translation key (e.g. "home.welcomeTitle") and interpolate {vars}.
 */
export function t(key, vars = {}) {
  const dict = dictionaries[currentLang] || dictionaries.en || {};
  const fallbackDict = dictionaries.en || {};

  const resolve = (obj, path) =>
    path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);

  let str = resolve(dict, key);
  if (str === undefined) str = resolve(fallbackDict, key);
  if (str === undefined) return key;

  return String(str).replace(/\{(\w+)\}/g, (_, token) =>
    vars[token] !== undefined ? String(vars[token]) : `{${token}}`
  );
}

/**
 * Apply translations to all elements carrying data-i18n, data-i18n-placeholder,
 * or data-i18n-title attributes inside a root container.
 */
export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', t(key));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.setAttribute('title', t(key));
  });
  document.title = t('common.appTitle');
}

/**
 * Format INR currency in en-IN / te-IN locale.
 */
export function formatINR(amount) {
  const num = Math.round(Number(amount) || 0);
  const locale = currentLang === 'te' ? 'te-IN' : 'en-IN';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(num);
  } catch {
    return `₹${num.toLocaleString('en-IN')}`;
  }
}

/**
 * Format YYYY-MM-DD date nicely in the active language.
 */
export function formatDate(isoDate, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const locale = currentLang === 'te' ? 'te-IN' : 'en-IN';
  try {
    return new Intl.DateTimeFormat(locale, options).format(d);
  } catch {
    return isoDate;
  }
}

/**
 * Helper to return localized field from a bilingual data object ({ nameEn, nameTe }).
 */
export function pickLocalized(item, enField = 'nameEn', teField = 'nameTe') {
  if (!item) return '';
  return currentLang === 'te' ? item[teField] || item[enField] : item[enField];
}

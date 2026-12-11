const FALLBACK_LOCALES = window.DEBATE_LOCALE_FALLBACK;
const LOCALES = ['en', 'zh-CN'];

class I18n {
  constructor() {
    this.locale = 'en';
    this.strings = FALLBACK_LOCALES.en;
  }

  async init() {
    const params = new URLSearchParams(window.location.search);
    const lang = params.get('lang');
    const navLang = navigator.language || navigator.userLanguage || '';
    await this.loadLocale(LOCALES.includes(lang) ? lang : navLang.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en');
  }

  async loadLocale(loc) {
    const locale = LOCALES.includes(loc) ? loc : 'en';
    this.locale = locale;
    this.strings = FALLBACK_LOCALES[locale];
    document.documentElement.lang = locale;

    // Browsers generally block fetch requests between local files. Use the
    // bundled translations immediately instead of attempting the request.
    if (window.location.protocol === 'file:') return;

    try {
      const res = await fetch(`i18n/${locale}.json`);
      if (!res.ok) return;
      const strings = await res.json();
      if (locale === this.locale && strings && typeof strings === 'object' && !Array.isArray(strings)) {
        this.strings = strings;
      }
    } catch {
      // Offline HTTP previews and unavailable locale resources use the bundle.
    }
  }

  t(key) {
    if (key.startsWith("challenge.")) {
      const text = window.DEBATE_CASES.challenge.text;
      const parts = key.slice("challenge.".length).split(".");
      const resolveChallenge = locale => parts.reduce((value, part) => value?.[part], text[locale]);
      return resolveChallenge(this.locale) ?? resolveChallenge("en") ?? key;
    }
    const resolve = strings => key.split('.').reduce((value, part) => value?.[part], strings);
    return resolve(this.strings) ?? resolve(FALLBACK_LOCALES[this.locale]) ?? resolve(FALLBACK_LOCALES.en) ?? key;
  }
}

window.i18n = new I18n();

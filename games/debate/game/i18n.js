class I18n {
  constructor() {
    this.locale = 'en';
    this.strings = {};
  }

  async init() {
    const params = new URLSearchParams(window.location.search);
    const lang = params.get('lang');
    if (lang && ['en', 'zh-CN'].includes(lang)) {
      this.locale = lang;
    } else {
      const navLang = navigator.language || navigator.userLanguage;
      if (navLang && navLang.toLowerCase().includes('zh')) {
        this.locale = 'zh-CN';
      }
    }
    document.documentElement.lang = this.locale;
    await this.loadLocale(this.locale);
  }

  async loadLocale(loc) {
    this.locale = loc;
    document.documentElement.lang = loc;
    try {
      const res = await fetch(`i18n/${loc}.json`);
      this.strings = await res.json();
    } catch (e) {
      console.error('Failed to load i18n strings', e);
    }
  }

  t(key) {
    const keys = key.split('.');
    let val = this.strings;
    for (const k of keys) {
      if (val && val[k] !== undefined) {
        val = val[k];
      } else {
        return key;
      }
    }
    return val;
  }
}

window.i18n = new I18n();

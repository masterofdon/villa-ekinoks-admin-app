// The guest site uses mixed-case locale keys. Booking and campaign requests
// use API enum names, while reviews share one version per language.
export const guestLocales = {
  en_GB: 'English (UK)',
  en_US: 'English (US)',
  tr_TR: 'Türkçe',
  de_DE: 'Deutsch',
  fr_FR: 'Français',
  es_ES: 'Español',
  it_IT: 'Italiano',
  nl_NL: 'Nederlands',
  ru_RU: 'Русский',
  ar_SA: 'العربية',
  uk_UA: 'Українська',
  pt_PT: 'Português',
  fa_IR: 'فارسی',
  kk_KZ: 'Қазақша',
  ro_RO: 'Română',
  pl_PL: 'Polski',
  fi_FI: 'Suomi',
  sv_SE: 'Svenska',
  nb_NO: 'Norsk bokmål',
};

const names = new Intl.DisplayNames('en', { type: 'language' });

export function languageName(code: string) {
  if (code === 'fa') return 'Persian (Farsi, Iran)';
  if (code === 'nb') return 'Norwegian Bokmål';
  return names.of(code) ?? code;
}

export const guestLanguages = [...new Set(Object.keys(guestLocales).map(locale => locale.slice(0, 2)))];

// The planner and caption APIs accept plain language names without commas.
export const socialLanguages = guestLanguages.map(code => {
  if (code === 'pt') return 'Portuguese (Portugal)';
  if (code === 'fa') return 'Farsi (Iran)';
  return languageName(code);
});

export const guestLocaleOptions = Object.entries(guestLocales).map(([locale, native]) => {
  const language = locale.slice(0, 2);
  const english = language === 'pt' ? 'Portuguese (Portugal)' : languageName(language);
  return {
    locale,
    apiCode: locale.toUpperCase(),
    label: language === 'en' ? native : english + ' · ' + native,
  };
});

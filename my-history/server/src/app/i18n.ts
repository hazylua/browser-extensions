import { createInstance, type TFunction } from "i18next";

import en from "./locales/en.json";

/**
 * Every message the app shows, looked up by key with i18next. English is the only language and
 * the fallback for any other; a new language is a new file in src/app/locales/ and a line below.
 */
const instance = createInstance();
await instance.init({
  lng: "en",
  fallbackLng: "en",
  resources: { en: { translation: en } },
  // Messages land in HTML through Astro, which escapes them itself.
  interpolation: { escapeValue: false },
  initAsync: false,
});

export const t: TFunction = instance.t;

/** The locale for Intl formatting of dates and numbers. */
export const LOCALE = "en";

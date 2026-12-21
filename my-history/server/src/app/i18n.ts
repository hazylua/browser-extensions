import { createInstance, type TFunction } from "i18next";

import en from "./locales/en.json";

const instance = createInstance();
await instance.init({
  lng: "en",
  fallbackLng: "en",
  resources: { en: { translation: en } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

export const t: TFunction = instance.t;

export const LOCALE = "en";

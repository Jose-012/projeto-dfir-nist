/**
 * Superfície pública do módulo de i18n.
 *
 * O provider React vive em `./provider` (arquivo `.tsx`, por conter JSX) e é
 * reexportado aqui. Este módulo só expõe valores serializáveis, então testes
 * em `.ts` e qualquer consumidor sem JSX podem importá-lo diretamente.
 */
export { DICTIONARIES } from "./provider";
export { I18nProvider, useI18n, useDictionary } from "./provider";
export { LANGUAGE_STORAGE_KEY, DEFAULT_LANGUAGE } from "./config";
export { statusLabel } from "./status";
export type { Language } from "./config";

/**
 * Provider de i18n do workbench.
 *
 * Contrato:
 * - PT-BR é o padrão e English é a preferência persistente do usuário, gravada
 *   com o hook `usePersistentState` existente (sem dependência nova);
 * - a troca de idioma reflete imediatamente em `document.documentElement.lang`;
 * - os dicionários são tipados e a chave inexistente é erro de compilação;
 * - enums internos e dados brutos permanecem na língua de origem.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { en } from "./en";
import { ptBR } from "./pt-BR";
import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, type Language } from "./config";
import type { Dictionary } from "./pt-BR";
import { usePersistentState } from "../hooks/usePersistentState";

export { LANGUAGE_STORAGE_KEY } from "./config";
export type { Language } from "./config";

export const DICTIONARIES: Record<Language, Dictionary> = {
  "pt-BR": ptBR,
  en,
};

interface I18nContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  dictionary: Dictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = usePersistentState<Language>(
    LANGUAGE_STORAGE_KEY,
    DEFAULT_LANGUAGE,
  );

  const languageValue = DICTIONARIES[language] ? language : DEFAULT_LANGUAGE;
  const dictionary = DICTIONARIES[languageValue];

  const changeLanguage = useCallback(
    (next: Language) => {
      setLanguage(() => next);
    },
    [setLanguage],
  );

  const toggleLanguage = useCallback(() => {
    setLanguage((current) => (current === "en" ? "pt-BR" : "en"));
  }, [setLanguage]);

  useEffect(() => {
    document.documentElement.lang = dictionary.htmlLang;
    document.title = dictionary.documentTitle;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", dictionary.documentDescription);
  }, [dictionary.htmlLang, dictionary.documentTitle, dictionary.documentDescription]);

  const value = useMemo<I18nContextValue>(
    () => ({
      language: languageValue,
      setLanguage: changeLanguage,
      toggleLanguage,
      dictionary,
    }),
    [languageValue, changeLanguage, toggleLanguage, dictionary],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n precisa estar dentro de I18nProvider");
  return context;
}

/**
 * Atalho de leitura do dicionário ativo. Devolve o próprio dicionário, então
 * chaves aninhadas e funções de interpolação continuam verificadas pelo
 * TypeScript em cada ponto de uso.
 */
export function useDictionary(): Dictionary {
  return useI18n().dictionary;
}
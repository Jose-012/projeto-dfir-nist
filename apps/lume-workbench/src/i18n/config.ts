/**
 * Tipo de idioma suportado pela interface. PT-BR é o padrão do workbench;
 * English é uma preferência persistente do usuário.
 *
 * Este tipo é a fonte de verdade das chaves de dicionário: cada chave precisa
 * existir em todos os idiomas, e a paridade é conferida por teste unitário.
 */
export type Language = "pt-BR" | "en";

/**
 * Chave de persistência reutilizada pelo hook `usePersistentState`.
 *
 * A chave é versionada para não colidir com preferências anteriores.
 */
export const LANGUAGE_STORAGE_KEY = "lume-demo-language-v1";

/**
 * Idioma aplicado antes da primeira leitura, usado como fallback no SSR e em
 * ambientes sem `localStorage`.
 */
export const DEFAULT_LANGUAGE: Language = "pt-BR";

import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider, useI18n, useDictionary, LANGUAGE_STORAGE_KEY } from "./index";
import { ptBR } from "./pt-BR";
import { en } from "./en";

function Probe() {
  const { language, setLanguage, toggleLanguage, dictionary } = useI18n();
  const t = useDictionary();
  return (
    <div>
      <span data-testid="language">{language}</span>
      <span data-testid="html-lang">{dictionary.htmlLang}</span>
      <span data-testid="brand-tagline">{t.brandTagline}</span>
      <span data-testid="nav-bookmarks">{t.nav.bookmarks}</span>
      <button onClick={() => setLanguage("en")}>usar en</button>
      <button onClick={() => setLanguage("pt-BR")}>usar pt-BR</button>
      <button onClick={toggleLanguage}>alternar</button>
    </div>
  );
}

function renderProbe() {
  return render(
    <I18nProvider>
      <Probe />
    </I18nProvider>,
  );
}

describe("I18nProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("lang");
  });

  afterEach(() => {
    cleanup();
  });

  it("inicia em PT-BR e reflete o idioma no elemento html", () => {
    renderProbe();
    expect(screen.getByTestId("language").textContent).toBe("pt-BR");
    expect(document.documentElement.lang).toBe("pt-BR");
  });

  it("troca para English e sincroniza document.documentElement.lang na hora", async () => {
    const user = userEvent.setup();
    renderProbe();
    await user.click(screen.getByRole("button", { name: "usar en" }));
    expect(screen.getByTestId("language").textContent).toBe("en");
    expect(screen.getByTestId("html-lang").textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByTestId("brand-tagline").textContent).toBe(en.brandTagline);
  });

  it("persiste a preferência de idioma via usePersistentState", async () => {
    const user = userEvent.setup();
    renderProbe();
    await user.click(screen.getByRole("button", { name: "usar en" }));
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    expect(stored).toBe(JSON.stringify("en"));

    cleanup();
    renderProbe();
    expect(screen.getByTestId("language").textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("volta a PT-BR quando o usuário reescolhe o idioma padrão", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify("en"));
    renderProbe();
    expect(screen.getByTestId("language").textContent).toBe("en");
    await user.click(screen.getByRole("button", { name: "usar pt-BR" }));
    expect(screen.getByTestId("language").textContent).toBe("pt-BR");
    expect(document.documentElement.lang).toBe("pt-BR");
  });

  it("alterna entre os dois idiomas com a mesma ação", async () => {
    const user = userEvent.setup();
    renderProbe();
    await user.click(screen.getByRole("button", { name: "alternar" }));
    expect(screen.getByTestId("language").textContent).toBe("en");
    await user.click(screen.getByRole("button", { name: "alternar" }));
    expect(screen.getByTestId("language").textContent).toBe("pt-BR");
  });

  it("mostra Favoritos em PT-BR e Bookmarks em English", async () => {
    const user = userEvent.setup();
    renderProbe();
    expect(screen.getByTestId("nav-bookmarks").textContent).toBe(ptBR.nav.bookmarks);
    await user.click(screen.getByRole("button", { name: "usar en" }));
    expect(screen.getByTestId("nav-bookmarks").textContent).toBe(en.nav.bookmarks);
  });

  it("ignora um valor inesperado em storage e volta ao padrão", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify("fr"));
    renderProbe();
    expect(screen.getByTestId("language").textContent).toBe("pt-BR");
    expect(document.documentElement.lang).toBe("pt-BR");
  });

  it("atualiza o título e a descrição do documento quando o idioma muda", async () => {
    const description = document.createElement("meta");
    description.setAttribute("name", "description");
    document.head.append(description);
    const user = userEvent.setup();
    renderProbe();
    expect(document.title).toBe(ptBR.documentTitle);
    expect(description.getAttribute("content")).toBe(ptBR.documentDescription);
    await user.click(screen.getByRole("button", { name: "usar en" }));
    expect(document.title).toBe(en.documentTitle);
    expect(description.getAttribute("content")).toBe(en.documentDescription);
    description.remove();
  });
});

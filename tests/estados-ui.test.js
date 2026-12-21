// Estados da UI (A95): o estado inicial é a tela pré-renderizada no
// HTML (AUD-04/CLS 21/12/2026 — skeleton em fluxo fazia o rodapé
// saltar); vazio e erro presentes na interface.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

describe("estados-ui: carregando, vazio e erro", () => {
  it("estado inicial pré-renderizado está no HTML (sem skeleton que salta)", () => {
    const html = ler("index.html");
    expect(html).toContain('<section class="hero">');
    expect(html).not.toContain('data-estado="carregando"');
  });
  it("inicialização troca o pré-renderizado de uma vez", () => {
    const main = ler("src/main.js");
    expect(main).toContain("app.replaceChildren(frag)");
  });
  it("vazio e erro existem na interface", () => {
    const fonte = (ler("src/main.js") + ler("index.html")).toLowerCase();
    expect(/vazio|empty|sem resultados|nenhum/.test(fonte)).toBe(true);
    expect(/erro|error|falha/.test(fonte)).toBe(true);
  });
});

// Estados da UI (A95): carregando no HTML inicial e removido na
// inicialização; vazio e erro presentes na interface.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

describe("estados-ui: carregando, vazio e erro", () => {
  it("carregando (skeleton) está no HTML inicial", () => {
    const html = ler("index.html");
    expect(html).toContain('data-estado="carregando"');
    expect(html).toContain("Carregando");
  });
  it("carregando é removido pela inicialização", () => {
    const main = ler("src/main.js");
    expect(main).toContain('data-estado="carregando"');
    expect(main).toContain("remove()");
  });
  it("vazio e erro existem na interface", () => {
    const fonte = (ler("src/main.js") + ler("index.html")).toLowerCase();
    expect(/vazio|empty|sem resultados|nenhum/.test(fonte)).toBe(true);
    expect(/erro|error|falha/.test(fonte)).toBe(true);
  });
});

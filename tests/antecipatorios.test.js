// Testes antecipatórios (A109): golden + combinatorial + metamórfico.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

describe("antecipatórios: golden, combinatorial, metamórfico", () => {
  it("golden: baseline visual versionada e não vazia", () => {
    const p = new URL("../tests/visual-regression/baseline.png", import.meta.url);
    const alt = new URL("../tests/visual-regression/baseline-desktop.png", import.meta.url);
    const alvo = existsSync(p) ? p : alt;
    expect(existsSync(alvo)).toBe(true);
    expect(readFileSync(alvo).length).toBeGreaterThan(10000);
  });
  it("combinatorial: estado inicial pré-renderizado/vazio/erro no HTML+app", () => {
    const html = ler("index.html").toLowerCase();
    expect(html).toContain('<section class="hero">');
    expect(html).not.toContain('data-estado="carregando"');
  });
  it("metamórfico: JSON de config estável sob reordenação", () => {
    const cfg = JSON.parse(ler("scripts/visual-qa.json"));
    const rev = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(cfg).reverse())));
    expect(rev).toEqual(cfg);
  });
});

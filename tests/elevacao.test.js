// Elevação 16/12/2026 (onda 1): axe real, snapshot estrutural,
// orçamento de performance, guarda anti-innerHTML.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

const html = readFileSync('index.html', 'utf8');

describe('elevação — acessibilidade, visual, performance', () => {
  it('index.html sem violações axe critical/serious', async () => {
    const dom = new JSDOM(html, { url: 'https://exemplo.local/' });
    const r = await axe.run(dom.window.document.documentElement, {
      rules: { 'color-contrast': { enabled: false } },
    });
    const graves = r.violations.filter((v) => ['critical', 'serious'].includes(v.impact));
    expect(graves.map((v) => v.id)).toEqual([]);
    expect(dom.window.document.documentElement.lang).toBe('pt-BR');
  }, 30000);

  it('snapshot estrutural da página (ids em ordem)', () => {
    const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toMatchSnapshot();
    expect((html.match(/<h1[ >]/g) || []).length).toBeLessThanOrEqual(1);
  });

  it('orçamento de performance: src dentro do teto ratchet', () => {
    let total = 0;
    const anda = (dir) => {
      for (const nome of readdirSync(dir)) {
        const caminho = `${dir}/${nome}`;
        if (statSync(caminho).isDirectory()) anda(caminho);
        else total += statSync(caminho).size;
      }
    };
    anda('src');
    expect(total).toBeLessThanOrEqual(103795);
  });

  it('nenhum innerHTML/eval em src (texto via textContent/JSX)', () => {
    const arquivos = [];
    const anda = (dir) => {
      for (const nome of readdirSync(dir)) {
        const caminho = `${dir}/${nome}`;
        if (statSync(caminho).isDirectory()) anda(caminho);
        else if (/\.(js|ts|tsx)$/.test(nome)) arquivos.push(caminho);
      }
    };
    anda('src');
    for (const arquivo of arquivos) {
      const codigo = readFileSync(arquivo, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(codigo, arquivo).not.toMatch(/\.innerHTML\s*=/);
      expect(codigo, arquivo).not.toMatch(/\beval\s*\(/);
      expect(codigo, arquivo).not.toContain('dangerouslySetInnerHTML');
    }
  });
});

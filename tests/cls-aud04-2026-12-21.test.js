// Regressão AUD-04/CLS (21/12/2026): a tela inicial nasce pré-renderizada
// no index.html (mesma marcação de renderHome no estado vazio) e o selo
// de rede já nasce com o texto final online — sem isso o rodapé saltava
// (CLS 0,120 em 390px) quando o módulo substituía o "Carregando…".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/main.js', 'utf8');

describe('CLS AUD-04 2026-12-21', () => {
  it('tela inicial pré-renderizada, sem placeholder que encolhe o main', () => {
    expect(html).toContain('<section class="hero">');
    expect(html).toContain('A vistoria do imóvel, com prova');
    expect(html).toContain('class="estatisticas"');
    expect(html).not.toContain('data-estado="carregando"');
  });
  it('renderHome monta fora do DOM e troca de uma vez (sem encolher o main)', () => {
    expect(main).toContain('app.replaceChildren(frag)');
    expect(main).toContain('if (!ehInicio) app.replaceChildren()');
  });
  it('selo de rede nasce com o texto final (sem troca de largura)', () => {
    expect(html).toContain('id="selo-rede" role="status">Online<');
  });
});

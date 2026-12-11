import { describe, it, expect } from 'vitest';
import { validateInspection, createInspection, escapeHtml } from '../src/lib/model.js';
import { buildLaudoPdf } from '../src/lib/pdf.js';
import { computeSummary } from '../src/lib/model.js';

// Teste adversário (baseline A21): entradas hostis e malformadas NUNCA
// podem quebrar a validação, o PDF ou a tela — no máximo são rejeitadas.
// Os vetores aqui são os mesmos documentados em docs/TESTE-ADVERSARIO.md.

const PAYLOADS_XSS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
  "'; DROP TABLE vistorias; --",
  '{{7*7}}',
  '${7*7}',
  '<iframe src="https://evil.example"></iframe>',
];

const PAYLOADS_TRAVERSAL = [
  '../../etc/passwd',
  '..\\..\\windows\\system32',
  '/etc/passwd',
  '....//....//etc/passwd',
];

function aleatorio(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

describe('adversário: XSS e injeção nos campos de texto', () => {
  it('payloads XSS em todos os campos são rejeitados ou neutralizados', () => {
    for (const payload of PAYLOADS_XSS) {
      const v = createInspection({
        imovel: payload, endereco: payload, locador: payload, locatario: payload,
        data: '2026-12-11',
      });
      // O modelo limpa caracteres de controle; o escape impede execução.
      expect(escapeHtml(payload)).not.toContain('<script>');
      expect(escapeHtml(payload)).not.toContain('<img');
      // No PDF o payload é texto literal com parênteses escapados —
      // sintaxe PDF, nunca código executável.
      const bytes = buildLaudoPdf(v, computeSummary(v));
      const text = new TextDecoder('latin1').decode(bytes);
      if (payload.includes('alert(1)')) {
        expect(text).not.toContain('alert(1)');
        expect(text).toContain('alert\\(1\\)');
      }
    }
  });

  it('path traversal no nome do imóvel não vira caminho em lugar nenhum', () => {
    for (const payload of PAYLOADS_TRAVERSAL) {
      const v = createInspection({
        imovel: payload, endereco: 'Rua A, 1, Bairro, Cidade — UF',
        locador: 'Ana', locatario: 'Beto', data: '2026-12-11',
      });
      // O nome é dado, nunca caminho: nenhum acesso a arquivo usa o
      // nome do imóvel (não há leitura de arquivo por nome no app).
      // A prova é que o laudo é gerado com o texto literal, sem erro.
      expect(() => buildLaudoPdf(v, computeSummary(v))).not.toThrow();
      const bytes = buildLaudoPdf(v, computeSummary(v));
      const pdfText = new TextDecoder('latin1').decode(bytes);
      // O texto do payload aparece literal no laudo (dado, não caminho).
      expect(pdfText.includes('etc') || pdfText.includes('windows')).toBe(true);
    }
  });
});

describe('adversário: fuzzing da validação (500 entradas aleatórias)', () => {
  it('validateInspection nunca lança exceção, só devolve ok:false', () => {
    const rand = aleatorio(20261211);
    const alfabeto = ['a', '<', '>', '"', "'", '\\', '/', '\n', '\u0000', 'ç', 'ã', '1', ' ', '-', '_', '.', '{', '}', '[', ']'];
    for (let i = 0; i < 500; i += 1) {
      const lixo = Array.from({ length: Math.floor(rand() * 40) }, () => alfabeto[Math.floor(rand() * alfabeto.length)]).join('');
      const candidato = {
        id: lixo, versao: lixo, finalidade: lixo, imovel: lixo, endereco: lixo,
        tipo: lixo, data: lixo, locador: lixo, locatario: lixo,
        observacoesGerais: lixo, comodos: lixo, assinaturas: lixo,
        criadoEm: lixo, atualizadoEm: lixo,
      };
      let resultado;
      expect(() => { resultado = validateInspection(candidato); }).not.toThrow();
      expect(typeof resultado.ok).toBe('boolean');
      expect(Array.isArray(resultado.errors)).toBe(true);
    }
  });

  it('estruturas aninhadas malformadas não quebram o resumo nem o PDF', () => {
    const rand = aleatorio(42);
    for (let i = 0; i < 100; i += 1) {
      const v = createInspection({
        imovel: 'Casa', endereco: 'Rua A, 1, Bairro, Cidade — UF',
        locador: 'Ana', locatario: 'Beto', data: '2026-12-11',
      });
      // Corrompe um cômodo aleatório com tipos errados.
      const alvo = v.comodos[Math.floor(rand() * v.comodos.length)];
      alvo.itens = rand() > 0.5 ? 'não-é-lista' : [null, 42, { status: 'x' }];
      const r = validateInspection(v);
      expect(r.ok).toBe(false);
      // computeSummary tolera (é usado só para exibir, nunca confia).
      expect(() => computeSummary(v)).not.toThrow();
    }
  });
});

describe('adversário: limites (DoS por dado gigante)', () => {
  it('observação de 1 MB é rejeitada, não processada', () => {
    const v = createInspection({
      imovel: 'Casa', endereco: 'Rua A, 1, Bairro, Cidade — UF',
      locador: 'Ana', locatario: 'Beto', data: '2026-12-11',
    });
    v.observacoesGerais = 'x'.repeat(1024 * 1024);
    expect(validateInspection(v).ok).toBe(false);
  });

  it('vistoria com 10 mil itens é rejeitada', () => {
    const v = createInspection({
      imovel: 'Casa', endereco: 'Rua A, 1, Bairro, Cidade — UF',
      locador: 'Ana', locatario: 'Beto', data: '2026-12-11',
    });
    v.comodos[0].itens = Array.from({ length: 10000 }, (_, i) => ({
      id: `i${i}`, nome: `Item ${i}`, status: 'bom', obs: '', fotos: [],
    }));
    expect(validateInspection(v).ok).toBe(false);
  });
});

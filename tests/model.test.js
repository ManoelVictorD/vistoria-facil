import { describe, it, expect } from 'vitest';
import {
  createInspection,
  createItem,
  validateInspection,
  computeSummary,
  computeProgress,
  isAssinado,
  formatDataBR,
  escapeHtml,
  STATUS,
  ROOM_TEMPLATE,
  MAX_OBS,
} from '../src/lib/model.js';

function baseValida() {
  const v = createInspection({
    imovel: 'Apartamento 301 — Bloco B',
    endereco: 'Rua das Flores, 123, Centro, Belo Horizonte — MG',
    tipo: 'Apartamento',
    data: '2026-12-11',
    locador: 'Ana Souza',
    locatario: 'Carlos Lima',
    finalidade: 'entrada',
  });
  return v;
}

describe('createInspection', () => {
  it('nasce com os 8 cômodos do modelo e itens com status bom', () => {
    const v = baseValida();
    expect(v.comodos).toHaveLength(ROOM_TEMPLATE.length);
    expect(v.comodos[0].itens.length).toBeGreaterThan(0);
    expect(v.comodos.every((c) => c.itens.every((i) => i.status === STATUS.BOM))).toBe(true);
  });

  it('finalidade inválida cai para entrada', () => {
    const v = createInspection({ finalidade: 'qualquer-coisa' });
    expect(v.finalidade).toBe('entrada');
  });

  it('data inválida cai para hoje', () => {
    const v = createInspection({ data: 'ontem' });
    expect(/^\d{4}-\d{2}-\d{2}$/.test(v.data)).toBe(true);
  });
});

describe('validateInspection', () => {
  it('aceita uma vistoria válida', () => {
    expect(validateInspection(baseValida()).ok).toBe(true);
  });

  it('rejeita imóvel, endereço, locador e locatário ausentes', () => {
    const v = baseValida();
    v.imovel = '';
    v.endereco = 'abc';
    v.locador = '';
    v.locatario = ' ';
    const r = validateInspection(v);
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('rejeita status fora do conjunto permitido', () => {
    const v = baseValida();
    v.comodos[0].itens[0].status = 'perfeito';
    expect(validateInspection(v).ok).toBe(false);
  });

  it('rejeita observação maior que o limite', () => {
    const v = baseValida();
    v.comodos[0].itens[0].obs = 'x'.repeat(MAX_OBS + 1);
    expect(validateInspection(v).ok).toBe(false);
  });

  it('rejeita campo desconhecido no topo (import estrito)', () => {
    const v = baseValida();
    v.__proto__ = undefined; // não conta: assignment não cria own key
    const importado = JSON.parse(JSON.stringify({ ...v, campoMisterioso: 1 }));
    expect(validateInspection(importado).ok).toBe(false);
  });

  it('rejeita cômodo duplicado e item duplicado', () => {
    const v = baseValida();
    v.comodos.push(v.comodos[0]);
    expect(validateInspection(v).ok).toBe(false);
    const v2 = baseValida();
    v2.comodos[0].itens.push(v2.comodos[0].itens[0]);
    expect(validateInspection(v2).ok).toBe(false);
  });

  it('rejeita foto que não é JPEG data URL', () => {
    const v = baseValida();
    v.comodos[0].itens[0].fotos.push({ id: 'f1', dados: 'data:image/png;base64,abcd' });
    expect(validateInspection(v).ok).toBe(false);
  });

  it('rejeita ponto de assinatura fora de 0–1', () => {
    const v = baseValida();
    v.assinaturas.locador = [[{ x: 0.5, y: 1.2 }]];
    expect(validateInspection(v).ok).toBe(false);
  });

  it('rejeita data impossível', () => {
    const v = baseValida();
    v.data = '2026-13-40';
    expect(validateInspection(v).ok).toBe(false);
  });

  it('rejeita data que não existe no calendário (31 de fevereiro)', () => {
    const v = baseValida();
    v.data = '2026-02-31';
    expect(validateInspection(v).ok).toBe(false);
    v.data = '2024-02-29'; // ano bissexto: existe
    expect(validateInspection(v).ok).toBe(true);
    expect(createInspection({ data: '2026-02-31' }).data).not.toBe('2026-02-31');
  });

  it('rejeita ponto de assinatura NaN/Infinity', () => {
    const v = baseValida();
    v.assinaturas.locador = [[{ x: Number.NaN, y: 0.5 }]];
    expect(validateInspection(v).ok).toBe(false);
    v.assinaturas.locador = [[{ x: 0.5, y: Number.POSITIVE_INFINITY }]];
    expect(validateInspection(v).ok).toBe(false);
  });

  it('rejeita foto com base64 inválido ou acima do teto', () => {
    const v = baseValida();
    v.comodos[0].itens[0].fotos = [{ id: 'f1', dados: 'data:image/jpeg;base64,A' }];
    expect(validateInspection(v).ok).toBe(false);
    v.comodos[0].itens[0].fotos = [{ id: 'f1', dados: 'data:image/jpeg;base64,####' }];
    expect(validateInspection(v).ok).toBe(false);
    // Base64 válido e com magic JPEG, mas decodifica acima de 5 MB.
    const gigante = `data:image/jpeg;base64,/9j/${'A'.repeat(7_000_000)}`;
    v.comodos[0].itens[0].fotos = [{ id: 'f1', dados: gigante }];
    expect(validateInspection(v).ok).toBe(false);
  });

  it('não quebra com entrada nula ou de outro tipo', () => {
    for (const entrada of [null, undefined, 42, 'texto', [], true]) {
      expect(() => validateInspection(entrada)).not.toThrow();
      expect(validateInspection(entrada).ok).toBe(false);
    }
  });
});

describe('computeSummary / computeProgress / isAssinado', () => {
  it('conta por status e fotos', () => {
    const v = baseValida();
    v.comodos[0].itens[0].status = STATUS.RUIM;
    v.comodos[0].itens[1].status = STATUS.REGULAR;
    v.comodos[0].itens[2].status = STATUS.NA;
    v.comodos[0].itens[0].fotos = [{ id: 'f1', dados: 'data:image/jpeg;base64,xxx' }];
    const s = computeSummary(v);
    expect(s.ruim).toBe(1);
    expect(s.regular).toBe(1);
    expect(s.na).toBe(1);
    expect(s.fotos).toBe(1);
    expect(s.total).toBeGreaterThan(10);
  });

  it('progresso 0 no início e 100 quando tudo foi revisado', () => {
    const v = baseValida();
    expect(computeProgress(v)).toBe(0);
    for (const c of v.comodos) {
      for (const item of c.itens) {
        item.revisado = true;
        item.status = STATUS.BOM;
      }
    }
    expect(computeProgress(v)).toBe(100);
  });

  it('assinado só com as duas assinaturas', () => {
    const v = baseValida();
    expect(isAssinado(v)).toBe(false);
    v.assinaturas.locador = [[{ x: 0.1, y: 0.5 }, { x: 0.2, y: 0.5 }]];
    expect(isAssinado(v)).toBe(false);
    v.assinaturas.locatario = [[{ x: 0.1, y: 0.5 }, { x: 0.2, y: 0.5 }]];
    expect(isAssinado(v)).toBe(true);
  });
});

describe('formatDataBR / escapeHtml', () => {
  it('formata AAAA-MM-DD para DD/MM/AAAA e rejeita inválida', () => {
    expect(formatDataBR('2026-12-11')).toBe('11/12/2026');
    expect(formatDataBR('invalida')).toBe('—');
  });

  it('escapa HTML de texto do usuário', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(escapeHtml('a & b "c"')).toBe('a &amp; b &quot;c&quot;');
  });

  it('createItem limpa caracteres de controle do nome', () => {
    const item = createItem('Parede\u0007 suja');
    expect(item.nome).toBe('Parede suja');
  });
});

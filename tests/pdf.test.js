import { describe, it, expect } from 'vitest';
import { buildLaudoPdf, jpegDimensions, dataUrlToBytes, toLatin1Bytes } from '../src/lib/pdf.js';
import { createInspection, computeSummary } from '../src/lib/model.js';

// JPEG 1x1 real (branco), para testar a leitura de dimensões e o
// embutimento no PDF. Gerado uma vez, fixo no teste — nunca muda.
const JPEG_1X1 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==';

function vistoriaComFotoEAssinatura() {
  const v = createInspection({
    imovel: 'Casa da Rua Teste, 10',
    endereco: 'Rua Teste, 10, Centro, Teste — MG',
    tipo: 'Casa',
    data: '2026-12-11',
    locador: 'Ana Souza',
    locatario: 'Carlos Lima',
    finalidade: 'saida',
    observacoesGerais: 'Portão com ferrugem; pintura da sala refeita.',
  });
  v.comodos[0].itens[0].status = 'ruim';
  v.comodos[0].itens[0].obs = 'Mancha de umidade no canto esquerdo.';
  v.comodos[0].itens[0].fotos = [
    { id: 'f1', nome: 'foto.jpg', dados: `data:image/jpeg;base64,${JPEG_1X1}`, criadoEm: '2026-12-11T10:00:00.000Z' },
  ];
  v.assinaturas.locador = [[{ x: 0.1, y: 0.5 }, { x: 0.5, y: 0.4 }, { x: 0.9, y: 0.5 }]];
  v.assinaturas.locatario = [[{ x: 0.2, y: 0.6 }, { x: 0.6, y: 0.3 }]];
  return v;
}

describe('jpegDimensions / dataUrlToBytes', () => {
  it('lê 1x1 do JPEG de teste', () => {
    const bytes = dataUrlToBytes(`data:image/jpeg;base64,${JPEG_1X1}`);
    expect(bytes).not.toBeNull();
    expect(jpegDimensions(bytes)).toEqual({ width: 1, height: 1 });
  });

  it('recusa data URL que não é JPEG', () => {
    expect(dataUrlToBytes('data:image/png;base64,abcd')).toBeNull();
    expect(dataUrlToBytes('not-a-data-url')).toBeNull();
    expect(dataUrlToBytes(null)).toBeNull();
  });

  it('jpegDimensions recusa bytes que não são JPEG', () => {
    expect(jpegDimensions(new Uint8Array([1, 2, 3, 4]))).toBeNull();
    expect(jpegDimensions(null)).toBeNull();
  });

  it('toLatin1Bytes troca caractere fora do Latin-1 por ?', () => {
    const bytes = toLatin1Bytes('a€b');
    expect(bytes[0]).toBe(0x61);
    expect(bytes[1]).toBe(0x3f);
    expect(bytes[2]).toBe(0x62);
  });
});

describe('buildLaudoPdf', () => {
  it('gera PDF válido com cabeçalho %PDF e EOF', () => {
    const v = vistoriaComFotoEAssinatura();
    const bytes = buildLaudoPdf(v, computeSummary(v));
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('/Type /Pages');
  });

  it('inclui os dados da vistoria, o item ruim e a observação', () => {
    const v = vistoriaComFotoEAssinatura();
    const bytes = buildLaudoPdf(v, computeSummary(v));
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text).toContain('Casa da Rua Teste, 10');
    expect(text).toContain('Mancha de umidade');
    expect(text).toContain('Assinaturas');
    expect(text).toContain('Locador');
  });

  it('embute a foto como XObject DCTDecode', () => {
    const v = vistoriaComFotoEAssinatura();
    const bytes = buildLaudoPdf(v, computeSummary(v));
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text).toContain('/Subtype /Image');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain('/Width 1 /Height 1');
  });

  it('gera mais de uma página quando há muito conteúdo', () => {
    const v = vistoriaComFotoEAssinatura();
    v.observacoesGerais = 'Observação longa. '.repeat(120);
    const bytes = buildLaudoPdf(v, computeSummary(v));
    const text = new TextDecoder('latin1').decode(bytes);
    const count = Number(/\/Count (\d+)/.exec(text)?.[1] ?? 0);
    expect(count).toBeGreaterThan(1);
  });

  it('não quebra sem fotos nem assinaturas', () => {
    const v = createInspection({
      imovel: 'Kitnet 5', endereco: 'Rua A, 1, Bairro, Cidade — UF',
      locador: 'Ana', locatario: 'Beto', data: '2026-12-11',
    });
    const bytes = buildLaudoPdf(v, computeSummary(v));
    expect(new TextDecoder('latin1').decode(bytes).startsWith('%PDF-1.4')).toBe(true);
  });

  it('embute TODAS as fotos do item, sem corte silencioso', () => {
    const v = vistoriaComFotoEAssinatura();
    v.comodos[0].itens[0].fotos = Array.from({ length: 5 }, (_, i) => ({
      id: `f${i}`, nome: 'foto.jpg', dados: `data:image/jpeg;base64,${JPEG_1X1}`,
    }));
    const text = new TextDecoder('latin1').decode(buildLaudoPdf(v, computeSummary(v)));
    expect(text.match(/\/Subtype \/Image/g)).toHaveLength(5);
    expect(text).toContain('Fotos embutidas neste laudo: 5 de 5');
  });

  it('foto ilegível é declarada no laudo, nunca omitida em silêncio nem quebra', () => {
    const v = vistoriaComFotoEAssinatura();
    v.comodos[0].itens[0].fotos.push({ id: 'ruim', nome: 'x.jpg', dados: 'data:image/jpeg;base64,A' });
    let bytes;
    expect(() => { bytes = buildLaudoPdf(v, computeSummary(v)); }).not.toThrow();
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text).toContain('Fotos embutidas neste laudo: 1 de 2');
    expect(text).toContain('não puderam ser embutidas');
    expect(dataUrlToBytes('data:image/jpeg;base64,A')).toBeNull();
  });

  it('rejeita vistoria inválida', () => {
    expect(() => buildLaudoPdf(null, { total: 0 })).toThrow();
  });

  it('o xref aponta para offsets reais (o PDF abre sem erro de estrutura)', () => {
    const v = vistoriaComFotoEAssinatura();
    const bytes = buildLaudoPdf(v, computeSummary(v));
    const text = new TextDecoder('latin1').decode(bytes);
    const startxref = Number(/startxref\n(\d+)/.exec(text)?.[1] ?? -1);
    expect(startxref).toBeGreaterThan(0);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
  });
});

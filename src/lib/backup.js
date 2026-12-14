// backup.js — importação do JSON exportado (restore, auditoria 14/12/2026).
//
// Exportar sem importar é backup sem restore: o arquivo gerado em
// "Exportar JSON" (uma vistoria) precisa voltar para o aparelho. Toda
// entrada é não confiável: teto de tamanho ANTES do parse, validação
// completa com validateInspection item a item e dedupe por id. Item
// inválido recusa o arquivo inteiro (fail-closed) — nunca importa metade
// em silêncio.

import { validateInspection } from './model.js';

// Teto generoso para vistoria com muitas fotos (200 fotos JPEG em base64),
// mas finito: arquivo gigante nunca entra no parse.
export const MAX_IMPORTACAO_BYTES = 64_000_000;
export const MAX_VISTORIAS_IMPORTACAO = 200;

export function parseImportacao(texto) {
  if (typeof texto !== 'string' || texto.length === 0) {
    return { ok: false, motivo: 'Arquivo vazio ou inválido.' };
  }
  if (new TextEncoder().encode(texto).length > MAX_IMPORTACAO_BYTES) {
    return { ok: false, motivo: 'Arquivo grande demais para importar.' };
  }
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: 'O arquivo não é um JSON válido.' };
  }
  // Formatos aceitos: a vistoria exportada (objeto), lista de vistorias
  // ou { vistorias: [...] }.
  const lista = Array.isArray(dados)
    ? dados
    : Array.isArray(dados?.vistorias)
      ? dados.vistorias
      : [dados];
  if (lista.length === 0 || lista.length > MAX_VISTORIAS_IMPORTACAO) {
    return { ok: false, motivo: 'Arquivo sem vistorias ou com vistorias demais.' };
  }
  const vistorias = [];
  const ids = new Set();
  for (const item of lista) {
    const check = validateInspection(item);
    if (!check.ok) {
      return { ok: false, motivo: `Vistoria inválida no arquivo: ${check.errors[0]}` };
    }
    if (ids.has(item.id)) continue; // dedupe por id: primeira ocorrência vence
    ids.add(item.id);
    vistorias.push(structuredClone(item));
  }
  return { ok: true, vistorias };
}

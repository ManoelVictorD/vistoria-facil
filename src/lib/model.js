// model.js — domínio da vistoria (funções puras, sem DOM nem IndexedDB).
// Testado em tests/model.test.js. Toda entrada externa passa por aqui
// antes de tocar o armazenamento (baseline A9/A10).

import { MAX_FOTO_BYTES } from './photos.js';

export const APP_VERSION = '1.0.0';

export const STATUS = Object.freeze({
  BOM: 'bom',
  REGULAR: 'regular',
  RUIM: 'ruim',
  NA: 'na',
});

export const STATUS_LABEL = Object.freeze({
  [STATUS.BOM]: 'Bom',
  [STATUS.REGULAR]: 'Regular',
  [STATUS.RUIM]: 'Ruim',
  [STATUS.NA]: 'Não se aplica',
});

export const FINALIDADES = Object.freeze(['entrada', 'saida']);
export const FINALIDADE_LABEL = Object.freeze({ entrada: 'Entrada', saida: 'Saída' });

export const TIPOS_IMOVEL = Object.freeze([
  'Apartamento',
  'Casa',
  'Kitnet / Studio',
  'Sala comercial',
  'Galpão',
  'Outro',
]);

export const MAX_OBS = 500;
export const MAX_FOTOS_POR_ITEM = 20;
export const MAX_FOTOS_POR_VISTORIA = 200;
export const MAX_TEXTO = 200;
// Foto guardada é JPEG re-encodado (1280px): teto de bytes decodificados
// é o mesmo da foto original (photos.js) — acima disso é dado adulterado.

// Modelo de cômodos: cada cômodo nasce com os itens que um vistoriador
// realmente confere. O usuário pode acrescentar itens próprios.
export const ROOM_TEMPLATE = Object.freeze([
  { id: 'sala', nome: 'Sala', itens: ['Paredes', 'Piso', 'Teto', 'Janelas', 'Portas', 'Tomadas e interruptores', 'Iluminação'] },
  { id: 'cozinha', nome: 'Cozinha', itens: ['Paredes', 'Piso', 'Pia e torneira', 'Armários', 'Fogão / cooktop', 'Janelas', 'Tomadas'] },
  { id: 'quarto-1', nome: 'Quarto 1', itens: ['Paredes', 'Piso', 'Teto', 'Janelas', 'Portas', 'Armário embutido', 'Tomadas'] },
  { id: 'quarto-2', nome: 'Quarto 2', itens: ['Paredes', 'Piso', 'Teto', 'Janelas', 'Portas', 'Armário embutido', 'Tomadas'] },
  { id: 'banheiro', nome: 'Banheiro', itens: ['Paredes', 'Piso', 'Vaso sanitário', 'Chuveiro', 'Pia e torneira', 'Espelho e armário', 'Janela / exaustor'] },
  { id: 'area-servico', nome: 'Área de serviço', itens: ['Paredes', 'Piso', 'Tanque e torneira', 'Tomadas', 'Varal'] },
  { id: 'area-externa', nome: 'Área externa', itens: ['Paredes externas', 'Piso / quintal', 'Portão', 'Telhado / cobertura', 'Calhas'] },
  { id: 'garagem', nome: 'Garagem / vaga', itens: ['Piso', 'Paredes', 'Portão', 'Iluminação'] },
]);

export function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffff).toString(16)}`;
}

function cleanText(value, max = MAX_TEXTO) {
  if (typeof value !== 'string') return '';
  // Remove caracteres de controle (exceto quebra de linha/tab) — nunca
  // deixam texto sujo virar quebra de layout, de PDF ou de JSON.
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
}

export function cleanTextLong(value) {
  return cleanText(value, MAX_OBS);
}

export function createItem(nome) {
  return {
    id: newId(),
    nome: cleanText(nome, 120),
    status: STATUS.BOM,
    obs: '',
    fotos: [],
  };
}

export function createRoom(template) {
  return {
    id: template.id,
    nome: template.nome,
    itens: template.itens.map((nome) => createItem(nome)),
  };
}

// Data de calendário REAL: "2026-02-31" não existe (Date.parse rola
// para março e aceitaria — aqui o roundtrip UTC reprova).
export function dataRealValida(valor) {
  if (typeof valor !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!m) return false;
  const ano = Number(m[1]); const mes = Number(m[2]); const dia = Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

// Foto guardada: data URL JPEG com base64 estrito, tamanho dentro do
// teto e magic bytes de JPEG (base64 de FF D8 FF começa com "/9j/").
export function fotoDadosValidos(dados) {
  if (typeof dados !== 'string') return false;
  const prefixo = 'data:image/jpeg;base64,';
  if (!dados.startsWith(prefixo)) return false;
  const base64 = dados.slice(prefixo.length);
  if (!base64.startsWith('/9j/')) return false;
  if (base64.length % 4 !== 0) return false;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const bytesDecodificados = (base64.length / 4) * 3 - padding;
  return bytesDecodificados > 0 && bytesDecodificados <= MAX_FOTO_BYTES;
}

export function createInspection(dados = {}) {
  const agora = new Date().toISOString();
  return {
    id: newId(),
    versao: APP_VERSION,
    finalidade: FINALIDADES.includes(dados.finalidade) ? dados.finalidade : 'entrada',
    imovel: cleanText(dados.imovel),
    endereco: cleanText(dados.endereco),
    tipo: TIPOS_IMOVEL.includes(dados.tipo) ? dados.tipo : 'Apartamento',
    data: dataRealValida(dados.data) ? dados.data : agora.slice(0, 10),
    locador: cleanText(dados.locador),
    locatario: cleanText(dados.locatario),
    observacoesGerais: cleanTextLong(dados.observacoesGerais ?? ''),
    comodos: ROOM_TEMPLATE.map((t) => createRoom(t)),
    assinaturas: { locador: [], locatario: [] },
    criadoEm: agora,
    atualizadoEm: agora,
  };
}

// Validação — fail-closed: qualquer dado fora do formato é erro, nunca
// é aceito silenciosamente (A9/A10, OWASP A10:2025 — falhar fechado).
export function validateInspection(v) {
  const errors = [];
  if (!v || typeof v !== 'object' || Array.isArray(v)) {
    return { ok: false, errors: ['Vistoria inválida: não é um objeto.'] };
  }
  const allowedTop = new Set([
    'id', 'versao', 'finalidade', 'imovel', 'endereco', 'tipo', 'data',
    'locador', 'locatario', 'observacoesGerais', 'comodos', 'assinaturas',
    'criadoEm', 'atualizadoEm',
  ]);
  for (const key of Object.keys(v)) {
    if (!allowedTop.has(key)) errors.push(`Campo desconhecido: ${key}.`);
  }
  if (typeof v.id !== 'string' || v.id.length === 0 || v.id.length > 120) {
    errors.push('ID da vistoria ausente ou inválido.');
  }
  if (!FINALIDADES.includes(v.finalidade)) errors.push('Finalidade deve ser "entrada" ou "saida".');
  if (typeof v.imovel !== 'string' || v.imovel.trim().length < 2) {
    errors.push('Identificação do imóvel é obrigatória (mínimo 2 caracteres).');
  }
  if (typeof v.endereco !== 'string' || v.endereco.trim().length < 5) {
    errors.push('Endereço é obrigatório (mínimo 5 caracteres).');
  }
  if (!TIPOS_IMOVEL.includes(v.tipo)) errors.push('Tipo de imóvel inválido.');
  if (!dataRealValida(v.data)) {
    errors.push('Data da vistoria inválida (use AAAA-MM-DD).');
  }
  if (typeof v.locador !== 'string' || v.locador.trim().length < 2) {
    errors.push('Nome do locador é obrigatório.');
  }
  if (typeof v.locatario !== 'string' || v.locatario.trim().length < 2) {
    errors.push('Nome do locatário é obrigatório.');
  }
  if (typeof v.observacoesGerais !== 'string' || v.observacoesGerais.length > MAX_OBS) {
    errors.push(`Observações gerais com no máximo ${MAX_OBS} caracteres.`);
  }
  if (!Array.isArray(v.comodos) || v.comodos.length === 0 || v.comodos.length > 30) {
    errors.push('A vistoria precisa de ao menos 1 cômodo (máximo 30).');
  }
  let totalFotos = 0;
  const idsComodos = new Set();
  const idsItens = new Set();
  if (Array.isArray(v.comodos)) {
    for (const comodo of v.comodos) {
      if (!comodo || typeof comodo !== 'object') { errors.push('Cômodo inválido.'); continue; }
      if (typeof comodo.id !== 'string' || comodo.id.length === 0) errors.push('Cômodo sem ID.');
      else if (idsComodos.has(comodo.id)) errors.push(`Cômodo duplicado: ${comodo.id}.`);
      else idsComodos.add(comodo.id);
      if (typeof comodo.nome !== 'string' || comodo.nome.trim().length === 0 || comodo.nome.length > 120) {
        errors.push('Nome de cômodo inválido.');
      }
      if (!Array.isArray(comodo.itens) || comodo.itens.length === 0 || comodo.itens.length > 50) {
        errors.push(`O cômodo "${comodo.nome ?? '?'}" precisa de ao menos 1 item (máximo 50).`);
        continue;
      }
      for (const item of comodo.itens) {
        if (!item || typeof item !== 'object') { errors.push('Item de vistoria inválido.'); continue; }
        if (typeof item.id !== 'string' || item.id.length === 0) errors.push('Item sem ID.');
        else if (idsItens.has(item.id)) errors.push(`Item duplicado: ${item.id}.`);
        else idsItens.add(item.id);
        if (typeof item.nome !== 'string' || item.nome.trim().length === 0 || item.nome.length > 120) {
          errors.push('Nome de item inválido.');
        }
        if (!Object.values(STATUS).includes(item.status)) {
          errors.push(`Status inválido no item "${item.nome ?? '?'}".`);
        }
        if (typeof item.obs !== 'string' || item.obs.length > MAX_OBS) {
          errors.push(`Observação do item "${item.nome ?? '?'}" com no máximo ${MAX_OBS} caracteres.`);
        }
        if (!Array.isArray(item.fotos)) {
          errors.push(`Fotos do item "${item.nome ?? '?'}" devem ser uma lista.`);
        } else {
          if (item.fotos.length > MAX_FOTOS_POR_ITEM) {
            errors.push(`O item "${item.nome ?? '?'}" tem mais de ${MAX_FOTOS_POR_ITEM} fotos.`);
          }
          totalFotos += item.fotos.length;
          for (const foto of item.fotos) {
            if (!foto || typeof foto !== 'object' || typeof foto.id !== 'string'
              || foto.id.length === 0 || foto.id.length > 120
              || !fotoDadosValidos(foto.dados)) {
              errors.push(`Foto inválida no item "${item.nome ?? '?'}".`);
            }
          }
        }
      }
    }
  }
  if (totalFotos > MAX_FOTOS_POR_VISTORIA) {
    errors.push(`A vistoria tem mais de ${MAX_FOTOS_POR_VISTORIA} fotos no total.`);
  }
  if (!v.assinaturas || typeof v.assinaturas !== 'object' || Array.isArray(v.assinaturas)) {
    errors.push('Assinaturas inválidas.');
  } else {
    for (const parte of ['locador', 'locatario']) {
      const strokes = v.assinaturas[parte];
      if (!Array.isArray(strokes)) { errors.push(`Assinatura de ${parte} inválida.`); continue; }
      if (strokes.length > 50) errors.push(`Assinatura de ${parte} com traços demais.`);
      for (const stroke of strokes) {
        if (!Array.isArray(stroke) || stroke.length === 0 || stroke.length > 2000) {
          errors.push(`Traço de assinatura de ${parte} inválido.`);
          break;
        }
        for (const p of stroke) {
          // Number.isFinite reprova NaN/Infinity (comparação com NaN é
          // sempre falsa e o ponto passaria).
          if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)
            || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) {
            errors.push(`Ponto de assinatura de ${parte} fora do intervalo 0 a 1.`);
            break;
          }
        }
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

export function computeSummary(v) {
  const resumo = { total: 0, bom: 0, regular: 0, ruim: 0, na: 0, fotos: 0, comodos: 0, concluidos: 0 };
  if (!v || !Array.isArray(v.comodos)) return resumo;
  resumo.comodos = v.comodos.length;
  for (const comodo of v.comodos) {
    if (!comodo || !Array.isArray(comodo.itens)) continue;
    let comodoOk = true;
    for (const item of comodo.itens) {
      if (!item || typeof item !== 'object') { comodoOk = false; continue; }
      resumo.total += 1;
      if (item.status === STATUS.BOM) resumo.bom += 1;
      else if (item.status === STATUS.REGULAR) resumo.regular += 1;
      else if (item.status === STATUS.RUIM) resumo.ruim += 1;
      else if (item.status === STATUS.NA) resumo.na += 1;
      else comodoOk = false;
      resumo.fotos += Array.isArray(item.fotos) ? item.fotos.length : 0;
    }
    if (comodoOk && comodo.itens.length > 0) resumo.concluidos += 1;
  }
  return resumo;
}

// Progresso = itens com status diferente do padrão inicial "bom" sem
// foto nem observação? Não — progresso real: itens revisados. Um item
// conta como revisado quando o usuário tocou nele (status alterado,
// observação escrita ou foto anexada). O modelo marca `revisado` no item.
export function itemRevisado(item) {
  if (!item) return false;
  return Boolean(item.revisado) || (typeof item.obs === 'string' && item.obs.trim().length > 0)
    || (Array.isArray(item.fotos) && item.fotos.length > 0);
}

export function computeProgress(v) {
  const resumo = computeSummary(v);
  if (resumo.total === 0) return 0;
  let revisados = 0;
  for (const comodo of v.comodos ?? []) {
    if (!comodo || !Array.isArray(comodo.itens)) continue;
    for (const item of comodo.itens ?? []) {
      if (!item || typeof item !== 'object') continue;
      if (itemRevisado(item)) revisados += 1;
    }
  }
  return Math.round((revisados / resumo.total) * 100);
}

export function isAssinado(v) {
  return Boolean(
    v && v.assinaturas
    && Array.isArray(v.assinaturas.locador) && v.assinaturas.locador.length > 0
    && Array.isArray(v.assinaturas.locatario) && v.assinaturas.locatario.length > 0,
  );
}

export function formatDataBR(iso) {
  if (!dataRealValida(iso)) return '-';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

export function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// ui-helpers.js — extraído de main.js na elevação 16/12/2026
// (monolito de UI >800 linhas). Sem mudança de comportamento:
// texto sempre via textContent, nenhum innerHTML com dado.

import { validatePhotoBytes, sanitizeFileName, MAX_FOTO_BYTES } from './lib/photos.js';

export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function fileNameLaudo(v) {
  const base = sanitizeFileName(`${v.imovel || 'vistoria'}-${v.data || ''}`).replace(/\.jpg$/i, '');
  return `laudo-${base || 'vistoria'}.pdf`;
}

// ---------- fotos ----------
export async function fileToJpegDataUrl(file) {
  // Teto ANTES de ler: arquivo gigante nunca entra na memória da aba.
  if (file.size > MAX_FOTO_BYTES) throw new Error('A foto tem mais de 5 MB.');
  const buffer = new Uint8Array(await file.arrayBuffer());
  // validatePhotoBytes confere magic bytes E dimensões do cabeçalho
  // (bomba de descompressão é recusada antes de qualquer decode).
  const check = validatePhotoBytes(buffer, file.size);
  if (!check.ok) throw new Error(check.error);
  const blob = new Blob([buffer], { type: check.type });
  const max = 1280;
  const scale = Math.min(1, max / Math.max(check.dimensions.width, check.dimensions.height));
  const width = Math.max(1, Math.round(check.dimensions.width * scale));
  const height = Math.max(1, Math.round(check.dimensions.height * scale));
  let bitmap;
  try {
    // Decodifica já reduzido quando o navegador suporta: a imagem
    // inteira em tamanho original nunca é materializada.
    bitmap = await createImageBitmap(blob, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
  } catch {
    try {
      bitmap = await createImageBitmap(blob);
    } catch {
      throw new Error('Não foi possível ler esta imagem.');
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === 'function') bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function findItem(vistoria, comodoId, itemId) {
  const comodo = vistoria.comodos.find((c) => c.id === comodoId);
  if (!comodo) return null;
  return comodo.itens.find((i) => i.id === itemId) ?? null;
}


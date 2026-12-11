// photos.js — validação de foto (funções puras, testáveis em Node).
// A conversão para JPEG e o redimensionamento vivem no navegador
// (canvas) — aqui fica só a decisão "aceita ou recusa", que é o que
// protege o armazenamento (baseline B11/A9).

export const MAX_FOTO_BYTES = 5 * 1024 * 1024; // 5 MB por arquivo
export const ACCEPTED_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

// Magic bytes — o tipo é decidido pelo CONTEÚDO, nunca pela extensão
// nem pelo `file.type` declarado (B11: extensão falsa é recusada).
export function detectImageType(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return 'image/png';
  }
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return 'image/webp';
  }
  return null;
}

export function validatePhotoBytes(bytes, size = bytes?.length ?? 0) {
  if (!(bytes instanceof Uint8Array)) return { ok: false, error: 'Arquivo inválido.' };
  if (size > MAX_FOTO_BYTES || bytes.length > MAX_FOTO_BYTES) {
    return { ok: false, error: 'A foto tem mais de 5 MB.' };
  }
  const type = detectImageType(bytes);
  if (!type) {
    return { ok: false, error: 'Formato de imagem não suportado (só JPEG, PNG ou WebP).' };
  }
  return { ok: true, type };
}

// Nome de arquivo sanitizado: sem path traversal, sem caracteres de
// controle, sem separador de diretório — o nome nunca vira caminho.
export function sanitizeFileName(name) {
  const base = String(name ?? 'foto')
    .split(/[\\/]/).pop()
    .replace(/[^\w.\-() ]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 80);
  return base.length > 0 ? base : 'foto.jpg';
}

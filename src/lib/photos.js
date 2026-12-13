// photos.js — validação de foto (funções puras, testáveis em Node).
// A conversão para JPEG e o redimensionamento vivem no navegador
// (canvas) — aqui fica só a decisão "aceita ou recusa", que é o que
// protege o armazenamento (baseline B11/A9).

export const MAX_FOTO_BYTES = 5 * 1024 * 1024; // 5 MB por arquivo
export const ACCEPTED_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);
// Teto de dimensões ANTES de decodificar: arquivo de 5 MB pode declarar
// 20000x20000 (bomba de descompressão) e estourar a memória no decode.
export const MAX_DIMENSAO_PX = 16_384;
export const MAX_PIXELS = 64_000_000; // ~64 MP, acima de foto de celular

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

// Lê largura/altura do CABEÇALHO (sem decodificar): PNG IHDR, JPEG
// SOF0/1/2, WebP VP8/VP8L/VP8X. null = cabeçalho ilegível/truncado.
export function imageDimensions(bytes, type) {
  if (!(bytes instanceof Uint8Array)) return null;
  const u16be = (o) => (bytes[o] << 8) | bytes[o + 1];
  const u32be = (o) => ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
  const u24le = (o) => bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16);
  if (type === 'image/png') {
    // IHDR é o primeiro chunk: largura/altura BE nos bytes 16..23.
    if (bytes.length < 24) return null;
    const width = u32be(16); const height = u32be(20);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (type === 'image/jpeg') {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      const marker = bytes[offset + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
      if (marker === 0xda) return null; // SOS: dados antes do SOF = inválido
      const length = u16be(offset + 2);
      if (length < 2) return null;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const height = u16be(offset + 5); const width = u16be(offset + 7);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      offset += 2 + length;
    }
    return null;
  }
  if (type === 'image/webp') {
    if (bytes.length < 30) return null;
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === 'VP8X') {
      return { width: u24le(24) + 1, height: u24le(27) + 1 };
    }
    if (chunk === 'VP8L') {
      if (bytes[20] !== 0x2f) return null;
      const bits = (bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)) >>> 0;
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8 ') {
      // Frame tag (3) + magic 9D 01 2A (3) + escala/dimensões 14 bits.
      if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
      const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    return null;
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
  const dimensions = imageDimensions(bytes, type);
  if (!dimensions) {
    return { ok: false, error: 'Não foi possível ler esta imagem (arquivo truncado ou corrompido).' };
  }
  if (dimensions.width > MAX_DIMENSAO_PX || dimensions.height > MAX_DIMENSAO_PX
    || dimensions.width * dimensions.height > MAX_PIXELS) {
    return { ok: false, error: 'A imagem tem dimensões grandes demais para anexar com segurança.' };
  }
  return { ok: true, type, dimensions };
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

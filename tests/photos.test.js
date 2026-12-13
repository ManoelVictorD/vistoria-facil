import { describe, it, expect } from 'vitest';
import { detectImageType, validatePhotoBytes, sanitizeFileName, MAX_FOTO_BYTES, imageDimensions } from '../src/lib/photos.js';

// Cabeçalhos reais mínimos: JPEG com SOF0 1x1, PNG com IHDR 1x1,
// WebP VP8X 1x1 — validatePhotoBytes lê as dimensões do cabeçalho.
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x01, 0x00, 0x01, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x16, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58, 0x0a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]);

describe('detectImageType (magic bytes, não extensão)', () => {
  it('identifica JPEG, PNG e WebP', () => {
    expect(detectImageType(JPEG)).toBe('image/jpeg');
    expect(detectImageType(PNG)).toBe('image/png');
    expect(detectImageType(WEBP)).toBe('image/webp');
  });

  it('recusa GIF, executável e bytes aleatórios', () => {
    expect(detectImageType(GIF)).toBeNull();
    expect(detectImageType(EXE)).toBeNull();
    expect(detectImageType(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeNull();
    expect(detectImageType(null)).toBeNull();
    expect(detectImageType(new Uint8Array(3))).toBeNull();
  });
});

describe('validatePhotoBytes', () => {
  it('aceita JPEG dentro do limite', () => {
    expect(validatePhotoBytes(JPEG, JPEG.length).ok).toBe(true);
  });

  it('recusa arquivo maior que 5 MB', () => {
    const r = validatePhotoBytes(JPEG, MAX_FOTO_BYTES + 1);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/5 MB/);
  });

  it('lê dimensões do cabeçalho sem decodificar', () => {
    expect(imageDimensions(JPEG, 'image/jpeg')).toEqual({ width: 1, height: 1 });
    expect(imageDimensions(PNG, 'image/png')).toEqual({ width: 1, height: 1 });
    expect(imageDimensions(WEBP, 'image/webp')).toEqual({ width: 1, height: 1 });
    expect(validatePhotoBytes(PNG, PNG.length).dimensions).toEqual({ width: 1, height: 1 });
  });

  it('recusa bomba de descompressão (dimensões gigantes no cabeçalho)', () => {
    const pngBomba = new Uint8Array(PNG);
    // IHDR 20000x20000 num arquivo minúsculo.
    pngBomba.set([0x00, 0x00, 0x4e, 0x20], 16);
    pngBomba.set([0x00, 0x00, 0x4e, 0x20], 20);
    const r = validatePhotoBytes(pngBomba, pngBomba.length);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/dimensões/);
  });

  it('recusa cabeçalho truncado (sem dimensões legíveis)', () => {
    const truncado = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(validatePhotoBytes(truncado, truncado.length).ok).toBe(false);
  });

  it('recusa executável renomeado para .jpg', () => {
    // O ataque clássico do B11: .exe com nome de .jpg. O magic byte
    // entrega — a extensão não é consultada aqui.
    const r = validatePhotoBytes(EXE, EXE.length);
    expect(r.ok).toBe(false);
  });
});

describe('sanitizeFileName', () => {
  it('remove path traversal', () => {
    expect(sanitizeFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFileName('..\\..\\windows\\system32')).toBe('system32');
  });

  it('remove caracteres de controle e limita o tamanho', () => {
    expect(sanitizeFileName('foto\u0000.jpg')).toBe('foto_.jpg');
    expect(sanitizeFileName('a'.repeat(200))).toHaveLength(80);
    expect(sanitizeFileName('')).toBe('foto.jpg');
  });
});

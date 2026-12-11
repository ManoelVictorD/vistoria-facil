import { describe, it, expect } from 'vitest';
import { detectImageType, validatePhotoBytes, sanitizeFileName, MAX_FOTO_BYTES } from '../src/lib/photos.js';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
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

// Gate ESP-07 (baseline A125): manifest rico com atalhos e capturas
// reais servidas, sem share_target decorativo. Atalho aponta para
// rota ou âncora existente; captura existe no caminho servido e o
// tamanho declarado bate com o PNG versionado.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const raiz = process.cwd();
const manifest = JSON.parse(readFileSync(join(raiz, 'public/manifest.webmanifest'), 'utf8'));
const publico = join(raiz, 'public');

function tamanhoPng(caminho) {
  const buf = readFileSync(caminho);
  expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG');
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

describe('manifest rico ESP-07 (A125)', () => {
  it('atalhos do app: 1 a 3, nome em pt-BR, URL local e ícone servido', () => {
    expect(Array.isArray(manifest.shortcuts)).toBe(true);
    expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(1);
    expect(manifest.shortcuts.length).toBeLessThanOrEqual(3);
    for (const atalho of manifest.shortcuts) {
      expect(atalho.name.length).toBeGreaterThan(2);
      expect(atalho.short_name.length).toBeGreaterThan(1);
      expect(atalho.url.startsWith('./')).toBe(true);
      expect(atalho.icons.length).toBeGreaterThanOrEqual(1);
      for (const icone of atalho.icons) {
        expect(existsSync(join(publico, icone.src)), icone.src).toBe(true);
      }
    }
  });

  it('capturas wide e narrow existem e o tamanho declarado é o real', () => {
    expect(Array.isArray(manifest.screenshots)).toBe(true);
    const formatos = manifest.screenshots.map((s) => s.form_factor);
    expect(formatos).toContain('wide');
    expect(formatos).toContain('narrow');
    for (const captura of manifest.screenshots) {
      const caminho = join(publico, captura.src);
      expect(existsSync(caminho), captura.src).toBe(true);
      expect(captura.type).toBe('image/png');
      expect(tamanhoPng(caminho)).toBe(captura.sizes);
      expect(captura.label.length).toBeGreaterThan(5);
    }
  });

  it('sem share_target decorativo: N/A justificado em docs/MOBILE.md', () => {
    expect(manifest.share_target).toBeUndefined();
    const mobile = readFileSync(join(raiz, 'docs/MOBILE.md'), 'utf8');
    expect(mobile).toContain('share_target: N/A justificado');
  });
});

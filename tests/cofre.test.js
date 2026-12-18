import { describe, it, expect } from 'vitest';
import { cifrarComChave, decifrarComChave, ehCifrado } from '../src/lib/cofre.js';

describe('cofre local (ESP-13)', () => {
  it('cifra e decifra com AES-GCM; texto claro não vaza no salvo', async () => {
    const chave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const salvo = await cifrarComChave(chave, '{"nome":"Empresa Secreta"}');
    expect(ehCifrado(salvo)).toBe(true);
    expect(salvo).not.toContain('Empresa Secreta');
    expect(await decifrarComChave(chave, salvo)).toBe('{"nome":"Empresa Secreta"}');
    expect(ehCifrado('{"nome":"x"}')).toBe(false);
  });
});

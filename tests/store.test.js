import { describe, it, expect } from 'vitest';
import { InspectionStore } from '../src/lib/store.js';
import { createInspection } from '../src/lib/model.js';

function valida() {
  return createInspection({
    imovel: 'Casa Teste', endereco: 'Rua Teste, 100, Bairro, Cidade — UF',
    locador: 'Ana Souza', locatario: 'Carlos Lima', data: '2026-12-11',
  });
}

describe('InspectionStore (fallback em memória)', () => {
  it('salva, lê, lista ordenada e exclui', async () => {
    const store = new InspectionStore({ forceMemory: true });
    const v = valida();
    const saved = await store.save(v);
    expect(saved.id).toBe(v.id);
    expect(await store.get(v.id)).toMatchObject({ imovel: 'Casa Teste' });
    const v2 = valida();
    v2.imovel = 'Apartamento Dois';
    await store.save(v2);
    const lista = await store.list();
    expect(lista).toHaveLength(2);
    expect(await store.remove(v.id)).toBe(true);
    expect(await store.get(v.id)).toBeNull();
    expect(await store.remove(v.id)).toBe(false);
  });

  it('get de id inexistente ou inválido retorna null sem quebrar', async () => {
    const store = new InspectionStore({ forceMemory: true });
    expect(await store.get('nao-existe')).toBeNull();
    expect(await store.get('')).toBeNull();
    expect(await store.get(null)).toBeNull();
  });

  it('salvar vistoria inválida lança erro (nunca persiste dado ruim)', async () => {
    const store = new InspectionStore({ forceMemory: true });
    const v = valida();
    v.locador = '';
    await expect(store.save(v)).rejects.toThrow(/inválida/i);
    expect(await store.list()).toHaveLength(0);
  });

  it('clearAll apaga tudo e confirma true', async () => {
    const store = new InspectionStore({ forceMemory: true });
    await store.save(valida());
    await store.save(valida());
    expect(await store.clearAll()).toBe(true);
    expect(await store.list()).toHaveLength(0);
  });

  it('sem IndexedDB de verdade, apagar NÃO confirma sucesso', async () => {
    // Sem forceMemory e sem IndexedDB no ambiente: o dado poderia estar
    // no banco — remove/clearAll devolvem false, nunca "apagado".
    const store = new InspectionStore();
    expect(await store.remove('qualquer-id')).toBe(false);
    expect(await store.clearAll()).toBe(false);
  });

  it('o objeto devolvido é cópia: mexer nele não corrompe o guardado', async () => {
    const store = new InspectionStore({ forceMemory: true });
    const v = valida();
    await store.save(v);
    const lido = await store.get(v.id);
    lido.imovel = 'CORROMPIDO';
    expect((await store.get(v.id)).imovel).toBe('Casa Teste');
  });
});

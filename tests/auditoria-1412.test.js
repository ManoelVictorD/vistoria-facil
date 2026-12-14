// tests/auditoria-1412.test.js — regressões da auditoria 14/12/2026 (A69):
// restore do backup JSON (exportar → apagar → importar → conferir) e
// tx() aguardando o oncomplete (commit), não só o sucesso do request.
import { describe, expect, it } from 'vitest';
import { parseImportacao, MAX_IMPORTACAO_BYTES } from '../src/lib/backup.js';
import { createInspection } from '../src/lib/model.js';
import { InspectionStore } from '../src/lib/store.js';

function valida() {
  return createInspection({
    imovel: 'Casa Teste', endereco: 'Rua Teste, 100, Bairro, Cidade — UF',
    locador: 'Ana Souza', locatario: 'Carlos Lima', data: '2026-12-11',
  });
}

describe('importação de backup JSON (restore)', () => {
  it('drill completo: exportar, apagar, importar e conferir', async () => {
    const store = new InspectionStore({ forceMemory: true });
    const v = valida();
    await store.save(v);
    const exportado = JSON.stringify(await store.get(v.id), null, 2);
    expect(await store.remove(v.id)).toBe(true);
    expect(await store.get(v.id)).toBeNull();

    const resultado = parseImportacao(exportado);
    expect(resultado.ok).toBe(true);
    expect(resultado.vistorias).toHaveLength(1);
    await store.save(resultado.vistorias[0]);
    const restaurada = await store.get(v.id);
    expect(restaurada.imovel).toBe('Casa Teste');
    expect(restaurada.comodos.length).toBe(v.comodos.length);
  });

  it('recusa JSON inválido, vistoria inválida e arquivo gigante', () => {
    expect(parseImportacao('não é json').ok).toBe(false);
    expect(parseImportacao('').ok).toBe(false);
    const invalida = valida();
    invalida.locador = '';
    expect(parseImportacao(JSON.stringify(invalida)).ok).toBe(false);
    expect(parseImportacao('x'.repeat(MAX_IMPORTACAO_BYTES + 1)).ok).toBe(false);
  });

  it('dedupe por id dentro do arquivo', () => {
    const v = valida();
    const resultado = parseImportacao(JSON.stringify([v, v]));
    expect(resultado.ok).toBe(true);
    expect(resultado.vistorias).toHaveLength(1);
  });
});

describe('tx aguarda o commit (oncomplete)', () => {
  it('save só resolve depois do oncomplete, mesmo com request ok antes', async () => {
    const ordem = [];
    let transaction;
    const fakeDb = {
      transaction: () => {
        transaction = {
          objectStore: () => ({
            put: () => {
              const req = {};
              queueMicrotask(() => {
                ordem.push('request-ok');
                req.onsuccess?.();
                setTimeout(() => {
                  ordem.push('oncomplete');
                  transaction.oncomplete?.();
                }, 20);
              });
              return req;
            },
          }),
        };
        return transaction;
      },
    };
    const store = new InspectionStore();
    store.dbPromise = Promise.resolve(fakeDb);
    store.usingMemory = false;
    const saved = await store.save(valida());
    expect(saved.id).toBeTruthy();
    expect(ordem).toEqual(['request-ok', 'oncomplete']);
  });

  it('abort da transação não confirma o save (cai para memória avisando)', async () => {
    let transaction;
    const fakeDb = {
      transaction: () => {
        transaction = {
          objectStore: () => ({
            put: () => {
              const req = {};
              queueMicrotask(() => {
                req.onsuccess?.();
                setTimeout(() => transaction.onabort?.(), 10);
              });
              return req;
            },
          }),
        };
        return transaction;
      },
    };
    const store = new InspectionStore();
    store.dbPromise = Promise.resolve(fakeDb);
    store.usingMemory = false;
    const saved = await store.save(valida());
    expect(saved._somenteMemoria).toBe(true);
  });
});

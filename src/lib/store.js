// store.js — persistência local (IndexedDB, 100% no aparelho).
// Nenhum dado sai do dispositivo: não há servidor, não há conta, não
// há sincronização. O fallback em memória existe para ambientes sem
// IndexedDB (teste automatizado, modo privado) — o app nunca quebra
// por falta de armazenamento (A10), só avisa que não vai persistir.
//
// A29: o service worker NUNCA cacheia dado de vistoria — só o shell do
// app. As vistorias vivem só no IndexedDB, e a exportação é explícita.

import { validateInspection } from './model.js';
import { cifrarTexto, decifrarTexto, ehCifrado } from './cofre.js';

const DB_NAME = 'vistoria-facil';
const DB_VERSION = 1;
const STORE = 'vistorias';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha ao abrir o banco local'));
  });
}

// tx devolve { store, done }: `done` só resolve no oncomplete da
// transação (commit de verdade) e rejeita em onerror/onabort. Quem grava
// aguarda os dois — sucesso do request NÃO é prova de commit (auditoria
// 14/12/2026: abort posterior perdia a vistoria já confirmada na UI).
function tx(db, mode) {
  const transaction = db.transaction(STORE, mode);
  const store = transaction.objectStore(STORE);
  const done = new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Transação local falhou'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Transação local abortada'));
  });
  // Se o request falhar antes, quem chama pode não aguardar `done`:
  // sem este catch viraria unhandledRejection (console sujo, A39).
  done.catch(() => { /* Falha do request ja volta para quem chama; aqui so evita rejeicao solta. */ });
  return { store, done };
}

export class InspectionStore {
  constructor({ forceMemory = false } = {}) {
    this.forceMemory = forceMemory;
    this.memory = new Map();
    this.dbPromise = null;
    this.usingMemory = forceMemory;
  }

  async db() {
    if (this.usingMemory) throw new Error('IndexedDB indisponível');
    if (!this.dbPromise) {
      this.dbPromise = openDb().catch((error) => {
        this.usingMemory = true; // degradação graciosa (A10)
        throw error;
      });
    }
    return this.dbPromise;
  }

  async save(vistoria) {
    const check = validateInspection(vistoria);
    if (!check.ok) throw new Error(`Vistoria inválida: ${check.errors[0]}`);
    const copia = structuredClone(vistoria);
    copia.atualizadoEm = new Date().toISOString();
    if (this.usingMemory) {
      this.memory.set(copia.id, copia);
      return structuredClone(copia);
    }
    try {
      const db = await this.db();
      // Cofre (ESP-13): no IndexedDB vai só o registro cifrado AES-GCM.
      const registro = { id: copia.id, atualizadoEm: copia.atualizadoEm,
        __cofreTexto: await cifrarTexto(JSON.stringify(copia), 'cofre-vistoria-facil') };
      const { store, done } = tx(db, 'readwrite');
      await new Promise((resolve, reject) => {
        const req = store.put(registro);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('Falha ao salvar'));
      });
      await done; // só confirma depois do commit da transação
      return structuredClone(copia);
    } catch {
      // IndexedDB falhou (cota, modo privado): cai para memória e avisa
      // o chamador pelo campo — nunca perde o trabalho sem avisar.
      this.usingMemory = true;
      this.memory.set(copia.id, copia);
      return { ...structuredClone(copia), _somenteMemoria: true };
    }
  }

  async get(id) {
    if (typeof id !== 'string' || id.length === 0) return null;
    if (this.usingMemory) {
      const found = this.memory.get(id);
      return found ? structuredClone(found) : null;
    }
    try {
      const db = await this.db();
      const { store, done } = tx(db, 'readonly');
      const value = await new Promise((resolve, reject) => {
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error ?? new Error('Falha ao ler'));
      });
      await done;
      if (!value) return null;
      const claro = value.__cofreTexto && ehCifrado(value.__cofreTexto)
        ? await decifrarTexto(value.__cofreTexto, 'cofre-vistoria-facil') : null;
      const vistoria = claro ? JSON.parse(claro) : value;
      // Dado antigo ou corrompido nunca quebra a tela: valida e descarta
      // o que não passa (A10).
      return validateInspection(vistoria).ok ? structuredClone(vistoria) : null;
    } catch {
      this.usingMemory = true;
      const found = this.memory.get(id);
      return found ? structuredClone(found) : null;
    }
  }

  async list() {
    if (this.usingMemory) {
      return [...this.memory.values()]
        .map((v) => structuredClone(v))
        .sort((a, b) => String(b.atualizadoEm ?? '').localeCompare(String(a.atualizadoEm ?? '')));
    }
    try {
      const db = await this.db();
      const { store, done } = tx(db, 'readonly');
      const values = await new Promise((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result ?? []);
        req.onerror = () => reject(req.error ?? new Error('Falha ao listar'));
      });
      await done;
      const claras = [];
      for (const v of values) {
        if (v.__cofreTexto && ehCifrado(v.__cofreTexto)) {
          const claro = await decifrarTexto(v.__cofreTexto, 'cofre-vistoria-facil');
          if (claro) claras.push(JSON.parse(claro));
        } else claras.push(v);
      }
      return claras
        .filter((v) => validateInspection(v).ok)
        .map((v) => structuredClone(v))
        .sort((a, b) => String(b.atualizadoEm ?? '').localeCompare(String(a.atualizadoEm ?? '')));
    } catch {
      this.usingMemory = true;
      return [...this.memory.values()]
        .map((v) => structuredClone(v))
        .sort((a, b) => String(b.atualizadoEm ?? '').localeCompare(String(a.atualizadoEm ?? '')));
    }
  }

  // Banco para APAGAR: mesmo degradado para memória, tenta o IndexedDB
  // de verdade — dado pessoal pode estar lá. Só memória forçada (teste)
  // é autoritativa; fallback de memória NÃO prova eliminação.
  async dbParaApagar() {
    if (this.forceMemory) throw new Error('IndexedDB indisponível');
    if (this.dbPromise) {
      try {
        return await this.dbPromise;
      } catch {
        this.dbPromise = null; // tenta abrir de novo, uma vez
      }
    }
    this.dbPromise = openDb();
    try {
      const db = await this.dbPromise;
      this.usingMemory = false;
      return db;
    } catch (error) {
      this.dbPromise = null;
      throw error;
    }
  }

  // true SÓ se apagou de verdade (e conferiu relendo). Falha no
  // IndexedDB devolve false — nunca confirma eliminação que não houve
  // (LGPD art. 18: o dado não pode continuar lá com o usuário achando
  // que apagou).
  async remove(id) {
    if (typeof id !== 'string' || id.length === 0) return false;
    if (this.forceMemory) return this.memory.delete(id);
    try {
      const db = await this.dbParaApagar();
      const { store, done } = tx(db, 'readwrite');
      await new Promise((resolve, reject) => {
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('Falha ao excluir'));
      });
      await done;
      const { store: leitura, done: leituraDone } = tx(db, 'readonly');
      const restante = await new Promise((resolve, reject) => {
        const req = leitura.get(id);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error ?? new Error('Falha ao conferir exclusão'));
      });
      await leituraDone;
      if (restante !== null) return false;
      this.memory.delete(id);
      return true;
    } catch {
      return false;
    }
  }

  // Apaga TUDO (LGPD art. 18 — eliminação dos dados, local e imediata).
  // true só com o banco conferido vazio depois do clear.
  async clearAll() {
    if (this.forceMemory) {
      this.memory.clear();
      return true;
    }
    try {
      const db = await this.dbParaApagar();
      const { store, done } = tx(db, 'readwrite');
      await new Promise((resolve, reject) => {
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('Falha ao apagar'));
      });
      await done;
      const { store: leitura, done: leituraDone } = tx(db, 'readonly');
      const restantes = await new Promise((resolve, reject) => {
        const req = leitura.getAll();
        req.onsuccess = () => resolve(req.result ?? []);
        req.onerror = () => reject(req.error ?? new Error('Falha ao conferir exclusão'));
      });
      await leituraDone;
      if (restantes.length > 0) return false;
      this.memory.clear();
      return true;
    } catch {
      return false;
    }
  }
}

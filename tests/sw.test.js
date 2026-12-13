// tests/sw.test.js — service worker (A29): só shell e assets entram no cache.
//
// Regressão (auditoria 11/12/2026): `SHELL` contém './' e o teste antigo
// fazia `path.endsWith(p.replace('./', ''))` — './' vira '' e TODO caminho
// termina com '', então isShell era sempre true e QUALQUER GET same-origin
// (inclusive uma futura rota dinâmica) entraria no Cache Storage. O teste
// carrega o sw.js de verdade num sandbox e prova o comportamento.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const SW = readFileSync(join(here, '..', 'public', 'sw.js'), 'utf8');

function carregarSw() {
  const puts = [];
  const handlers = {};
  const cacheStub = {
    addAll: async () => {},
    put: async (request) => {
      puts.push(request.url);
    },
    match: async () => undefined,
  };
  const sandbox = {
    self: {
      location: { origin: 'https://exemplo.test' },
      addEventListener: (evento, fn) => {
        handlers[evento] = fn;
      },
      skipWaiting: () => {},
      clients: { claim: () => {} },
    },
    caches: {
      open: async () => cacheStub,
      keys: async () => [],
      match: async () => undefined,
    },
    fetch: async () => ({ ok: true, clone: () => ({}) }),
    // O contexto vm não herda os globais do Node: URL e Promise
    // precisam ser entregues no sandbox.
    URL,
    Promise,
    console,
  };
  sandbox.self = sandbox.self;
  vm.createContext(sandbox);
  vm.runInContext(SW, sandbox);
  return { handlers, puts };
}

async function buscar(handlers, puts, url, method = 'GET') {
  const evento = {
    request: { method, url },
    promise: null,
    respondWith(p) {
      this.promise = p;
    },
  };
  handlers.fetch(evento);
  if (evento.promise) await evento.promise;
  // O put do cache é fire-and-forget dentro do .then da rede.
  await new Promise((r) => setTimeout(r, 10));
  return puts.slice();
}

describe('service worker — só shell e assets entram no cache (A29)', () => {
  it('não cacheia rota que não é shell nem asset', async () => {
    const { handlers, puts } = carregarSw();
    const apos = await buscar(handlers, puts, 'https://exemplo.test/relatorio.html');
    expect(apos).toEqual([]);
  });

  it('não cacheia caminho dinâmico parecido com asset', async () => {
    const { handlers, puts } = carregarSw();
    const apos = await buscar(handlers, puts, 'https://exemplo.test/api/vistorias');
    expect(apos).toEqual([]);
    const apos2 = await buscar(handlers, puts, 'https://exemplo.test/dados.json');
    expect(apos2).toEqual([]);
  });

  it('cacheia o shell (raiz e index.html)', async () => {
    const { handlers, puts } = carregarSw();
    expect(await buscar(handlers, puts, 'https://exemplo.test/')).toEqual([
      'https://exemplo.test/',
    ]);
    expect(await buscar(handlers, puts, 'https://exemplo.test/index.html')).toEqual([
      'https://exemplo.test/',
      'https://exemplo.test/index.html',
    ]);
  });

  it('cacheia asset versionado em ./assets/', async () => {
    const { handlers, puts } = carregarSw();
    const apos = await buscar(handlers, puts, 'https://exemplo.test/assets/app-abc123.js');
    expect(apos).toEqual(['https://exemplo.test/assets/app-abc123.js']);
  });

  it('ignora POST e origem externa (não responde)', async () => {
    const { handlers, puts } = carregarSw();
    const eventoPost = {
      request: { method: 'POST', url: 'https://exemplo.test/api/x' },
      promise: null,
      respondWith(p) {
        this.promise = p;
      },
    };
    handlers.fetch(eventoPost);
    expect(eventoPost.promise).toBeNull();
    const eventoExt = {
      request: { method: 'GET', url: 'https://cdn.exemplo.com/app.js' },
      promise: null,
      respondWith(p) {
        this.promise = p;
      },
    };
    handlers.fetch(eventoExt);
    expect(eventoExt.promise).toBeNull();
    expect(puts).toEqual([]);
  });
});

describe('service worker — atualização (A29)', () => {
  it('cache com nome versionado girado e registro sem cache HTTP do worker', () => {
    expect(SW).toMatch(/const CACHE_NAME = 'vistoria-facil-v\d+';/);
    expect(SW).not.toContain("'vistoria-facil-v1'");
    const main = readFileSync(join(here, '..', 'src', 'main.js'), 'utf8');
    expect(main).toContain("register('./sw.js', { updateViaCache: 'none' })");
  });
});

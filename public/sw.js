// Service worker do Vistoria Fácil (baseline A29).
//
// Cacheia SÓ o shell do app e os assets públicos versionados (o nome do
// cache muda a cada versão). NUNCA cacheia dado de vistoria, foto,
// assinatura ou resposta de API — não há API, e o IndexedDB é o único
// lugar onde dado do usuário vive. Não há rota autenticada nem dado por
// usuário no Cache Storage: abrir o app em outro aparelho nunca mostra
// vistoria de ninguém.
//
// Estratégia: cache-first com revalidação em segundo plano para o shell;
// network-only para todo o resto. Atualização: o worker novo assume na
// próxima visita (skipWaiting + clients.claim) — o PWA instalado nunca
// fica preso em build velho.

// Nome versionado: GIRAR a cada release (v2, v3, ...) para o activate
// apagar o cache do build anterior — nunca reusar o nome.
const CACHE_NAME = 'vistoria-facil-v2';
// Só caminhos ESTÁVEIS entram no precache: o bundle JS/CSS tem hash no
// nome e muda a cada build — ele é cacheado em runtime (ver o fetch
// abaixo), nunca listado aqui. Listar um caminho que não existe no dist
// faria o install falhar e o worker nunca ativar.
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './frame-buster.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Só GET do mesmo origin entra no cache. POST, cross-origin e
  // chrome-extension nunca passam por aqui.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          // Guarda no cache SÓ asset público versionado: o shell listado
          // acima ou qualquer arquivo em ./assets/ (nome com hash de
          // conteúdo, imutável). Nunca dado dinâmico — o app não tem API
          // e o IndexedDB é o único lugar de dado do usuário.
          const url = new URL(request.url);
          const path = url.pathname;
          // './' vira '' no replace e todo caminho termina com '' — sem
          // o filtro abaixo, isShell seria sempre true e QUALQUER GET
          // same-origin entraria no cache, e a invariante A29 ("só
          // shell/assets, nunca dado") seria letra morta (achado da
          // auditoria 11/12/2026; coberto por tests/sw.test.js).
          const isShell =
            path === '/' ||
            SHELL.filter((p) => p !== './').some((p) =>
              path.endsWith(p.replace('./', '')),
            );
          const isAsset = /\/assets\/[^/]+\.(js|css|png|woff2?)$/.test(path);
          if (response.ok && (isShell || isAsset)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached ?? Promise.reject(new Error('offline')));
      // Offline-first para o shell; online-first implícito para o resto
      // (se não há cache, a rede responde e nada é guardado).
      return cached ?? network;
    }),
  );
});

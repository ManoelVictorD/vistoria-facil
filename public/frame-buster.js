// Frame-buster (baseline A39/A7): o GitHub Pages não permite header
// CSP, então a proteção contra framing é este script — e NÃO a diretiva
// `frame-ancestors` na meta CSP (que o navegador ignora e denuncia no
// console). Roda como script clássico no <head>, antes de qualquer
// renderização. Silencioso por construção: nada é escrito no console.
(function () {
  'use strict';
  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location;
    }
  } catch (e) {
    // Origem cruzada: não dá para ler window.top — tenta quebrar o frame
    // pelo caminho que não depende de leitura.
    try {
      window.self.location = window.self.location.href;
    } catch (e2) {
      // Sem saída segura: o conteúdo fica no frame, mas nada vaza.
    }
  }
})();

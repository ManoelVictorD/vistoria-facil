import { defineConfig } from 'vite';

// base './' (relativo): o mesmo build serve no GitHub Pages
// (/vistoria-facil/) e no preview local (/). Nenhum asset absoluto.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    // O service worker e o manifest vivem em public/ e são copiados
    // para a raiz do dist — o escopo do worker cobre o app inteiro.
    assetsInlineLimit: 0,
  },
});

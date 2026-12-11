# Arquitetura — Vistoria Fácil

## Visão geral

PWA estático, 100% local: Vite empacota JS puro (zero dependência de
runtime) + CSS próprio; os dados vivem no IndexedDB do aparelho; o
service worker cacheia só o shell; o laudo em PDF é gerado por código
próprio, sem biblioteca externa.

```
┌─────────────────────────────────────────────────────────┐
│  Navegador (GitHub Pages — só arquivos estáticos)       │
│                                                         │
│  index.html ──► src/main.js (UI + rotas por hash)       │
│                  ├─ lib/model.js      (domínio/validação)│
│                  ├─ lib/pdf.js       (laudo PDF próprio)│
│                  ├─ lib/photos.js    (validação de foto)│
│                  ├─ lib/store.js     (IndexedDB)       │
│                  ├─ lib/signature.js (canvas de assinatura)│
│                  └─ sw.js            (só shell, A29)   │
│                                                         │
│  IndexedDB "vistoria-facil" (único lugar de dado)       │
└─────────────────────────────────────────────────────────┘
Sem servidor, sem API, sem conta, sem rede em tempo de uso.
```

## Decisões (e o porquê)

| Decisão | Porquê | Alternativa descartada |
| ------- | ------ | ---------------------- |
| JS puro + Vite (sem React) | O app é um fluxo de formulários com estado local simples; framework somaria 100+ pacotes ao lockfile (superfície de supply-chain) sem ganho real | React + Vite (padrão dos irmãos) — mais dependências, mesmo resultado |
| PDF próprio (`lib/pdf.js`) | jsPDF somaria dependência de runtime e 300 KB; o laudo precisa de texto, linhas, fotos JPEG e traços — tudo implementável em ~300 linhas com controle total do byte gerado | jsPDF via CDN (quebra offline e exige SRI) ou via npm (dependência de runtime) |
| Fotos como JPEG via canvas | Normaliza o formato (o PDF só embute JPEG), reduz o tamanho (máx. 1280 px, qualidade 0.82) e valida o conteúdo antes de guardar | Guardar o arquivo original (PNG de 10 MB estoura a cota do IndexedDB) |
| Assinatura como traços normalizados | Vetor nítido em qualquer tamanho no PDF; ocupa bytes, não kilobytes; não é imagem reutilizável fora do contexto | Guardar PNG do canvas (pesado e reutilizável como "foto da assinatura") |
| IndexedDB com fallback em memória | O app nunca quebra por falta de armazenamento: degrada, avisa e continua (A10) | Só IndexedDB (quebra em modo privado de alguns navegadores) |
| Validação estrita no modelo | Uma única fonte de verdade (`validateInspection`) usada pelo salvar, pelo importar e pelos testes — fail-closed em todos os caminhos | Validação espalhada na UI (diverge com o tempo) |
| `textContent` sempre; `innerHTML` nunca com dado | XSS impossível por construção, sem depender de sanitizador | DOMPurify (dependência para um problema que a arquitetura já resolve) |

## Fluxos

### Criar vistoria
`#/nova` → `createInspection()` → formulário → cada mudança chama
`saveDraft()` (salva no IndexedDB após validar) → "Salvar vistoria"
valida de novo e vai para `#/laudo/:id`.

### Fotografar
`<input type=file capture=environment>` → `file.arrayBuffer()` →
`validatePhotoBytes` (magic bytes + 5 MB) → `createImageBitmap` →
canvas (máx. 1280 px) → `toDataURL('image/jpeg', 0.82)` → push no
item → `saveDraft()`.

### Laudo em PDF
`buildLaudoPdf(vistoria, resumo)`: monta páginas A4 (texto com quebra,
tabela de resumo, fotos JPEG como XObject DCTDecode, assinaturas como
linhas vetoriais), serializa os objetos com xref em bytes Latin-1 e
devolve `Uint8Array` — o navegador baixa como Blob. Nenhuma fonte
externa, nenhuma rede.

### Assinaturas
`SignaturePad` (pointer events) guarda traços normalizados (0–1) por
parte; `isAssinado()` exige as duas; duplicar zera as assinaturas.

## Limites (registrados)

- 20 fotos por item, 200 por vistoria, 5 MB por foto (antes da conversão).
- Observação: 500 caracteres; textos: 200 caracteres.
- Sem criptografia do banco local (ver THREAT-MODEL §7).
- Sem sincronização entre aparelhos (por desenho: sem servidor).

## Testes

- `tests/model.test.js` — domínio e validação (19 testes).
- `tests/pdf.test.js` — PDF válido, xref, foto embutida, multipágina (11).
- `tests/photos.test.js` — magic bytes e sanitização (7).
- `tests/store.test.js` — persistência e cópias defensivas (5).
- `tests/adversarial.test.js` — XSS, traversal, fuzzing, limites (6).
- `scripts/fuzz.mjs` — 2000 iterações no CI (A46).
- `scripts/console-check.mjs` — console zero mensagens no fluxo real (A39).

# Teste adversário — Vistoria Fácil (baseline A21)

> Antes do release público, um teste adversário tenta QUEBRAR o sistema.
> Teste funcional verifica o que o sistema DEVE fazer; este verifica o que
> ele NÃO DEVE permitir. Executado em 11/12/2026, antes do primeiro push.
> Vetores automatizados em `tests/adversarial.test.js` (6 testes) e
> `scripts/fuzz.mjs` (2000 iterações, job `fuzz` no CI).

## Vetores tentados e resultado

| # | Vetor | Alvo | Resultado |
| - | ----- | ---- | --------- |
| 1 | `<script>alert(1)</script>` em imóvel, endereço, locador, locatário | XSS via renderização | **Bloqueado** — renderização só via `textContent`; `escapeHtml` neutraliza; no PDF o payload vira texto literal com parênteses escapados |
| 2 | `<img src=x onerror=alert(1)>`, `"><svg onload=alert(1)>`, `<iframe src=...>` | XSS via atributo/iframe | **Bloqueado** — mesmo controle do vetor 1; sem `innerHTML` com dado do usuário em lugar nenhum do app |
| 3 | `'; DROP TABLE vistorias; --`, `{{7*7}}`, `${7*7}` | Injeção (SQL/template) | **Bloqueado** — não há SQL nem template engine; o texto é dado opaco validado e escapado |
| 4 | `../../etc/passwd`, `..\..\windows\system32`, `/etc/passwd` no nome do imóvel | Path traversal | **Bloqueado** — o nome nunca vira caminho (não há leitura de arquivo por nome); `sanitizeFileName` remove separadores nos nomes de foto |
| 5 | Executável `.exe` renomeado para `.jpg` | Upload malicioso (B11) | **Bloqueado** — tipo decidido por magic bytes; `validatePhotoBytes` recusa |
| 6 | Foto de 5 MB + 1 byte | DoS de armazenamento | **Bloqueado** — teto de 5 MB por foto, 20 por item, 200 por vistoria |
| 7 | Observação de 1 MB; vistoria com 10.000 itens | DoS por dado gigante | **Bloqueado** — limites de 500 caracteres (obs) e 50 itens por cômodo / 30 cômodos |
| 8 | JSON de importação com campo desconhecido / `__proto__` | Importação hostil | **Bloqueado** — import estrito: campo desconhecido no topo rejeita a vistoria inteira |
| 9 | 500 entradas aleatórias (fuzz) em `validateInspection` | Crash por dado malformado | **Bloqueado** — nenhuma exceção; só `ok:false` com erros |
| 10 | Cômodos/itens corrompidos (`null`, `42`, `{status:'x'}`) | Crash no resumo/PDF | **Bloqueado** — `computeSummary`/`computeProgress` toleram item nulo (correção aplicada na mesma passada, regra 23 — era o único achado do fuzz) |
| 11 | Assinatura com ponto fora de 0–1 | Corrupção do laudo | **Bloqueado** — validação rejeita ponto fora do intervalo |
| 12 | Framing do app em iframe (clickjacking) | Assinatura sem perceber | **Mitigado** — frame-buster em `public/frame-buster.js`; `frame-ancestors` fora da meta CSP (A39) |

## Achados corrigidos na mesma passada (regra 23)

1. `computeSummary` lançava `TypeError` com item `null` no array (o fuzz
   achou; a validação já rejeitava o dado, mas o resumo — usado para
   exibir — não tolerava). Corrigido com guarda de tipo em
   `computeSummary` e `computeProgress`, coberto por teste de regressão
   em `tests/adversarial.test.js`.
2. Asserção errada no teste de path traversal (esperava "etc" num payload
   Windows que não contém "etc") — teste corrigido, código intacto.

## Fuzzing sistemático (A46)

`scripts/fuzz.mjs` (job `fuzz` no CI): 2000 iterações com seed
determinístico sobre `validateInspection`, `buildLaudoPdf`,
`detectImageType`, `validatePhotoBytes` e `sanitizeFileName` — 0 falhas
em 11/12/2026. O corpus é o próprio gerador com seed fixo (reproduzível).

## O que NÃO foi testado aqui (registrado)

- Prova forense da assinatura (fora do modelo — ver THREAT-MODEL §7).
- Segurança do aparelho do usuário (acesso físico — fora do modelo).
- DAST contra o Pages ao vivo: coberto pelo workflow `zap.yml` (semanal +
  manual), não por este documento.

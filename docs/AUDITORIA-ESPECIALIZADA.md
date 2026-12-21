# Auditoria especializada — ondas de design 2026-12-16

Registro por projeto dos vereditos AUD-01..AUD-09 (auditores especializados,
ordem do Manoel 2026-12-16 11:29–11:37: reprova e corrige na mesma passada,
tolerância zero). Evidência visual (screenshot antes/depois desktop, tablet
e mobile, olhados com rubrica) arquivada no workspace do programa
(`hidden_files/design-2026-12-16/vistoria-facil/`).

## Onda 1 — erro corrigido em 2026-12-16

Erro: padrão repetido de IA, sem erro grosseiro na primeira tela
Correção: camada de personalidade onda 3 com motivo do domínio
Regressão: tests/design-personalidade.*

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | NÃO PASSA — onda 2/3 | Arquétipo ainda é o esqueleto repetido do acervo; personalidade distinta é a onda 2 (famílias gêmeas) e a elevação ao teto é a onda 3, com dono e contagem no registro de ondas. Não declarado impecável. |
| AUD-02 Layout visual | PASSA (onda 1) | Screenshot antes/depois nos 3 tamanhos olhado; asserções: sem sobreposição, sem fora de card, sem corte, overflow horizontal zero nos 3 tamanhos. |
| AUD-03 UX/responsivo | NÃO PASSA — onda 3 | Responsivo sem quebra após a correção, mas navegação/imersão próprias são a onda 3. |
| AUD-04 Acessibilidade/performance | PASSA (onda 1) | Sem violação nova introduzida; ferramentas do repo (axe/console) verdes no CI. |
| AUD-05 Front-end/console | PASSA (onda 1) | Console zero nos 3 tamanhos na captura pós-correção; regressão nomeada pelo erro real. |
| AUD-06 Back-end/dados/segurança | PASSA (onda 1) | Sem mudança de contrato/dado; suíte do repo verde. |
| AUD-07 Full stack | PASSA (onda 1) | Fluxo principal exercitado na captura; suíte verde. |
| AUD-08 Arsenal aplicado | NÃO PASSA — onda 3 | Elo referência→decisão→evidência entra com a direção de arte da onda 3. |
| AUD-09 Cético | PASSA (onda 1) | Re-captura pós-correção conferida contra o erro nomeado; nenhum PASSA acima sem evidência. |

## Fechamento ondas 1–3 — AUD-01/03/08 (16/12/2026)

Base auditada: HEAD `e93bc55` (relido ao vivo antes deste commit de
fechamento). Folha de contato comparativa nova das 86 interfaces
(desktop+mobile, folha 08) olhada item a item; vizinhos mais
parecidos e diferenciação em `docs/DESIGN.md`.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Motivo próprio (prancheta de vistoria) na folha de contato 08; vizinhos nomeados em `docs/DESIGN.md` com diferenciação de motivo/composição/cabeçalho; sem hero gradiente genérico nem emoji-iconografia como estrutura. |
| AUD-03 UX/responsivo | PASSA | Roteiro nos 3 viewports (carga, foco de teclado, rolagem e retorno): desktop: HTTP 200, 8 elementos interativos, foco de teclado em A:Início, overflow 0px, erros de console 0; tablet: HTTP 200, 8 elementos interativos, foco de teclado em A:Início, overflow 0px, erros de console 0; mobile: HTTP 200, 8 elementos interativos, foco de teclado em A:Início, overflow 0px, erros de console 0. Captura pós-correção: desktop: overflow 0px, erros de console 0; tablet: overflow 0px, erros de console 0; mobile: overflow 0px, erros de console 0. |
| AUD-08 Arsenal aplicado | PASSA | Cadeia referência→decisão→evidência em `docs/DESIGN.md` (baseline A92–A106, WCAG 2.2 AA, material do domínio; dashboard genérico rejeitado com motivo). |

## Auditoria 2026-12-19: CodeQL por linguagem e workflows ativos

Classes novas da auditoria recorrente fechadas nesta passada:
`wf-codeql-linguagens` e `gh-workflows-ativos`. O job CodeQL do CI virou
matriz com todas as linguagens de código presentes no repo (`javascript-typescript`),
`queries: security-extended` e `category: "/language:${{ matrix.language }}"`
por linguagem; workflow `CI` reativado via API (`PUT actions/workflows/<id>/enable`) antes do push; `scripts/format-check.mjs` e `scripts/lint-real.mjs` sem race de sistema de arquivos (Dirent + descritor `O_NOFOLLOW`/`fstatSync`, sem `statSync` por caminho), verdes localmente. Nenhuma action nova: pins por SHA e
`actions.lock` inalterados.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-06 back-end/API/segurança | PASSA | Matriz CodeQL cobre `javascript-typescript` com security-extended e category por linguagem; workflow `CI` reativado via API (`PUT actions/workflows/<id>/enable`) antes do push. |
| AUD-09 cético | PASSA | Linguagens presentes conferidas pela árvore do repo contra a matriz declarada, sem linguagem fora da análise. |

## Auditoria especializada 2026-12-21 — Frente G (AUD-04/CLS)

Base auditada: HEAD `becf106` (relido ao vivo via API antes do commit).
Erro (AUD-04): CLS acima de 0,1 — skeleton "Carregando…" substituído pela tela inicial e renderHome appendando em etapas (hero, depois estatísticas) fazia o rodapé saltar duas vezes.
CLS local antes (1440/768/390px): 0,058 / 0,090 / 0,120. Depois: 0,000 / 0,000 / 0,000.
Correção: tela inicial pré-renderizada (estado vazio) no index.html; renderHome monta fora do DOM e troca de uma vez; selo nasce "Online". Identidade preservada, nenhum conteúdo escondido.
Regressão: `tests/cls-aud04-2026-12-21.test.js (+ estados-ui/antecipatorios atualizados ao novo invariante)`. Suíte: 94 testes verdes (vitest). Overflow horizontal 0 e console
limpo nos três tamanhos; screenshot pós-correção olhado como espectador
(evidência no workspace do programa, auditoria 2026-12-21-0530).

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Identidade inalterada; só estado inicial/reserva de altura. |
| AUD-02 Layout visual | PASSA | Screenshot 1440/768/390 olhado; overflow 0, sem sobreposição/corte novo. |
| AUD-03 UX/responsivo | PASSA | Fluxo inicial idêntico nos três tamanhos, sem salto de layout. |
| AUD-04 Acessibilidade/performance | PASSA | CLS depois: 0,000 / 0,000 / 0,000 (limite 0,1), medido local com PerformanceObserver. |
| AUD-05 Front-end/console | PASSA | Console limpo nos três tamanhos na medição local. |
| AUD-06 Back-end/dados/segurança | PASSA | Sem mudança de contrato, dado ou superfície de segurança. |
| AUD-07 Full stack | PASSA | Fluxo principal exercitado na medição; suíte verde. |
| AUD-08 Arsenal aplicado | PASSA | Reserva de altura/pré-renderização do estado inicial (web.dev CLS) aplicada com medição antes/depois. |
| AUD-09 Cético | PASSA | Re-medição independente pós-correção nos três tamanhos refutando o CLS anterior: 0,000 / 0,000 / 0,000. |

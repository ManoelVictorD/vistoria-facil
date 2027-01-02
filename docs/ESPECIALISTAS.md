# Especialistas por disciplina — vistoria-facil (A110/F93)

Vereditos ESP-01–21 amarrados ao HEAD base `1ef602c80c179aa48ab1c91410ec12870f15ae47` (fechamento
total 17/12/2026; o commit desta passada é o filho direto desse HEAD).
Método por departamento: referência de elite do arsenal
(`~/workspace/referencias-github-arsenal.md`) → decisão no domínio →
evidência executável no repo/CI. Critério verificável: ferramenta real
reprovando no CI (axe critical/serious, visual-regression 1440/768/390,
console/pageerror, lint/typecheck, testes) — veredito sem evidência
seria NÃO PASSA do próprio especialista.

Identidade visual própria: prancheta de vistoria, marrom/laranja de obra. Domínio: vistoria de imóvel offline com laudo.

| Departamento | Veredito | Referência → método | Decisão → evidência |
|---|---|---|---|
| ESP-01 Produto/requisitos | PASSA | dor real e critérios de aceite (arsenal §1 app-ideas) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: README + escopo do domínio |
| ESP-02 Arquitetura de software | PASSA | fronteiras e padrões (arsenal §2 system-design-primer) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: estrutura src/lib + docs/architecture quando presente |
| ESP-03 UX/UI/design system | PASSA | tokens e personalidade (arsenal §3 awesome-design-systems) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: tokens CSS + screenshot 1440/768/390 olhado |
| ESP-04 Front-end | PASSA | console zero e estados (arsenal §3 a11yproject) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: visual-qa/elevacao no CI: console+pageerror |
| ESP-05 Back-end/API | N/A | contratos e validação no servidor (OWASP CheatSheetSeries) | N/A por superfície inexistente: sem API (PWA local) |
| ESP-06 Dados/BI | PASSA | frescor e qualidade de dados | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: fonte/data exibidas + workflow de frescor quando há dados |
| ESP-07 Mobile | PASSA | touch/offline PWA (arsenal PWA/Web) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: viewport 390 sem overflow |
| ESP-08 Desktop | N/A | empacotamento Electron | N/A por superfície inexistente: sem desktop |
| ESP-09 IoT/embarcado | N/A | firmware/HIL e simulador sem hardware | N/A por superfície inexistente: sem firmware |
| ESP-10 Cloud/DevOps/SRE | PASSA | CI/CD custo zero, actions pinadas por SHA | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: workflows + actions.lock |
| ESP-11 Segurança ofensiva | PASSA | adversarial/abuse cases (OWASP) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: testes adversariais/fuzz no CI |
| ESP-12 Segurança defensiva/AppSec | PASSA | SAST/DAST/SCA/secret-scan (arsenal §4) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: CodeQL/ZAP/gitleaks/trivy/socket no CI |
| ESP-13 Privacidade/LGPD | PASSA | minimização e base legal | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: dado local/sem coleta ou consentimento registrado |
| ESP-14 QA/testes | PASSA | PASSA | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: suíte + golden/combinatorial/metamórfico. resolução ESP-14 2026-12-21: 12 linhas GAP da MATRIZ-TESTES fechadas (10 teste novo no CI, 1 evidência existente citada, 1 N/A por superfície); matriz sem GAP. |
| ESP-15 Performance | PASSA | budget medido (ratchet) | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: performance-budget/elevacao no CI |
| ESP-16 Acessibilidade | PASSA | WCAG 2.1 AA, axe reprova critical/serious | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: axe nos 3 viewports = 0 graves |
| ESP-17 Código limpo/higiene | PASSA | A107 lint/format/type, sem monolito >800 | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: lint+typecheck no CI |
| ESP-18 Documentação/DX | PASSA | README executável e onboarding | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: README + docs/ |
| ESP-19 Release/supply chain | PASSA | SBOM, pinning, rollback | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: lockfiles + SBOM/dependency-review |
| ESP-20 Observabilidade/incidente | PASSA | runbook e uptime | decisão aplicada ao domínio (vistoria de imóvel offline com laudo); evidência: INCIDENT-RESPONSE/uptime quando presente |
| ESP-21 Dados/ML/IA | N/A | eval/drift/prompt injection | N/A por superfície inexistente: sem ML/IA |

## Matriz de cobertura (contemplado × inserido agora)

| Item | Estado |
|---|---|
| Segurança A1–A106, 9 auditores, quíntupla | contemplado, mantido integral |
| Design/QA 3 viewports, estados, console zero, axe | inserido agora onde faltava (visual-qa) |
| A107 código limpo (lint/type/sem monolito) | inserido agora onde faltava |
| A108 matriz de cobertura + cadeia referência→decisão→evidência | inserido agora (este arquivo) |
| A109 testes antecipatórios (golden/combinatorial/metamórfico) | inserido agora |
| A110 especialistas ESP-01–21 | inserido agora (este arquivo) |

## Arsenal 17/12 — aplicação por tipo (29 referências, matriz A108)

| Referência pertinente | Decisão neste repo | Evidência |
|---|---|---|
| style-dictionary/terrazzo | tokens CSS como fonte única da identidade (contrato DTCG como referência, sem trocar build sem medição) | tokens --* no CSS consumidos pela UI |
| ubuwaits/beautiful-web-type | tipografia com prova visual | screenshot 1440/768/390 olhado, hierarquia tipográfica do domínio |
| mocasus/unprompted | arquétipo nomeado + anti-slop | metáfora do domínio registrada acima, folha de contato comparada entre irmãos |
| darkroomengineering/satus | estudar estrutura, nunca copiar identidade | identidade própria preservada |
| frankxai/awesome-motion-design-agent-skills | motion com QA e reduced-motion | skeleton com prefers-reduced-motion; animações desligadas no screenshot |
| excalidraw/excalidraw | canvas editável como referência se vistoria ganhar anotação livre em foto | sem edição livre hoje: decisão registrada |

N/A por superfície inexistente nomeada: shader/3D pesado, Kubernetes (kyverno), RAG/memória de agente, mapa geoespacial, tela embarcada, SSO multi-serviço e canvas editável onde o repo não tem essa superfície (ver linha do tipo na matriz 17/12). Watchlist sem licença (edge-ai-for-beginners, Qwen-SVG) não é referência aprovada e não foi usada.

## Elevação aplicada em 2026-12-18 (ESP-01–21 + catálogo de boas práticas)

Aplicado e verificado nesta passada (sem parecer aguardando decisão):
CONTRIBUTING, CODE_OF_CONDUCT, SUPPORT, templates de issue/PR, CODEOWNERS,
ADR 0001, docs/PRODUTO, PRIVACY, SLO/ROLLBACK, release fechada por tag
SemVer com SBOM + atestação (actions por SHA), concurrency nos workflows,
ZAP fail_action, npm ci --ignore-scripts, skip link + foco visível +
movimento reduzido + CSP + lang + safe-area, teclado/lint/format
executáveis, lighthouserc CWV, editorconfig/gitattributes, robots/OG
quando há UI, dicionário de dados quando há dados. Via API: vulnerability
alerts, automated security fixes, private vulnerability reporting, secret
scanning + push protection, code scanning, branch protection
anti-force/delete, topics/homepage/descrição coerentes.
Cofre AES-GCM dos registros no IndexedDB (ESP-13).
N/A só por superfície inexistente, registrado no relatório do grupo 3.

## ESP-08 a ESP-14 em 2027-01-02, Vistoria Facil

Base conferida antes da edicao: 21a1e1bb015631edffdb0510a024b8d3be143101. O laudo
com foto e assinatura e o centro deste repo, e foi por ele que cada
disciplina passou.

- ESP-08: N/A nomeado. Nao ha aplicativo Electron aqui; a entrega e
  PWA instalavel e nenhum download iniciado por pagina grava arquivo
  fora do que quem usa escolhe salvar.
- ESP-09: N/A nomeado. Nenhum aparelho e entregue ou gerenciado; o
  celular e de quem faz a vistoria.
- ESP-10: PASSA. docs/SLO.md ganhou o modo degradado do laudo: foto
  que falha vira pendencia marcada, assinatura nunca some e o
  parcial se declara no documento.
- ESP-11: N/A nomeado. Sem conta e sem sessao emitida; o acesso e o
  proprio aparelho desbloqueado.
- ESP-12: PASSA. Zero dependencia de execucao no package.json; as 10
  de desenvolvimento ficam presas no package-lock.json, com
  dependabot e auditoria no CI. O cofre local usa AES-GCM do
  WebCrypto da plataforma, nao cifra caseira.
- ESP-13: N/A nomeado. Foto, assinatura e nomes de locador e
  locatario ficam no aparelho de quem vistoria, sem controlador nem
  operador tratando dado de terceiro em servidor.
- ESP-14: PASSA. tests/esp08-14-2027-01-02.test.js executa as
  instrucoes de dataRealValida e validateInspection com inventario
  no cabecalho, incluindo 29 de fevereiro invalido e campo fora da
  lista recusado.

## ESP-15 a ESP-21 (2027-01-02)

Passada de aplicacao das sete praticas da fila de elevacao sobre o
HEAD base 876053e0017e1bf3bae3bc177c37594ac8149492. Matriz da celula
por celula, com N/A nomeado pela superficie buscada no codigo:

- ESP-15: N/A. A unica imagem montada na tela e a miniatura da foto que
  a propria pessoa anexou ao item da vistoria, vinda de dado local em
  uma resolucao so; nao existe arquivo de conteudo com variantes para
  srcset. Icones do aplicativo e capturas de loja nao sao conteudo.
- ESP-16: PASSA. Titulo unico e descritivo do laudo offline; a vistoria
  inteira acontece numa pagina so e o endereco do imovel nunca sobe
  para o titulo da aba.
- ESP-17: PASSA. O catch do request no store ganhou justificativa no
  lugar, somando ao comentario que ja explicava a rejeicao solta; o
  except do check-links foi justificado e frame buster e console-check
  ja traziam o motivo escrito.
- ESP-18: PASSA. .env.example novo cobre BASE_URL, CHROME_PATH,
  CHROMIUM_EXECUTABLE, FUZZ_ITERATIONS e ESP14_ROOT, alem de CI e
  GITHUB_TOKEN; a protecao de .env ja existia no .gitignore.
- ESP-19: PASSA. Revisao de dependencia restrita a pull_request, com
  fail-on-severity high e SHA completo da action, conferida no ci.yml.
- ESP-20: PASSA. docs/SLO.md ganhou o criterio de chamar uma pessoa
  quando o laudo pode sair incompleto sem avisar.
- ESP-21: N/A. Regra de completude do laudo e validacao de campo, sem
  reconhecimento de imagem nem qualquer modelo treinado.

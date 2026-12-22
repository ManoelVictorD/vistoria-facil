# Matriz de camadas de testes — vistoria-facil (baseline A65, regra 36)

Auditoria quíntupla 14/12/2026. Todas as camadas da matriz canônica
(`matriz-camadas-testes.md`) consideradas: evidência automatizada, ou N/A
justificado por superfície inexistente (nunca por improbabilidade), ou GAP
nomeado com dono e prazo. Camada com GAP não é conformidade declarada.

| Camada | Estado | Evidência / motivo do N/A / GAP |
|---|---|---|
| Unidade | evidência | suíte em tests/adversarial.test.js (+5 arquivos) rodando no CI |
| Componente | evidência | testes de componente/módulo na suíte do CI |
| Integração | evidência | testes de integração/fluxo na suíte do CI |
| Contrato/API | evidência | schema/validação de entrada testados na suíte |
| Sistema | evidência | fluxo completo exercitado pela suíte + demo publicada |
| E2E/UI | evidência | navegador real no CI (console silencioso A39/E2E) |
| Acessibilidade | evidência | axe-core 4.14.1 + jsdom em tests/elevacao.test.js (0 critical/serious no index.html) |
| Visual/regressão | evidência | regressão pixel a pixel no CI: job `visual-qa` (QA visual (axe, visual-regression 3 viewports, console zero)) em `.github/workflows/ci.yml` roda `node scripts/visual-qa.mjs`, que compara o screenshot com as baselines PNG versionadas `tests/visual-regression/baseline-desktop.png`, `tests/visual-regression/baseline-tablet.png` e `tests/visual-regression/baseline-mobile.png`, contando pixels com diferença de canal maior que 16 e reprovando acima do teto de 2%; conferido no remoto em 2026-12-22, check do job com conclusão success no HEAD anterior a esta correção |
| Performance | evidência | orçamento de bytes de src (≤103795) em tests/elevacao.test.js (ratchet +15%) |
| Carga | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: carga sustentada local com p95 e erro medidos sobre o artefato servido localmente |
| Estresse | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: estresse além da carga esperada sem erro 5xx sobre o artefato servido localmente |
| Soak | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: soak repetido com memória limitada sobre o artefato servido localmente |
| Spike | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: pico súbito simultâneo e recuperação sobre o artefato servido localmente |
| Segurança SAST | evidência | CodeQL/Semgrep bloqueante no CI (A3/A19) |
| Segurança DAST | evidência | OWASP ZAP baseline no CI (A43) |
| Segurança IAST | N/A | sem runtime instrumentável em produção (sem servidor hospedado próprio) |
| SCA | evidência | SCA + Dependabot + SBOM no CI (A2/A25) |
| Secret scan | evidência | Gitleaks + TruffleHog bloqueantes (A1/A42/A51) |
| Fuzz | evidência | fuzz de parsers/entradas no CI (A46) |
| Pentest | evidência | suite adversarial executando no CI: tests/adversarial.test.js + ZAP DAST no CI |
| Mutação | evidência | Stryker 10.1.1 em src/lib/model.js (workflow mutacao.yml semanal, `npm run test:mutation`, break 40 ratchet) |
| Property-based | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: propriedades com semente fixa: invariantes de dados, links internos, ids únicos e roundtrip de formatação pt-BR |
| Snapshot | evidência | snapshot estrutural da página na suíte (tests/__snapshots__) |
| Compatibilidade | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: versão declarada (engines/requires-python) conferida contra a versão que o CI realmente executa |
| Dispositivo | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: viewport, breakpoints/fluid no CSS e alvo de toque da página principal |
| Responsivo | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: viewport, breakpoints/fluid no CSS e alvo de toque da página principal |
| Offline/PWA | evidência | service worker testado (tests/sw.test.js) |
| Migração/dados | N/A | sem banco, sem estado persistido e sem dataset versionado: nada a migrar; entrada é validada na borda a cada uso |
| Backup/restore | evidência | exportação/importação JSON testadas (tests/store.test.js) |
| Caos/resiliência | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: injeção de falha: servidor que trava/recusa, timeout do cliente e recuperação na chamada seguinte |
| Observabilidade | evidência | uptime/health/log sem PII (A11/A28) |
| Aceitação/UAT | evidência | critérios e demo no README; revisão do Manoel pós-publicação |
| Regressão | evidência | suíte completa a cada push/PR no CI |
| Smoke/sanidade | evidência | uptime/smoke pós-deploy (A28) |
| Exploratório | evidência | sessão exploratória da auditoria quíntupla 14/12/2026 (frentes 1–5, cético A54) |
| i18n | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.js rodando no CI: locale pt-BR (moeda/data/fuso America/Sao_Paulo), lang e charset da página |
| Usabilidade | evidência | interface demo testável (regra 20) |
| Conformidade LGPD | evidência | THREAT-MODEL + minimização (B7/catálogo linha 29) |
| Firmware/HIL | N/A | sem firmware/hardware |

GAPs abertos nesta data: nenhum (resolução ESP-14 2026-12-21; ver seção abaixo).


## Elevação onda 1 — 16/12/2026

- Coverage: @vitest/coverage-v8 5.1.2, medido statements/branches/functions/lines
  71,6/71,9/59,6/75,9 em src/lib, thresholds ratchet (68, 68, 56, 72) no vitest.config;
  CI roda `npm run test:coverage`.
- innerHTML/monolito/frescor conforme relatório da onda; guarda anti-innerHTML na suíte.
- Restante honesto: screenshot visual, pentest, dispositivo, responsivo, i18n
  e demais GAPs seguem abertos com dono/prazo.

## Resolução ESP-14 QA — 2026-12-21 (ordem do Manoel: tudo integral)

Linhas GAP fechadas nesta passada: 12 (10 com teste novo executando no CI, 1 com evidência real já existente citada na linha, 1 N/A justificado por superfície inexistente). Nenhuma linha virou evidência sem teste executando ou artefato/job citado.

## Conferência ESP-14 visual, 2026-12-22

Conferência no remoto nesta data: o job `visual-qa` existe em `.github/workflows/ci.yml`, executa `node scripts/visual-qa.mjs` e compara screenshot com baseline PNG versionada (`tests/visual-regression/baseline-desktop.png`, `tests/visual-regression/baseline-tablet.png` e `tests/visual-regression/baseline-mobile.png`), com teto de diff de 2% e reprovação acima do teto. O check "QA visual (axe, visual-regression 3 viewports, console zero)" concluiu success no HEAD conferido antes desta correção da matriz. Menções antigas a lacuna visual em seções datadas anteriores são registro histórico superado por esta conferência; a linha Visual/regressão acima é o estado vigente.

# Modelo de ameaça — Vistoria Fácil

> PWA 100% local (Vite + JS puro + IndexedDB), sem servidor, sem conta, sem
> pagamento. A baseline aplicada é a seção 1 (todos os projetos) + seção 3
> (sites estáticos/PWA) do documento `seguranca-baseline-projetos.md`.
> Itens da seção 2 (back-end/dados de usuários) não se aplicam — não há
> back-end nem dado de usuário fora do aparelho — ver §6.

## 1. O que o app é — e o que ele não é

- **É:** uma ferramenta de vistoria de imóvel: checklist padronizado por cômodo, foto de cada detalhe, assinatura do locador e do locatário e laudo em PDF assinado — tudo offline, no aparelho.
- **Não é:** laudo técnico de engenharia, perícia judicial, nem prova com valor jurídico garantido. O laudo é um registro particular entre as partes — para valor jurídico pleno, siga a orientação do advogado ou da imobiliária.
- **Dado sensível que o app toca:** nome e endereço do imóvel, nomes de locador e locatário, fotos do interior do imóvel e assinaturas. É dado pessoal (LGPD art. 5º, I) e imagem do interior da casa de alguém — por isso nunca sai do aparelho: fica no IndexedDB local, sem rede, sem analytics, sem telemetria.

## 2. Ativos (o que precisa ser protegido)

| Ativo | Onde vive | Impacto se comprometido |
| ----- | --------- | ----------------------- |
| Vistorias, fotos e assinaturas do usuário | IndexedDB, só no aparelho | Exposição da vida privada (interior da casa, nomes, assinaturas) a quem tiver acesso físico ao aparelho desbloqueado (fora do alcance do app — ver §7) |
| Integridade do laudo (o que foi registrado é o que sai no PDF) | `src/lib/pdf.js` + `src/lib/model.js` | Laudo errado → disputa de caução decidida com dado errado. Por isso validação estrita + testes com valores conferidos |
| Código e pipeline (CI/Pages) | GitHub | Código adulterado no build ou no deploy atinge todos os usuários do Pages |
| Reputação do laudo | README, telas, PDF | Laudo sem prova (foto sem validação, assinatura inventada) destrói a confiança |

## 3. Atores de ameaça

| Ator | Motivação | Capacidade |
| ---- | --------- | ---------- |
| Usuário descuidado | Digitar dado errado e acreditar no laudo | Baixa — o app valida e avisa |
| Parte má-intencionada na vistoria | Alterar o laudo depois de assinado, ou anexar foto que não é do imóvel | Média — mitigado: o PDF é gerado na hora, a assinatura é traço vetorial da tela; não há promessa de prova forense (ver §7) |
| Atacante de supply-chain | Comprometer dependência ou Action e adulterar o build no Pages | Alta — é o vetor principal de um PWA estático (ver §4.5) |
| Site malicioso que emoldura o app (clickjacking) | Fazer o usuário assinar sem perceber | Média — compensado pelo frame-buster (§4.4) |
| Quem tem acesso físico ao aparelho | Ler o IndexedDB do usuário | Fora do modelo: o app não promete proteger dado de quem tem o aparelho desbloqueado (§7) |

## 4. Vetores e controles

### 4.1 Dado hostil digitado nos formulários (validação / corrupção do laudo)

- **Vetor:** texto com HTML/JS no nome do imóvel ou na observação; observação gigante (DoS local); importação de JSON malformado ou com campos extras.
- **Controles:**
  - Validação estrita em `src/lib/model.js`: tipo, formato, tamanho máximo, lista de valores permitidos; campo desconhecido no topo é rejeitado (import estrito); falha fechada — dado fora do formato é erro, nunca aceito silenciosamente (OWASP A10:2025).
  - Renderização só via `textContent` — nenhum dado do usuário passa por `innerHTML` (XSS impossível por construção).
  - PDF: texto com escape de sintaxe PDF (parênteses/barras) e caracteres fora do WinAnsi viram `?` — o payload vira texto literal, nunca código.
  - Testes: `tests/adversarial.test.js` (payloads XSS, path traversal, fuzzing de 500 entradas, limites de DoS) + `scripts/fuzz.mjs` (2000 iterações no CI).

### 4.2 Foto hostil (upload)

- **Vetor:** executável renomeado para `.jpg`; imagem com magic bytes falsos; arquivo de 500 MB (DoS de armazenamento).
- **Controles:**
  - Tipo decidido por magic bytes (`src/lib/photos.js`), nunca por extensão nem por `file.type`; só JPEG/PNG/WebP; teto de 5 MB por arquivo, 20 fotos por item, 200 por vistoria.
  - Conversão para JPEG no aparelho (canvas, máx. 1280 px) — o arquivo original nunca é guardado nem embutido no PDF; o PDF embute só o JPEG convertido, com dimensões lidas do SOF.
  - Nome de arquivo sanitizado (sem path traversal) — o nome nunca vira caminho: não há leitura de arquivo por nome no app.

### 4.3 Assinatura inventada ou ausente

- **Vetor:** laudo "assinado" sem ninguém ter assinado; assinatura de uma parte usada como se fosse da outra.
- **Controles:**
  - Sem traço, não há assinatura: `isAssinado()` exige traços das duas partes; o laudo informa explicitamente quando está sem as duas assinaturas.
  - Traços guardados como pontos normalizados (0–1) por parte — nunca como imagem reutilizável; duplicar uma vistoria zera as assinaturas.
  - Limite registrado (§7): o app não faz prova forense de autoria da assinatura — é um registro particular entre as partes.

### 4.4 Clickjacking (framing)

- **Vetor:** site malicioso emoldura o app em iframe e faz o usuário assinar sem perceber.
- **Controles:**
  - Frame-buster em `public/frame-buster.js` (script clássico no `<head>`, antes de qualquer renderização).
  - A diretiva `frame-ancestors` NÃO vai para a meta CSP — só vale por header HTTP e o navegador emite mensagem no console (baseline A39). O GitHub Pages não permite header customizado; a compensação real é o frame-buster, registrado aqui.

### 4.5 Supply-chain (dependências e Actions)

- **Vetor:** dependência ou Action comprometida adultera o build publicado no Pages.
- **Controles:**
  - Zero dependência de runtime: o app que roda no navegador é só código próprio. Dependências de build/teste pinadas no lockfile (`npm ci`, nunca `npm install` solto).
  - `npm audit --audit-level=high` bloqueante; Trivy fs (CRITICAL/HIGH); checagem do lockfile contra a lista de versões comprometidas conhecidas (A36) — 0 ocorrências verificadas em 11/12/2026.
  - Actions fixadas por SHA (A17) + `.github/workflows/actions.lock` com verificação no CI (A34); zizmor auditando os workflows; Dependabot (npm + github-actions).
  - Gitleaks (histórico completo) + TruffleHog com verificação de validade (A42); trava A51: o workflow reprova se `.gitleaks.toml` existir sem `[extend] useDefault = true`.
  - Socket.dev (A47) no CI; CodeQL `security-extended` + Semgrep com SARIF (A19); Scorecard (A18); ZAP DAST semanal contra o site ao vivo (A43).
  - Nenhum segredo no código (A1/A5): não há segredo nenhum no projeto — nem de exemplo.

### 4.6 Service worker (A29)

- **Vetor:** cache do worker vazar dado de um usuário para outro no mesmo aparelho.
- **Controles:**
  - O worker cacheia SÓ o shell do app e assets públicos com hash; nunca dado de vistoria, foto ou assinatura — não há rota autenticada nem dado por usuário no Cache Storage.
  - `updateViaCache` implícito: o worker novo assume na próxima visita (skipWaiting + clients.claim); o PWA instalado nunca fica preso em build velho.
  - Teste: o console-check navega pelo fluxo completo e confirma que o app monta e persiste só no IndexedDB.

### 4.7 Privacidade e LGPD

- Minimização: o app coleta só o necessário para o laudo (imóvel, endereço, nomes, fotos, assinaturas). Nada de e-mail, CPF, telefone ou localização.
- Direitos do titular (LGPD art. 18): exportar (JSON) e eliminar (excluir vistoria ou "Apagar todas as vistorias") funcionam localmente e de imediato — sem pedido a ninguém.
- Sem analytics, sem telemetria, sem cookie de rastreamento.

## 5. Mapa OWASP (A30)

| Achado / controle | OWASP Top 10:2025 |
| ----------------- | ------------------ |
| Validação de entrada + import estrito (§4.1) | A05 Injection, A10 Mishandling of Exceptional Conditions |
| Foto por magic bytes + teto de tamanho (§4.2) | A05 Injection, A08 Software or Data Integrity Failures |
| Sem `innerHTML` com dado do usuário; CSP via meta; frame-buster (§4.1, §4.4) | A05 Injection (XSS), A01 Broken Access Control (clickjacking) |
| Supply-chain: SHA pins, lockfile, audit, Socket, Scorecard (§4.5) | A03 Software Supply Chain Failures |
| Sem segredo no código; Gitleaks + TruffleHog (§4.5) | A04 Cryptographic Failures, A02 Security Misconfiguration |
| Sem log com dado pessoal; console silencioso (A39) | A09 Security Logging and Alerting Failures |
| Falha fechada em toda validação (§4.1) | A10 Mishandling of Exceptional Conditions |
| Dado só local; sem auth caseira (não há auth) | A07 Authentication Failures — N/A (não há autenticação; registrado) |

## 6. Itens da baseline que não se aplicam (com motivo)

- **Seção 2 (B1–B32):** não há back-end, banco remoto, autenticação, pagamento, upload para servidor nem dado fora do aparelho. N/A por arquitetura.
- **A20 (timeout/limite de payload de servidor):** não há servidor. O limite existe no cliente (foto 5 MB, texto 500 caracteres) — ver §4.1/§4.2.
- **A24 (container):** não há Docker. N/A.
- **A27 (domínio próprio):** o site usa o domínio do GitHub Pages (`manoelvictord.github.io`). N/A — não há domínio dele aqui.
- **A31 (Security Advisor + teste A/B):** não há Supabase/migration. N/A.
- **A33 (descompactação):** o app não descompacta arquivo. N/A.
- **A37 (gate de RLS):** não há Supabase. N/A.
- **A48 (modelos de ML):** não há modelo. N/A.
- **A49 (canary tokens):** PLANTADA 11/12 — URL: https://canarytokens.com/stuff/a17rjh8gblyw0neupymt0fyn9/contact.php, alerta para victorduarterabelo@gmail.com (tipo URL, nunca credencial). Se a URL for acessada, um alerta vai para o e-mail de monitoramento.
- **A25 (SBOM):** P2 — o job `sbom` do CI gera o SBOM CycloneDX de cada build como artefato (retenção 90 dias). Sem release com artefato publicado (o app é o site, não um binário) — motivo registrado.

## 7. Limites honestos (o que o app NÃO promete)

- **Não é prova forense:** a assinatura é um traço desenhado na tela, sem certificado digital e sem carimbo de tempo confiável. Quem assina é quem está com o aparelho na mão. Para valor jurídico pleno, siga a orientação do advogado ou da imobiliária.
- **Não protege contra acesso físico:** quem tem o aparelho desbloqueado lê o IndexedDB. O app não criptografa o banco local (não há senha do usuário para derivar a chave sem piorar a usabilidade na visita — decisão registrada; reavaliar se houver demanda).
- **Fotos provam o estado, não a data:** o app não carimba data/hora confiável na foto (o metadado vem do aparelho). O roadmap prevê geolocalização e carimbo de data/hora.
- **Offline tem limite:** o service worker cacheia o shell; a primeira visita precisa de rede. Depois disso, tudo funciona offline.

## 8. Resposta a incidente

Ver [`docs/INCIDENT-RESPONSE.md`](docs/INCIDENT-RESPONSE.md): quem age, como conter (revogar, corrigir, publicar), prazo (P0 em até 24h), como comunicar e como registrar (post-mortem). Canal de reporte privado: GitHub Security Advisories (ver `SECURITY.md`).

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: web.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; ZAP baseline agendado; uptime horário Pages (A28); console silencioso A39 em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 5 | XSS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 6 | SSRF | N/A | superfície inexistente neste repo (backend/mcp) — nunca por improbabilidade |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 11 | Desserialização/upload/path traversal | N/A | superfície inexistente neste repo (backend/desktop/mcp) — nunca por improbabilidade |
| 12 | XXE/zip-slip | N/A | superfície inexistente neste repo (backend/desktop) — nunca por improbabilidade |
| 13 | Rate limit/custo/DoS | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | N/A | superfície inexistente neste repo (auth/backend/dados) — nunca por improbabilidade |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | N/A | superfície inexistente neste repo (backend/dados) — nunca por improbabilidade |
| 39 | Log forjado/ausente | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |

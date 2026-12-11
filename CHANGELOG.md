# Changelog — Vistoria Fácil

Todas as mudanças relevantes deste projeto, em ordem reversa.

## [1.0.0] — 2026-12-11

### Adicionado

- PWA offline: checklist de vistoria por cômodo (8 cômodos, itens com estado Bom/Regular/Ruim/Não se aplica, observação e fotos), com itens próprios.
- Fotos pela câmera ou arquivo: validação por magic bytes, teto de 5 MB, conversão para JPEG no aparelho (máx. 1280 px).
- Assinatura em canvas do locador e do locatário (traços vetoriais normalizados).
- Laudo em PDF gerado no aparelho (gerador próprio, JS puro): resumo, itens, observações, fotos embutidas e assinaturas.
- Histórico com busca, duplicação, exportação/importação em JSON e "apagar tudo" (LGPD art. 18).
- Service worker (só shell do app — A29), manifest, ícones próprios, `security.txt`.
- Testes: 48 (Vitest) + fuzzing (2000 iterações) + console-check (A39, 0 mensagens).
- CI: lint + testes + build, `npm audit`, Gitleaks (+ trava A51), TruffleHog, Trivy, Semgrep + CodeQL `security-extended` com SARIF, Dependency Review, SBOM, `actions.lock`, zizmor, Socket.dev, fuzz, console-check; ZAP DAST semanal; Scorecard; Deploy Pages; monitoramento de uptime.

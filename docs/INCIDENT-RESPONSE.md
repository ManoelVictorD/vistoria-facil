# Resposta a incidente — Vistoria Fácil

> Plano curto (baseline A26): o que fazer quando uma vulnerabilidade ou
> incidente for encontrado. Sem plano, o incidente vira improviso.

## 1. Quem age

- **Mantenedor:** Manoel Victor Duarte (dono do repositório).
- **Reporte:** privado, via GitHub Security Advisories (ver `SECURITY.md`) —
  nunca issue pública. Prazo de confirmação de recebimento: 5 dias úteis.

## 2. Conter (ordem)

1. **Segredo vazado (se houver):** revogar/rotacionar imediatamente. Neste
   projeto não há segredo — se um aparecer no código ou no histórico, tratar
   como comprometido: revogar primeiro, apagar do histórico depois.
2. **Código adulterado no Pages:** reverter o deploy para o último commit
   verde conhecido (via workflow Deploy Pages, `workflow_dispatch` em commit
   anterior) e investigar o commit suspeito.
3. **Dependência comprometida:** pinar a versão anterior ao incidente no
   `package-lock.json` e no `actions.lock`; conferir tag + changelog + anúncio
   oficial antes de adotar qualquer atualização do fornecedor (A35/A36).
4. **Falha no app (dado corrompido, PDF errado):** corrigir, cobrir com teste
   de regressão e publicar; avisar no CHANGELOG.

## 3. Prazos

- **P0 (vazamento de dado, RCE, segredo ativo):** conter em até 24h.
- **P1 (falha que afeta o laudo ou a integridade):** corrigir na próxima
  janela de trabalho; não publicar novo conteúdo até resolver.
- **P2 (melhoria):** próximo ciclo, registrado e acompanhado.

## 4. Comunicar

- Usuários afetados (se houver dado pessoal envolvido): aviso no README e,
  quando aplicável, advisory do GitHub. Sem dado pessoal fora do aparelho
  por desenho — o impacto típico é integridade do laudo, não vazamento.
- Titulares/ANPD: só se houver incidente com dado pessoal (art. 48 da LGPD)
  — o que, pela arquitetura local, exigiria comprometimento do aparelho do
  usuário, fora do alcance do app.

## 5. Registrar (post-mortem)

Toda correção de incidente entra no CHANGELOG com: o que aconteceu, o que
foi afetado, o que foi corrigido, o teste que impede a regressão e a data.
A baseline e o checklist são atualizados quando o incidente revela um gap
(baseline viva).

# Runbook de operação: Vistoria Fácil

Procedimento derivado do README, dos workflows em `.github/workflows/`
e de `docs/SLO.md` e `docs/ROLLBACK.md` deste repositório. Nada aqui
foi inventado: sem endpoint, contato ou etapa que o repositório não
tenha. O canário de segurança do repositório nunca é acessado nem
citado por endereço neste roteiro.

## Escopo

Vistoria de imóvel com prova: checklist por cômodo com fotos,
assinatura do locador e do locatário na tela e laudo em PDF gerado
no aparelho. PWA 100% offline em pt-BR, sem conta e sem servidor;
vistorias, fotos e assinaturas ficam só no IndexedDB do aparelho.

## Subida local

```bash
npm ci
npm test
npm run build
npm run preview
```

Para conferir o console do build servido, o README mostra servir
`dist/` e rodar `scripts/console-check.mjs` contra o endereço local.

## Publicação

Push na branch principal dispara `ci.yml`, `canary-trava.yml`,
`mutacao.yml`, `pre-commit.yml`, `scorecard.yml`, `secret-scan.yml`,
`socket.yml`, `uptime.yml` e `zap.yml`. O workflow `pages.yml`
publica o app em https://manoelvictord.github.io/vistoria-facil/ e
`release.yml` cuida das releases.

## Saúde e verificação

O `docs/SLO.md` pede demonstração e serviço disponíveis e íntegros,
com orçamento de erro mensal de 1% das verificações de uptime.
Confira `uptime.yml`, o app abrindo com console limpo, uma vistoria
de teste completa até o PDF e o uso offline depois de instalado.

## Incidente

- Laudo com foto, estado ou assinatura trocados: reproduza com
  vistoria sintética e corrija a geração com teste, porque o laudo
  é a prova das partes.
- Foto aceita sem ser imagem de verdade: a validação é por magic
  bytes; executável renomeado tem que ser recusado, com teste.
- Registre o observado, o commit em produção e o horário antes de
  corrigir. Correção entra pelo fluxo normal, com CI verde, nunca por
  edição direta no artefato publicado.
- Vulnerabilidade ou segredo exposto nunca vai para issue pública:
  siga o canal privado de `SECURITY.md`.
- Roteiro geral em `docs/INCIDENT-RESPONSE.md`.

## Rollback

- Identifique a última release ou tag boa em GitHub Releases.
- Restaure o artefato dela com redeploy do commit da tag no Pages,
  sem tocar as vistorias guardadas no aparelho do usuário.
- Verifique depois: app abrindo, console limpo e suíte verde no
  commit restaurado.
- Registre causa e correção no `CHANGELOG.md` antes de nova release.
- Exercite este roteiro a cada release maior, como pede
  `docs/ROLLBACK.md`.

## Contatos e papéis

- Mantenedor: conta `ManoelVictorD` no GitHub, dona do repositório.
- Dúvida de uso e bug: templates de issue do repositório, sem dado
  pessoal nem segredo, conforme `SUPPORT.md`.
- Segurança: somente o relato privado descrito em `SECURITY.md`.
- Não há plantão, telefone nem e-mail de suporte publicados neste
  repositório; não prometa prazo fora de `SUPPORT.md` e `docs/SLO.md`.

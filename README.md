# Vistoria Fácil

> **Vistoria de imóvel com prova — não com papel solto.** Checklist por cômodo com fotos, assinatura do locador e do locatário e laudo em PDF. PWA 100% offline, em pt-BR. Seus dados ficam no seu aparelho: nada é enviado para servidor nenhum.

![CI](https://github.com/ManoelVictorD/vistoria-facil/actions/workflows/ci.yml/badge.svg)
![Pages](https://github.com/ManoelVictorD/vistoria-facil/actions/workflows/pages.yml/badge.svg)

**Ao vivo:** https://manoelvictord.github.io/vistoria-facil/

## O problema

A vistoria de imóvel ainda é feita no papel ou em fotos soltas no WhatsApp: sem padrão, sem prova e sem assinatura que valha. Na saída do inquilino, a discussão sobre o que já estava danificado vira palavra contra palavra — e quem paga é quem não tem o registro. Corretor, imobiliária e locador precisam de um laudo padronizado, com foto de cada detalhe e assinatura das duas partes, feito na visita, sem depender de internet.

## O que o app faz

- **Checklist por cômodo** — 8 cômodos (sala, cozinha, 2 quartos, banheiro, área de serviço, área externa, garagem) com os itens que um vistoriador realmente confere. Cada item tem estado (Bom, Regular, Ruim, Não se aplica), observação e fotos. Dá para acrescentar itens próprios.
- **Fotos com prova** — câmera do celular ou arquivo do aparelho. Cada foto é validada pelo conteúdo (magic bytes, não pela extensão), redimensionada no aparelho e guardada junto ao item. Executável renomeado para `.jpg` é recusado.
- **Assinatura na tela** — locador e locatário assinam no canvas do celular. O traço é guardado como vetor (não como imagem) e impresso no PDF.
- **Laudo em PDF** — gerado no aparelho, sem dependência externa: resumo, itens por cômodo com estado e observação, fotos embutidas e assinaturas. O gerador de PDF é código próprio, em JS puro.
- **Histórico** — todas as vistorias guardadas no aparelho, com busca, duplicação (para a próxima vistoria do mesmo imóvel), exportação em JSON e exclusão.
- **Offline de verdade** — PWA com service worker: instala como app e funciona sem internet. O service worker só cacheia o shell do app; dado de vistoria nunca entra no cache.

## Como usar

1. Abra https://manoelvictord.github.io/vistoria-facil/ e toque em **Nova vistoria**.
2. Preencha imóvel, endereço, locador, locatário e se é entrada ou saída.
3. Percorra os cômodos marcando cada item e fotografando o que importa.
4. No laudo, locador e locatário assinam na tela.
5. Toque em **Gerar PDF do laudo** e guarde o arquivo: ele é a prova do estado do imóvel.

Para instalar como app: no celular, menu do navegador → "Adicionar à tela inicial".

## Privacidade (LGPD)

Não há conta, não há servidor e não há envio de dados. Vistorias, fotos e assinaturas ficam só no IndexedDB deste aparelho. Exportar e apagar são ações explícitas suas — inclusive apagar tudo de uma vez, no Histórico. Antes de trocar de aparelho, exporte o JSON ou baixe os PDFs que importam: limpar os dados do navegador apaga tudo.

## Aviso

O laudo gerado aqui é um registro particular entre as partes. Para valor jurídico pleno, siga a orientação do seu advogado ou da imobiliária.

## Desenvolvimento

```bash
npm ci        # instala as dependências (só dev: Vite, Vitest, jsdom, Playwright)
npm test      # 48 testes (Vitest)
npm run lint  # node --check em todo o código
npm run fuzz  # fuzzing das funções puras (2000 iterações)
npm run build # gera o dist/
npm run preview
```

Verificação do console silencioso (baseline A39) — abre o build no Chromium headless e falha se houver qualquer mensagem no console:

```bash
npm run build
node scripts/serve.mjs dist 4173 &
node scripts/console-check.mjs http://127.0.0.1:4173/
```

Requisitos: Node.js ≥ 24.24.0 (versão com o patch de segurança vigente, baseline A32).

## Arquitetura

Ver [`docs/architecture.md`](docs/architecture.md). Resumo: app estático (Vite, JS puro, zero dependência de runtime) + IndexedDB local + service worker (só shell) + gerador de PDF próprio. O modelo de ameaça está em [`THREAT-MODEL.md`](THREAT-MODEL.md) e o teste adversário em [`docs/TESTE-ADVERSARIO.md`](docs/TESTE-ADVERSARIO.md).

## Segurança

- Gitleaks (histórico completo) + TruffleHog com verificação de validade, `npm audit`, Trivy, Semgrep + CodeQL (`security-extended`) com SARIF, Dependency Review, ZAP DAST semanal contra o site ao vivo, Socket.dev, OSSF Scorecard e `actions.lock` — tudo em CI, tudo bloqueante onde a baseline exige.
- Reporte de vulnerabilidade: ver [`SECURITY.md`](SECURITY.md) (canal privado do GitHub, nunca issue pública).
- `security.txt` publicado em `/.well-known/security.txt`.
- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/stuff/a17rjh8gblyw0neupymt0fyn9/contact.php — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.

## Roadmap

- [ ] Comparar vistoria de entrada × saída do mesmo imóvel, lado a lado.
- [ ] Geolocalização e carimbo de data/hora na foto (prova de quando/onde).
- [ ] Assinatura com certificado digital (ICP-Brasil) como opção.
- [ ] Compartilhar o laudo por link com expiração (sem conta, com chave local).

## Licença

MIT — ver [`LICENSE`](LICENSE).


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

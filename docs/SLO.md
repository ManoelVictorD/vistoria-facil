# SLO e recuperação — Vistoria Fácil

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Degradacao graciosa com resultado parcial (2027-01-02, ESP-10)

A vistoria mora no aparelho, entao o modo degradado aqui protege o
laudo, nao um servidor. Gatilho declarado: foto que nao carrega,
armazenamento local perto do limite ou PDF que falha na geracao.
Resposta parcial aceita: o laudo sai com os comodos e itens ja
registrados, marcando foto ausente como pendente em vez de travar a
entrega, e a assinatura coletada nunca e descartada por falha de
imagem. O parcial e sinalizado na tela e no proprio documento, sem
fingir vistoria completa. Exercicio: a suite cobre item sem foto e
resumo parcial; retorno ao modo completo e automatico quando a foto
volta a carregar. Chave rapida: desligar a geracao de PDF mantem a
vistoria editavel e exportavel em texto.

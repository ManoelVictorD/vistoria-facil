// zap-check.mjs — portão do DAST (baseline A43).
// Lê o report_json.json gerado pelo zaproxy/action-baseline e FALHA se
// houver qualquer alerta HIGH (ou se o relatório não existir / estiver
// malformado — nunca declarar "sem HIGH" sem ler o relatório).
// Uso: node scripts/zap-check.mjs [caminho-do-report_json.json]

import { readFileSync, existsSync } from 'node:fs';

const caminho = process.argv[2] ?? 'report_json.json';
if (!existsSync(caminho)) {
  console.error(`FALHOU: relatório ZAP não encontrado em ${caminho} — o DAST não rodou.`);
  process.exit(1);
}
let relatorio;
try {
  relatorio = JSON.parse(readFileSync(caminho, 'utf8'));
} catch {
  console.error('FALHOU: relatório ZAP malformado (JSON inválido).');
  process.exit(1);
}
const sites = relatorio.site ?? [];
const altos = [];
for (const site of sites) {
  for (const alerta of site.alerts ?? []) {
    if (String(alerta.riskdesc ?? '').startsWith('High')) {
      altos.push(`${site['@name'] ?? site.name ?? '?'}: ${alerta.alert} (${alerta.instances?.length ?? 0} ocorrências)`);
    }
  }
}
if (altos.length > 0) {
  console.error(`FALHOU: ${altos.length} alerta(s) HIGH no ZAP:`);
  for (const a of altos) console.error(`- ${a}`);
  process.exit(1);
}
console.log('ZAP OK: 0 alertas HIGH no site ao vivo.');

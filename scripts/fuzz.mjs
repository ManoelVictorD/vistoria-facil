// fuzz.mjs — fuzzing das funções puras (baseline A46).
// Gera entradas aleatórias (seed determinístico) para validateInspection,
// buildLaudoPdf, detectImageType e sanitizeFileName e afirma que nenhuma
// delas lança exceção fora do esperado nem trava: no máximo devolvem
// erro tratado. Roda no CI (job fuzz) e localmente com `npm run fuzz`.

import { validateInspection, createInspection, computeSummary } from '../src/lib/model.js';
import { buildLaudoPdf } from '../src/lib/pdf.js';
import { detectImageType, validatePhotoBytes, sanitizeFileName } from '../src/lib/photos.js';

let seed = 20261211;
function rand() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
function randBytes(n) {
  const b = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) b[i] = Math.floor(rand() * 256);
  return b;
}
function randString(n) {
  const chars = 'abcXYZ019 <>/\\\'"{}[]()&çãé\n\r\t\u0000\u007f';
  let s = '';
  for (let i = 0; i < n; i += 1) s += chars[Math.floor(rand() * chars.length)];
  return s;
}

const ITERACOES = Number(process.env.FUZZ_ITERATIONS ?? 2000);
let falhas = 0;
function check(nome, fn) {
  try {
    fn();
  } catch (error) {
    falhas += 1;
    console.error(`FUZZ FALHOU em ${nome}: ${error.message}`);
  }
}

for (let i = 0; i < ITERACOES; i += 1) {
  const lixo = randString(Math.floor(rand() * 200));
  check('validateInspection', () => {
    const r = validateInspection({ id: lixo, comodos: lixo, assinaturas: lixo });
    if (typeof r.ok !== 'boolean') throw new Error('resultado sem ok booleano');
  });
  check('validateInspection-objeto', () => {
    validateInspection(JSON.parse(JSON.stringify({ a: lixo, comodos: [{ itens: 'x' }] })));
  });
  check('buildLaudoPdf', () => {
    const v = createInspection({ imovel: lixo, endereco: lixo, locador: lixo, locatario: lixo, data: '2026-12-11' });
    const bytes = buildLaudoPdf(v, computeSummary(v));
    if (!(bytes instanceof Uint8Array) || bytes.length < 100) throw new Error('PDF vazio');
  });
  check('detectImageType', () => {
    detectImageType(randBytes(Math.floor(rand() * 64)));
  });
  check('validatePhotoBytes', () => {
    validatePhotoBytes(randBytes(Math.floor(rand() * 64)), Math.floor(rand() * 10_000_000));
  });
  check('sanitizeFileName', () => {
    const nome = sanitizeFileName(lixo);
    if (nome.includes('/') || nome.includes('\\') || nome.includes('\0')) throw new Error('nome com separador');
  });
}

if (falhas > 0) {
  console.error(`FUZZ: ${falhas} falha(s) em ${ITERACOES} iterações.`);
  process.exit(1);
}
console.log(`FUZZ OK: ${ITERACOES} iterações sem crash nem exceção fora do esperado.`);

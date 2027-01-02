// Cobertura de instrucoes (ESP-14, ISTQB CTFL v4.0) sobre dataRealValida e validateInspection de src/lib/model.js.
// Inventario de instrucoes exercitadas: guarda de tipo, regex de formato, faixa de mes e dia, ida e volta no calendario UTC, retorno falso para nao objeto, campo desconhecido e campo obrigatorio ausente.
// Nivel aceito declarado antes da medicao: toda instrucao listada
// acima executada ao menos uma vez nesta suite; instrucao fora da
// lista nao e declarada coberta. Cobertura de instrucoes nao prova
// correcao nem requisito presente.
import { describe, expect, it } from 'vitest';
import { dataRealValida, escapeHtml, validateInspection } from '../src/lib/model.js';

describe('ESP-14 instrucoes da decisao de validade da vistoria', () => {
  it('data real: aceita dia existente e recusa o resto', () => {
    expect(dataRealValida('2026-12-31')).toBe(true);
    expect(dataRealValida('2024-02-29')).toBe(true);
    expect(dataRealValida('2026-02-29')).toBe(false);
    expect(dataRealValida('2026-13-01')).toBe(false);
    expect(dataRealValida('2026-00-10')).toBe(false);
    expect(dataRealValida('31/12/2026')).toBe(false);
    expect(dataRealValida(20261231)).toBe(false);
    expect(dataRealValida(null)).toBe(false);
  });
  it('validateInspection recusa nao objeto e campo fora da lista', () => {
    expect(validateInspection(null).ok).toBe(false);
    expect(validateInspection([]).ok).toBe(false);
    const r = validateInspection({ campoInventado: 1 });
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.includes('Campo desconhecido'))).toBe(true);
    expect(r.errors.length).toBeGreaterThan(3);
  });
  it('escapeHtml neutraliza marcacao digitada', () => {
    expect(escapeHtml('<img src=x onerror=1>')).not.toContain('<img');
    expect(escapeHtml('texto comum')).toBe('texto comum');
  });
});

import { describe, it, expect, vi } from 'vitest';
import { SignaturePad } from '../src/lib/signature.js';

// Canvas falso: registra listeners e chamadas de desenho sem DOM real.
function canvasFalso(rect = { left: 0, top: 0, width: 200, height: 100 }) {
  const listeners = {};
  const ctx = {
    clearRect: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(),
    lineTo: vi.fn(), stroke: vi.fn(),
  };
  return {
    width: 0, height: 0, listeners, ctx,
    getContext: () => ctx,
    getBoundingClientRect: () => rect,
    addEventListener: (nome, fn) => { listeners[nome] = fn; },
    setPointerCapture: vi.fn(),
  };
}
const evento = (clientX, clientY) => ({ clientX, clientY, pointerId: 1, preventDefault: vi.fn() });

describe('SignaturePad', () => {
  it('nasce vazio, dimensiona pelo retângulo e redesenha', () => {
    const canvas = canvasFalso();
    const pad = new SignaturePad(canvas);
    expect(pad.isEmpty()).toBe(true);
    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(100);
    expect(canvas.ctx.clearRect).toHaveBeenCalled();
  });

  it('normaliza pontos para 0-1 com clamp e sem NaN em canvas oculto', () => {
    const pad = new SignaturePad(canvasFalso());
    expect(pad.point(evento(100, 50))).toEqual({ x: 0.5, y: 0.5 });
    expect(pad.point(evento(999, -5))).toEqual({ x: 1, y: 0 });
    const oculto = new SignaturePad(canvasFalso({ left: 0, top: 0, width: 0, height: 0 }));
    expect(oculto.point(evento(10, 10))).toEqual({ x: 0, y: 0 });
  });

  it('captura traço via pointerdown/move/up e avisa onChange', () => {
    const canvas = canvasFalso();
    const pad = new SignaturePad(canvas);
    const onChange = vi.fn();
    pad.onChange = onChange;
    canvas.listeners.pointermove(evento(10, 10)); // sem desenho: ignora
    canvas.listeners.pointerdown(evento(0, 0));
    canvas.listeners.pointermove(evento(100, 50));
    canvas.listeners.pointermove(evento(200, 100));
    canvas.listeners.pointerup(evento(200, 100));
    canvas.listeners.pointerup(evento(200, 100)); // segundo up: ignora
    expect(pad.isEmpty()).toBe(false);
    expect(pad.getStrokes()).toHaveLength(1);
    expect(pad.getStrokes()[0]).toHaveLength(3);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(canvas.ctx.stroke).toHaveBeenCalled();
    expect(canvas.setPointerCapture).toHaveBeenCalledWith(1);
  });

  it('pointercancel encerra o traço', () => {
    const canvas = canvasFalso();
    const pad = new SignaturePad(canvas);
    canvas.listeners.pointerdown(evento(0, 0));
    canvas.listeners.pointermove(evento(50, 50));
    canvas.listeners.pointercancel(evento(50, 50));
    expect(pad.drawing).toBe(false);
    expect(pad.getStrokes()).toHaveLength(1);
  });

  it('setStrokes filtra lixo e clear limpa avisando onChange', () => {
    const pad = new SignaturePad(canvasFalso());
    pad.setStrokes([
      [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: NaN, y: 0 }, null],
      'lixo',
      [{ x: 0.5, y: 0.5 }],
    ]);
    expect(pad.getStrokes()).toHaveLength(1);
    pad.setStrokes(null);
    expect(pad.isEmpty()).toBe(true);
    pad.setStrokes([[{ x: 0, y: 0 }, { x: 1, y: 1 }]]);
    const onChange = vi.fn();
    pad.onChange = onChange;
    pad.clear();
    expect(pad.isEmpty()).toBe(true);
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('sem contexto 2d, redraw não quebra', () => {
    const canvas = canvasFalso();
    canvas.getContext = () => null;
    const pad = new SignaturePad(canvas);
    pad.setStrokes([[{ x: 0, y: 0 }, { x: 1, y: 1 }]]);
    expect(pad.isEmpty()).toBe(false);
  });
});

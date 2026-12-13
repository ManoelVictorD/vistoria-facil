// signature.js — captura de assinatura em canvas (pointer events).
// Os traços são guardados normalizados (0–1), não como imagem: o laudo
// em PDF redesenha os vetores — nítido em qualquer tamanho e sem pesar
// o armazenamento. Sem traço, não há assinatura (nunca inventar uma).

export class SignaturePad {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.strokes = [];
    this.current = null;
    this.drawing = false;
    this.onChange = null;
    this.resize();
    this.bind();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.redraw();
  }

  point(event) {
    const rect = this.canvas.getBoundingClientRect();
    // Canvas sem largura/altura (oculto, layout pendente): divisão por
    // zero geraria NaN — ponto cai para a origem, nunca NaN.
    const x = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
    const y = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0;
    return {
      x: Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0,
      y: Number.isFinite(y) ? Math.min(1, Math.max(0, y)) : 0,
    };
  }

  bind() {
    this.canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.canvas.setPointerCapture(event.pointerId);
      this.drawing = true;
      this.current = [this.point(event)];
      this.strokes.push(this.current);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.drawing || !this.current) return;
      event.preventDefault();
      this.current.push(this.point(event));
      this.redraw();
    });
    const end = (event) => {
      if (!this.drawing) return;
      event.preventDefault();
      this.drawing = false;
      this.current = null;
      this.redraw();
      if (typeof this.onChange === 'function') this.onChange(this.strokes);
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  redraw() {
    const { ctx, canvas } = this;
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = Math.max(1.5, canvas.width / 320);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of this.strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x * canvas.width, stroke[0].y * canvas.height);
      for (let i = 1; i < stroke.length; i += 1) {
        ctx.lineTo(stroke[i].x * canvas.width, stroke[i].y * canvas.height);
      }
      ctx.stroke();
    }
  }

  setStrokes(strokes) {
    this.strokes = Array.isArray(strokes)
      ? strokes.filter((s) => Array.isArray(s)).map((s) => s.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)))
      : [];
    this.redraw();
  }

  getStrokes() {
    return this.strokes.filter((s) => s.length >= 2);
  }

  isEmpty() {
    return this.getStrokes().length === 0;
  }

  clear() {
    this.strokes = [];
    this.redraw();
    if (typeof this.onChange === 'function') this.onChange(this.strokes);
  }
}

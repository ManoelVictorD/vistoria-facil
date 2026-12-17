// pdf.js — gerador de PDF do laudo, em JS puro, sem dependência externa.
// Gera um PDF 1.4 válido (A4, Helvetica, texto + traços de assinatura em
// vetor + fotos JPEG embutidas como XObject DCTDecode). Funciona no
// navegador e no Node (testes em tests/pdf.test.js) — nunca toca a rede,
// nunca executa dado do usuário: todo texto passa por escape e por
// sanitização de caracteres fora do WinAnsi.

import { STATUS_LABEL, formatDataBR } from './model.js';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

// Converte string para bytes Latin-1 (WinAnsi para o pt-BR usado aqui:
// ç, ã, é, í, ó, ê, à, ü existem no Latin-1). Caractere fora do
// intervalo vira '?' — nunca quebra o documento.
export function toLatin1Bytes(text) {
  const out = new Uint8Array(String(text ?? '').length);
  for (let i = 0; i < out.length; i += 1) {
    const code = String(text ?? '').charCodeAt(i);
    out[i] = code <= 0xff ? code : 0x3f; // '?'
  }
  return out;
}

export function pdfEscape(text) {
  return String(text ?? '')
    .replaceAll('\\', '\\\\')
    .replaceAll('(', '\\(')
    .replaceAll(')', '\\)')
    .replaceAll('\r', ' ')
    .replaceAll('\n', ' ');
}

// Largura estimada de uma string em Helvetica (fator conservador 0.52).
function textWidth(text, size) {
  return String(text ?? '').length * size * 0.52;
}

function wrapText(text, size, maxWidth) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (textWidth(next, size) <= maxWidth || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

// Lê largura/altura de um JPEG (marcadores SOF0/SOF1/SOF2).
export function jpegDimensions(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4
    || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return null;
  }
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) { offset += 1; continue; }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (offset + 4 > bytes.length) return null;
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      if (width > 0 && height > 0) return { width, height };
      return null;
    }
    offset += 2 + length;
  }
  return null;
}

export function dataUrlToBytes(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl.trim());
  if (!match || match[1].length % 4 !== 0) return null;
  let bin;
  try {
    bin = atob(match[1]);
  } catch {
    return null; // base64 inválido nunca derruba a geração do laudo
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

class Page {
  constructor() {
    this.ops = [];
    this.y = PAGE_H - MARGIN;
  }

  text(str, size, bold = false, x = MARGIN) {
    const font = bold ? 'F2' : 'F1';
    this.ops.push(`BT /${font} ${size} Tf ${x.toFixed(2)} ${this.y.toFixed(2)} Td (${pdfEscape(str)}) Tj ET`);
    this.y -= size * 1.45;
    return this;
  }

  // Texto com quebra automática; retorna a altura consumida.
  paragraph(str, size, bold = false) {
    for (const line of wrapText(str, size, CONTENT_W)) {
      this.text(line, size, bold);
    }
    return this;
  }

  line() {
    this.ops.push(`0.55 0.23 0.11 RG 0.75 w ${MARGIN} ${this.y.toFixed(2)} m ${PAGE_W - MARGIN} ${this.y.toFixed(2)} l S`);
    this.y -= 14;
    return this;
  }

  gap(px = 8) {
    this.y -= px;
    return this;
  }

  // Desenha os traços da assinatura (pontos normalizados 0–1) dentro
  // de uma caixa. Sem traços, desenha a linha de assinatura em branco.
  signatureBox(strokes, label) {
    const boxW = 220;
    const boxH = 64;
    const x0 = MARGIN;
    const yTop = this.y;
    const yBottom = yTop - boxH;
    this.ops.push(`0.55 0.23 0.11 RG 0.75 w ${x0} ${yBottom.toFixed(2)} ${boxW} ${boxH} re S`);
    const drawn = [];
    for (const stroke of strokes ?? []) {
      if (!Array.isArray(stroke) || stroke.length < 2) continue;
      const pts = stroke
        .filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))
        .map((p) => [
          x0 + 6 + Math.min(1, Math.max(0, p.x)) * (boxW - 12),
          yBottom + 6 + (1 - Math.min(1, Math.max(0, p.y))) * (boxH - 12),
        ]);
      if (pts.length < 2) continue;
      drawn.push(`${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)} m`);
      for (let i = 1; i < pts.length; i += 1) {
        drawn.push(`${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)} l`);
      }
    }
    if (drawn.length > 0) {
      this.ops.push(`0.12 0.12 0.12 RG 1.4 w ${drawn.join(' ')} S`);
    }
    this.y = yBottom - 16;
    this.text(label, 9);
    return this;
  }

  needsSpace(px) {
    return this.y - px < MARGIN + 24;
  }
}

export function buildLaudoPdf(vistoria, resumo) {
  if (!vistoria || typeof vistoria !== 'object') throw new Error('Vistoria inválida para o laudo.');
  const pages = [new Page()];
  let page = pages[0];
  const nextPage = () => {
    page = new Page();
    pages.push(page);
    return page;
  };
  const ensure = (px) => {
    if (page.needsSpace(px)) nextPage();
  };

  // TODAS as fotos entram no laudo (sem corte por item). Foto ilegível
  // é contada e declarada no resumo — nunca omitida em silêncio.
  const fotosDecodificadas = new Map();
  let totalFotos = 0;
  let fotosEmbutidas = 0;
  for (const comodo of vistoria.comodos ?? []) {
    for (const item of comodo.itens ?? []) {
      for (const foto of item.fotos ?? []) {
        totalFotos += 1;
        const bytes = foto ? dataUrlToBytes(foto.dados) : null;
        const dims = bytes ? jpegDimensions(bytes) : null;
        const decodificada = bytes && dims ? { bytes, dims } : null;
        fotosDecodificadas.set(foto, decodificada);
        if (decodificada) fotosEmbutidas += 1;
      }
    }
  }
  const fotosOmitidas = totalFotos - fotosEmbutidas;

  // Cabeçalho
  page.text('VISTORIA FÁCIL', 20, true);
  page.text(`Laudo de vistoria — ${vistoria.finalidade === 'saida' ? 'Saída' : 'Entrada'}`, 13, true);
  page.line();
  page.paragraph(`Imóvel: ${vistoria.imovel}`, 11);
  page.paragraph(`Endereço: ${vistoria.endereco}`, 11);
  page.paragraph(`Tipo: ${vistoria.tipo}  •  Data da vistoria: ${formatDataBR(vistoria.data)}`, 11);
  page.paragraph(`Locador(a): ${vistoria.locador}`, 11);
  page.paragraph(`Locatário(a): ${vistoria.locatario}`, 11);
  page.gap(4);
  page.paragraph(
    `Resumo: ${resumo.total} itens verificados — ${resumo.bom} em bom estado, ${resumo.regular} regulares, ${resumo.ruim} em mau estado, ${resumo.na} não se aplicam. Fotos embutidas neste laudo: ${fotosEmbutidas} de ${totalFotos}.`,
    10,
  );
  if (fotosOmitidas > 0) {
    page.paragraph(
      `Atenção: ${fotosOmitidas} foto(s) arquivada(s) não puderam ser embutidas neste laudo (arquivo ilegível ou corrompido). Confira as fotos no aplicativo antes de assinar.`,
      10,
      true,
    );
  }
  page.line();

  /** @type {any[]} */
  const images = []; // { bytes, width, height, objNum }
  for (const comodo of vistoria.comodos ?? []) {
    ensure(90);
    page.text(comodo.nome, 13, true);
    for (const item of comodo.itens ?? []) {
      ensure(60);
      const label = STATUS_LABEL[item.status] ?? item.status;
      page.text(`${item.nome} — ${label}`, 11, true);
      if (item.obs) page.paragraph(`Observação: ${item.obs}`, 10);
      for (const foto of item.fotos ?? []) {
        const decodificada = fotosDecodificadas.get(foto);
        if (!decodificada) continue; // já declarada no resumo
        const { bytes, dims } = decodificada;
        // Reserva o espaço na página AGORA (antes de desenhar o texto
        // seguinte) para a foto nunca cobrir texto nem sair da página.
        ensure(170);
        const scale = Math.min(220 / dims.width, 150 / dims.height, 1);
        const drawH = dims.height * scale;
        const drawY = page.y - drawH;
        images.push({ bytes, width: dims.width, height: dims.height, ref: page, drawY, drawH, drawW: dims.width * scale });
        page.y -= drawH + 12;
      }
    }
    page.gap(6);
  }

  if (vistoria.observacoesGerais) {
    ensure(60);
    page.text('Observações gerais', 13, true);
    page.paragraph(vistoria.observacoesGerais, 11);
  }

  // Assinaturas (sempre na última página, com espaço garantido).
  ensure(190);
  page.text('Assinaturas', 13, true);
  page.gap(4);
  page.signatureBox(vistoria.assinaturas?.locador, `Locador(a) — ${vistoria.locador}`);
  page.gap(10);
  page.signatureBox(vistoria.assinaturas?.locatario, `Locatário(a) — ${vistoria.locatario}`);
  page.gap(8);
  page.paragraph(
    'As partes declaram que conferiram o estado do imóvel descrito neste laudo e concordam com os registros acima, incluindo as fotografias embutidas neste documento.',
    9,
  );

  // Montagem do PDF (objetos numerados, xref em bytes — Latin-1).
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length; // número do objeto (1-based)
  };
  const fontRegular = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBold = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  // Imagens: um XObject por foto, referenciado pela página onde aparece.
  // (As fotos são desenhadas no fim da página que as contém.)
  const imageObjByPage = new Map();
  for (const img of images) {
    const objNum = addObj(null); // placeholder, preenchido abaixo
    img.objNum = objNum;
    if (!imageObjByPage.has(img.ref)) imageObjByPage.set(img.ref, []);
    imageObjByPage.get(img.ref).push(img);
  }
  // Conteúdos: para cada página, acrescenta os desenhos das fotos.
  const pageObjNums = [];
  const contentObjNums = [];
  for (const p of pages) {
    const ops = [...p.ops];
    const imgs = imageObjByPage.get(p) ?? [];
    for (const img of imgs) {
      ops.push(`q ${img.drawW.toFixed(2)} 0 0 ${img.drawH.toFixed(2)} ${MARGIN.toFixed(2)} ${img.drawY.toFixed(2)} cm /Im${img.objNum} Do Q`);
    }
    const content = ops.join('\n');
    const contentBytes = toLatin1Bytes(content);
    const xobjects = imgs.map((img) => `/Im${img.objNum} ${img.objNum} 0 R`).join(' ');
    const pageObjNum = addObj(null);
    pageObjNums.push(pageObjNum);
    const contentObjNum = addObj(
      `<< /Length ${contentBytes.length} >>\nstream\n${content}\nendstream`,
    );
    contentObjNums.push(contentObjNum);
    objects[pageObjNum - 1] = `<< /Type /Page /Parent ${0} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >>${xobjects ? ` /XObject << ${xobjects} >>` : ''} >> /Contents ${contentObjNum} 0 R >>`;
  }
  const pagesObjNum = addObj(
    `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>`,
  );
  for (const n of pageObjNums) {
    objects[n - 1] = objects[n - 1].replace('/Parent 0 0 R', `/Parent ${pagesObjNum} 0 R`);
  }
  const catalogObjNum = addObj(`<< /Type /Catalog /Pages ${pagesObjNum} 0 R >>`.replace(`${pagesObjNum} 0 R`, `${pagesObjNum} 0 R`));
  // Corrige o catálogo para apontar para o objeto /Pages.
  objects[catalogObjNum - 1] = `<< /Type /Catalog /Pages ${pagesObjNum} 0 R >>`;
  // Imagens (corpo binário): reconstruir com bytes exatos.
  const chunks = [];
  const pushStr = (s) => chunks.push(toLatin1Bytes(s));
  const pushBytes = (b) => chunks.push(b);
  pushStr('%PDF-1.4\n%âãÏÓ\n');
  const offsets = [0];
  let length = chunks[0].length;
  const writeObj = (num, body, binary = null) => {
    offsets[num] = length;
    const head = toLatin1Bytes(`${num} 0 obj\n`);
    const tail = toLatin1Bytes('\nendobj\n');
    chunks.push(head);
    length += head.length;
    if (binary) {
      chunks.push(binary.header);
      length += binary.header.length;
      chunks.push(binary.data);
      length += binary.data.length;
      chunks.push(binary.footer);
      length += binary.footer.length;
    } else {
      const b = toLatin1Bytes(body);
      chunks.push(b);
      length += b.length;
    }
    chunks.push(tail);
    length += tail.length;
  };
  // Preenche os corpos das imagens (stream binário com Length exato).
  for (const img of images) {
    objects[img.objNum - 1] = {
      __image: true,
      header: toLatin1Bytes(
        `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`,
      ),
      data: img.bytes,
      footer: toLatin1Bytes('\nendstream'),
    };
  }
  for (let i = 0; i < objects.length; i += 1) {
    const body = objects[i];
    if (body && typeof body === 'object' && body.__image) {
      writeObj(i + 1, null, body);
    } else {
      writeObj(i + 1, String(body ?? ''));
    }
  }
  const xrefPos = length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjNum} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  pushStr(xref);
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

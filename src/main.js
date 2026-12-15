// main.js — interface do Vistoria Fácil (PWA 100% local).
// Regras de segurança aplicadas aqui:
// - Nenhum dado do usuário vai para innerHTML: texto sempre via
//   textContent (XSS impossível por construção, A10/B10).
// - Toda entrada passa pela validação do modelo antes de salvar (A9).
// - Fotos validadas por magic bytes e convertidas para JPEG no aparelho
//   (B11); nada é enviado a servidor nenhum.
// - Nenhum console.log: o console fica totalmente silencioso (A39).

import {
  APP_VERSION,
  STATUS,
  STATUS_LABEL,
  FINALIDADES,
  FINALIDADE_LABEL,
  TIPOS_IMOVEL,
  MAX_FOTOS_POR_ITEM,
  MAX_OBS,
  createInspection,
  createItem,
  validateInspection,
  computeSummary,
  computeProgress,
  isAssinado,
  formatDataBR,
} from './lib/model.js';
import { buildLaudoPdf } from './lib/pdf.js';
import { validatePhotoBytes, sanitizeFileName, MAX_FOTO_BYTES } from './lib/photos.js';
import { InspectionStore } from './lib/store.js';
import { parseImportacao, MAX_IMPORTACAO_BYTES } from './lib/backup.js';
import { SignaturePad } from './lib/signature.js';

const store = new InspectionStore();
const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
let toastTimer = null;
let draft = null;
let draftId = null;

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visivel');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visivel'), 3200);
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function fileNameLaudo(v) {
  const base = sanitizeFileName(`${v.imovel || 'vistoria'}-${v.data || ''}`).replace(/\.jpg$/i, '');
  return `laudo-${base || 'vistoria'}.pdf`;
}

// ---------- fotos ----------
async function fileToJpegDataUrl(file) {
  // Teto ANTES de ler: arquivo gigante nunca entra na memória da aba.
  if (file.size > MAX_FOTO_BYTES) throw new Error('A foto tem mais de 5 MB.');
  const buffer = new Uint8Array(await file.arrayBuffer());
  // validatePhotoBytes confere magic bytes E dimensões do cabeçalho
  // (bomba de descompressão é recusada antes de qualquer decode).
  const check = validatePhotoBytes(buffer, file.size);
  if (!check.ok) throw new Error(check.error);
  const blob = new Blob([buffer], { type: check.type });
  const max = 1280;
  const scale = Math.min(1, max / Math.max(check.dimensions.width, check.dimensions.height));
  const width = Math.max(1, Math.round(check.dimensions.width * scale));
  const height = Math.max(1, Math.round(check.dimensions.height * scale));
  let bitmap;
  try {
    // Decodifica já reduzido quando o navegador suporta: a imagem
    // inteira em tamanho original nunca é materializada.
    bitmap = await createImageBitmap(blob, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
  } catch {
    try {
      bitmap = await createImageBitmap(blob);
    } catch {
      throw new Error('Não foi possível ler esta imagem.');
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === 'function') bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

function findItem(vistoria, comodoId, itemId) {
  const comodo = vistoria.comodos.find((c) => c.id === comodoId);
  if (!comodo) return null;
  return comodo.itens.find((i) => i.id === itemId) ?? null;
}

async function saveDraft(silent = true) {
  if (!draft) return false;
  const check = validateInspection(draft);
  if (!check.ok) {
    if (!silent) toast(`Não foi possível salvar: ${check.errors[0]}`);
    return false;
  }
  try {
    const saved = await store.save(draft);
    draft = saved;
    if (saved._somenteMemoria) toast('Atenção: o aparelho não deixou gravar — esta vistoria está só na memória desta aba.');
    else if (!silent) toast('Vistoria salva neste aparelho.');
    return true;
  } catch {
    if (!silent) toast('Não foi possível salvar a vistoria neste aparelho.');
    return false;
  }
}

// ---------- rotas ----------
function route() {
  const hash = window.location.hash || '#/';
  const [, path, param] = hash.split('/');
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const target = a.getAttribute('href');
    a.removeAttribute('aria-current');
    if ((path === undefined && target === '#/') || (path && target === `#/${path}`)) {
      a.setAttribute('aria-current', 'page');
    }
  });
  app.innerHTML = '';
  if (path === 'nova' || (path === 'editar' && param)) {
    renderEditor(param || null);
  } else if (path === 'laudo' && param) {
    renderLaudo(param);
  } else if (path === 'historico') {
    renderHistorico();
  } else if (path === 'sobre') {
    renderSobre();
  } else {
    renderHome();
  }
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);

// ---------- início ----------
async function renderHome() {
  const hero = el('section', null, 'hero');
  hero.appendChild(el('h1', 'A vistoria do imóvel, com prova — não com papel solto.'));
  hero.appendChild(el('p', 'Checklist por cômodo, foto de cada detalhe, assinatura do locador e do locatário e laudo em PDF. Tudo offline, no seu aparelho: funciona na visita, sem internet, e nada sai daqui.'));
  const acoes = el('div', null, 'acoes');
  const btnNova = el('a', 'Nova vistoria', 'btn btn-primario');
  btnNova.href = '#/nova';
  const btnHist = el('a', 'Ver histórico', 'btn btn-secundario');
  btnHist.href = '#/historico';
  acoes.append(btnNova, btnHist);
  hero.appendChild(acoes);
  app.appendChild(hero);

  let lista = [];
  try {
    lista = await store.list();
  } catch {
    lista = [];
  }
  const total = lista.length;
  const assinadas = lista.filter(isAssinado).length;
  const fotos = lista.reduce((n, v) => n + computeSummary(v).fotos, 0);
  const comRuim = lista.filter((v) => computeSummary(v).ruim > 0).length;

  const stats = el('div', null, 'estatisticas');
  const dados = [
    [String(total), 'vistorias guardadas', false],
    [String(assinadas), 'laudos assinados', true],
    [String(fotos), 'fotos arquivadas', false],
    [String(comRuim), 'com item em mau estado', false],
  ];
  for (const [num, rotulo, verde] of dados) {
    const card = el('div', null, `estatistica${verde ? ' verde' : ''}`);
    card.appendChild(el('b', num));
    card.appendChild(el('span', rotulo));
    stats.appendChild(card);
  }
  app.appendChild(stats);

  const painel = el('section', null, 'painel');
  painel.appendChild(el('h2', 'Vistorias recentes'));
  if (lista.length === 0) {
    painel.appendChild(el('p', 'Nenhuma vistoria ainda. Comece uma nova — leva menos de 5 minutos e o laudo sai assinado.', 'vazio'));
  } else {
    for (const v of lista.slice(0, 5)) {
      painel.appendChild(cartaoVistoria(v));
    }
    const ver = el('a', 'Ver todas no histórico →', 'btn btn-fantasma btn-pequeno');
    ver.href = '#/historico';
    painel.appendChild(ver);
  }
  app.appendChild(painel);

  const como = el('section', null, 'painel');
  como.appendChild(el('h2', 'Como funciona'));
  const passos = el('ol');
  for (const passo of [
    'Crie a vistoria: imóvel, endereço, locador, locatário e se é entrada ou saída.',
    'Percorra os cômodos marcando cada item como Bom, Regular, Ruim ou Não se aplica — e fotografe o que importa.',
    'No laudo, locador e locatário assinam na tela do celular.',
    'Baixe o PDF assinado e guarde: ele é a prova do estado do imóvel.',
  ]) {
    passos.appendChild(el('li', passo));
  }
  como.appendChild(passos);
  app.appendChild(como);
}

function cartaoVistoria(v) {
  const resumo = computeSummary(v);
  const card = el('article', null, 'cartao-vistoria');
  const info = el('div', null, 'info');
  const titulo = el('b');
  titulo.textContent = v.imovel;
  info.appendChild(titulo);
  const linha1 = el('p');
  linha1.textContent = `${v.endereco} — ${formatDataBR(v.data)}`;
  info.appendChild(linha1);
  const linha2 = el('p');
  const tag = el('span', FINALIDADE_LABEL[v.finalidade] ?? v.finalidade, 'etiqueta entrada');
  linha2.appendChild(tag);
  linha2.appendChild(document.createTextNode(` ${resumo.total} itens • ${resumo.fotos} fotos • ${isAssinado(v) ? 'assinado' : 'sem assinatura'}`));
  info.appendChild(linha2);
  card.appendChild(info);
  const acoes = el('div', null, 'acoes-linha');
  const abrir = el('a', 'Abrir laudo', 'btn btn-primario btn-pequeno');
  abrir.href = `#/laudo/${v.id}`;
  const editar = el('a', 'Editar', 'btn btn-fantasma btn-pequeno');
  editar.href = `#/editar/${v.id}`;
  acoes.append(abrir, editar);
  card.appendChild(acoes);
  return card;
}

// ---------- editor ----------
async function renderEditor(id) {
  if (id) {
    draft = await store.get(id);
    if (!draft) {
      app.appendChild(el('p', 'Vistoria não encontrada. Ela pode ter sido excluída neste aparelho.', 'erro'));
      return;
    }
    draftId = id;
  } else {
    draft = createInspection({});
    draftId = null;
  }

  const titulo = el('h1', draftId ? 'Editar vistoria' : 'Nova vistoria');
  app.appendChild(titulo);
  app.appendChild(el('p', 'Preencha os dados do imóvel e percorra os cômodos. Tudo é salvo neste aparelho — nada é enviado para lugar nenhum.'));

  const progresso = el('div');
  const barra = el('div', null, 'barra-progresso');
  const preenchimento = el('i');
  barra.appendChild(preenchimento);
  const textoProgresso = el('p');
  progresso.append(barra, textoProgresso);
  app.appendChild(progresso);

  const atualizarProgresso = () => {
    const pct = computeProgress(draft);
    preenchimento.style.width = `${pct}%`;
    textoProgresso.textContent = `${pct}% dos itens revisados — ${computeSummary(draft).fotos} fotos anexadas.`;
  };

  const form = el('section', null, 'painel');
  form.appendChild(el('h2', 'Dados do imóvel'));
  const grade = el('div', null, 'grade');
  const campos = [
    { chave: 'imovel', rotulo: 'Identificação do imóvel', tipo: 'text', placeholder: 'Ex.: Apartamento 301 — Bloco B', dica: 'Como você chama este imóvel.' },
    { chave: 'endereco', rotulo: 'Endereço', tipo: 'text', placeholder: 'Rua, número, bairro, cidade — UF', dica: '' },
    { chave: 'tipo', rotulo: 'Tipo de imóvel', tipo: 'select', dica: '' },
    { chave: 'data', rotulo: 'Data da vistoria', tipo: 'date', dica: '' },
    { chave: 'locador', rotulo: 'Locador(a)', tipo: 'text', placeholder: 'Nome completo', dica: '' },
    { chave: 'locatario', rotulo: 'Locatário(a)', tipo: 'text', placeholder: 'Nome completo', dica: '' },
  ];
  for (const campo of campos) {
    const wrap = el('div', null, 'campo');
    const label = el('label', campo.rotulo);
    label.htmlFor = `campo-${campo.chave}`;
    wrap.appendChild(label);
    if (campo.dica) wrap.appendChild(el('span', campo.dica, 'dica'));
    if (campo.tipo === 'select') {
      const select = document.createElement('select');
      select.id = `campo-${campo.chave}`;
      for (const tipo of TIPOS_IMOVEL) {
        const opt = document.createElement('option');
        opt.value = tipo;
        opt.textContent = tipo;
        if (tipo === draft.tipo) opt.selected = true;
        select.appendChild(opt);
      }
      select.addEventListener('change', () => { draft.tipo = select.value; saveDraft(); });
      wrap.appendChild(select);
    } else {
      const input = document.createElement('input');
      input.id = `campo-${campo.chave}`;
      input.type = campo.tipo;
      input.value = draft[campo.chave] ?? '';
      if (campo.placeholder) input.placeholder = campo.placeholder;
      input.maxLength = 200;
      input.addEventListener('input', () => {
        draft[campo.chave] = input.value;
        saveDraft();
      });
      wrap.appendChild(input);
    }
    grade.appendChild(wrap);
  }
  form.appendChild(grade);

  const campoFinalidade = el('div', null, 'campo');
  campoFinalidade.appendChild(el('label', 'Finalidade da vistoria'));
  const selectFinalidade = document.createElement('select');
  selectFinalidade.id = 'campo-finalidade';
  for (const f of FINALIDADES) {
    const opt = document.createElement('option');
    opt.value = f;
    opt.textContent = FINALIDADE_LABEL[f];
    if (f === draft.finalidade) opt.selected = true;
    selectFinalidade.appendChild(opt);
  }
  selectFinalidade.addEventListener('change', () => { draft.finalidade = selectFinalidade.value; saveDraft(); });
  campoFinalidade.appendChild(selectFinalidade);
  form.appendChild(campoFinalidade);

  const campoObs = el('div', null, 'campo');
  const labelObs = el('label', 'Observações gerais');
  labelObs.htmlFor = 'campo-obs';
  campoObs.appendChild(labelObs);
  campoObs.appendChild(el('span', `Máximo de ${MAX_OBS} caracteres.`, 'dica'));
  const inputObs = document.createElement('textarea');
  inputObs.id = 'campo-obs';
  inputObs.maxLength = MAX_OBS;
  inputObs.value = draft.observacoesGerais ?? '';
  inputObs.placeholder = 'Ex.: imóvel entregue com pintura nova na sala; mancha de umidade no teto do banheiro.';
  inputObs.addEventListener('input', () => { draft.observacoesGerais = inputObs.value; saveDraft(); });
  campoObs.appendChild(inputObs);
  form.appendChild(campoObs);
  app.appendChild(form);

  const secaoComodos = el('section', null, 'painel');
  secaoComodos.appendChild(el('h2', 'Checklist por cômodo'));
  secaoComodos.appendChild(el('p', 'Toque no cômodo para abrir. Marque o estado de cada item e fotografe o que precisa de prova.'));
  for (const comodo of draft.comodos) {
    secaoComodos.appendChild(renderComodo(comodo, atualizarProgresso));
  }
  app.appendChild(secaoComodos);

  const acoes = el('div', null, 'acoes-linha');
  const btnSalvar = el('button', 'Salvar vistoria', 'btn btn-primario');
  btnSalvar.type = 'button';
  btnSalvar.addEventListener('click', async () => {
    if (await saveDraft(false)) {
      window.location.hash = `#/laudo/${draft.id}`;
    }
  });
  const btnLaudo = el('button', 'Salvar e ver laudo', 'btn btn-secundario');
  btnLaudo.type = 'button';
  btnLaudo.addEventListener('click', async () => {
    if (await saveDraft(false)) window.location.hash = `#/laudo/${draft.id}`;
  });
  acoes.append(btnSalvar, btnLaudo);
  app.appendChild(acoes);
  atualizarProgresso();
}

function renderComodo(comodo, onChange) {
  const details = document.createElement('details');
  details.className = 'comodo';
  const summary = document.createElement('summary');
  const nome = el('span', comodo.nome);
  const progresso = el('span', '', 'progresso');
  const atualizarResumo = () => {
    const total = comodo.itens.length;
    const revisados = comodo.itens.filter((i) => i.status !== STATUS.BOM || (i.obs ?? '').trim() || (i.fotos ?? []).length > 0 || i.revisado).length;
    progresso.textContent = `${revisados}/${total} verificados`;
  };
  summary.append(nome, progresso);
  details.appendChild(summary);
  const corpo = el('div', null, 'corpo');
  details.appendChild(corpo);

  const renderItens = () => {
    corpo.innerHTML = '';
    for (const item of comodo.itens) {
      const box = el('div', null, 'item-vistoria');
      const linha = el('div', null, 'linha-item');
      linha.appendChild(el('span', item.nome, 'nome-item'));
      const select = document.createElement('select');
      select.className = 'status';
      select.setAttribute('aria-label', `Estado de ${item.nome}`);
      for (const [valor, rotulo] of Object.entries(STATUS_LABEL)) {
        const opt = document.createElement('option');
        opt.value = valor;
        opt.textContent = rotulo;
        if (valor === item.status) opt.selected = true;
        select.appendChild(opt);
      }
      select.addEventListener('change', () => {
        item.status = select.value;
        item.revisado = true;
        select.className = `status status-${item.status}`;
        atualizarResumo();
        onChange();
        saveDraft();
      });
      select.className = `status status-${item.status}`;
      linha.appendChild(select);
      box.appendChild(linha);

      const campoObs = document.createElement('input');
      campoObs.type = 'text';
      campoObs.placeholder = 'Observação (opcional)';
      campoObs.maxLength = MAX_OBS;
      campoObs.value = item.obs ?? '';
      campoObs.setAttribute('aria-label', `Observação de ${item.nome}`);
      campoObs.addEventListener('input', () => {
        item.obs = campoObs.value;
        if (campoObs.value.trim()) item.revisado = true;
        onChange();
        saveDraft();
      });
      box.appendChild(campoObs);

      const miniaturas = el('div', null, 'miniaturas');
      for (const foto of item.fotos ?? []) {
        const wrap = el('div', null, 'miniatura');
        const img = document.createElement('img');
        img.src = foto.dados;
        img.alt = `Foto de ${item.nome}`;
        wrap.appendChild(img);
        const remover = el('button', '×');
        remover.type = 'button';
        remover.setAttribute('aria-label', `Remover foto de ${item.nome}`);
        remover.addEventListener('click', () => {
          item.fotos = item.fotos.filter((f) => f.id !== foto.id);
          onChange();
          saveDraft();
          renderItens();
        });
        wrap.appendChild(remover);
        miniaturas.appendChild(wrap);
      }
      box.appendChild(miniaturas);

      const linhaFoto = el('div', null, 'acoes-linha');
      const labelFoto = el('label', `Fotografar / anexar (${(item.fotos ?? []).length}/${MAX_FOTOS_POR_ITEM})`, 'btn btn-fantasma btn-pequeno');
      const inputFoto = document.createElement('input');
      inputFoto.type = 'file';
      inputFoto.accept = 'image/jpeg,image/png,image/webp';
      inputFoto.setAttribute('capture', 'environment');
      inputFoto.hidden = true;
      inputFoto.addEventListener('change', async () => {
        const file = inputFoto.files?.[0];
        inputFoto.value = '';
        if (!file) return;
        if ((item.fotos ?? []).length >= MAX_FOTOS_POR_ITEM) {
          toast(`Limite de ${MAX_FOTOS_POR_ITEM} fotos por item.`);
          return;
        }
        try {
          const dados = await fileToJpegDataUrl(file);
          item.fotos = item.fotos ?? [];
          item.fotos.push({ id: `foto-${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffff).toString(16)}`, nome: sanitizeFileName(file.name), dados, criadoEm: new Date().toISOString() });
          item.revisado = true;
          await saveDraft();
          onChange();
          renderItens();
          toast('Foto anexada.');
        } catch (error) {
          toast(error instanceof Error ? error.message : 'Não foi possível anexar a foto.');
        }
      });
      labelFoto.appendChild(inputFoto);
      linhaFoto.appendChild(labelFoto);
      box.appendChild(linhaFoto);
      corpo.appendChild(box);
    }

    const linhaNovo = el('div', null, 'acoes-linha');
    const inputNovo = document.createElement('input');
    inputNovo.type = 'text';
    inputNovo.placeholder = 'Acrescentar item ao cômodo';
    inputNovo.maxLength = 120;
    inputNovo.setAttribute('aria-label', `Novo item em ${comodo.nome}`);
    const btnNovo = el('button', 'Acrescentar item', 'btn btn-fantasma btn-pequeno');
    btnNovo.type = 'button';
    btnNovo.addEventListener('click', () => {
      const nome = inputNovo.value.trim();
      if (!nome) { toast('Digite o nome do item.'); return; }
      comodo.itens.push(createItem(nome));
      inputNovo.value = '';
      saveDraft();
      onChange();
      renderItens();
    });
    linhaNovo.append(inputNovo, btnNovo);
    corpo.appendChild(linhaNovo);
  };
  renderItens();
  atualizarResumo();
  return details;
}

// ---------- laudo ----------
async function renderLaudo(id) {
  const vistoria = await store.get(id);
  if (!vistoria) {
    app.appendChild(el('p', 'Vistoria não encontrada. Ela pode ter sido excluída neste aparelho.', 'erro'));
    return;
  }
  const resumo = computeSummary(vistoria);
  app.appendChild(el('h1', 'Laudo de vistoria'));
  const sub = el('p');
  sub.textContent = `${vistoria.imovel} — ${vistoria.endereco} • ${formatDataBR(vistoria.data)} • ${FINALIDADE_LABEL[vistoria.finalidade] ?? vistoria.finalidade}`;
  app.appendChild(sub);

  const painelResumo = el('section', null, 'painel');
  painelResumo.appendChild(el('h2', 'Resumo'));
  const tabela = document.createElement('table');
  tabela.className = 'tabela';
  const thead = document.createElement('thead');
  const trH = document.createElement('tr');
  for (const titulo of ['Cômodo', 'Itens', 'Bom', 'Regular', 'Ruim', 'Fotos']) {
    trH.appendChild(el('th', titulo));
  }
  thead.appendChild(trH);
  tabela.appendChild(thead);
  const tbody = document.createElement('tbody');
  for (const comodo of vistoria.comodos) {
    const s = computeSummary({ comodos: [comodo] });
    const tr = document.createElement('tr');
    for (const valor of [comodo.nome, String(s.total), String(s.bom), String(s.regular), String(s.ruim), String(s.fotos)]) {
      tr.appendChild(el('td', valor));
    }
    tbody.appendChild(tr);
  }
  tabela.appendChild(tbody);
  painelResumo.appendChild(tabela);
  const linhaResumo = el('p');
  linhaResumo.textContent = `${resumo.total} itens verificados — ${resumo.bom} em bom estado, ${resumo.regular} regulares, ${resumo.ruim} em mau estado, ${resumo.na} não se aplicam. ${resumo.fotos} fotos arquivadas. ${isAssinado(vistoria) ? 'Laudo assinado pelas duas partes.' : 'Laudo ainda sem as duas assinaturas.'}`;
  painelResumo.appendChild(linhaResumo);
  if (vistoria.observacoesGerais) {
    const obs = el('p');
    obs.textContent = `Observações gerais: ${vistoria.observacoesGerais}`;
    painelResumo.appendChild(obs);
  }
  app.appendChild(painelResumo);

  const painelAssinaturas = el('section', null, 'painel');
  painelAssinaturas.appendChild(el('h2', 'Assinaturas'));
  painelAssinaturas.appendChild(el('p', 'Locador e locatário assinam na tela. A assinatura é guardada como traço vetorial e impressa no PDF — sem foto da assinatura, sem envio para lugar nenhum.'));
  // Anexar ao DOM ANTES de criar os pads: o canvas precisa de medidas
  // reais (getBoundingClientRect) para dimensionar o bitmap.
  app.appendChild(painelAssinaturas);
  const pads = {};
  for (const parte of ['locador', 'locatario']) {
    const box = el('div', null, 'assinatura-caixa');
    const linha = el('div', null, 'linha-assinatura');
    linha.appendChild(el('b', parte === 'locador' ? `Locador(a) — ${vistoria.locador}` : `Locatário(a) — ${vistoria.locatario}`));
    const limpar = el('button', 'Limpar assinatura', 'btn btn-fantasma btn-pequeno');
    limpar.type = 'button';
    linha.appendChild(limpar);
    box.appendChild(linha);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', `Assinatura de ${parte === 'locador' ? 'locador(a)' : 'locatário(a)'}`);
    box.appendChild(canvas);
    painelAssinaturas.appendChild(box);
    const pad = new SignaturePad(canvas);
    pad.setStrokes(vistoria.assinaturas?.[parte] ?? []);
    pad.onChange = (strokes) => {
      vistoria.assinaturas[parte] = strokes;
      saveDraft();
    };
    limpar.addEventListener('click', () => { pad.clear(); });
    pads[parte] = pad;
  }

  const acoes = el('div', null, 'acoes-linha');
  const btnPdf = el('button', 'Gerar PDF do laudo', 'btn btn-primario');
  btnPdf.type = 'button';
  btnPdf.addEventListener('click', () => {
    try {
      const bytes = buildLaudoPdf(vistoria, resumo);
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), fileNameLaudo(vistoria));
      toast('PDF do laudo gerado.');
    } catch {
      toast('Não foi possível gerar o PDF.');
    }
  });
  const btnEditar = el('a', 'Editar vistoria', 'btn btn-secundario');
  btnEditar.href = `#/editar/${vistoria.id}`;
  const btnExportar = el('button', 'Exportar JSON', 'btn btn-fantasma');
  btnExportar.type = 'button';
  btnExportar.addEventListener('click', () => {
    downloadBlob(new Blob([JSON.stringify(vistoria, null, 2)], { type: 'application/json' }), `vistoria-${vistoria.id.slice(0, 8)}.json`);
    toast('JSON exportado.');
  });
  const btnDuplicar = el('button', 'Duplicar', 'btn btn-fantasma');
  btnDuplicar.type = 'button';
  btnDuplicar.addEventListener('click', async () => {
    const copia = structuredClone(vistoria);
    copia.id = `id-${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffff).toString(16)}`;
    copia.criadoEm = new Date().toISOString();
    copia.atualizadoEm = copia.criadoEm;
    copia.assinaturas = { locador: [], locatario: [] };
    const salva = await store.save(copia);
    if (salva && salva._somenteMemoria) {
      toast('Cópia criada só na memória desta aba: o armazenamento do aparelho falhou e ela some ao recarregar.');
    } else {
      toast('Vistoria duplicada (sem assinaturas).');
    }
    window.location.hash = `#/editar/${copia.id}`;
  });
  const btnExcluir = el('button', 'Excluir vistoria', 'btn btn-perigo');
  btnExcluir.type = 'button';
  btnExcluir.addEventListener('click', async () => {
    if (!window.confirm(`Excluir a vistoria "${vistoria.imovel}"? As fotos e as assinaturas também serão apagadas deste aparelho.`)) return;
    const apagou = await store.remove(vistoria.id);
    if (!apagou) {
      toast('Não foi possível excluir: o armazenamento deste aparelho não confirmou a exclusão. A vistoria continua guardada — tente de novo.');
      return;
    }
    toast('Vistoria excluída.');
    window.location.hash = '#/historico';
  });
  acoes.append(btnPdf, btnEditar, btnExportar, btnDuplicar, btnExcluir);
  app.appendChild(acoes);
}

// ---------- histórico ----------
async function renderHistorico() {
  app.appendChild(el('h1', 'Histórico de vistorias'));
  app.appendChild(el('p', 'Todas as vistorias guardadas neste aparelho. Use a busca para encontrar por imóvel, endereço ou pessoa.'));
  const busca = document.createElement('input');
  busca.type = 'text';
  busca.placeholder = 'Buscar por imóvel, endereço, locador ou locatário…';
  busca.setAttribute('aria-label', 'Buscar vistoria');
  busca.maxLength = 200;
  app.appendChild(busca);

  const listaEl = el('section', null, 'painel');
  app.appendChild(listaEl);

  let lista = [];
  try {
    lista = await store.list();
  } catch {
    lista = [];
  }
  const render = () => {
    listaEl.innerHTML = '';
    const termo = busca.value.trim().toLowerCase();
    const filtrada = termo
      ? lista.filter((v) => [v.imovel, v.endereco, v.locador, v.locatario].some((campo) => String(campo ?? '').toLowerCase().includes(termo)))
      : lista;
    if (filtrada.length === 0) {
      listaEl.appendChild(el('p', lista.length === 0 ? 'Nenhuma vistoria guardada ainda.' : 'Nada encontrado para esta busca.', 'vazio'));
      return;
    }
    for (const v of filtrada) listaEl.appendChild(cartaoVistoria(v));
  };
  busca.addEventListener('input', render);
  render();

  const painelImportar = el('section', null, 'painel');
  painelImportar.appendChild(el('h2', 'Importar backup (JSON)'));
  painelImportar.appendChild(el('p', 'Restaura uma vistoria exportada em JSON (deste ou de outro aparelho). Arquivo inválido é recusado inteiro; se a vistoria já existir aqui, você confirma antes de substituir.'));
  const arquivo = document.createElement('input');
  arquivo.type = 'file';
  arquivo.accept = 'application/json,.json';
  arquivo.setAttribute('aria-label', 'Importar backup de vistoria em JSON');
  arquivo.addEventListener('change', async () => {
    const file = arquivo.files?.[0];
    if (!file) return;
    // Teto ANTES de ler: arquivo gigante nunca entra na memória da aba.
    if (file.size > MAX_IMPORTACAO_BYTES) {
      toast('Arquivo grande demais para importar.');
      return;
    }
    const resultado = parseImportacao(await file.text());
    if (!resultado.ok) {
      toast(resultado.motivo);
      return;
    }
    const existentes = new Set(lista.map((v) => v.id));
    const colisoes = resultado.vistorias.filter((v) => existentes.has(v.id));
    let substituir = false;
    if (colisoes.length > 0) {
      substituir = window.confirm(
        `${colisoes.length} vistoria(s) do arquivo já existe(m) neste aparelho. Substituir pela versão do backup?`,
      );
    }
    let importadas = 0;
    let puladas = 0;
    let soMemoria = 0;
    for (const vistoria of resultado.vistorias) {
      if (existentes.has(vistoria.id) && !substituir) {
        puladas += 1;
        continue;
      }
      const salva = await store.save(vistoria);
      if (salva && salva._somenteMemoria) soMemoria += 1;
      else importadas += 1;
    }
    if (soMemoria > 0) {
      toast(`${soMemoria} vistoria(s) ficou(aram) só na memória desta aba (armazenamento do aparelho falhou) e some(m) ao recarregar; ${importadas} restaurada(s) de fato.`);
    } else {
      toast(
        puladas > 0
          ? `${importadas} vistoria(s) importada(s); ${puladas} já existente(s) mantida(s).`
          : `${importadas} vistoria(s) importada(s) e restaurada(s) neste aparelho.`,
      );
    }
    route();
  });
  painelImportar.appendChild(arquivo);
  app.appendChild(painelImportar);

  const zonaPerigo = el('section', null, 'painel');
  zonaPerigo.appendChild(el('h2', 'Apagar tudo'));
  zonaPerigo.appendChild(el('p', 'Apaga todas as vistorias, fotos e assinaturas guardadas neste aparelho. Não há como desfazer.'));
  const btnApagar = el('button', 'Apagar todas as vistorias', 'btn btn-perigo');
  btnApagar.type = 'button';
  btnApagar.addEventListener('click', async () => {
    if (!window.confirm('Apagar TODAS as vistorias deste aparelho?')) return;
    const apagou = await store.clearAll();
    if (!apagou) {
      toast('Não foi possível apagar: o armazenamento deste aparelho não confirmou a exclusão. As vistorias continuam guardadas — tente de novo.');
      return;
    }
    toast('Todas as vistorias foram apagadas.');
    window.location.hash = '#/';
  });
  zonaPerigo.appendChild(btnApagar);
  app.appendChild(zonaPerigo);
}

// ---------- sobre ----------
function renderSobre() {
  app.appendChild(el('h1', 'Sobre o Vistoria Fácil'));
  const painel = el('section', null, 'painel');
  painel.appendChild(el('h2', 'O problema'));
  painel.appendChild(el('p', 'A vistoria de imóvel ainda é feita no papel ou em fotos soltas no WhatsApp: sem padrão, sem prova e sem assinatura que valha. Na saída do inquilino, a discussão sobre o que já estava danificado vira palavra contra palavra — e quem paga é quem não tem o registro.'));
  painel.appendChild(el('h2', 'O que este app faz'));
  const lista = el('ul');
  for (const item of [
    'Checklist padronizado por cômodo, com estado de cada item (Bom, Regular, Ruim, Não se aplica) e observação.',
    'Foto de cada detalhe, tirada na hora pela câmera ou anexada do aparelho, guardada junto ao item.',
    'Assinatura do locador e do locatário na tela, impressa no laudo.',
    'Laudo em PDF com resumo, itens, observações, fotos e assinaturas.',
    'Histórico de vistorias, exportação em JSON e duplicação para a próxima vistoria do mesmo imóvel.',
    'Tudo offline: funciona sem internet e instala como app (PWA).',
  ]) {
    lista.appendChild(el('li', item));
  }
  painel.appendChild(lista);
  painel.appendChild(el('h2', 'Privacidade'));
  painel.appendChild(el('p', 'Não há conta, não há servidor e não há envio de dados: vistorias, fotos e assinaturas ficam só no IndexedDB deste aparelho. Exportar e apagar são ações explícitas suas — inclusive apagar tudo de uma vez, no Histórico.'));
  painel.appendChild(el('h2', 'Aviso'));
  painel.appendChild(el('p', 'O laudo gerado aqui é um registro particular entre as partes. Para valor jurídico pleno, siga a orientação do seu advogado ou da imobiliária.'));
  app.appendChild(painel);
}

// ---------- rede + service worker ----------
const seloRede = document.getElementById('selo-rede');
function atualizarSeloRede() {
  if (!seloRede) return;
  const online = navigator.onLine;
  seloRede.textContent = online ? 'Online' : 'Offline — app local';
  seloRede.classList.toggle('off', !online);
}
window.addEventListener('online', atualizarSeloRede);
window.addEventListener('offline', atualizarSeloRede);
atualizarSeloRede();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {
      // Sem service worker o app continua funcionando online; offline
      // parcial. Nunca deixar a falha virar mensagem no console (A39).
    });
  });
}

route();

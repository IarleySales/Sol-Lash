'use strict';

/* ==========================================================================
   SOL LASH — Interface & Aplicação SPA
   ========================================================================== */

/* --------------------------------------------------------------------------
   1. Auxiliares & Helpers de DOM / Formatação
   -------------------------------------------------------------------------- */
const $ = (seletor, contexto = document) => contexto.querySelector(seletor);
const $$ = (seletor, contexto = document) => Array.from(contexto.querySelectorAll(seletor));

const escaparHtml = (texto) => 
  String(texto ?? '').replace(/[&<>"']/g, (caractere) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[caractere]));

const formatarMoeda = (valor) => 
  Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const extrairDataIso = (dataHora) => String(dataHora || '').slice(0, 10);
const extrairHoraIso = (dataHora) => String(dataHora || '').slice(0, 5);
const formatarDataBR = (dataIso) => extrairDataIso(dataIso).split('-').reverse().join('/');
const obterDataHoje = () => new Date().toLocaleDateString('sv-SE');

const formatarDataLonga = (dataIso) => 
  new Date(extrairDataIso(dataIso) + 'T12:00').toLocaleDateString('pt-BR', { 
    weekday: 'long', 
    day: 'numeric', 
    month: 'long' 
  });

/* --------------------------------------------------------------------------
   2. Ícones e Configuração de Navegação
   -------------------------------------------------------------------------- */
const ICONES_SVG = {
  inicio: 'M3 11l9-8 9 8v10H3z',
  agenda: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  clientes: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  servicos: 'M4 20L20 4M14 4h6v6M4 4l7 7',
  financeiro: 'M12 3v18M16 7h-6a3 3 0 000 6h4a3 3 0 010 6H8',
  sair: 'M10 4H4v16h6M16 8l4 4-4 4M20 12H9'
};

const criarIconeSvg = (nome) => 
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONES_SVG[nome]}"/></svg>`;

const TELAS_SISTEMA = [
  ['inicio', 'Início'],
  ['agenda', 'Agenda'],
  ['clientes', 'Clientes'],
  ['servicos', 'Serviços'],
  ['financeiro', 'Financeiro']
];

/* --------------------------------------------------------------------------
   3. Estado Global da Aplicação
   -------------------------------------------------------------------------- */
const estadoApp = {
  agenda: [],
  clientes: [],
  servicos: [],
  financeiro: []
};

let usuarioLogado = '';
let telaAtual = 'inicio';
let itemEmEdicao = null;
let exibirAtendimentosPassados = false;
let timerAviso = null;

/* --------------------------------------------------------------------------
   4. Comunicação com a API (Fetch Wrapper)
   -------------------------------------------------------------------------- */
async function requisicaoApi(caminho, { metodo = 'GET', corpo } = {}) {
  const resposta = await fetch('/api' + caminho, {
    method: metodo,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined
  });

  if (!resposta.ok) {
    const dadosErro = await resposta.json().catch(() => ({}));
    throw new Error(dadosErro.erro || dadosErro.mensagem || 'Não foi possível concluir a ação.');
  }

  return resposta.status === 204 ? null : resposta.json();
}

function exibirAviso(mensagem, ehErro = false) {
  const elementoAviso = $('#aviso');
  elementoAviso.textContent = mensagem;
  elementoAviso.className = 'aviso on' + (ehErro ? ' falha' : '');
  
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => elementoAviso.classList.remove('on'), 3200);
}

/* --------------------------------------------------------------------------
   5. Esquema das Entidades (Formulários & Roteamento)
   -------------------------------------------------------------------------- */
const ENTIDADES = {
  agenda: {
    rota: '/agendamentos',
    titulo: ['Agendar atendimento', 'Editar atendimento'],
    campos: () => [
      { n: 'cliente_nome', l: 'Cliente', obrig: true, lista: 'lista-clientes' },
      { n: 'telefone', l: 'Telefone', t: 'tel', obrig: true },
      { n: 'servico', l: 'Serviço', sel: estadoApp.servicos.map(s => s.nome), obrig: true },
      [
        { n: 'data', l: 'Data', t: 'date', obrig: true }, 
        { n: 'horario', l: 'Horário', t: 'time', obrig: true }
      ],
      { n: 'valor', l: 'Valor (R$)', t: 'number', obrig: true },
      { n: 'observacoes', l: 'Observações', area: true }
    ]
  },
  clientes: {
    rota: '/clientes',
    titulo: ['Cadastrar cliente', 'Editar cliente'],
    campos: () => [
      { n: 'nome', l: 'Nome', obrig: true },
      { n: 'telefone', l: 'Telefone', t: 'tel', obrig: true },
      { n: 'observacoes', l: 'Observações', area: true }
    ]
  },
  servicos: {
    rota: '/servicos',
    titulo: ['Novo serviço', 'Editar serviço'],
    campos: () => [
      { n: 'nome', l: 'Nome', obrig: true },
      { n: 'descricao', l: 'Descrição', area: true },
      [
        { n: 'preco', l: 'Preço (R$)', t: 'number', obrig: true }, 
        { n: 'duracao_min', l: 'Duração (min)', t: 'number', obrig: true }
      ]
    ]
  },
  financeiro: {
    rota: '/financeiro',
    titulo: ['Registrar movimentação', 'Editar movimentação'],
    campos: () => [
      { n: 'descricao', l: 'Descrição', obrig: true },
      [
        { n: 'tipo', l: 'Tipo', sel: ['receita', 'despesa'], obrig: true }, 
        { n: 'valor', l: 'Valor (R$)', t: 'number', obrig: true }
      ],
      [
        { n: 'data', l: 'Data', t: 'date', obrig: true }, 
        { n: 'forma_pagamento', l: 'Forma de pagamento', sel: ['', 'Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito'] }
      ]
    ]
  }
};

/* --------------------------------------------------------------------------
   6. Gerenciamento de Formulários e Modais
   -------------------------------------------------------------------------- */
function gerarHtmlCampo(configCampo, valores) {
  if (Array.isArray(configCampo)) {
    return `<div class="dupla">${configCampo.map(c => gerarHtmlCampo(c, valores)).join('')}</div>`;
  }

  const valorCampo = escaparHtml(valores?.[configCampo.n] ?? '');
  let controleHtml;

  if (configCampo.sel) {
    const opcoes = configCampo.sel.map(opcao => {
      const selecionado = opcao === (valores?.[configCampo.n] ?? '') ? 'selected' : '';
      return `<option ${selecionado}>${escaparHtml(opcao)}</option>`;
    }).join('');
    controleHtml = `<select name="${configCampo.n}">${opcoes}</select>`;
  } else if (configCampo.area) {
    controleHtml = `<textarea name="${configCampo.n}">${valorCampo}</textarea>`;
  } else {
    const tipoInput = configCampo.t || 'text';
    const valorTratado = tipoInput === 'date' ? extrairDataIso(valorCampo) 
                       : tipoInput === 'time' ? extrairHoraIso(valorCampo) 
                       : valorCampo;
    const atributoStep = tipoInput === 'number' ? 'step="0.01" min="0"' : '';
    const atributoLista = configCampo.lista ? `list="${configCampo.lista}"` : '';

    controleHtml = `<input name="${configCampo.n}" type="${tipoInput}" value="${valorTratado}" ${atributoStep} ${atributoLista}>`;
  }

  return `<label>${configCampo.l}${configCampo.obrig ? ' *' : ''}${controleHtml}</label>`;
}

function abrirFormularioModal(chaveEntidade, item = null, valoresPadrao = null) {
  const entidade = ENTIDADES[chaveEntidade];
  itemEmEdicao = { chave: chaveEntidade, id: item?.id };

  const modalTitulo = $('#modal-titulo');
  if (chaveEntidade === 'financeiro' && !item) {
    modalTitulo.textContent = 'Registrar ' + valoresPadrao.tipo;
  } else {
    modalTitulo.textContent = entidade.titulo[item ? 1 : 0];
  }

  const opcoesClientes = estadoApp.clientes
    .map(c => `<option value="${escaparHtml(c.nome)}">`)
    .join('');

  $('#modal-campos').innerHTML = entidade.campos()
    .map(c => gerarHtmlCampo(c, item || valoresPadrao))
    .join('') + `<datalist id="lista-clientes">${opcoesClientes}</datalist>`;

  $('#modal-erro').hidden = true;
  $('#modal').showModal();

  // Vínculos dinâmicos para a agenda
  if (chaveEntidade === 'agenda') {
    const inputCliente = $('[name=cliente_nome]', $('#modal'));
    const inputTelefone = $('[name=telefone]', $('#modal'));
    const inputServico = $('[name=servico]', $('#modal'));
    const inputValor = $('[name=valor]', $('#modal'));

    inputCliente?.addEventListener('change', (e) => {
      const clienteEncontrado = estadoApp.clientes.find(x => x.nome === e.target.value);
      if (clienteEncontrado) inputTelefone.value = clienteEncontrado.telefone;
    });

    inputServico?.addEventListener('change', (e) => {
      const servicoEncontrado = estadoApp.servicos.find(x => x.nome === e.target.value);
      if (servicoEncontrado) inputValor.value = servicoEncontrado.preco;
    });

    if (!item) inputServico?.dispatchEvent(new Event('change'));
  }
}

$('#modal-cancelar').onclick = () => $('#modal').close();

$('#form-modal').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { chave, id } = itemEmEdicao;
  const entidade = ENTIDADES[chave];
  const dadosFormulario = Object.fromEntries(new FormData(e.target));
  const elementoErroModal = $('#modal-erro');

  const exibirErroModal = (mensagem) => {
    elementoErroModal.textContent = mensagem;
    elementoErroModal.hidden = false;
  };

  // Validações básicas
  const campoObrigatorioFaltante = entidade.campos().flat().find(c => c.obrig && !String(dadosFormulario[c.n] ?? '').trim());
  if (campoObrigatorioFaltante) {
    return exibirErroModal(`Preencha o campo "${campoObrigatorioFaltante.l}".`);
  }

  if ('telefone' in dadosFormulario && dadosFormulario.telefone.replace(/\D/g, '').length < 10) {
    return exibirErroModal('Informe o telefone com DDD.');
  }

  for (const chaveValor of ['valor', 'preco', 'duracao_min']) {
    if (chaveValor in dadosFormulario && !(Number(dadosFormulario[chaveValor]) > 0)) {
      return exibirErroModal('Informe um valor maior que zero.');
    }
  }

  if (chave === 'agenda' && !id) {
    dadosFormulario.status = 'agendado';
  }

  try {
    const rotaTarget = entidade.rota + (id ? '/' + id : '');
    const metodoHttp = id ? 'PUT' : 'POST';
    const corpoRequisicao = id ? { ...estadoApp[chave].find(x => x.id === id), ...dadosFormulario } : dadosFormulario;

    await requisicaoApi(rotaTarget, { metodo: metodoHttp, corpo: corpoRequisicao });
    $('#modal').close();
    await carregarDadosEntidade(chave);
    exibirAviso('Salvo com sucesso.');
    renderizarTelaAtual();
  } catch (erro) {
    exibirErroModal(erro.message);
  }
});

/* --------------------------------------------------------------------------
   7. Carregamento de Dados da API
   -------------------------------------------------------------------------- */
async function carregarDadosEntidade(chaveEntidade) {
  estadoApp[chaveEntidade] = await requisicaoApi(ENTIDADES[chaveEntidade].rota);
}

async function carregarTodosOsDados() {
  const chavesEntidades = Object.keys(ENTIDADES);
  const resultados = await Promise.allSettled(chavesEntidades.map(carregarDadosEntidade));
  
  if (resultados.some(r => r.status === 'rejected')) {
    exibirAviso('Alguns dados não carregaram. Verifique a conexão com o servidor.', true);
  }
}

/* --------------------------------------------------------------------------
   8. Componentes Visuais Reutilizáveis
   -------------------------------------------------------------------------- */
const criarBotaoHtml = (acao, texto, classeExtra = '', idItem = '') => 
  `<button class="btn ${classeExtra}" data-acao="${acao}" ${idItem ? `data-id="${idItem}"` : ''}>${texto}</button>`;

const criarEstadoVazioHtml = (mensagem) => `<p class="vazio">${mensagem}</p>`;

const criarCabecalhoTituloHtml = (titulo, subtitulo = '') => 
  `<header class="titulo"><h1>${titulo}</h1>${subtitulo ? `<p class="sub">${subtitulo}</p>` : ''}</header>`;

const compararHorariosAgendamento = (a, b) => 
  (extrairDataIso(a.data) + extrairHoraIso(a.horario)).localeCompare(extrairDataIso(b.data) + extrairHoraIso(b.horario));

function calcularTotaisFinanceiros() {
  const mesAtual = obterDataHoje().slice(0, 7);
  
  const somarPorTipo = (tipo) => estadoApp.financeiro
    .filter(movimentacao => movimentacao.tipo === tipo && extrairDataIso(movimentacao.data).startsWith(mesAtual))
    .reduce((acumulado, movimentacao) => acumulado + Number(movimentacao.valor), 0);

  const entrou = somarPorTipo('receita');
  const saiu = somarPorTipo('despesa');
  const saldo = entrou - saiu;

  return { entrou, saiu, saldo };
}

function renderizarCartaoAtendimento(atendimento) {
  const status = atendimento.status || 'agendado';
  const notaStatus = status === 'concluido' ? ' · Concluído' : status === 'cancelado' ? ' · Cancelado' : '';

  const acoesHtml = `
    <div class="acoes">
        ${status === 'agendado' ? `
            ${criarBotaoHtml('concluir', 'Concluir', 'btn-ok', atendimento.id)}
            ${criarBotaoHtml('editar-agenda', 'Editar', 'btn-claro', atendimento.id)}
            ${criarBotaoHtml('cancelar', 'Cancelar', 'btn-claro', atendimento.id)}
        ` : ''}
        ${criarBotaoHtml('excluir-agenda', 'Excluir', 'btn-claro', atendimento.id)}
    </div>
`;

  return `
    <article class="item atend ${status}">
      <div class="hora">${extrairHoraIso(atendimento.horario)}</div>
      <div class="info">
        <b>${escaparHtml(atendimento.cliente_nome)}</b>
        <small>${escaparHtml(atendimento.servico)} · ${formatarMoeda(atendimento.valor)}${notaStatus}</small>
      </div>
      ${acoesHtml}
    </article>
  `;
}

function renderizarListaClientes(termoBusca = '') {
  const filtro = termoBusca.trim().toLowerCase();
  const clientesFiltrados = estadoApp.clientes.filter(cliente => 
    cliente.nome.toLowerCase().includes(filtro) || String(cliente.telefone).includes(filtro)
  );

  if (!clientesFiltrados.length) {
    return criarEstadoVazioHtml(estadoApp.clientes.length ? 'Nenhuma cliente encontrada.' : 'Nenhuma cliente cadastrada ainda.');
  }

  return clientesFiltrados.map(cliente => `
    <article class="item">
      <div class="info">
        <b>${escaparHtml(cliente.nome)}</b>
        <small>${escaparHtml(cliente.telefone)}${cliente.observacoes ? ' · ' + escaparHtml(cliente.observacoes) : ''}</small>
      </div>
      <div class="acoes">
        ${criarBotaoHtml('agendar-clientes', 'Agendar', 'btn-ok', cliente.id)}
        ${criarBotaoHtml('editar-clientes', 'Editar', 'btn-claro', cliente.id)}
        ${criarBotaoHtml('excluir-clientes', 'Excluir', 'btn-claro', cliente.id)}
      </div>
    </article>
  `).join('');
}

/* --------------------------------------------------------------------------
   9. Vistas / Renderizadores de Cada Tela
   -------------------------------------------------------------------------- */
const TELAS_RENDERIZADORES = {
  inicio() {
    const totais = calcularTotaisFinanceiros();
    const dataHoje = obterDataHoje();
    const horaAtual = new Date().getHours();
    
    const saudacao = horaAtual < 12 ? 'Bom dia' : horaAtual < 18 ? 'Boa tarde' : 'Boa noite';
    const atendimentosHoje = estadoApp.agenda
      .filter(a => extrairDataIso(a.data) === dataHoje && a.status !== 'cancelado')
      .sort(compararHorariosAgendamento);

    const listaHtml = atendimentosHoje.map(renderizarCartaoAtendimento).join('') || criarEstadoVazioHtml('Nenhum atendimento hoje.');
    const classeSaldo = totais.saldo < 0 ? 'negativo' : 'positivo';

    return `
      ${criarCabecalhoTituloHtml(`${saudacao}, ${escaparHtml(usuarioLogado)}`, formatarDataLonga(dataHoje))}
      ${criarBotaoHtml('novo-agenda', 'Agendar atendimento', 'btn-grande')}
      <h2>Agenda de hoje</h2>
      <div class="lista">${listaHtml}</div>
      <div class="atalhos">
        <button class="atalho" data-ir="clientes">
          <b>Clientes</b><small>Consultar e cadastrar</small>
        </button>
        <button class="atalho" data-ir="financeiro">
          <b>Financeiro</b>
          <small>Saldo do mês: <span class="${classeSaldo}">${formatarMoeda(totais.saldo)}</span></small>
        </button>
      </div>
    `;
  },

  agenda() {
    const dataHoje = obterDataHoje();
    const dataAmanha = new Date(Date.now() + 864e5).toLocaleDateString('sv-SE');
    
    const agendamentosFiltrados = estadoApp.agenda.filter(a => 
      exibirAtendimentosPassados ? extrairDataIso(a.data) < dataHoje : extrairDataIso(a.data) >= dataHoje
    ).sort(exibirAtendimentosPassados ? (a, b) => compararHorariosAgendamento(b, a) : compararHorariosAgendamento);

    let ultimaDataRend = '';
    let conteudoListaHtml = '';

    agendamentosFiltrados.forEach(atendimento => {
      const dataItem = extrairDataIso(atendimento.data);
      if (dataItem !== ultimaDataRend) {
        ultimaDataRend = dataItem;
        const rotuloDia = dataItem === dataHoje ? 'Hoje' : dataItem === dataAmanha ? 'Amanhã' : formatarDataLonga(dataItem);
        conteudoListaHtml += `<h2 class="dia">${rotuloDia}</h2>`;
      }
      conteudoListaHtml += renderizarCartaoAtendimento(atendimento);
    });

    const mensagemVazia = exibirAtendimentosPassados ? 'Nenhum atendimento anterior.' : 'Nenhum atendimento marcado.';

    return `
      ${criarCabecalhoTituloHtml('Agenda')}
      ${criarBotaoHtml('novo-agenda', 'Agendar atendimento', 'btn-grande')}
      <div class="lista">${conteudoListaHtml || criarEstadoVazioHtml(mensagemVazia)}</div>
      ${criarBotaoHtml('alternar-passados', exibirAtendimentosPassados ? 'Voltar aos próximos' : 'Ver atendimentos passados', 'btn-claro')}
    `;
  },

  clientes() {
    return `
      ${criarCabecalhoTituloHtml('Clientes')}
      ${criarBotaoHtml('novo-clientes', 'Cadastrar cliente', 'btn-grande')}
      <input id="busca" type="search" placeholder="Buscar por nome ou telefone" aria-label="Buscar cliente">
      <div class="lista" id="clientes-lista">${renderizarListaClientes()}</div>
    `;
  },

  servicos() {
    const listaServicosHtml = estadoApp.servicos.map(servico => `
      <article class="item">
        <div class="info">
          <b>${escaparHtml(servico.nome)}</b>
          <small>${escaparHtml(servico.descricao)}${servico.descricao ? ' · ' : ''}${escaparHtml(servico.duracao_min)} min</small>
        </div>
        <span class="valor">${formatarMoeda(servico.preco)}</span>
        <div class="acoes">
          ${criarBotaoHtml('editar-servicos', 'Editar', 'btn-claro', servico.id)}
          ${criarBotaoHtml('excluir-servicos', 'Excluir', 'btn-claro', servico.id)}
        </div>
      </article>
    `).join('') || criarEstadoVazioHtml('Nenhum serviço cadastrado.');

    return `
      ${criarCabecalhoTituloHtml('Serviços e preços')}
      ${criarBotaoHtml('novo-servicos', 'Novo serviço', 'btn-grande')}
      <div class="lista">${listaServicosHtml}</div>
    `;
  },

  financeiro() {
    const totais = calcularTotaisFinanceiros();
    const movimentacoesOrdenadas = [...estadoApp.financeiro]
      .sort((a, b) => extrairDataIso(b.data).localeCompare(extrairDataIso(a.data)));

    const listaMovimentacoesHtml = movimentacoesOrdenadas.map(mov => `
      <article class="item">
        <div class="hora">${formatarDataBR(mov.data).slice(0, 5)}</div>
        <div class="info">
          <b>${escaparHtml(mov.descricao)}</b>
          <small>${mov.tipo === 'receita' ? 'Receita' : 'Despesa'}${mov.forma_pagamento ? ' · ' + escaparHtml(mov.forma_pagamento) : ''}</small>
        </div>
        <span class="valor ${mov.tipo === 'receita' ? 'positivo' : 'negativo'}">
          ${mov.tipo === 'despesa' ? '−' : '+'}${formatarMoeda(mov.valor)}
        </span>
        <div class="acoes">
          ${criarBotaoHtml('editar-financeiro', 'Editar', 'btn-claro', mov.id)}
          ${criarBotaoHtml('excluir-financeiro', 'Excluir', 'btn-claro', mov.id)}
        </div>
      </article>
    `).join('') || criarEstadoVazioHtml('Nenhuma movimentação registrada.');

    return `
      ${criarCabecalhoTituloHtml('Financeiro')}
      <div class="saldo">
        <small>Saldo do mês</small>
        <b class="${totais.saldo < 0 ? 'negativo' : ''}">${formatarMoeda(totais.saldo)}</b>
        <div class="entrou-saiu">
          <span>Entrou <b class="positivo">${formatarMoeda(totais.entrou)}</b></span>
          <span>Saiu <b class="negativo">${formatarMoeda(totais.saiu)}</b></span>
        </div>
      </div>
      <div class="duplo">
        ${criarBotaoHtml('receita', 'Registrar receita', 'btn-ok')}
        ${criarBotaoHtml('despesa', 'Registrar despesa')}
      </div>
      <h2>Movimentações</h2>
      <div class="lista">${listaMovimentacoesHtml}</div>
    `;
  }
};

/* --------------------------------------------------------------------------
   10. Controlador de Renderização e Navegação
   -------------------------------------------------------------------------- */
function renderizarTelaAtual() {
  $('#conteudo').innerHTML = TELAS_RENDERIZADORES[telaAtual]();
  
  $$('#menu [data-tela]').forEach(btn => {
    btn.classList.toggle('ativo', btn.dataset.tela === telaAtual);
  });
}

function navegarPara(nomeTela) {
  telaAtual = nomeTela;
  renderizarTelaAtual();
  window.scrollTo(0, 0);
}

/* --------------------------------------------------------------------------
   11. Eventos Globais de Conteúdo e Ações
   -------------------------------------------------------------------------- */
$('#conteudo').addEventListener('input', (e) => {
  if (e.target.id === 'busca') {
    $('#clientes-lista').innerHTML = renderizarListaClientes(e.target.value);
  }
});

$('#conteudo').addEventListener('click', async (e) => {
  const botaoNavegacao = e.target.closest('[data-ir]');
  if (botaoNavegacao) return navegarPara(botaoNavegacao.dataset.ir);

  const botaoAcao = e.target.closest('[data-acao]');
  if (!botaoAcao) return;

  const [acao, chaveEntidade] = botaoAcao.dataset.acao.split('-');
  const idItem = Number(botaoAcao.dataset.id);
  const itemEncontrado = estadoApp[chaveEntidade]?.find(x => x.id === idItem);
    
  console.log('Ação:', acao);
console.log('Entidade:', chaveEntidade);
console.log('Entidades disponíveis:', Object.keys(ENTIDADES));

  try {
    if (acao === 'novo') {
      abrirFormularioModal(chaveEntidade, null, chaveEntidade === 'agenda' ? { data: obterDataHoje() } : null);
    } else if (acao === 'agendar') {
      abrirFormularioModal('agenda', null, { 
        cliente_nome: itemEncontrado.nome, 
        telefone: itemEncontrado.telefone, 
        data: obterDataHoje() 
      });
    } else if (acao === 'receita' || acao === 'despesa') {
      abrirFormularioModal('financeiro', null, { tipo: acao, data: obterDataHoje() });
    } else if (acao === 'editar') {
      abrirFormularioModal(chaveEntidade, itemEncontrado);
    } else if (acao === 'alternar') {
      exibirAtendimentosPassados = !exibirAtendimentosPassados;
      renderizarTelaAtual();
    } else if (acao === 'excluir') {
      if (!confirm('Excluir este registro? Esta ação não pode ser desfeita.')) return;
      await requisicaoApi(ENTIDADES[chaveEntidade].rota + '/' + idItem, { metodo: 'DELETE' });
      await carregarDadosEntidade(chaveEntidade);
      exibirAviso('Excluído.');
      renderizarTelaAtual();
    } else if (acao === 'concluir' || acao === 'cancelar') {
      const novoStatus = acao === 'concluir' ? 'concluido' : 'cancelado';
      if (novoStatus === 'cancelado' && !confirm('Cancelar este atendimento?')) return;
      
      const payloadAgenda = { ...estadoApp.agenda.find(x => x.id === idItem), status: novoStatus };
      await requisicaoApi('/agendamentos/' + idItem, { metodo: 'PUT', corpo: payloadAgenda });
      await carregarDadosEntidade('agenda');
      exibirAviso(novoStatus === 'concluido' ? 'Atendimento concluído.' : 'Atendimento cancelado.');
      renderizarTelaAtual();
    }
  } catch (erro) {
    exibirAviso(erro.message, true);
  }
});

/* --------------------------------------------------------------------------
   12. Renderização do Menu Principal
   -------------------------------------------------------------------------- */
$('#menu').innerHTML = TELAS_SISTEMA.map(([chave, nome]) => `
  <button data-tela="${chave}">
    ${criarIconeSvg(chave)}
    <span>${nome}</span>
  </button>
`).join('');

$('#menu').addEventListener('click', (e) => {
  const botaoMenu = e.target.closest('[data-tela]');
  if (botaoMenu) navegarPara(botaoMenu.dataset.tela);
});

/* --------------------------------------------------------------------------
   13. Autenticação e Ciclo de Vida da Sessão
   -------------------------------------------------------------------------- */
async function iniciarSessao(nomeUsuario) {
  usuarioLogado = nomeUsuario.charAt(0).toUpperCase() + nomeUsuario.slice(1);
  $('#tela-login').hidden = true;
  $('#app').hidden = false;
  
  await carregarTodosOsDados();
  navegarPara('inicio');
}

$('#ver-senha').onclick = (e) => {
  const campoSenha = $('#login-senha');
  const ehPassword = campoSenha.type === 'password';
  campoSenha.type = ehPassword ? 'text' : 'password';
  e.target.textContent = ehPassword ? 'Ocultar' : 'Mostrar';
};

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const elementoErroLogin = $('#login-erro');
  const usuarioDigitado = $('#login-usuario').value.trim();
  const senhaDigitada = $('#login-senha').value;

  elementoErroLogin.hidden = true;

  if (!usuarioDigitado || !senhaDigitada) {
    elementoErroLogin.textContent = 'Informe usuário e senha.';
    elementoErroLogin.hidden = false;
    return;
  }

  try {
    const respostaLogin = await requisicaoApi('/login', {
      metodo: 'POST',
      corpo: { usuario: usuarioDigitado, senha: senhaDigitada }
    });

    $('#login-senha').value = '';
    await iniciarSessao(respostaLogin?.usuario || usuarioDigitado);
  } catch (erro) {
    elementoErroLogin.textContent = erro.message === 'Failed to fetch' 
      ? 'Servidor indisponível. Tente novamente.' 
      : erro.message;
    elementoErroLogin.hidden = false;
  }
});

$('#sair').onclick = async () => {
  try {
    await requisicaoApi('/logout', { metodo: 'POST' });
  } catch (_) {
    /* Sessão encerrada no cliente de qualquer forma */
  }
  $('#app').hidden = true;
  $('#tela-login').hidden = false;
};

// Tenta restaurar a sessão existente ao carregar a página
requisicaoApi('/me')
  .then(resposta => resposta?.usuario && iniciarSessao(resposta.usuario))
  .catch(() => {});
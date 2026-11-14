/**
 * MCP VIC Brands — conector do Claude para o Portal do Cliente (Cloudflare Worker).
 *
 * Conversa direto com o banco do portal (Firestore), entrando com uma conta de
 * administração própria do Claude. As regras do banco valem para ele como para
 * qualquer pessoa: nada de chave mestra, nada que exija o plano pago do Firebase.
 *
 * Cole este arquivo inteiro no editor do Worker na Cloudflare e configure em
 * Settings → Variables and Secrets:
 *   PORTAL_USUARIO = usuário da conta do Claude no portal (ex.: claude)   (Text)
 *   PORTAL_SENHA   = senha dessa conta                                     (Secret)
 *   SECRET_PATH    = trecho secreto da URL (o mesmo de antes)              (Text)
 *
 * URL do conector no Claude: https://SEU-WORKER.workers.dev/SECRET_PATH
 * Guia completo: mcp/README.md
 */

const SERVER_INFO = { name: 'portal-vic-brands', version: '2.0.0' };
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

// Projeto do portal. A chave abaixo é a chave pública do app web (a mesma que vai no site).
const PROJETO = 'portal-vic-brands';
const API_KEY = 'AIzaSyDjKWa0oTU8GoNFbzVOOr_gndhDPg0xalo';
const DOMINIO_LOGIN = 'portal.agenciavic.com.br';
const FUSO = 'America/Sao_Paulo';

/* ---------- Domínio do portal (espelha src/types.ts) ---------- */

const FORMATOS = ['story', 'post', 'carrossel', 'video', 'campanha', 'captacao', 'midia_offline'];
const STATUS_PADRAO = {
  banco_de_ideias: 'Banco de Ideias',
  tarefa: 'Tarefa (Triagem)',
  audiovisual: 'Audiovisual',
  correcao_audiovisual: 'Correção Audiovisual',
  copy: 'Copy',
  aprovacao_copy: 'Aprovação Copy',
  correcao_copy: 'Correção Copy',
  design: 'Design',
  em_andamento: 'Em Andamento',
  correcao_design: 'Correção Design',
  aprovacao_final: 'Aprovação Final',
  programar: 'Programar',
  programado: 'Programado',
  concluido: 'Concluído',
};
const ORDEM_STATUS = Object.keys(STATUS_PADRAO);
// Nunca contam como atrasadas: prontas, ideias/triagem e o que espera o cliente aprovar.
const STATUS_SEM_ATRASO = ['programado', 'concluido', 'banco_de_ideias', 'tarefa', 'aprovacao_copy', 'aprovacao_final'];
const STATUS_DO_CLIENTE = ['aprovacao_copy', 'aprovacao_final'];
// Etapas internas: o cliente não é avisado.
const STATUS_INTERNOS = ['banco_de_ideias', 'tarefa'];

// Campos leves de uma demanda (lâminas e anexos podem ter imagens pesadas).
const CAMPOS_TAREFA = ['id', 'cliente_id', 'nome', 'formato', 'status', 'data', 'link_drive', 'origem', 'objetivo', 'legenda', 'descricao', 'status_desde', 'calendarios', 'criado_em'];

/* ---------- Datas no horário de Brasília ---------- */

const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());
const agoraTexto = () =>
  new Date().toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dataBR = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : iso || '');
const diasDesde = (ms) => (ms ? Math.floor((Date.now() - ms) / 86400000) : undefined);
const ehData = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const ehMes = (s) => /^\d{4}-\d{2}$/.test(s || '');
const uuid = () => crypto.randomUUID();

/* ---------- Ferramentas que o Claude enxerga ---------- */

const num = (d) => ({ type: 'number', description: d });
const str = (d) => ({ type: 'string', description: d });
const boo = (d) => ({ type: 'boolean', description: d });
const slides = (d) => ({
  type: 'array',
  description: d,
  items: { type: 'object', properties: { texto: str('Texto da lâmina') }, required: ['texto'] },
});
const STATUS_TXT = ORDEM_STATUS.join(' | ');

const TOOLS = [
  {
    name: 'listar_clientes',
    description: 'Lista os clientes da agência (id, nome, plano, etapa do workflow, se está ativo). Bom primeiro passo para descobrir o cliente_id usado pelas outras ferramentas.',
    inputSchema: { type: 'object', properties: { incluir_inativos: boo('true = inclui clientes desativados') } },
  },
  {
    name: 'resumo_cliente',
    description: 'Visão geral de um cliente: dados, equipe responsável, demandas por status, atrasadas, aguardando aprovação do cliente, próximas entregas, solicitações abertas, metas pendentes e andamento da jornada.',
    inputSchema: { type: 'object', properties: { cliente_id: num('ID do cliente') }, required: ['cliente_id'] },
  },
  {
    name: 'listar_tarefas',
    description: `Lista demandas do calendário de conteúdo (sem o texto das lâminas — use ver_tarefa para o conteúdo completo). Status possíveis: ${STATUS_TXT}.`,
    inputSchema: {
      type: 'object',
      properties: {
        cliente_id: num('Filtrar por cliente'),
        status: str('Filtrar por status (um ou vários separados por vírgula)'),
        data_inicio: str('Data inicial AAAA-MM-DD'),
        data_fim: str('Data final AAAA-MM-DD'),
        busca: str('Trecho do nome da demanda'),
        so_atrasadas: boo('true = só as atrasadas (data passou e depende da agência)'),
        limite: num('Máximo de resultados (padrão 50)'),
      },
    },
  },
  {
    name: 'ver_tarefa',
    description: 'Mostra uma demanda completa: lâminas (descrição), objetivo, legenda, link do Drive, comentários públicos e internos e anexos (nome e quem enviou).',
    inputSchema: { type: 'object', properties: { tarefa_id: num('ID da demanda') }, required: ['tarefa_id'] },
  },
  {
    name: 'listar_solicitacoes',
    description: 'Lista as solicitações extras feitas pelos próprios clientes no portal.',
    inputSchema: {
      type: 'object',
      properties: {
        cliente_id: num('Filtrar por cliente'),
        status: str('tarefa | triagem | em_producao | concluida | cancelada'),
        limite: num('Máximo de resultados (padrão 30)'),
      },
    },
  },
  {
    name: 'jornada_cliente',
    description: 'Mostra a jornada de um cliente (onboarding, branding, documentos): etapas, status, respostas do briefing, arquivos e comentários.',
    inputSchema: { type: 'object', properties: { cliente_id: num('ID do cliente') }, required: ['cliente_id'] },
  },
  {
    name: 'listar_equipe',
    description: 'Lista as pessoas da equipe (com os clientes de cada uma) e a administração.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'listar_tarefas_equipe',
    description: 'Lista as demandas internas da equipe (não aparecem para os clientes).',
    inputSchema: {
      type: 'object',
      properties: { status: str('pendente | fazendo | concluida'), equipe_id: num('Filtrar por pessoa da equipe'), cliente_id: num('Filtrar por cliente'), limite: num('Máximo de resultados (padrão 50)') },
    },
  },
  {
    name: 'listar_notas',
    description: 'Lista as notas (recados da administração) enviadas a clientes e/ou pessoas da equipe.',
    inputSchema: { type: 'object', properties: { cliente_id: num('Filtrar por cliente'), equipe_id: num('Filtrar por pessoa da equipe'), limite: num('Máximo de resultados (padrão 20)') } },
  },
  {
    name: 'listar_relatorios',
    description: 'Lista os relatórios mensais publicados para os clientes.',
    inputSchema: { type: 'object', properties: { cliente_id: num('Filtrar por cliente'), mes: str('Mês de referência AAAA-MM') } },
  },
  {
    name: 'listar_checklist',
    description: 'Lista as metas (por cliente ou por pessoa da equipe).',
    inputSchema: { type: 'object', properties: { cliente_id: num('Filtrar por cliente'), equipe_id: num('Filtrar por pessoa da equipe'), feito: boo('true = só feitas, false = só pendentes') } },
  },
  {
    name: 'criar_tarefa',
    description: 'Cria uma demanda no calendário de conteúdo de um cliente (o cliente é avisado, exceto em banco_de_ideias/tarefa). Confirme com a usuária antes de criar.',
    inputSchema: {
      type: 'object',
      properties: {
        cliente_id: num('ID do cliente'),
        nome: str('Nome da demanda'),
        data: str('Data de publicação AAAA-MM-DD'),
        formato: str(`${FORMATOS.join(' | ')} (padrão: post)`),
        status: str(`Status inicial (padrão: tarefa). Um de: ${STATUS_TXT}`),
        slides: slides('Descrição da demanda, uma lâmina por item, na ordem: [{"texto":"Lâmina 1…"},{"texto":"Lâmina 2…"}]'),
        conteudo: str('Alternativa às lâminas: texto corrido — cada bloco separado por linha em branco vira uma lâmina'),
        descricao: str('Solicitação: pedido original do cliente (deixe vazio em demanda criada pela agência)'),
        objetivo: str('Objetivo'),
        legenda: str('Legenda'),
        link_drive: str('Link do Drive (material pronto)'),
      },
      required: ['cliente_id', 'nome', 'data'],
    },
  },
  {
    name: 'atualizar_tarefa',
    description: 'Atualiza uma demanda (status, nome, data, lâminas, objetivo, legenda, link do Drive). Texto vazio apaga o campo. Mudar o status avisa o cliente como no portal. Confirme com a usuária antes de alterar.',
    inputSchema: {
      type: 'object',
      properties: {
        tarefa_id: num('ID da demanda'),
        status: str(`Novo status: ${STATUS_TXT}`),
        nome: str('Novo nome'),
        data: str('Nova data AAAA-MM-DD'),
        formato: str(`Novo formato: ${FORMATOS.join(' | ')}`),
        slides: slides('Nova descrição, uma lâmina por item. Por padrão SUBSTITUI as lâminas (imagens das lâminas substituídas se perdem)'),
        juntar_slides: boo('true = acrescenta as lâminas no fim em vez de substituir'),
        conteudo: str('Alternativa às lâminas: texto corrido — cada bloco separado por linha em branco vira uma lâmina'),
        descricao: str('Solicitação (pedido original do cliente)'),
        objetivo: str('Novo objetivo'),
        legenda: str('Nova legenda'),
        link_drive: str('Link do Drive'),
      },
      required: ['tarefa_id'],
    },
  },
  {
    name: 'comentar_tarefa',
    description: 'Comenta numa demanda. Por padrão o comentário é interno (só a agência vê); com publico=true o cliente vê e é avisado. Confirme com a usuária antes de comentar.',
    inputSchema: {
      type: 'object',
      properties: { tarefa_id: num('ID da demanda'), texto: str('Texto do comentário'), publico: boo('true = o cliente vê (padrão: false, interno)') },
      required: ['tarefa_id', 'texto'],
    },
  },
  {
    name: 'criar_nota',
    description: 'Envia uma nota (recado da administração) para um cliente (cliente_id) e/ou alguém da equipe (equipe_id). Confirme antes de criar.',
    inputSchema: {
      type: 'object',
      properties: { texto: str('Texto da nota'), cliente_id: num('ID do cliente'), equipe_id: num('ID da pessoa da equipe') },
      required: ['texto'],
    },
  },
  {
    name: 'criar_tarefa_equipe',
    description: 'Cria uma demanda interna para alguém da equipe (ou para a própria administração, sem equipe_id). Confirme antes de criar.',
    inputSchema: {
      type: 'object',
      properties: {
        titulo: str('Título da demanda'),
        descricao: str('Descrição'),
        equipe_id: num('Pessoa responsável (vazio = administração)'),
        cliente_id: num('Cliente relacionado, opcional'),
        prazo: str('Prazo AAAA-MM-DD'),
      },
      required: ['titulo'],
    },
  },
  {
    name: 'criar_checklist',
    description: 'Cria uma meta, ligada a um cliente ou a alguém da equipe. Confirme antes de criar.',
    inputSchema: {
      type: 'object',
      properties: { texto: str('Texto da meta'), descricao: str('Descrição'), cliente_id: num('ID do cliente'), equipe_id: num('ID da pessoa da equipe') },
      required: ['texto'],
    },
  },
  {
    name: 'marcar_checklist',
    description: 'Marca uma meta como feita (ou reabre, com feito=false). Confirme antes de alterar.',
    inputSchema: {
      type: 'object',
      properties: { checklist_id: num('ID da meta'), feito: boo('true = feita (padrão), false = reabrir') },
      required: ['checklist_id'],
    },
  },
];

/* ---------- Firestore (API REST) ---------- */

class ErroPortal extends Error {}

const origemFirestore = (env) => env.FIRESTORE_ORIGEM || 'https://firestore.googleapis.com';
const origemAuth = (env) => env.AUTH_ORIGEM || 'https://identitytoolkit.googleapis.com';
const projeto = (env) => env.PROJETO || PROJETO;
const raizDocs = (env) => `projects/${projeto(env)}/databases/(default)/documents`;
const urlDocs = (env) => `${origemFirestore(env)}/v1/${raizDocs(env)}`;

// Valor JS → valor do Firestore.
function enc(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.filter((x) => x !== undefined).map(enc) } };
  if (typeof v === 'object') return { mapValue: { fields: campos(v) } };
  throw new ErroPortal('Valor não suportado: ' + typeof v);
}
const campos = (obj) => Object.fromEntries(Object.entries(obj).filter(([, x]) => x !== undefined).map(([k, x]) => [k, enc(x)]));

// Valor do Firestore → valor JS.
function dec(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
  if ('mapValue' in v) return decDoc(v.mapValue.fields);
  return undefined;
}
const decDoc = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, x]) => [k, dec(x)]));

let sessao = null; // { token, expira, uid, nome }

async function entrar(env) {
  if (sessao && sessao.expira > Date.now() + 60000) return sessao;
  if (!env.PORTAL_USUARIO || !env.PORTAL_SENHA) throw new ErroPortal('Configure PORTAL_USUARIO e PORTAL_SENHA nas variáveis do Worker.');
  const usuario = String(env.PORTAL_USUARIO).trim().toLowerCase();
  // O login pode ter sido trocado pela administração: logins/{usuario} diz o e-mail que vale.
  let email = `${usuario}@${DOMINIO_LOGIN}`;
  const l = await fetch(`${urlDocs(env)}/logins/${encodeURIComponent(usuario)}`);
  if (l.ok) {
    const d = decDoc((await l.json()).fields);
    if (d.inativo) throw new ErroPortal('A conta do Claude no portal foi desativada.');
    if (d.email) email = d.email;
  }
  const r = await fetch(`${origemAuth(env)}/v1/accounts:signInWithPassword?key=${env.API_KEY || API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: env.PORTAL_SENHA, returnSecureToken: true }),
  });
  const d = await r.json();
  if (!r.ok) throw new ErroPortal('Não consegui entrar no portal com a conta do Claude (' + ((d.error && d.error.message) || r.status) + '). Confira PORTAL_USUARIO e PORTAL_SENHA.');
  sessao = { token: d.idToken, expira: Date.now() + Number(d.expiresIn || 3600) * 1000, uid: d.localId, nome: 'Claude' };
  const perfil = await obter(env, 'users', d.localId);
  if (!perfil || perfil.role !== 'admin') {
    sessao = null;
    throw new ErroPortal('A conta do Claude precisa ser de administração no portal.');
  }
  sessao.nome = perfil.nome || 'Claude';
  return sessao;
}

async function chamar(env, metodo, url, corpo) {
  const s = await entrar(env);
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (r.status === 404 && metodo === 'GET') return null;
  const d = await r.json();
  if (!r.ok) {
    const msg = (d.error && d.error.message) || '';
    if (r.status === 403) throw new ErroPortal('O portal recusou a operação (sem permissão). ' + msg);
    throw new ErroPortal('Erro no banco do portal (HTTP ' + r.status + '): ' + msg);
  }
  return d;
}

// Um documento (ou null se não existe).
async function obter(env, colecao, id) {
  const d = await chamar(env, 'GET', `${urlDocs(env)}/${colecao}/${encodeURIComponent(String(id))}`);
  return d && d.fields ? decDoc(d.fields) : null;
}

// Consulta simples: filtros de igualdade/contém (combinados com E) e, opcionalmente, só alguns campos.
async function consultar(env, colecao, filtros = [], soCampos) {
  const fieldFilters = filtros.map(([campo, op, valor]) => ({ fieldFilter: { field: { fieldPath: campo }, op, value: enc(valor) } }));
  const structuredQuery = { from: [{ collectionId: colecao }] };
  if (fieldFilters.length === 1) structuredQuery.where = fieldFilters[0];
  if (fieldFilters.length > 1) structuredQuery.where = { compositeFilter: { op: 'AND', filters: fieldFilters } };
  if (soCampos) structuredQuery.select = { fields: soCampos.map((fieldPath) => ({ fieldPath })) };
  const linhas = await chamar(env, 'POST', `${urlDocs(env)}:runQuery`, { structuredQuery });
  return (linhas || []).filter((x) => x.document).map((x) => decDoc(x.document.fields));
}

// Grava vários documentos de uma vez (tudo ou nada).
// novo: { colecao, id, dados }  → cria (falha se já existe)
// mudar: { colecao, id, dados, apagar? } → altera só os campos dados (e apaga os de "apagar")
async function gravar(env, operacoes) {
  const writes = operacoes.map((o) => {
    const name = `${raizDocs(env)}/${o.colecao}/${o.id}`;
    if (o.tipo === 'novo') return { update: { name, fields: campos(o.dados) }, currentDocument: { exists: false } };
    const fieldPaths = [...Object.keys(o.dados).filter((k) => o.dados[k] !== undefined), ...(o.apagar || [])].map((k) => '`' + k + '`');
    const w = { update: { name, fields: campos(o.dados) }, updateMask: { fieldPaths }, currentDocument: { exists: true } };
    if (o.acrescentar) {
      w.updateTransforms = Object.entries(o.acrescentar).map(([fieldPath, itens]) => ({ fieldPath, appendMissingElements: { values: itens.map(enc) } }));
    }
    return w;
  });
  await chamar(env, 'POST', `${urlDocs(env)}:commit`, { writes });
}

/* ---------- Apoio ---------- */

async function nomesStatus(env) {
  const cfg = (await obter(env, 'config', 'status')) || {};
  const nomes = { ...STATUS_PADRAO };
  for (const [k, v] of Object.entries(cfg.nomes || {})) if (nomes[k] && String(v || '').trim()) nomes[k] = String(v).trim();
  return nomes;
}

async function mapaClientes(env) {
  const lista = await consultar(env, 'clients', [], ['id', 'nome_empresa']);
  return new Map(lista.map((c) => [c.id, c.nome_empresa]));
}

async function clienteOuErro(env, id) {
  const c = await obter(env, 'clients', id);
  if (!c) throw new ErroPortal('Cliente ' + id + ' não encontrado. Use listar_clientes para ver os IDs.');
  return c;
}

async function tarefaOuErro(env, id) {
  const t = await obter(env, 'tasks', id);
  if (!t) throw new ErroPortal('Demanda ' + id + ' não encontrada.');
  return t;
}

const atrasada = (t, h) => !!t.data && t.data < h && !STATUS_SEM_ATRASO.includes(t.status);

// Demanda em formato de leitura (datas dd/mm/aaaa, nome do status).
function tarefaResumo(t, nomes, clientes, h) {
  return {
    id: t.id,
    cliente_id: t.cliente_id,
    cliente: clientes ? clientes.get(t.cliente_id) : undefined,
    nome: t.nome,
    formato: t.formato,
    status: t.status,
    status_nome: nomes[t.status] || t.status,
    data: dataBR(t.data),
    atrasada: atrasada(t, h) || undefined,
    dias_no_status: diasDesde(t.status_desde),
    solicitada_pelo_cliente: t.origem === 'cliente' || undefined,
    link_drive: t.link_drive || undefined,
  };
}

// Lâminas a partir de "slides" ou de texto corrido.
function montarLaminas(args) {
  let textos = [];
  if (Array.isArray(args.slides)) textos = args.slides.map((s) => (typeof s === 'string' ? s : s && s.texto) || '');
  else if (typeof args.conteudo === 'string') textos = args.conteudo.split(/\n\s*\n/);
  else return undefined;
  return textos.map((t) => String(t).trim()).filter(Boolean);
}
const laminas = (textos, inicio = 0) => textos.map((texto, i) => ({ id: `s_${uuid()}`, ordem: inicio + i + 1, texto }));

function validarStatus(s) {
  if (s !== undefined && !STATUS_PADRAO[s]) throw new ErroPortal('Status inválido: ' + s + '. Use um de: ' + STATUS_TXT);
}
function validarFormato(f) {
  if (f !== undefined && !FORMATOS.includes(f)) throw new ErroPortal('Formato inválido: ' + f + '. Use um de: ' + FORMATOS.join(', '));
}
function validarData(d, campo = 'data') {
  if (d !== undefined && d !== '' && !ehData(d)) throw new ErroPortal(`"${campo}" deve estar no formato AAAA-MM-DD.`);
}
const inteiro = (v, campo) => {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new ErroPortal(`"${campo}" deve ser um número inteiro.`);
  return n;
};
const linkSeguro = (u) => (typeof u === 'string' && /^https?:\/\//.test(u) ? u : undefined);

function notificacao(dados) {
  const id = `notif_${uuid()}`;
  return { tipo: 'novo', colecao: 'notifications', id, dados: { ...dados, id, createdAt: agoraTexto(), ts: Date.now(), readBy: [], dismissedBy: [] } };
}

function registro(s, dados) {
  const id = `log_${uuid()}`;
  return { tipo: 'novo', colecao: 'audit_logs', id, dados: { ...dados, id, actorName: s.nome, actorRole: 'admin', timestamp: new Date().toISOString() } };
}

/* ---------- Ferramentas ---------- */

const FERRAMENTAS = {
  async listar_clientes(env, a) {
    const lista = await consultar(env, 'clients', [], ['id', 'nome_empresa', 'usuario', 'plano', 'etapa_workflow', 'ativo', 'liberado']);
    return {
      clientes: lista
        .filter((c) => a.incluir_inativos || c.ativo !== false)
        .sort((x, y) => String(x.nome_empresa).localeCompare(String(y.nome_empresa), 'pt-BR'))
        .map((c) => ({ id: c.id, nome: c.nome_empresa, usuario: c.usuario, plano: c.plano || 'sem plano', etapa_workflow: c.etapa_workflow, ativo: c.ativo !== false, liberado: !!c.liberado })),
    };
  },

  async resumo_cliente(env, a) {
    const cid = inteiro(a.cliente_id, 'cliente_id');
    const h = hoje();
    const [c, nomes, tarefas, metas, pedidos, etapas, equipe] = await Promise.all([
      clienteOuErro(env, cid),
      nomesStatus(env),
      consultar(env, 'tasks', [['cliente_id', 'EQUAL', cid]], CAMPOS_TAREFA),
      consultar(env, 'goals', [['cliente_id', 'EQUAL', cid]]),
      consultar(env, 'requests', [['cliente_id', 'EQUAL', cid]], ['id', 'nome', 'status', 'data', 'formato']),
      consultar(env, 'jornada', [['cliente_id', 'EQUAL', cid]], ['id', 'sessao', 'titulo', 'status']),
      consultar(env, 'team', [['clientes_ids', 'ARRAY_CONTAINS', cid]], ['id', 'nome', 'cargo', 'ativo', 'promovido_admin']),
    ]);
    const porStatus = {};
    for (const t of tarefas) porStatus[nomes[t.status] || t.status] = (porStatus[nomes[t.status] || t.status] || 0) + 1;
    const r = (t) => tarefaResumo(t, nomes, null, h);
    const porData = (x, y) => String(x.data).localeCompare(String(y.data));
    const jornada = {};
    for (const e of etapas) {
      jornada[e.sessao] = jornada[e.sessao] || { pendente: 0, andamento: 0, concluido: 0 };
      jornada[e.sessao][e.status] = (jornada[e.sessao][e.status] || 0) + 1;
    }
    return {
      cliente: { id: c.id, nome: c.nome_empresa, usuario: c.usuario, plano: c.plano || 'sem plano', etapa_workflow: c.etapa_workflow, ativo: c.ativo !== false, liberado: !!c.liberado, contato: c.contato },
      equipe: equipe.filter((m) => m.ativo !== false && !m.promovido_admin).map((m) => ({ id: m.id, nome: m.nome, cargo: m.cargo })),
      total_demandas: tarefas.length,
      demandas_por_status: porStatus,
      total_atrasadas: tarefas.filter((t) => atrasada(t, h)).length,
      atrasadas: tarefas.filter((t) => atrasada(t, h)).sort(porData).slice(0, 15).map(r),
      total_aguardando_cliente: tarefas.filter((t) => STATUS_DO_CLIENTE.includes(t.status)).length,
      aguardando_cliente: tarefas.filter((t) => STATUS_DO_CLIENTE.includes(t.status)).sort(porData).slice(0, 15).map(r),
      proximas: tarefas.filter((t) => t.data >= h && !['concluido', 'programado', 'banco_de_ideias'].includes(t.status)).sort(porData).slice(0, 10).map(r),
      solicitacoes_abertas: pedidos.filter((p) => ['tarefa', 'triagem', 'em_producao'].includes(p.status)).map((p) => ({ ...p, data: dataBR(p.data) })),
      metas_pendentes: metas.filter((m) => !m.feito).map((m) => ({ id: m.id, texto: m.texto, descricao: m.descricao })),
      jornada,
    };
  },

  async listar_tarefas(env, a) {
    validarData(a.data_inicio, 'data_inicio');
    validarData(a.data_fim, 'data_fim');
    const status = a.status ? String(a.status).split(',').map((s) => s.trim()).filter(Boolean) : [];
    status.forEach(validarStatus);
    const filtros = [];
    if (a.cliente_id !== undefined) filtros.push(['cliente_id', 'EQUAL', inteiro(a.cliente_id, 'cliente_id')]);
    else if (status.length === 1) filtros.push(['status', 'EQUAL', status[0]]);
    const [tarefas, nomes, clientes] = await Promise.all([consultar(env, 'tasks', filtros, CAMPOS_TAREFA), nomesStatus(env), mapaClientes(env)]);
    const h = hoje();
    const busca = a.busca ? String(a.busca).toLowerCase() : '';
    const lista = tarefas
      .filter((t) => !status.length || status.includes(t.status))
      .filter((t) => !a.data_inicio || (t.data && t.data >= a.data_inicio))
      .filter((t) => !a.data_fim || (t.data && t.data <= a.data_fim))
      .filter((t) => !busca || String(t.nome || '').toLowerCase().includes(busca))
      .filter((t) => !a.so_atrasadas || atrasada(t, h))
      .sort((x, y) => String(x.data).localeCompare(String(y.data)) || ORDEM_STATUS.indexOf(x.status) - ORDEM_STATUS.indexOf(y.status));
    const limite = a.limite ? inteiro(a.limite, 'limite') : 50;
    return { total: lista.length, mostrando: Math.min(limite, lista.length), tarefas: lista.slice(0, limite).map((t) => tarefaResumo(t, nomes, clientes, hoje())) };
  },

  async ver_tarefa(env, a) {
    const id = inteiro(a.tarefa_id, 'tarefa_id');
    const [t, nomes, internos] = await Promise.all([tarefaOuErro(env, id), nomesStatus(env), consultar(env, 'comentarios_internos', [['taskId', 'EQUAL', id]])]);
    const c = await obter(env, 'clients', t.cliente_id);
    const coment = (x) => ({ autor: x.autor_nome, autor_tipo: x.autor_tipo, quando: x.criado_em, texto: x.texto, imagens: x.imagens?.length || (x.imagem ? 1 : undefined) });
    const porTs = (x, y) => (x.ts || 0) - (y.ts || 0);
    return {
      ...tarefaResumo(t, nomes, null, hoje()),
      cliente: c ? c.nome_empresa : undefined,
      solicitacao: t.descricao || undefined,
      objetivo: t.objetivo || undefined,
      legenda: t.legenda || undefined,
      criada_em: dataBR(t.criado_em),
      laminas: (t.slides || [])
        .slice()
        .sort((x, y) => (x.ordem || 0) - (y.ordem || 0))
        .map((s, i) => ({ lamina: i + 1, texto: s.texto || '', imagem: s.imagem ? s.imagem_nome || 'sim' : undefined })),
      comentarios_publicos: (t.comentarios || []).slice().sort(porTs).map(coment),
      comentarios_internos: internos.sort(porTs).map(coment),
      anexos: (t.arquivos || []).map((x) => ({ nome: x.nome, enviado_por: x.autor_nome, quando: x.criado_em, link: linkSeguro(x.url) })),
      link_publico: t.share_token ? true : undefined,
    };
  },

  async listar_solicitacoes(env, a) {
    const filtros = a.cliente_id !== undefined ? [['cliente_id', 'EQUAL', inteiro(a.cliente_id, 'cliente_id')]] : [];
    const [lista, clientes] = await Promise.all([
      consultar(env, 'requests', filtros, ['id', 'cliente_id', 'nome', 'formato', 'descricao', 'status', 'data', 'previsao_entrega', 'criado_em']),
      mapaClientes(env),
    ]);
    const limite = a.limite ? inteiro(a.limite, 'limite') : 30;
    const filtradas = lista.filter((p) => !a.status || p.status === a.status).sort((x, y) => (y.id || 0) - (x.id || 0));
    return {
      total: filtradas.length,
      solicitacoes: filtradas.slice(0, limite).map((p) => ({
        ...p,
        cliente: clientes.get(p.cliente_id),
        data: dataBR(p.data),
        previsao_entrega: dataBR(p.previsao_entrega) || undefined,
        criado_em: dataBR(p.criado_em),
      })),
    };
  },

  async jornada_cliente(env, a) {
    const cid = inteiro(a.cliente_id, 'cliente_id');
    const [c, etapas, arquivos, comentarios] = await Promise.all([
      clienteOuErro(env, cid),
      consultar(env, 'jornada', [['cliente_id', 'EQUAL', cid]]),
      consultar(env, 'jornada_arquivos', [['cliente_id', 'EQUAL', cid]], ['stepId', 'nome', 'url', 'publico', 'tipo', 'autor_nome', 'criado_em']),
      consultar(env, 'jornada_comentarios', [['cliente_id', 'EQUAL', cid]], ['stepId', 'autor_nome', 'autor_tipo', 'texto', 'criado_em', 'ts']),
    ]);
    const ordemSessao = ['onboarding', 'branding', 'docs'];
    return {
      cliente: c.nome_empresa,
      etapas: etapas
        .sort((x, y) => ordemSessao.indexOf(x.sessao) - ordemSessao.indexOf(y.sessao) || x.id - y.id)
        .map((e) => ({
          id: e.id,
          sessao: e.sessao,
          titulo: e.titulo,
          status: e.status,
          descricao: e.descricao || undefined,
          link: linkSeguro(e.link),
          briefing_respostas: e.briefing_respostas && Object.keys(e.briefing_respostas).length ? e.briefing_respostas : undefined,
          briefing_rascunho: e.briefing_rascunho || undefined,
          arquivos: arquivos
            .filter((f) => f.stepId === e.id)
            .map((f) => ({ nome: f.nome, visivel_ao_cliente: !!f.publico, enviado_por: f.autor_nome, quando: f.criado_em, link: linkSeguro(f.url) })),
          comentarios: comentarios
            .filter((m) => m.stepId === e.id)
            .sort((x, y) => (x.ts || 0) - (y.ts || 0))
            .map((m) => ({ autor: m.autor_nome, autor_tipo: m.autor_tipo, quando: m.criado_em, texto: m.texto })),
        })),
    };
  },

  async listar_equipe(env) {
    const [equipe, admins, clientes] = await Promise.all([
      consultar(env, 'team', [], ['id', 'nome', 'usuario', 'cargo', 'ativo', 'clientes_ids', 'promovido_admin']),
      consultar(env, 'users', [['role', 'EQUAL', 'admin']], ['nome', 'usuario', 'ativo']),
      mapaClientes(env),
    ]);
    return {
      equipe: equipe
        .filter((m) => !m.promovido_admin)
        .sort((x, y) => x.id - y.id)
        .map((m) => ({ id: m.id, nome: m.nome, usuario: m.usuario, cargo: m.cargo, ativo: m.ativo !== false, clientes: (m.clientes_ids || []).map((id) => clientes.get(id) || id) })),
      administracao: admins.map((u) => ({ nome: u.nome, usuario: u.usuario, ativo: u.ativo !== false })),
    };
  },

  async listar_tarefas_equipe(env, a) {
    const [lista, equipe, clientes] = await Promise.all([consultar(env, 'internal_tasks'), consultar(env, 'team', [], ['id', 'nome']), mapaClientes(env)]);
    const nomesEquipe = new Map(equipe.map((m) => [m.id, m.nome]));
    const ordem = { fazendo: 0, pendente: 1, concluida: 2 };
    const filtradas = lista
      .filter((t) => !a.status || t.status === a.status)
      .filter((t) => a.equipe_id === undefined || t.equipe_id === Number(a.equipe_id))
      .filter((t) => a.cliente_id === undefined || t.cliente_id === Number(a.cliente_id))
      .sort((x, y) => (ordem[x.status] ?? 3) - (ordem[y.status] ?? 3) || String(x.prazo || '9999').localeCompare(String(y.prazo || '9999')));
    const limite = a.limite ? inteiro(a.limite, 'limite') : 50;
    return {
      total: filtradas.length,
      demandas: filtradas.slice(0, limite).map((t) => ({
        id: t.id,
        titulo: t.titulo,
        descricao: t.descricao || undefined,
        status: t.status,
        prazo: dataBR(t.prazo) || undefined,
        atrasada: (t.status !== 'concluida' && t.prazo && t.prazo < hoje()) || undefined,
        responsavel: t.equipe_id !== undefined ? nomesEquipe.get(t.equipe_id) || t.equipe_id : 'administração',
        cliente: t.cliente_id !== undefined ? clientes.get(t.cliente_id) : undefined,
        criada_por: t.autor_nome,
      })),
    };
  },

  async listar_notas(env, a) {
    const filtros = [];
    if (a.cliente_id !== undefined) filtros.push(['cliente_ids', 'ARRAY_CONTAINS', inteiro(a.cliente_id, 'cliente_id')]);
    else if (a.equipe_id !== undefined) filtros.push(['equipe_ids', 'ARRAY_CONTAINS', inteiro(a.equipe_id, 'equipe_id')]);
    const [lista, equipe, clientes] = await Promise.all([consultar(env, 'notas', filtros), consultar(env, 'team', [], ['id', 'nome']), mapaClientes(env)]);
    const nomesEquipe = new Map(equipe.map((m) => [m.id, m.nome]));
    const limite = a.limite ? inteiro(a.limite, 'limite') : 20;
    return {
      notas: lista
        .filter((n) => a.equipe_id === undefined || (n.equipe_ids || []).includes(Number(a.equipe_id)))
        .sort((x, y) => (y.ts || 0) - (x.ts || 0))
        .slice(0, limite)
        .map((n) => ({
          id: n.id,
          texto: n.texto,
          autor: n.autor_nome,
          quando: n.criado_em,
          para_clientes: (n.cliente_ids || []).map((id) => clientes.get(id) || id),
          para_equipe: (n.equipe_ids || []).map((id) => nomesEquipe.get(id) || id),
        })),
    };
  },

  async listar_relatorios(env, a) {
    if (a.mes !== undefined && !ehMes(a.mes)) throw new ErroPortal('"mes" deve estar no formato AAAA-MM.');
    const filtros = a.cliente_id !== undefined ? [['cliente_id', 'EQUAL', inteiro(a.cliente_id, 'cliente_id')]] : [];
    const [lista, clientes] = await Promise.all([consultar(env, 'relatorios', filtros), mapaClientes(env)]);
    return {
      relatorios: lista
        .filter((r) => !a.mes || r.mes === a.mes)
        .sort((x, y) => String(y.mes).localeCompare(String(x.mes)) || (y.ts || 0) - (x.ts || 0))
        .map((r) => ({ id: r.id, cliente: clientes.get(r.cliente_id), mes: r.mes, titulo: r.titulo, tipo: r.tipo, link: linkSeguro(r.url), publicado_em: r.criado_em })),
    };
  },

  async listar_checklist(env, a) {
    const filtros = [];
    if (a.cliente_id !== undefined) filtros.push(['cliente_id', 'EQUAL', inteiro(a.cliente_id, 'cliente_id')]);
    else if (a.equipe_id !== undefined) filtros.push(['equipe_id', 'EQUAL', inteiro(a.equipe_id, 'equipe_id')]);
    const [lista, equipe, clientes] = await Promise.all([consultar(env, 'goals', filtros), consultar(env, 'team', [], ['id', 'nome']), mapaClientes(env)]);
    const nomesEquipe = new Map(equipe.map((m) => [m.id, m.nome]));
    return {
      metas: lista
        .filter((m) => a.feito === undefined || !!m.feito === !!a.feito)
        .sort((x, y) => Number(!!x.feito) - Number(!!y.feito) || y.id - x.id)
        .map((m) => ({
          id: m.id,
          texto: m.texto,
          descricao: m.descricao || undefined,
          feito: !!m.feito,
          cliente: m.cliente_id !== undefined && m.cliente_id !== null ? clientes.get(m.cliente_id) : undefined,
          pessoa_da_equipe: m.equipe_id !== undefined && m.equipe_id !== null ? nomesEquipe.get(m.equipe_id) : undefined,
          criada_por: m.autor_nome,
        })),
    };
  },

  async criar_tarefa(env, a) {
    const cid = inteiro(a.cliente_id, 'cliente_id');
    const nome = String(a.nome || '').trim();
    if (!nome) throw new ErroPortal('Informe o nome da demanda.');
    if (!ehData(a.data)) throw new ErroPortal('"data" deve estar no formato AAAA-MM-DD.');
    const formato = a.formato || 'post';
    const status = a.status || 'tarefa';
    validarFormato(formato);
    validarStatus(status);
    const c = await clienteOuErro(env, cid);
    const s = await entrar(env);
    const id = Date.now();
    const texto = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
    const tarefa = {
      id,
      cliente_id: cid,
      nome,
      formato,
      status,
      data: a.data,
      origem: 'admin',
      descricao: texto(a.descricao),
      objetivo: texto(a.objetivo),
      legenda: texto(a.legenda),
      link_drive: texto(a.link_drive),
      slides: laminas(montarLaminas(a) || []),
      comentarios: [],
      arquivos: [],
      criado_em: hoje(),
      status_desde: Date.now(),
    };
    const clienteVe = !STATUS_INTERNOS.includes(status);
    await gravar(env, [
      { tipo: 'novo', colecao: 'tasks', id, dados: tarefa },
      notificacao({
        taskId: id,
        clientId: cid,
        clientName: c.nome_empresa,
        title: 'Nova Demanda Cadastrada',
        message: `A agência adicionou "${nome}" para ${c.nome_empresa}.`,
        type: 'task_updated',
        targetRoles: clienteVe ? ['admin', 'equipe', 'cliente'] : ['admin', 'equipe'],
        targetClientId: cid,
        actionTab: 'calendario',
      }),
      registro(s, { clientId: cid, clientName: c.nome_empresa, action: 'task_create', actionLabel: 'Demanda criada', description: `Demanda "${nome}" criada pelo Claude.`, taskId: id, taskName: nome }),
    ]);
    const nomes = await nomesStatus(env);
    return { criada: true, tarefa: { ...tarefaResumo(tarefa, nomes, null, hoje()), cliente: c.nome_empresa, laminas: tarefa.slides.length } };
  },

  async atualizar_tarefa(env, a) {
    const id = inteiro(a.tarefa_id, 'tarefa_id');
    validarStatus(a.status);
    validarFormato(a.formato);
    validarData(a.data);
    const t = await tarefaOuErro(env, id);
    const s = await entrar(env);
    const dados = {};
    const apagar = [];
    const mudou = [];
    // Texto: vazio apaga o campo (como no portal).
    for (const k of ['descricao', 'objetivo', 'legenda', 'link_drive']) {
      if (a[k] === undefined) continue;
      const v = String(a[k]).trim();
      if (v) dados[k] = v;
      else apagar.push(k);
      mudou.push(k);
    }
    if (a.nome !== undefined) {
      if (!String(a.nome).trim()) throw new ErroPortal('O nome da demanda não pode ficar vazio.');
      dados.nome = String(a.nome).trim();
      mudou.push('nome');
    }
    if (a.data !== undefined && a.data !== '') { dados.data = a.data; mudou.push('data'); }
    if (a.formato !== undefined) { dados.formato = a.formato; mudou.push('formato'); }
    const textos = montarLaminas(a);
    if (textos) {
      const atuais = (t.slides || []).slice().sort((x, y) => (x.ordem || 0) - (y.ordem || 0));
      dados.slides = a.juntar_slides ? [...atuais, ...laminas(textos, atuais.length)] : laminas(textos);
      mudou.push('slides');
    }
    const mudouStatus = a.status !== undefined && a.status !== t.status;
    if (mudouStatus) {
      dados.status = a.status;
      dados.status_desde = Date.now();
      mudou.push('status');
    }
    if (!mudou.length) throw new ErroPortal('Nada para alterar: informe ao menos um campo.');

    const c = await obter(env, 'clients', t.cliente_id);
    const clienteNome = c ? c.nome_empresa : undefined;
    const ops = [{ tipo: 'mudar', colecao: 'tasks', id, dados, apagar }];
    const nomes = await nomesStatus(env);
    if (mudouStatus) {
      const pede = STATUS_DO_CLIENTE.includes(a.status);
      ops.push(
        notificacao({
          taskId: id,
          clientId: t.cliente_id,
          clientName: clienteNome,
          title: pede ? 'Conteúdo aguardando sua aprovação' : 'Status de Demanda Atualizado',
          message: pede
            ? `"${dados.nome || t.nome}" está pronta para ${a.status === 'aprovacao_copy' ? 'aprovar o texto' : 'a aprovação final'}.`
            : `A demanda "${dados.nome || t.nome}" avançou para ${nomes[a.status]}.`,
          type: pede ? 'approval_request' : 'task_updated',
          targetRoles: STATUS_INTERNOS.includes(a.status) ? ['admin', 'equipe'] : ['admin', 'equipe', 'cliente'],
          targetClientId: t.cliente_id,
          actionTab: pede ? 'aprovacao' : 'calendario',
        }),
        registro(s, {
          clientId: t.cliente_id,
          clientName: clienteNome,
          action: 'status_change',
          actionLabel: 'Mudança de Status',
          description: `Demanda "${dados.nome || t.nome}" avançou para o status "${nomes[a.status]}" (pelo Claude).`,
          taskId: id,
          taskName: dados.nome || t.nome,
        })
      );
    }
    // Com link público ativo, a cópia pública acompanha a edição.
    if (t.share_token) {
      const publicos = ['nome', 'formato', 'data', 'objetivo', 'legenda', 'link_drive', 'slides'];
      const copia = Object.fromEntries(Object.entries(dados).filter(([k]) => publicos.includes(k)));
      const apagarCopia = apagar.filter((k) => publicos.includes(k));
      if ((Object.keys(copia).length || apagarCopia.length) && (await obter(env, 'compartilhados', t.share_token))) {
        ops.push({ tipo: 'mudar', colecao: 'compartilhados', id: t.share_token, dados: { ...copia, atualizado_em: new Date().toISOString() }, apagar: apagarCopia });
      }
    }
    await gravar(env, ops);
    return { atualizada: true, campos: mudou, tarefa: { ...tarefaResumo({ ...t, ...dados }, nomes, null, hoje()), cliente: clienteNome } };
  },

  async comentar_tarefa(env, a) {
    const id = inteiro(a.tarefa_id, 'tarefa_id');
    const texto = String(a.texto || '').trim();
    if (!texto) throw new ErroPortal('Escreva o texto do comentário.');
    const t = await tarefaOuErro(env, id);
    const s = await entrar(env);
    const publico = a.publico === true;
    const comentario = { id: `c_${uuid()}`, autor_tipo: 'admin', autor_nome: s.nome, autor_uid: s.uid, texto, criado_em: agoraTexto(), ts: Date.now(), publico };
    if (publico) {
      const c = await obter(env, 'clients', t.cliente_id);
      await gravar(env, [
        { tipo: 'mudar', colecao: 'tasks', id, dados: {}, acrescentar: { comentarios: [comentario] } },
        notificacao({
          taskId: id,
          clientId: t.cliente_id,
          clientName: c ? c.nome_empresa : undefined,
          title: 'Novo comentário',
          message: `${s.nome} comentou em "${t.nome}": "${texto.slice(0, 60)}"`,
          type: 'comment_added',
          targetRoles: ['admin', 'equipe', 'cliente'],
          targetClientId: t.cliente_id,
          actionTab: 'calendario',
        }),
      ]);
    } else {
      await gravar(env, [{ tipo: 'novo', colecao: 'comentarios_internos', id: comentario.id, dados: { ...comentario, taskId: id, cliente_id: t.cliente_id } }]);
    }
    return { comentado: true, publico, tarefa: t.nome };
  },

  async criar_nota(env, a) {
    const texto = String(a.texto || '').trim().slice(0, 5000);
    if (!texto) throw new ErroPortal('Escreva o texto da nota.');
    if (a.cliente_id === undefined && a.equipe_id === undefined) throw new ErroPortal('Informe cliente_id e/ou equipe_id: para quem é a nota.');
    const s = await entrar(env);
    const clienteIds = a.cliente_id !== undefined ? [inteiro(a.cliente_id, 'cliente_id')] : [];
    const equipeIds = a.equipe_id !== undefined ? [inteiro(a.equipe_id, 'equipe_id')] : [];
    const c = clienteIds.length ? await clienteOuErro(env, clienteIds[0]) : null;
    if (equipeIds.length && !(await obter(env, 'team', equipeIds[0]))) throw new ErroPortal('Pessoa da equipe ' + equipeIds[0] + ' não encontrada. Use listar_equipe.');
    const id = `nota_${uuid()}`;
    const ops = [{ tipo: 'novo', colecao: 'notas', id, dados: { id, texto, autor_nome: s.nome, autor_uid: s.uid, cliente_ids: clienteIds, equipe_ids: equipeIds, criado_em: agoraTexto(), ts: Date.now() } }];
    if (c) {
      ops.push(notificacao({ clientId: c.id, clientName: c.nome_empresa, title: 'Nova nota da VIC Brands', message: texto.slice(0, 120), type: 'comment_added', targetRoles: ['cliente'], targetClientId: c.id, actionTab: 'dashboard' }));
    }
    await gravar(env, ops);
    return { criada: true, id, para_cliente: c ? c.nome_empresa : undefined, para_equipe: equipeIds[0] };
  },

  async criar_tarefa_equipe(env, a) {
    const titulo = String(a.titulo || '').trim();
    if (!titulo) throw new ErroPortal('Informe o título.');
    validarData(a.prazo, 'prazo');
    const s = await entrar(env);
    const equipeId = a.equipe_id !== undefined ? inteiro(a.equipe_id, 'equipe_id') : undefined;
    const clienteId = a.cliente_id !== undefined ? inteiro(a.cliente_id, 'cliente_id') : undefined;
    if (equipeId !== undefined && !(await obter(env, 'team', equipeId))) throw new ErroPortal('Pessoa da equipe ' + equipeId + ' não encontrada. Use listar_equipe.');
    if (clienteId !== undefined) await clienteOuErro(env, clienteId);
    const id = Date.now();
    const dados = {
      id,
      equipe_id: equipeId,
      cliente_id: clienteId,
      titulo,
      descricao: a.descricao ? String(a.descricao).trim() : undefined,
      prazo: a.prazo || undefined,
      status: 'pendente',
      autor_nome: s.nome,
      criado_em: hoje(),
    };
    await gravar(env, [{ tipo: 'novo', colecao: 'internal_tasks', id, dados }]);
    return { criada: true, id, titulo };
  },

  async criar_checklist(env, a) {
    const texto = String(a.texto || '').trim();
    if (!texto) throw new ErroPortal('Informe o texto da meta.');
    const s = await entrar(env);
    const clienteId = a.cliente_id !== undefined ? inteiro(a.cliente_id, 'cliente_id') : undefined;
    const equipeId = a.equipe_id !== undefined ? inteiro(a.equipe_id, 'equipe_id') : undefined;
    if (clienteId !== undefined) await clienteOuErro(env, clienteId);
    if (equipeId !== undefined && !(await obter(env, 'team', equipeId))) throw new ErroPortal('Pessoa da equipe ' + equipeId + ' não encontrada. Use listar_equipe.');
    const id = Date.now();
    const dados = { id, cliente_id: clienteId, equipe_id: equipeId, texto, descricao: a.descricao ? String(a.descricao).trim() : undefined, feito: false, autor_nome: s.nome, criado_em: hoje() };
    await gravar(env, [{ tipo: 'novo', colecao: 'goals', id, dados }]);
    return { criada: true, id, texto };
  },

  async marcar_checklist(env, a) {
    const id = inteiro(a.checklist_id, 'checklist_id');
    const m = await obter(env, 'goals', id);
    if (!m) throw new ErroPortal('Meta ' + id + ' não encontrada. Use listar_checklist.');
    const feito = a.feito !== false;
    await gravar(env, [feito ? { tipo: 'mudar', colecao: 'goals', id, dados: { feito: true, feito_em: agoraTexto() } } : { tipo: 'mudar', colecao: 'goals', id, dados: { feito: false }, apagar: ['feito_em'] }]);
    return { meta: m.texto, feito };
  },
};

/* ---------- Protocolo MCP (JSON-RPC sobre HTTP) ---------- */

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
const rpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

async function tratarMensagem(msg, env) {
  const { id, method, params } = msg;

  if (method === 'initialize') {
    const pedida = params && params.protocolVersion;
    return rpcResult(id, {
      protocolVersion: PROTOCOL_VERSIONS.includes(pedida) ? pedida : PROTOCOL_VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
      instructions:
        'Servidor do Portal de Clientes VIC Brands. Use listar_clientes primeiro para descobrir os IDs. ' +
        'Datas são enviadas como AAAA-MM-DD e mostradas como dd/mm/aaaa. ' +
        'Antes de qualquer ferramenta que cria ou altera dados, confirme com a usuária.',
    });
  }
  if (method === 'ping') return rpcResult(id, {});
  if (method === 'tools/list') return rpcResult(id, { tools: TOOLS });

  if (method === 'tools/call') {
    const nome = params && params.name;
    const args = (params && params.arguments) || {};
    if (!FERRAMENTAS[nome]) return rpcError(id, -32602, 'Ferramenta desconhecida: ' + nome);
    try {
      const dados = await FERRAMENTAS[nome](env, args);
      return rpcResult(id, { content: [{ type: 'text', text: JSON.stringify(dados, null, 2) }], isError: false });
    } catch (e) {
      const msgErro = e instanceof ErroPortal ? e.message : 'Erro inesperado: ' + (e && e.message);
      return rpcResult(id, { content: [{ type: 'text', text: 'Erro: ' + msgErro }], isError: true });
    }
  }

  if (method === 'resources/list') return rpcResult(id, { resources: [] });
  if (method === 'prompts/list') return rpcResult(id, { prompts: [] });
  return rpcError(id, -32601, 'Método não suportado: ' + method);
}

export default {
  async fetch(request, env) {
    // Caminho secreto: só responde na URL certa.
    const url = new URL(request.url);
    const caminho = url.pathname.replace(/\/+$/, '');
    const esperado = env.SECRET_PATH ? '/' + String(env.SECRET_PATH).replace(/^\/+/, '') : '';
    if (!esperado || caminho !== esperado) return new Response('Not found', { status: 404 });

    if (request.method === 'GET') return new Response('Method not allowed', { status: 405 }); // sem stream de eventos
    if (request.method === 'DELETE') return new Response(null, { status: 200 });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

    let corpo;
    try {
      corpo = await request.json();
    } catch {
      return json(rpcError(null, -32700, 'JSON inválido'), 400);
    }

    // Notificações (sem id) não recebem resposta.
    const ehNotificacao = (m) => m && typeof m === 'object' && !('id' in m) && typeof m.method === 'string';
    if (Array.isArray(corpo)) {
      const respostas = [];
      for (const msg of corpo) if (!ehNotificacao(msg)) respostas.push(await tratarMensagem(msg, env));
      return respostas.length ? json(respostas) : new Response(null, { status: 202 });
    }
    if (ehNotificacao(corpo)) return new Response(null, { status: 202 });
    return json(await tratarMensagem(corpo, env));
  },
};

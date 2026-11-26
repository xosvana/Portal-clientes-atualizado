import type React from 'react';

export type UserRole = 'admin' | 'equipe' | 'cliente';

export interface Client {
  id: number;
  nome_empresa: string;
  usuario: string;
  ativo: boolean;
  etapa_workflow: 'planejamento' | 'calendario' | 'aprovacao_copy' | 'captacao' | 'desenvolvimento' | 'aprovacao_final' | 'programacao';
  plano: 'start' | 'thunder' | 'rocket' | 'branding' | 'personalizado' | ''; // '' = sem plano
  briefing_tipo?: 'posicionamento' | 'redes';
  liberado: boolean;
  contato?: string;
  uid?: string; // conta de login do cliente (Firebase Authentication)
  grupo_whatsapp?: string; // grupo do WhatsApp do cliente (id "...@g.us"): recebe os avisos de marcação públicos
}

/** Grupo do WhatsApp da agência (lista atualizada pelo robô de avisos em whatsapp/grupos). */
export interface GrupoWhatsapp {
  id: string;
  nome: string;
}

export type TaskFormat = 'story' | 'post' | 'carrossel' | 'video' | 'campanha' | 'captacao' | 'midia_offline';

export type TaskStatus =
  | 'banco_de_ideias'
  | 'tarefa'
  | 'audiovisual'
  | 'correcao_audiovisual'
  | 'copy'
  | 'aprovacao_copy'
  | 'correcao_copy'
  | 'design'
  | 'em_andamento'
  | 'correcao_design'
  | 'aprovacao_final'
  | 'programar'
  | 'programado'
  | 'concluido';

export interface TaskSlide {
  id: string;
  ordem: number;
  texto?: string;
  imagem?: string;
  imagem_nome?: string;
}

/** Pessoa marcada com @ (recebe aviso no portal e, se tiver número, no WhatsApp). */
export interface Mencao {
  uid: string;
  nome: string;
  tipo: UserRole;
}

export interface TaskComment {
  id: string;
  mencoes?: Mencao[];
  autor_tipo: 'admin' | 'equipe' | 'cliente';
  autor_nome: string;
  autor_uid?: string;
  texto: string;
  criado_em: string;
  ts?: number; // momento da criação (ms), usado para ordenar
  publico: boolean;
  imagem?: string; // (comentários antigos) uma imagem dentro do próprio comentário
  imagens?: string[]; // ids das imagens anexadas, cada uma guardada à parte em "midias"
  // Nos comentários guardados em coleções próprias ("comentarios_internos", "jornada_comentarios").
  taskId?: number;
  stepId?: number;
  cliente_id?: number;
}

/** Imagem anexada a um comentário, guardada num documento próprio (assim não há limite de quantidade). */
export interface Midia {
  id: string;
  cliente_id: number;
  taskId: number;
  publico: boolean; // false = de comentário interno (o cliente não vê)
  url: string; // data URL comprimida
  autor_uid?: string;
  ts: number;
}

export interface UploadedAttachment {
  id: string;
  nome: string;
  url: string;
  tamanho?: number;
  tipo_mime?: string;
  criado_em?: string;
  // Quem enviou (nome e papel) e quando (ms) — anexos antigos podem não ter.
  autor_nome?: string;
  autor_tipo?: UserRole;
  ts?: number;
}

// Perfil em /users/{uid}. A senha fica só no Firebase Authentication.
export interface UserAccount {
  id?: string; // uid do Firebase Authentication
  usuario: string;
  nome: string;
  role: UserRole;
  cliente_id?: number;
  equipe_id?: number;
  cargo?: string;
  ativo?: boolean;
  whatsapp?: string; // número para avisos de marcação (@)
}

export interface Task {
  id: number;
  cliente_id: number;
  nome: string;
  descricao?: string;
  conteudo?: string;
  objetivo?: string;
  legenda?: string;
  previsao_entrega?: string;
  formato: TaskFormat;
  status: TaskStatus;
  data: string; // YYYY-MM-DD
  link_drive?: string;
  origem: 'admin' | 'cliente';
  slides: TaskSlide[];
  comentarios: TaskComment[];
  arquivos?: UploadedAttachment[];
  criado_em: string;
  share_token?: string; // link público ativo (coleção "compartilhados")
  status_desde?: number; // quando entrou no status atual (ms) — para "há quantos dias"
  calendarios?: number[]; // ids dos calendários do cliente em que a demanda está (pode estar em vários)
}

/** Campos já preenchidos ao abrir uma demanda nova (ex.: clicando num dia ou numa coluna do Kanban). */
export interface NovaDemandaDefaults {
  cliente_id?: number;
  data?: string;
  status?: TaskStatus;
  calendarios?: number[];
}

/** Login e senha do cliente, visíveis só para a administração (coleção "credenciais", id = cliente). */
export interface Credencial {
  cliente_id?: number; // credencial de cliente (id do documento = cliente)
  uid?: string; // credencial de equipe/administração (id do documento = usr_<uid>)
  tipo?: 'equipe' | 'admin';
  nome?: string;
  usuario: string;
  senha: string;
  atualizado_em: string;
}

// Calendário de um cliente (ex.: "Institucional", "Black Friday"). Coleção "calendarios".
export interface Calendario {
  id: number;
  cliente_id: number;
  nome: string;
  ordem: number;
}

// Cópia pública de uma demanda, lida sem login pelo link /d/{token}. Nunca inclui comentários.
export interface DemandaCompartilhada {
  token: string;
  taskId: number;
  cliente_id: number;
  cliente_nome: string;
  nome: string;
  formato: TaskFormat;
  data: string;
  objetivo?: string;
  legenda?: string;
  link_drive?: string;
  slides: TaskSlide[];
  arquivos: UploadedAttachment[];
  atualizado_em: string;
}

export interface ClientRequest {
  id: number;
  cliente_id: number;
  nome: string;
  formato: TaskFormat;
  descricao: string;
  previsao_entrega?: string;
  status: 'tarefa' | 'triagem' | 'em_producao' | 'concluida' | 'cancelada';
  data: string;
  arquivos?: UploadedAttachment[];
  comentarios?: TaskComment[];
  criado_em: string;
}

export type AuditActionType =
  | 'approval'
  | 'rejection'
  | 'status_change'
  | 'file_upload'
  | 'task_create'
  | 'request_create'
  | 'workflow_change'
  | 'comment'
  | 'edicao' // mudança de data, nome, formato etc. de uma demanda
  | 'recado' // post-its do mural
  | 'configuracao'; // ajustes da agência (ex.: quem faz cada etapa)

export interface AuditLogEntry {
  id: string;
  clientId?: number;
  clientName?: string;
  action: AuditActionType;
  actionLabel: string;
  description: string;
  actorName: string;
  actorRole: UserRole;
  taskId?: number;
  taskName?: string;
  timestamp: string; // ISO string
}

export interface TeamMember {
  id: number;
  nome: string;
  usuario: string;
  cargo: string;
  ativo: boolean;
  clientes_ids: number[];
  uid?: string; // conta de login (Firebase Authentication)
  promovido_admin?: boolean; // virou administrador(a): fica guardado (com os clientes) para se voltar à equipe
}

// Relatório mensal publicado para um cliente (coleção "relatorios").
export interface Relatorio {
  id: string;
  cliente_id: number;
  mes: string; // AAAA-MM
  titulo: string;
  tipo: 'link' | 'arquivo';
  url: string;
  criado_em: string;
  ts: number;
}

// Recado da administração para clientes e/ou pessoas da equipe (coleção "notas").
export interface Nota {
  id: string;
  texto: string;
  autor_nome: string;
  autor_uid?: string;
  cliente_ids: number[];
  equipe_ids: number[];
  mencoes?: Mencao[];
  criado_em: string;
  ts: number;
}

export interface InternalTask {
  id: number;
  equipe_id?: number;
  cliente_id?: number;
  titulo: string;
  descricao?: string;
  prazo?: string;
  status: 'pendente' | 'fazendo' | 'concluida';
  autor_nome: string;
  criado_em: string;
}

/** Tipo de entrega de um bloco da agenda: vira o ícone (câmera, paleta, navegador). */
export type AgendaTipo = 'video' | 'design' | 'site';
export type AgendaCategoria = 'cliente' | 'pessoal' | 'saude' | 'pausa' | 'folga';

/**
 * Bloco da agenda pessoal (coleção "agenda"). Cada pessoa da agência tem a sua (dono_uid);
 * a administração vê e organiza a de todo mundo. Sem horário (inicio vazio) = lembrete do dia.
 */
export interface AgendaBloco {
  id: string;
  dono_uid: string;
  data: string; // AAAA-MM-DD
  inicio?: string; // HH:MM
  fim?: string; // HH:MM
  titulo: string;
  categoria: AgendaCategoria;
  cliente_id?: number;
  tipo?: AgendaTipo;
  quantidade?: number; // "7 stories": mostra o tempo médio de cada peça
  destaque?: boolean;
  /** Compromisso de cliente que não anda com o ritmo do dia (reunião, captação). */
  fixo?: boolean;
  feito: boolean;
  interna_id?: number; // demanda interna agendada neste bloco
  criado_por: string;
  ts: number;
}

export interface ChecklistGoal {
  id: number;
  cliente_id?: number;
  equipe_id?: number;
  texto: string;
  descricao?: string;
  feito: boolean;
  autor_nome: string;
  criado_em: string;
}

export type NotificationType =
  | 'approval_request'
  | 'approval_approved'
  | 'approval_confirmed'
  | 'approval_rejected'
  | 'adjustment_requested'
  | 'task_created'
  | 'task_updated'
  | 'comment_added'
  | 'request_received';

export interface AppNotification {
  id: string;
  taskId?: number;
  clientId?: number;
  clientName?: string;
  title: string;
  message: string;
  type: NotificationType;
  targetRoles: UserRole[];
  targetClientId?: number;
  targetUids?: string[]; // aviso pessoal (ex.: marcação com @): só essas pessoas recebem
  createdAt: string;
  ts?: number; // momento da criação (ms), para ordenar
  // Calculado por pessoa a partir de readBy (não é gravado no banco).
  read: boolean;
  readBy?: string[];
  dismissedBy?: string[];
  actionTab?: string;
}

// Cada arquivo da jornada é um documento em "jornada_arquivos" (o cliente só recebe os públicos).
export interface JornadaArquivo {
  id?: string;
  stepId?: number;
  cliente_id?: number;
  nome: string;
  url: string;
  publico: boolean;
  tipo?: 'link' | 'arquivo';
  criado_em?: string;
  ts?: number;
  autor_nome?: string; // quem enviou
  autor_uid?: string; // conta de quem enviou (o cliente só apaga os que ele mesmo enviou)
  campo?: string; // pergunta do briefing à qual o arquivo foi anexado (ex.: "b11_identidade_visual")
}

export interface JornadaStep {
  id: number;
  cliente_id: number;
  sessao: 'onboarding' | 'branding' | 'docs';
  passo: string;
  titulo: string;
  descricao?: string;
  status: 'pendente' | 'andamento' | 'concluido';
  arquivos: JornadaArquivo[];
  link?: string;
  briefing_respostas?: Record<string, any>;
  briefing_rascunho?: boolean;
  comentarios?: TaskComment[]; // da coleção "jornada_comentarios" (montado no app)
}

export const WORKFLOW_STAGES = [
  { key: 'planejamento', label: 'Planejamento', num: 1 },
  { key: 'calendario', label: 'Calendário Editorial', num: 2 },
  { key: 'aprovacao_copy', label: 'Aprovação Copy', num: 3 },
  { key: 'captacao', label: 'Captação', num: 4 },
  { key: 'desenvolvimento', label: 'Desenvolvimento', num: 5 },
  { key: 'aprovacao_final', label: 'Aprovação Final', num: 6 },
  { key: 'programacao', label: 'Programação', num: 7 },
] as const;

export const FORMAT_LABELS: Record<TaskFormat, string> = {
  story: 'Story',
  post: 'Post',
  carrossel: 'Carrossel',
  video: 'Vídeo',
  campanha: 'Campanha',
  captacao: 'Captação',
  midia_offline: 'Mídia Offline',
};

export const STATUS_META: Record<TaskStatus, { label: string; color: string; bgClass: string; isClientVisible: boolean }> = {
  banco_de_ideias: { label: 'Banco de Ideias', color: '#00a99d', bgClass: 'bg-[#00a99d]', isClientVisible: false },
  tarefa: { label: 'Tarefa (Triagem)', color: '#ba327f', bgClass: 'bg-[#ba327f]', isClientVisible: false },
  audiovisual: { label: 'Audiovisual', color: '#7b3fe4', bgClass: 'bg-[#7b3fe4]', isClientVisible: true },
  correcao_audiovisual: { label: 'Correção Audiovisual', color: '#e8652b', bgClass: 'bg-[#e8652b]', isClientVisible: true },
  copy: { label: 'Copy', color: '#8a8a8a', bgClass: 'bg-[#8a8a8a]', isClientVisible: true },
  aprovacao_copy: { label: 'Aprovação Copy', color: '#e0a800', bgClass: 'bg-[#e0a800]', isClientVisible: true },
  correcao_copy: { label: 'Correção Copy', color: '#e8652b', bgClass: 'bg-[#e8652b]', isClientVisible: true },
  design: { label: 'Design', color: '#0025ff', bgClass: 'bg-[#0025ff]', isClientVisible: true },
  em_andamento: { label: 'Em Andamento', color: '#1a9bd7', bgClass: 'bg-[#1a9bd7]', isClientVisible: true },
  correcao_design: { label: 'Correção Design', color: '#e8652b', bgClass: 'bg-[#e8652b]', isClientVisible: true },
  aprovacao_final: { label: 'Aprovação Final', color: '#c9b400', bgClass: 'bg-[#c9b400]', isClientVisible: true },
  programar: { label: 'Programar', color: '#5b9c2f', bgClass: 'bg-[#5b9c2f]', isClientVisible: true },
  programado: { label: 'Programado', color: '#1d1d1b', bgClass: 'bg-[#1d1d1b]', isClientVisible: true },
  concluido: { label: 'Concluído', color: '#3e8e41', bgClass: 'bg-[#3e8e41]', isClientVisible: true },
};

/** Ordem do fluxo (colunas do Kanban, listas de status). */
export const ORDEM_STATUS: TaskStatus[] = [
  'banco_de_ideias',
  'tarefa',
  'audiovisual',
  'correcao_audiovisual',
  'copy',
  'aprovacao_copy',
  'correcao_copy',
  'design',
  'em_andamento',
  'correcao_design',
  'aprovacao_final',
  'programar',
  'programado',
  'concluido',
];

/**
 * Status que nunca contam como atrasados: já programado/concluído, ideias e triagem (ainda não
 * entraram na produção) e o que está esperando o cliente aprovar.
 */
export const STATUS_SEM_ATRASO: TaskStatus[] = [
  'programado',
  'concluido',
  'banco_de_ideias',
  'tarefa',
  'aprovacao_copy',
  'aprovacao_final',
];

/** A demanda está atrasada? (data já passou e depende da agência). hoje = AAAA-MM-DD local. */
export const estaAtrasada = (t: { data: string; status: TaskStatus }, hoje: string) =>
  !!t.data && t.data < hoje && !STATUS_SEM_ATRASO.includes(t.status);

/** Status em que a bola está com o cliente: o card fica todo pintado num tom pastel da cor do status. */
export const STATUS_DO_CLIENTE: TaskStatus[] = ['aprovacao_copy', 'aprovacao_final'];

// Nomes e cores padrão (a administração pode trocar; a troca fica em config/status no banco).
export const STATUS_PADRAO: Record<TaskStatus, { label: string; color: string }> = Object.fromEntries(
  Object.entries(STATUS_META).map(([k, v]) => [k, { label: v.label, color: v.color }])
) as Record<TaskStatus, { label: string; color: string }>;

export interface ConfigStatus {
  nomes?: Partial<Record<TaskStatus, string>>;
  cores?: Partial<Record<TaskStatus, string>>;
}

/** Aplica nomes/cores personalizados sobre o padrão (o STATUS_META é usado no app inteiro). */
export const aplicarConfigStatus = (cfg?: ConfigStatus | null) => {
  (Object.keys(STATUS_PADRAO) as TaskStatus[]).forEach((k) => {
    const nome = cfg?.nomes?.[k]?.trim();
    const cor = cfg?.cores?.[k];
    STATUS_META[k].label = nome || STATUS_PADRAO[k].label;
    STATUS_META[k].color = cor && /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : STATUS_PADRAO[k].color;
    STATUS_META[k].bgClass = `bg-[${STATUS_META[k].color}]`;
  });
};

/** Cor de texto legível sobre a cor dada (preto em cores claras, branco nas escuras). */
export const corTexto = (hex: string) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return '#ffffff';
  const [r, g, b] = [m[1], m[2], m[3]].map((c) => parseInt(c, 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.6 ? '#1d1d1b' : '#ffffff';
};

/** Etiqueta (pílula) pintada na cor do status, com texto legível. */
export const estiloEtiquetaStatus = (status: TaskStatus): React.CSSProperties => {
  const cor = (STATUS_META[status] || STATUS_META.tarefa).color;
  return { backgroundColor: cor, color: corTexto(cor) };
};

/** Mistura a cor com branco (0..1 = quanto de branco): tom pastel. */
export const corPastel = (hex: string, branco = 0.75) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return '#f5f5f5';
  const mix = (c: string) => Math.round(parseInt(c, 16) + (255 - parseInt(c, 16)) * branco);
  return `rgb(${mix(m[1])}, ${mix(m[2])}, ${mix(m[3])})`;
};

/** Estilo do card de uma demanda: borda na cor do status; se depende do cliente, todo pintado em pastel. */
export const estiloCardStatus = (status: TaskStatus, borda: 'esquerda' | 'toda' = 'esquerda'): React.CSSProperties => {
  const cor = (STATUS_META[status] || STATUS_META.tarefa).color;
  const doCliente = STATUS_DO_CLIENTE.includes(status);
  return {
    ...(borda === 'esquerda' ? { borderLeftWidth: '4px', borderLeftColor: cor } : { borderColor: cor }),
    backgroundColor: doCliente ? corPastel(cor) : '#ffffff',
    ...(doCliente ? { borderColor: cor } : {}),
  };
};

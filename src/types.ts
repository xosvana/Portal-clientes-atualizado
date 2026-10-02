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
}

export type TaskFormat = 'story' | 'post' | 'carrossel' | 'video' | 'campanha' | 'captacao' | 'midia_offline';

export type TaskStatus =
  | 'banco_de_ideias'
  | 'tarefa'
  | 'audiovisual'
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

export interface TaskComment {
  id: string;
  autor_tipo: 'admin' | 'equipe' | 'cliente';
  autor_nome: string;
  autor_uid?: string;
  texto: string;
  criado_em: string;
  ts?: number; // momento da criação (ms), usado para ordenar
  publico: boolean;
  imagem?: string; // data URL comprimida anexada ao comentário (ex.: o cliente mostrando um ajuste)
  // Nos comentários guardados em coleções próprias ("comentarios_internos", "jornada_comentarios").
  taskId?: number;
  stepId?: number;
  cliente_id?: number;
}

export interface UploadedAttachment {
  id: string;
  nome: string;
  url: string;
  tamanho?: number;
  tipo_mime?: string;
  criado_em?: string;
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
  | 'comment';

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
  createdAt: string;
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

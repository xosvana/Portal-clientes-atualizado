import type { Task, TaskFormat, TaskStatus, TeamMember } from '../types';

/**
 * Fila automática da Agenda: as demandas do Calendário que estão com a agência entram em ordem
 * de data e são encaixadas nos horários livres do expediente, a partir de agora. Quando uma
 * demanda sai da fila (muda para aprovação, programado...), as próximas sobem sozinhas, porque
 * o encaixe é recalculado a cada mudança.
 */

/** Status em que a demanda depende de alguém da agência produzir algo. */
export const STATUS_NA_FILA: TaskStatus[] = [
  'audiovisual',
  'correcao_audiovisual',
  'copy',
  'correcao_copy',
  'design',
  'em_andamento',
  'correcao_design',
  'programar',
];

// Tempo estimado de produção por formato, definido pela equipe (a demanda não tem campo de duração).
// Campanha ocupa um dia inteiro de expediente (null = calcular pelo expediente).
const MINUTOS_FORMATO: Record<TaskFormat, number | null> = {
  story: 40,
  post: 90,
  carrossel: 120,
  video: 90,
  midia_offline: 90,
  captacao: 240,
  campanha: null,
};

/** Minutos estimados para a etapa em que a demanda está. */
export const minutosEstimados = (t: Pick<Task, 'formato' | 'status'>, expediente: Expediente = EXPEDIENTE_PADRAO): number => {
  // Etapas curtas valem para qualquer formato.
  if (t.status === 'programar') return 15;
  if (t.status === 'correcao_audiovisual') return 60;
  if (t.status === 'copy' || t.status === 'correcao_copy' || t.status === 'correcao_design') return 30;
  const m = MINUTOS_FORMATO[t.formato];
  if (m === null) return Math.max(60, hhmmParaMin(expediente.fim) - hhmmParaMin(expediente.inicio));
  return m ?? 60;
};

/**
 * Quem faz cada etapa. Cada etapa da fila pertence a uma função; a administração escolhe, na
 * Agenda, quem faz cada função (documento config/agenda_responsaveis, lista de uids).
 * Design: só a designer vinculada ao cliente da demanda recebe (se houver duas, as duas recebem).
 */
export type FuncaoAgenda = 'audiovisual' | 'copy' | 'design' | 'programar';
export const FUNCAO_DO_STATUS: Partial<Record<TaskStatus, FuncaoAgenda>> = {
  audiovisual: 'audiovisual',
  correcao_audiovisual: 'audiovisual',
  copy: 'copy',
  correcao_copy: 'copy',
  design: 'design',
  em_andamento: 'design',
  correcao_design: 'design',
  programar: 'programar',
};
export const FUNCOES_AGENDA: { id: FuncaoAgenda; nome: string; etapas: string }[] = [
  { id: 'audiovisual', nome: 'Audiovisual', etapas: 'Audiovisual e Correção Audiovisual' },
  { id: 'copy', nome: 'Copy', etapas: 'Copy e Correção Copy' },
  { id: 'design', nome: 'Design', etapas: 'Design, Em Andamento e Correção Design (só dos clientes vinculados a ela)' },
  { id: 'programar', nome: 'Programar', etapas: 'Programar' },
];
export type ResponsaveisAgenda = Partial<Record<FuncaoAgenda, string[]>>;

/** Alguém já foi escolhido para alguma função? Sem isso, a fila mostra tudo o que a pessoa vê. */
export const responsaveisDefinidos = (r: ResponsaveisAgenda): boolean =>
  Object.values(r).some((l) => Array.isArray(l) && l.length > 0);

/** A demanda cai na agenda desta pessoa? */
export const demandaEhDe = (
  t: Pick<Task, 'status' | 'cliente_id'>,
  uid: string,
  r: ResponsaveisAgenda,
  team: Pick<TeamMember, 'uid' | 'clientes_ids'>[]
): boolean => {
  const funcao = FUNCAO_DO_STATUS[t.status];
  if (!funcao || !uid || !(r[funcao] || []).includes(uid)) return false;
  if (funcao !== 'design') return true;
  const membro = team.find((m) => m.uid === uid);
  return !!membro && membro.clientes_ids.includes(t.cliente_id);
};

/** Demandas da fila, em ordem cronológica (data, depois a mais antiga cadastrada). */
export const filaDeDemandas = (tasks: Task[]): Task[] =>
  tasks
    .filter((t) => STATUS_NA_FILA.includes(t.status) && !!t.data)
    .sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);

export interface Expediente {
  inicio: string; // HH:MM
  fim: string; // HH:MM
  dias: number[]; // 0 = domingo
}
export const EXPEDIENTE_PADRAO: Expediente = { inicio: '09:00', fim: '19:00', dias: [1, 2, 3, 4, 5] };

export interface Intervalo {
  ini: number; // minutos desde 0h
  fim: number;
}
export interface Encaixe {
  task: Task;
  data: string;
  ini: number;
  fim: number;
  parte: number;
  partes: number;
}

export const hhmmParaMin = (h?: string) => {
  if (!h) return 0;
  const [hh, mm] = h.split(':').map(Number);
  return hh * 60 + (mm || 0);
};

const MENOR_PEDACO = 15;

/**
 * Encaixa a fila nos buracos do expediente.
 * - datas: dias candidatos em ordem (AAAA-MM-DD);
 * - ocupado: compromissos fixos de cada dia (blocos da agenda, eventos do Google);
 * - agora: dia e minuto atuais; o dia de hoje só é preenchido daqui para a frente;
 * - diaLivre: feriados e folgas, em que nada é encaixado.
 * Uma demanda maior que o buraco continua no próximo buraco livre (parte 1/2, 2/2...).
 */
export const encaixarFila = (
  fila: Task[],
  datas: string[],
  ocupado: (data: string) => Intervalo[],
  expediente: Expediente,
  agora: { data: string; min: number },
  diaLivre: (data: string) => boolean = () => false
): { encaixes: Encaixe[]; semEspaco: Task[] } => {
  const ini = hhmmParaMin(expediente.inicio);
  const fim = hhmmParaMin(expediente.fim);
  const buracos: { data: string; ini: number; fim: number }[] = [];

  for (const data of datas) {
    if (data < agora.data) continue;
    const [a, m, d] = data.split('-').map(Number);
    if (!expediente.dias.includes(new Date(a, m - 1, d).getDay())) continue;
    if (diaLivre(data)) continue;
    let comeco = ini;
    if (data === agora.data) comeco = Math.max(ini, Math.ceil(agora.min / MENOR_PEDACO) * MENOR_PEDACO);
    const fixos = ocupado(data)
      .filter((o) => o.fim > comeco && o.ini < fim)
      .sort((x, y) => x.ini - y.ini);
    let cursor = comeco;
    for (const o of fixos) {
      if (o.ini > cursor) buracos.push({ data, ini: cursor, fim: Math.min(o.ini, fim) });
      cursor = Math.max(cursor, o.fim);
    }
    if (cursor < fim) buracos.push({ data, ini: cursor, fim });
  }

  const encaixes: Encaixe[] = [];
  const semEspaco: Task[] = [];
  let b = 0;
  for (const task of fila) {
    let falta = minutosEstimados(task, expediente);
    const pedacos: Omit<Encaixe, 'parte' | 'partes'>[] = [];
    while (falta > 0 && b < buracos.length) {
      const buraco = buracos[b];
      const livre = buraco.fim - buraco.ini;
      // Pedaço pequeno demais (e a demanda não cabe inteira nele): pula para o próximo buraco.
      if (livre < Math.min(MENOR_PEDACO, falta)) {
        b++;
        continue;
      }
      const usa = Math.min(falta, livre);
      pedacos.push({ task, data: buraco.data, ini: buraco.ini, fim: buraco.ini + usa });
      buraco.ini += usa;
      falta -= usa;
      if (buraco.ini >= buraco.fim) b++;
    }
    if (falta > 0) semEspaco.push(task);
    pedacos.forEach((p, i) => encaixes.push({ ...p, parte: i + 1, partes: pedacos.length }));
  }
  return { encaixes, semEspaco };
};

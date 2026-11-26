import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  UserRole,
  Client,
  Task,
  TaskStatus,
  TaskFormat,
  TeamMember,
  InternalTask,
  ChecklistGoal,
  JornadaStep,
  AppNotification,
  UserAccount,
  UploadedAttachment,
  ClientRequest,
  AuditLogEntry,
  TaskComment,
  JornadaArquivo,
  Nota,
  Relatorio,
  DemandaCompartilhada,
  Calendario,
  Credencial,
  ConfigStatus,
  Mencao,
  Midia,
  GrupoWhatsapp,
  STATUS_META,
  aplicarConfigStatus,
} from '../types';
import { etapasFaltando, ordenarEtapas } from '../data/jornadaCatalogo';
import { LINK_DRIVE_DICA } from '../utils/fileUpload';
import { agoraTexto, formatarData, hojeLocal } from '../utils/datas';
import {
  db,
  auth,
  usuarioToEmail,
  normalizeUsuario,
  createLoginAccountEmail,
  emailDoLogin,
  LOGIN_EMAIL_DOMAIN,
  authErrorMessage,
  BOOTSTRAP_ADMIN_USER,
  MIN_SENHA,
} from '../firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  terminate,
  clearIndexedDbPersistence,
  arrayUnion,
  arrayRemove,
  deleteField,
  Query,
  QueryConstraint,
  DocumentReference,
} from 'firebase/firestore';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
} from 'firebase/auth';

// Error Handler conforming to Firebase Skill guidelines
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  // Gravação recusada: avisa na tela (o App mostra o aviso). Leituras falhas ficam só no console.
  if (operationType !== OperationType.LIST && operationType !== OperationType.GET) {
    const negado = /permission|insufficient/i.test(errInfo.error);
    avisarErro(
      negado
        ? 'Você não tem permissão para essa ação. A alteração não foi salva.'
        : 'Não foi possível salvar. Confira a internet e tente de novo.'
    );
  }
}

/** Aviso de erro para a tela (ouvido pelo App em "portal:erro"). */
export const avisarErro = (mensagem: string) => {
  try {
    window.dispatchEvent(new CustomEvent('portal:erro', { detail: mensagem }));
  } catch {
    // sem window (testes): ignora
  }
};

export interface LoginResult {
  ok: boolean;
  message?: string;
}

interface AppContextType {
  authReady: boolean;
  isAuthenticated: boolean;
  currentUser: UserAccount | null;
  login: (usuario: string, senha: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  role: UserRole;
  activeClientId: number;
  setActiveClientId: (id: number) => void;
  activeTeamMemberId: number;
  setActiveTeamMemberId: (id: number) => void;
  currentTeamMember: TeamMember | undefined;
  clients: Client[];
  visibleClients: Client[];
  tasks: Task[];
  visibleTasks: Task[];
  requests: ClientRequest[];
  visibleRequests: ClientRequest[];
  team: TeamMember[];
  internalTasks: InternalTask[];
  goals: ChecklistGoal[];
  jornada: JornadaStep[];
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  userNotifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  logAuditAction: (data: Omit<AuditLogEntry, 'id' | 'timestamp'>) => Promise<void>;
  currentClient: Client | undefined;
  activeStaffName: string;
  canCreateTask: boolean;
  canDeleteTask: boolean;
  canEditFullTask: boolean;
  canEditTaskStatusAndDrive: boolean;
  canViewInternalComments: boolean;
  canEditWorkflow: boolean;
  updateWorkflowStage: (clientId: number, stage: Client['etapa_workflow']) => Promise<void>;
  updateTaskStatus: (taskId: number, newStatus: TaskStatus) => Promise<void>;
  updateTaskDate: (taskId: number, newDate: string) => Promise<void>;
  approveTask: (taskId: number, feedback?: string) => Promise<void>;
  rejectTask: (taskId: number, feedback: string, tipo?: 'ajustes' | 'reprovar') => Promise<void>;
  createTask: (task: Omit<Task, 'id' | 'criado_em'>) => Promise<Task>;
  updateTask: (taskId: number, updates: Partial<Task>) => Promise<boolean>;
  deleteTask: (taskId: number) => Promise<void>;
  // Ações em lote (várias demandas de uma vez)
  bulkUpdateStatus: (ids: number[], status: TaskStatus) => Promise<void>;
  bulkMoveDate: (ids: number[], data: string) => Promise<void>;
  bulkDelete: (ids: number[]) => Promise<void>;
  bulkSetCalendario: (ids: number[], calendarioId: number, incluir: boolean) => Promise<void>;
  // Calendários dos clientes
  calendarios: Calendario[];
  createCalendario: (clienteId: number, nome: string) => Promise<void>;
  renameCalendario: (id: number, nome: string) => Promise<void>;
  deleteCalendario: (id: number) => Promise<void>;
  setTaskCalendarios: (taskId: number, ids: number[]) => Promise<void>;
  // Nomes e cores dos status (configuráveis pela administração)
  /** Logins e senhas dos clientes (só a administração recebe). */
  credenciais: Credencial[];
  configStatus: ConfigStatus;
  saveConfigStatus: (cfg: ConfigStatus) => Promise<void>;
  createClientRequest: (data: {
    clientId: number;
    nome: string;
    formato: TaskFormat;
    descricao: string;
    previsao_entrega?: string;
    arquivos?: UploadedAttachment[];
    imagens?: string[];
  }) => Promise<Task | undefined>;
  /** imagens: data URLs comprimidas; cada uma vira um documento em "midias" (quantas quiser). */
  addComment: (taskId: number, texto: string, isPublic?: boolean, imagens?: string[], mencoes?: Mencao[]) => Promise<void>;
  /** Imagens dos comentários de uma demanda (id → data URL). */
  carregarMidias: (taskId: number, clienteId: number) => Promise<Record<string, string>>;
  addTaskAttachment: (taskId: number, file: UploadedAttachment) => Promise<void>;
  removeTaskAttachment: (taskId: number, attachmentId: string) => Promise<void>;
  toggleGoal: (goalId: number) => Promise<void>;
  createGoal: (texto: string, descricao?: string, clientId?: number) => Promise<void>;
  updateInternalTaskStatus: (id: number, status: 'pendente' | 'fazendo' | 'concluida') => Promise<void>;
  createInternalTask: (data: {
    equipe_id?: number;
    cliente_id?: number;
    titulo: string;
    descricao?: string;
    prazo?: string;
  }) => Promise<void>;
  updateJornadaStatus: (stepId: number, status: 'pendente' | 'andamento' | 'concluido') => Promise<void>;
  toggleClientLiberado: (clientId: number) => Promise<void>;
  addJornadaFile: (
    stepId: number,
    file: { nome: string; url: string; publico: boolean; tipo?: 'link' | 'arquivo'; campo?: string }
  ) => Promise<void>;
  deleteJornadaFile: (stepId: number, fileIndex: number) => Promise<void>;
  toggleJornadaFilePublic: (stepId: number, fileIndex: number) => Promise<void>;
  updateJornadaBriefing: (
    stepId: number,
    respostas: Record<string, any>,
    isFinalSubmit?: boolean
  ) => Promise<void>;
  createClient: (client: Omit<Client, 'id'>, senha: string) => Promise<Client>;
  updateTeamMemberClients: (memberId: number, clientIds: number[]) => Promise<void>;
  createTeamMember: (data: Omit<TeamMember, 'id'>, senha: string) => Promise<TeamMember>;
  updateClientInfo: (
    clientId: number,
    data: Partial<Pick<Client, 'nome_empresa' | 'plano' | 'briefing_tipo' | 'contato' | 'grupo_whatsapp'>>
  ) => Promise<void>;
  /** Grupos do WhatsApp da agência (só a administração recebe). */
  gruposWhatsapp: GrupoWhatsapp[];
  setClientAtivo: (clientId: number, ativo: boolean) => Promise<void>;
  deleteClient: (clientId: number) => Promise<void>;
  updateTeamMemberInfo: (memberId: number, data: Partial<Pick<TeamMember, 'nome' | 'cargo'>>) => Promise<void>;
  setTeamMemberAtivo: (memberId: number, ativo: boolean) => Promise<void>;
  deleteTeamMember: (memberId: number) => Promise<void>;
  changeOwnPassword: (senhaAtual: string, novaSenha: string) => Promise<LoginResult>;
  /** Administração: troca o login e/ou define uma senha nova para um cliente ou alguém da equipe. */
  changeAccess: (tipo: 'cliente' | 'equipe' | 'admin', idOuUid: number | string, novoUsuario: string, novaSenha: string) => Promise<void>;
  /** Administradores (perfis com papel admin); só a administração recebe. */
  administradores: UserAccount[];
  /** Perfis de todos (só a agência recebe): para marcar pessoas com @ e guardar o WhatsApp. */
  usuarios: UserAccount[];
  /** Quem pode ser marcado com @. cliente: só o cliente da demanda/etapa; 'todos': todos os clientes; sem: nenhum. */
  pessoasMarcaveis: (clientes: number | 'todos' | null) => Mencao[];
  /** Avisa quem foi marcado com @ (sininho e WhatsApp). */
  avisarMencoes: (
    mencoes: Mencao[],
    ctx: { onde: string; texto: string; publico: boolean; taskId?: number; clienteId?: number; actionTab: string }
  ) => Promise<void>;
  setWhatsapp: (uid: string, numero: string) => Promise<void>;
  createAdmin: (dados: { nome: string; usuario: string }, senha: string) => Promise<void>;
  updateAdminNome: (uid: string, nome: string) => Promise<void>;
  setAdminAtivo: (uid: string, ativo: boolean) => Promise<void>;
  deleteAdmin: (uid: string) => Promise<void>;
  promoverParaAdmin: (memberId: number) => Promise<void>;
  rebaixarParaEquipe: (uid: string, cargo: string) => Promise<void>;
  addJornadaComment: (stepId: number, texto: string, mencoes?: Mencao[]) => Promise<void>;
  deleteJornadaComment: (commentId: string) => Promise<void>;
  deleteTaskComment: (taskId: number, comment: TaskComment) => Promise<void>;
  relatorios: Relatorio[];
  createRelatorio: (data: { cliente_id: number; mes: string; titulo: string; url: string; tipo?: 'link' | 'arquivo' }) => Promise<void>;
  deleteRelatorio: (id: string) => Promise<void>;
  shareTask: (taskId: number) => Promise<string | undefined>;
  revokeShare: (taskId: number) => Promise<void>;
  notas: Nota[];
  createNota: (texto: string, clienteIds: number[], equipeIds: number[], mencoes?: Mencao[]) => Promise<void>;
  deleteNota: (id: string) => Promise<void>;
  jornadaComentarios: TaskComment[];
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  clearNotifications: () => Promise<void>;
  addNotification: (notif: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// Cada documento do Firestore aceita ~1 MiB; deixamos folga para metadados e comentários.
const LIMITE_DOCUMENTO = 950_000;
const cabeNoDocumento = (obj: unknown) => JSON.stringify(obj ?? {}).length <= LIMITE_DOCUMENTO;

// Data/hora legível gravada nos comentários (ex.: "02/10/2026, 14:30").
const agora = agoraTexto;

// Assina uma coleção (ou consulta) e entrega a lista ordenada ao estado.
function listen<T>(
  source: Query,
  path: string,
  setter: (list: T[]) => void,
  sort?: (a: T, b: T) => number
) {
  return onSnapshot(
    source,
    (snapshot) => {
      const list: T[] = [];
      snapshot.forEach((d) => list.push(d.data() as T));
      if (sort) list.sort(sort);
      setter(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

// Documentos vindos do portal antigo omitem campos vazios: completa aqui para as telas não quebrarem.
const normCliente = (c: Client): Client => ({ ...c, plano: c.plano ?? '' });
const normTask = (t: Task): Task => ({
  ...t,
  slides: t.slides ?? [],
  arquivos: t.arquivos ?? [],
  comentarios: t.comentarios ?? [],
});

const byIdAsc = (a: { id: number }, b: { id: number }) => a.id - b.id;
// Clientes em ordem alfabética (filtros só tiram itens desta lista, sem mudar a ordem).
const byNomeEmpresa = (a: Client, b: Client) =>
  (a.nome_empresa || '').localeCompare(b.nome_empresa || '', 'pt-BR', { sensitivity: 'base' });
const byCalendario = (a: Calendario, b: Calendario) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.nome.localeCompare(b.nome, 'pt-BR');
const byTsDesc = (a: { ts?: number }, b: { ts?: number }) => (b.ts ?? 0) - (a.ts ?? 0);
const byMesDesc = (a: Relatorio, b: Relatorio) => b.mes.localeCompare(a.mes) || b.ts - a.ts;
const byIdDesc = (a: { id: number }, b: { id: number }) => b.id - a.id;

// Assina "campo in [ids]" em blocos de 30 (limite do Firestore) e junta os resultados.
function listenInChunks<T>(
  name: string,
  field: string,
  ids: number[],
  setter: (list: T[]) => void,
  sort?: (a: T, b: T) => number,
  extra: QueryConstraint[] = []
): Array<() => void> {
  if (ids.length === 0) {
    setter([]);
    return [];
  }
  const chunks: number[][] = [];
  for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
  const parts: T[][] = chunks.map(() => []);
  const emit = () => {
    const all = parts.flat();
    if (sort) all.sort(sort);
    setter(all);
  };
  return chunks.map((chunk, i) =>
    listen<T>(query(collection(db, name), where(field, 'in', chunk), ...extra), name, (list) => {
      parts[i] = list;
      emit();
    })
  );
}

// Ordem dos comentários/arquivos: pelo momento de criação; os antigos (sem ts) mantêm a ordem gravada.
const byTs = <T extends { ts?: number }>(list: T[]) =>
  list
    .map((item, i) => ({ item, i }))
    .sort((a, b) => (a.item.ts ?? a.i) - (b.item.ts ?? b.i))
    .map(({ item }) => item);

// Assina um documento só (ex.: o cadastro do próprio cliente).
function listenDoc<T>(ref: DocumentReference, path: string, setter: (list: T[]) => void) {
  return onSnapshot(
    ref,
    (snap) => setter(snap.exists() ? [snap.data() as T] : []),
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Authentication State (Firebase Authentication + perfil em /users/{uid})
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const isAuthenticated = !!currentUser;
  const role: UserRole = currentUser?.role ?? 'cliente';

  const [activeClientId, setActiveClientIdState] = useState<number>(1);
  const [activeTeamMemberId, setActiveTeamMemberIdState] = useState<number>(0);

  // Data States (sincronizados com o Firestore; nada fica salvo no navegador)
  const [clients, setClients] = useState<Client[]>([]);
  const [rawTasks, setTasks] = useState<Task[]>([]);
  const [internalComments, setInternalComments] = useState<TaskComment[]>([]);
  const [requests, setRequests] = useState<ClientRequest[]>([]);
  const [teamRaw, setTeam] = useState<TeamMember[]>([]);
  // Quem foi promovido a administrador sai da lista da equipe (o cadastro fica guardado para voltar).
  const team = useMemo(() => teamRaw.filter((t) => !t.promovido_admin), [teamRaw]);
  const [internalTasks, setInternalTasks] = useState<InternalTask[]>([]);
  const [clientGoals, setGoals] = useState<ChecklistGoal[]>([]);
  const [goalsEquipe, setGoalsEquipe] = useState<ChecklistGoal[]>([]);
  const [rawJornada, setJornada] = useState<JornadaStep[]>([]);
  const [jornadaCarregada, setJornadaCarregada] = useState(false);
  const [jornadaArquivos, setJornadaArquivos] = useState<JornadaArquivo[]>([]);
  const [jornadaComentarios, setJornadaComentarios] = useState<TaskComment[]>([]);
  const [notas, setNotas] = useState<Nota[]>([]);
  const [relatorios, setRelatorios] = useState<Relatorio[]>([]);
  const [calendarios, setCalendarios] = useState<Calendario[]>([]);
  const [credenciais, setCredenciais] = useState<Credencial[]>([]);
  const [usuarios, setUsuarios] = useState<UserAccount[]>([]);
  const administradores = useMemo(
    () =>
      usuarios
        .filter((u) => u.role === 'admin')
        .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR')),
    [usuarios]
  );
  const [configStatus, setConfigStatusState] = useState<ConfigStatus>({});
  const [rawNotifications, setRawNotifications] = useState<AppNotification[]>([]);
  const [notifMencoes, setNotifMencoes] = useState<AppNotification[]>([]);
  const [gruposWhatsapp, setGruposWhatsapp] = useState<GrupoWhatsapp[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const resetData = () => {
    setClients([]);
    setTasks([]);
    setInternalComments([]);
    setRequests([]);
    setTeam([]);
    setInternalTasks([]);
    setGoals([]);
    setGoalsEquipe([]);
    setJornada([]);
    setJornadaArquivos([]);
    setJornadaComentarios([]);
    setNotas([]);
    setRelatorios([]);
    setCalendarios([]);
    setCredenciais([]);
    setUsuarios([]);
    setGruposWhatsapp([]);
    setRawNotifications([]);
    setNotifMencoes([]);
    setAuditLogs([]);
  };

  // Demandas com os comentários públicos (no próprio documento) + os internos (coleção à parte, só agência).
  const tasks = useMemo(() => {
    if (internalComments.length === 0) return rawTasks;
    const porTarefa = new Map<number, TaskComment[]>();
    internalComments.forEach((c) => {
      if (c.taskId == null) return;
      porTarefa.set(c.taskId, [...(porTarefa.get(c.taskId) || []), c]);
    });
    return rawTasks.map((t) =>
      porTarefa.has(t.id) ? { ...t, comentarios: byTs([...(t.comentarios || []), ...porTarefa.get(t.id)!]) } : t
    );
  }, [rawTasks, internalComments]);

  // Etapas da jornada com os arquivos e os comentários de cada uma (coleções próprias).
  const jornada = useMemo(() => {
    const porEtapa = new Map<number, JornadaArquivo[]>();
    jornadaArquivos.forEach((a) => {
      if (a.stepId == null) return;
      porEtapa.set(a.stepId, [...(porEtapa.get(a.stepId) || []), a]);
    });
    const comentariosPorEtapa = new Map<number, TaskComment[]>();
    jornadaComentarios.forEach((c) => {
      if (c.stepId == null) return;
      comentariosPorEtapa.set(c.stepId, [...(comentariosPorEtapa.get(c.stepId) || []), c]);
    });
    // Ordem do catálogo (Onboarding → Branding → Docs), não a ordem de criação dos registros.
    return ordenarEtapas(rawJornada).map((s) => ({
      ...s,
      arquivos: byTs(porEtapa.get(s.id) || []),
      comentarios: byTs(comentariosPorEtapa.get(s.id) || []),
    }));
  }, [rawJornada, jornadaArquivos, jornadaComentarios]);

  const goals = useMemo(() => {
    const seen = new Set<number>();
    return [...clientGoals, ...goalsEquipe]
      .filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)))
      .sort(byIdDesc);
  }, [clientGoals, goalsEquipe]);

  // Sessão: ao entrar/sair, carrega o perfil do usuário logado.
  useEffect(() => {
    // Remove restos da versão antiga, que guardava sessão e dados no navegador.
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('vic_'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      // navegador sem localStorage: nada a limpar
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        resetData();
        setAuthReady(true);
        return;
      }
      try {
        const ref = doc(db, 'users', fbUser.uid);
        let snap = await getDoc(ref);

        // Primeiro acesso: a conta "admin" criada no console ganha o perfil de administradora.
        if (!snap.exists() && fbUser.email === usuarioToEmail(BOOTSTRAP_ADMIN_USER)) {
          await setDoc(ref, {
            id: fbUser.uid,
            usuario: BOOTSTRAP_ADMIN_USER,
            nome: 'Agência VIC (Admin)',
            role: 'admin',
            ativo: true,
          } satisfies UserAccount);
          snap = await getDoc(ref);
        }

        const profile = snap.exists() ? ({ ...(snap.data() as UserAccount), id: fbUser.uid }) : null;
        if (!profile || profile.ativo === false) {
          await signOut(auth);
          setCurrentUser(null);
        } else {
          setCurrentUser(profile);
          if (profile.role === 'cliente' && profile.cliente_id) setActiveClientIdState(profile.cliente_id);
          if (profile.role === 'equipe' && profile.equipe_id) setActiveTeamMemberIdState(profile.equipe_id);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'users');
        await signOut(auth);
        setCurrentUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Assinaturas em tempo real, de acordo com o papel.
  // Cada papel só pede ao banco o que pode ver (as regras do Firestore recusam o resto):
  // cliente → só o que é dele; equipe → só os clientes vinculados; admin → tudo.
  const profileKey = currentUser ? `${currentUser.id}:${currentUser.role}:${currentUser.cliente_id ?? ''}:${currentUser.equipe_id ?? ''}` : '';

  // 1) Dados que não dependem da lista de clientes.
  useEffect(() => {
    if (!currentUser) return;
    const unsubs: Array<() => void> = [];
    // A lista da equipe é interna da agência (o cliente não lê).
    // Nomes e cores dos status valem para todo mundo.
    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'status'),
        (snap) => {
          const cfg = (snap.exists() ? snap.data() : {}) as ConfigStatus;
          aplicarConfigStatus(cfg);
          setConfigStatusState(cfg);
        },
        (error) => handleFirestoreError(error, OperationType.GET, 'config')
      )
    );

    if (currentUser.role !== 'cliente') {
      unsubs.push(listen<TeamMember>(collection(db, 'team'), 'team', setTeam, byIdAsc));
      // Perfis de todos: administradores, quem pode ser marcado com @ e o WhatsApp de cada um.
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => setUsuarios(snap.docs.map((d) => ({ ...(d.data() as UserAccount), id: d.id }))),
          (error) => handleFirestoreError(error, OperationType.LIST, 'users')
        )
      );
    }

    // Avisos pessoais (marcações com @) chegam para qualquer papel.
    unsubs.push(
      listen<AppNotification>(
        query(collection(db, 'notifications'), where('targetUids', 'array-contains', currentUser.id)),
        'notifications',
        setNotifMencoes
      )
    );

    if (currentUser.role === 'cliente') {
      const cid = currentUser.cliente_id ?? -1;
      const mine = (name: string) => query(collection(db, name), where('cliente_id', '==', cid));

      unsubs.push(listenDoc<Client>(doc(db, 'clients', String(cid)), 'clients', (l) => setClients(l.map(normCliente))));
      unsubs.push(
        listen<Task>(
          query(collection(db, 'tasks'), where('cliente_id', '==', cid), where('status', '!=', 'banco_de_ideias')),
          'tasks',
          (l) => setTasks(l.map(normTask)),
          byIdDesc
        )
      );
      unsubs.push(listen<ClientRequest>(mine('requests'), 'requests', setRequests, byIdDesc));
      unsubs.push(listen<ChecklistGoal>(mine('goals'), 'goals', setGoals, byIdDesc));
      unsubs.push(listen<JornadaStep>(mine('jornada'), 'jornada', setJornada, byIdAsc));
      unsubs.push(
        listen<JornadaArquivo>(
          query(collection(db, 'jornada_arquivos'), where('cliente_id', '==', cid), where('publico', '==', true)),
          'jornada_arquivos',
          setJornadaArquivos
        )
      );
      unsubs.push(listen<TaskComment>(mine('jornada_comentarios'), 'jornada_comentarios', setJornadaComentarios));
      unsubs.push(
        listen<Nota>(query(collection(db, 'notas'), where('cliente_ids', 'array-contains', cid)), 'notas', setNotas, byTsDesc)
      );
      unsubs.push(listen<Relatorio>(mine('relatorios'), 'relatorios', setRelatorios, byMesDesc));
      unsubs.push(listen<Calendario>(mine('calendarios'), 'calendarios', setCalendarios, byCalendario));
      unsubs.push(
        listen<AppNotification>(
          query(
            collection(db, 'notifications'),
            where('targetClientId', '==', cid),
            where('targetRoles', 'array-contains', 'cliente')
          ),
          'notifications',
          setRawNotifications
        )
      );
    } else if (currentUser.role === 'admin') {
      unsubs.push(listen<InternalTask>(collection(db, 'internal_tasks'), 'internal_tasks', setInternalTasks, byIdDesc));
      unsubs.push(listen<ChecklistGoal>(collection(db, 'goals'), 'goals', setGoals, byIdDesc));
      unsubs.push(listen<Credencial>(collection(db, 'credenciais'), 'credenciais', setCredenciais));
      unsubs.push(
        onSnapshot(
          doc(db, 'whatsapp', 'grupos'),
          (snap) => setGruposWhatsapp(((snap.data()?.grupos as GrupoWhatsapp[]) || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))),
          (error) => handleFirestoreError(error, OperationType.GET, 'whatsapp')
        )
      );
      unsubs.push(listen<Nota>(collection(db, 'notas'), 'notas', setNotas, byTsDesc));
    } else {
      // Equipe: as próprias demandas internas, as metas e as notas destinadas a ela.
      const eid = currentUser.equipe_id ?? -1;
      unsubs.push(
        listen<Nota>(query(collection(db, 'notas'), where('equipe_ids', 'array-contains', eid)), 'notas', setNotas, byTsDesc)
      );
      unsubs.push(
        listen<InternalTask>(
          query(collection(db, 'internal_tasks'), where('equipe_id', '==', eid)),
          'internal_tasks',
          setInternalTasks,
          byIdDesc
        )
      );
      unsubs.push(
        listen<ChecklistGoal>(query(collection(db, 'goals'), where('equipe_id', '==', eid)), 'goals', setGoalsEquipe, byIdDesc)
      );
    }

    return () => {
      unsubs.forEach((u) => u());
      resetData();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileKey]);

  // Clientes vinculados à pessoa da equipe logada (vem do cadastro em "team").
  const equipeClientIds = useMemo(() => {
    if (currentUser?.role !== 'equipe') return [] as number[];
    const me = team.find((t) => t.id === currentUser.equipe_id);
    return [...(me?.clientes_ids || [])].sort((a, b) => a - b);
  }, [team, currentUser]);
  const staffScopeKey =
    currentUser?.role === 'admin' ? `admin:${currentUser.id}` : currentUser?.role === 'equipe' ? `equipe:${equipeClientIds.join(',')}` : '';

  // 2) Dados por cliente para a agência (admin: tudo; equipe: só os clientes vinculados).
  useEffect(() => {
    if (!currentUser || currentUser.role === 'cliente') return;
    const unsubs: Array<() => void> = [];
    const isAdminScope = currentUser.role === 'admin';

    // Admin assina a coleção inteira; equipe assina em blocos de até 30 clientes ("in").
    const byClient = <T,>(
      name: string,
      field: string,
      setter: (list: T[]) => void,
      sort?: (a: T, b: T) => number,
      extra: QueryConstraint[] = []
    ) => {
      if (isAdminScope) {
        unsubs.push(listen<T>(query(collection(db, name), ...extra), name, setter, sort));
      } else {
        unsubs.push(...listenInChunks<T>(name, field, equipeClientIds, setter, sort, extra));
      }
    };

    byClient<Client>('clients', 'id', (l) => setClients(l.map(normCliente)), byNomeEmpresa);
    byClient<Task>('tasks', 'cliente_id', (l) => setTasks(l.map(normTask)), byIdDesc);
    byClient<ClientRequest>('requests', 'cliente_id', setRequests, byIdDesc);
    byClient<JornadaStep>(
      'jornada',
      'cliente_id',
      (l) => {
        setJornada(l);
        setJornadaCarregada(true);
      },
      byIdAsc
    );
    byClient<JornadaArquivo>('jornada_arquivos', 'cliente_id', setJornadaArquivos);
    byClient<TaskComment>('comentarios_internos', 'cliente_id', setInternalComments);
    byClient<TaskComment>('jornada_comentarios', 'cliente_id', setJornadaComentarios);
    byClient<Relatorio>('relatorios', 'cliente_id', setRelatorios, byMesDesc);
    byClient<Calendario>('calendarios', 'cliente_id', setCalendarios, byCalendario);
    byClient<AppNotification>('notifications', 'targetClientId', setRawNotifications, undefined, [
      where('targetRoles', 'array-contains', currentUser.role),
    ]);
    // Auditoria cresce a cada ação: a administração carrega só os 1000 registros mais recentes.
    if (isAdminScope) {
      unsubs.push(
        listen<AuditLogEntry>(
          query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(1000)),
          'audit_logs',
          setAuditLogs,
          (a, b) => b.timestamp.localeCompare(a.timestamp)
        )
      );
    } else {
      byClient<AuditLogEntry>('audit_logs', 'clientId', setAuditLogs, (a, b) => b.timestamp.localeCompare(a.timestamp));
    }
    if (!isAdminScope) byClient<ChecklistGoal>('goals', 'cliente_id', setGoals, byIdDesc);

    return () => {
      unsubs.forEach((u) => u());
      setJornadaCarregada(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffScopeKey]);

  // Jornada completa: como no portal antigo, as etapas vêm do catálogo do plano. Clientes migrados
  // (ou que trocaram de plano) podem não ter todas no banco; a administração cria as que faltam.
  const etapasEmCriacao = React.useRef(new Set<number>());
  useEffect(() => {
    if (currentUser?.role !== 'admin' || !jornadaCarregada || clients.length === 0) return;
    let base = Date.now();
    const novas: JornadaStep[] = [];
    for (const c of clients) {
      if (etapasEmCriacao.current.has(c.id)) continue;
      const faltam = etapasFaltando(c, rawJornada, base);
      if (faltam.length === 0) continue;
      base += faltam.length;
      etapasEmCriacao.current.add(c.id);
      novas.push(...faltam);
    }
    if (novas.length === 0) return;
    (async () => {
      for (const s of novas) {
        await setDoc(doc(db, 'jornada', String(s.id)), s).catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, 'jornada')
        );
      }
      novas.forEach((s) => etapasEmCriacao.current.delete(s.cliente_id));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.role, jornadaCarregada, clients, rawJornada]);

  const setActiveClientId = (id: number) => {
    if (role === 'cliente') {
      // Security constraint: Client cannot access another client's data
      return;
    }
    setActiveClientIdState(id);
  };

  const setActiveTeamMemberId = (id: number) => {
    if (role !== 'admin') return;
    setActiveTeamMemberIdState(id);
  };

  // Login com Firebase Authentication (usuário vira e-mail interno).
  const login = async (usuarioInput: string, senhaInput: string): Promise<LoginResult> => {
    const usuario = normalizeUsuario(usuarioInput);
    if (!usuario || !senhaInput) {
      return { ok: false, message: 'Informe usuário e senha.' };
    }
    try {
      // Login trocado pela administração: o e-mail interno pode ser outro (ou o login antigo estar desligado).
      const email = await emailDoLogin(usuario);
      if (!email) return { ok: false, message: 'Usuário ou senha incorretos.' };
      const cred = await signInWithEmailAndPassword(auth, email, senhaInput);
      // Confere se a conta tem perfil ativo antes de liberar a entrada.
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      if (!snap.exists() && usuario !== BOOTSTRAP_ADMIN_USER) {
        await signOut(auth);
        return { ok: false, message: 'Conta sem perfil no portal. Fale com a VIC Brands.' };
      }
      if (snap.exists() && (snap.data() as UserAccount).ativo === false) {
        await signOut(auth);
        return { ok: false, message: 'Este acesso foi desativado. Fale com a VIC Brands.' };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, message: authErrorMessage(err) };
    }
  };

  const logout = async () => {
    await signOut(auth);
    // Apaga o cache do banco guardado neste aparelho (computador compartilhado) e recomeça limpo.
    try {
      await terminate(db);
      await clearIndexedDbPersistence(db);
    } catch {
      // outra aba do portal aberta segura o cache; ele continua protegido pelas consultas de cada login
    }
    window.location.reload();
  };

  // Client Isolation: visibleClients and visibleTasks
  const currentTeamMember = team.find((t) => t.id === activeTeamMemberId);

  const visibleClients = useMemo(() => {
    if (role === 'cliente') {
      const targetId = currentUser?.cliente_id || activeClientId;
      return clients.filter((c) => c.id === targetId);
    }
    if (role === 'equipe' && currentTeamMember) {
      return clients.filter((c) => currentTeamMember.clientes_ids.includes(c.id));
    }
    return clients;
  }, [role, clients, activeClientId, currentTeamMember, currentUser]);

  // Agência: o cliente em foco precisa ser um dos que a pessoa enxerga (a equipe não começa no cliente 1).
  useEffect(() => {
    if (role === 'cliente' || visibleClients.length === 0) return;
    if (!visibleClients.some((c) => c.id === activeClientId)) setActiveClientIdState(visibleClients[0].id);
  }, [role, visibleClients, activeClientId]);

  const visibleTasks = useMemo(() => {
    if (role === 'cliente') {
      const targetId = currentUser?.cliente_id || activeClientId;
      // Banco de Ideias é interno da agência: o cliente não vê.
      return tasks.filter((t) => t.cliente_id === targetId && t.status !== 'banco_de_ideias');
    }
    if (role === 'equipe' && currentTeamMember) {
      return tasks.filter((t) => currentTeamMember.clientes_ids.includes(t.cliente_id));
    }
    return tasks;
  }, [role, tasks, activeClientId, currentTeamMember, currentUser]);

  const visibleRequests = useMemo(() => {
    if (role === 'cliente') {
      const targetId = currentUser?.cliente_id || activeClientId;
      return requests.filter((r) => r.cliente_id === targetId);
    }
    if (role === 'equipe' && currentTeamMember) {
      return requests.filter((r) => currentTeamMember.clientes_ids.includes(r.cliente_id));
    }
    return requests;
  }, [role, requests, activeClientId, currentTeamMember, currentUser]);

  const currentClient = clients.find((c) => c.id === activeClientId);

  const activeStaffName = useMemo(() => {
    if (currentUser?.nome) return currentUser.nome;
    if (role === 'admin') return 'Agência VIC (Admin)';
    if (role === 'equipe') return currentTeamMember ? currentTeamMember.nome : 'Equipe VIC';
    return currentClient ? currentClient.nome_empresa : 'Cliente';
  }, [role, currentTeamMember, currentClient, currentUser]);

  // Role capabilities
  const canCreateTask = role === 'admin';
  const canDeleteTask = role === 'admin';
  const canEditFullTask = role === 'admin';
  const canEditTaskStatusAndDrive = role === 'admin' || role === 'equipe';
  const canViewInternalComments = role === 'admin' || role === 'equipe';
  const canEditWorkflow = role === 'admin';

  // Simplified Audit Log Dispatcher (persisted to Firestore)
  const logAuditAction = async (data: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    const newId = `log_${crypto.randomUUID()}`;
    const newEntry: AuditLogEntry = {
      ...data,
      id: newId,
      timestamp: new Date().toISOString(),
    };

    setAuditLogs((prev) => [newEntry, ...prev]);

    const logRef = doc(db, 'audit_logs', newId);
    await setDoc(logRef, newEntry).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'audit_logs')
    );
  };

  // Real-time Firestore Mutations with Optimistic Updates & Audit Trail:
  const updateWorkflowStage = async (clientId: number, stage: Client['etapa_workflow']) => {
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, etapa_workflow: stage } : c))
    );
    const clientRef = doc(db, 'clients', String(clientId));
    await setDoc(clientRef, { etapa_workflow: stage }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'clients')
    );

    const client = clients.find((c) => c.id === clientId);
    logAuditAction({
      clientId,
      clientName: client?.nome_empresa,
      action: 'workflow_change',
      actionLabel: 'Avanço de Onboarding',
      description: `Etapa da jornada avançada para "${stage}".`,
      actorName: activeStaffName,
      actorRole: role,
    });
  };

  const updateTaskStatus = async (taskId: number, newStatus: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );
    const taskRef = doc(db, 'tasks', String(taskId));
    await setDoc(taskRef, { status: newStatus, status_desde: Date.now() }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );

    const targetTask = tasks.find((t) => t.id === taskId);
    if (targetTask) avisarMudancaStatus(targetTask, newStatus);
  };

  // Aviso + registro de auditoria quando a agência muda o status (pelo Kanban, calendário ou modal).
  const avisarMudancaStatus = (targetTask: Task, newStatus: TaskStatus) => {
    const taskId = targetTask.id;
    const client = clients.find((c) => c.id === targetTask.cliente_id);
    const statusMeta = STATUS_META[newStatus];
    const pedeAprovacao = newStatus === 'aprovacao_copy' || newStatus === 'aprovacao_final';
    // Etapas internas (triagem e banco de ideias) não avisam o cliente.
    const clienteVe = statusMeta?.isClientVisible !== false;
    addNotification({
      taskId,
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      title: pedeAprovacao ? 'Conteúdo aguardando sua aprovação' : 'Status de Demanda Atualizado',
      message: pedeAprovacao
        ? `"${targetTask.nome}" está pronta para ${newStatus === 'aprovacao_copy' ? 'aprovar o texto' : 'a aprovação final'}.`
        : `A demanda "${targetTask.nome}" avançou para ${statusMeta?.label || newStatus}.`,
      type: pedeAprovacao ? 'approval_request' : 'task_updated',
      targetRoles: clienteVe ? ['admin', 'equipe', 'cliente'] : ['admin', 'equipe'],
      targetClientId: targetTask.cliente_id,
      actionTab: pedeAprovacao ? 'aprovacao' : 'calendario',
    });

    logAuditAction({
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      action: 'status_change',
      actionLabel: 'Mudança de Status',
      description: `Demanda "${targetTask.nome}" avançou para o status "${statusMeta?.label || newStatus}".`,
      actorName: activeStaffName,
      actorRole: role,
      taskId,
      taskName: targetTask.nome,
    });
  };

  // Registro da demanda (vai para a Auditoria e para o histórico dentro da demanda).
  const registrarNaDemanda = (t: Pick<Task, 'id' | 'nome' | 'cliente_id'>, action: AuditLogEntry['action'], actionLabel: string, description: string) =>
    logAuditAction({
      clientId: t.cliente_id,
      clientName: clients.find((c) => c.id === t.cliente_id)?.nome_empresa,
      action,
      actionLabel,
      description,
      actorName: activeStaffName,
      actorRole: role,
      taskId: t.id,
      taskName: t.nome,
    });
  const ddmmaa = (d?: string) => (d ? formatarData(d) : '—');

  const updateTaskDate = async (taskId: number, newDate: string) => {
    const antesData = rawTasks.find((t) => t.id === taskId);
    if (antesData && antesData.data !== newDate)
      registrarNaDemanda(antesData, 'edicao', 'Data alterada', `Data: ${ddmmaa(antesData.data)} → ${ddmmaa(newDate)}`);
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, data: newDate } : t))
    );
    const taskRef = doc(db, 'tasks', String(taskId));
    await setDoc(taskRef, { data: newDate }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );
    await atualizarCopiaPublica(taskId, { data: newDate });
  };

  const approveTask = async (taskId: number, feedback?: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    // Copy aprovada segue para o design; peça final aprovada segue para programação.
    const nextStatus: TaskStatus = targetTask.status === 'aprovacao_copy' ? 'design' : 'programar';
    const nextLabel = STATUS_META[nextStatus].label;

    // Como no portal antigo: a aprovação fica registrada nos comentários da demanda.
    const newComment: TaskComment = {
      id: `c_${crypto.randomUUID()}`,
      autor_tipo: role,
      autor_nome: activeStaffName,
      texto: feedback && feedback.trim() ? `✔ Aprovado pelo cliente: "${feedback.trim()}"` : '✔ Aprovado pelo cliente.',
      criado_em: agora(), ts: Date.now(), autor_uid: currentUser?.id,
      publico: true,
    };

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: nextStatus, comentarios: [...(t.comentarios || []), newComment] } : t
      )
    );

    const taskRef = doc(db, 'tasks', String(taskId));
    await setDoc(taskRef, { status: nextStatus, status_desde: Date.now(), comentarios: arrayUnion(newComment) }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );

    const client = clients.find((c) => c.id === targetTask.cliente_id);
    addNotification({
      taskId,
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      title: 'Demanda Aprovada pelo Cliente!',
      message: `${client?.nome_empresa || 'Cliente'} aprovou o conteúdo de "${targetTask.nome}". Status alterado para ${nextLabel}.`,
      type: 'approval_confirmed',
      targetRoles: ['admin', 'equipe'],
      targetClientId: targetTask.cliente_id,
      actionTab: 'aprovacao',
    });

    // Audit Log Entry
    logAuditAction({
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      action: 'approval',
      actionLabel: 'Aprovação de Conteúdo',
      description: `${client?.nome_empresa || 'Cliente'} aprovou o conteúdo da demanda "${targetTask.nome}". Status alterado para ${nextLabel}.${feedback ? ` Feedback: "${feedback}"` : ''}`,
      actorName: activeStaffName,
      actorRole: role,
      taskId,
      taskName: targetTask.nome,
    });
  };

  const rejectTask = async (taskId: number, feedback: string, tipo: 'ajustes' | 'reprovar' = 'ajustes') => {
    const reprovado = tipo === 'reprovar';
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    // Ajuste em vídeo/captação vai para a correção audiovisual; o resto, para a de design.
    const ehVideo = targetTask.formato === 'video' || targetTask.formato === 'captacao';
    const nextStatus: TaskStatus =
      targetTask.status === 'aprovacao_copy' ? 'correcao_copy' : ehVideo ? 'correcao_audiovisual' : 'correcao_design';

    const newComment: TaskComment = {
      id: `c_${crypto.randomUUID()}`,
      autor_tipo: role,
      autor_nome: activeStaffName,
      texto: `${reprovado ? 'Reprovado' : 'Solicitação de ajustes'}: ${feedback}`,
      criado_em: agora(), ts: Date.now(), autor_uid: currentUser?.id,
      publico: true,
    };

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: nextStatus, comentarios: [...t.comentarios, newComment] }
          : t
      )
    );

    const taskRef = doc(db, 'tasks', String(taskId));
    await setDoc(
      taskRef,
      {
        status: nextStatus,
        status_desde: Date.now(),
        comentarios: arrayUnion(newComment),
      },
      { merge: true }
    ).catch((err) => handleFirestoreError(err, OperationType.UPDATE, 'tasks'));

    const client = clients.find((c) => c.id === targetTask.cliente_id);
    addNotification({
      taskId,
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      title: reprovado ? 'Conteúdo Reprovado pelo Cliente' : 'Ajustes Solicitados pelo Cliente',
      message: `${client?.nome_empresa || 'Cliente'} ${reprovado ? 'reprovou' : 'solicitou ajustes em'} "${targetTask.nome}": "${feedback}"`,
      type: 'adjustment_requested',
      targetRoles: ['admin', 'equipe'],
      targetClientId: targetTask.cliente_id,
      actionTab: 'aprovacao',
    });

    // Audit Log Entry
    logAuditAction({
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      action: 'rejection',
      actionLabel: reprovado ? 'Conteúdo Reprovado' : 'Solicitação de Ajustes',
      description: `${client?.nome_empresa || 'Cliente'} ${reprovado ? 'reprovou' : 'solicitou ajustes na'} demanda "${targetTask.nome}": "${feedback}"`,
      actorName: activeStaffName,
      actorRole: role,
      taskId,
      taskName: targetTask.nome,
    });
  };

  const createTask = async (taskData: Omit<Task, 'id' | 'criado_em'>): Promise<Task> => {
    const newId = Date.now();
    const todayStr = hojeLocal();
    const newTask: Task = {
      ...taskData,
      id: newId,
      criado_em: todayStr,
      status_desde: Date.now(),
      slides: taskData.slides || [],
      comentarios: taskData.comentarios || [],
      arquivos: taskData.arquivos || [],
    };
    if (!cabeNoDocumento(newTask)) {
      alert(`As lâminas e anexos desta demanda passaram do limite de tamanho. Use imagens menores ou links. ${LINK_DRIVE_DICA}`);
      throw new Error('demanda grande demais');
    }

    setTasks((prev) => [newTask, ...prev]);

    const taskRef = doc(db, 'tasks', String(newId));
    await setDoc(taskRef, newTask).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'tasks')
    );

    registrarNaDemanda(newTask, 'task_create', 'Demanda criada', `"${newTask.nome}" criada em ${STATUS_META[newTask.status]?.label || newTask.status}, para ${ddmmaa(newTask.data)}`);

    const client = clients.find((c) => c.id === taskData.cliente_id);
    addNotification({
      taskId: newId,
      clientId: taskData.cliente_id,
      clientName: client?.nome_empresa,
      title: 'Nova Demanda Cadastrada',
      message: `A agência adicionou "${taskData.nome}" para ${client?.nome_empresa || 'o cliente'}.`,
      type: 'task_updated',
      targetRoles: ['admin', 'equipe', 'cliente'],
      targetClientId: taskData.cliente_id,
      actionTab: 'calendario',
    });

    return newTask;
  };

  // Devolve true se salvou (o modal só fecha nesse caso).
  const updateTask = async (taskId: number, updates: Partial<Task>): Promise<boolean> => {
    const antes = rawTasks.find((t) => t.id === taskId);
    if (!cabeNoDocumento({ ...antes, ...updates })) {
      alert(`As lâminas e anexos desta demanda passaram do limite de tamanho. Use imagens menores ou links. ${LINK_DRIVE_DICA}`);
      return false;
    }
    // Mudou o status: guarda desde quando (para "há quantos dias está com o cliente").
    if (antes && updates.status && updates.status !== antes.status) updates = { ...updates, status_desde: Date.now() };
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
    );
    // Campo apagado no formulário chega como undefined: apaga no banco (senão o valor antigo voltaria).
    const gravar = Object.fromEntries(
      Object.entries(updates).map(([k, v]) => [k, v === undefined || v === '' ? deleteField() : v])
    );
    const taskRef = doc(db, 'tasks', String(taskId));
    const ok = await setDoc(taskRef, gravar, { merge: true })
      .then(() => true)
      .catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, 'tasks');
        return false;
      });
    if (!ok) return false;
    if (antes && updates.status && updates.status !== antes.status) avisarMudancaStatus({ ...antes, ...updates }, updates.status);
    if (antes) {
      // O que mudou na edição (status já fica registrado à parte).
      const NOMES: Partial<Record<keyof Task, string>> = {
        nome: 'nome', data: 'data', formato: 'formato', descricao: 'descrição', conteudo: 'conteúdo', objetivo: 'objetivo', legenda: 'legenda', previsao_entrega: 'previsão de entrega', link_drive: 'link do Drive', slides: 'lâminas', calendarios: 'calendários',
      };
      // Vazio, lista vazia e "sem valor" contam como a mesma coisa (não registra edição à toa).
      const norm = (v: unknown) => JSON.stringify(v === undefined || v === '' || (Array.isArray(v) && v.length === 0) ? null : v);
      const mudou = (Object.keys(NOMES) as (keyof Task)[]).filter((k) => k in updates && norm(updates[k]) !== norm(antes[k]));
      if (mudou.length) {
        const detalhe = mudou
          .map((k) => (k === 'data' ? `data ${ddmmaa(antes.data)} → ${ddmmaa(updates.data)}` : k === 'nome' ? `nome "${antes.nome}" → "${updates.nome}"` : NOMES[k]))
          .join(', ');
        registrarNaDemanda({ ...antes, ...updates }, 'edicao', 'Demanda editada', `Alterou ${detalhe}`);
      }
    }
    await atualizarCopiaPublica(taskId, updates);
    return true;
  };

  // Se a demanda tem link público, a cópia pública acompanha a edição.
  const atualizarCopiaPublica = async (taskId: number, updates: Partial<Task>) => {
    const atual = rawTasks.find((t) => t.id === taskId);
    if (role === 'admin' && atual?.share_token) await writeSharedCopy({ ...atual, ...updates }, atual.share_token);
  };

  // ---------- Link público de uma demanda ----------
  const writeSharedCopy = async (t: Task, token: string) => {
    const copia: DemandaCompartilhada = {
      token,
      taskId: t.id,
      cliente_id: t.cliente_id,
      cliente_nome: clients.find((c) => c.id === t.cliente_id)?.nome_empresa || '',
      nome: t.nome,
      formato: t.formato,
      data: t.data,
      objetivo: t.objetivo,
      legenda: t.legenda,
      link_drive: t.link_drive,
      slides: t.slides || [],
      arquivos: t.arquivos || [],
      atualizado_em: new Date().toISOString(),
    };
    await setDoc(doc(db, 'compartilhados', token), copia).catch((err) =>
      handleFirestoreError(err, OperationType.WRITE, 'compartilhados')
    );
  };

  // Gera (ou devolve) o link público. O código é aleatório e impossível de adivinhar.
  const shareTask = async (taskId: number): Promise<string | undefined> => {
    const t = rawTasks.find((x) => x.id === taskId);
    if (!t || role !== 'admin') return;
    const token =
      t.share_token ||
      Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
    await writeSharedCopy(t, token);
    if (!t.share_token) {
      await setDoc(doc(db, 'tasks', String(taskId)), { share_token: token }, { merge: true }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, 'tasks')
      );
    }
    return token;
  };

  const revokeShare = async (taskId: number) => {
    const t = rawTasks.find((x) => x.id === taskId);
    if (!t?.share_token || role !== 'admin') return;
    await deleteDoc(doc(db, 'compartilhados', t.share_token)).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, 'compartilhados')
    );
    await setDoc(doc(db, 'tasks', String(taskId)), { share_token: deleteField() }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );
  };

  const deleteTask = async (taskId: number) => {
    const t = rawTasks.find((x) => x.id === taskId);
    setTasks((prev) => prev.filter((x) => x.id !== taskId));
    const taskRef = doc(db, 'tasks', String(taskId));
    await deleteDoc(taskRef).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, 'tasks')
    );
    // Junto com a demanda: o link público (para de funcionar) e os comentários internos.
    if (t?.share_token) {
      await deleteDoc(doc(db, 'compartilhados', t.share_token)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, 'compartilhados')
      );
    }
    // Imagens dos comentários (documentos à parte).
    if (t) {
      const midias = await getDocs(query(collection(db, 'midias'), where('cliente_id', '==', t.cliente_id), where('taskId', '==', taskId))).catch(() => null);
      for (const d of midias?.docs || []) await deleteDoc(d.ref).catch(() => undefined);
    }
    await Promise.all(
      internalComments
        .filter((c) => c.taskId === taskId)
        .map((c) =>
          deleteDoc(doc(db, 'comentarios_internos', String(c.id))).catch((err) =>
            handleFirestoreError(err, OperationType.DELETE, 'comentarios_internos')
          )
        )
    );
  };

  // ---------- Ações em lote (várias demandas de uma vez) ----------
  const gravarEmLote = async (ids: number[], dados: (t: Task) => Record<string, unknown>) => {
    const alvo = rawTasks.filter((t) => ids.includes(t.id));
    let falhas = 0;
    await Promise.all(
      alvo.map((t) =>
        setDoc(doc(db, 'tasks', String(t.id)), dados(t), { merge: true }).catch(() => {
          falhas++;
        })
      )
    );
    if (falhas) avisarErro(`${falhas} de ${alvo.length} demandas não foram alteradas (sem permissão ou sem internet).`);
    return alvo;
  };

  const bulkUpdateStatus = async (ids: number[], status: TaskStatus) => {
    const alvo = await gravarEmLote(ids, (t) => (t.status === status ? { status } : { status, status_desde: Date.now() }));
    // Entrar em aprovação avisa o cliente de cada demanda; o resto vira um registro só.
    if (status === 'aprovacao_copy' || status === 'aprovacao_final') {
      alvo.filter((t) => t.status !== status).forEach((t) => avisarMudancaStatus(t, status));
    } else {
      // Um registro por demanda, para aparecer no histórico de cada uma.
      alvo
        .filter((t) => t.status !== status)
        .forEach((t) =>
          registrarNaDemanda(t, 'status_change', 'Mudança de Status em Lote', `"${t.nome}": ${STATUS_META[t.status]?.label || t.status} → ${STATUS_META[status]?.label || status}`)
        );
    }
  };

  // Correção única: vídeos que estavam em "Correção" (design) vão para "Correção Audiovisual".
  // Roda uma vez (marca em config/migracoes), quando a administração abre o portal.
  const migrouCorrecaoVideo = React.useRef(false);
  useEffect(() => {
    if (currentUser?.role !== 'admin' || migrouCorrecaoVideo.current || rawTasks.length === 0) return;
    migrouCorrecaoVideo.current = true;
    (async () => {
      const ref = doc(db, 'config', 'migracoes');
      const feito = await getDoc(ref).catch(() => null);
      if (!feito || feito.data()?.correcao_audiovisual_videos) return;
      const ids = rawTasks.filter((t) => t.status === 'correcao_design' && (t.formato === 'video' || t.formato === 'captacao')).map((t) => t.id);
      if (ids.length) await bulkUpdateStatus(ids, 'correcao_audiovisual');
      await setDoc(ref, { correcao_audiovisual_videos: true }, { merge: true }).catch(() => undefined);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.role, rawTasks.length]);

  const bulkMoveDate = async (ids: number[], data: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return;
    const alvo = await gravarEmLote(ids, () => ({ data }));
    for (const t of alvo) {
      if (t.data !== data) registrarNaDemanda(t, 'edicao', 'Data alterada em lote', `Data: ${ddmmaa(t.data)} → ${ddmmaa(data)}`);
      await atualizarCopiaPublica(t.id, { data });
    }
  };

  const bulkDelete = async (ids: number[]) => {
    if (role !== 'admin') return;
    for (const id of ids) await deleteTask(id);
  };

  const bulkSetCalendario = async (ids: number[], calendarioId: number, incluir: boolean) => {
    const cal = calendarios.find((c) => c.id === calendarioId);
    if (!cal || role !== 'admin') return;
    // Só demandas do mesmo cliente do calendário.
    const doCliente = rawTasks.filter((t) => ids.includes(t.id) && t.cliente_id === cal.cliente_id).map((t) => t.id);
    if (doCliente.length < ids.length) {
      avisarErro(`${ids.length - doCliente.length} demanda(s) são de outro cliente e ficaram fora do calendário "${cal.nome}".`);
    }
    await gravarEmLote(doCliente, () => ({ calendarios: incluir ? arrayUnion(calendarioId) : arrayRemove(calendarioId) }));
  };

  // ---------- Calendários dos clientes ----------
  const createCalendario = async (clienteId: number, nome: string) => {
    const limpo = nome.trim().slice(0, 120);
    if (role !== 'admin' || !limpo) return;
    const ordem = Math.max(0, ...calendarios.filter((c) => c.cliente_id === clienteId).map((c) => c.ordem || 0)) + 1;
    const novo: Calendario = { id: Date.now(), cliente_id: clienteId, nome: limpo, ordem };
    await setDoc(doc(db, 'calendarios', String(novo.id)), novo).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'calendarios')
    );
  };

  const renameCalendario = async (id: number, nome: string) => {
    const limpo = nome.trim().slice(0, 120);
    if (role !== 'admin' || !limpo) return;
    await setDoc(doc(db, 'calendarios', String(id)), { nome: limpo }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'calendarios')
    );
  };

  // Excluir não apaga demandas: elas só saem deste calendário (como no portal antigo).
  const deleteCalendario = async (id: number) => {
    if (role !== 'admin') return;
    const nele = rawTasks.filter((t) => (t.calendarios || []).includes(id)).map((t) => t.id);
    await gravarEmLote(nele, () => ({ calendarios: arrayRemove(id) }));
    await deleteDoc(doc(db, 'calendarios', String(id))).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, 'calendarios')
    );
  };

  const setTaskCalendarios = async (taskId: number, ids: number[]) => {
    const t = rawTasks.find((x) => x.id === taskId);
    if (!t || role !== 'admin') return;
    const validos = ids.filter((id) => calendarios.some((c) => c.id === id && c.cliente_id === t.cliente_id));
    setTasks((prev) => prev.map((x) => (x.id === taskId ? { ...x, calendarios: validos } : x)));
    await setDoc(doc(db, 'tasks', String(taskId)), { calendarios: validos }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );
  };

  // ---------- Nomes e cores dos status ----------
  const saveConfigStatus = async (cfg: ConfigStatus) => {
    if (role !== 'admin') return;
    await setDoc(doc(db, 'config', 'status'), { nomes: cfg.nomes || {}, cores: cfg.cores || {} }).catch((err) =>
      handleFirestoreError(err, OperationType.WRITE, 'config')
    );
  };

  const createClientRequest = async (data: {
    clientId: number;
    nome: string;
    formato: TaskFormat;
    descricao: string;
    previsao_entrega?: string;
    arquivos?: UploadedAttachment[];
    imagens?: string[];
  }): Promise<Task | undefined> => {
    const client = clients.find((c) => c.id === data.clientId);
    if (client && !client.liberado) {
      alert('Clientes em onboarding devem concluir o briefing e ter o acesso liberado para fazer pedidos.');
      return;
    }

    const todayStr = hojeLocal();
    const newId = Date.now();
    // Imagens enviadas com o pedido: cada uma num documento próprio, ligadas ao primeiro comentário.
    const imagensIds = data.imagens?.length ? await salvarMidias(data.imagens, data.clientId, newId, true) : [];
    const newTask: Task = {
      id: newId,
      cliente_id: data.clientId,
      nome: data.nome,
      formato: data.formato,
      status: 'tarefa',
      origem: 'cliente',
      data: todayStr,
      descricao: data.descricao,
      objetivo: `Solicitado pelo cliente: ${data.descricao}`,
      previsao_entrega: data.previsao_entrega,
      slides: [],
      arquivos: (data.arquivos || []).map((a) => ({
        ...a,
        autor_nome: client?.nome_empresa || activeStaffName,
        autor_tipo: 'cliente' as const,
        criado_em: agora(),
        ts: Date.now(),
      })),
      comentarios: [
        {
          id: `c_${Date.now()}`,
          autor_tipo: 'cliente',
          autor_nome: client?.nome_empresa || 'Cliente',
          texto: `Nova solicitação enviada. Prazo desejado: ${formatarData(data.previsao_entrega) || 'A definir'}`,
          criado_em: agora(), ts: Date.now(), autor_uid: currentUser?.id,
          publico: true,
          ...(imagensIds.length ? { imagens: imagensIds } : {}),
        },
      ],
      criado_em: todayStr,
      status_desde: Date.now(),
    };
    if (!cabeNoDocumento(newTask)) {
      alert(`Os arquivos passaram do limite de tamanho do pedido. Envie os maiores por um link. ${LINK_DRIVE_DICA}`);
      return;
    }

    setTasks((prev) => [newTask, ...prev]);

    const newRequest: ClientRequest = {
      id: newId,
      cliente_id: data.clientId,
      nome: data.nome,
      formato: data.formato,
      descricao: data.descricao,
      previsao_entrega: data.previsao_entrega,
      status: 'tarefa',
      data: todayStr,
      arquivos: newTask.arquivos,
      comentarios: newTask.comentarios,
      criado_em: todayStr,
    };

    setRequests((prev) => [newRequest, ...prev]);

    // Save to Firestore 'requests' collection
    await setDoc(doc(db, 'requests', String(newId)), newRequest).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'requests')
    );

    const taskRef = doc(db, 'tasks', String(newId));
    await setDoc(taskRef, newTask).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'tasks')
    );

    addNotification({
      taskId: newId,
      clientId: data.clientId,
      clientName: client?.nome_empresa,
      title: 'Nova Solicitação de Cliente',
      message: `${client?.nome_empresa} enviou uma solicitação: "${data.nome}" (${data.formato}).`,
      type: 'request_received',
      targetRoles: ['admin', 'equipe'],
      targetClientId: data.clientId,
      actionTab: 'solicitacoes',
    });

    logAuditAction({
      clientId: data.clientId,
      clientName: client?.nome_empresa,
      action: 'request_create',
      actionLabel: 'Nova Solicitação Enviada',
      description: `${client?.nome_empresa || 'Cliente'} enviou a solicitação "${data.nome}" (${data.formato}). Prazo desejado: ${formatarData(data.previsao_entrega) || 'A definir'}.`,
      actorName: activeStaffName,
      actorRole: role,
      taskId: newId,
      taskName: data.nome,
    });

    return newTask;
  };

  // Sem indicação explícita, o comentário da agência nasce interno; o do cliente é sempre público.
  // imagem: data URL já comprimida (o cliente pode anexar uma imagem junto com o comentário).
  // Grava cada imagem num documento próprio e devolve os ids (para o comentário guardar só a referência).
  const salvarMidias = async (urls: string[], clienteId: number, taskId: number, publico: boolean): Promise<string[]> => {
    const ids: string[] = [];
    for (const url of urls) {
      const m: Midia = { id: `img_${crypto.randomUUID()}`, cliente_id: clienteId, taskId, publico, url, autor_uid: currentUser?.id, ts: Date.now() };
      const ok = await setDoc(doc(db, 'midias', m.id), m)
        .then(() => true)
        .catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, 'midias');
          return false;
        });
      if (ok) ids.push(m.id);
    }
    return ids;
  };

  const carregarMidias = async (taskId: number, clienteId: number): Promise<Record<string, string>> => {
    // O cliente só pode pedir as públicas (as regras recusam a consulta sem esse filtro).
    const filtros = [where('cliente_id', '==', clienteId), where('taskId', '==', taskId)];
    if (role === 'cliente') filtros.push(where('publico', '==', true));
    const snap = await getDocs(query(collection(db, 'midias'), ...filtros)).catch((err) => {
      handleFirestoreError(err, OperationType.LIST, 'midias');
      return null;
    });
    const mapa: Record<string, string> = {};
    snap?.forEach((d) => {
      const m = d.data() as Midia;
      mapa[m.id] = m.url;
    });
    return mapa;
  };

  const addComment = async (taskId: number, texto: string, isPublic: boolean = false, imagens: string[] = [], mencoes: Mencao[] = []) => {
    if (!texto.trim() && imagens.length === 0) return;
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;
    if (role === 'cliente') isPublic = true;
    const imagensIds = imagens.length ? await salvarMidias(imagens, targetTask.cliente_id, taskId, isPublic) : [];

    const newComment: TaskComment = {
      id: `c_${crypto.randomUUID()}`,
      autor_tipo: role,
      autor_nome: activeStaffName,
      texto: texto.trim() || (imagensIds.length > 1 ? '(imagens)' : '(imagem)'),
      criado_em: agora(),
      ts: Date.now(),
      autor_uid: currentUser?.id,
      publico: isPublic,
      ...(imagensIds.length ? { imagens: imagensIds } : {}),
      // Comentário interno não marca cliente (ele não veria o comentário).
      ...(mencoes.length ? { mencoes: isPublic ? mencoes : mencoes.filter((m) => m.tipo !== 'cliente') } : {}),
    };

    if (isPublic) {
      const taskRef = doc(db, 'tasks', String(taskId));
      await setDoc(taskRef, { comentarios: arrayUnion(newComment) }, { merge: true }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, 'tasks')
      );
    } else {
      // Comentário interno fica fora do documento da demanda: o cliente nunca o recebe.
      await setDoc(doc(db, 'comentarios_internos', newComment.id), {
        ...newComment,
        taskId,
        cliente_id: targetTask.cliente_id,
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'comentarios_internos'));
    }

    const client = clients.find((c) => c.id === targetTask.cliente_id);
    addNotification({
      taskId,
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      title: 'Novo Comentário em Demanda',
      message: `${activeStaffName} comentou em "${targetTask.nome}": "${texto.slice(0, 60)}"`,
      type: 'comment_added',
      targetRoles: isPublic ? ['admin', 'equipe', 'cliente'] : ['admin', 'equipe'],
      targetClientId: targetTask.cliente_id,
      actionTab: 'calendario',
    });
    await avisarMencoes(newComment.mencoes || [], {
      onde: `na demanda "${targetTask.nome}"`,
      texto: newComment.texto,
      publico: isPublic,
      taskId,
      clienteId: targetTask.cliente_id,
      actionTab: 'calendario',
    });
  };

  const addTaskAttachment = async (taskId: number, arquivo: UploadedAttachment) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;
    // Registra quem enviou e quando (aparece ao lado do anexo).
    const file: UploadedAttachment = { ...arquivo, autor_nome: activeStaffName, autor_tipo: role, criado_em: agora(), ts: Date.now() };
    const raw = rawTasks.find((t) => t.id === taskId);
    if (!cabeNoDocumento({ ...raw, arquivos: [...(raw?.arquivos || []), file] })) {
      alert(`Esta demanda já está no limite de tamanho (lâminas + anexos). ${LINK_DRIVE_DICA}`);
      return;
    }

    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, arquivos: [...(t.arquivos || []), file] } : t))
    );

    const taskRef = doc(db, 'tasks', String(taskId));
    await setDoc(taskRef, { arquivos: arrayUnion(file) }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );
    await atualizarCopiaPublica(taskId, { arquivos: [...(raw?.arquivos || []), file] });

    const client = clients.find((c) => c.id === targetTask.cliente_id);
    logAuditAction({
      clientId: targetTask.cliente_id,
      clientName: client?.nome_empresa,
      action: 'file_upload',
      actionLabel: 'Upload de Arquivo / Anexo',
      description: `Arquivo anexo "${file.nome}" adicionado à demanda "${targetTask.nome}".`,
      actorName: activeStaffName,
      actorRole: role,
      taskId,
      taskName: targetTask.nome,
    });
  };

  const removeTaskAttachment = async (taskId: number, attachmentId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    const removed = (targetTask.arquivos || []).filter((a) => a.id === attachmentId);
    if (removed.length === 0) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, arquivos: (t.arquivos || []).filter((a) => a.id !== attachmentId) } : t
      )
    );

    const taskRef = doc(db, 'tasks', String(taskId));
    await setDoc(taskRef, { arquivos: arrayRemove(...removed) }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );
    await atualizarCopiaPublica(taskId, { arquivos: (targetTask.arquivos || []).filter((a) => a.id !== attachmentId) });
  };

  const toggleGoal = async (goalId: number) => {
    const targetGoal = goals.find((g) => g.id === goalId);
    if (!targetGoal) return;

    setGoals((prev) =>
      prev.map((g) => (g.id === goalId ? { ...g, feito: !targetGoal.feito } : g))
    );

    const goalRef = doc(db, 'goals', String(goalId));
    const feito = !targetGoal.feito;
    await setDoc(goalRef, { feito, feito_em: feito ? agora() : deleteField() }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'goals')
    );
  };

  const createGoal = async (texto: string, descricao?: string, clientId?: number) => {
    const newId = Date.now();
    const newGoal: ChecklistGoal = {
      id: newId,
      cliente_id: clientId,
      texto,
      descricao,
      feito: false,
      autor_nome: activeStaffName,
      criado_em: hojeLocal(),
    };

    setGoals((prev) => [newGoal, ...prev]);

    const goalRef = doc(db, 'goals', String(newId));
    await setDoc(goalRef, newGoal).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'goals')
    );
  };

  const updateInternalTaskStatus = async (id: number, status: 'pendente' | 'fazendo' | 'concluida') => {
    setInternalTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status } : t))
    );

    const itRef = doc(db, 'internal_tasks', String(id));
    await setDoc(
      itRef,
      { status, concluido_em: status === 'concluida' ? agora() : deleteField() },
      { merge: true }
    ).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'internal_tasks')
    );
  };

  const createInternalTask = async (data: {
    equipe_id?: number;
    cliente_id?: number;
    titulo: string;
    descricao?: string;
    prazo?: string;
  }) => {
    const newId = Date.now();
    const newTask: InternalTask = {
      id: newId,
      ...data,
      // Quem é da equipe só cria demandas internas para si mesmo.
      equipe_id: role === 'equipe' ? currentUser?.equipe_id : data.equipe_id,
      status: 'pendente',
      autor_nome: activeStaffName,
      criado_em: hojeLocal(),
    };

    setInternalTasks((prev) => [newTask, ...prev]);

    const itRef = doc(db, 'internal_tasks', String(newId));
    await setDoc(itRef, newTask).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'internal_tasks')
    );
  };

  const updateJornadaStatus = async (stepId: number, status: 'pendente' | 'andamento' | 'concluido') => {
    const step = jornada.find((j) => j.id === stepId);
    const jRef = doc(db, 'jornada', String(stepId));
    await setDoc(jRef, { status }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'jornada')
    );

    // Avanço automático: concluir uma etapa coloca a próxima (na ordem do catálogo) da mesma sessão em andamento.
    if (status === 'concluido' && step && step.sessao !== 'docs') {
      const daSessao = ordenarEtapas(jornada.filter((j) => j.cliente_id === step.cliente_id && j.sessao === step.sessao));
      const proxima = daSessao[daSessao.findIndex((j) => j.id === step.id) + 1];
      if (proxima && proxima.status === 'pendente') {
        await setDoc(doc(db, 'jornada', String(proxima.id)), { status: 'andamento' }, { merge: true }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, 'jornada')
        );
        addNotification({
          clientId: step.cliente_id,
          clientName: clients.find((c) => c.id === step.cliente_id)?.nome_empresa,
          title: 'Jornada avançou',
          message: `"${step.titulo}" foi concluída. Próxima etapa: "${proxima.titulo}".`,
          type: 'task_updated',
          targetRoles: ['admin', 'equipe', 'cliente'],
          targetClientId: step.cliente_id,
          actionTab: 'jornada',
        });
      }
    }
  };

  // ---------- Comentários da jornada (agência e cliente conversam em cada etapa) ----------
  const addJornadaComment = async (stepId: number, texto: string, mencoes: Mencao[] = []) => {
    const step = jornada.find((j) => j.id === stepId);
    if (!step || !texto.trim()) return;
    const c: TaskComment = {
      id: `jc_${crypto.randomUUID()}`,
      autor_tipo: role,
      autor_nome: activeStaffName,
      autor_uid: currentUser?.id,
      texto: texto.trim(),
      criado_em: agora(),
      ts: Date.now(),
      publico: true,
      ...(mencoes.length ? { mencoes } : {}),
    };
    await setDoc(doc(db, 'jornada_comentarios', c.id), { ...c, stepId, cliente_id: step.cliente_id }).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'jornada_comentarios')
    );
    addNotification({
      clientId: step.cliente_id,
      clientName: clients.find((cl) => cl.id === step.cliente_id)?.nome_empresa,
      title: 'Novo comentário na jornada',
      message: `${activeStaffName} comentou em "${step.titulo}": "${texto.slice(0, 60)}"`,
      type: 'comment_added',
      targetRoles: role === 'cliente' ? ['admin', 'equipe'] : ['admin', 'equipe', 'cliente'],
      targetClientId: step.cliente_id,
      actionTab: 'jornada',
    });
    await avisarMencoes(mencoes, { onde: `na etapa "${step.titulo}" da jornada`, texto: c.texto, publico: true, clienteId: step.cliente_id, actionTab: 'jornada' });
  };

  const deleteJornadaComment = async (commentId: string) => {
    await deleteDoc(doc(db, 'jornada_comentarios', commentId)).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, 'jornada_comentarios')
    );
  };

  // ---------- Relatórios mensais ----------
  const createRelatorio = async (data: { cliente_id: number; mes: string; titulo: string; url: string; tipo?: 'link' | 'arquivo' }) => {
    if (role !== 'admin') return;
    const rel: Relatorio = {
      id: `rel_${crypto.randomUUID()}`,
      cliente_id: data.cliente_id,
      mes: data.mes,
      titulo: data.titulo.trim(),
      tipo: data.tipo || 'link',
      url: data.url.trim(),
      criado_em: agora(),
      ts: Date.now(),
    };
    await setDoc(doc(db, 'relatorios', rel.id), rel).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'relatorios')
    );
    addNotification({
      clientId: rel.cliente_id,
      clientName: clients.find((c) => c.id === rel.cliente_id)?.nome_empresa,
      title: 'Novo relatório disponível',
      message: rel.titulo,
      type: 'task_updated',
      targetRoles: ['cliente', 'admin'],
      targetClientId: rel.cliente_id,
      actionTab: 'relatorios',
    });
  };

  const deleteRelatorio = async (id: string) => {
    await deleteDoc(doc(db, 'relatorios', id)).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, 'relatorios')
    );
  };

  // ---------- Notas (recados da administração) ----------
  const createNota = async (texto: string, clienteIds: number[], equipeIds: number[], mencoes: Mencao[] = []) => {
    if (role !== 'admin' || !texto.trim() || (clienteIds.length === 0 && equipeIds.length === 0)) return;
    const nota: Nota = {
      id: `nota_${crypto.randomUUID()}`,
      texto: texto.trim().slice(0, 5000),
      autor_nome: activeStaffName,
      autor_uid: currentUser?.id,
      cliente_ids: clienteIds,
      equipe_ids: equipeIds,
      ...(mencoes.length ? { mencoes } : {}),
      criado_em: agora(),
      ts: Date.now(),
    };
    await setDoc(doc(db, 'notas', nota.id), nota).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'notas')
    );
    for (const cid of clienteIds) {
      addNotification({
        clientId: cid,
        clientName: clients.find((c) => c.id === cid)?.nome_empresa,
        title: 'Nova nota da VIC Brands',
        message: nota.texto.slice(0, 120),
        type: 'comment_added',
        targetRoles: ['cliente'],
        targetClientId: cid,
        actionTab: 'dashboard',
      });
    }
    await avisarMencoes(mencoes, { onde: 'numa nota', texto: nota.texto, publico: false, actionTab: 'dashboard' });
  };

  const deleteNota = async (id: string) => {
    await deleteDoc(doc(db, 'notas', id)).catch((err) => handleFirestoreError(err, OperationType.DELETE, 'notas'));
  };

  // Excluir comentário de demanda: interno (coleção própria) ou público (dentro da demanda, só admin).
  const deleteTaskComment = async (taskId: number, comment: TaskComment) => {
    if (!comment.publico) {
      await deleteDoc(doc(db, 'comentarios_internos', comment.id)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, 'comentarios_internos')
      );
      return;
    }
    const raw = rawTasks.find((t) => t.id === taskId);
    const original = (raw?.comentarios || []).find((c) => c.id === comment.id);
    if (!original) return;
    await setDoc(doc(db, 'tasks', String(taskId)), { comentarios: arrayRemove(original) }, { merge: true }).catch(
      (err) => handleFirestoreError(err, OperationType.UPDATE, 'tasks')
    );
  };

  const toggleClientLiberado = async (clientId: number) => {
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;

    const nextLiberado = !client.liberado;
    const clientRef = doc(db, 'clients', String(clientId));
    await setDoc(clientRef, { liberado: nextLiberado }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'clients')
    );

    addNotification({
      clientId,
      clientName: client.nome_empresa,
      title: nextLiberado ? 'Portal Liberado para o Cliente' : 'Cliente em Onboarding',
      message: nextLiberado
        ? `O acesso completo ao Portal foi liberado para ${client.nome_empresa}.`
        : `O acesso de ${client.nome_empresa} foi retornado para o estágio de Jornada & Onboarding.`,
      type: 'task_updated',
      targetRoles: ['admin', 'equipe', 'cliente'],
      targetClientId: clientId,
      actionTab: 'jornada',
    });
  };

  const addJornadaFile = async (
    stepId: number,
    file: { nome: string; url: string; publico: boolean; tipo?: 'link' | 'arquivo'; campo?: string }
  ) => {
    const step = jornada.find((j) => j.id === stepId);
    if (!step) return;

    const newFile: JornadaArquivo = {
      ...file,
      // O cliente só anexa no briefing, sempre visível para ele mesmo.
      ...(role === 'cliente' ? { publico: true } : {}),
      id: `file_${crypto.randomUUID()}`,
      stepId,
      cliente_id: step.cliente_id,
      criado_em: agora(),
      ts: Date.now(),
      autor_nome: activeStaffName,
      ...(currentUser?.id ? { autor_uid: currentUser.id } : {}),
    };

    await setDoc(doc(db, 'jornada_arquivos', newFile.id!), newFile).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'jornada_arquivos')
    );

    const client = clients.find((c) => c.id === step.cliente_id);
    logAuditAction({
      clientId: step.cliente_id,
      clientName: client?.nome_empresa,
      action: 'file_upload',
      actionLabel: 'Upload de Arquivo na Jornada',
      description: `Arquivo "${file.nome}" adicionado na etapa "${step.titulo}".`,
      actorName: activeStaffName,
      actorRole: role,
    });
  };

  const deleteJornadaFile = async (stepId: number, fileIndex: number) => {
    const step = jornada.find((j) => j.id === stepId);
    if (!step) return;

    // A tela informa a posição na lista da etapa; cada arquivo é um documento próprio.
    const file = (step.arquivos || [])[fileIndex];
    if (!file?.id) return;
    await deleteDoc(doc(db, 'jornada_arquivos', file.id)).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, 'jornada_arquivos')
    );
  };

  const toggleJornadaFilePublic = async (stepId: number, fileIndex: number) => {
    const step = jornada.find((j) => j.id === stepId);
    if (!step) return;

    const file = (step.arquivos || [])[fileIndex];
    if (!file?.id) return;
    await setDoc(doc(db, 'jornada_arquivos', file.id), { publico: !file.publico }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'jornada_arquivos')
    );
  };

  const updateJornadaBriefing = async (
    stepId: number,
    respostas: Record<string, any>,
    isFinalSubmit: boolean = false
  ) => {
    const step = jornada.find((j) => j.id === stepId);
    if (!step) return;

    const nextStatus = isFinalSubmit ? 'concluido' : step.status === 'pendente' ? 'andamento' : step.status;
    const jRef = doc(db, 'jornada', String(stepId));
    await setDoc(
      jRef,
      {
        briefing_respostas: respostas,
        briefing_rascunho: !isFinalSubmit,
        status: nextStatus,
      },
      { merge: true }
    ).catch((err) => handleFirestoreError(err, OperationType.UPDATE, 'jornada'));

    const client = clients.find((c) => c.id === step.cliente_id);
    if (isFinalSubmit && client) {
      const qual = step.passo === 'briefing_basico' ? 'Briefing Básico' : 'Briefing Extenso';
      addNotification({
        clientId: client.id,
        clientName: client.nome_empresa,
        title: `${qual} Enviado`,
        message: `${client.nome_empresa} concluiu e enviou as respostas do ${qual}.`,
        type: 'request_received',
        targetRoles: ['admin', 'equipe'],
        targetClientId: client.id,
        actionTab: 'jornada',
      });
    }
  };

  // ---------- Acessos (login e senha) de clientes e equipe ----------
  // Sem o plano pago não dá para trocar a senha de outra pessoa direto no Firebase. Então a troca
  // cria um acesso novo (com o login e a senha escolhidos), move o perfil para ele e desliga o antigo.

  /** Alguém (cliente, equipe ou administração) já usa este login? */
  const usuarioEmUso = async (usuario: string, exceto?: string) => {
    const snap = await getDocs(query(collection(db, 'users'), where('usuario', '==', usuario)));
    return snap.docs.some((d) => d.id !== exceto);
  };

  /** Cria a conta de login e anota em "logins" qual e-mail interno vale para este usuário. */
  const criarAcesso = async (usuario: string, senha: string): Promise<string> => {
    let email = usuarioToEmail(usuario);
    let uid: string;
    try {
      uid = await createLoginAccountEmail(email, senha);
    } catch (err) {
      // O e-mail padrão já existe (acesso antigo desligado): usa um e-mail interno novo.
      if ((err as { code?: string })?.code !== 'auth/email-already-in-use') throw new Error(authErrorMessage(err));
      email = `${usuario}+${Date.now().toString(36)}@${LOGIN_EMAIL_DOMAIN}`;
      try {
        uid = await createLoginAccountEmail(email, senha);
      } catch (err2) {
        throw new Error(authErrorMessage(err2));
      }
    }
    // Esse registro é lido antes do login (sem conta): guarda só o e-mail interno.
    await setDoc(doc(db, 'logins', usuario), { email }).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'logins');
      throw new Error('A conta foi criada, mas não deu para registrar o login. Tente de novo.');
    });
    return uid;
  };

  // Guarda login e senha do cliente para a administração consultar depois.
  const guardarCredencial = async (clienteId: number, usuario: string, senha: string) => {
    const c: Credencial = { cliente_id: clienteId, usuario, senha, atualizado_em: agora() };
    await setDoc(doc(db, 'credenciais', String(clienteId)), c).catch((err) =>
      handleFirestoreError(err, OperationType.WRITE, 'credenciais')
    );
  };

  const changeAccess = async (
    tipo: 'cliente' | 'equipe' | 'admin',
    idOuUid: number | string,
    novoUsuarioInput: string,
    novaSenha: string
  ): Promise<void> => {
    if (tipo === 'admin') return changeAdminAccess(String(idOuUid), novoUsuarioInput, novaSenha);
    const id = Number(idOuUid);
    if (role !== 'admin') throw new Error('Só a administração troca acessos.');
    const atual = tipo === 'cliente' ? clients.find((c) => c.id === id) : team.find((t) => t.id === id);
    if (!atual) throw new Error('Cadastro não encontrado.');
    const novoUsuario = normalizeUsuario(novoUsuarioInput || atual.usuario);
    if (!/^[a-z0-9._-]{2,40}$/.test(novoUsuario)) throw new Error('Login inválido: use de 2 a 40 letras, números, ponto, hífen ou _.');
    if (novaSenha.length < MIN_SENHA) throw new Error(`A senha precisa ter pelo menos ${MIN_SENHA} caracteres.`);

    const uidAntigo = await findUid(tipo === 'cliente' ? 'cliente_id' : 'equipe_id', id, atual.uid);
    const mudouLogin = novoUsuario !== atual.usuario;
    if (mudouLogin && (await usuarioEmUso(novoUsuario, uidAntigo))) throw new Error('Esse login já é usado por outra pessoa. Escolha outro.');

    const perfilAntigo = uidAntigo ? await getDoc(doc(db, 'users', uidAntigo)) : null;
    const novoUid = await criarAcesso(novoUsuario, novaSenha);

    // Perfil novo primeiro (com o mesmo papel/cliente); depois o cadastro aponta para ele; por fim o antigo sai.
    const perfil: UserAccount = {
      ...((perfilAntigo?.exists() ? perfilAntigo.data() : {}) as UserAccount),
      ...(tipo === 'cliente'
        ? { role: 'cliente' as const, cliente_id: id, nome: (atual as Client).nome_empresa }
        : { role: 'equipe' as const, equipe_id: id, nome: (atual as TeamMember).nome }),
      id: novoUid,
      usuario: novoUsuario,
      ativo: atual.ativo !== false,
    };
    await setDoc(doc(db, 'users', novoUid), perfil);
    await setDoc(doc(db, tipo === 'cliente' ? 'clients' : 'team', String(id)), { usuario: novoUsuario, uid: novoUid }, { merge: true });
    if (mudouLogin) await setDoc(doc(db, 'logins', atual.usuario), { inativo: true, substituido_por: novoUsuario });
    if (uidAntigo && uidAntigo !== novoUid) await deleteDoc(doc(db, 'users', uidAntigo));
    if (tipo === 'cliente') await guardarCredencial(id, novoUsuario, novaSenha);
    else {
      if (uidAntigo) await deleteDoc(doc(db, 'credenciais', `usr_${uidAntigo}`)).catch(() => undefined);
      await guardarCredencialPessoa(novoUid, novoUsuario, novaSenha, 'equipe', (atual as TeamMember).nome);
    }

    logAuditAction({
      clientId: tipo === 'cliente' ? id : undefined,
      clientName: tipo === 'cliente' ? (atual as Client).nome_empresa : undefined,
      action: 'workflow_change',
      actionLabel: 'Acesso Alterado',
      description: `${tipo === 'cliente' ? 'Cliente' : 'Equipe'} "${'nome_empresa' in atual ? atual.nome_empresa : atual.nome}": ${
        mudouLogin ? `login trocado de @${atual.usuario} para @${novoUsuario} e senha redefinida` : 'senha redefinida'
      }.`,
      actorName: activeStaffName,
      actorRole: role,
    });
  };

  // ---------- Administradores ----------
  // Admin não tem cadastro em "team": é só o perfil em users com role "admin".

  /** Guarda login e senha de uma pessoa da agência (equipe/administração) para a administração consultar. */
  const guardarCredencialPessoa = async (uid: string, usuario: string, senha: string, tipo: 'equipe' | 'admin', nome: string) => {
    const c: Credencial = { uid, usuario, senha, tipo, nome, atualizado_em: agora() };
    await setDoc(doc(db, 'credenciais', `usr_${uid}`), c).catch((err) =>
      handleFirestoreError(err, OperationType.WRITE, 'credenciais')
    );
  };

  const adminsAtivos = () => administradores.filter((a) => a.ativo !== false);
  const travaAdmin = (uid: string, acao: string) => {
    if (role !== 'admin') throw new Error('Só a administração mexe nos administradores.');
    if (uid === currentUser?.id) throw new Error(`Você não pode ${acao} a sua própria conta (peça a outra pessoa da administração).`);
    const alvo = administradores.find((a) => a.id === uid);
    if (alvo && alvo.ativo !== false && adminsAtivos().length <= 1) {
      throw new Error('É o último administrador ativo: o portal ficaria sem administração.');
    }
  };

  const createAdmin = async (dados: { nome: string; usuario: string }, senha: string) => {
    if (role !== 'admin') throw new Error('Só a administração cadastra administradores.');
    const usuario = normalizeUsuario(dados.usuario);
    if (await usuarioEmUso(usuario)) throw new Error('Já existe uma conta com esse usuário. Escolha outro.');
    const uid = await criarAcesso(usuario, senha);
    const perfil: UserAccount = { id: uid, usuario, nome: dados.nome.trim(), role: 'admin', ativo: true };
    await setDoc(doc(db, 'users', uid), perfil).catch((err) => {
      handleFirestoreError(err, OperationType.CREATE, 'users');
      throw new Error('A conta de login foi criada, mas o perfil não foi salvo. Avise o suporte antes de tentar de novo.');
    });
    await guardarCredencialPessoa(uid, usuario, senha, 'admin', perfil.nome);
    logAuditAction({
      action: 'workflow_change',
      actionLabel: 'Administrador Criado',
      description: `${perfil.nome} (@${usuario}) agora faz parte da administração.`,
      actorName: activeStaffName,
      actorRole: role,
    });
  };

  const updateAdminNome = async (uid: string, nome: string) => {
    if (role !== 'admin' || !nome.trim()) return;
    await setDoc(doc(db, 'users', uid), { nome: nome.trim() }, { merge: true });
  };

  const setAdminAtivo = async (uid: string, ativo: boolean) => {
    if (!ativo) travaAdmin(uid, 'desativar');
    await setDoc(doc(db, 'users', uid), { ativo }, { merge: true });
  };

  const deleteAdmin = async (uid: string) => {
    travaAdmin(uid, 'excluir');
    await deleteDoc(doc(db, 'users', uid));
    await deleteDoc(doc(db, 'credenciais', `usr_${uid}`)).catch(() => undefined);
  };

  /** Pessoa da equipe passa a ser administradora (vê todos os clientes). */
  const promoverParaAdmin = async (memberId: number) => {
    if (role !== 'admin') throw new Error('Só a administração promove.');
    const m = team.find((t) => t.id === memberId);
    if (!m) throw new Error('Pessoa não encontrada.');
    const uid = await findUid('equipe_id', memberId, m.uid);
    if (!uid) throw new Error('Essa pessoa não tem conta de login. Defina uma senha para ela primeiro.');
    await setDoc(doc(db, 'users', uid), { role: 'admin', equipe_id: deleteField(), cargo: deleteField(), nome: m.nome }, { merge: true });
    // O cadastro da equipe fica guardado (com os clientes vinculados) caso volte para a equipe.
    await setDoc(doc(db, 'team', String(memberId)), { promovido_admin: true, uid }, { merge: true });
    await setDoc(doc(db, 'credenciais', `usr_${uid}`), { tipo: 'admin' }, { merge: true }).catch(() => undefined);
    logAuditAction({
      action: 'workflow_change',
      actionLabel: 'Promovido a Administrador',
      description: `${m.nome} (@${m.usuario}) passou da equipe para a administração.`,
      actorName: activeStaffName,
      actorRole: role,
    });
  };

  /** Administrador volta a ser da equipe (sem clientes vinculados; vincule depois em Equipe). */
  const rebaixarParaEquipe = async (uid: string, cargo: string) => {
    travaAdmin(uid, 'tirar da administração');
    const a = administradores.find((x) => x.id === uid);
    if (!a) throw new Error('Administrador não encontrado.');
    // Se já foi da equipe, recupera o mesmo cadastro (e os clientes que tinha); senão cria um novo.
    const antigo = teamRaw.find((t) => t.uid === uid && t.promovido_admin);
    const novoId = antigo ? antigo.id : Math.max(0, ...teamRaw.map((t) => t.id)) + 1;
    const membro: TeamMember = {
      id: novoId,
      nome: a.nome,
      usuario: a.usuario,
      cargo: cargo.trim() || antigo?.cargo || 'Equipe',
      ativo: a.ativo !== false,
      clientes_ids: antigo?.clientes_ids || [],
      uid,
    };
    await setDoc(doc(db, 'team', String(novoId)), { ...membro, promovido_admin: deleteField() }, { merge: true });
    await setDoc(doc(db, 'users', uid), { role: 'equipe', equipe_id: novoId, cargo: membro.cargo }, { merge: true });
    await setDoc(doc(db, 'credenciais', `usr_${uid}`), { tipo: 'equipe' }, { merge: true }).catch(() => undefined);
    logAuditAction({
      action: 'workflow_change',
      actionLabel: 'Saiu da Administração',
      description: `${a.nome} (@${a.usuario}) passou da administração para a equipe.`,
      actorName: activeStaffName,
      actorRole: role,
    });
  };

  /** Troca login/senha de um administrador (mesmo esquema do cliente: acesso novo e o antigo desligado). */
  const changeAdminAccess = async (uid: string, novoUsuarioInput: string, novaSenha: string) => {
    if (role !== 'admin') throw new Error('Só a administração troca acessos.');
    if (uid === currentUser?.id) throw new Error('Para trocar a sua própria senha, use "Minha conta" no menu.');
    const a = administradores.find((x) => x.id === uid);
    if (!a) throw new Error('Administrador não encontrado.');
    const novoUsuario = normalizeUsuario(novoUsuarioInput || a.usuario);
    if (!/^[a-z0-9._-]{2,40}$/.test(novoUsuario)) throw new Error('Login inválido: use de 2 a 40 letras, números, ponto, hífen ou _.');
    if (novaSenha.length < MIN_SENHA) throw new Error(`A senha precisa ter pelo menos ${MIN_SENHA} caracteres.`);
    const mudouLogin = novoUsuario !== a.usuario;
    if (mudouLogin && (await usuarioEmUso(novoUsuario, uid))) throw new Error('Esse login já é usado por outra pessoa. Escolha outro.');
    const novoUid = await criarAcesso(novoUsuario, novaSenha);
    await setDoc(doc(db, 'users', novoUid), { ...a, id: novoUid, usuario: novoUsuario, role: 'admin' });
    if (mudouLogin) await setDoc(doc(db, 'logins', a.usuario), { inativo: true, substituido_por: novoUsuario });
    await deleteDoc(doc(db, 'users', uid));
    await deleteDoc(doc(db, 'credenciais', `usr_${uid}`)).catch(() => undefined);
    await guardarCredencialPessoa(novoUid, novoUsuario, novaSenha, 'admin', a.nome);
  };

  // Cria o cliente com login próprio. A conta de acesso é criada primeiro:
  // se o usuário já existir, nada é gravado e o erro volta para a tela.
  const createClient = async (clientData: Omit<Client, 'id'>, senha: string): Promise<Client> => {
    if (role !== 'admin') throw new Error('Só a administração cadastra clientes.');
    const usuario = normalizeUsuario(clientData.usuario);

    if (await usuarioEmUso(usuario)) throw new Error('Já existe uma conta com esse usuário. Escolha outro.');
    const uid = await criarAcesso(usuario, senha);

    // Número novo nunca repete o de um cliente excluído (o log de auditoria guarda os números já usados),
    // para um cliente novo não herdar notas/relatórios/avisos de um antigo.
    const usados = [...clients.map((c) => c.id), ...auditLogs.map((l) => l.clientId ?? 0)];
    const newId = Math.max(0, ...usados) + 1;
    const newClient: Client = {
      ...clientData,
      usuario,
      id: newId,
      uid,
    };

    const falhou = (colecao: string) => (err: unknown) => {
      handleFirestoreError(err, OperationType.CREATE, colecao);
      throw new Error('A conta de login foi criada, mas o cadastro não foi salvo. Avise o suporte antes de tentar de novo.');
    };
    const clientRef = doc(db, 'clients', String(newId));
    // Antes de gravar o cliente: o completador automático da jornada vê o cliente novo
    // assim que ele é gravado e duplicaria as etapas que este cadastro cria logo abaixo.
    etapasEmCriacao.current.add(newId);
    await setDoc(clientRef, newClient).catch((err) => {
      etapasEmCriacao.current.delete(newId);
      return falhou('clients')(err);
    });

    const newUser: UserAccount = {
      id: uid,
      usuario,
      nome: newClient.nome_empresa,
      role: 'cliente',
      cliente_id: newId,
      ativo: true,
    };
    await setDoc(doc(db, 'users', uid), newUser).catch(falhou('users'));
    await guardarCredencial(newId, usuario, senha);

    // Jornada do plano (mesmo catálogo do portal antigo); boas-vindas já começa em andamento.
    const steps = etapasFaltando(newClient, [], Date.now()).map((s) =>
      s.passo === 'boas_vindas' ? { ...s, status: 'andamento' as const } : s
    );
    for (const s of steps) {
      await setDoc(doc(db, 'jornada', String(s.id)), s).catch((err) =>
        handleFirestoreError(err, OperationType.CREATE, 'jornada')
      );
    }
    etapasEmCriacao.current.delete(newId);

    return newClient;
  };

  // ---------- Edição de cadastros (só administração) ----------

  // Uid da conta de login de um cliente ou colaborador (cadastros antigos podem não ter o campo).
  const findUid = async (field: 'cliente_id' | 'equipe_id', id: number, known?: string) => {
    if (known) return known;
    const snap = await getDocs(query(collection(db, 'users'), where(field, '==', id)));
    return snap.empty ? undefined : snap.docs[0].id;
  };

  const updateClientInfo = async (
    clientId: number,
    data: Partial<Pick<Client, 'nome_empresa' | 'plano' | 'briefing_tipo' | 'contato' | 'grupo_whatsapp'>>
  ) => {
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;
    const gravar = data.grupo_whatsapp === '' ? { ...data, grupo_whatsapp: deleteField() } : data;
    await setDoc(doc(db, 'clients', String(clientId)), gravar, { merge: true });
    if (data.nome_empresa) {
      const uid = await findUid('cliente_id', clientId, client.uid);
      if (uid) await setDoc(doc(db, 'users', uid), { nome: data.nome_empresa }, { merge: true });
    }
  };

  // Desativar bloqueia o login na hora (as regras do banco checam "ativo" no perfil).
  const setClientAtivo = async (clientId: number, ativo: boolean) => {
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;
    await setDoc(doc(db, 'clients', String(clientId)), { ativo }, { merge: true });
    const uid = await findUid('cliente_id', clientId, client.uid);
    if (uid) await setDoc(doc(db, 'users', uid), { ativo }, { merge: true });
  };

  // Exclui o cliente e tudo dele. O log de auditoria fica, como histórico.
  const deleteClient = async (clientId: number) => {
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;
    const porCliente: Array<[string, string]> = [
      ['tasks', 'cliente_id'],
      ['requests', 'cliente_id'],
      ['jornada', 'cliente_id'],
      ['jornada_arquivos', 'cliente_id'],
      ['comentarios_internos', 'cliente_id'],
      ['midias', 'cliente_id'],
      ['jornada_comentarios', 'cliente_id'],
      ['relatorios', 'cliente_id'],
      ['goals', 'cliente_id'],
      ['internal_tasks', 'cliente_id'],
      ['notifications', 'targetClientId'],
    ];
    // Links públicos param de funcionar. "compartilhados" não pode ser listada (nem pela administração):
    // apaga cada cópia pelo código guardado na demanda.
    const comLink = await getDocs(query(collection(db, 'tasks'), where('cliente_id', '==', clientId)));
    for (const d of comLink.docs) {
      const token = (d.data() as Task).share_token;
      if (token) await deleteDoc(doc(db, 'compartilhados', token));
    }
    for (const [name, field] of porCliente) {
      const snap = await getDocs(query(collection(db, name), where(field, '==', clientId)));
      for (const d of snap.docs) await deleteDoc(d.ref);
    }
    // Notas: sai da lista de destinatários; a nota que era só dele é apagada.
    const notasDele = await getDocs(query(collection(db, 'notas'), where('cliente_ids', 'array-contains', clientId)));
    for (const d of notasDele.docs) {
      const n = d.data() as Nota;
      if ((n.cliente_ids || []).length <= 1 && (n.equipe_ids || []).length === 0) await deleteDoc(d.ref);
      else await setDoc(d.ref, { cliente_ids: arrayRemove(clientId) }, { merge: true });
    }
    // Post-its: o mesmo, e o que era só dele sai do mural.
    const postItsDele = await getDocs(query(collection(db, 'atualizacoes'), where('cliente_ids', 'array-contains', clientId)));
    for (const d of postItsDele.docs) {
      const p = d.data() as { cliente_ids?: number[]; para_equipe?: boolean };
      if ((p.cliente_ids || []).length <= 1 && !p.para_equipe) await deleteDoc(d.ref);
      else await setDoc(d.ref, { cliente_ids: arrayRemove(clientId) }, { merge: true });
    }
    const uid = await findUid('cliente_id', clientId, client.uid);
    if (uid) await deleteDoc(doc(db, 'users', uid));
    await deleteDoc(doc(db, 'credenciais', String(clientId))).catch(() => undefined);
    await deleteDoc(doc(db, 'clients', String(clientId)));
    // Tira o cliente das carteiras da equipe.
    for (const m of team.filter((t) => t.clientes_ids.includes(clientId))) {
      await updateTeamMemberClients(m.id, m.clientes_ids.filter((id) => id !== clientId));
    }
    logAuditAction({
      clientId,
      clientName: client.nome_empresa,
      action: 'workflow_change',
      actionLabel: 'Cliente Excluído',
      description: `Cliente "${client.nome_empresa}" (@${client.usuario}) excluído com todas as demandas e a jornada.`,
      actorName: activeStaffName,
      actorRole: role,
    });
  };

  const updateTeamMemberInfo = async (memberId: number, data: Partial<Pick<TeamMember, 'nome' | 'cargo'>>) => {
    const member = team.find((t) => t.id === memberId);
    if (!member) return;
    await setDoc(doc(db, 'team', String(memberId)), data, { merge: true });
    const uid = await findUid('equipe_id', memberId, member.uid);
    if (uid) await setDoc(doc(db, 'users', uid), data, { merge: true });
  };

  const setTeamMemberAtivo = async (memberId: number, ativo: boolean) => {
    const member = team.find((t) => t.id === memberId);
    if (!member) return;
    await setDoc(doc(db, 'team', String(memberId)), { ativo }, { merge: true });
    const uid = await findUid('equipe_id', memberId, member.uid);
    if (uid) await setDoc(doc(db, 'users', uid), { ativo }, { merge: true });
  };

  const deleteTeamMember = async (memberId: number) => {
    const member = team.find((t) => t.id === memberId);
    if (!member) return;
    const uid = await findUid('equipe_id', memberId, member.uid);
    if (uid) await deleteDoc(doc(db, 'users', uid));
    await deleteDoc(doc(db, 'team', String(memberId)));
    // O que era só dessa pessoa (demandas internas e metas) sai junto; nas notas ela deixa de ser destinatária.
    for (const name of ['internal_tasks', 'goals']) {
      const snap = await getDocs(query(collection(db, name), where('equipe_id', '==', memberId)));
      for (const d of snap.docs) await deleteDoc(d.ref);
    }
    const notasDela = await getDocs(query(collection(db, 'notas'), where('equipe_ids', 'array-contains', memberId)));
    for (const d of notasDela.docs) {
      const n = d.data() as Nota;
      if ((n.equipe_ids || []).length <= 1 && (n.cliente_ids || []).length === 0) await deleteDoc(d.ref);
      else await setDoc(d.ref, { equipe_ids: arrayRemove(memberId) }, { merge: true });
    }
  };

  // Troca da própria senha: confirma a senha atual antes (exigência do Firebase).
  const changeOwnPassword = async (senhaAtual: string, novaSenha: string): Promise<LoginResult> => {
    // Cliente não troca a própria senha: a administração define e guarda (ver credenciais).
    if (role === 'cliente') return { ok: false, message: 'Para trocar a senha, fale com a VIC Brands.' };
    const user = auth.currentUser;
    if (!user?.email) return { ok: false, message: 'Sessão expirada. Entre de novo.' };
    if (novaSenha.length < MIN_SENHA) {
      return { ok: false, message: `A nova senha precisa ter pelo menos ${MIN_SENHA} caracteres.` };
    }
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, senhaAtual));
      await updatePassword(user, novaSenha);
      return { ok: true };
    } catch (err) {
      return { ok: false, message: authErrorMessage(err) };
    }
  };

  const updateTeamMemberClients = async (memberId: number, clientIds: number[]) => {
    const memberRef = doc(db, 'team', String(memberId));
    await setDoc(memberRef, { clientes_ids: clientIds }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'team')
    );
  };

  const createTeamMember = async (data: Omit<TeamMember, 'id'>, senha: string): Promise<TeamMember> => {
    if (role !== 'admin') throw new Error('Só a administração cadastra a equipe.');
    const usuario = normalizeUsuario(data.usuario);

    if (await usuarioEmUso(usuario)) throw new Error('Já existe uma conta com esse usuário. Escolha outro.');
    const uid = await criarAcesso(usuario, senha);

    const newId = Math.max(0, ...teamRaw.map((t) => t.id)) + 1;
    const newMember: TeamMember = {
      ...data,
      usuario,
      id: newId,
      uid,
    };

    const falhou = (colecao: string) => (err: unknown) => {
      handleFirestoreError(err, OperationType.CREATE, colecao);
      throw new Error('A conta de login foi criada, mas o cadastro não foi salvo. Avise o suporte antes de tentar de novo.');
    };
    const memberRef = doc(db, 'team', String(newId));
    await setDoc(memberRef, newMember).catch(falhou('team'));

    const newUser: UserAccount = {
      id: uid,
      usuario,
      nome: newMember.nome,
      role: 'equipe',
      equipe_id: newId,
      cargo: newMember.cargo,
      ativo: true,
    };
    await setDoc(doc(db, 'users', uid), newUser).catch(falhou('users'));
    await guardarCredencialPessoa(uid, usuario, senha, 'equipe', newMember.nome);

    return newMember;
  };

  const addNotification = async (notifData: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
    const newId = `notif_${crypto.randomUUID()}`;
    const newNotif = {
      ...notifData,
      id: newId,
      createdAt: agora(),
      ts: Date.now(),
      readBy: [] as string[],
      dismissedBy: [] as string[],
    };

    const notifRef = doc(db, 'notifications', newId);
    await setDoc(notifRef, newNotif).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, 'notifications')
    );
  };

  // ---------- Marcações com @ ----------
  // Quem pode ser marcado: administração e equipe ativas e, conforme o lugar, o cliente da demanda/etapa ou todos.
  const pessoasMarcaveis = (clientes: number | 'todos' | null): Mencao[] => {
    if (role === 'cliente') return [];
    const ativos = usuarios.filter((u) => u.ativo !== false && u.id && u.id !== currentUser?.id);
    const agencia = ativos
      .filter((u) => u.role === 'admin' || u.role === 'equipe')
      .map((u) => ({ uid: u.id!, nome: u.nome || u.usuario, tipo: u.role }));
    const doCliente = ativos
      .filter((u) => u.role === 'cliente' && u.cliente_id !== undefined && (clientes === 'todos' || u.cliente_id === clientes))
      .map((u) => ({ uid: u.id!, nome: clients.find((c) => c.id === u.cliente_id)?.nome_empresa || u.nome, tipo: 'cliente' as const }));
    const porNome = (a: Mencao, b: Mencao) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
    return [...agencia.sort(porNome), ...doCliente.sort(porNome)];
  };

  // Avisa quem foi marcado: no sininho do portal (cada um) e numa mensagem só no grupo do WhatsApp
  // (comentário que o cliente vê → grupo do cliente; interno ou nota → grupo da equipe).
  const avisarMencoes = async (
    mencoes: Mencao[],
    ctx: { onde: string; texto: string; publico: boolean; taskId?: number; clienteId?: number; actionTab: string }
  ) => {
    if (role === 'cliente') return;
    const unicos = mencoes.filter((m, i) => m.uid !== currentUser?.id && mencoes.findIndex((x) => x.uid === m.uid) === i);
    if (unicos.length === 0) return;
    for (const m of unicos) {
      await addNotification({
        taskId: ctx.taskId,
        clientId: ctx.clienteId,
        clientName: clients.find((c) => c.id === ctx.clienteId)?.nome_empresa,
        title: `${activeStaffName} marcou você`,
        message: `${ctx.onde}: "${ctx.texto.slice(0, 100)}"`,
        type: 'comment_added',
        targetRoles: [],
        targetUids: [m.uid],
        targetClientId: ctx.clienteId,
        actionTab: m.tipo === 'cliente' && ctx.actionTab === 'calendario' ? 'aprovacao' : ctx.actionTab,
      });
    }
    // "{marcados}" vira @número de cada um no WhatsApp (ou o nome, para quem não tem número cadastrado).
    const id = `wa_${crypto.randomUUID()}`;
    const texto =
      `🔔 *Portal VIC Brands*\n*${activeStaffName}* marcou {marcados} ${ctx.onde}:\n\n` +
      `“${ctx.texto.slice(0, 400)}”\n\nVeja no portal: https://cliente.agenciavic.com.br`;
    const paraCliente = ctx.publico && ctx.clienteId !== undefined;
    await setDoc(doc(db, 'avisos_whatsapp', id), {
      id,
      uids_destino: unicos.map((m) => m.uid),
      nomes_destino: unicos.map((m) => m.nome),
      destino: paraCliente ? 'cliente' : 'interno',
      ...(paraCliente ? { cliente_id: ctx.clienteId } : {}),
      texto,
      autor_uid: currentUser?.id,
      autor_nome: activeStaffName,
      ts: Date.now(),
      status: 'pendente',
    }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'avisos_whatsapp'));
  };

  // WhatsApp de alguém (só a administração grava). Guarda só os dígitos, com DDI 55 quando faltar.
  const setWhatsapp = async (uid: string, numero: string) => {
    if (role !== 'admin') return;
    let digitos = numero.replace(/\D/g, '');
    if (digitos.length === 10 || digitos.length === 11) digitos = `55${digitos}`;
    await setDoc(doc(db, 'users', uid), { whatsapp: digitos || deleteField() }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'users')
    );
  };

  const quandoNotif = (n: AppNotification) => n.ts ?? (Number(n.id.split('_')[1]) || 0);

  // Lida e "limpar" valem só para quem clicou (readBy / dismissedBy guardam o uid).
  const myUid = currentUser?.id ?? '';

  const notifications = useMemo(
    () =>
      [...rawNotifications, ...notifMencoes.filter((m) => !rawNotifications.some((n) => n.id === m.id))]
        .map((n) => ({ ...n, read: (n.readBy || []).includes(myUid) }))
        // Mais recentes primeiro. Os ids agora são aleatórios: ordena pelo ts (os antigos têm o horário no id).
        .sort((a, b) => quandoNotif(b) - quandoNotif(a)),
    [rawNotifications, notifMencoes, myUid]
  );

  // User notifications filtered by role & tenant
  const userNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if ((n.dismissedBy || []).includes(myUid)) return false;
      // Aviso pessoal (marcação com @): só para quem foi marcado.
      if (n.targetUids?.length) return n.targetUids.includes(myUid);
      if (role === 'cliente') {
        return n.targetRoles.includes('cliente') && n.targetClientId === currentUser?.cliente_id;
      }
      return n.targetRoles.includes(role);
    });
  }, [notifications, role, currentUser, myUid]);

  const unreadNotificationsCount = userNotifications.filter((n) => !n.read).length;

  const markNotificationAsRead = async (id: string) => {
    if (!myUid) return;
    await setDoc(doc(db, 'notifications', id), { readBy: arrayUnion(myUid) }, { merge: true }).catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, 'notifications')
    );
  };

  const markAllNotificationsAsRead = async () => {
    if (!myUid) return;
    for (const n of userNotifications.filter((x) => !x.read)) {
      await setDoc(doc(db, 'notifications', n.id), { readBy: arrayUnion(myUid) }, { merge: true }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, 'notifications')
      );
    }
  };

  const clearNotifications = async () => {
    if (!myUid) return;
    for (const n of userNotifications) {
      await setDoc(
        doc(db, 'notifications', n.id),
        { readBy: arrayUnion(myUid), dismissedBy: arrayUnion(myUid) },
        { merge: true }
      ).catch((err) => handleFirestoreError(err, OperationType.UPDATE, 'notifications'));
    }
  };

  return (
    <AppContext.Provider
      value={{
        authReady,
        isAuthenticated,
        currentUser,
        login,
        logout,
        role,
        activeClientId,
        setActiveClientId,
        activeTeamMemberId,
        setActiveTeamMemberId,
        currentTeamMember,
        clients,
        visibleClients,
        tasks,
        visibleTasks,
        requests,
        visibleRequests,
        team,
        internalTasks,
        goals,
        jornada,
        notifications,
        unreadNotificationsCount,
        userNotifications,
        auditLogs,
        logAuditAction,
        currentClient,
        activeStaffName,
        canCreateTask,
        canDeleteTask,
        canEditFullTask,
        canEditTaskStatusAndDrive,
        canViewInternalComments,
        canEditWorkflow,
        updateWorkflowStage,
        updateTaskStatus,
        updateTaskDate,
        approveTask,
        rejectTask,
        createTask,
        updateTask,
        deleteTask,
        bulkUpdateStatus,
        bulkMoveDate,
        bulkDelete,
        bulkSetCalendario,
        calendarios,
        createCalendario,
        renameCalendario,
        deleteCalendario,
        setTaskCalendarios,
        configStatus,
        credenciais,
        saveConfigStatus,
        createClientRequest,
        addComment,
        carregarMidias,
        addTaskAttachment,
        removeTaskAttachment,
        toggleGoal,
        createGoal,
        updateInternalTaskStatus,
        createInternalTask,
        updateJornadaStatus,
        toggleClientLiberado,
        addJornadaFile,
        deleteJornadaFile,
        toggleJornadaFilePublic,
        updateJornadaBriefing,
        createClient,
        updateTeamMemberClients,
        createTeamMember,
        updateClientInfo,
        setClientAtivo,
        deleteClient,
        updateTeamMemberInfo,
        setTeamMemberAtivo,
        deleteTeamMember,
        changeOwnPassword,
        changeAccess,
        administradores,
        usuarios,
        gruposWhatsapp,
        pessoasMarcaveis,
        avisarMencoes,
        setWhatsapp,
        createAdmin,
        updateAdminNome,
        setAdminAtivo,
        deleteAdmin,
        promoverParaAdmin,
        rebaixarParaEquipe,
        addJornadaComment,
        deleteJornadaComment,
        deleteTaskComment,
        relatorios,
        createRelatorio,
        deleteRelatorio,
        shareTask,
        revokeShare,
        notas,
        createNota,
        deleteNota,
        jornadaComentarios,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        clearNotifications,
        addNotification,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

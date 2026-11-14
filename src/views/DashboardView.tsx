import React, { useState } from 'react';
import { formatarData, hojeLocal } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { MuralAtualizacoes } from '../components/MuralAtualizacoes';
import { AgendaView } from './AgendaView';
import { BlocoRecolhivel } from '../components/BlocoRecolhivel';
import { STATUS_META, FORMAT_LABELS, Task, ChecklistGoal, estiloCardStatus, estaAtrasada, corTexto } from '../types';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  ArrowRight,
  ListTodo,
  Plus,
  Layers,
  Lock,
  History,
  LayoutGrid,
  Rocket,
  CalendarDays,
} from 'lucide-react';

interface DashboardViewProps {
  onSelectTask: (task: Task) => void;
  onNavigateTab: (tab: string) => void;
  onOpenNewTask: () => void;
  onOpenNewRequest: () => void;
  /** Agência: mostra só uma parte (aba Metas ou Demandas internas). */
  secao?: 'metas' | 'internas';
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onSelectTask,
  onNavigateTab,
  onOpenNewTask,
  onOpenNewRequest,
  secao,
}) => {
  const {
    role,
    activeStaffName,
    currentClient,
    clients,
    visibleClients,
    tasks,
    visibleTasks,
    goals,
    toggleGoal,
    createGoal,
    internalTasks,
    updateInternalTaskStatus,
    createInternalTask,
    activeClientId,
    team,
    currentTeamMember,
    jornada,
    auditLogs,
  } = useApp();

  const [newGoalText, setNewGoalText] = useState('');
  const [newGoalCliente, setNewGoalCliente] = useState<number | ''>('');
  const [showNewGoalInput, setShowNewGoalInput] = useState(false);
  // Metas são por cliente: a agência escolhe de qual cliente quer ver.
  const [metasCliente, setMetasCliente] = useState<number | 'todos'>('todos');
  const [newInternalTitle, setNewInternalTitle] = useState('');
  const [newInternalEquipe, setNewInternalEquipe] = useState<number | ''>('');
  const [newInternalCliente, setNewInternalCliente] = useState<number | ''>('');
  const [newInternalPrazo, setNewInternalPrazo] = useState('');
  const [showNewInternal, setShowNewInternal] = useState(false);

  // Check if client briefing is pending
  const clientBriefingStep = jornada.find(
    (j) => j.cliente_id === activeClientId && j.passo === 'briefing'
  );
  const isBriefingPending =
    role === 'cliente' && clientBriefingStep && clientBriefingStep.status !== 'concluido';

  // Relevant tasks strictly isolated by user hierarchy
  const relevantTasks = visibleTasks;

  // KPIs
  const pendingApprovals = relevantTasks.filter(
    (t) => t.status === 'aprovacao_copy' || t.status === 'aprovacao_final'
  );

  const inProduction = relevantTasks.filter(
    (t) =>
      t.status !== 'programado' &&
      t.status !== 'concluido' &&
      t.status !== 'tarefa'
  );

  // Pending requests: client sees only their own; staff sees according to assigned clients
  const pendingRequests = role === 'cliente'
    ? tasks.filter((t) => t.cliente_id === activeClientId && t.origem === 'cliente' && t.status === 'tarefa')
    : tasks.filter((t) => {
        if (role === 'equipe' && !currentTeamMember?.clientes_ids.includes(t.cliente_id)) {
          return false;
        }
        return t.origem === 'cliente' && t.status === 'tarefa';
      });

  const overdueTasks = relevantTasks.filter((t) => {
    const todayStr = hojeLocal();
    return estaAtrasada(t, todayStr);
  });

  // "Aguardando você": o cliente vê o que ele precisa aprovar; a agência e a equipe veem só o que
  // depende delas (correções pedidas pelo cliente e pedidos novos na triagem), nunca o que espera o cliente.
  const aguardandoVoce =
    role === 'cliente'
      ? pendingApprovals
      : [
          ...relevantTasks.filter((t) => t.status === 'correcao_copy' || t.status === 'correcao_design' || t.status === 'correcao_audiovisual'),
          ...pendingRequests,
        ];

  const nextUpcoming = relevantTasks
    .filter((t) => t.status !== 'concluido')
    .slice(0, 5);

  const relevantGoals = goals.filter((g) => {
    if (role === 'cliente') return g.cliente_id === activeClientId;
    if (role === 'equipe') {
      return !g.cliente_id || currentTeamMember?.clientes_ids.includes(g.cliente_id);
    }
    return true;
  });

  // Metas agrupadas por cliente (na ordem da lista de clientes; as sem cliente vão por último).
  const metasFiltradas =
    role === 'cliente' || metasCliente === 'todos'
      ? relevantGoals
      : relevantGoals.filter((g) => g.cliente_id === metasCliente);
  const gruposMetas: { clienteId: number | null; nome: string; metas: ChecklistGoal[] }[] = [
    ...visibleClients
      .map((c) => ({ clienteId: c.id as number | null, nome: c.nome_empresa, metas: metasFiltradas.filter((g) => g.cliente_id === c.id) }))
      .filter((grupo) => grupo.metas.length > 0),
  ];
  const semCliente = metasFiltradas.filter((g) => !g.cliente_id || !visibleClients.some((c) => c.id === g.cliente_id));
  if (semCliente.length > 0) gruposMetas.push({ clienteId: null, nome: 'Sem cliente', metas: semCliente });
  const metasAbertas = metasFiltradas.filter((g) => !g.feito).length;

  const relevantInternal = internalTasks.filter((it) => {
    // Cliente nunca vê; a equipe já recebe só as demandas internas dela (qualquer cliente).
    return role !== 'cliente';
  });

  const abrirNovaMeta = () => {
    setNewGoalCliente(metasCliente === 'todos' ? '' : metasCliente);
    setShowNewGoalInput(!showNewGoalInput);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalText.trim() || newGoalCliente === '') return;
    createGoal(newGoalText, undefined, newGoalCliente);
    setNewGoalText('');
    setShowNewGoalInput(false);
  };

  const handleAddInternal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInternalTitle.trim()) return;
    // Admin escolhe o responsável; quem é da equipe cria para si (o AppContext garante).
    if (role === 'admin' && newInternalEquipe === '') return;
    createInternalTask({
      titulo: newInternalTitle,
      equipe_id: newInternalEquipe === '' ? undefined : newInternalEquipe,
      cliente_id: newInternalCliente === '' ? undefined : newInternalCliente,
      prazo: newInternalPrazo || undefined,
    });
    setNewInternalTitle('');
    setNewInternalEquipe('');
    setNewInternalCliente('');
    setNewInternalPrazo('');
    setShowNewInternal(false);
  };

  const linkVerTodos = (tab: string, texto: string) => (
    <button
      type="button"
      onClick={() => onNavigateTab(tab)}
      className="text-xs font-bold text-[#0025ff] hover:underline flex items-center gap-1"
    >
      {texto} <ArrowRight className="w-3.5 h-3.5" />
    </button>
  );

  const renderMeta = (g: ChecklistGoal) => (
    <div
      key={g.id}
      onClick={() => role === 'admin' && toggleGoal(g.id)}
      className={`p-3 rounded-xl border text-xs transition-colors flex items-start gap-2.5 ${
        g.feito
          ? 'bg-neutral-50 border-neutral-200 text-neutral-400'
          : 'bg-white border-neutral-200 text-neutral-800 hover:border-neutral-400'
      } ${role === 'admin' ? 'cursor-pointer' : ''}`}
    >
      {/* Só visual: o clique na linha inteira é que marca/desmarca */}
      <input
        type="checkbox"
        checked={g.feito}
        readOnly
        tabIndex={-1}
        className="mt-0.5 rounded text-[#cfd53f] focus:ring-[#cfd53f] pointer-events-none"
      />
      <div className="flex-1">
        <div className={`font-semibold ${g.feito ? 'line-through' : ''}`}>{g.texto}</div>
        {g.descricao && <p className="text-[11px] text-neutral-500 mt-0.5">{g.descricao}</p>}
      </div>
    </div>
  );

  const blocoMetas = (
          <BlocoRecolhivel
            id="metas"
            icone={<ListTodo className="w-4 h-4 text-[#ba327f] shrink-0" />}
            titulo="Metas"
            subtitulo={role === 'cliente' ? 'Metas alinhadas com a VIC' : 'Metas e entregáveis de cada cliente'}
            contador={metasAbertas}
            acoes={
              role === 'admin' && (
                <button
                  type="button"
                  onClick={abrirNovaMeta}
                  title="Nova meta"
                  className="p-1 rounded-full text-neutral-600 hover:text-black hover:bg-neutral-100"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )
            }
          >
            <div className="space-y-3">
              {role !== 'cliente' && visibleClients.length > 1 && (
                <select
                  value={metasCliente}
                  onChange={(e) => setMetasCliente(e.target.value === 'todos' ? 'todos' : Number(e.target.value))}
                  className="w-full bg-neutral-50 border border-neutral-300 text-neutral-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  aria-label="Cliente das metas"
                >
                  <option value="todos">Todos os clientes</option>
                  {visibleClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_empresa}
                    </option>
                  ))}
                </select>
              )}

              {showNewGoalInput && (
                <form onSubmit={handleAddGoal} className="space-y-2 bg-neutral-50 p-3 rounded-xl border border-neutral-200">
                  <select
                    required
                    value={newGoalCliente}
                    onChange={(e) => setNewGoalCliente(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full text-xs bg-white border border-neutral-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  >
                    <option value="">Para qual cliente?</option>
                    {visibleClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome_empresa}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Nova meta..."
                      value={newGoalText}
                      onChange={(e) => setNewGoalText(e.target.value)}
                      className="flex-1 min-w-0 text-xs bg-white border border-neutral-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                    />
                    <button
                      type="submit"
                      disabled={!newGoalText.trim() || newGoalCliente === ''}
                      className="bg-[#1d1d1b] text-white px-3 py-1.5 rounded-lg text-xs font-bold uppercase disabled:opacity-40"
                    >
                      Salvar
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                {metasFiltradas.length === 0 ? (
                  <p className="text-xs text-neutral-400 italic">Nenhuma meta cadastrada.</p>
                ) : role === 'cliente' ? (
                  <div className="space-y-2">{metasFiltradas.map(renderMeta)}</div>
                ) : (
                  gruposMetas.map((grupo) => (
                    <div key={grupo.clienteId ?? 'sem'} className="space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                        <span className="truncate">{grupo.nome}</span>
                        <span className="shrink-0">
                          {grupo.metas.filter((g) => g.feito).length}/{grupo.metas.length}
                        </span>
                      </div>
                      {grupo.metas.map(renderMeta)}
                    </div>
                  ))
                )}
              </div>
            </div>
          </BlocoRecolhivel>
  );
  const blocoInternas = (
            <BlocoRecolhivel
              id="internas"
              icone={<Layers className="w-4 h-4 text-[#0025ff] shrink-0" />}
              titulo="Demandas Internas"
              subtitulo="Tarefas operacionais exclusivas da agência"
              contador={relevantInternal.filter((it) => it.status !== 'concluida').length}
              acoes={
                <button
                  type="button"
                  onClick={() => setShowNewInternal(!showNewInternal)}
                  title="Nova demanda interna"
                  className="p-1 rounded-full text-neutral-600 hover:text-black hover:bg-neutral-100"
                >
                  <Plus className="w-4 h-4" />
                </button>
              }
            >
              <div className="space-y-3">
                {showNewInternal && (
                  <form onSubmit={handleAddInternal} className="space-y-2 bg-neutral-50 p-3 rounded-xl border border-neutral-200">
                    <input
                      type="text"
                      required
                      placeholder="Título da demanda interna..."
                      value={newInternalTitle}
                      onChange={(e) => setNewInternalTitle(e.target.value)}
                      className="w-full text-xs bg-white border border-neutral-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                    />
                    {role === 'admin' && (
                      <select
                        required
                        value={newInternalEquipe}
                        onChange={(e) => setNewInternalEquipe(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full text-xs bg-white border border-neutral-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                        aria-label="Responsável"
                      >
                        <option value="">Responsável...</option>
                        {team.filter((m) => m.ativo !== false).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nome}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newInternalCliente}
                        onChange={(e) => setNewInternalCliente(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full text-xs bg-white border border-neutral-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                        aria-label="Cliente (opcional)"
                      >
                        <option value="">Sem cliente</option>
                        {visibleClients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome_empresa}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={newInternalPrazo}
                        onChange={(e) => setNewInternalPrazo(e.target.value)}
                        className="w-full text-xs bg-white border border-neutral-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                        aria-label="Prazo"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewInternal(false)}
                        className="text-xs text-neutral-500 px-2 py-1"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="bg-[#1d1d1b] text-white px-3 py-1 rounded-lg text-xs font-bold uppercase"
                      >
                        Criar
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {relevantInternal.length === 0 && (
                    <p className="text-xs text-neutral-400 italic">Nenhuma demanda interna.</p>
                  )}
                  {relevantInternal.map((it) => (
                    <div
                      key={it.id}
                      className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-xs flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-neutral-900">{it.titulo}</span>
                        <select
                          value={it.status}
                          onChange={(e) =>
                            updateInternalTaskStatus(
                              it.id,
                              e.target.value as 'pendente' | 'fazendo' | 'concluida'
                            )
                          }
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border-0 focus:ring-0 cursor-pointer shrink-0 ${
                            it.status === 'concluida'
                              ? 'bg-[#3e8e41] text-white'
                              : it.status === 'fazendo'
                              ? 'bg-[#0025ff] text-white'
                              : 'bg-neutral-300 text-neutral-800'
                          }`}
                        >
                          <option value="pendente">Pendente</option>
                          <option value="fazendo">Fazendo</option>
                          <option value="concluida">Concluída</option>
                        </select>
                      </div>
                      {it.descricao && (
                        <p className="text-[11px] text-neutral-500">{it.descricao}</p>
                      )}
                      <span className="text-[10px] text-neutral-400">
                        {[
                          role === 'admin' && (team.find((m) => m.id === it.equipe_id)?.nome || 'Sem responsável'),
                          it.cliente_id && clients.find((c) => c.id === it.cliente_id)?.nome_empresa,
                          it.prazo && `Prazo: ${formatarData(it.prazo)}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </BlocoRecolhivel>
  );

  // Agência (administração e equipe): só o mural de atualizações e a agenda.
  // (função para o TypeScript não estreitar 'role' no resto do componente, que ainda serve ao cliente)
  const ehAgencia = (): boolean => role !== 'cliente';
  if (ehAgencia() && secao) {
    return (
      <div className="space-y-6 pb-12 max-w-4xl">
        <h1 className="font-display text-4xl sm:text-6xl tracking-tight leading-none uppercase text-[#1d1d1b]">
          {secao === 'metas' ? 'Metas' : 'Demandas internas'}
        </h1>
        {secao === 'metas' ? blocoMetas : blocoInternas}
      </div>
    );
  }
  if (ehAgencia()) {
    return (
      <div className="space-y-10 pb-12">
        <header className="space-y-2 pt-2 sm:pt-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Dashboard</p>
          <h1 className="font-display text-[44px] sm:text-7xl leading-[0.95] tracking-tight text-[#1d1d1b]">
            Oi{' '}
            <span className="inline-block max-w-full break-words -rotate-2 bg-[#0025ff] text-white px-3 pb-1 sm:px-4 sm:pb-2">
              {activeStaffName}
            </span>{' '}
            <span className="text-[#ba327f]">:)</span>
          </h1>
        </header>
        <MuralAtualizacoes />
        <AgendaView onSelectTask={onSelectTask} embutida onAbrirCompleta={() => onNavigateTab('agenda')} />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Cliente: topo objetivo, com o que está esperando por ele em destaque */}
      {role === 'cliente' ? (
        <section className="relative pt-2 sm:pt-4">
          <div className="relative space-y-5 sm:space-y-6">
            {/* Saudação */}
            <h1 className="font-display text-[44px] sm:text-7xl leading-[0.95] tracking-tight text-[#1d1d1b]">
              Oii{' '}
              <span className="inline-block max-w-full break-words -rotate-2 bg-[#0025ff] text-white px-3 pb-1 sm:px-4 sm:pb-2">
                {currentClient?.nome_empresa || activeStaffName}
              </span>{' '}
              <span className="text-[#ba327f]">:)</span>
            </h1>

            {/* Botões */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {!currentClient?.liberado ? (
                <button
                  onClick={() => onNavigateTab('jornada')}
                  className="flex items-center gap-1.5 bg-amber-400 text-[#1d1d1b] font-bold text-xs sm:text-sm uppercase tracking-wider px-5 py-3 rounded-full border-2 border-[#1d1d1b] shadow-[3px_3px_0_#1d1d1b] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#1d1d1b] transition-all"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Em onboarding · Ver jornada
                </button>
              ) : (
                <button
                  onClick={onOpenNewRequest}
                  className="bg-[#cfd53f] text-[#1d1d1b] font-bold text-xs sm:text-sm uppercase tracking-wider px-5 py-3 rounded-full border-2 border-[#1d1d1b] shadow-[3px_3px_0_#1d1d1b] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#1d1d1b] transition-all"
                >
                  + Nova solicitação
                </button>
              )}
              <button
                onClick={() => onNavigateTab('calendario')}
                className="bg-white text-[#1d1d1b] font-bold text-xs sm:text-sm uppercase tracking-wider px-5 py-3 rounded-full border-2 border-[#1d1d1b] shadow-[3px_3px_0_#1d1d1b] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#1d1d1b] transition-all"
              >
                Calendário
              </button>
            </div>

            {/* O que está esperando o cliente */}
            {pendingApprovals.length > 0 ? (
              <button
                type="button"
                onClick={() => onNavigateTab('aprovacao')}
                className="group relative w-full text-left bg-[#0025ff] text-white rounded-3xl border-[3px] border-[#1d1d1b] shadow-[6px_6px_0_#1d1d1b] p-5 sm:p-7 flex items-center justify-between gap-4 hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[4px_4px_0_#1d1d1b] transition-all"
              >
                <span className="flex items-center gap-4 sm:gap-6 min-w-0">
                  <span className="font-display text-[64px] sm:text-[88px] leading-[0.8] text-[#cfd53f] shrink-0">
                    {pendingApprovals.length}
                  </span>
                  <span className="font-display text-xl sm:text-3xl leading-[1.05]">
                    {pendingApprovals.length === 1 ? 'demanda está' : 'demandas estão'}
                    <br />
                    te esperando
                  </span>
                </span>
                <span className="shrink-0 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-[#cfd53f] text-[#1d1d1b] border-2 border-[#1d1d1b] flex items-center justify-center text-xl sm:text-2xl font-black group-hover:rotate-[-12deg] transition-transform">
                  →
                </span>
              </button>
            ) : (
              <div className="w-full bg-white rounded-3xl border-[3px] border-[#1d1d1b] shadow-[6px_6px_0_#1d1d1b] p-5 sm:p-7 flex items-center gap-4">
                <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12 text-[#0025ff] shrink-0" />
                <span className="font-display text-xl sm:text-3xl leading-[1.05] text-[#1d1d1b]">
                  Tudo em dia,
                  <br />
                  nada te esperando
                </span>
              </div>
            )}

            <p className="text-xs sm:text-sm text-neutral-500">
              <button type="button" onClick={() => onNavigateTab('calendario')} className="hover:text-[#1d1d1b]">
                <b className="text-[#1d1d1b]">{inProduction.length}</b> em produção
              </button>
              <span className="mx-2">·</span>
              <button type="button" onClick={() => onNavigateTab('solicitacoes')} className="hover:text-[#1d1d1b]">
                <b className="text-[#1d1d1b]">{pendingRequests.length}</b> {pendingRequests.length === 1 ? 'solicitação aberta' : 'solicitações abertas'}
              </button>
            </p>
          </div>
        </section>
      ) : (
      <section className="bg-[#1d1d1b] text-white p-6 sm:p-10 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="max-w-4xl relative z-10 space-y-3">
          <p className="text-[#cfd53f] font-sans text-sm sm:text-base font-semibold tracking-wide">
            <em>Oi,</em> {activeStaffName}
          </p>
          <h1 className="font-display text-4xl sm:text-6xl tracking-tight leading-none uppercase">
            Dashboard
          </h1>
          <p className="text-neutral-400 text-xs sm:text-sm max-w-xl">
            Central unificada de produção: aprovação de copys e artes, metas e calendário editorial.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              onClick={onOpenNewTask}
              className="bg-[#cfd53f] text-[#1d1d1b] font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-full hover:bg-[#e2e28e] transition-transform hover:-translate-y-0.5 shadow-md"
            >
              + Nova Demanda
            </button>

            <button
              onClick={() => onNavigateTab('aprovacao')}
              className="bg-neutral-800 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-full hover:bg-neutral-700 transition-colors border border-neutral-700"
            >
              Ver Aprovações ({pendingApprovals.length})
            </button>

            <button
              onClick={() => onNavigateTab('calendario')}
              className="bg-neutral-800 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-full hover:bg-neutral-700 transition-colors border border-neutral-700"
            >
              Calendário
            </button>
          </div>
        </div>
      </section>
      )}

      {/* Notas da administração */}
      <MuralAtualizacoes />

      {/* Números do momento (só a agência; o cliente vê o resumo no topo) */}
      {role !== 'cliente' && (
      <BlocoRecolhivel id="resumo" icone={<LayoutGrid className="w-4 h-4 text-[#0025ff] shrink-0" />} titulo="Resumo">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Card 1: Aprovações */}
          <div
            onClick={() => onNavigateTab('aprovacao')}
            className="bg-neutral-50 p-5 rounded-2xl border border-neutral-200 hover:border-[#cfd53f] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Aguardando Aprovação
              </span>
              <CheckCircle2 className="w-5 h-5 text-[#ba327f] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-3xl font-display text-neutral-900 leading-none">
              {pendingApprovals.length}
            </div>
            <p className="text-[11px] text-neutral-500 mt-2">
              {pendingApprovals.length > 0
                ? 'Materiais prontos para validação'
                : 'Nenhum material pendente'}
            </p>
          </div>

          {/* Card 2: Em Produção */}
          <div
            onClick={() => onNavigateTab('calendario')}
            className="bg-neutral-50 p-5 rounded-2xl border border-neutral-200 hover:border-[#cfd53f] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Em Produção
              </span>
              <Clock className="w-5 h-5 text-[#0025ff] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-3xl font-display text-neutral-900 leading-none">
              {inProduction.length}
            </div>
            <p className="text-[11px] text-neutral-500 mt-2">Demandas no cronograma</p>
          </div>

          {/* Card 3: Solicitações / Triagem */}
          <div
            onClick={() => onNavigateTab('solicitacoes')}
            className="bg-neutral-50 p-5 rounded-2xl border border-neutral-200 hover:border-[#cfd53f] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Triagem de Pedidos
              </span>
              <FileSpreadsheet className="w-5 h-5 text-[#ba327f] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-3xl font-display text-neutral-900 leading-none">
              {pendingRequests.length}
            </div>
            <p className="text-[11px] text-neutral-500 mt-2">
              {pendingRequests.length > 0 ? 'Cards em triagem inicial' : 'Tudo em dia'}
            </p>
          </div>

          {/* Card 4: Demandas Atrasadas */}
          <div
            onClick={() => onNavigateTab('calendario')}
            className="bg-neutral-50 p-5 rounded-2xl border border-neutral-200 hover:border-[#cfd53f] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-neutral-400 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Demandas Atrasadas
              </span>
              <AlertCircle
                className={`w-5 h-5 ${
                  overdueTasks.length > 0 ? 'text-[#e8652b]' : 'text-neutral-300'
                }`}
              />
            </div>
            <div
              className={`text-3xl font-display leading-none ${
                overdueTasks.length > 0 ? 'text-[#e8652b]' : 'text-neutral-900'
              }`}
            >
              {overdueTasks.length}
            </div>
            <p className="text-[11px] text-neutral-500 mt-2">
              {overdueTasks.length > 0 ? 'Requer atenção imediata' : 'Zero atrasos'}
            </p>
          </div>
        </div>
      </BlocoRecolhivel>
      )}

      {/* Main Grid: Priority Approvals & Upcoming Contents */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column: Aguardando Você / Aprovações (2 cols on lg) */}
        <div className="lg:col-span-2 space-y-6">
          <BlocoRecolhivel
            id="aguardando"
            icone={<Rocket className="w-4 h-4 text-[#ba327f] shrink-0" />}
            titulo="Aguardando Você"
            subtitulo={
              role === 'cliente'
                ? 'Materiais que aguardam a sua aprovação.'
                : 'Correções pedidas pelos clientes e pedidos novos para triagem.'
            }
            contador={aguardandoVoce.length + (isBriefingPending ? 1 : 0)}
            acoes={role === 'cliente' ? linkVerTodos('aprovacao', 'Ver todos') : linkVerTodos('kanban', 'Ver no Kanban')}
          >
            {/* Briefing Alert if pending for client */}
            {isBriefingPending && (
              <div
                onClick={() => onNavigateTab('jornada')}
                className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 hover:border-amber-500 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500 text-white">
                      Ação Necessária
                    </span>
                    <h4 className="font-bold text-sm text-neutral-900 mt-0.5">
                      Preenchimento do Briefing Estratégico
                    </h4>
                    <p className="text-xs text-neutral-600">
                      Responda o formulário para que a VIC Brands inicie o diagnóstico e o planejamento.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('jornada')}
                  className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
                >
                  Preencher Briefing →
                </button>
              </div>
            )}

            {aguardandoVoce.length === 0 && !isBriefingPending ? (
              <div className="text-center py-8 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
                <CheckCircle2 className="w-8 h-8 text-[#3e8e41] mx-auto mb-2" />
                <p className="text-sm font-semibold text-neutral-700">
                  {role === 'cliente' ? 'Nenhum material pendente de aprovação!' : 'Nada pendente com a agência!'}
                </p>
                <p className="text-xs text-neutral-400 mt-1">
                  {role === 'cliente'
                    ? 'Todos os conteúdos do ciclo atual foram revisados.'
                    : 'Nenhuma correção pedida e nenhum pedido novo na triagem.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                {aguardandoVoce.map((task) => {
                  const client = clients.find((c) => c.id === task.cliente_id);
                  const statusInfo = STATUS_META[task.status] || STATUS_META.tarefa;
                  return (
                    <div
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      style={estiloCardStatus(task.status)}
                      className="p-4 rounded-2xl border border-neutral-200 hover:shadow-md transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                            style={{ backgroundColor: statusInfo.color, color: corTexto(statusInfo.color) }}
                          >
                            {statusInfo.label}
                          </span>
                          <span className="text-xs font-semibold text-neutral-500 truncate">
                            {client?.nome_empresa} · {FORMAT_LABELS[task.formato]}
                          </span>
                        </div>
                        <h4 className="font-bold text-sm text-neutral-900 hover:text-[#0025ff] transition-colors line-clamp-1">
                          {task.nome}
                        </h4>
                        {task.objetivo && (
                          <p className="text-xs text-neutral-500 line-clamp-1">
                            {task.objetivo}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <span className="text-xs font-semibold text-neutral-600 bg-white px-2.5 py-1 rounded-lg border border-neutral-200">
                          Data: {formatarData(task.data)}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (role === 'cliente') onNavigateTab('aprovacao');
                            else onSelectTask(task);
                          }}
                          className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors"
                        >
                          {role === 'cliente' ? 'Revisar' : 'Abrir'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </BlocoRecolhivel>

          {/* Próximos Conteúdos */}
          <BlocoRecolhivel
            id="proximos"
            icone={<CalendarDays className="w-4 h-4 text-[#0025ff] shrink-0" />}
            titulo="Próximos Conteúdos"
            subtitulo="Programação recente e próximas publicações previstas."
            acoes={linkVerTodos('calendario', 'Calendário')}
          >
            <div className="space-y-2">
              {nextUpcoming.length === 0 && (
                <p className="text-xs text-neutral-400 italic">Nenhum conteúdo previsto.</p>
              )}
              {nextUpcoming.map((task) => {
                const client = clients.find((c) => c.id === task.cliente_id);
                const statusInfo = STATUS_META[task.status] || STATUS_META.tarefa;
                return (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    style={estiloCardStatus(task.status)}
                    className="p-3 rounded-xl border border-neutral-200 hover:shadow-md transition-shadow flex items-center justify-between cursor-pointer gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: statusInfo.color }}
                      />
                      <div className="truncate min-w-0 flex-1">
                        <div className="text-xs font-bold text-neutral-900 truncate">
                          {task.nome}
                        </div>
                        <div className="text-[11px] text-neutral-500 truncate">
                          {client?.nome_empresa} · {FORMAT_LABELS[task.formato]}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: statusInfo.color, color: corTexto(statusInfo.color) }}
                      >
                        {statusInfo.label}
                      </span>
                      <span className="text-xs text-neutral-500 font-medium">{formatarData(task.data)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </BlocoRecolhivel>
        </div>

        {/* Right Column: Metas / Checklist & Demandas Internas */}
        <div className="space-y-6">
          {/* Metas por cliente */}
          {blocoMetas}

          {/* Demandas Internas (Admin & Equipe only) */}
          {role !== 'cliente' && (
            blocoInternas
          )}

          {/* Atividades Recentes & Log de Auditoria */}
          <BlocoRecolhivel
            id="auditoria"
            icone={<History className="w-4 h-4 text-[#ba327f] shrink-0" />}
            titulo="Log de Auditoria"
            subtitulo="Rastreabilidade de aprovações, status e uploads"
            acoes={linkVerTodos('auditoria', 'Ver tudo')}
          >
            <div className="space-y-2.5">
              {auditLogs.slice(0, 4).map((log) => (
                <div
                  key={log.id}
                  className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 text-xs space-y-1 hover:border-neutral-300 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-neutral-800 truncate">
                      {log.actionLabel}
                    </span>
                    <span className="text-[10px] text-neutral-400 shrink-0 font-mono">
                      {new Date(log.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-600 line-clamp-1">
                    {log.description}
                  </p>
                  <div className="flex items-center gap-2 text-[10px] text-neutral-400 pt-0.5">
                    <span className="font-semibold text-neutral-700">{log.actorName}</span>
                    {log.clientName && <span>· {log.clientName}</span>}
                  </div>
                </div>
              ))}
              {auditLogs.length === 0 && (
                <p className="text-xs text-neutral-400 text-center py-3">Nenhum evento registrado ainda.</p>
              )}
            </div>
          </BlocoRecolhivel>
        </div>
      </div>
    </div>
  );
};

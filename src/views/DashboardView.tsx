import React, { useState } from 'react';
import { formatarData, hojeLocal } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { NotasPainel } from '../components/NotasPainel';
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
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onSelectTask,
  onNavigateTab,
  onOpenNewTask,
  onOpenNewRequest,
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
          ...relevantTasks.filter((t) => t.status === 'correcao_copy' || t.status === 'correcao_design'),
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

  return (
    <div className="space-y-6 pb-12">
      {/* Cliente: topo objetivo, com o que está esperando por ele em destaque */}
      {role === 'cliente' ? (
        <section className="bg-[#1d1d1b] text-white p-5 sm:p-8 rounded-3xl shadow-xl space-y-4">
          <p className="text-[#cfd53f] font-sans text-sm sm:text-base font-semibold tracking-wide">
            <em>Oi,</em> {activeStaffName}
          </p>

          {pendingApprovals.length > 0 ? (
            <button
              type="button"
              onClick={() => onNavigateTab('aprovacao')}
              className="w-full text-left bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
            >
              <span className="flex items-baseline gap-3 min-w-0">
                <span className="font-display text-5xl sm:text-6xl text-[#cfd53f] leading-none">{pendingApprovals.length}</span>
                <span className="text-base sm:text-xl font-bold leading-tight">
                  {pendingApprovals.length === 1 ? 'demanda está te aguardando' : 'demandas estão te aguardando'}
                </span>
              </span>
              <span className="self-start sm:self-auto shrink-0 bg-[#cfd53f] text-[#1d1d1b] font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-full">
                Revisar agora →
              </span>
            </button>
          ) : (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5 flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 text-[#cfd53f] shrink-0" />
              <span className="text-base sm:text-xl font-bold leading-tight">Tudo em dia, nada te aguardando</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!currentClient?.liberado ? (
              <button
                onClick={() => onNavigateTab('jornada')}
                className="bg-amber-400 text-neutral-900 font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-full hover:bg-amber-300 shadow-md flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                Em Onboarding · Ver Jornada
              </button>
            ) : (
              <button
                onClick={onOpenNewRequest}
                className="bg-[#cfd53f] text-[#1d1d1b] font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-full hover:bg-[#e2e28e] shadow-md"
              >
                + Nova Solicitação
              </button>
            )}
            <button
              onClick={() => onNavigateTab('calendario')}
              className="bg-neutral-800 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-full hover:bg-neutral-700 transition-colors border border-neutral-700"
            >
              Calendário
            </button>
          </div>

          <p className="text-xs text-neutral-400">
            <button type="button" onClick={() => onNavigateTab('calendario')} className="hover:text-white">
              <b className="text-white">{inProduction.length}</b> em produção
            </button>
            <span className="mx-2">·</span>
            <button type="button" onClick={() => onNavigateTab('solicitacoes')} className="hover:text-white">
              <b className="text-white">{pendingRequests.length}</b> {pendingRequests.length === 1 ? 'solicitação aberta' : 'solicitações abertas'}
            </button>
          </p>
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
            {role === 'cliente'
              ? `Acompanhe em tempo real as etapas de criação, aprove novos materiais e solicite conteúdos.`
              : `Central unificada de produção: aprovação de copys e artes, metas e calendário editorial.`}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            {role === 'cliente' ? (
              !currentClient?.liberado ? (
                <button
                  onClick={() => onNavigateTab('jornada')}
                  className="bg-amber-400 text-neutral-900 font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-full hover:bg-amber-300 transition-transform shadow-md flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Em Onboarding · Ver Jornada
                </button>
              ) : (
                <button
                  onClick={onOpenNewRequest}
                  className="bg-[#cfd53f] text-[#1d1d1b] font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-full hover:bg-[#e2e28e] transition-transform hover:-translate-y-0.5 shadow-md"
                >
                  + Nova Solicitação
                </button>
              )
            ) : (
              <button
                onClick={onOpenNewTask}
                className="bg-[#cfd53f] text-[#1d1d1b] font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-full hover:bg-[#e2e28e] transition-transform hover:-translate-y-0.5 shadow-md"
              >
                + Nova Demanda
              </button>
            )}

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
      <NotasPainel />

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
                {role === 'cliente' ? 'Minhas Solicitações' : 'Triagem de Pedidos'}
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

          {/* Demandas Internas (Admin & Equipe only) */}
          {role !== 'cliente' && (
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

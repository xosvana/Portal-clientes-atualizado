import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { WorkflowBar } from '../components/WorkflowBar';
import { NotasPainel } from '../components/NotasPainel';
import { STATUS_META, FORMAT_LABELS, Task } from '../types';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  ArrowRight,
  ListTodo,
  Plus,
  ChevronDown,
  ChevronUp,
  User,
  Sparkles,
  Layers,
  Lock,
  History,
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
    team,
    activeClientId,
    setActiveClientId,
    currentTeamMember,
    jornada,
    auditLogs,
  } = useApp();

  const [newGoalText, setNewGoalText] = useState('');
  const [showNewGoalInput, setShowNewGoalInput] = useState(false);
  const [newInternalTitle, setNewInternalTitle] = useState('');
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
    const todayStr = new Date().toISOString().split('T')[0];
    return t.data < todayStr && t.status !== 'programado' && t.status !== 'concluido';
  });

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

  const relevantInternal = internalTasks.filter((it) => {
    if (role === 'cliente') return false; // Clients never see internal agency tasks
    if (role === 'equipe') {
      return !it.cliente_id || currentTeamMember?.clientes_ids.includes(it.cliente_id);
    }
    return true;
  });

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalText.trim()) return;
    // Metas são criadas pela administração para o cliente selecionado no painel.
    createGoal(newGoalText, undefined, activeClientId);
    setNewGoalText('');
    setShowNewGoalInput(false);
  };

  const handleAddInternal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInternalTitle.trim()) return;
    createInternalTask({
      titulo: newInternalTitle,
      cliente_id: activeClientId,
    });
    setNewInternalTitle('');
    setShowNewInternal(false);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Hero Section */}
      <section className="bg-[#1d1d1b] text-white p-6 sm:p-10 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="max-w-4xl relative z-10 space-y-3">
          <p className="text-[#cfd53f] font-sans text-sm sm:text-base font-semibold tracking-wide">
            <em>Oi,</em> {activeStaffName}
          </p>
          <h1 className="font-display text-4xl sm:text-6xl tracking-tight leading-none uppercase">
            Visão Geral & <span className="text-[#cfd53f]">Operação</span>
          </h1>
          <p className="text-neutral-400 text-xs sm:text-sm max-w-xl">
            {role === 'cliente'
              ? `Acompanhe em tempo real as etapas de criação, aprove novos materiais e solicite conteúdos.`
              : `Central unificada de produção: esteira de workflow, aprovação de copys e artes, e calendário editorial.`}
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

        {/* Decorative corner branding */}
        <div className="absolute right-4 bottom-2 opacity-10 font-display text-8xl text-white select-none pointer-events-none hidden sm:block">
          vic.
        </div>
      </section>

      {/* Notas da administração */}
      <NotasPainel />

      {/* Esteira de Workflow do Cliente Atual */}
      {currentClient && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Workflow Ativo: <strong className="text-neutral-900">{currentClient.nome_empresa}</strong>
            </span>
            {role !== 'cliente' && visibleClients.length > 1 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-neutral-400">Trocar cliente:</span>
                <select
                  value={activeClientId}
                  onChange={(e) => setActiveClientId(Number(e.target.value))}
                  className="bg-white border border-neutral-300 text-neutral-800 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none"
                >
                  {visibleClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_empresa}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <WorkflowBar client={currentClient} />
        </div>
      )}

      {/* KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Aprovações */}
        <div
          onClick={() => onNavigateTab('aprovacao')}
          className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm hover:border-[#cfd53f] transition-all cursor-pointer group"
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
          className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm hover:border-[#cfd53f] transition-all cursor-pointer group"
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
          className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm hover:border-[#cfd53f] transition-all cursor-pointer group"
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

        {/* Card 4: Demandas Atrasadas ou Ativas */}
        <div
          onClick={() => onNavigateTab('calendario')}
          className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm hover:border-[#cfd53f] transition-all cursor-pointer group"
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

      {/* Main Grid: Priority Approvals & Upcoming Contents */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Aguardando Você / Aprovações (2 cols on lg) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-xl text-neutral-900 tracking-tight">
                  Aguardando Você 🚀
                </h3>
                <p className="text-xs text-neutral-500">
                  Materiais que precisam de validação ou triagem da equipe.
                </p>
              </div>
              <button
                onClick={() => onNavigateTab('aprovacao')}
                className="text-xs font-bold text-[#0025ff] hover:underline flex items-center gap-1"
              >
                Ver todos <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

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

            {pendingApprovals.length === 0 && !isBriefingPending ? (
              <div className="text-center py-8 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
                <CheckCircle2 className="w-8 h-8 text-[#3e8e41] mx-auto mb-2" />
                <p className="text-sm font-semibold text-neutral-700">
                  Nenhum material pendente de aprovação!
                </p>
                <p className="text-xs text-neutral-400 mt-1">
                  Todos os conteúdos do ciclo atual foram revisados.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingApprovals.map((task) => {
                  const client = clients.find((c) => c.id === task.cliente_id);
                  const statusInfo = STATUS_META[task.status];
                  return (
                    <div
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="p-4 rounded-2xl bg-neutral-50 hover:bg-[#cfd53f]/10 border border-neutral-200 hover:border-[#cfd53f] transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white uppercase tracking-wider"
                            style={{ backgroundColor: statusInfo.color }}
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
                          Data: {task.data}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateTab('aprovacao');
                          }}
                          className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors"
                        >
                          Revisar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Próximos Conteúdos */}
          <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-xl text-neutral-900 tracking-tight">
                  Próximos Conteúdos do Calendário
                </h3>
                <p className="text-xs text-neutral-500">
                  Programação recente e próximas publicações previstas.
                </p>
              </div>
              <button
                onClick={() => onNavigateTab('calendario')}
                className="text-xs font-bold text-[#0025ff] hover:underline flex items-center gap-1"
              >
                Abrir Calendário <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {nextUpcoming.map((task) => {
                const client = clients.find((c) => c.id === task.cliente_id);
                const statusInfo = STATUS_META[task.status] || STATUS_META.tarefa;
                return (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="p-3 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 transition-colors flex items-center justify-between cursor-pointer gap-2"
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
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: statusInfo.color }}
                      >
                        {statusInfo.label}
                      </span>
                      <span className="text-xs text-neutral-500 font-medium">{task.data}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Metas / Checklist & Demandas Internas */}
        <div className="space-y-6">
          {/* Metas / Checklist Block */}
          <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg text-neutral-900 tracking-tight flex items-center gap-2">
                  <ListTodo className="w-5 h-5 text-[#ba327f]" />
                  Metas & Entregáveis
                </h3>
                <p className="text-[11px] text-neutral-400">
                  {role === 'cliente' ? 'Metas alinhadas com a VIC' : 'Metas e marcos estratégicos'}
                </p>
              </div>
              {role === 'admin' && (
                <button
                  onClick={() => setShowNewGoalInput(!showNewGoalInput)}
                  className="p-1 rounded-full text-neutral-600 hover:text-black hover:bg-neutral-100"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {showNewGoalInput && (
              <form onSubmit={handleAddGoal} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nova meta..."
                  value={newGoalText}
                  onChange={(e) => setNewGoalText(e.target.value)}
                  className="flex-1 text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
                <button
                  type="submit"
                  className="bg-[#1d1d1b] text-white px-3 py-1.5 rounded-xl text-xs font-bold uppercase"
                >
                  Salvar
                </button>
              </form>
            )}

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {relevantGoals.length === 0 ? (
                <p className="text-xs text-neutral-400 italic">Nenhuma meta cadastrada.</p>
              ) : (
                relevantGoals.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => role !== 'cliente' && toggleGoal(g.id)}
                    className={`p-3 rounded-xl border text-xs transition-colors flex items-start gap-2.5 ${
                      g.feito
                        ? 'bg-neutral-50 border-neutral-200 text-neutral-400'
                        : 'bg-white border-neutral-200 text-neutral-800 hover:border-neutral-400'
                    } ${role !== 'cliente' ? 'cursor-pointer' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={g.feito}
                      disabled={role === 'cliente'}
                      onChange={() => toggleGoal(g.id)}
                      className="mt-0.5 rounded text-[#cfd53f] focus:ring-[#cfd53f]"
                    />
                    <div className="flex-1">
                      <div className={`font-semibold ${g.feito ? 'line-through' : ''}`}>
                        {g.texto}
                      </div>
                      {g.descricao && (
                        <p className="text-[11px] text-neutral-500 mt-0.5">{g.descricao}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Demandas Internas (Admin & Equipe only) */}
          {role !== 'cliente' && (
            <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg text-neutral-900 tracking-tight flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#0025ff]" />
                    Demandas Internas
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    Tarefas operacionais exclusivas da agência
                  </p>
                </div>
                <button
                  onClick={() => setShowNewInternal(!showNewInternal)}
                  className="p-1 rounded-full text-neutral-600 hover:text-black hover:bg-neutral-100"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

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

              <div className="space-y-2">
                {relevantInternal.map((it) => (
                  <div
                    key={it.id}
                    className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-xs flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-900">{it.titulo}</span>
                      <select
                        value={it.status}
                        onChange={(e) =>
                          updateInternalTaskStatus(
                            it.id,
                            e.target.value as 'pendente' | 'fazendo' | 'concluida'
                          )
                        }
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border-0 focus:ring-0 cursor-pointer ${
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
                    {it.prazo && (
                      <span className="text-[10px] text-neutral-400">Prazo: {it.prazo}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Atividades Recentes & Log de Auditoria */}
          <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg text-neutral-900 tracking-tight flex items-center gap-2">
                  <History className="w-5 h-5 text-[#ba327f]" />
                  Log de Auditoria
                </h3>
                <p className="text-[11px] text-neutral-400">
                  Rastreabilidade de aprovações, status e uploads
                </p>
              </div>
              <button
                onClick={() => onNavigateTab('auditoria')}
                className="text-xs font-bold text-[#0025ff] hover:underline"
              >
                Ver tudo →
              </button>
            </div>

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
          </div>
        </div>
      </div>
    </div>
  );
};

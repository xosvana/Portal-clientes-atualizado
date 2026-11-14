import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Task, TaskFormat, NovaDemandaDefaults, FORMAT_LABELS, STATUS_META, ORDEM_STATUS, TaskStatus, estiloCardStatus, corTexto, estaAtrasada } from '../types';
import { KanbanBoard } from '../components/KanbanBoard';
import { StatusConfigModal } from '../components/StatusConfigModal';
import { FiltroMulti } from '../components/FiltroMulti';
import { DeslizarParaConcluir } from '../components/DeslizarParaConcluir';
import { formatarData } from '../utils/datas';
import { ChevronLeft, ChevronRight, Plus, Palette, Pencil, Trash2, X } from 'lucide-react';

export type ViewMode = 'day' | 'week' | 'month' | 'list' | 'kanban' | 'concluidos';
const VISOES: ViewMode[] = ['day', 'week', 'month', 'list', 'kanban', 'concluidos'];
const CHAVE_VISAO = 'portal_cal_visao';

interface CalendarViewProps {
  onSelectTask: (task: Task) => void;
  onOpenNewTask: (defaults?: NovaDemandaDefaults) => void;
  preselectedClientId?: number | null;
  initialViewMode?: ViewMode;
}

// Datas no fuso local (toISOString usaria UTC e, à noite, cairia no dia seguinte).
const toKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const startOfWeek = (d: Date) => {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - s.getDay());
  return s;
};
const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const SEMANA_CURTA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const lerVisao = (): ViewMode | null => {
  try {
    const v = localStorage.getItem(CHAVE_VISAO) as ViewMode | null;
    return v && VISOES.includes(v) ? v : null;
  } catch {
    return null;
  }
};

const seletor =
  'text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';

export const CalendarView: React.FC<CalendarViewProps> = ({ onSelectTask, onOpenNewTask, preselectedClientId, initialViewMode }) => {
  const {
    role,
    clients,
    visibleClients,
    tasks,
    updateTaskDate,
    updateTaskStatus,
    activeClientId,
    currentTeamMember,
    calendarios,
    createCalendario,
    renameCalendario,
    deleteCalendario,
    bulkUpdateStatus,
    bulkMoveDate,
    bulkDelete,
    bulkSetCalendario,
    team,
  } = useApp();
  const isAdmin = role === 'admin';
  const isStaff = role !== 'cliente';

  const [currentDate, setCurrentDate] = useState(new Date());
  // Filtros com várias escolhas; lista vazia = todos.
  const [selectedClientFilter, setSelectedClientFilter] = useState<number[]>(
    role === 'cliente' ? [activeClientId] : preselectedClientId ? [preselectedClientId] : []
  );
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<TaskStatus[]>([]);
  const pedeConcluidos = selectedStatusFilter.includes('concluido');
  const [selectedFormatFilter, setSelectedFormatFilter] = useState<TaskFormat[]>([]);
  // Colaborador: mostra as demandas dos clientes que ele atende (vazio = todos).
  const [selectedMembroFilter, setSelectedMembroFilter] = useState<number[]>([]);
  const membrosAtivos = team
    .filter((m) => m.ativo && m.clientes_ids.length > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
  const clientesDosMembros = new Set(
    team.filter((m) => selectedMembroFilter.includes(m.id)).flatMap((m) => m.clientes_ids)
  );
  // Calendário do cliente: 0 = todos, -1 = sem calendário, id = só aquele.
  const [calFiltro, setCalFiltro] = useState<number>(0);
  // Período (listas e Kanban): datas AAAA-MM-DD, vazio = sem limite.
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  // Mostrar só as atrasadas (data passou e ainda depende da agência).
  const [soAtrasadas, setSoAtrasadas] = useState(false);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  // Concluir deslizando o cartão (celular), com "Desfazer".
  const [desfazer, setDesfazer] = useState<{ id: number; nome: string; anterior: TaskStatus } | null>(null);
  useEffect(() => {
    if (!desfazer) return;
    const t = setTimeout(() => setDesfazer(null), 6000);
    return () => clearTimeout(t);
  }, [desfazer]);
  const podeConcluir = (t: Task) => isStaff && t.status !== 'concluido';
  const concluir = (t: Task) => {
    setDesfazer({ id: t.id, nome: t.nome, anterior: t.status });
    updateTaskStatus(t.id, 'concluido');
  };
  const [viewMode, setViewModeState] = useState<ViewMode>(initialViewMode || lerVisao() || 'month');
  const [configAberta, setConfigAberta] = useState(false);
  // Seleção para ações em lote (Lista e Concluídos)
  const [selecionadas, setSelecionadas] = useState<number[]>([]);
  const [loteData, setLoteData] = useState('');

  useEffect(() => {
    if (initialViewMode) setViewModeState(initialViewMode);
  }, [initialViewMode]);

  const setViewMode = (v: ViewMode) => {
    setViewModeState(v);
    setSelecionadas([]);
    try {
      localStorage.setItem(CHAVE_VISAO, v);
    } catch {
      // sem localStorage: vale só nesta visita
    }
  };

  const ehGrade = viewMode === 'day' || viewMode === 'week' || viewMode === 'month';

  // Navegação: um dia, uma semana ou um mês, conforme a visão.
  const shift = (dir: 1 | -1) => {
    const d = new Date(currentDate);
    if (viewMode === 'day') d.setDate(d.getDate() + dir);
    else if (viewMode === 'week') d.setDate(d.getDate() + 7 * dir);
    else return setCurrentDate(new Date(d.getFullYear(), d.getMonth() + dir, 1));
    setCurrentDate(d);
  };

  const openDay = (dateKey: string) => {
    setCurrentDate(fromKey(dateKey));
    setViewMode('day');
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Calendários do cliente em foco (só quando há um cliente escolhido).
  // Os calendários do cliente aparecem quando um cliente só está escolhido.
  const clienteDosCalendarios = role === 'cliente' ? activeClientId : selectedClientFilter.length === 1 ? selectedClientFilter[0] : null;
  const calsDoCliente = clienteDosCalendarios ? calendarios.filter((c) => c.cliente_id === clienteDosCalendarios) : [];
  const calFiltroValido = calFiltro !== 0 && clienteDosCalendarios != null && (calFiltro === -1 || calsDoCliente.some((c) => c.id === calFiltro));

  const hojeKey = toKey(new Date());
  const atrasada = (t: Task) => estaAtrasada(t, hojeKey);

  // Filtros comuns a todas as visões
  const tarefasFiltradas = tasks.filter((t) => {
    if (role === 'cliente' && (t.status === 'tarefa' || t.cliente_id !== activeClientId)) return false;
    if (role === 'equipe' && !currentTeamMember?.clientes_ids.includes(t.cliente_id)) return false;
    if (selectedClientFilter.length > 0 && !selectedClientFilter.includes(t.cliente_id)) return false;
    if (selectedStatusFilter.length > 0 && !selectedStatusFilter.includes(t.status)) return false;
    if (selectedFormatFilter.length > 0 && !selectedFormatFilter.includes(t.formato)) return false;
    if (selectedMembroFilter.length > 0 && !clientesDosMembros.has(t.cliente_id)) return false;
    if (calFiltroValido) {
      const cs = t.calendarios || [];
      if (calFiltro === -1 ? cs.length > 0 : !cs.includes(calFiltro)) return false;
    }
    return true;
  });
  // Quantas atrasadas há com os filtros atuais (o número do botão "Atrasadas").
  const totalAtrasadas = tarefasFiltradas.filter(atrasada).length;
  const filteredTasks = soAtrasadas ? tarefasFiltradas.filter(atrasada) : tarefasFiltradas;
  // Quantos filtros estão ligados (mostrado no botão "Filtros" do celular).
  const filtrosAtivos =
    (role !== 'cliente' && selectedClientFilter.length > 0 ? 1 : 0) +
    (selectedMembroFilter.length > 0 ? 1 : 0) +
    (selectedStatusFilter.length > 0 ? 1 : 0) +
    (selectedFormatFilter.length > 0 ? 1 : 0) +
    (soAtrasadas ? 1 : 0);

  // Período só vale para Lista, Kanban e Concluídos (as grades já mostram um dia/semana/mês).
  const noPeriodo = (t: Task) => (ehGrade ? true : (!de || t.data >= de) && (!ate || t.data <= ate));
  const comPeriodo = filteredTasks.filter(noPeriodo);

  // Concluídas ficam no arquivo "Concluídos" (a não ser que o filtro de status peça por elas).
  const ativos = (pedeConcluidos ? comPeriodo : comPeriodo.filter((t) => t.status !== 'concluido')).sort((a, b) =>
    a.data.localeCompare(b.data)
  );
  const concluidos = comPeriodo.filter((t) => t.status === 'concluido').sort((a, b) => b.data.localeCompare(a.data));

  // Demanda atrasada acompanha os dias: para a agência, ela sai do dia original e fica no dia de
  // hoje, no topo, como prioridade, até andar para a próxima etapa (o cliente vê o calendário normal).
  const arrastaAtrasada = role !== 'cliente';
  const tasksByDay: Record<string, Task[]> = {};
  (pedeConcluidos ? filteredTasks : filteredTasks.filter((t) => t.status !== 'concluido')).forEach((t) => {
    const dia = arrastaAtrasada && atrasada(t) ? hojeKey : t.data;
    (tasksByDay[dia] ||= []).push(t);
  });
  if (tasksByDay[hojeKey]) {
    tasksByDay[hojeKey].sort((a, b) => {
      const pa = atrasada(a) ? 0 : 1;
      const pb = atrasada(b) ? 0 : 1;
      return pa - pb || a.data.localeCompare(b.data);
    });
  }

  const calendarDays: Array<number | null> = [];
  for (let i = 0; i < firstDayIndex; i++) calendarDays.push(null);
  for (let day = 1; day <= daysInMonth; day++) calendarDays.push(day);

  const todayKey = toKey(new Date());
  const weekStart = startOfWeek(currentDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });
  const fmtCurto = (d: Date) => `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3).toLowerCase()}`;
  const periodoTexto = de || ate ? `${de ? formatarData(de) : 'início'} – ${ate ? formatarData(ate) : 'hoje em diante'}` : 'Todas as datas';
  const titulo =
    viewMode === 'day'
      ? { main: `${currentDate.getDate()} de ${MESES[currentDate.getMonth()]}`, sub: `${DIAS_SEMANA[currentDate.getDay()]} · ${currentDate.getFullYear()}` }
      : viewMode === 'week'
      ? { main: `${fmtCurto(weekDays[0])} – ${fmtCurto(weekDays[6])}`, sub: String(weekDays[6].getFullYear()) }
      : viewMode === 'month'
      ? { main: MESES[month], sub: String(year) }
      : viewMode === 'kanban'
      ? { main: 'Kanban', sub: periodoTexto }
      : viewMode === 'concluidos'
      ? { main: 'Concluídos', sub: `${concluidos.length} demandas` }
      : { main: 'Calendário', sub: periodoTexto };

  // Cartão de demanda das grades (dia, semana, mês).
  const TaskChip: React.FC<{ t: Task; grande?: boolean }> = ({ t, grande }) => {
    const client = clients.find((c) => c.id === t.cliente_id);
    const statusInfo = STATUS_META[t.status] || STATUS_META.tarefa;
    const atr = atrasada(t);
    return (
      <div
        draggable={isAdmin}
        onDragStart={(e) => {
          if (isAdmin) e.dataTransfer.setData('text/calendar-task-id', t.id.toString());
        }}
        onClick={() => onSelectTask(t)}
        className={`rounded-lg cursor-pointer transition-transform hover:scale-[1.02] shadow-xs ${
          atr ? 'border-2' : 'border border-neutral-200'
        } ${grande ? 'p-3 text-sm' : 'px-0.5 py-px sm:p-1.5 text-[8px] sm:text-[11px] leading-tight sm:leading-snug !rounded sm:!rounded-lg'}`}
        /* Atrasada: contorno vermelho, mantendo a faixa da cor do status à esquerda. */
        style={{
          ...estiloCardStatus(t.status),
          ...(atr ? { borderTopColor: '#dc2626', borderRightColor: '#dc2626', borderBottomColor: '#dc2626', borderLeftWidth: '4px' } : {}),
        }}
        title={`${client?.nome_empresa}: ${t.nome} · ${statusInfo.label}${atr ? ` · Atrasada desde ${formatarData(t.data)}` : ''}${
          isAdmin ? ' (arraste para mudar a data)' : ''
        }`}
      >
        <div className="font-bold text-neutral-900 truncate">
          {/* No celular o cartão pequeno fica só com o contorno vermelho (o ⏰ tomaria o espaço do nome). */}
          {atr && <span aria-label="Atrasada" className={grande ? '' : 'hidden sm:inline'}>⏰ </span>}
          {t.nome}
        </div>
        {/* No celular o cartão pequeno mostra só o nome (para o calendário caber na tela). */}
        <div className={`items-center justify-between gap-2 text-[10px] text-neutral-600 mt-0.5 ${grande ? 'flex' : 'hidden sm:flex'}`}>
          <span className="truncate">{grande ? `${client?.nome_empresa} · ${FORMAT_LABELS[t.formato]}` : client?.nome_empresa}</span>
          {grande ? (
            <span className="flex items-center gap-1 shrink-0">
              {atr && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-red-600 text-white">
                  ⏰ Desde {t.data.slice(8, 10)}/{t.data.slice(5, 7)}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: statusInfo.color, color: corTexto(statusInfo.color) }}>
                {statusInfo.label}
              </span>
            </span>
          ) : (
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: statusInfo.color }} title={statusInfo.label} />
          )}
        </div>
      </div>
    );
  };

  // Soltar um cartão num dia muda a data (só admin).
  const dropProps = (dateKey: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (isAdmin) e.preventDefault();
    },
    onDrop: (e: React.DragEvent) => {
      if (!isAdmin) return;
      e.preventDefault();
      const taskIdStr = e.dataTransfer.getData('text/calendar-task-id');
      if (taskIdStr) updateTaskDate(Number(taskIdStr), dateKey);
    },
  });

  // Demanda nova já com o cliente e o calendário em foco (e a data/status de onde foi clicada).
  const nova = (extra: NovaDemandaDefaults = {}) =>
    onOpenNewTask({
      cliente_id: clienteDosCalendarios ?? undefined,
      calendarios: calFiltro > 0 ? [calFiltro] : undefined,
      ...extra,
    });
  const BotaoDia: React.FC<{ dateKey: string }> = ({ dateKey }) =>
    isAdmin ? (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          nova({ data: dateKey });
        }}
        className="w-5 h-5 rounded-full hidden sm:flex items-center justify-center text-neutral-400 hover:text-[#1d1d1b] hover:bg-[#cfd53f] opacity-0 group-hover/dia:opacity-100 focus:opacity-100 transition-opacity"
        title="Nova demanda neste dia"
        aria-label="Nova demanda neste dia"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    ) : null;

  // ---------- Ações em lote ----------
  const listaAtual = viewMode === 'concluidos' ? concluidos : ativos;
  const selecionadasValidas = selecionadas.filter((id) => listaAtual.some((t) => t.id === id));
  const todasMarcadas = listaAtual.length > 0 && selecionadasValidas.length === listaAtual.length;
  const alternar = (id: number) => setSelecionadas((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const limparSelecao = () => {
    setSelecionadas([]);
    setLoteData('');
  };
  // Calendários possíveis no lote: os do cliente, se todas as selecionadas forem do mesmo cliente.
  const clientesSel = Array.from(new Set(tasks.filter((t) => selecionadasValidas.includes(t.id)).map((t) => t.cliente_id)));
  const calsLote = clientesSel.length === 1 ? calendarios.filter((c) => c.cliente_id === clientesSel[0]) : [];

  // ---------- Calendários (admin) ----------
  const novoCalendario = async () => {
    if (!clienteDosCalendarios) return;
    const nome = window.prompt('Nome do novo calendário (ex.: Institucional, Black Friday):');
    if (nome?.trim()) await createCalendario(clienteDosCalendarios, nome);
  };
  const renomear = async () => {
    const cal = calsDoCliente.find((c) => c.id === calFiltro);
    if (!cal) return;
    const nome = window.prompt('Novo nome do calendário:', cal.nome);
    if (nome?.trim()) await renameCalendario(cal.id, nome);
  };
  const excluir = async () => {
    const cal = calsDoCliente.find((c) => c.id === calFiltro);
    if (!cal) return;
    if (!window.confirm(`Excluir o calendário "${cal.nome}"? As demandas continuam existindo, só saem dele.`)) return;
    await deleteCalendario(cal.id);
    setCalFiltro(0);
  };
  // Demandas em aberto em cada calendário (contador dos botões); -1 = sem calendário.
  const contaCal = (id: number) =>
    tasks.filter(
      (t) =>
        t.cliente_id === clienteDosCalendarios &&
        t.status !== 'concluido' &&
        (id === -1 ? !(t.calendarios || []).length : (t.calendarios || []).includes(id))
    ).length;

  return (
    <div className="space-y-5 pb-12">
      {/* Cabeçalho */}
      <div className="bg-[#1d1d1b] text-white p-4 sm:p-6 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div>
          <span className="hidden sm:inline text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest">Cronograma de Publicações</span>
          <h1 className="font-display text-2xl sm:text-5xl uppercase tracking-tight leading-none sm:mt-1">
            {titulo.main} <span className="text-[#cfd53f] text-xl sm:text-4xl">{titulo.sub}</span>
          </h1>
          <p className="hidden sm:block text-neutral-400 text-xs sm:text-sm mt-1">
            {role === 'cliente'
              ? 'Acompanhe as publicações programadas para sua marca.'
              : 'Grade unificada de todas as demandas e posts de todos os clientes.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {ehGrade && (
            <>
              <button onClick={() => shift(-1)} className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white" title="Anterior">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => setCurrentDate(new Date())}
                className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white text-xs font-bold uppercase"
              >
                Hoje
              </button>
              <button onClick={() => shift(1)} className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white" title="Próximo">
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
          {isAdmin && (
            <button
              onClick={() => setConfigAberta(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white text-xs font-bold uppercase"
              title="Nomes e cores dos status"
            >
              <Palette className="w-4 h-4" /> <span className="hidden sm:inline">Status</span>
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => nova(viewMode === 'day' ? { data: toKey(currentDate) } : {})}
              className="ml-auto sm:ml-1 flex items-center gap-1.5 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-bold text-xs uppercase tracking-wider px-3 sm:px-4 py-2 sm:py-2.5 rounded-full shadow-md"
            >
              <Plus className="w-4 h-4" /> <span className="sm:hidden">Nova</span>
              <span className="hidden sm:inline">Nova Demanda</span>
            </button>
          )}
        </div>
      </div>

      {/* Filtros + visões */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-neutral-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* No celular os filtros ficam recolhidos atrás de um botão */}
          <button
            type="button"
            onClick={() => setFiltrosAbertos((v) => !v)}
            aria-expanded={filtrosAbertos}
            className={`sm:hidden w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold ${
              filtrosAtivos > 0 ? 'border-[#1d1d1b] bg-[#cfd53f]/30 text-[#1d1d1b]' : 'border-neutral-200 bg-neutral-50 text-neutral-700'
            }`}
          >
            <span>
              Filtros{filtrosAtivos > 0 ? ` (${filtrosAtivos})` : ''}
            </span>
            <ChevronRight className={`w-4 h-4 transition-transform ${filtrosAbertos ? 'rotate-90' : ''}`} />
          </button>
          <div className={`${filtrosAbertos ? 'flex' : 'hidden'} sm:flex flex-wrap items-center gap-2.5`}>
            {isStaff && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-neutral-500 font-semibold">Cliente:</span>
                <FiltroMulti
                  todos={`Todos os Clientes (${visibleClients.length})`}
                  plural="clientes"
                  opcoes={visibleClients.map((c) => ({ valor: c.id, rotulo: c.nome_empresa }))}
                  valor={selectedClientFilter}
                  onChange={(v) => {
                    setSelectedClientFilter(v);
                    setCalFiltro(0);
                  }}
                  className={seletor}
                />
              </div>
            )}

            {isStaff && membrosAtivos.length > 0 && (
              <div className="flex items-center gap-1.5" title="Mostra as demandas dos clientes que o colaborador atende">
                <span className="text-xs text-neutral-500 font-semibold">Colaborador:</span>
                <FiltroMulti
                  todos="Toda a equipe"
                  plural="colaboradores"
                  opcoes={membrosAtivos.map((m) => ({ valor: m.id, rotulo: m.nome }))}
                  valor={selectedMembroFilter}
                  onChange={setSelectedMembroFilter}
                  className={seletor}
                />
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-neutral-500 font-semibold">Status:</span>
              <FiltroMulti
                todos="Todos os Status"
                plural="status"
                opcoes={ORDEM_STATUS.filter((k) => role !== 'cliente' || STATUS_META[k].isClientVisible).map((k) => ({
                  valor: k,
                  rotulo: STATUS_META[k].label,
                  cor: STATUS_META[k].color,
                }))}
                valor={selectedStatusFilter}
                onChange={setSelectedStatusFilter}
                className={seletor}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-neutral-500 font-semibold">Formato:</span>
              <FiltroMulti
                todos="Todos os Formatos"
                plural="formatos"
                opcoes={(Object.entries(FORMAT_LABELS) as [TaskFormat, string][]).map(([k, v]) => ({ valor: k, rotulo: v }))}
                valor={selectedFormatFilter}
                onChange={setSelectedFormatFilter}
                className={seletor}
              />
            </div>

            {/* Atrasadas: mostra quantas há e, ao clicar, filtra só elas */}
            {(totalAtrasadas > 0 || soAtrasadas) && (
              <button
                type="button"
                onClick={() => setSoAtrasadas((v) => !v)}
                aria-pressed={soAtrasadas}
                title={soAtrasadas ? 'Mostrar todas' : 'Mostrar só as atrasadas'}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  soAtrasadas ? 'bg-red-600 border-red-600 text-white' : 'border-red-300 text-red-700 bg-red-50 hover:bg-red-100'
                }`}
              >
                ⏰ {totalAtrasadas} {totalAtrasadas === 1 ? 'atrasada' : 'atrasadas'}
                {soAtrasadas && ' ✕'}
              </button>
            )}

            {/* Data: nas grades, ir para um dia; nas listas e no Kanban, um período */}
            {ehGrade ? (
              <label className="flex items-center gap-1.5">
                <span className="text-xs text-neutral-500 font-semibold">Ir para:</span>
                <input
                  type="date"
                  value={toKey(currentDate)}
                  onChange={(e) => e.target.value && setCurrentDate(fromKey(e.target.value))}
                  className={seletor}
                />
              </label>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-neutral-500 font-semibold">De:</span>
                <input type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} className={seletor} />
                <span className="text-xs text-neutral-500 font-semibold">Até:</span>
                <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} className={seletor} />
                {(de || ate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDe('');
                      setAte('');
                    }}
                    className="p-1 rounded-lg text-neutral-400 hover:text-black"
                    title="Limpar período"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-neutral-100 p-1 rounded-xl">
            {(
              [
                ['day', 'Dia'],
                ['week', 'Semana'],
                ['month', 'Mês'],
                ['list', `Lista (${ativos.length})`],
                ['kanban', 'Kanban'],
                ['concluidos', `Concluídos (${concluidos.length})`],
              ] as Array<[ViewMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setViewMode(id)}
                className={`px-2 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-bold uppercase transition-all ${
                  viewMode === id ? 'bg-[#1d1d1b] text-white shadow-xs' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Calendários do cliente (como no portal antigo) */}
        {clienteDosCalendarios != null && (calsDoCliente.length > 0 || isAdmin) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-neutral-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mr-1">Calendário</span>
            {calsDoCliente.length > 0 && (
              <button
                type="button"
                onClick={() => setCalFiltro(0)}
                className={`px-3 py-1 rounded-full text-xs font-bold border ${calFiltro === 0 ? 'bg-[#1d1d1b] text-white border-[#1d1d1b]' : 'bg-white text-neutral-700 border-neutral-300'}`}
              >
                Todos
              </button>
            )}
            {calsDoCliente.map((c) => {
              const n = contaCal(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCalFiltro(c.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${calFiltro === c.id ? 'bg-[#1d1d1b] text-white border-[#1d1d1b]' : 'bg-white text-neutral-700 border-neutral-300'}`}
                >
                  {c.nome} {n > 0 && <small className="opacity-70">{n}</small>}
                </button>
              );
            })}
            {calsDoCliente.length > 0 && contaCal(-1) > 0 && (
              <button
                type="button"
                onClick={() => setCalFiltro(-1)}
                className={`px-3 py-1 rounded-full text-xs font-bold border ${calFiltro === -1 ? 'bg-[#1d1d1b] text-white border-[#1d1d1b]' : 'bg-white text-neutral-500 border-dashed border-neutral-300'}`}
              >
                Sem calendário <small className="opacity-70">{contaCal(-1)}</small>
              </button>
            )}
            {isAdmin && (
              <span className="flex items-center gap-1 ml-1">
                <button type="button" onClick={novoCalendario} className="px-2.5 py-1 rounded-full text-xs font-bold text-[#0025ff] hover:bg-blue-50">
                  + Novo calendário
                </button>
                {calFiltro > 0 && (
                  <>
                    <button type="button" onClick={renomear} className="p-1.5 rounded-lg text-neutral-400 hover:text-black" title="Renomear calendário">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={excluir} className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600" title="Excluir calendário">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Visões */}
      {viewMode === 'kanban' ? (
        <KanbanBoard tasks={comPeriodo} soColunasComAtraso={soAtrasadas} onSelectTask={onSelectTask} onNova={isAdmin ? (status) => nova({ status }) : undefined} />
      ) : viewMode === 'day' ? (
        <div {...dropProps(toKey(currentDate))} className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-4 sm:p-6 space-y-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => nova({ data: toKey(currentDate) })}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold uppercase border-2 border-dashed border-neutral-300 text-neutral-600 hover:border-[#1d1d1b] hover:text-[#1d1d1b]"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar neste dia
            </button>
          )}
          {(tasksByDay[toKey(currentDate)] || []).length === 0 ? (
            <p className="text-center py-12 text-sm text-neutral-400">Nenhuma demanda neste dia.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(tasksByDay[toKey(currentDate)] || []).map((t) => (
                <DeslizarParaConcluir key={t.id} ativo={podeConcluir(t)} onConcluir={() => concluir(t)} className="rounded-lg">
                  <TaskChip t={t} grande />
                </DeslizarParaConcluir>
              ))}
            </div>
          )}
        </div>
      ) : viewMode === 'week' ? (
        <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden w-full max-w-full">
          <div className="md:overflow-x-auto w-full">
            <div className="grid grid-cols-7 md:min-w-[760px] bg-neutral-200 gap-px">
              {weekDays.map((d) => {
                const key = toKey(d);
                const dayTasks = tasksByDay[key] || [];
                const isToday = key === todayKey;
                return (
                  <div key={key} {...dropProps(key)} className={`group/dia bg-white min-w-0 min-h-[200px] sm:min-h-[260px] p-0.5 pt-1.5 first:pl-2 sm:p-2 flex flex-col gap-0.5 sm:gap-1.5 ${isToday ? 'bg-[#cfd53f]/10' : ''}`}>
                    <div className="flex items-start justify-between">
                    <button type="button" onClick={() => openDay(key)} className="text-left mb-1 group" title="Ver o dia">
                      <span className="block text-[8px] sm:text-[10px] font-bold uppercase sm:tracking-wider text-neutral-400">{SEMANA_CURTA[d.getDay()]}</span>
                      <span
                        className={`inline-flex w-5 h-5 sm:w-7 sm:h-7 rounded-full items-center justify-center text-[11px] sm:text-sm font-bold group-hover:bg-neutral-100 ${
                          isToday ? 'bg-[#1d1d1b] text-white group-hover:bg-[#1d1d1b]' : 'text-neutral-800'
                        }`}
                      >
                        {d.getDate()}
                      </span>
                    </button>
                    <BotaoDia dateKey={key} />
                    </div>
                    {dayTasks.map((t) => (
                      <TaskChip key={t.id} t={t} />
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : viewMode === 'month' ? (
        <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden w-full max-w-full">
          {/* No celular a grade encolhe para caber na largura da tela (sem rolar para o lado). */}
          <div className="md:overflow-x-auto w-full">
            <div className="md:min-w-[620px]">
              <div className="grid grid-cols-7 bg-[#1d1d1b] text-neutral-300 text-center text-[10px] sm:text-xs font-bold uppercase sm:tracking-wider py-2 sm:py-3">
                {SEMANA_CURTA.map((w, idx) => (
                  <div key={idx} className={idx === 0 || idx === 6 ? 'text-neutral-500' : ''}>
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 border-t border-neutral-200 bg-neutral-200 gap-px">
                {calendarDays.map((dayNum, idx) => {
                  if (!dayNum) return <div key={idx} className="bg-neutral-50/60 min-h-[64px] sm:min-h-[110px] p-2" />;
                  const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const dayTasks = tasksByDay[dateKey] || [];
                  const isToday = todayKey === dateKey;
                  return (
                    <div
                      key={idx}
                      {...dropProps(dateKey)}
                      className={`group/dia bg-white min-w-0 min-h-[64px] sm:min-h-[120px] p-0.5 sm:p-2 flex flex-col justify-between ${isToday ? 'bg-[#cfd53f]/10 ring-1 ring-inset ring-[#cfd53f]' : ''}`}
                    >
                      <div className="flex items-center justify-between mb-0.5 sm:mb-1.5">
                        <button
                          type="button"
                          onClick={() => openDay(dateKey)}
                          title="Ver o dia"
                          className={`text-[10px] sm:text-xs font-bold w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center hover:bg-neutral-100 ${
                            isToday ? 'bg-[#1d1d1b] text-white hover:bg-[#1d1d1b]' : 'text-neutral-700'
                          }`}
                        >
                          {dayNum}
                        </button>
                        <span className="flex items-center gap-1">
                          {dayTasks.length > 0 && (
                            <span className="hidden sm:inline text-[10px] text-neutral-400 font-semibold">
                              {dayTasks.length} {dayTasks.length === 1 ? 'card' : 'cards'}
                            </span>
                          )}
                          <BotaoDia dateKey={dateKey} />
                        </span>
                      </div>
                      <div className="space-y-0.5 sm:space-y-1 flex-1 min-w-0 sm:pr-0.5">
                        {dayTasks.slice(0, 3).map((t) => (
                          <TaskChip key={t.id} t={t} />
                        ))}
                        {dayTasks.length > 3 && (
                          <button type="button" onClick={() => openDay(dateKey)} className="text-[9px] sm:text-[10px] font-bold text-[#0025ff] hover:underline">
                            +{dayTasks.length - 3}<span className="hidden sm:inline"> ver mais</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Lista (ativas) ou Concluídos, com seleção para ações em lote */
        <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-4 space-y-3">
          {isAdmin && viewMode === 'list' && (
            <button
              type="button"
              onClick={() => nova()}
              className="w-full flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-bold uppercase border-2 border-dashed border-neutral-300 text-neutral-600 hover:border-[#1d1d1b] hover:text-[#1d1d1b]"
            >
              <Plus className="w-3.5 h-3.5" /> Nova demanda
            </button>
          )}
          {isStaff && listaAtual.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl bg-neutral-50 border border-neutral-200 sticky top-16 z-10">
              <label className="flex items-center gap-2 text-xs font-bold text-neutral-700 cursor-pointer px-1">
                <input
                  type="checkbox"
                  checked={todasMarcadas}
                  onChange={() => setSelecionadas(todasMarcadas ? [] : listaAtual.map((t) => t.id))}
                />
                {selecionadasValidas.length > 0 ? `${selecionadasValidas.length} selecionada(s)` : 'Selecionar todas'}
              </label>
              {selecionadasValidas.length > 0 && (
                <>
                  <select
                    value=""
                    onChange={async (e) => {
                      const s = e.target.value as TaskStatus;
                      if (!s) return;
                      await bulkUpdateStatus(selecionadasValidas, s);
                      limparSelecao();
                    }}
                    className={seletor}
                    aria-label="Mudar status das selecionadas"
                  >
                    <option value="">Mudar status para…</option>
                    {ORDEM_STATUS.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                  {isAdmin && (
                    <span className="flex items-center gap-1">
                      <input type="date" value={loteData} onChange={(e) => setLoteData(e.target.value)} className={seletor} aria-label="Nova data" />
                      <button
                        type="button"
                        disabled={!loteData}
                        onClick={async () => {
                          await bulkMoveDate(selecionadasValidas, loteData);
                          limparSelecao();
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1d1d1b] text-white disabled:opacity-30"
                      >
                        Mover data
                      </button>
                    </span>
                  )}
                  {isAdmin && calsLote.length > 0 && (
                    <select
                      value=""
                      onChange={async (e) => {
                        const v = e.target.value;
                        if (!v) return;
                        const [acao, id] = v.split(':');
                        await bulkSetCalendario(selecionadasValidas, Number(id), acao === 'add');
                        limparSelecao();
                      }}
                      className={seletor}
                      aria-label="Calendário das selecionadas"
                    >
                      <option value="">Calendário…</option>
                      {calsLote.map((c) => (
                        <option key={`a${c.id}`} value={`add:${c.id}`}>
                          Colocar em "{c.nome}"
                        </option>
                      ))}
                      {calsLote.map((c) => (
                        <option key={`r${c.id}`} value={`rem:${c.id}`}>
                          Tirar de "{c.nome}"
                        </option>
                      ))}
                    </select>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Excluir ${selecionadasValidas.length} demanda(s)? Não dá para desfazer.`)) return;
                        await bulkDelete(selecionadasValidas);
                        limparSelecao();
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 border border-rose-200 bg-white hover:bg-rose-50"
                    >
                      Excluir
                    </button>
                  )}
                  <button type="button" onClick={limparSelecao} className="text-xs font-bold text-neutral-500 hover:text-black px-2">
                    Cancelar
                  </button>
                </>
              )}
            </div>
          )}

          {listaAtual.length === 0 ? (
            <p className="text-center py-12 text-sm text-neutral-400">
              {viewMode === 'concluidos' ? 'Nenhuma demanda concluída com os filtros selecionados.' : 'Nenhuma demanda encontrada com os filtros selecionados.'}
            </p>
          ) : (
            listaAtual.map((task) => {
              const client = clients.find((c) => c.id === task.cliente_id);
              const statusInfo = STATUS_META[task.status] || STATUS_META.tarefa;
              const marcada = selecionadasValidas.includes(task.id);
              const nomesCal = (task.calendarios || [])
                .map((id) => calendarios.find((c) => c.id === id)?.nome)
                .filter(Boolean);
              return (
                <DeslizarParaConcluir key={task.id} ativo={podeConcluir(task)} onConcluir={() => concluir(task)}>
                <div
                  onClick={() => onSelectTask(task)}
                  className={`p-4 rounded-2xl border transition-shadow hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                    marcada ? 'ring-2 ring-inset ring-[#1d1d1b]' : ''
                  }`}
                  style={estiloCardStatus(task.status)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isStaff && (
                      <input
                        type="checkbox"
                        checked={marcada}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => alternar(task.id)}
                        className="shrink-0"
                        aria-label={`Selecionar ${task.nome}`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-neutral-500">{client?.nome_empresa}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/70 text-neutral-700 uppercase">{FORMAT_LABELS[task.formato]}</span>
                        {nomesCal.map((n) => (
                          <span key={n} className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-neutral-300 text-neutral-600">
                            {n}
                          </span>
                        ))}
                      </div>
                      <h4 className="font-bold text-sm text-neutral-900 truncate">{task.nome}</h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {atrasada(task) && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-red-600 text-white">⏰ Atrasada</span>
                    )}
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold" style={{ backgroundColor: statusInfo.color, color: corTexto(statusInfo.color) }}>
                      {statusInfo.label}
                    </span>
                    <span className={`text-xs ${atrasada(task) ? 'font-black text-red-600' : 'font-semibold text-neutral-600'}`}>{formatarData(task.data)}</span>
                  </div>
                </div>
                </DeslizarParaConcluir>
              );
            })
          )}
        </div>
      )}

      {configAberta && <StatusConfigModal onClose={() => setConfigAberta(false)} />}

      {/* Depois de concluir deslizando: aviso com "Desfazer" por alguns segundos */}
      {desfazer && (
        <div className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:w-96 z-50 flex items-center justify-between gap-3 bg-[#1d1d1b] text-white text-sm rounded-2xl shadow-xl px-4 py-3">
          <span className="truncate">
            ✓ <b>{desfazer.nome}</b> concluída
          </span>
          <button
            type="button"
            onClick={() => {
              updateTaskStatus(desfazer.id, desfazer.anterior);
              setDesfazer(null);
            }}
            className="shrink-0 font-black uppercase text-xs text-[#cfd53f]"
          >
            Desfazer
          </button>
        </div>
      )}
    </div>
  );
};

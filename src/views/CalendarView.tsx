import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Task, FORMAT_LABELS, STATUS_META, TaskFormat, TaskStatus } from '../types';
import { KanbanBoard } from '../components/KanbanBoard';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Filter,
  Plus,
  Layers,
  Clock,
  CheckCircle,
} from 'lucide-react';

type ViewMode = 'day' | 'week' | 'month' | 'list' | 'kanban' | 'concluidos';

interface CalendarViewProps {
  onSelectTask: (task: Task) => void;
  onOpenNewTask: () => void;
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

export const CalendarView: React.FC<CalendarViewProps> = ({
  onSelectTask,
  onOpenNewTask,
  preselectedClientId,
  initialViewMode = 'month',
}) => {
  const {
    role,
    clients,
    visibleClients,
    tasks,
    updateTaskDate,
    activeClientId,
    currentTeamMember,
  } = useApp();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedClientFilter, setSelectedClientFilter] = useState<number | 'all'>(
    role === 'cliente' ? activeClientId : preselectedClientId || 'all'
  );
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [selectedFormatFilter, setSelectedFormatFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>(initialViewMode);

  // Navegação: um dia, uma semana ou um mês, conforme a visão.
  const shift = (dir: 1 | -1) => {
    const d = new Date(currentDate);
    if (viewMode === 'day') d.setDate(d.getDate() + dir);
    else if (viewMode === 'week') d.setDate(d.getDate() + 7 * dir);
    else return setCurrentDate(new Date(d.getFullYear(), d.getMonth() + dir, 1));
    setCurrentDate(d);
  };
  const prevMonth = () => shift(-1);
  const nextMonth = () => shift(1);

  const todayMonth = () => {
    setCurrentDate(new Date());
  };

  const openDay = (dateKey: string) => {
    setCurrentDate(fromKey(dateKey));
    setViewMode('day');
  };

  // Month information
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    // Client Privacy Filter: Client never sees 'tarefa' status!
    if (role === 'cliente' && t.status === 'tarefa') {
      return false;
    }

    // Role client restriction
    if (role === 'cliente' && t.cliente_id !== activeClientId) {
      return false;
    }

    if (role === 'equipe' && !currentTeamMember?.clientes_ids.includes(t.cliente_id)) {
      return false;
    }

    // Filter by client
    if (selectedClientFilter !== 'all' && t.cliente_id !== selectedClientFilter) {
      return false;
    }

    // Filter by status
    if (selectedStatusFilter !== 'all' && t.status !== selectedStatusFilter) {
      return false;
    }

    // Filter by format
    if (selectedFormatFilter !== 'all' && t.formato !== selectedFormatFilter) {
      return false;
    }

    return true;
  });

  // Concluídas ficam no arquivo "Concluídos" (a não ser que o filtro de status peça por elas).
  const ativos =
    selectedStatusFilter === 'concluido' ? filteredTasks : filteredTasks.filter((t) => t.status !== 'concluido');
  const concluidos = filteredTasks
    .filter((t) => t.status === 'concluido')
    .sort((a, b) => b.data.localeCompare(a.data));

  // Organize tasks by day key YYYY-MM-DD
  const tasksByDay: Record<string, Task[]> = {};
  ativos.forEach((t) => {
    if (!tasksByDay[t.data]) {
      tasksByDay[t.data] = [];
    }
    tasksByDay[t.data].push(t);
  });

  const calendarDays = [];
  // Empty slots for previous month
  for (let i = 0; i < firstDayIndex; i++) {
    calendarDays.push(null);
  }
  // Days of current month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  const weekDayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const todayKey = toKey(new Date());

  // Semana atual (domingo a sábado) e título do cabeçalho conforme a visão.
  const weekStart = startOfWeek(currentDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });
  const fmtCurto = (d: Date) => `${d.getDate()} ${monthNames[d.getMonth()].slice(0, 3).toLowerCase()}`;
  const titulo =
    viewMode === 'day'
      ? { main: `${currentDate.getDate()} de ${monthNames[currentDate.getMonth()]}`, sub: `${DIAS_SEMANA[currentDate.getDay()]} · ${currentDate.getFullYear()}` }
      : viewMode === 'week'
      ? { main: `${fmtCurto(weekDays[0])} – ${fmtCurto(weekDays[6])}`, sub: String(weekDays[6].getFullYear()) }
      : viewMode === 'concluidos'
      ? { main: 'Concluídos', sub: `${concluidos.length} demandas` }
      : { main: monthNames[month], sub: String(year) };

  // Cartão de demanda usado nas visões de dia, semana e mês.
  const TaskChip: React.FC<{ t: Task; grande?: boolean }> = ({ t, grande }) => {
    const client = clients.find((c) => c.id === t.cliente_id);
    const statusInfo = STATUS_META[t.status] || STATUS_META.tarefa;
    return (
      <div
        draggable={role === 'admin'}
        onDragStart={(e) => {
          if (role === 'admin') e.dataTransfer.setData('text/calendar-task-id', t.id.toString());
        }}
        onClick={() => onSelectTask(t)}
        className={`rounded-lg border cursor-pointer transition-transform hover:scale-[1.02] shadow-xs ${
          grande ? 'p-3 text-sm' : 'p-1.5 text-[11px] leading-snug'
        }`}
        style={{ borderLeftWidth: '3px', borderLeftColor: statusInfo.color, backgroundColor: '#fbfbfb' }}
        title={`${client?.nome_empresa}: ${t.nome}${role === 'admin' ? ' (arraste para mudar a data)' : ''}`}
      >
        <div className="font-bold text-neutral-900 truncate">{t.nome}</div>
        <div className="flex items-center justify-between gap-2 text-[10px] text-neutral-500 mt-0.5">
          <span className="truncate">
            {grande ? `${client?.nome_empresa} · ${FORMAT_LABELS[t.formato]}` : client?.usuario}
          </span>
          {grande ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0" style={{ backgroundColor: statusInfo.color }}>
              {statusInfo.label}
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
      if (role === 'admin') e.preventDefault();
    },
    onDrop: (e: React.DragEvent) => {
      if (role !== 'admin') return;
      e.preventDefault();
      const taskIdStr = e.dataTransfer.getData('text/calendar-task-id');
      if (taskIdStr) updateTaskDate(Number(taskIdStr), dateKey);
    },
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Calendar Header */}
      <div className="bg-[#1d1d1b] text-white p-6 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest">
            Cronograma de Publicações
          </span>
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
            {titulo.main} <span className="text-[#cfd53f]">{titulo.sub}</span>
          </h1>
          <p className="text-neutral-400 text-xs sm:text-sm mt-1">
            {role === 'cliente'
              ? 'Acompanhe as publicações programadas para sua marca.'
              : 'Grade unificada de todas as demandas e posts de todos os clientes.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={prevMonth}
            className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors"
            title="Anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={todayMonth}
            className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white text-xs font-bold uppercase transition-colors"
          >
            Hoje
          </button>
          <button
            onClick={nextMonth}
            className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors"
            title="Próximo"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {role === 'admin' && (
            <button
              onClick={onOpenNewTask}
              className="ml-2 flex items-center gap-1.5 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-full transition-transform hover:-translate-y-0.5 shadow-md"
            >
              <Plus className="w-4 h-4" />
              + Nova Demanda
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Client Filter (for staff) */}
          {role !== 'cliente' && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-neutral-500 font-semibold">Cliente:</span>
              <select
                value={selectedClientFilter}
                onChange={(e) =>
                  setSelectedClientFilter(
                    e.target.value === 'all' ? 'all' : Number(e.target.value)
                  )
                }
                className="text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none"
              >
                <option value="all">Todos os Clientes ({visibleClients.length})</option>
                {visibleClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome_empresa}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-neutral-500 font-semibold">Status:</span>
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none"
            >
              <option value="all">Todos os Status</option>
              {Object.entries(STATUS_META).map(([k, meta]) => {
                if (role === 'cliente' && !meta.isClientVisible) return null;
                return (
                  <option key={k} value={k}>
                    {meta.label}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Format Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-neutral-500 font-semibold">Formato:</span>
            <select
              value={selectedFormatFilter}
              onChange={(e) => setSelectedFormatFilter(e.target.value)}
              className="text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none"
            >
              <option value="all">Todos os Formatos</option>
              {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* View mode toggle */}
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
              className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all ${
                viewMode === id ? 'bg-[#1d1d1b] text-white shadow-xs' : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Visões: Kanban, Dia, Semana, Mês, Lista e Concluídos */}
      {viewMode === 'kanban' ? (
        <KanbanBoard
          onSelectTask={onSelectTask}
          onOpenNewTask={onOpenNewTask}
          preselectedClientId={selectedClientFilter === 'all' ? null : selectedClientFilter}
          externalFormatFilter={selectedFormatFilter}
          hideFilterBar={true}
        />
      ) : viewMode === 'day' ? (
        <div
          {...dropProps(toKey(currentDate))}
          className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-4 sm:p-6 space-y-3"
        >
          {(tasksByDay[toKey(currentDate)] || []).length === 0 ? (
            <p className="text-center py-12 text-sm text-neutral-400">Nenhuma demanda neste dia.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(tasksByDay[toKey(currentDate)] || []).map((t) => (
                <TaskChip key={t.id} t={t} grande />
              ))}
            </div>
          )}
        </div>
      ) : viewMode === 'week' ? (
        <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden w-full max-w-full">
          <div className="overflow-x-auto w-full">
            <div className="grid grid-cols-7 min-w-[760px] bg-neutral-200 gap-px">
              {weekDays.map((d) => {
                const key = toKey(d);
                const dayTasks = tasksByDay[key] || [];
                const isToday = key === todayKey;
                return (
                  <div key={key} {...dropProps(key)} className={`bg-white min-h-[260px] p-2 flex flex-col gap-1.5 ${isToday ? 'bg-[#cfd53f]/10' : ''}`}>
                    <button
                      type="button"
                      onClick={() => openDay(key)}
                      className="text-left mb-1 group"
                      title="Ver o dia"
                    >
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        {weekDayNames[d.getDay()]}
                      </span>
                      <span
                        className={`inline-flex w-7 h-7 rounded-full items-center justify-center text-sm font-bold group-hover:bg-neutral-100 ${
                          isToday ? 'bg-[#1d1d1b] text-white group-hover:bg-[#1d1d1b]' : 'text-neutral-800'
                        }`}
                      >
                        {d.getDate()}
                      </span>
                    </button>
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
          <div className="overflow-x-auto w-full">
            <div className="min-w-[620px]">
              {/* Weekday headers */}
              <div className="grid grid-cols-7 bg-[#1d1d1b] text-neutral-300 text-center text-xs font-bold uppercase tracking-wider py-3">
                {weekDayNames.map((w, idx) => (
                  <div key={idx} className={idx === 0 || idx === 6 ? 'text-neutral-500' : ''}>
                    {w}
                  </div>
                ))}
              </div>

              {/* Calendar Days Cells */}
              <div className="grid grid-cols-7 border-t border-neutral-200 bg-neutral-200 gap-px">
                {calendarDays.map((dayNum, idx) => {
                  if (!dayNum) {
                    return <div key={idx} className="bg-neutral-50/60 min-h-[110px] p-2" />;
                  }

                  const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const dayTasks = tasksByDay[dateKey] || [];
                  const isToday = todayKey === dateKey;

                  return (
                    <div
                      key={idx}
                      {...dropProps(dateKey)}
                      className={`bg-white min-h-[120px] p-2 flex flex-col justify-between transition-colors ${
                        isToday ? 'bg-[#cfd53f]/10 ring-1 ring-inset ring-[#cfd53f]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <button
                          type="button"
                          onClick={() => openDay(dateKey)}
                          title="Ver o dia"
                          className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center hover:bg-neutral-100 ${
                            isToday ? 'bg-[#1d1d1b] text-white hover:bg-[#1d1d1b]' : 'text-neutral-700'
                          }`}
                        >
                          {dayNum}
                        </button>
                        {dayTasks.length > 0 && (
                          <span className="text-[10px] text-neutral-400 font-semibold">
                            {dayTasks.length} {dayTasks.length === 1 ? 'card' : 'cards'}
                          </span>
                        )}
                      </div>

                      {/* Até 3 cartões; o resto abre a visão do dia */}
                      <div className="space-y-1 flex-1 pr-0.5">
                        {dayTasks.slice(0, 3).map((t) => (
                          <TaskChip key={t.id} t={t} />
                        ))}
                        {dayTasks.length > 3 && (
                          <button
                            type="button"
                            onClick={() => openDay(dateKey)}
                            className="text-[10px] font-bold text-[#0025ff] hover:underline"
                          >
                            +{dayTasks.length - 3} ver mais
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
        /* Lista (ativas) ou Concluídos */
        <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-4 space-y-3">
          {(viewMode === 'concluidos' ? concluidos : ativos).length === 0 ? (
            <p className="text-center py-12 text-sm text-neutral-400">
              {viewMode === 'concluidos'
                ? 'Nenhuma demanda concluída com os filtros selecionados.'
                : 'Nenhuma demanda encontrada com os filtros selecionados.'}
            </p>
          ) : (
            (viewMode === 'concluidos' ? concluidos : ativos).map((task) => {
              const client = clients.find((c) => c.id === task.cliente_id);
              const statusInfo = STATUS_META[task.status] || STATUS_META.tarefa;
              return (
                <div
                  key={task.id}
                  onClick={() => onSelectTask(task)}
                  className="p-4 rounded-2xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: statusInfo.color }} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-neutral-400">{client?.nome_empresa}</span>
                        <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-neutral-200 text-neutral-700 uppercase">
                          {FORMAT_LABELS[task.formato]}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-neutral-900">{task.nome}</h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold text-white" style={{ backgroundColor: statusInfo.color }}>
                      {statusInfo.label}
                    </span>
                    <span className="text-xs font-semibold text-neutral-500">
                      {fromKey(task.data).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

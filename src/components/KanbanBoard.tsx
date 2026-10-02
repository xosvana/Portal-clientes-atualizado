import React, { useState } from 'react';
import { formatarData, hojeLocal } from '../utils/datas';

// Setas "avançar" / "voltar" dos cards seguem o fluxo de produção.
const PROXIMO_STATUS: Partial<Record<TaskStatus, TaskStatus>> = {
  banco_de_ideias: 'tarefa',
  tarefa: 'copy',
  audiovisual: 'design',
  copy: 'aprovacao_copy',
  aprovacao_copy: 'design',
  correcao_copy: 'aprovacao_copy',
  design: 'aprovacao_final',
  em_andamento: 'aprovacao_final',
  correcao_design: 'aprovacao_final',
  aprovacao_final: 'programar',
  programar: 'programado',
  programado: 'concluido',
};
const STATUS_ANTERIOR: Partial<Record<TaskStatus, TaskStatus>> = {
  tarefa: 'banco_de_ideias',
  audiovisual: 'tarefa',
  copy: 'tarefa',
  aprovacao_copy: 'copy',
  correcao_copy: 'aprovacao_copy',
  design: 'aprovacao_copy',
  em_andamento: 'design',
  correcao_design: 'aprovacao_final',
  aprovacao_final: 'design',
  programar: 'aprovacao_final',
  programado: 'programar',
  concluido: 'programado',
};
import { useApp } from '../context/AppContext';
import { Task, TaskStatus, FORMAT_LABELS, STATUS_META, TaskFormat } from '../types';
import {
  Calendar,
  Clock,
  Layers,
  MessageSquare,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Filter,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  ArrowRight,
} from 'lucide-react';

interface KanbanBoardProps {
  onSelectTask: (task: Task) => void;
  onOpenNewTask: () => void;
  preselectedClientId?: number | null;
  externalFormatFilter?: string;
  hideFilterBar?: boolean;
}

interface KanbanColumnDef {
  id: string;
  title: string;
  statuses: TaskStatus[];
  defaultStatusOnDrop: TaskStatus;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
  icon: React.ReactNode;
}

const KANBAN_COLUMNS: KanbanColumnDef[] = [
  {
    id: 'triagem',
    title: 'Triagem & Pautas',
    statuses: ['tarefa', 'banco_de_ideias'],
    defaultStatusOnDrop: 'tarefa',
    accentColor: '#ba327f',
    badgeBg: 'bg-pink-100',
    badgeText: 'text-pink-900',
    icon: <FileSpreadsheet className="w-4 h-4 text-[#ba327f]" />,
  },
  {
    id: 'redacao',
    title: 'Redação & Captação',
    statuses: ['audiovisual', 'copy', 'correcao_copy'],
    defaultStatusOnDrop: 'copy',
    accentColor: '#0025ff',
    badgeBg: 'bg-blue-100',
    badgeText: 'text-blue-900',
    icon: <Clock className="w-4 h-4 text-[#0025ff]" />,
  },
  {
    id: 'aprovacao_copy',
    title: 'Aprovação Copy',
    statuses: ['aprovacao_copy'],
    defaultStatusOnDrop: 'aprovacao_copy',
    accentColor: '#c9b400',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    icon: <AlertCircle className="w-4 h-4 text-[#c9b400]" />,
  },
  {
    id: 'design',
    title: 'Design & Produção',
    statuses: ['design', 'em_andamento', 'correcao_design'],
    defaultStatusOnDrop: 'design',
    accentColor: '#1a9bd7',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-900',
    icon: <Layers className="w-4 h-4 text-[#1a9bd7]" />,
  },
  {
    id: 'aprovacao_final',
    title: 'Aprovação Final',
    statuses: ['aprovacao_final'],
    defaultStatusOnDrop: 'aprovacao_final',
    accentColor: '#e8652b',
    badgeBg: 'bg-orange-100',
    badgeText: 'text-orange-900',
    icon: <CheckCircle2 className="w-4 h-4 text-[#e8652b]" />,
  },
  {
    id: 'programacao',
    title: 'Programado & Concluído',
    statuses: ['programar', 'programado', 'concluido'],
    defaultStatusOnDrop: 'programado',
    accentColor: '#5b9c2f',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-900',
    icon: <CheckCircle2 className="w-4 h-4 text-[#5b9c2f]" />,
  },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  onSelectTask,
  onOpenNewTask,
  preselectedClientId,
  externalFormatFilter,
  hideFilterBar = false,
}) => {
  const {
    role,
    activeClientId,
    clients,
    tasks,
    updateTaskStatus,
    currentTeamMember,
  } = useApp();

  const [selectedClientFilter, setSelectedClientFilter] = useState<number | 'all'>(
    preselectedClientId || 'all'
  );
  const [selectedFormatFilter, setSelectedFormatFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);

  // Hierarchy filter:
  // If role is cliente: only show their own tasks, and hide 'tarefa'
  // If role is equipe: only show tasks belonging to their assigned clients (currentTeamMember.clientes_ids)
  // If role is admin: show everything
  const visibleClients = clients.filter((c) => {
    if (role === 'admin') return true;
    if (role === 'equipe') {
      return currentTeamMember?.clientes_ids.includes(c.id);
    }
    return c.id === activeClientId;
  });

  const clientFilterToUse = hideFilterBar
    ? (preselectedClientId || 'all')
    : selectedClientFilter;

  const formatFilterToUse = hideFilterBar && externalFormatFilter
    ? externalFormatFilter
    : selectedFormatFilter;

  const filteredTasks = tasks.filter((t) => {
    // Role filter
    if (role === 'cliente') {
      if (t.cliente_id !== activeClientId) return false;
      if (t.status === 'tarefa' && t.origem !== 'cliente') return false;
    } else if (role === 'equipe') {
      if (!currentTeamMember?.clientes_ids.includes(t.cliente_id)) return false;
    }

    // Client dropdown filter
    if (clientFilterToUse !== 'all' && t.cliente_id !== clientFilterToUse) {
      return false;
    }

    // Format dropdown filter
    if (formatFilterToUse !== 'all' && t.formato !== formatFilterToUse) {
      return false;
    }

    // Search query
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const client = clients.find((c) => c.id === t.cliente_id);
      const matchName = t.nome.toLowerCase().includes(q);
      const matchClient = client?.nome_empresa.toLowerCase().includes(q);
      const matchId = t.id.toString().includes(q);
      if (!matchName && !matchClient && !matchId) return false;
    }

    return true;
  });

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: number) => {
    if (role === 'cliente') return; // Read-only for clients
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId.toString());
  };

  const handleDragOver = (e: React.DragEvent, colId: string) => {
    if (role === 'cliente') return;
    e.preventDefault();
    if (dragOverColumnId !== colId) {
      setDragOverColumnId(colId);
    }
  };

  const handleDragLeave = (colId: string) => {
    if (dragOverColumnId === colId) {
      setDragOverColumnId(null);
    }
  };

  const handleDrop = (e: React.DragEvent, column: KanbanColumnDef) => {
    if (role === 'cliente') return;
    e.preventDefault();
    setDragOverColumnId(null);
    const taskIdStr = e.dataTransfer.getData('text/plain') || draggedTaskId?.toString();
    if (!taskIdStr) return;

    const taskId = parseInt(taskIdStr, 10);
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    // Check if task is already in one of this column's statuses
    if (!column.statuses.includes(task.status)) {
      updateTaskStatus(taskId, column.defaultStatusOnDrop);
    }
    setDraggedTaskId(null);
  };

  // Quick 1-click status advances for touch/mobile
  const handleMoveStep = (taskId: number, direction: 'next' | 'prev', currentStatus: TaskStatus) => {
    if (role === 'cliente') return;

    // Caminho real do fluxo (não a ordem da lista): correções voltam para a aprovação,
    // aprovação de copy segue para o design, e assim por diante.
    const destino = (direction === 'next' ? PROXIMO_STATUS : STATUS_ANTERIOR)[currentStatus];
    if (destino) updateTaskStatus(taskId, destino);
  };

  const todayStr = hojeLocal();

  return (
    <div className="space-y-4 w-full max-w-full">
      {/* Kanban Filter Bar (Hidden when parent container already provides filter controls) */}
      {!hideFilterBar && (
        <div className="bg-white p-4 rounded-3xl border border-neutral-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Client Filter */}
            {role !== 'cliente' && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-neutral-500 font-semibold shrink-0">
                  Cliente:
                </span>
                <select
                  value={selectedClientFilter}
                  onChange={(e) =>
                    setSelectedClientFilter(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                >
                  <option value="all">
                    Todos os Clientes ({visibleClients.length})
                  </option>
                  {visibleClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_empresa}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Format Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-neutral-500 font-semibold shrink-0">
                Formato:
              </span>
              <select
                value={selectedFormatFilter}
                onChange={(e) => setSelectedFormatFilter(e.target.value)}
                className="text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
              >
                <option value="all">Todos os Formatos</option>
                {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            {/* Search box */}
            <div className="relative w-full sm:w-48">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar por nome ou #ID..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
              />
            </div>
          </div>

          {/* Right Info / Action */}
          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <span className="text-xs text-neutral-400 font-medium">
              {filteredTasks.length} {filteredTasks.length === 1 ? 'demanda no fluxo' : 'demandas no fluxo'}
            </span>
            {role === 'admin' && (
              <button
                onClick={onOpenNewTask}
                className="flex items-center gap-1.5 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                + Nova Demanda
              </button>
            )}
          </div>
        </div>
      )}

      {/* Role Assignment Hint */}
      {role === 'equipe' && currentTeamMember && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-2 text-xs text-blue-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold">👤 Visão da Equipe:</span>
            <span>
              {currentTeamMember.nome} ({currentTeamMember.cargo}) · Clientes atribuídos: {visibleClients.map((c) => c.nome_empresa).join(', ')}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-blue-700 hidden sm:inline">
            (Você pode alterar status, link do Drive e comentar)
          </span>
        </div>
      )}

      {/* Kanban Columns Grid (Horizontal Scrollable container) */}
      <div className="overflow-x-auto pb-4 w-full">
        <div className="flex gap-4 min-w-[1300px]">
          {KANBAN_COLUMNS.map((column) => {
            const columnTasks = filteredTasks.filter((t) =>
              column.statuses.includes(t.status)
            );
            const isDragOver = dragOverColumnId === column.id;

            return (
              <div
                key={column.id}
                onDragOver={(e) => handleDragOver(e, column.id)}
                onDragLeave={() => handleDragLeave(column.id)}
                onDrop={(e) => handleDrop(e, column)}
                className={`flex-1 min-w-[210px] max-w-[280px] bg-neutral-100/90 rounded-3xl p-3 flex flex-col border transition-all ${
                  isDragOver
                    ? 'border-2 border-dashed border-[#cfd53f] bg-amber-50/50 shadow-md scale-[1.01]'
                    : 'border-neutral-200'
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-3 px-1 border-b border-neutral-200/80 mb-3 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: column.accentColor }}
                    />
                    <h3 className="font-bold text-xs uppercase tracking-wider text-neutral-800 truncate">
                      {column.title}
                    </h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${column.badgeBg} ${column.badgeText}`}
                  >
                    {columnTasks.length}
                  </span>
                </div>

                {/* Column Tasks Container */}
                <div className="flex-1 space-y-2.5 min-h-[480px] overflow-y-auto pr-0.5">
                  {columnTasks.length === 0 ? (
                    <div className="h-32 rounded-2xl border-2 border-dashed border-neutral-200 flex items-center justify-center text-center p-3 text-neutral-400 text-xs font-medium">
                      {isDragOver ? 'Solte a demanda aqui' : 'Nenhuma demanda nesta etapa'}
                    </div>
                  ) : (
                    columnTasks.map((t) => {
                      const client = clients.find((c) => c.id === t.cliente_id);
                      const statusInfo = STATUS_META[t.status] || STATUS_META.tarefa;
                      const isOverdue = t.data < todayStr && t.status !== 'programado' && t.status !== 'concluido';
                      const isDraggable = role !== 'cliente';

                      return (
                        <div
                          key={t.id}
                          draggable={isDraggable}
                          onDragStart={(e) => handleDragStart(e, t.id)}
                          onClick={() => onSelectTask(t)}
                          className={`p-3.5 bg-white rounded-2xl border border-neutral-200 shadow-xs hover:shadow-md hover:border-[#cfd53f] transition-all cursor-pointer relative group flex flex-col justify-between gap-2.5 ${
                            draggedTaskId === t.id ? 'opacity-40 scale-95' : ''
                          }`}
                          style={{
                            borderLeftWidth: '4px',
                            borderLeftColor: statusInfo.color,
                          }}
                        >
                          {/* Card Top: Client & Format */}
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] font-bold text-neutral-500 uppercase truncate max-w-[120px]">
                              {client?.nome_empresa}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-800 shrink-0">
                              {FORMAT_LABELS[t.formato]}
                            </span>
                          </div>

                          {/* Task Name */}
                          <div>
                            <h4 className="font-bold text-xs text-neutral-900 group-hover:text-[#0025ff] transition-colors line-clamp-2 leading-snug">
                              {t.nome}
                            </h4>
                            {t.objetivo && (
                              <p className="text-[11px] text-neutral-500 line-clamp-1 mt-1">
                                {t.objetivo}
                              </p>
                            )}
                          </div>

                          {/* Date & Overdue badge */}
                          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-neutral-100">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-neutral-400" />
                              <span
                                className={`font-semibold ${
                                  isOverdue ? 'text-red-600 font-bold' : 'text-neutral-500'
                                }`}
                              >
                                {formatarData(t.data)}
                              </span>
                              {isOverdue && (
                                <span className="px-1.5 py-0.2 rounded bg-red-100 text-red-700 font-black text-[9px]">
                                  Atrasada
                                </span>
                              )}
                            </div>

                            {/* Indicators */}
                            <div className="flex items-center gap-2 text-neutral-400">
                              {t.slides && t.slides.length > 0 && (
                                <span className="flex items-center gap-0.5 font-medium" title={`${t.slides.length} slides/lâminas`}>
                                  <Layers className="w-3 h-3" />
                                  {t.slides.length}
                                </span>
                              )}
                              {t.comentarios && t.comentarios.length > 0 && (
                                <span className="flex items-center gap-0.5 font-medium" title={`${t.comentarios.length} comentários`}>
                                  <MessageSquare className="w-3 h-3" />
                                  {t.comentarios.length}
                                </span>
                              )}
                              {t.link_drive && (
                                <span title="Link do Google Drive disponível">
                                  <ExternalLink className="w-3 h-3 text-blue-500" />
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Quick Step Advance Buttons (For Staff) */}
                          {role !== 'cliente' && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center justify-between pt-1 opacity-80 group-hover:opacity-100 transition-opacity"
                            >
                              <button
                                type="button"
                                onClick={() => handleMoveStep(t.id, 'prev', t.status)}
                                className="p-1 rounded-md hover:bg-neutral-100 text-neutral-400 hover:text-black transition-colors"
                                title="Voltar etapa anterior"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>

                              <span
                                className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white"
                                style={{ backgroundColor: statusInfo.color }}
                              >
                                {statusInfo.label}
                              </span>

                              <button
                                type="button"
                                onClick={() => handleMoveStep(t.id, 'next', t.status)}
                                className="p-1 rounded-md hover:bg-neutral-100 text-neutral-400 hover:text-black transition-colors"
                                title="Avançar próxima etapa"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

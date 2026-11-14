import React, { useEffect, useRef, useState } from 'react';
import { formatarData, hojeLocal } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { Task, TaskStatus, FORMAT_LABELS, STATUS_META, ORDEM_STATUS, STATUS_DO_CLIENTE, STATUS_SEM_ATRASO, estiloCardStatus, estaAtrasada, corPastel, corTexto } from '../types';
import { Calendar, Layers, MessageSquare, ExternalLink, ChevronLeft, ChevronRight, Plus } from 'lucide-react';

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

interface KanbanBoardProps {
  /** Demandas já filtradas pelo calendário (cliente, status, formato, período...). */
  tasks: Task[];
  onSelectTask: (task: Task) => void;
  /** Abre uma demanda nova já com o status da coluna (só quem pode criar). */
  onNova?: (status: TaskStatus) => void;
  /** Só as colunas de status que podem ter atraso (filtro "atrasadas" ligado). */
  soColunasComAtraso?: boolean;
}

/** Kanban: uma coluna por status, na ordem do fluxo. É uma visão do Calendário. */
export const KanbanBoard: React.FC<KanbanBoardProps> = ({ tasks, onSelectTask, onNova, soColunasComAtraso }) => {
  const { role, clients, updateTaskStatus } = useApp();
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const podeMover = role !== 'cliente';
  const todayStr = hojeLocal();

  // Rolagem lateral: setas no topo + barra sempre visível.
  const rolagemRef = useRef<HTMLDivElement>(null);
  const trilhoRef = useRef<HTMLDivElement>(null);
  // proporcao = parte visível (0–1); posicao = quanto já rolou (0–1).
  const [barra, setBarra] = useState({ esq: false, dir: false, proporcao: 1, posicao: 0 });
  const medir = () => {
    const el = rolagemRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setBarra({
      esq: el.scrollLeft > 4,
      dir: el.scrollLeft < max - 4,
      proporcao: el.scrollWidth ? el.clientWidth / el.scrollWidth : 1,
      posicao: max > 0 ? el.scrollLeft / max : 0,
    });
  };
  useEffect(() => {
    medir();
    const el = rolagemRef.current;
    const obs = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(medir) : null;
    if (obs && el) {
      obs.observe(el);
      if (el.firstElementChild) obs.observe(el.firstElementChild);
    }
    window.addEventListener('resize', medir);
    return () => {
      obs?.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, [tasks]);
  const lados = barra;
  const rolar = (dir: 1 | -1) => rolagemRef.current?.scrollBy({ left: dir * 600, behavior: 'smooth' });

  // Barra própria (fica presa no pé da tela): arrastar o pegador ou clicar no trilho.
  const arrastar = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = rolagemRef.current;
    const trilho = trilhoRef.current;
    if (!el || !trilho) return;
    e.preventDefault();
    e.stopPropagation();
    const alvo = e.currentTarget;
    alvo.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const s0 = el.scrollLeft;
    const escala = el.scrollWidth / trilho.clientWidth;
    const mover = (ev: PointerEvent) => {
      el.scrollLeft = s0 + (ev.clientX - x0) * escala;
    };
    const soltar = () => {
      alvo.removeEventListener('pointermove', mover);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
    };
    alvo.addEventListener('pointermove', mover);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  };
  const clicarTrilho = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = rolagemRef.current;
    const trilho = trilhoRef.current;
    if (!el || !trilho) return;
    const r = trilho.getBoundingClientRect();
    const frac = (e.clientX - r.left) / r.width;
    el.scrollTo({ left: frac * el.scrollWidth - el.clientWidth / 2, behavior: 'smooth' });
  };

  // O cliente não vê colunas internas (Banco de Ideias, Triagem).
  const colunas = ORDEM_STATUS.filter(
    (s) => (role !== 'cliente' || STATUS_META[s].isClientVisible) && !(soColunasComAtraso && STATUS_SEM_ATRASO.includes(s))
  );

  const mover = (taskId: number, destino?: TaskStatus) => {
    const t = tasks.find((x) => x.id === taskId);
    if (!podeMover || !t || !destino || t.status === destino) return;
    updateTaskStatus(taskId, destino);
  };

  return (
    <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm p-3 sm:p-4 w-full max-w-full">
      {(lados.esq || lados.dir) && (
        <div className="flex items-center justify-end gap-1.5 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mr-1">Mais colunas</span>
          {(
            [
              [-1, lados.esq, ChevronLeft, 'Colunas anteriores'],
              [1, lados.dir, ChevronRight, 'Próximas colunas'],
            ] as const
          ).map(([dir, ativo, Icone, rotulo]) => (
            <button
              key={dir}
              type="button"
              onClick={() => rolar(dir)}
              disabled={!ativo}
              title={rotulo}
              aria-label={rotulo}
              className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-[#1d1d1b] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-neutral-700"
            >
              <Icone className="w-4 h-4" />
            </button>
          ))}
        </div>
      )}
      <div id="kanban-colunas" ref={rolagemRef} onScroll={medir} className="overflow-x-auto no-scrollbar">
        <div className="flex gap-3 w-max">
          {colunas.map((status) => {
            const meta = STATUS_META[status];
            const daColuna = tasks.filter((t) => t.status === status).sort((a, b) => a.data.localeCompare(b.data));
            const isDragOver = dragOver === status;
            const doCliente = STATUS_DO_CLIENTE.includes(status);
            return (
              <div
                key={status}
                onDragOver={(e) => {
                  if (!podeMover) return;
                  e.preventDefault();
                  if (dragOver !== status) setDragOver(status);
                }}
                onDragLeave={() => dragOver === status && setDragOver(null)}
                onDrop={(e) => {
                  if (!podeMover) return;
                  e.preventDefault();
                  setDragOver(null);
                  const id = Number(e.dataTransfer.getData('text/plain') || draggedTaskId);
                  if (id) mover(id, status);
                  setDraggedTaskId(null);
                }}
                className={`w-[272px] shrink-0 rounded-2xl p-2.5 flex flex-col border transition-colors ${
                  isDragOver ? 'border-2 border-dashed border-[#1d1d1b]' : 'border-neutral-200'
                }`}
                style={{ backgroundColor: doCliente ? corPastel(meta.color, 0.88) : '#f5f5f4' }}
              >
                <div className="flex items-center justify-between gap-2 px-1 pb-2.5 mb-2.5 border-b-2" style={{ borderColor: meta.color }}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                    <h3 className="font-bold text-xs uppercase tracking-wider text-neutral-800 truncate" title={meta.label}>
                      {meta.label}
                    </h3>
                  </div>
                  <span className="flex items-center gap-1 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-black shrink-0" style={{ backgroundColor: meta.color, color: corTexto(meta.color) }}>
                      {daColuna.length}
                    </span>
                    {onNova && (
                      <button
                        type="button"
                        onClick={() => onNova(status)}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-500 hover:text-[#1d1d1b] hover:bg-white"
                        title={`Nova demanda em "${meta.label}"`}
                        aria-label={`Nova demanda em ${meta.label}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                  </span>
                </div>

                <div className="flex-1 space-y-2 min-h-[160px] max-h-[68vh] overflow-y-auto pr-0.5">
                  {daColuna.length === 0 ? (
                    <div className="h-24 rounded-xl border-2 border-dashed border-neutral-300/70 flex items-center justify-center text-center p-3 text-neutral-400 text-[11px] font-medium">
                      {isDragOver ? 'Solte aqui' : 'Vazio'}
                    </div>
                  ) : (
                    daColuna.map((t) => {
                      const client = clients.find((c) => c.id === t.cliente_id);
                      const atrasada = estaAtrasada(t, todayStr);
                      return (
                        <div
                          key={t.id}
                          draggable={podeMover}
                          onDragStart={(e) => {
                            setDraggedTaskId(t.id);
                            e.dataTransfer.setData('text/plain', String(t.id));
                          }}
                          onClick={() => onSelectTask(t)}
                          className={`p-3 rounded-xl border shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col gap-2 ${
                            draggedTaskId === t.id ? 'opacity-40' : ''
                          }`}
                          style={estiloCardStatus(t.status)}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] font-bold text-neutral-600 uppercase truncate">{client?.nome_empresa}</span>
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-white/70 text-neutral-800 shrink-0">
                              {FORMAT_LABELS[t.formato]}
                            </span>
                          </div>
                          <h4 className="font-bold text-xs text-neutral-900 group-hover:text-[#0025ff] line-clamp-2 leading-snug">{t.nome}</h4>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-neutral-400" />
                              <span className={atrasada ? 'text-red-600 font-bold' : 'text-neutral-600 font-semibold'}>
                                {formatarData(t.data)}
                              </span>
                              {atrasada && <span className="px-1 rounded bg-red-100 text-red-700 font-black text-[9px]">Atrasada</span>}
                            </span>
                            <span className="flex items-center gap-1.5 text-neutral-400">
                              {t.slides?.length > 0 && (
                                <span className="flex items-center gap-0.5" title="Lâminas">
                                  <Layers className="w-3 h-3" />
                                  {t.slides.length}
                                </span>
                              )}
                              {t.comentarios?.length > 0 && (
                                <span className="flex items-center gap-0.5" title="Comentários">
                                  <MessageSquare className="w-3 h-3" />
                                  {t.comentarios.length}
                                </span>
                              )}
                              {t.link_drive && <ExternalLink className="w-3 h-3 text-blue-500" />}
                            </span>
                          </div>
                          {podeMover && (
                            <div onClick={(e) => e.stopPropagation()} className="flex items-center justify-between opacity-70 group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => mover(t.id, STATUS_ANTERIOR[t.status])}
                                disabled={!STATUS_ANTERIOR[t.status]}
                                className="p-1 rounded-md hover:bg-white/80 text-neutral-500 hover:text-black disabled:opacity-30"
                                title={STATUS_ANTERIOR[t.status] ? `Voltar para ${STATUS_META[STATUS_ANTERIOR[t.status]!].label}` : ''}
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => mover(t.id, PROXIMO_STATUS[t.status])}
                                disabled={!PROXIMO_STATUS[t.status]}
                                className="p-1 rounded-md hover:bg-white/80 text-neutral-500 hover:text-black disabled:opacity-30"
                                title={PROXIMO_STATUS[t.status] ? `Avançar para ${STATUS_META[PROXIMO_STATUS[t.status]!].label}` : ''}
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

      {/* Barra lateral própria: sempre visível e presa no pé da tela enquanto o Kanban está à vista */}
      {barra.proporcao < 0.999 && (
        <div className="sticky bottom-0 z-20 -mx-3 sm:-mx-4 px-3 sm:px-4 pt-2 pb-3 bg-white/95 backdrop-blur-sm rounded-b-3xl">
          <div
            ref={trilhoRef}
            onClick={clicarTrilho}
            className="relative h-3.5 rounded-full bg-neutral-200 cursor-pointer"
            title="Arraste para ver as outras colunas"
          >
            <div
              role="scrollbar"
              aria-orientation="horizontal"
              aria-controls="kanban-colunas"
              aria-valuenow={Math.round(barra.posicao * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              onPointerDown={arrastar}
              onClick={(e) => e.stopPropagation()}
              className="absolute top-0 h-full rounded-full bg-neutral-500 hover:bg-[#1d1d1b] active:bg-[#1d1d1b] cursor-grab active:cursor-grabbing touch-none"
              style={{
                width: `${Math.max(barra.proporcao * 100, 8)}%`,
                left: `${barra.posicao * (100 - Math.max(barra.proporcao * 100, 8))}%`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { formatarData } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { Task, Client, FORMAT_LABELS, STATUS_META } from '../types';
import {
  Search,
  X,
  FileSpreadsheet,
  Users,
  Calendar,
  Layers,
  ArrowRight,
  Sparkles,
  Command,
} from 'lucide-react';

interface GlobalSearchProps {
  onSelectTask: (task: Task) => void;
  onNavigateTab: (tab: string) => void;
  onSelectClient?: (clientId: number) => void;
}

export const GlobalSearch: React.FC<GlobalSearchProps> = ({
  onSelectTask,
  onNavigateTab,
  onSelectClient,
}) => {
  const { role, activeClientId, clients, tasks, setActiveClientId } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Global shortcut Cmd+K / Ctrl+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  // Clean query
  const cleanQuery = query.trim().toLowerCase();
  const numericQuery = cleanQuery.replace(/[^0-9]/g, '');

  // Filter tasks & requests
  const visibleTasks = tasks.filter((t) => {
    if (role === 'cliente') {
      if (t.cliente_id !== activeClientId) return false;
      if (t.status === 'tarefa' && t.origem !== 'cliente') return false;
    }
    return true;
  });

  const matchingTasks = cleanQuery
    ? visibleTasks.filter((t) => {
        const idMatch =
          numericQuery && t.id.toString().includes(numericQuery);
        const nameMatch = t.nome.toLowerCase().includes(cleanQuery);
        const descMatch =
          t.descricao?.toLowerCase().includes(cleanQuery) ||
          t.objetivo?.toLowerCase().includes(cleanQuery) ||
          t.legenda?.toLowerCase().includes(cleanQuery);
        const client = clients.find((c) => c.id === t.cliente_id);
        const clientMatch =
          client?.nome_empresa.toLowerCase().includes(cleanQuery) ||
          client?.usuario.toLowerCase().includes(cleanQuery);

        return idMatch || nameMatch || descMatch || clientMatch;
      })
    : [];

  // Separate into Tasks vs Solicitacoes
  const matchedRegularTasks = matchingTasks.filter(
    (t) => t.origem !== 'cliente' || t.status !== 'tarefa'
  );
  const matchedRequests = matchingTasks.filter(
    (t) => t.origem === 'cliente' || t.status === 'tarefa'
  );

  // Filter clients
  const matchingClients = cleanQuery && role !== 'cliente'
    ? clients.filter((c) => {
        const nameMatch = c.nome_empresa.toLowerCase().includes(cleanQuery);
        const handleMatch = c.usuario.toLowerCase().includes(cleanQuery);
        const planMatch = c.plano.toLowerCase().includes(cleanQuery);
        return nameMatch || handleMatch || planMatch;
      })
    : [];

  const totalResults =
    matchedRegularTasks.length + matchedRequests.length + matchingClients.length;

  const handleSelectTaskResult = (task: Task) => {
    onSelectTask(task);
    setIsOpen(false);
  };

  const handleSelectClientResult = (client: Client) => {
    setActiveClientId(client.id);
    if (onSelectClient) {
      onSelectClient(client.id);
    } else {
      onNavigateTab('clientes');
    }
    setIsOpen(false);
  };

  return (
    <>
      {/* Navbar Search Input / Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 bg-neutral-900/90 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 border border-neutral-700/80 rounded-full px-3 py-1.5 text-xs transition-all w-28 sm:w-36 md:w-40 lg:w-44 xl:w-48 focus:outline-none focus:ring-1 focus:ring-[#cfd53f]"
          title="Buscar tarefas, solicitações ou clientes (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <span className="truncate text-[11px] sm:text-xs text-left flex-1">
            Buscar no portal...
          </span>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 bg-neutral-800 border border-neutral-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-neutral-400 shrink-0">
            <span className="text-[9px]">⌘</span>K
          </kbd>
        </button>
      </div>

      {/* Global Search Overlay Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 sm:pt-16 bg-black/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-150">
          <div
            ref={modalRef}
            className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-neutral-200 flex flex-col my-auto sm:my-0 max-h-[85vh]"
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-3 px-5 py-4 bg-[#1d1d1b] border-b border-neutral-800 text-white shrink-0">
              <Search className="w-5 h-5 text-[#cfd53f] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nome de tarefa, #ID, cliente ou conteúdo..."
                className="flex-1 bg-transparent text-white placeholder-neutral-400 text-sm font-medium focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="p-1 rounded-full text-neutral-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 hover:text-white px-2 py-1 rounded-lg bg-neutral-800/80"
              >
                ESC
              </button>
            </div>

            {/* Results Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#fafafa]">
              {!cleanQuery ? (
                /* Helper / Empty query view */
                <div className="py-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#cfd53f]/20 text-[#1d1d1b] mx-auto flex items-center justify-center font-bold">
                    <Search className="w-6 h-6 text-[#1d1d1b]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-neutral-800">
                      Pesquise em todo o Portal VIC Brands
                    </h3>
                    <p className="text-xs text-neutral-400 mt-1 max-w-sm mx-auto">
                      Digite o nome de uma demanda, ID numérico (ex: <code className="bg-neutral-200 px-1 rounded text-neutral-700">101</code>), cliente (ex: <code className="bg-neutral-200 px-1 rounded text-neutral-700">Ribeirão</code>) ou formato.
                    </p>
                  </div>
                </div>
              ) : totalResults === 0 ? (
                /* No matches */
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-neutral-700">
                    Nenhum resultado para "{query}"
                  </p>
                  <p className="text-xs text-neutral-400">
                    Verifique se o termo está correto ou tente buscar por partes do nome ou número do ID.
                  </p>
                </div>
              ) : (
                /* Matching Results */
                <div className="space-y-4">
                  {/* Category: Clientes */}
                  {matchingClients.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-400 px-1">
                        <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#0025ff]" />
                          Clientes ({matchingClients.length})
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {matchingClients.map((c) => (
                          <div
                            key={c.id}
                            onClick={() => handleSelectClientResult(c)}
                            className="p-3 bg-white hover:bg-[#cfd53f]/10 border border-neutral-200 hover:border-[#cfd53f] rounded-2xl cursor-pointer transition-all flex items-center justify-between gap-3 group"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-full bg-[#1d1d1b] text-[#cfd53f] flex items-center justify-center font-bold text-xs shrink-0">
                                {c.usuario.slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0 truncate">
                                <h4 className="font-bold text-xs text-neutral-900 group-hover:text-[#0025ff] transition-colors truncate">
                                  {c.nome_empresa}
                                </h4>
                                <span className="text-[11px] text-neutral-500">
                                  @{c.usuario} · {c.plano ? `Plano ${c.plano}` : 'Sem plano'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 uppercase">
                                Etapa: {c.etapa_workflow.replace(/_/g, ' ')}
                              </span>
                              <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-black transition-colors" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Category: Demandas & Tarefas */}
                  {matchedRegularTasks.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-400 px-1">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#ba327f]" />
                          Demandas no Calendário ({matchedRegularTasks.length})
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {matchedRegularTasks.map((t) => {
                          const client = clients.find((c) => c.id === t.cliente_id);
                          const statusInfo = STATUS_META[t.status] || STATUS_META.tarefa;

                          return (
                            <div
                              key={t.id}
                              onClick={() => handleSelectTaskResult(t)}
                              className="p-3 bg-white hover:bg-[#cfd53f]/10 border border-neutral-200 hover:border-[#cfd53f] rounded-2xl cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 group"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-700">
                                    #{t.id}
                                  </span>
                                  <span className="text-xs font-bold text-neutral-500 truncate">
                                    {client?.nome_empresa}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-neutral-100 text-neutral-700 uppercase">
                                    {FORMAT_LABELS[t.formato]}
                                  </span>
                                </div>
                                <h4 className="font-bold text-xs sm:text-sm text-neutral-900 group-hover:text-[#0025ff] transition-colors truncate">
                                  {t.nome}
                                </h4>
                                {t.objetivo && (
                                  <p className="text-[11px] text-neutral-500 line-clamp-1">
                                    {t.objetivo}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                                  style={{ backgroundColor: statusInfo.color }}
                                >
                                  {statusInfo.label}
                                </span>
                                <span className="text-[11px] text-neutral-400 font-medium">
                                  {formatarData(t.data)}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-black transition-colors" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Category: Solicitações Extras */}
                  {matchedRequests.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-400 px-1">
                        <span className="flex items-center gap-1.5">
                          <FileSpreadsheet className="w-3.5 h-3.5 text-[#e8652b]" />
                          Solicitações de Clientes ({matchedRequests.length})
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {matchedRequests.map((req) => {
                          const client = clients.find((c) => c.id === req.cliente_id);
                          const statusInfo = STATUS_META[req.status] || STATUS_META.tarefa;

                          return (
                            <div
                              key={req.id}
                              onClick={() => handleSelectTaskResult(req)}
                              className="p-3 bg-pink-50/40 hover:bg-pink-50 border border-pink-200 hover:border-pink-300 rounded-2xl cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 group"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-pink-200 text-pink-900">
                                    #{req.id}
                                  </span>
                                  <span className="text-xs font-bold text-neutral-600 truncate">
                                    {client?.nome_empresa}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-neutral-200 text-neutral-800 uppercase">
                                    {FORMAT_LABELS[req.formato]}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-[#ba327f] text-white">
                                    Solicitação
                                  </span>
                                </div>
                                <h4 className="font-bold text-xs sm:text-sm text-neutral-900 group-hover:text-[#ba327f] transition-colors truncate">
                                  {req.nome}
                                </h4>
                                {req.descricao && (
                                  <p className="text-[11px] text-neutral-500 line-clamp-1">
                                    {req.descricao}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                                  style={{ backgroundColor: statusInfo.color }}
                                >
                                  {statusInfo.label}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-black transition-colors" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 bg-neutral-100 border-t border-neutral-200 flex items-center justify-between text-[11px] text-neutral-500 shrink-0">
              <span>
                {totalResults > 0
                  ? `${totalResults} ${totalResults === 1 ? 'resultado encontrado' : 'resultados encontrados'}`
                  : 'Busca unificada VIC Brands'}
              </span>
              <div className="flex items-center gap-3">
                <span>Clique em um resultado para abrir</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

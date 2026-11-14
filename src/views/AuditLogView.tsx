import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { AuditActionType, AuditLogEntry, Task, estaAtrasada } from '../types';
import { FiltroMulti } from '../components/FiltroMulti';
import { hojeLocal } from '../utils/datas';
import {
  History,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  UploadCloud,
  Send,
  Milestone,
  Filter,
  Search,
  Building2,
  User,
  Clock,
  Sparkles,
  FileSpreadsheet,
  DownloadCloud,
  StickyNote,
  Settings2,
} from 'lucide-react';

interface AuditLogViewProps {
  preselectedClientId?: number | null;
  /** Abre a demanda do registro (quando ela ainda existe). */
  onOpenTaskById?: (taskId: number) => void;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ preselectedClientId, onOpenTaskById }) => {
  const { auditLogs, clients, role, activeClientId, currentClient, tasks } = useApp();
  const demandasPorId = useMemo(() => new Map<number, Task>(tasks.map((t) => [t.id, t])), [tasks]);
  // Demanda do registro está atrasada hoje? (mesmo critério do Painel e do Kanban)
  const hoje = hojeLocal(new Date());
  const atrasadaDoLog = (log: AuditLogEntry) => {
    const t = log.taskId != null ? demandasPorId.get(log.taskId) : undefined;
    return t && estaAtrasada(t, hoje) ? t : undefined;
  };
  const [soAtrasadas, setSoAtrasadas] = useState(false);

  const [selectedClientId, setSelectedClientId] = useState<number | 'all'>(
    role === 'cliente' ? activeClientId : preselectedClientId || 'all'
  );
  const [selectedAction, setSelectedAction] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  // Quem fez (nomes da agência; vazio = todos) e período (AAAA-MM-DD, vazio = sem limite).
  const [pessoas, setPessoas] = useState<string[]>([]);
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');

  // Pessoas da agência que aparecem no log (o registro guarda o nome de quem fez).
  const pessoasNoLog = useMemo(
    () =>
      [...new Set(auditLogs.filter((l) => l.actorRole !== 'cliente' && l.actorName).map((l) => l.actorName))].sort((a, b) =>
        a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
      ),
    [auditLogs]
  );
  const CLIENTES = '__clientes__';
  const diaDoLog = (log: AuditLogEntry) => {
    const d = new Date(log.timestamp);
    return isNaN(d.getTime()) ? '' : hojeLocal(d);
  };

  // Filter logs based on role isolation and user selections
  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      // Role isolation: Client only sees their own logs
      if (role === 'cliente') {
        if (log.clientId && log.clientId !== activeClientId) return false;
      } else if (selectedClientId !== 'all') {
        if (log.clientId !== selectedClientId) return false;
      }

      // Action type filter
      if (selectedAction !== 'all') {
        if (selectedAction === 'approval' && log.action !== 'approval') return false;
        if (selectedAction === 'rejection' && log.action !== 'rejection') return false;
        if (selectedAction === 'status_change' && log.action !== 'status_change') return false;
        if (selectedAction === 'file_upload' && log.action !== 'file_upload') return false;
        if (selectedAction === 'request_create' && log.action !== 'request_create') return false;
        if (selectedAction === 'workflow_change' && log.action !== 'workflow_change') return false;
      }

      // Quem fez
      if (pessoas.length > 0) {
        const doCliente = log.actorRole === 'cliente';
        if (!(doCliente ? pessoas.includes(CLIENTES) : pessoas.includes(log.actorName))) return false;
      }

      // Período (dia local do registro)
      if (de || ate) {
        const dia = diaDoLog(log);
        if (!dia || (de && dia < de) || (ate && dia > ate)) return false;
      }

      if (soAtrasadas && !atrasadaDoLog(log)) return false;

      // Search term filter
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchDesc = log.description?.toLowerCase().includes(query);
        const matchActor = log.actorName?.toLowerCase().includes(query);
        const matchTask = log.taskName?.toLowerCase().includes(query);
        const matchClient = log.clientName?.toLowerCase().includes(query);
        const matchLabel = log.actionLabel?.toLowerCase().includes(query);
        if (!matchDesc && !matchActor && !matchTask && !matchClient && !matchLabel) {
          return false;
        }
      }

      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auditLogs, role, activeClientId, selectedClientId, selectedAction, searchTerm, pessoas, de, ate, soAtrasadas, demandasPorId, hoje]);

  // Metrics
  const stats = useMemo(() => {
    const relevant = role === 'cliente' 
      ? auditLogs.filter((l) => l.clientId === activeClientId)
      : auditLogs;

    return {
      total: relevant.length,
      approvals: relevant.filter((l) => l.action === 'approval').length,
      statusChanges: relevant.filter((l) => l.action === 'status_change').length,
      fileUploads: relevant.filter((l) => l.action === 'file_upload').length,
    };
  }, [auditLogs, role, activeClientId]);

  // Action visual helper
  const getActionBadge = (action: AuditActionType) => {
    switch (action) {
      case 'approval':
        return {
          icon: CheckCircle2,
          color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dotColor: 'bg-emerald-500',
          label: 'Aprovação',
        };
      case 'rejection':
        return {
          icon: AlertCircle,
          color: 'bg-rose-50 text-rose-700 border-rose-200',
          dotColor: 'bg-rose-500',
          label: 'Ajuste Solicitado',
        };
      case 'status_change':
        return {
          icon: RefreshCw,
          color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          dotColor: 'bg-indigo-500',
          label: 'Mudança de Status',
        };
      case 'file_upload':
        return {
          icon: UploadCloud,
          color: 'bg-sky-50 text-sky-700 border-sky-200',
          dotColor: 'bg-sky-500',
          label: 'Upload de Arquivo',
        };
      case 'request_create':
        return {
          icon: Send,
          color: 'bg-amber-50 text-amber-700 border-amber-200',
          dotColor: 'bg-amber-500',
          label: 'Nova Solicitação',
        };
      case 'workflow_change':
        return {
          icon: Milestone,
          color: 'bg-purple-50 text-purple-700 border-purple-200',
          dotColor: 'bg-purple-500',
          label: 'Jornada & Workflow',
        };
      case 'recado':
        return {
          icon: StickyNote,
          color: 'bg-lime-50 text-lime-800 border-lime-200',
          dotColor: 'bg-lime-500',
          label: 'Post-it',
        };
      case 'configuracao':
        return {
          icon: Settings2,
          color: 'bg-neutral-100 text-neutral-800 border-neutral-300',
          dotColor: 'bg-neutral-700',
          label: 'Configuração',
        };
      default:
        return {
          icon: History,
          color: 'bg-neutral-50 text-neutral-700 border-neutral-200',
          dotColor: 'bg-neutral-500',
          label: 'Registro Geral',
        };
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6 pb-14">
      {/* Banner Header */}
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
                <History className="w-4 h-4" />
                Rastreabilidade & Conformidade
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Firestore Live
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display uppercase tracking-tight text-white">
              Log de Auditoria da Operação
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400 max-w-2xl font-light">
              Registro histórico de ações críticas: aprovações de clientes, mudanças de etapas no fluxo editorial, upload de anexos e demandas cadastradas.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <span className="block text-[10px] uppercase font-bold tracking-wider text-neutral-400">Total</span>
              <span className="text-xl font-display text-white">{stats.total}</span>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <span className="block text-[10px] uppercase font-bold tracking-wider text-emerald-400">Aprovações</span>
              <span className="text-xl font-display text-emerald-300">{stats.approvals}</span>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <span className="block text-[10px] uppercase font-bold tracking-wider text-indigo-400">Status</span>
              <span className="text-xl font-display text-indigo-300">{stats.statusChanges}</span>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <span className="block text-[10px] uppercase font-bold tracking-wider text-sky-400">Uploads</span>
              <span className="text-xl font-display text-sky-300">{stats.fileUploads}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 justify-between">
          {/* Client Filter (for staff) */}
          {role !== 'cliente' ? (
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <Building2 className="w-4 h-4 text-neutral-400 shrink-0" />
              <select
                value={selectedClientId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedClientId(val === 'all' ? 'all' : Number(val));
                }}
                className="w-full text-xs font-semibold bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
              >
                <option value="all">🏢 Todos os Clientes ({clients.length})</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome_empresa}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs font-bold text-neutral-700 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-neutral-400" />
              <span>Cliente: {currentClient?.nome_empresa}</span>
            </div>
          )}

          {/* Action Filter */}
          <div className="flex items-center gap-2 min-w-[200px]">
            <Filter className="w-4 h-4 text-neutral-400 shrink-0" />
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="w-full text-xs font-semibold bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
            >
              <option value="all">Todas as Ações</option>
              <option value="approval">✅ Aprovações</option>
              <option value="rejection">⚠️ Ajustes Solicitados</option>
              <option value="status_change">🔄 Mudanças de Status</option>
              <option value="file_upload">📎 Uploads de Arquivos</option>
              <option value="request_create">📨 Novas Solicitações</option>
              <option value="workflow_change">📍 Onboarding & Workflow</option>
              <option value="recado">📝 Post-its</option>
              <option value="configuracao">⚙️ Configurações</option>
            </select>
          </div>

          {/* Quem fez (só para a agência) */}
          {role !== 'cliente' && (
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-neutral-400 shrink-0" />
              <FiltroMulti
                todos="Todas as pessoas"
                plural="pessoas"
                opcoes={[...pessoasNoLog.map((n) => ({ valor: n, rotulo: n })), { valor: CLIENTES, rotulo: 'Clientes (qualquer um)' }]}
                valor={pessoas}
                onChange={setPessoas}
                className="text-xs font-semibold bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
              />
            </div>
          )}

          {/* Search Box */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar por pauta, arquivo ou autor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl pl-9 pr-3 py-2 text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
            />
          </div>
        </div>

        {/* Período */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
          <span className="font-semibold text-neutral-500">De</span>
          <input
            type="date"
            value={de}
            max={ate || undefined}
            onChange={(e) => setDe(e.target.value)}
            className="bg-neutral-50 border border-neutral-300 rounded-xl px-2.5 py-1.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
          />
          <span className="font-semibold text-neutral-500">até</span>
          <input
            type="date"
            value={ate}
            min={de || undefined}
            onChange={(e) => setAte(e.target.value)}
            className="bg-neutral-50 border border-neutral-300 rounded-xl px-2.5 py-1.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
          />
          {[
            ['Hoje', 0],
            ['7 dias', 6],
            ['30 dias', 29],
          ].map(([rotulo, dias]) => (
            <button
              key={rotulo as string}
              type="button"
              onClick={() => {
                const hoje = new Date();
                const ini = new Date();
                ini.setDate(hoje.getDate() - (dias as number));
                setDe(hojeLocal(ini));
                setAte(hojeLocal(hoje));
              }}
              className="px-2.5 py-1 rounded-full border border-neutral-300 font-bold text-neutral-600 hover:bg-neutral-100"
            >
              {rotulo}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSoAtrasadas((v) => !v)}
            aria-pressed={soAtrasadas}
            className={`px-2.5 py-1 rounded-full border font-bold ${
              soAtrasadas ? 'bg-red-600 border-red-600 text-white' : 'border-red-300 text-red-700 hover:bg-red-50'
            }`}
          >
            ⏰ Só atrasadas
          </button>
          {(de || ate || pessoas.length > 0 || soAtrasadas) && (
            <button
              type="button"
              onClick={() => {
                setDe('');
                setAte('');
                setPessoas([]);
                setSoAtrasadas(false);
              }}
              className="font-bold text-[#ba327f] hover:underline ml-1"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Audit Log Timeline */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-display uppercase tracking-tight text-neutral-900">
              Histórico de Eventos Registrados
            </h2>
            <p className="text-xs text-neutral-500">
              {filteredLogs.length} {filteredLogs.length === 1 ? 'registro encontrado' : 'registros encontrados'}
            </p>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center mx-auto text-neutral-400">
              <History className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-neutral-600">Nenhum evento registrado com os filtros selecionados.</p>
            <p className="text-[11px] text-neutral-400 max-w-sm mx-auto">
              Ações realizadas no portal (aprovações de demandas, mudanças de status, uploads de arquivos) serão automaticamente registradas aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="space-y-3 relative before:absolute before:inset-0 before:left-5 before:w-0.5 before:bg-neutral-100 before:hidden sm:before:block">
            {filteredLogs.map((log) => {
              const badge = getActionBadge(log.action);
              const IconComponent = badge.icon;
              // Clicar abre a demanda, se o registro for de uma e ela ainda existir.
              const abrivel = !!onOpenTaskById && log.taskId != null && demandasPorId.has(log.taskId);
              const abrir = () => abrivel && onOpenTaskById!(log.taskId!);
              const atrasada = atrasadaDoLog(log);

              return (
                <div
                  key={log.id}
                  {...(abrivel
                    ? {
                        role: 'button',
                        tabIndex: 0,
                        title: 'Abrir demanda',
                        onClick: abrir,
                        onKeyDown: (e: React.KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            abrir();
                          }
                        },
                      }
                    : {})}
                  className={`p-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 transition-all flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                    abrivel
                      ? 'cursor-pointer hover:bg-white hover:border-[#cfd53f] hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[#cfd53f]'
                      : 'hover:bg-neutral-50'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {/* Event Icon */}
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${badge.color}`}
                    >
                      <IconComponent className="w-4 h-4" />
                    </div>

                    {/* Event Details */}
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.color}`}
                        >
                          {log.actionLabel || badge.label}
                        </span>

                        {log.clientName && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-700 bg-white px-2 py-0.5 rounded-full border border-neutral-200">
                            <Building2 className="w-3 h-3 text-neutral-400" />
                            {log.clientName}
                          </span>
                        )}

                        {log.taskName && (
                          <span className={`text-[11px] font-semibold text-[#0025ff] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100 truncate max-w-xs ${abrivel ? 'underline-offset-2 hover:underline' : ''}`}>
                            📌 {log.taskName}
                          </span>
                        )}

                        {atrasada && (
                          <span
                            title="A data da demanda já passou e ela ainda depende da agência"
                            className="text-[10px] font-black uppercase tracking-wide text-red-700 bg-red-100 px-2 py-0.5 rounded-full border border-red-200"
                          >
                            ⏰ Atrasada · {atrasada.data.split('-').reverse().slice(0, 2).join('/')}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-neutral-800 font-medium leading-relaxed">
                        {log.description}
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-neutral-400 pt-1 flex-wrap">
                        <span className="flex items-center gap-1 font-semibold text-neutral-600">
                          <User className="w-3 h-3 text-neutral-400" />
                          {log.actorName}
                          <span className="text-[10px] px-1.5 py-0.2 bg-neutral-200 text-neutral-700 rounded-md font-bold uppercase ml-1">
                            {log.actorRole}
                          </span>
                        </span>

                        <span className="flex items-center gap-1 text-neutral-500 font-mono text-[10px]">
                          <Clock className="w-3 h-3 text-neutral-400" />
                          {formatTimestamp(log.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AppNotification, NotificationType } from '../types';
import { Bell, CheckCheck, CheckCircle2, Clock, Edit3, FileSpreadsheet, MessageSquare, Sparkles, ArrowRight } from 'lucide-react';

/**
 * Feed: as notificações do portal numa página (o mesmo que chega no sininho), separadas por dia.
 * Clicar abre a demanda ou a aba certa e marca como lida.
 */

type Filtro = 'tudo' | 'nao_lidas' | 'aprovacoes' | 'pedidos' | 'comentarios' | 'atualizacoes';

const FILTROS: Array<{ id: Filtro; label: string }> = [
  { id: 'tudo', label: 'Tudo' },
  { id: 'nao_lidas', label: 'Não lidas' },
  { id: 'aprovacoes', label: 'Aprovações' },
  { id: 'pedidos', label: 'Pedidos' },
  { id: 'comentarios', label: 'Comentários' },
  { id: 'atualizacoes', label: 'Atualizações' },
];

const GRUPO: Record<NotificationType, Filtro> = {
  approval_request: 'aprovacoes',
  approval_approved: 'aprovacoes',
  approval_rejected: 'aprovacoes',
  approval_confirmed: 'aprovacoes',
  adjustment_requested: 'aprovacoes',
  request_received: 'pedidos',
  comment_added: 'comentarios',
  task_updated: 'atualizacoes',
  task_created: 'atualizacoes',
};

const ICONE: Record<NotificationType, React.ReactNode> = {
  approval_request: <Sparkles className="w-4 h-4 text-[#e0a800]" />,
  approval_approved: <CheckCircle2 className="w-4 h-4 text-[#3e8e41]" />,
  approval_rejected: <Edit3 className="w-4 h-4 text-[#e8652b]" />,
  approval_confirmed: <CheckCircle2 className="w-4 h-4 text-[#3e8e41]" />,
  adjustment_requested: <Edit3 className="w-4 h-4 text-[#e8652b]" />,
  task_created: <Clock className="w-4 h-4 text-[#0025ff]" />,
  request_received: <FileSpreadsheet className="w-4 h-4 text-[#ba327f]" />,
  comment_added: <MessageSquare className="w-4 h-4 text-[#7b3fe4]" />,
  task_updated: <Clock className="w-4 h-4 text-[#0025ff]" />,
};

const pad = (n: number) => String(n).padStart(2, '0');
const chaveDia = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const nomeDoDia = (chave: string) => {
  const hoje = new Date();
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (chave === chaveDia(hoje)) return 'Hoje';
  if (chave === chaveDia(ontem)) return 'Ontem';
  const [a, m, d] = chave.split('-').map(Number);
  return `${d} de ${MESES[m - 1]}${a !== hoje.getFullYear() ? ` de ${a}` : ''}`;
};

export const FeedView: React.FC<{ onNavigateTab: (tab: string) => void; onOpenTaskById?: (taskId: number) => void }> = ({
  onNavigateTab,
  onOpenTaskById,
}) => {
  const { userNotifications, unreadNotificationsCount, markNotificationAsRead, markAllNotificationsAsRead, clients } = useApp();
  const [filtro, setFiltro] = useState<Filtro>('tudo');
  const [clienteFiltro, setClienteFiltro] = useState<number | ''>('');

  const visiveis = userNotifications.filter(
    (n) =>
      (filtro === 'tudo' || (filtro === 'nao_lidas' ? !n.read : GRUPO[n.type] === filtro)) &&
      (clienteFiltro === '' || n.clientId === clienteFiltro || n.targetClientId === clienteFiltro)
  );

  // Separadas por dia (mais recentes primeiro).
  const porDia = useMemo(() => {
    const grupos = new Map<string, AppNotification[]>();
    for (const n of [...visiveis].sort((a, b) => (b.ts || 0) - (a.ts || 0))) {
      const chave = n.ts ? chaveDia(new Date(n.ts)) : 'sem-data';
      grupos.set(chave, [...(grupos.get(chave) || []), n]);
    }
    return [...grupos.entries()];
  }, [visiveis]);

  const abrir = (n: AppNotification) => {
    markNotificationAsRead(n.id);
    if (n.actionTab) onNavigateTab(n.actionTab);
    if (n.taskId && onOpenTaskById) onOpenTaskById(n.taskId);
  };

  const hora = (n: AppNotification) =>
    n.ts ? new Date(n.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : n.createdAt;

  return (
    <div className="space-y-5 pb-12 max-w-4xl">
      <div className="space-y-4 pt-1 sm:pt-2">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none text-[#1d1d1b]">Feed</h1>
          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsAsRead}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-[#1d1d1b] px-3 py-2 rounded-full hover:bg-white"
              title="Marcar todas como lidas"
            >
              <CheckCheck className="w-4 h-4" /> <span className="hidden sm:inline">Marcar todas como lidas</span>
              <span className="sm:hidden">Ler todas</span>
            </button>
          )}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          {/* Filtros numa barra só (no celular, rola para o lado). */}
          <div className="overflow-x-auto -mx-3 px-3 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="inline-flex bg-white border border-neutral-200 rounded-full p-1 gap-0.5" role="group" aria-label="Filtrar">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filtro === f.id}
                  onClick={() => setFiltro(f.id)}
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-bold transition-colors ${
                    filtro === f.id ? 'bg-[#1d1d1b] text-white' : 'text-neutral-600 hover:text-[#1d1d1b]'
                  }`}
                >
                  {f.label}
                  {f.id === 'nao_lidas' && unreadNotificationsCount > 0 && (
                    <span className="inline-flex min-w-[18px] h-[18px] px-1 rounded-full bg-[#ba327f] text-white text-[10px] items-center justify-center">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <select
            value={clienteFiltro}
            onChange={(e) => setClienteFiltro(e.target.value ? Number(e.target.value) : '')}
            className="sm:ml-auto self-start text-[13px] font-bold text-neutral-700 bg-white border border-neutral-200 rounded-full pl-4 pr-8 py-2"
            aria-label="Filtrar por cliente"
          >
            <option value="">Todos os clientes</option>
            {[...clients]
              .sort((a, b) => a.nome_empresa.localeCompare(b.nome_empresa, 'pt-BR'))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome_empresa}
                </option>
              ))}
          </select>
        </div>
      </div>

      {porDia.length === 0 ? (
        <div className="text-center py-16 text-neutral-500 space-y-2">
          <Bell className="w-8 h-8 mx-auto text-neutral-300" />
          <p className="text-sm font-semibold">{filtro === 'nao_lidas' ? 'Tudo lido por aqui.' : 'Nada por aqui ainda.'}</p>
        </div>
      ) : (
        porDia.map(([dia, lista]) => (
          <section key={dia} className="space-y-2">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">{dia === 'sem-data' ? 'Antes' : nomeDoDia(dia)}</h2>
            <ul className="space-y-2">
              {lista.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => abrir(n)}
                    className={`group w-full text-left flex items-start gap-3 p-3.5 rounded-2xl border transition-colors ${
                      n.read ? 'bg-white/60 border-neutral-200 text-neutral-600' : 'bg-white border-[#cfd53f] shadow-sm'
                    } hover:border-[#1d1d1b]`}
                  >
                    <span className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">{ICONE[n.type] || ICONE.task_updated}</span>
                    <span className="flex-1 min-w-0 space-y-0.5">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-sm ${n.read ? 'font-semibold' : 'font-bold text-[#1d1d1b]'}`}>{n.title}</span>
                        {n.clientName && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">{n.clientName}</span>
                        )}
                      </span>
                      <span className="block text-xs text-neutral-700 leading-snug break-words">{n.message}</span>
                      <span className="flex items-center justify-between pt-0.5">
                        <span className="text-[10px] text-neutral-400">{hora(n)}</span>
                        {(n.actionTab || n.taskId) && (
                          <span className="text-[10px] font-bold text-[#0025ff] flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                            Abrir <ArrowRight className="w-3 h-3" />
                          </span>
                        )}
                      </span>
                    </span>
                    {!n.read && <span aria-label="Não lida" className="w-2.5 h-2.5 rounded-full bg-[#ba327f] shrink-0 mt-1.5" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AppNotification, NotificationType } from '../types';
import { Bell, CheckCheck, SlidersHorizontal, CheckCircle2, Clock, Edit3, FileSpreadsheet, MessageSquare, Sparkles, ArrowRight } from 'lucide-react';

/**
 * Feed: as notificações do portal numa página (o mesmo que chega no sininho), separadas por dia.
 * Clicar abre a demanda ou a aba certa e marca como lida.
 */

type Filtro = 'tudo' | 'nao_lidas' | 'aprovacoes' | 'pedidos' | 'comentarios' | 'atualizacoes';

const TIPOS: Array<{ id: Filtro; label: string }> = [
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
  const [soNaoLidas, setSoNaoLidas] = useState(false);
  const [tipos, setTipos] = useState<Filtro[]>([]);
  const [clientesSel, setClientesSel] = useState<number[]>([]);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const qtdFiltros = (soNaoLidas ? 1 : 0) + tipos.length + clientesSel.length;
  const alternar = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

  const visiveis = userNotifications.filter(
    (n) =>
      (!soNaoLidas || !n.read) &&
      (tipos.length === 0 || tipos.includes(GRUPO[n.type])) &&
      (clientesSel.length === 0 ||
        (n.clientId !== undefined && clientesSel.includes(n.clientId)) ||
        (n.targetClientId !== undefined && clientesSel.includes(n.targetClientId)))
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

  const opcao = (nome: string, marcado: boolean, alternarOpcao: () => void, chave: string, contador?: number) => (
    <button
      key={chave}
      type="button"
      role="menuitemcheckbox"
      aria-checked={marcado}
      onClick={alternarOpcao}
      className="w-full flex items-center gap-2.5 px-4 py-2 min-h-[40px] text-left hover:bg-neutral-100"
    >
      <span
        aria-hidden
        className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] font-black ${
          marcado ? 'bg-[#1d1d1b] border-[#1d1d1b] text-white' : 'border-neutral-400'
        }`}
      >
        {marcado ? '✓' : ''}
      </span>
      <span className="flex-1 truncate">{nome}</span>
      {contador !== undefined && (
        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#ba327f] text-white text-[10px] font-bold flex items-center justify-center">{contador}</span>
      )}
    </button>
  );

  const abrir = (n: AppNotification) => {
    markNotificationAsRead(n.id);
    if (n.actionTab) onNavigateTab(n.actionTab);
    if (n.taskId && onOpenTaskById) onOpenTaskById(n.taskId);
  };

  const hora = (n: AppNotification) =>
    n.ts ? new Date(n.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : n.createdAt;

  return (
    <div className="space-y-5 pb-12 max-w-4xl">
      <div className="flex items-center justify-between gap-3 pt-1 sm:pt-2">
        <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none text-[#1d1d1b]">Feed</h1>
        <div className="flex items-center gap-2">
          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsAsRead}
              className="w-10 h-10 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-[#1d1d1b] hover:border-neutral-400"
              aria-label="Marcar todas como lidas"
              title="Marcar todas como lidas"
            >
              <CheckCheck className="w-5 h-5" />
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFiltrosAbertos((v) => !v)}
              aria-expanded={filtrosAbertos}
              aria-label={qtdFiltros ? `Filtros (${qtdFiltros} ligados)` : 'Filtros'}
              title="Filtrar"
              className={`relative w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                qtdFiltros ? 'bg-[#1d1d1b] border-[#1d1d1b] text-white' : 'bg-white border-neutral-200 text-[#1d1d1b] hover:border-neutral-400'
              }`}
            >
              <SlidersHorizontal className="w-5 h-5" />
              {qtdFiltros > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ba327f] text-white text-[10px] font-bold flex items-center justify-center">
                  {qtdFiltros}
                </span>
              )}
            </button>
            {filtrosAbertos && (
              <div className="absolute z-30 right-0 top-12 w-72 max-h-[70vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-neutral-200 py-2 text-sm text-[#1d1d1b]">
                {opcao('Só não lidas', soNaoLidas, () => setSoNaoLidas((v) => !v), 'nl', unreadNotificationsCount || undefined)}
                <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500">Tipo</p>
                {TIPOS.map((t) => opcao(t.label, tipos.includes(t.id), () => setTipos((l) => alternar(l, t.id)), t.id))}
                <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500">Clientes</p>
                {[...clients]
                  .sort((a, b) => a.nome_empresa.localeCompare(b.nome_empresa, 'pt-BR'))
                  .map((c) => opcao(c.nome_empresa, clientesSel.includes(c.id), () => setClientesSel((l) => alternar(l, c.id)), `c${c.id}`))}
                <div className="sticky bottom-0 bg-white border-t border-neutral-100 mt-2 px-4 pt-2 flex justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setSoNaoLidas(false);
                      setTipos([]);
                      setClientesSel([]);
                    }}
                    className="text-xs font-semibold text-neutral-500 hover:text-[#1d1d1b] disabled:opacity-40"
                    disabled={!qtdFiltros}
                  >
                    Limpar
                  </button>
                  <button type="button" onClick={() => setFiltrosAbertos(false)} className="text-xs font-bold hover:underline">
                    Pronto
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {porDia.length === 0 ? (
        <div className="text-center py-16 text-neutral-500 space-y-2">
          <Bell className="w-8 h-8 mx-auto text-neutral-300" />
          <p className="text-sm font-semibold">{qtdFiltros ? 'Nada com esses filtros.' : 'Nada por aqui ainda.'}</p>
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

import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { CheckCircle2, Edit3, History, Paperclip, Plus, RefreshCw, Send, Sparkles } from 'lucide-react';
import { db } from '../firebase';
import { AuditActionType, AuditLogEntry, Task } from '../types';
import { formatarData } from '../utils/datas';

/**
 * Histórico da demanda (só a agência vê): o que aconteceu com ela, de quem e quando —
 * criação, mudanças de etapa, aprovações e ajustes, edições (data, nome...) e anexos.
 * Vem dos registros da Auditoria daquela demanda, em tempo real.
 */

const ICONE: Partial<Record<AuditActionType, React.ReactNode>> = {
  task_create: <Plus className="w-3.5 h-3.5" />,
  request_create: <Send className="w-3.5 h-3.5" />,
  status_change: <RefreshCw className="w-3.5 h-3.5" />,
  approval: <CheckCircle2 className="w-3.5 h-3.5" />,
  rejection: <Edit3 className="w-3.5 h-3.5" />,
  file_upload: <Paperclip className="w-3.5 h-3.5" />,
  edicao: <Edit3 className="w-3.5 h-3.5" />,
};
const COR: Partial<Record<AuditActionType, string>> = {
  task_create: 'bg-[#cfd53f] text-[#1d1d1b]',
  request_create: 'bg-[#ba327f] text-white',
  status_change: 'bg-[#0025ff] text-white',
  approval: 'bg-emerald-600 text-white',
  rejection: 'bg-[#e8652b] text-white',
  file_upload: 'bg-neutral-700 text-white',
  edicao: 'bg-neutral-200 text-[#1d1d1b]',
};

const quando = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
};

export const HistoricoDemanda: React.FC<{ task: Task; className?: string }> = ({ task, className = '' }) => {
  const [itens, setItens] = useState<AuditLogEntry[] | null>(null);

  useEffect(() => {
    // O filtro por cliente acompanha as regras do banco (a equipe só lê os clientes dela).
    const q = query(collection(db, 'audit_logs'), where('taskId', '==', task.id), where('clientId', '==', task.cliente_id));
    return onSnapshot(
      q,
      (snap) => setItens(snap.docs.map((d) => d.data() as AuditLogEntry).sort((a, b) => b.timestamp.localeCompare(a.timestamp))),
      (err) => {
        console.error('Histórico da demanda:', err);
        setItens([]);
      }
    );
  }, [task.id, task.cliente_id]);

  // Demandas antigas (de antes do histórico) mostram ao menos quando foram criadas.
  const temCriacao = (itens || []).some((i) => i.action === 'task_create' || i.action === 'request_create');

  return (
    <div className={`space-y-3 ${className}`}>
      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
        <History className="w-4 h-4 text-[#7b3fe4]" />
        Histórico
      </h3>
      {itens === null ? (
        <p className="text-xs text-neutral-400">Carregando…</p>
      ) : (
        <ol className="relative space-y-3 max-h-80 overflow-y-auto pr-1">
          {itens.map((i) => (
            <li key={i.id} className="flex gap-2.5">
              <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${COR[i.action] || 'bg-neutral-200 text-[#1d1d1b]'}`}>
                {ICONE[i.action] || <Sparkles className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#1d1d1b]">{i.actionLabel}</p>
                <p className="text-xs text-neutral-700 break-words">{i.description}</p>
                <p className="text-[10px] text-neutral-500 mt-0.5">
                  {i.actorName} · {quando(i.timestamp)}
                </p>
              </div>
            </li>
          ))}
          {!temCriacao && (
            <li className="flex gap-2.5">
              <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${COR.task_create}`}>{ICONE.task_create}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#1d1d1b]">{task.origem === 'cliente' ? 'Pedida pelo cliente' : 'Demanda criada'}</p>
                <p className="text-[10px] text-neutral-500 mt-0.5">{formatarData(task.criado_em)}</p>
              </div>
            </li>
          )}
        </ol>
      )}
    </div>
  );
};

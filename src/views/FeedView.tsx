import React, { useMemo, useState } from 'react';
import { formatarData } from '../utils/datas';
import { MessageSquare, FileSpreadsheet, StickyNote, Rss } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Task, FORMAT_LABELS } from '../types';

type Tipo = 'resposta' | 'solicitacao' | 'nota';

interface FeedItem {
  key: string;
  tipo: Tipo;
  ts: number;
  quando: string;
  clienteId?: number;
  titulo: string;
  texto: string;
  autor: string;
  task?: Task;
  irParaJornada?: boolean;
}

interface FeedViewProps {
  onSelectTask: (task: Task) => void;
  onNavigateTab: (tab: string) => void;
}

const FILTROS: Array<{ id: 'tudo' | Tipo; label: string }> = [
  { id: 'tudo', label: 'Tudo' },
  { id: 'resposta', label: 'Respostas do cliente' },
  { id: 'solicitacao', label: 'Solicitações' },
  { id: 'nota', label: 'Notas' },
];

const ICONES: Record<Tipo, React.ReactNode> = {
  resposta: <MessageSquare className="w-4 h-4 text-[#ba327f]" />,
  solicitacao: <FileSpreadsheet className="w-4 h-4 text-[#0025ff]" />,
  nota: <StickyNote className="w-4 h-4 text-amber-600" />,
};

const diaTs = (data?: string) => (data ? Date.parse(`${data}T12:00:00`) || 0 : 0);

/** Feed da agência: o que os clientes responderam, pediram, e as notas enviadas. */
export const FeedView: React.FC<FeedViewProps> = ({ onSelectTask, onNavigateTab }) => {
  const { tasks, jornada, jornadaComentarios, notas, clients } = useApp();
  const [filtro, setFiltro] = useState<'tudo' | Tipo>('tudo');
  const [clienteFiltro, setClienteFiltro] = useState<number | 0>(0);

  const itens = useMemo<FeedItem[]>(() => {
    const lista: FeedItem[] = [];
    for (const t of tasks) {
      for (const c of t.comentarios || []) {
        if (c.autor_tipo !== 'cliente') continue;
        lista.push({
          key: `c-${t.id}-${c.id}`,
          tipo: 'resposta',
          ts: c.ts ?? diaTs(t.criado_em),
          quando: c.criado_em,
          clienteId: t.cliente_id,
          titulo: `Na demanda "${t.nome}"`,
          texto: c.texto,
          autor: c.autor_nome,
          task: t,
        });
      }
      if (t.origem === 'cliente') {
        lista.push({
          key: `s-${t.id}`,
          tipo: 'solicitacao',
          ts: t.id > 1e12 ? t.id : diaTs(t.criado_em),
          quando: t.criado_em,
          clienteId: t.cliente_id,
          titulo: `${FORMAT_LABELS[t.formato] || t.formato}: ${t.nome}`,
          texto: t.descricao || '',
          autor: clients.find((c) => c.id === t.cliente_id)?.nome_empresa || 'Cliente',
          task: t,
        });
      }
    }
    for (const c of jornadaComentarios) {
      if (c.autor_tipo !== 'cliente') continue;
      const step = jornada.find((j) => j.id === c.stepId);
      lista.push({
        key: `j-${c.id}`,
        tipo: 'resposta',
        ts: c.ts ?? 0,
        quando: c.criado_em,
        clienteId: c.cliente_id,
        titulo: `Na jornada: ${step?.titulo || 'etapa'}`,
        texto: c.texto,
        autor: c.autor_nome,
        irParaJornada: true,
      });
    }
    for (const n of notas) {
      lista.push({
        key: `n-${n.id}`,
        tipo: 'nota',
        ts: n.ts,
        quando: n.criado_em,
        titulo: 'Nota enviada',
        texto: n.texto,
        autor: n.autor_nome,
        clienteId: n.cliente_ids.length === 1 ? n.cliente_ids[0] : undefined,
      });
    }
    return lista.sort((a, b) => b.ts - a.ts);
  }, [tasks, jornada, jornadaComentarios, notas, clients]);

  const visiveis = itens.filter(
    (i) => (filtro === 'tudo' || i.tipo === filtro) && (!clienteFiltro || i.clienteId === clienteFiltro)
  );

  return (
    <div className="space-y-6 pb-12">
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg">
        <span className="text-[#cfd53f] text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
          <Rss className="w-3.5 h-3.5" /> Feed
        </span>
        <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
          O que <span className="text-[#cfd53f]">chegou</span>
        </h1>
        <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-xl">
          Respostas dos clientes nas demandas e na jornada, solicitações novas e as notas enviadas, em ordem do mais recente.
        </p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltro(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                filtro === f.id ? 'bg-[#1d1d1b] text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          value={clienteFiltro}
          onChange={(e) => setClienteFiltro(Number(e.target.value))}
          className="text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none"
        >
          <option value={0}>Todos os clientes</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome_empresa}
            </option>
          ))}
        </select>
      </div>

      {visiveis.length === 0 ? (
        <p className="text-center text-sm text-neutral-400 italic py-12">Nada por aqui ainda.</p>
      ) : (
        <ul className="space-y-2">
          {visiveis.map((i) => {
            const clicavel = !!i.task || i.irParaJornada;
            return (
              <li key={i.key}>
                <button
                  type="button"
                  disabled={!clicavel}
                  onClick={() => (i.task ? onSelectTask(i.task) : i.irParaJornada ? onNavigateTab('jornada') : undefined)}
                  className={`w-full text-left bg-white p-4 rounded-2xl border border-neutral-200 flex gap-3 ${
                    clicavel ? 'hover:border-neutral-400 transition-colors' : 'cursor-default'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">{ICONES[i.tipo]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 text-[11px] text-neutral-500">
                      {i.clienteId && (
                        <strong className="text-neutral-800 uppercase tracking-wide">
                          {clients.find((c) => c.id === i.clienteId)?.nome_empresa}
                        </strong>
                      )}
                      <span>{i.titulo}</span>
                      <span>· {i.autor}</span>
                      <span>· {formatarData(i.quando)}</span>
                    </span>
                    {i.texto && (
                      <span className="block text-sm text-neutral-800 mt-1 whitespace-pre-line line-clamp-3">{i.texto}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Task, FORMAT_LABELS, STATUS_META, STATUS_DO_CLIENTE, estiloCardStatus, corTexto } from '../types';
import { formatarData } from '../utils/datas';
import { CheckCircle2, ChevronRight, X, History } from 'lucide-react';

interface ApprovalViewProps {
  onSelectTask: (task: Task) => void;
}

type Tipo = 'todas' | 'aprovacao_copy' | 'aprovacao_final';
type Ordem = 'antigas' | 'publicacao';

const DIA = 24 * 60 * 60 * 1000;
const seletor =
  'text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';

/** Há quantos dias está esperando o cliente (null = sem registro: demanda antiga). */
const diasEsperando = (t: Task) => (t.status_desde ? Math.floor((Date.now() - t.status_desde) / DIA) : null);

const textoEspera = (d: number | null) => (d === null ? 'sem registro' : d === 0 ? 'desde hoje' : d === 1 ? 'há 1 dia' : `há ${d} dias`);

// Comentários que registram a resposta do cliente na aprovação.
const RESPOSTA = /^(✔ Aprovado|Aprovação confirmada|Solicitação de ajustes|Reprovado)/;

export const ApprovalView: React.FC<ApprovalViewProps> = ({ onSelectTask }) => {
  const { role, visibleTasks, visibleClients, clients } = useApp();
  const isCliente = role === 'cliente';
  const [cliente, setCliente] = useState<number | 'todos'>('todos');
  const [tipo, setTipo] = useState<Tipo>('todas');
  const [ordem, setOrdem] = useState<Ordem>('antigas');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');

  const pendentes = visibleTasks.filter((t) => STATUS_DO_CLIENTE.includes(t.status));
  const filtradas = pendentes
    .filter((t) => cliente === 'todos' || t.cliente_id === cliente)
    .filter((t) => tipo === 'todas' || t.status === tipo)
    .filter((t) => (!de || t.data >= de) && (!ate || t.data <= ate))
    .sort((a, b) => {
      if (ordem === 'publicacao') return a.data.localeCompare(b.data);
      // Mais antigas primeiro: quem espera há mais tempo; sem registro vai para o fim (por publicação).
      const da = a.status_desde ?? Infinity;
      const db = b.status_desde ?? Infinity;
      return da === db ? a.data.localeCompare(b.data) : da < db ? -1 : 1;
    });

  // Agrupa por cliente (ordem alfabética, como a lista de clientes).
  const grupos = visibleClients
    .map((c) => ({ c, itens: filtradas.filter((t) => t.cliente_id === c.id) }))
    .filter((g) => g.itens.length > 0);

  const nCopy = pendentes.filter((t) => t.status === 'aprovacao_copy').length;
  const nFinal = pendentes.filter((t) => t.status === 'aprovacao_final').length;
  const filtrando = cliente !== 'todos' || tipo !== 'todas' || !!de || !!ate;

  // Respostas recentes do cliente (aprovou, pediu ajustes, reprovou), pelos comentários das demandas.
  const recentes = useMemo(
    () =>
      visibleTasks
        .flatMap((t) =>
          (t.comentarios || []).filter((c) => c.publico && RESPOSTA.test(c.texto || '')).map((c) => ({ t, c }))
        )
        .sort((a, b) => (b.c.ts ?? 0) - (a.c.ts ?? 0))
        .slice(0, 12),
    [visibleTasks]
  );

  const Linha: React.FC<{ t: Task }> = ({ t }) => {
    const meta = STATUS_META[t.status];
    const dias = diasEsperando(t);
    return (
      <button
        type="button"
        onClick={() => onSelectTask(t)}
        className="w-full text-left px-4 py-3 rounded-xl border hover:shadow-md transition-shadow grid grid-cols-[1fr_auto] sm:grid-cols-[auto_1fr_auto_auto_auto] items-center gap-x-4 gap-y-1"
        style={estiloCardStatus(t.status)}
      >
        <span
          className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap"
          style={{ backgroundColor: meta.color, color: corTexto(meta.color) }}
        >
          {meta.label}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-bold text-neutral-900 truncate">{t.nome}</span>
          <span className="block text-[11px] text-neutral-600 sm:hidden">
            {meta.label} · {FORMAT_LABELS[t.formato]} · {formatarData(t.data)}
          </span>
        </span>
        <span className="hidden sm:block text-xs text-neutral-600 whitespace-nowrap">{FORMAT_LABELS[t.formato]}</span>
        <span className="hidden sm:block text-xs font-semibold text-neutral-700 whitespace-nowrap">Publica {formatarData(t.data)}</span>
        <span className="flex items-center gap-2 justify-end">
          <span
            className={`text-[11px] font-bold whitespace-nowrap ${
              dias !== null && dias >= 3 ? 'text-rose-700' : dias === null ? 'text-neutral-400 font-normal' : 'text-neutral-700'
            }`}
            title={isCliente ? 'Desde quando está esperando a sua aprovação' : 'Desde quando está com o cliente'}
          >
            {textoEspera(dias)}
          </span>
          <ChevronRight className="w-4 h-4 text-neutral-400" />
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Cabeçalho */}
      <div className="bg-[#1d1d1b] text-white p-6 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[#cfd53f] text-xs font-bold uppercase tracking-widest">{isCliente ? 'Para você aprovar' : 'Com o cliente'}</span>
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">Aprovações</h1>
          <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-xl">
            {isCliente
              ? 'Abra cada item para ver o conteúdo completo e aprovar, pedir ajustes ou reprovar.'
              : 'O que está esperando a aprovação dos clientes. Quem aprova é o cliente; clique para abrir a demanda.'}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          {[
            [nCopy, STATUS_META.aprovacao_copy.label],
            [nFinal, STATUS_META.aprovacao_final.label],
          ].map(([n, rot]) => (
            <div key={rot as string} className="bg-neutral-900 border border-neutral-800 rounded-2xl px-4 py-2 text-center">
              <div className="font-display text-2xl leading-none">{n}</div>
              <div className="text-[10px] font-bold uppercase text-neutral-500 mt-1">{rot}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm flex flex-wrap items-center gap-x-4 gap-y-2.5">
        {!isCliente && (
          <label className="flex items-center gap-1.5">
            <span className="text-xs text-neutral-500 font-semibold">Cliente:</span>
            <select value={cliente} onChange={(e) => setCliente(e.target.value === 'todos' ? 'todos' : Number(e.target.value))} className={seletor}>
              <option value="todos">Todos</option>
              {visibleClients
                .filter((c) => pendentes.some((t) => t.cliente_id === c.id))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome_empresa} ({pendentes.filter((t) => t.cliente_id === c.id).length})
                  </option>
                ))}
            </select>
          </label>
        )}
        <div className="flex flex-wrap items-center gap-1 bg-neutral-100 p-1 rounded-xl">
          {(
            [
              ['todas', `Todas (${pendentes.length})`],
              ['aprovacao_copy', `${STATUS_META.aprovacao_copy.label} (${nCopy})`],
              ['aprovacao_final', `${STATUS_META.aprovacao_final.label} (${nFinal})`],
            ] as Array<[Tipo, string]>
          ).map(([id, rot]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTipo(id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold ${tipo === id ? 'bg-[#1d1d1b] text-white' : 'text-neutral-500 hover:text-neutral-900'}`}
            >
              {rot}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5">
          <span className="text-xs text-neutral-500 font-semibold">Ordem:</span>
          <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className={seletor}>
            <option value="antigas">Esperando há mais tempo</option>
            <option value="publicacao">Data de publicação</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-neutral-500 font-semibold">Publicação de:</span>
          <input type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} className={seletor} />
          <span className="text-xs text-neutral-500 font-semibold">até:</span>
          <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} className={seletor} />
        </div>
        {filtrando && (
          <button
            type="button"
            onClick={() => {
              setCliente('todos');
              setTipo('todas');
              setDe('');
              setAte('');
            }}
            className="flex items-center gap-1 text-xs font-bold text-neutral-500 hover:text-black"
          >
            <X className="w-3.5 h-3.5" /> Limpar filtros
          </button>
        )}
      </div>

      {/* Lista */}
      {filtradas.length === 0 ? (
        <div className="bg-white p-10 rounded-3xl border border-neutral-200 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#3e8e41] mx-auto" />
          <p className="text-sm font-bold text-neutral-700">
            {pendentes.length === 0 ? (isCliente ? 'Nada esperando a sua aprovação.' : 'Nada esperando os clientes.') : 'Nada com esses filtros.'}
          </p>
        </div>
      ) : isCliente ? (
        <div className="bg-white p-4 rounded-3xl border border-neutral-200 shadow-sm space-y-2">
          {filtradas.map((t) => (
            <Linha key={t.id} t={t} />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {grupos.map(({ c, itens }) => (
            <section key={c.id} className="bg-white p-4 rounded-3xl border border-neutral-200 shadow-sm space-y-2">
              <h2 className="flex items-center justify-between gap-2 px-1">
                <span className="font-display text-lg uppercase tracking-tight text-neutral-900">{c.nome_empresa}</span>
                <span className="text-xs font-bold text-neutral-500">
                  {itens.length} {itens.length === 1 ? 'demanda' : 'demandas'}
                </span>
              </h2>
              {itens.map((t) => (
                <Linha key={t.id} t={t} />
              ))}
            </section>
          ))}
        </div>
      )}

      {/* Respostas recentes do cliente */}
      {recentes.length > 0 && (
        <section className="bg-white p-4 sm:p-5 rounded-3xl border border-neutral-200 shadow-sm space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
            <History className="w-4 h-4 text-[#ba327f]" /> Respondidas recentemente
          </h3>
          <div className="divide-y divide-neutral-100">
            {recentes.map(({ t, c }) => {
              const resp = /^(✔|Aprovação)/.test(c.texto) ? 'Aprovou' : /^Reprovado/.test(c.texto) ? 'Reprovou' : 'Pediu ajustes';
              const cor =
                resp === 'Aprovou' ? 'text-emerald-700 bg-emerald-50' : resp === 'Reprovou' ? 'text-rose-700 bg-rose-50' : 'text-orange-700 bg-orange-50';
              const detalhe = c.texto.includes(':') ? c.texto.replace(/^[^:]*:\s*/, '') : '';
              return (
                <button
                  key={`${t.id}-${c.id}`}
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="w-full text-left py-2.5 flex items-start gap-3 hover:bg-neutral-50 rounded-lg px-1"
                >
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap ${cor}`}>{resp}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-neutral-900 truncate">{t.nome}</span>
                    <span className="block text-[11px] text-neutral-500 truncate">
                      {!isCliente && `${clients.find((x) => x.id === t.cliente_id)?.nome_empresa} · `}
                      {c.autor_nome} · {formatarData(c.criado_em)}
                      {detalhe && ` · ${detalhe}`}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-300 shrink-0 mt-0.5" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

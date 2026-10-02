import React, { useState } from 'react';
import { formatarData } from '../utils/datas';
import { BarChart3, ExternalLink, Trash2, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1] || mes} de ${a}`;
};
const mesAtual = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Relatórios mensais: a administração publica; cliente e equipe consultam. */
export const RelatoriosView: React.FC = () => {
  const { role, relatorios, visibleClients, clients, createRelatorio, deleteRelatorio } = useApp();
  const isAdmin = role === 'admin';
  const [clienteFiltro, setClienteFiltro] = useState<number>(0);
  const [form, setForm] = useState({ cliente_id: 0, mes: mesAtual(), titulo: '', url: '' });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const lista = relatorios.filter((r) => !clienteFiltro || r.cliente_id === clienteFiltro);
  const porMes = lista.reduce<Record<string, typeof lista>>((acc, r) => {
    (acc[r.mes] ||= []).push(r);
    return acc;
  }, {});

  const publicar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (!form.cliente_id || !form.titulo.trim()) return setErro('Escolha o cliente e dê um título.');
    if (!/^https:\/\/.+/.test(form.url.trim())) return setErro('O link precisa começar com https:// (ex.: link do Drive).');
    setSalvando(true);
    await createRelatorio(form);
    setSalvando(false);
    setForm({ ...form, titulo: '', url: '' });
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg">
        <span className="text-[#cfd53f] text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5" /> Resultados
        </span>
        <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
          Relatórios <span className="text-[#cfd53f]">mensais</span>
        </h1>
        <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-xl">
          {role === 'cliente'
            ? 'Os relatórios de desempenho da sua marca, mês a mês.'
            : 'Relatórios publicados para cada cliente, organizados por mês.'}
        </p>
      </div>

      {isAdmin && (
        <form onSubmit={publicar} className="bg-white p-5 rounded-3xl border border-neutral-200 shadow-sm space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Publicar relatório
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <select
              value={form.cliente_id}
              onChange={(e) => setForm({ ...form, cliente_id: Number(e.target.value) })}
              className="text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2"
            >
              <option value={0}>Cliente...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome_empresa}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={form.mes}
              onChange={(e) => setForm({ ...form, mes: e.target.value })}
              className="text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2"
            />
            <input
              type="text"
              placeholder="Título (ex.: Relatório de Instagram)"
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2"
            />
            <input
              type="url"
              placeholder="Link (https://...)"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              className="text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2"
            />
          </div>
          {erro && <p className="text-xs text-rose-700 font-semibold">{erro}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={salvando}
              className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider disabled:opacity-50"
            >
              Publicar
            </button>
          </div>
        </form>
      )}

      {role !== 'cliente' && visibleClients.length > 1 && (
        <select
          value={clienteFiltro}
          onChange={(e) => setClienteFiltro(Number(e.target.value))}
          className="text-xs bg-white border border-neutral-200 rounded-xl px-3 py-2"
        >
          <option value={0}>Todos os clientes</option>
          {visibleClients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome_empresa}
            </option>
          ))}
        </select>
      )}

      {Object.keys(porMes).length === 0 ? (
        <p className="text-center text-sm text-neutral-400 italic py-12">Nenhum relatório publicado ainda.</p>
      ) : (
        Object.entries(porMes).map(([mes, itens]) => (
          <section key={mes} className="space-y-2">
            <h2 className="font-display text-lg uppercase tracking-tight text-neutral-900">{nomeMes(mes)}</h2>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {itens.map((r) => (
                <li key={r.id} className="bg-white p-4 rounded-2xl border border-neutral-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    {role !== 'cliente' && (
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#ba327f]">
                        {clients.find((c) => c.id === r.cliente_id)?.nome_empresa}
                      </span>
                    )}
                    <span className="block text-sm font-bold text-neutral-900 truncate">{r.titulo}</span>
                    <span className="text-[11px] text-neutral-400">Publicado em {formatarData(r.criado_em)}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e]"
                    >
                      Abrir <ExternalLink className="w-3 h-3" />
                    </a>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Excluir este relatório?')) deleteRelatorio(r.id);
                        }}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Excluir relatório"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
};

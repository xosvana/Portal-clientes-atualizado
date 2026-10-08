import React, { useState } from 'react';
import { formatarData } from '../utils/datas';
import { StickyNote, Send, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BlocoRecolhivel } from './BlocoRecolhivel';
import { CampoMencao, TextoComMencoes, mencoesNoTexto } from './CampoMencao';

/** Notas: a administração envia recados; clientes e equipe veem os que são para eles. */
export const NotasPainel: React.FC = () => {
  const { role, notas, clients, team, usuarios, createNota, deleteNota, pessoasMarcaveis } = useApp();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [clienteIds, setClienteIds] = useState<number[]>([]);
  const [equipeIds, setEquipeIds] = useState<number[]>([]);
  const [enviando, setEnviando] = useState(false);
  const isAdmin = role === 'admin';
  const pessoas = isAdmin ? pessoasMarcaveis('todos') : [];

  // Quem é marcado no texto vira destinatário (cliente ou equipe); a administração só recebe o aviso.
  const aoEscrever = (v: string) => {
    setTexto(v);
    for (const m of mencoesNoTexto(v, pessoas)) {
      const u = usuarios.find((x) => x.id === m.uid);
      if (u?.role === 'cliente' && u.cliente_id !== undefined && !clienteIds.includes(u.cliente_id)) setClienteIds((l) => [...l, u.cliente_id!]);
      if (u?.role === 'equipe' && u.equipe_id !== undefined && !equipeIds.includes(u.equipe_id)) setEquipeIds((l) => [...l, u.equipe_id!]);
    }
  };

  const toggle = (list: number[], set: (v: number[]) => void, id: number) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const destinatarios = (cids: number[], eids: number[]) =>
    [
      ...cids.map((id) => clients.find((c) => c.id === id)?.nome_empresa).filter(Boolean),
      ...eids.map((id) => team.find((t) => t.id === id)?.nome).filter(Boolean),
    ].join(', ');

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim() || (clienteIds.length === 0 && equipeIds.length === 0)) return;
    setEnviando(true);
    await createNota(texto, clienteIds, equipeIds, mencoesNoTexto(texto, pessoas));
    setEnviando(false);
    setTexto('');
    setClienteIds([]);
    setEquipeIds([]);
    setAberto(false);
  };

  // Cliente/equipe sem notas: o painel não ocupa espaço.
  if (!isAdmin && notas.length === 0) return null;

  return (
    <>
    <BlocoRecolhivel
      id="notas"
      icone={<StickyNote className="w-4 h-4 text-[#ba327f] shrink-0" />}
      titulo={isAdmin ? 'Notas enviadas' : 'Notas da nossa equipe'}
      subtitulo={isAdmin ? 'Recados para clientes e equipe. Cada um vê só as notas dele.' : 'Recados da VIC Brands para você.'}
      contador={notas.length}
      acoes={
        isAdmin && (
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold uppercase bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-colors shrink-0"
          >
            ✎ <span className="hidden sm:inline">Enviar nota</span>
          </button>
        )
      }
    >
      {notas.length === 0 ? (
        <p className="text-xs text-neutral-400 italic">Nenhuma nota enviada ainda.</p>
      ) : (
        <ul className="space-y-2">
          {notas.slice(0, 8).map((n) => (
            <li key={n.id} className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-neutral-500">
                  <strong className="text-neutral-800">{n.autor_nome}</strong> · {formatarData(n.criado_em)}
                  {isAdmin && <> · para {destinatarios(n.cliente_ids, n.equipe_ids) || '—'}</>}
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('Excluir esta nota?')) deleteNota(n.id);
                    }}
                    className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                    title="Excluir nota"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <TextoComMencoes texto={n.texto} mencoes={n.mencoes} className="text-neutral-800 mt-1 whitespace-pre-line leading-relaxed" />
            </li>
          ))}
        </ul>
      )}
    </BlocoRecolhivel>

      {aberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
          <form
            onSubmit={enviar}
            className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-neutral-200 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">Enviar nota</h3>
              <button type="button" onClick={() => setAberto(false)} className="text-neutral-400 hover:text-black p-1" title="Fechar" aria-label="Fechar">
                <X className="w-5 h-5" />
              </button>
            </div>

            <CampoMencao
              multilinha
              rows={4}
              required
              maxLength={5000}
              value={texto}
              onChange={aoEscrever}
              pessoas={pessoas}
              placeholder="Escreva o recado... (@ para marcar alguém)"
              className="w-full text-sm bg-neutral-50 border border-neutral-300 rounded-2xl p-3 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <fieldset className="space-y-1.5">
                <legend className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1">Clientes</legend>
                <div className="max-h-40 overflow-y-auto space-y-1 p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                  {clients.length === 0 && <p className="text-[11px] text-neutral-400">Nenhum cliente.</p>}
                  {clients.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clienteIds.includes(c.id)}
                        onChange={() => toggle(clienteIds, setClienteIds, c.id)}
                      />
                      <span className="truncate">{c.nome_empresa}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="space-y-1.5">
                <legend className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1">Equipe</legend>
                <div className="max-h-40 overflow-y-auto space-y-1 p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                  {team.length === 0 && <p className="text-[11px] text-neutral-400">Nenhum colaborador.</p>}
                  {team.map((m) => (
                    <label key={m.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={equipeIds.includes(m.id)}
                        onChange={() => toggle(equipeIds, setEquipeIds, m.id)}
                      />
                      <span className="truncate">{m.nome}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={enviando || !texto.trim() || (clienteIds.length === 0 && equipeIds.length === 0)}
                className="flex items-center gap-1.5 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" /> Enviar
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { useApp, avisarErro } from '../context/AppContext';

/**
 * Mural de post-its (coleção "atualizacoes"), que substitui as antigas notas.
 * A administração cola um post-it para a equipe e/ou para clientes; cada um vê os que são para ele.
 * A administração vê todos (com o "para quem" no rodapé) e é a única que cola e tira.
 */

export type CorPostIt = 'amarelo' | 'rosa' | 'verde' | 'azul' | 'laranja';
export interface Atualizacao {
  id: string;
  texto: string;
  cor: CorPostIt;
  autor_nome: string;
  autor_uid: string;
  para_equipe: boolean;
  cliente_ids: number[];
  ts: number;
}

const CORES: Record<CorPostIt, { fundo: string; nome: string }> = {
  amarelo: { fundo: '#fff3a6', nome: 'Amarelo' },
  rosa: { fundo: '#ffd1e3', nome: 'Rosa' },
  verde: { fundo: '#d4f5c4', nome: 'Verde' },
  azul: { fundo: '#cfe6ff', nome: 'Azul' },
  laranja: { fundo: '#ffdcb8', nome: 'Laranja' },
};
// Inclinação leve e fixa por post-it, para parecer colado à mão.
const GIROS = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2', 'rotate-0'];

const quando = (ts: number) =>
  new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const LIMITE = 40;

export const MuralAtualizacoes: React.FC = () => {
  const { role, currentUser, activeStaffName, activeClientId, clients, notas, addNotification } = useApp();
  const podeEditar = role === 'admin';
  const [itens, setItens] = useState<Atualizacao[]>([]);
  const [escrevendo, setEscrevendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [cor, setCor] = useState<CorPostIt>('amarelo');
  const [paraEquipe, setParaEquipe] = useState(true);
  const [paraClientes, setParaClientes] = useState<number[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [migrando, setMigrando] = useState(false);

  // Cada papel pede só o que pode ler (as regras do banco recusam o resto).
  const meuCliente = role === 'cliente' ? currentUser?.cliente_id ?? activeClientId : undefined;
  useEffect(() => {
    if (!currentUser) return;
    const base = collection(db, 'atualizacoes');
    const q =
      role === 'admin'
        ? base
        : role === 'equipe'
          ? query(base, where('para_equipe', '==', true))
          : meuCliente !== undefined
            ? query(base, where('cliente_ids', 'array-contains', meuCliente))
            : null;
    if (!q) return;
    return onSnapshot(
      q,
      (snap) =>
        setItens(
          snap.docs
            .map((d) => ({ ...(d.data() as Atualizacao), id: d.id }))
            .sort((a, b) => b.ts - a.ts)
            .slice(0, LIMITE)
        ),
      (err) => console.error('Post-its:', err)
    );
  }, [currentUser, role, meuCliente]);

  const clientesAtivos = useMemo(
    () => clients.filter((c) => c.ativo !== false).sort((a, b) => a.nome_empresa.localeCompare(b.nome_empresa, 'pt-BR')),
    [clients]
  );
  const nomeCliente = (id: number) => clients.find((c) => c.id === id)?.nome_empresa || 'cliente removido';
  const paraQuem = (a: Atualizacao) =>
    [a.para_equipe ? 'Equipe' : null, ...(a.cliente_ids || []).map(nomeCliente)].filter(Boolean).join(', ');

  const fecharFormulario = () => {
    setEscrevendo(false);
    setTexto('');
    setParaEquipe(true);
    setParaClientes([]);
  };

  const publicar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim() || !currentUser?.id || (!paraEquipe && paraClientes.length === 0)) return;
    setSalvando(true);
    try {
      const ref = doc(collection(db, 'atualizacoes'));
      const nova: Atualizacao = {
        id: ref.id,
        texto: texto.trim(),
        cor,
        autor_nome: activeStaffName,
        autor_uid: currentUser.id,
        para_equipe: paraEquipe,
        cliente_ids: paraClientes,
        ts: Date.now(),
      };
      await setDoc(ref, nova);
      // O cliente recebe o aviso no sininho, como nas notas.
      for (const cid of paraClientes) {
        addNotification({
          clientId: cid,
          clientName: nomeCliente(cid),
          title: 'Novo recado da VIC Brands',
          message: nova.texto.slice(0, 120),
          type: 'comment_added',
          targetRoles: ['cliente'],
          targetClientId: cid,
          actionTab: 'dashboard',
        });
      }
      fecharFormulario();
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível colar o post-it. Confira a internet e tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  const tirar = async (a: Atualizacao) => {
    if (!window.confirm('Tirar este post-it do mural?')) return;
    try {
      await deleteDoc(doc(db, 'atualizacoes', a.id));
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível tirar o post-it. Tente de novo.');
    }
  };

  // Notas antigas que ainda não viraram post-it (a administração traz com um clique).
  const notasPendentes = podeEditar ? notas.filter((n) => !itens.some((a) => a.id === `nota-${n.id}`)) : [];
  const trazerNotas = async () => {
    if (!currentUser?.id) return;
    setMigrando(true);
    try {
      for (const n of notasPendentes) {
        const id = `nota-${n.id}`;
        const postIt: Atualizacao = {
          id,
          texto: (n.texto || '').slice(0, 600) || '(sem texto)',
          cor: 'amarelo',
          autor_nome: n.autor_nome || activeStaffName,
          autor_uid: currentUser.id,
          para_equipe: (n.equipe_ids || []).length > 0,
          cliente_ids: n.cliente_ids || [],
          ts: n.ts || Date.now(),
        };
        if (!postIt.para_equipe && postIt.cliente_ids.length === 0) postIt.para_equipe = true;
        await setDoc(doc(db, 'atualizacoes', id), postIt);
      }
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível trazer todas as notas antigas. Tente de novo.');
    } finally {
      setMigrando(false);
    }
  };

  // Nada no mural e ninguém para escrever: não ocupa espaço no Dashboard.
  if (itens.length === 0 && !podeEditar) return null;

  const chip = (ativo: boolean) =>
    `px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
      ativo ? 'bg-[#1d1d1b] text-white border-[#1d1d1b]' : 'bg-white/50 text-neutral-700 border-black/10 hover:bg-white/80'
    }`;

  const formulario = (
    <li className="relative min-h-[180px] -rotate-1 rounded-sm shadow-[0_6px_14px_rgba(0,0,0,0.12)]" style={{ backgroundColor: CORES[cor].fundo }}>
      <span aria-hidden className="absolute -top-2 left-1/2 -translate-x-1/2 w-16 h-4 bg-white/60 rotate-1 shadow-sm" />
      <form onSubmit={publicar} className="p-4 pt-5 h-full flex flex-col gap-3">
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={4}
          maxLength={600}
          autoFocus
          placeholder="Escreva o recado..."
          aria-label="Texto do post-it"
          className="w-full flex-1 bg-transparent border-0 resize-none text-[15px] leading-snug text-[#1d1d1b] placeholder:text-neutral-500 focus:outline-none"
        />
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-600">Para</p>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto" role="group" aria-label="Para quem é o post-it">
            <button type="button" aria-pressed={paraEquipe} onClick={() => setParaEquipe((v) => !v)} className={chip(paraEquipe)}>
              Equipe
            </button>
            {clientesAtivos.map((c) => {
              const sel = paraClientes.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setParaClientes((l) => (sel ? l.filter((x) => x !== c.id) : [...l, c.id]))}
                  className={chip(sel)}
                >
                  {c.nome_empresa}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Cor do post-it">
          {(Object.keys(CORES) as CorPostIt[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={cor === c}
              aria-label={CORES[c].nome}
              title={CORES[c].nome}
              onClick={() => setCor(c)}
              className={`w-7 h-7 rounded-full border-2 ${cor === c ? 'border-[#1d1d1b]' : 'border-black/10'}`}
              style={{ backgroundColor: CORES[c].fundo }}
            />
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={fecharFormulario} className="px-3 py-2 rounded-xl text-sm text-neutral-700 hover:bg-black/5">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando || !texto.trim() || (!paraEquipe && paraClientes.length === 0)}
            className="px-4 py-2 rounded-xl bg-[#1d1d1b] text-white text-sm font-bold disabled:opacity-50"
          >
            {salvando ? 'Colando...' : 'Colar'}
          </button>
        </div>
      </form>
    </li>
  );

  return (
    <section aria-label="Recados" className="space-y-3">
      {notasPendentes.length > 0 && (
        <p className="text-xs text-neutral-600">
          Você tem {notasPendentes.length} nota(s) antiga(s).{' '}
          <button type="button" onClick={trazerNotas} disabled={migrando} className="font-bold underline disabled:opacity-50">
            {migrando ? 'Trazendo...' : 'Transformar em post-its'}
          </button>
        </p>
      )}
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 pt-2">
        {podeEditar && escrevendo && formulario}
        {itens.map((a, i) => (
          <li
            key={a.id}
            className={`relative min-h-[160px] p-4 pt-5 rounded-sm shadow-[0_6px_14px_rgba(0,0,0,0.12)] flex flex-col gap-3 ${GIROS[i % GIROS.length]} transition-transform hover:rotate-0`}
            style={{ backgroundColor: (CORES[a.cor] || CORES.amarelo).fundo }}
          >
            <span aria-hidden className="absolute -top-2 left-1/2 -translate-x-1/2 w-16 h-4 bg-white/60 rotate-1 shadow-sm" />
            <p className="flex-1 whitespace-pre-wrap break-words text-[15px] leading-snug text-[#1d1d1b]">{a.texto}</p>
            <div className="flex items-end justify-between gap-2 text-[11px] text-neutral-700">
              <span>
                {a.autor_nome} · {quando(a.ts)}
                {podeEditar && <span className="block font-bold">Para: {paraQuem(a)}</span>}
              </span>
              {podeEditar && (
                <button
                  type="button"
                  onClick={() => tirar(a)}
                  aria-label="Tirar post-it"
                  title="Tirar post-it"
                  className="p-1.5 rounded-full hover:bg-black/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </li>
        ))}
        {podeEditar && !escrevendo && (
          <li>
            <button
              type="button"
              onClick={() => setEscrevendo(true)}
              aria-label="Novo post-it"
              title="Novo post-it"
              className="w-full min-h-[160px] h-full rounded-sm border-2 border-dashed border-neutral-300 text-neutral-400 hover:border-neutral-500 hover:text-neutral-600 flex items-center justify-center transition-colors"
            >
              <Plus className="w-8 h-8" />
            </button>
          </li>
        )}
      </ul>
    </section>
  );
};

import React, { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, setDoc } from 'firebase/firestore';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { useApp, avisarErro } from '../context/AppContext';

/**
 * Mural de atualizações da agência (coleção "atualizacoes"), em post-its.
 * A administração escreve e tira recados; o resto da agência só lê.
 */

export type CorPostIt = 'amarelo' | 'rosa' | 'verde' | 'azul' | 'laranja';
export interface Atualizacao {
  id: string;
  texto: string;
  cor: CorPostIt;
  autor_nome: string;
  autor_uid: string;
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

export const MuralAtualizacoes: React.FC = () => {
  const { role, currentUser, activeStaffName } = useApp();
  const podeEditar = role === 'admin';
  const [itens, setItens] = useState<Atualizacao[]>([]);
  const [escrevendo, setEscrevendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [cor, setCor] = useState<CorPostIt>('amarelo');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, 'atualizacoes'), orderBy('ts', 'desc'), limit(30));
    return onSnapshot(
      q,
      (snap) => setItens(snap.docs.map((d) => ({ ...(d.data() as Atualizacao), id: d.id }))),
      (err) => console.error('Atualizações:', err)
    );
  }, [currentUser]);

  const publicar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim() || !currentUser?.id) return;
    setSalvando(true);
    try {
      const ref = doc(collection(db, 'atualizacoes'));
      const nova: Atualizacao = { id: ref.id, texto: texto.trim(), cor, autor_nome: activeStaffName, autor_uid: currentUser.id, ts: Date.now() };
      await setDoc(ref, nova);
      setTexto('');
      setEscrevendo(false);
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível publicar a atualização. Confira a internet e tente de novo.');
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

  // Nada no mural e ninguém para escrever: não ocupa espaço no Dashboard.
  if (itens.length === 0 && !podeEditar) return null;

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
          placeholder="Escreva o recado para a equipe..."
          aria-label="Texto do post-it"
          className="w-full flex-1 bg-transparent border-0 resize-none text-[15px] leading-snug text-[#1d1d1b] placeholder:text-neutral-500 focus:outline-none"
        />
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
          <button
            type="button"
            onClick={() => {
              setEscrevendo(false);
              setTexto('');
            }}
            className="px-3 py-2 rounded-xl text-sm text-neutral-700 hover:bg-black/5"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando || !texto.trim()}
            className="px-4 py-2 rounded-xl bg-[#1d1d1b] text-white text-sm font-bold disabled:opacity-50"
          >
            {salvando ? 'Colando...' : 'Colar'}
          </button>
        </div>
      </form>
    </li>
  );

  return (
    <section aria-label="Atualizações">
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

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { Check, Plus } from 'lucide-react';
import { db } from '../firebase';
import { useApp, avisarErro } from '../context/AppContext';
import { CampoMencao, TextoComMencoes, mencoesNoTexto } from './CampoMencao';
import { corTexto, type Mencao } from '../types';

/**
 * Mural de post-its (coleção "atualizacoes"), que substitui as antigas notas.
 * A administração cola um post-it para a equipe toda, pessoas da equipe e/ou clientes; cada um vê
 * os que são para ele. Quem é marcado com @ no texto vira destinatário e recebe aviso.
 * A administração vê todos (com o "para quem" no rodapé) e é a única que cola e tira.
 */

export type CorPostIt = 'verde' | 'amarelo' | 'rosa' | 'azul' | 'preto' | 'laranja';
export interface Atualizacao {
  id: string;
  texto: string;
  cor: CorPostIt;
  autor_nome: string;
  autor_uid: string;
  para_equipe: boolean; // equipe toda
  equipe_ids?: number[]; // pessoas da equipe (ids da coleção team)
  cliente_ids: number[];
  mencoes?: Mencao[];
  ts: number;
}

// Cores do KV da VIC (as mesmas do tailwind.config: vic.verde, vic.amarelo, vic.rosa, vic.azul, vic.preto).
const CORES: Record<CorPostIt, { fundo: string; nome: string }> = {
  verde: { fundo: '#cfd53f', nome: 'Verde VIC' },
  amarelo: { fundo: '#e2e28e', nome: 'Amarelo VIC' },
  rosa: { fundo: '#ba327f', nome: 'Rosa VIC' },
  azul: { fundo: '#0025ff', nome: 'Azul VIC' },
  preto: { fundo: '#1d1d1b', nome: 'Preto VIC' },
  laranja: { fundo: '#e8652b', nome: 'Laranja VIC' }, // só para post-its antigos
};
const CORES_OFERECIDAS: CorPostIt[] = ['verde', 'amarelo', 'rosa', 'azul', 'preto'];
const fundoDe = (c?: CorPostIt) => (CORES[c as CorPostIt] || CORES.verde).fundo;
const tintaDe = (c?: CorPostIt) => corTexto(fundoDe(c));
const escuro = (c?: CorPostIt) => tintaDe(c) === '#ffffff';
/** Recado curto, para o post-it continuar bonito. */
const LIMITE_TEXTO = 180;
// Inclinação leve e fixa por post-it, para parecer colado à mão.
const GIROS = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2', 'rotate-0'];

const quando = (ts: number) =>
  new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const LIMITE = 40;

export const MuralAtualizacoes: React.FC = () => {
  const { role, currentUser, activeStaffName, activeClientId, clients, team, usuarios, notas, addNotification, pessoasMarcaveis, avisarMencoes, logAuditAction } =
    useApp();
  const podeEditar = role === 'admin';
  const [itens, setItens] = useState<Atualizacao[]>([]);
  const [escrevendo, setEscrevendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [cor, setCor] = useState<CorPostIt>('verde');
  const [abertos, setAbertos] = useState<string[]>([]);
  const [paraEquipe, setParaEquipe] = useState(true);
  const [paraClientes, setParaClientes] = useState<number[]>([]);
  const [paraPessoas, setParaPessoas] = useState<number[]>([]);
  const [listaAberta, setListaAberta] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Cada papel pede só o que pode ler (as regras do banco recusam o resto).
  const meuCliente = role === 'cliente' ? currentUser?.cliente_id ?? activeClientId : undefined;
  const minhaEquipe = role === 'equipe' ? currentUser?.equipe_id : undefined;
  useEffect(() => {
    if (!currentUser) return;
    const base = collection(db, 'atualizacoes');
    // A equipe junta duas consultas: post-its da equipe toda e os que citam a pessoa.
    const consultas =
      role === 'admin'
        ? [base]
        : role === 'equipe'
          ? [
              query(base, where('para_equipe', '==', true)),
              ...(minhaEquipe !== undefined ? [query(base, where('equipe_ids', 'array-contains', minhaEquipe))] : []),
            ]
          : meuCliente !== undefined
            ? [query(base, where('cliente_ids', 'array-contains', meuCliente))]
            : [];
    const partes = consultas.map(() => new Map<string, Atualizacao>());
    const juntar = () => {
      const todos = new Map<string, Atualizacao>();
      partes.forEach((p) => p.forEach((v, k) => todos.set(k, v)));
      setItens([...todos.values()].sort((a, b) => b.ts - a.ts).slice(0, LIMITE));
    };
    const parar = consultas.map((q, i) =>
      onSnapshot(
        q,
        (snap) => {
          partes[i] = new Map(snap.docs.map((d) => [d.id, { ...(d.data() as Atualizacao), id: d.id }]));
          juntar();
        },
        (err) => console.error('Post-its:', err)
      )
    );
    return () => parar.forEach((p) => p());
  }, [currentUser, role, meuCliente, minhaEquipe]);

  const pessoas = useMemo(() => (podeEditar ? pessoasMarcaveis('todos') : []), [podeEditar, pessoasMarcaveis]);
  const equipeAtiva = useMemo(
    () => team.filter((t) => t.ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [team]
  );
  // Quem é marcado com @ vira destinatário (cliente ou pessoa da equipe).
  const aoEscrever = (v: string) => {
    setTexto(v);
    for (const mm of mencoesNoTexto(v, pessoas)) {
      const u = usuarios.find((x) => x.id === mm.uid);
      if (u?.role === 'cliente' && u.cliente_id !== undefined) {
        const cid = u.cliente_id;
        setParaClientes((l) => (l.includes(cid) ? l : [...l, cid]));
      }
      if (u?.role === 'equipe' && u.equipe_id !== undefined) {
        const eid = u.equipe_id;
        setParaPessoas((l) => (l.includes(eid) ? l : [...l, eid]));
      }
    }
  };

  const clientesAtivos = useMemo(
    () => clients.filter((c) => c.ativo !== false).sort((a, b) => a.nome_empresa.localeCompare(b.nome_empresa, 'pt-BR')),
    [clients]
  );
  const nomeCliente = (id: number) => clients.find((c) => c.id === id)?.nome_empresa || 'cliente removido';
  const nomePessoa = (id: number) => team.find((t) => t.id === id)?.nome || 'pessoa removida';
  const paraQuem = (a: Atualizacao) =>
    [
      a.para_equipe ? 'Equipe toda' : null,
      ...(a.para_equipe ? [] : (a.equipe_ids || []).map(nomePessoa)),
      ...(clientesAtivos.length > 1 && clientesAtivos.every((c) => (a.cliente_ids || []).includes(c.id))
        ? ['Todos os clientes']
        : (a.cliente_ids || []).map(nomeCliente)),
    ]
      .filter(Boolean)
      .join(', ');
  const semDestino = !paraEquipe && paraPessoas.length === 0 && paraClientes.length === 0;

  const fecharFormulario = () => {
    setEscrevendo(false);
    setTexto('');
    setParaEquipe(true);
    setParaClientes([]);
    setParaPessoas([]);
    setListaAberta(false);
  };

  const publicar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim() || !currentUser?.id || semDestino) return;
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
        equipe_ids: paraEquipe ? [] : paraPessoas,
        cliente_ids: paraClientes,
        ts: Date.now(),
      };
      const mencoes = mencoesNoTexto(nova.texto, pessoas);
      if (mencoes.length) nova.mencoes = mencoes;
      await setDoc(ref, nova);
      await avisarMencoes(mencoes, { onde: 'num post-it', texto: nova.texto, publico: false, actionTab: 'dashboard' });
      registrar('Post-it colado', nova);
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

  // Auditoria: quem colou ou fechou cada post-it, com o texto e para quem era.
  const registrar = (acao: string, a: Atualizacao) => {
    const unicoCliente = !a.para_equipe && !(a.equipe_ids || []).length && a.cliente_ids.length === 1 ? a.cliente_ids[0] : undefined;
    logAuditAction({
      action: 'recado',
      actionLabel: acao,
      description: `"${a.texto.slice(0, 160)}${a.texto.length > 160 ? '...' : ''}" · Para: ${paraQuem(a)}`,
      actorName: activeStaffName,
      actorRole: role,
      ...(unicoCliente !== undefined ? { clientId: unicoCliente, clientName: nomeCliente(unicoCliente) } : {}),
    });
  };

  const tirar = async (a: Atualizacao) => {
    if (!window.confirm('Fechar este post-it? Ele sai do mural.')) return;
    try {
      await deleteDoc(doc(db, 'atualizacoes', a.id));
      registrar('Post-it fechado', a);
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível fechar o post-it. Tente de novo.');
    }
  };

  // Notas antigas viram post-its sozinhas, uma vez, quando a administração abre o Dashboard.
  // Depois de virar post-it, a nota antiga é apagada (assim um post-it tirado do mural não volta).
  const migrou = useRef(false);
  useEffect(() => {
    if (!podeEditar || !currentUser?.id || migrou.current || notas.length === 0) return;
    migrou.current = true;
    const autorUid = currentUser.id;
    (async () => {
      for (const n of notas) {
        try {
          const postIt: Atualizacao = {
            id: `nota-${n.id}`,
            texto: (n.texto || '').trim().slice(0, 5000) || '(sem texto)',
            cor: 'amarelo',
            autor_nome: n.autor_nome || activeStaffName,
            autor_uid: autorUid,
            para_equipe: false,
            equipe_ids: n.equipe_ids || [],
            cliente_ids: n.cliente_ids || [],
            ...(n.mencoes?.length ? { mencoes: n.mencoes } : {}),
            ts: n.ts || Date.now(),
          };
          if (!(postIt.equipe_ids || []).length && postIt.cliente_ids.length === 0) postIt.para_equipe = true;
          await setDoc(doc(db, 'atualizacoes', postIt.id), postIt);
          await deleteDoc(doc(db, 'notas', n.id));
        } catch (err) {
          console.error('Nota antiga não virou post-it:', n.id, err);
        }
      }
    })();
  }, [podeEditar, currentUser, notas, activeStaffName]);

  // Nada no mural e ninguém para escrever: não ocupa espaço no Dashboard.
  if (itens.length === 0 && !podeEditar) return null;

  const todosClientes = clientesAtivos.length > 0 && clientesAtivos.every((c) => paraClientes.includes(c.id));
  const todoMundo = paraEquipe && todosClientes;
  const resumoDestino = todoMundo
    ? 'Todo mundo'
    : [
        paraEquipe ? 'Equipe toda' : null,
        ...(paraEquipe ? [] : paraPessoas.map(nomePessoa)),
        ...(todosClientes ? ['Todos os clientes'] : paraClientes.map(nomeCliente)),
      ]
        .filter(Boolean)
        .join(', ');

  const itemLista = (nome: string, marcado: boolean, alternar: () => void, chave: string) => (
    <button
      key={chave}
      type="button"
      role="option"
      aria-selected={marcado}
      onClick={alternar}
      className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-neutral-100 min-h-[40px]"
    >
      <span
        aria-hidden
        className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] font-black ${
          marcado ? 'bg-[#1d1d1b] border-[#1d1d1b] text-white' : 'border-neutral-400'
        }`}
      >
        {marcado ? '✓' : ''}
      </span>
      <span className="truncate">{nome}</span>
    </button>
  );

  const formulario = (
    <li
      className="relative z-30 col-span-2 sm:col-span-1 min-h-[150px] -rotate-1 rounded-sm shadow-[0_6px_14px_rgba(0,0,0,0.15)]"
      style={{ backgroundColor: fundoDe(cor), color: tintaDe(cor) }}
    >
      <span aria-hidden className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-12 h-3 bg-white/60 rotate-1 shadow-sm" />
      <form onSubmit={publicar} className="p-3 pt-4 h-full flex flex-col gap-2.5">
        <CampoMencao
          value={texto}
          onChange={aoEscrever}
          pessoas={pessoas}
          multilinha
          rows={3}
          maxLength={LIMITE_TEXTO}
          placeholder="Escreva o recado..."
          className="w-full flex-1 bg-transparent border-0 resize-none text-[13px] leading-snug text-current placeholder:text-current placeholder:opacity-60 focus:outline-none"
        />
        <p className="text-[10px] opacity-70 text-right tabular-nums -mt-1">
          {texto.length}/{LIMITE_TEXTO}
        </p>
        <div className="relative">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setListaAberta((v) => !v)}
              aria-expanded={listaAberta}
              aria-haspopup="listbox"
              aria-label="Escolher para quem é o post-it"
              title="Para quem"
              className={`w-8 h-8 shrink-0 rounded-full font-black text-sm flex items-center justify-center transition-colors ${
                listaAberta ? 'bg-[#1d1d1b] text-white' : 'bg-white/60 text-[#1d1d1b] hover:bg-white'
              }`}
            >
              @
            </button>
            <span className={`text-[11px] leading-snug ${semDestino ? 'font-bold underline' : 'opacity-80'}`}>
              {semDestino ? 'Escolha para quem é' : resumoDestino}
            </span>
          </div>
          {listaAberta && (
            <div
              className="absolute z-20 left-0 top-11 w-64 max-h-72 overflow-y-auto rounded-xl bg-white shadow-2xl border border-neutral-200 py-1 text-sm text-[#1d1d1b]"
              role="listbox"
              aria-multiselectable="true"
              aria-label="Para quem é o post-it"
            >
              {itemLista(
                'Todo mundo (equipe e clientes)',
                todoMundo,
                () => {
                  const marcar = !todoMundo;
                  setParaEquipe(marcar);
                  setParaPessoas([]);
                  setParaClientes(marcar ? clientesAtivos.map((c) => c.id) : []);
                },
                'todo-mundo'
              )}
              {itemLista('Equipe toda', paraEquipe, () => setParaEquipe((v) => !v), 'equipe-toda')}
              {!paraEquipe && equipeAtiva.length > 0 && (
                <>
                  <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500">Equipe</p>
                  {equipeAtiva.map((t) =>
                    itemLista(t.nome, paraPessoas.includes(t.id), () =>
                      setParaPessoas((l) => (l.includes(t.id) ? l.filter((x) => x !== t.id) : [...l, t.id]))
                    , `e-${t.id}`)
                  )}
                </>
              )}
              {clientesAtivos.length > 0 && (
                <>
                  <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500">Clientes</p>
                  {itemLista(
                    'Todos os clientes',
                    todosClientes,
                    () => setParaClientes(todosClientes ? [] : clientesAtivos.map((c) => c.id)),
                    'todos-clientes'
                  )}
                  {clientesAtivos.map((c) =>
                    itemLista(c.nome_empresa, paraClientes.includes(c.id), () =>
                      setParaClientes((l) => (l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id]))
                    , `c-${c.id}`)
                  )}
                </>
              )}
              <div className="sticky bottom-0 bg-white border-t border-neutral-100 px-3 py-2 flex justify-end">
                <button type="button" onClick={() => setListaAberta(false)} className="text-xs font-bold text-[#1d1d1b] hover:underline">
                  Pronto
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Cor do post-it">
          {CORES_OFERECIDAS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={cor === c}
              aria-label={CORES[c].nome}
              title={CORES[c].nome}
              onClick={() => setCor(c)}
              className="w-6 h-6 rounded-full border-2"
              style={{ backgroundColor: CORES[c].fundo, borderColor: cor === c ? tintaDe(cor) : 'rgba(0,0,0,0.15)' }}
            />
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={fecharFormulario} className="px-2.5 py-1.5 rounded-lg text-xs opacity-80 hover:opacity-100">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando || !texto.trim() || semDestino}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 ${
              escuro(cor) ? 'bg-white text-[#1d1d1b]' : 'bg-[#1d1d1b] text-white'
            }`}
          >
            {salvando ? 'Colando...' : 'Colar'}
          </button>
        </div>
      </form>
    </li>
  );

  return (
    <section aria-label="Recados" className="space-y-3">
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5 pt-2">
        {podeEditar && escrevendo && formulario}
        {itens.map((a, i) => {
          const aberto = abertos.includes(a.id);
          const longo = a.texto.length > LIMITE_TEXTO || a.texto.split('\n').length > 5;
          return (
          <li
            key={a.id}
            className={`relative min-h-[130px] p-3 pt-4 rounded-sm shadow-[0_6px_14px_rgba(0,0,0,0.15)] flex flex-col gap-2 ${GIROS[i % GIROS.length]} transition-transform hover:rotate-0`}
            style={{ backgroundColor: fundoDe(a.cor), color: tintaDe(a.cor) }}
          >
            <span aria-hidden className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-12 h-3 bg-white/60 rotate-1 shadow-sm" />
            <div className="flex-1 flex flex-col items-start gap-1">
              <TextoComMencoes
                texto={a.texto}
                mencoes={a.mencoes}
                className={`w-full whitespace-pre-wrap break-words text-[13px] leading-snug [&_span.font-bold]:!text-current [&_span.font-bold]:underline ${longo && !aberto ? 'line-clamp-5' : ''}`}
              />
              {longo && (
                <button
                  type="button"
                  onClick={() => setAbertos((l) => (aberto ? l.filter((x) => x !== a.id) : [...l, a.id]))}
                  className="text-[11px] font-bold underline opacity-80 hover:opacity-100"
                >
                  {aberto ? 'ver menos' : 'ver mais'}
                </button>
              )}
            </div>
            <div className="flex items-end justify-between gap-2 text-[10px] opacity-75">
              <span>
                {a.autor_nome} · {quando(a.ts)}
                {podeEditar && <span className="block font-bold">Para: {paraQuem(a)}</span>}
              </span>
              {podeEditar && (
                <button
                  type="button"
                  onClick={() => tirar(a)}
                  aria-label="Fechar post-it (feito)"
                  title="Fechar post-it"
                  className="p-1 rounded-full hover:bg-black/10"
                >
                  <Check className="w-4 h-4" strokeWidth={3} />
                </button>
              )}
            </div>
          </li>
          );
        })}
        {podeEditar && !escrevendo && (
          <li className="flex items-start">
            <button
              type="button"
              onClick={() => setEscrevendo(true)}
              aria-label="Novo post-it"
              title="Novo post-it"
              className="w-11 h-11 rounded-full border-2 border-dashed border-neutral-300 text-neutral-400 hover:border-neutral-500 hover:text-neutral-600 flex items-center justify-center transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </li>
        )}
      </ul>
    </section>
  );
};

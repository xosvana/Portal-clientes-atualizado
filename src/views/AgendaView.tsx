import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Palette,
  Pencil,
  Plus,
  Video,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import { useApp, avisarErro } from '../context/AppContext';
import { AgendaBloco, AgendaCategoria, AgendaTipo } from '../types';
import { hojeLocal } from '../utils/datas';

/* ---------- datas e horários ---------- */

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const paraData = (s: string) => {
  const [a, m, d] = s.split('-').map(Number);
  return new Date(a, m - 1, d);
};
const somarDias = (s: string, n: number) => {
  const d = paraData(s);
  d.setDate(d.getDate() + n);
  return hojeLocal(d);
};
/** Domingo da semana da data. */
const inicioDaSemana = (s: string) => somarDias(s, -paraData(s).getDay());
const ddmm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;

const minutos = (h?: string) => {
  if (!h) return 0;
  const [hh, mm] = h.split(':').map(Number);
  return hh * 60 + (mm || 0);
};
const horaCurta = (h?: string) => (h ? h.replace(/^0/, '').replace(':00', 'h').replace(':', 'h') : '');
const textoDuracao = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return `${h}h${String(r).padStart(2, '0')}`;
  if (h) return `${h}h`;
  return `${r} min`;
};
/** "1h30 (≈13 min cada)". Blocos de dia inteiro (10h ou mais) e folgas não mostram tempo. */
const duracaoBloco = (b: AgendaBloco) => {
  if (!b.inicio || !b.fim || b.categoria === 'folga') return '';
  const m = minutos(b.fim) - minutos(b.inicio);
  if (m <= 0 || m >= 600) return '';
  const cada = b.quantidade && b.quantidade > 1 ? ` (≈${Math.round(m / b.quantidade)} min cada)` : '';
  return `${textoDuracao(m)}${cada}`;
};

/* ---------- cores e ícones ---------- */

// Classes completas (o Tailwind só gera as que aparecem escritas no código).
const PALETA_CLIENTES = [
  'bg-violet-100 text-violet-900',
  'bg-orange-100 text-orange-900',
  'bg-teal-100 text-teal-900',
  'bg-sky-100 text-sky-900',
  'bg-fuchsia-100 text-fuchsia-900',
  'bg-lime-100 text-lime-900',
  'bg-indigo-100 text-indigo-900',
  'bg-cyan-100 text-cyan-900',
  'bg-pink-100 text-pink-900',
  'bg-yellow-100 text-yellow-900',
];
const COR_CATEGORIA: Record<Exclude<AgendaCategoria, 'cliente'>, string> = {
  pessoal: 'bg-emerald-100 text-emerald-900',
  saude: 'bg-rose-100 text-rose-900',
  pausa: 'bg-neutral-100 text-neutral-500',
  folga: 'bg-amber-50 text-amber-900',
};
const NOME_CATEGORIA: Record<AgendaCategoria, string> = {
  cliente: 'Cliente',
  pessoal: 'Pessoal',
  saude: 'Saúde',
  pausa: 'Pausa',
  folga: 'Folga',
};
const ICONE_TIPO: Record<AgendaTipo, React.FC<{ className?: string }>> = { video: Video, design: Palette, site: Globe };
const NOME_TIPO: Record<AgendaTipo, string> = { video: 'Vídeo', design: 'Design', site: 'Site' };

const IconeTipo: React.FC<{ tipo?: AgendaTipo; className?: string }> = ({ tipo, className = 'w-4 h-4' }) => {
  if (!tipo) return null;
  const Icone = ICONE_TIPO[tipo];
  return (
    <span title={NOME_TIPO[tipo]} className="inline-flex shrink-0">
      <Icone className={className} />
    </span>
  );
};

/* ---------- preferências deste navegador ---------- */

const lerPref = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const gravarPref = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // sem localStorage: vale só nesta visita
  }
};

type Visao = 'dia' | 'semana';
interface FormDefaults {
  data: string;
  inicio?: string;
  fim?: string;
  titulo?: string;
  cliente_id?: number;
  interna_id?: number;
}

/** Agenda pessoal por horário: visão Dia (feita para o celular) e Semana. */
export const AgendaView: React.FC = () => {
  const { role, currentUser, team, usuarios, clients, internalTasks, updateInternalTaskStatus, activeStaffName } = useApp();
  const isAdmin = role === 'admin';
  const meuUid = currentUser?.id || '';

  // Pessoas cuja agenda dá para abrir: a própria e, para a administração, a de cada pessoa da equipe.
  const pessoas = useMemo(() => {
    const lista: { uid: string; nome: string; equipeId?: number }[] = [
      { uid: meuUid, nome: 'Minha agenda', equipeId: currentUser?.equipe_id },
    ];
    if (isAdmin) {
      team
        .filter((t) => t.ativo !== false)
        .forEach((t) => {
          const uid = t.uid || usuarios.find((u) => u.role === 'equipe' && u.equipe_id === t.id)?.id;
          if (uid && uid !== meuUid) lista.push({ uid, nome: t.nome, equipeId: t.id });
        });
    }
    return lista;
  }, [isAdmin, team, usuarios, meuUid, currentUser?.equipe_id]);

  const [donoUid, setDonoUid] = useState<string>(() => (isAdmin && lerPref('portal_agenda_pessoa')) || meuUid);
  const dono = pessoas.find((p) => p.uid === donoUid) || pessoas[0];
  useEffect(() => {
    if (!pessoas.some((p) => p.uid === donoUid)) setDonoUid(meuUid);
  }, [pessoas, donoUid, meuUid]);

  const hoje = hojeLocal();
  const [semana, setSemana] = useState(() => inicioDaSemana(hoje));
  const [diaSel, setDiaSel] = useState(hoje);
  const [visao, setVisaoState] = useState<Visao>(() => {
    const salva = lerPref('portal_agenda_visao');
    if (salva === 'dia' || salva === 'semana') return salva;
    return window.matchMedia('(min-width: 1024px)').matches ? 'semana' : 'dia';
  });
  const setVisao = (v: Visao) => {
    setVisaoState(v);
    gravarPref('portal_agenda_visao', v);
  };

  const [blocos, setBlocos] = useState<AgendaBloco[]>([]);
  const [carregando, setCarregando] = useState(true);
  useEffect(() => {
    if (!dono?.uid) return;
    setCarregando(true);
    const q = query(collection(db, 'agenda'), where('dono_uid', '==', dono.uid));
    return onSnapshot(
      q,
      (snap) => {
        setBlocos(snap.docs.map((d) => ({ ...(d.data() as AgendaBloco), id: d.id })));
        setCarregando(false);
      },
      (err) => {
        console.error('Agenda:', err);
        setCarregando(false);
      }
    );
  }, [dono?.uid]);

  const diasSemana = useMemo(() => Array.from({ length: 7 }, (_, i) => somarDias(semana, i)), [semana]);
  const doDia = (dia: string) =>
    blocos
      .filter((b) => b.data === dia)
      .sort((a, b) => minutos(a.inicio) - minutos(b.inicio) || a.ts - b.ts);

  const corDoBloco = (b: AgendaBloco) => {
    if (b.categoria !== 'cliente') return COR_CATEGORIA[b.categoria];
    if (!b.cliente_id) return 'bg-blue-50 text-blue-900';
    const ordem = [...clients].sort((x, y) => x.id - y.id).findIndex((c) => c.id === b.cliente_id);
    return PALETA_CLIENTES[(ordem < 0 ? b.cliente_id : ordem) % PALETA_CLIENTES.length];
  };
  const nomeCliente = (id?: number) => clients.find((c) => c.id === id)?.nome_empresa;

  const irParaDia = (dia: string) => {
    setDiaSel(dia);
    if (dia < semana || dia > somarDias(semana, 6)) setSemana(inicioDaSemana(dia));
  };
  const mudarSemana = (n: number) => {
    const nova = somarDias(semana, 7 * n);
    setSemana(nova);
    setDiaSel(nova <= hoje && hoje <= somarDias(nova, 6) ? hoje : somarDias(nova, 1));
  };

  /* ---------- gravação ---------- */

  const alternarFeito = async (b: AgendaBloco) => {
    if (b.categoria === 'pausa' || b.categoria === 'folga') return;
    const feito = !b.feito;
    setBlocos((prev) => prev.map((x) => (x.id === b.id ? { ...x, feito } : x)));
    try {
      await updateDoc(doc(db, 'agenda', b.id), { feito });
      if (b.interna_id) await updateInternalTaskStatus(b.interna_id, feito ? 'concluida' : 'pendente');
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível marcar na agenda. Confira a internet e tente de novo.');
    }
  };

  const [modal, setModal] = useState<{ bloco?: AgendaBloco; defaults?: FormDefaults } | null>(null);
  const novoBloco = (defaults?: Partial<FormDefaults>) => setModal({ defaults: { data: diaSel, ...defaults } });

  /* ---------- arrastar para trocar de dia ---------- */

  const toque = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('[data-sem-arraste]') || e.touches.length !== 1) {
      toque.current = null;
      return;
    }
    toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!toque.current) return;
    const dx = e.changedTouches[0].clientX - toque.current.x;
    const dy = e.changedTouches[0].clientY - toque.current.y;
    toque.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) irParaDia(somarDias(diaSel, dx < 0 ? 1 : -1));
  };
  useEffect(() => {
    if (visao !== 'dia' || modal) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      if (e.key === 'ArrowRight') irParaDia(somarDias(diaSel, 1));
      if (e.key === 'ArrowLeft') irParaDia(somarDias(diaSel, -1));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  /* ---------- demandas internas para agendar ---------- */

  const internasAbertas = useMemo(
    () =>
      dono?.equipeId == null
        ? []
        : internalTasks
            .filter((it) => it.equipe_id === dono.equipeId && it.status !== 'concluida')
            .sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999')),
    [internalTasks, dono?.equipeId]
  );

  /* ---------- partes da tela ---------- */

  const tituloSemana = `${ddmm(semana)} a ${ddmm(somarDias(semana, 6))}`;

  const cabecalho = (
    <div className="bg-[#1d1d1b] text-white p-5 sm:p-7 rounded-3xl shadow-lg space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[#cfd53f] text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" /> Organização
          </span>
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
            Agenda <span className="text-[#cfd53f]">da semana</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && pessoas.length > 1 && (
            <select
              value={dono?.uid}
              onChange={(e) => {
                setDonoUid(e.target.value);
                gravarPref('portal_agenda_pessoa', e.target.value);
              }}
              aria-label="Agenda de quem"
              className="text-sm bg-neutral-900 border border-neutral-700 text-white rounded-full px-4 py-2.5 min-h-[44px]"
            >
              {pessoas.map((p) => (
                <option key={p.uid} value={p.uid}>
                  {p.nome}
                </option>
              ))}
            </select>
          )}
          <div className="inline-flex bg-neutral-900 border border-neutral-700 rounded-full p-1" role="group" aria-label="Visualização">
            {(['dia', 'semana'] as Visao[]).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={visao === v}
                onClick={() => setVisao(v)}
                className={`px-5 py-2 rounded-full text-sm font-bold min-h-[40px] transition-colors ${
                  visao === v ? 'bg-[#cfd53f] text-[#1d1d1b]' : 'text-neutral-300 hover:text-white'
                }`}
              >
                {v === 'dia' ? 'Dia' : 'Semana'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => mudarSemana(-1)} className="p-2.5 rounded-full hover:bg-neutral-800" aria-label="Semana anterior">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold tabular-nums min-w-[120px] text-center">{tituloSemana}</span>
          <button type="button" onClick={() => mudarSemana(1)} className="p-2.5 rounded-full hover:bg-neutral-800" aria-label="Próxima semana">
            <ChevronRight className="w-5 h-5" />
          </button>
          {!(semana <= hoje && hoje <= somarDias(semana, 6)) && (
            <button type="button" onClick={() => irParaDia(hoje)} className="ml-1 text-xs font-bold text-[#cfd53f] hover:underline">
              Hoje
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => novoBloco()}
          className="inline-flex items-center gap-1.5 bg-[#cfd53f] text-[#1d1d1b] font-bold text-sm px-4 py-2.5 rounded-full min-h-[44px] hover:brightness-95"
        >
          <Plus className="w-4 h-4" /> Novo bloco
        </button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-neutral-400">
        {(Object.keys(ICONE_TIPO) as AgendaTipo[]).map((t) => (
          <span key={t} className="inline-flex items-center gap-1">
            <IconeTipo tipo={t} className="w-3.5 h-3.5" /> {NOME_TIPO[t]}
          </span>
        ))}
        <span>· Toque num bloco para marcar como feito</span>
      </div>
    </div>
  );

  const lembretes = (dia: string) => doDia(dia).filter((b) => !b.inicio);
  const comHorario = (dia: string) => doDia(dia).filter((b) => b.inicio);

  const chipLembrete = (b: AgendaBloco, compacto = false) => (
    <span
      key={b.id}
      className={`inline-flex items-center gap-1.5 rounded-full font-bold ${compacto ? 'text-[10px] px-2 py-0.5' : 'text-xs px-3 py-1.5'} ${corDoBloco(b)} ${
        b.feito ? 'opacity-50 line-through' : ''
      }`}
    >
      <button type="button" onClick={() => alternarFeito(b)} className="text-left">
        Lembrete: {b.titulo}
      </button>
      {!compacto && (
        <button type="button" onClick={() => setModal({ bloco: b })} aria-label={`Editar ${b.titulo}`} className="opacity-60 hover:opacity-100">
          <Pencil className="w-3 h-3" />
        </button>
      )}
    </span>
  );

  /* ---------- visão Dia ---------- */

  const visaoDia = () => {
    const dIdx = paraData(diaSel).getDay();
    const itens = comHorario(diaSel);
    const tarefas = itens.filter((b) => b.categoria !== 'pausa' && b.categoria !== 'folga');
    const feitas = tarefas.filter((b) => b.feito).length;
    return (
      <div className="space-y-4" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" data-sem-arraste>
          {diasSemana.map((dia, i) => {
            const sel = dia === diaSel;
            return (
              <button
                key={dia}
                type="button"
                aria-pressed={sel}
                onClick={() => setDiaSel(dia)}
                className={`shrink-0 min-w-[60px] min-h-[58px] rounded-2xl border px-3 py-2 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  sel ? 'bg-[#1d1d1b] text-white border-[#1d1d1b]' : 'bg-white border-neutral-200 text-neutral-800'
                }`}
              >
                <span className="text-sm font-black">{DIAS_CURTOS[i]}</span>
                <span className={`text-[11px] tabular-nums ${sel ? 'text-neutral-300' : 'text-neutral-500'}`}>
                  {dia.slice(8, 10)}
                  {dia === hoje ? ' · hoje' : ''}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-neutral-500 lg:hidden">Arraste para o lado para trocar de dia.</p>

        <div className="bg-white rounded-3xl border border-neutral-200 p-4 sm:p-6 space-y-4 max-w-3xl">
          <div className="space-y-2">
            <h2 className="font-display text-2xl uppercase tracking-tight text-neutral-900">
              {DIAS_LONGOS[dIdx]}, {ddmm(diaSel)}
            </h2>
            {lembretes(diaSel).length > 0 && <div className="flex flex-wrap gap-1.5">{lembretes(diaSel).map((b) => chipLembrete(b))}</div>}
            {tarefas.length > 0 && (
              <div className="flex items-center gap-3 text-xs text-neutral-500 tabular-nums">
                <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                  <div className="h-full bg-[#1d1d1b] rounded-full transition-all" style={{ width: `${Math.round((feitas / tarefas.length) * 100)}%` }} />
                </div>
                {feitas} de {tarefas.length} feitas
              </div>
            )}
          </div>

          {carregando ? (
            <p className="text-sm text-neutral-500">Carregando...</p>
          ) : itens.length === 0 ? (
            <div className="text-sm text-neutral-500 py-6 text-center space-y-3">
              <p>Nada marcado neste dia.</p>
              <button type="button" onClick={() => novoBloco()} className="inline-flex items-center gap-1.5 text-[#0025ff] font-bold hover:underline">
                <Plus className="w-4 h-4" /> Adicionar um bloco
              </button>
            </div>
          ) : (
            <ul className="space-y-2">
              {itens.map((b) => {
                const parada = b.categoria === 'pausa' || b.categoria === 'folga';
                const dur = duracaoBloco(b);
                const cli = b.categoria === 'cliente' ? nomeCliente(b.cliente_id) : undefined;
                return (
                  <li key={b.id}>
                    <div
                      role={parada ? undefined : 'button'}
                      tabIndex={parada ? undefined : 0}
                      aria-pressed={parada ? undefined : b.feito}
                      onClick={() => alternarFeito(b)}
                      onKeyDown={(e) => {
                        if (!parada && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          alternarFeito(b);
                        }
                      }}
                      className={`grid grid-cols-[58px_1fr_auto] items-center gap-3 rounded-2xl px-3.5 py-3 border-2 ${corDoBloco(b)} ${
                        b.destaque ? 'border-current' : 'border-transparent'
                      } ${parada ? 'min-h-[48px]' : 'min-h-[64px] cursor-pointer'} ${b.feito ? 'opacity-45' : ''} transition-opacity`}
                    >
                      <div className="flex flex-col leading-tight tabular-nums">
                        <b className="text-[15px]">{horaCurta(b.inicio)}</b>
                        <small className="text-[11px] opacity-75">até {horaCurta(b.fim)}</small>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-start gap-2">
                          <IconeTipo tipo={b.tipo} className="w-4 h-4 mt-0.5" />
                          <span className={`text-[15px] font-bold leading-snug ${b.feito ? 'line-through' : ''}`}>
                            {b.titulo}
                            {dur && <span className="font-medium opacity-75"> - {dur}</span>}
                          </span>
                        </div>
                        {cli && <p className="text-[11px] font-bold uppercase tracking-wider opacity-60 mt-0.5">{cli}</p>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModal({ bloco: b });
                          }}
                          aria-label={`Editar ${b.titulo}`}
                          className="p-2 rounded-full opacity-50 hover:opacity-100 hover:bg-black/5"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {!parada && (
                          <span
                            aria-hidden="true"
                            className={`w-7 h-7 rounded-full border-2 border-current grid place-items-center ${b.feito ? 'bg-current' : 'opacity-50'}`}
                          >
                            {b.feito && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {internasAbertas.length > 0 && (
          <div className="bg-white rounded-3xl border border-neutral-200 p-4 sm:p-6 space-y-3 max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-700">Demandas internas para encaixar</p>
            <ul className="space-y-2">
              {internasAbertas.map((it) => {
                const agendada = blocos.find((b) => b.interna_id === it.id);
                return (
                  <li key={it.id} className="flex items-center justify-between gap-3 text-sm border border-neutral-200 rounded-2xl px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="font-bold text-neutral-900">{it.titulo}</p>
                      <p className="text-[11px] text-neutral-500">
                        {[nomeCliente(it.cliente_id), it.prazo ? `prazo ${ddmm(it.prazo)}` : null].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {agendada ? (
                      <button type="button" onClick={() => irParaDia(agendada.data)} className="text-xs font-bold text-emerald-700 shrink-0 hover:underline">
                        Agendada {ddmm(agendada.data)} {horaCurta(agendada.inicio)}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => novoBloco({ titulo: it.titulo, cliente_id: it.cliente_id, interna_id: it.id })}
                        className="text-xs font-bold text-[#0025ff] shrink-0 hover:underline"
                      >
                        Agendar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    );
  };

  /* ---------- visão Semana ---------- */

  const HORA_PX = 64;
  const visaoSemana = () => {
    const daSemana = blocos.filter((b) => b.inicio && b.data >= semana && b.data <= somarDias(semana, 6));
    const ini = Math.min(8, ...daSemana.map((b) => Math.floor(minutos(b.inicio) / 60)));
    const fim = Math.max(20, ...daSemana.map((b) => Math.ceil(minutos(b.fim || b.inicio) / 60)));
    const altura = (fim - ini) * HORA_PX;
    return (
      <div className="bg-white rounded-3xl border border-neutral-200 overflow-x-auto">
        <div className="grid min-w-[1150px]" style={{ gridTemplateColumns: `48px repeat(7, minmax(150px, 1fr))` }}>
          <div className="border-b border-neutral-200" />
          {diasSemana.map((dia, i) => (
            <div key={dia} className={`border-l border-b border-neutral-200 p-2.5 space-y-1.5 min-w-0 ${dia === hoje ? 'bg-[#cfd53f]/15' : ''}`}>
              <button
                type="button"
                onClick={() => {
                  setDiaSel(dia);
                  setVisao('dia');
                }}
                className="font-display text-base uppercase text-neutral-900 hover:underline flex items-baseline gap-1.5"
                title="Abrir este dia"
              >
                {DIAS_CURTOS[i]} <span className="text-xs text-neutral-500 font-sans tabular-nums">{ddmm(dia)}</span>
              </button>
              {lembretes(dia).length > 0 && <div className="flex flex-wrap gap-1">{lembretes(dia).map((b) => chipLembrete(b, true))}</div>}
            </div>
          ))}
          <div className="relative" style={{ height: altura }}>
            {Array.from({ length: fim - ini - 1 }, (_, k) => (
              <span key={k} className="absolute right-1.5 -translate-y-1/2 text-[10px] text-neutral-400 tabular-nums" style={{ top: (k + 1) * HORA_PX }}>
                {ini + k + 1}h
              </span>
            ))}
          </div>
          {diasSemana.map((dia) => (
            <div
              key={dia}
              className="relative border-l border-neutral-200"
              style={{
                height: altura,
                backgroundImage: `repeating-linear-gradient(to bottom, #f1f1f1 0 1px, transparent 1px ${HORA_PX / 2}px)`,
              }}
            >
              {comHorario(dia).map((b) => {
                const s = minutos(b.inicio);
                const e = Math.max(minutos(b.fim), s + 15);
                const curto = e - s <= 30;
                const parada = b.categoria === 'pausa' || b.categoria === 'folga';
                const dur = duracaoBloco(b);
                return (
                  <div
                    key={b.id}
                    role={parada ? undefined : 'button'}
                    tabIndex={parada ? undefined : 0}
                    onClick={() => (parada ? setModal({ bloco: b }) : alternarFeito(b))}
                    onDoubleClick={() => setModal({ bloco: b })}
                    onKeyDown={(ev) => {
                      if (!parada && (ev.key === 'Enter' || ev.key === ' ')) {
                        ev.preventDefault();
                        alternarFeito(b);
                      }
                    }}
                    title={`${horaCurta(b.inicio)} até ${horaCurta(b.fim)} · ${b.titulo}${dur ? ` - ${dur}` : ''} (duplo clique para editar)`}
                    className={`absolute left-1 right-1 rounded-lg px-2 overflow-hidden cursor-pointer border ${corDoBloco(b)} ${
                      b.destaque ? 'border-current' : 'border-transparent'
                    } ${b.feito ? 'opacity-40' : ''} ${curto ? 'flex items-center gap-1.5 whitespace-nowrap' : 'py-1'}`}
                    style={{ top: ((s - ini * 60) / 60) * HORA_PX + 1, height: ((e - s) / 60) * HORA_PX - 2 }}
                  >
                    <span className="flex items-center gap-1 text-[10px] opacity-80 tabular-nums">
                      <IconeTipo tipo={b.tipo} className="w-3 h-3" />
                      {horaCurta(b.inicio)}
                    </span>
                    <span className={`text-[12px] font-bold leading-tight ${curto ? 'truncate' : 'block'} ${b.feito ? 'line-through' : ''}`}>
                      {b.titulo}
                      {dur && <span className="font-medium opacity-75"> - {dur}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-12">
      {cabecalho}
      {visao === 'dia' ? visaoDia() : visaoSemana()}
      {visao === 'semana' && (
        <p className="text-[11px] text-neutral-500">Clique num bloco para marcar como feito. Clique duas vezes para editar. Clique no nome do dia para abrir a visão do dia.</p>
      )}
      {modal && dono && (
        <BlocoModal
          bloco={modal.bloco}
          defaults={modal.defaults}
          donoUid={dono.uid}
          semana={diasSemana}
          autor={activeStaffName}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
};

/* ---------- criar / editar bloco ---------- */

const inputClass =
  'w-full text-sm bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2.5 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1';

const BlocoModal: React.FC<{
  bloco?: AgendaBloco;
  defaults?: FormDefaults;
  donoUid: string;
  semana: string[];
  autor: string;
  onClose: () => void;
}> = ({ bloco, defaults, donoUid, semana, autor, onClose }) => {
  const { clients } = useApp();
  const base = bloco || ({} as Partial<AgendaBloco>);
  const [titulo, setTitulo] = useState(base.titulo ?? defaults?.titulo ?? '');
  const [data, setData] = useState(base.data ?? defaults?.data ?? hojeLocal());
  const [semHorario, setSemHorario] = useState(bloco ? !bloco.inicio : false);
  const [inicio, setInicio] = useState(base.inicio ?? defaults?.inicio ?? '09:00');
  const [fim, setFim] = useState(base.fim ?? defaults?.fim ?? '10:00');
  const [categoria, setCategoria] = useState<AgendaCategoria>(base.categoria ?? 'cliente');
  const [clienteId, setClienteId] = useState<number | ''>(base.cliente_id ?? defaults?.cliente_id ?? '');
  const [tipo, setTipo] = useState<AgendaTipo | ''>(base.tipo ?? '');
  const [quantidade, setQuantidade] = useState<string>(base.quantidade ? String(base.quantidade) : '');
  const [destaque, setDestaque] = useState(!!base.destaque);
  const [repetir, setRepetir] = useState<string[]>([]);
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (!titulo.trim()) return setErro('Dê um nome para o bloco.');
    if (!semHorario && minutos(fim) <= minutos(inicio)) return setErro('O fim precisa ser depois do início.');
    const qtd = parseInt(quantidade, 10);
    const dados: Omit<AgendaBloco, 'id' | 'data'> = {
      dono_uid: donoUid,
      inicio: semHorario ? undefined : inicio,
      fim: semHorario ? undefined : fim,
      titulo: titulo.trim(),
      categoria,
      cliente_id: categoria === 'cliente' && clienteId !== '' ? clienteId : undefined,
      tipo: tipo || undefined,
      quantidade: qtd > 1 ? qtd : undefined,
      destaque,
      feito: bloco?.feito ?? false,
      interna_id: bloco?.interna_id ?? defaults?.interna_id,
      criado_por: bloco?.criado_por ?? autor,
      ts: bloco?.ts ?? Date.now(),
    };
    setSalvando(true);
    try {
      if (bloco) {
        await setDoc(doc(db, 'agenda', bloco.id), { ...dados, id: bloco.id, data });
      } else {
        const datas = Array.from(new Set([data, ...repetir])).sort();
        await Promise.all(
          datas.map((d) => {
            const ref = doc(collection(db, 'agenda'));
            return setDoc(ref, { ...dados, id: ref.id, data: d });
          })
        );
      }
      onClose();
    } catch (err) {
      console.error(err);
      setErro('Não foi possível salvar. Confira a internet e tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async () => {
    if (!bloco) return;
    setSalvando(true);
    try {
      await deleteDoc(doc(db, 'agenda', bloco.id));
      onClose();
    } catch (err) {
      console.error(err);
      setErro('Não foi possível excluir. Confira a internet e tente de novo.');
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <form
        onSubmit={salvar}
        className="bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 w-full max-w-lg shadow-2xl border border-neutral-200 space-y-4 sm:my-auto max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">{bloco ? 'Editar bloco' : 'Novo bloco'}</h3>
          <button type="button" onClick={onClose} className="text-neutral-400 hover:text-black p-1" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className={labelClass} htmlFor="ag-titulo">
            Tarefa
          </label>
          <input id="ag-titulo" autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} className={inputClass} placeholder="Ex.: Editar Black Friday #01" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label className={labelClass} htmlFor="ag-data">
              Dia
            </label>
            <input id="ag-data" type="date" value={data} onChange={(e) => setData(e.target.value)} className={inputClass} required />
          </div>
          <label className="col-span-2 sm:col-span-1 flex items-center gap-2 text-sm text-neutral-700 sm:mt-6">
            <input type="checkbox" checked={semHorario} onChange={(e) => setSemHorario(e.target.checked)} className="w-4 h-4" />
            Sem horário (lembrete)
          </label>
          {!semHorario && (
            <>
              <div>
                <label className={labelClass} htmlFor="ag-inicio">
                  Início
                </label>
                <input id="ag-inicio" type="time" step={300} value={inicio} onChange={(e) => setInicio(e.target.value)} className={inputClass} required />
              </div>
              <div>
                <label className={labelClass} htmlFor="ag-fim">
                  Fim
                </label>
                <input id="ag-fim" type="time" step={300} value={fim} onChange={(e) => setFim(e.target.value)} className={inputClass} required />
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="ag-cat">
              Categoria
            </label>
            <select id="ag-cat" value={categoria} onChange={(e) => setCategoria(e.target.value as AgendaCategoria)} className={inputClass}>
              {(Object.keys(NOME_CATEGORIA) as AgendaCategoria[]).map((c) => (
                <option key={c} value={c}>
                  {NOME_CATEGORIA[c]}
                </option>
              ))}
            </select>
          </div>
          {categoria === 'cliente' && (
            <div>
              <label className={labelClass} htmlFor="ag-cli">
                Cliente
              </label>
              <select
                id="ag-cli"
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value === '' ? '' : Number(e.target.value))}
                className={inputClass}
              >
                <option value="">Outro / vários</option>
                {[...clients]
                  .sort((a, b) => a.nome_empresa.localeCompare(b.nome_empresa, 'pt-BR'))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_empresa}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <span className={labelClass}>Tipo de entrega</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de entrega">
            {([['', 'Nenhum'], ['video', 'Vídeo'], ['design', 'Design'], ['site', 'Site']] as [AgendaTipo | '', string][]).map(([v, nome]) => (
              <button
                key={nome}
                type="button"
                aria-pressed={tipo === v}
                onClick={() => setTipo(v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-sm font-bold min-h-[40px] ${
                  tipo === v ? 'bg-[#1d1d1b] text-white border-[#1d1d1b]' : 'bg-white text-neutral-700 border-neutral-300'
                }`}
              >
                <IconeTipo tipo={v || undefined} className="w-4 h-4" /> {nome}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 items-end">
          <div>
            <label className={labelClass} htmlFor="ag-qtd">
              Quantidade
            </label>
            <input
              id="ag-qtd"
              type="number"
              min={1}
              inputMode="numeric"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              className={inputClass}
              placeholder="Ex.: 7 stories"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-700 pb-2.5">
            <input type="checkbox" checked={destaque} onChange={(e) => setDestaque(e.target.checked)} className="w-4 h-4" />
            Destacar (não pode esquecer)
          </label>
        </div>

        {!bloco && (
          <div>
            <span className={labelClass}>Repetir nesta semana</span>
            <div className="flex flex-wrap gap-1.5">
              {semana.map((d, i) => {
                const marcado = d === data || repetir.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={d === data}
                    aria-pressed={marcado}
                    onClick={() => setRepetir((r) => (r.includes(d) ? r.filter((x) => x !== d) : [...r, d]))}
                    className={`w-11 h-11 rounded-xl border text-xs font-bold ${
                      marcado ? 'bg-[#cfd53f] border-[#cfd53f] text-[#1d1d1b]' : 'bg-white border-neutral-300 text-neutral-600'
                    }`}
                  >
                    {DIAS_CURTOS[i]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {erro && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{erro}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100">
          {bloco ? (
            confirmarExcluir ? (
              <span className="flex items-center gap-2 text-xs">
                Excluir este bloco?
                <button type="button" onClick={excluir} disabled={salvando} className="font-bold text-rose-700 hover:underline">
                  Sim, excluir
                </button>
                <button type="button" onClick={() => setConfirmarExcluir(false)} className="text-neutral-500 hover:underline">
                  Não
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmarExcluir(true)} className="text-xs font-bold text-rose-700 hover:underline">
                Excluir
              </button>
            )
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-bold text-neutral-600 hover:bg-neutral-100">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="px-5 py-2.5 rounded-xl text-sm font-bold bg-[#1d1d1b] text-white hover:bg-black disabled:opacity-50">
              {salvando ? 'Salvando...' : bloco ? 'Salvar' : 'Adicionar'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

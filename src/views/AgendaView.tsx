import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  MoreHorizontal,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import { useApp, avisarErro } from '../context/AppContext';
import { AgendaBloco, AgendaCategoria, AgendaTipo, STATUS_META, Task, UserAccount, corTexto } from '../types';
import { feriadoNacional } from '../utils/feriados';
import { hojeLocal } from '../utils/datas';
import {
  EXPEDIENTE_PADRAO,
  Encaixe,
  Expediente,
  FUNCOES_AGENDA,
  FuncaoAgenda,
  ResponsaveisAgenda,
  demandaEhDe,
  encaixarFila,
  filaDeDemandas,
  minutosEstimados,
  responsaveisDefinidos,
} from '../utils/agendaFila';
import { chaveBloco, lerAgendaImportada } from '../utils/agendaImportar';
import { EventoGoogle, conectarGoogle, desconectarGoogle, eventosGoogle, googleConfigurado, tokenGoogle } from '../utils/googleAgenda';
import { CabecalhoPagina } from '../components/CabecalhoPagina';

/* ---------- datas e horários ---------- */

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const HORIZONTE_DIAS = 28; // a fila é encaixada pelo menos nas próximas 4 semanas...
// ...e sempre até o fim do mês que está na tela (a fila é mensal).
const fimDoMes = (s: string) => {
  const d = paraData(s);
  const f = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};
const diasEntre = (a: string, b: string) => Math.round((paraData(b).getTime() - paraData(a).getTime()) / 86400000);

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
const minParaHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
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
  'bg-violet-300 text-violet-950',
  'bg-orange-300 text-orange-950',
  'bg-teal-300 text-teal-950',
  'bg-sky-300 text-sky-950',
  'bg-fuchsia-300 text-fuchsia-950',
  'bg-lime-300 text-lime-950',
  'bg-indigo-300 text-indigo-950',
  'bg-cyan-300 text-cyan-950',
  'bg-pink-300 text-pink-950',
  'bg-yellow-300 text-yellow-950',
];
const COR_CATEGORIA: Record<Exclude<AgendaCategoria, 'cliente'>, string> = {
  // O que é pessoal fica em tom pastel; o que é da agência (clientes e demandas) fica mais forte.
  pessoal: 'bg-emerald-50 text-emerald-800',
  saude: 'bg-rose-50 text-rose-800',
  pausa: 'bg-neutral-100 text-neutral-500',
  folga: 'bg-amber-50 text-amber-800',
};
const COR_GOOGLE = 'bg-white text-neutral-800';
const NOME_CATEGORIA: Record<AgendaCategoria, string> = {
  cliente: 'Cliente',
  pessoal: 'Pessoal',
  saude: 'Saúde',
  pausa: 'Pausa',
  folga: 'Folga',
};
const ICONE_TIPO: Record<AgendaTipo, React.FC<{ className?: string }>> = { video: Video, design: Palette, site: Globe };
const NOME_TIPO: Record<AgendaTipo, string> = { video: 'Vídeo', design: 'Design', site: 'Site' };
const tipoDaDemanda = (t: Task): AgendaTipo => (t.formato === 'video' || t.formato === 'captacao' ? 'video' : 'design');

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

type Visao = 'dia' | 'semana' | 'mes';
interface FormDefaults {
  data: string;
  inicio?: string;
  fim?: string;
  titulo?: string;
  cliente_id?: number;
  interna_id?: number;
  semHorario?: boolean;
}

/** Compromisso que anda com o ritmo do dia: trabalho de cliente que não foi marcado como horário fixo. */
const andaComORitmo = (b: AgendaBloco) => b.categoria === 'cliente' && !b.fixo && !!b.inicio;
/** Lembretes importados às vezes já vêm com "Lembrete:" no nome. */
const tituloLembrete = (t: string) => t.replace(/^(\s*lembrete\s*:\s*)+/i, '');

/** O que aparece num dia: bloco da agenda, evento do Google ou demanda encaixada pela fila. */
type Item =
  | { tipo: 'bloco'; ini: number; fim: number; b: AgendaBloco }
  | { tipo: 'google'; ini: number; fim: number; ev: EventoGoogle }
  | { tipo: 'demanda'; ini: number; fim: number; enc: Encaixe };

const agoraMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/**
 * Agenda pessoal por horário: visão Dia (feita para o celular) e Semana.
 * Cada pessoa só vê a própria. Junta três coisas: blocos fixos que a pessoa marca, eventos do
 * Google Agenda dela e as demandas do Calendário, encaixadas em ordem de data nos horários livres.
 */
/** "G" do Google, para o botão de puxar o Google Agenda. */
const IconeGoogle: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
    <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.7-3-.7-4.7s.3-3.2.7-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);

export const AgendaView: React.FC<{
  onSelectTask: (task: Task) => void;
  /** Dentro do Dashboard: abre no dia, sem as configurações (que ficam na aba Agenda). */
  embutida?: boolean;
  onAbrirCompleta?: () => void;
  /** Compromisso ligado a uma demanda interna da agência: clicar abre a demanda. */
  onAbrirInterna?: (id: number) => void;
}> = ({ onSelectTask, embutida = false, onAbrirCompleta, onAbrirInterna }) => {
  const { currentUser, role, clients, visibleTasks, internalTasks, updateInternalTaskStatus, activeStaffName, team, usuarios, logAuditAction } = useApp();
  const meuUid = currentUser?.id || '';

  // "Agora" anda sozinho: a fila do dia de hoje é sempre encaixada daqui para a frente.
  const [hoje, setHoje] = useState(hojeLocal());
  const [minAgora, setMinAgora] = useState(agoraMin());
  useEffect(() => {
    const t = setInterval(() => {
      setHoje(hojeLocal());
      setMinAgora(agoraMin());
    }, 60_000);
    return () => clearInterval(t);
  }, []);

  const [semana, setSemana] = useState(() => inicioDaSemana(hojeLocal()));
  const [diaSel, setDiaSel] = useState(hojeLocal());
  const [visao, setVisaoState] = useState<Visao>(() => {
    if (embutida) return 'dia';
    const salva = lerPref('portal_agenda_visao');
    if (salva === 'dia' || salva === 'semana' || salva === 'mes') return salva;
    return window.matchMedia('(min-width: 1024px)').matches ? 'semana' : 'dia';
  });
  const setVisao = (v: Visao) => {
    setVisaoState(v);
    if (!embutida) gravarPref('portal_agenda_visao', v);
  };

  /* ---------- dados ---------- */

  const [blocos, setBlocos] = useState<AgendaBloco[]>([]);
  const [carregando, setCarregando] = useState(true);
  useEffect(() => {
    if (!meuUid) return;
    setCarregando(true);
    const q = query(collection(db, 'agenda'), where('dono_uid', '==', meuUid));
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
  }, [meuUid]);

  const [expediente, setExpediente] = useState<Expediente>(EXPEDIENTE_PADRAO);
  useEffect(() => {
    if (!meuUid) return;
    return onSnapshot(
      doc(db, 'agenda_config', meuUid),
      (snap) => {
        const d = snap.data() as Partial<Expediente> | undefined;
        setExpediente({ ...EXPEDIENTE_PADRAO, ...(d || {}) });
      },
      (err) => console.error('Expediente:', err)
    );
  }, [meuUid]);
  const salvarExpediente = async (e: Expediente) => {
    setExpediente(e);
    try {
      await setDoc(doc(db, 'agenda_config', meuUid), e);
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível salvar o expediente. Confira a internet e tente de novo.');
    }
  };

  // Quem faz cada etapa (escolhido pela administração; vale para a agência toda).
  const [responsaveis, setResponsaveis] = useState<ResponsaveisAgenda>({});
  useEffect(() => {
    if (!meuUid) return;
    return onSnapshot(
      doc(db, 'config', 'agenda_responsaveis'),
      (snap) => setResponsaveis((snap.data() as ResponsaveisAgenda | undefined) || {}),
      (err) => console.error('Responsáveis da agenda:', err)
    );
  }, [meuUid]);
  const [editandoResponsaveis, setEditandoResponsaveis] = useState(false);
  const [importando, setImportando] = useState(false);
  const salvarResponsaveis = async (r: ResponsaveisAgenda) => {
    setResponsaveis(r);
    try {
      await setDoc(doc(db, 'config', 'agenda_responsaveis'), r);
      const nomeDe = (uid: string) => usuarios.find((u) => u.id === uid)?.nome || 'pessoa removida';
      logAuditAction({
        action: 'configuracao',
        actionLabel: 'Quem faz cada etapa (Agenda)',
        description: FUNCOES_AGENDA.map((f) => `${f.nome}: ${(r[f.id] || []).map(nomeDe).join(', ') || 'ninguém'}`).join(' · '),
        actorName: activeStaffName,
        actorRole: role,
      });
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível salvar quem faz cada etapa. Confira a internet e tente de novo.');
    }
  };
  const pessoasDaAgencia = useMemo(
    () =>
      usuarios
        .filter((u) => u.id && (u.role === 'admin' || u.role === 'equipe') && u.ativo !== false && u.usuario !== 'claude')
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [usuarios]
  );
  const temResponsaveis = responsaveisDefinidos(responsaveis);

  // Até onde a fila é encaixada: 4 semanas a partir de hoje ou o fim do mês na tela, o que for mais longe.
  const mesNaTela = diaSel.slice(0, 7);
  const encaixeAte = (() => {
    const a = somarDias(hoje, HORIZONTE_DIAS - 1);
    const b = fimDoMes(diaSel > hoje ? diaSel : hoje);
    return a > b ? a : b;
  })();
  // Período que interessa: a semana na tela e o período da fila (para os eventos do Google).
  const periodoDe = semana < hoje ? semana : hoje;
  const periodoAte = (() => {
    const b = somarDias(semana, 6);
    return encaixeAte > b ? encaixeAte : b;
  })();

  const [googleToken, setGoogleToken] = useState<string | null>(() => tokenGoogle());
  const [eventos, setEventos] = useState<EventoGoogle[]>([]);
  const [googleErro, setGoogleErro] = useState<string | null>(null);
  const [googleLendo, setGoogleLendo] = useState(false);
  const [googleVersao, setGoogleVersao] = useState(0);
  useEffect(() => {
    if (!googleToken) {
      setEventos([]);
      return;
    }
    let vivo = true;
    setGoogleLendo(true);
    eventosGoogle(googleToken, periodoDe, periodoAte)
      .then((evs) => {
        if (!vivo) return;
        setEventos(evs);
        setGoogleErro(null);
      })
      .catch((err: Error) => {
        if (!vivo) return;
        setGoogleErro(err.message);
        if (!tokenGoogle()) setGoogleToken(null);
      })
      .finally(() => vivo && setGoogleLendo(false));
    return () => {
      vivo = false;
    };
  }, [googleToken, periodoDe, periodoAte, googleVersao]);
  const conectar = async () => {
    setGoogleErro(null);
    try {
      setGoogleToken(await conectarGoogle());
    } catch (err) {
      setGoogleErro(err instanceof Error ? err.message : 'Não foi possível conectar ao Google.');
    }
  };

  /* ---------- fila de demandas ---------- */

  // Cada pessoa recebe só as etapas que faz. Enquanto ninguém foi escolhido, a fila mostra tudo.
  const fila = useMemo(
    () => filaDeDemandas(temResponsaveis ? visibleTasks.filter((t) => demandaEhDe(t, meuUid, responsaveis, team)) : visibleTasks),
    [visibleTasks, temResponsaveis, responsaveis, meuUid, team]
  );
  // Compromisso concluído libera o tempo dele: a fila pode subir para ali.
  const ocupadoNoDia = (data: string) => [
    ...blocos.filter((b) => b.data === data && b.inicio && !b.feito).map((b) => ({ ini: minutos(b.inicio), fim: minutos(b.fim) || minutos(b.inicio) + 15 })),
    ...eventos.filter((e) => e.data === data && e.inicio).map((e) => ({ ini: minutos(e.inicio), fim: minutos(e.fim) })),
  ];
  const { encaixes, semEspaco } = useMemo(() => {
    const datas = Array.from({ length: diasEntre(hoje, encaixeAte) + 1 }, (_, i) => somarDias(hoje, i));
    return encaixarFila(fila, datas, ocupadoNoDia, expediente, { data: hoje, min: minAgora }, (d) => !!diaLivre(d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fila, blocos, eventos, expediente, hoje, minAgora, encaixeAte]);

  // Feriado nacional ou folga marcada (lembrete de Folga sem horário): a fila não usa o dia.
  function diaLivre(d: string): string | undefined {
    const feriado = feriadoNacional(d);
    if (feriado) return `Feriado: ${feriado}`;
    const folga = blocos.find((b) => b.data === d && !b.inicio && b.categoria === 'folga');
    return folga ? folga.titulo || 'Folga' : undefined;
  }
  const chipFeriado = (d: string, compacto = false) => {
    const f = feriadoNacional(d);
    return f ? (
      <span className={`inline-flex items-center rounded-full font-bold bg-amber-100 text-amber-900 ${compacto ? 'text-[10px] px-2 py-0.5' : 'text-xs px-3 py-1.5'}`}>
        Feriado: {f}
      </span>
    ) : null;
  };
  // Demanda pintada na cor do status dela.
  const estiloDemanda = (t: Task): React.CSSProperties => {
    const cor = (STATUS_META[t.status] || STATUS_META.tarefa).color;
    return { backgroundColor: cor, color: corTexto(cor), borderColor: 'color-mix(in srgb, currentColor 45%, transparent)' };
  };

  const diasSemana = useMemo(() => Array.from({ length: 7 }, (_, i) => somarDias(semana, i)), [semana]);

  const itensDoDia = (dia: string): Item[] =>
    [
      ...blocos.filter((b) => b.data === dia && b.inicio).map((b): Item => ({ tipo: 'bloco', ini: minutos(b.inicio), fim: minutos(b.fim), b })),
      ...eventos.filter((e) => e.data === dia && e.inicio).map((ev): Item => ({ tipo: 'google', ini: minutos(ev.inicio), fim: minutos(ev.fim), ev })),
      ...encaixes.filter((e) => e.data === dia).map((enc): Item => ({ tipo: 'demanda', ini: enc.ini, fim: enc.fim, enc })),
    ].sort((a, b) => a.ini - b.ini);
  const lembretesBlocos = (dia: string) => blocos.filter((b) => b.data === dia && !b.inicio).sort((a, b) => a.ts - b.ts);
  const lembretesGoogle = (dia: string) => eventos.filter((e) => e.data === dia && !e.inicio);

  const corCliente = (clienteId?: number) => {
    if (!clienteId) return 'bg-blue-300 text-blue-950';
    const ordem = [...clients].sort((x, y) => x.id - y.id).findIndex((c) => c.id === clienteId);
    return PALETA_CLIENTES[(ordem < 0 ? clienteId : ordem) % PALETA_CLIENTES.length];
  };
  const corDoBloco = (b: AgendaBloco) => (b.categoria === 'cliente' ? corCliente(b.cliente_id) : COR_CATEGORIA[b.categoria]);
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

  // Concluir pela bolinha: o cartão sai deslizando e só então vai para "Arquivadas" (a próxima sobe).
  const [saindo, setSaindo] = useState<string | null>(null);
  const [verArquivadas, setVerArquivadas] = useState(false);
  const concluirPelaBolinha = (b: AgendaBloco) => {
    if (b.feito) {
      alternarFeito(b);
      return;
    }
    setSaindo(b.id);
    window.setTimeout(() => {
      alternarFeito(b);
      if (b.data === hoje && b.inicio) seguirORitmo(b);
      setSaindo(null);
    }, 260);
  };

  /**
   * Concluiu um compromisso hoje: os próximos de cliente (que não são horário fixo) recomeçam
   * a partir de agora, um atrás do outro, sem passar por cima do que é fixo (almoço, pessoal,
   * saúde, Google, horário fixo). Adiantou, tudo sobe; atrasou, tudo desce.
   */
  const seguirORitmo = (concluido: AgendaBloco) =>
    gravarHorarios(
      planejarDia(blocos, hoje, { desde: minutos(concluido.inicio), agora: Math.ceil(agoraMin() / 5) * 5, semId: concluido.id })
    );

  /**
   * Organiza os compromissos de cliente de um dia, em ordem, um atrás do outro, sem bater em nada
   * (nem no que é fixo, nem entre si). Sem "puxar", só empurra para depois o que está batendo;
   * com "puxar" (acabou de concluir), os que vinham depois recomeçam a partir de agora.
   */
  const planejarDia = (
    lista: AgendaBloco[],
    dia: string,
    puxar?: { desde: number; agora: number; semId: string }
  ): { id: string; inicio: string; fim: string }[] => {
    const fimDe = (x: { inicio?: string; fim?: string }) => minutos(x.fim) || minutos(x.inicio) + 15;
    const doDia = lista.filter((x) => x.data === dia && x.inicio && !x.feito && x.id !== puxar?.semId);
    const andam = doDia.filter(andaComORitmo).sort((a, b) => minutos(a.inicio) - minutos(b.inicio) || a.ts - b.ts);
    if (!andam.length) return [];
    const fixos = [
      ...doDia.filter((x) => !andaComORitmo(x)).map((x) => ({ ini: minutos(x.inicio), fim: fimDe(x) })),
      ...eventos.filter((e) => e.data === dia && e.inicio).map((e) => ({ ini: minutos(e.inicio), fim: minutos(e.fim) })),
    ];
    let cursor = 0;
    const mudancas: { id: string; inicio: string; fim: string }[] = [];
    for (const x of andam) {
      const ini = minutos(x.inicio);
      const dur = Math.max(5, fimDe(x) - ini);
      let t = puxar && ini >= puxar.desde ? Math.max(cursor, puxar.agora) : Math.max(cursor, ini);
      for (let tentativa = 0; tentativa < 50; tentativa++) {
        const choque = fixos.find((f) => f.ini < t + dur && f.fim > t);
        if (!choque) break;
        t = choque.fim;
      }
      if (t + dur > 24 * 60) {
        // Não cabe mais no dia: fica onde estava.
        cursor = Math.max(cursor, ini + dur);
        continue;
      }
      cursor = t + dur;
      const inicio = minParaHora(t);
      const fim = minParaHora(t + dur);
      if (inicio !== x.inicio || fim !== x.fim) mudancas.push({ id: x.id, inicio, fim });
    }
    return mudancas;
  };

  const gravarHorarios = async (mudancas: { id: string; inicio: string; fim: string }[]) => {
    if (!mudancas.length) return;
    setBlocos((prev) => prev.map((x) => {
      const m = mudancas.find((y) => y.id === x.id);
      return m ? { ...x, inicio: m.inicio, fim: m.fim } : x;
    }));
    try {
      const lote = writeBatch(db);
      mudancas.forEach((m) => lote.update(doc(db, 'agenda', m.id), { inicio: m.inicio, fim: m.fim }));
      await lote.commit();
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível ajustar os horários. Confira a internet e tente de novo.');
    }
  };

  // Compromisso de cliente batendo com outro (de hoje até 60 dias): empurra para o primeiro horário livre depois.
  useEffect(() => {
    if (carregando || !meuUid) return;
    const ate = somarDias(hoje, 60);
    const dias = Array.from(new Set(blocos.filter((b) => b.data >= hoje && b.data <= ate).map((b) => b.data)));
    const mudancas = dias.flatMap((d) => planejarDia(blocos, d));
    if (mudancas.length) gravarHorarios(mudancas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocos, eventos, carregando, hoje, meuUid]);

  const [modal, setModal] = useState<{ bloco?: AgendaBloco; defaults?: FormDefaults } | null>(null);
  const novoBloco = (defaults?: Partial<FormDefaults>) => setModal({ defaults: { data: diaSel, ...defaults } });
  const [editandoExpediente, setEditandoExpediente] = useState(false);
  const [filaTodas, setFilaTodas] = useState(false);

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
      currentUser?.equipe_id == null
        ? []
        : internalTasks
            .filter((it) => it.equipe_id === currentUser.equipe_id && it.status !== 'concluida')
            .sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999')),
    [internalTasks, currentUser?.equipe_id]
  );

  /* ---------- partes da tela ---------- */

  const tituloSemana = `${ddmm(semana)} a ${ddmm(somarDias(semana, 6))}`;
  const diasExpediente = expediente.dias.length
    ? [...expediente.dias].sort().map((d) => DIAS_CURTOS[d]).join(', ')
    : 'nenhum dia';

  // Dentro do Dashboard: cabeçalho leve, navegando por mês (os dias continuam em semana).
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const mesDe = paraData(diaSel);
  const tituloMes = `${MESES[mesDe.getMonth()]} ${mesDe.getFullYear()}`;
  const mudarMes = (n: number) => {
    const alvo = new Date(mesDe.getFullYear(), mesDe.getMonth() + n, 1);
    const alvoIso = `${alvo.getFullYear()}-${String(alvo.getMonth() + 1).padStart(2, '0')}-01`;
    // Voltando ao mês de hoje, abre direto no dia de hoje.
    irParaDia(alvoIso.slice(0, 7) === hoje.slice(0, 7) ? hoje : alvoIso);
  };
  const cabecalhoLeve = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-tight leading-none text-[#1d1d1b]">Agenda</h2>
        <div className="inline-flex bg-white border border-neutral-200 rounded-full p-1" role="group" aria-label="Visualização">
          {(['dia', 'semana'] as Visao[]).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={visao === v}
              onClick={() => setVisao(v)}
              className={`px-4 py-1.5 rounded-full text-sm font-bold min-h-[36px] transition-colors ${
                visao === v ? 'bg-[#1d1d1b] text-white' : 'text-neutral-600 hover:text-[#1d1d1b]'
              }`}
            >
              {v === 'dia' ? 'Dia' : 'Semana'}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-[#1d1d1b]">
          <button type="button" onClick={() => mudarMes(-1)} className="p-2 rounded-full hover:bg-neutral-200" aria-label="Mês anterior">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold min-w-[130px] text-center">{tituloMes}</span>
          <button type="button" onClick={() => mudarMes(1)} className="p-2 rounded-full hover:bg-neutral-200" aria-label="Próximo mês">
            <ChevronRight className="w-5 h-5" />
          </button>
          {diaSel !== hoje && (
            <button type="button" onClick={() => irParaDia(hoje)} className="ml-1 text-xs font-bold text-[#0025ff] hover:underline">
              Hoje
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          {onAbrirCompleta && (
            <button type="button" onClick={onAbrirCompleta} className="text-xs font-semibold text-neutral-500 hover:text-[#1d1d1b] hover:underline">
              Ver aba Agenda
            </button>
          )}
          <button
            type="button"
            onClick={() => novoBloco()}
            className="inline-flex items-center gap-1 bg-[#cfd53f] text-[#1d1d1b] font-bold text-xs px-3 py-2 rounded-full hover:brightness-95"
          >
            <Plus className="w-3.5 h-3.5" /> Compromisso
          </button>
        </div>
      </div>
    </div>
  );

  // Setas andam conforme a visão (dia, semana ou mês); o título mostra sempre o mês.
  const andar = (n: number) => {
    if (visao === 'dia') irParaDia(somarDias(diaSel, n));
    else if (visao === 'semana') mudarSemana(n);
    else mudarMes(n);
  };
  const noHoje = visao === 'dia' ? diaSel === hoje : visao === 'semana' ? semana <= hoje && hoje <= somarDias(semana, 6) : mesNaTela === hoje.slice(0, 7);
  const botaoIcone =
    'relative w-10 h-10 rounded-full bg-white border border-neutral-200 text-[#1d1d1b] flex items-center justify-center hover:border-neutral-400 transition-colors disabled:opacity-40';
  const [menuGoogle, setMenuGoogle] = useState(false);
  const [menuMais, setMenuMais] = useState(false);

  const cabecalho = (
    <div className="space-y-3 pt-2">
      <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none text-[#1d1d1b]">Minha agenda</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 text-[#1d1d1b]">
          <button type="button" onClick={() => andar(-1)} className="p-2 rounded-full hover:bg-neutral-200" aria-label="Anterior">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-base font-bold min-w-[140px] text-center">
            {tituloMes}
            {visao === 'semana' && <span className="block text-[11px] font-semibold text-neutral-500 tabular-nums">{tituloSemana}</span>}
          </span>
          <button type="button" onClick={() => andar(1)} className="p-2 rounded-full hover:bg-neutral-200" aria-label="Próximo">
            <ChevronRight className="w-5 h-5" />
          </button>
          {!noHoje && (
            <button type="button" onClick={() => irParaDia(hoje)} className="ml-1 text-xs font-bold text-[#0025ff] hover:underline">
              Hoje
            </button>
          )}
        </div>
        <div className="inline-flex bg-white border border-neutral-200 rounded-full p-1" role="group" aria-label="Visualização">
          {(['dia', 'semana', 'mes'] as Visao[]).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={visao === v}
              onClick={() => setVisao(v)}
              className={`px-4 py-1.5 rounded-full text-sm font-bold min-h-[36px] transition-colors ${
                visao === v ? 'bg-[#1d1d1b] text-white' : 'text-neutral-600 hover:text-[#1d1d1b]'
              }`}
            >
              {v === 'dia' ? 'Dia' : v === 'semana' ? 'Semana' : 'Mês'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={() => novoBloco()} className={`${botaoIcone} !bg-[#cfd53f] !border-[#cfd53f]`} aria-label="Novo compromisso" title="Novo compromisso">
          <Plus className="w-5 h-5" />
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => (googleToken ? setMenuGoogle((v) => !v) : conectar())}
            disabled={!googleToken && !googleConfigurado}
            className={botaoIcone}
            aria-label={googleToken ? 'Google Agenda conectado' : 'Puxar do Google Agenda'}
            title={googleToken ? 'Google Agenda conectado' : googleConfigurado ? 'Puxar do Google Agenda' : 'A conexão com o Google ainda não foi configurada.'}
            aria-expanded={googleToken ? menuGoogle : undefined}
          >
            <IconeGoogle className={`w-5 h-5 ${googleLendo ? 'animate-pulse' : ''}`} />
            {googleToken && <span aria-hidden className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />}
          </button>
          {menuGoogle && googleToken && (
            <div className="absolute z-30 left-0 top-12 w-52 rounded-xl bg-white shadow-xl border border-neutral-200 py-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setGoogleVersao((v) => v + 1);
                  setMenuGoogle(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-neutral-100 text-left"
              >
                <RefreshCw className="w-4 h-4" /> Atualizar eventos
              </button>
              <button
                type="button"
                onClick={() => {
                  desconectarGoogle();
                  setGoogleToken(null);
                  setMenuGoogle(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-neutral-100 text-left text-rose-700"
              >
                <X className="w-4 h-4" /> Desconectar
              </button>
            </div>
          )}
        </div>
        {role === 'admin' && (
          <button
            type="button"
            onClick={() => setEditandoResponsaveis((v) => !v)}
            aria-expanded={editandoResponsaveis}
            className={botaoIcone}
            aria-label="Quem faz cada etapa"
            title={temResponsaveis ? 'Quem faz cada etapa' : 'Quem faz cada etapa (ainda não definido)'}
          >
            <Users className="w-5 h-5" />
            {!temResponsaveis && <span aria-hidden className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-500 border-2 border-white" />}
          </button>
        )}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuMais((v) => !v)}
            aria-expanded={menuMais}
            className={botaoIcone}
            aria-label="Mais opções: expediente e importar agenda"
            title="Expediente e importar agenda"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
          {menuMais && (
            <div className="absolute z-30 left-0 top-12 w-60 rounded-xl bg-white shadow-xl border border-neutral-200 py-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setEditandoExpediente(true);
                  setMenuMais(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-neutral-100 text-left"
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  Expediente
                  <span className="block text-[11px] text-neutral-500">
                    {horaCurta(expediente.inicio)} às {horaCurta(expediente.fim)} · {diasExpediente}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportando(true);
                  setMenuMais(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-neutral-100 text-left"
              >
                <Upload className="w-4 h-4 shrink-0" /> Importar agenda
              </button>
            </div>
          )}
        </div>
      </div>

      {googleErro && <p className="text-xs text-rose-700">{googleErro}</p>}
      {importando && (
        <ImportarForm clientes={clients} existentes={blocos} donoUid={meuUid} autor={activeStaffName} onFechar={() => setImportando(false)} />
      )}
      {editandoResponsaveis && role === 'admin' && (
        <ResponsaveisForm
          valor={responsaveis}
          pessoas={pessoasDaAgencia}
          onSalvar={(r) => {
            salvarResponsaveis(r);
            setEditandoResponsaveis(false);
          }}
          onCancelar={() => setEditandoResponsaveis(false)}
        />
      )}
      {editandoExpediente && (
        <ExpedienteForm
          valor={expediente}
          onSalvar={(e) => {
            salvarExpediente(e);
            setEditandoExpediente(false);
          }}
          onCancelar={() => setEditandoExpediente(false)}
        />
      )}
    </div>
  );

  const chipLembrete = (b: AgendaBloco, compacto = false) => (
    <span
      key={b.id}
      className={`inline-flex items-center gap-1.5 rounded-full font-bold ${compacto ? 'text-[10px] px-2 py-0.5' : 'text-xs px-3 py-1.5'} ${corDoBloco(b)} ${
        b.feito ? 'opacity-50 line-through' : ''
      }`}
    >
      <button type="button" onClick={() => alternarFeito(b)} className="text-left">
        Lembrete: {tituloLembrete(b.titulo)}
      </button>
      {!compacto && (
        <button type="button" onClick={() => setModal({ bloco: b })} aria-label={`Editar ${b.titulo}`} className="opacity-60 hover:opacity-100">
          <Pencil className="w-3 h-3" />
        </button>
      )}
    </span>
  );
  const chipGoogle = (ev: EventoGoogle, compacto = false) => (
    <span
      key={ev.id}
      className={`inline-flex items-center gap-1 rounded-full font-bold border border-neutral-300 ${COR_GOOGLE} ${
        compacto ? 'text-[10px] px-2 py-0.5' : 'text-xs px-3 py-1.5'
      }`}
    >
      <CalendarDays className="w-3 h-3" /> {ev.titulo}
    </span>
  );

  /** Textos de cada item (iguais nas duas visões). */
  const descreverDemanda = (enc: Encaixe) => {
    const t = enc.task;
    const total = minutosEstimados(t, expediente);
    const parte = enc.partes > 1 ? ` (parte ${enc.parte} de ${enc.partes})` : '';
    return {
      titulo: t.nome,
      dur: `${textoDuracao(enc.fim - enc.ini)}${enc.partes > 1 ? ` de ${textoDuracao(total)}` : ''} estimado${parte}`,
      sub: [nomeCliente(t.cliente_id), STATUS_META[t.status]?.label, `data ${ddmm(t.data)}`].filter(Boolean).join(' · '),
      atrasada: t.data < hoje,
    };
  };

  /* ---------- visão Dia ---------- */

  const visaoDia = () => {
    const dIdx = paraData(diaSel).getDay();
    const itens = itensDoDia(diaSel);
    const blocosTarefa = itens.filter(
      (i): i is Extract<Item, { tipo: 'bloco' }> => i.tipo === 'bloco' && i.b.categoria !== 'pausa' && i.b.categoria !== 'folga'
    );
    const feitas = blocosTarefa.filter((i) => i.b.feito).length;
    const ativos = itens.filter((i) => !(i.tipo === 'bloco' && i.b.feito));
    const arquivadas = blocosTarefa.filter((i) => i.b.feito);
    const chaveItem = (it: Item) => (it.tipo === 'bloco' ? it.b.id : it.tipo === 'google' ? `g-${it.ev.id}` : `d-${it.enc.task.id}-${it.enc.parte}`);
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
            <div className="flex flex-wrap gap-1.5">
              {chipFeriado(diaSel)}
              {lembretesBlocos(diaSel).map((b) => chipLembrete(b))}
              {lembretesGoogle(diaSel).map((e) => chipGoogle(e))}
              <button
                type="button"
                onClick={() => novoBloco({ semHorario: true })}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-neutral-300 text-neutral-500 hover:text-[#1d1d1b] hover:border-neutral-500 font-bold text-xs px-3 py-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Lembrete
              </button>
            </div>
            {blocosTarefa.length > 0 && (
              <div className="flex items-center gap-3 text-xs text-neutral-500 tabular-nums">
                <div className="flex-1 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                  <div className="h-full bg-[#1d1d1b] rounded-full transition-all" style={{ width: `${Math.round((feitas / blocosTarefa.length) * 100)}%` }} />
                </div>
                {feitas} de {blocosTarefa.length} compromissos feitos
              </div>
            )}
          </div>

          {carregando ? (
            <p className="text-sm text-neutral-500">Carregando...</p>
          ) : itens.length === 0 ? (
            <div className="text-sm text-neutral-500 py-6 text-center space-y-3">
              <p>{diaSel < hoje ? 'Nada marcado neste dia.' : 'Nada marcado e nenhuma demanda na fila para este dia.'}</p>
              <button type="button" onClick={() => novoBloco()} className="inline-flex items-center gap-1.5 text-[#0025ff] font-bold hover:underline">
                <Plus className="w-4 h-4" /> Marcar um compromisso
              </button>
            </div>
          ) : (
            <>
              {ativos.length > 0 ? (
                <ul className="space-y-2">
                  {ativos.map((it) => (
                    <li key={chaveItem(it)}>{linhaDia(it)}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-neutral-500 py-4 text-center">Tudo concluído por hoje :)</p>
              )}
              {arquivadas.length > 0 && (
                <div className="pt-2 border-t border-neutral-200">
                  <button
                    type="button"
                    onClick={() => setVerArquivadas((v) => !v)}
                    aria-expanded={verArquivadas}
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-[#1d1d1b] py-1"
                  >
                    <ChevronRight className={`w-4 h-4 transition-transform ${verArquivadas ? 'rotate-90' : ''}`} />
                    Arquivadas ({arquivadas.length})
                  </button>
                  {verArquivadas && (
                    <ul className="space-y-2 mt-2">
                      {arquivadas.map((it) => (
                        <li key={chaveItem(it)}>{linhaDia(it)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {painelFila()}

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

  const colunaHora = (ini: number, fim: number) => (
    <div className="flex flex-col leading-tight tabular-nums">
      <b className="text-[15px]">{horaCurta(minParaHora(ini))}</b>
      <small className="text-[11px] opacity-75">até {horaCurta(minParaHora(fim))}</small>
    </div>
  );

  const linhaDia = (it: Item) => {
    if (it.tipo === 'google') {
      return (
        <div className={`grid grid-cols-[58px_1fr] items-center gap-3 rounded-2xl px-3.5 py-3 min-h-[56px] border border-neutral-300 ${COR_GOOGLE}`}>
          {colunaHora(it.ini, it.fim)}
          <div className="flex items-start gap-2 min-w-0">
            <CalendarDays className="w-4 h-4 mt-0.5 shrink-0" />
            <span className="text-[15px] font-bold leading-snug">
              {it.ev.titulo}
              <span className="font-medium opacity-60"> - {textoDuracao(it.fim - it.ini)} · Google</span>
            </span>
          </div>
        </div>
      );
    }
    if (it.tipo === 'demanda') {
      const d = descreverDemanda(it.enc);
      return (
        <button
          type="button"
          onClick={() => onSelectTask(it.enc.task)}
          className="w-full text-left grid grid-cols-[58px_1fr] items-center gap-3 rounded-2xl px-3.5 py-3 min-h-[64px] border-2 border-dashed"
          style={estiloDemanda(it.enc.task)}
        >
          {colunaHora(it.ini, it.fim)}
          <div className="min-w-0">
            <div className="flex items-start gap-2">
              <IconeTipo tipo={tipoDaDemanda(it.enc.task)} className="w-4 h-4 mt-0.5" />
              <span className="text-[15px] font-bold leading-snug">
                {d.titulo}
                <span className="font-medium opacity-75"> - {d.dur}</span>
              </span>
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-60 mt-0.5">
              {d.sub}
              {d.atrasada && <span className="opacity-100 font-black underline"> · atrasada</span>}
            </p>
          </div>
        </button>
      );
    }
    const b = it.b;
    const parada = b.categoria === 'pausa' || b.categoria === 'folga';
    const dur = duracaoBloco(b);
    const cli = b.categoria === 'cliente' ? nomeCliente(b.cliente_id) : undefined;
    // Só a bolinha conclui. Clicar no cartão abre a demanda da agência ligada a ele (se houver).
    const abreDemanda = b.interna_id != null && !!onAbrirInterna;
    return (
      <div
        role={abreDemanda ? 'button' : undefined}
        tabIndex={abreDemanda ? 0 : undefined}
        onClick={abreDemanda ? () => onAbrirInterna!(b.interna_id!) : undefined}
        onKeyDown={(e) => {
          if (abreDemanda && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onAbrirInterna!(b.interna_id!);
          }
        }}
        className={`grid grid-cols-[58px_1fr_auto] items-center gap-3 rounded-2xl px-3.5 py-3 border-2 ${corDoBloco(b)} ${
          b.destaque ? 'border-current' : 'border-transparent'
        } ${parada ? 'min-h-[48px]' : 'min-h-[64px]'} ${abreDemanda ? 'cursor-pointer' : ''} ${b.feito ? 'opacity-45' : ''} ${
          saindo === b.id ? 'opacity-0 -translate-x-6' : ''
        } transition-all duration-200`}
      >
        {colunaHora(it.ini, it.fim)}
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
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                concluirPelaBolinha(b);
              }}
              aria-pressed={b.feito || saindo === b.id}
              aria-label={b.feito ? `Desfazer: ${b.titulo}` : `Concluir: ${b.titulo}`}
              title={b.feito ? 'Voltar para a agenda' : 'Concluir'}
              className="p-1 -m-1 rounded-full hover:bg-black/5"
            >
              <span
                className={`w-7 h-7 rounded-full border-2 border-current grid place-items-center transition-opacity ${
                  b.feito || saindo === b.id ? 'bg-current' : 'opacity-50 hover:opacity-100'
                }`}
              >
                {(b.feito || saindo === b.id) && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  };

  /** Lista da fila: todas as demandas em ordem, com o dia e a hora em que caíram. */
  const painelFila = () => {
    // A fila é mensal: mostra as demandas com data no mês da tela (no mês atual, também as atrasadas).
    const doMes = fila.filter((t) => t.data.slice(0, 7) === mesNaTela || (mesNaTela === hoje.slice(0, 7) && t.data < hoje.slice(0, 7)));
    const nomeMes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][
      paraData(diaSel).getMonth()
    ];
    if (doMes.length === 0)
      return fila.length ? (
        <p className="text-xs text-neutral-500 max-w-3xl">Nenhuma demanda na fila em {nomeMes.toLowerCase()}.</p>
      ) : null;
    const todas = filaTodas;
    const setTodas = setFilaTodas;
    const lista = todas ? doMes : doMes.slice(0, 12);
    return (
      <div className="bg-white rounded-3xl border border-neutral-200 p-4 sm:p-6 space-y-3 max-w-3xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-700">
            Fila de demandas · {nomeMes} ({doMes.length})
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Em ordem de data. Quando uma demanda muda de etapa (vai para aprovação, programado...), as próximas sobem sozinhas.
          </p>
        </div>
        <ol className="space-y-1.5">
          {lista.map((t, i) => {
            const primeiro = encaixes.find((e) => e.task.id === t.id);
            const sem = semEspaco.some((s) => s.id === t.id);
            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="w-full text-left flex items-center gap-3 text-sm border border-neutral-200 rounded-2xl px-3.5 py-2.5 hover:border-neutral-400"
                >
                  <span className="text-[11px] font-black text-neutral-400 tabular-nums w-5 shrink-0">{i + 1}</span>
                  <IconeTipo tipo={tipoDaDemanda(t)} className="w-4 h-4 text-neutral-500" />
                  <span className="min-w-0 flex-1">
                    <span className="font-bold text-neutral-900 block truncate">{t.nome}</span>
                    <span className="text-[11px] text-neutral-500">
                      {[nomeCliente(t.cliente_id), STATUS_META[t.status]?.label, `data ${ddmm(t.data)}`, textoDuracao(minutosEstimados(t, expediente))]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span
                    className={`text-[11px] font-bold shrink-0 text-right ${sem ? 'text-rose-700' : 'text-neutral-700'}`}
                    onClick={(e) => {
                      if (!primeiro) return;
                      e.stopPropagation();
                      irParaDia(primeiro.data);
                      setVisao('dia');
                    }}
                  >
                    {primeiro
                      ? `${DIAS_CURTOS[paraData(primeiro.data).getDay()]} ${ddmm(primeiro.data)} · ${horaCurta(minParaHora(primeiro.ini))}`
                      : sem
                        ? `Sem espaço até ${ddmm(encaixeAte)}`
                        : ''}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {doMes.length > 12 && (
          <button type="button" onClick={() => setTodas((v) => !v)} className="text-xs font-bold text-[#0025ff] hover:underline">
            {todas ? 'Mostrar menos' : `Ver as ${doMes.length} demandas`}
          </button>
        )}
      </div>
    );
  };

  /* ---------- visão Semana ---------- */

  const HORA_PX = 64;
  const visaoSemana = () => {
    const daSemana = diasSemana.flatMap((d) => itensDoDia(d));
    const ini = Math.min(8, Math.floor(minutos(expediente.inicio) / 60), ...daSemana.map((i) => Math.floor(i.ini / 60)));
    const fim = Math.max(20, Math.ceil(minutos(expediente.fim) / 60), ...daSemana.map((i) => Math.ceil(i.fim / 60)));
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
              {(!!feriadoNacional(dia) || lembretesBlocos(dia).length > 0 || lembretesGoogle(dia).length > 0) && (
                <div className="flex flex-wrap gap-1">
                  {chipFeriado(dia, true)}
                  {lembretesBlocos(dia).map((b) => chipLembrete(b, true))}
                  {lembretesGoogle(dia).map((e) => chipGoogle(e, true))}
                </div>
              )}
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
              {itensDoDia(dia).map((it) => {
                const s = it.ini;
                const e = Math.max(it.fim, s + 15);
                const curto = e - s <= 30;
                const pos = { top: ((s - ini * 60) / 60) * HORA_PX + 1, height: ((e - s) / 60) * HORA_PX - 2 };
                const base = `absolute left-1 right-1 rounded-lg px-2 overflow-hidden text-left ${curto ? 'flex items-center gap-1.5 whitespace-nowrap' : 'py-1'}`;
                const hora = (
                  <span className="flex items-center gap-1 text-[10px] opacity-80 tabular-nums">
                    {it.tipo === 'google' ? (
                      <CalendarDays className="w-3 h-3" />
                    ) : (
                      <IconeTipo tipo={it.tipo === 'bloco' ? it.b.tipo : tipoDaDemanda(it.enc.task)} className="w-3 h-3" />
                    )}
                    {horaCurta(minParaHora(s))}
                  </span>
                );
                const nome = (titulo: string, extra: string, riscado = false) => (
                  <span className={`text-[12px] font-bold leading-tight ${curto ? 'truncate' : 'block'} ${riscado ? 'line-through' : ''}`}>
                    {titulo}
                    {extra && <span className="font-medium opacity-75"> - {extra}</span>}
                  </span>
                );
                if (it.tipo === 'google') {
                  return (
                    <div key={`g-${it.ev.id}`} className={`${base} border border-neutral-300 ${COR_GOOGLE}`} style={pos} title={`${it.ev.titulo} · Google Agenda`}>
                      {hora}
                      {nome(it.ev.titulo, textoDuracao(it.fim - it.ini))}
                    </div>
                  );
                }
                if (it.tipo === 'demanda') {
                  const d = descreverDemanda(it.enc);
                  return (
                    <button
                      key={`d-${it.enc.task.id}-${it.enc.parte}`}
                      type="button"
                      onClick={() => onSelectTask(it.enc.task)}
                      className={`${base} border-2 border-dashed`}
                      style={{ ...pos, ...estiloDemanda(it.enc.task) }}
                      title={`${d.titulo} · ${d.sub} · ${d.dur}`}
                    >
                      {hora}
                      {nome(d.titulo, d.dur)}
                    </button>
                  );
                }
                const b = it.b;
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
                    className={`${base} cursor-pointer border ${corDoBloco(b)} ${b.destaque ? 'border-current' : 'border-transparent'} ${
                      b.feito ? 'opacity-40' : ''
                    }`}
                    style={pos}
                  >
                    {hora}
                    {nome(b.titulo, dur, b.feito)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  /* ---------- visão Mês ---------- */

  const visaoMes = () => {
    const base = paraData(diaSel);
    const primeiro = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-01`;
    const inicio = inicioDaSemana(primeiro);
    const ultimo = fimDoMes(primeiro);
    const semanas = Math.ceil((diasEntre(inicio, ultimo) + 1) / 7);
    const dias = Array.from({ length: semanas * 7 }, (_, i) => somarDias(inicio, i));
    return (
      <div className="bg-white rounded-3xl border border-neutral-200 overflow-hidden">
        <div className="grid grid-cols-7 text-center text-[10px] sm:text-xs font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-200 py-2">
          {DIAS_CURTOS.map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 bg-neutral-200 gap-px">
          {dias.map((dia) => {
            const doMes = dia.slice(0, 7) === primeiro.slice(0, 7);
            const itens = itensDoDia(dia);
            const lembretes = lembretesBlocos(dia);
            const feriado = feriadoNacional(dia);
            const total = itens.length + lembretes.length;
            return (
              <button
                key={dia}
                type="button"
                onClick={() => {
                  irParaDia(dia);
                  setVisao('dia');
                }}
                className={`text-left min-h-[64px] sm:min-h-[112px] p-1 sm:p-2 flex flex-col gap-0.5 sm:gap-1 min-w-0 hover:bg-neutral-50 ${
                  doMes ? 'bg-white' : 'bg-neutral-50 text-neutral-400'
                } ${feriado ? '!bg-amber-50' : ''}`}
                aria-label={`Abrir ${ddmm(dia)}${feriado ? ` (feriado: ${feriado})` : ''}${total ? `, ${total} itens` : ''}`}
              >
                <span
                  className={`text-[11px] sm:text-xs font-bold w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center ${
                    dia === hoje ? 'bg-[#1d1d1b] text-white' : ''
                  }`}
                >
                  {Number(dia.slice(8, 10))}
                </span>
                {feriado && <span className="hidden sm:block text-[9px] font-bold text-amber-800 truncate">{feriado}</span>}
                {/* Celular: bolinhas coloridas; computador: os três primeiros itens. */}
                <span className="flex flex-wrap gap-0.5 sm:hidden">
                  {itens.slice(0, 4).map((it, k) => (
                    <span
                      key={k}
                      className={`w-1.5 h-1.5 rounded-full ${it.tipo === 'bloco' ? corDoBloco(it.b) : it.tipo === 'google' ? 'bg-neutral-400' : ''}`}
                      style={it.tipo === 'demanda' ? { backgroundColor: estiloDemanda(it.enc.task).backgroundColor } : undefined}
                    />
                  ))}
                </span>
                <span className="hidden sm:flex flex-col gap-0.5 min-w-0">
                  {itens.slice(0, 3).map((it, k) => {
                    const hora = horaCurta(minParaHora(it.ini));
                    if (it.tipo === 'bloco')
                      return (
                        <span key={k} className={`truncate rounded px-1.5 py-0.5 text-[10px] font-semibold ${corDoBloco(it.b)} ${it.b.feito ? 'line-through opacity-50' : ''}`}>
                          {hora} {it.b.titulo}
                        </span>
                      );
                    if (it.tipo === 'google')
                      return (
                        <span key={k} className={`truncate rounded px-1.5 py-0.5 text-[10px] font-semibold border border-neutral-300 ${COR_GOOGLE}`}>
                          {hora} {it.ev.titulo}
                        </span>
                      );
                    return (
                      <span key={k} className="truncate rounded px-1.5 py-0.5 text-[10px] font-semibold border border-dashed" style={estiloDemanda(it.enc.task)}>
                        {hora} {it.enc.task.nome}
                      </span>
                    );
                  })}
                  {total > 3 && <span className="text-[10px] font-bold text-[#0025ff]">+{total - 3} ver o dia</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={`space-y-5 pb-12 ${visao === 'dia' ? 'w-full max-w-3xl mx-auto' : ''}`}>
      {embutida ? cabecalhoLeve : cabecalho}
      {visao === 'dia' ? visaoDia() : visao === 'semana' ? visaoSemana() : visaoMes()}
      {visao === 'semana' && (
        <p className="text-[11px] text-neutral-500">
          Compromisso: clique para marcar como feito, duplo clique para editar. Demanda da fila (borda tracejada): clique para abrir. Clique no nome do dia
          para abrir a visão do dia.
        </p>
      )}
      {visao !== 'dia' && painelFila()}
      {modal && (
        <BlocoModal
          bloco={modal.bloco}
          defaults={modal.defaults}
          donoUid={meuUid}
          semana={diasSemana}
          autor={activeStaffName}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
};

/* ---------- expediente ---------- */

const ExpedienteForm: React.FC<{ valor: Expediente; onSalvar: (e: Expediente) => void; onCancelar: () => void }> = ({ valor, onSalvar, onCancelar }) => {
  const [inicio, setInicio] = useState(valor.inicio);
  const [fim, setFim] = useState(valor.fim);
  const [dias, setDias] = useState<number[]>(valor.dias);
  const [erro, setErro] = useState<string | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (minutos(fim) <= minutos(inicio)) return setErro('O fim do expediente precisa ser depois do início.');
        onSalvar({ inicio, fim, dias: [...dias].sort() });
      }}
      className="bg-white border border-neutral-200 rounded-2xl shadow-sm p-4 space-y-3 text-sm"
    >
      <p className="text-xs text-neutral-500">
        A fila de demandas só é encaixada dentro do expediente. Almoço e outros compromissos fixos você marca como compromisso.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">Começa</span>
          <input type="time" step={900} value={inicio} onChange={(e) => setInicio(e.target.value)} className="bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900" />
        </label>
        <label className="space-y-1">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">Termina</span>
          <input type="time" step={900} value={fim} onChange={(e) => setFim(e.target.value)} className="bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900" />
        </label>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Dias de trabalho">
        {DIAS_CURTOS.map((nome, d) => {
          const marcado = dias.includes(d);
          return (
            <button
              key={nome}
              type="button"
              aria-pressed={marcado}
              onClick={() => setDias((v) => (v.includes(d) ? v.filter((x) => x !== d) : [...v, d]))}
              className={`w-11 h-11 rounded-xl border text-xs font-bold ${
                marcado ? 'bg-[#cfd53f] border-[#cfd53f] text-[#1d1d1b]' : 'bg-white border-neutral-300 text-neutral-600'
              }`}
            >
              {nome}
            </button>
          );
        })}
      </div>
      {erro && <p className="text-xs text-rose-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#cfd53f] text-[#1d1d1b] font-bold">
          Salvar expediente
        </button>
        <button type="button" onClick={onCancelar} className="px-4 py-2 rounded-xl text-neutral-600 hover:bg-neutral-100">
          Cancelar
        </button>
      </div>
    </form>
  );
};

/* ---------- importar agenda (colar lista) ---------- */

const ImportarForm: React.FC<{
  clientes: { id: number; nome_empresa: string }[];
  existentes: AgendaBloco[];
  donoUid: string;
  autor: string;
  onFechar: () => void;
}> = ({ clientes, existentes, donoUid, autor, onFechar }) => {
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [feito, setFeito] = useState<string | null>(null);
  const lido = useMemo(() => (texto.trim() ? lerAgendaImportada(texto, clientes) : null), [texto, clientes]);
  const jaTem = useMemo(() => new Set(existentes.map(chaveBloco)), [existentes]);
  const novos = lido ? lido.blocos.filter((b) => !jaTem.has(chaveBloco(b))) : [];
  const repetidos = lido ? lido.blocos.length - novos.length : 0;

  const importar = async () => {
    if (!novos.length) return;
    setSalvando(true);
    try {
      const base = Date.now();
      await Promise.all(
        novos.map((b, i) => {
          const ref = doc(collection(db, 'agenda'));
          return setDoc(ref, { ...b, id: ref.id, dono_uid: donoUid, feito: false, criado_por: autor, ts: base + i });
        })
      );
      setFeito(`${novos.length} compromisso(s) entraram na sua agenda.`);
      setTexto('');
    } catch (err) {
      console.error(err);
      avisarErro('Não foi possível importar. Confira a internet e tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl shadow-sm p-4 space-y-3 text-sm">
      <p className="text-xs text-neutral-500">
        Cole aqui a agenda em texto (formato JSON) que o Claude montou para você. Cada item vira um compromisso fixo na sua agenda.
        Se colar a mesma agenda duas vezes, o que já existe não é duplicado.
      </p>
      <textarea
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setFeito(null);
        }}
        rows={6}
        placeholder='[{"data":"2026-11-16","inicio":"09:00","fim":"09:30","titulo":"Cobrar Bia","categoria":"cliente","cliente":"Feelin"}]'
        className="w-full bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 font-mono text-xs"
        aria-label="Agenda para importar"
      />
      {lido && (
        <div className="space-y-1 text-xs">
          <p className="text-neutral-800">
            {lido.blocos.length} compromisso(s) lidos
            {repetidos > 0 && `, ${repetidos} já estão na sua agenda`}. {novos.length} novo(s) para importar.
          </p>
          {lido.clientesNaoAchados.length > 0 && (
            <p className="text-amber-700">
              Não achei no portal o(s) cliente(s): {lido.clientesNaoAchados.join(', ')}. Esses entram como pessoais, com o nome no título.
            </p>
          )}
          {lido.erros.map((e) => (
            <p key={e} className="text-rose-700">
              {e}
            </p>
          ))}
        </div>
      )}
      {feito && <p className="text-xs text-emerald-700">{feito}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={importar}
          disabled={salvando || novos.length === 0}
          className="px-4 py-2 rounded-xl bg-[#cfd53f] text-[#1d1d1b] font-bold disabled:opacity-50"
        >
          {salvando ? 'Importando...' : novos.length ? `Importar ${novos.length}` : 'Importar'}
        </button>
        <button type="button" onClick={onFechar} className="px-4 py-2 rounded-xl text-neutral-600 hover:bg-neutral-100">
          Fechar
        </button>
      </div>
    </div>
  );
};

/* ---------- quem faz cada etapa (administração) ---------- */

const ResponsaveisForm: React.FC<{
  valor: ResponsaveisAgenda;
  pessoas: UserAccount[];
  onSalvar: (r: ResponsaveisAgenda) => void;
  onCancelar: () => void;
}> = ({ valor, pessoas, onSalvar, onCancelar }) => {
  const [r, setR] = useState<ResponsaveisAgenda>(valor);
  const alternar = (f: FuncaoAgenda, uid: string) =>
    setR((v) => {
      const atual = v[f] || [];
      return { ...v, [f]: atual.includes(uid) ? atual.filter((x) => x !== uid) : [...atual, uid] };
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSalvar(r);
      }}
      className="bg-white border border-neutral-200 rounded-2xl shadow-sm p-4 space-y-4 text-sm"
    >
      <p className="text-xs text-neutral-500">
        Cada demanda da fila vai para a agenda de quem faz a etapa em que ela está. Aprovações não entram na fila de ninguém. Para
        design, a demanda vai para a designer vinculada ao cliente (em Equipe).
      </p>
      {FUNCOES_AGENDA.map((f) => (
        <fieldset key={f.id} className="space-y-1.5">
          <legend className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
            {f.nome} <span className="normal-case font-normal tracking-normal text-neutral-500">· {f.etapas}</span>
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {pessoas.map((p) => {
              const marcado = (r[f.id] || []).includes(p.id!);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={marcado}
                  onClick={() => alternar(f.id, p.id!)}
                  className={`px-3 py-2 min-h-[40px] rounded-xl border text-xs font-bold ${
                    marcado ? 'bg-[#cfd53f] border-[#cfd53f] text-[#1d1d1b]' : 'bg-white border-neutral-300 text-neutral-600'
                  }`}
                >
                  {p.nome}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="flex gap-2">
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#cfd53f] text-[#1d1d1b] font-bold">
          Salvar
        </button>
        <button type="button" onClick={onCancelar} className="px-4 py-2 rounded-xl text-neutral-600 hover:bg-neutral-100">
          Cancelar
        </button>
      </div>
    </form>
  );
};

/* ---------- criar / editar compromisso ---------- */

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
  const [semHorario, setSemHorario] = useState(bloco ? !bloco.inicio : !!defaults?.semHorario);
  const [fixo, setFixo] = useState(!!base.fixo);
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
    if (!titulo.trim()) return setErro('Dê um nome para o compromisso.');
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
      fixo: categoria === 'cliente' && !semHorario && fixo ? true : undefined,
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
          <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">{bloco ? (semHorario ? 'Editar lembrete' : 'Editar compromisso') : semHorario ? 'Novo lembrete' : 'Novo compromisso'}</h3>
          <button type="button" onClick={onClose} className="text-neutral-400 hover:text-black p-1" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>
        {!bloco && (
          <p className="text-xs text-neutral-500 -mt-1">
            {semHorario
              ? 'Lembrete fica no topo do dia, sem horário.'
              : 'Trabalho de cliente anda com o seu ritmo: concluiu antes, os próximos sobem; atrasou, descem. Almoço, pessoal, saúde e o que tiver "Horário fixo" não se mexem.'}
          </p>
        )}

        <div>
          <label className={labelClass} htmlFor="ag-titulo">
            O quê
          </label>
          <input id="ag-titulo" autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} className={inputClass} placeholder="Ex.: Cobrar Bia" />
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
          {categoria === 'cliente' && !semHorario && (
            <label className="flex items-center gap-2 text-sm text-neutral-700 pb-2.5">
              <input type="checkbox" checked={fixo} onChange={(e) => setFixo(e.target.checked)} className="w-4 h-4" />
              Horário fixo (reunião, captação: não anda com o ritmo)
            </label>
          )}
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
                Excluir este compromisso?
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

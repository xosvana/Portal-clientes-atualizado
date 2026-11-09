import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Download, Trophy } from 'lucide-react';
import { db } from '../firebase';
import { useApp } from '../context/AppContext';
import { FEELIN_LOGO_D, FEELIN_LOGO_VIEWBOX } from '../data/feelinLogo';

/**
 * Desafios de engajamento no Instagram (o primeiro: Desafio Feelin(ados), Black Friday 2026).
 * Só comentários pontuam, e entram sozinhos pelo robô desafio-instagram/sincronizar.mjs (sem
 * lançamento manual). A identidade da Feelin vale só dentro desta tela.
 */

type TipoPonto = 'comentario' | 'marcacao' | 'compartilhamento' | 'interacao';

interface Desafio {
  id: string;
  nome: string;
  cliente_id: number;
  inicio: number;
  fim: number;
  pesos?: Partial<Record<TipoPonto, number>>;
  excluidos?: string[];
  ig_user?: string;
  ultima_sync?: number | null;
}

interface Ponto {
  id: string;
  handle: string;
  tipo: TipoPonto;
  pontos: number;
  origem: 'auto' | 'manual';
  nota?: string;
  quando: number;
  por_uid?: string | null;
  por_nome?: string;
  post?: string;
}

interface Linha {
  handle: string;
  total: number;
  ultimo: number;
  c: Record<TipoPonto, number>;
}

const NOMES: Record<TipoPonto, [string, string]> = {
  comentario: ['comentário', 'comentários'],
  marcacao: ['marcação', 'marcações'],
  compartilhamento: ['compartilhamento', 'compartilhamentos'],
  interacao: ['outra interação', 'outras interações'],
};

// Paleta Feelin (manual + KV, sem rosa).
const DEEP = '#200f46';
const VIOLET = '#b863fa';
const CLOUD = '#f0e6fd';
const LIME = '#daff5e';
const FONTE_TITULO = "'Bricolage Grotesque', 'Archivo Black', sans-serif";
const FONTE_TEXTO = "'Inter', 'Poppins', system-ui, sans-serif";
const VB = FEELIN_LOGO_VIEWBOX.split(' ').map(Number);

const limpa = (h: string) => h.trim().toLowerCase().replace(/^@+/, '');
const fmt = (ms?: number | null) =>
  ms
    ? new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
    : '';

function useFontesFeelin() {
  useEffect(() => {
    if (document.getElementById('fontes-feelin')) return;
    const link = document.createElement('link');
    link.id = 'fontes-feelin';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Inter:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }, []);
}

function calcula(pontos: Ponto[], excluidos: string[]): Linha[] {
  const fora = new Set(excluidos.map(limpa));
  const m = new Map<string, Linha>();
  for (const p of pontos) {
    const h = limpa(p.handle || '');
    if (!h || fora.has(h)) continue;
    const l = m.get(h) || { handle: h, total: 0, ultimo: 0, c: { comentario: 0, marcacao: 0, compartilhamento: 0, interacao: 0 } };
    l.total += Number(p.pontos) || 0;
    if (p.tipo in l.c) l.c[p.tipo] += 1;
    l.ultimo = Math.max(l.ultimo, p.quando || 0);
    m.set(h, l);
  }
  // Empate: fica na frente quem chegou primeiro à pontuação (último ponto mais antigo).
  return [...m.values()].filter((l) => l.total > 0).sort((a, b) => b.total - a.total || a.ultimo - b.ultimo);
}

const detalhe = (l: Linha) =>
  (Object.keys(l.c) as TipoPonto[])
    .filter((t) => l.c[t])
    .map((t) => `${l.c[t]} ${l.c[t] > 1 ? NOMES[t][1] : NOMES[t][0]}`)
    .join(' · ');

function faltam(fim: number, agora: number) {
  const ms = fim - agora;
  if (ms <= 0) return 'encerrado';
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  return d > 0 ? `${d} ${d > 1 ? 'dias' : 'dia'} e ${h}h` : `${h} horas`;
}

export const DesafioView: React.FC = () => {
  useFontesFeelin();
  const { role, currentTeamMember } = useApp();
  const [desafios, setDesafios] = useState<Desafio[] | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [pontos, setPontos] = useState<Ponto[]>([]);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [agora, setAgora] = useState(Date.now());

  const clientesEquipe = useMemo(() => [...(currentTeamMember?.clientes_ids || [])].sort((a, b) => a - b), [currentTeamMember]);
  const chaveEscopo = role === 'admin' ? 'admin' : clientesEquipe.join(',');

  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Desafios visíveis: a administração vê todos; a equipe, os dos clientes dela.
  useEffect(() => {
    if (role !== 'admin' && clientesEquipe.length === 0) {
      setDesafios([]);
      return;
    }
    const base = collection(db, 'desafios');
    const q = role === 'admin' ? base : query(base, where('cliente_id', 'in', clientesEquipe.slice(0, 30)));
    return onSnapshot(
      q,
      (snap) => {
        const lista = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Desafio, 'id'>) })).sort((a, b) => (b.inicio || 0) - (a.inicio || 0));
        setDesafios(lista);
        setSelId((atual) => (atual && lista.some((d) => d.id === atual) ? atual : lista[0]?.id ?? null));
      },
      () => setErroCarga('Não deu para carregar os desafios. Recarregue a página.'),
    );
    // Reassina só quando o escopo muda (a lista de clientes da equipe vem como string estável).
  }, [chaveEscopo]);

  useEffect(() => {
    setPontos([]);
    if (!selId) return;
    return onSnapshot(
      collection(db, 'desafios', selId, 'pontos'),
      (snap) => setPontos(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Ponto, 'id'>) }))),
      () => setErroCarga('Não deu para carregar o placar. Recarregue a página.'),
    );
  }, [selId]);

  const desafio = desafios?.find((d) => d.id === selId);

  if (desafios === null) return <p className="text-sm text-neutral-500 py-10 text-center">Carregando desafios…</p>;
  if (!desafio) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center text-neutral-600">
        <Trophy className="mx-auto mb-3 text-neutral-400" size={32} />
        <p className="font-bold text-[#1d1d1b]">Nenhum desafio ativo para os seus clientes.</p>
        <p className="text-sm mt-1">Quando a agência criar um desafio de engajamento, o placar aparece aqui.</p>
        {erroCarga && <p className="text-sm text-rose-700 mt-3">{erroCarga}</p>}
      </div>
    );
  }

  return (
    <div className="pb-12">
      {desafios.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {desafios.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setSelId(d.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold ${d.id === selId ? 'bg-[#1d1d1b] text-white' : 'bg-white text-neutral-700'}`}
            >
              {d.nome}
            </button>
          ))}
        </div>
      )}
      {erroCarga && <p className="text-sm text-rose-700 mb-3">{erroCarga}</p>}
      <Placar key={desafio.id} desafio={desafio} pontos={pontos} agora={agora} />
    </div>
  );
};

const Placar: React.FC<{ desafio: Desafio; pontos: Ponto[]; agora: number }> = ({ desafio, pontos, agora }) => {
  const excluidos = desafio.excluidos || [];
  const lista = useMemo(() => calcula(pontos, excluidos), [pontos, excluidos]);
  const [busca, setBusca] = useState('');

  const total = lista.reduce((s, l) => s + l.total, 0);
  const comentarios = lista.reduce((s, l) => s + l.c.comentario, 0);
  const q = limpa(busca);
  const visiveis = lista.map((l, i) => ({ l, pos: i + 1 })).filter(({ l }) => !q || l.handle.includes(q));
  const historico = [...pontos].sort((a, b) => (b.quando || 0) - (a.quando || 0)).slice(0, 40);

  const pesoComentario = desafio.pesos?.comentario ?? 2;
  const ig = desafio.ig_user ? `@${desafio.ig_user}` : 'a marca';

  return (
    <div className="rounded-[28px] p-4 sm:p-8 grid gap-6" style={{ background: CLOUD, color: DEEP, fontFamily: FONTE_TEXTO }}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-2 min-w-0">
          <svg viewBox={FEELIN_LOGO_VIEWBOX} className="w-28 h-auto" role="img" aria-label="Feelin">
            <path d={FEELIN_LOGO_D} fill={VIOLET} />
          </svg>
          <h1 className="text-4xl sm:text-5xl leading-none" style={{ fontFamily: FONTE_TITULO, fontWeight: 800 }}>
            {desafio.nome}
          </h1>
          <p className="text-sm opacity-80 max-w-xl">
            Quem mais comenta nos posts de {ig} até <b>{fmt(desafio.fim)}</b> sobe no placar.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-full pl-2 pr-5 py-2" style={{ background: LIME }}>
          <span className="w-10 h-10 rounded-full grid place-items-center text-lg" style={{ background: DEEP, color: LIME, fontFamily: FONTE_TITULO, fontWeight: 800 }}>
            1º
          </span>
          <span>
            <b className="block leading-tight" style={{ fontFamily: FONTE_TITULO }}>
              3 meses de Feelin
            </b>
            <small>prêmio do primeiro lugar</small>
          </span>
        </div>
      </header>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Resumo">
        <Resumo rotulo="Participantes" valor={lista.length.toLocaleString('pt-BR')} legenda="com pelo menos 1 ponto" />
        <Resumo rotulo="Pontos no placar" valor={total.toLocaleString('pt-BR')} legenda={`${comentarios} ${comentarios === 1 ? 'comentário valendo' : 'comentários valendo'}`} />
        <Resumo rotulo="Na liderança" valor={lista[0] ? `@${lista[0].handle}` : 'ninguém ainda'} legenda={lista[0] ? `${lista[0].total} pontos` : '—'} />
        <Resumo
          rotulo="Fim do desafio"
          valor={faltam(desafio.fim, agora)}
          legenda={desafio.ultima_sync ? `comentários até ${fmt(desafio.ultima_sync)}` : 'comentários ainda não sincronizados'}
        />
      </section>

      <div className="grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-6 items-start">
        <section className="bg-white rounded-2xl p-5 grid gap-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl" style={{ fontFamily: FONTE_TITULO, fontWeight: 700 }}>
              Placar
            </h2>
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar @"
              aria-label="Buscar perfil no placar"
              className="w-full sm:w-56 rounded-xl border-2 px-3 py-2 text-sm outline-none"
              style={{ borderColor: '#d6c4f5', background: CLOUD }}
            />
          </div>
          {lista.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed p-8 text-center text-sm" style={{ borderColor: '#d6c4f5' }}>
              <b className="block text-lg mb-1" style={{ fontFamily: FONTE_TITULO }}>
                O placar ainda está zerado
              </b>
              Os comentários entram sozinhos a cada 30 minutos.
            </div>
          ) : (
            <ol className="grid gap-1.5">
              {visiveis.map(({ l, pos }) => {
                const lider = pos === 1;
                return (
                  <li
                    key={l.handle}
                    className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-2.5"
                    style={{ background: lider ? LIME : CLOUD }}
                  >
                    <span
                      className="w-9 h-9 rounded-full grid place-items-center tabular-nums"
                      style={{
                        fontFamily: FONTE_TITULO,
                        fontWeight: 800,
                        background: lider ? DEEP : pos <= 3 ? VIOLET : '#e6d8fb',
                        color: lider ? LIME : DEEP,
                      }}
                    >
                      {pos}
                    </span>
                    <span className="min-w-0">
                      <b className="block truncate">@{l.handle}</b>
                      <span className="text-xs opacity-70">{detalhe(l)}</span>
                    </span>
                    <span className="text-right tabular-nums text-2xl leading-none" style={{ fontFamily: FONTE_TITULO, fontWeight: 800 }}>
                      {l.total}
                      <small className="block text-[11px] font-medium" style={{ fontFamily: FONTE_TEXTO }}>
                        {l.total === 1 ? 'ponto' : 'pontos'}
                      </small>
                    </span>
                  </li>
                );
              })}
              {visiveis.length === 0 && <li className="text-sm text-center py-6 opacity-70">Nenhum perfil com “{q}” no placar.</li>}
            </ol>
          )}
        </section>

        <div className="grid gap-6 min-w-0">
          <ArteStory lista={lista} />

          <section className="bg-white rounded-2xl p-5 grid gap-3 text-sm">
            <h2 className="text-xl" style={{ fontFamily: FONTE_TITULO, fontWeight: 700 }}>
              Regras
            </h2>
            <ul className="grid gap-2">
              <Regra texto="Comentário em post ou reels" pontos={pesoComentario} />
            </ul>
            <p className="text-xs opacity-70">
              Só comentários pontuam e entram sozinhos: até 3 por pessoa em cada post, sem contar os só de emoji ou de uma palavra. Contas da marca não pontuam. No empate,
              fica na frente quem chegou primeiro à pontuação.
            </p>
          </section>

          <section className="bg-white rounded-2xl p-5 grid gap-2">
            <h2 className="text-xl" style={{ fontFamily: FONTE_TITULO, fontWeight: 700 }}>
              Últimos comentários
            </h2>
            {historico.length === 0 ? (
              <p className="text-sm opacity-70">Nenhum comentário valendo ainda.</p>
            ) : (
              <ul className="grid max-h-[420px] overflow-y-auto">
                {historico.map((p) => (
                  <li key={p.id} className="flex items-start gap-3 py-2 border-b last:border-0 text-sm" style={{ borderColor: '#e6d8fb' }}>
                    <span className="min-w-0 flex-1 break-words">
                      @{p.handle} · {NOMES[p.tipo]?.[0] ?? p.tipo} · +{p.pontos}
                      <span className="block text-xs opacity-60">
                        {fmt(p.quando)} · {p.por_nome || (p.origem === 'auto' ? 'Instagram' : 'equipe')}
                        {p.nota ? ` · ${p.nota}` : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

const Resumo: React.FC<{ rotulo: string; valor: string; legenda: string }> = ({ rotulo, valor, legenda }) => (
  <div className="bg-white rounded-2xl px-4 py-3 grid gap-0.5 min-w-0">
    <span className="text-[11px] font-bold uppercase tracking-wider opacity-60">{rotulo}</span>
    <strong className="text-2xl leading-tight break-words" style={{ fontFamily: FONTE_TITULO, fontWeight: 700 }}>
      {valor}
    </strong>
    <span className="text-xs opacity-60">{legenda}</span>
  </div>
);

const Regra: React.FC<{ texto: string; pontos: number }> = ({ texto, pontos }) => (
  <li className="flex justify-between gap-3 border-b last:border-0 pb-2" style={{ borderColor: '#e6d8fb' }}>
    <span>{texto}</span>
    <b className="whitespace-nowrap" style={{ fontFamily: FONTE_TITULO }}>
      {pontos} {pontos === 1 ? 'pt' : 'pts'}
    </b>
  </li>
);

// Arte 9:16 do top 10 para o story.
const ArteStory: React.FC<{ lista: Linha[] }> = ({ lista }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fontesProntas, setFontesProntas] = useState(0);

  useEffect(() => {
    if (!document.fonts?.load) return;
    Promise.all([document.fonts.load(`800 40px 'Bricolage Grotesque'`), document.fonts.load(`700 40px Inter`)])
      .then(() => setFontesProntas((n) => n + 1))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext('2d');
    if (!c || !x) return;
    desenhar(x, lista);
  }, [lista, fontesProntas]);

  const baixar = () => {
    ref.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'desafio-feelinados.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  return (
    <section className="bg-white rounded-2xl p-5 grid gap-3 justify-items-center">
      <h2 className="text-xl justify-self-start" style={{ fontFamily: FONTE_TITULO, fontWeight: 700 }}>
        Arte do story
      </h2>
      <canvas ref={ref} width={1080} height={1920} className="w-full max-w-[300px] h-auto rounded-2xl" aria-label="Arte 9:16 com o top 10 atual" />
      <button type="button" onClick={baixar} className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-bold text-sm" style={{ background: DEEP, color: CLOUD }}>
        <Download size={16} /> Baixar PNG
      </button>
    </section>
  );
};

function desenhar(x: CanvasRenderingContext2D, lista: Linha[]) {
  const W = 1080;
  const H = 1920;
  x.fillStyle = DEEP;
  x.fillRect(0, 0, W, H);
  x.save();
  x.fillStyle = 'rgba(184,99,250,0.22)';
  x.beginPath();
  x.ellipse(120, 360, 520, 260, -0.65, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.ellipse(1000, 1680, 560, 280, -0.65, 0, Math.PI * 2);
  x.fill();
  x.restore();

  const lw = 300;
  const s = lw / VB[2];
  x.save();
  x.translate((W - lw) / 2 - VB[0] * s, 140 - VB[1] * s);
  x.scale(s, s);
  x.fillStyle = CLOUD;
  x.fill(new Path2D(FEELIN_LOGO_D));
  x.restore();

  x.textAlign = 'center';
  x.fillStyle = CLOUD;
  x.font = `800 92px ${FONTE_TITULO}`;
  x.fillText('desafio', W / 2, 360);
  x.fillStyle = LIME;
  x.fillText('feelin(ados)', W / 2, 452);
  x.fillStyle = '#cdbdf0';
  x.font = `500 34px ${FONTE_TEXTO}`;
  x.fillText(`top 10 até ${new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })}`, W / 2, 520);

  const top = lista.slice(0, 10);
  const y0 = 600;
  const alt = 92;
  if (!top.length) {
    x.fillStyle = CLOUD;
    x.font = `600 44px ${FONTE_TEXTO}`;
    x.fillText('o placar começa agora', W / 2, y0 + 200);
  }
  top.forEach((l, i) => {
    const y = y0 + i * alt;
    const h = alt - 14;
    const lider = i === 0;
    x.fillStyle = lider ? LIME : 'rgba(240,230,253,0.08)';
    roundRect(x, 90, y, W - 180, h, 28);
    x.fill();
    x.fillStyle = lider ? DEEP : i < 3 ? VIOLET : 'rgba(240,230,253,0.16)';
    x.beginPath();
    x.arc(150, y + h / 2, 28, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = lider ? LIME : i < 3 ? DEEP : CLOUD;
    x.font = `800 30px ${FONTE_TITULO}`;
    x.textAlign = 'center';
    x.fillText(String(i + 1), 150, y + h / 2 + 11);
    x.textAlign = 'left';
    x.fillStyle = lider ? DEEP : CLOUD;
    x.font = `700 40px ${FONTE_TEXTO}`;
    // Só a posição: o story não mostra pontos.
    x.fillText(corta(x, `@${l.handle}`, W - 200 - 130), 200, y + h / 2 + 14);
  });

  x.textAlign = 'center';
  x.fillStyle = LIME;
  roundRect(x, 140, 1560, W - 280, 110, 55);
  x.fill();
  x.fillStyle = DEEP;
  x.font = `800 44px ${FONTE_TITULO}`;
  x.fillText('1º lugar leva 3 meses de Feelin', W / 2, 1630);
  x.fillStyle = CLOUD;
  x.font = `500 34px ${FONTE_TEXTO}`;
  x.fillText('comente nos nossos posts até 23/11', W / 2, 1730);
  x.fillStyle = '#9d8cc6';
  x.font = `400 24px ${FONTE_TEXTO}`;
  x.fillText('Ação não patrocinada nem administrada pelo Instagram.', W / 2, 1790);
}

function roundRect(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(a + r, b);
  x.arcTo(a + w, b, a + w, b + h, r);
  x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r);
  x.arcTo(a, b, a + w, b, r);
  x.closePath();
}

function corta(x: CanvasRenderingContext2D, t: string, max: number) {
  if (x.measureText(t).width <= max) return t;
  while (t.length > 2 && x.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

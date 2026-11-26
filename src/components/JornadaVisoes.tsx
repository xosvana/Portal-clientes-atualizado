import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUp, ArrowDown, Check, FileText, LayoutGrid, Columns3, List } from 'lucide-react';
import { Client, JornadaStep, UserRole } from '../types';
import { ResumoJornada, resumoJornada } from '../data/jornadaCatalogo';

type Visao = 'lista' | 'kanban' | 'galeria';
type Filtro = 'all' | 'onboarding' | 'liberado';
type Coluna = 'cliente' | 'plano' | 'briefing' | 'portal' | 'vez' | 'etapa' | 'onboarding' | 'branding' | 'docs';

interface Props {
  clients: Client[];
  jornada: JornadaStep[];
  role: UserRole;
  onAbrirJornada: (clientId: number) => void;
  onAbrirBriefing: (clientId: number) => void;
  onAlternarLiberado: (clientId: number) => void;
  /** Edição direto na lista (só a administração): plano e tipo de briefing. */
  onAlterarCliente?: (clientId: number, dados: Partial<Pick<Client, 'plano' | 'briefing_tipo'>>) => void;
  /** Conclui a etapa atual (a próxima entra em andamento). */
  onConcluirEtapa?: (stepId: number) => void;
}

const PLANOS: Array<[Client['plano'], string]> = [
  ['start', 'Start'],
  ['thunder', 'Thunder'],
  ['rocket', 'Rocket'],
  ['branding', 'Branding'],
  ['personalizado', 'Personalizado'],
  ['', 'Sem plano'],
];

/** Select discreto: parece texto, mostra a seta ao passar o mouse; não abre a jornada ao clicar. */
const SelectInline: React.FC<{
  value: string;
  opcoes: Array<[string, string]>;
  onChange: (v: string) => void;
  rotulo: string;
}> = ({ value, opcoes, onChange, rotulo }) => (
  <select
    value={value}
    aria-label={rotulo}
    onClick={(e) => e.stopPropagation()}
    onChange={(e) => onChange(e.target.value)}
    className="bg-transparent text-neutral-700 rounded-lg -ml-2 pl-2 pr-6 py-1 border border-transparent hover:border-neutral-300 hover:bg-white focus:border-[#1d1d1b] focus:outline-none cursor-pointer"
  >
    {opcoes.map(([v, nome]) => (
      <option key={v} value={v}>
        {nome}
      </option>
    ))}
  </select>
);

const VEZ: Record<ResumoJornada['vez'], { nome: string; chip: string; ordem: number }> = {
  cliente: { nome: 'Com o cliente', chip: 'bg-[#cfd53f] text-[#1d1d1b]', ordem: 0 },
  vic: { nome: 'Com a VIC', chip: 'bg-[#0025ff] text-white', ordem: 1 },
  concluida: { nome: 'Concluída', chip: 'bg-neutral-200 text-neutral-700', ordem: 2 },
};

const nomePlano = (p: Client['plano']) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : 'Sem plano');
const nomeBriefing = (c: Client) => (c.briefing_tipo === 'posicionamento' ? 'Posicionamento' : 'Redes');
const pct = (x: { feitas: number; total: number }) => (x.total ? x.feitas / x.total : 0);

const lerVisao = (): Visao => {
  try {
    const v = localStorage.getItem('jornada_visao');
    if (v === 'lista' || v === 'kanban' || v === 'galeria') return v;
  } catch {
    /* sem armazenamento: usa a lista */
  }
  return 'lista';
};

const Barra: React.FC<{ valor: number; cor?: string }> = ({ valor, cor = 'bg-[#cfd53f]' }) => (
  <div className="h-1.5 w-full bg-neutral-200 rounded-full overflow-hidden">
    <div className={`h-full rounded-full ${cor}`} style={{ width: `${Math.round(valor * 100)}%` }} />
  </div>
);

const ChipVez: React.FC<{ vez: ResumoJornada['vez'] }> = ({ vez }) => (
  <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${VEZ[vez].chip}`}>
    {VEZ[vez].nome}
  </span>
);

const ChipPortal: React.FC<{ liberado: boolean }> = ({ liberado }) => (
  <span
    className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
      liberado ? 'bg-neutral-100 text-neutral-600' : 'bg-[#ba327f] text-white'
    }`}
  >
    {liberado ? 'Liberado' : 'Onboarding'}
  </span>
);

/** Visão geral da Jornada (agência): lista tipo planilha, kanban por vez e galeria de cards. */
export const JornadaVisoes: React.FC<Props> = ({
  clients,
  jornada,
  role,
  onAbrirJornada,
  onAbrirBriefing,
  onAlternarLiberado,
  onAlterarCliente,
  onConcluirEtapa,
}) => {
  const ehAdmin = role === 'admin';
  const [visao, setVisaoState] = useState<Visao>(lerVisao);
  const setVisao = (v: Visao) => {
    setVisaoState(v);
    try {
      localStorage.setItem('jornada_visao', v);
    } catch {
      /* ignora */
    }
  };
  const [filtro, setFiltro] = useState<Filtro>('all');
  const [ordem, setOrdem] = useState<{ col: Coluna; asc: boolean }>({ col: 'cliente', asc: true });

  const linhas = useMemo(
    () => clients.map((c) => ({ c, r: resumoJornada(c, jornada) })),
    [clients, jornada]
  );
  const filtradas = linhas.filter(({ c }) => (filtro === 'onboarding' ? !c.liberado : filtro === 'liberado' ? c.liberado : true));

  const valorColuna = ({ c, r }: { c: Client; r: ResumoJornada }, col: Coluna): string | number => {
    switch (col) {
      case 'cliente':
        return c.nome_empresa.trim().toLowerCase();
      case 'plano':
        return nomePlano(c.plano);
      case 'briefing':
        return nomeBriefing(c);
      case 'portal':
        return c.liberado ? 1 : 0;
      case 'vez':
        return VEZ[r.vez].ordem;
      case 'etapa':
        return r.etapaAtual || '~';
      case 'onboarding':
        return pct(r.onboarding);
      case 'branding':
        return r.branding.total ? pct(r.branding) : -1;
      case 'docs':
        return r.arquivosDocs;
    }
  };
  const ordenadas = [...filtradas].sort((a, b) => {
    const va = valorColuna(a, ordem.col);
    const vb = valorColuna(b, ordem.col);
    const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR');
    return ordem.asc ? cmp : -cmp;
  });

  const ordenarPor = (col: Coluna) => setOrdem((o) => (o.col === col ? { col, asc: !o.asc } : { col, asc: true }));

  const Cabecalho: React.FC<{ col: Coluna; children: React.ReactNode; className?: string }> = ({ col, children, className = '' }) => (
    <th className={`px-3 py-3 text-left font-bold ${className}`}>
      <button
        type="button"
        onClick={() => ordenarPor(col)}
        className={`flex items-center gap-1 uppercase tracking-wider text-[10px] hover:text-neutral-900 ${
          ordem.col === col ? 'text-neutral-900' : 'text-neutral-400'
        }`}
      >
        {children}
        {ordem.col === col && (ordem.asc ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
      </button>
    </th>
  );

  const contagem = {
    all: linhas.length,
    onboarding: linhas.filter(({ c }) => !c.liberado).length,
    liberado: linhas.filter(({ c }) => c.liberado).length,
  };

  const botaoBriefing = (c: Client) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onAbrirBriefing(c.id);
      }}
      className="p-2 rounded-full text-neutral-400 hover:text-[#0025ff] hover:bg-neutral-100"
      title="Briefing"
      aria-label={`Briefing de ${c.nome_empresa}`}
    >
      <FileText className="w-4 h-4" />
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Filtro e visualização */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 bg-white border border-neutral-200 p-1 rounded-full">
          {(
            [
              ['all', 'Todos'],
              ['onboarding', 'Onboarding'],
              ['liberado', 'Liberados'],
            ] as const
          ).map(([id, nome]) => (
            <button
              key={id}
              onClick={() => setFiltro(id)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider transition-colors ${
                filtro === id ? 'bg-[#1d1d1b] text-white' : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {nome} <span className="opacity-60">{contagem[id]}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-white border border-neutral-200 p-1 rounded-full">
          {(
            [
              ['lista', 'Lista', List],
              ['kanban', 'Kanban', Columns3],
              ['galeria', 'Galeria', LayoutGrid],
            ] as const
          ).map(([id, nome, Icone]) => (
            <button
              key={id}
              onClick={() => setVisao(id)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 ${
                visao === id ? 'bg-[#cfd53f] text-[#1d1d1b]' : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <Icone className="w-3.5 h-3.5" />
              {nome}
            </button>
          ))}
        </div>
      </div>

      {ordenadas.length === 0 && (
        <div className="bg-white rounded-2xl border border-neutral-200 py-12 text-center text-sm text-neutral-400">Nenhum cliente aqui.</div>
      )}

      {/* LISTA (planilha) */}
      {visao === 'lista' && ordenadas.length > 0 && (
        <div className="bg-white rounded-2xl border border-neutral-200 overflow-x-auto">
          <table className="w-full text-sm min-w-[920px]">
            <thead className="border-b border-neutral-200 bg-neutral-50/60">
              <tr>
                <Cabecalho col="cliente" className="pl-5">Cliente</Cabecalho>
                <Cabecalho col="plano">Plano</Cabecalho>
                <Cabecalho col="briefing">Briefing</Cabecalho>
                <Cabecalho col="portal">Portal</Cabecalho>
                <Cabecalho col="vez">Vez</Cabecalho>
                <Cabecalho col="etapa">Etapa atual</Cabecalho>
                <Cabecalho col="onboarding">Onboarding</Cabecalho>
                <Cabecalho col="branding">Branding</Cabecalho>
                <Cabecalho col="docs">Docs</Cabecalho>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {ordenadas.map(({ c, r }) => (
                <tr key={c.id} onClick={() => onAbrirJornada(c.id)} className="hover:bg-neutral-50 cursor-pointer">
                  <td className="pl-5 pr-3 py-3">
                    <div className="font-bold text-neutral-900">{c.nome_empresa}</div>
                    <div className="text-[11px] text-neutral-400">@{c.usuario}</div>
                  </td>
                  <td className="px-3 py-3 text-neutral-700">
                    {ehAdmin && onAlterarCliente ? (
                      <SelectInline
                        rotulo={`Plano de ${c.nome_empresa}`}
                        value={c.plano || ''}
                        opcoes={PLANOS as Array<[string, string]>}
                        onChange={(v) => onAlterarCliente(c.id, { plano: v as Client['plano'] })}
                      />
                    ) : (
                      nomePlano(c.plano)
                    )}
                  </td>
                  <td className="px-3 py-3 text-neutral-700">
                    {ehAdmin && onAlterarCliente ? (
                      <SelectInline
                        rotulo={`Tipo de briefing de ${c.nome_empresa}`}
                        value={c.briefing_tipo === 'posicionamento' ? 'posicionamento' : 'redes'}
                        opcoes={[
                          ['redes', 'Redes'],
                          ['posicionamento', 'Posicionamento'],
                        ]}
                        onChange={(v) => onAlterarCliente(c.id, { briefing_tipo: v as Client['briefing_tipo'] })}
                      />
                    ) : (
                      nomeBriefing(c)
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {ehAdmin ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const msg = c.liberado
                            ? `Voltar ${c.nome_empresa} para o onboarding? As outras abas ficam bloqueadas para o cliente.`
                            : `Liberar todas as abas do portal para ${c.nome_empresa}?`;
                          if (window.confirm(msg)) onAlternarLiberado(c.id);
                        }}
                        title={c.liberado ? 'Clique para voltar ao onboarding' : 'Clique para liberar as abas'}
                        className="hover:opacity-80"
                      >
                        <ChipPortal liberado={c.liberado} />
                      </button>
                    ) : (
                      <ChipPortal liberado={c.liberado} />
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <ChipVez vez={r.vez} />
                  </td>
                  <td className="px-3 py-3 text-neutral-700">
                    {r.etapaAtual ? (
                      <div className="flex items-center gap-2">
                        <span>{r.etapaAtual}</span>
                        {onConcluirEtapa && r.etapaAtualId !== undefined && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onConcluirEtapa(r.etapaAtualId!);
                            }}
                            title={`Concluir "${r.etapaAtual}" (a próxima etapa entra em andamento)`}
                            aria-label={`Concluir ${r.etapaAtual}`}
                            className="shrink-0 w-6 h-6 rounded-full border border-neutral-300 text-neutral-400 hover:bg-[#1d1d1b] hover:border-[#1d1d1b] hover:text-[#cfd53f] flex items-center justify-center transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 w-36">
                    <div className="text-xs font-bold text-neutral-900 mb-1 tabular-nums">
                      {r.onboarding.feitas}/{r.onboarding.total}
                    </div>
                    <Barra valor={pct(r.onboarding)} />
                  </td>
                  <td className="px-3 py-3 w-36">
                    {r.branding.total ? (
                      <>
                        <div className="text-xs font-bold text-neutral-900 mb-1 tabular-nums">
                          {r.branding.feitas}/{r.branding.total}
                        </div>
                        <Barra valor={pct(r.branding)} cor="bg-[#0025ff]" />
                      </>
                    ) : (
                      <span className="text-neutral-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-neutral-700 tabular-nums">{r.arquivosDocs}</td>
                  <td className="px-3 py-3 pr-5">
                    <div className="flex items-center justify-end gap-1">
                      {botaoBriefing(c)}
                      <ArrowRight className="w-4 h-4 text-neutral-400" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* KANBAN (por vez) */}
      {visao === 'kanban' && ordenadas.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {(['cliente', 'vic', 'concluida'] as const).map((vez) => {
            const coluna = ordenadas.filter(({ r }) => r.vez === vez);
            return (
              <div key={vez} className="bg-neutral-100/70 rounded-2xl p-3 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <ChipVez vez={vez} />
                  <span className="text-xs font-bold text-neutral-400">{coluna.length}</span>
                </div>
                {coluna.map(({ c, r }) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onAbrirJornada(c.id)}
                    className="w-full text-left bg-white rounded-2xl border border-neutral-200 p-4 space-y-3 hover:border-[#1d1d1b] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-neutral-900 truncate">{c.nome_empresa}</div>
                        <div className="text-[11px] text-neutral-400">{nomePlano(c.plano)}</div>
                      </div>
                      <ChipPortal liberado={c.liberado} />
                    </div>
                    {r.etapaAtual && <div className="text-xs text-neutral-600">{r.etapaAtual}</div>}
                    <div>
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                        <span>Onboarding</span>
                        <span className="tabular-nums">
                          {r.onboarding.feitas}/{r.onboarding.total}
                        </span>
                      </div>
                      <Barra valor={pct(r.onboarding)} />
                    </div>
                  </button>
                ))}
                {coluna.length === 0 && <div className="text-xs text-neutral-400 text-center py-4">—</div>}
              </div>
            );
          })}
        </div>
      )}

      {/* GALERIA (cards) */}
      {visao === 'galeria' && ordenadas.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {ordenadas.map(({ c, r }) => (
            <div key={c.id} className="bg-white rounded-3xl border border-neutral-200 p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-neutral-400">
                    @{c.usuario} · {nomePlano(c.plano)} · {nomeBriefing(c)}
                  </div>
                  <h3 className="font-display uppercase tracking-tight text-xl text-neutral-900 mt-0.5 truncate">{c.nome_empresa}</h3>
                </div>
                <ChipPortal liberado={c.liberado} />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <ChipVez vez={r.vez} />
                {r.etapaAtual && <span className="text-xs text-neutral-600">{r.etapaAtual}</span>}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Onboarding</div>
                  <div className="text-sm font-bold text-neutral-900 tabular-nums my-1">
                    {r.onboarding.feitas}/{r.onboarding.total}
                  </div>
                  <Barra valor={pct(r.onboarding)} />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Branding</div>
                  {r.branding.total ? (
                    <>
                      <div className="text-sm font-bold text-neutral-900 tabular-nums my-1">
                        {r.branding.feitas}/{r.branding.total}
                      </div>
                      <Barra valor={pct(r.branding)} cor="bg-[#0025ff]" />
                    </>
                  ) : (
                    <div className="text-sm text-neutral-300 my-1">—</div>
                  )}
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Docs</div>
                  <div className="text-sm font-bold text-neutral-900 tabular-nums my-1">{r.arquivosDocs}</div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-neutral-100 mt-auto">
                {role === 'admin' ? (
                  <button
                    type="button"
                    onClick={() => onAlternarLiberado(c.id)}
                    className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 hover:text-neutral-900 flex items-center gap-1"
                  >
                    {!c.liberado && <Check className="w-3.5 h-3.5" />}
                    {c.liberado ? 'Voltar p/ onboarding' : 'Liberar abas'}
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1">
                  {botaoBriefing(c)}
                  <button
                    type="button"
                    onClick={() => onAbrirJornada(c.id)}
                    className="flex items-center gap-1 px-4 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-colors"
                  >
                    Jornada <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

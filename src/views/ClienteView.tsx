import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { VisualizadorArquivo, ArquivoVisualizavel } from '../components/VisualizadorArquivo';
import { BlocoRecolhivel } from '../components/BlocoRecolhivel';
import { WorkflowBar } from '../components/WorkflowBar';
import { EditarClienteModal } from '../components/EditarClienteModal';
import { CredencialCliente } from '../components/CredencialCliente';
import { etapasDoPlano } from '../data/jornadaCatalogo';
import {
  Task,
  NovaDemandaDefaults,
  FORMAT_LABELS,
  STATUS_META,
  STATUS_DO_CLIENTE,
  ORDEM_STATUS,
  estiloCardStatus,
  estaAtrasada,
  corTexto,
} from '../types';
import { formatarData, hojeLocal } from '../utils/datas';
import {
  ArrowLeft,
  Plus,
  CalendarDays,
  Compass,
  FileText,
  Pencil,
  ListTodo,
  StickyNote,
  BarChart3,
  Layers,
  History,
  Rocket,
  Users,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';

interface ClienteViewProps {
  clienteId: number;
  onTrocarCliente: (id: number) => void;
  onVoltar: () => void;
  onSelectTask: (task: Task) => void;
  onOpenNewTask: (defaults?: NovaDemandaDefaults) => void;
  onOpenBriefing: (clientId: number) => void;
  onVerCalendario: (clientId: number) => void;
  onNavigateTab: (tab: string) => void;
}

const PLANOS: Record<string, string> = {
  start: 'Start',
  thunder: 'Thunder',
  rocket: 'Rocket',
  branding: 'Branding',
  personalizado: 'Personalizado',
};

/** Tudo de um cliente numa tela só (agência). */
export const ClienteView: React.FC<ClienteViewProps> = ({
  clienteId,
  onTrocarCliente,
  onVoltar,
  onSelectTask,
  onOpenNewTask,
  onOpenBriefing,
  onVerCalendario,
  onNavigateTab,
}) => {
  const { role, visibleClients, visibleTasks, jornada, goals, notas, relatorios, calendarios, internalTasks, team, auditLogs } = useApp();
  const [editando, setEditando] = useState(false);
  const [vendo, setVendo] = useState<ArquivoVisualizavel | null>(null);
  const [editandoAcesso, setEditandoAcesso] = useState(false);
  const isAdmin = role === 'admin';
  const cliente = visibleClients.find((c) => c.id === clienteId);

  if (!cliente) {
    return (
      <div className="bg-white p-10 rounded-3xl border border-neutral-200 text-center space-y-3">
        <p className="text-sm text-neutral-500">Cliente não encontrado ou fora da sua carteira.</p>
        <button type="button" onClick={onVoltar} className="text-xs font-bold text-[#0025ff] hover:underline">
          Voltar para a lista de clientes
        </button>
      </div>
    );
  }

  const hoje = hojeLocal();
  const demandas = visibleTasks.filter((t) => t.cliente_id === cliente.id);
  const abertas = demandas.filter((t) => t.status !== 'concluido');
  const comCliente = abertas.filter((t) => STATUS_DO_CLIENTE.includes(t.status)).sort((a, b) => a.data.localeCompare(b.data));
  const atrasadas = abertas
    .filter((t) => estaAtrasada(t, hoje))
    .sort((a, b) => a.data.localeCompare(b.data));
  const proximas = abertas.filter((t) => t.data >= hoje).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 8);
  const triagem = demandas.filter((t) => t.origem === 'cliente' && t.status === 'tarefa');
  const porStatus = ORDEM_STATUS.map((s) => ({ s, n: demandas.filter((t) => t.status === s).length })).filter((x) => x.n > 0);

  // Jornada (só as etapas do plano)
  const doPlano = new Set(etapasDoPlano(cliente.plano).map((e) => `${e.sessao}/${e.passo}`));
  const etapas = jornada.filter((j) => j.cliente_id === cliente.id);
  const sessao = (nome: 'onboarding' | 'branding') => etapas.filter((j) => j.sessao === nome && doPlano.has(`${nome}/${j.passo}`));
  const onboarding = sessao('onboarding');
  const branding = sessao('branding');
  const docs = etapas.filter((j) => j.sessao === 'docs');
  const briefing = etapas.find((j) => j.passo === 'briefing');
  const etapaAtual = [...onboarding, ...branding].find((j) => j.status !== 'concluido');

  const metas = goals.filter((g) => g.cliente_id === cliente.id);
  const notasDele = notas.filter((n) => (n.cliente_ids || []).includes(cliente.id));
  const relatoriosDele = relatorios.filter((r) => r.cliente_id === cliente.id);
  const calendariosDele = calendarios.filter((c) => c.cliente_id === cliente.id);
  const internas = internalTasks.filter((it) => it.cliente_id === cliente.id && it.status !== 'concluida');
  const equipe = team.filter((m) => (m.clientes_ids || []).includes(cliente.id));
  const atividade = auditLogs.filter((l) => l.clientId === cliente.id).slice(0, 8);

  const LinhaDemanda: React.FC<{ t: Task }> = ({ t }) => {
    const meta = STATUS_META[t.status] || STATUS_META.tarefa;
    return (
      <button
        type="button"
        onClick={() => onSelectTask(t)}
        className="w-full text-left p-3 rounded-xl border border-neutral-200 hover:shadow-md transition-shadow flex items-center justify-between gap-3"
        style={estiloCardStatus(t.status)}
      >
        <span className="min-w-0">
          <span className="block text-xs font-bold text-neutral-900 truncate">{t.nome}</span>
          <span className="block text-[11px] text-neutral-500">{FORMAT_LABELS[t.formato]}</span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: meta.color, color: corTexto(meta.color) }}>
            {meta.label}
          </span>
          <span className="text-[11px] font-semibold text-neutral-600">{formatarData(t.data)}</span>
        </span>
      </button>
    );
  };

  const vazio = (texto: string) => <p className="text-xs text-neutral-400 italic">{texto}</p>;
  const bolinha = (status: string) =>
    status === 'concluido' ? 'bg-emerald-500' : status === 'andamento' ? 'bg-[#cfd53f]' : 'bg-neutral-300';

  return (
    <div className="space-y-6 pb-12">
      {/* Topo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onVoltar} className="flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-black">
          <ArrowLeft className="w-4 h-4" /> Clientes
        </button>
        <select
          value={cliente.id}
          onChange={(e) => onTrocarCliente(Number(e.target.value))}
          className="text-xs bg-white border border-neutral-300 rounded-xl px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
          aria-label="Trocar de cliente"
        >
          {visibleClients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome_empresa}
            </option>
          ))}
        </select>
      </div>

      <section className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span className="text-neutral-400">@{cliente.usuario}</span>
              <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-200">
                {cliente.plano ? `Plano ${PLANOS[cliente.plano] || cliente.plano}` : 'Sem plano'}
              </span>
              {cliente.briefing_tipo && (
                <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-200">
                  {cliente.briefing_tipo === 'posicionamento' ? 'Posicionamento de Marca' : 'Gestão de Redes'}
                </span>
              )}
              {!cliente.liberado && <span className="px-2 py-0.5 rounded-full bg-[#ba327f] text-white">Em onboarding</span>}
              {cliente.ativo === false && <span className="px-2 py-0.5 rounded-full bg-rose-700 text-white">Acesso desativado</span>}
            </div>
            <h1 className="font-display text-4xl sm:text-6xl uppercase tracking-tight leading-none break-words">{cliente.nome_empresa}</h1>
            <p className="text-xs text-neutral-400">
              {cliente.contato && <span>Contato: {cliente.contato} · </span>}
              {equipe.length > 0 ? (
                <span>
                  <Users className="inline w-3.5 h-3.5 -mt-0.5" /> {equipe.map((m) => m.nome).join(', ')}
                </span>
              ) : isAdmin ? (
                <span>Sem pessoa da equipe vinculada</span>
              ) : null}
              {etapaAtual && <span> · Jornada: {etapaAtual.titulo}</span>}
            </p>
            {isAdmin && (
              <div className="text-neutral-900 pt-1 max-w-fit">
                <CredencialCliente
                  client={cliente}
                  onDefinirSenha={() => {
                    setEditandoAcesso(true);
                    setEditando(true);
                  }}
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onOpenNewTask({ cliente_id: cliente.id })}
                className="flex items-center gap-1.5 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-bold text-xs uppercase px-4 py-2.5 rounded-full"
              >
                <Plus className="w-4 h-4" /> Nova demanda
              </button>
            )}
            <button
              type="button"
              onClick={() => onVerCalendario(cliente.id)}
              className="flex items-center gap-1.5 bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 font-bold text-xs uppercase px-4 py-2.5 rounded-full"
            >
              <CalendarDays className="w-4 h-4" /> Calendário
            </button>
            <button
              type="button"
              onClick={() => onOpenBriefing(cliente.id)}
              className="flex items-center gap-1.5 bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 font-bold text-xs uppercase px-4 py-2.5 rounded-full"
            >
              <FileText className="w-4 h-4" /> Briefing
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditando(true)}
                className="flex items-center gap-1.5 bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 font-bold text-xs uppercase px-4 py-2.5 rounded-full"
              >
                <Pencil className="w-4 h-4" /> Editar
              </button>
            )}
          </div>
        </div>

        {/* Números */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
          {[
            ['Em aberto', abertas.length, ''],
            ['Com o cliente', comCliente.length, comCliente.length ? 'text-[#cfd53f]' : ''],
            ['Atrasadas', atrasadas.length, atrasadas.length ? 'text-[#e8652b]' : ''],
            ['Pedidos na triagem', triagem.length, triagem.length ? 'text-[#ff7fc4]' : ''],
            ['Concluídas', demandas.length - abertas.length, ''],
          ].map(([rot, n, cor]) => (
            <div key={rot as string} className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3">
              <div className={`font-display text-2xl leading-none ${cor}`}>{n as number}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 mt-1">{rot as string}</div>
            </div>
          ))}
        </div>
      </section>

      <WorkflowBar client={cliente} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <BlocoRecolhivel
            id="cli-comcliente"
            icone={<Rocket className="w-4 h-4 text-[#ba327f] shrink-0" />}
            titulo="Com o cliente"
            subtitulo="Esperando aprovação dele."
            contador={comCliente.length}
          >
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">{comCliente.length ? comCliente.map((t) => <LinhaDemanda key={t.id} t={t} />) : vazio('Nada esperando o cliente.')}</div>
          </BlocoRecolhivel>

          {atrasadas.length > 0 && (
            <BlocoRecolhivel id="cli-atrasadas" titulo="Atrasadas" subtitulo="Data já passou e dependem da agência (não conta ideias, triagem nem o que espera o cliente)." contador={atrasadas.length}>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {atrasadas.map((t) => (
                  <LinhaDemanda key={t.id} t={t} />
                ))}
              </div>
            </BlocoRecolhivel>
          )}

          <BlocoRecolhivel
            id="cli-proximas"
            icone={<CalendarDays className="w-4 h-4 text-[#0025ff] shrink-0" />}
            titulo="Próximas publicações"
            acoes={
              <button type="button" onClick={() => onVerCalendario(cliente.id)} className="text-xs font-bold text-[#0025ff] hover:underline">
                Calendário →
              </button>
            }
          >
            <div className="space-y-2">{proximas.length ? proximas.map((t) => <LinhaDemanda key={t.id} t={t} />) : vazio('Nenhuma publicação futura.')}</div>
          </BlocoRecolhivel>

          {triagem.length > 0 && (
            <BlocoRecolhivel id="cli-triagem" titulo="Pedidos do cliente na triagem" contador={triagem.length}>
              <div className="space-y-2">
                {triagem.map((t) => (
                  <LinhaDemanda key={t.id} t={t} />
                ))}
              </div>
            </BlocoRecolhivel>
          )}

          <BlocoRecolhivel
            id="cli-jornada"
            icone={<Compass className="w-4 h-4 text-[#0025ff] shrink-0" />}
            titulo="Jornada"
            subtitulo={briefing ? `Briefing: ${briefing.status === 'concluido' ? 'concluído' : briefing.status === 'andamento' ? 'em andamento' : 'pendente'}` : undefined}
            acoes={
              <button type="button" onClick={() => onNavigateTab('jornada')} className="text-xs font-bold text-[#0025ff] hover:underline">
                Abrir →
              </button>
            }
          >
            <div className="space-y-4">
              {([
                ['Onboarding', onboarding],
                ['Branding', branding],
              ] as const).map(([nome, lista]) =>
                lista.length === 0 ? null : (
                  <div key={nome} className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      <span>{nome}</span>
                      <span>
                        {lista.filter((j) => j.status === 'concluido').length}/{lista.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {lista.map((j) => (
                        <span key={j.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-50 border border-neutral-200 text-[11px] text-neutral-700">
                          <span className={`w-2 h-2 rounded-full ${bolinha(j.status)}`} />
                          {j.titulo}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              )}
              {docs.some((d) => d.arquivos.length || d.link) && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Documentos</div>
                  {docs.flatMap((d) => d.arquivos.map((a) => ({ a, d }))).slice(0, 8).map(({ a, d }) => (
                    <a
                      key={`${d.id}-${a.id || a.nome}`}
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      download={a.url?.startsWith('data:') ? a.nome : undefined} onClick={(e) => { if (a.url?.startsWith('data:')) { e.preventDefault(); setVendo(a); } }}
                      className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 hover:text-[#0025ff]"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{a.nome}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </BlocoRecolhivel>

          <BlocoRecolhivel id="cli-status" icone={<Layers className="w-4 h-4 text-[#0025ff] shrink-0" />} titulo="Demandas por status">
            {porStatus.length === 0 ? (
              vazio('Nenhuma demanda ainda.')
            ) : (
              <div className="flex flex-wrap gap-2">
                {porStatus.map(({ s, n }) => (
                  <span
                    key={s}
                    className="px-3 py-1.5 rounded-full text-xs font-bold"
                    style={{ backgroundColor: STATUS_META[s].color, color: corTexto(STATUS_META[s].color) }}
                  >
                    {STATUS_META[s].label}: {n}
                  </span>
                ))}
              </div>
            )}
          </BlocoRecolhivel>
        </div>

        <div className="space-y-6">
          <BlocoRecolhivel
            id="cli-metas"
            icone={<ListTodo className="w-4 h-4 text-[#ba327f] shrink-0" />}
            titulo="Metas"
            contador={metas.filter((g) => !g.feito).length}
          >
            <div className="space-y-1.5">
              {metas.length === 0
                ? vazio('Nenhuma meta.')
                : metas.map((g) => (
                    <div key={g.id} className={`flex items-start gap-2 text-xs ${g.feito ? 'text-neutral-400 line-through' : 'text-neutral-800'}`}>
                      {g.feito ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" /> : <span className="w-3.5 h-3.5 rounded border border-neutral-400 shrink-0 mt-0.5" />}
                      <span>{g.texto}</span>
                    </div>
                  ))}
            </div>
          </BlocoRecolhivel>

          {(isAdmin || notasDele.length > 0) && (
            <BlocoRecolhivel id="cli-notas" icone={<StickyNote className="w-4 h-4 text-[#ba327f] shrink-0" />} titulo="Notas enviadas" contador={notasDele.length}>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {notasDele.length === 0
                  ? vazio('Nenhuma nota para este cliente.')
                  : notasDele.slice(0, 10).map((n) => (
                      <div key={n.id} className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
                        <div className="text-[10px] text-neutral-500">
                          <strong className="text-neutral-700">{n.autor_nome}</strong> · {formatarData(n.criado_em)}
                        </div>
                        <p className="text-neutral-800 whitespace-pre-line mt-0.5">{n.texto}</p>
                      </div>
                    ))}
              </div>
            </BlocoRecolhivel>
          )}

          <BlocoRecolhivel id="cli-relatorios" icone={<BarChart3 className="w-4 h-4 text-[#0025ff] shrink-0" />} titulo="Relatórios" contador={relatoriosDele.length}>
            <div className="space-y-1.5">
              {relatoriosDele.length === 0
                ? vazio('Nenhum relatório publicado.')
                : relatoriosDele.slice(0, 8).map((r) => (
                    <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 text-xs font-semibold text-neutral-800 hover:text-[#0025ff]">
                      <span className="truncate">{r.titulo}</span>
                      <span className="text-[10px] text-neutral-400 shrink-0">{r.mes.split('-').reverse().join('/')}</span>
                    </a>
                  ))}
            </div>
          </BlocoRecolhivel>

          {calendariosDele.length > 0 && (
            <BlocoRecolhivel id="cli-calendarios" icone={<CalendarDays className="w-4 h-4 text-[#0025ff] shrink-0" />} titulo="Calendários">
              <div className="flex flex-wrap gap-1.5">
                {calendariosDele.map((c) => (
                  <span key={c.id} className="px-3 py-1 rounded-full text-xs font-bold border border-neutral-300 text-neutral-700">
                    {c.nome} <small className="opacity-60">{abertas.filter((t) => (t.calendarios || []).includes(c.id)).length}</small>
                  </span>
                ))}
              </div>
            </BlocoRecolhivel>
          )}

          {role !== 'cliente' && (
            <BlocoRecolhivel id="cli-internas" icone={<Layers className="w-4 h-4 text-[#0025ff] shrink-0" />} titulo="Demandas internas" contador={internas.length}>
              <div className="space-y-1.5">
                {internas.length === 0
                  ? vazio('Nenhuma demanda interna em aberto.')
                  : internas.map((it) => (
                      <div key={it.id} className="text-xs flex items-center justify-between gap-2">
                        <span className="truncate text-neutral-800">{it.titulo}</span>
                        <span className="text-[10px] text-neutral-400 shrink-0">
                          {[team.find((m) => m.id === it.equipe_id)?.nome, it.prazo && formatarData(it.prazo)].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                    ))}
              </div>
            </BlocoRecolhivel>
          )}

          <BlocoRecolhivel id="cli-atividade" icone={<History className="w-4 h-4 text-[#ba327f] shrink-0" />} titulo="Atividade recente">
            <div className="space-y-2">
              {atividade.length === 0
                ? vazio('Nada registrado ainda.')
                : atividade.map((l) => (
                    <div key={l.id} className="text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-neutral-800 truncate">{l.actionLabel}</span>
                        <span className="text-[10px] text-neutral-400 shrink-0">{formatarData(l.timestamp)}</span>
                      </div>
                      <p className="text-[11px] text-neutral-500 line-clamp-2">{l.description}</p>
                    </div>
                  ))}
            </div>
          </BlocoRecolhivel>
        </div>
      </div>

      {editando && (
        <EditarClienteModal
          client={cliente}
          abrirAcesso={editandoAcesso}
          onClose={() => {
            setEditando(false);
            setEditandoAcesso(false);
          }}
        />
      )}
      {vendo && <VisualizadorArquivo arquivo={vendo} onClose={() => setVendo(null)} />}
    </div>
  );
};

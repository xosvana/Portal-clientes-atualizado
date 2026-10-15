import React, { useState } from 'react';
import { formatarData, hojeLocal } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { TaskFormat, Task, FORMAT_LABELS, STATUS_META, UploadedAttachment, corTexto } from '../types';
import { FileUploader } from '../components/FileUploader';
import {
  FileSpreadsheet,
  Plus,
  Send,
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Layers,
  ArrowRight,
  Lock,
  Sparkles,
  Paperclip,
  Download,
} from 'lucide-react';

interface RequestsViewProps {
  onSelectTask: (task: Task) => void;
}

export const RequestsView: React.FC<RequestsViewProps> = ({ onSelectTask }) => {
  const {
    role,
    activeClientId,
    currentClient,
    clients,
    tasks,
    createClientRequest,
    updateTaskStatus,
    currentTeamMember,
  } = useApp();

  const [nome, setNome] = useState('');
  const [formato, setFormato] = useState<TaskFormat>('post');
  const [descricao, setDescricao] = useState('');
  const [previsaoEntrega, setPrevisaoEntrega] = useState('');
  // Quantos anexos quiser: imagens vão à parte (sem limite); documentos ficam no pedido.
  const [imagens, setImagens] = useState<{ nome: string; url: string }[]>([]);
  const [documentos, setDocumentos] = useState<UploadedAttachment[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filter requests with strict hierarchy isolation
  const requests = tasks.filter((t) => {
    if (role === 'cliente') {
      return t.cliente_id === activeClientId && t.origem === 'cliente';
    }
    if (role === 'equipe') {
      return (
        currentTeamMember?.clientes_ids.includes(t.cliente_id) &&
        (t.origem === 'cliente' || t.status === 'tarefa')
      );
    }
    // For admin: all client requests or items in status 'tarefa'
    return t.origem === 'cliente' || t.status === 'tarefa';
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !descricao.trim()) return;

    createClientRequest({
      clientId: activeClientId,
      nome,
      formato,
      descricao,
      previsao_entrega: previsaoEntrega || undefined,
      imagens: imagens.map((i) => i.url),
      arquivos: documentos,
    });

    setNome('');
    setDescricao('');
    setPrevisaoEntrega('');
    setImagens([]);
    setDocumentos([]);
    setSuccessMessage('Solicitação enviada com sucesso! Ela entrou na fila de triagem da agência.');
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Banner */}
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg">
        <span className="text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest">
          Demandas Extras & Briefings
        </span>
        <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
          Central de <span className="text-[#cfd53f]">Solicitações</span>
        </h1>
        <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-xl">
          {role === 'cliente'
            ? 'Precisa de um post extra, cobertura de evento ou campanha especial? Envie aqui e acompanhe o status em tempo real.'
            : 'Fila de pedidos e demandas extras enviadas pelos clientes para triagem e planejamento no calendário.'}
        </p>
      </div>

      {/* Client Request Form (Only if liberated from onboarding) */}
      {role === 'cliente' && !currentClient?.liberado && (
        <section className="bg-amber-50/80 border-2 border-amber-300 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6 text-amber-800" />
            </div>
            <div className="space-y-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-200 text-amber-900 inline-block">
                Fase de Onboarding · Solicitações Bloqueadas
              </span>
              <h2 className="text-xl sm:text-2xl font-display text-amber-950 uppercase tracking-tight">
                Clientes em onboarding não podem fazer solicitações
              </h2>
              <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed max-w-3xl">
                Sua empresa está atualmente na fase inicial de <strong>Onboarding & Alinhamento Estratégico</strong>. 
                Neste momento, o foco essencial é o preenchimento do <strong>Briefing de Marca</strong> para que a equipe <strong>VIC Brands</strong> possa estruturar seu diagnóstico, pesquisa de mercado e direcionamento visual.
              </p>
              <p className="text-xs text-amber-800 font-medium">
                Assim que a jornada de onboarding for concluída e validada, a agência liberará a aba de solicitações e você poderá pedir novos posts, campanhas e pautas extras diretamente por aqui.
              </p>
            </div>
          </div>
        </section>
      )}

      {role === 'cliente' && currentClient?.liberado && (
        <section className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
          <div className="border-b border-neutral-100 pb-3">
            <h2 className="text-lg font-display text-neutral-900 uppercase">
              + Nova Solicitação para a VIC Brands
            </h2>
            <p className="text-xs text-neutral-500">
              Ao enviar, um card de triagem é adicionado automaticamente na pauta da agência.
            </p>
          </div>

          {successMessage && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {successMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Nome ou Assunto da Demanda *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Anúncio do Horário Especial de Feriado"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Formato Desejado
                </label>
                <select
                  value={formato}
                  onChange={(e) => setFormato(e.target.value as TaskFormat)}
                  className="w-full text-xs font-semibold bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2.5 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                >
                  {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Descrição Detalhada / Informações Importantes *
              </label>
              <textarea
                rows={4}
                required
                placeholder="Explique o que precisa ser comunicado, datas, fotos que você tem ou orientações específicas..."
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Previsão de Entrega Desejada (Opcional)
                </label>
                <input
                  type="date"
                  value={previsaoEntrega}
                  onChange={(e) => setPrevisaoEntrega(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              {/* Anexo de Arquivo ou Referência */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Anexo de Referência / Briefing (Opcional)
                </label>
                {imagens.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {imagens.map((img, i) => (
                      <span key={i} className="relative">
                        <img src={img.url} alt={img.nome} title={img.nome} className="h-14 w-14 object-cover rounded-lg border border-neutral-300" />
                        <button
                          type="button"
                          onClick={() => setImagens((l) => l.filter((_, j) => j !== i))}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] leading-none flex items-center justify-center"
                          title="Remover esta imagem"
                          aria-label={`Remover ${img.nome}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {documentos.map((d, i) => (
                  <div key={d.id} className="flex items-center justify-between p-2 mb-1.5 bg-neutral-100 border border-neutral-300 rounded-xl">
                    <div className="flex items-center gap-1.5 truncate">
                      <Paperclip className="w-3.5 h-3.5 text-[#0025ff] shrink-0" />
                      <span className="text-xs font-bold text-neutral-800 truncate">{d.nome}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDocumentos((l) => l.filter((_, j) => j !== i))}
                      className="text-[11px] font-bold text-rose-500 hover:underline shrink-0 ml-2"
                    >
                      Remover
                    </button>
                  </div>
                ))}
                <FileUploader
                  compact
                  multiple
                  label=""
                  helperText="Fotos ou docs"
                  buttonText={imagens.length || documentos.length ? 'Anexar mais' : 'Anexar Arquivos ou Fotos'}
                  onFileUploaded={(f) => {
                    if (f.url.startsWith('data:image/')) {
                      setImagens((l) => [...l, { nome: f.nome, url: f.url }]);
                    } else {
                      setDocumentos((l) => [
                        ...l,
                        {
                          id: `att_${crypto.randomUUID()}`,
                          nome: f.nome,
                          url: f.url,
                          tamanho: f.tamanho,
                          tipo_mime: f.tipo_mime,
                          criado_em: hojeLocal(),
                        },
                      ]);
                    }
                  }}
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="flex items-center gap-2 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-transform hover:-translate-y-0.5 shadow-md"
              >
                <Send className="w-3.5 h-3.5" />
                Enviar Solicitação
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Requests History & Triage List */}
      <section className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div>
            <h2 className="text-lg font-display text-neutral-900 uppercase">
              {role === 'cliente' ? 'Histórico de Solicitações' : 'Fila de Triagem de Solicitações'}
            </h2>
            <p className="text-xs text-neutral-500">
              {role === 'cliente'
                ? 'Acompanhe quando seu pedido entra em produção e em qual etapa ele está.'
                : 'Demandas enviadas pelos clientes aguardando direcionamento para a equipe.'}
            </p>
          </div>
          <span className="text-xs font-bold text-neutral-400">
            {requests.length} {requests.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {requests.length === 0 ? (
          <div className="text-center py-10 text-neutral-400 text-xs">
            Nenhuma solicitação registrada até o momento.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const client = clients.find((c) => c.id === req.cliente_id);
              const statusInfo = STATUS_META[req.status] || STATUS_META.tarefa;
              const isTriage = req.status === 'tarefa';

              return (
                <div
                  key={req.id}
                  onClick={() => onSelectTask(req)}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                    isTriage
                      ? 'bg-pink-50/50 border-pink-200 hover:border-pink-300'
                      : 'bg-neutral-50 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-neutral-600 truncate">
                        {client?.nome_empresa}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-200 text-neutral-800">
                        {FORMAT_LABELS[req.formato]}
                      </span>
                      {isTriage && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#ba327f] text-white">
                          Em Triagem
                        </span>
                      )}
                      {req.arquivos && req.arquivos.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-sky-100 text-sky-800 flex items-center gap-1">
                          <Paperclip className="w-3 h-3" />
                          {req.arquivos.length} {req.arquivos.length === 1 ? 'anexo' : 'anexos'}
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-sm text-neutral-900 truncate">{req.nome}</h4>
                    {req.descricao && (
                      <p className="text-xs text-neutral-500 line-clamp-1">{req.descricao}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                    {req.previsao_entrega && (
                      <span className="text-[11px] text-neutral-500 font-medium">
                        Prazo pedido: <strong>{formatarData(req.previsao_entrega)}</strong>
                      </span>
                    )}

                    <span
                      className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider"
                      style={{ backgroundColor: statusInfo.color, color: corTexto(statusInfo.color) }}
                    >
                      {statusInfo.label}
                    </span>

                    {/* Staff quick triage action button */}
                    {role !== 'cliente' && isTriage && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateTaskStatus(req.id, 'copy');
                        }}
                        className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-3 py-1 rounded-full text-xs font-bold uppercase transition-colors"
                        title="Iniciar produção (mover para Copy)"
                      >
                        Iniciar Copy →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

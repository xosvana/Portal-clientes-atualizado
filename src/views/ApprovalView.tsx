import React, { useState } from 'react';
import { formatarData } from '../utils/datas';
import { useApp } from '../context/AppContext';
import { Task, FORMAT_LABELS, estiloCardStatus } from '../types';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  MessageSquare,
  Sparkles,
  ChevronRight,
  Clock,
  Layers,
  ArrowRight,
  Check,
} from 'lucide-react';

interface ApprovalViewProps {
  onSelectTask: (task: Task) => void;
}

export const ApprovalView: React.FC<ApprovalViewProps> = ({ onSelectTask }) => {
  const { role, activeClientId, tasks, clients, approveTask, rejectTask, currentTeamMember } = useApp();

  const [activeFeedbackTaskId, setActiveFeedbackTaskId] = useState<number | null>(null);
  // 'ajustes' = pedir ajustes; 'reprovar' = reprovar (mesma volta para correção, registrada como reprovação)
  const [feedbackTipo, setFeedbackTipo] = useState<'ajustes' | 'reprovar'>('ajustes');
  const [feedbackText, setFeedbackText] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filter tasks in approval with strict user hierarchy
  const relevantTasks = tasks.filter((t) => {
    if (role === 'cliente') {
      return t.cliente_id === activeClientId;
    }
    if (role === 'equipe') {
      return currentTeamMember?.clientes_ids.includes(t.cliente_id);
    }
    return true;
  });

  const copyApprovals = relevantTasks.filter((t) => t.status === 'aprovacao_copy');
  const finalApprovals = relevantTasks.filter((t) => t.status === 'aprovacao_final');

  // Recently approved or in correction for history
  const recentHistory = relevantTasks.filter((t) =>
    ['design', 'correcao_copy', 'programar', 'correcao_design', 'programado'].includes(t.status)
  ).slice(0, 4);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleApprove = (taskId: number, taskName: string, isCopy: boolean) => {
    approveTask(taskId);
    showToast(
      isCopy
        ? `✔ "${taskName}" aprovado! Movido para Design.`
        : `✔ "${taskName}" aprovado! Movido para Programação.`
    );
  };

  const handleRejectSubmit = (taskId: number, taskName: string, isCopy: boolean) => {
    if (!feedbackText.trim()) return;
    rejectTask(taskId, feedbackText, feedbackTipo);
    setActiveFeedbackTaskId(null);
    setFeedbackText('');
    showToast(
      isCopy
        ? ` "${taskName}" (movido para Correção Copy).`
        : ` "${taskName}" (movido para Correção Design).`
    );
  };

  const renderApprovalCard = (task: Task, isCopy: boolean) => {
    const client = clients.find((c) => c.id === task.cliente_id);
    const hasSlides = task.slides && task.slides.length > 0;
    const isFeedbackOpen = activeFeedbackTaskId === task.id;

    return (
      <div
        key={task.id}
        style={{ ...estiloCardStatus(task.status, 'toda'), borderWidth: 2 }}
        className="rounded-3xl border-2 overflow-hidden shadow-sm hover:border-[#cfd53f] transition-all space-y-4"
      >
        {/* Card Header */}
        <div className="bg-white/40 px-6 py-4 border-b border-black/5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-xs uppercase tracking-wider text-neutral-500">
              {client?.nome_empresa}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#1d1d1b] text-white">
              {FORMAT_LABELS[task.formato]}
            </span>
          </div>
          <span className="text-xs font-semibold text-neutral-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
            Publicação: {formatarData(task.data)}
          </span>
        </div>

        {/* Card Content Area */}
        <div className="px-6 space-y-4">
          <div>
            <h3
              onClick={() => onSelectTask(task)}
              className="text-lg font-display text-neutral-900 tracking-tight cursor-pointer hover:text-[#0025ff] transition-colors"
            >
              {task.nome}
            </h3>
            {task.objetivo && (
              <p className="text-xs text-neutral-500 mt-1">
                <strong>Objetivo:</strong> {task.objetivo}
              </p>
            )}
          </div>

          {/* Slides / Visual Art Display */}
          {hasSlides && (
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Visual da Demanda ({task.slides.length} lâminas)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {task.slides.map((s, idx) => (
                  <div
                    key={s.id}
                    className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-2 flex flex-col justify-between"
                  >
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-700 w-fit">
                      Lâmina #{idx + 1}
                    </span>

                    {s.imagem ? (
                      <div className="aspect-square rounded-xl overflow-hidden bg-neutral-900 border border-neutral-200">
                        <img
                          src={s.imagem}
                          alt={`Lâmina ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-video rounded-xl bg-neutral-100 flex items-center justify-center text-[11px] text-neutral-400 font-medium">
                        Texto na tela
                      </div>
                    )}

                    {s.texto && (
                      <p className="text-xs text-neutral-800 leading-snug">{s.texto}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Legenda (Copy do post) */}
          {task.legenda && (
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Legenda Sugerida (Copy)
              </span>
              <p className="text-xs text-neutral-800 whitespace-pre-wrap leading-relaxed">
                {task.legenda}
              </p>
            </div>
          )}

          {/* Drive Link */}
          {task.link_drive && (
            <div className="pt-1">
              <a
                href={task.link_drive}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0025ff] hover:underline"
              >
                Abrir arquivos brutos no Google Drive
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Inline Feedback Box for Adjustments */}
          {isFeedbackOpen && (
            <div className="p-4 bg-orange-50 border border-orange-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-orange-900">
                <span>{feedbackTipo === 'reprovar' ? 'Por que o conteúdo foi reprovado?' : 'Descreva os ajustes necessários:'}</span>
                <button
                  onClick={() => setActiveFeedbackTaskId(null)}
                  className="text-neutral-400 hover:text-black text-xs"
                >
                  Cancelar
                </button>
              </div>
              <textarea
                rows={3}
                required
                placeholder="Ex: Por favor trocar a chamada da lâmina 2 para dar mais destaque ao preço promocional..."
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                className="w-full text-xs p-3 bg-white border border-orange-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#e8652b]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleRejectSubmit(task.id, task.nome, isCopy)}
                  className="bg-[#e8652b] text-white hover:bg-orange-700 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  {feedbackTipo === 'reprovar' ? 'Confirmar Reprovação' : 'Enviar Pedido de Ajustes'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Card Footer: Action Buttons */}
        <div className="px-6 py-4 bg-white/40 border-t border-black/5 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => onSelectTask(task)}
            className="text-xs font-bold text-neutral-500 hover:text-black uppercase tracking-wider"
          >
            Abrir Detalhes / Comentários
          </button>

          {/* Quem aprova é o cliente: a agência e a equipe só acompanham. */}
          {role !== 'cliente' ? (
            <span className="text-xs font-bold text-neutral-500 bg-white border border-neutral-200 px-3 py-1.5 rounded-full">
              ⏳ Aguardando o cliente
            </span>
          ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                const abrir = !(isFeedbackOpen && feedbackTipo === 'reprovar');
                setActiveFeedbackTaskId(abrir ? task.id : null);
                setFeedbackTipo('reprovar');
                setFeedbackText('');
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider border-2 border-rose-600 bg-white hover:bg-rose-50 text-rose-700 transition-colors"
            >
              ✖ Reprovar
            </button>

            <button
              onClick={() => {
                const abrir = !(isFeedbackOpen && feedbackTipo === 'ajustes');
                setActiveFeedbackTaskId(abrir ? task.id : null);
                setFeedbackTipo('ajustes');
                setFeedbackText('');
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider border-2 border-neutral-900 bg-white hover:bg-neutral-100 text-neutral-900 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              ✎ Pedir Ajustes
            </button>

            <button
              onClick={() => handleApprove(task.id, task.nome, isCopy)}
              className="flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider bg-[#cfd53f] hover:bg-[#e2e28e] text-[#1d1d1b] transition-transform hover:-translate-y-0.5 shadow-sm"
            >
              <Check className="w-4 h-4" />
              ✔ Aprovar Conteúdo
            </button>
          </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1d1d1b] text-white px-5 py-3 rounded-2xl shadow-2xl border border-[#cfd53f] flex items-center gap-2 text-xs font-bold animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-[#cfd53f]" />
          {toastMessage}
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg">
        <span className="text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest">
          Painel de Validação
        </span>
        <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
          Central de <span className="text-[#cfd53f]">Aprovações</span>
        </h1>
        <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-xl">
          {role === 'cliente'
            ? 'Revise e valide copys e peças finais. Ao aprovar, a demanda avança automaticamente para a próxima fase do fluxo de produção.'
            : 'Acompanhe o que está com o cliente para aprovação. Quem aprova, pede ajustes ou reprova é o cliente.'}
        </p>
      </div>

      {/* Section 1: Aprovação Copy */}
      <section className="space-y-4">
        <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#e0a800]" />
              <h2 className="text-xl font-display text-neutral-900 uppercase tracking-tight">
                1. Aprovação Copy ({copyApprovals.length})
              </h2>
            </div>
            <p className="text-xs text-neutral-500">
              Textos, roteiros e direcionamento antes da criação das artes.
            </p>
          </div>
          {copyApprovals.length > 0 && (
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e0a800]/20 text-[#9c7500]">
              {copyApprovals.length} {role === 'cliente' ? 'aguardando você' : 'com o cliente'}
            </span>
          )}
        </div>

        {copyApprovals.length === 0 ? (
          <div className="bg-white p-8 rounded-3xl border border-neutral-200 text-center text-neutral-500 text-xs font-medium space-y-1">
            <CheckCircle2 className="w-8 h-8 text-[#3e8e41] mx-auto mb-2" />
            <p className="font-bold text-neutral-700">Tudo limpo em Aprovação Copy!</p>
            <p>Nenhuma copy aguardando revisão no momento.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {copyApprovals.map((task) => renderApprovalCard(task, true))}
          </div>
        )}
      </section>

      {/* Section 2: Aprovação Final */}
      <section className="space-y-4 pt-4">
        <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#c9b400]" />
              <h2 className="text-xl font-display text-neutral-900 uppercase tracking-tight">
                2. Aprovação Final ({finalApprovals.length})
              </h2>
            </div>
            <p className="text-xs text-neutral-500">
              Artes prontas com design definitivo e legenda para liberação da programação.
            </p>
          </div>
          {finalApprovals.length > 0 && (
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#c9b400]/20 text-[#857700]">
              {finalApprovals.length} {role === 'cliente' ? 'aguardando você' : 'com o cliente'}
            </span>
          )}
        </div>

        {finalApprovals.length === 0 ? (
          <div className="bg-white p-8 rounded-3xl border border-neutral-200 text-center text-neutral-500 text-xs font-medium space-y-1">
            <CheckCircle2 className="w-8 h-8 text-[#3e8e41] mx-auto mb-2" />
            <p className="font-bold text-neutral-700">Tudo limpo em Aprovação Final!</p>
            <p>Nenhuma arte aguardando validação final.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {finalApprovals.map((task) => renderApprovalCard(task, false))}
          </div>
        )}
      </section>

      {/* Recent Activity / Validated items */}
      {recentHistory.length > 0 && (
        <section className="space-y-3 pt-6 border-t border-neutral-200">
          <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-400">
            Itens Validados Recentemente
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentHistory.map((t) => (
              <div
                key={t.id}
                onClick={() => onSelectTask(t)}
                className="p-3 bg-white rounded-2xl border border-neutral-200 hover:border-neutral-300 text-xs transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-neutral-400">{formatarData(t.data)}</span>
                  <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">
                    {t.status}
                  </span>
                </div>
                <div className="font-bold text-neutral-900 truncate">{t.nome}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Client, JornadaStep, UserRole } from '../types';
import {
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  FileCheck,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Send,
} from 'lucide-react';

interface OnboardingAlertBannerProps {
  client: Client;
  steps: JornadaStep[];
  role: UserRole;
  onOpenBriefing: () => void;
  onToggleLiberado?: () => void;
}

export const OnboardingAlertBanner: React.FC<OnboardingAlertBannerProps> = ({
  client,
  steps,
  role,
  onOpenBriefing,
  onToggleLiberado,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  // If already liberated, show a compact success badge
  if (client.liberado) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Unlock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                Portal Totalmente Desbloqueado
              </span>
              <span className="text-xs text-emerald-800 font-semibold">
                Esteira de Produção Ativa
              </span>
            </div>
            <p className="text-xs text-neutral-600 mt-0.5">
              Todas as abas (Solicitações extras, Calendário Editorial, Aprovações e Dashboard) estão liberadas para <strong>{client.nome_empresa}</strong>.
            </p>
          </div>
        </div>

        {role === 'admin' && onToggleLiberado && (
          <button
            type="button"
            onClick={onToggleLiberado}
            className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 hover:text-neutral-800 bg-white hover:bg-neutral-100 px-3 py-1.5 rounded-xl border border-neutral-200 transition-colors shrink-0"
          >
            Bloquear p/ Onboarding
          </button>
        )}
      </div>
    );
  }

  // --- CLIENT IS IN ONBOARDING (liberado === false) ---
  const briefingStep = steps.find((s) => s.passo === 'briefing');
  const diagnosticoStep = steps.find((s) => s.passo === 'diagnostico');
  const pesquisaStep = steps.find((s) => s.passo === 'pesquisa' || s.passo === 'benchmark');
  const keyVisualStep = steps.find((s) => s.passo === 'keyvisual' || s.passo === 'direcionamento');

  const isBriefingDone = briefingStep?.status === 'concluido';
  const isDiagnosticoDone = diagnosticoStep?.status === 'concluido';
  const isPesquisaDone = pesquisaStep?.status === 'concluido';
  const isKeyVisualDone = keyVisualStep?.status === 'concluido';

  // Calculate missing actions
  const missingItems: { title: string; responsible: 'cliente' | 'vic'; desc: string }[] = [];

  if (!isBriefingDone) {
    missingItems.push({
      title: 'Preenchimento do Briefing de Posicionamento (77 Perguntas)',
      responsible: 'cliente',
      desc: 'Formulário inicial para definir público, diferenciais e valores da sua marca.',
    });
  }
  if (!isDiagnosticoDone) {
    missingItems.push({
      title: 'Diagnóstico & Auditoria Digital',
      responsible: 'vic',
      desc: 'Análise minuciosa de engajamento, perfis sociais e oportunidades.',
    });
  }
  if (!isPesquisaDone) {
    missingItems.push({
      title: 'Pesquisa de Mercado & Concorrentes',
      responsible: 'vic',
      desc: 'Mapeamento de referências e benchmarking do segmento.',
    });
  }
  if (!isKeyVisualDone) {
    missingItems.push({
      title: 'Key Visual & Direcionamento Visual',
      responsible: 'vic',
      desc: 'Criação das diretrizes de identidade, grid e tipografia da marca.',
    });
  }
  missingItems.push({
    title: 'Liberação Oficial da Esteira de Produção',
    responsible: 'vic',
    desc: 'Ativação do módulo de novas solicitações e calendário de postagens.',
  });

  return (
    <div className="bg-gradient-to-br from-amber-500/10 via-amber-50/70 to-orange-50/50 border-2 border-amber-300 rounded-3xl p-5 sm:p-7 shadow-sm space-y-5 animate-fadeIn">
      {/* Top Bar with Badge, Title, and Collapse */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-200/80 pb-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 shadow-sm">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-neutral-950">
                Fase de Onboarding · Portal Bloqueado
              </span>
              <span className="text-xs text-amber-900 font-bold">
                {missingItems.length} {missingItems.length === 1 ? 'etapa restante' : 'etapas restantes'} para desbloqueio
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-display text-neutral-900 uppercase tracking-tight mt-0.5">
              O que falta para desbloquear o seu portal?
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end md:self-center">
          {role === 'admin' && onToggleLiberado && (
            <button
              type="button"
              onClick={onToggleLiberado}
              className="text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-xs flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              Liberar Abas Agora ✓
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 rounded-xl bg-amber-200/60 hover:bg-amber-200 text-amber-900 transition-colors text-xs font-bold flex items-center gap-1"
          >
            {isExpanded ? (
              <>
                <span className="hidden sm:inline">Recolher</span>
                <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                <span className="hidden sm:inline">Ver Checklist</span>
                <ChevronDown className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Description */}
      <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed max-w-4xl">
        Para garantir a excelência estratégica dos seus conteúdos, as abas de <strong>Solicitações Extras</strong>, <strong>Calendário</strong> e <strong>Dashboard</strong> permanecem restritas durante o alinhamento inicial. Acompanhe abaixo as ações e documentos necessários para a liberação total da sua esteira:
      </p>

      {/* Dynamic Immediate Action Callout */}
      {!isBriefingDone ? (
        <div className="bg-white border-2 border-rose-400/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0 animate-pulse">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                Ação Crítica e Prioritária do Cliente
              </span>
              <h4 className="font-bold text-sm sm:text-base text-neutral-900">
                Falta preencher o Briefing de Posicionamento de Marca
              </h4>
              <p className="text-xs text-neutral-500 mt-0.5">
                Sem as suas respostas, a equipe da VIC Brands não consegue iniciar o diagnóstico e o key visual.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenBriefing}
            className="px-5 py-2.5 rounded-full bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] text-xs font-bold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 shrink-0 group"
          >
            <FileText className="w-4 h-4 text-[#cfd53f] group-hover:text-[#1d1d1b]" />
            Preencher Briefing Agora
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="bg-white border-2 border-blue-400/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0025ff] text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0025ff] block">
                Tudo Certo do Seu Lado!
              </span>
              <h4 className="font-bold text-sm sm:text-base text-neutral-900">
                Briefing recebido pela VIC Brands! A bola agora está com a agência.
              </h4>
              <p className="text-xs text-neutral-500 mt-0.5">
                Nossos estrategistas estão elaborando sua auditoria e direcionamento visual para concluir a ativação.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenBriefing}
            className="px-4 py-2 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 shrink-0"
          >
            <FileCheck className="w-4 h-4 text-emerald-600" />
            Ver Minhas Respostas
          </button>
        </div>
      )}

      {/* Expandable Checklist Grid */}
      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {/* Card 1: Briefing */}
          <div
            className={`p-4 rounded-2xl border transition-all space-y-2 ${
              isBriefingDone
                ? 'bg-emerald-50/90 border-emerald-300'
                : 'bg-white border-rose-300 shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                1. Sua Responsabilidade
              </span>
              {isBriefingDone ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-600 text-white flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Concluído
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500 text-white animate-pulse">
                  Pendente
                </span>
              )}
            </div>
            <h4 className="font-bold text-sm text-neutral-900 leading-snug">
              Briefing Estratégico (77 Perguntas)
            </h4>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {isBriefingDone
                ? 'Questionário preenchido e transmitido para a agência.'
                : 'Obrigatório para desenhar o público, tom de voz e diferenciais.'}
            </p>
            <button
              type="button"
              onClick={onOpenBriefing}
              className={`w-full mt-2 py-1.5 px-3 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1 ${
                isBriefingDone
                  ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                  : 'bg-[#1d1d1b] hover:bg-[#cfd53f] hover:text-[#1d1d1b] text-white shadow-xs'
              }`}
            >
              {isBriefingDone ? 'Rever Respostas' : 'Preencher Agora →'}
            </button>
          </div>

          {/* Card 2: Diagnóstico */}
          <div
            className={`p-4 rounded-2xl border transition-all space-y-2 ${
              isDiagnosticoDone
                ? 'bg-emerald-50/90 border-emerald-300'
                : 'bg-white border-neutral-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                2. Entrega da VIC
              </span>
              {isDiagnosticoDone ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-600 text-white flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Pronto
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-200 text-neutral-700">
                  Em Análise
                </span>
              )}
            </div>
            <h4 className="font-bold text-sm text-neutral-900 leading-snug">
              Diagnóstico & Auditoria
            </h4>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {isDiagnosticoDone
                ? 'Relatório de presença digital disponibilizado para a marca.'
                : 'Auditoria de engajamento, concorrentes e posicionamento atual.'}
            </p>
            {diagnosticoStep?.arquivos && diagnosticoStep.arquivos.length > 0 && (
              <span className="text-[10px] font-bold text-[#0025ff] block pt-1">
                {diagnosticoStep.arquivos.length} documento(s) anexado(s)
              </span>
            )}
          </div>

          {/* Card 3: Pesquisa & Concorrência */}
          <div
            className={`p-4 rounded-2xl border transition-all space-y-2 ${
              isPesquisaDone
                ? 'bg-emerald-50/90 border-emerald-300'
                : 'bg-white border-neutral-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                3. Entrega da VIC
              </span>
              {isPesquisaDone ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-600 text-white flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Pronto
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-200 text-neutral-700">
                  Em Pesquisa
                </span>
              )}
            </div>
            <h4 className="font-bold text-sm text-neutral-900 leading-snug">
              Pesquisa de Mercado & Benchmark
            </h4>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {isPesquisaDone
                ? 'Benchmarking e estudo de tendências concluídos.'
                : 'Levantamento de referências e boas práticas para sua comunicação.'}
            </p>
          </div>

          {/* Card 4: Key Visual & Liberação */}
          <div
            className={`p-4 rounded-2xl border transition-all space-y-2 ${
              isKeyVisualDone
                ? 'bg-emerald-50/90 border-emerald-300'
                : 'bg-white border-neutral-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                4. Etapa Final
              </span>
              {isKeyVisualDone ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-600 text-white flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Pronto
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-200 text-neutral-700">
                  Em Criação
                </span>
              )}
            </div>
            <h4 className="font-bold text-sm text-neutral-900 leading-snug">
              Key Visual & Liberação Total
            </h4>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {isKeyVisualDone
                ? 'Manual visual alinhado. Falta apenas a liberação das abas.'
                : 'Diretrizes visuais para iniciar a esteira de conteúdo.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

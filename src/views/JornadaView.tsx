import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { JornadaStep, Client, JornadaArquivo } from '../types';
import { BriefingModal } from '../components/BriefingModal';
import { OnboardingAlertBanner } from '../components/OnboardingAlertBanner';
import { FileUploader } from '../components/FileUploader';
import { NovaSenhaField, ErroCadastro, validarNovoAcesso } from '../components/NovaSenhaField';
import {
  Compass,
  CheckCircle2,
  Clock,
  Lock,
  FileText,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Plus,
  Eye,
  EyeOff,
  Trash2,
  Send,
  Save,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  HelpCircle,
  FolderOpen,
  Layers,
  Shield,
  User,
  Users,
  X,
} from 'lucide-react';

export const JornadaView: React.FC = () => {
  const {
    role,
    clients,
    visibleClients,
    currentClient,
    activeClientId,
    setActiveClientId,
    jornada,
    updateJornadaStatus,
    toggleClientLiberado,
    addJornadaFile,
    deleteJornadaFile,
    toggleJornadaFilePublic,
    updateJornadaBriefing,
    createClient,
  } = useApp();

  // Mode: if staff, can view 'overview' (all client cards like admin/inicio.php) or 'client_detail'
  const [viewMode, setViewMode] = useState<'overview' | 'detail'>(
    role === 'cliente' ? 'detail' : 'overview'
  );
  const [selectedClientId, setSelectedClientId] = useState<number>(activeClientId);
  const [activeSessionTab, setActiveSessionTab] = useState<'onboarding' | 'branding' | 'docs'>('onboarding');
  const [expandedStepId, setExpandedStepId] = useState<number | null>(null);

  // Overview filter
  const [statusFilter, setStatusFilter] = useState<'all' | 'onboarding' | 'liberado'>('all');

  // New Client Modal State
  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);
  const [newNomeEmpresa, setNewNomeEmpresa] = useState('');
  const [newUsuario, setNewUsuario] = useState('');
  const [newPlano, setNewPlano] = useState<Client['plano']>('start');
  const [newBriefingTipo, setNewBriefingTipo] = useState<'posicionamento' | 'redes'>('redes');
  const [newSenha, setNewSenha] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Add File/Link Modal State
  const [isFileModalOpen, setIsFileModalOpen] = useState(false);
  const [targetStepId, setTargetStepId] = useState<number | null>(null);
  const [newFileName, setNewFileName] = useState('');
  const [newFileUrl, setNewFileUrl] = useState('');
  const [newFilePublic, setNewFilePublic] = useState(true);
  const [newFileType, setNewFileType] = useState<'arquivo' | 'link'>('arquivo');

  // Interactive Full Briefing Modal State
  const [isBriefingModalOpen, setIsBriefingModalOpen] = useState(false);
  const [briefingModalClientId, setBriefingModalClientId] = useState<number>(activeClientId);

  // Briefing Form State (in Step 2)
  const [briefingForm, setBriefingForm] = useState<Record<string, string>>({});
  const [isEditingBriefing, setIsEditingBriefing] = useState(false);

  // Selected client for detail view
  const activeDetailClient =
    role === 'cliente'
      ? currentClient || clients[0]
      : clients.find((c) => c.id === selectedClientId) || currentClient || clients[0];

  // Steps for active client
  const clientSteps = jornada.filter((j) => j.cliente_id === activeDetailClient?.id);
  const onboardingSteps = clientSteps.filter((j) => j.sessao === 'onboarding');
  const brandingSteps = clientSteps.filter((j) => j.sessao === 'branding');
  const docsSteps = clientSteps.filter((j) => j.sessao === 'docs');

  // Compute "De quem é a bola"
  const getBallStatus = (client: Client) => {
    const cSteps = jornada.filter((j) => j.cliente_id === client.id);
    const briefingStep = cSteps.find((s) => s.passo === 'briefing');

    if (!briefingStep || briefingStep.status !== 'concluido') {
      return {
        side: 'cliente' as const,
        label: 'Com o Cliente',
        desc: 'Aguardando preenchimento do Briefing',
        colorBg: 'bg-amber-50 text-amber-900 border-amber-200',
        badgeBg: 'bg-amber-500 text-white',
      };
    }

    const unfinishedSteps = cSteps.filter(
      (s) => s.sessao !== 'docs' && s.status !== 'concluido'
    );
    if (unfinishedSteps.length > 0) {
      const nextStep = unfinishedSteps[0];
      return {
        side: 'vic' as const,
        label: 'Com a VIC Brands',
        desc: `Cuidando de: ${nextStep.titulo}`,
        colorBg: 'bg-blue-50 text-blue-900 border-blue-200',
        badgeBg: 'bg-[#0025ff] text-white',
      };
    }

    return {
      side: 'done' as const,
      label: 'Jornada Concluída',
      desc: 'Todas as etapas estratégicas aprovadas',
      colorBg: 'bg-emerald-50 text-emerald-900 border-emerald-200',
      badgeBg: 'bg-emerald-600 text-white',
    };
  };

  const handleOpenClientDetail = (clientId: number) => {
    setSelectedClientId(clientId);
    setActiveClientId(clientId);
    setViewMode('detail');
    // Open first pending or in-progress step
    const steps = jornada.filter((j) => j.cliente_id === clientId);
    const activeStep = steps.find((s) => s.status === 'andamento') || steps[0];
    if (activeStep) setExpandedStepId(activeStep.id);
  };

  const handleOpenAddFile = (stepId: number) => {
    setTargetStepId(stepId);
    setNewFileName('');
    setNewFileUrl('');
    setNewFilePublic(true);
    setNewFileType('arquivo');
    setIsFileModalOpen(true);
  };

  const handleSaveFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStepId || !newFileName.trim() || !newFileUrl.trim()) return;

    addJornadaFile(targetStepId, {
      nome: newFileName,
      url: newFileUrl,
      publico: newFilePublic,
      tipo: newFileType,
    });

    setIsFileModalOpen(false);
  };

  const handleSaveBriefing = (stepId: number, isFinalSubmit: boolean = false) => {
    updateJornadaBriefing(stepId, briefingForm, isFinalSubmit);
    setIsEditingBriefing(false);
  };

  const handleCreateClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNomeEmpresa.trim() || !newUsuario.trim()) return;
    const invalid = validarNovoAcesso(newUsuario, newSenha);
    if (invalid) {
      setCreateError(invalid);
      return;
    }

    setIsSaving(true);
    setCreateError(null);
    try {
      const created = await createClient(
        {
          nome_empresa: newNomeEmpresa,
          usuario: newUsuario,
          ativo: true,
          etapa_workflow: 'planejamento',
          plano: newPlano,
          briefing_tipo: newBriefingTipo,
          liberado: false, // Inicia em onboarding conforme spec
        },
        newSenha
      );

      setNewNomeEmpresa('');
      setNewUsuario('');
      setNewSenha('');
      setIsNewClientModalOpen(false);
      handleOpenClientDetail(created.id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Não foi possível cadastrar o cliente.');
    } finally {
      setIsSaving(false);
    }
  };

  // KPI calculations for overview
  const totalOnboarding = clients.filter((c) => !c.liberado).length;
  const totalLiberados = clients.filter((c) => c.liberado).length;
  const ballClientCount = clients.filter((c) => getBallStatus(c).side === 'cliente').length;
  const ballVicCount = clients.filter((c) => getBallStatus(c).side === 'vic').length;

  // Os dados chegam do banco logo após o login; até lá não há cliente para detalhar.
  if (!activeDetailClient && (role === 'cliente' || viewMode === 'detail')) {
    return <div className="py-16 text-center text-sm text-neutral-500">Carregando a jornada...</div>;
  }

  return (
    <div className="space-y-6 pb-12 w-full max-w-full">
      {/* Top Banner */}
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Fase 2 — Início & Jornada de Marca
          </span>
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
            {role === 'cliente' ? (
              <>
                Sua <span className="text-[#cfd53f]">Jornada de Marca</span>
              </>
            ) : (
              <>
                Central de <span className="text-[#cfd53f]">Jornadas & Onboarding</span>
              </>
            )}
          </h1>
          <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-2xl">
            {role === 'cliente'
              ? !activeDetailClient.liberado
                ? 'Sua marca está no Onboarding Estratégico. Preencha o briefing para alinharmos diagnóstico, identidade e planejamento.'
                : 'Acompanhe as entregas estratégicas de Onboarding, Branding e consulte o repositório de documentos oficiais da sua marca.'
              : 'Acompanhe a esteira de onboarding de novos clientes, controle de quem é a bola, entregas por sessão e libere o acesso ao portal.'}
          </p>
        </div>

        {/* Action button */}
        {role === 'admin' && (
          <button
            onClick={() => setIsNewClientModalOpen(true)}
            className="flex items-center gap-2 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-full transition-transform hover:-translate-y-0.5 shadow-md shrink-0 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            + Novo Cliente
          </button>
        )}
      </div>

      {/* STAFF VIEW: OVERVIEW MODE (Equivalent to original admin/inicio.php) */}
      {role !== 'cliente' && viewMode === 'overview' && (
        <div className="space-y-6">
          {/* Top KPI Metrics Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Em Onboarding
              </div>
              <div className="text-3xl font-display text-neutral-900 leading-none">
                {totalOnboarding}
              </div>
              <p className="text-[11px] text-neutral-400 mt-2">
                Acesso restrito à Jornada
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-1">
                Com o Cliente
              </div>
              <div className="text-3xl font-display text-amber-600 leading-none">
                {ballClientCount}
              </div>
              <p className="text-[11px] text-neutral-400 mt-2">
                Aguardando envio de briefing
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-1">
                Com a VIC Brands
              </div>
              <div className="text-3xl font-display text-[#0025ff] leading-none">
                {ballVicCount}
              </div>
              <p className="text-[11px] text-neutral-400 mt-2">
                Em diagnóstico ou branding
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                Liberados no Portal
              </div>
              <div className="text-3xl font-display text-emerald-600 leading-none">
                {totalLiberados}
              </div>
              <p className="text-[11px] text-neutral-400 mt-2">
                Acesso integral a todas as abas
              </p>
            </div>
          </div>

          {/* Onboarding Overview Alert Banner for Staff */}
          {totalOnboarding > 0 && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 shadow-xs">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm text-neutral-900">
                    Controle de Acesso: {totalOnboarding} {totalOnboarding === 1 ? 'cliente com portal bloqueado' : 'clientes com portal bloqueado'} em Onboarding
                  </h4>
                  <p className="text-[11px] text-neutral-600">
                    Clientes em onboarding só visualizam a Jornada e estão impedidos de fazer solicitações até que os documentos estratégicos sejam concluídos e liberados.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter('onboarding')}
                className="px-3.5 py-2 rounded-xl bg-[#1d1d1b] hover:bg-[#cfd53f] hover:text-[#1d1d1b] text-white text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
              >
                Filtrar Onboarding ({totalOnboarding})
              </button>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-xs flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Filtrar Clientes:
              </span>
              <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl">
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all ${
                    statusFilter === 'all'
                      ? 'bg-[#1d1d1b] text-white shadow-xs'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  Todos ({visibleClients.length})
                </button>
                <button
                  onClick={() => setStatusFilter('onboarding')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all ${
                    statusFilter === 'onboarding'
                      ? 'bg-[#ba327f] text-white shadow-xs'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  Em Onboarding ({totalOnboarding})
                </button>
                <button
                  onClick={() => setStatusFilter('liberado')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all ${
                    statusFilter === 'liberado'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  Liberados ({totalLiberados})
                </button>
              </div>
            </div>

            <span className="text-xs text-neutral-400 font-medium">
              Clique em qualquer card para gerenciar passos, anexar arquivos e liberar abas.
            </span>
          </div>

          {/* Client Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
            {visibleClients
              .filter((c) => {
                if (statusFilter === 'onboarding') return !c.liberado;
                if (statusFilter === 'liberado') return c.liberado;
                return true;
              })
              .map((client) => {
                const cSteps = jornada.filter((j) => j.cliente_id === client.id);
                const cOnboarding = cSteps.filter((j) => j.sessao === 'onboarding');
                const cBranding = cSteps.filter((j) => j.sessao === 'branding');
                const cDocs = cSteps.filter((j) => j.sessao === 'docs');

                const onboardingDone = cOnboarding.filter((j) => j.status === 'concluido').length;
                const brandingDone = cBranding.filter((j) => j.status === 'concluido').length;
                const docsCount = cDocs.reduce((acc, curr) => acc + curr.arquivos.length, 0);

                const ball = getBallStatus(client);

                return (
                  <div
                    key={client.id}
                    className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-5 hover:border-neutral-300 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      {/* Top Header of Card */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-neutral-400">@{client.usuario}</span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-800">
                              Plano {client.plano}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-neutral-500 bg-neutral-50">
                              Briefing: {client.briefing_tipo === 'posicionamento' ? 'Posicionamento' : 'Redes'}
                            </span>
                          </div>
                          <h2 className="text-xl font-display text-neutral-900 tracking-tight mt-1">
                            {client.nome_empresa}
                          </h2>
                        </div>

                        {/* Status Tag */}
                        {!client.liberado ? (
                          <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#ba327f] text-white shrink-0 shadow-xs">
                            Em Onboarding
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 shrink-0">
                            Liberado no Portal
                          </span>
                        )}
                      </div>

                      {/* De quem é a bola */}
                      <div className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-2 ${ball.colorBg}`}>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${ball.badgeBg}`}>
                            {ball.label}
                          </span>
                          <span className="font-semibold">{ball.desc}</span>
                        </div>
                      </div>

                      {/* 3 Sessões Progress */}
                      <div className="grid grid-cols-3 gap-2.5 pt-2">
                        {/* 1. Onboarding */}
                        <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                          <span className="text-[10px] font-bold uppercase text-neutral-400 block mb-1">
                            1. Onboarding
                          </span>
                          <div className="text-sm font-bold text-neutral-900">
                            {onboardingDone} / {cOnboarding.length || 7}
                          </div>
                          <div className="w-full h-1.5 bg-neutral-200 rounded-full mt-1.5 overflow-hidden">
                            <div
                              className="h-full bg-[#cfd53f] rounded-full"
                              style={{
                                width: `${cOnboarding.length ? (onboardingDone / cOnboarding.length) * 100 : 0}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* 2. Branding */}
                        <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                          <span className="text-[10px] font-bold uppercase text-neutral-400 block mb-1">
                            2. Branding
                          </span>
                          {cBranding.length > 0 ? (
                            <>
                              <div className="text-sm font-bold text-neutral-900">
                                {brandingDone} / {cBranding.length}
                              </div>
                              <div className="w-full h-1.5 bg-neutral-200 rounded-full mt-1.5 overflow-hidden">
                                <div
                                  className="h-full bg-[#0025ff] rounded-full"
                                  style={{
                                    width: `${(brandingDone / cBranding.length) * 100}%`,
                                  }}
                                />
                              </div>
                            </>
                          ) : (
                            <div className="text-[11px] text-neutral-400 italic">
                              Não aplicável
                            </div>
                          )}
                        </div>

                        {/* 3. Docs */}
                        <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                          <span className="text-[10px] font-bold uppercase text-neutral-400 block mb-1">
                            3. Docs
                          </span>
                          <div className="text-sm font-bold text-neutral-900 flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-neutral-500" />
                            {docsCount} arquivos
                          </div>
                          <span className="text-[10px] text-neutral-400 mt-1 block">
                            Repositório ativo
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="pt-4 border-t border-neutral-100 flex items-center justify-between gap-2">
                      {role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => toggleClientLiberado(client.id)}
                          className={`text-xs font-bold uppercase tracking-wider px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                            !client.liberado
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {!client.liberado ? 'Liberar abas do cliente ✓' : 'Voltar p/ Onboarding'}
                        </button>
                      )}

                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setBriefingModalClientId(client.id);
                            setIsBriefingModalOpen(true);
                          }}
                          className="text-xs font-bold uppercase tracking-wider px-3.5 py-2 rounded-xl border border-neutral-300 text-neutral-800 hover:bg-neutral-100 transition-colors flex items-center gap-1.5"
                          title="Abrir formulário de briefing"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#0025ff]" />
                          Briefing
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenClientDetail(client.id)}
                          className="text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-xl bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-colors flex items-center gap-1"
                        >
                          Jornada <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* DETAIL MODE: CLIENT VIEW OR DETAILED STAFF VIEW */}
      {(viewMode === 'detail' || role === 'cliente') && (
        <div className="space-y-6">
          {/* Detail Subheader Navigation */}
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-neutral-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {role !== 'cliente' && (
                <button
                  onClick={() => setViewMode('overview')}
                  className="p-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors"
                  title="Voltar para todos os clientes"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-neutral-400">
                    @{activeDetailClient.usuario}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-800">
                    Plano {activeDetailClient.plano}
                  </span>
                  {!activeDetailClient.liberado ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#ba327f] text-white">
                      Em Onboarding
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                      Liberado
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-display text-neutral-900 tracking-tight">
                  {activeDetailClient.nome_empresa}
                </h2>
              </div>
            </div>

            {/* Right actions: switch client or toggle liberation */}
            <div className="flex flex-wrap items-center gap-3">
              {role !== 'cliente' && visibleClients.length > 1 && (
                <div className="flex items-center gap-2 text-xs bg-neutral-50 px-3 py-1.5 rounded-xl border border-neutral-200">
                  <span className="text-neutral-400 font-medium">Trocar cliente:</span>
                  <select
                    value={activeDetailClient.id}
                    onChange={(e) => handleOpenClientDetail(Number(e.target.value))}
                    className="bg-transparent text-neutral-900 font-bold focus:outline-none cursor-pointer"
                  >
                    {visibleClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome_empresa} {!c.liberado ? '(Onboarding)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {role === 'admin' && (
                <button
                  type="button"
                  onClick={() => toggleClientLiberado(activeDetailClient.id)}
                  className={`text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                    !activeDetailClient.liberado
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {!activeDetailClient.liberado ? 'Liberar abas do cliente ✓' : 'Voltar p/ Onboarding'}
                </button>
              )}
            </div>
          </div>

          {/* Onboarding Alert & Action Checklist Banner */}
          <OnboardingAlertBanner
            client={activeDetailClient}
            steps={clientSteps}
            role={role}
            onOpenBriefing={() => {
              setBriefingModalClientId(activeDetailClient.id);
              setIsBriefingModalOpen(true);
            }}
            onToggleLiberado={
              role === 'admin'
                ? () => toggleClientLiberado(activeDetailClient.id)
                : undefined
            }
          />

          {/* Dynamic Status: De quem é a bola */}
          {(() => {
            const ball = getBallStatus(activeDetailClient);
            return (
              <div className={`p-4 rounded-3xl border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ball.colorBg}`}>
                <div className="flex items-center gap-3">
                  <span className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${ball.badgeBg}`}>
                    {ball.label}
                  </span>
                  <div>
                    <h4 className="font-bold text-sm">{ball.desc}</h4>
                    <p className="text-xs opacity-80">
                      {ball.side === 'cliente'
                        ? 'O cliente precisa preencher ou revisar o formulário de briefing para avançarmos.'
                        : 'A equipe VIC Brands está analisando dados e elaborando as entregas estratégicas.'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Prominent Briefing Card Banner */}
          <div className="bg-[#1d1d1b] text-white p-5 sm:p-6 rounded-3xl shadow-lg border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#cfd53f] text-[#1d1d1b] flex items-center justify-center font-display text-xl shrink-0 shadow-md">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#cfd53f]">
                    Formulário Estratégico Integrado
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-800 text-neutral-300">
                    {activeDetailClient.briefing_tipo === 'posicionamento'
                      ? 'Posicionamento de Marca'
                      : 'Gestão de Redes Sociais'}
                  </span>
                  {onboardingSteps.find((s) => s.passo === 'briefing')?.status === 'concluido' ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Preenchido
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30">
                      Pendente de Preenchimento
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-display uppercase tracking-tight mt-1">
                  Briefing da Marca: {activeDetailClient.nome_empresa}
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Questionário completo de persona, público, concorrentes, tom de voz e metas da marca.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setBriefingModalClientId(activeDetailClient.id);
                setIsBriefingModalOpen(true);
              }}
              className="bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-bold text-xs uppercase tracking-wider px-6 py-3 rounded-full transition-transform hover:-translate-y-0.5 shadow-md flex items-center gap-2 shrink-0 self-start sm:self-auto"
            >
              <FileText className="w-4 h-4" />
              {onboardingSteps.find((s) => s.passo === 'briefing')?.status === 'concluido'
                ? 'Visualizar / Editar Briefing'
                : 'Preencher Briefing Agora'}
            </button>
          </div>

          {/* 3 Sessions Tab Selector */}
          <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
            <button
              onClick={() => setActiveSessionTab('onboarding')}
              className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
                activeSessionTab === 'onboarding'
                  ? 'bg-[#1d1d1b] text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-[#cfd53f]" />
              1. Onboarding ({onboardingSteps.filter((s) => s.status === 'concluido').length}/{onboardingSteps.length})
            </button>

            <button
              onClick={() => setActiveSessionTab('branding')}
              className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
                activeSessionTab === 'branding'
                  ? 'bg-[#1d1d1b] text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0025ff]" />
              2. Branding ({brandingSteps.filter((s) => s.status === 'concluido').length}/{brandingSteps.length || 0})
            </button>

            <button
              onClick={() => setActiveSessionTab('docs')}
              className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
                activeSessionTab === 'docs'
                  ? 'bg-[#1d1d1b] text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-neutral-400" />
              3. Repositório Docs ({docsSteps.reduce((acc, curr) => acc + curr.arquivos.length, 0)})
            </button>
          </div>

          {/* TAB 1: ONBOARDING SESSÃO */}
          {activeSessionTab === 'onboarding' && (
            <div className="space-y-4">
              {onboardingSteps.map((step, idx) => {
                const isCompleted = step.status === 'concluido';
                const isCurrent = step.status === 'andamento';
                const isLocked = step.status === 'pendente';
                const isExpanded = expandedStepId === step.id;

                // Client privacy: only show public files
                const visibleFiles =
                  role === 'cliente'
                    ? step.arquivos.filter((f) => f.publico)
                    : step.arquivos;

                return (
                  <div
                    key={step.id}
                    className={`bg-white rounded-3xl border transition-all overflow-hidden ${
                      isCurrent
                        ? 'border-[#cfd53f] ring-2 ring-[#cfd53f]/30'
                        : isCompleted
                        ? 'border-neutral-200 bg-neutral-50/40'
                        : 'border-neutral-200'
                    }`}
                  >
                    {/* Step Header */}
                    <div
                      onClick={() => setExpandedStepId(isExpanded ? null : step.id)}
                      className="p-5 flex items-center justify-between cursor-pointer hover:bg-neutral-50 transition-colors"
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            isCompleted
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                              ? 'bg-[#cfd53f] text-[#1d1d1b] animate-pulse'
                              : 'bg-neutral-200 text-neutral-500'
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : isLocked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            idx + 1
                          )}
                        </div>

                        <div>
                          <h3 className="font-bold text-sm text-neutral-900">{step.titulo}</h3>
                          {step.descricao && (
                            <p className="text-xs text-neutral-500 mt-0.5">{step.descricao}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isCompleted
                              ? 'bg-emerald-100 text-emerald-800'
                              : isCurrent
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-neutral-200 text-neutral-600'
                          }`}
                        >
                          {isCompleted ? 'Concluído' : isCurrent ? 'Em Andamento' : 'Pendente'}
                        </span>

                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-neutral-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-neutral-400" />
                        )}
                      </div>
                    </div>

                    {/* Step Body */}
                    {isExpanded && (
                      <div className="px-5 pb-5 pt-3 border-t border-neutral-100 space-y-5 text-xs bg-neutral-50/50">
                        {/* If this is the Briefing Step: render rich briefing form */}
                        {step.passo === 'briefing' && (
                          <div className="bg-white p-5 rounded-2xl border border-neutral-200 space-y-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <h4 className="font-display text-base text-neutral-900 uppercase">
                                  Formulário de Briefing Estratégico
                                </h4>
                                <p className="text-[11px] text-neutral-500">
                                  Perguntas essenciais para alinhamento da estratégia de conteúdo.
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBriefingModalClientId(activeDetailClient.id);
                                    setIsBriefingModalOpen(true);
                                  }}
                                  className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#cfd53f] hover:bg-[#e2e28e] text-[#1d1d1b] transition-colors flex items-center gap-1 shadow-xs"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  Abrir Formulário Completo
                                </button>
                                {!isEditingBriefing && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBriefingForm(step.briefing_respostas || {});
                                      setIsEditingBriefing(true);
                                    }}
                                    className="text-xs font-bold px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 transition-colors"
                                  >
                                    ✎ Edição Rápida
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Briefing inputs / view */}
                            {isEditingBriefing ? (
                              <div className="space-y-3 pt-2">
                                <div>
                                  <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                                    1. Quem é o Público-Alvo & Persona da Marca?
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={briefingForm.publico_alvo || ''}
                                    onChange={(e) =>
                                      setBriefingForm((prev) => ({
                                        ...prev,
                                        publico_alvo: e.target.value,
                                      }))
                                    }
                                    placeholder="Ex: Jovens profissionais de 25 a 45 anos, classe A/B..."
                                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                                    2. Quais os Principais Diferenciais Competitivos?
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={briefingForm.diferenciais || ''}
                                    onChange={(e) =>
                                      setBriefingForm((prev) => ({
                                        ...prev,
                                        diferenciais: e.target.value,
                                      }))
                                    }
                                    placeholder="Ex: Atendimento humanizado, produto artesanal exclusivo..."
                                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                                    3. Concorrentes Diretos e Indiretos
                                  </label>
                                  <input
                                    type="text"
                                    value={briefingForm.concorrentes || ''}
                                    onChange={(e) =>
                                      setBriefingForm((prev) => ({
                                        ...prev,
                                        concorrentes: e.target.value,
                                      }))
                                    }
                                    placeholder="Ex: Empresa X, Marca Y..."
                                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                                    4. Estilo Visual, Tom de Voz & Referências
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={briefingForm.estilo_visual || ''}
                                    onChange={(e) =>
                                      setBriefingForm((prev) => ({
                                        ...prev,
                                        estilo_visual: e.target.value,
                                      }))
                                    }
                                    placeholder="Ex: Minimalista, sofisticado, cores sóbrias..."
                                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                                    5. Objetivos Estratégicos Imediatos
                                  </label>
                                  <input
                                    type="text"
                                    value={briefingForm.objetivos || ''}
                                    onChange={(e) =>
                                      setBriefingForm((prev) => ({
                                        ...prev,
                                        objetivos: e.target.value,
                                      }))
                                    }
                                    placeholder="Ex: Aumentar reconhecimento de marca e engajamento..."
                                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                                  />
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                                  <button
                                    type="button"
                                    onClick={() => setIsEditingBriefing(false)}
                                    className="px-3 py-1.5 rounded-full text-xs text-neutral-600 hover:bg-neutral-100"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveBriefing(step.id, false)}
                                    className="px-4 py-1.5 rounded-full text-xs font-bold uppercase bg-neutral-200 text-neutral-800 hover:bg-neutral-300"
                                  >
                                    Salvar Rascunho
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveBriefing(step.id, true)}
                                    className="px-5 py-1.5 rounded-full text-xs font-bold uppercase bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b]"
                                  >
                                    Enviar Briefing para a VIC ✓
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                {step.briefing_respostas &&
                                Object.keys(step.briefing_respostas).length > 0 ? (
                                  Object.entries(step.briefing_respostas).map(([k, v]) => (
                                    <div key={k} className="p-3 bg-neutral-50 rounded-xl">
                                      <span className="font-bold text-neutral-700 capitalize text-[11px] block">
                                        {k.replace(/_/g, ' ')}
                                      </span>
                                      <p className="text-neutral-600 mt-1 leading-relaxed">
                                        {v || 'Não informado'}
                                      </p>
                                    </div>
                                  ))
                                ) : (
                                  <div className="sm:col-span-2 p-6 text-center bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
                                    <p className="text-neutral-500 font-medium">
                                      Nenhuma resposta preenchida ainda.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setBriefingForm(step.briefing_respostas || {});
                                        setIsEditingBriefing(true);
                                      }}
                                      className="mt-2 text-xs font-bold text-[#0025ff] hover:underline"
                                    >
                                      Clique aqui para preencher o Briefing agora
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Files and Attachments */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                              Documentos & Arquivos ({visibleFiles.length})
                            </span>

                            {role !== 'cliente' && (
                              <button
                                type="button"
                                onClick={() => handleOpenAddFile(step.id)}
                                className="text-xs font-bold text-[#0025ff] hover:underline flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" /> Anexar Arquivo / Link
                              </button>
                            )}
                          </div>

                          {visibleFiles.length === 0 ? (
                            <p className="text-xs text-neutral-400 italic">
                              Nenhum arquivo anexado a esta etapa.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {visibleFiles.map((arq, i) => (
                                <div
                                  key={i}
                                  className="flex items-center justify-between p-3 bg-white rounded-2xl border border-neutral-200 hover:border-neutral-300 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 truncate pr-2">
                                    <FileText className="w-4 h-4 text-[#0025ff] shrink-0" />
                                    <a
                                      href={arq.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="truncate font-semibold text-neutral-900 hover:text-[#0025ff] hover:underline"
                                    >
                                      {arq.nome}
                                    </a>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {/* Visibility indicator */}
                                    {role !== 'cliente' && (
                                      <button
                                        type="button"
                                        onClick={() => toggleJornadaFilePublic(step.id, i)}
                                        className={`p-1 rounded-lg text-xs flex items-center gap-1 ${
                                          arq.publico
                                            ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                            : 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                                        }`}
                                        title={
                                          arq.publico
                                            ? 'Visível para o cliente (clique para privar)'
                                            : 'Privado da agência (clique para liberar ao cliente)'
                                        }
                                      >
                                        {arq.publico ? (
                                          <Eye className="w-3.5 h-3.5" />
                                        ) : (
                                          <EyeOff className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    )}

                                    <a
                                      href={arq.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="p-1 rounded-lg text-neutral-400 hover:text-neutral-800"
                                      title="Abrir arquivo/link"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>

                                    {role === 'admin' && (
                                      <button
                                        type="button"
                                        onClick={() => deleteJornadaFile(step.id, i)}
                                        className="p-1 rounded-lg text-neutral-400 hover:text-red-600"
                                        title="Remover arquivo"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Staff Status Controls */}
                        {role !== 'cliente' && (
                          <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
                            <span className="text-[11px] text-neutral-500 font-semibold">
                              Mudar status da etapa:
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => updateJornadaStatus(step.id, 'pendente')}
                                className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                                  step.status === 'pendente'
                                    ? 'bg-neutral-800 text-white'
                                    : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
                                }`}
                              >
                                Pendente
                              </button>
                              <button
                                type="button"
                                onClick={() => updateJornadaStatus(step.id, 'andamento')}
                                className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                                  step.status === 'andamento'
                                    ? 'bg-amber-400 text-black'
                                    : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
                                }`}
                              >
                                Em Andamento
                              </button>
                              <button
                                type="button"
                                onClick={() => updateJornadaStatus(step.id, 'concluido')}
                                className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                                  step.status === 'concluido'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
                                }`}
                              >
                                Concluído ✓
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: BRANDING SESSÃO */}
          {activeSessionTab === 'branding' && (
            <div className="space-y-4">
              {brandingSteps.length === 0 ? (
                <div className="bg-white p-8 rounded-3xl border border-neutral-200 text-center space-y-3">
                  <Sparkles className="w-8 h-8 text-neutral-300 mx-auto" />
                  <h4 className="font-display text-lg text-neutral-900 uppercase">
                    Sessão de Branding Não Aplicável ao Plano {activeDetailClient.plano.toUpperCase()}
                  </h4>
                  <p className="text-xs text-neutral-500 max-w-md mx-auto">
                    Conforme o modelo de contratação da VIC Brands, as entregas sequenciais de Branding (Plano de Ação, Essência, Naming e Ativação) fazem parte exclusivamente dos planos <strong>Rocket</strong> e <strong>Personalizado</strong>.
                  </p>
                </div>
              ) : (
                brandingSteps.map((step, idx) => {
                  const isCompleted = step.status === 'concluido';
                  const isCurrent = step.status === 'andamento';
                  const isLocked = step.status === 'pendente';
                  const isExpanded = expandedStepId === step.id;

                  const visibleFiles =
                    role === 'cliente'
                      ? step.arquivos.filter((f) => f.publico)
                      : step.arquivos;

                  return (
                    <div
                      key={step.id}
                      className={`bg-white rounded-3xl border transition-all overflow-hidden ${
                        isCurrent
                          ? 'border-[#0025ff] ring-2 ring-[#0025ff]/20'
                          : isCompleted
                          ? 'border-neutral-200 bg-neutral-50/40'
                          : 'border-neutral-200'
                      }`}
                    >
                      <div
                        onClick={() => setExpandedStepId(isExpanded ? null : step.id)}
                        className="p-5 flex items-center justify-between cursor-pointer hover:bg-neutral-50 transition-colors"
                      >
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                              isCompleted
                                ? 'bg-emerald-600 text-white'
                                : isCurrent
                                ? 'bg-[#0025ff] text-white'
                                : 'bg-neutral-200 text-neutral-500'
                            }`}
                          >
                            {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                          </div>

                          <div>
                            <h3 className="font-bold text-sm text-neutral-900">{step.titulo}</h3>
                            {step.descricao && (
                              <p className="text-xs text-neutral-500 mt-0.5">{step.descricao}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              isCompleted
                                ? 'bg-emerald-100 text-emerald-800'
                                : isCurrent
                                ? 'bg-blue-100 text-blue-900'
                                : 'bg-neutral-200 text-neutral-600'
                            }`}
                          >
                            {isCompleted ? 'Concluído' : isCurrent ? 'Em Andamento' : 'Pendente'}
                          </span>

                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-neutral-400" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-neutral-400" />
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-5 pb-5 pt-3 border-t border-neutral-100 space-y-4 text-xs bg-neutral-50/50">
                          {/* Attachments */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                Arquivos e Entregáveis do Branding
                              </span>

                              {role !== 'cliente' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenAddFile(step.id)}
                                  className="text-xs font-bold text-[#0025ff] hover:underline flex items-center gap-1"
                                >
                                  <Plus className="w-3.5 h-3.5" /> Anexar Arquivo / Link
                                </button>
                              )}
                            </div>

                            {visibleFiles.length === 0 ? (
                              <p className="text-xs text-neutral-400 italic">
                                Nenhum arquivo anexado a esta etapa do Branding.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {visibleFiles.map((arq, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center justify-between p-3 bg-white rounded-2xl border border-neutral-200"
                                  >
                                    <div className="flex items-center gap-2.5 truncate pr-2">
                                      <FileText className="w-4 h-4 text-[#0025ff] shrink-0" />
                                      <a
                                        href={arq.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="truncate font-semibold text-neutral-900 hover:text-[#0025ff] hover:underline"
                                      >
                                        {arq.nome}
                                      </a>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {role !== 'cliente' && (
                                        <button
                                          type="button"
                                          onClick={() => toggleJornadaFilePublic(step.id, i)}
                                          className={`p-1 rounded-lg text-xs ${
                                            arq.publico
                                              ? 'text-emerald-700 bg-emerald-50'
                                              : 'text-amber-700 bg-amber-50'
                                          }`}
                                          title={arq.publico ? 'Visível ao cliente' : 'Privado'}
                                        >
                                          {arq.publico ? (
                                            <Eye className="w-3.5 h-3.5" />
                                          ) : (
                                            <EyeOff className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                      )}

                                      <a
                                        href={arq.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="p-1 rounded-lg text-neutral-400 hover:text-neutral-800"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      </a>

                                      {role === 'admin' && (
                                        <button
                                          type="button"
                                          onClick={() => deleteJornadaFile(step.id, i)}
                                          className="p-1 rounded-lg text-neutral-400 hover:text-red-600"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Staff Status Controls */}
                          {role !== 'cliente' && (
                            <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
                              <span className="text-[11px] text-neutral-500 font-semibold">
                                Mudar status:
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => updateJornadaStatus(step.id, 'pendente')}
                                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                                    step.status === 'pendente'
                                      ? 'bg-neutral-800 text-white'
                                      : 'bg-neutral-200 text-neutral-700'
                                  }`}
                                >
                                  Pendente
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateJornadaStatus(step.id, 'andamento')}
                                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                                    step.status === 'andamento'
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-neutral-200 text-neutral-700'
                                  }`}
                                >
                                  Em Andamento
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateJornadaStatus(step.id, 'concluido')}
                                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                                    step.status === 'concluido'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-neutral-200 text-neutral-700'
                                  }`}
                                >
                                  Concluído ✓
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: DOCS SESSÃO (Repositório Livre) */}
          {activeSessionTab === 'docs' && (
            <div className="space-y-4">
              <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg text-neutral-900 uppercase">
                      Repositório Permanente de Documentos & Links
                    </h3>
                    <p className="text-xs text-neutral-500">
                      Centralize manuais de marca, pastas do Google Drive, apresentações e arquivos em nuvem.
                    </p>
                  </div>

                  {role !== 'cliente' && docsSteps[0] && (
                    <button
                      type="button"
                      onClick={() => handleOpenAddFile(docsSteps[0].id)}
                      className="flex items-center gap-1.5 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      + Adicionar Documento / Link
                    </button>
                  )}
                </div>

                {/* List of files in Docs */}
                {docsSteps[0] && docsSteps[0].arquivos.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    {docsSteps[0].arquivos
                      .filter((f) => (role === 'cliente' ? f.publico : true))
                      .map((doc, idx) => (
                        <div
                          key={idx}
                          className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200 flex items-center justify-between gap-3 hover:bg-neutral-100 transition-colors"
                        >
                          <div className="flex items-center gap-3 truncate">
                            <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center border border-neutral-200 shrink-0">
                              <FileText className="w-4 h-4 text-[#0025ff]" />
                            </div>
                            <div className="truncate">
                              <a
                                href={doc.url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-bold text-sm text-neutral-900 hover:text-[#0025ff] hover:underline truncate block"
                              >
                                {doc.nome}
                              </a>
                              <span className="text-[11px] text-neutral-400">
                                {doc.tipo === 'link' ? 'Link Externo' : 'Documento / Arquivo'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {role !== 'cliente' && (
                              <button
                                type="button"
                                onClick={() => toggleJornadaFilePublic(docsSteps[0].id, idx)}
                                className={`p-1.5 rounded-lg text-xs ${
                                  doc.publico
                                    ? 'text-emerald-700 bg-emerald-100'
                                    : 'text-amber-700 bg-amber-100'
                                }`}
                                title={doc.publico ? 'Visível ao cliente' : 'Privado da agência'}
                              >
                                {doc.publico ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>
                            )}

                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-200 text-neutral-700 transition-colors"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>

                            {role === 'admin' && (
                              <button
                                type="button"
                                onClick={() => deleteJornadaFile(docsSteps[0].id, idx)}
                                className="p-2 rounded-xl bg-white border border-neutral-200 hover:bg-red-50 text-neutral-400 hover:text-red-600 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-neutral-400 text-xs italic bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
                    Nenhum documento ou link arquivado no repositório ainda.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADD FILE OR LINK */}
      {isFileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="font-display text-lg text-neutral-900 uppercase">
                + Anexar Arquivo ou Link
              </h3>
              <button
                type="button"
                onClick={() => setIsFileModalOpen(false)}
                className="text-neutral-400 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFile} className="space-y-4">
              {/* Direct File Upload Option */}
              <div className="bg-neutral-50 p-3.5 rounded-2xl border border-neutral-200">
                <FileUploader
                  label="Upload de Arquivo (PDF, Imagem, Relatório)"
                  helperText="Até 2.5MB sincronizado no banco de dados"
                  buttonText="Carregar Arquivo do Dispositivo"
                  onFileUploaded={(file) => {
                    setNewFileName(file.nome);
                    setNewFileUrl(file.url);
                    setNewFileType('arquivo');
                  }}
                />
              </div>

              <div className="text-center text-[10px] uppercase font-bold text-neutral-400">
                — ou insira um link externo (Drive/Figma) —
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Título do Documento / Link
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Brand Guidelines 2026 (PDF)"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  URL / Arquivo Carregado
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://drive.google.com/... ou arquivo carregado"
                  value={newFileUrl}
                  onChange={(e) => setNewFileUrl(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Tipo
                  </label>
                  <select
                    value={newFileType}
                    onChange={(e) => setNewFileType(e.target.value as any)}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none"
                  >
                    <option value="arquivo">Arquivo / Download</option>
                    <option value="link">Link Externo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Visibilidade
                  </label>
                  <select
                    value={newFilePublic ? 'public' : 'private'}
                    onChange={(e) => setNewFilePublic(e.target.value === 'public')}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none"
                  >
                    <option value="public">Visível pro Cliente 👁️</option>
                    <option value="private">Privado da Agência 🔒</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsFileModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Salvar Arquivo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NEW CLIENT FROM JORNADA */}
      {isNewClientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="font-display text-lg text-neutral-900 uppercase">
                + Novo Cliente & Onboarding
              </h3>
              <button
                type="button"
                onClick={() => setIsNewClientModalOpen(false)}
                className="text-neutral-400 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClientSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Nome da Empresa / Marca
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Aurora Cosméticos"
                  value={newNomeEmpresa}
                  onChange={(e) => setNewNomeEmpresa(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Usuário de Login (@slug)
                </label>
                <input
                  type="text"
                  required
                  placeholder="auroracosmeticos"
                  value={newUsuario}
                  onChange={(e) => setNewUsuario(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <NovaSenhaField value={newSenha} onChange={setNewSenha} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Plano Contratado
                  </label>
                  <select
                    value={newPlano}
                    onChange={(e) => setNewPlano(e.target.value as any)}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none font-semibold"
                  >
                    <option value="start">Start</option>
                    <option value="thunder">Thunder</option>
                    <option value="rocket">Rocket</option>
                    <option value="personalizado">Personalizado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Tipo de Briefing
                  </label>
                  <select
                    value={newBriefingTipo}
                    onChange={(e) => setNewBriefingTipo(e.target.value as any)}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none font-semibold"
                  >
                    <option value="redes">Redes Sociais</option>
                    <option value="posicionamento">Posicionamento</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-[11px] text-neutral-500 space-y-1">
                <span className="font-bold text-neutral-700 block">Fluxo da Fase 2 (Início & Jornada):</span>
                <p>
                  O cliente nascerá com status <strong>"Em Onboarding"</strong> (liberado = 0) e terá acesso apenas à aba Jornada até que a equipe clique em <strong>"Liberar abas do cliente ✓"</strong>.
                </p>
              </div>

              <ErroCadastro message={createError} />

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsNewClientModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
                >
                  {isSaving ? 'Cadastrando...' : 'Cadastrar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Full Interactive Briefing Modal */}
      <BriefingModal
        isOpen={isBriefingModalOpen}
        onClose={() => setIsBriefingModalOpen(false)}
        clientId={briefingModalClientId}
      />
    </div>
  );
};

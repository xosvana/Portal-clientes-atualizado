import React, { useState, useEffect, lazy, Suspense } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { NotificationDrawer } from './components/NotificationDrawer';
import { DashboardView } from './views/DashboardView';
import type { ViewMode } from './views/CalendarView';
import { LoginView } from './views/LoginView';

// Cada aba é baixada só quando é aberta pela primeira vez: o portal abre mais rápido,
// principalmente no celular (o Dashboard e o login continuam no pacote inicial).
const TaskModal = lazy(() => import('./components/TaskModal').then((m) => ({ default: m.TaskModal })));
const BriefingModal = lazy(() => import('./components/BriefingModal').then((m) => ({ default: m.BriefingModal })));
const WorkflowView = lazy(() => import('./views/WorkflowView').then((m) => ({ default: m.WorkflowView })));
const ClienteView = lazy(() => import('./views/ClienteView').then((m) => ({ default: m.ClienteView })));
const CalendarView = lazy(() => import('./views/CalendarView').then((m) => ({ default: m.CalendarView })));
const ApprovalView = lazy(() => import('./views/ApprovalView').then((m) => ({ default: m.ApprovalView })));
const RequestsView = lazy(() => import('./views/RequestsView').then((m) => ({ default: m.RequestsView })));
const JornadaView = lazy(() => import('./views/JornadaView').then((m) => ({ default: m.JornadaView })));
const TeamView = lazy(() => import('./views/TeamView').then((m) => ({ default: m.TeamView })));
const AuditLogView = lazy(() => import('./views/AuditLogView').then((m) => ({ default: m.AuditLogView })));
const FeedView = lazy(() => import('./views/FeedView').then((m) => ({ default: m.FeedView })));
const DemandaPublica = lazy(() => import('./views/DemandaPublica').then((m) => ({ default: m.DemandaPublica })));
const RelatoriosView = lazy(() => import('./views/RelatoriosView').then((m) => ({ default: m.RelatoriosView })));
const AgendaView = lazy(() => import('./views/AgendaView').then((m) => ({ default: m.AgendaView })));

const Carregando: React.FC = () => (
  <div className="flex justify-center py-16" role="status" aria-label="Carregando">
    <span className="w-8 h-8 rounded-full border-4 border-neutral-300 border-t-[#1d1d1b] animate-spin" />
  </div>
);
import { Task, NovaDemandaDefaults } from './types';

// A aba aberta fica no endereço (ex.: .../#agenda): ao recarregar (F5) o portal continua nela,
// e o voltar do navegador volta para a aba anterior.
const ABAS_CLIENTE = ['dashboard', 'aprovacao', 'solicitacoes', 'calendario', 'relatorios', 'jornada'];
const ABAS_AGENCIA = [
  'dashboard', 'feed', 'agenda', 'calendario', 'jornada', 'clientes', 'cliente', 'metas', 'internas',
  'aprovacao', 'solicitacoes', 'relatorios', 'auditoria', 'equipe',
];
const lerEndereco = (): { aba: string; clienteId: number | null } => {
  const h = window.location.hash.replace(/^#\/?/, '');
  const m = h.match(/^cliente-(\d+)$/);
  if (m) return { aba: 'cliente', clienteId: Number(m[1]) };
  return { aba: [...ABAS_CLIENTE, ...ABAS_AGENCIA].includes(h) ? h : 'dashboard', clienteId: null };
};

const AppContent: React.FC = () => {
  const { role, currentClient, tasks, isAuthenticated, authReady, setActiveClientId } = useApp();
  const inicial = lerEndereco();
  // Ficha do cliente (tudo dele numa tela só)
  const [clienteVisaoId, setClienteVisaoId] = useState<number | null>(inicial.clienteId);
  const [currentTab, setCurrentTabState] = useState(inicial.aba);

  // Mantém o endereço igual à aba aberta.
  useEffect(() => {
    const alvo = currentTab === 'cliente' && clienteVisaoId != null ? `#cliente-${clienteVisaoId}` : `#${currentTab}`;
    if (window.location.hash !== alvo) window.history.pushState(null, '', alvo);
  }, [currentTab, clienteVisaoId]);
  // Voltar/avançar do navegador.
  useEffect(() => {
    const aoVoltar = () => {
      const { aba, clienteId } = lerEndereco();
      if (clienteId != null) setClienteVisaoId(clienteId);
      setCurrentTabState(aba);
    };
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, []);
  // Aba que não existe para este papel (ex.: endereço guardado de outro login) volta para o Dashboard.
  useEffect(() => {
    if (!isAuthenticated) return; // antes do login o papel ainda não é conhecido
    const permitidas = role === 'cliente' ? ABAS_CLIENTE : ABAS_AGENCIA;
    if (!permitidas.includes(currentTab) || (currentTab === 'equipe' && role !== 'admin')) setCurrentTabState('dashboard');
    if (currentTab === 'cliente' && clienteVisaoId != null && role !== 'cliente') setActiveClientId(clienteVisaoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, isAuthenticated]);
  // O Kanban é uma visão do Calendário: 'kanban' abre o Calendário já nessa visão.
  const [visaoPedida, setVisaoPedida] = useState<{ modo: ViewMode; n: number } | null>(null);
  const setCurrentTab = (tab: string) => {
    if (tab === 'kanban') {
      setVisaoPedida((p) => ({ modo: 'kanban', n: (p?.n || 0) + 1 }));
      setCurrentTabState('calendario');
      return;
    }
    setVisaoPedida(null);
    setCurrentTabState(tab);
  };
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isNewTask, setIsNewTask] = useState(false);
  const [novaDefaults, setNovaDefaults] = useState<NovaDemandaDefaults | undefined>();
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const [isBriefingModalOpen, setIsBriefingModalOpen] = useState(false);
  const [briefingJaAberto, setBriefingJaAberto] = useState(false);
  useEffect(() => {
    if (isBriefingModalOpen) setBriefingJaAberto(true);
  }, [isBriefingModalOpen]);
  const [briefingClientId, setBriefingClientId] = useState<number>(currentClient?.id || 1);
  const [calendarClientFilter, setCalendarClientFilter] = useState<number | null>(null);
  // Lista de navegação no computador: aberta ou recolhida (lembrada neste navegador).
  // Prefixo "portal_": as chaves "vic_" são de versões antigas e o AppContext as apaga ao abrir.
  const [menuAberto, setMenuAberto] = useState<boolean>(() => {
    try {
      return localStorage.getItem('portal_menu_aberto') === '1';
    } catch {
      return false;
    }
  });
  const alternarMenu = (aberto: boolean) => {
    setMenuAberto(aberto);
    try {
      localStorage.setItem('portal_menu_aberto', aberto ? '1' : '0');
    } catch {
      // sem localStorage: vale só nesta visita
    }
  };

  // Avisos de gravação recusada (ver avisarErro no AppContext).
  const [erroTela, setErroTela] = useState<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ouvir = (e: Event) => {
      setErroTela((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setErroTela(null), 7000);
    };
    window.addEventListener('portal:erro', ouvir);
    return () => {
      window.removeEventListener('portal:erro', ouvir);
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (role === 'cliente' && currentClient && !currentClient.liberado) {
      if (currentTab !== 'jornada') {
        setCurrentTab('jornada');
      }
    }
  }, [role, currentClient, currentTab]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#1d1d1b] text-neutral-400 flex items-center justify-center text-sm">
        Carregando o portal...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginView onLoginSuccess={() => undefined} />;
  }

  const handleOpenBriefing = (clientId?: number) => {
    setBriefingClientId(clientId || currentClient?.id || 1);
    setIsBriefingModalOpen(true);
  };

  const handleOpenTask = (task: Task) => {
    setSelectedTask(task);
    setIsNewTask(false);
    setIsTaskModalOpen(true);
  };

  const handleOpenTaskById = (taskId: number) => {
    const found = tasks.find((t) => t.id === taskId);
    if (found) {
      setSelectedTask(found);
      setIsNewTask(false);
      setIsTaskModalOpen(true);
    }
  };

  // Pode vir com campos preenchidos; chamado direto de um onClick, o argumento é o evento e é ignorado.
  const handleOpenNewTask = (d?: NovaDemandaDefaults | React.SyntheticEvent) => {
    setNovaDefaults(d && typeof d === 'object' && !('nativeEvent' in d) ? (d as NovaDemandaDefaults) : undefined);
    setSelectedTask(null);
    setIsNewTask(true);
    setIsTaskModalOpen(true);
  };

  const handleOpenNewRequest = () => {
    setCurrentTab('solicitacoes');
  };

  const handleOpenCliente = (clientId: number) => {
    setClienteVisaoId(clientId);
    setActiveClientId(clientId);
    setCurrentTab('cliente');
  };

  const handleSelectClientTasks = (clientId: number) => {
    setCalendarClientFilter(clientId);
    setCurrentTab('calendario');
  };

  return (
    <div
      className={`min-h-screen bg-[#efefef] text-[#1d1d1b] flex flex-col font-sans w-full max-w-full overflow-x-clip transition-[padding] duration-200 ${
        menuAberto ? 'lg:pl-60' : ''
      }`}
    >
      <Navbar
        menuAberto={menuAberto}
        onAlternarMenu={alternarMenu}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenNewTask={handleOpenNewTask}
        onOpenNewRequest={handleOpenNewRequest}
        // Agência: o sininho abre o Feed (as notificações numa página). Cliente: a gaveta de avisos.
        onOpenNotifications={() => (role !== 'cliente' ? setCurrentTab('feed') : setIsNotificationDrawerOpen(true))}
        onSelectTask={handleOpenTask}
        onSelectClient={role === 'cliente' ? handleSelectClientTasks : handleOpenCliente}
        onOpenBriefing={handleOpenBriefing}
      />

      <main className="flex-1 max-w-[1700px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 overflow-x-clip">
        <Suspense fallback={<Carregando />}>
        {currentTab === 'dashboard' && (
          <DashboardView
            onSelectTask={handleOpenTask}
            onNavigateTab={setCurrentTab}
            onOpenNewTask={handleOpenNewTask}
            onOpenNewRequest={handleOpenNewRequest}
          />
        )}

        {currentTab === 'agenda' && role !== 'cliente' && <AgendaView onSelectTask={handleOpenTask} onAbrirInterna={() => setCurrentTab('internas')} />}

        {(currentTab === 'metas' || currentTab === 'internas') && role !== 'cliente' && (
          <DashboardView
            secao={currentTab}
            onSelectTask={handleOpenTask}
            onNavigateTab={setCurrentTab}
            onOpenNewTask={handleOpenNewTask}
            onOpenNewRequest={handleOpenNewRequest}
          />
        )}

        {currentTab === 'relatorios' && <RelatoriosView />}

        {currentTab === 'feed' && role !== 'cliente' && (
          <FeedView onNavigateTab={setCurrentTab} onOpenTaskById={handleOpenTaskById} />
        )}

        {currentTab === 'clientes' && (
          <WorkflowView onSelectClientTasks={handleSelectClientTasks} onOpenCliente={handleOpenCliente} />
        )}

        {currentTab === 'cliente' && role !== 'cliente' && clienteVisaoId != null && (
          <ClienteView
            clienteId={clienteVisaoId}
            onTrocarCliente={handleOpenCliente}
            onVoltar={() => setCurrentTab('clientes')}
            onSelectTask={handleOpenTask}
            onOpenNewTask={handleOpenNewTask}
            onOpenBriefing={handleOpenBriefing}
            onVerCalendario={handleSelectClientTasks}
            onNavigateTab={setCurrentTab}
          />
        )}

        {currentTab === 'calendario' && (
          <CalendarView
            key={visaoPedida?.n ?? 0}
            initialViewMode={visaoPedida?.modo}
            onSelectTask={handleOpenTask}
            onOpenNewTask={handleOpenNewTask}
            preselectedClientId={calendarClientFilter}
          />
        )}

        {currentTab === 'aprovacao' && (
          <ApprovalView onSelectTask={handleOpenTask} />
        )}

        {currentTab === 'solicitacoes' && (
          <RequestsView onSelectTask={handleOpenTask} />
        )}

        {currentTab === 'jornada' && <JornadaView />}

        {currentTab === 'equipe' && <TeamView />}

        {currentTab === 'auditoria' && (
          <AuditLogView preselectedClientId={calendarClientFilter} onOpenTaskById={handleOpenTaskById} />
        )}
        </Suspense>
      </main>

      {/* Task Inspection / Creation Modal */}
      {/* Montado a cada abertura (key) para o formulário sempre começar com os dados da demanda certa */}
      {isTaskModalOpen && (
        <Suspense fallback={null}>
        <TaskModal
          key={isNewTask ? 'nova' : `demanda-${selectedTask?.id}`}
          task={selectedTask}
          isOpen={isTaskModalOpen}
          onClose={() => setIsTaskModalOpen(false)}
          isNew={isNewTask}
          defaults={isNewTask ? novaDefaults : undefined}
        />
        </Suspense>
      )}

      {/* Notifications Drawer */}
      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
        onNavigateTab={setCurrentTab}
        onOpenTaskById={handleOpenTaskById}
      />

      {/* Briefing Modal */}
      {/* Baixado na primeira abertura e mantido montado depois (não perde o que estava aberto). */}
      {(isBriefingModalOpen || briefingJaAberto) && (
        <Suspense fallback={null}>
          <BriefingModal isOpen={isBriefingModalOpen} onClose={() => setIsBriefingModalOpen(false)} clientId={briefingClientId} />
        </Suspense>
      )}

      {erroTela && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md bg-rose-700 text-white px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-start gap-3"
        >
          <span className="flex-1">{erroTela}</span>
          <button type="button" onClick={() => setErroTela(null)} className="text-white/80 hover:text-white" aria-label="Fechar aviso">
            ✕
          </button>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-auto bg-[#1d1d1b] text-neutral-400 py-6 border-t border-neutral-800 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-display text-white">vic.</span>
            <span>· Portal do Cliente & Central Operacional VIC Brands</span>
          </div>

          <div className="flex items-center gap-4">
            <span>v2.5</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  // Link público de uma demanda: abre sem login e sem carregar o portal.
  const publico = window.location.pathname.match(/^\/d\/([a-zA-Z0-9]+)\/?$/);
  if (publico)
    return (
      <Suspense fallback={null}>
        <DemandaPublica token={publico[1]} />
      </Suspense>
    );
  // Links antigos do portal PHP: /d.php?t=código
  const tokenAntigo = window.location.pathname === '/d.php' ? new URLSearchParams(window.location.search).get('t') : null;
  if (tokenAntigo)
    return (
      <Suspense fallback={null}>
        <DemandaPublica token={tokenAntigo} />
      </Suspense>
    );

  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;

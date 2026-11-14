import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { NotificationDrawer } from './components/NotificationDrawer';
import { TaskModal } from './components/TaskModal';
import { DashboardView } from './views/DashboardView';
import { WorkflowView } from './views/WorkflowView';
import { ClienteView } from './views/ClienteView';
import { CalendarView, ViewMode } from './views/CalendarView';
import { ApprovalView } from './views/ApprovalView';
import { RequestsView } from './views/RequestsView';
import { JornadaView } from './views/JornadaView';
import { TeamView } from './views/TeamView';
import { AuditLogView } from './views/AuditLogView';
import { FeedView } from './views/FeedView';
import { DemandaPublica } from './views/DemandaPublica';
import { RelatoriosView } from './views/RelatoriosView';
import { DesafioView } from './views/DesafioView';
import { AgendaView } from './views/AgendaView';
import { BriefingModal } from './components/BriefingModal';
import { LoginView } from './views/LoginView';
import { Task, NovaDemandaDefaults } from './types';

const AppContent: React.FC = () => {
  const { role, currentClient, tasks, isAuthenticated, authReady, setActiveClientId } = useApp();
  // Ficha do cliente (tudo dele numa tela só)
  const [clienteVisaoId, setClienteVisaoId] = useState<number | null>(null);
  const [currentTab, setCurrentTabState] = useState('dashboard');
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
    return <LoginView onLoginSuccess={() => setCurrentTab('dashboard')} />;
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
        onOpenNotifications={() => setIsNotificationDrawerOpen(true)}
        onSelectTask={handleOpenTask}
        onSelectClient={role === 'cliente' ? handleSelectClientTasks : handleOpenCliente}
        onOpenBriefing={handleOpenBriefing}
      />

      <main className="flex-1 max-w-[1700px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 overflow-x-clip">
        {currentTab === 'dashboard' && (
          <DashboardView
            onSelectTask={handleOpenTask}
            onNavigateTab={setCurrentTab}
            onOpenNewTask={handleOpenNewTask}
            onOpenNewRequest={handleOpenNewRequest}
          />
        )}

        {currentTab === 'agenda' && role !== 'cliente' && <AgendaView onSelectTask={handleOpenTask} />}

        {currentTab === 'relatorios' && <RelatoriosView />}

        {currentTab === 'feed' && role !== 'cliente' && (
          <FeedView onSelectTask={handleOpenTask} onNavigateTab={setCurrentTab} />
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

        {currentTab === 'desafios' && role !== 'cliente' && <DesafioView />}

        {currentTab === 'equipe' && <TeamView />}

        {currentTab === 'auditoria' && (
          <AuditLogView preselectedClientId={calendarClientFilter} onOpenTaskById={handleOpenTaskById} />
        )}
      </main>

      {/* Task Inspection / Creation Modal */}
      {/* Montado a cada abertura (key) para o formulário sempre começar com os dados da demanda certa */}
      {isTaskModalOpen && (
        <TaskModal
          key={isNewTask ? 'nova' : `demanda-${selectedTask?.id}`}
          task={selectedTask}
          isOpen={isTaskModalOpen}
          onClose={() => setIsTaskModalOpen(false)}
          isNew={isNewTask}
          defaults={isNewTask ? novaDefaults : undefined}
        />
      )}

      {/* Notifications Drawer */}
      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
        onNavigateTab={setCurrentTab}
        onOpenTaskById={handleOpenTaskById}
      />

      {/* Briefing Modal */}
      <BriefingModal
        isOpen={isBriefingModalOpen}
        onClose={() => setIsBriefingModalOpen(false)}
        clientId={briefingClientId}
      />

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
  if (publico) return <DemandaPublica token={publico[1]} />;
  // Links antigos do portal PHP: /d.php?t=código
  const tokenAntigo = window.location.pathname === '/d.php' ? new URLSearchParams(window.location.search).get('t') : null;
  if (tokenAntigo) return <DemandaPublica token={tokenAntigo} />;

  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;

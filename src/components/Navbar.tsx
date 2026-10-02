import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole, Task } from '../types';
import { GlobalSearch } from './GlobalSearch';
import { MinhaContaModal } from './MinhaContaModal';
import {
  KeyRound,
  Rss,
  BarChart3,
  Calendar as CalendarIcon,
  CheckCircle2,
  Users,
  LayoutGrid,
  FileSpreadsheet,
  FileText,
  Compass,
  Bell,
  PlusCircle,
  Menu,
  X,
  ShieldCheck,
  Kanban,
  LogOut,
  History,
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenNewTask: () => void;
  onOpenNewRequest: () => void;
  onOpenNotifications: () => void;
  onSelectTask: (task: Task) => void;
  onSelectClient?: (clientId: number) => void;
  onOpenBriefing?: (clientId?: number) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onOpenNewTask,
  onOpenNewRequest,
  onOpenNotifications,
  onSelectTask,
  onSelectClient,
  onOpenBriefing,
}) => {
  const {
    role,
    clients,
    team,
    activeClientId,
    setActiveClientId,
    activeTeamMemberId,
    setActiveTeamMemberId,
    tasks,
    jornada,
    unreadNotificationsCount,
    logout,
    currentUser,
    currentClient,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  // Count pending items
  const pendingRequestsCount = tasks.filter(
    (t) => t.origem === 'cliente' && t.status === 'tarefa'
  ).length;

  const pendingApprovalsCount = tasks.filter(
    (t) =>
      (t.status === 'aprovacao_copy' || t.status === 'aprovacao_final') &&
      (role === 'cliente' ? t.cliente_id === activeClientId : true)
  ).length;

  // Filter tabs by role with concise labels
  const getNavItems = () => {
    if (role === 'cliente') {
      const client = clients.find((c) => c.id === activeClientId);
      const briefingStep = jornada.find(
        (j) => j.cliente_id === activeClientId && j.passo === 'briefing'
      );
      const isBriefingDone = briefingStep?.status === 'concluido';

      if (client && !client.liberado) {
        return [
          { id: 'jornada', label: 'Início & Jornada', icon: Compass },
          {
            id: 'briefing',
            label: 'Briefing Estratégico',
            icon: FileText,
            badge: !isBriefingDone ? 'Preencher' : undefined,
          },
        ];
      }
      return [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
        {
          id: 'briefing',
          label: 'Briefing',
          icon: FileText,
          badge: !isBriefingDone ? 'Pendente' : undefined,
        },
        { id: 'aprovacao', label: 'Aprovações', icon: CheckCircle2, badge: pendingApprovalsCount },
        { id: 'solicitacoes', label: 'Solicitações', icon: FileSpreadsheet },
        { id: 'calendario', label: 'Calendário', icon: CalendarIcon },
        { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
        { id: 'jornada', label: 'Jornada', icon: Compass },
      ];
    }

    // Admin & Equipe
    return [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
      { id: 'feed', label: 'Feed', icon: Rss },
      { id: 'clientes', label: 'Workflow', icon: Users, badge: pendingRequestsCount },
      { id: 'kanban', label: 'Kanban', icon: Kanban },
      { id: 'calendario', label: 'Calendário', icon: CalendarIcon },
      { id: 'aprovacao', label: 'Aprovações', icon: CheckCircle2, badge: pendingApprovalsCount },
      { id: 'solicitacoes', label: 'Solicitações', icon: FileSpreadsheet, badge: pendingRequestsCount },
      { id: 'jornada', label: 'Jornada', icon: Compass },
      { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
      { id: 'auditoria', label: 'Auditoria', icon: History },
      ...(role === 'admin' ? [{ id: 'equipe', label: 'Equipe', icon: ShieldCheck }] : []),
    ];
  };

  const navItems = getNavItems();

  const irPara = (id: string) => {
    if (id === 'briefing') onOpenBriefing?.(activeClientId);
    else setCurrentTab(id);
    setMobileMenuOpen(false);
  };

  // Lista de navegação (coluna da esquerda): itens + ações da conta no rodapé.
  const listaNavegacao = (
    <nav className="flex flex-col h-full">
      <p className="px-4 pt-5 pb-2 text-[10px] font-bold uppercase tracking-widest text-neutral-500">Navegação</p>
      <ul className="flex-1 overflow-y-auto px-2 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          const temBadge = item.badge && (typeof item.badge === 'number' ? item.badge > 0 : true);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => irPara(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  isActive ? 'bg-[#cfd53f] text-[#1d1d1b]' : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {temBadge ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#ba327f] text-white shrink-0">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-neutral-800 px-2 py-3 space-y-0.5">
        <button
          type="button"
          onClick={() => {
            onOpenNotifications();
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors"
        >
          <Bell className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left">Notificações</span>
          {unreadNotificationsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#ba327f] text-white">{unreadNotificationsCount}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setIsAccountOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors"
        >
          <KeyRound className="w-4 h-4 shrink-0 text-[#cfd53f]" />
          <span className="flex-1 text-left">Minha conta</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            logout();
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-rose-400 hover:bg-rose-950/50 hover:text-rose-300 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left">Sair</span>
        </button>
      </div>
    </nav>
  );

  return (
    <>
      {/* Coluna de navegação: fixa à esquerda no computador */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-60 flex-col bg-[#1d1d1b] text-white border-r border-neutral-800">
        {listaNavegacao}
      </aside>

      {/* No celular, a mesma lista abre por cima, pelo botão ☰ */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 max-w-[80vw] bg-[#1d1d1b] text-white shadow-2xl">{listaNavegacao}</div>
          <button type="button" aria-label="Fechar menu" onClick={() => setMobileMenuOpen(false)} className="flex-1 bg-black/60" />
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#1d1d1b] text-white border-b border-neutral-800 shadow-md w-full">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-3 px-2 sm:px-4 lg:px-6">
          <div className="flex items-center gap-2 min-w-0">
            {/* ☰ só no celular */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors shrink-0"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <GlobalSearch onSelectTask={onSelectTask} onNavigateTab={setCurrentTab} onSelectClient={onSelectClient} />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Notifications Bell */}
            <button
              onClick={onOpenNotifications}
              className="relative p-2 rounded-full text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors shrink-0"
              title={unreadNotificationsCount > 0 ? `${unreadNotificationsCount} novas notificações` : 'Central de Notificações'}
            >
              <Bell className="w-5 h-5 text-neutral-200" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#ba327f] text-white text-[9px] font-black flex items-center justify-center">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Ação rápida */}
            {role === 'cliente' ? (
              <button
                onClick={onOpenNewRequest}
                className="flex items-center gap-1 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Nova Solicitação</span>
                <span className="sm:hidden">Pedir</span>
              </button>
            ) : role === 'admin' ? (
              <button
                onClick={onOpenNewTask}
                className="flex items-center gap-1 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Demanda</span>
                <span className="sm:hidden">Criar</span>
              </button>
            ) : null}

            {/* Quem está logado / cliente em foco */}
            {role === 'cliente' ? (
              <div
                className="hidden sm:flex items-center gap-1.5 bg-neutral-900 border border-neutral-700/80 rounded-full px-3 py-1.5 text-xs text-[#cfd53f] font-bold max-w-[200px] shrink-0"
                title={`Conectado como ${currentClient?.nome_empresa || currentUser?.nome || 'Cliente'}`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="truncate">{currentClient?.nome_empresa || currentUser?.nome || 'Cliente'}</span>
              </div>
            ) : role === 'equipe' ? (
              <div
                className="hidden sm:flex items-center gap-1.5 bg-neutral-900 border border-neutral-700/80 rounded-full px-3 py-1.5 text-xs text-sky-400 font-bold max-w-[200px] shrink-0"
                title={`Conectado como ${currentUser?.nome || 'Equipe'}`}
              >
                <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                <span className="truncate">{currentUser?.nome || 'Equipe VIC'}</span>
              </div>
            ) : (
              <div className="hidden sm:flex items-center bg-neutral-900 border border-neutral-700 rounded-full px-2 py-1 text-xs max-w-[190px] shrink-0">
                <select
                  value={`cliente_${activeClientId}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('cliente_')) setActiveClientId(parseInt(val.replace('cliente_', ''), 10));
                  }}
                  className="bg-transparent text-white font-medium text-xs focus:outline-none cursor-pointer w-full truncate pr-1"
                  title="Cliente em foco no painel"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={`cliente_${c.id}`} className="bg-[#1d1d1b] text-white">
                      {c.nome_empresa}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Logo no canto direito */}
            <button
              onClick={() => setCurrentTab('dashboard')}
              className="ml-1 sm:ml-3 flex items-center hover:opacity-90 transition-opacity shrink-0"
              aria-label="VIC Brands — ir para o Dashboard"
            >
              <img
                src="/logo-branca.png"
                alt="VIC Brands"
                className="h-7 sm:h-9 w-auto object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </button>
          </div>
        </div>
      </header>
      {isAccountOpen && <MinhaContaModal onClose={() => setIsAccountOpen(false)} />}
    </>
  );
};

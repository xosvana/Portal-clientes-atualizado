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

  return (
    <header className="sticky top-0 z-40 bg-[#1d1d1b] text-white border-b border-neutral-800 shadow-md w-full">
      <div className="w-full max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-3">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => setCurrentTab('dashboard')}
              className="flex items-center hover:opacity-90 transition-opacity"
              aria-label="VIC Brands Dashboard"
            >
              <img
                src="/logo-branca.png"
                alt="VIC Brands"
                className="h-8 sm:h-9 w-auto object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </button>
          </div>

          {/* Global Search Bar */}
          <div className="shrink-0">
            <GlobalSearch
              onSelectTask={onSelectTask}
              onNavigateTab={setCurrentTab}
              onSelectClient={onSelectClient}
            />
          </div>

          {/* Right Controls: Notifications, Action Button, Hierarchy Switcher, Logout, Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 bg-[#1d1d1b] pl-1 z-10">

            {/* Notifications Bell */}
            <button
              onClick={onOpenNotifications}
              className="relative p-2 rounded-full text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors shrink-0"
              title={
                unreadNotificationsCount > 0
                  ? `${unreadNotificationsCount} novas notificações`
                  : 'Central de Notificações'
              }
            >
              <Bell className="w-5 h-5 text-neutral-200" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute 0.5 top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#ba327f] text-white text-[9px] font-black flex items-center justify-center shadow-xs animate-bounce">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Quick Action Button (Only Admin or Client can create) */}
            {role === 'cliente' ? (
              <button
                onClick={onOpenNewRequest}
                className="flex items-center gap-1 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-transform hover:-translate-y-0.5 shadow-xs shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Nova Solicitação</span>
                <span className="sm:hidden">Pedir</span>
              </button>
            ) : role === 'admin' ? (
              <button
                onClick={onOpenNewTask}
                className="flex items-center gap-1 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-transform hover:-translate-y-0.5 shadow-xs shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">+ Demanda</span>
                <span className="sm:hidden">+ Criar</span>
              </button>
            ) : null}

            {/* Role & User Hierarchy Display - Clients are locked to their own company */}
            {role === 'cliente' ? (
              <div
                className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-700/80 rounded-full px-2.5 sm:px-3 py-1.5 text-xs text-[#cfd53f] font-bold max-w-[130px] sm:max-w-[200px] shrink-0"
                title={`Conectado como ${currentClient?.nome_empresa || currentUser?.nome || 'Cliente'}`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="truncate">{currentClient?.nome_empresa || currentUser?.nome || 'Cliente'}</span>
              </div>
            ) : role === 'equipe' ? (
              <div
                className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-700/80 rounded-full px-2.5 sm:px-3 py-1.5 text-xs text-sky-400 font-bold max-w-[130px] sm:max-w-[200px] shrink-0"
                title={`Conectado como ${currentUser?.nome || 'Equipe'}`}
              >
                <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                <span className="truncate">{currentUser?.nome || 'Equipe VIC'}</span>
              </div>
            ) : (
              /* Admin Only: Quick Client View Filter */
              <div className="flex items-center bg-neutral-900 border border-neutral-700 rounded-full px-2 py-1 text-xs max-w-[130px] sm:max-w-[190px] shrink-0">
                <select
                  value={`cliente_${activeClientId}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('cliente_')) {
                      const cId = parseInt(val.replace('cliente_', ''), 10);
                      setActiveClientId(cId);
                    }
                  }}
                  className="bg-transparent text-white font-medium text-xs focus:outline-none cursor-pointer w-full truncate pr-1"
                  title="Filtrar visão da agência por cliente"
                >
                  <optgroup label="👑 Gestão Agência VIC">
                    {clients.map((c) => (
                      <option
                        key={c.id}
                        value={`cliente_${c.id}`}
                        className="bg-[#1d1d1b] text-white"
                      >
                        👑 {c.nome_empresa}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            )}

            {/* Minha conta (troca de senha) */}
            <button
              type="button"
              onClick={() => setIsAccountOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold text-neutral-300 hover:text-white bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 transition-all shrink-0"
              title="Minha conta: trocar senha"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#cfd53f]" />
              <span className="hidden lg:inline text-[11px] font-bold">Minha conta</span>
            </button>

            {/* Logout Button */}
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold text-neutral-300 hover:text-white bg-neutral-900 hover:bg-rose-950/60 border border-neutral-700 hover:border-rose-500/50 transition-all shrink-0 shadow-xs group"
              title="Sair do Portal e voltar para a tela de login"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400 group-hover:scale-110 transition-transform" />
              <span className="hidden lg:inline text-[11px] font-bold">Sair</span>
            </button>

            {/* Hamburger menu toggle (Always visible for clean compact topbar) */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 sm:p-2 rounded-xl text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors shrink-0"
              aria-label="Abrir menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Navigation Menu Drawer (Available on all screens when clicking ☰) */}
        {mobileMenuOpen && (
          <div className="py-4 border-t border-neutral-800 space-y-3 w-full animate-in fade-in duration-150">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-neutral-400 px-1">
              <span>Navegação do Portal VIC Brands</span>
              <span className="text-neutral-500 font-medium">Selecione uma área</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'briefing') {
                        onOpenBriefing?.(activeClientId);
                      } else {
                        setCurrentTab(item.id);
                      }
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center justify-between p-3 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all border ${
                      isActive
                        ? 'bg-[#cfd53f] text-[#1d1d1b] border-[#cfd53f] shadow-md font-black'
                        : 'bg-neutral-900/90 hover:bg-neutral-800 text-neutral-200 border-neutral-800 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (typeof item.badge === 'number' ? item.badge > 0 : true) ? (
                      <span
                        className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                          isActive
                            ? 'bg-[#ba327f] text-white'
                            : 'bg-[#ba327f] text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Quick Actions & Session in Drawer */}
            <div className="pt-3 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  onOpenNotifications();
                  setMobileMenuOpen(false);
                }}
                className="flex items-center gap-2 text-neutral-400 hover:text-white transition-colors"
              >
                <Bell className="w-4 h-4 text-[#cfd53f]" />
                <span>Central de Notificações</span>
                {unreadNotificationsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ba327f] text-white">
                    {unreadNotificationsCount} novas
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsAccountOpen(true);
                }}
                className="flex items-center gap-2 text-neutral-400 hover:text-white transition-colors"
              >
                <KeyRound className="w-4 h-4 text-[#cfd53f]" />
                <span>Minha conta / trocar senha</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="flex items-center gap-1.5 text-rose-400 hover:text-rose-300 font-bold transition-colors ml-auto"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair do Portal</span>
              </button>
            </div>
          </div>
        )}
      </div>
      {isAccountOpen && <MinhaContaModal onClose={() => setIsAccountOpen(false)} />}
    </header>
  );
};

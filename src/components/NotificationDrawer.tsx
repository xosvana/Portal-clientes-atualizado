import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AppNotification, NotificationType } from '../types';
import {
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  FileSpreadsheet,
  MessageSquare,
  Sparkles,
  X,
  CheckCheck,
  Trash2,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: string) => void;
  onOpenTaskById?: (taskId: number) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
  onOpenTaskById,
}) => {
  const {
    userNotifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearNotifications,
  } = useApp();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!isOpen) return null;

  const filteredList = userNotifications.filter((n) => {
    if (filter === 'unread') return !n.read;
    return true;
  });

  const getNotifIcon = (type: NotificationType) => {
    switch (type) {
      case 'approval_request':
        return <Sparkles className="w-4 h-4 text-[#e0a800]" />;
      case 'approval_approved':
        return <CheckCircle2 className="w-4 h-4 text-[#3e8e41]" />;
      case 'approval_rejected':
        return <Edit3 className="w-4 h-4 text-[#e8652b]" />;
      case 'request_received':
        return <FileSpreadsheet className="w-4 h-4 text-[#ba327f]" />;
      case 'comment_added':
        return <MessageSquare className="w-4 h-4 text-[#7b3fe4]" />;
      case 'task_updated':
      default:
        return <Clock className="w-4 h-4 text-[#0025ff]" />;
    }
  };

  const getNotifBadgeColor = (type: NotificationType) => {
    switch (type) {
      case 'approval_request':
        return 'bg-amber-100 text-amber-900 border-amber-200';
      case 'approval_approved':
        return 'bg-emerald-100 text-emerald-900 border-emerald-200';
      case 'approval_rejected':
        return 'bg-orange-100 text-orange-900 border-orange-200';
      case 'request_received':
        return 'bg-pink-100 text-pink-900 border-pink-200';
      case 'comment_added':
        return 'bg-purple-100 text-purple-900 border-purple-200';
      case 'task_updated':
      default:
        return 'bg-blue-100 text-blue-900 border-blue-200';
    }
  };

  const handleNotificationClick = (notif: AppNotification) => {
    markNotificationAsRead(notif.id);

    if (notif.actionTab) {
      onNavigateTab(notif.actionTab);
    }

    if (notif.taskId && onOpenTaskById) {
      onOpenTaskById(notif.taskId);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex justify-end">
      {/* Background click to close */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-full sm:max-w-md bg-white h-full shadow-2xl flex flex-col z-10 border-l border-neutral-200">
        {/* Top Header */}
        <div className="p-5 bg-[#1d1d1b] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Bell className="w-5 h-5 text-[#cfd53f]" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1.5 w-4 h-4 rounded-full bg-[#ba327f] text-white text-[9px] font-black flex items-center justify-center">
                  {unreadNotificationsCount}
                </span>
              )}
            </div>
            <div>
              <h2 className="font-display text-base tracking-tight text-white uppercase leading-none">
                Notificações
              </h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Atualizações de tarefas e aprovações
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar & Filter */}
        <div className="px-5 py-3 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider transition-colors ${
                filter === 'all'
                  ? 'bg-[#1d1d1b] text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:bg-neutral-200 border border-neutral-200'
              }`}
            >
              Todas ({userNotifications.length})
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider transition-colors ${
                filter === 'unread'
                  ? 'bg-[#ba327f] text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:bg-neutral-200 border border-neutral-200'
              }`}
            >
              Não Lidas ({unreadNotificationsCount})
            </button>
          </div>

          {unreadNotificationsCount > 0 && (
            <button
              onClick={markAllNotificationsAsRead}
              className="text-[11px] font-bold text-[#0025ff] hover:underline flex items-center gap-1"
              title="Marcar todas como lidas"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Ler todas
            </button>
          )}
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredList.length === 0 ? (
            <div className="text-center py-16 text-neutral-400 space-y-2">
              <Bell className="w-8 h-8 mx-auto text-neutral-300" />
              <p className="text-xs font-semibold text-neutral-600">
                {filter === 'unread'
                  ? 'Nenhuma notificação não lida!'
                  : 'Nenhuma notificação encontrada.'}
              </p>
              <p className="text-[11px] text-neutral-400">
                Novas aprovações e mudanças de status aparecerão aqui.
              </p>
            </div>
          ) : (
            filteredList.map((notif) => {
              const badgeClass = getNotifBadgeColor(notif.type);
              return (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative group flex items-start gap-3 ${
                    !notif.read
                      ? 'bg-white border-[#cfd53f] shadow-sm hover:border-[#1d1d1b]'
                      : 'bg-neutral-50 border-neutral-200 hover:bg-white text-neutral-600'
                  }`}
                >
                  {/* Unread dot */}
                  {!notif.read && (
                    <span className="w-2 h-2 rounded-full bg-[#ba327f] absolute top-4 right-4 animate-ping" />
                  )}

                  {/* Icon */}
                  <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center shrink-0 mt-0.5">
                    {getNotifIcon(notif.type)}
                  </div>

                  {/* Text Content */}
                  <div className="flex-1 min-w-0 pr-2 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs text-neutral-900 line-clamp-1">
                        {notif.title}
                      </span>
                      {notif.clientName && (
                        <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-neutral-200 text-neutral-700">
                          {notif.clientName}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-neutral-700 leading-snug">
                      {notif.message}
                    </p>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-neutral-400 font-medium">
                        {notif.createdAt}
                      </span>
                      <span className="text-[10px] font-bold text-[#0025ff] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        Ver detalhes <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Actions */}
        {userNotifications.length > 0 && (
          <div className="p-4 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between text-xs shrink-0">
            <span className="text-neutral-400 text-[11px]">
              Total: {userNotifications.length}
            </span>
            <button
              onClick={clearNotifications}
              className="text-neutral-500 hover:text-red-600 flex items-center gap-1 font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar todas
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

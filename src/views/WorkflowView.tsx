import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { WorkflowBar } from '../components/WorkflowBar';
import { NovaSenhaField, ErroCadastro, validarNovoAcesso } from '../components/NovaSenhaField';
import { EditarClienteModal } from '../components/EditarClienteModal';
import { AcessosClientesModal } from '../components/AcessosClientesModal';
import { gerarSenha, sugerirLogin } from '../components/CredencialCliente';
import { Client } from '../types';
import {
  Users,
  Search,
  Plus,
  ArrowUpRight,
  Pencil,
  Sparkles,
  Shield,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

interface WorkflowViewProps {
  onSelectClientTasks: (clientId: number) => void;
  onOpenCliente?: (clientId: number) => void;
}

export const WorkflowView: React.FC<WorkflowViewProps> = ({ onSelectClientTasks, onOpenCliente }) => {
  const { clients, visibleClients, tasks, role, createClient, currentTeamMember } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<string>('all');
  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  // New Client Form State
  const [newNomeEmpresa, setNewNomeEmpresa] = useState('');
  const [newUsuario, setNewUsuario] = useState('');
  const [newPlano, setNewPlano] = useState<Client['plano']>('start');
  const [newBriefingTipo, setNewBriefingTipo] = useState<'posicionamento' | 'redes'>('redes');
  const [newContato, setNewContato] = useState('');
  const [newSenha, setNewSenha] = useState(() => gerarSenha());
  // O login acompanha o nome até a pessoa editar o campo à mão.
  const [loginEditado, setLoginEditado] = useState(false);
  const [acessosAbertos, setAcessosAbertos] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const clientsToDisplay = role === 'equipe' ? visibleClients : clients;

  const filteredClients = clientsToDisplay.filter((c) => {
    const matchSearch =
      c.nome_empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.usuario.toLowerCase().includes(searchTerm.toLowerCase());
    const matchPlan = selectedPlan === 'all' || c.plano === selectedPlan;
    return matchSearch && matchPlan;
  });

  const handleCreateClient = async (e: React.FormEvent) => {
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
      await createClient(
        {
          nome_empresa: newNomeEmpresa,
          usuario: newUsuario,
          ativo: true,
          etapa_workflow: 'planejamento',
          plano: newPlano,
          briefing_tipo: newBriefingTipo,
          liberado: false, // In onboarding by default
          contato: newContato || undefined,
        },
        newSenha
      );
      setNewNomeEmpresa('');
      setNewUsuario('');
      setNewContato('');
      setNewSenha(gerarSenha());
      setLoginEditado(false);
      setIsNewClientModalOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Não foi possível cadastrar o cliente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest">
            Gestão Operacional
          </span>
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
            Clientes & <span className="text-[#cfd53f]">Workflow</span>
          </h1>
          <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-xl">
            Acompanhe o estágio de cada cliente na esteira de produção. Clique em qualquer etapa para
            avançar o status instantaneamente.
          </p>
        </div>

        {role === 'admin' && (
          <div className="flex flex-wrap gap-2 shrink-0 self-start md:self-auto">
          <button
            onClick={() => setAcessosAbertos(true)}
            className="flex items-center gap-2 bg-neutral-800 text-white hover:bg-neutral-700 border border-neutral-700 font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-full"
          >
            Logins e senhas
          </button>
          <button
            onClick={() => setIsNewClientModalOpen(true)}
            className="flex items-center gap-2 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-full transition-transform hover:-translate-y-0.5 shadow-md shrink-0 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            + Novo Cliente
          </button>
          </div>
        )}
      </div>

      {/* Team Member Role Banner */}
      {role === 'equipe' && currentTeamMember && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 text-xs text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold">👤 Visão Restrita da Equipe:</span>
            <span>
              Logado como <strong>{currentTeamMember.nome}</strong> ({currentTeamMember.cargo}). Exibindo apenas os clientes vinculados à sua carteira.
            </span>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-200 text-blue-900 self-start sm:self-auto">
            {clientsToDisplay.length} clientes atribuídos
          </span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por cliente ou @usuario..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-neutral-50 border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-neutral-500 font-semibold shrink-0">Plano:</span>
          <select
            value={selectedPlan}
            onChange={(e) => setSelectedPlan(e.target.value)}
            className="text-xs bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-neutral-800 focus:outline-none font-medium"
          >
            <option value="all">Todos os Planos</option>
            <option value="start">Start</option>
            <option value="thunder">Thunder</option>
            <option value="rocket">Rocket</option>
            <option value="branding">Branding</option>
            <option value="personalizado">Personalizado</option>
            <option value="">Sem plano</option>
          </select>
          <span className="text-xs text-neutral-400 font-medium ml-2">
            ({filteredClients.length} clientes)
          </span>
        </div>
      </div>

      {/* Clients List with Live Esteira */}
      <div className="space-y-4">
        {filteredClients.map((client) => {
          const clientTasks = tasks.filter((t) => t.cliente_id === client.id);
          const pendingRequests = clientTasks.filter(
            (t) => t.origem === 'cliente' && t.status === 'tarefa'
          ).length;
          const inApprovalCount = clientTasks.filter(
            (t) => t.status === 'aprovacao_copy' || t.status === 'aprovacao_final'
          ).length;
          const inProductionCount = clientTasks.filter(
            (t) => t.status !== 'programado' && t.status !== 'concluido' && t.status !== 'tarefa'
          ).length;

          return (
            <div
              key={client.id}
              className="bg-white p-5 sm:p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4 hover:border-neutral-300 transition-all"
            >
              {/* Client Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-neutral-400">@{client.usuario}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-700">
                      {client.plano ? `Plano ${client.plano}` : 'Sem plano'}
                    </span>
                    {client.ativo === false && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-800 text-white">
                        Acesso desativado
                      </span>
                    )}
                    {!client.liberado && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#ba327f] text-white">
                        Em Onboarding
                      </span>
                    )}
                    {pendingRequests > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#ba327f] text-white animate-pulse">
                        {pendingRequests} {pendingRequests === 1 ? 'solicitação' : 'solicitações'}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-display text-neutral-900 tracking-tight">
                    <button
                      type="button"
                      onClick={() => onOpenCliente?.(client.id)}
                      className="text-left hover:text-[#0025ff] hover:underline"
                      title="Ver tudo deste cliente"
                    >
                      {client.nome_empresa}
                    </button>
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-3 max-w-full">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600 bg-neutral-50 px-3 py-1.5 rounded-xl border border-neutral-200 max-w-full">
                    <span>
                      <strong>{clientTasks.length}</strong> demandas
                    </span>
                    <span>·</span>
                    <span className={inApprovalCount > 0 ? 'text-[#ba327f] font-bold' : ''}>
                      <strong>{inApprovalCount}</strong> em aprovação
                    </span>
                    <span>·</span>
                    <span>
                      <strong>{inProductionCount}</strong> em produção
                    </span>
                  </div>

                  {role === 'admin' && (
                    <button
                      onClick={() => setEditingClient(client)}
                      className="p-2 rounded-xl bg-neutral-100 hover:bg-[#cfd53f] text-neutral-800 transition-colors"
                      title="Editar, desativar ou excluir o cliente"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                  {onOpenCliente && (
                    <button
                      onClick={() => onOpenCliente(client.id)}
                      className="px-3 py-2 rounded-xl bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] text-xs font-bold uppercase transition-colors"
                      title="Ver tudo deste cliente"
                    >
                      Ver cliente
                    </button>
                  )}
                  <button
                    onClick={() => onSelectClientTasks(client.id)}
                    className="p-2 rounded-xl bg-neutral-100 hover:bg-[#cfd53f] text-neutral-800 transition-colors"
                    title="Ver tarefas no calendário"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Interactive Esteira Bar */}
              <WorkflowBar client={client} />
            </div>
          );
        })}
      </div>

      {acessosAbertos && <AcessosClientesModal onClose={() => setAcessosAbertos(false)} />}
      {editingClient && <EditarClienteModal client={editingClient} onClose={() => setEditingClient(null)} />}

      {/* New Client Modal */}
      {isNewClientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="font-display text-lg text-neutral-900 uppercase">
                + Cadastrar Novo Cliente
              </h3>
              <button
                onClick={() => setIsNewClientModalOpen(false)}
                className="text-neutral-400 hover:text-black p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
                  Razão Social / Nome Fantasia
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Pátio Gourmet Restaurante"
                  value={newNomeEmpresa}
                  onChange={(e) => {
                    setNewNomeEmpresa(e.target.value);
                    if (!loginEditado) setNewUsuario(sugerirLogin(e.target.value));
                  }}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
                  Usuário de Acesso (@login)
                </label>
                <input
                  type="text"
                  required
                  placeholder="patiogourmet"
                  value={newUsuario}
                  onChange={(e) => {
                    setNewUsuario(e.target.value);
                    setLoginEditado(true);
                  }}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <NovaSenhaField value={newSenha} onChange={setNewSenha} rotulo="Senha (gerada; pode trocar)" />
                </div>
                <button
                  type="button"
                  onClick={() => setNewSenha(gerarSenha())}
                  className="mb-5 px-3 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-[#cfd53f] shrink-0"
                >
                  Gerar outra
                </button>
              </div>
              <p className="text-[11px] text-neutral-500 -mt-2">O login e a senha ficam guardados: a administração vê em "Logins e senhas".</p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
                    Plano Contratado
                  </label>
                  <select
                    value={newPlano}
                    onChange={(e) => setNewPlano(e.target.value as Client['plano'])}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  >
                    <option value="start">Start</option>
                    <option value="thunder">Thunder</option>
                    <option value="rocket">Rocket</option>
                    <option value="branding">Branding</option>
                    <option value="personalizado">Personalizado</option>
                    <option value="">Sem plano</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
                    Tipo de Briefing
                  </label>
                  <select
                    value={newBriefingTipo}
                    onChange={(e) => setNewBriefingTipo(e.target.value as 'posicionamento' | 'redes')}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  >
                    <option value="redes">Gestão de Redes</option>
                    <option value="posicionamento">Posicionamento de Marca</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
                  E-mail de Contato
                </label>
                <input
                  type="email"
                  placeholder="contato@cliente.com"
                  value={newContato}
                  onChange={(e) => setNewContato(e.target.value)}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <ErroCadastro message={createError} />

              <div className="flex justify-end gap-2 pt-2">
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
                  className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors shadow-md disabled:opacity-50"
                >
                  {isSaving ? 'Salvando...' : 'Salvar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

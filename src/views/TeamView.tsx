import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ShieldCheck, UserPlus, Users, Briefcase, Check, X, Plus, Pencil } from 'lucide-react';
import { NovaSenhaField, ErroCadastro, validarNovoAcesso } from '../components/NovaSenhaField';
import { EditarMembroModal } from '../components/EditarMembroModal';
import { EditarAdminModal } from '../components/EditarAdminModal';
import { gerarSenha, sugerirLogin } from '../components/CredencialCliente';
import { TeamMember, UserAccount } from '../types';

export const TeamView: React.FC = () => {
  const { team, clients, updateTeamMemberClients, createTeamMember, createAdmin, administradores, currentUser, role } = useApp();
  const [papelNovo, setPapelNovo] = useState<'equipe' | 'admin'>('equipe');
  const [loginEditado, setLoginEditado] = useState(false);
  const [editandoAdmin, setEditandoAdmin] = useState<UserAccount | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newNome, setNewNome] = useState('');
  const [newUsuario, setNewUsuario] = useState('');
  const [newCargo, setNewCargo] = useState('');
  const [newClientesIds, setNewClientesIds] = useState<number[]>([]);
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [newSenha, setNewSenha] = useState(() => gerarSenha());
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleToggleClient = (memberId: number, clientId: number) => {
    if (role !== 'admin') return;
    const member = team.find((m) => m.id === memberId);
    if (!member) return;

    const currentIds = member.clientes_ids;
    const updatedIds = currentIds.includes(clientId)
      ? currentIds.filter((id) => id !== clientId)
      : [...currentIds, clientId];

    updateTeamMemberClients(memberId, updatedIds);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNome.trim() || !newUsuario.trim() || (papelNovo === 'equipe' && !newCargo.trim())) return;
    const invalid = validarNovoAcesso(newUsuario, newSenha);
    if (invalid) {
      setCreateError(invalid);
      return;
    }

    setIsSaving(true);
    setCreateError(null);
    try {
      if (papelNovo === 'admin') {
        await createAdmin({ nome: newNome, usuario: newUsuario }, newSenha);
      } else {
        await createTeamMember(
          {
            nome: newNome,
            usuario: newUsuario,
            cargo: newCargo,
            ativo: true,
            clientes_ids: newClientesIds,
          },
          newSenha
        );
      }
      setNewNome('');
      setNewUsuario('');
      setNewCargo('');
      setNewSenha(gerarSenha());
      setLoginEditado(false);
      setPapelNovo('equipe');
      setNewClientesIds([]);
      setIsModalOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Não foi possível cadastrar o colaborador.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Banner */}
      <div className="bg-[#1d1d1b] text-white p-6 sm:p-8 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[#cfd53f] font-sans text-xs font-bold uppercase tracking-widest">
            Controle de Acessos & Atribuições
          </span>
          <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
            Gestão da <span className="text-[#cfd53f]">Equipe</span>
          </h1>
          <p className="text-neutral-400 text-xs sm:text-sm mt-2 max-w-xl">
            Cada membro da equipe visualiza exclusivamente os clientes e demandas atribuídos a ele.
          </p>
        </div>

        {role === 'admin' && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-full transition-transform hover:-translate-y-0.5 shadow-md shrink-0 self-start md:self-auto"
          >
            <UserPlus className="w-4 h-4" />
            + Nova pessoa
          </button>
        )}
      </div>

      {/* Administração (só a administração vê) */}
      {role === 'admin' && administradores.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl uppercase tracking-tight text-neutral-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#ba327f]" /> Administração ({administradores.length})
          </h2>
          <p className="text-xs text-neutral-500 -mt-2">Veem e alteram tudo no portal, inclusive logins e senhas dos clientes.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {administradores.map((a) => (
              <div key={a.id} className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#ba327f] text-white flex items-center justify-center font-display text-sm shrink-0">
                  {(a.nome || a.usuario).slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-neutral-900 truncate">
                    {a.nome || a.usuario}
                    {a.id === currentUser?.id && <span className="ml-1.5 text-[10px] font-bold text-[#0025ff]">(você)</span>}
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate">
                    @{a.usuario}
                    {a.ativo === false && <span className="ml-1.5 font-bold text-rose-700">· desativado</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditandoAdmin(a)}
                  className="p-1.5 rounded-lg bg-neutral-100 hover:bg-[#cfd53f] text-neutral-800 shrink-0"
                  title="Editar"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <h2 className="font-display text-xl uppercase tracking-tight text-neutral-900 flex items-center gap-2 pt-4">
            <Users className="w-5 h-5 text-[#0025ff]" /> Equipe ({team.length})
          </h2>
        </section>
      )}

      {/* Team Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {team.map((member) => {
          const assignedClients = clients.filter((c) =>
            member.clientes_ids.includes(c.id)
          );
          const isEditing = editingMemberId === member.id;

          return (
            <div
              key={member.id}
              className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-4 hover:border-neutral-300 transition-all flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-full bg-[#1d1d1b] text-[#cfd53f] flex items-center justify-center font-display text-sm">
                    {member.nome.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex items-center gap-2">
                    {member.ativo === false ? (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-neutral-200 text-neutral-700">
                        Desativado
                      </span>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Ativo
                      </span>
                    )}
                    {role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => setEditingMember(member)}
                        className="p-1.5 rounded-lg bg-neutral-100 hover:bg-[#cfd53f] text-neutral-800 transition-colors"
                        title="Editar, desativar ou excluir"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-neutral-900">{member.nome}</h3>
                  <p className="text-xs font-semibold text-neutral-500">{member.cargo}</p>
                  <span className="text-[11px] text-neutral-400">@{member.usuario}</span>
                </div>

                <div className="pt-3 border-t border-neutral-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Clientes Vinculados ({assignedClients.length})
                    </span>
                    {role === 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingMemberId(isEditing ? null : member.id)
                        }
                        className="text-[10px] font-bold text-[#0025ff] hover:underline"
                      >
                        {isEditing ? 'Concluir' : 'Gerenciar Clientes'}
                      </button>
                    )}
                  </div>

                  {/* If in edit mode (admin) */}
                  {isEditing ? (
                    <div className="space-y-1.5 pt-1">
                      {clients.map((c) => {
                        const isAssigned = member.clientes_ids.includes(c.id);
                        return (
                          <div
                            key={c.id}
                            onClick={() => handleToggleClient(member.id, c.id)}
                            className={`p-2 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                              isAssigned
                                ? 'bg-neutral-900 text-white border-neutral-900'
                                : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                            }`}
                          >
                            <span className="truncate">{c.nome_empresa}</span>
                            {isAssigned && <Check className="w-3.5 h-3.5 text-[#cfd53f]" />}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {assignedClients.length === 0 ? (
                        <span className="text-xs text-neutral-400 italic">
                          Nenhum cliente atribuído.
                        </span>
                      ) : (
                        assignedClients.map((c) => (
                          <span
                            key={c.id}
                            className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-neutral-100 text-neutral-800"
                          >
                            {c.nome_empresa}
                          </span>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {role === 'admin' && (
                <div className="pt-2 text-[11px] text-neutral-400">
                  Acesso isolado aos cards e demandas dos clientes vinculados acima.
                </div>
              )}
            </div>
          );
        })}
      </div>

      {editingMember && <EditarMembroModal member={editingMember} onClose={() => setEditingMember(null)} />}
      {editandoAdmin && <EditarAdminModal admin={editandoAdmin} onClose={() => setEditandoAdmin(null)} />}

      {/* Add Team Member Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="font-display text-lg text-neutral-900 uppercase">
                + Nova pessoa da agência
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-neutral-400 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {([
                  ['equipe', 'Equipe', 'Vê só os clientes vinculados'],
                  ['admin', 'Administração', 'Vê e altera tudo'],
                ] as const).map(([id, rot, desc]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPapelNovo(id)}
                    className={`p-3 rounded-xl border-2 text-left ${papelNovo === id ? 'border-[#1d1d1b] bg-neutral-50' : 'border-neutral-200 hover:border-neutral-400'}`}
                  >
                    <span className="block text-xs font-bold text-neutral-900">{rot}</span>
                    <span className="block text-[11px] text-neutral-500">{desc}</span>
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Gabriela Rocha"
                  value={newNome}
                  onChange={(e) => {
                    setNewNome(e.target.value);
                    if (!loginEditado) setNewUsuario(sugerirLogin(e.target.value.split(' ')[0] || ''));
                  }}
                  className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Login / Usuário
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="gabriela"
                    value={newUsuario}
                    onChange={(e) => {
                      setNewUsuario(e.target.value);
                      setLoginEditado(true);
                    }}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  />
                </div>
                {papelNovo === 'equipe' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Cargo / Função
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Copywriter"
                    value={newCargo}
                    onChange={(e) => setNewCargo(e.target.value)}
                    className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl p-2.5 text-neutral-800 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                  />
                </div>
                )}
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <NovaSenhaField value={newSenha} onChange={setNewSenha} rotulo="Senha (gerada; pode trocar)" />
                </div>
                <button type="button" onClick={() => setNewSenha(gerarSenha())} className="mb-5 px-3 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-[#cfd53f] shrink-0">
                  Gerar outra
                </button>
              </div>

              {papelNovo === 'equipe' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Vincular Clientes Iniciais
                </label>
                <div className="max-h-36 overflow-y-auto space-y-1.5 p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                  {clients.map((c) => {
                    const isChecked = newClientesIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer p-1 rounded hover:bg-neutral-100"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            setNewClientesIds((prev) =>
                              prev.includes(c.id)
                                ? prev.filter((id) => id !== c.id)
                                : [...prev, c.id]
                            );
                          }}
                          className="rounded text-[#cfd53f]"
                        />
                        <span className="truncate">{c.nome_empresa}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              )}

              <ErroCadastro message={createError} />

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
                >
                  {isSaving ? 'Cadastrando...' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

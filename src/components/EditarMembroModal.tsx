import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TeamMember } from '../types';
import { ErroCadastro } from './NovaSenhaField';
import { TrocarAcesso } from './TrocarAcesso';
import { CredencialPessoa } from './CredencialCliente';
import { CampoWhatsapp } from './CampoWhatsapp';

interface EditarMembroModalProps {
  member: TeamMember;
  onClose: () => void;
}

const inputClass =
  'w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1';

/** Edição de um colaborador pela administração: nome, cargo, acesso e exclusão. */
export const EditarMembroModal: React.FC<EditarMembroModalProps> = ({ member, onClose }) => {
  const { updateTeamMemberInfo, setTeamMemberAtivo, deleteTeamMember, promoverParaAdmin, team, usuarios } = useApp();
  const membro = team.find((t) => t.id === member.id) || member;
  const [nome, setNome] = useState(member.nome);
  const [cargo, setCargo] = useState(member.cargo);
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const ativo = member.ativo !== false;

  const run = async (acao: () => Promise<void>) => {
    setSalvando(true);
    setErro(null);
    try {
      await acao();
      onClose();
    } catch (err) {
      setErro(err instanceof Error && err.message ? err.message : 'Não foi possível concluir. Verifique a conexão e tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-neutral-200 space-y-5 my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div>
            <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">Editar Colaborador</h3>
            <p className="text-xs text-neutral-500">{membro.nome}</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-black p-1" title="Fechar" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <CredencialPessoa uid={membro.uid} usuario={membro.usuario} />
        <CampoWhatsapp uid={membro.uid || usuarios.find((u) => u.role === 'equipe' && u.equipe_id === membro.id)?.id} />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!nome.trim() || !cargo.trim()) return;
            run(() => updateTeamMemberInfo(member.id, { nome: nome.trim(), cargo: cargo.trim() }));
          }}
          className="space-y-4"
        >
          <div>
            <label className={labelClass}>Nome completo</label>
            <input type="text" required value={nome} onChange={(e) => setNome(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Cargo / função</label>
            <input type="text" required value={cargo} onChange={(e) => setCargo(e.target.value)} className={inputClass} />
          </div>

          <ErroCadastro message={erro} />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              Salvar alterações
            </button>
          </div>
        </form>

        <TrocarAcesso tipo="equipe" id={member.id} usuarioAtual={membro.usuario} />

        <div className="border-t border-neutral-100 pt-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-neutral-800">Tornar administrador(a)</p>
            <p className="text-[11px] text-neutral-500">Passa a ver e alterar tudo, inclusive logins e senhas dos clientes.</p>
          </div>
          <button
            type="button"
            disabled={salvando}
            onClick={() => {
              if (confirm(`${membro.nome} vai passar a ser administrador(a) e ver tudo no portal. Confirmar?`)) run(() => promoverParaAdmin(member.id));
            }}
            className="px-4 py-2 rounded-full text-xs font-bold uppercase shrink-0 bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] disabled:opacity-50"
          >
            Tornar admin
          </button>
        </div>

        <div className="border-t border-neutral-100 pt-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-neutral-800">{ativo ? 'Acesso ativo' : 'Acesso desativado'}</p>
            <p className="text-[11px] text-neutral-500">
              {ativo ? 'Desativar impede o login na hora.' : 'A pessoa não consegue entrar no portal.'}
            </p>
          </div>
          <button
            type="button"
            disabled={salvando}
            onClick={() => run(() => setTeamMemberAtivo(member.id, !ativo))}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase shrink-0 disabled:opacity-50 ${
              ativo ? 'bg-amber-100 text-amber-900 hover:bg-amber-200' : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
            }`}
          >
            {ativo ? 'Desativar acesso' : 'Reativar acesso'}
          </button>
        </div>

        <div className="border border-rose-200 bg-rose-50 rounded-2xl p-4 space-y-2">
          <p className="text-xs font-bold text-rose-900">Excluir colaborador</p>
          <p className="text-[11px] text-rose-800">
            Remove a pessoa da equipe e o acesso dela. As demandas e comentários continuam. Digite{' '}
            <strong>{member.usuario}</strong> para confirmar.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              placeholder={member.usuario}
              className="flex-1 text-xs bg-white border border-rose-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-400"
            />
            <button
              type="button"
              disabled={salvando || confirmacao.trim() !== member.usuario}
              onClick={() => run(() => deleteTeamMember(member.id))}
              className="px-4 py-2 rounded-full text-xs font-bold uppercase bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40"
            >
              Excluir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

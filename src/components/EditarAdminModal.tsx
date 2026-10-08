import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserAccount } from '../types';
import { ErroCadastro } from './NovaSenhaField';
import { TrocarAcesso } from './TrocarAcesso';
import { CredencialPessoa } from './CredencialCliente';
import { CampoWhatsapp } from './CampoWhatsapp';

const inputClass =
  'w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1';

/** Edição de um administrador: nome, login/senha, desativar, voltar para a equipe e excluir. */
export const EditarAdminModal: React.FC<{ admin: UserAccount; onClose: () => void }> = ({ admin: adminProp, onClose }) => {
  const { administradores, currentUser, updateAdminNome, setAdminAtivo, deleteAdmin, rebaixarParaEquipe } = useApp();
  const admin = administradores.find((a) => a.id === adminProp.id) || adminProp;
  const uid = admin.id!;
  const souEu = uid === currentUser?.id;
  const [nome, setNome] = useState(admin.nome);
  const [cargo, setCargo] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const ativo = admin.ativo !== false;

  const run = async (acao: () => Promise<void>, fechar = true) => {
    setSalvando(true);
    setErro(null);
    try {
      await acao();
      if (fechar) onClose();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível concluir.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-neutral-200 space-y-5 my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div>
            <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">Administrador</h3>
            <p className="text-xs text-neutral-500">{souEu ? 'Esta é a sua conta.' : 'Vê e altera tudo no portal.'}</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-black p-1" title="Fechar" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <CredencialPessoa uid={uid} usuario={admin.usuario} />
        <CampoWhatsapp uid={uid} />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => updateAdminNome(uid, nome));
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Nome</label>
            <input type="text" required value={nome} onChange={(e) => setNome(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={salvando || nome.trim() === admin.nome}
              className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-5 py-2 rounded-full text-xs font-bold uppercase disabled:opacity-40"
            >
              Salvar nome
            </button>
          </div>
        </form>

        <ErroCadastro message={erro} />

        {souEu ? (
          <p className="text-[11px] text-neutral-500 border-t border-neutral-100 pt-4">
            Para trocar a sua senha, use "Minha conta" no menu. Desativar, excluir ou tirar você da administração só pode ser feito por
            outra pessoa da administração.
          </p>
        ) : (
          <>
            <TrocarAcesso tipo="admin" id={uid} usuarioAtual={admin.usuario} />

            <div className="border-t border-neutral-100 pt-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-neutral-800">{ativo ? 'Acesso ativo' : 'Acesso desativado'}</p>
                <p className="text-[11px] text-neutral-500">{ativo ? 'Desativar impede o login na hora.' : 'A pessoa não consegue entrar.'}</p>
              </div>
              <button
                type="button"
                disabled={salvando}
                onClick={() => run(() => setAdminAtivo(uid, !ativo))}
                className={`px-4 py-2 rounded-full text-xs font-bold uppercase shrink-0 disabled:opacity-50 ${
                  ativo ? 'bg-amber-100 text-amber-900 hover:bg-amber-200' : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                }`}
              >
                {ativo ? 'Desativar acesso' : 'Reativar acesso'}
              </button>
            </div>

            <div className="border-t border-neutral-100 pt-4 space-y-2">
              <p className="text-xs font-bold text-neutral-800">Voltar para a equipe</p>
              <p className="text-[11px] text-neutral-500">
                Deixa de ver tudo: passa a ver só os clientes que você vincular a ela em Equipe.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  placeholder="Cargo (ex.: Designer)"
                  className={inputClass}
                />
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => {
                    if (confirm(`${admin.nome} vai sair da administração e passar para a equipe. Confirmar?`)) run(() => rebaixarParaEquipe(uid, cargo));
                  }}
                  className="px-4 py-2 rounded-full text-xs font-bold uppercase shrink-0 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-50"
                >
                  Passar para equipe
                </button>
              </div>
            </div>

            <div className="border border-rose-200 bg-rose-50 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-rose-900">Excluir administrador</p>
              <p className="text-[11px] text-rose-800">
                Remove o acesso. O que a pessoa fez (demandas, comentários, histórico) continua. Digite <strong>{admin.usuario}</strong> para
                confirmar.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={confirmacao}
                  onChange={(e) => setConfirmacao(e.target.value)}
                  placeholder={admin.usuario}
                  className="flex-1 text-xs bg-white border border-rose-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-400"
                />
                <button
                  type="button"
                  disabled={salvando || confirmacao.trim() !== admin.usuario}
                  onClick={() => run(() => deleteAdmin(uid))}
                  className="px-4 py-2 rounded-full text-xs font-bold uppercase bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40"
                >
                  Excluir
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

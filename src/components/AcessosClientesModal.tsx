import React, { useState } from 'react';
import { X, KeyRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Client } from '../types';
import { CredencialCliente } from './CredencialCliente';
import { EditarClienteModal } from './EditarClienteModal';

/** Administração: login e senha de todos os clientes num lugar só. */
export const AcessosClientesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { clients, credenciais } = useApp();
  const [editando, setEditando] = useState<Client | null>(null);
  const [busca, setBusca] = useState('');
  const semSenha = clients.filter((c) => !credenciais.some((k) => k.cliente_id === c.id && k.usuario === c.usuario)).length;
  const lista = clients.filter(
    (c) => !busca.trim() || `${c.nome_empresa} ${c.usuario}`.toLowerCase().includes(busca.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl border border-neutral-200 my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 shrink-0">
          <div>
            <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5" /> Logins e senhas
            </h3>
            <p className="text-xs text-neutral-500">
              Só a administração vê esta lista.{' '}
              {semSenha > 0 && `${semSenha} cliente(s) vieram do portal antigo sem senha registrada: use "Definir senha".`}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-neutral-400 hover:text-black p-1" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 pt-4 shrink-0">
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar cliente..."
            className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
          />
        </div>
        <div className="p-6 space-y-2 overflow-y-auto">
          {lista.map((c) => (
            <div key={c.id} className="p-3 rounded-2xl border border-neutral-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-neutral-900">{c.nome_empresa}</strong>
                {c.ativo === false && <span className="text-[10px] font-bold uppercase text-rose-700">Acesso desativado</span>}
              </div>
              <CredencialCliente client={c} compacto onDefinirSenha={() => setEditando(c)} />
            </div>
          ))}
        </div>
      </div>
      {editando && <EditarClienteModal client={editando} onClose={() => setEditando(null)} abrirAcesso />}
    </div>
  );
};

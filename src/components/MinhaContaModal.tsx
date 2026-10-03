import React, { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MIN_SENHA } from '../firebase';
import { ErroCadastro } from './NovaSenhaField';

const inputClass =
  'w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1';

/** "Minha conta": dados de quem está logado e troca da própria senha. */
export const MinhaContaModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { currentUser, changeOwnPassword } = useApp();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetir, setRepetir] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (nova !== repetir) {
      setErro('A confirmação não bate com a nova senha.');
      return;
    }
    if (nova.length < MIN_SENHA) {
      setErro(`A nova senha precisa ter pelo menos ${MIN_SENHA} caracteres.`);
      return;
    }
    setSalvando(true);
    const result = await changeOwnPassword(atual, nova);
    setSalvando(false);
    if (result.ok) {
      setOk(true);
      setAtual('');
      setNova('');
      setRepetir('');
    } else {
      setErro(result.message === 'Usuário ou senha incorretos.' ? 'A senha atual está incorreta.' : result.message || null);
    }
  };

  const papel = currentUser?.role === 'admin' ? 'Administração' : currentUser?.role === 'equipe' ? 'Equipe' : 'Cliente';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-neutral-200 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div>
            <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">Minha Conta</h3>
            <p className="text-xs text-neutral-500">
              {currentUser?.nome} · @{currentUser?.usuario} · {papel}
            </p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-black p-1" title="Fechar" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentUser?.role === 'cliente' ? (
          <div className="bg-neutral-50 border border-neutral-200 text-neutral-700 text-xs rounded-xl px-3 py-3 space-y-1">
            <p className="font-bold text-neutral-900">Seu acesso</p>
            <p>Login: <strong>@{currentUser?.usuario}</strong></p>
            <p>A senha é definida pela VIC Brands. Se precisar de uma nova, fale com a nossa equipe.</p>
          </div>
        ) : ok ? (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl px-3 py-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Senha alterada. Use a nova senha no próximo acesso.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs font-bold text-neutral-800">Trocar senha</p>
            <div>
              <label className={labelClass}>Senha atual</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={atual}
                onChange={(e) => setAtual(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Nova senha</label>
              <input
                type="password"
                required
                minLength={MIN_SENHA}
                autoComplete="new-password"
                placeholder={`Mínimo ${MIN_SENHA} caracteres`}
                value={nova}
                onChange={(e) => setNova(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Repita a nova senha</label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={repetir}
                onChange={(e) => setRepetir(e.target.value)}
                className={inputClass}
              />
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
                {salvando ? 'Salvando...' : 'Trocar senha'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

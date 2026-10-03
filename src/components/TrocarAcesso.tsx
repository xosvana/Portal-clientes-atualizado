import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NovaSenhaField, ErroCadastro } from './NovaSenhaField';
import { MIN_SENHA, isValidUsuario, normalizeUsuario } from '../firebase';
import { gerarSenha } from './CredencialCliente';

interface TrocarAcessoProps {
  tipo: 'cliente' | 'equipe' | 'admin';
  id: number | string; // cliente/equipe: número; administração: uid
  usuarioAtual: string;
  /** Chamado depois de trocar (ex.: fechar o modal). */
  onFeito?: (mensagem: string) => void;
  inicialAberto?: boolean;
}

/** Administração: troca o login e/ou define uma senha nova para um cliente ou alguém da equipe. */
export const TrocarAcesso: React.FC<TrocarAcessoProps> = ({ tipo, id, usuarioAtual, onFeito, inicialAberto }) => {
  const { changeAccess } = useApp();
  const [aberto, setAberto] = useState(!!inicialAberto);
  const [usuario, setUsuario] = useState(usuarioAtual);
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const novo = normalizeUsuario(usuario);
  const mudouLogin = novo !== usuarioAtual;

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (!isValidUsuario(novo)) return setErro('Login inválido: use de 2 a 40 letras, números, ponto, hífen ou _.');
    if (senha.length < MIN_SENHA) return setErro(`A senha precisa ter pelo menos ${MIN_SENHA} caracteres.`);
    const quem = tipo === 'cliente' ? 'o cliente' : 'a pessoa';
    if (!window.confirm(`Confirmar? A partir de agora ${quem} entra com @${novo} e a senha nova. O acesso antigo para de funcionar na hora.`)) return;
    setSalvando(true);
    try {
      await changeAccess(tipo, id, novo, senha);
      const msg = tipo === 'cliente' ? 'Pronto. O login e a senha novos já aparecem acima.' : `Pronto. Login: @${novo} · Senha: a que você definiu.`;
      setOk(msg);
      setSenha('');
      onFeito?.(msg);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível trocar o acesso. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  if (!aberto) {
    return (
      <div className="border-t border-neutral-100 pt-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-neutral-800">Login e senha</p>
          <p className="text-[11px] text-neutral-500">Defina uma senha nova ou troque o login (@{usuarioAtual}).</p>
          {ok && <p className="text-[11px] font-bold text-emerald-700 mt-1">{ok}</p>}
        </div>
        <button
          type="button"
          onClick={() => {
            setAberto(true);
            setOk(null);
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold uppercase shrink-0 bg-neutral-100 text-neutral-800 hover:bg-[#cfd53f]"
        >
          <KeyRound className="w-3.5 h-3.5" /> Definir senha
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={salvar} className="border-t border-neutral-100 pt-4 space-y-3">
      <p className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
        <KeyRound className="w-3.5 h-3.5" /> Trocar login e senha
      </p>
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">Login</label>
        <div className="flex items-center gap-1">
          <span className="text-xs text-neutral-400">@</span>
          <input
            type="text"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="off"
            className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
          />
        </div>
        {mudouLogin && <p className="text-[11px] text-amber-700 mt-1">O login @{usuarioAtual} deixa de funcionar.</p>}
      </div>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <NovaSenhaField value={senha} onChange={setSenha} rotulo="Senha nova" />
        </div>
        <button
          type="button"
          onClick={() => setSenha(gerarSenha())}
          className="mb-5 px-3 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-[#cfd53f] shrink-0"
        >
          Gerar
        </button>
      </div>
      <p className="text-[11px] text-neutral-500">
        A senha nova é obrigatória, mesmo trocando só o login (o portal não guarda a senha antiga). Demandas, jornada e histórico continuam iguais.
      </p>
      <ErroCadastro message={erro} />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setAberto(false);
            setErro(null);
            setUsuario(usuarioAtual);
            setSenha('');
          }}
          className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={salvando}
          className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-5 py-2 rounded-full text-xs font-bold uppercase disabled:opacity-50"
        >
          {salvando ? 'Trocando…' : 'Salvar acesso'}
        </button>
      </div>
    </form>
  );
};

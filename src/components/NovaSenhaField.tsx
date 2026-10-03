import React from 'react';
import { MIN_SENHA, isValidUsuario } from '../firebase';

interface NovaSenhaFieldProps {
  value: string;
  onChange: (value: string) => void;
  rotulo?: string;
}

/** Campo de senha inicial usado ao cadastrar cliente ou colaborador. */
export const NovaSenhaField: React.FC<NovaSenhaFieldProps> = ({ value, onChange, rotulo = 'Senha inicial' }) => (
  <div>
    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
      {rotulo}
    </label>
    <input
      type="text"
      required
      minLength={MIN_SENHA}
      autoComplete="new-password"
      placeholder={`Mínimo ${MIN_SENHA} caracteres`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full text-xs bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
    />
    <p className="text-[11px] text-neutral-500 mt-1">
      Envie essa senha para a pessoa por um canal privado.
    </p>
  </div>
);

/** Valida usuário e senha antes de criar a conta. Retorna a mensagem de erro, ou null. */
export const validarNovoAcesso = (usuario: string, senha: string): string | null => {
  if (!isValidUsuario(usuario)) {
    return 'Usuário inválido: use de 2 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.';
  }
  if (senha.length < MIN_SENHA) {
    return `A senha precisa ter pelo menos ${MIN_SENHA} caracteres.`;
  }
  return null;
};

/** Caixa de erro dos formulários de cadastro. */
export const ErroCadastro: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl px-3 py-2">{message}</div>
  ) : null;

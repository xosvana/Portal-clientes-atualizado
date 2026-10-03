import React, { useState } from 'react';
import { Eye, EyeOff, Copy, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Client } from '../types';

// Sem letras/números que se confundem (l, 1, O, 0...).
const CARACTERES = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Senha aleatória fácil de ditar (10 caracteres). */
export const gerarSenha = (tamanho = 10) =>
  Array.from(crypto.getRandomValues(new Uint32Array(tamanho)), (n) => CARACTERES[n % CARACTERES.length]).join('');

/** Sugestão de login a partir do nome da empresa ("Pátio Gourmet" -> "patiogourmet"). */
export const sugerirLogin = (nome: string) =>
  nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 20);

const copiar = async (texto: string) => {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
};

/** Login e senha de um cliente (só a administração recebe esses dados). */
export const CredencialCliente: React.FC<{ client: Client; onDefinirSenha?: () => void; compacto?: boolean }> = ({
  client,
  onDefinirSenha,
  compacto,
}) => {
  const { credenciais } = useApp();
  const cred = credenciais.find((c) => c.cliente_id === client.id);
  // Se o login mudou por fora, a senha guardada não vale mais.
  const senha = cred && cred.usuario === client.usuario ? cred.senha : null;
  return <LinhaCredencial usuario={client.usuario} senha={senha} onDefinirSenha={onDefinirSenha} compacto={compacto} />;
};

/** Login e senha de alguém da equipe ou da administração. */
export const CredencialPessoa: React.FC<{ uid?: string; usuario: string; onDefinirSenha?: () => void; compacto?: boolean }> = ({
  uid,
  usuario,
  onDefinirSenha,
  compacto,
}) => {
  const { credenciais } = useApp();
  const cred = uid ? credenciais.find((c) => c.uid === uid) : undefined;
  const senha = cred && cred.usuario === usuario ? cred.senha : null;
  return <LinhaCredencial usuario={usuario} senha={senha} onDefinirSenha={onDefinirSenha} compacto={compacto} semRegistro="não registrada" />;
};

const LinhaCredencial: React.FC<{
  usuario: string;
  senha: string | null;
  onDefinirSenha?: () => void;
  compacto?: boolean;
  semRegistro?: string;
}> = ({ usuario, senha, onDefinirSenha, compacto, semRegistro = 'não registrada (veio do portal antigo)' }) => {
  const [mostrar, setMostrar] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);

  const marcarCopia = async (rotulo: string, texto: string) => {
    if (await copiar(texto)) {
      setCopiado(rotulo);
      setTimeout(() => setCopiado(null), 1500);
    }
  };

  const botao = 'p-1 rounded-md text-neutral-400 hover:text-black hover:bg-neutral-100';

  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${compacto ? '' : 'bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2'}`}>
      <span className="flex items-center gap-1">
        <span className="text-neutral-500">Login:</span>
        <strong className="text-neutral-900 font-mono">{usuario}</strong>
        <button type="button" onClick={() => marcarCopia('login', usuario)} className={botao} title="Copiar login">
          {copiado === 'login' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </span>
      <span className="flex items-center gap-1">
        <span className="text-neutral-500">Senha:</span>
        {senha ? (
          <>
            <strong className="text-neutral-900 font-mono">{mostrar ? senha : '••••••••••'}</strong>
            <button type="button" onClick={() => setMostrar(!mostrar)} className={botao} title={mostrar ? 'Esconder' : 'Mostrar senha'}>
              {mostrar ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
            <button type="button" onClick={() => marcarCopia('senha', senha)} className={botao} title="Copiar senha">
              {copiado === 'senha' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => marcarCopia('tudo', `Portal VIC Brands\n${window.location.origin}\nLogin: ${usuario}\nSenha: ${senha}`)}
              className="px-2 py-0.5 rounded-full text-[10px] font-bold text-[#0025ff] hover:bg-blue-50"
              title="Copiar link, login e senha para mandar ao cliente"
            >
              {copiado === 'tudo' ? 'Copiado!' : 'Copiar acesso'}
            </button>
          </>
        ) : (
          <>
            <span className="text-neutral-400 italic">{semRegistro}</span>
            {onDefinirSenha && (
              <button type="button" onClick={onDefinirSenha} className="px-2 py-0.5 rounded-full text-[10px] font-bold text-[#0025ff] hover:bg-blue-50">
                Definir senha
              </button>
            )}
          </>
        )}
      </span>
    </div>
  );
};

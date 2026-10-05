import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess?: () => void;
}

const campo =
  'w-full px-4 py-3 bg-white border border-neutral-300 rounded-xl text-sm text-[#1d1d1b] placeholder-neutral-400 focus:outline-none focus:border-[#1d1d1b] focus:ring-2 focus:ring-[#cfd53f] transition-colors';

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const { login } = useApp();

  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!usuario.trim() || !senha) {
      setErrorMessage('Informe seu usuário e sua senha.');
      return;
    }

    setIsLoading(true);
    const result = await login(usuario, senha);
    setIsLoading(false);

    if (result.ok) {
      if (onLoginSuccess) onLoginSuccess();
    } else {
      setErrorMessage(result.message || 'Usuário ou senha incorretos.');
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 font-sans selection:bg-[#cfd53f] selection:text-[#1d1d1b]">
      {/* Marca */}
      <section className="bg-[#1d1d1b] text-white px-6 py-10 sm:px-12 lg:px-16 lg:py-14 flex flex-col justify-between gap-10">
        <img src="/logo-branca.png" alt="VIC Brands" className="h-12 sm:h-14 w-auto self-start object-contain" />

        <div className="space-y-5 max-w-lg">
          <p className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[0.95] tracking-tight">
            Tudo da sua marca em um só lugar<span className="text-[#cfd53f]">.</span>
          </p>
          <p className="text-sm text-neutral-400 leading-relaxed max-w-md">
            Calendário, aprovações, entregas e a jornada da sua marca com a VIC Brands.
          </p>
        </div>

        <p className="hidden lg:block text-xs text-neutral-500">© {new Date().getFullYear()} VIC Brands</p>
      </section>

      {/* Formulário */}
      <main className="bg-[#efefef] px-6 py-10 sm:px-12 flex flex-col justify-center">
        <div className="w-full max-w-sm mx-auto space-y-8">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl tracking-tight text-[#1d1d1b]">Entrar</h1>
            <p className="text-sm text-neutral-500">Use o usuário e a senha que a VIC Brands enviou para você.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {errorMessage && (
              <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-3 rounded-xl text-sm flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="login-usuario" className="block text-sm font-semibold text-[#1d1d1b]">
                Usuário
              </label>
              <input
                id="login-usuario"
                type="text"
                autoFocus
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="seu usuário"
                className={campo}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-senha" className="block text-sm font-semibold text-[#1d1d1b]">
                Senha
              </label>
              <div className="relative">
                <input
                  id="login-senha"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="sua senha"
                  className={`${campo} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-neutral-500 hover:text-[#1d1d1b]"
                  aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-6 rounded-xl bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? 'Entrando…' : (
                <>
                  Entrar <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-sm text-neutral-500">
            Esqueceu a senha? Fale com a equipe da VIC Brands.
          </p>

          <p className="lg:hidden text-xs text-neutral-400">© {new Date().getFullYear()} VIC Brands</p>
        </div>
      </main>
    </div>
  );
};

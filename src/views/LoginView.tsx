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
      {/* Marca: prévia do portal flutuando (conteúdo ilustrativo) */}
      <section className="relative overflow-hidden bg-[#1d1d1b] text-white px-6 py-10 sm:px-12 lg:px-16 lg:py-14 flex flex-col justify-between gap-10 lg:min-h-screen">
        <img src="/logo-branca.png" alt="VIC Brands" className="login-entra relative z-10 h-12 sm:h-14 w-auto self-start object-contain" />

        {/* Cartões (só no computador) */}
        <div aria-hidden="true" className="hidden lg:block relative flex-1 min-h-[360px] select-none pointer-events-none">
          {/* Demanda aprovada */}
          <div
            className="login-cartao absolute left-[4%] top-[6%] w-72 rounded-2xl bg-white text-[#1d1d1b] p-3.5 shadow-2xl"
            style={{ '--giro': '-4deg', '--atraso': '150ms' } as React.CSSProperties}
          >
            <div className="h-24 rounded-xl mb-3 bg-gradient-to-br from-[#ba327f] via-[#7b3fe4] to-[#0025ff]" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold truncate">Carrossel de lançamento</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#cfd53f] shrink-0">✔ Aprovado</span>
            </div>
            <span className="text-[10px] text-neutral-500">Post · publica sexta</span>
          </div>

          {/* Calendário */}
          <div
            className="login-cartao absolute right-[2%] top-[0%] w-56 rounded-2xl bg-[#2a2a27] border border-white/10 p-3.5 shadow-2xl"
            style={{ '--giro': '3deg', '--atraso': '300ms' } as React.CSSProperties}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold">Outubro</span>
              <span className="text-[10px] text-neutral-400">12 posts</span>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 21 }, (_, i) => {
                const cor = [2, 6, 9, 13, 16, 19].includes(i)
                  ? i === 9
                    ? 'bg-[#cfd53f]'
                    : i % 2
                    ? 'bg-[#ba327f]'
                    : 'bg-[#0025ff]'
                  : 'bg-white/10';
                return <span key={i} className={`h-5 rounded-md ${cor}`} />;
              })}
            </div>
          </div>

          {/* Jornada */}
          <div
            className="login-cartao absolute right-[10%] top-[48%] w-60 rounded-2xl bg-white text-[#1d1d1b] p-4 shadow-2xl"
            style={{ '--giro': '-2deg', '--atraso': '450ms' } as React.CSSProperties}
          >
            <div className="flex items-center justify-between text-xs font-bold mb-2">
              <span>Jornada da marca</span>
              <span className="text-neutral-500">6/8</span>
            </div>
            <div className="h-2 rounded-full bg-neutral-200 overflow-hidden">
              <div className="h-full w-3/4 rounded-full bg-[#cfd53f]" />
            </div>
            <span className="block mt-2 text-[10px] text-neutral-500">Próxima etapa: Key Visual</span>
          </div>

          {/* Comentário do cliente */}
          <div
            className="login-cartao absolute left-[12%] top-[62%] max-w-[240px] rounded-2xl rounded-bl-md bg-[#cfd53f] text-[#1d1d1b] px-4 py-3 shadow-2xl"
            style={{ '--giro': '2deg', '--atraso': '600ms' } as React.CSSProperties}
          >
            <span className="block text-[10px] font-bold opacity-60">Cliente</span>
            <span className="text-sm font-semibold">Amei! Pode programar 💚</span>
          </div>
        </div>

        <div className="login-entra relative z-10 space-y-4 max-w-lg" style={{ '--atraso': '200ms' } as React.CSSProperties}>
          <p className="font-display text-4xl sm:text-5xl leading-[0.95] tracking-tight">
            Tudo da sua marca em um só lugar<span className="login-pulsa text-[#cfd53f]">.</span>
          </p>
          <p className="text-sm text-neutral-400 leading-relaxed max-w-md">
            Calendário, aprovações, entregas e a jornada da sua marca com a VIC Brands.
          </p>
        </div>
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

          <p className="text-xs text-neutral-400">© {new Date().getFullYear()} VIC Brands</p>
        </div>
      </main>
    </div>
  );
};

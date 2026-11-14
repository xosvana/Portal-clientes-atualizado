import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess?: () => void;
}

const campo =
  'w-full h-14 px-4 bg-white border-2 border-[#1d1d1b] rounded-2xl text-base text-[#1d1d1b] placeholder-neutral-400 focus:outline-none focus:ring-4 focus:ring-[#cfd53f] transition-shadow';

/** Estrela de cinco pontas, com as pontas levemente arredondadas (enfeite da tela de entrada). */
const Estrela: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => (
  <svg viewBox="0 0 100 100" aria-hidden="true" className={className} style={style}>
    <polygon
      points="50,6 61,38 95,38 68,58 78,91 50,71 22,91 32,58 5,38 39,38"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinejoin="round"
    />
  </svg>
);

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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] font-sans bg-[#efefef] selection:bg-[#cfd53f] selection:text-[#1d1d1b]">
      {/* Computador: painel da marca, azul VIC, com post-its flutuando (ilustrativo). */}
      <section aria-hidden="true" className="hidden lg:flex relative overflow-hidden bg-[#0025ff] text-white p-14 flex-col justify-between min-h-screen select-none">
        <img src="/logo-branca.png" alt="" className="login-entra h-14 w-auto self-start object-contain" />
        <div className="relative flex-1 min-h-[380px] pointer-events-none">
          <div className="login-cartao absolute left-[6%] top-[8%] w-56 p-4 pt-5 rounded-sm bg-[#cfd53f] text-[#1d1d1b] shadow-[0_10px_24px_rgba(0,0,0,0.25)]" style={{ '--giro': '-5deg', '--atraso': '150ms' } as React.CSSProperties}>
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-12 h-3 bg-white/60 rotate-1" />
            <p className="text-sm font-semibold leading-snug">Carrossel de lançamento aprovado ✓</p>
            <p className="text-[10px] mt-3 opacity-70">Feelin · hoje</p>
          </div>
          <div className="login-cartao absolute right-[6%] top-[2%] w-52 p-4 pt-5 rounded-sm bg-[#ba327f] text-white shadow-[0_10px_24px_rgba(0,0,0,0.25)]" style={{ '--giro': '4deg', '--atraso': '300ms' } as React.CSSProperties}>
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-12 h-3 bg-white/50 -rotate-1" />
            <p className="text-sm font-semibold leading-snug">Calendário de dezembro no ar 🎄</p>
            <p className="text-[10px] mt-3 opacity-80">12 posts · 4 vídeos</p>
          </div>
          <div className="login-cartao absolute right-[16%] top-[50%] w-60 p-4 pt-5 rounded-sm bg-white text-[#1d1d1b] shadow-[0_10px_24px_rgba(0,0,0,0.25)]" style={{ '--giro': '-2deg', '--atraso': '450ms' } as React.CSSProperties}>
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-12 h-3 bg-neutral-200 rotate-1" />
            <p className="text-xs font-bold flex justify-between">Jornada da marca <span className="text-neutral-500">6/8</span></p>
            <div className="h-2 mt-2 rounded-full bg-neutral-200 overflow-hidden">
              <div className="h-full w-3/4 rounded-full bg-[#cfd53f]" />
            </div>
            <p className="text-[10px] mt-2 text-neutral-500">Próxima etapa: Key Visual</p>
          </div>
          <div className="login-cartao absolute left-[14%] top-[64%] w-52 p-4 pt-5 rounded-sm bg-[#1d1d1b] text-white shadow-[0_10px_24px_rgba(0,0,0,0.25)]" style={{ '--giro': '3deg', '--atraso': '600ms' } as React.CSSProperties}>
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-12 h-3 bg-white/40 rotate-1" />
            <p className="text-sm font-semibold leading-snug">"Amei! Pode programar 💚"</p>
            <p className="text-[10px] mt-3 opacity-70">Comentário do cliente</p>
          </div>
        </div>
        <p className="login-entra font-display text-5xl leading-[0.95] tracking-tight max-w-lg" style={{ '--atraso': '200ms' } as React.CSSProperties}>
          Tudo da sua marca em um só lugar<span className="login-pulsa text-[#cfd53f]">.</span>
        </p>
      </section>

      {/* Formulário */}
      <main className="relative overflow-hidden px-6 py-8 sm:px-12 flex flex-col">
        {/* Enfeites: estrelas nas cores do KV. */}
        <Estrela className="absolute right-4 top-14 w-24 h-24 text-[#cfd53f] login-gira" />
        <Estrela className="absolute right-28 top-8 w-10 h-10 text-[#ba327f] login-gira" style={{ animationDelay: '-3s' }} />
        <Estrela className="absolute right-20 top-36 w-7 h-7 text-[#0025ff] login-gira" style={{ animationDelay: '-6s' }} />

        <img src="/logo.png" alt="VIC Brands" className="lg:hidden relative h-11 w-auto self-start object-contain" />

        <div className="relative w-full max-w-sm mx-auto my-auto pt-12 pb-6 lg:py-0 space-y-8">
          <div className="space-y-4">
            <h1 className="font-display text-[44px] sm:text-6xl leading-[0.95] tracking-tight text-[#1d1d1b]">
              Que bom{' '}
              <span className="whitespace-nowrap">
                <span className="inline-block -rotate-2 bg-[#0025ff] text-white px-3 pb-1">te ver</span>{' '}
                <span className="text-[#ba327f]">:)</span>
              </span>
            </h1>
            <p className="text-[15px] text-neutral-600">Entre com o usuário e a senha que a VIC Brands te enviou.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {errorMessage && (
              <div role="alert" className="bg-rose-50 border-2 border-rose-300 text-rose-800 px-4 py-3 rounded-2xl text-sm flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="login-usuario" className="block text-xs font-bold uppercase tracking-wider text-[#1d1d1b]">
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
              <label htmlFor="login-senha" className="block text-xs font-bold uppercase tracking-wider text-[#1d1d1b]">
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
                  className={`${campo} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 px-4 flex items-center text-neutral-500 hover:text-[#1d1d1b]"
                  aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-14 rounded-2xl bg-[#cfd53f] text-[#1d1d1b] border-2 border-[#1d1d1b] shadow-[4px_4px_0_#1d1d1b] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#1d1d1b] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none font-bold text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLoading ? (
                'Entrando…'
              ) : (
                <>
                  Entrar <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-sm text-neutral-500">
            Esqueceu a senha? Fale com a equipe da VIC Brands.
          </p>
        </div>

        <p className="relative text-[11px] text-neutral-400 text-center lg:text-left">© {new Date().getFullYear()} VIC Brands</p>
      </main>
    </div>
  );
};

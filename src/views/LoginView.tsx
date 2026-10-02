import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Lock, User, Eye, EyeOff, ArrowRight, AlertCircle, KeyRound } from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess?: () => void;
}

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
    <div className="min-h-screen bg-[#1d1d1b] text-white flex flex-col justify-between p-4 sm:p-8 font-sans selection:bg-[#cfd53f] selection:text-[#1d1d1b] relative overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#0025ff]/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-[#ba327f]/10 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-[#cfd53f]/5 blur-3xl pointer-events-none" />

      {/* Header Brand */}
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#cfd53f] text-[#1d1d1b] flex items-center justify-center font-display text-xl font-black shadow-lg">
            V
          </div>
          <div>
            <span className="font-display text-lg tracking-tight uppercase block leading-none">
              VIC <span className="text-[#cfd53f]">BRANDS</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
              Portal do Cliente & Agência
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-900 border border-neutral-800 text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Sistema Ativo
          </span>
        </div>
      </header>

      {/* Main Login Card */}
      <main className="max-w-md w-full mx-auto my-auto py-8 z-10 space-y-6">
        <div className="text-center space-y-2">
          <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-[#cfd53f]/20 text-[#cfd53f] border border-[#cfd53f]/30 inline-block">
            Área de Acesso Seguro
          </span>
          <h1 className="text-3xl sm:text-4xl font-display uppercase tracking-tight text-white leading-none">
            Acesse o <span className="text-[#cfd53f]">Portal</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-sm mx-auto">
            Acompanhe calendários editoriais, esteira de aprovação e entregas estratégicas de marca.
          </p>
        </div>

        {/* Form Container */}
        <div className="bg-neutral-900/90 backdrop-blur-md p-6 sm:p-8 rounded-3xl border border-neutral-800 shadow-2xl space-y-5">
          {errorMessage && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 p-3.5 rounded-2xl text-xs flex items-center gap-2.5 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Usuário de Acesso (@login)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  autoComplete="username"
                  placeholder="seu usuário"
                  className="w-full pl-10 pr-4 py-3 bg-neutral-950 border border-neutral-700 rounded-2xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#cfd53f] focus:border-transparent transition-all font-medium"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Senha
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 bg-neutral-950 border border-neutral-700 rounded-2xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#cfd53f] focus:border-transparent transition-all font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#cfd53f] text-[#1d1d1b] hover:bg-[#e2e28e] font-display text-base uppercase tracking-wider font-bold transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
            >
              {isLoading ? (
                <span>Entrando...</span>
              ) : (
                <>
                  <span>Entrar no Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="pt-4 border-t border-neutral-800 text-[11px] text-neutral-500 text-center">
            Esqueceu a senha? Fale com a equipe da VIC Brands.
          </p>
        </div>

        {/* Security badge */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-neutral-500">
          <KeyRound className="w-3.5 h-3.5 text-neutral-400" />
          <span>Sessão segura com isolamento multi-tenant e controle de papéis</span>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto w-full text-center text-[11px] text-neutral-600 py-2 border-t border-neutral-900 z-10">
        © {new Date().getFullYear()} VIC Brands · Todos os direitos reservados.
      </footer>
    </div>
  );
};

import React from 'react';

/**
 * Cabeçalho padrão das abas, no estilo claro do Dashboard:
 * sem bloco escuro, rótulo pequeno opcional, título grande, subtítulo curto
 * e ações à direita (no celular elas descem para baixo do título).
 * `children` aparece abaixo, para linhas extras (filtros, números, avisos).
 */

// Classes de botão para usar nas ações do cabeçalho (fundo claro).
export const BOTAO_PRIMARIO =
  'inline-flex items-center justify-center gap-1.5 bg-[#cfd53f] text-[#1d1d1b] hover:brightness-95 px-4 sm:px-5 py-2.5 min-h-[40px] rounded-full text-xs font-bold uppercase tracking-wider transition disabled:opacity-50';
export const BOTAO_SECUNDARIO =
  'inline-flex items-center justify-center gap-1.5 bg-white border border-neutral-200 text-[#1d1d1b] hover:border-neutral-400 px-4 sm:px-5 py-2.5 min-h-[40px] rounded-full text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50';

interface CabecalhoPaginaProps {
  rotulo?: React.ReactNode;
  titulo: React.ReactNode;
  subtitulo?: React.ReactNode;
  acoes?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export const CabecalhoPagina: React.FC<CabecalhoPaginaProps> = ({ rotulo, titulo, subtitulo, acoes, children, className = '' }) => (
  <header className={`space-y-4 pt-1 sm:pt-2 min-w-0 ${className}`}>
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 flex-1 basis-[18rem] space-y-1.5">
        {rotulo && (
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500 flex flex-wrap items-center gap-1.5">{rotulo}</p>
        )}
        <h1 className="font-display text-3xl sm:text-5xl uppercase tracking-tight leading-none text-[#1d1d1b] break-words">{titulo}</h1>
        {subtitulo && <p className="text-sm text-neutral-500 max-w-2xl">{subtitulo}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2 min-w-0">{acoes}</div>}
    </div>
    {children}
  </header>
);

export default CabecalhoPagina;

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

// Prefixo "portal_": as chaves "vic_" são de versões antigas e o AppContext as apaga ao abrir.
const CHAVE = 'portal_blocos_recolhidos';

const lerRecolhidos = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

interface BlocoRecolhivelProps {
  /** Identificador estável: o navegador lembra se este bloco ficou recolhido. */
  id: string;
  titulo: React.ReactNode;
  subtitulo?: React.ReactNode;
  icone?: React.ReactNode;
  /** Botões à direita do título (continuam visíveis com o bloco recolhido). */
  acoes?: React.ReactNode;
  /** Número mostrado ao lado do título quando o bloco está recolhido. */
  contador?: number;
  children: React.ReactNode;
}

/** Bloco branco do painel que abre e recolhe pelo título. */
export const BlocoRecolhivel: React.FC<BlocoRecolhivelProps> = ({ id, titulo, subtitulo, icone, acoes, contador, children }) => {
  const [recolhido, setRecolhido] = useState(() => lerRecolhidos().includes(id));

  const alternar = () => {
    const novo = !recolhido;
    setRecolhido(novo);
    try {
      const lista = lerRecolhidos().filter((x) => x !== id);
      localStorage.setItem(CHAVE, JSON.stringify(novo ? [...lista, id] : lista));
    } catch {
      // sem localStorage: vale só nesta visita
    }
  };

  return (
    <section className="bg-white p-5 sm:p-6 rounded-3xl border border-neutral-200 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={alternar}
          aria-expanded={!recolhido}
          title={recolhido ? 'Abrir bloco' : 'Recolher bloco'}
          className="flex items-start gap-2 text-left min-w-0 flex-1 group"
        >
          <ChevronDown
            className={`w-4 h-4 mt-1 shrink-0 text-neutral-400 group-hover:text-neutral-900 transition-transform ${
              recolhido ? '-rotate-90' : ''
            }`}
          />
          <div className="min-w-0">
            <h3 className="font-display text-lg uppercase tracking-tight text-neutral-900 flex items-center gap-2">
              {icone}
              <span className="truncate">{titulo}</span>
              {recolhido && contador ? (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black font-sans bg-[#ba327f] text-white shrink-0">
                  {contador}
                </span>
              ) : null}
            </h3>
            {subtitulo && !recolhido && <p className="text-xs text-neutral-500">{subtitulo}</p>}
          </div>
        </button>
        {acoes && <div className="flex items-center gap-2 shrink-0">{acoes}</div>}
      </div>
      {!recolhido && <div className="mt-4">{children}</div>}
    </section>
  );
};

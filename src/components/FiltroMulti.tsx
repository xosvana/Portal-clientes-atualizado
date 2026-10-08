import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { STATUS_META, TaskStatus } from '../types';

/** Filtro de status com várias escolhas (lista vazia = todos). */
export const FiltroStatus: React.FC<{
  opcoes: TaskStatus[];
  valor: TaskStatus[];
  onChange: (v: TaskStatus[]) => void;
  className?: string;
}> = ({ opcoes, valor, onChange, className }) => {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Fecha ao clicar fora ou apertar Esc.
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  const alternar = (s: TaskStatus) => onChange(valor.includes(s) ? valor.filter((x) => x !== s) : [...valor, s]);
  const rotulo =
    valor.length === 0 ? 'Todos os Status' : valor.length === 1 ? STATUS_META[valor[0]].label : `${valor.length} status`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        className={`${className} flex items-center gap-1.5`}
      >
        {valor.length > 0 && (
          <span className="flex -space-x-1">
            {valor.slice(0, 4).map((s) => (
              <span key={s} className="w-2.5 h-2.5 rounded-full border border-white" style={{ backgroundColor: STATUS_META[s].color }} />
            ))}
          </span>
        )}
        {rotulo}
        <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
      </button>
      {aberto && (
        <div className="absolute left-0 top-full mt-1 z-30 w-60 bg-white border border-neutral-200 rounded-xl shadow-xl py-1">
          <ul role="listbox" aria-multiselectable="true" className="max-h-72 overflow-y-auto">
            {opcoes.map((s) => {
              const marcado = valor.includes(s);
              return (
                <li key={s} role="option" aria-selected={marcado}>
                  <button
                    type="button"
                    onClick={() => alternar(s)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-neutral-50"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        marcado ? 'bg-[#1d1d1b] border-[#1d1d1b]' : 'border-neutral-300'
                      }`}
                    >
                      {marcado && <Check className="w-3 h-3 text-white" />}
                    </span>
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: STATUS_META[s].color }} />
                    <span className="truncate text-neutral-800">{STATUS_META[s].label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {valor.length > 0 && (
            <div className="border-t border-neutral-100 px-3 py-1.5">
              <button type="button" onClick={() => onChange([])} className="text-[11px] font-bold text-[#ba327f] hover:underline">
                Limpar (todos os status)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

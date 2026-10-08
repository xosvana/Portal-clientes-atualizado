import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export type OpcaoFiltro<T> = { valor: T; rotulo: string; cor?: string };

/** Filtro com várias escolhas (lista vazia = todos), para status, clientes, formatos... */
export function FiltroMulti<T extends string | number>({
  opcoes,
  valor,
  onChange,
  todos,
  plural,
  className,
}: {
  opcoes: OpcaoFiltro<T>[];
  valor: T[];
  onChange: (v: T[]) => void;
  /** Texto quando nada está marcado (ex.: "Todos os Status"). */
  todos: string;
  /** Palavra para "N ..." quando há vários marcados (ex.: "status", "clientes"). */
  plural: string;
  className?: string;
}) {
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

  const alternar = (v: T) => onChange(valor.includes(v) ? valor.filter((x) => x !== v) : [...valor, v]);
  const rotuloDe = (v: T) => opcoes.find((o) => o.valor === v)?.rotulo ?? String(v);
  const corDe = (v: T) => opcoes.find((o) => o.valor === v)?.cor;
  const rotulo = valor.length === 0 ? todos : valor.length === 1 ? rotuloDe(valor[0]) : `${valor.length} ${plural}`;
  const comCor = opcoes.some((o) => o.cor);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        className={`${className} flex items-center gap-1.5`}
      >
        {comCor && valor.length > 0 && (
          <span className="flex -space-x-1">
            {valor.slice(0, 4).map((v) => (
              <span key={v} className="w-2.5 h-2.5 rounded-full border border-white" style={{ backgroundColor: corDe(v) }} />
            ))}
          </span>
        )}
        {rotulo}
        <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
      </button>
      {aberto && (
        <div className="absolute left-0 top-full mt-1 z-30 w-60 bg-white border border-neutral-200 rounded-xl shadow-xl py-1">
          <ul role="listbox" aria-multiselectable="true" className="max-h-72 overflow-y-auto">
            {opcoes.map((o) => {
              const marcado = valor.includes(o.valor);
              return (
                <li key={o.valor} role="option" aria-selected={marcado}>
                  <button
                    type="button"
                    onClick={() => alternar(o.valor)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-neutral-50"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        marcado ? 'bg-[#1d1d1b] border-[#1d1d1b]' : 'border-neutral-300'
                      }`}
                    >
                      {marcado && <Check className="w-3 h-3 text-white" />}
                    </span>
                    {o.cor && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: o.cor }} />}
                    <span className="truncate text-neutral-800">{o.rotulo}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {valor.length > 0 && (
            <div className="border-t border-neutral-100 px-3 py-1.5">
              <button type="button" onClick={() => onChange([])} className="text-[11px] font-bold text-[#ba327f] hover:underline">
                Limpar ({todos.toLowerCase()})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import React, { useRef, useState } from 'react';
import { Check } from 'lucide-react';

const LARGURA = 104; // largura do botão "Concluir" que aparece por baixo

type Props = {
  /** Desligado = o cartão funciona normalmente, sem deslizar. */
  ativo: boolean;
  onConcluir: () => void;
  /** Arredondamento do cartão (o botão de trás acompanha). */
  className?: string;
  children: React.ReactNode;
};

/**
 * No celular: arrastar o cartão da direita para a esquerda revela o botão "Concluir".
 * Só reage a toque; no computador não muda nada. A rolagem vertical continua normal.
 */
export const DeslizarParaConcluir: React.FC<Props> = ({ ativo, onConcluir, className = 'rounded-2xl', children }) => {
  const [deslocamento, setDeslocamento] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const inicio = useRef<{ x: number; y: number; base: number; direcao: 'h' | 'v' | null } | null>(null);
  const aberto = deslocamento <= -LARGURA / 2;

  if (!ativo) return <>{children}</>;

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    inicio.current = { x: t.clientX, y: t.clientY, base: deslocamento, direcao: null };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const i = inicio.current;
    if (!i) return;
    const t = e.touches[0];
    const dx = t.clientX - i.x;
    const dy = t.clientY - i.y;
    if (!i.direcao) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      i.direcao = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      if (i.direcao === 'h') setArrastando(true);
    }
    if (i.direcao !== 'h') return;
    // Puxar além do botão fica "pesado" (resistência).
    let novo = Math.min(0, i.base + dx);
    if (novo < -LARGURA) novo = -LARGURA + (novo + LARGURA) * 0.3;
    setDeslocamento(novo);
  };
  const onTouchEnd = () => {
    const i = inicio.current;
    inicio.current = null;
    setArrastando(false);
    if (i?.direcao !== 'h') return;
    setDeslocamento((d) => (d <= -LARGURA / 2 ? -LARGURA : 0));
  };

  return (
    <div data-deslizar className={`relative overflow-hidden ${className}`}>
      {/* Ação por trás do cartão */}
      <button
        type="button"
        tabIndex={aberto ? 0 : -1}
        aria-hidden={!aberto}
        onClick={() => {
          setDeslocamento(0);
          onConcluir();
        }}
        className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-0.5 bg-emerald-600 text-white text-[11px] font-black uppercase"
        style={{ width: LARGURA }}
      >
        <Check className="w-5 h-5" />
        Concluir
      </button>
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        /* Com o botão à mostra, tocar no cartão só fecha (não abre a demanda). */
        onClickCapture={(e) => {
          if (deslocamento !== 0) {
            e.stopPropagation();
            e.preventDefault();
            setDeslocamento(0);
          }
        }}
        className={`relative ${arrastando ? '' : 'transition-transform duration-200 ease-out'}`}
        style={{ transform: `translateX(${deslocamento}px)`, touchAction: 'pan-y' }}
      >
        {children}
      </div>
    </div>
  );
};

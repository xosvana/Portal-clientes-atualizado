import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, Maximize2, Minimize2 } from 'lucide-react';

/**
 * Material de boas-vindas (o mesmo para todos os clientes), dentro da própria Jornada.
 * As lâminas ficam em public/boas-vindas/01.jpg…NN.jpg e o PDF em public/boas-vindas.pdf:
 * para atualizar o material, troque esses arquivos (e TOTAL, se mudar a quantidade).
 */
const TOTAL = 10;
const lamina = (i: number) => `/boas-vindas/${String(i + 1).padStart(2, '0')}.jpg`;

export const BoasVindasSlides: React.FC = () => {
  const [atual, setAtual] = useState(0);
  const [telaCheia, setTelaCheia] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const toqueX = useRef<number | null>(null);

  const ir = (i: number) => setAtual(Math.max(0, Math.min(TOTAL - 1, i)));

  // Setas do teclado (quando o carrossel está em foco ou em tela cheia).
  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') ir(atual + 1);
    if (e.key === 'ArrowLeft') ir(atual - 1);
  };

  useEffect(() => {
    const aoMudar = () => setTelaCheia(document.fullscreenElement === caixa.current);
    document.addEventListener('fullscreenchange', aoMudar);
    return () => document.removeEventListener('fullscreenchange', aoMudar);
  }, []);

  // Já baixa a próxima lâmina, para a troca ser instantânea.
  useEffect(() => {
    if (atual + 1 < TOTAL) new Image().src = lamina(atual + 1);
  }, [atual]);

  const alternarTelaCheia = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else caixa.current?.requestFullscreen?.().catch(() => undefined);
  };

  const botaoSeta = 'w-10 h-10 rounded-full flex items-center justify-center transition-colors disabled:opacity-30';

  return (
    // Largura máxima: em telas grandes o carrossel não toma a etapa inteira.
    <div className="bg-[#1d1d1b] rounded-2xl overflow-hidden w-full max-w-2xl mx-auto">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#cfd53f] text-[#1d1d1b]">
            Comece por aqui
          </span>
          <h4 className="font-display text-lg text-white uppercase tracking-tight mt-1.5">Material de boas-vindas</h4>
        </div>
        <a
          href="/boas-vindas.pdf"
          download="VIC Brands - Boas-vindas.pdf"
          className="shrink-0 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400 hover:text-white"
        >
          <Download className="w-3.5 h-3.5" /> PDF
        </a>
      </div>

      <div
        ref={caixa}
        tabIndex={0}
        onKeyDown={teclas}
        onTouchStart={(e) => (toqueX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (toqueX.current === null) return;
          const dx = e.changedTouches[0].clientX - toqueX.current;
          if (Math.abs(dx) > 40) ir(atual + (dx < 0 ? 1 : -1));
          toqueX.current = null;
        }}
        className={`relative bg-black outline-none select-none ${telaCheia ? 'flex items-center justify-center' : ''}`}
      >
        <img
          src={lamina(atual)}
          alt={`Lâmina ${atual + 1} de ${TOTAL} do material de boas-vindas`}
          className={telaCheia ? 'max-w-full max-h-full' : 'w-full aspect-video object-contain'}
          draggable={false}
        />
        {/* Áreas de toque nas laterais: metade esquerda volta, direita avança. */}
        <button type="button" aria-label="Lâmina anterior" onClick={() => ir(atual - 1)} className="absolute inset-y-0 left-0 w-1/4 cursor-w-resize" />
        <button type="button" aria-label="Próxima lâmina" onClick={() => ir(atual + 1)} className="absolute inset-y-0 right-0 w-1/4 cursor-e-resize" />
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <button type="button" onClick={() => ir(atual - 1)} disabled={atual === 0} className={`${botaoSeta} text-white hover:bg-white/10`} aria-label="Anterior">
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5">
          {Array.from({ length: TOTAL }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => ir(i)}
              aria-label={`Ir para a lâmina ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${i === atual ? 'w-6 bg-[#cfd53f]' : 'w-1.5 bg-white/30 hover:bg-white/60'}`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={alternarTelaCheia} className={`${botaoSeta} text-neutral-400 hover:text-white hover:bg-white/10`} aria-label="Tela cheia">
            {telaCheia ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => ir(atual + 1)}
            disabled={atual === TOTAL - 1}
            className={`${botaoSeta} bg-[#cfd53f] text-[#1d1d1b] hover:bg-white`}
            aria-label="Próxima"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

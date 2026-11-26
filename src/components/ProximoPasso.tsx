import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Client, JornadaStep, UserRole } from '../types';
import { briefingsConcluidos, proximoBriefing } from '../data/briefingQuestions';

interface Props {
  client: Client;
  /** Etapas do onboarding do cliente (já filtradas pelo plano). */
  onboarding: JornadaStep[];
  role: UserRole;
  onOpenBriefing: () => void;
}

/** Topo da Jornada: o próximo passo, de quem é a vez e o progresso do onboarding. */
export const ProximoPasso: React.FC<Props> = ({ client, onboarding, role, onOpenBriefing }) => {
  const briefingOk = briefingsConcluidos(onboarding);
  const qualBriefing = proximoBriefing(onboarding) === 'briefing_basico' ? 'básico' : 'extenso';
  // Cada etapa conta uma vez (clientes antigos podem ter cópias duplicadas no banco).
  const passos = [...new Set(onboarding.map((s) => s.passo))];
  const concluido = (passo: string) => onboarding.some((s) => s.passo === passo && s.status === 'concluido');
  const feitas = passos.filter(concluido).length;
  const total = passos.length;
  const pct = total ? Math.round((feitas / total) * 100) : 0;
  const proxima = onboarding.find((s) => !concluido(s.passo));
  const ehCliente = role === 'cliente';

  const rotulo = client.liberado
    ? 'Tudo pronto'
    : !briefingOk
    ? ehCliente
      ? 'Sua vez'
      : 'Com o cliente'
    : 'Com a VIC';
  const titulo = client.liberado
    ? 'Portal liberado'
    : !briefingOk
    ? ehCliente
      ? `Preencha o briefing ${qualBriefing}`
      : `Falta o briefing ${qualBriefing}`
    : proxima?.titulo || 'Finalizando o onboarding';

  return (
    <div className="bg-[#1d1d1b] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <span
            className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
              !client.liberado && !briefingOk ? 'bg-[#cfd53f] text-[#1d1d1b]' : 'bg-white/10 text-neutral-300'
            }`}
          >
            {rotulo}
          </span>
          <h2 className="font-display uppercase tracking-tight text-3xl sm:text-4xl leading-none mt-3">{titulo}</h2>
        </div>
        {total > 0 && (
          <div className="max-w-sm">
            <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
              <span>Onboarding</span>
              <span>
                {feitas}/{total}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-[#cfd53f] rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenBriefing}
        className={`shrink-0 self-start sm:self-auto flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider transition-colors ${
          briefingOk
            ? 'border border-white/20 text-white hover:bg-white hover:text-[#1d1d1b]'
            : 'bg-[#cfd53f] text-[#1d1d1b] hover:bg-white'
        }`}
      >
        {briefingOk ? 'Ver briefing' : `Preencher ${qualBriefing}`}
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};

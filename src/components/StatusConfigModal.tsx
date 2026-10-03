import React, { useState } from 'react';
import { X, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ORDEM_STATUS, STATUS_PADRAO, STATUS_META, STATUS_DO_CLIENTE, TaskStatus, corPastel } from '../types';

/** Administração: troca o nome e a cor de cada status (vale para todo mundo). */
export const StatusConfigModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { configStatus, saveConfigStatus } = useApp();
  const [nomes, setNomes] = useState<Record<string, string>>(() =>
    Object.fromEntries(ORDEM_STATUS.map((s) => [s, configStatus.nomes?.[s] || STATUS_META[s].label]))
  );
  const [cores, setCores] = useState<Record<string, string>>(() =>
    Object.fromEntries(ORDEM_STATUS.map((s) => [s, STATUS_META[s].color]))
  );
  const [salvando, setSalvando] = useState(false);

  const salvar = async () => {
    setSalvando(true);
    // Guarda só o que difere do padrão (assim um padrão novo no futuro continua valendo).
    const n: Partial<Record<TaskStatus, string>> = {};
    const c: Partial<Record<TaskStatus, string>> = {};
    ORDEM_STATUS.forEach((s) => {
      const nome = (nomes[s] || '').trim().slice(0, 40);
      if (nome && nome !== STATUS_PADRAO[s].label) n[s] = nome;
      if (cores[s] && cores[s].toLowerCase() !== STATUS_PADRAO[s].color.toLowerCase()) c[s] = cores[s].toLowerCase();
    });
    await saveConfigStatus({ nomes: n, cores: c });
    setSalvando(false);
    onClose();
  };

  const restaurar = () => {
    setNomes(Object.fromEntries(ORDEM_STATUS.map((s) => [s, STATUS_PADRAO[s].label])));
    setCores(Object.fromEntries(ORDEM_STATUS.map((s) => [s, STATUS_PADRAO[s].color])));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-neutral-200 my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 shrink-0">
          <div>
            <h3 className="font-display text-xl uppercase tracking-tight text-neutral-900">Status: nomes e cores</h3>
            <p className="text-xs text-neutral-500">Vale para todo o portal. Status que dependem do cliente pintam o card em tom pastel.</p>
          </div>
          <button type="button" onClick={onClose} className="text-neutral-400 hover:text-black p-1" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-2 overflow-y-auto">
          {ORDEM_STATUS.map((s) => {
            const doCliente = STATUS_DO_CLIENTE.includes(s);
            return (
              <div key={s} className="flex items-center gap-3">
                <input
                  type="color"
                  value={cores[s]}
                  onChange={(e) => setCores((p) => ({ ...p, [s]: e.target.value }))}
                  className="w-9 h-9 rounded-lg border border-neutral-300 cursor-pointer shrink-0 p-0.5 bg-white"
                  aria-label={`Cor de ${nomes[s]}`}
                />
                <input
                  type="text"
                  value={nomes[s]}
                  maxLength={40}
                  onChange={(e) => setNomes((p) => ({ ...p, [s]: e.target.value }))}
                  placeholder={STATUS_PADRAO[s].label}
                  className="flex-1 min-w-0 text-sm bg-neutral-50 border border-neutral-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#cfd53f]"
                />
                {/* Prévia do card */}
                <span
                  className="hidden sm:inline-flex w-28 shrink-0 text-[10px] font-bold px-2 py-1.5 rounded-lg border truncate"
                  style={{
                    borderLeftWidth: 4,
                    borderColor: doCliente ? cores[s] : '#e5e5e5',
                    borderLeftColor: cores[s],
                    backgroundColor: doCliente ? corPastel(cores[s]) : '#fff',
                  }}
                  title={doCliente ? 'Depende do cliente: card em tom pastel' : 'Prévia do card'}
                >
                  {doCliente ? 'Com o cliente' : 'Prévia'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 px-6 py-4 border-t border-neutral-100 shrink-0">
          <button
            type="button"
            onClick={restaurar}
            className="flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-black px-2 py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Voltar ao padrão
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-xs font-bold uppercase text-neutral-600 hover:bg-neutral-100">
              Cancelar
            </button>
            <button
              type="button"
              onClick={salvar}
              disabled={salvando}
              className="bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] px-6 py-2.5 rounded-full text-xs font-bold uppercase disabled:opacity-40"
            >
              Salvar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

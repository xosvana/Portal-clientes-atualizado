import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  BRIEFING_POSICIONAMENTO_SECTIONS,
  BriefingQuestion,
  BriefingSection,
} from '../data/briefingQuestions';
import {
  X,
  FileText,
  Save,
  Send,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Link,
  Upload,
  Check,
  HelpCircle,
  Clock,
  Printer,
} from 'lucide-react';

interface BriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: number;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({
  isOpen,
  onClose,
  clientId,
}) => {
  const { clients, jornada, updateJornadaBriefing, role } = useApp();

  const client = clients.find((c) => c.id === clientId) || clients[0];
  const briefingStep = jornada.find(
    (j) => j.cliente_id === clientId && j.passo === 'briefing'
  );

  const initialAnswers = useMemo(() => {
    return briefingStep?.briefing_respostas || {};
  }, [briefingStep]);

  const [formData, setFormData] = useState<Record<string, string | string[]>>(initialAnswers);
  const [activeSectionIdx, setActiveSectionIdx] = useState<number>(0);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [autoSaveTime, setAutoSaveTime] = useState<string | null>(null);

  useEffect(() => {
    if (briefingStep?.briefing_respostas) {
      setFormData(briefingStep.briefing_respostas);
    }
  }, [briefingStep]);

  if (!isOpen) return null;

  const currentSection: BriefingSection =
    BRIEFING_POSICIONAMENTO_SECTIONS[activeSectionIdx] ||
    BRIEFING_POSICIONAMENTO_SECTIONS[0];

  const handleTextChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleCheckboxToggle = (key: string, option: string) => {
    setFormData((prev) => {
      const currentList: string[] = Array.isArray(prev[key])
        ? (prev[key] as string[])
        : prev[key]
        ? [prev[key] as string]
        : [];
      const exists = currentList.includes(option);
      const updated = exists
        ? currentList.filter((item) => item !== option)
        : [...currentList, option];
      return { ...prev, [key]: updated };
    });
  };

  const handleRadioChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveDraft = (silent = false) => {
    if (!briefingStep) return;
    const serializable: Record<string, any> = {};
    for (const [k, v] of Object.entries(formData)) {
      serializable[k] = v;
    }
    updateJornadaBriefing(briefingStep.id, serializable, false);
    const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setAutoSaveTime(now);
    if (!silent) {
      setSavedToast(`Rascunho salvo às ${now}`);
      setTimeout(() => setSavedToast(null), 3000);
    }
  };

  const handleSubmitFinal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefingStep) return;
    const serializable: Record<string, any> = {};
    for (const [k, v] of Object.entries(formData)) {
      serializable[k] = v;
    }
    updateJornadaBriefing(briefingStep.id, serializable, true);
    setSavedToast('Briefing enviado com sucesso para a equipe VIC Brands!');
    setTimeout(() => {
      setSavedToast(null);
      onClose();
    }, 2000);
  };

  // Count answered questions
  const totalQuestions = BRIEFING_POSICIONAMENTO_SECTIONS.reduce(
    (acc, sec) => acc + sec.questions.length,
    0
  );

  const answeredCount = BRIEFING_POSICIONAMENTO_SECTIONS.reduce((acc, sec) => {
    return (
      acc +
      sec.questions.filter((q) => {
        const val = formData[q.key];
        if (Array.isArray(val)) return val.length > 0;
        return typeof val === 'string' && val.trim().length > 0;
      }).length
    );
  }, 0);

  const completionPct = Math.round((answeredCount / totalQuestions) * 100);
  const isCompleted = briefingStep?.status === 'concluido';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md overflow-hidden animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl border border-neutral-200 overflow-hidden flex flex-col h-[94vh]">
        {/* Header */}
        <div className="p-4 sm:p-6 bg-[#1d1d1b] text-white flex items-center justify-between border-b border-neutral-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#cfd53f] text-[#1d1d1b] flex items-center justify-center font-display text-xl shrink-0 shadow-md">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#cfd53f]">
                  Passo 2 do Onboarding
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-800 text-neutral-300">
                  Posicionamento de Marca
                </span>
                {isCompleted ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500 text-white flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Enviado à VIC
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500 text-white">
                    Em Preenchimento
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-2xl font-display uppercase tracking-tight text-white mt-0.5">
                Briefing para Posicionamento de Marca
              </h2>
              <span className="text-xs text-neutral-400">
                Cliente: <strong className="text-white">{client?.nome_empresa}</strong> · {answeredCount} de {totalQuestions} perguntas respondidas ({completionPct}%)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {autoSaveTime && (
              <span className="hidden md:flex items-center gap-1 text-[11px] text-neutral-400">
                <Clock className="w-3 h-3 text-[#cfd53f]" />
                Salvo às {autoSaveTime}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-2xl bg-neutral-800 text-neutral-300 hover:text-white hover:bg-neutral-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-neutral-800 h-1.5 shrink-0 overflow-hidden">
          <div
            className="h-full bg-[#cfd53f] transition-all duration-300 ease-out"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        {/* Index Navigation (Tabs estilo .brief__indice) */}
        <div className="bg-neutral-100 p-2 sm:px-6 border-b border-neutral-200 flex items-center gap-2 overflow-x-auto shrink-0 scrollbar-none">
          {BRIEFING_POSICIONAMENTO_SECTIONS.map((sec, idx) => {
            const secQuestions = sec.questions;
            const secAnswered = secQuestions.filter((q) => {
              const val = formData[q.key];
              if (Array.isArray(val)) return val.length > 0;
              return typeof val === 'string' && val.trim().length > 0;
            }).length;
            const isSecDone = secAnswered === secQuestions.length;

            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSectionIdx(idx)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeSectionIdx === idx
                    ? 'bg-[#1d1d1b] text-white shadow-xs'
                    : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${
                    isSecDone
                      ? 'bg-emerald-500 text-white'
                      : activeSectionIdx === idx
                      ? 'bg-[#cfd53f] text-[#1d1d1b]'
                      : 'bg-neutral-200 text-neutral-700'
                  }`}
                >
                  {isSecDone ? '✓' : sec.num}
                </span>
                <span>{sec.title}</span>
                <span className="text-[10px] opacity-60 font-normal">
                  ({secAnswered}/{secQuestions.length})
                </span>
              </button>
            );
          })}
        </div>

        {/* Toast Alert */}
        {savedToast && (
          <div className="bg-emerald-600 text-white text-xs font-bold py-2 px-4 text-center shrink-0 flex items-center justify-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4" />
            {savedToast}
          </div>
        )}

        {/* Scrollable Questions Area */}
        <div className="p-4 sm:p-8 overflow-y-auto flex-1 space-y-8 bg-[#fafafa]">
          {/* Section Header */}
          <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-[#1d1d1b] text-[#cfd53f] font-display text-lg flex items-center justify-center shrink-0">
                {currentSection.num}
              </span>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0025ff] block">
                  Seção {currentSection.num} de {BRIEFING_POSICIONAMENTO_SECTIONS.length}
                </span>
                <h3 className="font-display text-xl sm:text-2xl text-neutral-900 uppercase tracking-tight">
                  {currentSection.title}
                </h3>
                {currentSection.subtitle && (
                  <p className="text-xs text-neutral-500 font-medium">
                    {currentSection.subtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Intro text if present (como a explicação de valores ou atributos) */}
            {currentSection.intro && (
              <div className="bg-neutral-100 border-l-4 border-[#cfd53f] rounded-2xl p-4 text-xs sm:text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">
                {currentSection.intro}
              </div>
            )}
          </div>

          {/* Form with Questions */}
          <form onSubmit={handleSubmitFinal} className="space-y-6">
            {currentSection.questions.map((q) => {
              const currentVal = formData[q.key];

              return (
                <div
                  key={q.key}
                  className="bg-white p-5 sm:p-6 rounded-3xl border border-neutral-200 shadow-xs space-y-3 hover:border-neutral-300 transition-colors"
                >
                  {/* Question Label */}
                  <div className="space-y-1">
                    <label className="block text-sm sm:text-base font-bold text-neutral-900 leading-snug">
                      <span className="font-display text-[#1d1d1b] mr-1.5">{q.id}.</span>
                      {q.label}
                      {q.required && <span className="text-[#ba327f] ml-1">*</span>}
                    </label>

                    {q.help && (
                      <p className="text-xs text-neutral-500 leading-relaxed font-normal whitespace-pre-wrap">
                        {q.help}
                      </p>
                    )}
                  </div>

                  {/* Input Rendering based on type */}
                  {q.type === 'input' && (
                    <input
                      type="text"
                      value={(currentVal as string) || ''}
                      onChange={(e) => handleTextChange(q.key, e.target.value)}
                      placeholder={q.placeholder || 'Sua resposta...'}
                      className="w-full text-sm bg-neutral-50 border border-neutral-300 rounded-2xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f] focus:bg-white transition-all font-medium"
                    />
                  )}

                  {q.type === 'textarea' && (
                    <textarea
                      rows={3}
                      value={(currentVal as string) || ''}
                      onChange={(e) => handleTextChange(q.key, e.target.value)}
                      placeholder={q.placeholder || 'Sua resposta detalhada...'}
                      className="w-full text-sm bg-neutral-50 border border-neutral-300 rounded-2xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f] focus:bg-white transition-all font-medium"
                    />
                  )}

                  {q.type === 'radio' && q.options && (
                    <div className="flex flex-col sm:flex-row gap-3 pt-1">
                      {q.options.map((opt) => {
                        const isSelected = currentVal === opt;
                        return (
                          <label
                            key={opt}
                            onClick={() => handleRadioChange(q.key, opt)}
                            className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-[#cfd53f]/20 border-[#1d1d1b] font-bold text-neutral-900 shadow-xs'
                                : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.key}
                              value={opt}
                              checked={isSelected}
                              onChange={() => handleRadioChange(q.key, opt)}
                              className="accent-[#1d1d1b] w-4 h-4"
                            />
                            <span className="text-xs sm:text-sm">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'checkbox_group' && q.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                      {q.options.map((opt) => {
                        const isChecked = Array.isArray(currentVal)
                          ? currentVal.includes(opt)
                          : currentVal === opt;

                        return (
                          <label
                            key={opt}
                            onClick={() => handleCheckboxToggle(q.key, opt)}
                            className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all select-none text-xs ${
                              isChecked
                                ? 'bg-[#1d1d1b] text-white border-[#1d1d1b] font-bold shadow-xs'
                                : 'bg-neutral-50 text-neutral-800 border-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleCheckboxToggle(q.key, opt)}
                              className="mt-0.5 accent-[#cfd53f] w-4 h-4 shrink-0 rounded"
                            />
                            <span className="leading-snug">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'file_link' && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={(currentVal as string) || ''}
                          onChange={(e) => handleTextChange(q.key, e.target.value)}
                          placeholder="https://drive.google.com/drive/folders/... ou link de nuvem"
                          className="flex-1 text-sm bg-neutral-50 border border-neutral-300 rounded-2xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f] font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const demoLink = 'https://drive.google.com/drive/folders/vic-brands-assets-id';
                            handleTextChange(q.key, demoLink);
                            handleSaveDraft(false);
                          }}
                          className="px-4 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-2xl text-xs font-bold uppercase transition-colors shrink-0 flex items-center gap-1.5"
                        >
                          <Link className="w-3.5 h-3.5" />
                          Inserir Link
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </form>
        </div>

        {/* Footer Bar */}
        <div className="p-4 sm:p-5 bg-white border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          {/* Navigation Controls */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {activeSectionIdx > 0 && (
              <button
                type="button"
                onClick={() => {
                  handleSaveDraft(true);
                  setActiveSectionIdx((prev) => prev - 1);
                }}
                className="px-4 py-2.5 rounded-full text-xs font-bold uppercase text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition-colors flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                Seção Anterior
              </button>
            )}

            {activeSectionIdx < BRIEFING_POSICIONAMENTO_SECTIONS.length - 1 && (
              <button
                type="button"
                onClick={() => {
                  handleSaveDraft(true);
                  setActiveSectionIdx((prev) => prev + 1);
                }}
                className="px-4 py-2.5 rounded-full text-xs font-bold uppercase text-neutral-900 bg-neutral-200 hover:bg-neutral-300 transition-colors flex items-center gap-1"
              >
                Próxima Seção ({activeSectionIdx + 2}/{BRIEFING_POSICIONAMENTO_SECTIONS.length})
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => handleSaveDraft(false)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              Salvar Rascunho
            </button>

            <button
              type="button"
              onClick={handleSubmitFinal}
              className="flex items-center gap-1.5 px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-all shadow-md"
            >
              <Send className="w-3.5 h-3.5" />
              {role === 'cliente' ? 'Enviar Briefing para a VIC ✓' : 'Salvar e Concluir Briefing ✓'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

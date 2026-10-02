import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { BriefingSection, getBriefingSections, isAnswered, missingRequired } from '../data/briefingQuestions';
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
  const { clients, jornada, updateJornadaBriefing, updateJornadaStatus, role } = useApp();

  const client = clients.find((c) => c.id === clientId) || clients[0];
  const briefingStep = jornada.find(
    (j) => j.cliente_id === clientId && j.passo === 'briefing'
  );
  const tipo = client?.briefing_tipo === 'posicionamento' ? 'posicionamento' : 'redes';
  const SECTIONS = getBriefingSections(tipo);
  const tipoLabel = tipo === 'posicionamento' ? 'Posicionamento de Marca' : 'Gestão de Redes Sociais';

  const [formData, setFormData] = useState<Record<string, string | string[]>>({});
  const [activeSectionIdx, setActiveSectionIdx] = useState<number>(0);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [autoSaveTime, setAutoSaveTime] = useState<string | null>(null);
  // Obrigatórias que faltavam na última tentativa de envio (destacadas em vermelho).
  const [faltando, setFaltando] = useState<Set<string>>(new Set());
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const dirty = useRef(false);

  // Carrega as respostas salvas uma vez a cada abertura (não sobrescreve o que está sendo digitado).
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      loadedFor.current = null;
      return;
    }
    const key = `${briefingStep?.id}`;
    if (briefingStep && loadedFor.current !== key) {
      setFormData(briefingStep.briefing_respostas || {});
      loadedFor.current = key;
      dirty.current = false;
      setFaltando(new Set());
      setErroEnvio(null);
    }
  }, [isOpen, briefingStep]);

  const isCompleted = briefingStep?.status === 'concluido';

  // Rascunho automático: 3 s depois da última alteração.
  useEffect(() => {
    if (!isOpen || !briefingStep || isCompleted || !dirty.current) return;
    const t = setTimeout(() => handleSaveDraft(true), 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData]);

  if (!isOpen) return null;

  const currentSection: BriefingSection = SECTIONS[activeSectionIdx] || SECTIONS[0];

  const change = (key: string, value: string | string[]) => {
    if (isCompleted) return;
    dirty.current = true;
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (faltando.has(key)) {
      setFaltando((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const handleTextChange = (key: string, value: string) => change(key, value);

  const handleCheckboxToggle = (key: string, option: string) => {
    const prevVal = formData[key];
    const currentList: string[] = Array.isArray(prevVal) ? prevVal : prevVal ? [prevVal] : [];
    const updated = currentList.includes(option)
      ? currentList.filter((item) => item !== option)
      : [...currentList, option];
    change(key, updated);
  };

  const handleRadioChange = (key: string, value: string) => change(key, value);

  const handleSaveDraft = (silent = false) => {
    if (!briefingStep || isCompleted) return;
    // Rascunho automático atrasado depois do envio/conclusão não pode reabrir o briefing.
    if (silent && !dirty.current) return;
    updateJornadaBriefing(briefingStep.id, { ...formData }, false);
    dirty.current = false;
    const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setAutoSaveTime(now);
    if (!silent) {
      setSavedToast(`Rascunho salvo às ${now}`);
      setTimeout(() => setSavedToast(null), 3000);
    }
  };

  const handleSubmitFinal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefingStep || isCompleted) return;

    // Só envia com todas as obrigatórias respondidas; leva até a primeira que falta.
    const missing = missingRequired(SECTIONS, formData);
    if (missing.length > 0) {
      setFaltando(new Set(missing.map((m) => m.question.key)));
      setActiveSectionIdx(missing[0].sectionIdx);
      setErroEnvio(
        missing.length === 1
          ? 'Falta 1 pergunta obrigatória (marcada em vermelho).'
          : `Faltam ${missing.length} perguntas obrigatórias (marcadas em vermelho). Os números das seções em vermelho mostram onde estão.`
      );
      handleSaveDraft(true);
      return;
    }

    updateJornadaBriefing(briefingStep.id, { ...formData }, true);
    dirty.current = false;
    setErroEnvio(null);
    setSavedToast('Briefing enviado com sucesso para a equipe VIC Brands!');
    setTimeout(() => {
      setSavedToast(null);
      onClose();
    }, 2000);
  };

  // Count answered questions
  const totalQuestions = SECTIONS.reduce((acc, sec) => acc + sec.questions.length, 0);
  const answeredCount = SECTIONS.reduce(
    (acc, sec) => acc + sec.questions.filter((q) => isAnswered(formData[q.key])).length,
    0
  );
  const completionPct = Math.round((answeredCount / totalQuestions) * 100);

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
                  {tipoLabel}
                </span>
                {isCompleted && answeredCount === 0 ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-600 text-white">
                    Dispensado (sem respostas no portal)
                  </span>
                ) : isCompleted ? (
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
                Briefing para {tipoLabel}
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
          {SECTIONS.map((sec, idx) => {
            const secQuestions = sec.questions;
            const secAnswered = secQuestions.filter((q) => isAnswered(formData[q.key])).length;
            const isSecDone = secAnswered === secQuestions.length;
            const secFaltando = secQuestions.some((q) => faltando.has(q.key));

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
                    secFaltando
                      ? 'bg-rose-600 text-white'
                      : isSecDone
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

        {isCompleted && (
          <div className="bg-emerald-50 text-emerald-900 text-xs font-semibold py-2 px-4 text-center shrink-0 border-b border-emerald-200">
            {answeredCount === 0
              ? 'Esta etapa foi concluída sem o formulário (dispensada ou feita fora do portal).'
              : 'Briefing enviado. As respostas ficam travadas para leitura'}
            {answeredCount === 0
              ? role === 'admin'
                ? ' Use "Reabrir para o cliente" se quiser que ele preencha.'
                : ''
              : role === 'admin'
              ? '; use "Reabrir para o cliente" se ele precisar ajustar algo.'
              : '. Se precisar mudar algo, fale com a equipe VIC.'}
          </div>
        )}

        {erroEnvio && !isCompleted && (
          <div className="bg-rose-600 text-white text-xs font-bold py-2 px-4 text-center shrink-0">{erroEnvio}</div>
        )}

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
                  Seção {currentSection.num} de {SECTIONS.length}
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
            <fieldset disabled={isCompleted} className="space-y-6 min-w-0">
            {currentSection.questions.map((q) => {
              const currentVal = formData[q.key];
              const isMissing = faltando.has(q.key);

              return (
                <div
                  key={q.key}
                  className={`bg-white p-5 sm:p-6 rounded-3xl border shadow-xs space-y-3 transition-colors ${
                    isMissing ? 'border-rose-500 ring-2 ring-rose-200' : 'border-neutral-200 hover:border-neutral-300'
                  }`}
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
                        <Link className="w-4 h-4 text-neutral-400 shrink-0" />
                        <input
                          type="url"
                          value={(currentVal as string) || ''}
                          onChange={(e) => handleTextChange(q.key, e.target.value)}
                          placeholder="Cole o link do Google Drive, Dropbox ou outra nuvem"
                          className="flex-1 text-sm bg-neutral-50 border border-neutral-300 rounded-2xl p-3 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#cfd53f] font-medium"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            </fieldset>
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

            {activeSectionIdx < SECTIONS.length - 1 && (
              <button
                type="button"
                onClick={() => {
                  handleSaveDraft(true);
                  setActiveSectionIdx((prev) => prev + 1);
                }}
                className="px-4 py-2.5 rounded-full text-xs font-bold uppercase text-neutral-900 bg-neutral-200 hover:bg-neutral-300 transition-colors flex items-center gap-1"
              >
                Próxima Seção ({activeSectionIdx + 2}/{SECTIONS.length})
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Action Buttons */}
          {isCompleted ? (
            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              {role === 'admin' && briefingStep && (
                <button
                  type="button"
                  onClick={() => updateJornadaStatus(briefingStep.id, 'andamento')}
                  className="px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-900 hover:bg-amber-200 transition-colors"
                >
                  Reabrir para o cliente
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1d1d1b] text-white hover:bg-[#cfd53f] hover:text-[#1d1d1b] transition-all"
              >
                Fechar
              </button>
            </div>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
};
